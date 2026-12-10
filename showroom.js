import * as T from './three.module.min.js';

const {clamp, lerp, smoothstep} = T.MathUtils;
const profiles = {
  // Height on the rail, free-sleeve length, cloth flexibility, damping, cut.
  veil:     [2.48, .98, .58, 8.5, 'sleeves'],
  exodus:   [2.12, .98, .72, 8.0, 'sleeves'],
  zion:     [2.32, .98, .78, 7.8, 'sleeves'],
  genesis:  [2.37, .98, .65, 8.5, 'sleeves'],
  ascend:   [3.30, .65, .49, 9.0, 'sleeves'],
  light:    [1.95, .41, 1.22, 6.7, 'sleeves'],
  eden:     [2.20, .98, .81, 8.1, 'sleeves'],
  remnant:  [1.86, 0, .56, 8.8, 'body'],
  pilgrim:  [3.07, 0, .92, 7.4, 'legs'],
  covenant: [2.24, .98, .95, 7.4, 'sleeves']
};
const GARMENT_SCALE=.85;
const ratio = {veil:931/1283, exodus:1108/1291, zion:1156/1303, genesis:1083/1358, ascend:874/1400, light:1093/1284, eden:1128/1270, remnant:904/1400, pilgrim:578/1400, covenant:1048/1393};
const spacing = 1.60;
// Upper silhouette sampled from the alpha channel of each studio cutout.
const shoulders={
  veil:[0.14,0.123,0.093,0.07,0.067,0.07,0.093,0.123,0.141],
  exodus:[0.173,0.146,0.117,0.067,0.068,0.067,0.121,0.149,0.176],
  zion:[0.182,0.156,0.116,0.067,0.067,0.067,0.121,0.16,0.191],
  genesis:[0.332,0.195,0.126,0.086,0.066,0.087,0.127,0.2,0.33],
  ascend:[0.145,0.127,0.101,0.068,0.066,0.068,0.101,0.128,0.146],
  light:[0.125,0.101,0.07,0.077,0.081,0.077,0.068,0.102,0.127],
  eden:[0.137,0.112,0.077,0.08,0.088,0.079,0.075,0.111,0.135],
  remnant:[0.089,0.068,0.074,0.081,0.085,0.083,0.076,0.066,0.088],
  pilgrim:[0.073,0.076,0.079,0.082,0.084,0.082,0.081,0.078,0.074],
  covenant:[0.193,0.176,0.13,0.066,0.066,0.066,0.132,0.176,0.195]
};

