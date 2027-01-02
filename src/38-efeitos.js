/* ══ EFEITOS — resposta ao toque ══
   fxPill    a marca do escolhido estica-se até ao novo e só depois larga o antigo (abas e escolhas de duas ou três)
   fxMag     o botão principal inclina-se para o dedo enquanto está premido (ou para o rato, por cima)
   fxBub     o número por cima de uma barra de arrastar balança com a velocidade do dedo
   fxBar     o botão em que se tocou passa a barra de progresso e volta a botão no fim
   findOpen  no telemóvel a lupa estica-se e torna-se o balão da pesquisa
   fxTheme   o modo claro ou escuro alastra a partir do botão
   fxNum     os números do Início rolam quando mudam
   fxDecode  a palavra-passe forma-se letra a letra quando se mostra
   fxGone    a linha apagada fecha-se no sítio dela
   Interruptores, menus, estrela e linhas de espera são só CSS (fim do styles.css). Nada disto atrasa a ação. */
const FX={mag:null,bub:new WeakMap(),pos:{},ro:null,num:{},vt:null};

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

/* ── pesquisa em balão (telemóvel) ── a lupa estica-se e torna-se o balão, por cima da barra do topo: a página de trás não
   se mexe. O campo e os resultados são os mesmos do computador: mudam-se para o balão ao abrir e voltam ao fechar. */
