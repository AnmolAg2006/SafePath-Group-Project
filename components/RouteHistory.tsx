"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  getRouteHistorySnapshot,
  ROUTE_HISTORY_UPDATED_EVENT,
  sortRoutes,
  deleteRoute,
  togglePin,
  type SavedRoute,
} from "@/lib/routeHistory";
import { AnimatePresence, motion } from "framer-motion"

const EMPTY_HISTORY_SNAPSHOT = "[]"

function subscribeToHistory(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(ROUTE_HISTORY_UPDATED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(ROUTE_HISTORY_UPDATED_EVENT, onStoreChange);
  };
}

export default function RouteHistory({
  onAnalyze,
}: {
  onAnalyze: (from: string, to: string) => void;
}) {
  const snapshot = useSyncExternalStore(
    subscribeToHistory,
    getRouteHistorySnapshot,
    () => EMPTY_HISTORY_SNAPSHOT
  );
  const routes = useMemo(() => {
    const savedRoutes: SavedRoute[] = JSON.parse(snapshot);
    return sortRoutes(savedRoutes);
  }, [snapshot]);

  if (routes.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-white p-4 text-center">
        <div
          aria-hidden="true"
          className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-lg"
        >
          🕘
        </div>
        <p className="text-sm font-semibold text-gray-800">No recent routes yet</p>
        <p className="mt-1 text-xs text-gray-500">
          Analyze a route and it will appear here for quick access.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-white p-3 shadow text-sm">
      <div className="font-semibold mb-2">🕘 Recent Routes</div>

      {/* 👇 Scroll container */}
      <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1 scrollbar-thin">
        <AnimatePresence initial={false}>
          {routes.map((r) => (
            <motion.div
              key={r.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded border p-2 bg-gray-50"
            >
              <div className="font-medium">
                {r.from} → {r.to}
                {r.pinned && <span className="ml-1">📌</span>}
              </div>

              <div className="text-xs text-gray-600 mb-2">
                {r.distanceKm.toFixed(1)} km · {r.explanation.level}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => onAnalyze(r.from, r.to)}
                  className="flex-1 border rounded px-2 py-1 text-xs hover:bg-white"
                >
                  ▶ Analyze
                </button>

                <button
                  onClick={() => {
                    togglePin(r.id);
                  }}
                  className="border rounded px-2 py-1 text-xs hover:bg-white"
                  title={r.pinned ? "Unpin route" : "Pin route"}
                >
                  {r.pinned ? "Un📌" : "📌"}
                </button>

                <button
                  onClick={() => {
                    deleteRoute(r.id);
                  }}
                  className="border rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                  title="Delete route"
                >
                  ❌
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
