import { CONFIG } from "./config.js";
import { createMap } from "./map.js";
import { setTerrain, setBuildings, setRoads, addPilotBoundary, addIgnBasemaps, setBasemap, setCadastre, setSlope } from "./layers.js";
import { setupControls } from "./controls.js";
import { setupSearch } from "./search.js";
import { updateWeather, setWeatherEffectHandler } from "./weather.js";
import { setupEnvironment } from "./environment.js";
import { setupIgnVectorData, updateRgeElevation } from "./ign-data.js";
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
  if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: { top: 92, right: 40, bottom: 55, left: 310 }, maxZoom: 9.2, duration: 900 });
  $("pilot-name").textContent = "Pas-de-Calais · 62";
  $("pilot-region").textContent = "Hauts-de-France · France";
  $("pilot-boundary-status").textContent = "Limite officielle chargée";
  $("data-admin").textContent = "API officielle";
  setPlace("Pas-de-Calais (62)", ...CONFIG.home.center);
}
let elevationRequest = 0, elevationTimer = 0, elevationController;
function refreshElevation(map) {
  const request = ++elevationRequest;
  clearTimeout(elevationTimer);
  elevationController?.abort();
  elevationTimer = setTimeout(async () => {
    const controller = new AbortController(); elevationController = controller;
    const center = map.getCenter();
    try {
      const elevation = await updateRgeElevation(center.lng, center.lat, controller.signal);
      if (request === elevationRequest && elevation !== null) $("data-elevation").textContent = Math.round(elevation) + " m · RGE ALTI";
    } catch (error) { if (request === elevationRequest && error.name !== "AbortError") $("data-elevation").textContent = "Indisponible"; if (error.name !== "AbortError") console.warn("EarthView RGE ALTI", error); }
  }, 450);
}
function setupBasemapControls(map) {
  const buttons = [...document.querySelectorAll("[data-map-style]")];
  const cadastre = $("cadastre-toggle");
  const slope = $("slope-toggle");
  cadastre.addEventListener("change", () => setCadastre(map, cadastre.checked));
  slope.addEventListener("change", () => setSlope(map, slope.checked));
  for (const button of buttons) button.addEventListener("click", () => {
    const mode = button.dataset.mapStyle;
    setBasemap(map, mode);
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    $("map-source").textContent = mode === "plan" ? "IGN · Plan" : mode === "ortho" ? "IGN · BD ORTHO" : "OpenStreetMap";
  });
}
try {
  const map = createMap();
  let environment;
  map.on("load", async () => {
    environment = setupEnvironment(map);
    setWeatherEffectHandler(environment.setWeather);
    setTerrain(map, $("terrain-toggle").checked);
    setBuildings(map, $("buildings-toggle").checked);
    setRoads(map, $("roads-toggle").checked);
    addIgnBasemaps(map);
    setupBasemapControls(map);
    setupIgnVectorData(map, message => { const node = $("data-bdtopo"); if (node) node.textContent = message; });
    status.textContent = "Chargement des données du secteur…";
    try { await loadPilotArea(map); status.textContent = "Pas-de-Calais · services connectés"; notify("Limite officielle du Pas-de-Calais chargée."); }
    catch (error) { console.warn("EarthView pilot area", error); status.textContent = "Carte chargée · limite indisponible"; notify("Le contour administratif n'a pas répondu."); }
    const center = map.getCenter(); updateWeather(center.lat, center.lng); refreshElevation(map);
  });
  map.on("style.load", () => { setTerrain(map, $("terrain-toggle").checked); setBuildings(map, $("buildings-toggle").checked); });
  map.on("error", event => { if (event.error) { console.warn("EarthView", event.error); status.textContent = "Carte chargée · certaines sources sont indisponibles"; } });
  map.on("moveend", () => { const center = map.getCenter(); setCoords(center.lng, center.lat); updateWeather(center.lat, center.lng); refreshElevation(map); });
  map.on("click", event => {
    const feature = map.queryRenderedFeatures(event.point).find(item => item.layer.type === "fill-extrusion" || item.layer.id.toLowerCase().includes("building"));
    if (!feature) return; const p = feature.properties || {};
    notify((p.name || p["name:fr"] || "Bâtiment cartographié") + ((p.hauteur || p.height) ? " · " + (p.hauteur || p.height) + " m" : ""));
  });
  setupControls(map, ui); setupSearch(map, ui);
} catch (error) { console.error(error); status.textContent = "Erreur de démarrage"; notify(error.message); }
