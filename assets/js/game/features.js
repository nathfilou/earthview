import * as THREE from "three";
import { getBuildingMaterials, getRoadMaterial } from "./materials.js";

const WFS = "https://data.geopf.fr/wfs/ows";
const ANCHOR = { lat: 50.53071, lon: 2.63947 };
const RADIUS = 220;
const MAX_BUILDINGS = 1400;
const MAX_ROADS = 1200;
const MAX_VEGETATION = 700;
const MAX_WATER = 250;
const REFRESH_DISTANCE = 140;

let activeKey = "";
let controller = null;
let root = null;
let statusNode = null;

const toLocal = ([lon, lat]) => ({
  x: (lon - ANCHOR.lon) * 111320 * Math.cos(ANCHOR.lat * Math.PI / 180),
  z: (lat - ANCHOR.lat) * 111320
});

function wfsUrl(typeName, bbox, count) {
  const params = new URLSearchParams({
    SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature",
    TYPENAMES: typeName, SRSNAME: "CRS:84",
    BBOX: bbox.join(",") + ",CRS:84", COUNT: String(count),
    OUTPUTFORMAT: "application/json"
  });
  return WFS + "?" + params.toString();
}

async function fetchLayerOptional(typeName, bbox, count, signal) {
  try { return await fetchLayer(typeName, bbox, count, signal); }
  catch (error) {
    if (error.name === "AbortError") throw error;
    console.warn("EarthView couche facultative indisponible :", typeName, error);
    return [];
  }
}

async function fetchLayer(typeName, bbox, count, signal) {
  const response = await fetch(wfsUrl(typeName, bbox, count), {
    signal, headers: { Accept: "application/geo+json, application/json" }
  });
  if (!response.ok) throw new Error("IGN WFS " + response.status + " (" + typeName + ")");
  const data = await response.json();
  if (!Array.isArray(data.features)) throw new Error("Réponse GeoJSON invalide (" + typeName + ")");
  return data.features;
}

// Données OSM réelles : noms de lieux, occupation du sol et voies ferrées.
// Requête directe depuis le navigateur : aucun transfert lourd ne passe par le VPS.
async function fetchOsm(bbox, signal) {
  const [west, south, east, north] = bbox;
  const box = [south, west, north, east].join(",");
  const query = "[out:json][timeout:18];(" +
    'way["landuse"](' + box + ');' +
    'way["natural"~"^(wood|scrub|water|wetland|heath)$"](' + box + ');' +
    'way["leisure"~"^(park|garden|golf_course|pitch|cemetery)$"](' + box + ');' +
    'way["railway"~"^(rail|tram|subway|light_rail)$"](' + box + ');' +
    'node["name"]["amenity"](' + box + ');' +
    'node["name"]["shop"](' + box + ');' +
    'node["name"]["tourism"](' + box + ');' +
    'node["name"]["historic"](' + box + ');' +
    'node["name"]["leisure"](' + box + ');' +
    ");out center geom;";
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 18000);
  const abortParent = () => timeout.abort();
  signal.addEventListener("abort", abortParent, { once: true });
  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: "data=" + encodeURIComponent(query),
      signal: timeout.signal
    });
    if (!response.ok) throw new Error("Overpass HTTP " + response.status);
    const data = await response.json();
    return Array.isArray(data.elements) ? data.elements : [];
  } catch (error) {
    if (signal.aborted) throw error;
    console.warn("EarthView OSM facultatif indisponible :", error);
    return [];
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abortParent);
  }
}

function polygonsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function linesOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "LineString") return [geometry.coordinates];
  if (geometry.type === "MultiLineString") return geometry.coordinates;
  return [];
}

function buildingHeight(properties) {
  const direct = Number(properties.hauteur ?? properties.HAUTEUR ?? properties.hauteur_maximale ?? properties.HAUTEUR_MAXIMALE ?? properties.height);
  if (Number.isFinite(direct) && direct >= 2 && direct <= 100) return direct;
  const levels = Number(properties.nombre_d_etages ?? properties.NOMBRE_D_ETAGES ?? properties.nb_etages ?? properties.NB_ETAGES);
  if (Number.isFinite(levels) && levels > 0 && levels <= 30) return Math.max(3, levels * 3);
  return 6;
}


