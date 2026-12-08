import {createShowroom} from './showroom.js?v=maison3';

const $=id=>document.getElementById(id);
const show=(id,visible)=>{$(id).hidden=!visible;};
const euro=n=>'€'+n;
const product=id=>CATALOGUE.find(p=>p.id===id);
const image=p=>'./maison-'+p.id+'.webp?v=rooms1';
const title=p=>p.name.split(' / ')[1];
const label=p=>p.name.split(' / ')[0];
const thumb=p=>'<img loading="lazy" src="'+image(p)+'" alt="">';
const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
const state={inView:false,rail:0,selected:null,rotation:0,tilt:0,pulse:0,pulseKind:'',mode:'model',contextLost:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};

let scene,attempted=false,size=null,quantity=1,basket=[],drag=null,release=0,wheelAt=-Infinity,ignoreClickUntil=0;
try {
  const saved=JSON.parse(localStorage.getItem('unveiled-maison-bag'));
  if(Array.isArray(saved))basket=saved.filter(b=>b&&product(b.id)&&typeof b.size==='string'&&Number.isInteger(b.qty)&&b.qty>0);
}catch{}
const spots=CATALOGUE.map(p=>{
  const b=document.createElement('button');b.className='hotspot';b.hidden=true;
  b.setAttribute('aria-label',p.name+', '+euro(p.price));
  b.innerHTML='<span class="label">'+label(p)+' · '+euro(p.price)+'</span>';
  b.onclick=e=>{if(!e.detail||performance.now()>ignoreClickUntil)openProduct(p);};
  $('hotspots').append(b);return b;
});
function ensureScene(){
  if(attempted)return;
  attempted=true;
  try {scene=createShowroom($('scene'),state,spots,id=>{console.warn('Garment texture unavailable',id);});}
  catch(error){console.warn('Opening accessible garment index',error);}
}
const stops=CATALOGUE.map((p,i)=>{
  const button=document.createElement('button');button.setAttribute('aria-label','Centre '+p.name);
  button.onclick=()=>{if(state.selected)closeProduct(false);navigate(i);};
  $('railStops').append(button);return button;
});
function syncRail(){
  const index=Math.round(state.rail),p=CATALOGUE[index];
  $('stage').style.setProperty('--garment-glow',(state.selected||p).accent);
  $('railNumber').textContent=String(index+1).padStart(2,'0')+' / '+String(CATALOGUE.length);
  $('railName').textContent=title(p);
  $('railPrev').disabled=index===0;$('railNext').disabled=index===CATALOGUE.length-1;
  stops.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
}
function sync(){
  const p=state.selected,live=!!scene&&!state.contextLost;
  $('store').classList.toggle('has-selection',!!p);$('detail').inert=!p;
  show('railHint',!p);show('fallback',attempted&&!live);
  spots.forEach(s=>s.hidden=!live||!!p);syncRail();
}
const journey=$('railJourney');
let scrollTarget=null;
function metrics(){
  const head=document.querySelector('.mast').offsetHeight;
  const start=journey.getBoundingClientRect().top+scrollY-head;
  const distance=Math.max(1,journey.offsetHeight-$('showroom').offsetHeight);
  return {start,distance};
}
function resizeJourney(){
  journey.style.setProperty('--journey-distance',Math.round(Math.max(210,innerHeight*.54)*(CATALOGUE.length-1))+'px');
}
function navigate(i,instant=false){
  i=limit(i,0,CATALOGUE.length-1);state.rail=i;syncRail();
  const {start,distance}=metrics(),target=start+distance*i/(CATALOGUE.length-1);
  scrollTarget=instant?null:i;
  window.scrollTo({top:target,behavior:instant||state.reduced?'instant':'smooth'});
}
function readScroll(){
  if(drag)return;
  const {start,distance}=metrics();
  const value=limit((scrollY-start)/distance*(CATALOGUE.length-1),0,CATALOGUE.length-1);
  if(scrollTarget!==null){
    if(Math.abs(value-scrollTarget)<.055)scrollTarget=null;
    else if(state.selected)return;
  }
  if(state.selected&&Math.round(value)!==CATALOGUE.indexOf(state.selected))closeProduct(false);
  if(!state.selected){state.rail=value;syncRail();}
}
function pulse(kind){state.pulseKind=kind;state.pulse++;$('stage').classList.remove('react');void $('stage').offsetWidth;$('stage').classList.add('react');}
resizeJourney();window.addEventListener('resize',()=>{resizeJourney();readScroll();},{passive:true});
window.addEventListener('scroll',readScroll,{passive:true});
window.addEventListener('wheel',()=>{scrollTarget=null;},{passive:true});
window.addEventListener('touchstart',()=>{scrollTarget=null;},{passive:true});
function openProduct(p){
  for(const id of ['catalogue','bag'])if($(id).open)$(id).close();
  cancelAnimationFrame(release);ensureScene();Object.assign(state,{rail:CATALOGUE.indexOf(p),selected:p,rotation:0,tilt:0,mode:'model'});size=null;quantity=1;
  $('sku').textContent='COLLECTION I / UV–'+String(CATALOGUE.indexOf(p)+1).padStart(3,'0');
  $('pieceName').textContent=label(p);$('productName').textContent=title(p);$('price').textContent=euro(p.price);
  
  $('sizes').innerHTML=(p.kind==='cargo'?['28','30','32','34','36']:['XS','S','M','L','XL']).map(s=>'<button data-size="'+s+'" aria-pressed="false">'+s+'</button>').join('');
  $('sizeHint').textContent='Select a size';$('add').disabled=true;$('add').innerHTML='Add to bag <span>↗︎</span>';
  sync();navigate(CATALOGUE.indexOf(p),true);pulse('select');$('closeDetail').focus({preventScroll:true});
}
function closeProduct(restoreFocus=true){
  const p=state.selected;if(!p)return;state.selected=null;state.mode='model';state.rotation=state.tilt=0;sync();
  const target=scene&&!state.contextLost?spots[CATALOGUE.indexOf(p)]:$('fallbackItems').querySelector('[data-product="'+p.id+'"]');if(restoreFocus)target?.focus({preventScroll:true});
}
function renderBag(){
  const count=basket.reduce((v,b)=>v+b.qty,0);
  $('count').textContent=$('bagTotalCount').textContent=String(count).padStart(2,'0');
  $('subtotal').textContent=euro(basket.reduce((v,b)=>v+product(b.id).price*b.qty,0));
  $('bagItems').innerHTML=basket.length?basket.map((b,i)=>{
    const p=product(b.id);
    return '<div class="item"><div class="thumb">'+thumb(p)+'</div><div class="info"><h3>'+title(p)+'</h3><p></p></div><strong>'+euro(p.price*b.qty)+'</strong><button class="remove" data-remove="'+i+'" aria-label="Remove '+p.name+'">×</button></div>';
  }).join(''):'<p class="empty">Your bag is empty.</p>';
  $('bagItems').querySelectorAll('.info p').forEach((el,i)=>el.textContent='Size '+basket[i].size+' · Qty '+basket[i].qty);
  $('checkout').disabled=!count;$('checkoutStatus').textContent='';
  try{localStorage.setItem('unveiled-maison-bag',JSON.stringify(basket));}catch{}
}
const items=CATALOGUE.map(p=>'<button class="item" data-product="'+p.id+'"><div class="thumb">'+thumb(p)+'</div><div class="info"><h3>'+title(p)+'</h3><p>'+label(p)+' · '+p.type.split(' · ')[0]+'</p></div><strong>'+euro(p.price)+' ↗</strong></button>').join('');
for(const id of ['catalogueItems','fallbackItems']){
  $(id).innerHTML=items;$(id).onclick=e=>{const b=e.target.closest('[data-product]');if(b)openProduct(product(b.dataset.product));};
}
document.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>openProduct(product(button.dataset.open)));
$('enter').onclick=e=>{e.preventDefault();if(state.selected)closeProduct(false);navigate(0);};
$('closeDetail').onclick=closeProduct;

