/* ══ EFEITOS — resposta ao toque ══
   fxPill    a marca do escolhido estica-se até ao novo e só depois larga o antigo (abas e escolhas de duas ou três)
   fxMag     o botão principal inclina-se para o dedo enquanto está premido (ou para o rato, por cima)
   fxBub     o número por cima de uma barra de arrastar balança com a velocidade do dedo
   fxBar     o botão em que se tocou passa a barra de progresso e volta a botão no fim
   findOpen  no telemóvel a lupa estica-se e torna-se o balão da pesquisa
   fxTheme   o modo claro ou escuro alastra como tinta a partir do botão
   fxNum     os totais das subscrições rolam quando mudam
   fxDecode  a palavra-passe forma-se letra a letra quando se mostra
   fxGone    a linha apagada dobra-se no sítio dela
   fxCheck   o círculo desenha-se, depois o visto, e solta-se um anel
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
  const boxes=document.querySelectorAll('#settings-overlay .s-seg,[data-sec="idioma"] .sk-seg,.pwgen-mode-tabs');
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
  b.classList.add('off');b.style.translate=b.style.rotate='';const t=b.querySelector(':scope>.fx-in');if(t)t.style.translate='';
  setTimeout(()=>{if(FX.mag!==b){b.classList.remove('fx-mag','off');fxMagOut(b);}},460);
}
// o conteúdo do botão entra num invólucro só enquanto dura o efeito; sai antes de qualquer ação lhe mexer
function fxMagIn(b){let t=b.querySelector(':scope>.fx-in');if(!t){t=document.createElement('span');t.className='fx-in';t.append(...b.childNodes);b.append(t);}return t;}
function fxMagOut(b){const t=b&&b.querySelector(':scope>.fx-in');if(t)t.replaceWith(...t.childNodes);}
function fxMag(e){
  const touch=e.pointerType!=='mouse';
  if(touch&&e.type==='pointermove'&&!FX.mag)return;
  const b=e.target.closest&&e.target.closest('.btn-gold,.lk-enter');
  if(FX.mag&&(b!==FX.mag||b.disabled))fxMagOff();
  if(!b||b.disabled||b.matches('.av-busy,.av-ok,.fx-bar,[data-hold]')||skStill())return;
  const r=b.getBoundingClientRect(),cl=v=>Math.max(-1,Math.min(1,v)),x=cl((e.clientX-r.left)/r.width*2-1),y=cl((e.clientY-r.top)/r.height*2-1);
  FX.mag=b;b.classList.remove('off');b.classList.add('fx-mag');
  b.style.translate=(x*6).toFixed(1)+'px '+(y*4).toFixed(1)+'px';b.style.rotate=(x*Math.min(4.5,620/r.width)).toFixed(2)+'deg';
  if(touch)fxMagIn(b).style.translate=(x*5).toFixed(1)+'px '+(y*3).toFixed(1)+'px';
}
window.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.fx-mag');if(b)fxMagOut(b);},true);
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
  if(o.x!==null&&!skStill()){const v=(x-o.x)/Math.max(8,now-o.t);o.el.classList.remove('rest');o.el.style.rotate=Math.max(-38,Math.min(38,-v*34)).toFixed(1)+'deg';}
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
const FIND_MS=500,FIND_H=54,findOn=()=>!!FIND.box&&!FIND.out;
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
      d.animate([{opacity:0},{opacity:1}],{duration:300}),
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
  const g=findGeo(),tall=b.offsetHeight>70,ms=tall?330:250,o={duration:ms,fill:'both'},e='cubic-bezier(.45,0,.2,1)';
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
  const r=b.getBoundingClientRect(),h=document.documentElement;
  let ink=null;h.classList.add('fx-wipe');
  const t=FX.vt=document.startViewTransition(async()=>{
    run();void document.body.offsetWidth;   // cada estilo tem as suas letras: espera por elas, senão a tinta mostrava umas e trocava a seguir
    if(document.fonts&&document.fonts.status==='loading')await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,300))]);
  });
  avVTGuard(t,2600);
  t.ready.then(()=>{ink=h.animate(fxInk(r.left+r.width/2,r.top+r.height/2,innerWidth,innerHeight),{duration:900,fill:'both',pseudoElement:'::view-transition-new(root)'});}).catch(()=>{});
  // a tinta apaga-se no fim: com «fill» ficava presa à página e voltava a aparecer na transição seguinte
  t.finished.catch(()=>{}).then(()=>{if(ink)ink.cancel();if(FX.vt!==t)return;FX.vt=null;h.classList.remove('fx-wipe');});
}
// mancha de tinta: uma nódoa de bordo irregular que cresce, com salpicos que saem à frente e são engolidos por ela.
// Todas as imagens têm os mesmos pontos pela mesma ordem, para o browser poder ligar umas às outras
function fxInk(x,y,W,H){
  const N=20,B=26,D=18,M=Math.hypot(Math.max(x,W-x),Math.max(y,H-y))*1.16,R=Math.random,f=n=>n.toFixed(1),K=.5523;
  const slow=[R()*6,R()*6],bump=Array.from({length:B},(_,i)=>({a:(i+R()*.7)/B*6.283,d:.9+R()*.1,s:.55+R()*.7})),
    drop=Array.from({length:D},(_,i)=>({a:(i+R()*.8)/D*6.283,d:.16+R()*.72,s:5+R()*13,t:R()*.16}));
  const blob=p=>{   // curva fechada e suave pelos N pontos
    let s='M'+f(p[0][0])+' '+f(p[0][1]);
    for(let i=0;i<N;i++){const a=p[(i+N-1)%N],b=p[i],c=p[(i+1)%N],d=p[(i+2)%N];s+='C'+[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]].map(f).join(' ');}
    return s+'Z';
  };
  const ball=(cx,cy,r)=>{const k=r*K;return'M'+f(cx+r)+' '+f(cy)+'C'+[cx+r,cy+k,cx+k,cy+r,cx,cy+r].map(f).join(' ')+'C'+[cx-k,cy+r,cx-r,cy+k,cx-r,cy].map(f).join(' ')+'C'+[cx-r,cy-k,cx-k,cy-r,cx,cy-r].map(f).join(' ')+'C'+[cx+k,cy-r,cx+r,cy-k,cx+r,cy].map(f).join(' ')+'Z';};
  const F=16,out=[];
  for(let q=0;q<=F;q++){
    const t=q/F,g=t*t*(1.9-.9*t),r=M*g,wave=a=>r*(.95+.06*Math.sin(3*a+slow[0])+.045*Math.sin(5*a+slow[1]));
    const p=Array.from({length:N},(_,i)=>{const a=i/N*6.283,w=wave(a);return[x+Math.cos(a)*w,y+Math.sin(a)*w];});
    const edge=bump.map((b,i)=>{const w=wave(b.a)*b.d;return ball(x+Math.cos(b.a)*w,y+Math.sin(b.a)*w,Math.min(r*.2,44)*b.s*(.85+.15*Math.sin(8*t+i)));}).join('');
    out.push({clipPath:"path('"+blob(p)+edge+drop.map(d=>{const u=Math.max(0,Math.min(1,(t-d.t)/.42)),o=1-(1-u)**3,z=d.s*Math.min(1,u*2.2)*(1+t);return ball(x+Math.cos(d.a)*d.d*M*.82*o,y+Math.sin(d.a)*d.d*M*.82*o,z);}).join('')+"')"});
  }
  return out;
}
function skModeTap(mode){if((currentTheme==='light')===(mode==='light'))return;fxTheme(()=>setSkinMode(mode));}
function skSkinTap(s){if(s===avSkin())return;fxTheme(()=>setSkin(s));}
avAllow('skModeTap','skSkinTap');

/* ── números que rolam ── (o texto do elemento é sempre o valor certo; o antigo só se vê a sair) */
const FX_NUM=1150;
function fxNum(el,key,v){
  const now=performance.now(),p=FX.num[key];
  if(!p||p.v!==v)FX.num[key]={v,old:p?p.v:'',t:now};
  const n=FX.num[key],gone=now-n.t;if(gone>FX_NUM||skStill()||!/\d/.test(v))return;
  // cada algarismo passa por todos os que estão pelo meio; os da direita dão mais voltas e param por último, como num conta-quilómetros
  const o=n.old.replace(/\D/g,''),d=v.replace(/\D/g,''),up=+d>=+(o||0)?1:-1;let i=0,go=o.length===d.length?0:1;
  el.innerHTML=[...v].map(c=>{
    if(!/\d/.test(c))return esc(c);
    const q=+(o[o.length-d.length+i]||0),k=i++;if(q!==+c)go=1;if(!go)return c;   // antes do primeiro que muda, ficam quietos
    const steps=((+c-q)*up+10)%10+(k>1?10:0);if(!steps)return c;
    const s=Array.from({length:steps+1},(_,j)=>((q+up*j)%10+10)%10);if(up<0)s.reverse();
    return '<span class="fx-d'+(up<0?' dn':'')+'" data-o="'+s.join('\n')+'" style="--n:'+steps+';--dl:'+Math.round(k*55-gone)+'ms;--du:'+(620+Math.min(k,4)*80)+'ms">'+c+'</span>';
  }).join('');
  clearTimeout(n.c);n.c=setTimeout(()=>{if(el.isConnected&&el.textContent===v&&el.querySelector('.fx-d'))el.textContent=v;},FX_NUM-gone+20);
}

