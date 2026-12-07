import * as T from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const heights=[1.84,1.68,1.73,1.82,2.22,1.47,1.65,1.44,2.03,1.70];
const stiffness=[.9,.65,.44,.74,.98,1.12,.87,.52,.79,1.02];
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const surface=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function mesh(parent,geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
function block(parent,x,y,z,w,h,d,mat){return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);}
function tube(parent,points,r,mat) {
  const curve=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
  return mesh(parent,new T.TubeGeometry(curve,Math.max(4,points.length*3),r,7,false),mat,0,0,0);
}
function wallTexture(){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const g=c.getContext('2d'),im=g.createImageData(c.width,c.height);let seed=1709;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const glow=Math.exp(-(((y-124)/210)**2))*(10+6*Math.cos(x/175));
    const grain=(seed/4294967296-.5)*8+2*Math.cos(x*.018+y*.021),j=(y*c.width+x)*4;
    im.data[j]=65+glow+grain;im.data[j+1]=68+glow+grain;im.data[j+2]=58+glow+grain;im.data[j+3]=255;
  }
  g.putImageData(im,0,0);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function label(parent,text,x,y,z,w,h){
  const c=document.createElement('canvas');c.width=1200;c.height=160;
  const g=c.getContext('2d');g.font='600 94px Arial';g.fillStyle='#cccdb8';g.fillText(text,14,108);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),x,y,z);
}
function shadow(parent,x,y,z,w,d){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const grad=g.createRadialGradient(32,32,1,32,32,32);grad.addColorStop(0,'rgba(0,0,0,.62)');grad.addColorStop(.52,'rgba(0,0,0,.32)');grad.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=grad;g.fillRect(0,0,64,64);
  const p=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}),x,y,z);p.rotation.x=-Math.PI/2;return p;
}
function lighting(scene){
  scene.add(new T.HemisphereLight(0xfff9e9,0xa5afa4,1.75));
  for (const [pos,color,strength] of [[[2,6,6],0xfff2d9,2.4],[[-5,3,2],0xe8f5ff,1.05],[[2,4,-6],0xffe2b9,1.3]]){
    const l=new T.DirectionalLight(color,strength);l.position.set(...pos);scene.add(l);
  }
}
export function createShowroom(canvas,state,spots,onFailure) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
  const room=new T.Scene(),studio=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.05,70),studioCam=cam.clone();
  room.background=new T.Color(0xb99b77);room.fog=new T.FogExp2(0xb99b77,.012);
  studio.background=new T.Color(0x434a3c);
  lighting(room);lighting(studio);
  const textures=new T.TextureLoader(); const wallMat=surface(0xffffff); wallMat.map=textures.load('photos/limestone-wall.webp');wallMat.map.colorSpace=T.SRGBColorSpace; const floorTex=textures.load('photos/limestone-floor.webp');floorTex.colorSpace=T.SRGBColorSpace;floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(3,5);
  const floor=surface(0xb8a28d,.78),dark=surface(0x332c25),metal=surface(0x7f7362,.38,.65),base=surface(0xb39e80,.75,.05);floor.map=floorTex;
  const light=new T.MeshBasicMaterial({color:0xfff1c5,toneMapped:false});
  block(room,0,-.18,0,37,.34,32,floor);
  block(room,0,5.25,0,24,.25,22,surface(0xbeb0a0));
  const labels=[];
  const walls=[new T.Group(),new T.Group()];
  walls[0].position.z=-6.1;walls[1].position.set(-6.3,0,.2);walls[1].rotation.y=Math.PI/2;
  for(const [w,g] of walls.entries()){
    room.add(g);block(g,0,2.45,-.58,12.6,4.9,.2,wallMat);
    block(g,0,.16,.23,11.3,.32,1.8,base);block(g,0,.34,.23,11.33,.035,1.84,metal);
    block(g,0,3.54,.12,11.35,.13,.5,dark);block(g,0,3.472,.27,11.1,.015,.11,light);
    for(const x of [-5.47,5.47]){
      block(g,x,1.89,.38,.064,3.15,.065,metal);
      block(g,x,2.39,-.45,.026,4.5,.04,dark);
    }
    block(g,0,3.13,.38,11,.045,.045,metal);
    labels.push(label(g,w?'ESSENTIALS':'OUTERWEAR',-3.54,3.96,-.465,3.8,.52));
    for(let i=0;i<5;i++)shadow(g,(i-2)*2.12,.367,.42,1.66,1);
  }
  // An isolated presentation stand gives the entrance its featured piece.
  const pedestal=new T.Group();pedestal.position.set(1.62,0,1.35);room.add(pedestal);
  mesh(pedestal,new T.CylinderGeometry(1.27,1.33,.27,64),base,0,.136,0);
  mesh(pedestal,new T.CylinderGeometry(1.275,1.275,.022,64),metal,0,.277,0);
  shadow(pedestal,0,.291,0,1.98,1.1);
  tube(pedestal,[[.92,.29,-.47],[.92,1.65,-.47],[.92,3.16,-.47],[.90,3.36,-.45],[.70,3.4,-.41],[.1,3.4,-.13],[0,3.4,0]],.026,metal);
  function hanger(g,top,cargo=false){
    tube(g,[[0,top-.10,0],[0,top+.035,0],[-.045,top+.077,0],[-.038,top+.124,0],[.008,top+.14,0],[.045,top+.11,0],[.045,top+.085,0]],.011,metal);
    if(cargo){block(g,0,top-.065,0,.59,.035,.045,dark);}
    else{tube(g,[[-.38,top-.21,0],[-.19,top-.13,0],[0,top-.095,0],[.19,top-.13,0],[.38,top-.21,0]],.025,dark);}
  }
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;const gg=glowCanvas.getContext('2d');const gradient=gg.createRadialGradient(64,64,0,64,64,64);gradient.addColorStop(0,'rgba(255,239,196,.72)');gradient.addColorStop(.45,'rgba(255,226,164,.28)');gradient.addColorStop(1,'rgba(255,226,164,0)');gg.fillStyle=gradient;gg.fillRect(0,0,128,128);const glowTex=new T.CanvasTexture(glowCanvas);
  const slots=CATALOGUE.map((p,i)=>{
    const anchor=new T.Group();walls[p.wall].add(anchor);
    anchor.position.set((i%5-2)*2.12,3.0,.38);
    hanger(anchor,0,p.kind==='cargo');const display=new T.Group();anchor.add(display);display.position.y=-heights[i]/2;
    const halo=mesh(anchor,new T.PlaneGeometry(2.4,2.9),new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}),0,-heights[i]/2,-.48);return {anchor,display,halo,body:null,h:heights[i],i};
  });
  const featured=new T.Group();pedestal.add(featured);featured.position.set(0,2.03,0);featured.scale.setScalar(1.44);featured.rotation.y=-.14;hanger(pedestal,3.265);
  const inspector=new T.Group();room.add(inspector);const selectionShadow=shadow(room,0,.012,0,2.3,1.6);const failed=new Set(),prototypes=new Map();
  block(studio,0,-2.16,-1,22,1.92,22,base);block(studio,0,2,-3.4,19,10,.1,wallMat);shadow(studio,0,-1.185,0,2.25,1.5);
  const loader=new GLTFLoader();
  function install(p,model) {
    const i=CATALOGUE.indexOf(p),slot=slots[i];prototypes.set(p.id,model);
    slot.display.add(model);slot.body=model.getObjectByProperty('isMesh',true);
    if(p.id==='zion')featured.add(model.clone(true));
  }
  const queue=[2,0,1,3,4,5,6,7,8,9];
  async function loadNext(){
    while(queue.length){const p=CATALOGUE[queue.shift()];
      try {const gltf=await loader.loadAsync('./models/'+p.id+'.glb');install(p,gltf.scene);}
      catch(error){failed.add(p.id);onFailure(p.id);console.warn(p.id+' could not be displayed in 3D',error);}
    }
  }
  loadNext();loadNext();
  const photoIDs=new Set(['genesis','light']);
  function photoCloth(p,i){
    const group=new T.Group(), h=heights[i], width=h*(p.id==='light'?552/566:586/662);
    for(const [side,sign] of [['front',1],['back',-1]]){
      const tex=textures.load('photos/'+p.id+'-'+side+'.webp');tex.colorSpace=T.SRGBColorSpace;
      const geo=new T.PlaneGeometry(width,h,30,40);const base=geo.attributes.position;const flex=new Float32Array(base.count*3),tw=new Float32Array(base.count*3);
      for(let n=0;n<base.count;n++){const x=base.getX(n),y=base.getY(n),weight=Math.pow(Math.max(0,.5-y/h),1.5);flex[n*3]=.14*weight;flex[n*3+2]=.13*weight*Math.sin(x*7);tw[n*3+2]=x*.42*weight;}
      geo.morphAttributes.position=[new T.BufferAttribute(flex,3),new T.BufferAttribute(tw,3)];geo.morphTargetsRelative=true;
      const cloth=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.025,depthWrite:true,toneMapped:false}));cloth.position.z=sign*.018;if(sign<0)cloth.rotation.y=Math.PI;group.add(cloth);
    }return group;
  }
  let photoMode=false, selectedMix=0, activeId=null,inspectionMesh=null,lag=0,vel=0,twist=0,twistV=0,lastRail=0,lastRot=0,t=0,last=0;
  let W=0,H=0;const look=vec(0,1.9,0),eye=vec(),aim=vec(),projected=vec(),top=vec(),bottom=vec();
  cam.position.set(1.3,2.25,6.6);
  function frame(now){
    const dt=Math.min(.045,Math.max(.001,(now-last)/1000||.016));last=now;t+=dt;
    const w=canvas.clientWidth,h=canvas.clientHeight,mobile=w<=700;
    if(w!==W||h!==H){W=w;H=h;renderer.setSize(w,h,false);cam.aspect=studioCam.aspect=w/h;cam.updateProjectionMatrix();studioCam.updateProjectionMatrix();}
    const {selected,wall,reduced}=state,blend=reduced?1:1-Math.exp(-7*dt);
    const id=selected?.id||null;
    if(activeId!==id){inspector.clear();inspectionMesh=null;selectedMix=0;activeId=id;lag=vel=twist=twistV=0;lastRot=state.rotation;lastRail=state.rail;photoMode=photoIDs.has(id);}
    if(selected && !inspectionMesh && (photoMode||prototypes.has(id))){const clone=photoMode?photoCloth(selected,CATALOGUE.indexOf(selected)):prototypes.get(id).clone(true);inspector.add(clone);inspectionMesh=clone.getObjectByProperty('isMesh',true);}
    const change=selected?state.rotation-lastRot:(state.rail-lastRail)*.35;
    vel+=T.MathUtils.clamp(change,-1,1)*9;twistV+=T.MathUtils.clamp(change,-1,1)*6;
    vel+=(-35*lag-6.5*vel)*dt;lag+=vel*dt;
    twistV+=(-52*twist-7*twistV)*dt;twist+=twistV*dt;
    if(reduced)lag=vel=twist=twistV=0;
    lastRot=state.rotation;lastRail=state.rail;
    function cloth(body,i){
      if(!body?.morphTargetInfluences?.length)return;
      const idle=reduced?0:Math.sin(t*1.35+i)*(photoMode?.15:.047);
      body.morphTargetInfluences[0]=T.MathUtils.clamp((-lag+idle)*stiffness[i],-1,1);
      body.morphTargetInfluences[1]=T.MathUtils.clamp((twist+idle*.6)*stiffness[i],-1,1);
    }
    inspector.visible=!!selected&&state.mode==='model';selectionShadow.visible=inspector.visible;
    if(selected){
      const i=CATALOGUE.indexOf(selected),slot=slots[i],g=walls[selected.wall];selectedMix=T.MathUtils.lerp(selectedMix,1,reduced?1:1-Math.exp(-4.7*dt));
      const local=vec(slot.anchor.position.x,3-slot.h/2,.38+1.8*selectedMix);g.localToWorld(local);inspector.position.copy(local);selectionShadow.position.set(local.x,.012,local.z);
      inspector.rotation.set(state.tilt,g.rotation.y+(photoMode?Math.sin(state.rotation)*.48:state.rotation),0,'YXZ');
      inspector.traverse(o=>{if(o.isMesh)cloth(o,i);});
    }
    pedestal.visible=wall<0;labels.forEach((sign,i)=>sign.visible=wall!==i);
    if(wall<0){
      eye.set(mobile?1.62:1.9,2.25,mobile?1.35+Math.max(6.2,2.81/(.688*cam.aspect)):6.42);
      aim.set(mobile?1.62:1.62-(w/h)*.57,mobile?1.18:1.98,1.35);
    }else{
      const group=walls[wall],distance=mobile?5.7:Math.max(5.5,Math.min(7.7,10/(w/h)));
      const selection=selected?selectedMix:0;
      eye.set(state.rail,1.96,distance+selection*.1);aim.set(state.rail+(!mobile?selection*.95:0),1.88-(mobile?selection*.46:0),.38);
      group.localToWorld(eye);group.localToWorld(aim);
    }
    cam.position.lerp(eye,blend);look.lerp(aim,blend);cam.lookAt(look);cam.updateMatrixWorld();
    for(const slot of slots){
      const i=slot.i;cloth(slot.body,i);slot.display.visible=!(selected&&selected.id===CATALOGUE[i].id&&inspectionMesh&&state.mode==='model');
      const focused=wall===CATALOGUE[i].wall&&Math.abs(state.rail-slot.anchor.position.x)<1.06;
      slot.halo.material.opacity=T.MathUtils.lerp(slot.halo.material.opacity,focused?.82:0,blend);spots[i].classList.toggle('focused',focused&&!selected);
      slot.anchor.rotation.z=reduced?0:(wall===CATALOGUE[i].wall?lag*.065:0)+Math.sin(t*1.25+i)*.004;
      if(wall!==CATALOGUE[i].wall)continue;
      slot.display.getWorldPosition(projected);top.copy(projected);bottom.copy(projected);
      top.y+=slot.h/2;bottom.y-=slot.h/2;
      projected.project(cam);top.project(cam);bottom.project(cam);
      const px=(projected.x+1)*w/2,py=(1-projected.y)*h/2,ph=Math.abs(top.y-bottom.y)*h/2;
      const b=spots[i];b.style.left=Math.round(px)+'px';b.style.top=Math.round(py)+'px';b.style.height=Math.round(ph)+'px';b.style.width=Math.round(Math.max(40,ph*(i===4||i===8?.54:.83)))+'px';
      b.style.visibility=projected.z<1&&projected.z>-1&&px>-ph*.4&&px<w+ph*.4?'visible':'hidden';
    }
    renderer.render(room,cam);
  }
  renderer.setAnimationLoop(frame);return {failed};
}
