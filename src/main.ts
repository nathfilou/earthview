import * as THREE from "three";
import "./style.css";

const mount = document.querySelector<HTMLElement>("#world");
const status = document.querySelector<HTMLElement>("#status");

if (!mount || !status) {
  throw new Error("EarthView: required application elements are missing.");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color("#101820");

const camera = new THREE.PerspectiveCamera(
  45,
  mount.clientWidth / Math.max(mount.clientHeight, 1),
  0.1,
  100
);
camera.position.set(0, 0, 4.2);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(mount.clientWidth, mount.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.append(renderer.domElement);

const ambient = new THREE.AmbientLight(0xffffff, 1.8);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(4, 3, 5);
scene.add(sun);

const earthGeometry = new THREE.SphereGeometry(1, 96, 64);
const earthMaterial = new THREE.MeshStandardMaterial({
  color: "#356b83",
  roughness: 1,
  metalness: 0
});
const earth = new THREE.Mesh(earthGeometry, earthMaterial);
scene.add(earth);

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(1.025, 96, 64),
  new THREE.MeshBasicMaterial({
    color: "#5da9d6",
    transparent: true,
    opacity: 0.08,
    side: THREE.BackSide
  })
);
scene.add(atmosphere);

let frame = 0;
let dragging = false;
let previousX = 0;
let previousY = 0;
let targetRotationX = 0;
let targetRotationY = 0;

renderer.domElement.addEventListener("pointerdown", (event) => {
  dragging = true;
  previousX = event.clientX;
  previousY = event.clientY;
  renderer.domElement.setPointerCapture(event.pointerId);
});

renderer.domElement.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  targetRotationY += (event.clientX - previousX) * 0.005;
  targetRotationX += (event.clientY - previousY) * 0.005;
  targetRotationX = THREE.MathUtils.clamp(targetRotationX, -1.45, 1.45);
  previousX = event.clientX;
  previousY = event.clientY;
});

renderer.domElement.addEventListener("pointerup", () => {
  dragging = false;
});

renderer.domElement.addEventListener("wheel", (event) => {
  camera.position.z = THREE.MathUtils.clamp(
    camera.position.z + event.deltaY * 0.002,
    1.8,
    8
  );
}, { passive: true });

function resize() {
  const width = mount.clientWidth;
  const height = Math.max(mount.clientHeight, 1);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(mount);

function animate() {
  frame = requestAnimationFrame(animate);
  if (!dragging) targetRotationY += 0.0007;
  earth.rotation.x += (targetRotationX - earth.rotation.x) * 0.08;
  earth.rotation.y += (targetRotationY - earth.rotation.y) * 0.08;
  atmosphere.rotation.copy(earth.rotation);
  renderer.render(scene, camera);
}

status.textContent = "Moteur 3D prêt · globe de démonstration · aucune donnée réelle chargée";
animate();

window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(frame);
  resizeObserver.disconnect();
  earthGeometry.dispose();
  earthMaterial.dispose();
  atmosphere.geometry.dispose();
  (atmosphere.material as THREE.Material).dispose();
  renderer.dispose();
});
