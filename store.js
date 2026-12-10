import {createShowroom} from './showroom.js?v=art02';

const $=id=>document.getElementById(id);
const show=(id,visible)=>{$(id).hidden=!visible;};
const euro=n=>'€'+n;
const product=id=>CATALOGUE.find(p=>p.id===id);
const announce=message=>{$('shopStatus').textContent=message;};
let lastPalette='';
const palette=p=>{if(lastPalette===p.id)return;lastPalette=p.id;for(const el of [$('showroom'),$('bag'),document.querySelector('.mast')]){el.style.setProperty('--piece-accent',p.accent);el.style.setProperty('--piece-tone',p.color);}};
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
  b.onclick=e=>{if(!e.detail||performance.now()>ignoreClickUntil)toggleProduct(p);};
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
  button.onclick=()=>{if(state.selected)openProduct(p,{focus:false,smooth:true});else navigate(i);};
  $('railStops').append(button);return button;
});
function syncRail(){
  const index=Math.round(state.rail),p=CATALOGUE[index];
  if(index!==lastBrowse){if(lastBrowse!==-1&&!state.selected&&state.inView)playTone('browse',p);lastBrowse=index;}
  palette(state.selected||p);
  $('railProgress').style.setProperty('--progress',((state.rail)/(CATALOGUE.length-1)*100)+'%');$('railProgress').setAttribute('aria-valuenow',String(index+1));
  $('railNumber').textContent=String(index+1).padStart(2,'0')+' / '+String(CATALOGUE.length);
  $('railName').textContent=label(p)+' / '+title(p);
  $('railPrev').disabled=index===0;$('railNext').disabled=index===CATALOGUE.length-1;
  stops.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));$('selectedPrev').disabled=index===0;$('selectedNext').disabled=index===CATALOGUE.length-1;
}
function sync(){
  const p=state.selected,live=!!scene&&!state.contextLost;
  $('store').classList.toggle('has-selection',!!p);$('detail').inert=!p;
  show('railHint',!p);show('fallback',attempted&&!live);show('selectedNav',!!p);
  spots.forEach((s,i)=>{s.hidden=!live;s.setAttribute('aria-pressed',String(CATALOGUE[i]===p));});syncRail();
}
const journey=$('railJourney');
let scrollTarget=null, audioContext=null, soundEnabled=true, lastTone=0;
try{soundEnabled=localStorage.getItem('unveiled-sound')!=='off';}catch{}
function soundUI(){const button=$('sound');button.setAttribute('aria-pressed',String(soundEnabled));button.querySelector('span').textContent=soundEnabled?'on':'off';}
function unlockAudio(){if(!soundEnabled)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioContext||=new AC();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});}catch{}}
window.addEventListener('pointerdown',unlockAudio,{passive:true});window.addEventListener('keydown',unlockAudio);
function playTone(kind,p=state.selected||CATALOGUE[Math.round(state.rail)]){if(!soundEnabled||!audioContext||audioContext.state!=='running'||document.hidden)return;const now=audioContext.currentTime;if(kind==='browse'&&now-lastTone<.18)return;lastTone=now;const i=CATALOGUE.indexOf(p),f=240+i*19;const duration=kind==='bag'?.24:.12;try{const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.setValueAtTime(f*(kind==='bag'?1.5:1),now);o.frequency.exponentialRampToValueAtTime(f*.82,now+duration);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(kind==='browse'?.018:.035,now+.015);g.gain.exponentialRampToValueAtTime(.0001,now+duration);o.connect(g);g.connect(audioContext.destination);o.start(now);o.stop(now+duration+.01);}catch{}}
$('sound').onclick=()=>{soundEnabled=!soundEnabled;try{localStorage.setItem('unveiled-sound',soundEnabled?'on':'off');}catch{}soundUI();if(soundEnabled){unlockAudio();}};
soundUI();
let lastBrowse=-1;
function metrics(){
  const joined=window.MaisonJoinedMetrics?.();if(joined)return {start:joined.start,distance:joined.distance};
  const start=journey.getBoundingClientRect().top+scrollY;
  const distance=Math.max(1,journey.offsetHeight-$('showroom').offsetHeight);
  return {start,distance};
}
function resizeJourney(){
  journey.style.setProperty('--journey-distance',Math.round(Math.max(230,innerHeight*.54)*(CATALOGUE.length-1))+'px');
  window.MaisonRefreshJoined?.();
}
function navigate(i,instant=false){
  i=limit(i,0,CATALOGUE.length-1);state.rail=i;syncRail();
  const {start,distance}=metrics(),target=start+distance*i/(CATALOGUE.length-1);
  scrollTarget=instant?null:i;
  window.scrollTo({top:target,behavior:instant||state.reduced?'instant':'smooth'});
}
function readScroll(){
  if(drag?.axis==='x')return;
  const {start,distance}=metrics();
  const value=limit((scrollY-start)/distance*(CATALOGUE.length-1),0,CATALOGUE.length-1);
  if(scrollTarget!==null){
    if(Math.abs(value-scrollTarget)<.055)scrollTarget=null;
    else if(state.selected)return;
  }
  if(state.selected&&(Math.round(value)!==CATALOGUE.indexOf(state.selected)||scrollY>start+distance+12||scrollY<start-12))closeProduct(false);
  if(!state.selected&&Math.abs(state.rail-value)>.0001){state.rail=value;syncRail();}
}
function pulse(kind,p=state.selected||CATALOGUE[Math.round(state.rail)]){playTone(kind,p);state.pulseId=p.id;state.pulseKind=kind;state.pulse++;$('stage').classList.remove('react');void $('stage').offsetWidth;$('stage').classList.add('react');}
resizeJourney();window.addEventListener('resize',()=>{resizeJourney();readScroll();},{passive:true});
window.addEventListener('scroll',readScroll,{passive:true});
window.addEventListener('wheel',e=>{if(!e.shiftKey&&Math.abs(e.deltaY)>=Math.abs(e.deltaX))scrollTarget=null;},{passive:true});

