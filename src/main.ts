import maplibregl, { type Map as MapLibreMap, type MapLayerMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";

const mapElement = document.querySelector<HTMLElement>("#map");
const statusElement = document.querySelector<HTMLElement>("#status");
const placeName = document.querySelector<HTMLElement>("#place-name");
const placeCoords = document.querySelector<HTMLElement>("#place-coords");
const toast = document.querySelector<HTMLElement>("#toast");
const searchForm = document.querySelector<HTMLFormElement>("#search-form");
const searchInput = document.querySelector<HTMLInputElement>("#search-input");

if (!mapElement || !statusElement || !placeName || !placeCoords || !toast || !searchForm || !searchInput) {
  throw new Error("EarthView: interface incomplete.");
}

const FRANCE = { center: [1.89, 46.6] as [number, number], zoom: 5.25, pitch: 48, bearing: -8 };
const map = new maplibregl.Map({
  container: mapElement,
  style: "https://tiles.openfreemap.org/styles/liberty",
  center: FRANCE.center,
  zoom: FRANCE.zoom,
  pitch: FRANCE.pitch,
  bearing: FRANCE.bearing,
  maxPitch: 85,
  minZoom: 1.2,
  maxZoom: 19,
  hash: true,
  attributionControl: false,
  canvasContextAttributes: { antialias: true }
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
map.addControl(new maplibregl.GlobeControl(), "bottom-right");
map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

let toastTimer = 0;
function notify(message: string) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3200);
}

function coordinates(lng: number, lat: number) {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  placeCoords.textContent = `${Math.abs(lat).toFixed(4)}° ${ns} · ${Math.abs(lng).toFixed(4)}° ${ew}`;
}

function setPlace(name: string, lng: number, lat: number) {
  placeName.textContent = name;
  coordinates(lng, lat);
}

function addTerrain() {
  if (!map.getSource("earthview-dem")) {
    map.addSource("earthview-dem", {
      type: "raster-dem",
      url: "https://demotiles.maplibre.org/terrain-tiles/tiles.json",
      tileSize: 256,
      maxzoom: 12
    });
  }
  map.setTerrain({ source: "earthview-dem", exaggeration: 1.15 });
}

function removeTerrain() {
  map.setTerrain(null);
}

function addBuildings() {
  const style = map.getStyle();
  const buildingLayer = style.layers.find((layer) =>
    layer.type === "fill" && (layer.id.includes("building") || layer["source-layer"] === "building")
  );
  if (!buildingLayer || !buildingLayer.source || map.getLayer("earthview-3d-buildings")) return;
  const source = buildingLayer.source;
  const sourceLayer = buildingLayer["source-layer"];
  map.addLayer({
    id: "earthview-3d-buildings",
    type: "fill-extrusion",
    source,
    ...(sourceLayer ? { "source-layer": sourceLayer } : {}),
    minzoom: 13,
    filter: ["all", ["==", ["geometry-type"], "Polygon"]],
    paint: {
      "fill-extrusion-color": [
        "interpolate", ["linear"], ["coalesce", ["get", "render_height"], ["get", "height"], 8],
        0, "#9aa7ad", 30, "#c2b9a7", 100, "#8d9ba4"
      ],
      "fill-extrusion-height": ["max", 3, ["coalesce", ["get", "render_height"], ["get", "height"], 8]],
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0],
      "fill-extrusion-opacity": 0.88,
      "fill-extrusion-vertical-gradient": true
    }
  }, findLabelLayer());
}

function findLabelLayer(): string | undefined {
  return map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
}

function setBuildingsVisible(visible: boolean) {
  const layer = map.getLayer("earthview-3d-buildings");
  if (layer) map.setLayoutProperty("earthview-3d-buildings", "visibility", visible ? "visible" : "none");
}

