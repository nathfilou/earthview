import * as THREE from "three";
import { getBuildingMaterials, getRoadMaterial } from "./materials.js?build=0031";
import { addRealWorldModels } from "./models.js?build=0031";

const WFS = "https://data.geopf.fr/wfs/ows";
const ANCHOR = { lat: 50.53071, lon: 2.63947 };
const RADIUS = 320;
const MAX_BUILDINGS = 1400;
const MAX_ROADS = 2400;
const MAX_VEGETATION = 700;
const MAX_WATER = 250;
const REFRESH_DISTANCE = 140;

let activeKey = "";
let controller = null;
let root = null;
let statusNode = null;

const toLocal = ([lon, lat]) => ({
  x: (lon - ANCHOR.lon) * 111320 * Math.cos(ANCHOR.lat * Math.PI / 180),
  z: (lat - ANCHOR.lat) * 111320
});

function wfsUrl(typeName, bbox, count) {
  const params = new URLSearchParams({
    SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature",
    TYPENAMES: typeName, SRSNAME: "CRS:84",
    BBOX: bbox.join(",") + ",CRS:84", COUNT: String(count),
    OUTPUTFORMAT: "application/json"
  });
  return WFS + "?" + params.toString();
}

async function fetchLayerOptional(typeName, bbox, count, signal) {
  try { return await fetchLayer(typeName, bbox, count, signal); }
  catch (error) {
    if (error.name === "AbortError") throw error;
    console.warn("EarthView couche facultative indisponible :", typeName, error);
    return [];
  }
}

async function fetchLayer(typeName, bbox, count, signal) {
  const response = await fetch(wfsUrl(typeName, bbox, count), {
    signal, headers: { Accept: "application/geo+json, application/json" }
  });
  if (!response.ok) throw new Error("IGN WFS " + response.status + " (" + typeName + ")");
  const data = await response.json();
  if (!Array.isArray(data.features)) throw new Error("Réponse GeoJSON invalide (" + typeName + ")");
  return data.features;
}

// Données OSM réelles : noms de lieux, occupation du sol et voies ferrées.
// Requête directe depuis le navigateur : aucun transfert lourd ne passe par le VPS.
async function fetchOsm(bbox, signal) {
  const [west, south, east, north] = bbox;
  const box = [south, west, north, east].join(",");
  const query = "[out:json][timeout:22];(" +
    'way["landuse"~"^(residential|commercial|retail|industrial|railway|farmland|farmyard|meadow|orchard|vineyard|forest|grass|cemetery|recreation_ground|allotments|brownfield|greenfield|quarry|reservoir|basin)$"](' + box + ');' +
    'way["amenity"~"^(parking|school|hospital|university|kindergarten|place_of_worship|library|community_centre|fire_station|police|townhall|marketplace|fuel|restaurant|cafe|fast_food|pharmacy|doctors|dentist|post_office|bank|theatre|cinema|sports_centre|swimming_pool)$"](' + box + ');' +
    'way["natural"~"^(wood|scrub|water|wetland|heath|grassland|beach|sand|bare_rock|cliff|spring|glacier)$"](' + box + ');' +
    'way["leisure"~"^(park|garden|golf_course|pitch|cemetery|playground|stadium|sports_centre|marina|nature_reserve|dog_park|common)$"](' + box + ');' +
    'way["tourism"~"^(museum|attraction|hotel|camp_site|caravan_site|zoo|theme_park|viewpoint)$"](' + box + ');' +
    'way["man_made"~"^(pier|bridge|tower|water_tower|silo|works|storage_tank|communications_tower|lighthouse|chimney)$"](' + box + ');' +
    'way["historic"](' + box + ');' +
    'way["barrier"~"^(retaining_wall|ditch|guard_rail|city_wall|hedge|fence|wall)$"](' + box + ');' +
    'way["waterway"](' + box + ');' +
    'way["highway"~"^(footway|path|cycleway|pedestrian|steps|track|service|motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|road)$"](' + box + ');' +
    'way["power"="line"](' + box + ');' +
    'way["railway"~"^(rail|tram|subway|light_rail)$"](' + box + ');' +
    'node["natural"~"^(tree|spring|peak|cave_entrance)$"](' + box + ');' +
    'way["natural"="tree_row"](' + box + ');' +
    'way["junction"="roundabout"](' + box + ');' +
    'way["highway"="crossing"](' + box + ');' +
    'node["entrance"](' + box + ');' +
    'node["highway"~"^(bus_stop|street_lamp|crossing|traffic_signals|stop)$"](' + box + ');' +
    'node["railway"~"^(station|halt|tram_stop)$"](' + box + ');' +
    'node["amenity"~"^(bench|waste_basket|fountain|post_box|fire_hydrant|bicycle_parking|drinking_water|shelter|telephone|atm|vending_machine|school|hospital|library|police|fire_station|townhall|marketplace|fuel|restaurant|cafe|fast_food|pharmacy|doctors|dentist|post_office|bank|theatre|cinema|toilets|recycling|charging_station)$"](' + box + ');' +
    'node["barrier"~"^(bollard|gate|lift_gate)$"](' + box + ');' +
    'node["man_made"~"^(utility_pole|mast|street_cabinet|water_tower|silo)$"](' + box + ');' +
    'node["traffic_sign"](' + box + ');' +
    'node["shop"](' + box + ');' +
    'node["craft"](' + box + ');' +
    'node["historic"](' + box + ');' +
    'node["emergency"~"^(defibrillator|phone)$"](' + box + ');' +
    'node["tourism"~"^(information|artwork|attraction)$"](' + box + ');' +
    'node["public_transport"="platform"](' + box + ');' +
    ");out center geom;";
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];
  let lastError = null;
  for (const endpoint of endpoints) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 26000);
    const abortParent = () => controller.abort();
    signal.addEventListener("abort", abortParent, { once: true });
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: "data=" + encodeURIComponent(query),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Overpass HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data.elements)) throw new Error("Réponse OSM invalide");
      console.info("EarthView OSM chargé depuis", endpoint, "·", data.elements.length, "objets");
      return data.elements;
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error;
      console.warn("Relais OSM indisponible, essai du suivant :", endpoint, error);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abortParent);
    }
  }
  console.warn("Tous les relais OSM sont indisponibles :", lastError);
  return [];
}
function polygonsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function linesOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "LineString") return [geometry.coordinates];
  if (geometry.type === "MultiLineString") return geometry.coordinates;
  return [];
}

function buildingHeight(properties) {
  const direct = Number(properties.hauteur ?? properties.HAUTEUR ?? properties.hauteur_maximale ?? properties.HAUTEUR_MAXIMALE ?? properties.height);
  if (Number.isFinite(direct) && direct >= 2 && direct <= 100) return direct;
  const levels = Number(properties.nombre_d_etages ?? properties.NOMBRE_D_ETAGES ?? properties.nb_etages ?? properties.NB_ETAGES);
  if (Number.isFinite(levels) && levels > 0 && levels <= 30) return Math.max(3, levels * 3);
  return 6;
}


function materialKind(value, fallback) {
  const material = String(value || "").toLowerCase();
  if (material.includes("brique") || material.includes("terre cuite")) return "brick";
  if (material.includes("pierre") || material.includes("moellon")) return "stone";
  if (material.includes("bois")) return "timber";
  if (material.includes("béton") || material.includes("beton")) return "concrete";
  if (material.includes("ardoise") || material.includes("schiste")) return "slate";
  if (material.includes("tuile") || material.includes("terre-cuite")) return "tile";
  if (material.includes("métal") || material.includes("metal") || material.includes("zinc")) return "metal";
  if (material.includes("enduit") || material.includes("crépi") || material.includes("crepi")) return "plaster";
  return fallback;
}

function buildingMaterialKinds(properties) {
  const wallValue = properties.materiaux_des_murs ?? properties.MATERIAUX_DES_MURS ?? properties.materiaux_murs;
  const roofValue = properties.materiaux_de_la_toiture ?? properties.MATERIAUX_DE_LA_TOITURE ?? properties.materiaux_toiture;
  const usage = String(properties.usage_1 ?? properties.USAGE_1 ?? "").toLowerCase();
  const wallFallback = usage.includes("industri") ? "concrete" : usage.includes("agricol") ? "stone" : "plaster";
  const roofFallback = usage.includes("industri") ? "metal" : "tile";
  return {
    wall: materialKind(wallValue, wallFallback),
    roof: materialKind(roofValue, roofFallback)
  };
}

function buildingBaseY(properties, center, world) {
  const absolute = Number(properties.altitude_minimale_sol ?? properties.ALTITUDE_MINIMALE_SOL);
  if (Number.isFinite(absolute) && absolute > 0 && world.baseAltitude !== null) {
    const relative = absolute - world.baseAltitude;
    if (relative > -20 && relative < 80) return relative;
  }
  return world.heightAt(center.x, center.z);
}

