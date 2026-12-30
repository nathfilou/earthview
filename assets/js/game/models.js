import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader=new GLTFLoader();
const ANCHOR={lat:50.53071,lon:2.63947};
const LAMP_URL="https://tevy.dev/models/city-street-lamp/v1/lod0.glb";
const local=(lon,lat)=>({x:(lon-ANCHOR.lon)*111320*Math.cos(ANCHOR.lat*Math.PI/180),z:(lat-ANCHOR.lat)*111320});
const loadLamp=()=>new Promise((resolve,reject)=>loader.load(LAMP_URL,g=>resolve(g.scene),undefined,reject));

function roadSegments(roads){
  const out=[];
  for(const f of roads)for(const line of (f.geometry?.type==="LineString"?[f.geometry.coordinates]:f.geometry?.type==="MultiLineString"?f.geometry.coordinates:[])){
    for(let i=1;i<line.length;i++){
      const a=local(line[i-1][0],line[i-1][1]),b=local(line[i][0],line[i][1]),length=Math.hypot(b.x-a.x,b.z-a.z);
      if(length>28&&length<800)out.push({a,b,length,properties:f.properties||{}});
    }
  }
  return out;
}

const carGeometries={
  body:new THREE.BoxGeometry(1.82,.58,4.05),
  hood:new THREE.BoxGeometry(1.78,.18,1.18),
  cabin:new THREE.BoxGeometry(1.52,.68,1.95),
  glass:new THREE.BoxGeometry(1.54,.48,1.88),
  wheel:new THREE.CylinderGeometry(.36,.36,.24,16),
  light:new THREE.BoxGeometry(.42,.14,.08),
  bumper:new THREE.BoxGeometry(1.76,.16,.18)
};
const carMaterials={
  body:[0x263b50,0x9b2824,0xddd8c9,0x22272b,0x526c61,0x9b9b9b,0x243b67,0xeee9dd].map(color=>new THREE.MeshStandardMaterial({color,roughness:.36,metalness:.48})),
  glass:new THREE.MeshPhysicalMaterial({color:0x263b43,roughness:.12,metalness:.25,transparent:true,opacity:.88}),
  rubber:new THREE.MeshStandardMaterial({color:0x151719,roughness:.92}),
  rim:new THREE.MeshStandardMaterial({color:0x8e9698,metalness:.78,roughness:.3}),
  head:new THREE.MeshStandardMaterial({color:0xf6e8c1,emissive:0x4a3820,roughness:.22}),
  tail:new THREE.MeshStandardMaterial({color:0xa51f19,emissive:0x4b0805,roughness:.3}),
  bumper:new THREE.MeshStandardMaterial({color:0x25292b,roughness:.62,metalness:.2})
};
function makeCar(colorIndex=0){
  const car=new THREE.Group(),paint=carMaterials.body[colorIndex%carMaterials.body.length];
  const add=(geometry,material,x,y,z,cast=true)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=cast;mesh.receiveShadow=true;car.add(mesh);return mesh;};
  add(carGeometries.body,paint,0,.68,0);
  add(carGeometries.hood,paint,0,1.02,-1.28);
  add(carGeometries.cabin,paint,0,1.31,.28);
  const glazing=add(carGeometries.glass,carMaterials.glass,0,1.34,.28,false);
  glazing.scale.set(.98,.82,.92);
  for(const x of [-.94,.94])for(const z of [-1.28,1.28]){
    const wheel=add(carGeometries.wheel,carMaterials.rubber,x,.39,z);wheel.rotation.z=Math.PI/2;
    const rim=add(new THREE.CylinderGeometry(.19,.19,.245,12),carMaterials.rim,x,.39,z);rim.rotation.z=Math.PI/2;
  }
  add(carGeometries.bumper,carMaterials.bumper,0,.48,-2.05);
  add(carGeometries.bumper,carMaterials.bumper,0,.48,2.05);
  for(const x of [-.58,.58]){add(carGeometries.light,carMaterials.head,x,.79,-2.04,false);add(carGeometries.light,carMaterials.tail,x,.79,2.04,false);}
  car.traverse(o=>{if(o.isMesh)o.frustumCulled=true;});
  return car;
}

function addLampFallback(group,node,world){
  const p=local(node.lon,node.lat),y=world.heightAt(p.x,p.z),lamp=new THREE.Group();
  const metal=new THREE.MeshStandardMaterial({color:0x343b3e,metalness:.72,roughness:.36});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.085,6.1,10),metal);pole.position.y=3.05;lamp.add(pole);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.95,.07,.07),metal);arm.position.set(.42,5.9,0);lamp.add(arm);
  const head=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.24),new THREE.MeshStandardMaterial({color:0x5b6262,metalness:.45,roughness:.42}));head.position.set(.83,5.82,0);lamp.add(head);
  lamp.position.set(p.x,y,p.z);lamp.rotation.y=((Number(node.id)||0)*.71)%6.28;lamp.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});group.add(lamp);
}

