import * as THREE from "three";

const textureCache = new Map();

const PALETTES = {
  grass: ["#65784b", "#7d8b5a", "#4d613d"],
  plaster: ["#b8aa91", "#d0c3aa", "#9d907c"],
  brick: ["#854f3e", "#a8664d", "#653c32"],
  stone: ["#88877d", "#aaa79a", "#696a63"],
  concrete: ["#777a78", "#969995", "#5e625f"],
  timber: ["#76563d", "#98724f", "#543e2f"],
  tile: ["#713f32", "#985443", "#572f28"],
  slate: ["#454d54", "#626a70", "#30383e"],
  metal: ["#515b5c", "#707a78", "#3b4445"],
  asphalt: ["#626563", "#777a77", "#505451"]
};

function hash(x, y, seed = 1) {
  let n = Math.imul(x + seed * 101, 374761393) + Math.imul(y + seed * 17, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function makeCanvasTexture(kind) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { alpha: false });
  const palette = PALETTES[kind] || PALETTES.concrete;
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, size, size);

  const image = ctx.getImageData(0, 0, size, size);
  const base = palette.map(hex => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const noise = (hash(x, y, kind.length) - 0.5) * 14;
    const i = (y * size + x) * 4;
    for (let c = 0; c < 3; c++) image.data[i + c] = Math.max(0, Math.min(255, base[0][c] + noise));
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  if (kind === "brick") {
    const row = 48, brick = 104;
    for (let y = 0; y <= size; y += row) {
      ctx.strokeStyle = "rgba(35,24,20,.65)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      const offset = (Math.floor(y / row) % 2) * (brick / 2);
      for (let x = -brick; x < size + brick; x += brick) {
        ctx.beginPath(); ctx.moveTo(x + offset, y); ctx.lineTo(x + offset, y + row); ctx.stroke();
      }
    }
    ctx.strokeStyle = "rgba(225,183,148,.18)"; ctx.lineWidth = 1;
    for (let y = 6; y < size; y += row) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(size,y); ctx.stroke(); }
  } else if (kind === "tile") {
    for (let y = 0; y < size + 44; y += 44) {
      const offset = (Math.floor(y / 44) % 2) * 32;
      for (let x = -40; x < size + 40; x += 64) {
        ctx.fillStyle = "rgba(28,18,16,.22)";
        ctx.beginPath(); ctx.arc(x + offset, y, 34, 0.08, Math.PI - 0.08); ctx.fill();
        ctx.strokeStyle = "rgba(225,157,122,.35)";
        ctx.beginPath(); ctx.arc(x + offset, y - 2, 30, 0.1, Math.PI - 0.1); ctx.stroke();
      }
    }
  } else if (kind === "slate") {
    for (let y = 0; y < size; y += 60) {
      const offset = (Math.floor(y / 60) % 2) * 48;
      for (let x = -48; x < size; x += 96) {
        ctx.strokeStyle = "rgba(12,18,22,.55)";
        ctx.strokeRect(x + offset, y, 96, 60);
        ctx.strokeStyle = "rgba(175,190,195,.13)";
        ctx.beginPath(); ctx.moveTo(x + offset + 2, y + 2); ctx.lineTo(x + offset + 46, y + 2); ctx.stroke();
      }
    }
  } else if (kind === "stone") {
    for (let y = 0; y < size; y += 84) {
      const offset = (Math.floor(y / 84) % 2) * 54;
      for (let x = -56; x < size; x += 108) {
        ctx.fillStyle = "rgba(235,231,211,.07)";
        ctx.fillRect(x + offset + 4, y + 4, 96, 72);
        ctx.strokeStyle = "rgba(35,38,34,.35)";
        ctx.strokeRect(x + offset, y, 104, 80);
      }
    }
  } else if (kind === "metal") {
    for (let x = 0; x < size; x += 24) {
      ctx.fillStyle = "rgba(225,235,230,.12)"; ctx.fillRect(x, 0, 4, size);
      ctx.fillStyle = "rgba(8,12,12,.18)"; ctx.fillRect(x + 10, 0, 6, size);
    }
  } else if (kind === "grass") {
    // Grain fin et continu, sans gros pixels ni motif répétitif de satellite.
    for (let i = 0; i < 11500; i++) {
      const x = hash(i, 2, 13) * size, y = hash(i, 3, 19) * size;
      const light = hash(i, 4, 23) > 0.5;
      ctx.strokeStyle = light ? "rgba(190,190,126,.13)" : "rgba(24,43,20,.16)";
      ctx.lineWidth = .45 + hash(i,5,4) * .65;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash(i,6,6)-.5)*2.5, y - 1.5 - hash(i,7,8)*4);
      ctx.stroke();
    }
    for (let i = 0; i < 1700; i++) {
      const x = hash(i, 12, 31) * size, y = hash(i, 13, 37) * size;
      ctx.fillStyle = hash(i, 14, 41) > .5 ? "rgba(205,196,135,.10)" : "rgba(20,37,18,.10)";
      ctx.beginPath(); ctx.arc(x, y, .5 + hash(i,15,43)*1.1, 0, Math.PI*2); ctx.fill();
    }
  } else if (kind === "asphalt") {
    for (let i = 0; i < 3600; i++) {
      const x = hash(i, 2, 7) * size, y = hash(i, 3, 11) * size;
      const light = hash(i, 4, 17) > 0.5;
      ctx.fillStyle = light ? "rgba(190,190,185,.12)" : "rgba(5,7,8,.2)";
      ctx.fillRect(x, y, 1 + hash(i,5,2) * 2, 1 + hash(i,6,3) * 2);
    }
  } else {
    for (let i = 0; i < 700; i++) {
      const x = hash(i, 1, 4) * size, y = hash(i, 2, 8) * size;
      ctx.fillStyle = "rgba(255,245,225,.08)";
      ctx.fillRect(x, y, 1 + hash(i,3,5) * 3, 1 + hash(i,4,9) * 3);
    }
  }

  if (["plaster", "brick", "stone", "concrete", "timber"].includes(kind)) {
    const wallColors = {
      plaster: "#c9b99d", brick: "#9b5944", stone: "#a6a092",
      concrete: "#858783", timber: "#806044"
    };
    ctx.fillStyle = wallColors[kind];
    ctx.fillRect(0, 0, size, size);
    // Subtle mineral grain only. Windows will be built as real 3D details later.
    for (let i = 0; i < 2600; i++) {
      const x = hash(i, 21, kind.length) * size;
      const y = hash(i, 22, kind.length + 3) * size;
      const alpha = 0.025 + hash(i, 23, 9) * 0.055;
      ctx.fillStyle = hash(i, 24, 11) > 0.5
        ? `rgba(255,248,232,${alpha})`
        : `rgba(35,30,25,${alpha})`;
      ctx.fillRect(x, y, 1 + hash(i, 25, 4) * 3, 1 + hash(i, 26, 6) * 3);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 16;
  textureCache.set(kind, texture);
  return texture;
}

export function getSurfaceTexture(kind) {
  return textureCache.get(kind) || makeCanvasTexture(kind);
}

const POLYHAVEN_ASSETS = {
  plaster: "plastered_wall_02",
  brick: "brick_wall_02",
  stone: "stone_brick_wall_001",
  concrete: "concrete_wall_001",
  tile: "roof_tiles",
  slate: "roof_slates_03"
};
const remoteTexturePromises = new Map();
const remoteTextureLoader = new THREE.TextureLoader();
function loadPolyHavenTexture(asset, channel) {
  const key = asset + ":" + channel;
  if (remoteTexturePromises.has(key)) return remoteTexturePromises.get(key);
  const url = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/" +
    asset + "/" + asset + "_" + channel + "_1k.jpg";
  const promise = new Promise(resolve => {
    remoteTextureLoader.load(url, texture => {
      texture.colorSpace = channel === "diff" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 12;
      texture.generateMipmaps = true;
      resolve(texture);
    }, undefined, error => {
      console.warn("EarthView texture Poly Haven indisponible :", asset, channel, error);
      resolve(null);
    });
  });
  remoteTexturePromises.set(key, promise);
  return promise;
}

function attachPolyHavenPbr(material, kind) {
  const asset = POLYHAVEN_ASSETS[kind];
  if (!asset) return;
  material.addEventListener("dispose", () => { material.userData.disposed = true; });
  Promise.all([
    loadPolyHavenTexture(asset, "diff"),
    loadPolyHavenTexture(asset, "nor_gl"),
    loadPolyHavenTexture(asset, "rough")
  ]).then(([diffuse, normal, roughness]) => {
    if (material.userData.disposed) return;
    if (diffuse) material.map = diffuse;
    if (normal) {
      material.normalMap = normal;
      material.normalScale.set(kind === "brick" || kind === "stone" ? 0.68 : 0.42, kind === "brick" || kind === "stone" ? 0.68 : 0.42);
    }
    if (roughness) material.roughnessMap = roughness;
    if (diffuse || normal || roughness) {
      if (material.bumpMap) {
        material.bumpMap.dispose();
        material.bumpMap = null;
      }
      material.needsUpdate = true;
    }
  });
}

export function getBuildingMaterials(wallKind, roofKind) {
  const wall = getSurfaceTexture(wallKind);
  const roof = getSurfaceTexture(roofKind);
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
  roof.wrapS = roof.wrapT = THREE.RepeatWrapping;
  wall.anisotropy = roof.anisotropy = 16;
  const roofBump = roof.clone();
  roofBump.colorSpace = THREE.NoColorSpace;
  roofBump.needsUpdate = true;
  const wallBump = wall.clone();
  wallBump.colorSpace = THREE.NoColorSpace;
  wallBump.needsUpdate = true;
  const roofRoughness = roofKind === "metal" ? 0.34 : roofKind === "slate" ? 0.82 : 0.88;
  const wallRoughness = wallKind === "concrete" ? 0.92 : wallKind === "brick" || wallKind === "stone" ? 0.9 : 0.96;
  const roofMaterial = new THREE.MeshStandardMaterial({
    map: roof, bumpMap: roofBump, bumpScale: roofKind === "tile" || roofKind === "slate" ? 0.18 : 0.055,
    color: 0xffffff, roughness: roofRoughness, metalness: roofKind === "metal" ? 0.42 : 0.015,
    envMapIntensity: 0.8, side: THREE.DoubleSide
  });
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wall, bumpMap: wallBump, bumpScale: wallKind === "brick" || wallKind === "stone" ? 0.11 : 0.055,
    color: 0xffffff, roughness: wallRoughness, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide
  });
  attachPolyHavenPbr(wallMaterial, wallKind);
  attachPolyHavenPbr(roofMaterial, roofKind);
  return [roofMaterial, wallMaterial];
}

export function getRoadMaterial() {
  const map = getSurfaceTexture("asphalt");
  const bump = map.clone();
  bump.colorSpace = THREE.NoColorSpace;
  bump.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.11,
    color: 0xb9b9b5,
    roughness: 0.97,
    metalness: 0,
    envMapIntensity: 0.35,
    side: THREE.DoubleSide
  });
}