function materialKind(value, fallback) {
  const material = String(value || "").toLowerCase();
  if (material.includes("brique") || material.includes("terre cuite")) return "brick";
  if (material.includes("pierre") || material.includes("moellon")) return "stone";
  if (material.includes("bois")) return "timber";
  if (material.includes("béton") || material.includes("beton")) return "concrete";
  if (material.includes("ardoise") || material.includes("schiste")) return "slate";
  if (material.includes("tuile") || material.includes("terre-cuite")) return "tile";
  if (material.includes("métal") || material.includes("metal") || material.includes("zinc")) return "metal";
  if (material.includes("enduit") || material.includes("crépi") || material.includes("crepi")) return "plaster";
  return fallback;
}

function buildingMaterialKinds(properties) {
  const wallValue = properties.materiaux_des_murs ?? properties.MATERIAUX_DES_MURS ?? properties.materiaux_murs;
  const roofValue = properties.materiaux_de_la_toiture ?? properties.MATERIAUX_DE_LA_TOITURE ?? properties.materiaux_toiture;
  const usage = String(properties.usage_1 ?? properties.USAGE_1 ?? "").toLowerCase();
  const wallFallback = usage.includes("industri") ? "concrete" : usage.includes("agricol") ? "stone" : "plaster";
  const roofFallback = usage.includes("industri") ? "metal" : "tile";
  return {
    wall: materialKind(wallValue, wallFallback),
    roof: materialKind(roofValue, roofFallback)
  };
}

function makeBuildingGeometry(feature, world) {
  const properties = feature.properties || {};
  const height = buildingHeight(properties);
  const geometries = [];
  for (const polygon of polygonsOf(feature.geometry)) {
    const outer = polygon[0];
    if (!outer || outer.length < 4) continue;
    const points = outer.map(toLocal);
    const center = points.reduce((a, p) => ({ x: a.x + p.x / points.length, z: a.z + p.z / points.length }), { x: 0, z: 0 });
    const shape = new THREE.Shape();
    shape.moveTo(points[0].x, -points[0].z);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, -points[i].z);
    shape.closePath();
    for (const hole of polygon.slice(1)) {
      if (!hole || hole.length < 4) continue;
      const ring = hole.map(toLocal);
      const path = new THREE.Path();
      path.moveTo(ring[0].x, -ring[0].z);
      for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].x, -ring[i].z);
      path.closePath();
      shape.holes.push(path);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, world.heightAt(center.x, center.z), 0);
    geometry.computeVertexNormals();
    geometries.push(geometry);
  }
  const materials = buildingMaterialKinds(properties);
  return { geometries, materialKey: materials.wall + "|" + materials.roof, materials };
}

function collectWindowMatrices(features, world) {
  const frames = [], glass = [];
  for (const feature of features) {
    const properties = feature.properties || {};
    const height = buildingHeight(properties);
    const usage = String(properties.usage_1 ?? properties.USAGE_1 ?? "").toLowerCase();
    if (usage.includes("industri") || usage.includes("hangar") || height < 3.2) continue;
    const floors = Math.max(1, Math.min(7, Math.floor(height / 3)));
    for (const polygon of polygonsOf(feature.geometry)) {
      const ring = polygon[0];
      if (!ring || ring.length < 4) continue;
      const points = ring.map(toLocal);
      let area = 0;
      for (let i = 0; i < points.length - 1; i++) area += points[i].x * points[i + 1].z - points[i + 1].x * points[i].z;
      const orientation = area >= 0 ? 1 : -1;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
        if (length < 4.2 || length > 80) continue;
        const tangent = new THREE.Vector3(dx / length, 0, dz / length);
        const normal = new THREE.Vector3(dz / length * orientation, 0, -dx / length * orientation);
        const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent);
        const count = Math.max(1, Math.floor((length - 1.4) / 3.8));
        const spacing = length / (count + 1);
        for (let floor = 0; floor < floors; floor++) {
          const y = world.heightAt((a.x + b.x) * 0.5, (a.z + b.z) * 0.5) + 1.15 + floor * 3.05;
          if (y > height + world.heightAt((a.x + b.x) * 0.5, (a.z + b.z) * 0.5) - 0.45) continue;
          for (let n = 1; n <= count; n++) {
            const distance = spacing * n;
            const center = new THREE.Vector3(a.x + tangent.x * distance, y, a.z + tangent.z * distance).addScaledVector(normal, 0.11);
            const frameScale = new THREE.Vector3(1.28, 1.58, 0.16);
            const glassScale = new THREE.Vector3(1.02, 1.27, 0.07);
            const framePosition = center.clone();
            const glassPosition = center.clone().addScaledVector(normal, 0.105);
            frames.push(new THREE.Matrix4().compose(framePosition, rotation, frameScale));
            glass.push(new THREE.Matrix4().compose(glassPosition, rotation, glassScale));
          }
        }
      }
    }
  }
  return { frames, glass };
}

