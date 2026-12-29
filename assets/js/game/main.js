import * as THREE from "three";
const BUILD_NUMBER = "0011";
import { createWorld } from "./world.js?build=0011";
import { createPlayer } from "./player.js?build=0011";
import { createRealFeatures } from "./features.js?build=0011";
import { createWeather } from "./weather.js?build=0011";

const $ = id => document.getElementById(id);
const status = $("game-status");
const buildLabel = $("build-number");
if (buildLabel) buildLabel.textContent = `BUILD #${BUILD_NUMBER}`;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$("game").prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 180, 900);
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1800);
const world = createWorld(scene);
const player = createPlayer(scene, camera, renderer.domElement, world);
const realFeatures = createRealFeatures(scene, world);
const weather = createWeather(scene);
const clock = new THREE.Clock();
let frame = 0;
let running = true;
let animationId = 0;
let environmentTimer = 0;

function updateEnvironment() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const daylight = Math.max(0, Math.sin((hour - 6) / 12 * Math.PI));
  const elevation = Math.sin((hour - 6) / 12 * Math.PI);
  world.sun.position.set(Math.cos((hour - 12) / 12 * Math.PI) * 180, Math.max(12, elevation * 190), 80);
  world.sun.intensity = 0.35 + daylight * 2.0;
  world.ambient.intensity = 0.72 + daylight * 0.55;
  const sky = new THREE.Color().setHSL(0.57, 0.35, 0.18 + daylight * 0.38);
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
  $("world-clock").textContent = now.toLocaleTimeString("fr-FR");
  $("day-phase").textContent = hour < 6 || hour >= 21 ? "Nuit" : hour < 8 ? "Aube" : hour > 18 ? "Crépuscule" : "Jour";
}
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
}
window.addEventListener("resize", resize);
$("camera-mode").addEventListener("click", () => {
  player.toggleCamera();
  $("camera-mode").textContent = player.mode === "first" ? "Vue : première personne" : "Vue : troisième personne";
});
$("start-game").addEventListener("click", () => {
  player.requestPointerLock();
  $("start-game").hidden = true;
});
renderer.domElement.addEventListener("click", () => {
  if (!player.isLocked) player.requestPointerLock();
});
document.addEventListener("pointerlockchange", () => {
  player.isLocked = document.pointerLockElement === renderer.domElement;
  $("start-game").hidden = player.isLocked;
  if (!player.isLocked) $("start-game").textContent = "Cliquer pour reprendre";
});
document.addEventListener("keydown", event => {
  if (event.code === "Escape") $("start-game").hidden = false;
});
updateEnvironment();
environmentTimer = window.setInterval(updateEnvironment, 30000);
status.textContent = "Monde local chargé · moteur 3D actif";
$("location-label").textContent = "Béthune · centre-ville (zone de test)";
function animate() {
  if (!running) return;
  animationId = requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  player.update(delta, realFeatures.collides);
  weather.update(player.position, delta);
  if ((frame++ % 3) === 0) world.update(player.position);
  if ((frame % 30) === 0) realFeatures.update(player.position);
  renderer.render(scene, camera);
}
animate();
window.addEventListener("pagehide", () => {
  running = false;
  cancelAnimationFrame(animationId);
  clearInterval(environmentTimer);
  realFeatures.dispose();
  weather.dispose();
  player.dispose();
  world.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}, { once: true });
