import * as THREE from "three";
const BUILD_NUMBER = "0021";
import { createWorld } from "./world.js?build=0021";
import { createPlayer } from "./player.js?build=0021";
import { createRealFeatures } from "./features.js?build=0021";
import { createWeather } from "./weather.js?build=0021";

const $ = id => document.getElementById(id);
const status = $("game-status");
const buildLabel = $("build-number");
if (buildLabel) buildLabel.textContent = `BUILD #${BUILD_NUMBER}`;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;
renderer.info.autoReset = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
$("game").prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bbbd0);
scene.fog = new THREE.Fog(0x9bbbd0, 180, 900);
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1800);
function makeCloudTexture() {
  const canvas=document.createElement("canvas");canvas.width=canvas.height=1024;
  const ctx=canvas.getContext("2d");let seed=918273;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<1900;i++){const x=random()*1024,y=random()*1024,r=12+random()*48;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"rgba(255,255,255,"+(0.025+random()*0.055)+")");g.addColorStop(.55,"rgba(255,255,255,0.025)");g.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
const cloudTexture=makeCloudTexture();
const cloudDome=new THREE.Mesh(new THREE.SphereGeometry(880,32,20),new THREE.MeshBasicMaterial({map:cloudTexture,color:0xffffff,transparent:true,opacity:.85,depthWrite:false,side:THREE.BackSide}));
cloudDome.frustumCulled=false;scene.add(cloudDome);
const sunDisc=new THREE.Mesh(new THREE.SphereGeometry(18,20,16),new THREE.MeshBasicMaterial({color:0xffe6ad,toneMapped:false}));
const moonDisc=new THREE.Mesh(new THREE.SphereGeometry(12,20,16),new THREE.MeshBasicMaterial({color:0xe5eaf2,toneMapped:false}));
const moonLight=new THREE.DirectionalLight(0x9fb7e0,0);scene.add(sunDisc,moonDisc,moonLight);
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
  const sunVector=new THREE.Vector3(east,up,north).normalize();sunDisc.position.copy(sunVector).multiplyScalar(720);world.sun.position.copy(sunVector).multiplyScalar(180);
  const daylight=THREE.MathUtils.clamp((up+0.12)/0.82,0,1),cloudCover=weather.current.clouds||0;cloudDome.material.opacity=.12+cloudCover/100*.78;world.sun.intensity=(0.08+daylight*2.15)*(1-cloudCover/100*.42);world.ambient.intensity=0.24+daylight*.78;realFeatures.updateStreetLights(daylight);
  const moonVector=sunVector.clone().multiplyScalar(-1);moonDisc.position.copy(moonVector).multiplyScalar(690);
  const phase=((now.getTime()/86400000-10957.5)/29.530588%1+1)%1;moonDisc.visible=moonVector.y>-.04;moonDisc.scale.setScalar(phase < 0.08 || phase > 0.92 ? 0.35 : phase < 0.22 || phase > 0.78 ? 0.72 : 1);
  moonLight.position.copy(moonVector).multiplyScalar(160);moonLight.intensity=moonDisc.visible ? 0.015+0.055*(1-Math.abs(phase-.5)*2) : 0;
  const sky=new THREE.Color().setHSL(.57,.34,.025+daylight*.48);scene.background.copy(sky);scene.fog.color.copy(sky);
  cloudDome.position.copy(player.position);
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
  weather.update(player.position, delta);
  cloudTexture.offset.x += delta * 0.0012;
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
  player.dispose();
  world.dispose();
  scene.remove(cloudDome,sunDisc,moonDisc,moonLight);
  cloudTexture.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}, { once: true });