const FIND={box:null,dim:null,home:null,an:[],t:0,h:0,out:false};
const findOn=()=>!!FIND.box&&!FIND.out;
function findSize(){
  const b=FIND.box;if(!b)return;
  const v=window.visualViewport,h=v?v.height+v.offsetTop:innerHeight;
  b.style.setProperty('--fm',Math.max(120,h-b.getBoundingClientRect().top-12)+'px');   // acaba sempre acima do teclado
}
function findOpen(){
  if(FIND.box){if(!FIND.out)return;findEnd();}
  const btn=document.getElementById('tb-search-btn'),tb=document.querySelector('.topbar'),w=document.querySelector('.search-wrap'),res=document.getElementById('global-search-results');
  if(!btn||!tb||!w||!res)return;
  const r=btn.getBoundingClientRect(),b=document.createElement('div'),d=document.createElement('div'),en=currentLang==='en';
  d.className='tb-find-dim';d.dataset.act='findClose';
  b.className='tb-find';b.setAttribute('role','dialog');b.setAttribute('aria-label',en?'Search':'Pesquisar');
  FIND.home=[w.nextSibling,res.nextSibling,w.parentNode,res.parentNode];
  b.style.top=Math.max(6,r.top+r.height/2-27)+'px';b.append(w,res);document.body.append(d,b);
  Object.assign(FIND,{box:b,dim:d,out:false});tb.classList.add('m-search');btn.classList.add('on');btn.setAttribute('aria-expanded','true');
  findSize();FIND.h=b.offsetHeight;
  const q=b.getBoundingClientRect(),still=skStill()||avCut();
  FIND.from='inset('+(r.top-q.top)+'px '+(q.right-r.right)+'px '+(q.bottom-r.bottom)+'px '+(r.left-q.left)+'px round '+r.height/2+'px)';
  if(!still){
    const o={duration:340,easing:'cubic-bezier(.22,.9,.24,1)'},ic=w.querySelector('svg'),ir=ic.getBoundingClientRect();
    FIND.dx=r.left+r.width/2-ir.left-ir.width/2;
    FIND.an=[b.animate([{clipPath:FIND.from},{clipPath:'inset(0 round 27px)'}],o),d.animate([{opacity:0},{opacity:1}],{duration:260}),
      ic.animate([{translate:FIND.dx+'px 0'},{translate:'0 0'}],o),w.querySelector('input').animate([{opacity:0},{opacity:0,offset:.35},{opacity:1}],{duration:340})];
  }
  // o teclado sobe só depois: ao mesmo tempo, a página a encolher engasgava a animação
  clearTimeout(FIND.t);FIND.t=setTimeout(()=>{if(findOn())document.getElementById('search-input').focus({preventScroll:true});},still?0:300);
}
function findClose(){
  if(!findOn())return;
  const b=FIND.box,d=FIND.dim,si=document.getElementById('search-input'),btn=document.getElementById('tb-search-btn');
  FIND.out=true;clearTimeout(FIND.t);clearTimeout(_gsT);b.inert=true;si.blur();
  document.querySelector('.topbar').classList.remove('m-search');btn.classList.remove('on');btn.setAttribute('aria-expanded','false');
  if(skStill()||avCut()||document.hidden)return findEnd();
  const q=b.getBoundingClientRect(),r=btn.getBoundingClientRect(),o={duration:230,easing:'cubic-bezier(.4,0,.3,1)',fill:'forwards'};
  if(!r.width)return findEnd();
  FIND.an.forEach(a=>a.cancel());
  const to='inset('+(r.top-q.top)+'px '+(q.right-r.right)+'px '+(q.bottom-r.bottom)+'px '+(r.left-q.left)+'px round '+r.height/2+'px)';
  FIND.an=[b.animate([{clipPath:'inset(0 round 27px)'},{clipPath:to}],o),d.animate([{opacity:1},{opacity:0}],o),b.querySelector('.search-wrap>svg').animate([{translate:'0 0'},{translate:(FIND.dx||0)+'px 0'}],o),
    b.querySelector('input').animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'})];
  FIND.t=setTimeout(findEnd,235);
}
// arruma tudo de uma vez (fim da animação, bloquear, ecrã que passou a largo): o que se escreveu e os resultados não ficam na página
function findEnd(){
  const b=FIND.box;if(!b)return;clearTimeout(FIND.t);
  const [w0,r0,wp,rp]=FIND.home,w=b.querySelector('.search-wrap'),res=document.getElementById('global-search-results');
  FIND.an.forEach(a=>a.cancel());wp.insertBefore(w,w0);rp.insertBefore(res,r0);b.remove();FIND.dim.remove();
  document.querySelector('.topbar').classList.remove('m-search');document.getElementById('tb-search-btn').classList.remove('on');
  Object.assign(FIND,{box:null,dim:null,home:null,an:[],out:false,quiet:true});closeGlobalSearch();FIND.quiet=false;
}
// os resultados mudaram: o balão cresce ou encolhe até ao tamanho novo (o tamanho muda logo; o que se anima é só o recorte)
function findGrow(){
  const b=FIND.box;if(!findOn())return;
  const was=FIND.h;b.style.minHeight='';const now=FIND.h=b.offsetHeight;if(Math.abs(was-now)<2||skStill()||avCut())return;
  if(FIND.gr)FIND.gr.cancel();if(now<was)b.style.minHeight=was+'px';
  const k=h=>({clipPath:'inset(0 0 '+Math.max(0,h)+'px 0 round 27px)'});
  const a=FIND.gr=b.animate([k(now-was),k(was-now)],{duration:240,easing:'cubic-bezier(.22,.9,.24,1)'});
  a.onfinish=()=>{if(FIND.gr===a){FIND.gr=null;b.style.minHeight='';}};
}
avAllow('findClose');
if(window.visualViewport)visualViewport.addEventListener('resize',findSize);
window.addEventListener('resize',()=>{if(FIND.box&&!document.getElementById('tb-search-btn').getClientRects().length)findEnd();});
avHook('lock','before',findEnd);
avHook('lock','before',()=>{fxMagOff();document.querySelectorAll('.fx-bar').forEach(fxBarEnd);});

/* ── modo que alastra ── */
function fxTheme(run){
  const b=AVM.tap;
  if(skStill()||document.hidden||!document.startViewTransition||!b||!b.isConnected||performance.now()-AVM.tapT>1000)return run();
  const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.documentElement;
  h.style.setProperty('--vx',x+'px');h.style.setProperty('--vy',y+'px');h.style.setProperty('--vr',Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+'px');
  h.classList.add('fx-wipe');
  const t=FX.vt=document.startViewTransition(run);t.ready.catch(()=>{});
  t.finished.catch(()=>{}).then(()=>{if(FX.vt!==t)return;FX.vt=null;h.classList.remove('fx-wipe');['--vx','--vy','--vr'].forEach(k=>h.style.removeProperty(k));});
}
function skModeTap(mode){if((currentTheme==='light')===(mode==='light'))return;fxTheme(()=>setSkinMode(mode));}
avAllow('skModeTap');

/* ── números que rolam ── (o texto do elemento é sempre o valor certo; o antigo só se vê a sair) */
const FX_NUM=700;
function fxNum(el,key,v){
  const now=performance.now(),p=FX.num[key];
  if(!p||p.v!==v)FX.num[key]={v,old:p?p.v:'',t:now};
  const n=FX.num[key],gone=now-n.t;if(gone>FX_NUM||skStill()||!/\d/.test(v))return;
  const o=n.old.replace(/\D/g,''),d=v.replace(/\D/g,'');let i=0;
  el.innerHTML=[...v].map(c=>{
    if(!/\d/.test(c))return esc(c);
    const q=o[o.length-d.length+i]||'0',k=i++;
    return q===c?c:'<span class="fx-d" data-o="'+q+'" style="animation-delay:'+Math.round(k*45-gone)+'ms">'+c+'</span>';
  }).join('');
}

/* ── palavra-passe que se forma ── para logo se o campo mudar (voltar a esconder, bloquear) */
function fxDecode(el,txt){
  if(skStill()||avCut()||document.hidden||!txt||txt.length>80)return;
  const A='#%&*+=?@$<>/0123456789',t0=performance.now(),ms=Math.min(460,160+txt.length*16),c=[...txt];let last=txt;
  const step=now=>{
    if(!el.isConnected||el.textContent!==last)return;
    const k=Math.floor((now-t0)/ms*c.length);
    last=k>=c.length?txt:c.map((x,i)=>i<k||x===' '?x:A[Math.floor(Math.random()*A.length)]).join('');
    el.textContent=last;if(k<c.length)requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ── linha que se fecha ── */
function fxGone(L,left){
  if(!L.length||L.length>3)return;   // muitas de uma vez é outra lista, não um apagar
  L.forEach(w=>{
    const g=w.e.cloneNode(true);g.classList.add('fx-gone');g.inert=true;g.setAttribute('aria-hidden','true');
    [g,...g.querySelectorAll('*')].forEach(e=>{e.removeAttribute('id');e.removeAttribute('data-act');e.removeAttribute('data-k');});
    g.style.cssText='left:'+w.x+'px;top:'+w.y+'px;width:'+w.w+'px;height:'+w.h+'px'+(w.over?';z-index:210':'');
    document.body.appendChild(g);setTimeout(()=>g.remove(),240);
  });
}
avHook('lock','before',()=>{FX.num={};if(FX.vt)try{FX.vt.skipTransition();}catch(e){}document.querySelectorAll('.fx-gone').forEach(g=>g.remove());});
