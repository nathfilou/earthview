const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const cache = new Map();
let activeRequest;
let debounceTimer;
let onWeather = () => {};

const CONDITIONS = {
  0: ["Ciel dégagé", "☀"], 1: ["Principalement dégagé", "🌤"], 2: ["Partiellement nuageux", "⛅"],
  3: ["Couvert", "☁"], 45: ["Brouillard", "🌫"], 48: ["Brouillard givrant", "🌫"],
  51: ["Bruine légère", "🌦"], 53: ["Bruine modérée", "🌦"], 55: ["Bruine dense", "🌧"],
  56: ["Bruine verglaçante", "🌧"], 57: ["Bruine verglaçante dense", "🌧"],
  61: ["Pluie faible", "🌧"], 63: ["Pluie modérée", "🌧"], 65: ["Forte pluie", "🌧"],
  66: ["Pluie verglaçante", "🌧"], 67: ["Forte pluie verglaçante", "🌧"],
  71: ["Neige faible", "🌨"], 73: ["Neige modérée", "🌨"], 75: ["Forte neige", "❄"],
  77: ["Grains de neige", "🌨"], 80: ["Averses faibles", "🌦"], 81: ["Averses modérées", "🌧"],
  82: ["Fortes averses", "⛈"], 85: ["Averses de neige", "🌨"], 86: ["Fortes averses de neige", "❄"],
  95: ["Orage", "⛈"], 96: ["Orage et grêle", "⛈"], 99: ["Orage violent et grêle", "⛈"]
};

function render(data) {
  const current = data.current;
  const [description, icon] = CONDITIONS[current.weather_code] || ["Conditions inconnues", "🌡"];
  document.getElementById("weather-icon").textContent = icon;
  document.getElementById("weather-temp").textContent = Math.round(current.temperature_2m) + "°";
  document.getElementById("weather-description").textContent = description;
  document.getElementById("weather-feels").textContent = Math.round(current.apparent_temperature) + "°";
  document.getElementById("weather-wind").textContent = Math.round(current.wind_speed_10m) + " km/h";
  document.getElementById("weather-clouds").textContent = Math.round(current.cloud_cover) + "%";
  document.getElementById("weather-rain").textContent = Number(current.precipitation).toFixed(1) + " mm";
  const time = new Date(current.time);
  document.getElementById("weather-updated").textContent = "Modèle météo · " + time.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  onWeather({ code: current.weather_code, wind: current.wind_speed_10m, timezone: data.timezone, clouds: current.cloud_cover,
    precipitation: current.precipitation, temperature: current.temperature_2m, isDay: current.is_day });
}

async function load(lat, lon) {
  const key = lat.toFixed(1) + "," + lon.toFixed(1);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.time < 10 * 60 * 1000) { render(cached.data); return; }
  activeRequest?.abort();
  const controller = new AbortController();
  activeRequest = controller;
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    latitude: lat.toFixed(2), longitude: lon.toFixed(2),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m",
    timezone: "auto"
  });
  const response = await fetch(url, { signal: controller.signal });
  if (!response.ok) throw new Error("Météo momentanément indisponible");
  const data = await response.json();
  if (!data.current) throw new Error("Réponse météo incomplète");
  if (activeRequest === controller) {
    cache.set(key, { time: Date.now(), data });
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    render(data);
  }
}

export function setWeatherEffectHandler(handler) { onWeather = typeof handler === "function" ? handler : () => {}; }

export function updateWeather(lat, lon) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(async () => {
    const status = document.getElementById("weather-updated");
    status.textContent = "Actualisation météo…";
    try { await load(lat, lon); }
    catch (error) {
      if (error.name !== "AbortError") {
        console.warn("EarthView weather:", error);
        status.textContent = "Météo indisponible pour le moment";
      }
    }
  }, 900);
}
