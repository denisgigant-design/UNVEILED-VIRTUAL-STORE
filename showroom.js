import * as T from './three.module.min.js';
const heights=[2.22,2.18,2.19,2.16,3.15,1.88,2.13,2.05,3.12,2.2];
const ratios=[931/1283,309/420,304/418,310/416,224/491,331/401,313/415,260/401,191/478,313/442];
const stiffness=[.9,.65,.44,.74,.98,1.12,.87,.52,.79,1.02];
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp;
const railX=i=>-3.38+(i%5)*1.80, garmentTop=1.87;
function mesh(g,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;}
function tube(g,points,r,mat){return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>vec(...p))),24,r,8,false),mat);}
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64);v.addColorStop(0,'rgba(255,255,255,.9)');v.addColorStop(.4,'rgba(255,255,255,.35)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);}
export function createShowroom(canvas,state,spots,onFailure){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 const room=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4.5,-4.5,.1,80);cam.position.z=14;
 room.background=new T.Color(0x26190f);
 const textures=new T.TextureLoader();
 const back=textures.load('./maison-room.webp');back.colorSpace=T.SRGBColorSpace;back.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 mesh(room,new T.PlaneGeometry(16,9),new T.MeshBasicMaterial({map:back,toneMapped:false}),0,0,-1);
 room.add(new T.HemisphereLight(0xffeddb,0x665145,1.2));
 const fill=new T.DirectionalLight(0xffe6c6,1.35);fill.position.set(-2,5,6);room.add(fill);
 const rim=new T.DirectionalLight(0xffce88,.55);rim.position.set(4,4,1);room.add(rim);
 const groups=[new T.Group(),new T.Group()];groups.forEach(g=>room.add(g));
 const soft=glowTexture(),metal=new T.MeshStandardMaterial({color:0xc9a16c,metalness:.65,roughness:.36}),wood=new T.MeshStandardMaterial({color:0x35251c,roughness:.72}),failed=new Set();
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

 const slots=CATALOGUE.map((p,i)=>{
  const g=groups[p.wall],x=railX(i),h=heights[i],width=h*ratios[i],y=garmentTop-h/2;
  const support=new T.Group();support.position.set(x,garmentTop,-.05);g.add(support);
  tube(support,[[0,-.015,0],[0,.21,0],[-.045,.30,0],[-.035,.39,0],[.035,.415,0],[.075,.37,0],[.075,.30,0]],.018,metal);
  if(p.kind==='cargo')mesh(support,new T.BoxGeometry(width*.77,.055,.045),wood,0,-.035,0);
  else tube(support,[[-width*.35,-.18,0],[-width*.18,-.075,0],[0,0,0],[width*.18,-.075,0],[width*.35,-.18,0]],.028,wood);
  const display=photoCloth(p,i);display.position.set(x,y,.10);g.add(display);
  const shadow=mesh(g,new T.PlaneGeometry(width*1.04,h*1.02),new T.MeshBasicMaterial({map:fabricTextures.get(p.id),color:0x000000,transparent:true,opacity:.18,alphaTest:.025,depthWrite:false,toneMapped:false}),x+.075,y-.055,-.48);shadow.renderOrder=1;
  mesh(g,new T.PlaneGeometry(width*1.3,.24),new T.MeshBasicMaterial({map:soft,color:0x24150c,transparent:true,opacity:.42,depthWrite:false,toneMapped:false}),x,-2.12,-.45);
  const halo=mesh(g,new T.PlaneGeometry(2.4,3.6),new T.MeshBasicMaterial({map:soft,color:p.accent,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),x,.45,-.65);
  display.traverse(o=>{if(o.isMesh)o.renderOrder=3;});
  return {i,p,x,y,h,width,display,shadow,halo};
 });
 const inspector=new T.Group();room.add(inspector);
 const key=new T.SpotLight(0xffebcc,0,10,.48,.8,1.25);room.add(key,key.target);
 const spill=mesh(room,new T.PlaneGeometry(3.2,2.9),new T.MeshBasicMaterial({map:soft,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),0,0,-.4);
 let t=0,last=0,activeId=null,pickedAt=0,mix=0,turnX=0,turnY=0,turnZ=0,lag=0,vel=0,twist=0,twistV=0,lastRot=0,lastTilt=0,lastRail=0,inspected=null,W=0,H=0,viewH=9,viewX=0;
 function frame(now){
  const dt=Math.min(.045,Math.max(.001,(now-last)/1000||.016));last=now;t+=dt;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const aspect=w/h,portrait=aspect<.9,{selected,wall,reduced}=state,blend=reduced?1:1-Math.exp(-7*dt);
  if(w!==W||h!==H){W=w;H=h;renderer.setSize(w,h,false);}
  const id=selected?.id||null;
  if(id!==activeId){inspector.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();o.customDepthMaterial?.dispose();}});inspector.clear();activeId=id;pickedAt=t;mix=0;turnX=turnY=turnZ=lag=vel=twist=twistV=0;lastRot=state.rotation;lastTilt=state.tilt;lastRail=state.rail;inspected=null;if(selected){inspected=photoCloth(selected,CATALOGUE.indexOf(selected));inspector.add(inspected);inspected.traverse(o=>{if(o.isMesh)o.renderOrder=4;});}}
  const change=selected?(state.rotation-lastRot)+(state.tilt-lastTilt)*.65:(state.rail-lastRail)*.35;lastRot=state.rotation;lastTilt=state.tilt;lastRail=state.rail;
  vel+=clamp(change,-1,1)*9;twistV+=clamp(change,-1,1)*6;vel+=(-35*lag-7.5*vel)*dt;lag+=vel*dt;twistV+=(-52*twist-9*twistV)*dt;twist+=twistV*dt;if(reduced)lag=vel=twist=twistV=0;
  const age=t-pickedAt,env=reduced?0:Math.pow(Math.max(0,1-age/1.1),2);
  function deform(g,i,picked){g.traverse(o=>{if(!o.isMesh||!o.morphTargetInfluences)return;const a=picked?Math.sin(age*12)*env*.63:0,k=stiffness[i];o.morphTargetInfluences[0]=clamp(((picked?-lag:lag*.07)+a)*k,-1,1);o.morphTargetInfluences[1]=clamp(((picked?twist:twist*.08)+a*.6)*k,-1,1);o.morphTargetInfluences[2]=picked&&!reduced?clamp((Math.sin(age*12-1.1)*env*.48+lag*.7+twist*.3)*k,-1,1):0;});}
  groups.forEach((g,i)=>g.visible=wall===i);
  const chosen=selected?slots[CATALOGUE.indexOf(selected)]:null;
  const maxH=Math.min(9,16/aspect),targetH=portrait?maxH:Math.min(maxH,8.35);viewH=Math.min(maxH,lerp(viewH,targetH,blend));const viewW=viewH*aspect;
  const focusX=wall<0?0:railX(0)+(state.rail+4.24)/2.12*1.8,boundX=Math.max(0,(16-viewW)/2);viewX=clamp(lerp(viewX,clamp(focusX,-boundX,boundX),blend),-boundX,boundX);
  cam.left=-viewW/2;cam.right=viewW/2;cam.top=viewH/2;cam.bottom=-viewH/2;cam.position.set(viewX,0,14);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  inspector.visible=!!chosen&&state.mode==='model';
  if(chosen){
   mix=lerp(mix,1,reduced?1:1-Math.exp(-6*dt));const wiggle=age*10;turnX=lerp(turnX,reduced?0:state.tilt*.75+Math.sin(wiggle)*env*.20,blend);turnY=lerp(turnY,reduced?0:Math.sin(state.rotation)*.48+Math.sin(wiggle+.8)*env*.33,blend);turnZ=lerp(turnZ,reduced?0:-Math.sin(wiggle-1)*env*.10+lag*.09,blend);inspector.rotation.set(turnX,turnY,turnZ,'YXZ');
   const a=document.querySelector('.detail-top')?.getBoundingClientRect(),b=document.getElementById('detailBottom')?.getBoundingClientRect();
   const upper=Math.max(0,a?.bottom||h*.19)+12,lower=Math.min(h,b?.top||h*.78)-40,available=Math.max(h*.18,lower-upper),targetY=(.5-(upper+lower)/(2*h))*viewH;
   const scale=Math.min(1.09,available/h*viewH/chosen.h*.93,viewW/chosen.width*.78);inspector.scale.setScalar(lerp(1,Math.max(.34,scale),mix));inspector.position.set(chosen.x+Math.min(.06,viewW*.012)*mix,lerp(chosen.y,targetY,mix)+Math.sin(wiggle)*env*.04,.10+.55*mix);
   key.position.copy(inspector.position).add(vec(0,2.8,2.2));key.target.position.copy(inspector.position);key.intensity=7*mix;spill.position.set(inspector.position.x,inspector.position.y,-.35);spill.material.color.set(selected.accent);spill.material.opacity=.13*mix;deform(inspected,chosen.i,true);
  }else{key.intensity=0;spill.material.opacity=0;}
  for(const slot of slots){const on=wall===slot.p.wall,picked=chosen===slot&&inspector.visible;slot.display.visible=!picked;slot.shadow.visible=!picked;deform(slot.display,slot.i,false);const focused=on&&Math.abs(state.rail-((slot.i%5-2)*2.12))<1.06;slot.halo.material.opacity=lerp(slot.halo.material.opacity,focused&&!chosen?.19:0,blend);const b=spots[slot.i];b.classList.toggle('focused',focused&&!chosen);if(!on)continue;const px=(slot.x-viewX)/viewW*w+w/2,py=h/2-slot.y/viewH*h,ph=slot.h/viewH*h,pw=slot.width/viewW*w;b.style.left=px+'px';b.style.top=py+'px';b.style.width=Math.max(30,pw)+'px';b.style.height=ph+'px';b.style.visibility=px>-pw/2&&px<w+pw/2?'visible':'hidden';}
  renderer.render(room,cam);
 }
 renderer.setAnimationLoop(frame);return {failed};
}