function makeBuildingGeometry(feature, world) {
  const properties = feature.properties || {};
  const height = buildingHeight(properties);
  const geometries = [];
  for (const polygon of polygonsOf(feature.geometry)) {
    const outer = polygon[0];
    if (!outer || outer.length < 4) continue;
    const points = outer.map(toLocal);
    const center = points.reduce((a, p) => ({ x: a.x + p.x / points.length, z: a.z + p.z / points.length }), { x: 0, z: 0 });
    const shape = new THREE.Shape();
    shape.moveTo(points[0].x, -points[0].z);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, -points[i].z);
    shape.closePath();
    for (const hole of polygon.slice(1)) {
      if (!hole || hole.length < 4) continue;
      const ring = hole.map(toLocal);
      const path = new THREE.Path();
      path.moveTo(ring[0].x, -ring[0].z);
      for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].x, -ring[i].z);
      path.closePath();
      shape.holes.push(path);
    }
    const baseY = buildingBaseY(properties, center, world);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, baseY, 0);
    geometry.computeVertexNormals();
    geometries.push(geometry);
  }
  const materials = buildingMaterialKinds(properties);
  const roofGeometries = [];
  for (const polygon of polygonsOf(feature.geometry)) {
    const outer=polygon[0];
    if(!outer||outer.length<4)continue;
    const points=outer.map(toLocal);
    const center=points.reduce((a,p)=>({x:a.x+p.x/points.length,z:a.z+p.z/points.length}),{x:0,z:0});
    const shape=new THREE.Shape();
    shape.moveTo(points[0].x,-points[0].z);
    for(let i=1;i<points.length;i++)shape.lineTo(points[i].x,-points[i].z);
    shape.closePath();
    for(const hole of polygon.slice(1)){
      if(!hole||hole.length<4)continue;
      const ring=hole.map(toLocal),path=new THREE.Path();
      path.moveTo(ring[0].x,-ring[0].z);
      for(let i=1;i<ring.length;i++)path.lineTo(ring[i].x,-ring[i].z);
      path.closePath();shape.holes.push(path);
    }
    const baseY=buildingBaseY(properties,center,world)+height;
    const roof=new THREE.ShapeGeometry(shape);
    roof.rotateX(-Math.PI/2);
    roof.translate(0,baseY+0.035,0);
    roof.computeVertexNormals();
    roofGeometries.push(roof);
  }
  return { geometries, roofGeometries, materialKey: materials.wall + "|" + materials.roof, materials };
}

function collectWindowMatrices(features, world) {
  const jambs = [], lintels = [], sills = [], glass = [], backs = [], shutters = [];
  const unit = new THREE.Vector3(1, 0, 0);
  for (const feature of features) {
    const properties = feature.properties || {};
    const height = buildingHeight(properties);
    const usage = String(properties.usage_1 ?? properties.USAGE_1 ?? "").toLowerCase();
    if (usage.includes("industri") || usage.includes("hangar") || height < 3.6) continue;
    const floors = Math.max(1, Math.min(8, Math.floor(height / 3)));
    for (const polygon of polygonsOf(feature.geometry)) {
      const ring = polygon[0];
      if (!ring || ring.length < 4) continue;
      const points = ring.map(toLocal);
      const center = points.reduce((sum,p)=>({x:sum.x+p.x/points.length,z:sum.z+p.z/points.length}),{x:0,z:0});
      const baseY = buildingBaseY(properties, center, world);
      for (let i=1;i<points.length;i++) {
        const a=points[i-1], b=points[i], dx=b.x-a.x, dz=b.z-a.z, length=Math.hypot(dx,dz);
        if (length < 5.2 || length > 65) continue;
        const tangent=new THREE.Vector3(dx/length,0,dz/length);
        const midX=(a.x+b.x)*0.5,midZ=(a.z+b.z)*0.5;
        let nx=dz/length,nz=-dx/length;
        if(pointInRing(midX+nx*0.4,midZ+nz*0.4,points)){nx=-nx;nz=-nz;}
        const normal=new THREE.Vector3(nx,0,nz);
        const rotation=new THREE.Quaternion().setFromUnitVectors(unit,tangent);
        const count=Math.max(1,Math.min(14,Math.floor((length-1.6)/3.2)));
        const spacing=length/(count+1);
        for(let floor=0;floor<floors;floor++){
          const y=baseY+1.48+floor*3.0;
          if(y+0.68>baseY+height-0.18) continue;
          for(let n=1;n<=count;n++){
            const distance=spacing*n;
            const centerPos=new THREE.Vector3(a.x+tangent.x*distance,y,a.z+tangent.z*distance).addScaledVector(normal,-0.012);
            const matrix=(offset,scale)=>new THREE.Matrix4().compose(centerPos.clone().add(offset),rotation,scale);
            const sideOffset=0.56, barDepth=0.09;
            backs.push(matrix(new THREE.Vector3(0,0,-0.135),new THREE.Vector3(1.12,1.28,0.06)));
            jambs.push(matrix(new THREE.Vector3(-sideOffset,0,-0.025),new THREE.Vector3(0.065,1.28,0.065)));
            jambs.push(matrix(new THREE.Vector3(sideOffset,0,-0.025),new THREE.Vector3(0.065,1.28,0.065)));
            lintels.push(matrix(new THREE.Vector3(0,0.61,-0.025),new THREE.Vector3(1.12,0.065,0.065)));
            lintels.push(matrix(new THREE.Vector3(0,-0.61,-0.025),new THREE.Vector3(1.12,0.065,0.065)));
            sills.push(matrix(new THREE.Vector3(0,-0.65,0.035),new THREE.Vector3(1.18,0.075,0.12)));
            glass.push(matrix(new THREE.Vector3(0,0,-0.075),new THREE.Vector3(0.98,1.12,0.018)));
            const shutterSeed = Math.abs(Math.floor(a.x * 7 + b.z * 11 + n * 13 + floor * 17));
            if (shutterSeed % 5 === 0) {
              shutters.push(matrix(new THREE.Vector3(-0.70,0,-0.005),new THREE.Vector3(0.12,1.12,0.045)));
              shutters.push(matrix(new THREE.Vector3(0.70,0,-0.005),new THREE.Vector3(0.12,1.12,0.045)));
            }
          }
        }
      }
    }
  }
  return {jambs,lintels,sills,glass,backs,shutters};
}

function addWindowInstances(group, features, world) {
  const data=collectWindowMatrices(features,world);
  if(!data.glass.length) return;
  const make=(matrices,material)=>{
    if(!matrices.length)return;
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,matrices.length);
    matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
    mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  };
  make(data.backs,new THREE.MeshStandardMaterial({color:0x202c32,roughness:0.8}));
  make(data.jambs,new THREE.MeshStandardMaterial({color:0xe1ded2,roughness:0.72,metalness:0.04}));
  make(data.lintels,new THREE.MeshStandardMaterial({color:0xe1ded2,roughness:0.72,metalness:0.04}));
  make(data.sills,new THREE.MeshStandardMaterial({color:0x9b9a91,roughness:0.9}));
  make(data.shutters,new THREE.MeshStandardMaterial({color:0x465b50,roughness:0.78}));
  make(data.glass,new THREE.MeshPhysicalMaterial({
    color:0x6d8993,roughness:0.16,metalness:0.18,transmission:0.08,
    transparent:true,opacity:0.94,emissive:0x10191d,emissiveIntensity:0.025,envMapIntensity:1.35
  }));
}

