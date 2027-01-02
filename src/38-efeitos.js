/* ══ EFEITOS — resposta ao toque ══
   fxPill    a marca do escolhido estica-se até ao novo e só depois larga o antigo (abas e escolhas de duas ou três)
   fxMag     o botão principal inclina-se para o dedo enquanto está premido (ou para o rato, por cima)
   fxBub     o número por cima de uma barra de arrastar balança com a velocidade do dedo
   fxBar     o botão em que se tocou passa a barra de progresso e volta a botão no fim
   fxFind    a pesquisa do topo estica-se a partir da lupa e volta para ela
   Interruptores, menus, estrela e linhas de espera são só CSS (fim do styles.css). Nada disto atrasa a ação. */
const FX={mag:null,bub:new WeakMap(),findT:0,pos:{},ro:null};

/* ── marca que desliza ── */
function fxPill(box,jump){
  const a=[...box.children].find(b=>b.classList.contains('on')||b.classList.contains('active'));
  let i=box.querySelector(':scope>.fx-pill');
  if(!i){i=document.createElement('i');i.className='fx-pill';i.setAttribute('aria-hidden','true');box.appendChild(i);box.classList.add('fx');}
  i.hidden=!a;if(!a||!a.offsetWidth)return;
  const l=a.offsetLeft,v={a:l,b:box.clientWidth-l-a.offsetWidth,t:a.offsetTop,h:a.offsetHeight},was=i._v;
  if(was&&was.a===v.a&&was.b===v.b&&was.t===v.t&&was.h===v.h)return;
  i._v=v;if(box._key)FX.pos[box._key]={...v,w:box.clientWidth};
  i.classList.toggle('jump',jump||!was);box.classList.toggle('glide',!!was&&!jump);
  clearTimeout(i._t);i._t=setTimeout(()=>box.classList.remove('glide'),380);i.classList.toggle('back',!!was&&l<was.a);
  for(const k in v)i.style.setProperty('--'+k,v[k]+'px');
}
// escolhas que são redesenhadas a cada toque (Aspeto): a marca nova parte do sítio onde estava a antiga
function fxPillKeep(box,key){
  const old=FX.pos[key];box._key=key;fxPill(box,true);const i=box.querySelector(':scope>.fx-pill');
  if(old&&i._v&&old.w===box.clientWidth){const now=i._v;i._v=old;for(const k of ['a','b'])i.style.setProperty('--'+k,old[k]+'px');void getComputedStyle(i).getPropertyValue('--a');if(now.a!==old.a)fxPill(box);}
  if(FX.ro)FX.ro.observe(box);
}
{
  const boxes=document.querySelectorAll('#settings-overlay .av-seg:not(.sw),.settings-nav,.pwgen-mode-tabs');
  const mo=new MutationObserver(ms=>new Set(ms.map(m=>m.target.parentElement).filter(b=>b&&b.classList.contains('fx'))).forEach(b=>fxPill(b)));
  const ro=FX.ro=window.ResizeObserver?new ResizeObserver(es=>es.forEach(e=>{if(e.target.isConnected)fxPill(e.target,true);else FX.ro.unobserve(e.target);})):null;
  boxes.forEach(b=>{fxPill(b,true);[...b.children].forEach(c=>{if(c.tagName==='BUTTON')mo.observe(c,{attributes:true,attributeFilter:['class']});});if(ro){ro.observe(b);}});
}
// interruptores: quem usa leitor de ecrã ouve qual está escolhido
document.querySelectorAll('.av-seg.sw').forEach(s=>{
  const say=()=>[...s.children].forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('on'))));
  say();new MutationObserver(say).observe(s,{attributes:true,subtree:true,attributeFilter:['class']});
});

