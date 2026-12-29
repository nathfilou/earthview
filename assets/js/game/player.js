import * as THREE from "three";

export function createPlayer(scene, camera, domElement, world) {
  const position = new THREE.Vector3(0, 0, 0);
  const velocity = new THREE.Vector3();
  const keys = new Set();
  const yaw = { value: Math.PI };
  let pitch = -0.28;
  let mode = "first";
  let isLocked = false;
  let dragging = false;
  let lastMouseX = 0, lastMouseY = 0;
  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.72, 4, 8), new THREE.MeshStandardMaterial({ color: 0x526d61, roughness: 0.88 }));
  torso.position.y = 1.05;
  torso.castShadow = true;
  body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd1a783, roughness: 0.9 }));
  head.position.y = 1.72;
  head.castShadow = true;
  body.add(head);
  scene.add(body);
  const onKeyDown = event => { keys.add(event.code); };
  const onKeyUp = event => { keys.delete(event.code); };
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  const onMouseMove = event => {
    if (!isLocked && !dragging) return;
    const dx = isLocked ? event.movementX : event.clientX - lastMouseX;
    const dy = isLocked ? event.movementY : event.clientY - lastMouseY;
    yaw.value -= dx * 0.0022;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0018, -1.35, 1.2);
    lastMouseX = event.clientX; lastMouseY = event.clientY;
  };
  document.addEventListener("mousemove", onMouseMove);
  const onMouseDown = event => { if (!isLocked && event.button === 0) { dragging = true; lastMouseX = event.clientX; lastMouseY = event.clientY; } };
  const stopDragging = () => { dragging = false; };
  domElement.addEventListener("mousedown", onMouseDown);
  document.addEventListener("mouseup", stopDragging);
  function update(dt, collides = () => false) {
    const forward = new THREE.Vector3(-Math.sin(yaw.value), 0, -Math.cos(yaw.value));
    const right = new THREE.Vector3(-Math.cos(yaw.value), 0, Math.sin(yaw.value));
    const direction = new THREE.Vector3();
    if (keys.has("KeyW") || keys.has("ArrowUp")) direction.add(forward);
    if (keys.has("KeyS") || keys.has("ArrowDown")) direction.sub(forward);
    if (keys.has("KeyD") || keys.has("ArrowRight")) direction.add(right);
    if (keys.has("KeyA") || keys.has("ArrowLeft")) direction.sub(right);
    if (direction.lengthSq()) direction.normalize();
    const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 12 : 5.2;
    velocity.x = THREE.MathUtils.damp(velocity.x, direction.x * speed, 9, dt);
    velocity.z = THREE.MathUtils.damp(velocity.z, direction.z * speed, 9, dt);
    const nextX = position.x + velocity.x * dt;
    const nextZ = position.z + velocity.z * dt;
    if (!collides(nextX, nextZ)) {
      position.x = nextX;
      position.z = nextZ;
    } else {
      // Glisser le long des façades plutôt que bloquer complètement le joueur.
      if (!collides(nextX, position.z)) position.x = nextX;
      if (!collides(position.x, nextZ)) position.z = nextZ;
      velocity.x *= 0.18;
      velocity.z *= 0.18;
    }
    position.y = world.heightAt(position.x, position.z);
    body.position.copy(position);
    body.rotation.y = yaw.value;
    body.visible = mode === "third";
    const target = position.clone().add(new THREE.Vector3(0, mode === "first" ? 1.62 : 1.55, 0));
    if (mode === "first") {
      camera.position.copy(target);
      camera.rotation.order = "YXZ";
      camera.rotation.y = yaw.value;
      camera.rotation.x = pitch;
    } else {
      const distance = 6.5;
      const offset = new THREE.Vector3(Math.sin(yaw.value) * distance, 2.6 - pitch * 1.5, Math.cos(yaw.value) * distance);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
    }
    const p = position;
    const lat = 50.53071 + (p.z / 111320);
    const lon = 2.63947 + (p.x / (111320 * Math.cos(50.53071 * Math.PI / 180)));
    const coord = document.getElementById("player-coords");
    if (coord) coord.textContent = lat.toFixed(5) + "° N · " + lon.toFixed(5) + "° E";
  }
  return {
    position, update, get mode() { return mode; }, get isLocked() { return isLocked; },
    set isLocked(value) { isLocked = value; },
    toggleCamera() { mode = mode === "first" ? "third" : "first"; },
    async requestPointerLock() {
      try {
        const result = domElement.requestPointerLock?.();
        if (result && typeof result.then === "function") await result;
        return true;
      } catch (error) {
        console.warn("EarthView : Pointer Lock indisponible, contrôle par glissement activé.", error);
        return false;
      }
    },
    dispose() {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("mousemove", onMouseMove);
      domElement.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", stopDragging);
      scene.remove(body);
      torso.geometry.dispose();
      torso.material.dispose();
      head.geometry.dispose();
      head.material.dispose();
    }
  };
}
