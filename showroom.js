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
const ratio = {veil:931/1283, exodus:1108/1291, zion:1156/1303, genesis:1083/1358, ascend:874/1400, light:1093/1284, eden:1128/1270, remnant:904/1400, pilgrim:578/1400, covenant:1048/1393};
const spacing = 2.30;

// Adjacent panels share their seam vertices and the same deformation at each seam.
function makeFabric(id, texture) {
  const [height, cuff, , , cut] = profiles[id], width = height * ratio[id];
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
      const depth=width*.024*(1-x*x)*Math.sin(Math.PI*row);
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
    piece.renderOrder=3;group.add(piece);
  }
  return group;
}
function softPatch() {
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);
  g.addColorStop(0,'white');g.addColorStop(.52,'rgba(255,255,255,.52)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
export function createShowroom(canvas,state,spots,onError) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  const world=new T.Scene(), camera=new T.OrthographicCamera(-4,4,2.4,-2.4,.1,30);
  world.add(new T.HemisphereLight(0xfffaf0,0xe3dbc9,1.36));
  const sun=new T.DirectionalLight(0xfff6df,1.05);sun.position.set(-3,4,7);world.add(sun);
  const loader=new T.TextureLoader(), metal=new T.MeshStandardMaterial({color:0xb69b77,roughness:.48,metalness:.27});
  const hangerWood=new T.MeshStandardMaterial({color:0x604c38,roughness:.68});
  const soft=softPatch(),slots=new Map(),failed=new Set();
  let dirty=true;
  const rack=new T.Mesh(new T.CylinderGeometry(.026,.026,26,16),metal);
  rack.rotation.z=Math.PI/2;world.add(rack);
  function tube(points,r,mat) {
    return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),20,r,8),mat);
  }
  function patch(w,h,map,color,opacity) {
    return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,color,transparent:true,opacity,depthWrite:false}));
  }
  function load(p,index) {
    if(slots.has(p.id))return slots.get(p.id);
    const shadowCanvas=document.createElement('canvas');
    shadowCanvas.width=192;shadowCanvas.height=256;
    const penumbra=new T.CanvasTexture(shadowCanvas);
    const tex=loader.load('./maison-'+p.id+'.webp?v=rooms1',loaded=>{
      const ctx=shadowCanvas.getContext('2d');
      ctx.filter='blur(3px)';ctx.drawImage(loaded.image,8,8,176,240);
      penumbra.needsUpdate=true;dirty=true;
    },undefined,()=>{failed.add(p.id);onError(p.id);});
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const height=profiles[p.id][0], width=height*ratio[p.id], root=new T.Group();
    const support=new T.Group();support.position.z=-.12;
    support.add(tube([[0,-.12,0],[0,.09,0],[-.045,.16,0],[-.02,.216,0],[.039,.216,0],[.062,.17,0]],.012,metal));
    if(p.id==='pilgrim') {
      const clip=new T.Mesh(new T.BoxGeometry(width*.70,.04,.05),hangerWood);clip.position.y=-.018;support.add(clip);
    }else support.add(tube([[-width*.29,-height*.23,0],[-width*.17,-height*.12,0],[0,-height*.038,0],[width*.17,-height*.12,0],[width*.29,-height*.23,0]],.023,hangerWood));
    const fabric=makeFabric(p.id,tex);fabric.position.y=-height/2;
    const shadow=patch(width*192/176,height*256/240,penumbra,0x241d19,.22);shadow.position.set(.085,-height/2-.055,-.30);
    const glow=patch(width*1.7,height*1.45,soft,0xfffcdd,.32);glow.position.set(0,-height*.5,-.4);
    const floor=patch(width*1.18,.13,soft,0x473b2c,.27);floor.position.z=-.35;
    root.add(support,glow,shadow,floor,fabric);world.add(root);
    const slot={root,support,fabric,shadow,glow,floor,index,height,width,p};slots.set(p.id,slot);return slot;
  }
  let last=0,center=0,oldWall=-2,oldId=null,sway=0,velocity=0,fold=0,foldVelocity=0,oldPull=0,oldTilt=0,oldRail=0,W=0,H=0,previousFrame='';
  function frame(now) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||state.wall<0||state.mode==='front'&&state.selected||state.contextLost){last=0;dirty=true;return;}
    const dt=Math.min(.033,(now-last)/1000||.016);last=now;
    const aspect=w/h, picked=state.selected, id=picked?.id, switched=oldWall!==state.wall;
    if(switched){CATALOGUE.forEach((p,i)=>{if(p.wall===state.wall)load(p,i);});oldWall=state.wall;center=state.rail*spacing;}
    if(w!==W||h!==H){renderer.setSize(w,h,false);W=w;H=h;}
    if(id!==oldId||switched){sway=fold=0;velocity=picked?6.5:0;foldVelocity=picked?-4:0;oldId=id;oldPull=state.rotation;oldTilt=state.tilt;oldRail=state.rail;}
    const prof=profiles[(picked||CATALOGUE[state.wall*5+Math.round(state.rail)]).id];
    const impulse=picked?(state.rotation-oldPull)*8+(state.tilt-oldTilt)*4:(state.rail-oldRail)*1.5;
    oldPull=state.rotation;oldTilt=state.tilt;oldRail=state.rail;
    velocity+=clamp(impulse,-3,3);velocity+=(-56*sway-prof[3]*velocity)*dt;sway+=velocity*dt;
    foldVelocity+=(-83*fold-8*foldVelocity+17*sway)*dt;fold+=foldVelocity*dt;
    if(state.reduced||Math.abs(sway)+Math.abs(velocity)+Math.abs(fold)+Math.abs(foldVelocity)<.002)sway=velocity=fold=foldVelocity=0;

    const viewH=picked?Math.max(prof[0]/.76,prof[0]*ratio[id]/(.83*aspect)):Math.max(4.85,2.65/aspect);
    const viewW=viewH*aspect,top=picked?prof[0]*.5+viewH*.048:viewH*.295;
    const margin=picked?0:Math.min(spacing,Math.max(0,(viewW-3)*.32));
    const target=clamp(state.rail*spacing,margin,4*spacing-margin);
    center=lerp(center,target,picked||switched||state.reduced?1:1-Math.exp(-9*dt));
    if(Math.abs(center-target)<.001)center=target;
    const signature=[W,H,state.wall,id,state.rail,state.rotation,state.tilt,state.reduced,center,sway,fold].join('|');
    if(!dirty&&signature===previousFrame)return;
    previousFrame=signature;dirty=false;
    camera.left=-viewW/2;camera.right=viewW/2;camera.top=viewH/2;camera.bottom=-viewH/2;
    camera.position.set(center,0,10);camera.updateProjectionMatrix();
    rack.position.set(center,top+.19,-.14);rack.visible=!picked;
    for(const s of slots.values()) {
      const {root,support,fabric,shadow,glow,floor,height,width,p,index}=s;
      root.visible=p.wall===state.wall&&(!picked||p===picked);
      if(!root.visible)continue;
      const x=(index%5)*spacing;root.position.set(x,top,0);
      support.visible=!picked;glow.material.opacity=picked?.32:Math.max(0,1-Math.abs(state.rail*spacing-x)/spacing)*.48;
      floor.position.y=picked?-height-.14:-viewH*.385-top;
      const flex=profiles[p.id][2], strength=picked?1:.40;
      fabric.rotation.set(state.reduced?0:state.tilt*.22,state.reduced?0:state.rotation*.27,sway*.068*strength);
      for(const mesh of fabric.children){mesh.morphTargetInfluences[0]=sway*flex*strength;mesh.morphTargetInfluences[1]=(fold+sway*.22)*flex*strength;}
      shadow.rotation.copy(fabric.rotation);shadow.material.opacity=picked?.15:.21;
      const btn=spots[index], px=(.5+(x-center)/viewW)*w;
      btn.style.left=px+'px';btn.style.top=(.5-(top-height/2)/viewH)*h+'px';
      btn.style.width=width/viewW*w+'px';btn.style.height=height/viewH*h+'px';
      btn.style.visibility=px+width/viewW*w/2>0&&px-width/viewW*w/2<w?'visible':'hidden';
    }
    renderer.render(world,camera);
  }
  renderer.setAnimationLoop(frame);return {failed};
}