/* ── botão magnético ── */
function fxMagOff(){
  const b=FX.mag;FX.mag=null;if(!b)return;
  b.classList.add('off');b.style.translate=b.style.rotate='';
  setTimeout(()=>{if(FX.mag!==b)b.classList.remove('fx-mag','off');},460);
}
function fxMag(e){
  const touch=e.pointerType!=='mouse';
  if(touch&&e.type==='pointermove'&&!FX.mag)return;
  const b=e.target.closest&&e.target.closest('.btn-gold,.lk-enter');
  if(FX.mag&&(b!==FX.mag||b.disabled))fxMagOff();
  if(!b||b.disabled||b.matches('.av-busy,.fx-bar,[data-hold]')||skStill())return;
  const r=b.getBoundingClientRect(),cl=v=>Math.max(-1,Math.min(1,v)),x=cl((e.clientX-r.left)/r.width*2-1),y=cl((e.clientY-r.top)/r.height*2-1);
  FX.mag=b;b.classList.remove('off');b.classList.add('fx-mag');
  b.style.translate=(x*4).toFixed(1)+'px '+(y*3).toFixed(1)+'px';b.style.rotate=(x*Math.min(3,420/r.width)).toFixed(2)+'deg';
}
document.addEventListener('pointerdown',fxMag,{passive:true});
document.addEventListener('pointermove',fxMag,{passive:true});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,fxMagOff,{passive:true}));
document.documentElement.addEventListener('pointerleave',fxMagOff);

/* ── número que balança ── */
document.addEventListener('input',e=>{
  const s=e.target;if(!s||s.type!=='range')return;
  let o=FX.bub.get(s);
  if(!o){const el=document.createElement('span');el.className='fx-bub';el.setAttribute('aria-hidden','true');s.parentElement.classList.add('fx-rng');s.after(el);o={el,x:null,t:0};FX.bub.set(s,o);}
  const f=(s.value-s.min)/((s.max-s.min)||1),x=s.offsetLeft+8+f*(s.offsetWidth-16),now=performance.now();
  o.el.textContent=s.value;o.el.style.left=x+'px';o.el.style.top=s.offsetTop+'px';o.el.classList.add('on');
  if(o.x!==null&&!skStill()){const v=(x-o.x)/Math.max(8,now-o.t);o.el.classList.remove('rest');o.el.style.rotate=Math.max(-28,Math.min(28,-v*26)).toFixed(1)+'deg';}
  o.x=x;o.t=now;clearTimeout(o.r);clearTimeout(o.h);
  o.r=setTimeout(()=>{o.el.classList.add('rest');o.el.style.rotate='0deg';},70);
  o.h=setTimeout(()=>{o.el.classList.remove('on');o.x=null;},900);
},true);

/* ── botão que vira barra ── */
function fxBarBtn(){const b=AVM.tap;return b&&performance.now()-AVM.tapT<1500&&b.matches('button.btn')&&b.isConnected&&!skStill()?b:null;}
function fxBar(b,p){
  if(!b||!b.isConnected)return false;
  b.style.setProperty('--p',Math.round(p*1000)/10+'%');
  if(!b.classList.contains('fx-bar')){if(FX.mag===b)fxMagOff();b.classList.remove('fx-unbar');b.classList.add('fx-bar');}
  return true;
}
function fxBarEnd(b){
  if(!b||!b.classList.contains('fx-bar'))return;
  b.classList.remove('fx-bar');b.classList.add('fx-unbar');
  setTimeout(()=>{b.classList.remove('fx-unbar');if(!b.classList.contains('fx-bar'))b.style.removeProperty('--p');},320);
}

/* ── pesquisa a partir da lupa ── */
function fxFind(tb,on){
  clearTimeout(FX.findT);tb.classList.remove('m-out');
  const b=document.getElementById('tb-search-btn'),w=tb.querySelector('.search-wrap'),was=tb.classList.contains('m-search');
  tb.classList.toggle('m-search',on);if(b)b.classList.toggle('on',on);
  if(on===was||!b||!w||skStill()||avCut())return;
  if(!on)tb.classList.add('m-out');
  const r=b.getBoundingClientRect(),q=w.getBoundingClientRect();if(!q.width){tb.classList.remove('m-out');return;}
  w.style.setProperty('--fl',Math.max(0,r.left-q.left)+'px');w.style.setProperty('--fr',Math.max(0,q.right-r.right)+'px');
  if(!on)FX.findT=setTimeout(()=>tb.classList.remove('m-out'),190);
}
avHook('lock','before',()=>{fxMagOff();clearTimeout(FX.findT);document.querySelectorAll('.topbar.m-out').forEach(t=>t.classList.remove('m-out'));document.querySelectorAll('.fx-bar').forEach(fxBarEnd);});