function addWindowInstances(group, features, world) {
  const { frames, glass } = collectWindowMatrices(features, world);
  if (!frames.length) return;
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d0bd, roughness: 0.72, metalness: 0.08 });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x426477, roughness: 0.22, metalness: 0.28,
    emissive: 0x101b22, emissiveIntensity: 0.12
  });
  const frameMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), frameMaterial, frames.length);
  const glassMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glassMaterial, glass.length);
  frames.forEach((matrix, index) => frameMesh.setMatrixAt(index, matrix));
  glass.forEach((matrix, index) => glassMesh.setMatrixAt(index, matrix));
  frameMesh.instanceMatrix.needsUpdate = true;
  glassMesh.instanceMatrix.needsUpdate = true;
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  group.add(frameMesh, glassMesh);
}

function addTreeInstances(group, treeFeatures, world) {
  const points = treeFeatures.filter(feature => feature.geometry?.type === "Point" && feature.geometry.coordinates?.length >= 2).slice(0, 650);
  if (!points.length) return;
  const trunkGeometry = new THREE.CylinderGeometry(0.13, 0.2, 2.4, 6);
  const crownGeometry = new THREE.ConeGeometry(1.65, 4.4, 7);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x59402b, roughness: 1 });
  const crownMaterial = new THREE.MeshStandardMaterial({ color: 0x41633b, roughness: 1 });
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, points.length);
  const crowns = new THREE.InstancedMesh(crownGeometry, crownMaterial, points.length);
  const dummy = new THREE.Object3D();
  points.forEach((feature, index) => {
    const position = toLocal(feature.geometry.coordinates);
    const base = world.heightAt(position.x, position.z);
    const scale = 0.75 + ((index * 37) % 51) / 100;
    dummy.position.set(position.x, base + 1.2 * scale, position.z);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
    dummy.position.y = base + 4.0 * scale;
    dummy.rotation.y = (index * 2.399) % (Math.PI * 2);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);
    const shade = 0.82 + ((index * 13) % 30) / 100;
    crowns.setColorAt(index, new THREE.Color(0.28 * shade, 0.43 * shade, 0.25 * shade));
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  trunks.castShadow = true;
  group.add(trunks, crowns);
}

function roadWidth(properties) {
  const measured = Number(properties.largeur_de_chaussee ?? properties.LARGEUR_DE_CHAUSSEE);
  if (Number.isFinite(measured) && measured >= 1.5 && measured <= 35) return measured;
  const nature = String(properties.nature ?? properties.NATURE ?? "").toLowerCase();
  if (nature.includes("autoroute")) return 11;
  if (nature.includes("quasi")) return 8;
  if (nature.includes("nationale") || nature.includes("départementale")) return 7;
  if (nature.includes("chemin") || nature.includes("piste")) return 2.8;
  if (nature.includes("sentier")) return 1.2;
  return 4.2;
}

function areaColor(properties, water = false) {
  if (water) return 0x477f91;
  const nature = String(properties.nature ?? properties.NATURE ?? "").toLowerCase();
  if (nature.includes("forêt") || nature.includes("foret") || nature.includes("bois") || nature.includes("arbor")) return 0x294b32;
  if (nature.includes("haie")) return 0x3c6038;
  if (nature.includes("lande")) return 0x68734a;
  if (nature.includes("vigne") || nature.includes("verger")) return 0x647747;
  return 0x71834d;
}

function makeAreaGeometry(feature, world, offset = 0.16) {
  const geometries = [];
  for (const polygon of polygonsOf(feature.geometry)) {
    const outer = polygon[0];
    if (!outer || outer.length < 4) continue;
    const points = outer.map(toLocal);
    const shape = new THREE.Shape();
    shape.moveTo(points[0].x, -points[0].z);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, -points[i].z);
    shape.closePath();
    for (const hole of polygon.slice(1)) {
      if (!hole || hole.length < 4) continue;
      const ring = hole.map(toLocal);
      const path = new THREE.Path();
      path.moveTo(ring[0].x, -ring[0].z);
      for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].x, -ring[i].z);
      path.closePath();
      shape.holes.push(path);
    }
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      position.setY(i, world.heightAt(x, z) + offset);
    }
    geometry.computeVertexNormals();
    geometries.push(geometry);
  }
  return geometries;
}