function setRoadsVisible(visible: boolean) {
  for (const layer of map.getStyle().layers) {
    if (layer.type === "line" && /road|street|transport/i.test(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", visible ? "visible" : "none");
    }
  }
}

map.on("load", () => {
  addTerrain();
  addBuildings();
  setBuildingsVisible(document.querySelector<HTMLInputElement>("#buildings-toggle")?.checked ?? true);
  setRoadsVisible(document.querySelector<HTMLInputElement>("#roads-toggle")?.checked ?? true);
  statusElement.textContent = "Données cartographiques connectées";
  setPlace("France", FRANCE.center[0], FRANCE.center[1]);
  notify("Le monde réel est chargé. Zoomez pour découvrir les bâtiments 3D.");
});

map.on("style.load", () => {
  if (document.querySelector<HTMLInputElement>("#terrain-toggle")?.checked) addTerrain();
  if (document.querySelector<HTMLInputElement>("#buildings-toggle")?.checked) addBuildings();
  setBuildingsVisible(document.querySelector<HTMLInputElement>("#buildings-toggle")?.checked ?? true);
});

map.on("error", (event) => {
  if (event.error) {
    console.warn("EarthView map data:", event.error.message);
    statusElement.textContent = "Carte chargée avec certaines données indisponibles";
  }
});

map.on("moveend", () => {
  const center = map.getCenter();
  coordinates(center.lng, center.lat);
});

map.on("click", async (event: MapLayerMouseEvent) => {
  const features = map.queryRenderedFeatures(event.point);
  const feature = features.find((item) => item.layer.type === "fill-extrusion" || item.layer.id.toLowerCase().includes("building"));
  if (feature) {
    const properties = feature.properties ?? {};
    const label = properties.name || properties["name:fr"] || "Bâtiment cartographié";
    const height = properties.height ? ` · hauteur ${properties.height} m` : "";
    notify(`${String(label)}${height}`);
  }
});

document.querySelector<HTMLInputElement>("#terrain-toggle")?.addEventListener("change", (event) => {
  const enabled = (event.currentTarget as HTMLInputElement).checked;
  if (enabled) addTerrain(); else removeTerrain();
});

document.querySelector<HTMLInputElement>("#buildings-toggle")?.addEventListener("change", (event) => {
  const enabled = (event.currentTarget as HTMLInputElement).checked;
  if (enabled) addBuildings();
  setBuildingsVisible(enabled);
});

document.querySelector<HTMLInputElement>("#roads-toggle")?.addEventListener("change", (event) => {
  setRoadsVisible((event.currentTarget as HTMLInputElement).checked);
});

document.querySelector("#reset")?.addEventListener("click", () => {
  map.flyTo({ ...FRANCE, duration: 1800 });
  setPlace("France", FRANCE.center[0], FRANCE.center[1]);
});

document.querySelector("#locate")?.addEventListener("click", () => {
  if (!navigator.geolocation) return notify("La géolocalisation n'est pas disponible.");
  statusElement.textContent = "Recherche de votre position…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      map.flyTo({ center: [coords.longitude, coords.latitude], zoom: 15, pitch: 62, duration: 2200 });
      setPlace("Votre position", coords.longitude, coords.latitude);
      statusElement.textContent = "Position localisée";
    },
    () => {
      statusElement.textContent = "Géolocalisation indisponible";
      notify("Autorisez la géolocalisation dans votre navigateur.");
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;
  const submit = searchForm.querySelector<HTMLButtonElement>("button");
  if (submit) submit.disabled = true;
  statusElement.textContent = "Recherche du lieu…";
  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "5");
    url.searchParams.set("lang", "fr");
    const response = await fetch(url);
    if (!response.ok) throw new Error("Service de recherche indisponible");
    const data = await response.json() as { features?: Array<{ geometry: { coordinates: [number, number] }; properties: Record<string, string> }> };
    const result = data.features?.[0];
    if (!result) return notify("Aucun lieu trouvé. Essayez avec une autre recherche.");
    const [lng, lat] = result.geometry.coordinates;
    const p = result.properties;
    const name = [p.name, p.city, p.state, p.country].filter(Boolean).filter((value, index, array) => array.indexOf(value) === index).slice(0, 3).join(", ");
    map.flyTo({ center: [lng, lat], zoom: 15, pitch: 62, duration: 2200 });
    setPlace(name || query, lng, lat);
    statusElement.textContent = "Lieu trouvé";
  } catch (error) {
    console.error(error);
    notify("Impossible de contacter le service de recherche.");
    statusElement.textContent = "Recherche indisponible";
  } finally {
    if (submit) submit.disabled = false;
  }
});

window.addEventListener("beforeunload", () => map.remove());