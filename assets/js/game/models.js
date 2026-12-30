import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader=new GLTFLoader();
const ANCHOR={lat:50.53071,lon:2.63947};
const MODEL_URLS={
  lamp:"https://tevy.dev/models/city-street-lamp/v1/lod0.glb",
  car:"https://mint.gg/free-3d-models/download/black-car.glb"
};
const cache=new Map();
function loadModel(kind){
  if(cache.has(kind))return cache.get(kind);
  const promise=new Promise((resolve,reject)=>loader.load(MODEL_URLS[kind],gltf=>resolve(gltf.scene),undefined,reject));
  cache.set(kind,promise);return promise;
}
function local(lon,lat){return {x:(lon-ANCHOR.lon)*111320*Math.cos(ANCHOR.lat*Math.PI/180),z:(lat-ANCHOR.lat)*111320};}
function roadPoints(roads){
  const out=[];
  for(const f of roads)for(const line of (f.geometry?.type==="LineString"?[f.geometry.coordinates]:f.geometry?.type==="MultiLineString"?f.geometry.coordinates:[])){
    for(let i=1;i<line.length;i++){const a=local(line[i-1][0],line[i-1][1]),b=local(line[i][0],line[i][1]);const length=Math.hypot(b.x-a.x,b.z-a.z);if(length>18)out.push({a,b,length,properties:f.properties||{}});}
  }
  return out;
}
function disposeIfUnused(root){if(root.userData.earthviewDisposed)return;root.userData.earthviewDisposed=true;}
export function addRealWorldModels(group,osmElements,roads,world){
  let cancelled=false;
  const lampNodes=osmElements.filter(e=>e.type==="node"&&e.tags?.highway==="street_lamp").slice(0,55);
  const segments=roadPoints(roads).filter(s=>Number(s.properties.importance??s.properties.IMPORTANCE??5)<=3||/autoroute|nationale|départementale/i.test(String(s.properties.nature??"")));
  const carSpots=[];
  for(const segment of segments){
    if(carSpots.length>=8)break;
    const spacing=Math.max(65,Math.min(115,segment.length*.55));
    const t=.35;
    const x=segment.a.x+(segment.b.x-segment.a.x)*t,z=segment.a.z+(segment.b.z-segment.a.z)*t;
    if(carSpots.some(p=>Math.hypot(p.x-x,p.z-z)<75))continue;
    carSpots.push({x,z,angle:Math.atan2(segment.b.x-segment.a.x,segment.b.z-segment.a.z)});
  }
  Promise.allSettled([loadModel("lamp"),loadModel("car")]).then(results=>{
    if(cancelled||!group.parent)return;
    const [lampResult,carResult]=results;
    if(lampResult.status==="fulfilled"){
      const source=lampResult.value;
      for(const node of lampNodes){
        const p=local(node.lon,node.lat),y=world.heightAt(p.x,p.z);
        const model=source.clone(true);model.position.set(p.x,y,p.z);
        const box=new THREE.Box3().setFromObject(model),height=box.max.y-box.min.y;
        if(height>0)model.scale.setScalar(8.7/height);
        model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        group.add(model);
      }
    }else console.warn("EarthView modèle de lampadaire non chargé",lampResult.reason);
    if(carResult.status==="fulfilled"){
      const source=carResult.value;
      for(const spot of carSpots){
        const model=source.clone(true),box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());
        const longest=Math.max(size.x,size.y,size.z),scale=longest>0?4.25/longest:1;
        model.scale.setScalar(scale);model.rotation.y=spot.angle;
        const scaledBox=new THREE.Box3().setFromObject(model);
        model.position.set(spot.x,world.heightAt(spot.x,spot.z)-scaledBox.min.y,spot.z);
        model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        group.add(model);
      }
    }else console.warn("EarthView modèle de voiture non chargé",carResult.reason);
  });
  return ()=>{cancelled=true;};
}
