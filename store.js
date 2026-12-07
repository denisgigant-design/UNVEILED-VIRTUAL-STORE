import * as THREE from './three.module.min.js';
import { createShowroom } from './showroom.js?v=studio6';

const $ = id => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);
const euro = n => '€' + n;
const clamp = THREE.MathUtils.clamp;
const photoIDs=new Set(CATALOGUE.map(p=>p.id));
const state = { wall: -1, selected: null, mode: 'model', rail: 0, rotation: 0, tilt: 0, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
let size, quantity, basket = [], scene, toastTimer;
const walls = [['THE ATELIER','Silhouette, proportion and quiet distinction.'],['THE ESSENTIALS','An enduring wardrobe, considered in every detail.']];
const product = id => CATALOGUE.find(p => p.id === id);
const thumb = p => '<img loading="lazy" src="./maison-'+p.id+'.webp" alt="">';
try {
  const saved = JSON.parse(localStorage.getItem('unveiled-maison-bag'));
  if (Array.isArray(saved)) basket = saved.filter(b => b && product(b.id) && typeof b.size === 'string' && Number.isInteger(b.qty) && b.qty > 0);
} catch {}
function renderBag() {
  const count = basket.reduce((v,b) => v + b.qty, 0);
  $('count').textContent = $('bagTotalCount').textContent = String(count).padStart(2,'0');
  $('subtotal').textContent = euro(basket.reduce((v,b) => v+product(b.id).price*b.qty,0));
  $('bagItems').innerHTML = basket.length ? basket.map((b,i) => {
    const p = product(b.id);
    return '<div class="item"><div class="thumb">'+thumb(p)+'</div><div class="info"><h3>'+p.name+'</h3><p></p></div><strong>'+euro(p.price*b.qty)+'</strong><button class="remove" data-remove="'+i+'" aria-label="Remove '+p.name+'">×</button></div>';
  }).join('') : '<p class="empty">Your bag is empty. Explore the collection to begin.</p>';
  $('bagItems').querySelectorAll('.info p').forEach((el,i) => el.textContent = basket[i].size+' / QTY '+basket[i].qty);
  try { localStorage.setItem('unveiled-maison-bag',JSON.stringify(basket)); } catch {}
}
function toast(message) {
  $('toast').textContent=message;show('toast',true);clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>show('toast',false),2300);
}
function setMode(mode) {
  const p=state.selected;
  if (!p) return;
  const hasModel=!!scene && (photoIDs.has(p.id)||!scene.failed.has(p.id));$('viewModes').querySelector('[data-mode=model]').textContent=photoIDs.has(p.id)?'Live fabric':'360°';document.querySelector('.detail-foot').textContent=photoIDs.has(p.id)?'DRAG TO LIFT & SWAY · PHOTOGRAPHIC FABRIC':'↔ DRAG GARMENT TO ROTATE · 360°';
  if (!hasModel && mode==='model') mode='front';
  state.mode=mode;
  $('viewModes').querySelectorAll('button').forEach(b=>{
    b.disabled=b.dataset.mode==='model' && !hasModel;
    b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  });
  const imageMode=mode!=='model';
  show('studioView',imageMode);
  if(imageMode){$('studioPhoto').src='./maison-'+p.id+'.webp?v=studio6';$('studioPhoto').alt=p.name+', studio photograph';}
  show('focusTag',!imageMode);show('viewModes',true);
  document.querySelector('.detail-foot').style.visibility=imageMode?'hidden':'visible';
}
function sync() {
  const {wall,selected}=state, entry=wall<0 && !selected;
  $('store').classList.toggle('entrance',entry);$('store').classList.toggle('has-selection',!!selected);
  show('entry',entry);show('heroProduct',entry);show('detail',!!selected);
  show('fallback',!scene && !selected && !entry);show('wallUI',!!scene && wall>=0 && !selected);
  show('railHint',!!scene && wall>=0 && !selected);show('focusTag',false);
  if (!selected){show('viewModes',false);show('studioView',false);}
  $('roomStatus').textContent=selected?'GARMENT VIEW':wall<0?'ENTRANCE':walls[wall][0];
  if(wall>=0){$('wallNum').textContent='0'+(wall+1);$('wallTitle').textContent=walls[wall][0];$('wallDesc').textContent=walls[wall][1];}
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',+b.dataset.wall===wall));
  spots.forEach((s,i)=>s.hidden=!scene||selected||CATALOGUE[i].wall!==wall);
}
function navigate(w) {
  show('atelier',false);state.wall=w;state.selected=null;state.rail=-4.24;state.rotation=0;state.tilt=0;
  sync();
}
function inspectorTop() {
  $('store').style.setProperty('--inspector-top',$('detailBottom').getBoundingClientRect().top+'px');
}
function openProduct(p) {
  Object.assign(state,{wall:p.wall,selected:p,rotation:0,tilt:0,rail:(CATALOGUE.indexOf(p)%5-2)*2.12});size=null;quantity=1;
  show('catalogue',false);show('bag',false);$('detail').style.setProperty('--piece-accent',p.accent);$('detail').dataset.piece=p.id;sync();
  $('sku').textContent='UV-'+String(CATALOGUE.indexOf(p)+1).padStart(3,'0');
  $('detailType').textContent=p.type;$('productName').textContent=p.name;$('price').textContent=euro(p.price);
  $('description').textContent=p.desc;$('swatch').style.background=p.color;
  $('sizes').innerHTML=(p.kind==='cargo'?['28','30','32','34','36']:['XS','S','M','L','XL']).map(s=>'<button data-size="'+s+'">'+s+'</button>').join('');
  $('sizeHint').textContent='SELECT SIZE';$('qty').textContent=1;$('add').disabled=true;
  inspectorTop();setMode('model');
}
function closeProduct(){state.selected=null;sync();}
const items = CATALOGUE.map(p=>'<button class="item clickable" data-product="'+p.id+'"><div class="thumb">'+thumb(p)+'</div><div class="info"><h3>'+p.name+'</h3><p>'+p.type+'</p></div><strong>'+euro(p.price)+' ↗</strong></button>').join('');
for(const id of ['catalogueItems','fallbackItems']){
  $(id).innerHTML=items;$(id).onclick=e=>{const b=e.target.closest('[data-product]');if(b)openProduct(product(b.dataset.product));};
}
const spots=CATALOGUE.map(p=>{
  const b=document.createElement('button');b.hidden=true;b.className='hotspot';
  b.setAttribute('aria-label',p.name+', '+euro(p.price));
  b.innerHTML='<span class="label">'+p.name.split(' / ')[0]+' <b>'+euro(p.price)+'</b></span>';
  b.onclick=e=>{if(e.detail===0 || !didDrag) openProduct(p);};$('hotspots').append(b);return b;
});
$('heroProduct').onclick=()=>openProduct(product('zion'));
$('enter').onclick=()=>navigate(0);$('home').onclick=e=>{e.preventDefault();navigate(-1);};
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)navigate(+b.dataset.wall);};
$('closeDetail').onclick=closeProduct;
$('viewModes').onclick=e=>{const b=e.target.closest('button');if(b)setMode(b.dataset.mode);};
$('sizes').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;size=b.dataset.size;
  $('sizes').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));$('sizeHint').textContent=size;$('add').disabled=false;
};
$('plus').onclick=()=>$('qty').textContent=quantity=Math.min(10,quantity+1);
$('minus').onclick=()=>$('qty').textContent=quantity=Math.max(1,quantity-1);
$('add').onclick=()=>{
  const p=state.selected;if(!p||!size)return;
  const row=basket.find(b=>b.id===p.id&&b.size===size);
  if(row)row.qty+=quantity;else basket.push({id:p.id,size,qty:quantity});
  renderBag();show('bag',true);toast(quantity+' × '+p.name.split(' / ')[0]+' ADDED TO BAG');
  if(!state.reduced){
    const fly=document.createElement('div'),a=$('add').getBoundingClientRect(),b=$('bagBtn').getBoundingClientRect();
    fly.className='fly';fly.innerHTML=thumb(p);fly.style.left=a.x+'px';fly.style.top=a.y+'px';$('store').append(fly);
    fly.animate([{transform:'scale(1)'},{transform:'translate('+(b.x-a.x)+'px,'+(b.y-a.y)+'px) scale(.12)',opacity:0}],{duration:480,easing:'ease-in'}).onfinish=()=>fly.remove();
  }
};
for(const [open,close,id,other] of [['bagBtn','closeBag','bag','catalogue'],['listBtn','closeList','catalogue','bag']]){
  $(open).onclick=()=>{show(other,false);show(id,true);$(close).focus();};$(close).onclick=()=>{show(id,false);$(open).focus();};
}
$('bagItems').onclick=e=>{const b=e.target.closest('[data-remove]');if(b){basket.splice(+b.dataset.remove,1);renderBag();}};
$('checkout').onclick=()=>toast(basket.length?'DEMO CHECKOUT — PAYMENT NOT CONNECTED':'YOUR BAG IS EMPTY');
function setMotion(){ $('motion').setAttribute('aria-pressed',String(state.reduced));$('motion').querySelector('span').textContent=state.reduced?'OFF':'ON'; }
$('motion').onclick=()=>{state.reduced=!state.reduced;setMotion();};
function moveRail(delta){state.rail=clamp(state.rail+delta,-4.24,4.24);}
let wheelAt=0;function stepRail(d){const i=Math.round((state.rail+4.24)/2.12);const n=i+d;if(n<0&&state.wall===1){navigate(0);state.rail=4.24;}else if(n>4&&state.wall===0){navigate(1);}else if(n>4&&state.wall===1){show('atelier',true);}else state.rail=clamp(n*2.12-4.24,-4.24,4.24);}
$('railPrev').onclick=()=>stepRail(-1);$('railNext').onclick=()=>stepRail(1);
let active=null,didDrag=false;
$('store').addEventListener('pointerdown',e=>{
  if(!scene||!e.target.closest('#scene,.hotspot'))return;
  active={id:e.pointerId,x:e.clientX,y:e.clientY,start:e.clientX,startY:e.clientY,kind:e.pointerType,startRail:state.rail,startWall:state.wall,piece:e.target.closest('.hotspot')};didDrag=false;
});
window.addEventListener('pointermove',e=>{
  if(!active||active.id!==e.pointerId)return;
  const dx=e.clientX-active.x,dy=e.clientY-active.y;
  if(Math.abs(e.clientX-active.start)>7||Math.abs(e.clientY-active.startY)>7)didDrag=true;
  if(didDrag){
    if(!state.selected&&active.piece&&active.kind!=='touch'){const i=spots.indexOf(active.piece);if(i>=0)openProduct(CATALOGUE[i]);}
    if(state.selected){state.rotation=clamp(state.rotation+dx*.012,-1.2,1.2);state.tilt=clamp(state.tilt+dy*.006,-.45,.45);}
    else if(state.wall>=0&&(active.kind!=='touch'||Math.abs(e.clientX-active.start)>Math.abs(e.clientY-active.startY)))moveRail(-dx*.013);
  }
  active.x=e.clientX;active.y=e.clientY;
});
let releaseFrame=0;
function settleFabric(){cancelAnimationFrame(releaseFrame);const selected=state.selected;if(!selected)return;let last=performance.now();function settle(now){if(state.selected!==selected||active)return;const d=Math.min(50,now-last);last=now;const k=state.reduced?0:Math.exp(-d/380);state.rotation*=k;state.tilt*=k;if(Math.abs(state.rotation)+Math.abs(state.tilt)>.008)releaseFrame=requestAnimationFrame(settle);else state.rotation=state.tilt=0;}releaseFrame=requestAnimationFrame(settle);}
window.addEventListener('pointerup',e=>{if(active&&active.kind==='touch'&&didDrag&&!state.selected){const dx=e.clientX-active.start,dy=e.clientY-active.startY;if(state.wall<0&&dy<-30)navigate(0);else if(state.wall>=0&&Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>28){stepRail(dy<0?1:-1);}else if(state.wall>=0&&Math.abs(dx)>28){const d=dx<0?1:-1;if((d===1&&active.startRail>3.7)||(d===-1&&active.startRail<-3.7))stepRail(d);else state.rail=Math.round((state.rail+4.24)/2.12)*2.12-4.24;}}active=null;settleFabric();setTimeout(()=>didDrag=false,0);});
$('atelierClose').onclick=()=>show('atelier',false);$('atelierBtn').onclick=()=>show('atelier',true);
window.addEventListener('pointercancel',()=>{active=null;didDrag=false;settleFabric();});
$('store').addEventListener('wheel',e=>{
  if(!e.target.closest('#scene,.hotspot'))return;e.preventDefault();
  if(state.selected){state.rotation=clamp(state.rotation+e.deltaY*.005,-1.2,1.2);settleFabric();}else if(state.wall<0){if(e.deltaY>0)navigate(0);}else if(performance.now()-wheelAt>340){stepRail(Math.sign(e.deltaX||e.deltaY));wheelAt=performance.now();}
},{passive:false});
window.addEventListener('keydown',e=>{
  for(const id of ['bag','catalogue'])if(!$(id).classList.contains('hidden')){if(e.key==='Escape')show(id,false);return;}
  if(e.key==='Escape'){if(!$('atelier').classList.contains('hidden'))show('atelier',false);else if(state.selected)closeProduct();else navigate(-1);}
  if(e.key==='1'||e.key==='2')navigate(Number(e.key)-1);
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const d=e.key==='ArrowRight'?1:-1;if(state.selected){state.rotation=clamp(state.rotation+d*.32,-1.2,1.2);settleFabric();}else stepRail(d);e.preventDefault();}
});
new ResizeObserver(()=>{if(state.selected)inspectorTop();}).observe($('detail'));
try {scene=createShowroom($('scene'),state,spots,id=>{if(state.selected?.id===id&&!photoIDs.has(id))setMode('front');});}
catch(error){console.warn('Opening photographic catalogue',error);}
$('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();scene=null;sync();if(state.selected)setMode('front');});
setMotion();renderBag();sync();
