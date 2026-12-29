import * as THREE from "three";
import { getSurfaceTexture } from "./materials.js";

const groundTexture = getSurfaceTexture("grass");
groundTexture.repeat.set(24, 24);
groundTexture.anisotropy = 16;
const groundBump = groundTexture.clone();
groundBump.colorSpace = THREE.NoColorSpace;
groundBump.needsUpdate = true;

const API = "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json";
const RESOURCE = "ign_rge_alti_wld";
const CHUNK_SIZE = 256;
const GRID = 64;
const STEP = CHUNK_SIZE / GRID;
const ANCHOR = { lat: 50.53071, lon: 2.63947 };
const chunks = new Map();
const queue = [];
let loading = false;
let baseAltitude = null;
let fallback;
let statusNode;
let lastTerrainMessage = "Connexion aux services IGN…";
function updateTerrainStatus() {
  if (!statusNode) return;
  const ready = [...chunks.values()].filter(c => c.status === "ready").length;
  const pending = [...chunks.values()].filter(c => c.status === "loading").length;
  const errors = [...chunks.values()].filter(c => c.status === "error").length;
  if (ready) statusNode.textContent = "Relief IGN RGE ALTI · " + ready + " tuiles · sol naturel détaillé";
  else if (pending) statusNode.textContent = "Téléchargement du relief IGN… (" + pending + " en cours)";
  else if (errors) statusNode.textContent = lastTerrainMessage + " · " + errors + " erreur(s)";
}

function tileKey(x, z) { return x + ":" + z; }

