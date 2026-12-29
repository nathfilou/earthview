import * as THREE from "three";

const textureCache = new Map();

const PALETTES = {
  grass: ["#526744", "#6d8050", "#3c5036"],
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
    for (let i = 0; i < 5000; i++) {
      const x = hash(i, 2, 13) * size, y = hash(i, 3, 19) * size;
      const light = hash(i, 4, 23) > 0.52;
      ctx.fillStyle = light ? "rgba(169,177,104,.15)" : "rgba(19,34,17,.22)";
      ctx.fillRect(x, y, 1 + hash(i,5,4) * 2, 1 + hash(i,6,6) * 3);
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
    const x = 256, y = 256, w = 104, h = 154;
    ctx.fillStyle = "rgba(25,27,25,.32)";
    ctx.fillRect(x - w / 2 - 9, y - h / 2 - 9, w + 18, h + 18);
    ctx.fillStyle = kind === "brick" ? "#5d4438" : "#6b6255";
    ctx.fillRect(x - w / 2 - 7, y - h / 2 - 7, w + 14, h + 14);
    ctx.fillStyle = "#52636a";
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = "rgba(178,205,211,.48)";
    ctx.fillRect(x - w / 2 + 7, y - h / 2 + 7, w / 2 - 11, h / 2 - 11);
    ctx.fillRect(x + 4, y - h / 2 + 7, w / 2 - 11, h / 2 - 11);
    ctx.fillRect(x - w / 2 + 7, y + 4, w / 2 - 11, h / 2 - 11);
    ctx.fillRect(x + 4, y + 4, w / 2 - 11, h / 2 - 11);
    ctx.fillStyle = "#d1c5ad";
    ctx.fillRect(x - 3, y - h / 2, 6, h);
    ctx.fillRect(x - w / 2, y - 3, w, 6);
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.fillRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, 3);
    ctx.fillStyle = "rgba(20,24,24,.24)";
    ctx.fillRect(x - w / 2 - 10, y + h / 2 + 2, w + 20, 7);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  textureCache.set(kind, texture);
  return texture;
}

export function getSurfaceTexture(kind) {
  return textureCache.get(kind) || makeCanvasTexture(kind);
}

export function getBuildingMaterials(wallKind, roofKind) {
  const wall = getSurfaceTexture(wallKind);
  const roof = getSurfaceTexture(roofKind);
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
  roof.wrapS = roof.wrapT = THREE.RepeatWrapping;
  wall.repeat.set(0.16, 0.24);
  roof.repeat.set(0.16, 0.16);
  wall.anisotropy = roof.anisotropy = 8;
  return [
    new THREE.MeshStandardMaterial({ map: roof, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: wall, roughness: 0.94, metalness: 0, side: THREE.DoubleSide })
  ];
}

export function getRoadMaterial() {
  return new THREE.MeshStandardMaterial({
    map: getSurfaceTexture("asphalt"),
    color: 0xffffff,
    roughness: 0.98,
    metalness: 0,
    emissive: 0x141414,
    side: THREE.DoubleSide
  });
}
