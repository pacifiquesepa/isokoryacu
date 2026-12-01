"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { GeocodedMapPoint } from "@/lib/geocoding/types";

const markerColors = {
  delivery: "#1d5ca7",
  shop: "#27835f",
  merchant: "#b94a52",
} as const;
const osmTileUrl =
  process.env.NEXT_PUBLIC_OSM_TILE_URL?.trim() ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export default function SuperAdminLocationMap({
  locations,
}: {
  locations: GeocodedMapPoint[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!containerRef.current || locations.length === 0) return;

    let disposed = false;
    let map: import("leaflet").Map | undefined;

    void import("leaflet")
      .then((leaflet) => {
        if (disposed || !containerRef.current) return;

        const leafletMap = leaflet.map(containerRef.current, {
          scrollWheelZoom: false,
        });
        map = leafletMap;
        leaflet
          .tileLayer(osmTileUrl, {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
          })
          .addTo(leafletMap);

        const markers = locations.map((location) => {
          const color = markerColors[location.kind];
          const marker = leaflet.circleMarker(
            [location.latitude, location.longitude],
            {
              color,
              fillColor: color,
              fillOpacity: 0.85,
              radius: 7,
              weight: 2,
            },
          );
          const popup = document.createElement("span");
          popup.textContent = location.label;
          marker.bindPopup(popup);
          marker.addTo(leafletMap);
          return marker;
        });

        if (markers.length === 1) {
          leafletMap.setView(markers[0].getLatLng(), 13);
        } else {
          leafletMap.fitBounds(
            leaflet.featureGroup(markers).getBounds().pad(0.12),
            { maxZoom: 13 },
          );
        }
      })
      .catch((error: unknown) => {
        console.error("Could not initialize the Super Admin location map", error);
        if (!disposed) setMapError(true);
      });

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [locations]);

  if (locations.length === 0) {
    return (
      <div className="super-admin-location-map-empty" role="status">
        No verified coordinates are available to map yet.
      </div>
    );
  }

  return (
    <div
      aria-label="Map of recorded merchant and delivery locations"
      className="super-admin-location-map"
      ref={containerRef}
      role="region"
    >
      {mapError && (
        <p className="super-admin-location-map-error" role="alert">
          The map could not be loaded. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
