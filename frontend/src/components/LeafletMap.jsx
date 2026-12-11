import React, { useEffect, useRef } from "react";

const TONE_STYLE = {
  emergency: { color: "#ef4444", radius: 11 },
  alarm: { color: "#f97316", radius: 9.5 },
  warning: { color: "#f59e0b", radius: 8.5 },
  archive: { color: "#f59e0b", radius: 8.5 },
  bay: { color: "#10b981", radius: 8 },
  normal: { color: "#10b981", radius: 8 }
};

export default function LeafletMap({
  center = [19.076, 72.8777],
  zoom = 11,
  markers = [],
  heightClass = "h-80",
  ariaLabel = "Interactive map",
  onHoverMarker
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const hoverCbRef = useRef(onHoverMarker);
  hoverCbRef.current = onHoverMarker;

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
    const map = mapRef.current;
    if (!map) return;
    map.setView(center, zoom);
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!L || !map || !group) return;

    group.clearLayers();

    markers.forEach((m) => {
      if (m.lat == null || m.lng == null) return;
      const tone = TONE_STYLE[m.tone] || TONE_STYLE.bay;

      const circle = L.circleMarker([m.lat, m.lng], {
        radius: tone.radius,
        color: tone.color,
        fillColor: tone.color,
        fillOpacity: 0.78,
        weight: 2.5
      });

      const cardHtml = m.hoverHtml || m.popupHtml;
      if (cardHtml) {
        circle.bindTooltip(cardHtml, {
          direction: "top",
          offset: [0, -10],
          opacity: 1,
          className: "pg-map-tooltip"
        });
      }
      if (m.popupHtml || m.hoverHtml) {
        circle.bindPopup(m.popupHtml || m.hoverHtml);
      }

      circle.on("mouseover", () => {
        if (hoverCbRef.current) hoverCbRef.current(m);
      });
      circle.on("click", () => {
        if (hoverCbRef.current) hoverCbRef.current(m);
      });

      circle.addTo(group);
    });
  }, [JSON.stringify(markers)]);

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
