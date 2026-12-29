import { CONFIG } from "./config.js";
export function setTerrain(map, enabled) {
  if (!enabled) return map.setTerrain(null);
  if (!map.getSource("ev-dem")) map.addSource("ev-dem", { type: "raster-dem", url: CONFIG.terrainUrl, tileSize: 256, maxzoom: 12 });
  map.setTerrain({ source: "ev-dem", exaggeration: 1.15 });
}
export function addBuildings(map) {
  if (map.getLayer("ev-buildings")) return true;
  const style = map.getStyle();
  const sourceLayer = style.layers.find(layer => layer.type === "fill" && (layer.id.toLowerCase().includes("building") || layer["source-layer"] === "building"));
  if (!sourceLayer?.source) return false;
  const label = style.layers.find(layer => layer.type === "symbol");
  map.addLayer({ id: "ev-buildings", type: "fill-extrusion", source: sourceLayer.source, ...(sourceLayer["source-layer"] ? { "source-layer": sourceLayer["source-layer"] } : {}), minzoom: 13, filter: ["==", ["geometry-type"], "Polygon"], paint: {
    "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], ["get", "height"], 8], 0, "#9aa7ad", 30, "#c2b9a7", 100, "#8d9ba4"],
    "fill-extrusion-height": ["max", 3, ["coalesce", ["get", "render_height"], ["get", "height"], 8]],
    "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0], "fill-extrusion-opacity": 0.88
  } }, label?.id);
  return true;
}
export function setBuildings(map, enabled) {
  if (enabled) addBuildings(map);
  if (map.getLayer("ev-buildings")) map.setLayoutProperty("ev-buildings", "visibility", enabled ? "visible" : "none");
}
export function setRoads(map, enabled) {
  for (const layer of map.getStyle().layers) if (layer.type === "line" && /road|street|transport/i.test(layer.id)) map.setLayoutProperty(layer.id, "visibility", enabled ? "visible" : "none");
}
export function addPilotBoundary(map, geojson) {
  if (map.getLayer("ev-pilot-fill")) map.removeLayer("ev-pilot-fill");
  if (map.getLayer("ev-pilot-outline")) map.removeLayer("ev-pilot-outline");
  if (map.getSource("ev-pilot-boundary")) map.removeSource("ev-pilot-boundary");
  map.addSource("ev-pilot-boundary", { type: "geojson", data: geojson });
  map.addLayer({ id: "ev-pilot-fill", type: "fill", source: "ev-pilot-boundary", paint: { "fill-color": "#4bb9a0", "fill-opacity": 0.055 } });
  map.addLayer({ id: "ev-pilot-outline", type: "line", source: "ev-pilot-boundary", paint: { "line-color": "#74e0c4", "line-width": 2.5, "line-opacity": 0.95 } });
}