function addTreeInstances(group, treeFeatures, world, osmElements = [], vegetation = []) {
  const positions=[],seen=new Set();
  const add=(lon,lat)=>{
    if(!Number.isFinite(lon)||!Number.isFinite(lat))return;
    const p=toLocal([lon,lat]);if(Math.abs(p.x)>RADIUS+35||Math.abs(p.z)>RADIUS+35)return;
    const key=Math.round(p.x/3)+":"+Math.round(p.z/3);if(seen.has(key))return;
    seen.add(key);positions.push(p);
  };
  for(const feature of treeFeatures)if(feature.geometry?.type==="Point")add(feature.geometry.coordinates?.[0],feature.geometry.coordinates?.[1]);
  const forestRings=[];
  for(const e of osmElements){
    const t=e.tags||{};
    if(e.type==="node"&&t.natural==="tree")add(e.lon,e.lat);
    if(e.type==="way"&&Array.isArray(e.geometry)){
      if(t.natural==="tree_row"){
        for(let i=1;i<e.geometry.length;i++){
          const a=e.geometry[i-1],b=e.geometry[i],pa=toLocal([a.lon,a.lat]),pb=toLocal([b.lon,b.lat]),count=Math.max(1,Math.floor(Math.hypot(pb.x-pa.x,pb.z-pa.z)/7));
          for(let n=0;n<=count;n++){const q=n/count;add(a.lon+(b.lon-a.lon)*q,a.lat+(b.lat-a.lat)*q);}
        }
      }
      if(t.landuse==="forest"||t.natural==="wood"||t.natural==="forest")forestRings.push(e.geometry.map(q=>toLocal([q.lon,q.lat])));
    }
  }
  for(const feature of vegetation){
    const nature=String(feature.properties?.nature??feature.properties?.NATURE??"").toLowerCase();
    if(/forêt|foret|bois|arbor/.test(nature))for(const poly of polygonsOf(feature.geometry))if(poly[0])forestRings.push(poly[0].map(toLocal));
  }
  for(const ring of forestRings){
    if(ring.length<4||positions.length>=2100)continue;
    const minX=Math.min(...ring.map(v=>v.x)),maxX=Math.max(...ring.map(v=>v.x)),minZ=Math.min(...ring.map(v=>v.z)),maxZ=Math.max(...ring.map(v=>v.z));
    const step=10.5,seed=Math.abs(Math.round(minX*13+minZ*7))%997;
    for(let z=minZ+step/2;z<maxZ&&positions.length<2100;z+=step)for(let x=minX+step/2;x<maxX&&positions.length<2100;x+=step){
      const jx=Math.sin((x+seed)*12.9898+(z-seed)*78.233)*1.1,jz=Math.cos((z+seed)*9.113+(x-seed)*41.71)*1.1;
      if(pointInRing(x+jx,z+jz,ring))add(ANCHOR.lon+(x+jx)/(111320*Math.cos(ANCHOR.lat*Math.PI/180)),ANCHOR.lat+(z+jz)/111320);
    }
  }
  const points=positions.slice(0,2100);if(!points.length)return;
  const trunkGeometry=new THREE.CylinderGeometry(.10,.24,1,9,1),crownGeometry=new THREE.SphereGeometry(1,12,9);
  const trunks=new THREE.InstancedMesh(trunkGeometry,new THREE.MeshStandardMaterial({color:0x59402b,roughness:1}),points.length);
  const crowns=new THREE.InstancedMesh(crownGeometry,new THREE.MeshStandardMaterial({color:0x41633b,roughness:1}),points.length*3);
  const dummy=new THREE.Object3D();let crownIndex=0;
  points.forEach((p,index)=>{
    const base=world.heightAt(p.x,p.z),scale=.78+((index*37)%51)/100,height=5.2*scale;
    dummy.position.set(p.x,base+height*.42,p.z);dummy.scale.set(1,height*.84,1);dummy.rotation.set(0,0,0);dummy.updateMatrix();trunks.setMatrixAt(index,dummy.matrix);
    const lobes=[[0,0,0,1.05,1.02,1.02],[-.78,-.22,.12,.76,.78,.82],[.72,-.16,-.10,.78,.82,.78]];
    for(const [ox,oy,oz,sx,sy,sz] of lobes){dummy.position.set(p.x+ox*scale,base+height*.80+oy*scale,p.z+oz*scale);dummy.scale.set(1.75*scale*sx,1.75*scale*sy,1.75*scale*sz);dummy.rotation.y=(index*2.399+crownIndex)%(Math.PI*2);dummy.updateMatrix();crowns.setMatrixAt(crownIndex,dummy.matrix);const shade=.82+((index*13+crownIndex*7)%30)/100;crowns.setColorAt(crownIndex,new THREE.Color(.28*shade,.43*shade,.25*shade));crownIndex++;}
  });
  trunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;trunks.castShadow=crowns.castShadow=true;trunks.receiveShadow=crowns.receiveShadow=true;group.add(trunks,crowns);
}

function roadWidth(properties) {
  const measured = Number(properties.largeur_de_chaussee ?? properties.LARGEUR_DE_CHAUSSEE);
  // BD TOPO stores this attribute in metres; only trust plausible surveyed values.
  if (Number.isFinite(measured) && measured >= 2 && measured <= 24) return measured;
  const nature = String(properties.nature ?? properties.NATURE ?? "").toLowerCase();
  const importance = Number(properties.importance ?? properties.IMPORTANCE);
  if (nature.includes("autoroute")) return 10.5;
  if (nature.includes("quasi")) return 7;
  if (nature.includes("nationale")) return 7.2;
  if (nature.includes("départementale")) return 6.2;
  if (nature.includes("boulevard") || nature.includes("avenue")) return 6.2;
  if (nature.includes("rue")) return 4.8;
  if (nature.includes("chemin") || nature.includes("piste")) return 2.8;
  if (nature.includes("sentier")) return 1.4;
  if (importance === 1) return 9.5;
  if (importance === 2) return 7.2;
  if (importance === 3) return 5.8;
  if (importance === 4) return 4.8;
  return 3.6;
}
function areaColor(properties, water = false) {
  if (water) return 0x477f91;
  const nature = String(properties.nature ?? properties.NATURE ?? "").toLowerCase();
  if (nature.includes("forêt") || nature.includes("foret") || nature.includes("bois") || nature.includes("arbor")) return 0x294b32;
  if (nature.includes("haie")) return 0x3c6038;
  if (nature.includes("lande")) return 0x68734a;
  if (nature.includes("vigne") || nature.includes("verger")) return 0x647747;
  return 0x71834d;
}

function makeAreaGeometry(feature, world, offset = 0.16) {
  const geometries = [];
  for (const polygon of polygonsOf(feature.geometry)) {
    const outer = polygon[0];
    if (!outer || outer.length < 4) continue;
    const points = outer.map(toLocal);
    const shape = new THREE.Shape();
    shape.moveTo(points[0].x, -points[0].z);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, -points[i].z);
    shape.closePath();
    for (const hole of polygon.slice(1)) {
      if (!hole || hole.length < 4) continue;
      const ring = hole.map(toLocal);
      const path = new THREE.Path();
      path.moveTo(ring[0].x, -ring[0].z);
      for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].x, -ring[i].z);
      path.closePath();
      shape.holes.push(path);
    }
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      position.setY(i, world.heightAt(x, z) + offset);
    }
    geometry.computeVertexNormals();
    geometries.push(geometry);
  }
  return geometries;
}