function makeOsmLandcover(group, elements, world) {
  const buckets = new Map();
  for (const element of elements) {
    if (element.type !== "way" || !Array.isArray(element.geometry) || element.geometry.length < 4) continue;
    const tags = element.tags || {};
    const landuse = String(tags.landuse || "").toLowerCase();
    const natural = String(tags.natural || "").toLowerCase();
    const leisure = String(tags.leisure || "").toLowerCase();
    let color = null;
    if (["forest", "wood"].includes(landuse) || natural === "wood") color = 0x35543a;
    else if (["farmland", "farmyard", "orchard", "vineyard", "plant_nursery"].includes(landuse)) color = 0x77804d;
    else if (["meadow", "grass"].includes(landuse) || leisure === "garden" || leisure === "park") color = 0x607a4b;
    else if (natural === "scrub" || natural === "heath") color = 0x69764a;
    else if (natural === "wetland" || landuse === "basin") color = 0x526d61;
    else if (natural === "water" || tags.water) color = 0x3f7488;
    else if (["industrial", "commercial", "retail", "construction", "quarry"].includes(landuse)) color = 0x777b77;
    else if (leisure === "pitch") color = 0x4f7747;
    else if (leisure === "cemetery") color = 0x50694d;
    if (color === null) continue;
    const coordinates = element.geometry.map(point => [point.lon, point.lat]);
    const feature = { geometry: { type: "Polygon", coordinates: [coordinates] }, properties: tags };
    const geometries = makeAreaGeometry(feature, world, 0.19);
    if (!buckets.has(color)) buckets.set(color, []);
    buckets.get(color).push(...geometries);
  }
  for (const [color, geometries] of buckets) {
    const geometry = mergeGeometries(geometries);
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, roughness: 1, metalness: 0, side: THREE.DoubleSide
    }));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function addOsmRailways(group, elements, world) {
  const railPositions = [], sleeperPositions = [];
  const quad = (target, a, b, c, d) => target.push(...a, ...b, ...c, ...d);
  for (const element of elements) {
    if (element.type !== "way" || !element.tags?.railway || !Array.isArray(element.geometry)) continue;
    const line = element.geometry;
    for (let i = 1; i < line.length; i++) {
      const a = toLocal([line[i - 1].lon, line[i - 1].lat]);
      const b = toLocal([line[i].lon, line[i].lat]);
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      if (length < 0.5 || length > 500) continue;
      const nx = -dz / length, nz = dx / length;
      const y = (world.heightAt(a.x, a.z) + world.heightAt(b.x, b.z)) * 0.5;
      for (const side of [-1, 1]) {
        const offset = side * 0.72, half = 0.045;
        quad(railPositions,
          [a.x + nx * (offset-half), y+0.24, a.z + nz * (offset-half)],
          [a.x + nx * (offset+half), y+0.24, a.z + nz * (offset+half)],
          [b.x + nx * (offset-half), y+0.24, b.z + nz * (offset-half)],
          [b.x + nx * (offset+half), y+0.24, b.z + nz * (offset+half)]);
      }
      const sleepers = Math.max(1, Math.floor(length / 0.85));
      for (let s = 0; s <= sleepers; s++) {
        const t = s / sleepers;
        const cx = a.x + dx * t, cz = a.z + dz * t;
        const cy = y + 0.13;
        const halfLength = 0.11, halfWidth = 0.92;
        const px = dx / length * halfLength, pz = dz / length * halfLength;
        quad(sleeperPositions,
          [cx-px+nx*halfWidth,cy,cz-pz+nz*halfWidth],
          [cx-px-nx*halfWidth,cy,cz-pz-nz*halfWidth],
          [cx+px+nx*halfWidth,cy,cz+pz+nz*halfWidth],
          [cx+px-nx*halfWidth,cy,cz+pz-nz*halfWidth]);
      }
    }
  }
  const make = positions => {
    if (!positions.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const indices = [];
    for (let i = 0; i < positions.length / 3; i += 4) indices.push(i, i+2, i+1, i+2, i+3, i+1);
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };
  const sleepers = make(sleeperPositions);
  if (sleepers) {
    const mesh = new THREE.Mesh(sleepers, new THREE.MeshStandardMaterial({ color: 0x554331, roughness: 1, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const rails = make(railPositions);
  if (rails) {
    const mesh = new THREE.Mesh(rails, new THREE.MeshStandardMaterial({ color: 0x555d60, roughness: 0.38, metalness: 0.72, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
  }
}

function addOsmPlaceLabels(group, elements, world) {
  const candidates = elements.filter(element =>
    element.type === "node" && element.tags?.name &&
    (element.tags.amenity || element.tags.shop || element.tags.tourism || element.tags.historic || element.tags.leisure)
  ).slice(0, 65);
  for (const element of candidates) {
    const position = toLocal([element.lon, element.lat]);
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 112;
    const context = canvas.getContext("2d");
    context.fillStyle = "rgba(13, 23, 21, 0.86)";
    context.beginPath();
    context.roundRect(4, 4, 504, 104, 18);
    context.fill();
    context.strokeStyle = "rgba(225, 235, 219, 0.55)";
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = "#f3f4e9";
    context.font = "600 38px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    let name = String(element.tags.name);
    while (context.measureText(name).width > 460 && name.length > 8) name = name.slice(0, -2) + "…";
    context.fillText(name, 256, 56);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, sizeAttenuation: true });
    material.userData.ownsMap = true;
    const sprite = new THREE.Sprite(material);
    sprite.position.set(position.x, world.heightAt(position.x, position.z) + 5.2, position.z);
    sprite.scale.set(13, 2.85, 1);
    sprite.renderOrder = 8;
    group.add(sprite);
  }
  return candidates.length;
}

function makeWaterLineGeometry(feature, world) {
  const positions = [], uvs = [], indices = [];
  const properties = feature.properties || {};
  const measured = Number(properties.largeur ?? properties.LARGEUR);
  const width = Number.isFinite(measured) && measured > 0 ? Math.min(24, Math.max(1.5, measured)) : 2.5;
  for (const line of linesOf(feature.geometry)) {
    for (let i = 1; i < line.length; i++) {
      const a = toLocal(line[i - 1]), b = toLocal(line[i]);
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      if (length < 0.5 || length > 500) continue;
      const nx = -dz / length * width / 2, nz = dx / length * width / 2;
      const start = positions.length / 3;
      positions.push(a.x + nx, world.heightAt(a.x, a.z) + 0.2, a.z + nz,
        a.x - nx, world.heightAt(a.x, a.z) + 0.2, a.z - nz,
        b.x + nx, world.heightAt(b.x, b.z) + 0.2, b.z + nz,
        b.x - nx, world.heightAt(b.x, b.z) + 0.2, b.z - nz);
      uvs.push(0,0,0,1,length/8,0,length/8,1);
      indices.push(start,start+2,start+1,start+2,start+3,start+1);
    }
  }
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeRoadGeometry(feature, world) {
  const width = roadWidth(feature.properties || {});
  const road = { positions: [], uvs: [], indices: [] };
  const sidewalks = { positions: [], uvs: [], indices: [] };
  const markings = { positions: [], uvs: [], indices: [] };
  const pushQuad = (target, a, b, c, d, length) => {
    const start = target.positions.length / 3;
    target.positions.push(...a, ...b, ...c, ...d);
    target.uvs.push(0,0,0,1,length/6,0,length/6,1);
    target.indices.push(start,start+2,start+1,start+2,start+3,start+1);
  };
  for (const line of linesOf(feature.geometry)) {
    for (let i = 1; i < line.length; i++) {
      const a = toLocal(line[i - 1]), b = toLocal(line[i]);
      const dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.5 || length > 500) continue;
      const nx = -dz / length, nz = dx / length;
      const ya = world.heightAt(a.x, a.z), yb = world.heightAt(b.x, b.z);
      const half = width / 2;
      pushQuad(road,
        [a.x+nx*half,ya+0.14,a.z+nz*half],
        [a.x-nx*half,ya+0.14,a.z-nz*half],
        [b.x+nx*half,yb+0.14,b.z+nz*half],
        [b.x-nx*half,yb+0.14,b.z-nz*half], length);
      if (width >= 3.2) {
        for (const side of [-1, 1]) {
          const inner = half + 0.08, outer = half + (width < 5 ? 1.0 : 1.65);
          pushQuad(sidewalks,
            [a.x+nx*inner*side,ya+0.18,a.z+nz*inner*side],
            [a.x+nx*outer*side,ya+0.18,a.z+nz*outer*side],
            [b.x+nx*inner*side,yb+0.18,b.z+nz*inner*side],
            [b.x+nx*outer*side,yb+0.18,b.z+nz*outer*side], length);
        }
      }
      if (width >= 5.2) {
        const dashLength = Math.min(4.0, length * 0.42);
        const dashCount = Math.max(1, Math.floor(length / 9));
        for (let dash = 0; dash < dashCount; dash++) {
          const t = (dash + 0.5) / dashCount;
          const cx = a.x + dx * t, cz = a.z + dz * t;
          const cy = ya + (yb - ya) * t + 0.19;
          const halfDash = Math.min(dashLength, length / dashCount * 0.55) / 2;
          const px = dx / length * halfDash, pz = dz / length * halfDash;
          const markHalf = 0.075;
          const markStart = markings.positions.length / 3;
          markings.positions.push(
            cx-px+nx*markHalf,cy,cz-pz+nz*markHalf,
            cx-px-nx*markHalf,cy,cz-pz-nz*markHalf,
            cx+px+nx*markHalf,cy,cz+pz+nz*markHalf,
            cx+px-nx*markHalf,cy,cz+pz-nz*markHalf
          );
          markings.uvs.push(0,0,0,1,1,0,1,1);
          markings.indices.push(markStart,markStart+2,markStart+1,markStart+2,markStart+3,markStart+1);
        }
      }
    }
  }
  const toGeometry = data => {
    if (!data.positions.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(data.positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(data.uvs, 2));
    geometry.setIndex(data.indices);
    geometry.computeVertexNormals();
    return geometry;
  };
  return { surface: toGeometry(road), sidewalks: toGeometry(sidewalks), markings: toGeometry(markings) };
}

function mergeGeometries(geometries, rebuildBuildingUVs = false) {
  const positions = [], normals = [], uvs = [], indices = [], groups = [];
  let offset = 0;
  for (const source of geometries) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      indices.push(offset + i);
    }
    if (geometry.groups?.length) {
      for (const part of geometry.groups) groups.push({
        start: offset + part.start, count: part.count, materialIndex: part.materialIndex
      });
    } else {
      groups.push({ start: offset, count: p.count, materialIndex: 0 });
    }
    offset += p.count;
    if (geometry !== source) geometry.dispose();
    source.dispose();
  }
  if (!positions.length) return null;
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  if (rebuildBuildingUVs) {
    const uvValues = new Float32Array(positions.length / 3 * 2);
    for (let i = 0; i < positions.length / 3; i++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
      if (Math.abs(ny) > 0.7) {
        uvValues[i * 2] = x / 5;
        uvValues[i * 2 + 1] = z / 5;
      } else {
        uvValues[i * 2] = (Math.abs(nx) > Math.abs(nz) ? z : x) / 5;
        uvValues[i * 2 + 1] = y / 3;
      }
    }
    merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvValues, 2));
  }
  merged.setIndex(indices);
  for (const part of groups) merged.addGroup(part.start, part.count, part.materialIndex);
  merged.computeBoundingSphere();
  return merged;
}

const COLLISION_CELL_SIZE = 16;

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    const crosses = ((a.z > z) !== (b.z > z)) &&
      (x < (b.x - a.x) * (z - a.z) / ((b.z - a.z) || 1e-9) + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

function segmentDistanceSquared(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? THREE.MathUtils.clamp(((x-a.x)*dx + (z-a.z)*dz) / lengthSq, 0, 1) : 0;
  const px = a.x + dx*t, pz = a.z + dz*t;
  return (x-px)*(x-px) + (z-pz)*(z-pz);
}

function createBuildingCollisionIndex(features) {
  const cells = new Map();
  const cellKey = (x,z) => x + ":" + z;
  for (const feature of features) {
    for (const polygon of polygonsOf(feature.geometry)) {
      if (!polygon[0] || polygon[0].length < 4) continue;
      const rings = polygon.map(ring => ring.map(toLocal));
      const outer = rings[0];
      const minX = Math.min(...outer.map(p=>p.x)), maxX = Math.max(...outer.map(p=>p.x));
      const minZ = Math.min(...outer.map(p=>p.z)), maxZ = Math.max(...outer.map(p=>p.z));
      if ((maxX-minX) * (maxZ-minZ) > 250000) continue;
      const building = { rings, minX, maxX, minZ, maxZ };
      const minCellX = Math.floor(minX/COLLISION_CELL_SIZE), maxCellX = Math.floor(maxX/COLLISION_CELL_SIZE);
      const minCellZ = Math.floor(minZ/COLLISION_CELL_SIZE), maxCellZ = Math.floor(maxZ/COLLISION_CELL_SIZE);
      for (let cz=minCellZ; cz<=maxCellZ; cz++) for (let cx=minCellX; cx<=maxCellX; cx++) {
        const key = cellKey(cx,cz);
        if (!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(building);
      }
    }
  }
  return (x,z,radius=0.38) => {
    const minCellX = Math.floor((x-radius)/COLLISION_CELL_SIZE), maxCellX = Math.floor((x+radius)/COLLISION_CELL_SIZE);
    const minCellZ = Math.floor((z-radius)/COLLISION_CELL_SIZE), maxCellZ = Math.floor((z+radius)/COLLISION_CELL_SIZE);
    const checked = new Set();
    for (let cz=minCellZ; cz<=maxCellZ; cz++) for (let cx=minCellX; cx<=maxCellX; cx++) {
      for (const building of cells.get(cellKey(cx,cz)) || []) {
        if (checked.has(building)) continue;
        checked.add(building);
        if (x+radius < building.minX || x-radius > building.maxX || z+radius < building.minZ || z-radius > building.maxZ) continue;
        const outer = building.rings[0];
        if (pointInRing(x,z,outer) && !building.rings.slice(1).some(hole=>pointInRing(x,z,hole))) return true;
        const limit = radius*radius;
        for (const ring of building.rings) {
          for (let i=1;i<ring.length;i++) if (segmentDistanceSquared(x,z,ring[i-1],ring[i]) < limit) return true;
        }
      }
    }
    return false;
  };
}

function buildScene(features, roads, vegetation, water, streams, trees, osmElements, world) {
  const group = new THREE.Group(), byMaterial = new Map();
  for (const feature of features) {
    const result = makeBuildingGeometry(feature, world);
    if (!byMaterial.has(result.materialKey)) byMaterial.set(result.materialKey, { geometries: [], materials: result.materials });
    byMaterial.get(result.materialKey).geometries.push(...result.geometries);
  }
  for (const { geometries, materials } of byMaterial.values()) {
    const geometry = mergeGeometries(geometries, true);
    if (!geometry) continue;
    const renderMaterials = getBuildingMaterials(materials.wall, materials.roof);
    const mesh = new THREE.Mesh(geometry, renderMaterials);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  addWindowInstances(group, features, world);
  addTreeInstances(group, trees, world);
  makeOsmLandcover(group, osmElements, world);
  addOsmRailways(group, osmElements, world);
  addOsmPlaceLabels(group, osmElements, world);

  const landGroups = new Map();
  for (const feature of vegetation) {
    const color = areaColor(feature.properties || {});
    if (!landGroups.has(color)) landGroups.set(color, []);
    landGroups.get(color).push(...makeAreaGeometry(feature, world, 0.13));
  }
  for (const [color, geometries] of landGroups) {
    const geometry = mergeGeometries(geometries);
    if (!geometry) continue;
    const material = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const waterGeometries = [];
  for (const feature of water) waterGeometries.push(...makeAreaGeometry(feature, world, 0.22));
  for (const feature of streams) {
    const geometry = makeWaterLineGeometry(feature, world);
    if (geometry) waterGeometries.push(geometry);
  }
  const waterGeometry = mergeGeometries(waterGeometries);
  if (waterGeometry) {
    const waterMesh = new THREE.Mesh(waterGeometry, new THREE.MeshStandardMaterial({
      color: 0x4d91a8, roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.94,
      side: THREE.DoubleSide
    }));
    waterMesh.frustumCulled = false;
    group.add(waterMesh);
  }

  const roadParts = roads.map(feature => makeRoadGeometry(feature, world));
  const roadGeometry = mergeGeometries(roadParts.map(part => part?.surface).filter(Boolean));
  if (roadGeometry) {
    const road = new THREE.Mesh(roadGeometry, getRoadMaterial());
    road.frustumCulled = false;
    road.receiveShadow = true;
    group.add(road);
  }
  const sidewalkGeometry = mergeGeometries(roadParts.map(part => part?.sidewalks).filter(Boolean));
  if (sidewalkGeometry) {
    const sidewalks = new THREE.Mesh(sidewalkGeometry, new THREE.MeshStandardMaterial({
      color: 0xaaa79f, roughness: 0.96, metalness: 0, side: THREE.DoubleSide
    }));
    sidewalks.frustumCulled = false;
    sidewalks.receiveShadow = true;
    group.add(sidewalks);
  }
  const markingGeometry = mergeGeometries(roadParts.map(part => part?.markings).filter(Boolean));
  if (markingGeometry) {
    const markings = new THREE.Mesh(markingGeometry, new THREE.MeshBasicMaterial({
      color: 0xe7e2d2, side: THREE.DoubleSide, toneMapped: false
    }));
    markings.frustumCulled = false;
    group.add(markings);
  }
  return group;
}

function disposeGroup(group) {
  if (!group) return;
  group.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const disposeMaterial = material => {
        if (material.bumpMap && material.bumpMap !== material.map) material.bumpMap.dispose();
        if (material.userData?.ownsMap) material.map?.dispose();
        material.dispose();
      };
      if (Array.isArray(object.material)) object.material.forEach(disposeMaterial);
      else disposeMaterial(object.material);
    }
  });
}

export function createRealFeatures(scene, world) {
  statusNode = document.getElementById("city-status");
  let lastX = Infinity, lastZ = Infinity;
  let retryAfter = 0;
  let buildingCollision = () => false;

  async function update(position, force = false) {
    if (world.baseAltitude === null || !world.isAreaReady(position.x, position.z, RADIUS)) return;
    if (Date.now() < retryAfter) return;
    if (!force && Math.hypot(position.x - lastX, position.z - lastZ) < REFRESH_DISTANCE) return;
    const centerLat = ANCHOR.lat + position.z / 111320;
    const centerLon = ANCHOR.lon + position.x / (111320 * Math.cos(ANCHOR.lat * Math.PI / 180));
    const dLat = RADIUS / 111320;
    const dLon = RADIUS / (111320 * Math.cos(ANCHOR.lat * Math.PI / 180));
    const bbox = [centerLon - dLon, centerLat - dLat, centerLon + dLon, centerLat + dLat];
    const key = bbox.map(v => v.toFixed(4)).join(":");
    if (key === activeKey && !force) return;
    activeKey = key;
    if (controller) controller.abort();
    controller = new AbortController();
    const signal = controller.signal;
    if (statusNode) statusNode.textContent = "Chargement des bâtiments, routes, végétation et eau IGN…";
    try {
      const [buildings, roads, vegetation, water, streams, trees, osmElements] = await Promise.all([
        fetchLayer("BDTOPO_V3:batiment", bbox, MAX_BUILDINGS, signal),
        fetchLayer("BDTOPO_V3:troncon_de_route", bbox, MAX_ROADS, signal),
        fetchLayer("BDTOPO_V3:zone_de_vegetation", bbox, MAX_VEGETATION, signal),
        fetchLayer("BDTOPO_V3:surface_hydrographique", bbox, MAX_WATER, signal),
        fetchLayer("BDTOPO_V3:troncon_hydrographique", bbox, 500, signal),
        fetchLayerOptional("BDTOPO_V3:arbre_isole", bbox, 650, signal),
        fetchOsm(bbox, signal)
      ]);
      if (signal.aborted || key !== activeKey) return;
      const next = buildScene(buildings, roads, vegetation, water, streams, trees, osmElements, world);
      buildingCollision = createBuildingCollisionIndex(buildings);
      scene.add(next);
      const previous = root;
      root = next;
      if (previous) { scene.remove(previous); disposeGroup(previous); }
      lastX = position.x; lastZ = position.z;
      retryAfter = 0;
      if (statusNode) statusNode.textContent =
        "IGN BD TOPO · " + buildings.length + " bâtiments · " + roads.length + " routes · " + vegetation.length + " zones végétales · " + (water.length + streams.length) + " éléments d’eau · " + trees.length + " arbres · OSM " + osmElements.filter(item => item.type === "node" && item.tags?.name && (item.tags.amenity || item.tags.shop || item.tags.tourism || item.tags.historic || item.tags.leisure)).length + " lieux nommés · " + osmElements.filter(item => item.type === "way" && item.tags?.railway).length + " voies ferrées";
    } catch (error) {
      if (error.name === "AbortError") return;
      retryAfter = Date.now() + 5000;
      activeKey = "";
      console.warn("EarthView BD TOPO", error);
      if (statusNode) statusNode.textContent = "Échec BD TOPO IGN · nouvel essai dans 5 s · " + error.message;
    }
  }

  return {
    update,
    collides(x, z) { return buildingCollision(x, z); },
    dispose() {
      if (controller) controller.abort();
      if (root) { scene.remove(root); disposeGroup(root); root = null; }
      buildingCollision = () => false;
    }
  };
}