function makeFallback() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshBasicMaterial({ map: groundTexture, color: 0xffffff, fog: true, toneMapped: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1;
  mesh.receiveShadow = true;
  return mesh;
}
function makeTerrainMesh(tx, tz, elevations) {
  const geometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, GRID, GRID);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const zIndex = Math.floor(i / (GRID + 1));
    const xIndex = i % (GRID + 1);
    const altitude = elevations[zIndex * (GRID + 1) + xIndex];
    position.setY(i, Number.isFinite(altitude) ? altitude - baseAltitude : 0);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    map: groundTexture, bumpMap: groundBump, bumpScale: 0.16, color: 0xffffff, roughness: 1, metalness: 0
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(tx * CHUNK_SIZE, 0, tz * CHUNK_SIZE);
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  return mesh;
}
async function fetchElevationGrid(tx, tz) {
  const lons = [], lats = [];
  const centerX = tx * CHUNK_SIZE, centerZ = tz * CHUNK_SIZE;
  const longitudeScale = 111320 * Math.cos(ANCHOR.lat * Math.PI / 180);
  for (let row = 0; row <= GRID; row++) {
    const localZ = -CHUNK_SIZE / 2 + row * STEP;
    for (let col = 0; col <= GRID; col++) {
      const localX = -CHUNK_SIZE / 2 + col * STEP;
      lons.push((ANCHOR.lon + (centerX + localX) / longitudeScale).toFixed(7));
      lats.push((ANCHOR.lat + (centerZ + localZ) / 111320).toFixed(7));
    }
  }
  const response = await fetch(API, {
    method: "POST",
    headers: { "accept": "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      lon: lons.join("|"), lat: lats.join("|"), resource: RESOURCE,
      delimiter: "|", indent: "false", measures: "false", zonly: "true"
    }),
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error("IGN altimétrie HTTP " + response.status);
  const data = await response.json();
  const values = (data.elevations || data.results || []).map(item =>
    typeof item === "number" ? item : Number(item.z ?? item.elevation)
  );
  if (values.length !== (GRID + 1) * (GRID + 1) || values.some(value => !Number.isFinite(value))) {
    throw new Error("Réponse IGN incomplète : grille d'altitude invalide.");
  }
  return values;
}
function heightAt(x, z) {
  const tx = Math.floor((x + CHUNK_SIZE / 2) / CHUNK_SIZE);
  const tz = Math.floor((z + CHUNK_SIZE / 2) / CHUNK_SIZE);
  const chunk = chunks.get(tileKey(tx, tz));
  if (!chunk?.elevations || baseAltitude === null) return 0;
  const localX = x - tx * CHUNK_SIZE + CHUNK_SIZE / 2;
  const localZ = z - tz * CHUNK_SIZE + CHUNK_SIZE / 2;
  const gx = THREE.MathUtils.clamp(localX / STEP, 0, GRID);
  const gz = THREE.MathUtils.clamp(localZ / STEP, 0, GRID);
  const x0 = Math.floor(gx), z0 = Math.floor(gz);
  const x1 = Math.min(GRID, x0 + 1), z1 = Math.min(GRID, z0 + 1);
  const fx = gx - x0, fz = gz - z0;
  const at = (ix, iz) => chunk.elevations[iz * (GRID + 1) + ix];
  const a = THREE.MathUtils.lerp(at(x0,z0), at(x1,z0), fx);
  const b = THREE.MathUtils.lerp(at(x0,z1), at(x1,z1), fx);
  return THREE.MathUtils.lerp(a, b, fz) - baseAltitude;
}
async function pumpQueue(scene) {
  if (loading) return;
  loading = true;
  while (queue.length) {
    const item = queue.shift();
    const key = tileKey(item.tx, item.tz);
    const state = chunks.get(key);
    if (!state || state.status !== "queued") continue;
    state.status = "loading";
    updateTerrainStatus();
    try {
      const elevations = await fetchElevationGrid(item.tx, item.tz);
      if (baseAltitude === null) baseAltitude = elevations[Math.floor(elevations.length / 2)];
      state.elevations = elevations;
      state.mesh = makeTerrainMesh(item.tx, item.tz, elevations);
      scene.add(state.mesh);
      state.status = "ready";
      if (fallback) { scene.remove(fallback); fallback.geometry.dispose(); fallback.material.dispose(); fallback = null; }
      updateTerrainStatus();
    } catch (error) {
      state.status = "error";
      lastTerrainMessage = "Relief IGN indisponible : " + error.message;
      console.warn("EarthView terrain IGN", error);
      updateTerrainStatus();
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  loading = false;
  updateTerrainStatus();
}
export function createWorld(scene) {
  statusNode = document.getElementById("terrain-status");
  fallback = makeFallback();
  scene.add(fallback);
  const sun = new THREE.DirectionalLight(0xffe6c1, 1.8);
  sun.position.set(-80, 140, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -90;
  sun.shadow.camera.right = sun.shadow.camera.top = 90;
  scene.add(sun);
  const ambient = new THREE.HemisphereLight(0xd9eaff, 0x536044, 0.7);
  scene.add(ambient);

  function update(position) {
    const centerX = Math.floor((position.x + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const centerZ = Math.floor((position.z + CHUNK_SIZE / 2) / CHUNK_SIZE);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const tx = centerX + dx, tz = centerZ + dz, key = tileKey(tx, tz);
      const existing = chunks.get(key);
      if (!existing) {
        chunks.set(key, { status: "queued", mesh: null, elevations: null });
        queue.push({ tx, tz, distance: dx * dx + dz * dz });
      } else if (existing.status === "error") {
        existing.status = "queued";
        queue.push({ tx, tz, distance: dx * dx + dz * dz });
      }
    }
    queue.sort((a,b) => a.distance - b.distance);
    for (const [key, chunk] of chunks) {
      const [tx,tz] = key.split(":").map(Number);
      if (Math.abs(tx-centerX) > 2 || Math.abs(tz-centerZ) > 2) {
        if (chunk.mesh) {
          scene.remove(chunk.mesh);
          chunk.mesh.geometry.dispose();
          chunk.mesh.material.dispose();
        }
        chunks.delete(key);
      }
    }
    updateTerrainStatus();
    pumpQueue(scene);
  }
  function isAreaReady(x, z, radius = 0) {
    if (radius <= 0) {
      const tx = Math.floor((x + CHUNK_SIZE / 2) / CHUNK_SIZE);
      const tz = Math.floor((z + CHUNK_SIZE / 2) / CHUNK_SIZE);
      return chunks.get(tileKey(tx, tz))?.status === "ready";
    }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const px = x + dx * radius;
      const pz = z + dz * radius;
      const tx = Math.floor((px + CHUNK_SIZE / 2) / CHUNK_SIZE);
      const tz = Math.floor((pz + CHUNK_SIZE / 2) / CHUNK_SIZE);
      if (chunks.get(tileKey(tx, tz))?.status !== "ready") return false;
    }
    return true;
  }
  function dispose() {
    queue.length = 0;
    for (const chunk of chunks.values()) {
      if (chunk.mesh) {
        scene.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        chunk.mesh.material.dispose();
      }
    }
    chunks.clear();
    groundBump.dispose();
    if (fallback) {
      scene.remove(fallback);
      fallback.geometry.dispose();
      fallback.material.dispose();
      fallback = null;
    }
    scene.remove(sun, ambient);
    updateTerrainStatus();
  }
  return { sun, ambient, heightAt, update, isAreaReady, dispose, get baseAltitude() { return baseAltitude; } };
}
