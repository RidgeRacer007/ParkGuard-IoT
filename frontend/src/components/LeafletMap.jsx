import React, { useEffect, useRef } from "react";

export default function LeafletMap({
  center = [19.076, 72.8777],
  zoom = 11,
  markers = [],
  heightClass = "h-80",
  ariaLabel = "Interactive map"
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    const L = window.L;
    if (!L || !containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!L || !map || !group) return;

    map.setView(center, zoom);
    group.clearLayers();

    markers.forEach((m) => {
      if (m.lat == null || m.lng == null) return;
      const color =
        m.tone === "emergency"
          ? "#ef4444"
          : m.tone === "alarm"
          ? "#f97316"
          : m.tone === "bay"
          ? "#10b981"
          : "#f59e0b";

      const circle = L.circleMarker([m.lat, m.lng], {
        radius: m.tone === "emergency" ? 11 : 8,
        color,
        fillColor: color,
        fillOpacity: 0.7,
        weight: 2
      });

      if (m.popupHtml) {
        circle.bindPopup(m.popupHtml);
      }
      circle.addTo(group);
    });
  }, [center[0], center[1], zoom, JSON.stringify(markers)]);

  if (typeof window !== "undefined" && !window.L) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-emerald-900/60 bg-[#07110d] flex items-center justify-center text-xs text-emerald-300/70`}
      >
        Map tiles unavailable offline (Center: {center[0].toFixed(4)}, {center[1].toFixed(4)})
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label={ariaLabel}
      className={`${heightClass} w-full rounded-xl border border-emerald-900/60 overflow-hidden z-0`}
    />
  );
}
