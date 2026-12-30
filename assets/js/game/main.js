import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
const BUILD_NUMBER = "0030";
import { createWorld } from "./world.js?build=0030";
import { createPlayer } from "./player.js?build=0030";
import { createRealFeatures } from "./features.js?build=0030";
import { createWeather } from "./weather.js?build=0030";

const $ = id => document.getElementById(id);
const status = $("game-status");
const buildLabel = $("build-number");
if (buildLabel) buildLabel.textContent = `BUILD #${BUILD_NUMBER}`;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;
renderer.info.autoReset = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
$("game").prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.environmentIntensity = 0.72;
const pmrem = new THREE.PMREMGenerator(renderer);
let environmentTarget = null;
pmrem.compileEquirectangularShader();
new RGBELoader().setDataType(THREE.HalfFloatType).load(
  "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/qwantani_sunset_puresky_1k.hdr",
  hdr => {
    environmentTarget = pmrem.fromEquirectangular(hdr);
    scene.environment = environmentTarget.texture;
    hdr.dispose();
    pmrem.dispose();
  },
  undefined,
  error => { console.warn("EarthView HDRI indisponible, éclairage procédural conservé.", error); pmrem.dispose(); }
);
scene.fog = new THREE.Fog(0x9bbbd0, 260, 1800);
const sky = new Sky();sky.scale.setScalar(450000);scene.add(sky);
sky.material.uniforms.turbidity.value=7.5;
sky.material.uniforms.rayleigh.value=2.2;
sky.material.uniforms.mieCoefficient.value=0.004;
sky.material.uniforms.mieDirectionalG.value=0.82;
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1800);
function makeCloudTexture() {
  const size=1024,canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d"),image=ctx.createImageData(size,size);
  let seed=381729;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const grids=[16,32,64,128].map(n=>{
    const data=new Float32Array((n+1)*(n+1));
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)data[y*(n+1)+x]=rand();
    for(let y=0;y<n;y++)data[y*(n+1)+n]=data[y*(n+1)];
    for(let x=0;x<=n;x++)data[n*(n+1)+x]=data[x];
    return {n,data};
  });
  const smooth=t=>t*t*(3-2*t);
  const sample=(grid,u,v)=>{
    const x=u*grid.n,y=v*grid.n,ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy),at=(a,b)=>grid.data[(b%(grid.n+1))*(grid.n+1)+(a%(grid.n+1))];
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(ix,iy),at(ix+1,iy),fx),THREE.MathUtils.lerp(at(ix,iy+1),at(ix+1,iy+1),fx),fy);
  };
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const n=sample(grids[0],u,v)*.48+sample(grids[1],u,v)*.27+sample(grids[2],u,v)*.17+sample(grids[3],u,v)*.08;
    const coverage=THREE.MathUtils.smoothstep(n,.49,.69);
    const i=(y*size+x)*4;
    image.data[i]=image.data[i+1]=image.data[i+2]=255;
    image.data[i+3]=Math.round(coverage*210);
  }
  ctx.putImageData(image,0,0);
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=THREE.RepeatWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
const cloudTexture=makeCloudTexture();
const cloudDome=new THREE.Mesh(new THREE.SphereGeometry(1050,96,64),new THREE.MeshBasicMaterial({map:cloudTexture,color:0xffffff,transparent:true,opacity:.96,depthWrite:false,side:THREE.BackSide,blending:THREE.NormalBlending}));
cloudDome.frustumCulled=false;scene.add(cloudDome);
const moonDisc=new THREE.Mesh(new THREE.SphereGeometry(12,20,16),new THREE.MeshBasicMaterial({color:0xe5eaf2,toneMapped:false}));
const moonLight=new THREE.DirectionalLight(0x9fb7e0,0);scene.add(moonDisc,moonLight);
const world = createWorld(scene);
const player = createPlayer(scene, camera, renderer.domElement, world);
const realFeatures = createRealFeatures(scene, world);
const weather = createWeather(scene);
const clock = new THREE.Clock();
let frame = 0;
let running = true;
let animationId = 0;
let environmentTimer = 0;

