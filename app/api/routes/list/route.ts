import { auth } from "@clerk/nextjs/server"
import { getDB } from "@/lib/mongodb"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const { userId } = await auth()

    if (!userId) {
      return new Response("Unauthorized", { status: 401 })
    }

    const db = await getDB()
    const routes = await db
      .collection("routes")
      .find({ userId })
      .sort({ pinned: -1, createdAt: -1 })
      .toArray()

    const mappedRoutes = routes.map((route) => ({
      _id: route._id.toString(),
      from: route.origin,
      to: route.destination,
      distanceKm: route.distanceKm,
      riskZones: route.riskZones ?? 0,
      explanation: route.explanation,
      createdAt: route.createdAt,
      pinned: route.pinned ?? false,
    }))

    return NextResponse.json(mappedRoutes)
  } catch (error) {
    console.error("Failed to load recent routes from MongoDB:", error)
    return NextResponse.json(
      { error: "Recent routes are temporarily unavailable" },
      { status: 500 }
    )
  }
}
