import * as THREE from "three";
import { getSurfaceTexture } from "./materials.js?build=0019";

const groundTexture = getSurfaceTexture("grass");
groundTexture.repeat.set(24, 24);
groundTexture.anisotropy = 16;
const groundBump = groundTexture.clone();
groundBump.colorSpace = THREE.NoColorSpace;
groundBump.needsUpdate = true;

const API = "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json";
const RESOURCE = "ign_rge_alti_wld";
const ORTHO_WMS = "https://data.geopf.fr/wms-r/wms";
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
  if (ready) {
    const ortho = [...chunks.values()].filter(c => c.status === "ready" && c.texture).length;
    statusNode.textContent = "IGN RGE ALTI · " + ready + " tuiles · BD ORTHO " + ortho + "/" + ready + " chargées";
  }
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
function orthophotoUrl(tx, tz) {
  const longitudeScale = 111320 * Math.cos(ANCHOR.lat * Math.PI / 180);
  const centerLon = ANCHOR.lon + (tx * CHUNK_SIZE) / longitudeScale;
  const centerLat = ANCHOR.lat + (tz * CHUNK_SIZE) / 111320;
  const halfLon = (CHUNK_SIZE / 2) / longitudeScale;
  const halfLat = (CHUNK_SIZE / 2) / 111320;
  const params = new URLSearchParams({
    SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetMap",
    LAYERS: "HR.ORTHOIMAGERY.ORTHOPHOTOS", STYLES: "",
    CRS: "CRS:84",
    BBOX: [centerLon-halfLon, centerLat-halfLat, centerLon+halfLon, centerLat+halfLat].join(","),
    WIDTH: "1024", HEIGHT: "1024", FORMAT: "image/jpeg"
  });
  return ORTHO_WMS + "?" + params.toString();
}

async function loadOrthophoto(tx, tz, state) {
  const controller = new AbortController();
  state.imageController = controller;
  let bitmap = null;
  try {
    const response = await fetch(orthophotoUrl(tx, tz), { signal: controller.signal });
    if (!response.ok) throw new Error("IGN BD ORTHO HTTP " + response.status);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("image")) throw new Error("Le flux IGN n’a pas renvoyé une image.");
    const blob = await response.blob();
    bitmap = await createImageBitmap(blob, { imageOrientation: "flipY" });
    if (controller.signal.aborted || chunks.get(tileKey(tx, tz)) !== state || !state.mesh) {
      bitmap.close();
      return;
    }
    const texture = new THREE.Texture(bitmap);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 8;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    state.bitmap = bitmap;
    state.texture = texture;
    state.mesh.material.map = texture;
    state.mesh.material.bumpMap = null;
    state.mesh.material.bumpScale = 0;
    state.mesh.material.color.set(0xffffff);
    state.mesh.material.needsUpdate = true;
    updateTerrainStatus();
  } catch (error) {
    if (error.name !== "AbortError") console.warn("EarthView BD ORTHO indisponible pour la tuile", tx, tz, error);
    if (bitmap) bitmap.close();
  } finally {
    if (state.imageController === controller) state.imageController = null;
  }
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
      loadOrthophoto(item.tx, item.tz, state);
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
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 5;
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
        chunks.set(key, { status: "queued", mesh: null, elevations: null, texture: null, bitmap: null, imageController: null });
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
        if (chunk.imageController) chunk.imageController.abort();
        if (chunk.texture) chunk.texture.dispose();
        if (chunk.bitmap) chunk.bitmap.close();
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
    const minTx = Math.floor((x - radius + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const maxTx = Math.floor((x + radius + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const minTz = Math.floor((z - radius + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const maxTz = Math.floor((z + radius + CHUNK_SIZE / 2) / CHUNK_SIZE);
    for (let tz = minTz; tz <= maxTz; tz++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (chunks.get(tileKey(tx, tz))?.status !== "ready") return false;
      }
    }
    return true;
  }
  function dispose() {
    queue.length = 0;
    for (const chunk of chunks.values()) {
      if (chunk.imageController) chunk.imageController.abort();
      if (chunk.texture) chunk.texture.dispose();
      if (chunk.bitmap) chunk.bitmap.close();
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