function addOsmGeoObjects(group,elements,world,roads=[]) {
  const paths={p:[],i:[]},water={p:[],i:[]},crossings={p:[],i:[]},parkingLines={p:[],i:[]},waterWalls={p:[],i:[]},fuelStations=[],roundaboutIslands=[],roundaboutCurbs=[],hedges=[],fences=[],lamps=[],lampHeads=[],lampArms=[],lampLights=[],signalHeads=[],signalRed=[],signalAmber=[],signalGreen=[],benches=[],benchBacks=[],benchLegs=[],benchSeatSlats=[],benchBackSlats=[],benchRails=[],busPoles=[],busSigns=[],hydrants=[],bins=[],postBoxes=[],fountains=[],bikeRacks=[],signals=[];
  const strip=(target,a,b,width)=>{
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<0.5||len>250)return;
    const nx=-dz/len*width/2,nz=dx/len*width/2,ya=world.heightAt(a.x,a.z)+0.2,yb=world.heightAt(b.x,b.z)+0.2,s=target.p.length/3;
    target.p.push(a.x+nx,ya,a.z+nz,a.x-nx,ya,a.z-nz,b.x+nx,yb,b.z+nz,b.x-nx,yb,b.z-nz);
    target.i.push(s,s+2,s+1,s+2,s+3,s+1);
  };
  for(const e of elements){
    const t=e.tags||{};
    if(e.type==="node"&&t.highway==="crossing"){
      const p=toLocal([e.lon,e.lat]);let nearest=null,nearestD=Infinity;
      for(const road of roads){for(const line of linesOf(road.geometry)){for(let i=1;i<line.length;i++){const a=toLocal(line[i-1]),b=toLocal(line[i]),d=segmentDistanceSquared(p.x,p.z,a,b);if(d<nearestD){nearestD=d;nearest={a,b,width:roadWidth(road.properties||{})};}}}}
      if(nearest&&nearestD<64){const dx=nearest.b.x-nearest.a.x,dz=nearest.b.z-nearest.a.z,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len,half=Math.min(3.2,nearest.width*.48),tx=dx/len,tz=dz/len,baseY=world.heightAt(p.x,p.z)+.24;
        for(let stripe=-2;stripe<=2;stripe++){const along=stripe*.72,cx=p.x+tx*along,cz=p.z+tz*along,start=crossings.p.length/3;
          crossings.p.push(cx+nx*half,baseY,cz+nz*half,cx-nx*half,baseY,cz-nz*half,cx+nx*half,baseY+.015,cz+nz*half,cx-nx*half,baseY+.015,cz-nz*half);
          crossings.i.push(start,start+2,start+1,start+2,start+3,start+1);
        }
      }
    }
    if(e.type==="way"&&Array.isArray(e.geometry)&&e.geometry.length>1){
      const pts=e.geometry.map(p=>toLocal([p.lon,p.lat]));
      if(t.highway==="crossing"&&pts.length>1){const mid=pts[Math.floor(pts.length/2)],a=pts[0],b=pts[pts.length-1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len>.5){const tx=dx/len,tz=dz/len,nx=-tz,nz=tx,base=world.heightAt(mid.x,mid.z)+.25;for(let stripe=-3;stripe<=3;stripe++){const along=stripe*.58,cx=mid.x+tx*along,cz=mid.z+tz*along,half=2.8,s=crossings.p.length/3;crossings.p.push(cx+nx*half,base,cz+nz*half,cx-nx*half,base,cz-nz*half,cx+nx*half,base+.012,cz+nz*half,cx-nx*half,base+.012,cz-nz*half);crossings.i.push(s,s+2,s+1,s+2,s+3,s+1);}}}
      if(t.junction==="roundabout"&&pts.length>5){const center=pts.reduce((v,q)=>({x:v.x+q.x/pts.length,z:v.z+q.z/pts.length}),{x:0,z:0}),radius=pts.reduce((v,q)=>v+Math.hypot(q.x-center.x,q.z-center.z),0)/pts.length-roadWidth(t)*.62;if(radius>2.5&&radius<45){const y=world.heightAt(center.x,center.z)+.30;roundaboutIslands.push(new THREE.Matrix4().compose(new THREE.Vector3(center.x,y,center.z),new THREE.Quaternion(),new THREE.Vector3(radius*2,.18,radius*2)));roundaboutCurbs.push({x:center.x,z:center.z,y,radius});}}
      if(t.amenity==="fuel"&&pts.length>2){const center=pts.reduce((v,q)=>({x:v.x+q.x/pts.length,z:v.z+q.z/pts.length}),{x:0,z:0});if(!fuelStations.some(s=>Math.hypot(s.x-center.x,s.z-center.z)<14))fuelStations.push(center);}
      if(t.amenity==="parking"&&pts.length>3){const minX=Math.min(...pts.map(q=>q.x)),maxX=Math.max(...pts.map(q=>q.x)),minZ=Math.min(...pts.map(q=>q.z)),maxZ=Math.max(...pts.map(q=>q.z)),horizontal=(maxX-minX)>(maxZ-minZ),span=horizontal?maxZ-minZ:maxX-minX;for(let d=-span/2+2.7;d<span/2;d+=2.7){const a=horizontal?{x:(minX+maxX)/2-(maxX-minX)*.42,z:(minZ+maxZ)/2+d}:{x:(minX+maxX)/2+d,z:(minZ+maxZ)/2-(maxZ-minZ)*.42},b=horizontal?{x:(minX+maxX)/2+(maxX-minX)*.42,z:a.z}:{x:a.x,z:(minZ+maxZ)/2+(maxZ-minZ)*.42};if(pointInRing(a.x,a.z,pts)&&pointInRing(b.x,b.z,pts))strip(parkingLines,a,b,.09);}}
      if(t.waterway){const w=parseFloat(t.width)||(["river","canal"].includes(t.waterway)?7:t.waterway==="stream"?2.2:1.1);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),width=Math.min(24,Math.max(1.1,w));strip(water,a,b,width);if(len>.5&&len<250){const nx=-dz/len*width*.5,nz=dx/len*width*.5,ya=world.heightAt(a.x,a.z)+.17,yb=world.heightAt(b.x,b.z)+.17,depth=(t.waterway==="river"||t.waterway==="canal")?.85:.38,s=waterWalls.p.length/3;waterWalls.p.push(a.x+nx,ya,a.z+nz,a.x+nx,ya-depth,a.z+nz,b.x+nx,yb,b.z+nz,b.x+nx,yb-depth,b.z+nz,a.x-nx,ya,a.z-nz,a.x-nx,ya-depth,a.z-nz,b.x-nx,yb,b.z-nz,b.x-nx,yb-depth,b.z-nz);waterWalls.i.push(s,s+2,s+1,s+2,s+3,s+1,s+4,s+6,s+5,s+6,s+7,s+5);}}}
      if(t.highway&&["footway","path","cycleway","pedestrian","steps","track","service"].includes(t.highway)){const w=parseFloat(t.width)||(t.highway==="cycleway"?2.2:t.highway==="service"?2.8:1.35);for(let i=1;i<pts.length;i++)strip(paths,pts[i-1],pts[i],w);}
      if(t.barrier==="hedge"||t.barrier==="fence"||t.barrier==="wall"){
        for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<1||len>100)continue;const count=Math.ceil(len/(t.barrier==="hedge"?1.8:5)),angle=Math.atan2(-dz,dx);
          for(let n=0;n<count;n++){const q=(n+0.5)/count,x=a.x+dx*q,z=a.z+dz*q,y=world.heightAt(x,z),hedge=t.barrier==="hedge";
            const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y+(hedge?0.65:0.7),z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle),new THREE.Vector3(len/count,hedge?1.3:0.85,hedge?0.75:0.13));
            (hedge?hedges:fences).push(m);
          }
        }
      }
    }
    if(e.type==="node"){
      const p=toLocal([e.lon,e.lat]);
      const roadBuffer= t.highway==="crossing"||t.highway==="traffic_signals"||t.amenity==="fuel" ? 0 : 1.8;
      if(roadBuffer>0){
        let onCarriageway=false;
        for(const roadFeature of roads){
          for(const roadLine of linesOf(roadFeature.geometry)){
            for(let ri=1;ri<roadLine.length;ri++){
              const ra=toLocal(roadLine[ri-1]),rb=toLocal(roadLine[ri]);
              const half=roadWidth(roadFeature.properties||{})*.5+roadBuffer;
              if(segmentDistanceSquared(p.x,p.z,ra,rb)<half*half){onCarriageway=true;break;}
            }
            if(onCarriageway)break;
          }
          if(onCarriageway)break;
        }
        if(onCarriageway && !["crossing","traffic_signals"].includes(t.highway)) continue;
      }
      const y=world.heightAt(p.x,p.z);
      if(t.amenity==="fuel"&&!fuelStations.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<14))fuelStations.push(p);
      const box=(h,sx,sy,sz)=>new THREE.Matrix4().compose(new THREE.Vector3(p.x,y+h,p.z),new THREE.Quaternion(),new THREE.Vector3(sx,sy,sz));
      if(t.highway==="street_lamp"){lamps.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x,y+2.35,p.z),new THREE.Quaternion(),new THREE.Vector3(.085,4.7,.085)));lampArms.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x+.42,y+4.62,p.z),new THREE.Quaternion(),new THREE.Vector3(.9,.065,.065)));lampHeads.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x+.84,y+4.55,p.z),new THREE.Quaternion(),new THREE.Vector3(.38,.09,.19)));lampLights.push({x:p.x+.84,y:y+4.48,z:p.z});}
      if(t.highway==="bus_stop"||t.public_transport==="platform"||t.railway==="station"||t.railway==="halt"){busPoles.push(box(.95,.045,1.9,.045));busSigns.push(box(1.92,.34,.52,.09));}
      if(t.amenity==="bench"){
        // Banc à lattes : cinq lames d'assise, trois lames de dossier et piétements latéraux.
        for(let slat=0;slat<5;slat++) benchSeatSlats.push(new THREE.Matrix4().compose(
          new THREE.Vector3(p.x,y+.52,p.z-.20+slat*.10),new THREE.Quaternion(),new THREE.Vector3(1.62,.075,.075)));
        for(let slat=0;slat<3;slat++) benchBackSlats.push(new THREE.Matrix4().compose(
          new THREE.Vector3(p.x,y+.91+slat*.17,p.z-.245),new THREE.Quaternion(),new THREE.Vector3(1.62,.105,.065)));
        for(const ox of [-.68,.68]){
          benchLegs.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x+ox,y+.25,p.z),new THREE.Quaternion(),new THREE.Vector3(.075,.5,.075)));
          benchRails.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x+ox,y+.56,p.z-.10),new THREE.Quaternion(),new THREE.Vector3(.075,.92,.075)));
          benchRails.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x+ox,y+.83,p.z-.245),new THREE.Quaternion(),new THREE.Vector3(.075,.075,.32)));
        }
      }
      if(t.amenity==="fire_hydrant")hydrants.push(box(.32,.24,.64,.24));
      if(t.amenity==="waste_basket")bins.push(box(.55,.35,.8,.35));
      if(t.amenity==="post_box")postBoxes.push(box(.8,.45,1.25,.4));
      if(t.amenity==="fountain")fountains.push(box(.45,.9,.9,.9));
      if(t.amenity==="bicycle_parking")bikeRacks.push(box(.55,1.2,.9,.12));
      if(t.highway==="traffic_signals"){signals.push(box(2.1,.09,4.2,.09));signalHeads.push(box(4.05,.16,.48,.2));signalRed.push(box(4.17,.055,.10,.10));signalAmber.push(box(4.05,.055,.10,.10));signalGreen.push(box(3.93,.055,.10,.10));}

    }
  }
  const surface=(data,color,roughness=1,physical=false)=>{if(!data.p.length)return;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(data.p,3));g.setIndex(data.i);g.computeVertexNormals();const material=physical?new THREE.MeshPhysicalMaterial({color,roughness,metalness:.08,clearcoat:.92,clearcoatRoughness:.12,transparent:true,opacity:.94,side:THREE.DoubleSide,envMapIntensity:1.15}):new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});const m=new THREE.Mesh(g,material);m.frustumCulled=false;m.receiveShadow=true;group.add(m);};
  const instances=(matrices,color)=>{if(!matrices.length)return;const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color,roughness:.88}),matrices.length);matrices.forEach((v,i)=>m.setMatrixAt(i,v));m.instanceMatrix.needsUpdate=true;m.castShadow=true;group.add(m);};
  const shapedInstances=(geometry,matrices,color,roughness=.82,metalness=0)=>{if(!matrices.length)return;const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,roughness,metalness}),matrices.length);matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);};
  surface(paths,0xaaa79c);surface(water,0x2d687d,.16,true);surface(waterWalls,0x294e58,.82);surface(crossings,0xf4f1e7);surface(parkingLines,0xd7d5c9);
  if(roundaboutIslands.length){const island=new THREE.InstancedMesh(new THREE.CylinderGeometry(.5,.5,1,32),new THREE.MeshStandardMaterial({color:0x557848,roughness:1}),roundaboutIslands.length);roundaboutIslands.forEach((matrix,index)=>island.setMatrixAt(index,matrix));island.instanceMatrix.needsUpdate=true;island.receiveShadow=true;group.add(island);const curbGeometry=new THREE.TorusGeometry(1,.12,8,48),curbs=new THREE.Group();for(const item of roundaboutCurbs){const mesh=new THREE.Mesh(curbGeometry,new THREE.MeshStandardMaterial({color:0xb8b5a9,roughness:.9}));mesh.rotation.x=Math.PI/2;mesh.scale.setScalar(item.radius);mesh.position.set(item.x,item.y+.1,item.z);curbs.add(mesh);}group.add(curbs);}
  for(const station of fuelStations){const base=world.heightAt(station.x,station.z),canopy=new THREE.Mesh(new THREE.BoxGeometry(11,.34,7),new THREE.MeshStandardMaterial({color:0xe6e5dc,roughness:.55}));canopy.position.set(station.x,base+4.4,station.z);canopy.castShadow=true;group.add(canopy);const trim=new THREE.Mesh(new THREE.BoxGeometry(11,.32,7),new THREE.MeshStandardMaterial({color:0xd43b2f,roughness:.6}));trim.position.set(station.x,base+4.12,station.z);group.add(trim);for(const ox of [-4.6,4.6])for(const oz of [-2.7,2.7]){const col=new THREE.Mesh(new THREE.BoxGeometry(.22,4.1,.22),new THREE.MeshStandardMaterial({color:0xb8b8b2,metalness:.25,roughness:.55}));col.position.set(station.x+ox,base+2.05,station.z+oz);col.castShadow=true;group.add(col);}for(const ox of [-2.5,0,2.5]){const pump=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(.72,1.35,.58),new THREE.MeshStandardMaterial({color:0xe8e8e4,roughness:.45}));body.position.y=.9;pump.add(body);const screen=new THREE.Mesh(new THREE.BoxGeometry(.42,.22,.035),new THREE.MeshBasicMaterial({color:0x18343b}));screen.position.set(0,1.2,.3);pump.add(screen);const hose=new THREE.Mesh(new THREE.TorusGeometry(.23,.035,6,16,Math.PI*1.35),new THREE.MeshStandardMaterial({color:0x222729}));hose.position.set(.35,.9,.03);pump.add(hose);pump.position.set(station.x+ox,base,station.z);group.add(pump);}const sign=new THREE.Mesh(new THREE.BoxGeometry(.7,3.8,.22),new THREE.MeshStandardMaterial({color:0xd7d7d1,roughness:.6}));sign.position.set(station.x+7,base+1.9,station.z-4);group.add(sign);const logo=new THREE.Mesh(new THREE.BoxGeometry(.78,.65,.25),new THREE.MeshStandardMaterial({color:0xd33c30,emissive:0x280300}));logo.position.set(station.x+7,base+3.45,station.z-4);group.add(logo);}
  instances(hedges,0x365a34);instances(fences,0x77766c);instances(busPoles,0x777d80);instances(busSigns,0x477b9a);instances(signalHeads,0x303638);instances(signalRed,0xb52c27);instances(signalAmber,0xd18a25);instances(signalGreen,0x388b52);instances(benches,0x72583d);instances(benchBacks,0x72583d);instances(benchLegs,0x343b3c);instances(benchSeatSlats,0x806044);instances(benchBackSlats,0x806044);instances(benchRails,0x343b3c);shapedInstances(new THREE.CylinderGeometry(.38,.42,1,12),hydrants,0xb64c3c,.58);shapedInstances(new THREE.CylinderGeometry(.42,.34,1,12),bins,0x626765,.82);instances(postBoxes,0xb34b3f);shapedInstances(new THREE.CylinderGeometry(.48,.52,1,16),fountains,0x5e8791,.35);instances(bikeRacks,0x555d5e);instances(signals,0x444b4c);
  for(const lamp of lampLights.slice(0,24)){const light=new THREE.PointLight(0xffdca0,0,17,2);light.position.set(lamp.x,lamp.y,lamp.z);light.userData.streetLamp=true;group.add(light);}

  for(const e of elements){if(e.type==="way"&&e.tags?.power==="line"&&Array.isArray(e.geometry)){const pts=e.geometry.map(p=>{const v=toLocal([p.lon,p.lat]);return new THREE.Vector3(v.x,world.heightAt(v.x,v.z)+7,v.z);});if(pts.length>1){const g=new THREE.BufferGeometry().setFromPoints(pts),line=new THREE.Line(g,new THREE.LineBasicMaterial({color:0x343b3c}));line.frustumCulled=false;group.add(line);}}}
  return fuelStations;
}