function toggleProduct(p){if(state.selected===p)closeProduct(false,true);else openProduct(p,{focus:false,smooth:true});}
function openProduct(p,{focus=true,smooth=false}={}){
  for(const id of ['catalogue','bag'])if($(id).open)$(id).close();
  cancelAnimationFrame(release);ensureScene();Object.assign(state,{rail:CATALOGUE.indexOf(p),selected:p,rotation:0,tilt:0,mode:'model'});size=null;quantity=1;
  $('sku').textContent='COLLECTION I / UV–'+String(CATALOGUE.indexOf(p)+1).padStart(3,'0');
  $('pieceName').textContent=label(p);$('productName').textContent=title(p);$('price').textContent=euro(p.price);$('garmentDescription').textContent=p.desc;$('inspectionNo').textContent=String(CATALOGUE.indexOf(p)+1).padStart(2,'0')+' / '+String(CATALOGUE.length)+' • COLLECTION 01';
  
  $('sizes').innerHTML=(p.kind==='cargo'?['28','30','32','34','36']:['XS','S','M','L','XL']).map(s=>'<button data-size="'+s+'" aria-pressed="false">'+s+'</button>').join('');
  $('sizeHint').textContent='Select a size';$('add').disabled=true;$('add').innerHTML='Add to bag <span>↗︎</span>';
  sync();navigate(CATALOGUE.indexOf(p),!smooth);pulse('select');announce(title(p)+' selected. Choose a size.');if(focus)$('closeDetail').focus({preventScroll:true});
}
function closeProduct(restoreFocus=true,animate=restoreFocus){
  const p=state.selected;if(!p)return;if(animate)pulse('close',p);state.selected=null;state.mode='model';state.rotation=state.tilt=0;sync();
  const target=scene&&!state.contextLost?spots[CATALOGUE.indexOf(p)]:$('fallbackItems').querySelector('[data-product="'+p.id+'"]');if(restoreFocus)target?.focus({preventScroll:true});announce('Returned to the rail.');
}
$('returnRail').addEventListener('click',()=>closeProduct(true,true));
function renderBag(){
  const count=basket.reduce((v,b)=>v+b.qty,0);
  $('count').textContent=$('bagTotalCount').textContent=String(count).padStart(2,'0');$('bagBtn').setAttribute('aria-label','Open bag, '+count+' items');
  $('subtotal').textContent=euro(basket.reduce((v,b)=>v+product(b.id).price*b.qty,0));
  $('bagItems').innerHTML=basket.length?basket.map((b,i)=>{
    const p=product(b.id);
    return '<div class="item bag-line" style="--line-accent:'+p.accent+'"><div class="thumb">'+thumb(p)+'</div><div class="info"><h3>'+title(p)+'</h3><p></p><div class="bag-qty"><button data-delta="-1" data-row="'+i+'" aria-label="Decrease quantity">−</button><span>'+b.qty+'</span><button data-delta="1" data-row="'+i+'" aria-label="Increase quantity">+</button></div></div><strong>'+euro(p.price*b.qty)+'</strong><button class="remove" data-remove="'+i+'" aria-label="Remove '+p.name+'">×</button></div>';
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
for(const link of document.querySelectorAll('a[href="#showroom"],.mast a[href="#top"]'))link.addEventListener('click',e=>{e.preventDefault();if(state.selected)closeProduct(false);navigate(0);});
$('enter').onclick=e=>{e.preventDefault();if(state.selected)closeProduct(false);navigate(0);};
$('closeDetail').onclick=()=>closeProduct(true,true);

$('sizes').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;size=b.dataset.size;
  $('sizes').querySelectorAll('button').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});
  $('sizeHint').textContent=size+' selected';$('add').disabled=false;$('add').innerHTML='Add to bag <span>↗︎</span>';pulse('size');
};
$('add').onclick=()=>{
  const p=state.selected;if(!p||!size)return;
  const row=basket.find(b=>b.id===p.id&&b.size===size);
  if(row)row.qty+=quantity;else basket.push({id:p.id,size,qty:quantity});
  renderBag();pulse('bag');$('add').innerHTML='Added to bag <span>✓</span>';announce(title(p)+', size '+size+', added to your bag.');$('bagBtn').animate?.([{transform:'scale(1)'},{transform:'scale(1.16)'},{transform:'scale(1)'}],{duration:480});
};
$('bagItems').onclick=e=>{const b=e.target.closest('[data-remove]'),d=e.target.closest('[data-delta]');if(b){basket.splice(+b.dataset.remove,1);renderBag();announce('Item removed.');}else if(d){const i=+d.dataset.row;if(!basket[i])return;basket[i].qty=limit(basket[i].qty+(+d.dataset.delta),1,99);renderBag();}};
$('checkout').onclick=()=>$('checkoutStatus').textContent='You’ve reached the end of the demo. Your selection is saved in this browser.';
for(const [open,close,id] of [['bagBtn','closeBag','bag'],['listBtn','closeList','catalogue']]){
  $(open).onclick=()=>{$(id).showModal();$(close).focus();};$(close).onclick=()=>$(id).close();
}

