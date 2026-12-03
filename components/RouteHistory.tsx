"use client"

import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import toast from "react-hot-toast"
import {
  deleteRoute,
  getSortedRoutes,
  togglePin,
  type SavedRoute,
} from "@/lib/routeHistory"

export default function RouteHistory({
  onAnalyze,
  refreshKey,
}: {
  onAnalyze: (from: string, to: string) => void
  refreshKey: number
}) {
  const [routes, setRoutes] = useState<SavedRoute[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setRoutes(await getSortedRoutes())
      setError(null)
    } catch (loadError) {
      console.error("Failed to load recent routes:", loadError)
      setRoutes([])
      setError("Recent routes could not be loaded. Please try again.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh, refreshKey])

  const addOptimisticRoute = useCallback((route: SavedRoute) => {
    setRoutes((previous) => [
      route,
      ...previous.filter(
        (existing) =>
          existing.from !== route.from || existing.to !== route.to
      ),
    ])
    setError(null)
  }, [])

  useEffect(() => {
    window.addOptimisticRoute = addOptimisticRoute
    return () => {
      delete window.addOptimisticRoute
    }
  }, [addOptimisticRoute])

  async function updateRoute(action: () => Promise<void>) {
    try {
      await action()
      await refresh()
    } catch (actionError) {
      console.error("Failed to update recent route:", actionError)
      setError("This route could not be updated. Please try again.")
    }
  }

  return (
    <div className="rounded-lg border bg-white p-3 text-sm shadow">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
        Recent Routes
      </h2>

      {error ? (
        <div
          role="alert"
          className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-2 font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="p-3 text-center text-sm text-gray-500">
          Loading recent routes…
        </p>
      ) : routes.length === 0 ? (
        <div className="rounded-lg border border-dashed p-4 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-lg"
          >
            🕘
          </div>
          <p className="text-sm font-semibold text-gray-800">
            No recent routes yet
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Analyze a route and it will appear here for quick access.
          </p>
          <button
            type="button"
            onClick={() => onAnalyze("Agra", "Mathura")}
            className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            Try a sample route: Agra to Mathura
          </button>
        </div>
      ) : (
        <div className="max-h-[260px] space-y-3 overflow-y-auto pr-1 scrollbar-thin">
          <AnimatePresence initial={false}>
            {routes.map((route) => {
              const level = route.explanation.level.toLowerCase()
              const badgeClass =
                level === "safe" || level === "low"
                  ? "bg-green-100 text-green-700"
                  : level === "high"
                    ? "bg-red-100 text-red-700"
                    : "bg-yellow-100 text-yellow-700"

              return (
                <motion.div
                  key={route._id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-xl border bg-gray-50 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-medium">
                      {route.from} → {route.to}
                      {route.pinned && <span className="ml-1">📌</span>}
                    </div>
                    <span
                      className={`rounded-full px-2 py-[2px] text-[10px] ${badgeClass}`}
                    >
                      {route.explanation.level.toUpperCase()}
                    </span>
                  </div>

                  <div className="mt-1 text-xs text-gray-500">
                    {route.distanceKm.toFixed(1)} km ·{" "}
                    {new Date(route.createdAt).toLocaleString()}
                  </div>

                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => {
                        toast.success(`Analyzing route: ${route.from} → ${route.to}`)
                        onAnalyze(route.from, route.to)
                      }}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 active:scale-[0.98]"
                    >
                      ▶ Analyze
                    </button>
                    <button
                      onClick={() =>
                        void updateRoute(async () => {
                          await togglePin(route._id)
                          toast.success(route.pinned ? "Route unpinned" : "Route pinned to top")
                        })
                      }
                      className="rounded-md border px-2 py-1 text-xs hover:bg-white"
                      title={route.pinned ? "Unpin route" : "Pin route"}
                    >
                      {route.pinned ? "Un📌" : "📌"}
                    </button>
                    <button
                      onClick={() => {
                        if (!window.confirm("Are you sure you want to delete this route?")) return
                        void updateRoute(async () => {
                          await deleteRoute(route._id)
                          toast.success("Route removed")
                        })
                      }}
                      className="rounded-md border px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                      title="Delete route"
                    >
                      ❌
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