function addOsmEntranceDoors(group, elements, buildings, world) {
  const matrices = [];
  for (const entry of elements) {
    if (entry.type !== "node" || !entry.tags?.entrance) continue;
    const p = toLocal([entry.lon, entry.lat]);
    let best = null, bestDistance = 3.5;
    for (const feature of buildings) {
      for (const polygon of polygonsOf(feature.geometry)) {
        const ring = polygon[0];
        if (!ring) continue;
        const points = ring.map(toLocal);
        for (let i = 1; i < points.length; i++) {
          const d = segmentDistanceSquared(p.x, p.z, points[i-1], points[i]);
          if (d < bestDistance * bestDistance) {
            bestDistance = Math.sqrt(d);
            best = {a: points[i-1], b: points[i]};
          }
        }
      }
    }
    if (!best) continue;
    const dx = best.b.x - best.a.x, dz = best.b.z - best.a.z, length = Math.hypot(dx,dz);
    if (length < 0.01) continue;
    const tangent = new THREE.Vector3(dx/length,0,dz/length);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),tangent);
    const center = new THREE.Vector3(p.x,world.heightAt(p.x,p.z)+1.02,p.z);
    matrices.push(new THREE.Matrix4().compose(center,rotation,new THREE.Vector3(0.92,2.04,0.13)));
  }
  if (!matrices.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x59432f,roughness:0.86}),matrices.length);
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  group.add(mesh);
}