function updateEnvironment() {
  const now=new Date(),hour=now.getHours()+now.getMinutes()/60+now.getSeconds()/3600;
  const dayOfYear=Math.floor((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(now.getFullYear(),0,0))/86400000);
  const declination=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+dayOfYear)/365.2422),latitude=50.53071*Math.PI/180;
  const b=2*Math.PI*(dayOfYear-81)/364,equationMinutes=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b);
  const solarMinutes=now.getUTCHours()*60+now.getUTCMinutes()+now.getUTCSeconds()/60+4*2.63947+equationMinutes,hourAngle=(solarMinutes/60-12)*Math.PI/12;
  const east=-Math.cos(declination)*Math.sin(hourAngle),north=Math.sin(latitude)*Math.cos(declination)*Math.cos(hourAngle)-Math.cos(latitude)*Math.sin(declination),up=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(hourAngle);
  const sunVector=new THREE.Vector3(east,up,north).normalize();world.sun.position.copy(player.position).addScaledVector(sunVector,180);world.sun.target.position.copy(player.position);world.sun.target.updateMatrixWorld();sky.material.uniforms.sunPosition.value.copy(sunVector).multiplyScalar(10000);
  const daylight=THREE.MathUtils.clamp((up+0.12)/0.82,0,1),cloudCover=weather.current.clouds||0;
  cloudDome.material.opacity=cloudCover<5?0:THREE.MathUtils.lerp(.18,.98,THREE.MathUtils.clamp(cloudCover/75,0,1));
  sky.material.uniforms.turbidity.value=2.5+cloudCover*.075;sky.material.uniforms.rayleigh.value=2.0+daylight*.9;
  const cloudShadow=1-THREE.MathUtils.smoothstep(cloudCover,45,95)*.78;
  world.sun.intensity=(0.10+daylight*2.15)*cloudShadow;world.sun.color.setRGB(1,0.91+daylight*.07,0.78+daylight*.20);world.ambient.intensity=0.62+daylight*.76;realFeatures.updateStreetLights(daylight);
  const moonVector=sunVector.clone().multiplyScalar(-1);moonDisc.position.copy(moonVector).multiplyScalar(690);
  const phase=((now.getTime()/86400000-10957.5)/29.530588%1+1)%1;moonDisc.visible=moonVector.y>-.04;moonDisc.scale.setScalar(phase < 0.08 || phase > 0.92 ? 0.35 : phase < 0.22 || phase > 0.78 ? 0.72 : 1);
  moonLight.position.copy(moonVector).multiplyScalar(160);moonLight.intensity=moonDisc.visible ? 0.015+0.055*(1-Math.abs(phase-.5)*2) : 0;
  const skyColor=new THREE.Color().setHSL(.57,.34,.025+daylight*.48);scene.fog.color.copy(skyColor);
  cloudDome.position.set(player.position.x,player.position.y-90,player.position.z);
  $("world-clock").textContent=now.toLocaleTimeString("fr-FR");$("day-phase").textContent=up<-.08?"Nuit":up<.08?"Aube / crépuscule":daylight<.35?"Lumière rasante":"Jour";
}
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
}
window.addEventListener("resize", resize);
$("camera-mode").addEventListener("click", () => {
  player.toggleCamera();
  $("game").classList.toggle("third-person", player.mode === "third");
  $("camera-mode").blur();
  $("camera-mode").textContent = player.mode === "first" ? "Vue : première personne" : "Vue : troisième personne";
});

document.addEventListener("keydown", event => {
  if(event.code==="KeyE"&&!event.repeat&&player.vehicle==="car"&&realFeatures.isNearFuelStation(player.position)) player.refuel();
});

const vehiclePanel = $("vehicle-panel");
const vehicleStatus = $("vehicle-status");
$("vehicle-open")?.addEventListener("click", () => { vehiclePanel.hidden = !vehiclePanel.hidden; });
function chooseVehicle(name) {
  player.setVehicle(name);
  const labels = { walk: "À pied", bicycle: "Vélo", car: "Voiture", fly: "Vol libre" };
  if (vehicleStatus) vehicleStatus.textContent = labels[name] || name;
  if (vehiclePanel) vehiclePanel.hidden = true;
  $("game").focus?.();
}
for (const name of ["walk","bicycle","car","fly"]) {
  $("vehicle-"+name)?.addEventListener("click", () => chooseVehicle(name));
}
document.addEventListener("keydown", event => {
  if (event.code === "KeyV" && !event.repeat) {
    event.preventDefault();
    vehiclePanel.hidden = !vehiclePanel.hidden;
  } else if (vehiclePanel && !vehiclePanel.hidden) {
    const quick = {Digit1:"walk",Digit2:"bicycle",Digit3:"car",Digit4:"fly"};
    if (quick[event.code]) { event.preventDefault(); chooseVehicle(quick[event.code]); }
  }
});
$("start-game").addEventListener("click", () => {
  player.requestPointerLock().then(() => { $("start-game").hidden = true; }).catch(() => { $("start-game").hidden = true; });
});
renderer.domElement.addEventListener("click", () => {
  if (!player.isLocked) player.requestPointerLock().catch(() => {});
});
document.addEventListener("pointerlockchange", () => {
  player.isLocked = document.pointerLockElement === renderer.domElement;
  $("start-game").hidden = player.isLocked;
  if (!player.isLocked) $("start-game").textContent = "Cliquer pour reprendre";
});
document.addEventListener("keydown", event => {
  if (event.code === "Escape") $("start-game").hidden = false;
});
updateEnvironment();
environmentTimer = window.setInterval(updateEnvironment, 1000);
status.textContent = "Monde local chargé · moteur 3D actif";
$("location-label").textContent = "Béthune · centre-ville (zone de test)";
function animate() {
  if (!running) return;
  animationId = requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  player.update(delta, realFeatures.collides);
  realFeatures.updateTraffic(delta);
  const fuelNode=$("fuel-status");
  if(fuelNode) fuelNode.textContent=player.vehicle==="car" ? (realFeatures.isNearFuelStation(player.position) ? `Essence ${Math.round(player.fuel)}% · E pour faire le plein` : `Essence ${Math.round(player.fuel)}%`) : "Disponible en voiture · stations réelles";
  weather.update(player.position, delta);
  const windAngle=(weather.current.direction||0)*Math.PI/180;
  const cloudDrift=weather.current.wind/360000;
  cloudTexture.offset.x += delta * cloudDrift * Math.sin(windAngle);
  cloudTexture.offset.y += delta * cloudDrift * Math.cos(windAngle);
  if ((frame++ % 3) === 0) world.update(player.position);
  if ((frame % 30) === 0) realFeatures.update(player.position);
  renderer.render(scene, camera);
}
animate();
window.addEventListener("pagehide", () => {
  running = false;
  cancelAnimationFrame(animationId);
  clearInterval(environmentTimer);
  realFeatures.dispose();
  weather.dispose();
  if (environmentTarget) environmentTarget.dispose();
  player.dispose();
  world.dispose();
  scene.remove(cloudDome,moonDisc,moonLight);
  cloudTexture.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}, { once: true });
