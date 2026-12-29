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
  asphalt: ["#343638", "#454749", "#292b2d"]
};

function hash(x, y, seed = 1) {
  let n = Math.imul(x + seed * 101, 374761393) + Math.imul(y + seed * 17, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function makeCanvasTexture(kind) {
  const size = 256;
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
    const noise = (hash(x, y, kind.length) - 0.5) * 28;
    const i = (y * size + x) * 4;
    for (let c = 0; c < 3; c++) image.data[i + c] = Math.max(0, Math.min(255, base[0][c] + noise));
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  if (kind === "brick") {
    const row = 24, brick = 52;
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
    for (let y = 3; y < size; y += row) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(size,y); ctx.stroke(); }
  } else if (kind === "tile") {
    for (let y = 0; y < size + 22; y += 22) {
      const offset = (Math.floor(y / 22) % 2) * 16;
      for (let x = -20; x < size + 20; x += 32) {
        ctx.fillStyle = "rgba(28,18,16,.22)";
        ctx.beginPath(); ctx.arc(x + offset, y, 17, 0.08, Math.PI - 0.08); ctx.fill();
        ctx.strokeStyle = "rgba(225,157,122,.35)";
        ctx.beginPath(); ctx.arc(x + offset, y - 1, 15, 0.1, Math.PI - 0.1); ctx.stroke();
      }
    }
  } else if (kind === "slate") {
    for (let y = 0; y < size; y += 30) {
      const offset = (Math.floor(y / 30) % 2) * 24;
      for (let x = -24; x < size; x += 48) {
        ctx.strokeStyle = "rgba(12,18,22,.55)";
        ctx.strokeRect(x + offset, y, 48, 30);
        ctx.strokeStyle = "rgba(175,190,195,.13)";
        ctx.beginPath(); ctx.moveTo(x + offset + 2, y + 2); ctx.lineTo(x + offset + 46, y + 2); ctx.stroke();
      }
    }
  } else if (kind === "stone") {
    for (let y = 0; y < size; y += 42) {
      const offset = (Math.floor(y / 42) % 2) * 27;
      for (let x = -28; x < size; x += 54) {
        ctx.fillStyle = "rgba(235,231,211,.07)";
        ctx.fillRect(x + offset + 2, y + 2, 48, 36);
        ctx.strokeStyle = "rgba(35,38,34,.35)";
        ctx.strokeRect(x + offset, y, 52, 40);
      }
    }
  } else if (kind === "metal") {
    for (let x = 0; x < size; x += 12) {
      ctx.fillStyle = "rgba(225,235,230,.12)"; ctx.fillRect(x, 0, 2, size);
      ctx.fillStyle = "rgba(8,12,12,.18)"; ctx.fillRect(x + 5, 0, 3, size);
    }
  } else if (kind === "grass") {
    for (let i = 0; i < 2200; i++) {
      const x = hash(i, 2, 13) * size, y = hash(i, 3, 19) * size;
      const light = hash(i, 4, 23) > 0.52;
      ctx.fillStyle = light ? "rgba(169,177,104,.15)" : "rgba(19,34,17,.22)";
      ctx.fillRect(x, y, 1 + hash(i,5,4) * 2, 1 + hash(i,6,6) * 3);
    }
  } else if (kind === "asphalt") {
    for (let i = 0; i < 1800; i++) {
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
  return [
    new THREE.MeshStandardMaterial({ map: roof, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide, emissive: 0x171717 }),
    new THREE.MeshStandardMaterial({ map: wall, roughness: 0.96, metalness: 0, side: THREE.DoubleSide, emissive: 0x171717 })
  ];
}

export function getRoadMaterial() {
  return new THREE.MeshStandardMaterial({
    map: getSurfaceTexture("asphalt"),
    color: 0xffffff,
    roughness: 0.98,
    metalness: 0,
    side: THREE.DoubleSide
  });
}