function makeOsmLandcover(group, elements, world) {
  const buckets = new Map();
  for (const element of elements) {
    if (element.type !== "way" || !Array.isArray(element.geometry) || element.geometry.length < 4) continue;
    const tags = element.tags || {};
    const landuse = String(tags.landuse || "").toLowerCase();
    const natural = String(tags.natural || "").toLowerCase();
    const leisure = String(tags.leisure || "").toLowerCase();
    let color = null;
    if (["forest", "wood"].includes(landuse) || natural === "wood") color = 0x35543a;
    else if (["farmland", "farmyard", "orchard", "vineyard", "plant_nursery"].includes(landuse)) color = 0x77804d;
    else if (["meadow", "grass"].includes(landuse) || leisure === "garden" || leisure === "park") color = 0x607a4b;
    else if (natural === "scrub" || natural === "heath") color = 0x69764a;
    else if (natural === "wetland" || landuse === "basin") color = 0x526d61;
    else if (natural === "water" || tags.water) color = 0x3f7488;
    else if (["industrial", "commercial", "retail", "construction", "quarry"].includes(landuse)) color = 0x777b77;
    else if (leisure === "pitch") color = 0x4f7747;
    else if (leisure === "playground") color = 0x8b8469;
    else if (tags.amenity === "parking" || landuse === "garages") color = 0x777a78;
    else if (leisure === "cemetery") color = 0x50694d;
    if (color === null) continue;
    const coordinates = element.geometry.map(point => [point.lon, point.lat]);
    const feature = { geometry: { type: "Polygon", coordinates: [coordinates] }, properties: tags };
    const geometries = makeAreaGeometry(feature, world, 0.19);
    if (!buckets.has(color)) buckets.set(color, []);
    buckets.get(color).push(...geometries);
  }
  for (const [color, geometries] of buckets) {
    const geometry = mergeGeometries(geometries);
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, roughness: 1, metalness: 0, side: THREE.DoubleSide
    }));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function addOsmRailways(group, elements, world) {
  const railPositions = [], sleeperPositions = [];
  const quad = (target, a, b, c, d) => target.push(...a, ...b, ...c, ...d);
  for (const element of elements) {
    if (element.type !== "way" || !element.tags?.railway || !Array.isArray(element.geometry)) continue;
    const line = element.geometry;
    for (let i = 1; i < line.length; i++) {
      const a = toLocal([line[i - 1].lon, line[i - 1].lat]);
      const b = toLocal([line[i].lon, line[i].lat]);
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      if (length < 0.5 || length > 500) continue;
      const nx = -dz / length, nz = dx / length;
      const y = (world.heightAt(a.x, a.z) + world.heightAt(b.x, b.z)) * 0.5;
      for (const side of [-1, 1]) {
        const offset = side * 0.72, half = 0.045;
        quad(railPositions,
          [a.x + nx * (offset-half), y+0.24, a.z + nz * (offset-half)],
          [a.x + nx * (offset+half), y+0.24, a.z + nz * (offset+half)],
          [b.x + nx * (offset-half), y+0.24, b.z + nz * (offset-half)],
          [b.x + nx * (offset+half), y+0.24, b.z + nz * (offset+half)]);
      }
      const sleepers = Math.max(1, Math.floor(length / 0.85));
      for (let s = 0; s <= sleepers; s++) {
        const t = s / sleepers;
        const cx = a.x + dx * t, cz = a.z + dz * t;
        const cy = y + 0.13;
        const halfLength = 0.11, halfWidth = 0.92;
        const px = dx / length * halfLength, pz = dz / length * halfLength;
        quad(sleeperPositions,
          [cx-px+nx*halfWidth,cy,cz-pz+nz*halfWidth],
          [cx-px-nx*halfWidth,cy,cz-pz-nz*halfWidth],
          [cx+px+nx*halfWidth,cy,cz+pz+nz*halfWidth],
          [cx+px-nx*halfWidth,cy,cz+pz-nz*halfWidth]);
      }
    }
  }
  const make = positions => {
    if (!positions.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const indices = [];
    for (let i = 0; i < positions.length / 3; i += 4) indices.push(i, i+2, i+1, i+2, i+3, i+1);
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };
  const sleepers = make(sleeperPositions);
  if (sleepers) {
    const mesh = new THREE.Mesh(sleepers, new THREE.MeshStandardMaterial({ color: 0x554331, roughness: 1, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const rails = make(railPositions);
  if (rails) {
    const mesh = new THREE.Mesh(rails, new THREE.MeshStandardMaterial({ color: 0x555d60, roughness: 0.38, metalness: 0.72, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
  }
}


function makeWaterLineGeometry(feature, world) {
  const positions = [], uvs = [], indices = [];
  const properties = feature.properties || {};
  const measured = Number(properties.largeur ?? properties.LARGEUR);
  const width = Number.isFinite(measured) && measured > 0 ? Math.min(24, Math.max(1.5, measured)) : 2.5;
  for (const line of linesOf(feature.geometry)) {
    for (let i = 1; i < line.length; i++) {
      const a = toLocal(line[i - 1]), b = toLocal(line[i]);
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      if (length < 0.5 || length > 500) continue;
      const nx = -dz / length * width / 2, nz = dx / length * width / 2;
      const start = positions.length / 3;
      positions.push(a.x + nx, world.heightAt(a.x, a.z) + 0.2, a.z + nz,
        a.x - nx, world.heightAt(a.x, a.z) + 0.2, a.z - nz,
        b.x + nx, world.heightAt(b.x, b.z) + 0.2, b.z + nz,
        b.x - nx, world.heightAt(b.x, b.z) + 0.2, b.z - nz);
      uvs.push(0,0,0,1,length/8,0,length/8,1);
      indices.push(start,start+2,start+1,start+2,start+3,start+1);
    }
  }
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeRoadGeometry(feature, world) {
  const properties=feature.properties||{},width=roadWidth(properties);
  const road={positions:[],uvs:[],indices:[]},sidewalks={positions:[],uvs:[],indices:[]},curbs={positions:[],uvs:[],indices:[]},markings={positions:[],uvs:[],indices:[]};
  const pushQuad=(target,a,b,c,d,length)=>{
    const s=target.positions.length/3;
    target.positions.push(...a,...b,...c,...d);
    target.uvs.push(0,0,0,1,length/6,0,length/6,1);
    target.indices.push(s,s+2,s+1,s+2,s+3,s+1);
  };
  const urban=/rue|boulevard|avenue|place/.test(String(properties.nature??properties.NATURE??"").toLowerCase());
  const hasSidewalk=urban&&width>=4.5;
  for(const line of linesOf(feature.geometry)){
    for(let i=1;i<line.length;i++){
      const a=toLocal(line[i-1]),b=toLocal(line[i]),dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.5||len>5000)continue;
      const nx=-dz/len,nz=dx/len,tx=dx/len,tz=dz/len,half=width*.5;
      const steps=Math.max(1,Math.ceil(len/4));
      let previous=null;
      for(let step=0;step<=steps;step++){
        const t=step/steps,x=a.x+dx*t,z=a.z+dz*t;
        // BD TOPO road axes are 3D: use surveyed Z whenever present,
        // then drape carriageway edges over the local terrain cross-slope.
        const za=Number(line[i-1][2]),zb=Number(line[i][2]);
        const absoluteZ=Number.isFinite(za)&&Number.isFinite(zb)&&za>0&&zb>0 ? za+(zb-za)*t : NaN;
        const terrainCenter=world.heightAt(x,z);
        const centerY=Number.isFinite(absoluteZ)&&world.baseAltitude!==null&&absoluteZ-world.baseAltitude>-80&&absoluteZ-world.baseAltitude<250
          ? absoluteZ-world.baseAltitude : terrainCenter;
        const cross=(offset)=>{
          const sx=x+nx*offset,sz=z+nz*offset;
          return {x:sx,z:sz,y:centerY+(world.heightAt(sx,sz)-terrainCenter)+.28};
        };
        const current={left:cross(half),right:cross(-half),curbL:cross(half+.13),curbR:cross(-half-.13),sideL:cross(half+.2),sideLO:cross(half+1.15),sideR:cross(-half-.2),sideRO:cross(-half-1.15),center:cross(0)};
        if(previous){
          const d=len/steps;
          const v=p=>[p.x,p.y,p.z];
          pushQuad(road,v(previous.left),v(previous.right),v(current.left),v(current.right),d);
          if(hasSidewalk){
            pushQuad(sidewalks,v(previous.sideL),v(previous.sideLO),v(current.sideL),v(current.sideLO),d);
            pushQuad(sidewalks,v(previous.sideR),v(previous.sideRO),v(current.sideR),v(current.sideRO),d);
            const curbTop=.20;
            pushQuad(curbs,[previous.left.x,previous.left.y+curbTop,previous.left.z],v(previous.curbL),[current.left.x,current.left.y+curbTop,current.left.z],v(current.curbL),d);
            pushQuad(curbs,v(previous.curbR),[previous.right.x,previous.right.y+curbTop,previous.right.z],v(current.curbR),[current.right.x,current.right.y+curbTop,current.right.z],d);
          }
        }
        previous=current;
      }
      if(width>=5.4){
        const dashCount=Math.floor(len/16);
        for(let dash=0;dash<dashCount;dash++){
          const t=(dash+.5)/dashCount,along=Math.min(2.2,len/dashCount*.28),cx=a.x+dx*t,cz=a.z+dz*t,cy=world.heightAt(cx,cz)+.17;
          const px=tx*along*.5,pz=tz*along*.5,halfMark=.045,s=markings.positions.length/3;
          markings.positions.push(cx-px+nx*halfMark,cy,cz-pz+nz*halfMark,cx-px-nx*halfMark,cy,cz-pz-nz*halfMark,cx+px+nx*halfMark,cy,cz+pz+nz*halfMark,cx+px-nx*halfMark,cy,cz+pz-nz*halfMark);
          markings.uvs.push(0,0,0,1,1,0,1,1);markings.indices.push(s,s+2,s+1,s+2,s+3,s+1);
        }
      }
    }
  }
  const toGeometry=data=>{if(!data.positions.length)return null;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(data.positions,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(data.uvs,2));g.setIndex(data.indices);g.computeVertexNormals();return g;};
  return {surface:toGeometry(road),sidewalks:toGeometry(sidewalks),curbs:toGeometry(curbs),markings:toGeometry(markings)};
}

function mergeGeometries(geometries, rebuildBuildingUVs = false) {
  const positions = [], normals = [], uvs = [], indices = [], groups = [];
  let offset = 0;
  for (const source of geometries) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      indices.push(offset + i);
    }
    if (geometry.groups?.length) {
      for (const part of geometry.groups) groups.push({
        start: offset + part.start, count: part.count, materialIndex: part.materialIndex
      });
    } else {
      groups.push({ start: offset, count: p.count, materialIndex: 0 });
    }
    offset += p.count;
    if (geometry !== source) geometry.dispose();
    source.dispose();
  }
  if (!positions.length) return null;
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  if (rebuildBuildingUVs) {
    const uvValues = new Float32Array(positions.length / 3 * 2);
    for (let i = 0; i < positions.length / 3; i++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
      if (Math.abs(ny) > 0.7) {
        uvValues[i * 2] = x / 2;
        uvValues[i * 2 + 1] = z / 2;
      } else {
        uvValues[i * 2] = (Math.abs(nx) > Math.abs(nz) ? z : x) / 2;
        uvValues[i * 2 + 1] = y / 2.5;
      }
    }
    merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvValues, 2));
  }
  merged.setIndex(indices);
  for (const part of groups) merged.addGroup(part.start, part.count, part.materialIndex);
  merged.computeBoundingSphere();
  return merged;
}

const COLLISION_CELL_SIZE = 16;

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    const crosses = ((a.z > z) !== (b.z > z)) &&
      (x < (b.x - a.x) * (z - a.z) / ((b.z - a.z) || 1e-9) + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}

function segmentDistanceSquared(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? THREE.MathUtils.clamp(((x-a.x)*dx + (z-a.z)*dz) / lengthSq, 0, 1) : 0;
  const px = a.x + dx*t, pz = a.z + dz*t;
  return (x-px)*(x-px) + (z-pz)*(z-pz);
}

function createBuildingCollisionIndex(features) {
  const cells = new Map();
  const cellKey = (x,z) => x + ":" + z;
  for (const feature of features) {
    for (const polygon of polygonsOf(feature.geometry)) {
      if (!polygon[0] || polygon[0].length < 4) continue;
      const rings = polygon.map(ring => ring.map(toLocal));
      const outer = rings[0];
      const minX = Math.min(...outer.map(p=>p.x)), maxX = Math.max(...outer.map(p=>p.x));
      const minZ = Math.min(...outer.map(p=>p.z)), maxZ = Math.max(...outer.map(p=>p.z));
      if ((maxX-minX) * (maxZ-minZ) > 250000) continue;
      const building = { rings, minX, maxX, minZ, maxZ };
      const minCellX = Math.floor(minX/COLLISION_CELL_SIZE), maxCellX = Math.floor(maxX/COLLISION_CELL_SIZE);
      const minCellZ = Math.floor(minZ/COLLISION_CELL_SIZE), maxCellZ = Math.floor(maxZ/COLLISION_CELL_SIZE);
      for (let cz=minCellZ; cz<=maxCellZ; cz++) for (let cx=minCellX; cx<=maxCellX; cx++) {
        const key = cellKey(cx,cz);
        if (!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(building);
      }
    }
  }
  return (x,z,radius=0.38) => {
    const minCellX = Math.floor((x-radius)/COLLISION_CELL_SIZE), maxCellX = Math.floor((x+radius)/COLLISION_CELL_SIZE);
    const minCellZ = Math.floor((z-radius)/COLLISION_CELL_SIZE), maxCellZ = Math.floor((z+radius)/COLLISION_CELL_SIZE);
    const checked = new Set();
    for (let cz=minCellZ; cz<=maxCellZ; cz++) for (let cx=minCellX; cx<=maxCellX; cx++) {
      for (const building of cells.get(cellKey(cx,cz)) || []) {
        if (checked.has(building)) continue;
        checked.add(building);
        if (x+radius < building.minX || x-radius > building.maxX || z+radius < building.minZ || z-radius > building.maxZ) continue;
        const outer = building.rings[0];
        if (pointInRing(x,z,outer) && !building.rings.slice(1).some(hole=>pointInRing(x,z,hole))) return true;
        const limit = radius*radius;
        for (const ring of building.rings) {
          for (let i=1;i<ring.length;i++) if (segmentDistanceSquared(x,z,ring[i-1],ring[i]) < limit) return true;
        }
      }
    }
    return false;
  };
}


function addRoadVehicles(group, roads, world) {
  const bodies=[],roofs=[],glazing=[],tires=[],lamps=[],bikeRims=[],bikeFrames=[];
  let cars=0,bikes=0;
  const matrix=(x,y,z,angle,sx,sy,sz)=>new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle),
    new THREE.Vector3(sx,sy,sz));
  for(let r=0;r<roads.length;r++){
    const properties=roads[r].properties||{},width=roadWidth(properties);
    if(width<3.2)continue;
    for(const line of linesOf(roads[r].geometry)){
      let carDistance=35+(r%6)*9,bikeDistance=60+(r%8)*11;
      for(let i=1;i<line.length;i++){
        const a=toLocal(line[i-1]),b=toLocal(line[i]),dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
        if(len<5||len>180)continue;
        const tx=dx/len,tz=dz/len,nx=-tz,nz=tx,angle=Math.atan2(-tz,tx);
        carDistance+=len;bikeDistance+=len;
        if(carDistance>105&&cars<30){
          carDistance=0;
          const t=.25+((r*17+i*11)%50)/100,side=(r+i)%2?1:-1;
          const x=a.x+dx*t+nx*side*.75,z=a.z+dz*t+nz*side*.75,y=world.heightAt(x,z)+.78;
          bodies.push(matrix(x,y,z,angle,4.1,1.48,1.34));
          roofs.push(matrix(x,y+.83,z,angle,2.2,.82,1.17));
          glazing.push(matrix(x,y+.86,z,angle,1.85,.58,1.19));
          for(const s of [-1,1])for(const e of [-1,1])tires.push(matrix(x+tx*e*1.28+nz*s*.68,y-.39,z+tz*e*1.28-nx*s*.68,angle,.68,.55,.19));
          for(const s of [-1,1]){
            lamps.push(matrix(x+tx*1.99+nz*s*.43,y,z+tz*1.99-nx*s*.43,angle,.12,.16,.22));
            lamps.push(matrix(x-tx*1.99+nz*s*.43,y,z-tz*1.99-nx*s*.43,angle,.12,.16,.22));
          }
          cars++;
        }
        if(bikeDistance>155&&bikes<12){
          bikeDistance=0;
          const t=.7,side=r%2?1:-1,x=a.x+dx*t+nx*side*(width*.5+1),z=a.z+dz*t+nz*side*(width*.5+1),y=world.heightAt(x,z)+.85;
          const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle);
          for(const along of [-.52,.52])bikeRims.push(new THREE.Matrix4().compose(new THREE.Vector3(x+tx*along,y-.48,z+tz*along),q,new THREE.Vector3(.34,.34,.075)));
          const tube=(p1,p2)=>{
            const start=new THREE.Vector3(x+tx*p1[0]+nx*p1[1],y+p1[2],z+tz*p1[0]+nz*p1[1]);
            const end=new THREE.Vector3(x+tx*p2[0]+nx*p2[1],y+p2[2],z+tz*p2[0]+nz*p2[1]);
            const d=end.clone().sub(start);
            bikeFrames.push(new THREE.Matrix4().compose(start.clone().add(end).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()),new THREE.Vector3(.035,d.length(),.035)));
          };
          tube([-.52,0,-.48],[0,0,-.48]);tube([0,0,-.48],[.52,0,-.48]);tube([-.52,0,-.48],[-.12,0,.05]);tube([-.12,0,.05],[0,0,-.48]);tube([-.12,0,.05],[.45,0,.13]);tube([.45,0,.13],[.52,0,-.48]);
          bikes++;
        }
      }
    }
  }
  const add=(geometry,material,items)=>{if(!items.length)return;const mesh=new THREE.InstancedMesh(geometry,material,items.length);items.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);};
  add(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x344c58,metalness:.48,roughness:.38}),bodies);
  add(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x26343b,metalness:.35,roughness:.32}),roofs);
  add(new THREE.BoxGeometry(1,1,1),new THREE.MeshPhysicalMaterial({color:0x78949d,metalness:.18,roughness:.2,transparent:true,opacity:.72}),glazing);
  add(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x171b1d,roughness:.9}),tires);
  add(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xe7d9a8,emissive:0xffbd55,emissiveIntensity:.2}),lamps);
  add(new THREE.TorusGeometry(.34,.04,7,14),new THREE.MeshStandardMaterial({color:0x24292a,metalness:.5}),bikeRims);
  add(new THREE.CylinderGeometry(.035,.035,1,7),new THREE.MeshStandardMaterial({color:0xb8c0bd,metalness:.75,roughness:.32}),bikeFrames);
}

