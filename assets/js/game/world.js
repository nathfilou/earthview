import * as THREE from "three";

function noise(x, z) {
  return Math.sin(x * 0.035) * 1.8 + Math.cos(z * 0.027) * 2.2
    + Math.sin((x + z) * 0.012) * 4.2 + Math.cos((x - z) * 0.008) * 2.6;
}
function makeGroundTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#637d4d"; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18000; i++) {
    const v = 65 + Math.random() * 65;
    ctx.fillStyle = `rgba(${v * 0.78},${v},${v * 0.58},0.25)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(28, 28);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
export function createWorld(scene) {
  const groundMaterial = new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 1 });
  const segments = 180, size = 520;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, noise(x, z));
  }
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);
  const sun = new THREE.DirectionalLight(0xffe6c1, 1.8);
  sun.position.set(-80, 140, 70); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -100;
  sun.shadow.camera.right = sun.shadow.camera.top = 100;
  scene.add(sun);
  const ambient = new THREE.HemisphereLight(0xd9eaff, 0x536044, 0.7);
  scene.add(ambient);
  const treeGeo = new THREE.ConeGeometry(1.7, 8, 7);
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x315b38, roughness: 1 });
  const trunks = new THREE.CylinderGeometry(0.22, 0.32, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x654a32 });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, 620);
  const treeTrunks = new THREE.InstancedMesh(trunks, trunkMat, 620);
  const dummy = new THREE.Object3D();
  let count = 0;
  for (let x = -245; x <= 245; x += 12) for (let z = -245; z <= 245; z += 12) {
    const hash = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    if (hash < 0.69 || (Math.abs(x) < 32 && Math.abs(z) < 32)) continue;
    const px = x + (hash - 0.5) * 8, pz = z + (hash - 0.5) * 9;
    const py = noise(px, pz);
    dummy.position.set(px, py + 4.2, pz); dummy.scale.setScalar(0.65 + hash * 0.6); dummy.rotation.y = hash * 6;
    dummy.updateMatrix(); trees.setMatrixAt(count, dummy.matrix);
    dummy.position.y = py + 1.1; dummy.scale.set(1, 1, 1); dummy.updateMatrix(); treeTrunks.setMatrixAt(count, dummy.matrix);
    count++;
  }
  trees.count = treeTrunks.count = count;
  trees.castShadow = treeTrunks.castShadow = true;
  scene.add(trees, treeTrunks);
  const house = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 8), new THREE.MeshStandardMaterial({ color: 0xb5a58b, roughness: 0.95 }));
  walls.position.y = 2.5; walls.castShadow = true; walls.receiveShadow = true; house.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.5, 4, 4), new THREE.MeshStandardMaterial({ color: 0x65483c, roughness: 1 }));
  roof.rotation.y = Math.PI / 4; roof.position.y = 7; roof.castShadow = true; house.add(roof);
  for (const [x,z] of [[-25,-28],[20,-42],[42,26],[-44,40]]) {
    const h = house.clone(); h.position.set(x, noise(x,z), z); scene.add(h);
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ color: 0x9bbbd0, side: THREE.BackSide }));
  scene.add(sky);
  function heightAt(x, z) { return noise(x, z); }
  function update() {}
  return { sun, ambient, heightAt, update };
}