function motion(){
  $('motion').setAttribute('aria-pressed',String(!state.reduced));$('motion').querySelector('span').textContent=state.reduced?'off':'on';
  document.documentElement.classList.toggle('still',state.reduced);
}
$('motion').onclick=()=>{state.reduced=!state.reduced;motion();};
function step(d){const current=Math.round(state.rail),next=limit(current+d,0,CATALOGUE.length-1);if(next===current)return;if(state.selected)openProduct(CATALOGUE[next],{focus:false,smooth:true});else navigate(next);}
$('railPrev').onclick=()=>step(-1);$('railNext').onclick=()=>step(1);$('selectedPrev').onclick=()=>step(-1);$('selectedNext').onclick=()=>step(1);
$('inspectCurrent').onclick=()=>openProduct(CATALOGUE[Math.round(state.rail)]);
// The rail owns horizontal gestures only. Vertical gestures remain native page scroll.
$('stage').addEventListener('pointerdown',e=>{
  if(!e.target.closest('#scene,.hotspot')||drag||e.button!==0)return;
  cancelAnimationFrame(release);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,rail:state.rail,axis:null,selected:!!state.selected};
});
window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.lastX=e.clientX;drag.lastY=e.clientY;
  if(!drag.axis&&Math.hypot(dx,dy)>9){
    drag.axis=Math.abs(dx)>Math.abs(dy)*1.12?'x':'y';
    ignoreClickUntil=performance.now()+350;
    if(drag.axis==='y'){scrollTarget=null;if(state.selected)closeProduct(false);readScroll();}
  }
  if(drag.axis==='x'&&!drag.selected){
    state.rail=limit(drag.rail-dx/Math.max(100,$('stage').clientWidth*.28),0,CATALOGUE.length-1);syncRail();
  }
});
function releaseDrag(e){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;
  if(!d.axis)return;
  ignoreClickUntil=performance.now()+350;
  if(d.axis==='y'){readScroll();return;}
  const dx=d.lastX-d.x,first=Math.round(d.rail);
  if(e.type==='pointercancel'){if(!d.selected)navigate(first);return;}
  if(d.selected){if(Math.abs(dx)>28)step(dx<0?1:-1);return;}
  let next=Math.round(state.rail);
  if(next===first&&Math.abs(dx)>28)next=limit(first+(dx<0?1:-1),0,CATALOGUE.length-1);
  navigate(next);
}
window.addEventListener('pointerup',releaseDrag);window.addEventListener('pointercancel',releaseDrag);
$('scene').addEventListener('click',e=>{
  if(performance.now()>ignoreClickUntil&&state.selected)closeProduct(false,true);
});
$('stage').addEventListener('wheel',e=>{
  if(!e.target.closest('#scene,.hotspot')||!scene)return;
  const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY);
  if(!horizontal&&!e.shiftKey){scrollTarget=null;if(state.selected)closeProduct(false);return;}
  const d=horizontal?e.deltaX:e.deltaY;
  if(!d)return;e.preventDefault();
  if(performance.now()-wheelAt>320){wheelAt=performance.now();step(Math.sign(d));}
},{passive:false});
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&state.selected){closeProduct();return;}
  if(state.inView&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
    step(e.key==='ArrowRight'?1:-1);e.preventDefault();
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
  const hero=document.querySelector('.hero'),rect=hero.getBoundingClientRect();if(!state.reduced&&rect.top<innerHeight&&rect.bottom>0)hero.querySelector('.hero-photo').style.setProperty('--drift',Math.max(-24,Math.min(24,(innerHeight*.5-rect.top-rect.height*.5)*.045))+'px');
}
window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(drift);}},{passive:true});
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
$('backRail').onclick=()=>{if(state.selected)closeProduct(false);navigate(0);};
$('openIndexBottom').onclick=()=>$('listBtn').click();
motion();renderBag();sync();readScroll();
