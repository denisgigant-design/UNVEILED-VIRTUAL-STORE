import {createShowroom} from './showroom.js?v=rooms1';

const $=id=>document.getElementById(id);
const show=(id,visible)=>{$(id).hidden=!visible;};
const euro=n=>'€'+n;
const product=id=>CATALOGUE.find(p=>p.id===id);
const image=p=>'./maison-'+p.id+'.webp?v=rooms1';
const title=p=>p.name.split(' / ')[1];
const label=p=>p.name.split(' / ')[0];
const thumb=p=>'<img loading="lazy" src="'+image(p)+'" alt="">';
const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
const state={wall:-1,rail:0,selected:null,rotation:0,tilt:0,mode:'model',contextLost:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
const rooms=['Atelier','Salon'];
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
  try {scene=createShowroom($('scene'),state,spots,id=>{if(state.selected?.id===id)setMode('front');});}
  catch(error){console.warn('Opening studio photographs',error);}
}
function syncRail(){
  const p=CATALOGUE[state.wall*5+Math.round(state.rail)];
  if(!p)return;
  $('railNumber').textContent='PIECE '+String(CATALOGUE.indexOf(p)+1).padStart(2,'0')+' OF 10';
  $('railName').textContent=title(p);
  $('railPrev').disabled=state.wall===0&&state.rail<=0;
}
function sync(){
  const p=state.selected,entry=state.wall<0;
  $('store').classList.toggle('entrance',entry);$('store').classList.toggle('has-selection',!!p);
  $('store').dataset.room=state.wall===1?'salon':'atelier';
  show('fabricHint',!!p&&state.mode==='model');show('entry',entry);show('heroProduct',entry);show('stage',!entry);show('detail',!!p);
  if(!entry)ensureScene();
  const live=!!scene&&!state.contextLost;
  show('railHint',live&&!entry&&!p);show('wallUI',live&&!entry&&!p);show('viewModes',!!p&&live);
  show('fallback',!live&&!p&&!entry);show('studioView',!!p&&state.mode==='front');
  if(!entry){$('wallNum').textContent='ROOM 0'+(state.wall+1)+' / '+(state.wall===0?'OUTERWEAR':'ESSENTIALS');$('wallTitle').textContent='The '+rooms[state.wall];syncRail();}
  $('nav').querySelectorAll('button').forEach(b=>{const current=+b.dataset.wall===state.wall;b.classList.toggle('active',current);b.setAttribute('aria-current',current?'location':'false');});
  spots.forEach((s,i)=>s.hidden=!live||!!p||CATALOGUE[i].wall!==state.wall);
  document.querySelectorAll('#fallbackItems [data-product]').forEach(b=>b.hidden=product(b.dataset.product).wall!==state.wall);
}
function navigate(w){
  cancelAnimationFrame(release);Object.assign(state,{wall:w,rail:0,selected:null,rotation:0,tilt:0,mode:'model'});sync();
}
function setMode(mode){
  const p=state.selected;if(!p)return;
  const live=!!scene&&!state.contextLost&&!scene.failed.has(p.id);
  state.mode=mode==='model'&&live?'model':'front';
  show('studioView',state.mode==='front');show('fabricHint',state.mode==='model');
  $('studioPhoto').src=image(p);$('studioPhoto').alt=p.name+' studio photograph';
  $('viewModes').querySelectorAll('button').forEach(b=>{b.disabled=b.dataset.mode==='model'&&!live;b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));});
}
function openProduct(p){
  for(const id of ['catalogue','bag'])if($(id).open)$(id).close();
  cancelAnimationFrame(release);Object.assign(state,{wall:p.wall,rail:CATALOGUE.indexOf(p)%5,selected:p,rotation:0,tilt:0,mode:'model'});size=null;quantity=1;
  $('sku').textContent='COLLECTION I / UV–'+String(CATALOGUE.indexOf(p)+1).padStart(3,'0');
  $('pieceName').textContent=label(p);$('productName').textContent=title(p);$('price').textContent=euro(p.price);
  $('description').textContent=p.desc;$('detailType').textContent=p.type;$('swatch').style.background=p.color;
  $('sizes').innerHTML=(p.kind==='cargo'?['28','30','32','34','36']:['XS','S','M','L','XL']).map(s=>'<button data-size="'+s+'" aria-pressed="false">'+s+'</button>').join('');
  $('sizeHint').textContent='Select a size';$('qty').textContent=1;$('add').disabled=true;
  sync();setMode('model');$('detail').scrollTop=0;$('closeDetail').focus({preventScroll:true});
}
function closeProduct(){
  const p=state.selected;state.selected=null;state.mode='model';state.rotation=state.tilt=0;sync();
  const target=scene&&!state.contextLost?spots[CATALOGUE.indexOf(p)]:$('fallbackItems').querySelector('[data-product="'+p.id+'"]');target?.focus({preventScroll:true});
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
$('heroProduct').onclick=()=>openProduct(product('veil'));
$('enter').onclick=()=>{navigate(0);(scene?$('inspectCurrent'):$('fallbackItems').querySelector('button')).focus({preventScroll:true});};
$('home').onclick=e=>{e.preventDefault();navigate(-1);};
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)navigate(+b.dataset.wall);};
$('closeDetail').onclick=closeProduct;
$('viewModes').onclick=e=>{const b=e.target.closest('button');if(b)setMode(b.dataset.mode);};
$('sizes').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;size=b.dataset.size;
  $('sizes').querySelectorAll('button').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});
  $('sizeHint').textContent=size+' selected';$('add').disabled=false;
};
$('plus').onclick=()=>$('qty').textContent=quantity=Math.min(10,quantity+1);
$('minus').onclick=()=>$('qty').textContent=quantity=Math.max(1,quantity-1);
$('add').onclick=()=>{
  const p=state.selected;if(!p||!size)return;
  const row=basket.find(b=>b.id===p.id&&b.size===size);
  if(row)row.qty+=quantity;else basket.push({id:p.id,size,qty:quantity});
  renderBag();$('bag').showModal();$('closeBag').focus();
};
$('bagItems').onclick=e=>{const b=e.target.closest('[data-remove]');if(b){basket.splice(+b.dataset.remove,1);renderBag();}};
$('checkout').onclick=()=>$('checkoutStatus').textContent='You’ve reached the end of the demo. Your selection is saved in this browser.';
for(const [open,close,id] of [['bagBtn','closeBag','bag'],['listBtn','closeList','catalogue'],['atelierBtn','atelierClose','atelier']]){
  $(open).onclick=()=>{$(id).showModal();$(close).focus();};$(close).onclick=()=>$(id).close();
}
$('visitSalon').onclick=()=>{$('atelier').close();navigate(1);};
function motion(){
  $('motion').setAttribute('aria-pressed',String(!state.reduced));$('motion').querySelector('span').textContent=state.reduced?'off':'on';
  document.documentElement.classList.toggle('still',state.reduced);
}
$('motion').onclick=()=>{state.reduced=!state.reduced;motion();};
function step(d){
  const next=state.wall*5+Math.round(state.rail)+d;
  if(next>=10){$('atelier').showModal();return;}
  if(next<0)return;
  if(state.wall!==Math.floor(next/5))navigate(Math.floor(next/5));
  state.rail=next%5;syncRail();
}
$('railPrev').onclick=()=>step(-1);$('railNext').onclick=()=>step(1);
$('inspectCurrent').onclick=()=>openProduct(CATALOGUE[state.wall*5+Math.round(state.rail)]);
function settle(){
  cancelAnimationFrame(release);
  let t=performance.now();
  function frame(now){
    const decay=state.reduced?0:Math.exp(-(now-t)/145);t=now;state.rotation*=decay;state.tilt*=decay;
    if(Math.abs(state.rotation)+Math.abs(state.tilt)>.002)release=requestAnimationFrame(frame);else state.rotation=state.tilt=0;
  }release=requestAnimationFrame(frame);
}
$('stage').addEventListener('pointerdown',e=>{
  if(!e.target.closest('#scene,.hotspot')||drag||e.button!==0)return;
  cancelAnimationFrame(release);drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,rail:state.rail,moved:false};
});
window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved||=Math.hypot(dx,dy)>7;
  if(drag.moved&&state.selected){state.rotation=limit(state.rotation+(e.clientX-drag.lastX)*.013,-1.2,1.2);state.tilt=limit(state.tilt+(e.clientY-drag.lastY)*.008,-.6,.6);}
  else if(drag.moved){const delta=Math.abs(dx)>Math.abs(dy)?dx:dy;state.rail=limit(drag.rail-delta/Math.max(100,$('stage').clientWidth*.28),0,4);syncRail();}
  drag.lastX=e.clientX;drag.lastY=e.clientY;
});
function releaseDrag(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.moved){
    ignoreClickUntil=performance.now()+220;
    if(!state.selected){
      const dx=drag.lastX-drag.x,dy=drag.lastY-drag.y,delta=Math.abs(dx)>Math.abs(dy)?dx:dy;
      const start=Math.round(drag.rail),end=Math.round(state.rail);state.rail=end;
      if(e.type==='pointerup'&&start===end&&Math.abs(delta)>30)step(delta<0?1:-1);else syncRail();
    }else settle();
  }drag=null;
}
window.addEventListener('pointerup',releaseDrag);window.addEventListener('pointercancel',releaseDrag);
$('stage').addEventListener('wheel',e=>{
  if(!e.target.closest('#scene,.hotspot')||!scene)return;e.preventDefault();
  const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(state.selected){state.rotation=limit(state.rotation+d*.004,-1,1);settle();}
  else if(d&&performance.now()-wheelAt>360){wheelAt=performance.now();step(Math.sign(d));}
},{passive:false});
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){if(state.selected)closeProduct();else navigate(-1);return;}
  if(e.key==='1'||e.key==='2'){navigate(Number(e.key)-1);return;}
  if(state.wall>=0&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
    const d=e.key==='ArrowRight'?1:-1;
    if(state.selected&&state.mode==='model'){state.rotation=limit(state.rotation+d*.5,-1,1);settle();}else if(!state.selected)step(d);
    e.preventDefault();
  }
});
$('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();state.contextLost=true;sync();if(state.selected)setMode('front');});
$('scene').addEventListener('webglcontextrestored',()=>{state.contextLost=false;sync();if(state.selected)setMode('model');});
motion();renderBag();sync();