function buildScene(features, roads, vegetation, water, streams, trees, sports, parks, osmElements, world) {
  const group = new THREE.Group(), byMaterial = new Map();
  for (const feature of features) {
    const result = makeBuildingGeometry(feature, world);
    if (!byMaterial.has(result.materialKey)) byMaterial.set(result.materialKey, { geometries: [], roofGeometries: [], materials: result.materials });
    byMaterial.get(result.materialKey).geometries.push(...result.geometries);
    byMaterial.get(result.materialKey).roofGeometries.push(...result.roofGeometries);
  }
  for (const { geometries, roofGeometries, materials } of byMaterial.values()) {
    const renderMaterials = getBuildingMaterials(materials.wall, materials.roof);
    const geometry = mergeGeometries(geometries, true);
    if (geometry) {
      const mesh = new THREE.Mesh(geometry, renderMaterials[1]);
      mesh.frustumCulled = false;mesh.castShadow = true;mesh.receiveShadow = true;group.add(mesh);
    }
    const roofGeometry = mergeGeometries(roofGeometries, true);
    if (roofGeometry) {
      const roof = new THREE.Mesh(roofGeometry, renderMaterials[0]);
      roof.frustumCulled = false;roof.castShadow = true;roof.receiveShadow = true;group.add(roof);
    }
  }
  addWindowInstances(group, features, world);
  addTreeInstances(group, trees, world, osmElements, vegetation);
  group.userData.fuelStations = addOsmGeoObjects(group, osmElements, world, roads) || [];
  addOsmEntranceDoors(group, osmElements, features, world);
  makeOsmLandcover(group, osmElements, world);
  addOsmRailways(group, osmElements, world);
  addRealWorldModels(group, osmElements, roads, world);

  const landGroups = new Map();
  for (const feature of sports) { if (!landGroups.has(0x4e7548)) landGroups.set(0x4e7548, []); landGroups.get(0x4e7548).push(...makeAreaGeometry(feature, world, 0.16)); }
  for (const feature of parks) { const color = areaColor(feature.properties || {}); if (!landGroups.has(color)) landGroups.set(color, []); landGroups.get(color).push(...makeAreaGeometry(feature, world, 0.16)); }
  for (const feature of vegetation) {
    const color = areaColor(feature.properties || {});
    if (!landGroups.has(color)) landGroups.set(color, []);
    landGroups.get(color).push(...makeAreaGeometry(feature, world, 0.13));
  }
  for (const [color, geometries] of landGroups) {
    const geometry = mergeGeometries(geometries);
    if (!geometry) continue;
    const material = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const waterGeometries = [];
  for (const feature of water) waterGeometries.push(...makeAreaGeometry(feature, world, 0.22));
  for (const feature of streams) {
    const geometry = makeWaterLineGeometry(feature, world);
    if (geometry) waterGeometries.push(geometry);
  }
  const waterGeometry = mergeGeometries(waterGeometries);
  if (waterGeometry) {
    const waterMesh = new THREE.Mesh(waterGeometry, new THREE.MeshStandardMaterial({
      color: 0x4d91a8, roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.94,
      side: THREE.DoubleSide
    }));
    waterMesh.frustumCulled = false;
    group.add(waterMesh);
  }

  const roadParts = roads.map(feature => makeRoadGeometry(feature, world));
  const roadGeometry = mergeGeometries(roadParts.map(part => part?.surface).filter(Boolean));
  if (roadGeometry) {
    const road = new THREE.Mesh(roadGeometry, getRoadMaterial());
    road.frustumCulled = false;
    road.receiveShadow = true;
    group.add(road);
  }
  const curbGeometry = mergeGeometries(roadParts.map(part => part?.curbs).filter(Boolean));
  if(curbGeometry){const curbs=new THREE.Mesh(curbGeometry,new THREE.MeshStandardMaterial({color:0xc2bfb5,roughness:.92,side:THREE.DoubleSide}));curbs.frustumCulled=false;curbs.receiveShadow=true;group.add(curbs);}
  const sidewalkGeometry = mergeGeometries(roadParts.map(part => part?.sidewalks).filter(Boolean));
  if (sidewalkGeometry) {
    const sidewalks = new THREE.Mesh(sidewalkGeometry, new THREE.MeshStandardMaterial({
      color: 0xaaa79f, roughness: 0.96, metalness: 0, side: THREE.DoubleSide
    }));
    sidewalks.frustumCulled = false;
    sidewalks.receiveShadow = true;
    group.add(sidewalks);
  }
  const markingGeometry = mergeGeometries(roadParts.map(part => part?.markings).filter(Boolean));
  if (markingGeometry) {
    const markings = new THREE.Mesh(markingGeometry, new THREE.MeshBasicMaterial({
      color: 0xe7e2d2, side: THREE.DoubleSide, toneMapped: false
    }));
    markings.frustumCulled = false;
    group.add(markings);
  }
  return group;
}

function disposeGroup(group) {
  if (!group) return;
  group.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const disposeMaterial = material => {
        if (material.bumpMap && material.bumpMap !== material.map) material.bumpMap.dispose();
        if (material.userData?.ownsMap) material.map?.dispose();
        material.dispose();
      };
      if (Array.isArray(object.material)) object.material.forEach(disposeMaterial);
      else disposeMaterial(object.material);
    }
  });
}

