import { CONFIG } from "./config.js";
export function setupSearch(map, { setPlace, setStatus, notify }) {
  const form = document.getElementById("search-form"), input = document.getElementById("search-input");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const query = input.value.trim(); if (!query) return;
    const button = form.querySelector("button"); button.disabled = true; setStatus("Recherche du lieu…");
    try {
      const url = new URL(CONFIG.geocoderUrl);
      url.searchParams.set("q", query); url.searchParams.set("limit", "5"); url.searchParams.set("lang", "fr");
      const response = await fetch(url); if (!response.ok) throw new Error("Service de recherche indisponible");
      const feature = (await response.json()).features?.[0];
      if (!feature) { notify("Aucun lieu trouvé."); return; }
      const [lng, lat] = feature.geometry.coordinates, p = feature.properties || {};
      const name = [p.name, p.city, p.state, p.country].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 3).join(", ");
      map.flyTo({ center: [lng, lat], zoom: 15, pitch: 62, duration: 2200 }); setPlace(name || query, lng, lat); setStatus("Lieu trouvé");
    } catch (error) { console.error(error); notify("Service de recherche indisponible."); setStatus("Recherche indisponible"); }
    finally { button.disabled = false; }
  });
}