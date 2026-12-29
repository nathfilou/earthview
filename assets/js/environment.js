const $ = id => document.getElementById(id);

function solarPosition(date, latitude, longitude) {
  const rad = Math.PI / 180;
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const L0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const M = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * rad;
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const C = (1.914602 - t * (0.004817 + 0.000014 * t)) * Math.sin(M)
    + (0.019993 - 0.000101 * t) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const trueLongitude = L0 + C;
  const omega = 125.04 - 1934.136 * t;
  const lambda = (trueLongitude - 0.00569 - 0.00478 * Math.sin(omega * rad)) * rad;
  const epsilon = (23.439291 - 0.0130042 * t + 0.00256 * Math.cos(omega * rad)) * rad;
  const declination = Math.asin(Math.sin(epsilon) * Math.sin(lambda));
  const y = Math.tan(epsilon / 2) ** 2;
  const L = L0 * rad;
  const equation = 4 / rad * (y * Math.sin(2 * L) - 2 * e * Math.sin(M)
    + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - 0.5 * y * y * Math.sin(4 * L)
    - 1.25 * e * e * Math.sin(2 * M));
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const solarMinutes = (minutes + equation + 4 * longitude) % 1440;
  const hourAngle = (solarMinutes / 4 - 180) * rad;
  const lat = latitude * rad;
  const elevation = Math.asin(Math.sin(lat) * Math.sin(declination)
    + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle));
  const azimuth = (Math.atan2(Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(lat) - Math.tan(declination) * Math.cos(lat)) / rad + 180) % 360;
  return { elevation: elevation / rad, azimuth };
}

function formatClock(date, timeZone) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(date);
}

export function setupEnvironment(map) {
  const clock = $("world-clock");
  const sunlight = $("sun-state");
  const effectsToggle = $("weather-effects-toggle");
  const canvas = document.createElement("canvas");
  canvas.className = "weather-particles";
  canvas.setAttribute("aria-hidden", "true");
  map.getContainer().appendChild(canvas);
  const ctx = canvas.getContext("2d", { alpha: true });
  let particles = [];
  let effect = "none";
  let wind = 0;
  let locationTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let animation = 0;
  let lastFrame = 0;

  function resize() {
    const rect = map.getContainer().getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particles = [];
    const count = effect === "rain" ? 75 : effect === "snow" ? 55 : 0;
    for (let i = 0; i < count; i++) particles.push(makeParticle(rect.width, rect.height));
  }
  function makeParticle(width, height) {
    return { x: Math.random() * width, y: Math.random() * height,
      speed: effect === "snow" ? 0.5 + Math.random() * 1.2 : 7 + Math.random() * 8,
      drift: (Math.random() - 0.5) * 1.4 };
  }
  function draw(now) {
    if (now - lastFrame < 33) { animation = requestAnimationFrame(draw); return; }
    lastFrame = now;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    if (effectsToggle?.checked && effect !== "none") {
      ctx.lineWidth = effect === "snow" ? 2 : 1;
      for (const p of particles) {
        p.x += p.drift + wind * 0.025;
        p.y += p.speed;
        if (p.y > h + 12) { p.y = -12; p.x = Math.random() * w; }
        if (p.x > w + 10) p.x = -10;
        if (p.x < -10) p.x = w + 10;
        ctx.beginPath();
        if (effect === "snow") {
          ctx.fillStyle = "rgba(245,250,255,.72)";
          ctx.arc(p.x, p.y, 1.2 + p.speed * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = "rgba(190,215,235,.38)";
          ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2 + wind * 0.08, p.y + 10 + p.speed);
          ctx.stroke();
        }
      }
    }
    animation = requestAnimationFrame(draw);
  }
  function setWeather(code, windSpeed = 0, timezone) {
    if (timezone && typeof timezone === "string") locationTimezone = timezone;
    wind = Math.max(-100, Math.min(100, windSpeed));
    const next = [71,73,75,77,85,86].includes(Number(code)) ? "snow"
      : [51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(Number(code)) ? "rain" : "none";
    if (next !== effect) { effect = next; resize(); }
    canvas.style.display = effectsToggle?.checked && effect !== "none" ? "block" : "none";
  }
  effectsToggle?.addEventListener("change", () => {
    canvas.style.display = effectsToggle.checked && effect !== "none" ? "block" : "none";
  });
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(map.getContainer());
  resize();
  animation = requestAnimationFrame(draw);

  function updateSun() {
    const center = map.getCenter();
    const now = new Date();
    const sun = solarPosition(now, center.lat, center.lng);
    const daylight = Math.max(0, Math.sin(Math.max(-6, sun.elevation) * Math.PI / 180));
    const intensity = 0.12 + daylight * 0.78;
    try {
      map.setLight({ anchor: "map", position: [1.5, sun.azimuth, 90 - sun.elevation],
        color: sun.elevation < -6 ? "#7890b4" : "#fff0d6", intensity });
      map.setSky({
        "sky-color": sun.elevation < -6 ? "#101a32" : sun.elevation < 8 ? "#d28b68" : "#78b8e8",
        "sky-horizon-blend": 0.35,
        "horizon-color": sun.elevation < -6 ? "#26334b" : "#d9c6ad",
        "horizon-fog-blend": 0.18,
        "fog-color": sun.elevation < -6 ? "#172238" : "#c7d7df",
        "fog-ground-blend": 0.12,
        "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0]
      });
    } catch (error) { console.debug("EarthView lighting API", error); }
    if (clock) clock.textContent = formatClock(now, locationTimezone);
    if (sunlight) sunlight.textContent = sun.elevation > 0
      ? "Jour · soleil à " + Math.round(sun.elevation) + "°"
      : sun.elevation > -6 ? "Crépuscule · " + Math.round(sun.elevation) + "°"
      : "Nuit · soleil sous l’horizon";
  }
  function applyGlobe() {
    try { map.setProjection({ type: "globe" }); } catch (error) { console.debug("Globe projection", error); }
  }
  map.on("style.load", () => { applyGlobe(); updateSun(); });
  map.on("moveend", updateSun);
  applyGlobe();
  updateSun();
  const interval = window.setInterval(updateSun, 30000);
  window.addEventListener("pagehide", () => {
    clearInterval(interval);
    cancelAnimationFrame(animation);
    resizeObserver.disconnect();
    canvas.remove();
  }, { once: true });
  return { setWeather };
}
