import { CONFIG } from "./config.js";
import { createMap } from "./map.js";
import { setTerrain, setBuildings, setRoads } from "./layers.js";
import { setupControls } from "./controls.js";
import { setupSearch } from "./search.js";
import { updateWeather } from "./weather.js";
const $ = id => document.getElementById(id), status = $("status"), toast = $("toast");
let toastTimer;
function notify(message) { toast.textContent = message; toast.classList.add("visible"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("visible"), 3200); }
function setCoords(lng, lat) { $("place-coords").textContent = Math.abs(lat).toFixed(4) + "° " + (lat >= 0 ? "N" : "S") + " · " + Math.abs(lng).toFixed(4) + "° " + (lng >= 0 ? "E" : "W"); }
function setPlace(name, lng, lat) { $("place-name").textContent = name; setCoords(lng, lat); }
const ui = { setPlace, setStatus: value => { status.textContent = value; }, notify };
try {
  const map = createMap();
  map.on("load", () => {
    setTerrain(map, $("terrain-toggle").checked); setBuildings(map, $("buildings-toggle").checked); setRoads(map, $("roads-toggle").checked);
    status.textContent = "Données cartographiques connectées"; setPlace("France", ...CONFIG.home.center);
    const center = map.getCenter(); updateWeather(center.lat, center.lng);
    notify("Carte chargée. Zoomez pour découvrir les bâtiments 3D.");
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