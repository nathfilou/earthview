import { CONFIG } from "./config.js";
export function setTerrain(map, enabled) {
  if (!enabled) return map.setTerrain(null);
  if (!map.getSource("ev-dem")) map.addSource("ev-dem", { type: "raster-dem", url: CONFIG.terrainUrl, tileSize: 256, maxzoom: 12 });
  map.setTerrain({ source: "ev-dem", exaggeration: 1.15 });
}
export function addIgnBasemaps(map) {
  const base = "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";
  const sources = [
    ["ev-ign-plan", base + "&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&FORMAT=image/png"],
    ["ev-ign-ortho", base + "&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&FORMAT=image/jpeg"],
    ["ev-ign-cadastre", base.replace("&STYLE=normal", "&STYLE=PCI%20vecteur") + "&LAYER=CADASTRALPARCELS.PARCELLAIRE_EXPRESS&FORMAT=image/png"],
    ["ev-ign-slope", base + "&LAYER=ELEVATION.SLOPES&FORMAT=image/png"]
  ];
  for (const [id, tileUrl] of sources) if (!map.getSource(id)) map.addSource(id, { type: "raster", tiles: [tileUrl], tileSize: 256, attribution: "IGN — Géoplateforme" });
  const firstLabel = map.getStyle().layers.find(layer => layer.type === "symbol")?.id;
  if (!map.getLayer("ev-ign-plan")) map.addLayer({ id: "ev-ign-plan", type: "raster", source: "ev-ign-plan", layout: { visibility: "none" } }, firstLabel);
  if (!map.getLayer("ev-ign-ortho")) map.addLayer({ id: "ev-ign-ortho", type: "raster", source: "ev-ign-ortho", layout: { visibility: "none" } }, firstLabel);
  if (!map.getLayer("ev-ign-cadastre")) map.addLayer({ id: "ev-ign-cadastre", type: "raster", source: "ev-ign-cadastre", layout: { visibility: "none" }, paint: { "raster-opacity": 0.72 } }, firstLabel);
  if (!map.getLayer("ev-ign-slope")) map.addLayer({ id: "ev-ign-slope", type: "raster", source: "ev-ign-slope", layout: { visibility: "none" }, paint: { "raster-opacity": 0.58 } }, firstLabel);
}
export function setBasemap(map, mode) {
  for (const [id, visible] of [["ev-ign-plan", mode === "plan"], ["ev-ign-ortho", mode === "ortho"]]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
}
export function setCadastre(map, enabled) {
  if (map.getLayer("ev-ign-cadastre")) map.setLayoutProperty("ev-ign-cadastre", "visibility", enabled ? "visible" : "none");
}
export function setSlope(map, enabled) {
  if (map.getLayer("ev-ign-slope")) map.setLayoutProperty("ev-ign-slope", "visibility", enabled ? "visible" : "none");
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
  map.addLayer({ id: "ev-pilot-fill", type: "fill", source: "ev-pilot-boundary", paint: { "fill-color": "#4bb9a0", "fill-opacity": 0.035 } });
  map.addLayer({ id: "ev-pilot-outline", type: "line", source: "ev-pilot-boundary", paint: { "line-color": "#43bda1", "line-width": 2, "line-opacity": 0.95 } });
}