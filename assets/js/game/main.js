import * as THREE from "three";
import { createWorld } from "./world.js";
import { createPlayer } from "./player.js";
import { createRealFeatures } from "./features.js";

const $ = id => document.getElementById(id);
const status = $("game-status");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$("game").prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 100, 520);
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 1800);
const world = createWorld(scene);
const player = createPlayer(scene, camera, renderer.domElement, world);
const realFeatures = createRealFeatures(scene, world);
const clock = new THREE.Clock();
let frame = 0;

function updateEnvironment() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const daylight = Math.max(0, Math.sin((hour - 6) / 12 * Math.PI));
  const elevation = Math.sin((hour - 6) / 12 * Math.PI);
  world.sun.position.set(Math.cos((hour - 12) / 12 * Math.PI) * 180, Math.max(12, elevation * 190), 80);
  world.sun.intensity = 0.15 + daylight * 2.2;
  world.ambient.intensity = 0.22 + daylight * 0.62;
  const sky = new THREE.Color().setHSL(0.57, 0.35, 0.12 + daylight * 0.42);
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
setInterval(updateEnvironment, 30000);
status.textContent = "Monde local chargé · moteur 3D actif";
$("location-label").textContent = "Pas-de-Calais · France (zone de test)";
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  player.update(delta);
  if ((frame++ % 3) === 0) world.update(player.position);
  if ((frame % 30) === 0) realFeatures.update(player.position);
  renderer.render(scene, camera);
}
animate();
