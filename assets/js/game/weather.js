import * as THREE from "three";

const ANCHOR = { lat: 50.53071, lon: 2.63947 };
const API = "https://api.open-meteo.com/v1/forecast";
const PARTICLES = 850;

function describeWeather(code, rain, snow, clouds) {
  if (snow > 0.05 || code >= 71 && code <= 86) return "Neige";
  if (rain > 0.1 || code >= 51 && code <= 67 || code >= 80 && code <= 82) return "Pluie";
  if (code >= 95) return "Orage";
  if (code === 0) return "Ciel dégagé";
  if (code <= 3) return clouds > 65 ? "Nuageux" : "Éclaircies";
  if (code >= 45 && code <= 48) return "Brouillard";
  return "Temps variable";
}

export function createWeather(scene) {
  const statusNode = document.getElementById("weather-status");
  const positions = new Float32Array(PARTICLES * 3);
  const seed = i => {
    const value = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  for (let i = 0; i < PARTICLES; i++) {
    positions[i*3] = (seed(i*3)-0.5)*110;
    positions[i*3+1] = seed(i*3+1)*42;
    positions[i*3+2] = (seed(i*3+2)-0.5)*110;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xb9cbd9, size: 0.12, transparent: true, opacity: 0.72,
    depthWrite: false, sizeAttenuation: true
  });
  const precipitation = new THREE.Points(geometry, material);
  precipitation.frustumCulled = false;
  precipitation.visible = false;
  scene.add(precipitation);

  let weather = { temperature: null, apparent: null, rain: 0, snow: 0, clouds: 0, wind: 0, direction: 0, code: -1 };
  let lastFetch = 0, lastAttempt = 0, lastLat = NaN, lastLon = NaN, pending = false, disposed = false;
  let windX = 0, windZ = 0;

  async function refresh(position) {
    const lat = ANCHOR.lat + position.z / 111320;
    const lon = ANCHOR.lon + position.x / (111320 * Math.cos(ANCHOR.lat * Math.PI / 180));
    if (pending || Date.now()-lastAttempt < 60000 || (Date.now()-lastFetch < 600000 && Math.hypot((lat-lastLat)*111320,(lon-lastLon)*70000) < 1500)) return;
    pending = true;
    lastAttempt = Date.now();
    const params = new URLSearchParams({
      latitude: lat.toFixed(5), longitude: lon.toFixed(5),
      current: "temperature_2m,apparent_temperature,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m",
      timezone: "auto"
    });
    try {
      const response = await fetch(API + "?" + params.toString(), { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error("Open-Meteo HTTP " + response.status);
      const data = await response.json();
      const current = data.current || {};
      weather = {
        temperature: Number(current.temperature_2m),
        apparent: Number(current.apparent_temperature),
        rain: Number(current.rain || 0) + Number(current.showers || 0),
        snow: Number(current.snowfall || 0),
        clouds: Number(current.cloud_cover || 0),
        wind: Number(current.wind_speed_10m || 0),
        direction: Number(current.wind_direction_10m || 0),
        code: Number(current.weather_code ?? -1)
      };
      windX = Math.sin(weather.direction * Math.PI / 180) * weather.wind * 0.12;
      windZ = Math.cos(weather.direction * Math.PI / 180) * weather.wind * 0.12;
      const label = describeWeather(weather.code, weather.rain, weather.snow, weather.clouds);
      if (statusNode) statusNode.textContent = Number.isFinite(weather.temperature)
        ? label + " · " + Math.round(weather.temperature) + " °C · vent " + Math.round(weather.wind) + " km/h"
        : label;
      const active = weather.rain > 0.05 || weather.snow > 0.02;
      precipitation.visible = active;
      material.color.set(weather.snow > 0.02 ? 0xf0f5ff : 0xb9cbd9);
      material.size = weather.snow > 0.02 ? 0.2 : 0.11;
      material.opacity = weather.snow > 0.02 ? 0.86 : 0.68;
      if (scene.fog) scene.fog.far = weather.code >= 45 ? 260 : weather.rain > 0.1 || weather.snow > 0.02 ? 430 : 900 - weather.clouds * 1.8;
      lastFetch = Date.now();
      lastLat = lat; lastLon = lon;
    } catch (error) {
      console.warn("EarthView météo réelle indisponible :", error);
      if (statusNode && !lastFetch) statusNode.textContent = "Météo distante indisponible";
    } finally {
      pending = false;
    }
  }

  function update(position, delta) {
    if (disposed) return;
    refresh(position);
    if (!precipitation.visible) return;
    const attribute = geometry.attributes.position;
    const array = attribute.array;
    const falling = weather.snow > 0.02 ? 3.2 : 22;
    const drift = weather.snow > 0.02 ? 0.35 : 1;
    for (let i = 0; i < PARTICLES; i++) {
      const k = i * 3;
      array[k] += windX * delta * drift;
      array[k+1] -= falling * delta;
      array[k+2] += windZ * delta * drift;
      if (array[k+1] < 0 || Math.abs(array[k]-position.x) > 62 || Math.abs(array[k+2]-position.z) > 62) {
        array[k] = position.x + (seed(i*7+Math.floor(Date.now()/80))-0.5)*110;
        array[k+1] = 18 + seed(i*11+Math.floor(Date.now()/120))*28;
        array[k+2] = position.z + (seed(i*13+Math.floor(Date.now()/100))-0.5)*110;
      }
    }
    attribute.needsUpdate = true;
  }

  return {
    update,
    get current() { return weather; },
    dispose() {
      disposed = true;
      scene.remove(precipitation);
      geometry.dispose();
      material.dispose();
    }
  };
}