/* ── palavra-passe que se forma ── para logo se o campo mudar (voltar a esconder, bloquear) */
function fxDecode(el,txt){
  if(skStill()||avCut()||document.hidden||!txt||txt.length>80)return;
  // símbolos na cor de destaque, mais apagados à direita; as letras certas assentam da esquerda para a direita e escurecem
  const A='#%&*+=?@$<>/0123456789',c=[...txt],n=c.length,ms=Math.min(820,280+n*34),t0=performance.now(),rnd=()=>A[Math.floor(Math.random()*A.length)];
  const s=c.map(x=>{const e=document.createElement('span');e.className='fx-c';e.textContent=x===' '?x:rnd();return e;});
  el.replaceChildren(...s);let turn=0;
  const step=now=>{
    if(s[0].parentNode!==el)return;   // o campo mudou (esconder, bloquear): acabou
    const t=(now-t0)/ms,k=Math.floor((t-.12)/.88*n),swap=now-turn>42;if(swap)turn=now;
    s.forEach((e,i)=>{
      if(i<k){if(!e.ok){e.ok=1;e.textContent=c[i];e.classList.add('ok');e.style.opacity='';}return;}
      if(swap&&c[i]!==' ')e.textContent=rnd();
      e.style.opacity=Math.max(.15,Math.min(1,t*6)*(1-(i-Math.max(k,0))/n*.75)).toFixed(2);
    });
    if(k<n)requestAnimationFrame(step);else setTimeout(()=>{if(s[0].parentNode===el)el.textContent=txt;},260);
  };
  step(t0);requestAnimationFrame(step);
}

