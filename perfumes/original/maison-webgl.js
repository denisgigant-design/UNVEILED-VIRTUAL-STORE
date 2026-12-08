import {makeWater} from './water.js?v=white-studio-1';
import {addLiquidRefraction, bindLiquidCamera} from './glass-volume.js?v=label-optics-17';
import {
  ACESFilmicToneMapping, AmbientLight, Box3, BoxGeometry, CanvasTexture, Color, DoubleSide, GLTFLoader,
  Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Reflector, Scene, SpotLight, SRGBColorSpace, Vector3, WebGLRenderer
} from './three-showroom.js?v=2';

const stage = document.querySelector('#stage');
const mount = document.querySelector('#showroom3d');
const dragArea = document.querySelector('#product-drag');
const detailCopy=document.querySelector('.detail-copy');
let detailPanelHeight=0;
const detailObserver=new ResizeObserver(()=>{detailPanelHeight=detailCopy.offsetHeight;});
detailObserver.observe(detailCopy);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = new Scene();
const camera = new PerspectiveCamera(34, 1, .07, 65);
// Five tall slots share one continuous facade at every viewport size.
const lighting={"aim":3,"shelf":74,"selection":105,"key":59,"distance":52,"bounce":238,"reflection":178,"liquidSaturation":200,"liquidOpacity":0,"liquidTransmission":55,"liquidLight":129,"bounceSaturation":170,"floorBounce":100,"frontDistance":220,"frontAim":-25,"front_galet":300,"front_rose":300,"front_iris":300,"front_terre":300,"front_nacre":300};
const whiteShelfGain = .75;
const colourBounceGain = 1.15;
const BAY = {width:2.40, height:5.80, columns:5, step:2.96};
const entries = [
  {key:'galet', file:'galet-crystal.glb', height:2.58,
    tone:'#438862', glass:'#d8f8e1', absorption:'#56ba78', liquid:'#14753e', distance:1.18, thickness:.012, rest:-.10, shape:[1.1,.95,2.0]},
  {key:'rose', file:'rose-lune-ruby.glb', height:2.57,
    tone:'#a34d69', glass:'#ffe0ed', absorption:'#d45b8a', liquid:'#9e224e', distance:1.16, thickness:.016, rest:.08, shape:[1.02,.89,2.65]},
  {key:'iris', file:'iris.glb', height:2.95,
    tone:'#7867a9', glass:'#efe4ff', absorption:'#9962ce', liquid:'#5940aa', distance:1.2, thickness:.035, rest:.05, shape:[.89,.86,2.1]},
  {key:'terre', file:'grenat.glb', height:3.64, fitHeight:4.02,
    tone:'#aa906f', glass:'#ffe7b9', absorption:'#985c2b', liquid:'#aa825e', distance:1.2, thickness:.035, rest:.05, shape:[.89,.86,2.1]},
  {key:'nacre', file:'nacre.glb', height:2.67,
    tone:'#4a9691', glass:'#e1faf6', absorption:'#56b8ad', liquid:'#178e86', distance:1.2, thickness:.035, rest:.05, shape:[.89,.86,2.1]}
];
const products = entries.map(d=>({...d,z:.52}));
const isMobileRoom=()=>window.MaisonRoomView==='mobile';
let stacked=false;
const desktopSlots=[.356,.472,.585,.713,.860];
const mobileSlots=[.163,.333,.500,.667,.838];
const desktopSlotsWidth=[.097,.100,.105,.120,.133];
const mobileSlotsWidth=[.155,.155,.155,.155,.155];
const desktopTop=[.306,.293,.277,.264,.245];
// Measured centre of the actual gold platform tops in the supplied photographs.
const desktopShelf=[.623,.624,.624,.625,.626];
const mobileShelf=[.641,.641,.641,.641,.641];
const nicheTuning={galet:{white:1.02,bounce:.92},rose:{white:1.00,bounce:.88},iris:{white:1.07,bounce:.94},terre:{white:.96,bounce:.82},nacre:{white:.91,bounce:.78}};
const roomPhoto=document.querySelector('#roomPhoto'), architecture=document.querySelector('.architecture');
let farKey=null,mobileLightScale=1;
// The two supplied photographs form the actual Three.js room surface.
// A non-depth-writing photographic plane is registered to the bottle shelf plane,
// so its perspective follows the very same camera and it appears in glass transmission.
let roomSurface=null, roomTexture=null;
// Illuminate the photograph in the opaque pass, so the colored wall is also
// visible through the glass transmission buffer (rather than painted over bottles).
const roomSpillSlots=products.map(()=>new Vector3());
const roomSpillColors=products.map(p=>new Color(p.tone));
const roomSpillBase=products.map(p=>new Color(p.tone).lerp(new Color(p.liquid),.28));
const roomSpillTops=products.map(()=>0);
const roomSpillStrength=products.map(()=>.32);
const roomSpillBias=products.map(()=>0);
const roomFrontLight=products.map(()=>1);
const roomKey={value:1};
const roomFloor={value:.81};
const roomGroundStrength=products.map(()=>0);
const roomGroundShift=products.map(()=>0);
let roomMeshSize='';
function bindRoomLighting(material){
  material.customProgramCacheKey=()=> 'maison-ground-caustics-v19';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      roomSpillSlots:{value:roomSpillSlots},roomSpillColors:{value:roomSpillColors},
      roomSpillTops:{value:roomSpillTops},roomSpillStrength:{value:roomSpillStrength},
      roomSpillBias:{value:roomSpillBias},roomFrontLight:{value:roomFrontLight},roomKey,roomFloor,roomGroundStrength:{value:roomGroundStrength},roomGroundShift:{value:roomGroundShift}
    });
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform vec3 roomSpillSlots[5];
      uniform vec3 roomSpillColors[5];
      uniform float roomSpillTops[5];
      uniform float roomSpillStrength[5];
      uniform float roomSpillBias[5];
      uniform float roomFrontLight[5];
      uniform float roomKey;
      uniform float roomFloor;
      uniform float roomGroundStrength[5];
      uniform float roomGroundShift[5];
    `).replace('#include <map_fragment>',`#include <map_fragment>
      #ifdef USE_MAP
      vec2 photo=vec2(vMapUv.x,1.0-vMapUv.y);
      vec3 photoColor=diffuseColor.rgb;
      float detailLuma=dot(photoColor,vec3(.2126,.7152,.0722));
      for(int i=0;i<5;i++){
        vec3 slot=roomSpillSlots[i];
        float x=(photo.x-slot.x)/max(.001,slot.y);
        float y=(slot.z-photo.y)/max(.001,slot.z-roomSpillTops[i]);
        // The curved top and inward side reveals follow the original artwork.
        float arch=0.5*sqrt(max(0.0,1.0-pow(max(0.0,(y-.76)/.24),2.0)));
        float mask=(1.0-smoothstep(arch-.035,arch,abs(x)))*smoothstep(-.02,.04,y)*(1.0-smoothstep(.94,1.0,y));
        float edgeDist=(abs(x)-.39)/.105;
        float centerDist=x/.31;
        float verticalDist=(y-.26)/.34;
        float edge=exp(-edgeDist*edgeDist);
        float centerGlow=exp(-centerDist*centerDist)*0.20;
        float falloff=exp(-verticalDist*verticalDist);
        float directional=1.0+sign(x)*roomSpillBias[i];
        float energy=(edge*directional+centerGlow)*falloff*mask*roomSpillStrength[i];
        // White front spot and far-left grazing illumination, with darker
        // inside corners. Retain the photograph's material texture.
        float frontBeam=exp(-centerDist*centerDist*0.68)*exp(-pow(max(0.0,y-.48)*2.1,2.0))*mask;
        float leftGrazing=mask*edge*(x<0.0?0.34:0.10);
        diffuseColor.rgb *= 1.0 + frontBeam*(roomFrontLight[i]-1.0)*.33 + leftGrazing*(roomKey-1.0);
        diffuseColor.rgb += roomSpillColors[i]*energy*(.30+.70*sqrt(max(detailLuma,0.0)));
        // A tight transmitted caustic on the gold shelf, plus a softer
        // projected reflection on the polished showroom floor. Both remain
        // inside the original photo shader so marble/brass detail survives.
        float shift=roomGroundShift[i];
        float sx=x-shift;
        float shelfY=(photo.y-slot.z)/max(.001,slot.z-roomSpillTops[i]);
        // Broader pool across the top and front lip of each gold platform.
        float shelfMask=(1.0-smoothstep(.43,.50,abs(x)))*smoothstep(-.10,-.04,shelfY)*(1.0-smoothstep(.08,.15,shelfY));
        float shelfCore=exp(-sx*sx*6.2)*exp(-shelfY*shelfY*75.0);
        float rimY=(shelfY-.06)*11.0;
        float shelfRim=exp(-sx*sx*8.0)*exp(-rimY*rimY);
        // Long, feathered colored reflections on the actual polished floor.
        float floorY=(photo.y-roomFloor)/max(.001,1.0-roomFloor);
        float floorMask=smoothstep(-.012,.045,floorY)*(1.0-smoothstep(.72,1.02,floorY));
        float floorX=(photo.x-slot.x-shift*slot.y*.60)/max(.001,slot.y*(.65+max(floorY,0.0)*.85));
        float floorCore=exp(-floorX*floorX*2.7)*exp(-max(0.0,floorY)*1.25)*floorMask;
        float floorStreak=exp(-floorX*floorX*15.0)*exp(-max(0.0,floorY)*1.8)*floorMask;
        float response=.35+.65*sqrt(max(detailLuma,0.0));
        float glow=roomGroundStrength[i]*(shelfMask*(shelfCore*.92+shelfRim*.38)+floorCore*.74+floorStreak*.35);
        // A purely additive light turns white over the bright gold photograph.
        // Shift the reflected gold towards the perfume's hue while retaining
        // all of the original marble grain and metallic specular detail.
        vec3 hue=roomSpillColors[i]/max(.001,max(roomSpillColors[i].r,max(roomSpillColors[i].g,roomSpillColors[i].b)));
        vec3 reflected=vec3(detailLuma)*mix(vec3(.24),vec3(1.0),hue);
        float colorMix=clamp(1.0-exp(-glow*.92),0.0,.76);
        diffuseColor.rgb=mix(diffuseColor.rgb,reflected,colorMix);
        diffuseColor.rgb+=hue*glow*response*.19;


      }
      #endif
    `);
  };
}
function sizeRoomSurface(){
  if(!roomSurface)return;
  const h=2*(20-.52)*Math.tan(MathUtils.degToRad(camera.fov/2));
  const aspect=mount.clientWidth/Math.max(1,mount.clientHeight),w=h*aspect;
  const mobile=isMobileRoom(),key=mobile+':'+aspect.toFixed(5);
  roomFloor.value=mobile?.79:.81;
  roomSurface.scale.set(w,h,1);
  if(roomMeshSize===key)return;
  roomMeshSize=key;
  // Ray-project the exact photograph onto an actual recessed surface. The
  // original wide view stays registered pixel-for-pixel; close views reveal
  // depth at the side jambs, arched ceiling and base instead of a flat plane.
  const geometry=new PlaneGeometry(1,1,mobile?192:256,mobile?224:128);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  const slots=mobile?mobileSlots:desktopSlots,widths=mobile?mobileSlotsWidth:desktopSlotsWidth,shelf=mobile?mobileShelf:desktopShelf;
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i);let depth=0;
    for(let n=0;n<5;n++){
      const top=mobile?.486:desktopTop[n],nx=Math.abs((u-slots[n])/widths[n]),ny=(shelf[n]-v)/(shelf[n]-top);
      if(nx>=.5||ny<=0||ny>=1)continue;
      const arch=.5*Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(ny-.76)/.24),2)));
      const side=MathUtils.smoothstep(arch-nx,0,.17);
      const base=MathUtils.smoothstep(ny,0,.11),ceiling=1-MathUtils.smoothstep(ny,.86,1);
      const recess=Math.min(w*widths[n]*.74,h*(shelf[n]-top)*.28);
      depth=Math.max(depth,recess*side*base*ceiling);
    }
    const projection=1+depth/(20-.52);
    pos.setXYZ(i,(u-.5)*projection,(.5-v)*projection,-depth);
  }
  pos.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
  roomSurface.geometry.dispose();roomSurface.geometry=geometry;
}
function installRoomSurface(canvas){
  if(!canvas||!renderer)return;
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(!roomSurface){
    const material=new MeshBasicMaterial({map:texture,toneMapped:false,depthTest:true,depthWrite:true});
    bindRoomLighting(material);
    roomSurface=new Mesh(new PlaneGeometry(1,1),material);
    roomSurface.name='Original uploaded showroom photograph';
    roomSurface.position.set(0,0,.52);
    roomSurface.renderOrder=-1000;
    roomSurface.frustumCulled=false;
    scene.add(roomSurface);
  }else{roomSurface.material.map=texture;roomSurface.material.needsUpdate=true;}
  roomTexture?.dispose();roomTexture=texture;
  sizeRoomSurface();
}
function onRoomPhoto(event){installRoomSurface(event.detail);}
function positionNicheLights(p,l){
  if(!l)return;
  const scale=p.group?.scale.x||1;
  // Preserve the original rig's local offsets and inverse-square illumination
  // as each flacon is fitted to a differently sized photographic niche.
  l.overhead.position.set(p.x,p.y+(BAY.height-.09)*scale,p.z-.80*scale);
  l.overhead.target.position.set(p.x,p.y+p.height*.62*scale,p.z-2.04*scale);
  l.overhead.distance=9*scale;
  const frontDistance=lighting.frontDistance/100;
  l.spill.position.set(p.x-.52*scale,p.y+(p.height*.78+.35)*scale,p.z+2.35*scale*frontDistance);
  l.spill.target.position.set(p.x,p.y+p.height*.48*scale,p.z);
  l.spill.distance=8*scale*Math.max(1,frontDistance);
}
function positionFarKey(){
  if(!farKey)return;
  const center=products.reduce((a,p)=>a+p.x,0)/products.length;
  const distance=lighting.distance/100;
  const k=isMobileRoom()?mobileLightScale:1;
  const baseY=isMobileRoom()?products[2].y:0;
  farKey.position.set(center-16*distance*k,baseY+(2+11.5*distance)*k,.52+(.38+5.6*distance)*k);
  farKey.target.position.set(center,baseY+2*k,.52+.38*k);
  farKey.intensity=1500*lighting.key/100*k*k;
  farKey.shadow.camera.far=46*Math.max(1,distance);
  farKey.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate=true;
}
function placeProducts(){
  const ratio=mount.clientWidth/Math.max(1,mount.clientHeight);
  const mobile=isMobileRoom();
  const slots=mobile?mobileSlots:desktopSlots;
  const depth=20-.52, halfH=depth*Math.tan(MathUtils.degToRad(camera.fov/2)),halfW=halfH*ratio;
  const shelvesY=mobile?mobileShelf:desktopShelf;
  // A single common scale preserves the authored height ratios across all five models.
  const ready=products.every(p=>p.group&&p.footprint);
  const commonScale=ready?Math.min(...products.map((p,i)=>{
    const slotWidth=(mobile?mobileSlotsWidth:desktopSlotsWidth)[i];
    const top=mobile?.486:desktopTop[i];
    const usableHeight=(shelvesY[i]-top)*(mobile?.88:.86);
    return Math.min(usableHeight*halfH*2/(p.fitHeight||p.height),slotWidth*.88*halfW*2/p.footprint.width);
  })):1;
  if(ready){const desktopReference=Math.min(...products.map((p,i)=>Math.min((desktopShelf[i]-desktopTop[i])*.86*halfH*2/(p.fitHeight||p.height),desktopSlotsWidth[i]*.88*halfH*(16/9)*2/p.footprint.width)));mobileLightScale=commonScale/Math.max(.001,desktopReference);}
  products.forEach((p,i)=>{
    p.x=(slots[i]*2-1)*halfW;
    p.y=(1-shelvesY[i]*2)*halfH;
    if(p.group){
      p.group.scale.setScalar(commonScale);
      // Compensate for front edge perspective so the entire base meets the top,
      // not the vertical brass fascia below it.
      p.y+=Math.abs(p.y)*p.footprint.depth*commonScale/(2*depth)+.012;
      p.group.position.set(p.x,p.y,p.z);
    }
    const l=shelves?.userData.lights.get(p.key);
    positionNicheLights(p,l);
    roomSpillSlots[i].set(slots[i],(mobile?mobileSlotsWidth:desktopSlotsWidth)[i],shelvesY[i]);
    roomSpillTops[i]=mobile?.486:desktopTop[i];
  });
  positionFarKey();
}

const layouts=new Map();
let transition=null;

const angle = Math.tan(MathUtils.degToRad(camera.fov / 2));
const pointerStates = new Map();
const lightingPointer = {x: 0, y: 0, targetX: 0, targetY: 0};
const manualTurn = {x: 0, y: 0};
const projected = new Vector3();
const worldPoint = new Vector3();
const hoverGap = .003;
let scrollProgress=0,targetScrollProgress=0,roomVisible=true;

let renderer, studioReflection, water, shelves;
let width = 0, height = 0, previousTime = 0;
let presented = false;
let shot = null, lastProduct = 'gallery';
const spinDuration = 2150;
const additiveBlending = 2; // Three.js AdditiveBlending, omitted from the local bundle exports.

function contactTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const falloff = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  falloff.addColorStop(0, 'rgba(0,0,0,.8)');
  falloff.addColorStop(.5, 'rgba(0,0,0,.47)');
  falloff.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

const shadowMap = contactTexture();

function refractionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.translate(96, 96);
  for (let i = 0; i < 3; i++) {
    const halo = ctx.createRadialGradient(-12 + i * 12, 5 - i * 8, 1, 0, 0, 93);
    halo.addColorStop(0, 'rgba(255,255,255,.45)');
    halo.addColorStop(.42, 'rgba(255,255,255,.16)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-96, -96, 192, 192);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,' + (.05 + (i % 3) * .024) + ')';
    ctx.lineWidth = 1.2 + (i % 4) * .65;
    ctx.ellipse(i * 5 - 18, i * 3 - 8, 30 + i * 5, 14 + i * 5, -.5 + i * .21, .1, Math.PI * 1.54);
    ctx.stroke();
  }
  return new CanvasTexture(canvas);
}

const refractionMap = refractionTexture();

function addRefraction(group, color, radius) {
  const groundLight = new Mesh(new PlaneGeometry(radius * 1.98, radius * 1.91),
    new MeshBasicMaterial({
      map: refractionMap, color, opacity: .72, transparent: true,
      blending: additiveBlending, depthWrite: false, toneMapped: false
    }));
  groundLight.rotateX(-Math.PI / 2);
  groundLight.position.set(0, .014, .13);
  groundLight.renderOrder = 2;
  group.add(groundLight);
  return groundLight;
}

function satinBump() {
  const canvas = document.createElement('canvas'); canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'); const tex=ctx.createImageData(128,128);
  let state=37;
  for(let i=0;i<tex.data.length;i+=4){state=(Math.imul(state,1664525)+1013904223)>>>0;
    const v=105+(state>>>27);tex.data[i]=tex.data[i+1]=tex.data[i+2]=v;tex.data[i+3]=255;}
  ctx.putImageData(tex,0,0);return new CanvasTexture(canvas);
}

// Colour, tangent normals, height (R) and roughness (G) share the scan's UVs.
let rockMap,rockNormal,stoneRoughnessMap,stoneSample;
async function loadStoneTexture(){
  const [albedo,normal,relief]=await Promise.all(['color','normal','relief'].map(async channel=>{
    const image=new Image();
    image.src=new URL('cleaved-rock-'+channel+'.webp',import.meta.url).href;
    await image.decode();
    const map=new CanvasTexture(image);
    map.wrapS=map.wrapT=1000;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return map;
  }));
  albedo.colorSpace=SRGBColorSpace;
  rockNormal=normal;stoneRoughnessMap=relief;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(relief.image,0,0,256,256);
  stoneSample=ctx.getImageData(0,0,256,256).data;
  return albedo;
}

function beamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  // Optical haze has a feathered falloff. The stone itself receives the real light.
  const pixels=context.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const t=y/255;
    const halfWidth=13+97*Math.pow(t,.85);
    const centre=128+3.5*t*Math.sin(5*t);
    const lateral=Math.exp(-Math.pow((x-centre)/halfWidth,2)*1.55);
    const vertical=Math.exp(-t*2.7)*Math.min(1,t*110)*(1-t*t);
    const at=(y*256+x)*4;
    pixels.data[at]=pixels.data[at+1]=pixels.data[at+2]=255;
    pixels.data[at+3]=Math.round(255*lateral*vertical);
  }
  context.putImageData(pixels,0,0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const lightBeamMap = beamTexture();

const satinMap = satinBump();

// Cleft stone lies inside precisely cut recesses. World-space UVs continue over
// adjacent architectural pieces and the displacement fades out at their edges.
function createWall(){
  const wall=new Group(),bayLights=new Map();
  const inspection=addSpot(wall,{color:'#fff8ef',intensity:0,position:[0,0,.50],look:[0,0,-1.28],spread:.69});
  inspection.penumbra=.94;
  wall.userData.inspection=inspection;
  for(const p of products){
    const overhead=addSpot(wall,{color:'#fff8f0',intensity:150,position:[p.x,p.y+BAY.height-.09,-.28],look:[p.x,p.y+p.height*.62,-1.52],spread:.55});
    overhead.penumbra=1;overhead.distance=9;
    const spill=addSpot(wall,{color:'#fff8f1',intensity:8,position:[p.x,p.y+p.height*.40,-.24],look:[p.x,p.y+p.height*.45,-2.10],spread:1.08});
    spill.distance=4;spill.penumbra=.95;
    bayLights.set(p.key,{overhead,spill});
  }
  wall.userData.lights=bayLights;scene.add(wall);return wall;
}

function addSpot(parent, {color, intensity, position, look, spread = .56}) {
  const light = new SpotLight(color, intensity, 0, spread, .74, 2);
  light.position.set(...position);
  light.target.position.set(...look);
  parent.add(light, light.target);
  return light;
}

// The blue cap's 32 identical-material flutes share one draw call.
function mergeCapFlutes(model) {
  const flutes = [];
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (mesh.isMesh && /^Fine cap flute/.test(mesh.name)) flutes.push(mesh);
  });
  if (flutes.length < 2) return;
  const parts = flutes.map(mesh => {
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    return geometry.applyMatrix4(mesh.matrixWorld);
  });
  const merged = parts[0].clone();
  merged.clearGroups();
  for (const [name, attribute] of Object.entries(merged.attributes)) {
    const length = parts.reduce((total, part) => total + part.attributes[name].array.length, 0);
    const values = new attribute.array.constructor(length);
    let offset = 0;
    for (const part of parts) {
      values.set(part.attributes[name].array, offset);
      offset += part.attributes[name].array.length;
    }
    merged.setAttribute(name, new attribute.constructor(values, attribute.itemSize, attribute.normalized));
  }
  merged.computeBoundingSphere();
  const cap = new Mesh(merged, flutes[0].material);
  cap.name = 'Merged cap flutes';
  for (const mesh of flutes) mesh.removeFromParent();
  for (const geometry of parts) geometry.dispose();
  model.add(cap);
}

// A curved, slender dip tube inside the actual reservoir. Solid-pass
// geometry is intentional: it must be captured in the glass transmission buffer.
function addDipTube(bottle,cavity,key){
  const center=cavity.getCenter(new Vector3()),size=cavity.getSize(new Vector3());
  const top=cavity.max.y+size.y*.035,bottom=cavity.min.y+size.y*.035;
  const radius=Math.min(size.x,size.z)*.017;
  const geometry=new PlaneGeometry(1,1,12,48),pos=geometry.attributes.position,uv=geometry.attributes.uv;
  const dir=key==='nacre'?-1:1;
  for(let i=0;i<pos.count;i++){
    const t=uv.getY(i),theta=uv.getX(i)*Math.PI*2;
    const bend=Math.pow(t,3)*size.x*.30*dir;
    pos.setXYZ(i,center.x+bend+Math.cos(theta)*radius,top+(bottom-top)*t,center.z-size.z*.10*t+Math.sin(theta)*radius);
  }
  pos.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const tube=new Mesh(geometry,new MeshStandardMaterial({color:'#746e66',metalness:.10,roughness:.31,side:DoubleSide,envMapIntensity:.65}));
  tube.name='Internal atomizer dip tube';bottle.add(tube);
}
function addBronzeLabelReverse(bottle,plaque){
  // The actual bronze plaque is opaque; its inner face gets a mirrored
  // engraving, so the lettering is seen through the perfume on a rear view.
  const box=new Box3().setFromObject(plaque),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
  const c=document.createElement('canvas');c.width=512;c.height=720;const ctx=c.getContext('2d');
  ctx.fillStyle='#594125';ctx.fillRect(0,0,512,720);
  ctx.strokeStyle='#b79859';ctx.lineWidth=7;ctx.strokeRect(12,12,488,696);
  ctx.translate(512,0);ctx.scale(-1,1);ctx.textAlign='center';ctx.fillStyle='#dcc28d';
  ctx.font='25px Georgia';ctx.fillText('UNVEILED FINEST',256,160);
  ctx.font='70px Georgia';ctx.fillText('TERRE',256,300);ctx.fillText('FUMÉE',256,385);
  ctx.font='25px Georgia';ctx.fillText('EXTRAIT IV',256,540);
  const texture=new CanvasTexture(c);texture.colorSpace=SRGBColorSpace;
  const reverse=new Mesh(new PlaneGeometry(size.x*.89,size.y*.92),new MeshBasicMaterial({map:texture,side:DoubleSide,toneMapped:false}));
  reverse.rotation.y=Math.PI;reverse.position.set(center.x,center.y,box.min.z-size.z*.025-.001);
  reverse.name='Terre Fumée reverse label';bottle.add(reverse);
}
async function loadBottle(product, loader) {
  const url = new URL(product.file, import.meta.url);
  url.searchParams.set('v', product.key === 'terre' ? 'bronze-4' : 'spirits-1');
  const {scene: model} = await loader.loadAsync(url.href);
  mergeCapFlutes(model);
  const bottle = new Group();
  bottle.add(model);
  const bounds = new Box3().setFromObject(bottle);
  const liquidBounds = new Box3();
  const scale = (product.fitHeight||product.height) / (bounds.max.y - bounds.min.y);
  const verticalScale = product.height / (bounds.max.y - bounds.min.y);
  const center = bounds.getCenter(new Vector3());
  product.footprint = {width: (bounds.max.x - bounds.min.x) * scale, depth: (bounds.max.z - bounds.min.z) * scale};
  product.fluidMotion = new Vector3();
  product.lastTurn=0;
  product.lastPitch=0;
  product.fluidLight = {value: .56};
  product.liquidSaturation={value:lighting.liquidSaturation/100};
  product.liquidOpacity={value:lighting.liquidOpacity/100};
  product.liquidTransmission={value:lighting.liquidTransmission/100};
  let chamber=null,bronzePlaque=null,authoredTube=false;
  bottle.traverse(mesh => {
    if (mesh.isMesh && /eau de parfum/i.test(mesh.material.name)) liquidBounds.expandByObject(mesh);
  });
  bottle.traverse(mesh => {
    if (!mesh.isMesh) return;
    const material = mesh.material;
    // Rose Lune: transparent burgundy crown over the original dark metal
    // atomizer and champagne rings. Do not tint the entire cap assembly red.
    if(product.key==='rose' && /Ruby red cap/i.test(material.name)){
      const name=material.name;
      function metal(color,roughness,metalness){
        const m=material.clone();m.color.set(color);m.roughness=roughness;m.metalness=metalness;
        m.transmission=0;m.opacity=1;m.transparent=false;m.depthWrite=true;
        m.clearcoat=.32;m.clearcoatRoughness=.08;m.envMapIntensity=1.65;
        if(m.specularColor)m.specularColor.set('#ffffff');if(m.emissive)m.emissive.set('#000000');
        m.needsUpdate=true;return m;
      }
      if(/ 1$/.test(name))mesh.material=metal('#241c23',.20,.46);
      else if(/ 2$/.test(name))mesh.material=metal('#a58b60',.23,.83);
      else if(/ 3$/.test(name))mesh.material=metal('#262328',.23,.54);
      else {
        const glass=material.clone();
        glass.color.set('#a04b64');glass.metalness=0;glass.roughness=.035;
        glass.transmission=.97;glass.opacity=1;glass.transparent=false;glass.depthWrite=true;
        glass.thickness=.025;glass.ior=1.49;glass.attenuationColor=new Color('#9d4260');glass.attenuationDistance=.55;
        glass.clearcoat=.32;glass.clearcoatRoughness=.04;glass.envMapIntensity=1.65;
        if(glass.specularColor)glass.specularColor.set('#ffffff');if(glass.emissive)glass.emissive.set('#000000');glass.needsUpdate=true;
        // The split cap primitive contains two disconnected pieces: glass crown
        // and a lower neck ring. Separate their indexed triangles by the measured
        // gap in the original GLB, leaving all vertex positions unchanged.
        const g=mesh.geometry.clone(),position=g.attributes.position,index=g.index;
        if(index){
          const upper=[],lower=[];
          for(let i=0;i<index.count;i+=3){const t=[index.getX(i),index.getX(i+1),index.getX(i+2)];
            (t.every(v=>position.getY(v)>-9.03)?upper:lower).push(...t);
          }
          if(upper.length&&lower.length){
            g.setIndex([...upper,...lower]);g.clearGroups();g.addGroup(0,upper.length,0);g.addGroup(upper.length,lower.length,1);
            mesh.geometry=g;mesh.material=[glass,metal('#29242a',.20,.68)];
          }else mesh.material=glass;
        }else mesh.material=glass;
      }
    } else if (/eau de parfum/i.test(material.name)) {
      // The authored mesh defines the fill level and footprint. Its optical volume is evaluated in the glass pass.
      mesh.visible = false;
    } else if (/clear.*cap crystal/i.test(material.name)) {
      material.color.set(product.key === 'bleu' ? '#eff7ff' : '#fff8e8');
      material.attenuationColor = new Color(product.key === 'bleu' ? '#e2f0ff' : '#fff0d5');
      material.attenuationDistance = 2.2;
      material.transmission = .988;
      material.thickness = .022;
      material.ior = 1.49;
      material.roughness = .028;
      material.envMapIntensity = 1.55;
    } else if (/crystal/i.test(material.name)) {
      material.color.set(product.glass).lerp(new Color('#ffffff'),.90);
      material.attenuationColor = new Color('#f7f7f7');
      material.attenuationDistance = product.distance*3.0;
      material.transmission = .995;
      material.thickness = product.thickness*1.45;
      material.ior = 1.512;
      material.roughness = .018;
      material.clearcoat = .35;
      material.clearcoatRoughness = .025;
      material.envMapIntensity = 1.65;
      // Render the front-facing optical shell once; the opaque rear label and
      // internal dip tube are already present in the transmission buffer.
      material.side = 0;
      if (!liquidBounds.isEmpty()){
        const cavity=liquidBounds.clone();
        // Calibrate the usable liquid chamber using the actual GLB reservoir
        // and shoulder bounds. The cap and neck are not part of its capacity.
        const shoulder={galet:.064,rose:-9.05479,iris:1.815,terre:2.565,nacre:1.515};
        cavity.max.y=shoulder[product.key]??liquidBounds.max.y;
        // Keep a small headspace in every chamber; fill is measured vertically.
        const levels={galet:.95,rose:.95,iris:.95,terre:.95,nacre:.95};
        chamber=cavity.clone();
        addLiquidRefraction(mesh,cavity,product,levels[product.key]);
      }
    } else if (/satin bronze plaque|champagne raised type/i.test(material.name)) {
      const isPlaque = /plaque/i.test(material.name);
      material.envMapIntensity = isPlaque ? 2.1 : 2.6;
      material.side=DoubleSide;
      if (isPlaque) {
        bronzePlaque=mesh;
        material.bumpMap = satinMap;
        material.bumpScale = .0007;
      }
    } else if (/(print|label)/i.test(material.name) && material.map) {
      material.map.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      material.map.colorSpace = SRGBColorSpace;
      // Keep printed ink legible and equally exposed under every product spotlight.
      mesh.material = new MeshBasicMaterial({
        name: material.name, map: material.map, alphaTest: material.alphaTest, color: '#fffef9', toneMapped: false,
        side:DoubleSide,transparent:false,depthWrite:true,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      });
    } else if (/brushed champagne/i.test(material.name) && ['terre','iris'].includes(product.key)){
      material.roughness=product.key==='iris'?.22:.39;
      material.metalness=.98;
      material.envMapIntensity=1.48;
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 machiningUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n machiningUv=uv;');
        shader.fragmentShader='varying vec2 machiningUv;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n float grain=sin(machiningUv.y*290.0+sin(machiningUv.x*38.0)*.6); roughnessFactor+=.07*grain*(1.0-smoothstep(.3,2.0,fwidth(machiningUv.y)*290.0));');
      };
    } else if (/atomizer tube|dip tube|spray tube/i.test(material.name+' '+mesh.name)) {
      authoredTube=true;
      // Leave a muted highlight on the dip tube in the solid pass refracted by the shell.
      material.transmission = 0;
      material.color.set('#64605d');
      material.roughness = .31;
    } else if (/pearl|lacquer|cap/i.test(material.name)) {
      material.bumpMap = satinMap;
      material.bumpScale = .00013;
      material.envMapIntensity = .83;
      if(product.key==='galet' && /cap|pearl/i.test(material.name)){
        material.color.set('#f4f1e9'); material.roughness=.26; material.metalness=.14;
      }
    }
  });

  if(chamber&&!authoredTube)addDipTube(bottle,chamber,product.key);
  if(bronzePlaque)addBronzeLabelReverse(bottle,bronzePlaque);
  bottle.position.set(-center.x*scale,-center.y*verticalScale,-center.z*scale);
  bottle.scale.set(scale,verticalScale,scale);
  bindLiquidCamera(bottle);

  const group = new Group();
  group.position.set(product.x, product.y, product.z);
  const pivot = new Group();
  pivot.position.y = product.height / 2 + hoverGap;
  pivot.add(bottle);
  const radius = product.key === 'galet' ? 1.13 : 1.05;
  const shadow = new Mesh(new PlaneGeometry(radius*1.70,radius*1.65),
    new MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity:.78}));
  shadow.rotateX(-Math.PI/2);
  shadow.position.y=.012;
  group.add(pivot,shadow);
  product.shadow=shadow;
  const contact=new Mesh(new PlaneGeometry(product.footprint.width*1.35,.17),new MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.72,depthWrite:false,toneMapped:false}));
  contact.position.set(0,.01,.025);contact.renderOrder=1;group.add(contact);product.platformContact=contact;
  product.refraction=addRefraction(group,product.tone,radius);
  scene.add(group);
  Object.assign(product,{group,pivot,bottle});
}


function viewAround({x, y, z}, radius, yaw, elevation, amount = 0) {
  return {
    x: x + Math.sin(yaw) * radius, y: y + elevation, z: z + Math.cos(yaw) * radius,
    aimX: x, aimY: y, aimZ: z, focus: amount
  };
}

function galleryFrame(aspect){return viewAround({x:0,y:0,z:0},20,0,0);}
function productFrame(p,aspect,focus=1){
  const i=products.indexOf(p),mobile=isMobileRoom();
  const scale=p.group?.scale.x||1;
  const halfH=(20-.52)*angle;
  const nicheHeight=2*halfH*((mobile?mobileShelf:desktopShelf)[i]-(mobile?.486:desktopTop[i]));
  const nicheWidth=2*halfH*aspect*(mobile?mobileSlotsWidth:desktopSlotsWidth)[i];
  // Preserve the established close-up width on desktop. On mobile fit the
  // rotating bottle above the *actual* bottom information panel, not its name.
  let radius=Math.max(nicheHeight/(2*angle*.70),nicheWidth/(2*angle*aspect*(mobile?.80:.55)),p.height*scale/(2*angle*.42),.8)*.99;
  let desiredY=p.y+nicheHeight*.49;
  if(mobile){
    const stageH=Math.max(1,height||mount.clientHeight);
    const panelHeight=detailPanelHeight||stageH*.23;
    const panelBottom=Math.max(8,stageH*.025);
    const panelTop=1-(panelHeight+panelBottom)/stageH;
    const baseScreen=MathUtils.clamp(panelTop-.045,.51,.69);
    const topScreen=.15;
    const frontDepth=Math.hypot(p.footprint.width,p.footprint.depth)*scale*.5;
    radius=Math.max(radius,p.height*scale/(2*angle*Math.max(.24,baseScreen-topScreen))+frontDepth);
    desiredY=p.y+(baseScreen*2-1)*angle*(radius-frontDepth);
  }
  const limitX=Math.max(0,halfH*aspect-radius*angle*aspect);
  const limitY=Math.max(0,halfH-radius*angle);
  const x=MathUtils.clamp(p.x,-limitX,limitX);
  const y=MathUtils.clamp(desiredY,-limitY,limitY);
  return viewAround({x,y,z:p.z},radius,0,0,focus);
}
function flyThrough(aspect,progress){
  // One uniform sideways tracking shot. The focal length and camera distance
  // stay fixed from the first to the last niche; no per-bottle push/pull.
  const wide=galleryFrame(aspect);
  const p=MathUtils.clamp(progress,0,1);
  if(p<=0||p>=1)return wide;
  const mobile=isMobileRoom(),halfH=(20-.52)*angle;
  const radius=(20-.52)*(mobile?.48:.50)*.90;
  const limitX=halfH*aspect-radius*angle*aspect;
  const limitY=halfH-radius*angle;
  const left=MathUtils.clamp(products[0].x,-limitX,limitX);
  const right=MathUtils.clamp(products.at(-1).x,-limitX,limitX);
  const y=MathUtils.clamp(products[2].y+halfH*(mobile?.16:.33),-limitY,limitY);
  const pan=MathUtils.clamp((p-.12)/.76,0,1);
  const tracking=viewAround({x:MathUtils.lerp(left,right,pan),y,z:.52},radius,0,0,.24);
  // Only enter and exit the tracking shot once; no zoom oscillation between products.
  const blend=p<.12?MathUtils.smoothstep(p,0,.12):p>.88?1-MathUtils.smoothstep(p,.88,1):1;
  return Object.fromEntries(Object.keys(wide).map(k=>[k,MathUtils.lerp(wide[k],tracking[k],blend)]));
}
function frame(){
  const selected=products.find(p=>p.key===stage.dataset.state);
  return selected?productFrame(selected,camera.aspect):flyThrough(camera.aspect,reducedMotion.matches?0:scrollProgress);
}

function spin(key) {
  const product = products.find(item => item.key === key);
  if (!product || reducedMotion.matches) return;
  if (product.spin && performance.now() - product.spin.started < spinDuration) return;
  product.spin = {started: performance.now()};
}

function spinAngle(product, time) {
  if (!product.spin) return 0;
  const t = MathUtils.clamp((time - product.spin.started) / spinDuration, 0, 1);
  if (t >= 1) {
    product.spin = null;
    return 0;
  }
  return MathUtils.smoothstep(t, 0, 1) * Math.PI * 2;
}

function resize(){
  const w=mount.clientWidth,h=mount.clientHeight;
  if(!w||!h||(width===w&&height===h))return;
  width=w;height=h;
  camera.aspect=w/h;camera.updateProjectionMatrix();placeProducts();sizeRoomSurface();
  shot=null;transition=null;
  const budget=isMobileRoom()?1550000:2200000;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,isMobileRoom()?2.25:2,Math.sqrt(budget/(w*h))));
  renderer.transmissionResolutionScale=stage.dataset.state==='gallery'?(isMobileRoom()?.85:.90):1;
  renderer.setSize(w,h,false);
}
function updateHits(){
  camera.updateMatrixWorld();
  for(const p of products){
    if(!p.button)continue;
    const scale=p.group.scale.x;
    worldPoint.copy(p.pivot.position).multiplyScalar(scale).add(p.group.position);
    projected.copy(worldPoint).project(camera);
    const dist=camera.position.distanceTo(worldPoint);
    const hitW=Math.max(44,width*p.footprint.width*scale/(dist*angle*camera.aspect*2)*1.38);
    const hitH=Math.max(44,height*p.height*scale/(dist*angle*2)*1.22);
    p.button.style.left=((projected.x+1)*50)+'%';
    p.button.style.top=((1-projected.y)*50)+'%';
    p.button.style.width=hitW+'px';p.button.style.height=hitH+'px';
    p.button.hidden=Math.abs(projected.x)>1.18||Math.abs(projected.y)>1.18||projected.z>1;
    p.button.style.zIndex=String(100-Math.round(dist));
    if(stage.dataset.state===p.key){
      dragArea.style.setProperty('--drag-left',((projected.x+1)*50)+'%');
      dragArea.style.setProperty('--drag-top',((1-projected.y)*50)+'%');
      dragArea.style.setProperty('--drag-width',Math.max(hitW*1.45,width*.32)+'px');
      dragArea.style.setProperty('--drag-height',Math.max(hitH,160)+'px');
    }
  }
}

function render(time) {
  if (document.hidden || !roomVisible) {previousTime=0;return;}
  if (stage.getBoundingClientRect().bottom <= 0) return;
  resize();
  const dt = previousTime ? Math.min((time - previousTime) / 1000, .20) : .016;
  previousTime = time;
  const current = stage.dataset.state;
  if (current !== lastProduct) {
    manualTurn.x = manualTurn.y = 0;
    pointerStates.clear();
    transition=shot && !reducedMotion.matches?{from:{...shot},started:time}:null;
    for(const p of products){if(p.key!==current)p.spin=null;else if(!p.spin&&!reducedMotion.matches)p.spin={started:time};}
    stage.removeAttribute('data-arrived');
    renderer.transmissionResolutionScale=current==='gallery'?(isMobileRoom()?.85:.90):1;
    lastProduct = current;
  }
  // A short time-based filter smooths uneven touch/scroll events without a long camera lag.
  scrollProgress=reducedMotion.matches?targetScrollProgress:MathUtils.damp(scrollProgress,targetScrollProgress,14,dt);
  if(Math.abs(scrollProgress-targetScrollProgress)<.00025)scrollProgress=targetScrollProgress;
  const next = frame();
  shot ??= {...next};
  if(transition){
    const t=Math.min(1,(time-transition.started)/1450);
    const phase=t*t*(3-2*t);
    for(const key of Object.keys(shot))shot[key]=MathUtils.lerp(transition.from[key],next[key],phase);
    if(t===1)transition=null;
  }else{
    for(const key of Object.keys(shot))shot[key]=(reducedMotion.matches||current==='gallery')?next[key]:MathUtils.damp(shot[key],next[key],9,dt);
  }
  if(current!=='gallery'&&!transition)stage.setAttribute('data-arrived','');
  const sweeping=current==='gallery'&&scrollProgress>.002&&scrollProgress<.998&&!reducedMotion.matches;
  stage.toggleAttribute('data-sweeping',sweeping);
  // Wall copy must stay hidden during the return flight, not merely while selected.
  const atGallery=current==='gallery'&&!transition&&!sweeping&&Math.abs(scrollProgress-targetScrollProgress)<.002;
  stage.toggleAttribute('data-wall-hidden',!atGallery);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.aimX, shot.aimY, shot.aimZ);
  // The image represents the gallery camera's original framing at z=.52.
  // Reproject it with the same position and focal length, not a second zoom.
  const roomDepth=Math.max(.1,shot.z-.52), roomScale=(20-.52)/roomDepth;
  const px=-shot.x*height/(2*angle*roomDepth),py=shot.y*height/(2*angle*roomDepth);
  const roomTransform='translate3d('+px+'px,'+py+'px,0) scale('+roomScale+')';
  if(!roomSurface){roomPhoto.style.transform=roomTransform;architecture.style.transform=roomTransform;}
  const seconds = time / 1000;
  const reach = reducedMotion.matches ? 0 : 1;
  lightingPointer.x = MathUtils.damp(lightingPointer.x, lightingPointer.targetX * reach, 3.8, dt);
  lightingPointer.y = MathUtils.damp(lightingPointer.y, lightingPointer.targetY * reach, 3.8, dt);
  const selectedProduct=products.find(product=>current===product.key);
  const tracking=current==='gallery'&&scrollProgress>.015&&scrollProgress<.985;
  if(farKey){const k=isMobileRoom()?mobileLightScale:1;const drift=Math.sin(seconds*.60)*.28*k;farKey.target.position.x=(selectedProduct?.x??(tracking?shot.aimX:products[2].x))+lightingPointer.x*.65*k+drift;farKey.target.position.y=(selectedProduct?.y??(isMobileRoom()?products[2].y:0))+(1.2+lightingPointer.y*.35)*k;}
  const inspection=shelves?.userData.inspection;
  if(inspection){
    const scale=selectedProduct?.group?.scale.x||1;
    inspection.intensity=selectedProduct?MathUtils.clamp(shot.focus,0,1)*180*(lighting.selection/100)*scale*scale*nicheTuning[selectedProduct.key].white:0;
    inspection.userData.selected=selectedProduct?.key??null;
    if(selectedProduct){
      inspection.position.set(selectedProduct.x+(1.30+Math.sin(seconds*.8)*.45+lightingPointer.x*.40)*scale,selectedProduct.y+(selectedProduct.height+1.2)*scale,selectedProduct.z+1.85*scale);
      inspection.target.position.set(selectedProduct.x+lightingPointer.x*.18*scale,
        selectedProduct.y+selectedProduct.height*.94*scale,selectedProduct.z+(-.06+lightingPointer.y*.14)*scale);
    }
  }
  for (const [index, product] of products.entries()) {
    const selected = current === product.key;
    product.group.visible = current === 'gallery' || selected || Boolean(transition);
    const emphasis = selectedProduct === product ? MathUtils.clamp(shot.focus, 0, 1) : 0;
    const orbitX = 0;
    const orbitZ = 0;
    const turn = spinAngle(product, time) + (selected ? manualTurn.y : 0);
    const pitch = selected ? manualTurn.x : 0;
    const roll = 0;
    const rotatedDepth = product.footprint.width * Math.abs(Math.sin(turn))
      + product.footprint.depth * Math.abs(Math.cos(turn));
    const orbitY = Math.max(0, (Math.cos(pitch) - 1) * product.height / 2
      + Math.abs(Math.sin(pitch)) * rotatedDepth / 2);
    product.pivot.position.set(orbitX, product.height / 2 + hoverGap + orbitY, orbitZ);
    product.pivot.rotation.set(pitch, turn, roll);
    const deltaYaw=turn-product.lastTurn;
    const yawSpeed=Math.atan2(Math.sin(deltaYaw),Math.cos(deltaYaw))/Math.max(.008,dt);
    const pitchSpeed=(pitch-product.lastPitch)/Math.max(.008,dt);
    const lateral=MathUtils.clamp(-yawSpeed*.026,-.15,.15);
    const foreAft=MathUtils.clamp(-pitch*.60-pitchSpeed*.035,-.32,.32);
    product.fluidMotion.x=MathUtils.damp(product.fluidMotion.x,reach*lateral,5,dt);
    product.fluidMotion.y=MathUtils.damp(product.fluidMotion.y,reach*foreAft,5,dt);
    product.fluidMotion.z=seconds;
    product.lastTurn=turn;product.lastPitch=pitch;
    const glint = Math.sin(turn * 2 + pitch + lightingPointer.x * .38+seconds*.85);
    product.fluidLight.value = (.48 + emphasis * (.78 + .20 * glint))*(lighting.liquidLight/100);
    product.shadow.position.x = orbitX + lightingPointer.x * -.06;
    product.shadow.position.z = orbitZ + .06;
    const contactScale = 1.03 + orbitY * .45;
    product.shadow.scale.set(product.shape[0] * contactScale, product.shape[1] * contactScale, 1);
    product.shadow.material.opacity = Math.max(0,.85 - orbitY * 1.05);
    product.platformContact.scale.x=.8+.2*Math.abs(Math.cos(turn));
    product.platformContact.material.opacity=Math.max(0,.82-orbitY*1.2);
    product.platformContact.position.x=-lightingPointer.x*.11-Math.sin(turn)*.045;
    const otherFocus = current !== 'gallery' && !selected ? shot.focus : 0;
    const secondary = 1 - otherFocus * .81;
    const niche = shelves?.userData.lights.get(product.key);
    if (niche) {
      const scale=product.group.scale.x,tune=nicheTuning[product.key];
      const gain=scale*scale;
      niche.overhead.intensity=(125+emphasis*110)*secondary*(lighting.shelf/100)*gain*tune.white;
      const frontLevel=lighting['front_'+product.key]/100;
      niche.spill.intensity=(48+emphasis*(68+10*glint))*secondary*gain*frontLevel;
      niche.overhead.target.position.x=product.x+lightingPointer.x*.30*scale;
      const drop=niche.overhead.position.y-niche.overhead.target.position.y;
      const tilt=Math.atan2(-.65*scale,drop)+MathUtils.degToRad(lighting.aim);
      niche.overhead.target.position.z=niche.overhead.position.z-drop*Math.tan(tilt)+lightingPointer.y*.10*scale;
      niche.spill.position.x=product.x+(-.52+Math.sin(turn)*.22+lightingPointer.x*.25)*scale;
      niche.spill.position.z=product.z+2.35*scale*lighting.frontDistance/100;
      niche.spill.target.position.x=product.x+(Math.sin(turn)*.12+lightingPointer.x*.10)*scale;
      niche.spill.target.position.y=product.y+(product.height*.48+lightingPointer.y*.12+Math.tan(MathUtils.degToRad(lighting.frontAim))*2.35*lighting.frontDistance/100)*scale;
      roomFrontLight[index]=frontLevel/Math.max(.25,Math.pow(lighting.frontDistance/100,2));
      roomSpillStrength[index]=Math.min(1.65,(.38+emphasis*.52)*secondary*(lighting.bounce/100)*(.30+.50*roomFrontLight[index]+.20*roomKey.value));
      roomSpillColors[index].copy(roomSpillBase[index]);const wallLuma=roomSpillColors[index].r*.2126+roomSpillColors[index].g*.7152+roomSpillColors[index].b*.0722;
      const tintSaturation=Math.min(2.2,lighting.bounceSaturation/100);
      roomSpillColors[index].r=Math.max(0,wallLuma+(roomSpillColors[index].r-wallLuma)*tintSaturation);roomSpillColors[index].g=Math.max(0,wallLuma+(roomSpillColors[index].g-wallLuma)*tintSaturation);roomSpillColors[index].b=Math.max(0,wallLuma+(roomSpillColors[index].b-wallLuma)*tintSaturation);
      roomSpillBias[index]=emphasis*.20*glint+lightingPointer.x*.12;
      roomGroundStrength[index]=Math.min(4.0,(.32+roomSpillStrength[index]*1.65)*(lighting.floorBounce/100)*(lighting.bounce/238)*(.92+.08*Math.cos(turn*2)));
      roomGroundShift[index]=Math.sin(turn)*.085+lightingPointer.x*.065;
    }

    product.refraction.rotation.z = turn * .91;
    product.refraction.position.x = Math.sin(turn) * .15 + lightingPointer.x * .085;
    product.refraction.position.z = .26 + Math.cos(turn * 2) * .08;
    product.refraction.material.color.copy(roomSpillColors[index]);
    product.refraction.material.opacity = Math.min(.96,(.38 + emphasis * .22) * colourBounceGain * (lighting.bounce/100) * (lighting.floorBounce/100) * secondary * (.88 + .12 * Math.cos(turn * 2)));
    if (water) {
      const {pools, poolColors} = water.material.uniforms;
      pools.value[index].set(product.x + lightingPointer.x * .12,
        1.0 + lightingPointer.y * .07, (.42 + emphasis * .62) * colourBounceGain * secondary);
      poolColors.value[index].set(product.tone);
    }
  }
  if (water) water.material.uniforms.clock.value = reducedMotion.matches ? 0 : seconds;
  updateHits();
  renderer.render(scene, camera);
  if(roomSurface)document.documentElement.classList.add('room-texture-live');
  if (!presented) {
    presented = true;
    document.documentElement.classList.add('glb-live');
    window.dispatchEvent(new Event('perfume-ready'));
    if (stage.dataset.state !== 'gallery') spin(stage.dataset.state);
  }
}

function controls(element) {
  let ignoreReturnClick=false;
  function returnToCollection(){
    for(const product of products)product.spin=null;
    window.dispatchEvent(new Event('perfume-collection-request'));
  }
  // The compatibility click can be retargeted to a gallery bottle after the
  // drag surface disappears. Consume that one click before it can reopen it.
  for(const type of ['pointerdown','keydown'])stage.addEventListener(type,()=>{
    ignoreReturnClick=false;
  },{capture:true});
  stage.addEventListener('click',event=>{
    if(ignoreReturnClick){
      ignoreReturnClick=false;
      event.preventDefault();event.stopImmediatePropagation();
    }
  },{capture:true});
  element.addEventListener('pointerdown', event => {
    const product = products.find(item => item.key === stage.dataset.state);
    if (!product || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    product.spin = null;
    pointerStates.set(event.pointerId, {x:event.clientX,y:event.clientY,
      startX:event.clientX,startY:event.clientY,key:product.key,moved:false});
    if(pointerStates.size>1)for(const gesture of pointerStates.values())gesture.moved=true;
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener('pointermove', event => {
    const previous = pointerStates.get(event.pointerId);
    if (!previous) return;
    event.preventDefault();
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous.moved ||= Math.hypot(event.clientX-previous.startX,event.clientY-previous.startY)>8;
    previous.x=event.clientX;previous.y=event.clientY;
    if(!previous.moved)return;
    manualTurn.y += dx * .012;
    manualTurn.x = MathUtils.clamp(manualTurn.x + dy * .004, -.24, .24);
  });
  function release(event) {
    const gesture=pointerStates.get(event.pointerId);
    pointerStates.delete(event.pointerId);
    if(event.type==='pointerup' && gesture && !gesture.moved && stage.dataset.state===gesture.key){
      ignoreReturnClick=true;
      returnToCollection();
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(event, release);
  }
  element.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();event.stopPropagation();
      returnToCollection();
    }
  });
  element.addEventListener('wheel', event => {
    const product = products.find(item => item.key === stage.dataset.state);
    if (!product) return;
    event.preventDefault();
    product.spin = null;
    for(const gesture of pointerStates.values())gesture.moved=true;
    manualTurn.y += (event.deltaX + event.deltaY) * .006;
  }, {passive: false});
}

function fallback(error) {
  console.warn('3D showroom switched to image previews.', error);
  document.documentElement.classList.remove('glb-live','room-texture-live');
  window.removeEventListener('maison-room-photo',onRoomPhoto);
  roomTexture?.dispose();roomSurface?.geometry.dispose();roomSurface?.material.dispose();
  roomPhoto.style.transform='';architecture.style.transform='';
  stage.removeEventListener('pointermove', trackLighting);
  stage.removeEventListener('pointerdown', trackLighting);
  stage.removeEventListener('pointerup', releaseLighting);
  stage.removeEventListener('pointerleave', centerLighting);
  stage.removeEventListener('pointercancel', centerLighting);
  renderer?.setAnimationLoop(null);
  renderer?.domElement.remove();
  studioReflection?.dispose();
  water?.dispose();
  renderer?.dispose();
  delete window.Perfume3D;
  window.dispatchEvent(new Event('perfume-ready'));
}

function reflectionPanels(environment) {
  const panels = [
    {size: [1.45, 5.1], position: [-4.6, 1.4, 2.5], color: '#fff4e9', energy: 2.7},
    {size: [.71, 4.1], position: [4.2, .65, 2.35], color: '#f2f4ff', energy: 2.2},
    {size: [3.2, 1.0], position: [.25, 4.25, .6], color: '#fff5ec', energy: 2.75}
  ];
  for (const {size, position, color, energy} of panels) {
    const light = new Mesh(new PlaneGeometry(...size),
      new MeshBasicMaterial({color: new Color(color).multiplyScalar(energy), toneMapped: false}));
    light.position.set(...position);
    light.lookAt(0, 0, 0);
    environment.add(light);
  }
}

function trackLighting(event) {
  if(event.target.closest?.('#desk,#bag,.nav,.detail'))return;
  const rect = (stage.dataset.state === 'gallery' ? stage : dragArea).getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  lightingPointer.targetX = MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
  lightingPointer.targetY = MathUtils.clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
}

function centerLighting() {
  lightingPointer.targetX = lightingPointer.targetY = 0;
}

function releaseLighting(event) {
  if (event.pointerType !== 'mouse') centerLighting();
}

async function start() {
  try {
    renderer = new WebGLRenderer({alpha: true, antialias: true, powerPreference: 'high-performance'});
    renderer.debug.onShaderError = () => { throw new Error('The 3D material could not compile.'); };
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = .98;
    renderer.transmissionResolutionScale = isMobileRoom() ? .85 : .90;
    const studio = new Scene();
    studio.background=new Color(.075,.070,.083);
    reflectionPanels(studio);
    const pmrem = new PMREMGenerator(renderer);
    studioReflection = pmrem.fromScene(studio, .035);
    pmrem.dispose();
    studio.traverse(item=>{item.geometry?.dispose();item.material?.dispose();});
    scene.environment = studioReflection.texture;
    scene.environmentIntensity = .55;
    scene.add(new AmbientLight('#dde0e5', .12));
    // Grazing incidence exposes the left flanks of fractures across the facade.
    const key=addSpot(scene,{color:'#e4e2f3',intensity:1500*1.11,
      position:[-5-16*.65,2+11.5*.65,.9+5.6*.65],look:[-5,2,.9],spread:.77});
    farKey=key;
    key.penumbra=.95;key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    key.shadow.camera.near=1;key.shadow.camera.far=46;
    key.shadow.bias=-.00035;key.shadow.normalBias=.025;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    placeProducts();
    shelves=createWall();
    window.addEventListener('maison-room-photo',onRoomPhoto);
    installRoomSurface(window.MaisonRoomCanvas);
    const loader = new GLTFLoader();
    await Promise.all(products.map(product => loadBottle(product, loader)));
    placeProducts();
    for (const product of products) product.button = document.querySelector('.gallery-bay.' + product.key);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      fallback(event);
    }, {once: true});
    controls(dragArea);
    mount.appendChild(renderer.domElement);
    stage.addEventListener('pointermove', trackLighting, {passive: true});
    stage.addEventListener('pointerdown', trackLighting, {passive: true});
    stage.addEventListener('pointerup', releaseLighting);
    stage.addEventListener('pointerleave', centerLighting);
    stage.addEventListener('pointercancel', centerLighting);
    window.Perfume3D = {spin, resetView(){scrollProgress=0;targetScrollProgress=0;}, setVisible(value){roomVisible=Boolean(value);}, setProgress(value){targetScrollProgress=MathUtils.clamp(Number(value)||0,0,1);}, setLighting(values){
      const moved=lighting.distance!==values.distance,frontMoved=lighting.frontDistance!==values.frontDistance;
      Object.assign(lighting,values);
      for(const p of products){if(p.liquidSaturation)p.liquidSaturation.value=lighting.liquidSaturation/100;if(p.liquidOpacity)p.liquidOpacity.value=lighting.liquidOpacity/100;if(p.liquidTransmission)p.liquidTransmission.value=lighting.liquidTransmission/100;}
      roomKey.value=Math.min(3,lighting.key/111*Math.pow(65/Math.max(20,lighting.distance),2));
      scene.environmentIntensity=.55*lighting.reflection/100;
      if(frontMoved)for(const p of products)positionNicheLights(p,shelves?.userData.lights.get(p.key));
      key.intensity=1500*lighting.key/100*(isMobileRoom()?mobileLightScale*mobileLightScale:1);
      if(moved){positionFarKey();}
    }};
    renderer.setAnimationLoop(time => {
      try {
        render(time);
      } catch (error) {
        fallback(error);
      }
    });
  } catch (error) {
    fallback(error);
  }
}

start();
