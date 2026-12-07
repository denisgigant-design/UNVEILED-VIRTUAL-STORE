import * as T from './three.module.min.js';
// Photographic cloth meshes: no GLB loading.

const heights=[1.82,1.68,1.74,1.75,2.22,1.48,1.67,1.55,2.10,1.70];
const stiffness=[.9,.65,.44,.74,.98,1.12,.87,.52,.79,1.02];
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const surface=(color,roughness=.85,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function mesh(parent,geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
function block(parent,x,y,z,w,h,d,mat){const o=mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);o.receiveShadow=true;return o;}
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
  const g=c.getContext('2d');g.font='400 86px Georgia';g.fillStyle='#f0d4a0';g.fillText(text,14,108);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),x,y,z);
}
function shadow(parent,x,y,z,w,d){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const grad=g.createRadialGradient(32,32,1,32,32,32);grad.addColorStop(0,'rgba(0,0,0,.62)');grad.addColorStop(.52,'rgba(0,0,0,.32)');grad.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=grad;g.fillRect(0,0,64,64);
  const p=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}),x,y,z);p.rotation.x=-Math.PI/2;return p;
}
function lighting(scene){
  scene.add(new T.HemisphereLight(0xffe6c6,0x443329,1.15));
  for (const [pos,color,strength] of [[[2,6,6],0xffe5bc,1.7],[[-5,3,2],0xf1dfcb,.55],[[2,4,-6],0xffc477,1.2]]){
    const l=new T.DirectionalLight(color,strength);l.position.set(...pos);scene.add(l);
  }
}
export function createShowroom(canvas,state,spots,onFailure) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
  const room=new T.Scene(),studio=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.05,70),studioCam=cam.clone();
  room.background=new T.Color(0x302119);room.fog=new T.FogExp2(0x302119,.019);
  studio.background=new T.Color(0x261b14);
  lighting(room);lighting(studio);
  const textures=new T.TextureLoader(); const wallMat=surface(0xffffff); wallMat.map=textures.load('./limestone-wall.webp');wallMat.map.colorSpace=T.SRGBColorSpace; const floorTex=textures.load('./maison-marble.webp');floorTex.colorSpace=T.SRGBColorSpace;floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(3,5);
  const floor=surface(0x8c7663,.38),dark=surface(0x342016,.46),metal=surface(0xc69b55,.25,.78),base=surface(0x5b4638,.38,.12);floor.map=floorTex; wallMat.color.set(0xcbb18f);const walnut=textures.load('./maison-walnut.webp');walnut.colorSpace=T.SRGBColorSpace;dark.map=walnut;dark.color.set(0xb19370);
  const light=new T.MeshBasicMaterial({color:0xfff1c5,toneMapped:false});
  block(room,0,-.18,0,37,.34,32,floor);
  block(room,0,5.25,0,24,.25,22,surface(0x3f2a1c));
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
    // Walnut flutes, brass pilasters and continuous warm coves.
    for(let j=0;j<68;j++){const x=-6.1+j*.18;if(Math.abs(x)>5.48||Math.abs(x%2.12)>1.0)block(g,x,2.55,-.39,.068,4.7,.095,dark);}
    for(let j=0;j<6;j++){const x=(j-2.5)*2.12;block(g,x,2.48,-.41,.045,4.15,.12,metal);}
    block(g,0,.39,-.40,11.3,.018,.028,light);block(g,0,4.75,-.42,12.4,.022,.04,light);
    for(let j=0;j<5;j++){const x=(j-2)*2.12;const fixture=mesh(g,new T.CylinderGeometry(.13,.105,.17,24),metal,x,4.68,.64);mesh(g,new T.CircleGeometry(.085,24),light,x,4.585,.64).rotation.x=-Math.PI/2;const beam=new T.SpotLight(0xffdca9,11,6,.43,.82,1.5);beam.position.set(x,4.55,.77);beam.target.position.set(x,1.65,.43);g.add(beam,beam.target);}
    labels.push(label(g,w?'THE ESSENTIALS':'THE ATELIER',-3.54,3.96,-.465,3.8,.52));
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
    const hangerBack=new T.Group();anchor.add(hangerBack);hangerBack.position.z=-.12;hanger(hangerBack,0,p.kind==='cargo');const display=new T.Group();anchor.add(display);display.position.set(0,-heights[i]/2,.07);
    const halo=mesh(anchor,new T.PlaneGeometry(2.4,2.9),new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}),0,-heights[i]/2,-.48);return {anchor,display,halo,body:null,h:heights[i],i};
  });
  const featured=new T.Group();pedestal.add(featured);featured.position.set(0,2.03,0);featured.scale.setScalar(1.44);featured.rotation.y=-.14;const heroHanger=new T.Group();pedestal.add(heroHanger);heroHanger.position.z=-.16;hanger(heroHanger,3.265);
  const inspector=new T.Group();room.add(inspector);const selectionShadow=shadow(room,0,.012,0,2.3,1.6);const failed=new Set(),prototypes=new Map();
  block(studio,0,-2.16,-1,22,1.92,22,base);block(studio,0,2,-3.4,19,10,.1,wallMat);shadow(studio,0,-1.185,0,2.25,1.5);
  // Every rail piece is a transparent, flexible photographic surface.
  const photoIDs=new Set(CATALOGUE.map(p=>p.id));
  const fabricTextures=new Map();
  function photoCloth(p,i){
    const group=new T.Group(), h=heights[i], ratios=[931/1283,309/420,304/418,310/416,224/491,331/401,313/415,260/401,191/478,313/442],width=h*ratios[i];
    for(const sign of [1]){
      let tex=fabricTextures.get(p.id);if(!tex){tex=textures.load('./maison-'+p.id+'.webp?v=studio6');tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());fabricTextures.set(p.id,tex);}
      const regions=p.id==='veil'?[[-1,-.38],[-.38,.38],[.38,1]]:[[-1,1]];
      for(const [regionIndex,[left,right]] of regions.entries()){
      const geo=new T.PlaneGeometry(width,h,regions.length===3?18:36,48);const base=geo.attributes.position,uv=geo.attributes.uv;
      if(regions.length===3){for(let j=0;j<base.count;j++){const row=.5-base.getY(j)/h;const shoulder=.57-.19*T.MathUtils.smoothstep(row,.1,.48);const bounds=[-1,-shoulder,shoulder,1];const x=T.MathUtils.lerp(bounds[regionIndex],bounds[regionIndex+1],uv.getX(j));base.setX(j,x*width*.5);uv.setX(j,(x+1)*.5);}geo.computeVertexNormals();}const flex=new Float32Array(base.count*3),tw=new Float32Array(base.count*3),ripple=new Float32Array(base.count*3);
      for(let n=0;n<base.count;n++){const x=base.getX(n),y=base.getY(n),weight=Math.pow(Math.max(0,.5-y/h),1.5);const edge=Math.pow(Math.abs(x)/(width*.5),1.6);const row=.5-y/h;const shoulder=.57-.19*T.MathUtils.smoothstep(row,.1,.48);const sleeve=p.id==='veil'?T.MathUtils.smoothstep(Math.abs(x)/(width*.5),shoulder,1)*T.MathUtils.smoothstep(row,.08,.54):0;flex[n*3]=.19*weight+Math.sign(x)*sleeve*.095;flex[n*3+2]=.13*weight*Math.sin(x*7+y*2)+sleeve*.15;tw[n*3+2]=x*.40*weight+Math.sign(x)*sleeve*.12;tw[n*3+1]=.025*weight*Math.sin(x*7)-sleeve*.035;ripple[n*3+2]=.10*weight*(.4+.6*edge)*Math.sin(x*12-y*7)+sleeve*.08*Math.sin(row*7+Math.sign(x));ripple[n*3+1]=.025*weight*edge*Math.cos(x*7-y*4);}
      geo.morphAttributes.position=[flex,tw,ripple].map(a=>new T.BufferAttribute(a,3));geo.morphTargetsRelative=true;
      // Match the lighting normals to each deformation, rather than lighting a flat plane.
      const normal=geo.attributes.normal;geo.morphAttributes.normal=[flex,tw,ripple].map(delta=>{const tmp=new T.BufferGeometry();const pos=base.array.slice();for(let j=0;j<pos.length;j++)pos[j]+=delta[j];tmp.setAttribute('position',new T.BufferAttribute(pos,3));tmp.setIndex(geo.index);tmp.computeVertexNormals();const diff=tmp.attributes.normal.array.slice();for(let j=0;j<diff.length;j++)diff[j]-=normal.array[j];tmp.dispose();return new T.BufferAttribute(diff,3);});
      const cloth=new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0x35312c,emissiveIntensity:.65,transparent:true,alphaTest:.045,depthWrite:true,roughness:[.6,.89,.83,.88,.79,.78,.92,.75,.73,.85][i],metalness:0,side:T.DoubleSide}));cloth.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tex,alphaTest:.18,side:T.DoubleSide});cloth.position.z=sign*.018;if(sign<0)cloth.rotation.y=Math.PI;cloth.userData.fabricPart=regions.length===3?['left sleeve','body','right sleeve'][regionIndex]:'body';group.add(cloth);
      }
    }return group;
  }
  for(const [i,p] of CATALOGUE.entries()){const model=photoCloth(p,i);slots[i].display.add(model);slots[i].body=model.getObjectByProperty('isMesh',true);if(p.id==='zion')featured.add(photoCloth(p,i));}
  const spill=new T.PointLight(0xffd7a2,0,4.5,2);room.add(spill);const key=new T.SpotLight(0xffe1b4,0,7,.55,.8,1.35);room.add(key,key.target);key.castShadow=true;key.shadow.mapSize.set(512,512);key.shadow.camera.near=.1;key.shadow.camera.far=7;key.shadow.bias=-.0002;key.shadow.normalBias=.018;
  let pickedAt=0,turnX=0,turnY=0,turnZ=0,lastTilt=0;
  let photoMode=false, selectedMix=0, activeId=null,inspectionMesh=null,lag=0,vel=0,twist=0,twistV=0,lastRail=0,lastRot=0,t=0,last=0;
  let W=0,H=0;const look=vec(0,1.9,0),eye=vec(),aim=vec(),projected=vec(),top=vec(),bottom=vec();
  cam.position.set(1.3,2.25,6.6);
  function frame(now){
    const dt=Math.min(.045,Math.max(.001,(now-last)/1000||.016));last=now;t+=dt;
    const w=canvas.clientWidth,h=canvas.clientHeight,mobile=w<=700;
    if(w!==W||h!==H){W=w;H=h;renderer.setSize(w,h,false);cam.aspect=studioCam.aspect=w/h;cam.updateProjectionMatrix();studioCam.updateProjectionMatrix();}
    const {selected,wall,reduced}=state,blend=reduced?1:1-Math.exp(-7*dt);
    const id=selected?.id||null;
    if(activeId!==id){inspector.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();o.customDepthMaterial?.dispose();}});inspector.clear();turnX=turnY=turnZ=0;lastTilt=state.tilt;inspectionMesh=null;selectedMix=0;activeId=id;lag=vel=twist=twistV=0;lastRot=state.rotation;lastRail=state.rail;photoMode=photoIDs.has(id);pickedAt=t;}
    if(selected && !inspectionMesh && (photoMode||prototypes.has(id))){const clone=photoMode?photoCloth(selected,CATALOGUE.indexOf(selected)):prototypes.get(id).clone(true);inspector.add(clone);inspectionMesh=clone.getObjectByProperty('isMesh',true);clone.traverse(o=>{if(o.isMesh)o.castShadow=true;});}
    const change=selected?(state.rotation-lastRot)+(state.tilt-lastTilt)*.65:(state.rail-lastRail)*.35;lastTilt=state.tilt;
    vel+=T.MathUtils.clamp(change,-1,1)*9;twistV+=T.MathUtils.clamp(change,-1,1)*6;
    vel+=(-35*lag-6.5*vel)*dt;lag+=vel*dt;
    twistV+=(-52*twist-7*twistV)*dt;twist+=twistV*dt;
    if(reduced)lag=vel=twist=twistV=0;
    lastRot=state.rotation;lastRail=state.rail;
    function cloth(body,i,picked=false){
      if(!body?.morphTargetInfluences?.length)return;
      const age=t-pickedAt;const envelope=reduced?0:Math.pow(Math.max(0,1-age/1.1),2);const pickup=picked?Math.sin(age*12)*envelope*.63:0;const idle=pickup;
      body.morphTargetInfluences[0]=T.MathUtils.clamp(((picked?-lag:lag*.07)+idle)*stiffness[i],-1,1);
      body.morphTargetInfluences[1]=T.MathUtils.clamp(((picked?twist:twist*.08)+idle*.6)*stiffness[i],-1,1);body.morphTargetInfluences[2]=reduced?0:T.MathUtils.clamp((picked?(Math.sin(age*12-1.1)*envelope*.48+lag*.7+twist*.3):0)*stiffness[i],-1,1);if(body.material?.emissiveMap)body.material.emissiveIntensity=picked?.5:.48;
    }
    inspector.visible=!!selected&&state.mode==='model';selectionShadow.visible=inspector.visible;
    if(selected){
      const i=CATALOGUE.indexOf(selected),slot=slots[i],g=walls[selected.wall];selectedMix=T.MathUtils.lerp(selectedMix,1,reduced?1:1-Math.exp(-4.7*dt));
      const local=vec(slot.anchor.position.x,3-slot.h/2,.45+.55*selectedMix);g.localToWorld(local);inspector.position.copy(local);selectionShadow.position.set(local.x,.372,local.z);
      const age=t-pickedAt,decay=reduced?0:Math.pow(Math.max(0,1-age/1.15),2),orbit=age*10;const targetX=reduced?0:(state.tilt*.75+Math.sin(orbit)*decay*.20),targetY=reduced?0:(Math.sin(state.rotation)*.48+Math.sin(orbit+.8)*decay*.33),targetZ=reduced?0:(-Math.sin(orbit-1)*decay*.10+lag*.09);const smooth=reduced?1:1-Math.exp(-11*dt);turnX=T.MathUtils.lerp(turnX,targetX,smooth);turnY=T.MathUtils.lerp(turnY,targetY,smooth);turnZ=T.MathUtils.lerp(turnZ,targetZ,smooth);inspector.position.y+=selectedMix*.09+Math.sin(age*10)*decay*.035;inspector.rotation.set(turnX,g.rotation.y+turnY,turnZ,'YXZ');
      key.position.copy(local).add(vec(Math.sin(g.rotation.y)*1.15,2.15,Math.cos(g.rotation.y)*1.15));key.target.position.copy(local);key.intensity=(8+Math.abs(turnY)*1.1)*selectedMix;spill.position.copy(local).add(vec(0,-.35,.2));spill.color.set(selected.color);spill.intensity=2.3*selectedMix;
      inspector.traverse(o=>{if(o.isMesh)cloth(o,i,true);});
    }
    if(!selected){key.intensity=0;spill.intensity=0;if(wall>=0){const nearest=slots[wall*5+Math.round(T.MathUtils.clamp((state.rail+4.24)/2.12,0,4))];nearest.display.getWorldPosition(projected);spill.position.copy(projected).add(vec(0,-.25,.25));spill.color.set(CATALOGUE[nearest.i].color);spill.intensity=.85;}}
    pedestal.visible=wall<0;labels.forEach((sign,i)=>sign.visible=wall!==i);
    if(wall<0){
      eye.set(mobile?1.62:1.9,2.25,mobile?1.35+Math.max(6.2,2.81/(.688*cam.aspect)):6.42);
      aim.set(mobile?1.62:1.62-(w/h)*.57,mobile?1.18:1.98,1.35);
    }else{
      const group=walls[wall],distance=mobile?5.7:Math.max(5.5,Math.min(7.7,10/(w/h)));
      const selection=selected?selectedMix:0;
      const chosen=selected?slots[CATALOGUE.indexOf(selected)]:null;const centerY=chosen?3-chosen.h/2+.09:1.88;const fit=chosen?Math.max(distance,chosen.h/(2*Math.tan(T.MathUtils.degToRad(cam.fov/2))*(mobile?.49:.62))+.72):distance;eye.set(state.rail,1.96,T.MathUtils.lerp(distance,fit,selection));aim.set(state.rail,T.MathUtils.lerp(1.88,centerY,selection),.38);
      group.localToWorld(eye);group.localToWorld(aim);
    }
    cam.position.lerp(eye,blend);look.lerp(aim,blend);cam.lookAt(look);cam.updateMatrixWorld();
    for(const slot of slots){
      const i=slot.i;slot.display.traverse(o=>{if(o.isMesh)cloth(o,i);});slot.display.visible=!(selected&&selected.id===CATALOGUE[i].id&&inspectionMesh&&state.mode==='model');
      const focused=wall===CATALOGUE[i].wall&&Math.abs(state.rail-slot.anchor.position.x)<1.06;
      slot.halo.material.color.set(CATALOGUE[i].accent);slot.halo.material.opacity=T.MathUtils.lerp(slot.halo.material.opacity,focused?.43:0,blend);spots[i].classList.toggle('focused',focused&&!selected);
      slot.anchor.rotation.z=reduced?0:(wall===CATALOGUE[i].wall?lag*.045:0);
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
