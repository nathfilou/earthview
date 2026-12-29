const WFS = "https://data.geopf.fr/wfs/ows";
const empty = { type: "FeatureCollection", features: [] };
const datasets = [
  { id: "ev-bdtopo-buildings", type: "BDTOPO_V3:batiment", layer: "fill-extrusion", color: "#b9a98e" },
  { id: "ev-bdtopo-roads", type: "BDTOPO_V3:troncon_de_route", layer: "line", color: "#d3a76a" },
  { id: "ev-bdtopo-water", type: "BDTOPO_V3:cours_d_eau", layer: "line", color: "#5aa8cf" },
  { id: "ev-bdtopo-lakes", type: "BDTOPO_V3:plan_d_eau", layer: "fill", color: "#4b9fc5" },
  { id: "ev-bdtopo-vegetation", type: "BDTOPO_V3:zone_de_vegetation", layer: "fill", color: "#668d64" }
];
const enabled = new Set(["ev-bdtopo-buildings", "ev-bdtopo-roads", "ev-bdtopo-water", "ev-bdtopo-lakes"]);
let timer = 0;
let controller;
let lastKey = "";
function addLayer(map, item) {
  if (!map.getSource(item.id)) map.addSource(item.id, { type: "geojson", data: empty });
  if (map.getLayer(item.id)) return;
  const firstLabel = map.getStyle().layers.find(layer => layer.type === "symbol")?.id;
  if (item.layer === "fill-extrusion") map.addLayer({ id: item.id, type: "fill-extrusion", source: item.id, minzoom: 12, paint: {
    "fill-extrusion-color": item.color,
    "fill-extrusion-height": ["max", 2.5, ["to-number", ["get", "hauteur"], 7]],
    "fill-extrusion-base": 0,
    "fill-extrusion-opacity": 0.94
  }}, firstLabel);
  else if (item.layer === "line") map.addLayer({ id: item.id, type: "line", source: item.id, minzoom: 11, paint: {
    "line-color": item.color,
    "line-width": item.id.endsWith("roads") ? ["interpolate", ["linear"], ["zoom"], 11, 0.6, 16, 2.4] : 1.5,
    "line-opacity": 0.88
  }}, firstLabel);
  else map.addLayer({ id: item.id, type: "fill", source: item.id, minzoom: 12, paint: { "fill-color": item.color, "fill-opacity": 0.32, "fill-outline-color": "#54724f" }}, firstLabel);
}
function bboxFor(map) {
  const b = map.getBounds();
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(5)).join(",");
}
async function loadType(item, bbox, signal) {
  const url = new URL(WFS);
  url.search = new URLSearchParams({
    SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature",
    TYPENAMES: item.type, SRSNAME: "CRS:84",
    BBOX: bbox + ",CRS:84", COUNT: "1800", OUTPUTFORMAT: "application/json"
  });
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(item.type + " HTTP " + response.status);
  const data = await response.json();
  if (!Array.isArray(data.features)) throw new Error("Réponse GeoJSON invalide : " + item.type);
  return data;
}
export function setupIgnVectorData(map, onStatus = () => {}) {
  for (const item of datasets) addLayer(map, item);
  const updateVisibility = () => datasets.forEach(item => map.setLayoutProperty(item.id, "visibility", enabled.has(item.id) ? "visible" : "none"));
  updateVisibility();
  const inputs = [
    ["bdtopo-buildings-toggle", "ev-bdtopo-buildings"],
    ["bdtopo-roads-toggle", "ev-bdtopo-roads"],
    ["hydro-toggle", "ev-bdtopo-water"],
    ["hydro-toggle", "ev-bdtopo-lakes"],
    ["vegetation-toggle", "ev-bdtopo-vegetation"]
  ];
  for (const [inputId, layerId] of inputs) {
    const input = document.getElementById(inputId);
    if (!input) continue;
    input.addEventListener("change", () => {
      if (input.checked) enabled.add(layerId); else enabled.delete(layerId);
      updateVisibility();
      lastKey = "";
      refreshIgnVectorData(map, onStatus);
    });
  }
  map.on("moveend", () => refreshIgnVectorData(map, onStatus));
  refreshIgnVectorData(map, onStatus);
}
export function refreshIgnVectorData(map, onStatus = () => {}) {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (map.getZoom() < 12 || enabled.size === 0) {
      controller?.abort();
      for (const item of datasets) map.getSource(item.id)?.setData(empty);
      onStatus(map.getZoom() < 12 ? "BD TOPO · zoom 12 requis" : "BD TOPO · couches masquées");
      return;
    }
    const bbox = bboxFor(map);
    if (bbox === lastKey) return;
    lastKey = bbox;
    controller?.abort();
    controller = new AbortController();
    const requestController = controller;
    const active = datasets.filter(item => enabled.has(item.id));
    onStatus("BD TOPO · chargement de " + active.length + " couches…");
    const results = await Promise.allSettled(active.map(item => loadType(item, bbox, requestController.signal)));
    let count = 0, failed = 0;
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        map.getSource(active[index].id)?.setData(result.value);
        count += result.value.features.length;
      } else if (result.reason?.name !== "AbortError") {
        failed++;
        console.warn("EarthView BD TOPO", active[index].type, result.reason);
      }
    });
    if (requestController.signal.aborted) return;
    onStatus(failed ? "BD TOPO · " + count + " objets · " + failed + " couche(s) indisponible(s)" : "BD TOPO · " + count + " objets dans la vue");
  }, 650);
}
export async function updateRgeElevation(lng, lat, signal) {
  const url = new URL("https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json");
  url.search = new URLSearchParams({ lon: String(lng), lat: String(lat), resource: "ign_rge_alti_wld" });
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("RGE ALTI HTTP " + response.status);
  const data = await response.json();
  const z = data.elevations?.[0]?.z;
  return Number.isFinite(z) ? z : null;
}
