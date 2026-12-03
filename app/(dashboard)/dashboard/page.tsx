"use client";
import { useUser } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { useState, useEffect } from "react";
import RoutePanel from "@/components/RoutePanel";
import MapView from "@/components/MapView";
import RouteLegend from "@/components/RouteLegend";
import { generateForecastAlerts, ForecastAlert } from "@/lib/alerts";
import { getRoute } from "@/lib/route";
import { sampleRoute } from "@/lib/routeSample";
import { getForecastWeather, WeatherPoint } from "@/lib/weather";
import { calculateSafety, SafetyResult } from "@/lib/safety";
import { buildRouteSegments, RouteSegment } from "@/lib/routeSegments";
import { getBestDepartureTime } from "@/lib/departureAdvisor";
import { reverseGeocode } from "@/lib/reverseGeocode";
import { getRouteExplanation } from "@/lib/routeExplanation";
import type { RouteExplanation } from "@/lib/routeExplanation";
import RouteExplanationCard from "@/components/RouteExplanationCard";
import RouteResultCard from "@/components/RouteResultCard";
import RouteExportActions from "@/components/RouteExportActions";
import { saveRoute } from "@/lib/routeHistory";
import RouteHistory from "@/components/RouteHistory";
import { geocode } from "@/lib/geocode";
import { motion } from "framer-motion";
import { AIInsight, generateAIInsights } from "@/lib/aiInsights";
import AIInsightCard from "@/components/AIInsightCard";
import { RiskCluster, clusterRiskSegments } from "@/lib/riskClustering";
import { SignOutButton } from "@clerk/nextjs";

type RouteSavePayload = Parameters<typeof saveRoute>[0]

