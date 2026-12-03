"use client"

import { useState } from "react"
import { MapContainer, TileLayer } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import MapSection from "./MapSection"
import FitBounds from "./FitBounds"
import { RouteSegment } from "@/lib/routeSegments"
import type { RiskCluster } from "@/lib/riskClustering"

type Props = {
  segments: RouteSegment[]
  highlightedIndex: number | null
  focusPoint: [number, number] | null
  riskClusters: RiskCluster[]
  manualFocus: boolean

}

export default function MapClient({
  segments,
  highlightedIndex,
  focusPoint,
  riskClusters,
  manualFocus,
}: Props) {
  const [mapError, setMapError] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  const points = segments.flatMap(s => s.points)

  return (
    <div className="relative">
      <MapContainer
        center={[22.5, 78.9]}
        zoom={5}
        className="h-[630px] w-full rounded-xl"
      >
        <TileLayer
          key={retryKey}
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => setMapError(true),
            tileload: () => setMapError(false),
          }}
        />

        <MapSection
          segments={segments}
          highlightedIndex={highlightedIndex}
          focusPoint={focusPoint}
          riskClusters={riskClusters}
        />
        {!manualFocus && !focusPoint && <FitBounds points={points} />}
      </MapContainer>

      {mapError && (
        <div
          role="alert"
          className="absolute inset-x-4 top-4 z-[1000] rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow"
        >
          <span>Map tiles could not be loaded. Check your connection.</span>
          <button
            type="button"
            onClick={() => {
              setMapError(false)
              setRetryKey((key) => key + 1)
            }}
            className="ml-3 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  )
}
