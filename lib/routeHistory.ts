import type { RouteExplanation } from "./routeExplanation"

export type SavedRoute = {
  _id: string
  from: string
  to: string
  distanceKm: number
  riskZones: number
  explanation: RouteExplanation
  createdAt: string
  pinned?: boolean
}

declare global {
  interface Window {
    addOptimisticRoute?: (route: SavedRoute) => void
  }
}

export async function saveRoute(route: {
  from: string
  to: string
  distanceKm: number
  riskZones: number
  explanation: RouteExplanation
}) {
  try {
    const response = await fetch("/api/routes/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        origin: route.from,
        destination: route.to,
        distanceKm: route.distanceKm,
        riskZones: route.riskZones,
        explanation: route.explanation,
      }),
    })

    if (!response.ok) {
      throw new Error(`Route save failed with status ${response.status}`)
    }
  } catch (error) {
    console.error("Failed to save route:", error)
  }
}

export async function getRecentRoutes(): Promise<SavedRoute[]> {
  const response = await fetch("/api/routes/list", {
    cache: "no-store",
  })

  if (!response.ok) {
    throw new Error(`Recent routes request failed with status ${response.status}`)
  }

  return response.json()
}

export async function deleteRoute(id: string) {
  const response = await fetch(`/api/routes/${id}`, {
    method: "DELETE",
  })

  if (!response.ok) {
    throw new Error(`Route deletion failed with status ${response.status}`)
  }
}

export async function togglePin(id: string) {
  const response = await fetch(`/api/routes/${id}/pin`, {
    method: "PATCH",
  })

  if (!response.ok) {
    throw new Error(`Route pin update failed with status ${response.status}`)
  }
}

export async function getSortedRoutes(): Promise<SavedRoute[]> {
  const routes = await getRecentRoutes()

  return routes.sort((a, b) =>
    a.pinned === b.pinned
      ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      : a.pinned
        ? -1
        : 1
  )
}