export default function DashboardPage() {
  const { user, isLoaded } = useUser();

  // Declare all hooks at the top level
  const [manualFocus, setManualFocus] = useState(false);
  const [loading, setLoading] = useState(false);
  const [segments, setSegments] = useState<RouteSegment[]>([]);
  const [safety, setSafety] = useState<SafetyResult | null>(null);
  const [alerts, setAlerts] = useState<ForecastAlert[]>([]);
  const [bestDeparture, setBestDeparture] = useState<{
    startInHours: number;
    label: string;
    score: number;
    level: "SAFE" | "CAUTION" | "DANGER";
    dangerPercent: number;
  } | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [focusPoint, setFocusPoint] = useState<[number, number] | null>(null);
  const [routeSummary, setRouteSummary] = useState<{
    distanceKm: number;
    riskZones: number;
    worstLevel: "SAFE" | "CAUTION" | "DANGER";
  } | null>(null);
  const [explanation, setExplanation] = useState<RouteExplanation | null>(null);
  const [fromLabel, setFromLabel] = useState("");
  const [toLabel, setToLabel] = useState("");
  const [aiInsights, setAIInsights] = useState<AIInsight[]>([]);
  const [riskClusters, setRiskClusters] = useState<RiskCluster[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const [focusedCluster, setFocusedCluster] = useState<[number, number] | null>(
    null
  );

  // Show loading state
  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto mb-3" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    redirect("/sign-in");
  }

  async function analyzeFromHistory(from: string, to: string) {
    // ✅ 1. Fill inputs FIRST (sync)
    setFromLabel(from);
    setToLabel(to);

    try {
      setLoading(true);

      const start = await geocode(from);
      const end = await geocode(to);

      await onAnalyze(start, end, from, to);
    } catch {
      alert("Unable to analyze saved route");
    } finally {
      setLoading(false);
    }
  }

  async function onAnalyze(
    start: [number, number],
    end: [number, number],
    from: string,
    to: string
  ) {
    setHighlightedIndex(null);
    setFocusPoint(null);
    setManualFocus(false);

    let savePayload: RouteSavePayload | null = null

    try {
      setLoading(true);

      /* 1️⃣ Get road route */
      const { route } = await getRoute(start, end);

      /* 2️⃣ Sample points */
      const points = sampleRoute(route);

      /* 3️⃣ Forecast mapping */
      const weatherNested = await Promise.all(
        points.map(([lat, lon]) => getForecastWeather(lat, lon))
      );
      const weather: WeatherPoint[] = weatherNested.flat();

      setAlerts(generateForecastAlerts(weather));

      const segs = buildRouteSegments(route, weather);
      const clusters = clusterRiskSegments(segs);

      const totalDistanceKm = segs.reduce(
        (sum, s) => sum + (s.distanceKm ?? 0),
        0
      );

      const worstLevel = segs.some((s) => s.level === "DANGER")
        ? "DANGER"
        : segs.some((s) => s.level === "CAUTION")
        ? "CAUTION"
        : "SAFE";

      const riskZones = segs.filter((s) => s.level !== "SAFE").length;

      const insights = generateAIInsights({
        riskZones,
        worstLevel,
        weatherCount: weather.length,
        rain: weather.some((w) => w.condition.toLowerCase().includes("rain")),
        wind: weather[0]?.wind ?? 0,
        hour: new Date().getHours(),
        clusters,
      });

      setAIInsights(insights);
      setRiskClusters(clusters);
      setSegments(segs);

      setRouteSummary({
        distanceKm: totalDistanceKm,
        riskZones,
        worstLevel,
      });

      /* Phase 7.1 — Explanation */
      const hour = new Date().getHours();

      const exp = getRouteExplanation({
        riskZones,
        worstLevel:
          worstLevel === "DANGER"
            ? "high"
            : worstLevel === "CAUTION"
            ? "medium"
            : "low",
        wind: weather[0]?.wind ?? 0,
        rain: weather.some((w) => w.condition.toLowerCase().includes("rain")),
        temp: weather[0]?.temp ?? 0,
        hour,
      });

      setExplanation(exp);

      /* ✅ PREPARE SAVE PAYLOAD (SUCCESS CASE) */
      savePayload = {
        from,
        to,
        distanceKm: totalDistanceKm,
        riskZones,
        explanation: exp,
      };

      /* ✅ OPTIMISTIC UI */
      window.addOptimisticRoute?.({
        _id: crypto.randomUUID(),
        from,
        to,
        distanceKm: totalDistanceKm,
        riskZones,
        explanation: exp,
        createdAt: new Date().toISOString(),
        pinned: false,
      });

      setFromLabel(from);
      setToLabel(to);

      /* Resolve place names */
      const riskySegments = segs.filter((s) => s.level !== "SAFE").slice(0, 6);

      await Promise.all(
        riskySegments.map(async (s) => {
          const mid = s.points[Math.floor(s.points.length / 2)];
          s.placeName = await reverseGeocode(mid[0], mid[1]);
        })
      );

      const { best } = getBestDepartureTime(weather, segs);
      setBestDeparture(best);
      setSafety(calculateSafety(weather));
    } catch (err) {
      console.error("Analyze failed:", err);

      alert("Route could not be fully analyzed. Saving basic route info.");

      /* ✅ PREPARE SAVE PAYLOAD (FAILURE CASE) */
      savePayload = {
        from,
        to,
        distanceKm: 0,
        riskZones: 0,
        explanation: {
          level: "moderate",
          score: 0,
          summary: "Route could not be analyzed",
          bullets: ["Routing service failed"],
        },
      };
    } finally {
      setLoading(false);
    }

    /* ✅ ALWAYS SAVE ROUTE (THIS WAS MISSING EARLIER) */
    if (savePayload) {
      await saveRoute(savePayload);
      setRefreshKey((k) => k + 1);
    }
  }

  function buildRiskGroups(segments: RouteSegment[]) {
    const groups: {
      key: string;
      startIndex: number;
      endIndex: number;
      level: "DANGER" | "CAUTION";
      reasons: string[];
      segments: RouteSegment[];
    }[] = [];

    let current: (typeof groups)[number] | null = null

    segments.forEach((s, idx) => {
      if (s.level === "SAFE") {
        current = null;
        return;
      }

      const key = s.level + "|" + s.reasons.join(",");

      if (current && current.key === key && idx === current.endIndex + 1) {
        current.endIndex = idx;
        current.segments.push(s);
      } else {
        current = {
          key,
          startIndex: idx,
          endIndex: idx,
          level: s.level,
          reasons: s.reasons,
          segments: [s],
        };
        groups.push(current);
      }
    });

    return groups;
  }
  const riskGroups = buildRiskGroups(segments).sort((a, b) => {
    if (a.level !== b.level) {
      return a.level === "DANGER" ? -1 : 1;
    }
    return b.segments.length - a.segments.length;
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <img
          src="/logo.svg"
          alt="SafePath"
          className="h-12 block scale-150 ml-16"
        />
        <h1 className="text-2xl font-bold text-gray-800">
          Welcome,{" "}
          <span className="text-blue-500">
            {user.fullName ||
              `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() ||
              user.emailAddresses[0]?.emailAddress}
          </span>
        </h1>
        <SignOutButton>
          <button className="bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded-md font-semibold transition cursor-pointer">
            Logout
          </button>
        </SignOutButton>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* LEFT PANEL */}
        <div className="space-y-4">
          {/* Route Planner */}
          <RoutePanel
            key={JSON.stringify([fromLabel, toLabel])}
            loading={loading}
            initialFrom={fromLabel}
            initialTo={toLabel}
            onAnalyze={(s, e, from, to) => {
              setFromLabel(from);
              setToLabel(to);
              onAnalyze(s, e, from, to);
            }}
          />

          {/* Route Result + Export (ONLY after analyze) */}
          {explanation && routeSummary && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
              >
                <RouteResultCard
                  explanation={explanation}
                  distanceKm={routeSummary.distanceKm}
                  riskZones={routeSummary.riskZones}
                />
              </motion.div>
              {aiInsights.length > 0 && (
                <AIInsightCard
                  insights={aiInsights}
                  clusters={riskClusters}
                  segments={segments}
                  onFocusCluster={(point) => {
                    setManualFocus(true); // 🔑 prevents FitBounds override
                    setFocusPoint(point); // 🔑 triggers map.flyTo
                  }}
                />
              )}

              <RouteExportActions
                from={fromLabel}
                to={toLabel}
                distanceKm={routeSummary.distanceKm}
                riskZones={routeSummary.riskZones}
                explanation={explanation}
              />
            </>
          )}

          {/* Recent Routes (always visible) */}
          <RouteHistory
            onAnalyze={analyzeFromHistory}
            refreshKey={refreshKey}
          />
        </div>
        {/* RIGHT PANEL */}
        <div className="lg:col-span-3 space-y-6">
          {/* Map */}
          <div
            id="route-export"
            className="bg-white rounded-2xl border shadow-sm overflow-hidden"
          >
            <MapView
              segments={segments}
              highlightedIndex={highlightedIndex}
              focusPoint={focusedCluster ?? focusPoint}
              riskClusters={riskClusters}
              manualFocus={manualFocus}
            />
          </div>

          {/* Supporting Info */}
          {bestDeparture && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border bg-white shadow-sm p-3">
                <RouteLegend />
              </div>

              <div className="rounded-2xl border bg-white shadow-sm p-4 text-sm">
                <div className="text-xs uppercase tracking-wide text-gray-500">
                  Best departure time
                </div>

                <div className="flex items-center justify-between mt-2">
                  <span className="font-semibold text-xl">
                    {bestDeparture.label}
                  </span>

                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                      bestDeparture.level === "SAFE"
                        ? "bg-green-100 text-green-700"
                        : bestDeparture.level === "CAUTION"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {bestDeparture.level}
                  </span>
                </div>

                <div className="text-xs text-gray-500 mt-2">
                  Safety score: {bestDeparture.score} · Dangerous segments:{" "}
                  {bestDeparture.dangerPercent}%
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
