import { CONFIG } from "./config.js";
import { setTerrain, setBuildings, setRoads } from "./layers.js";
export function setupControls(map, ui) {
  document.getElementById("terrain-toggle").addEventListener("change", e => setTerrain(map, e.target.checked));
  document.getElementById("buildings-toggle").addEventListener("change", e => setBuildings(map, e.target.checked));
  document.getElementById("roads-toggle").addEventListener("change", e => setRoads(map, e.target.checked));
  document.getElementById("reset").addEventListener("click", () => { map.flyTo({ ...CONFIG.home, duration: 1800 }); ui.setPlace("Pas-de-Calais (62)", ...CONFIG.home.center); });
  document.getElementById("locate").addEventListener("click", () => {
    if (!navigator.geolocation) return ui.notify("Géolocalisation indisponible.");
    ui.setStatus("Recherche de votre position…");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      map.flyTo({ center: [coords.longitude, coords.latitude], zoom: 15, pitch: 62, duration: 2200 });
      ui.setPlace("Votre position", coords.longitude, coords.latitude); ui.setStatus("Position localisée");
    }, () => { ui.setStatus("Géolocalisation indisponible"); ui.notify("Autorisez la géolocalisation dans le navigateur."); }, { enableHighAccuracy: true, timeout: 10000 });
  });
}