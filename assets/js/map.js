import { CONFIG } from "./config.js";
export function createMap() {
  if (!window.maplibregl) throw new Error("MapLibre n'a pas pu être chargé.");
  const map = new maplibregl.Map({ container: "map", style: CONFIG.styleUrl, ...CONFIG.home, maxPitch: 85, minZoom: 1.2, maxZoom: 19, hash: true, attributionControl: false, canvasContextAttributes: { antialias: true } });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
  if (maplibregl.GlobeControl) map.addControl(new maplibregl.GlobeControl(), "bottom-right");
  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
  return map;
}