export function addRealWorldModels(group,osmElements,roads,world){
  let cancelled=false;
  const lampNodes=osmElements.filter(e=>e.type==="node"&&e.tags?.highway==="street_lamp").slice(0,90);
  const segments=roadSegments(roads);
  const staticSpots=[];
  for(const segment of segments){
    if(staticSpots.length>=22)break;
    const p=segment.properties,nature=String(p.nature??p.NATURE??"").toLowerCase();
    const spacing=/autoroute|nationale|départementale/.test(nature)?75:105;
    const count=Math.max(1,Math.floor(segment.length/spacing));
    for(let i=0;i<count&&staticSpots.length<22;i++){
      const t=(i+1)/(count+1),dx=segment.b.x-segment.a.x,dz=segment.b.z-segment.a.z,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
      const x=segment.a.x+dx*t,z=segment.a.z+dz*t,side=staticSpots.length%2?1:-1;
      if(staticSpots.some(v=>Math.hypot(v.x-x,v.z-z)<22))continue;
      staticSpots.push({x:x+nx*side*3.1,z:z+nz*side*3.1,angle:Math.atan2(dx,dz)});
    }
  }
  for(const element of osmElements){
    if(element.type!=="way"||element.tags?.amenity!=="parking"||!Array.isArray(element.geometry)||element.geometry.length<4||staticSpots.length>=42)continue;
    const points=element.geometry.map(point=>local(point.lon,point.lat)),minX=Math.min(...points.map(v=>v.x)),maxX=Math.max(...points.map(v=>v.x)),minZ=Math.min(...points.map(v=>v.z)),maxZ=Math.max(...points.map(v=>v.z));
    const horizontal=(maxX-minX)>(maxZ-minZ),centerX=(minX+maxX)/2,centerZ=(minZ+maxZ)/2;
    for(let n=0;n<Math.min(4,Math.floor(Math.max(maxX-minX,maxZ-minZ)/5))&&staticSpots.length<42;n++){
      const offset=(n-1.5)*5.1;
      const x=horizontal?centerX+offset:centerX+(n%2?2.2:-2.2),z=horizontal?centerZ+(n%2?2.2:-2.2):centerZ+offset;
      staticSpots.push({x,z,angle:horizontal?0:Math.PI/2});
    }
  }
  staticSpots.forEach((spot,i)=>{const car=makeCar(i);car.position.set(spot.x,world.heightAt(spot.x,spot.z),spot.z);car.rotation.y=spot.angle;group.add(car);});

  const trafficSegments=segments.filter(s=>s.length>70).slice(0,90);
  const traffic=[];
  for(let i=0;i<Math.min(14,trafficSegments.length);i++){
    const segment=trafficSegments[(i*7)%trafficSegments.length],dx=segment.b.x-segment.a.x,dz=segment.b.z-segment.a.z,len=segment.length;
    const nx=-dz/len,nz=dx/len,side=i%2?1:-1,t=(.12+(i*.173)% .72);
    const car=makeCar(i+2);group.add(car);
    traffic.push({car,segment,t,speed:5.5+(i%5)*1.6,side,lane:1.35+(i%3)*.18});
  }
  group.userData.updateTraffic=(dt)=>{
    for(const item of traffic){
      item.t+=item.speed*dt/item.segment.length;
      if(item.t>1)item.t-=1;
      const s=item.segment,dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,len=s.length,nx=-dz/len,nz=dx/len;
      const x=s.a.x+dx*item.t+nx*item.side*item.lane,z=s.a.z+dz*item.t+nz*item.side*item.lane;
      item.car.position.set(x,world.heightAt(x,z),z);
      item.car.rotation.y=Math.atan2(dx,dz)+(item.side<0?Math.PI:0);
    }
  };
  Promise.allSettled([loadLamp()]).then(([result])=>{
    if(cancelled||!group.parent)return;
    for(const node of lampNodes){
      if(result.status==="fulfilled"){
        const p=local(node.lon,node.lat),y=world.heightAt(p.x,p.z),model=result.value.clone(true),box=new THREE.Box3().setFromObject(model),height=box.max.y-box.min.y;
        if(height>0){const scale=8.7/height;model.scale.setScalar(scale);model.position.set(p.x-(box.min.x+box.max.x)*.5*scale,y-box.min.y*scale,p.z-(box.min.z+box.max.z)*.5*scale);}
        model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});group.add(model);
      }else addLampFallback(group,node,world);
    }
  });
  return ()=>{cancelled=true;};
}