$('sizes').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;size=b.dataset.size;
  $('sizes').querySelectorAll('button').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});
  $('sizeHint').textContent=size+' selected';$('add').disabled=false;$('add').innerHTML='Add to bag <span>↗︎</span>';pulse('size');
};
$('add').onclick=()=>{
  const p=state.selected;if(!p||!size)return;
  const row=basket.find(b=>b.id===p.id&&b.size===size);
  if(row)row.qty+=quantity;else basket.push({id:p.id,size,qty:quantity});
  renderBag();pulse('bag');$('add').innerHTML='Added to bag <span>✓</span>';$('bagBtn').animate?.([{transform:'scale(1)'},{transform:'scale(1.16)'},{transform:'scale(1)'}],{duration:480});
};
$('bagItems').onclick=e=>{const b=e.target.closest('[data-remove]');if(b){basket.splice(+b.dataset.remove,1);renderBag();}};
$('checkout').onclick=()=>$('checkoutStatus').textContent='You’ve reached the end of the demo. Your selection is saved in this browser.';
for(const [open,close,id] of [['bagBtn','closeBag','bag'],['listBtn','closeList','catalogue']]){
  $(open).onclick=()=>{$(id).showModal();$(close).focus();};$(close).onclick=()=>$(id).close();
}

function motion(){
  $('motion').setAttribute('aria-pressed',String(!state.reduced));$('motion').querySelector('span').textContent=state.reduced?'off':'on';
  document.documentElement.classList.toggle('still',state.reduced);
}
$('motion').onclick=()=>{state.reduced=!state.reduced;motion();};
function step(d){if(state.selected)closeProduct(false);navigate(limit(Math.round(state.rail)+d,0,CATALOGUE.length-1));}
$('railPrev').onclick=()=>step(-1);$('railNext').onclick=()=>step(1);
$('inspectCurrent').onclick=()=>openProduct(CATALOGUE[Math.round(state.rail)]);
function settle(){
  cancelAnimationFrame(release);
  let t=performance.now();
  function frame(now){
    const decay=state.reduced?0:Math.exp(-(now-t)/145);t=now;state.rotation*=decay;state.tilt*=decay;
    if(Math.abs(state.rotation)+Math.abs(state.tilt)>.002)release=requestAnimationFrame(frame);else state.rotation=state.tilt=0;
  }release=requestAnimationFrame(frame);
}
$('stage').addEventListener('pointerdown',e=>{
  if(!e.target.closest('#scene,.hotspot')||drag||e.button!==0)return;scrollTarget=null;
  cancelAnimationFrame(release);drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,rail:state.rail,moved:false};
});
window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved||=Math.hypot(dx,dy)>7;
  if(drag.moved&&Math.abs(dx)<Math.abs(dy)&&!state.selected)return;
  if(drag.moved&&state.selected){state.rotation=limit(state.rotation+(e.clientX-drag.lastX)*.013,-1.2,1.2);state.tilt=limit(state.tilt+(e.clientY-drag.lastY)*.008,-.6,.6);}
  else if(drag.moved){state.rail=limit(drag.rail-dx/Math.max(82,$('stage').clientWidth*.16),0,CATALOGUE.length-1);syncRail();}
  drag.lastX=e.clientX;drag.lastY=e.clientY;
});
function releaseDrag(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.moved&&Math.abs(drag.lastX-drag.x)<Math.abs(drag.lastY-drag.y)&&!state.selected){drag=null;readScroll();return;}
  if(drag.moved){
    ignoreClickUntil=performance.now()+220;
    if(!state.selected){
      const delta=drag.lastX-drag.x;
      const start=Math.round(drag.rail),end=Math.round(state.rail);state.rail=end;
      if(e.type==='pointerup'&&start===end&&Math.abs(delta)>30)step(delta<0?1:-1);else navigate(end);
    }else settle();
  }drag=null;
}
window.addEventListener('pointerup',releaseDrag);window.addEventListener('pointercancel',releaseDrag);
$('stage').addEventListener('wheel',e=>{
  if(!e.target.closest('#scene,.hotspot')||!scene)return;
  const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY);
  if(!horizontal&&!e.shiftKey)return;
  const d=horizontal?e.deltaX:e.deltaY;
  if(!state.selected&&((state.rail===0&&d<0)||(state.rail===CATALOGUE.length-1&&d>0)))return;
  e.preventDefault();
  if(state.selected){state.rotation=limit(state.rotation+d*.004,-1,1);settle();}
  else if(d&&performance.now()-wheelAt>360){wheelAt=performance.now();step(Math.sign(d));}
},{passive:false});
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&state.selected){closeProduct();return;}
  if(state.inView&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
    const d=e.key==='ArrowRight'?1:-1;
    if(state.selected&&state.mode==='model'){state.rotation=limit(state.rotation+d*.5,-1,1);settle();}else if(!state.selected)step(d);
    e.preventDefault();
  }
});
$('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();state.contextLost=true;sync();});
$('scene').addEventListener('webglcontextrestored',()=>{state.contextLost=false;sync();});
new IntersectionObserver(([entry])=>{
  state.inView=entry.isIntersecting;
  if(state.inView){ensureScene();sync();}
},{rootMargin:'100px'}).observe($('stage'));
const stageEntrance=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return;
  if(!state.reduced)$('stage').classList.add('arrive');
  stageEntrance.disconnect();
},{threshold:.17});
stageEntrance.observe($('stage'));
const reveal=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('visible');reveal.unobserve(entry.target);}
},{threshold:.08});
document.querySelectorAll('.reveal').forEach(section=>{section.classList.add('enhanced');reveal.observe(section);});
let scheduled=false;
function drift(){
  scheduled=false;
  if(!state.reduced&&scrollY<innerHeight*1.3)document.querySelector('.hero-photo').style.setProperty('--drift',Math.min(40,scrollY*.09)+'px');
}
window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(drift);}},{passive:true});
motion();renderBag();sync();readScroll();