/* ── linha que se dobra ── como papel, para cima; as de baixo sobem com ela */
const FX_FOLD=400;
function fxGone(L,left){
  if(!L.length||L.length>3)return;   // muitas de uma vez é outra lista, não um apagar
  L.forEach(w=>{
    const g=w.e.cloneNode(true);g.classList.add('fx-gone');g.inert=true;g.setAttribute('aria-hidden','true');
    [g,...g.querySelectorAll('*')].forEach(e=>{e.removeAttribute('id');e.removeAttribute('data-act');e.removeAttribute('data-k');});
    g.style.cssText='position:fixed;margin:0;overflow:hidden;transform-origin:50% 0;left:'+w.x+'px;top:'+w.y+'px;width:'+w.w+'px;height:'+w.h+'px'+(w.over?';z-index:210':'');
    const f=document.createElement('i');f.className='fx-fold';f.style.setProperty('display','block','important');g.appendChild(f);   // a sombra da dobra
    // fica na lista de onde saiu, para manter o aspeto dela; se algum antepassado deslocar o «fixed», acerta-se
    (w.p&&w.p.isConnected?w.p:document.body).appendChild(g);
    const r=g.getBoundingClientRect();if(Math.abs(r.left-w.x)>1||Math.abs(r.top-w.y)>1){g.style.left=2*w.x-r.left+'px';g.style.top=2*w.y-r.top+'px';}
    // pelo JS e não em CSS: as linhas das listas têm as animações de CSS desligadas, e a dobra não chegava a acontecer
    const P='perspective(620px) rotateX(';
    g.animate([{transform:P+'0deg)',opacity:1},{transform:P+'0deg)',opacity:1,offset:.12,easing:'cubic-bezier(.45,0,.3,1)'},{transform:P+'-80deg)',opacity:1,offset:.93},{transform:P+'-89deg)',opacity:0}],{duration:FX_FOLD,fill:'forwards'});
    f.animate([{opacity:.3},{opacity:1}],{duration:FX_FOLD,easing:'ease-in',fill:'both'});
    setTimeout(()=>g.remove(),FX_FOLD+20);
  });
}
avHook('lock','before',()=>{FX.num={};if(FX.vt)try{FX.vt.skipTransition();}catch(e){}document.querySelectorAll('.fx-gone').forEach(g=>g.remove());});

/* ── visto ── */
const FX_CK='<svg class="fx-ck" viewBox="0 0 24 24" aria-hidden="true"><circle class="h" cx="12" cy="12" r="9.5"/><circle class="t" cx="12" cy="12" r="9.5"/><circle class="c" cx="12" cy="12" r="9.5" pathLength="1"/><path d="M7.6 12.4l3 3 5.8-6.2" pathLength="1"/></svg>';
function fxCheck(el){fxUncheck(el);el.insertAdjacentHTML('beforeend',FX_CK);}
function fxUncheck(el){el.querySelectorAll(':scope>.fx-ck').forEach(x=>x.remove());}
