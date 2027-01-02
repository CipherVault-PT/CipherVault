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
const FIND={box:null,dim:null,home:null,an:[],gr:null,t:0,h:0,out:false};
const FIND_MS=820,FIND_H=54,findOn=()=>!!FIND.box&&!FIND.out;
// as formas por que a cápsula passa, medidas a partir da lupa: botão → bola à volta dela → cápsula inteira → balão com resultados
function findGeo(){
  const b=FIND.box,w=b.querySelector('.search-wrap'),r=document.getElementById('tb-search-btn').getBoundingClientRect(),q=b.getBoundingClientRect(),ic=w.querySelector('svg'),c=r.left+r.width/2-q.left,R=FIND_H/2,low=Math.max(0,q.height-FIND_H);
  return{ic,inp:w.querySelector('input'),x:w.querySelector('button'),dx:c-FIND_H/2,dy:r.top+r.height/2-q.top-FIND_H/2,cut:c,
    btn:{c:[r.top-q.top,q.right-r.right,q.bottom-r.bottom,r.left-q.left],r:11},ball:{c:[0,Math.max(0,q.width-c-R),low,Math.max(0,c-R)],r:R},full:{c:[0,0,low,0],r:R},all:{c:[0,0,0,0],r:R}};
}
// o contorno acompanha a forma: o balão é da cor do contorno e o fundo, por dentro, é recortado um ponto mais apertado
function findClip(K,o){
  const k=n=>K.map(({c,r,...x})=>({...x,clipPath:'inset('+c.map(v=>v+n+'px').join(' ')+' round '+(r-n)+'px)'}));
  return[FIND.box.animate(k(0),o),FIND.box.animate(k(1),{...o,pseudoElement:'::before'})];
}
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
  const still=skStill()||avCut();
  if(!still){
    // em dois tempos: a lupa vira bola e a cápsula estende-se com a lupa parada; só depois ela desliza para a esquerda e o texto aparece atrás dela
    const g=findGeo(),o={duration:FIND_MS,fill:'backwards'},slide='cubic-bezier(.5,0,.15,1)',L=.5;
    FIND.an=[...findClip([{...g.btn,offset:0,easing:'cubic-bezier(.3,0,.3,1)'},{...g.ball,offset:.18,easing:'cubic-bezier(.45,0,.15,1)'},{...g.full,offset:.62},{...g.full,offset:1}],o),
      d.animate([{opacity:0},{opacity:1}],{duration:420}),
      g.ic.animate([{translate:g.dx+'px '+g.dy+'px'},{translate:g.dx+'px 0',offset:.18},{translate:g.dx+'px 0',offset:L,easing:slide},{translate:'0 0'}],o),
      g.inp.animate([{clipPath:'inset(0 0 0 '+g.cut+'px)',opacity:0},{clipPath:'inset(0 0 0 '+g.cut+'px)',opacity:0,offset:L,easing:slide},{clipPath:'inset(0)',opacity:1}],o),
      g.x.animate([{opacity:0},{opacity:0,offset:.7},{opacity:1}],o)];
  }
  // o teclado sobe só depois: ao mesmo tempo, a página a encolher engasgava a animação
  clearTimeout(FIND.t);FIND.t=setTimeout(()=>{if(findOn())document.getElementById('search-input').focus({preventScroll:true});},still?0:FIND_MS+20);
}
function findClose(){
  if(!findOn())return;
  const b=FIND.box,d=FIND.dim,si=document.getElementById('search-input'),btn=document.getElementById('tb-search-btn');
  FIND.out=true;clearTimeout(FIND.t);clearTimeout(_gsT);b.inert=true;si.blur();
  document.querySelector('.topbar').classList.remove('m-search');btn.classList.remove('on');btn.setAttribute('aria-expanded','false');
  if(skStill()||avCut()||document.hidden)return findEnd();
  if(!btn.getClientRects().length)return findEnd();
  // o caminho inverso, mais depressa: os resultados sobem, a lupa volta ao sítio e a cápsula fecha-se nela
  const g=findGeo(),tall=b.offsetHeight>70,ms=tall?430:330,o={duration:ms,fill:'both'},e='cubic-bezier(.45,0,.2,1)';
  FIND.an.forEach(a=>a.cancel());if(FIND.gr)FIND.gr.cancel();
  FIND.an=[...findClip([{...g.all,offset:0,easing:e},...(tall?[{...g.full,offset:.3,easing:e}]:[]),{...g.ball,offset:.85,easing:'ease-out'},{...g.btn,offset:1}],o),d.animate([{opacity:1},{opacity:0}],o),
    g.ic.animate([{translate:'0 0',easing:e},{translate:g.dx+'px 0',offset:.75},{translate:g.dx+'px 0',offset:.85},{translate:g.dx+'px '+g.dy+'px'}],o),
    g.inp.animate([{opacity:1},{opacity:0,offset:.3},{opacity:0}],o),g.x.animate([{opacity:1},{opacity:0,offset:.3},{opacity:0}],o)];
  FIND.t=setTimeout(findEnd,ms);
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
  const k=h=>({c:[0,0,Math.max(0,h),0],r:FIND_H/2}),[a,z]=findClip([k(now-was),k(was-now)],{duration:240,easing:'cubic-bezier(.22,.9,.24,1)'});FIND.gr={cancel(){a.cancel();z.cancel();}};const me=FIND.gr;
  a.onfinish=()=>{if(FIND.gr===me){FIND.gr=null;b.style.minHeight='';}};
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
