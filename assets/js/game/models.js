import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader=new GLTFLoader();
const ANCHOR={lat:50.53071,lon:2.63947};
const MODEL_URLS={
  lamp:"https://tevy.dev/models/city-street-lamp/v1/lod0.glb",
  car:"https://mint.gg/free-3d-models/download/black-car.glb",
  tree:"https://tevy.dev/models/plane-tree/v1/lod2.glb"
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
  const treeNodes=osmElements.filter(e=>e.type==="node"&&e.tags?.natural==="tree").slice(0,14);
  const segments=roadPoints(roads).filter(s=>{
    const p=s.properties,measured=Number(p.largeur_de_chaussee??p.LARGEUR_DE_CHAUSSEE);
    return (Number.isFinite(measured)&&measured>=5) ||
      Number(p.importance??p.IMPORTANCE??5)<=3 ||
      /autoroute|nationale|départementale|route à 2 chaussées/i.test(String(p.nature??p.NATURE??""));
  });
  const carSpots=[];
  for(const segment of segments){
    if(carSpots.length>=12)break;
    const spacing=Math.max(95,Math.min(145,segment.length*.72));
    const count=Math.max(1,Math.floor(segment.length/spacing));
    for(let i=0;i<count&&carSpots.length<12;i++){
      const t=(i+1)/(count+1),dx=segment.b.x-segment.a.x,dz=segment.b.z-segment.a.z;
      const length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
      const x=segment.a.x+dx*t,z=segment.a.z+dz*t;
      if(carSpots.some(p=>Math.hypot(p.x-x,p.z-z)<85))continue;
      const side=carSpots.length%2===0?1:-1;
      const laneOffset=Math.min(1.35,Math.max(.75,(Number(segment.properties.largeur_de_chaussee??segment.properties.LARGEUR_DE_CHAUSSEE)||6)*.22));
      carSpots.push({x:x+nx*side*laneOffset,z:z+nz*side*laneOffset,angle:Math.atan2(dx,dz)});
    }
  }
  const modelTasks=[loadModel("lamp"),loadModel("car")];
  if(treeNodes.length)modelTasks.push(loadModel("tree"));
  Promise.allSettled(modelTasks).then(results=>{
    if(cancelled||!group.parent)return;
    const [lampResult,carResult,treeResult]=results;
    if(lampResult.status==="fulfilled"){
      const source=lampResult.value;
      for(const node of lampNodes){
        const p=local(node.lon,node.lat),y=world.heightAt(p.x,p.z);
        const model=source.clone(true);
        const box=new THREE.Box3().setFromObject(model),height=box.max.y-box.min.y;
        if(height>0){
          const scale=8.7/height;
          model.scale.setScalar(scale);
          model.position.set(p.x-(box.min.x+box.max.x)*.5*scale,y-box.min.y*scale,p.z-(box.min.z+box.max.z)*.5*scale);
        }
        model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        group.add(model);
      }
    }else console.warn("EarthView modèle de lampadaire non chargé",lampResult.reason);
    if(carResult.status==="fulfilled"){
      const source=carResult.value;
      for(const spot of carSpots){
        const model=source.clone(true),box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());
        const sourceLength=Math.max(size.z,size.x),scale=sourceLength>0?4.25/sourceLength:1;
        model.scale.setScalar(scale);
        model.rotation.y=spot.angle;
        const scaledBox=new THREE.Box3().setFromObject(model);
        const centerX=(scaledBox.min.x+scaledBox.max.x)*.5,centerZ=(scaledBox.min.z+scaledBox.max.z)*.5;
        model.position.set(spot.x-centerX,world.heightAt(spot.x,spot.z)-scaledBox.min.y,spot.z-centerZ);
        model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        group.add(model);
      }
    }else console.warn("EarthView modèle de voiture non chargé",carResult.reason);
    if(treeNodes.length&&treeResult?.status==="fulfilled"){
      const source=treeResult.value;
      for(const node of treeNodes){
        const p=local(node.lon,node.lat),ground=world.heightAt(p.x,p.z);
        const model=source.clone(true),bounds=new THREE.Box3().setFromObject(model),height=bounds.max.y-bounds.min.y;
        const requestedHeight=Number(node.tags?.height);
        const targetHeight=Number.isFinite(requestedHeight)&&requestedHeight>=4&&requestedHeight<=24?requestedHeight:9;
        if(height>0)model.scale.setScalar(targetHeight/height);
        model.rotation.y=((Number(node.id)||0)*2.399)% (Math.PI*2);
        const scaledBounds=new THREE.Box3().setFromObject(model);
        const centerX=(scaledBounds.min.x+scaledBounds.max.x)*.5,centerZ=(scaledBounds.min.z+scaledBounds.max.z)*.5;
        model.position.set(p.x-centerX,ground-scaledBounds.min.y,p.z-centerZ);
        model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
        group.add(model);
      }
    }else if(treeNodes.length)console.warn("EarthView modèle d'arbre non chargé",treeResult?.reason);
  });
  return ()=>{cancelled=true;};
}