// Adjacent panels share their seam vertices and the same deformation at each seam.
function makeFabric(id, texture) {
  const [originalHeight, cuff, , , cut] = profiles[id], height=originalHeight*GARMENT_SCALE, width = height * ratio[id];
  const group = new T.Group();
  const columns = cut === 'sleeves' ? 3 : cut === 'legs' ? 2 : 1;
  const material = new T.MeshStandardMaterial({
    map:texture, transparent:true, alphaTest:.085, roughness:.94, metalness:0,
    emissiveMap:texture, emissive:0x393735, emissiveIntensity:.45, side:T.DoubleSide
  });
  for (let panel=0; panel<columns; panel++) {
    const geo = new T.PlaneGeometry(1,1,columns===1?32:16,42);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    const swing = new Float32Array(pos.count*3), fold = new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++) {
      const row=1-uv.getY(i);
      const seam=lerp(.60,.54,smoothstep(row,.13,.55));
      const bounds=cut==='sleeves'?[-1,-seam,seam,1]:cut==='legs'?[-1,0,1]:[-1,1];
      const x=lerp(bounds[panel],bounds[panel+1],uv.getX(i)), edge=Math.abs(x);
      uv.setX(i,(x+1)*.5);
      const free=smoothstep(row,.09,.96), sleeve=cut==='sleeves'
        ? smoothstep(edge,seam,1)*smoothstep(row,.08,cuff)* (1-smoothstep(row,cuff+.03,cuff+.15)) : 0;
      const leg=cut==='legs'?Math.sign(x)*smoothstep(row,.33,.98):0;
      const depth=width*(.100*(1-x*x)-.068*edge**4)*Math.sin(Math.PI*row);
      pos.setXYZ(i,x*width*.5,(.5-row)*height,depth);
      swing[i*3]=height*(.085*free*free+.038*sleeve+.018*leg);
      swing[i*3+1]=height*(.014*sleeve*edge+.010*free*edge);
      swing[i*3+2]=height*(.060*free*x+.095*sleeve*Math.sign(x)+.040*leg);
      fold[i*3]=height*(.018*sleeve*Math.sign(x)+.02*leg);
      fold[i*3+1]=height*.012*free*Math.cos(x*5);
      fold[i*3+2]=height*(.035*free*Math.sin(6*x-row*4)+.065*sleeve*Math.sin(row*5)+.03*leg);
    }
    geo.computeVertexNormals();
    geo.morphAttributes.position=[swing,fold].map(a=>new T.BufferAttribute(a,3));
    geo.morphTargetsRelative=true;
    geo.morphAttributes.normal=[swing,fold].map(delta=>{
      const bent=geo.clone(), p=bent.attributes.position;
      for(let j=0;j<p.array.length;j++)p.array[j]+=delta[j];
      bent.computeVertexNormals();
      const normal=bent.attributes.normal.array.slice();
      for(let j=0;j<normal.length;j++)normal[j]-=geo.attributes.normal.array[j];
      bent.dispose();return new T.BufferAttribute(normal,3);
    });
    const piece=new T.Mesh(geo,material);
    piece.castShadow=true;
    piece.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:texture,alphaTest:.16,side:T.DoubleSide});
    group.add(piece);
  }
  return group;
}
export function createShowroom(canvas,state,spots,onError) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,2.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
  const world=new T.Scene(),camera=new T.OrthographicCamera(-4,4,2.4,-2.4,.1,40);
  world.add(new T.HemisphereLight(0xfff4e3,0x948780,1.36));
  const key=new T.DirectionalLight(0xffe6c6,1.52);key.castShadow=true;world.add(key,key.target);
  key.shadow.mapSize.set(1024,1024);key.shadow.radius=5;key.shadow.blurSamples=10;Object.assign(key.shadow.camera,{left:-7,right:7,top:4.8,bottom:-4.8,near:.1,far:25});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00022;key.shadow.normalBias=.012;
  const wallZ=-.85,groundY=-2.13,barY=1.35,pivotY=barY-.196;
  const receiver=new T.ShadowMaterial({opacity:.48,depthWrite:false});
  const wall=new T.Mesh(new T.PlaneGeometry(46,14),receiver);
  wall.position.set(6,groundY+7,wallZ);wall.receiveShadow=true;world.add(wall);
  const floor=new T.Mesh(new T.PlaneGeometry(46,20),receiver);
  floor.rotation.x=-Math.PI*.5;floor.position.set(6,groundY,wallZ+10);floor.receiveShadow=true;world.add(floor);
  const chrome=new T.MeshStandardMaterial({color:0xb28b60,metalness:.78,roughness:.28});
  const hangerMaterial=new T.MeshStandardMaterial({color:0x373234,roughness:.64});
  const length=(CATALOGUE.length-1)*spacing;
  const rail=new T.Mesh(new T.CylinderGeometry(.052,.052,length+1.5,32),chrome);
  rail.position.set(length/2,barY,-.12);rail.rotation.z=Math.PI/2;rail.castShadow=true;world.add(rail);
  function tube(points,r,material){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const mesh=new T.Mesh(new T.TubeGeometry(path,18,r,8),material);mesh.castShadow=true;return mesh;
  }
  const railMounts=[];
  for(const x of [-.70,length*.50,length+.70]){
    const mount=tube([[x,barY,-.12],[x,barY+.015,-.27],[x,barY+.06,wallZ]],.024,chrome);world.add(mount);railMounts.push(mount);
  }
  const slots=[],failed=new Set(),loader=new T.TextureLoader();let dirty=true;
  CATALOGUE.forEach((p,index)=>{
    const tex=loader.load('./maison-'+p.id+'.webp?v=rooms1',()=>{dirty=true;},undefined,()=>{failed.add(p.id);onError(p.id);});
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());
    const height=profiles[p.id][0]*GARMENT_SCALE,width=height*ratio[p.id],root=new T.Group(),support=new T.Group();
    root.position.set(index*spacing,pivotY,-.12);
    support.add(tube([[0,-.17,0],[0,.09,0],[-.045,.16,0],[-.02,.216,0],[.039,.216,0],[.062,.17,0]],.013,chrome));
    if(p.id==='pilgrim') {
      const clip=new T.Mesh(new T.BoxGeometry(width*.70,.04,.05),hangerMaterial);clip.position.y=-.018;clip.castShadow=true;support.add(clip);
    }else{
      const positions=[-.25,-.19,-.13,-.07,0,.07,.13,.19,.25];
      support.add(tube(positions.map((x,j)=>[x*width,-height*shoulders[p.id][j],0]),.020,hangerMaterial));
    }
    const garment=new T.Group(),fabric=makeFabric(p.id,tex);
    fabric.position.set(0,-height/2,.055);garment.add(fabric);root.add(support,garment);world.add(root);
    slots.push({index,p,root,support,garment,fabric,height,width,pull:0});
  });
  // Brief outer halo derived from the animated garment's actual alpha silhouette.
  const maskScene=new T.Scene(),outlineScene=new T.Scene();
  const maskTarget=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
  const outlineCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const outlineMaterial=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{mask:{value:maskTarget.texture},pixel:{value:new T.Vector2(1,1)},tint:{value:new T.Color()},amount:{value:0},trace:{value:0},origin:{value:new T.Vector2(.5,.5)}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`uniform sampler2D mask;uniform vec2 pixel;uniform vec3 tint;uniform float amount;uniform float trace;uniform vec2 origin;varying vec2 vUv;
    void main(){float inside=texture2D(mask,vUv).a;float edge=0.;float halo=0.;
      for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a))*pixel;edge=max(edge,texture2D(mask,vUv+d*2.0).a);halo=max(halo,texture2D(mask,vUv+d*4.5).a);}
      float alpha=max(edge-inside,0.)*.92+max(halo-edge,0.)*.32;
      vec2 p=(vUv-origin)/pixel;float angle=fract(atan(p.x,p.y)/6.2831853+1.0);
      float drawn=trace>=.999?1.:1.-smoothstep(trace-.025,trace,angle);
      float delta=(angle-trace)/.019;float tip=trace<.999?exp(-delta*delta)*.35:0.;
      gl_FragColor=vec4(mix(tint,vec3(1.),tip),alpha*amount*drawn);
    }`});
  const outlineQuad=new T.Mesh(new T.PlaneGeometry(2,2),outlineMaterial);outlineQuad.frustumCulled=false;outlineScene.add(outlineQuad);
  let maskId=null,maskParts=[];
  function prepareMask(slot){
    if(maskId===slot.p.id)return;
    for(const m of maskParts){maskScene.remove(m);m.material.dispose();}
    maskParts=slot.fabric.children.map(source=>{const m=new T.Mesh(source.geometry,new T.MeshBasicMaterial({map:source.material.map,alphaTest:.085,side:T.DoubleSide}));m.matrixAutoUpdate=false;m.frustumCulled=false;maskScene.add(m);return m;});maskId=slot.p.id;
  }
  // CSS chooses the 4K source before WebGL loads; camera never changes the room.
  const roomMedia=matchMedia('(max-width: 760px) and (orientation: portrait)');
  roomMedia.addEventListener?.('change',()=>{dirty=true;});
  let last=0,center=state.rail,zoom=0,aimY=0,lastId=null,oldRail=state.rail,oldRot=0,oldTilt=0,lastPulse=0,clickAt=-1e6,pulseId=null,outlineAt=-1e6,outlineId=null;
  let sway=0,velocity=0,fold=0,foldV=0,W=0,H=0,previous='';
  function ease(current,target,blend){const value=lerp(current,target,blend);return Math.abs(value-target)<.0008?target:value;}
  const projected=new T.Vector3();
  function frame(now){
    const w=canvas.clientWidth,h=canvas.clientHeight,picked=state.selected;
    if(!w||!h||!state.inView||state.contextLost||document.hidden){last=0;dirty=true;return;}
    const dt=Math.min(.04,(now-last)/1000||.016);last=now;
    const blend=state.reduced?1:1-Math.exp(-7.3*dt);
    const aspect=w/h,baseH=Math.max(4.65,2.85/aspect);
    const focus=picked||CATALOGUE[Math.round(state.rail)],prof=profiles[focus.id];
    const focusHeight=prof[0]*GARMENT_SCALE;
    const targetH=picked?Math.max(focusHeight*1.50,focusHeight*ratio[focus.id]*1.24/aspect):baseH;
    const targetY=picked?pivotY-focusHeight*.5+.10:.25;
    center=ease(center,state.rail,blend);zoom=zoom?ease(zoom,targetH,blend):baseH;aimY=ease(aimY,targetY,blend);
    if(lastId!==picked?.id){lastId=picked?.id;}
    if(lastPulse!==state.pulse){lastPulse=state.pulse;clickAt=now;pulseId=state.pulseId||focus.id;if(state.pulseKind==='select'){outlineAt=now;outlineId=pulseId;}else if(state.pulseKind==='close'){outlineAt=-1e6;outlineId=null;}velocity=state.pulseKind==='bag'?4.2:state.pulseKind==='size'?2.9:4.7;foldV=-2.2;}
    const age=(now-clickAt)/1000,wiggle=state.reduced||age>2.2?0:Math.sin(age*11)*Math.exp(-age*1.65);
    const edgeAge=(now-outlineAt)/1000,trace=state.reduced?1:clamp(edgeAge/.75,0,1);
    const outlinePower=outlineId&&picked?.id===outlineId&&edgeAge<3.45?clamp((3.45-edgeAge)/.70,0,1):0;
    const impulse=picked?(state.rotation-oldRot)*8+(state.tilt-oldTilt)*4:(state.rail-oldRail)*1.5;
    oldRot=state.rotation;oldTilt=state.tilt;oldRail=state.rail;
    velocity+=clamp(impulse,-3,3)+(-43*sway-5.3*velocity)*dt;sway+=velocity*dt;
    foldV+=(-65*fold-5.2*foldV+20*sway)*dt;fold+=foldV*dt;
    if(state.reduced||Math.abs(velocity)+Math.abs(sway)+Math.abs(fold)+Math.abs(foldV)<.002)sway=velocity=fold=foldV=0;
    for(const s of slots)s.pull=ease(s.pull,s.p===picked?1:0,blend);
    const sig=[w,h,center,zoom,aimY,sway,fold,wiggle,state.rotation,state.tilt,outlinePower,trace,focus.id,...slots.map(s=>s.pull),...slots.map(s=>s.front||0),...slots.map(s=>s.root.rotation.y)].join('|');
    if(!dirty&&previous===sig)return;dirty=false;previous=sig;
    if(w!==W||h!==H){renderer.setPixelRatio(Math.min(devicePixelRatio,2.5,Math.sqrt(3200000/(w*h))));renderer.setSize(w,h,false);maskTarget.setSize(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));outlineMaterial.uniforms.pixel.value.set(1/w,1/h);W=w;H=h;}
    const cx=center*spacing,vw=zoom*aspect;
    camera.left=-vw/2;camera.right=vw/2;camera.top=zoom/2;camera.bottom=-zoom/2;
    camera.position.set(cx,aimY+.38,12);camera.lookAt(cx,aimY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    key.target.position.set(cx,0,0);key.position.set(cx-2.7,3.8,7.8);
    // The full-resolution architecture is independent from the garment camera.
    // Move only the invisible shadow receiver to the fixed photographic floor seam.
    const roomH=canvas.closest('#showroom').clientHeight;
    const forced=document.documentElement.dataset.view;
    const portrait=forced==='mobile'||(forced!=='desktop'&&roomMedia.matches);
    const photoH=portrait?Math.max(roomH,w/(9/16)):roomH;
    const seamFraction=Math.min(.99,((roomH-photoH)*.5+photoH*.75)/h);
    const desiredY=1-2*seamFraction;
    const rayPoint=new T.Vector3(0,desiredY,0).unproject(camera);
    const rayDir=new T.Vector3();camera.getWorldDirection(rayDir);
    const wallPoint=rayPoint.clone().addScaledVector(rayDir,(wallZ-rayPoint.z)/rayDir.z);
    const receiverY=Math.min(pivotY-3.30*GARMENT_SCALE-.12,wallPoint.y);
    floor.position.y=receiverY;
    wall.position.y=receiverY+7;
    rail.visible=!picked;railMounts.forEach(m=>m.visible=!picked);
    for(const s of slots){
      const offset=s.index-center, active=s.p===focus;
      s.root.visible=!picked||s.p===picked;
      s.support.visible=!picked;
      const front=active?1:0;
      s.front=ease(s.front||0,front,blend);
      const direction=offset<0?-1:1;
      const angle=direction*(Math.PI/9)*(1-s.front);
      s.root.rotation.y=ease(s.root.rotation.y,angle,blend);
      const reacting=s.p.id===pulseId?1:0;
      s.garment.rotation.y=-s.root.rotation.y*s.front+wiggle*.24*reacting;
      s.garment.rotation.z=wiggle*.085*reacting;
      s.root.position.z=-.12;
      s.garment.position.set(wiggle*.045*reacting,.025*sway*reacting+.035*Math.abs(wiggle)*reacting,-.06*Math.min(4,Math.abs(offset))+.14*s.front+.44*s.pull);
      s.support.position.z=0;
      for(const m of s.fabric.children){m.renderOrder=active?20:10-Math.round(Math.abs(offset));m.material.depthTest=true;}
      const strength=reacting?1.3:active?.20:.015;
      s.fabric.rotation.set(state.tilt*.16*s.pull,state.rotation*.21*s.pull,sway*.065*strength+wiggle*.065*reacting);
      for(const m of s.fabric.children){m.morphTargetInfluences[0]=clamp(sway*profiles[s.p.id][2]*strength,-.85,.85);m.morphTargetInfluences[1]=clamp((fold+sway*.22)*profiles[s.p.id][2]*strength,-.85,.85);}
      const pos=projected.set(s.index*spacing,pivotY-s.height/2,s.root.position.z+s.garment.position.z).project(camera);
      const px=(pos.x*.5+.5)*w,py=(.5-pos.y*.5)*h,pw=s.width*Math.cos(s.root.rotation.y)/vw*w,ph=s.height/zoom*h;
      const btn=spots[s.index];btn.style.left=px+'px';btn.style.top=py+'px';btn.style.width=Math.max(42,pw)+'px';btn.style.height=Math.max(44,ph)+'px';btn.style.zIndex=String(active?100:20-Math.round(Math.abs(offset)));
      btn.style.visibility=(!picked||s.p===picked)&&px+pw/2>0&&px-pw/2<w?'visible':'hidden';
    }
    const outlined=outlinePower>0?slots.find(s=>s.p.id===outlineId):null;
    if(outlined&&!failed.has(outlined.p.id)){
      world.updateMatrixWorld(true);prepareMask(outlined);
      outlined.fabric.children.forEach((source,i)=>{const m=maskParts[i];m.matrix.copy(source.matrixWorld);m.matrixWorldNeedsUpdate=true;m.morphTargetInfluences.splice(0,m.morphTargetInfluences.length,...source.morphTargetInfluences);});
      renderer.setRenderTarget(maskTarget);renderer.clear();renderer.render(maskScene,camera);renderer.setRenderTarget(null);
    }
    renderer.render(world,camera);
    if(outlined&&!failed.has(outlined.p.id)){
      outlineMaterial.uniforms.tint.value.set(outlined.p.accent);outlineMaterial.uniforms.amount.value=outlinePower;outlineMaterial.uniforms.trace.value=trace;
      projected.set(outlined.index*spacing,pivotY-outlined.height*.50,outlined.root.position.z+outlined.garment.position.z).project(camera);outlineMaterial.uniforms.origin.value.set(projected.x*.5+.5,projected.y*.5+.5);
      renderer.autoClear=false;renderer.render(outlineScene,outlineCamera);renderer.autoClear=true;
    }
  }
  renderer.setAnimationLoop(frame);return {failed};
}
