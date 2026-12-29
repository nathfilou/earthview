import { CONFIG } from "./config.js";
import { createMap } from "./map.js";
import { setTerrain, setBuildings, setRoads, addPilotBoundary } from "./layers.js";
import { setupControls } from "./controls.js";
import { setupSearch } from "./search.js";
import { updateWeather } from "./weather.js";
const $ = id => document.getElementById(id), status = $("status"), toast = $("toast");
let toastTimer;
function notify(message) { toast.textContent = message; toast.classList.add("visible"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("visible"), 3200); }
function setCoords(lng, lat) { $("place-coords").textContent = Math.abs(lat).toFixed(4) + "° " + (lat >= 0 ? "N" : "S") + " · " + Math.abs(lng).toFixed(4) + "° " + (lng >= 0 ? "E" : "W"); }
function setPlace(name, lng, lat) { $("place-name").textContent = name; setCoords(lng, lat); }
const ui = { setPlace, setStatus: value => { status.textContent = value; }, notify };
function extendCoordinates(bounds, coordinates) {
  if (typeof coordinates[0] === "number") bounds.extend(coordinates);
  else for (const item of coordinates) extendCoordinates(bounds, item);
}
async function loadPilotArea(map) {
  const response = await fetch(CONFIG.pilot.boundaryUrl);
  if (!response.ok) throw new Error("Limite administrative du Pas-de-Calais indisponible.");
  const geojson = await response.json();
  addPilotBoundary(map, geojson);
  const bounds = new maplibregl.LngLatBounds();
  for (const feature of geojson.features || []) extendCoordinates(bounds, feature.geometry.coordinates);
  if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: { top: 100, right: 90, bottom: 65, left: 320 }, maxZoom: 9.2, duration: 1300 });
  $("pilot-name").textContent = "Pas-de-Calais · 62";
  $("pilot-region").textContent = "Hauts-de-France · France";
  $("pilot-boundary-status").textContent = "Limite officielle chargée";
  $("data-admin").textContent = "API Découpage administratif";
  setPlace("Pas-de-Calais (62)", ...CONFIG.home.center);
}
try {
  const map = createMap();
  map.on("load", async () => {
    setTerrain(map, $("terrain-toggle").checked); setBuildings(map, $("buildings-toggle").checked); setRoads(map, $("roads-toggle").checked);
    status.textContent = "Chargement du secteur pilote…";
    try { await loadPilotArea(map); status.textContent = "Pas-de-Calais · données connectées"; notify("Secteur pilote du Pas-de-Calais chargé."); }
    catch (error) { console.warn("EarthView pilot area", error); status.textContent = "Carte chargée · limite du secteur indisponible"; notify("La carte fonctionne, mais la limite du département n'a pas répondu."); }
    const center = map.getCenter(); updateWeather(center.lat, center.lng);
  });
  map.on("style.load", () => { setTerrain(map, $("terrain-toggle").checked); setBuildings(map, $("buildings-toggle").checked); });
  map.on("error", event => { if (event.error) { console.warn("EarthView", event.error); status.textContent = "Carte chargée · données partielles"; } });
  map.on("moveend", () => { const center = map.getCenter(); setCoords(center.lng, center.lat); updateWeather(center.lat, center.lng); });
  map.on("click", event => {
    const feature = map.queryRenderedFeatures(event.point).find(item => item.layer.type === "fill-extrusion" || item.layer.id.toLowerCase().includes("building"));
    if (!feature) return; const p = feature.properties || {};
    notify((p.name || p["name:fr"] || "Bâtiment cartographié") + (p.height ? " · " + p.height + " m" : ""));
  });
  setupControls(map, ui); setupSearch(map, ui);
} catch (error) { console.error(error); status.textContent = "Erreur de démarrage"; notify(error.message); }