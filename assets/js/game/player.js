import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_URLS = {
  bicycle: "https://www.innerscene.com/api/library/city-bicycle-58a2a324/download",
  car: "https://mint.gg/free-3d-models/download/black-car.glb"
};

export function createPlayer(scene, camera, domElement, world) {
  const position = new THREE.Vector3(0, 0, 0);
  const velocity = new THREE.Vector3();
  const keys = new Set();
  const yaw = { value: Math.PI };
  let pitch = -0.28;
  let mode = "first";
  let vehicle = "walk";
  let fuel = 100;
  let isLocked = false;
  let dragging = false;
  let lastMouseX = 0, lastMouseY = 0;
  const vehicleModels = new Map();
  const vehicleGroups = new Map();
  const loader = new GLTFLoader();

  const shadowCanvas=document.createElement("canvas");shadowCanvas.width=shadowCanvas.height=128;
  const shadowContext=shadowCanvas.getContext("2d");
  const gradient=shadowContext.createRadialGradient(64,64,5,64,64,62);
  gradient.addColorStop(0,"rgba(0,0,0,0.42)");gradient.addColorStop(.42,"rgba(0,0,0,0.22)");gradient.addColorStop(1,"rgba(0,0,0,0)");
  shadowContext.fillStyle=gradient;shadowContext.fillRect(0,0,128,128);
  const shadowTexture=new THREE.CanvasTexture(shadowCanvas);
  const playerShadow=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.35),new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  playerShadow.rotation.x=-Math.PI/2;playerShadow.renderOrder=2;scene.add(playerShadow);
  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.72, 4, 8), new THREE.MeshStandardMaterial({ color: 0x526d61, roughness: 0.88 }));
  torso.position.y = 1.05; torso.castShadow = true; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd1a783, roughness: 0.9 }));
  head.position.y = 1.72; head.castShadow = true; body.add(head);
  scene.add(body);

  function fallbackVehicle(name) {
    const group=new THREE.Group(),paint=new THREE.MeshStandardMaterial({color:0x263b50,roughness:.36,metalness:.48}),glass=new THREE.MeshPhysicalMaterial({color:0x263b43,roughness:.12,metalness:.2,transparent:true,opacity:.88}),rubber=new THREE.MeshStandardMaterial({color:0x151719,roughness:.92}),rim=new THREE.MeshStandardMaterial({color:0x9aa1a2,metalness:.75,roughness:.3});
    if(name==="car"){
      const bodyMesh=new THREE.Mesh(new THREE.BoxGeometry(1.82,.58,4.05),paint);bodyMesh.position.y=.68;group.add(bodyMesh);
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.52,.68,1.95),paint);cabin.position.set(0,1.31,.28);group.add(cabin);
      const windows=new THREE.Mesh(new THREE.BoxGeometry(1.54,.48,1.88),glass);windows.position.set(0,1.34,.28);group.add(windows);
      for(const x of [-.94,.94])for(const z of [-1.28,1.28]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.24,16),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.39,z);group.add(wheel);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.25,12),rim);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);group.add(hub);}
      for(const x of [-.58,.58]){const light=new THREE.Mesh(new THREE.BoxGeometry(.4,.13,.08),new THREE.MeshBasicMaterial({color:0xfff0c4}));light.position.set(x,.78,-2.04);group.add(light);}
    }else{
      const frame=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.15,8),new THREE.MeshStandardMaterial({color:0x9b3429,metalness:.45,roughness:.4}));frame.rotation.z=Math.PI/3;frame.position.y=.8;group.add(frame);
      for(const z of [-.58,.58]){const wheel=new THREE.Mesh(new THREE.TorusGeometry(.36,.045,8,24),rubber);wheel.rotation.y=Math.PI/2;wheel.position.set(0,.38,z);group.add(wheel);}
      const seat=new THREE.Mesh(new THREE.BoxGeometry(.28,.09,.34),rubber);seat.position.set(0,1.03,.05);group.add(seat);
    }
    group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return group;
  }

  function loadVehicle(name) {
    if (vehicleModels.has(name)) return vehicleModels.get(name);
    const promise = new Promise((resolve, reject) => loader.load(MODEL_URLS[name], gltf => {
      const source = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(source);
      const size = bounds.getSize(new THREE.Vector3());
      const horizontalX = size.x > size.z;
      const horizontalLength = Math.max(size.x, size.z);
      const targetLength = name === "car" ? 4.25 : 1.82;
      const scale = horizontalLength > 0 ? targetLength / horizontalLength : 1;
      const pivot = new THREE.Group();
      const model = source.clone(true);
      model.scale.setScalar(scale);
      const scaled = new THREE.Box3().setFromObject(model);
      model.position.set(-(scaled.min.x + scaled.max.x) * .5, -scaled.min.y, -(scaled.min.z + scaled.max.z) * .5);
      if (horizontalX) model.rotation.y = Math.PI / 2;
      model.traverse(object => {
        if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
      });
      pivot.add(model);
      resolve(pivot);
    }, undefined, () => resolve(fallbackVehicle(name))));
    vehicleModels.set(name, promise);
    return promise;
  }

  function setVehicle(name) {
    if (!["walk", "bicycle", "car", "fly"].includes(name)) return;
    vehicle = name;
    for (const [key, group] of vehicleGroups) group.visible = key === vehicle;
    body.visible = vehicle === "walk" && mode === "third";
    velocity.set(0, 0, 0);
    if (name === "bicycle" || name === "car") {
      loadVehicle(name).then(model => {
        if (!vehicleGroups.has(name)) { vehicleGroups.set(name, model); scene.add(model); }
        model.visible = vehicle === name;
      }).catch(error => console.warn("EarthView : modèle véhicule indisponible", name, error));
    }
  }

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
    const right = new THREE.Vector3(Math.cos(yaw.value), 0, -Math.sin(yaw.value));
    const direction = new THREE.Vector3();
    if (keys.has("KeyW") || keys.has("ArrowUp")) direction.add(forward);
    if (keys.has("KeyS") || keys.has("ArrowDown")) direction.sub(forward);
    if (keys.has("KeyD") || keys.has("ArrowRight")) direction.add(right);
    if (keys.has("KeyA") || keys.has("ArrowLeft")) direction.sub(right);
    if (direction.lengthSq()) direction.normalize();

    const boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const speeds = { walk: boost ? 12 : 5.2, bicycle: boost ? 20 : 11, car: boost ? 40 : 24, fly: boost ? 45 : 18 };
    const speed = vehicle === "car" && fuel <= 0 ? 0 : speeds[vehicle];
    velocity.x = THREE.MathUtils.damp(velocity.x, direction.x * speed, vehicle === "car" ? 4.5 : 8, dt);
    velocity.z = THREE.MathUtils.damp(velocity.z, direction.z * speed, vehicle === "car" ? 4.5 : 8, dt);
    if (vehicle === "fly") {
      const vertical = (keys.has("Space") ? 1 : 0) - (keys.has("ControlLeft") || keys.has("ControlRight") ? 1 : 0);
      velocity.y = THREE.MathUtils.damp(velocity.y, vertical * speed * .7, 7, dt);
    } else velocity.y = 0;

    const nextX = position.x + velocity.x * dt, nextZ = position.z + velocity.z * dt;
    if (vehicle === "fly" || !collides(nextX, nextZ)) {
      position.x = nextX; position.z = nextZ;
    } else {
      if (!collides(nextX, position.z)) position.x = nextX;
      if (!collides(position.x, nextZ)) position.z = nextZ;
      velocity.x *= 0.18; velocity.z *= 0.18;
    }
    if(vehicle==="car") fuel=Math.max(0,fuel-Math.hypot(velocity.x,velocity.z)*dt*.0009);
    const ground = world.heightAt(position.x, position.z);
    if (vehicle === "fly") position.y += velocity.y * dt;
    else position.y = ground;

    body.position.copy(position);
    playerShadow.position.set(position.x,world.heightAt(position.x,position.z)+0.045,position.z);
    playerShadow.material.opacity=vehicle==="fly"?.16:vehicle==="car"?.30:vehicle==="bicycle"?.24:.42;
    playerShadow.scale.set(vehicle==="car"?2.0:1,vehicle==="car"?1.5:1,1);
    body.rotation.y = yaw.value;
    body.visible = vehicle === "walk" && mode === "third";

    for (const [name, group] of vehicleGroups) {
      group.visible = name === vehicle;
      if (name === vehicle) {
        group.position.set(position.x, position.y, position.z);
        group.rotation.y = yaw.value + Math.PI;
      }
    }

    const eyeHeight = vehicle === "car" ? 1.42 : vehicle === "bicycle" ? 1.45 : vehicle === "fly" ? 1.62 : (mode === "first" ? 1.62 : 1.55);
    const target = position.clone().add(new THREE.Vector3(0, eyeHeight, 0));
    if (mode === "first") {
      camera.position.copy(target);
      camera.rotation.order = "YXZ";
      camera.rotation.y = yaw.value;
      camera.rotation.x = pitch;
    } else {
      const distance = vehicle === "car" ? 9 : vehicle === "bicycle" ? 6.5 : vehicle === "fly" ? 8 : 6.5;
      const offset = new THREE.Vector3(Math.sin(yaw.value) * distance, (vehicle === "fly" ? 3.2 : 2.6) - pitch * 1.5, Math.cos(yaw.value) * distance);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
    }

    const lat = 50.53071 + (position.z / 111320);
    const lon = 2.63947 + (position.x / (111320 * Math.cos(50.53071 * Math.PI / 180)));
    const coord = document.getElementById("player-coords");
    if (coord) coord.textContent = lat.toFixed(5) + "° N · " + lon.toFixed(5) + "° E";
  }

  return {
    position, update, get mode() { return mode; }, get vehicle() { return vehicle; }, get isLocked() { return isLocked; }, get fuel() { return fuel; }, refuel() { fuel = 100; },
    set isLocked(value) { isLocked = value; },
    setVehicle,
    toggleCamera() { mode = mode === "first" ? "third" : "first"; body.visible = vehicle === "walk" && mode === "third"; },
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
      scene.remove(body,playerShadow);
      playerShadow.geometry.dispose();playerShadow.material.dispose();shadowTexture.dispose();
      torso.geometry.dispose(); torso.material.dispose(); head.geometry.dispose(); head.material.dispose();
      for (const group of vehicleGroups.values()) scene.remove(group);
    }
  };
}
