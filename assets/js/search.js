import { CONFIG } from "./config.js";
async function searchBan(query) {
  const url = new URL("https://api-adresse.data.gouv.fr/search/");
  url.search = new URLSearchParams({ q: query, limit: "5" });
  const response = await fetch(url);
  if (!response.ok) throw new Error("BAN HTTP " + response.status);
  return (await response.json()).features || [];
}
async function searchPhoton(query) {
  const url = new URL(CONFIG.geocoderUrl);
  url.search = new URLSearchParams({ q: query, limit: "5", lang: "fr" });
  const response = await fetch(url);
  if (!response.ok) throw new Error("Photon HTTP " + response.status);
  return (await response.json()).features || [];
}
export function setupSearch(map, { setPlace, setStatus, notify }) {
  const form = document.getElementById("search-form"), input = document.getElementById("search-input");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const query = input.value.trim(); if (!query) return;
    const button = form.querySelector("button"); button.disabled = true; setStatus("Recherche BAN / Photon…");
    try {
      let features = [];
      try { features = await searchBan(query); } catch (error) { console.warn("EarthView BAN", error); }
      let feature = features[0];
      if (!feature) {
        features = await searchPhoton(query);
        feature = features[0];
      }
      if (!feature) { notify("Aucun lieu trouvé."); setStatus("Aucun résultat"); return; }
      const [lng, lat] = feature.geometry.coordinates, p = feature.properties || {};
      const name = p.label || [p.name, p.city, p.state, p.country].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 3).join(", ");
      map.flyTo({ center: [lng, lat], zoom: 15, pitch: 62, duration: 2200 });
      setPlace(name || query, lng, lat);
      setStatus(p.label ? "Adresse trouvée · BAN" : "Lieu trouvé · Photon");
    } catch (error) { console.error(error); notify("Services de recherche indisponibles."); setStatus("Recherche indisponible"); }
    finally { button.disabled = false; }
  });
}
