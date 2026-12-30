import * as THREE from "three";

const ANCHOR = { lat: 50.53071, lon: 2.63947 };
const API = "https://api.open-meteo.com/v1/forecast";
const RAIN_COUNT = 2600;
const SNOW_COUNT = 950;

function describeWeather(code, rain, snow, clouds) {
  if (snow > 0.05 || code >= 71 && code <= 86) return "Neige";
  if (rain > 0.1 || code >= 51 && code <= 67 || code >= 80 && code <= 82) return "Pluie";
  if (code >= 95) return "Orage";
  if (code === 0) return "Ciel dégagé";
  if (code <= 3) return clouds > 65 ? "Nuageux" : "Éclaircies";
  if (code >= 45 && code <= 48) return "Brouillard";
  return "Temps variable";
}
export function createWeather(scene) {
  const statusNode=document.getElementById("weather-status");
  const random=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  const rainPositions=new Float32Array(RAIN_COUNT*6);
  const snowPositions=new Float32Array(SNOW_COUNT*3);
  const rainGeometry=new THREE.BufferGeometry();
  rainGeometry.setAttribute("position",new THREE.BufferAttribute(rainPositions,3));
  const rainMaterial=new THREE.LineBasicMaterial({color:0xb8d5e8,transparent:true,opacity:.62,depthWrite:false});
  const rain=new THREE.LineSegments(rainGeometry,rainMaterial);rain.frustumCulled=false;rain.visible=false;scene.add(rain);
  const snowGeometry=new THREE.BufferGeometry();
  snowGeometry.setAttribute("position",new THREE.BufferAttribute(snowPositions,3));
  const snowMaterial=new THREE.PointsMaterial({color:0xf4f7ff,size:.19,transparent:true,opacity:.88,depthWrite:false,sizeAttenuation:true});
  const snow=new THREE.Points(snowGeometry,snowMaterial);snow.frustumCulled=false;snow.visible=false;scene.add(snow);
  let weather={temperature:null,apparent:null,rain:0,snow:0,clouds:0,cloudLow:0,cloudMid:0,cloudHigh:0,wind:0,direction:0,code:-1};
  let lastFetch=0,lastAttempt=0,lastLat=NaN,lastLon=NaN,pending=false,disposed=false,windX=0,windZ=0;
  let rainRate=0;
  function seedRain(i,position,index){
    const x=position.x+(random(i*7+index*101)-.5)*100;
    const z=position.z+(random(i*11+index*73)-.5)*100;
    const y=8+random(i*13+index*37)*38;
    const len=.8+Math.min(1.7,rainRate*.13);
    const dx=windX*.045, dz=windZ*.045;
    const k=i*6;
    rainPositions[k]=x;rainPositions[k+1]=y;rainPositions[k+2]=z;
    rainPositions[k+3]=x+dx*len;rainPositions[k+4]=y-len;rainPositions[k+5]=z+dz*len;
  }
  async function refresh(position){
    const lat=ANCHOR.lat+position.z/111320;
    const lon=ANCHOR.lon+position.x/(111320*Math.cos(ANCHOR.lat*Math.PI/180));
    if(pending||Date.now()-lastAttempt<60000||(Date.now()-lastFetch<300000&&Math.hypot((lat-lastLat)*111320,(lon-lastLon)*70000)<1200))return;
    pending=true;lastAttempt=Date.now();
    const params=new URLSearchParams({
      latitude:lat.toFixed(5),longitude:lon.toFixed(5),
      current:"temperature_2m,apparent_temperature,precipitation,rain,showers,snowfall,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m",
      timezone:"auto"
    });
    try{
      const response=await fetch(API+"?"+params.toString(),{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw new Error("Open-Meteo HTTP "+response.status);
      const data=await response.json(),current=data.current||{};
      weather={
        temperature:Number(current.temperature_2m),apparent:Number(current.apparent_temperature),
        rain:Number(current.rain||0)+Number(current.showers||0),snow:Number(current.snowfall||0),
        clouds:Number(current.cloud_cover||0),cloudLow:Number(current.cloud_cover_low??current.cloud_cover??0),
        cloudMid:Number(current.cloud_cover_mid??current.cloud_cover??0),cloudHigh:Number(current.cloud_cover_high??current.cloud_cover??0),
        wind:Number(current.wind_speed_10m||0),direction:Number(current.wind_direction_10m||0),code:Number(current.weather_code??-1)
      };
      windX=Math.sin(weather.direction*Math.PI/180)*weather.wind;
      windZ=Math.cos(weather.direction*Math.PI/180)*weather.wind;
      rainRate=Math.max(weather.rain,weather.code>=80?1.5:0);
      const label=describeWeather(weather.code,weather.rain,weather.snow,weather.clouds);
      if(statusNode)statusNode.textContent=Number.isFinite(weather.temperature)?label+" · "+Math.round(weather.temperature)+" °C · nuages "+Math.round(weather.clouds)+" % · vent "+Math.round(weather.wind)+" km/h":label;
      rain.visible=weather.rain>.03||weather.code>=51&&weather.code<=67||weather.code>=80&&weather.code<=82||weather.code>=95;
      snow.visible=weather.snow>.01||weather.code>=71&&weather.code<=86;
      rainMaterial.opacity=THREE.MathUtils.clamp(.38+rainRate*.14,.38,.9);
      rainMaterial.color.set(weather.code>=95?0x9db6d2:0xc9dce9);
      snowMaterial.size=THREE.MathUtils.clamp(.13+weather.wind*.004,.13,.27);
      if(scene.fog)scene.fog.far=weather.code>=45&&weather.code<=48?230:rain.visible?Math.max(170,520-weather.rain*65):snow.visible?360:Math.max(350,1100-weather.clouds*3.2);
      lastFetch=Date.now();lastLat=lat;lastLon=lon;
    }catch(error){console.warn("EarthView météo réelle indisponible :",error);if(statusNode&&!lastFetch)statusNode.textContent="Météo distante indisponible";}
    finally{pending=false;}
  }
  function update(position,delta){
    if(disposed)return;refresh(position);
    const rainArray=rainGeometry.attributes.position.array;
    if(rain.visible){
      const speed=24+Math.min(20,rainRate*3);
      for(let i=0;i<RAIN_COUNT;i++){
        const k=i*6;
        rainPositions[k]+=windX*delta*.035;rainPositions[k+1]-=speed*delta;rainPositions[k+2]+=windZ*delta*.035;
        rainPositions[k+3]+=windX*delta*.035;rainPositions[k+4]-=speed*delta;rainPositions[k+5]+=windZ*delta*.035;
        if(rainPositions[k+1]<position.y-1||Math.abs(rainPositions[k]-position.x)>58||Math.abs(rainPositions[k+2]-position.z)>58)seedRain(i,position,Math.floor(Date.now()/80));
      }
      rainArray.needsUpdate=true;
    }
    const snowArray=snowGeometry.attributes.position.array;
    if(snow.visible){
      for(let i=0;i<SNOW_COUNT;i++){
        const k=i*3;snowPositions[k]+=windX*delta*.012;snowPositions[k+1]-=(1.8+weather.wind*.035)*delta;snowPositions[k+2]+=windZ*delta*.012;
        if(snowPositions[k+1]<position.y-1||Math.abs(snowPositions[k]-position.x)>55||Math.abs(snowPositions[k+2]-position.z)>55){
          snowPositions[k]=position.x+(random(i*5+Math.floor(Date.now()/100))-.5)*100;
          snowPositions[k+1]=position.y+12+random(i*9)*30;
          snowPositions[k+2]=position.z+(random(i*13+Math.floor(Date.now()/120))-.5)*100;
        }
      }
      snowArray.needsUpdate=true;
    }
  }
  return{update,get current(){return weather;},dispose(){disposed=true;scene.remove(rain,snow);rainGeometry.dispose();rainMaterial.dispose();snowGeometry.dispose();snowMaterial.dispose();}};
}