export function createRealFeatures(scene, world) {
  statusNode = document.getElementById("city-status");
  let lastX = Infinity, lastZ = Infinity;
  let retryAfter = 0;
  let currentDaylight = 1;
  let buildingCollision = () => false;

  async function update(position, force = false) {
    if (world.baseAltitude === null || !world.isAreaReady(position.x, position.z, RADIUS)) return;
    if (Date.now() < retryAfter) return;
    if (!force && Math.hypot(position.x - lastX, position.z - lastZ) < REFRESH_DISTANCE) return;
    const centerLat = ANCHOR.lat + position.z / 111320;
    const centerLon = ANCHOR.lon + position.x / (111320 * Math.cos(ANCHOR.lat * Math.PI / 180));
    const dLat = RADIUS / 111320;
    const dLon = RADIUS / (111320 * Math.cos(ANCHOR.lat * Math.PI / 180));
    const bbox = [centerLon - dLon, centerLat - dLat, centerLon + dLon, centerLat + dLat];
    const key = bbox.map(v => v.toFixed(4)).join(":");
    if (key === activeKey && !force) return;
    activeKey = key;
    if (controller) controller.abort();
    controller = new AbortController();
    const signal = controller.signal;
    if (statusNode) statusNode.textContent = "Chargement des bâtiments, routes, végétation et eau IGN…";
    try {
      const [buildings, roads, vegetation, water, streams, trees, sports, parks, osmElements] = await Promise.all([
        fetchLayer("BDTOPO_V3:batiment", bbox, MAX_BUILDINGS, signal),
        fetchLayer("BDTOPO_V3:troncon_de_route", bbox, MAX_ROADS, signal),
        fetchLayer("BDTOPO_V3:zone_de_vegetation", bbox, MAX_VEGETATION, signal),
        fetchLayer("BDTOPO_V3:surface_hydrographique", bbox, MAX_WATER, signal),
        fetchLayer("BDTOPO_V3:troncon_hydrographique", bbox, 500, signal),
        fetchLayerOptional("BDTOPO_V3:arbre_isole", bbox, 1800, signal),
        fetchLayerOptional("BDTOPO_V3:terrain_de_sport", bbox, 100, signal),
        fetchLayerOptional("BDTOPO_V3:parc_ou_reserve", bbox, 120, signal),
        fetchOsm(bbox, signal)
      ]);
      if (signal.aborted || key !== activeKey) return;
      const next = buildScene(buildings, roads, vegetation, water, streams, trees, sports, parks, osmElements, world);
      buildingCollision = createBuildingCollisionIndex(buildings);
      scene.add(next);
      const previous = root;
      root = next;
      if (previous) { scene.remove(previous); disposeGroup(previous); }
      lastX = position.x; lastZ = position.z;
      retryAfter = 0;
      if (statusNode) statusNode.textContent =
        "IGN BD TOPO · " + buildings.length + " bâtiments · " + roads.length + " routes · " + vegetation.length + " zones végétales · " + (water.length + streams.length) + " éléments d’eau · " + trees.length + " arbres · OSM " + osmElements.filter(item => item.type === "node" && (item.tags?.natural === "tree" || item.tags?.entrance || item.tags?.highway || item.tags?.amenity || item.tags?.public_transport)).length + " objets géographiques OSM · " + osmElements.filter(item => item.type === "way" && item.tags?.railway).length + " voies ferrées";
    } catch (error) {
      if (error.name === "AbortError") return;
      retryAfter = Date.now() + 5000;
      activeKey = "";
      console.warn("EarthView BD TOPO", error);
      if (statusNode) statusNode.textContent = "Échec BD TOPO IGN · nouvel essai dans 5 s · " + error.message;
    }
  }

  return {
    update,
    updateTraffic(delta) { if(root?.userData.updateTraffic) root.userData.updateTraffic(delta); },
    isNearFuelStation(position, radius = 22) {
      return Boolean(root?.userData.fuelStations?.some(station => Math.hypot(station.x-position.x, station.z-position.z) <= radius));
    },
    collides(x, z) { return buildingCollision(x, z); },
    updateStreetLights(daylight) { if(root) root.traverse(object=>{if(object.isPointLight&&object.userData.streetLamp)object.intensity=(1-daylight)*1.9;}); },
    dispose() {
      if (controller) controller.abort();
      if (root) { scene.remove(root); disposeGroup(root); root = null; }
      buildingCollision = () => false;
    }
  };
}
