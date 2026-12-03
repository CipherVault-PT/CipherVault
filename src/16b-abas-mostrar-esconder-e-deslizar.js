/* ══ v9.84 — ⚙ MOSTRAR / ESCONDER ABAS (esconder ≠ apagar · a Aurora vê tudo) ══ */
const AV_GROUPS=[['dashboard','📊',['Dashboard','Dashboard'],['sempre visível','always visible']],['cofre','🔐',['Cofre','Vault'],['passwords e 2FA','passwords and 2FA']],['cards','💳',['Cartões','Cards'],['bancários e de loja','bank and store']],['docs','📁',['Documentos','Documents'],['documentos, notas, info','documents, notes, info']],['bens','🏠',['Bens','Assets'],['garantias, veículos, datas','warranties, vehicles, dates']],['archive','📦',['Arquivo','Archive'],['arquivo e reciclagem','archive and trash']]];
function avHiddenTabs(){try{const a=JSON.parse(localStorage.getItem('av_hidden_tabs')||'[]');return Array.isArray(a)?a.filter(g=>g!=='dashboard'&&TAB_GROUPS[g]):[];}catch(e){return [];}}
function avHideLock(){try{return localStorage.getItem('av_hide_lock')!=='0';}catch(e){return true;}}
function avTabHidden(tab){if(!tab)return false;try{return avHiddenTabs().includes(groupOfTab(tab));}catch(e){return false;}}
function avApplyHidden(){
  const hid=avHiddenTabs();
  Object.keys(TAB_GROUPS).forEach(g=>{const b=document.getElementById('grp-btn-'+g);if(b)b.classList.toggle('av-hid',hid.includes(g));});
  try{if(hid.includes(currentGroup)&&typeof masterKey!=='undefined'&&masterKey)switchGroup('dashboard');}catch(e){}
}
function avTabsClose(){const p=document.getElementById('av-tabs-pop'),d=document.getElementById('av-tabs-dim');if(p)p.classList.remove('open');if(d)d.classList.remove('open');const g=document.getElementById('grp-gear');if(g)g.classList.remove('on');}
function avTabsPanel(e){
  if(e)e.stopPropagation();
  let p=document.getElementById('av-tabs-pop'),d=document.getElementById('av-tabs-dim');
  if(p&&p.classList.contains('open')){avTabsClose();return;}
  if(!p){d=document.createElement('div');d.id='av-tabs-dim';d.className='av-dim';d.onclick=avTabsClose;document.body.appendChild(d);
    p=document.createElement('div');p.id='av-tabs-pop';p.className='av-pop';document.body.appendChild(p);}
  avTabsRender();
  if(avIsDesk()){p.classList.remove('sheet');d.classList.remove('open');const g=document.getElementById('grp-gear').getBoundingClientRect();
    p.style.right='auto';p.style.bottom='auto';p.style.maxHeight=(innerHeight-20)+'px';p.style.overflowY='auto';
    p.classList.add('open');const h=p.offsetHeight,w=p.offsetWidth||380;
    let top=g.bottom+8,left=g.left-160;
    // sem espaço por baixo (o botão está no fundo da barra lateral dos estilos novos): abre ao lado do botão, para cima
    if(top+h>innerHeight-10){if(g.left<innerWidth/2&&g.right+10+w<=innerWidth-10){left=g.right+10;top=g.bottom-h;}else top=g.top-8-h;}
    p.style.top=Math.round(Math.max(10,Math.min(innerHeight-10-h,top)))+'px';p.style.left=Math.round(Math.max(10,Math.min(innerWidth-w-10,left)))+'px';}
  else{p.classList.add('sheet');p.style.top='auto';p.style.left='0';p.style.right='0';p.style.maxHeight='';p.style.overflowY='';d.classList.add('open');}
  p.classList.add('open');document.getElementById('grp-gear').classList.add('on');
}
function avTabsRender(){
  const p=document.getElementById('av-tabs-pop');if(!p)return;const en=avEn(),hid=avHiddenTabs(),simple=avMode()==='simple';
  p.innerHTML='<div class="av-grab"></div><h4>'+(en?'Visible tabs':'Abas visíveis')+'</h4>'
   +AV_GROUPS.map(([g,ic,n,sub])=>{const dash=g==='dashboard',byMode=simple&&(g==='bens'||g==='archive'),on=dash||!hid.includes(g);
     const s=dash?avT(sub):(byMode?(en?'hidden by Simple mode':'escondida pelo Modo Simples'):(on?avT(sub):(en?'hidden — nothing was deleted':'escondida — nada foi apagado')));
     return '<div class="av-tr'+(on?'':' off')+'" '+(dash?'':'data-act="avTabToggle" data-arg="'+esc(g)+'"')+' role="switch" aria-checked="'+on+'"><span class="ic">'+ic+'</span><span class="av-tr-t"><b>'+avT(n)+'</b><i>'+s+'</i></span><span class="av-sw'+(on?' on':'')+(dash?' lock':'')+'"></span></div>';}).join('')
   +'<div class="av-tr" data-act="avHideLockToggle" style="border-top:1px solid var(--border);margin-top:4px"><span class="ic">🔒</span><span class="av-tr-t"><b>'+(en?'Ask for fingerprint / PIN':'Pedir impressão digital / PIN')+'</b><i>'+(en?'to show a hidden tab again':'para voltar a mostrar uma aba escondida')+'</i></span><span class="av-sw'+(avHideLock()?' on':'')+'"></span></div>'
   +'<div class="av-tp-note">✨ '+(en?'<b>Aurora</b> still sees everything, even in hidden tabs.':'A <b>Aurora</b> continua a ver tudo, mesmo nas abas escondidas.')+'</div>';
}
async function avTabToggle(g){
  if(g==='dashboard')return;const hid=avHiddenTabs(),isHid=hid.includes(g),en=avEn();
  if(isHid&&avHideLock()){const ok=await avAuth(en?'To show a hidden tab':'Para voltar a mostrar uma aba escondida');if(!ok)return;}
  const nx=isHid?hid.filter(x=>x!==g):hid.concat([g]);
  try{localStorage.setItem('av_hidden_tabs',JSON.stringify(nx));}catch(e){}
  avApplyHidden();avTabsRender();try{avAddLabel();}catch(e){}
  const nm=avT((AV_GROUPS.find(x=>x[0]===g)||[])[2]);
  toast(isHid?(en?'«'+nm+'» is visible again.':'«'+nm+'» voltou a aparecer.'):(en?'«'+nm+'» hidden — nothing was deleted.':'«'+nm+'» escondida — nada foi apagado.'));
}
async function avHideLockToggle(){const on=avHideLock(),en=avEn();
  if(on){const ok=await avAuth(en?'To turn off this protection':'Para desligar esta proteção');if(!ok)return;}
  try{localStorage.setItem('av_hide_lock',on?'0':'1');}catch(e){}avTabsRender();}
document.addEventListener('click',e=>{const p=document.getElementById('av-tabs-pop');if(p&&p.classList.contains('open')&&!p.contains(e.target)&&!(e.target.closest&&e.target.closest('#grp-gear')))avTabsClose();});
(function(){
  if(typeof renderTabNav==='function'){const rt=renderTabNav;renderTabNav=function(){const r=rt.apply(this,arguments);try{const hid=avHiddenTabs();Object.keys(TAB_GROUPS).forEach(g=>{const b=document.getElementById('grp-btn-'+g);if(b)b.classList.toggle('av-hid',hid.includes(g));});}catch(e){}return r;};}
  if(typeof setLang==='function'){const sl=setLang;setLang=function(){const r=sl.apply(this,arguments);try{const g=document.getElementById('grp-gear');if(g){const l=avEn()?'Show / hide tabs':'Mostrar / esconder abas';g.title=l;g.setAttribute('aria-label',l);}avTabsRender();}catch(e){}return r;};}
  setTimeout(avApplyHidden,0);
})();

/* ══ v9.84 — DESLIZAR ENTRE ABAS (telemóvel): Parallax · Cartões em pilha · Revelação Aurora · Deslize suave ══ */
function avSwStyle(){try{const v=localStorage.getItem('av_swipe_style');return ['parallax','stack','reveal','fade','off'].includes(v)?v:'stack';}catch(e){return 'stack';}}
function avSetSwStyle(v){try{localStorage.setItem('av_swipe_style',v);}catch(e){}avRenderSettings();}
const AV_SW={cand:false,on:false,lock:null,sx:0,sy:0,t0:0,dir:0,p:0,out:null,inn:null,tg:null,fx:0,fy:0,top:0,reduce:false,anim:0};
const AV_SW_PROPS=['position','left','right','top','bottom','zIndex','overflow','background','animation','willChange','transform','filter','opacity','borderRadius','boxShadow','clipPath','transformOrigin','transition'];
function avSwGroups(){return Object.keys(TAB_GROUPS).filter(g=>{const b=document.getElementById('grp-btn-'+g);return b&&getComputedStyle(b).display!=='none';});}
function avSwBlocked(t){
  if(!avAppOpen()||presentationMode||avIsDesk())return true;
  if(document.querySelector('.modal-overlay.open,[id$="-overlay"].open,#av-add-pop.open,#av-tabs-pop.open,#av-auth.open,#tb-more-menu.open,#avt-root,#av-scan'))return true;
  const ap=document.getElementById('aurora-panel');if(ap&&ap.classList.contains('open')&&!ap.classList.contains('min'))return true;
  for(let el=t;el&&el!==document.body;el=el.parentElement){
    // campos de texto e barras deslizantes: o arrasto horizontal tem outro significado (mover o cursor, mudar o valor)
    if(el.tagName==='TEXTAREA'||el.isContentEditable)return true;
    if(el.tagName==='INPUT'&&!/^(checkbox|radio|button|submit|reset|color|file)$/i.test(el.type||''))return true;
    if(el.classList&&(el.classList.contains('tabs')||el.classList.contains('topbar')||el.id==='subtabs'))return true;
    const cs=getComputedStyle(el);if((cs.overflowX==='auto'||cs.overflowX==='scroll')&&el.scrollWidth>el.clientWidth+4)return true;
  }
  return false;
}
function avSwCleanup(done){
  const {out,inn}=AV_SW;
  (AV_SW.outEls||[]).concat([inn]).forEach(el=>{if(el)AV_SW_PROPS.concat(['width','margin','boxSizing']).forEach(k=>{if(k==='animation'&&(el===out||el===inn))return;el.style[k]='';});});
  if(inn&&!done){inn.classList.remove('av-sw-still');if(inn!==out)inn.classList.remove('active');}
  (AV_SW.clones||[]).forEach(c=>c.remove());AV_SW.clones=[];
  const ring=document.getElementById('av-sw-ring');if(ring)ring.style.opacity=0;const dim=document.getElementById('av-sw-dim');if(dim)dim.style.display='none';
  try{if(AV_SW.bgRun){AV_SW.bgRun=false;AuroraBG.start();}}catch(e){}
}
/* ── deslizar (v9.89): a página acompanha um pouco o dedo; ao largar, o browser anima fotografias exatas das duas páginas ── */
const AV_G={cand:false,lock:null,sx:0,sy:0,t0:0,dx:0,dir:0,el:null,raf:0,busy:false};
function avGestTarget(dir){const gs=avSwGroups(),i=gs.indexOf(currentGroup),j=i+dir;return (i<0||j<0||j>=gs.length)?null:gs[j];}
function avGestPeek(){AV_G.raf=0;if(!AV_G.els||!AV_G.els.length)return;const W=innerWidth,d=AV_G.dx,has=!!avGestTarget(d<0?1:-1);let x;
  if(has){const lim=W*0.42;x=d*0.6;if(Math.abs(x)>lim)x=Math.sign(x)*(lim+(Math.abs(x)-lim)*0.15);}else x=Math.sign(d)*Math.min(48,Math.abs(d)*0.12);
  AV_G.els.forEach(el=>el.style.transform='translateX('+x.toFixed(1)+'px)');}
// Scroll: o fundo animado para enquanto a página se mexe (é o que mais pesa num telemóvel lento) e retoma logo a seguir
{let held=false,t=0;
  addEventListener('scroll',()=>{
    if(!held&&typeof AuroraBG!=='undefined'&&AuroraBG.isRunning()&&!AV_G.bgHeld){AuroraBG.stop();held=true;}
    clearTimeout(t);t=setTimeout(()=>{if(held){held=false;if(!AV_G.bgHeld&&!document.hidden)AuroraBG.start();}},180);
  },{passive:true,capture:true});}
function avBgHold(on){try{if(typeof AuroraBG==='undefined')return;if(on){if(!AV_G.bgHeld&&AuroraBG.isRunning()){AuroraBG.stop();AV_G.bgHeld=true;}}else if(AV_G.bgHeld){AV_G.bgHeld=false;AuroraBG.start();}}catch(e){}}
function avGestReset(anim){if(anim)setTimeout(()=>{if(!AV_G.busy)avBgHold(false);},230);const els=AV_G.els||[];els.forEach(el=>{if(anim){el.style.transition='transform .2s cubic-bezier(.2,.8,.2,1)';el.style.transform='';setTimeout(()=>{el.style.transition='';el.style.willChange='';},220);}else{el.style.transition='';el.style.transform='';el.style.willChange='';}});AV_G.els=[];AV_G.el=null;}
function avVTok(){return !!document.startViewTransition&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)&&avSwStyle()!=='off';}
function avVTRun(run,dir,kind,fx,fy){
  const root=document.documentElement,st=kind==='tap'?'tap':avSwStyle();
  if(!avVTok()){run();avBgHold(false);return;}
  const tok=(AV_G.tok=(AV_G.tok||0)+1);AV_G.busy=true;avBgHold(true);
  root.style.setProperty('--avd',String(dir));
  fx=fx||innerWidth*(dir>0?0.8:0.2);fy=fy||innerHeight*0.6;
  root.style.setProperty('--avx',Math.round(fx)+'px');root.style.setProperty('--avy',Math.round(fy)+'px');
  root.style.setProperty('--avr',Math.ceil(Math.hypot(Math.max(fx,innerWidth-fx),Math.max(fy,innerHeight-fy))*1.05)+'px');
  root.classList.remove('av-vt-parallax','av-vt-stack','av-vt-reveal','av-vt-fade','av-vt-tap');root.classList.add('av-vt','av-vt-'+st);
  let ring=null;
  const vt=document.startViewTransition(()=>{run();
    try{window.__aurFabRaw&&window.__aurFabRaw();}catch(e){}
    {const nt=document.getElementById('tab-'+avCurTab);if(nt)nt.style.animation='none';}  /* sem animação de entrada nesta troca — limpa-se sozinha na troca seguinte */
    if(st==='reveal'){const R=parseFloat(root.style.getPropertyValue('--avr'))||600;ring=document.createElement('div');ring.className='av-vt-ring';Object.assign(ring.style,{left:(fx-R)+'px',top:(fy-R)+'px',width:(2*R)+'px',height:(2*R)+'px'});document.body.appendChild(ring);}});
  AV_G.vt=vt;
  const done=()=>{if(ring)ring.remove();if(AV_G.tok!==tok)return;root.classList.remove('av-vt','av-vt-parallax','av-vt-stack','av-vt-reveal','av-vt-fade','av-vt-tap');AV_G.busy=false;AV_G.vt=null;AV_G.lock=null;avBgHold(false);try{aurFab();}catch(e){}};
  vt.finished.then(done,done);
}
function avGestGo(dir){
  const tg=avGestTarget(dir);if(!tg){avGestReset(true);return;}
  avVTRun(()=>{avGestReset(false);switchGroup(tg);try{window.scrollTo(0,0);}catch(e){}},dir,'swipe',AV_G.fx,AV_G.fy);
}
/* toques nas abas e sub-abas (telemóvel): o mesmo sem piscar, com um deslize curto na direção certa */
document.addEventListener('click',e=>{
  const b=e.target&&e.target.closest&&e.target.closest('#app>.tabs .tab-btn[id^="grp-btn-"],#subtabs .subtab-btn');
  if(!b||!avVTok()||!avAppOpen()||avIsDesk())return;
  let run,dir;
  if(b.id.indexOf('grp-btn-')===0){const g=b.id.slice(8);if(g===currentGroup)return;const gs=Object.keys(TAB_GROUPS);dir=gs.indexOf(g)>gs.indexOf(currentGroup)?1:-1;run=()=>switchGroup(g);}
  else{const leaf=b.id.slice(8);if(leaf===avCurTab||!TAB_GROUPS[currentGroup])return;const lv=TAB_GROUPS[currentGroup];dir=lv.indexOf(leaf)>lv.indexOf(avCurTab)?1:-1;run=()=>switchTab(leaf);}
  e.preventDefault();e.stopImmediatePropagation();avVTRun(run,dir,'tap');
},true);
/* ── v9.93: O DEDO CONTROLA A TRANSIÇÃO — a aba nova entra/revela-se ao ritmo do dedo (fotografias exatas: nada estica nem pisca);
      ao largar completa-se ou volta atrás. Na Revelação Aurora o círculo nasce onde tocaste. ── */
const AV_S={on:false,vt:null,anims:null,ring:null,p:0,want:null,intent:null,from:null,sy:0,tg:null,dir:0,tok:0,tw:0};
const AV_SCR_W=0.85;   // fração da largura do ecrã que corresponde à transição completa
function avScrubSet(p){AV_S.p=Math.max(0,Math.min(1,p));if(!AV_S.anims)return;
  AV_S.anims.forEach(a=>{try{const tm=a.effect.getTiming();a.currentTime=(tm.delay||0)+AV_S.p*(tm.duration||0);}catch(e){}});}
function avScrubStart(dir){
  const tg=avGestTarget(dir);if(!tg||!avVTok())return false;
  const st=avSwStyle(),root=document.documentElement,fx=AV_G.sx,fy=AV_G.sy;
  const tok=++AV_S.tok;Object.assign(AV_S,{on:true,vt:null,anims:null,ring:null,p:0,want:null,intent:null,from:{g:currentGroup,t:avCurTab},sy:window.scrollY||0,tg,dir});
  AV_G.busy=true;avBgHold(true);
  root.style.setProperty('--avd',String(dir));root.style.setProperty('--avx',Math.round(fx)+'px');root.style.setProperty('--avy',Math.round(fy)+'px');
  root.style.setProperty('--avr',Math.ceil(Math.hypot(Math.max(fx,innerWidth-fx),Math.max(fy,innerHeight-fy))*1.05)+'px');
  root.classList.remove('av-vt-parallax','av-vt-stack','av-vt-reveal','av-vt-fade','av-vt-tap');root.classList.add('av-vt','av-vt-'+st,'av-vt-scrub');
  const vt=document.startViewTransition(()=>{
    switchGroup(tg);const nt=document.getElementById('tab-'+avCurTab);if(nt)nt.style.animation='none';try{window.scrollTo(0,0);}catch(e){}
    try{window.__aurFabRaw&&window.__aurFabRaw();}catch(e){}
    if(st==='reveal'){const R=parseFloat(root.style.getPropertyValue('--avr'))||600;const ring=document.createElement('div');ring.className='av-vt-ring';Object.assign(ring.style,{left:(fx-R)+'px',top:(fy-R)+'px',width:(2*R)+'px',height:(2*R)+'px'});document.body.appendChild(ring);AV_S.ring=ring;}});
  AV_S.vt=vt;
  vt.ready.then(()=>{if(AV_S.tok!==tok)return;
    AV_S.anims=document.getAnimations().filter(a=>a.effect&&/::view-transition/.test(a.effect.pseudoElement||''));
    AV_S.anims.forEach(a=>a.pause());avScrubSet(AV_S.p);if(AV_S.want!==null)avScrubRelease(AV_S.want);}).catch(()=>{});
  const done=()=>{if(AV_S.ring&&AV_S.tok===tok){AV_S.ring.remove();AV_S.ring=null;}if(AV_S.tok!==tok)return;
    root.classList.remove('av-vt','av-vt-parallax','av-vt-stack','av-vt-reveal','av-vt-fade','av-vt-tap','av-vt-scrub');
    AV_S.on=false;AV_S.vt=null;AV_S.anims=null;AV_G.busy=false;AV_G.lock=null;avBgHold(false);try{aurFab();}catch(e){}};
  vt.finished.then(done,done);
  return true;
}
function avScrubRelease(commit){
  if(!AV_S.on)return;AV_S.intent=commit;
  if(!AV_S.anims){AV_S.want=commit;return;}          // ainda a preparar as fotografias: decide assim que estiverem prontas
  AV_S.want=null;cancelAnimationFrame(AV_S.tw);
  const from=AV_S.p,to=commit?1:0,t0=performance.now(),dur=Math.max(110,300*Math.abs(to-from)),tok=AV_S.tok;
  const step=t=>{if(AV_S.tok!==tok)return;let k=Math.min(1,(t-t0)/dur);k=1-Math.pow(1-k,3);avScrubSet(from+(to-from)*k);if(k<1)AV_S.tw=requestAnimationFrame(step);else avScrubFinish(commit);};
  AV_S.tw=requestAnimationFrame(step);
}
function avScrubFinish(commit){
  if(!AV_S.on||!AV_S.vt)return;cancelAnimationFrame(AV_S.tw);
  if(!commit){  // voltar atrás: repõe a aba, o scroll e o histórico do «voltar» no mesmo instante em que a transição acaba (sem piscar)
    const f=AV_S.from,ind=document.getElementById('tab-indicator');if(ind)ind.style.transition='none';
    try{switchTab(f.t);}catch(e){}
    const ot=document.getElementById('tab-'+avCurTab);if(ot)ot.style.animation='none';
    try{window.scrollTo(0,AV_S.sy);}catch(e){}
    try{_avTabStack.pop();_avTabStack.pop();}catch(e){}
    if(ind)requestAnimationFrame(()=>requestAnimationFrame(()=>{ind.style.transition='';}));
  }
  try{AV_S.vt.skipTransition();}catch(e){}
}
document.addEventListener('touchstart',e=>{if(e.touches.length!==1||avSwStyle()==='off'){AV_G.cand=false;return;}
  if(AV_S.on){const c=AV_S.intent!=null?AV_S.intent:AV_S.p>=0.5;avScrubSet(c?1:0);avScrubFinish(c);}      // gesto novo a meio: termina o anterior já
  else if(AV_G.busy&&AV_G.vt){try{AV_G.vt.skipTransition();}catch(err){}AV_G.busy=false;}
  const t=e.touches[0];AV_G.cand=!avSwBlocked(e.target);AV_G.lock=null;AV_G.mode=null;AV_G.sx=t.clientX;AV_G.sy=t.clientY;AV_G.t0=performance.now();AV_G.dx=0;AV_G.p=0;AV_G.fx=t.clientX;AV_G.fy=t.clientY;
},{passive:true});
document.addEventListener('touchmove',e=>{
  if(!AV_G.cand)return;const t=e.touches[0],dx=t.clientX-AV_G.sx,dy=t.clientY-AV_G.sy;
  if(AV_G.lock===null){if(Math.abs(dx)<16&&Math.abs(dy)<16)return;AV_G.lock=Math.abs(dx)>Math.abs(dy)*2;if(!AV_G.lock){AV_G.cand=false;return;}
    const dir=dx<0?1:-1;
    if(avScrubStart(dir)){AV_G.mode='scrub';AV_G.dir=dir;}
    else{AV_G.mode='peek';avBgHold(true);AV_G.el=document.getElementById('tab-'+avCurTab);const sbx=document.getElementById('subtabs');AV_G.els=[AV_G.el,sbx&&getComputedStyle(sbx).display!=='none'?sbx:null].filter(Boolean);AV_G.els.forEach(x=>x.style.willChange='transform');}
  }
  AV_G.dx=dx;AV_G.fx=t.clientX;AV_G.fy=t.clientY;
  if(AV_G.mode==='scrub'){AV_G.p=Math.max(0,Math.min(1,(AV_G.dir>0?-dx:dx)/(innerWidth*AV_SCR_W)));if(!AV_G.raf)AV_G.raf=requestAnimationFrame(()=>{AV_G.raf=0;if(AV_S.on&&AV_S.intent==null)avScrubSet(AV_G.p);});}
  else if(!AV_G.raf)AV_G.raf=requestAnimationFrame(avGestPeek);
},{passive:true});
document.addEventListener('touchend',()=>{
  if(!AV_G.cand)return;AV_G.cand=false;if(!AV_G.lock)return;
  AV_G.lastSwipe=Date.now();cancelAnimationFrame(AV_G.raf);AV_G.raf=0;
  const w=innerWidth,dx=AV_G.dx,dt=performance.now()-AV_G.t0,v=Math.abs(dx)/Math.max(1,dt);
  if(AV_G.mode==='scrub'){const ps=(AV_G.dir>0?-dx:dx)/w;avScrubSet(Math.max(0,Math.min(1,ps/AV_SCR_W)));avScrubRelease(ps>0.3||(v>0.6&&ps>0.12));}
  else{const p=Math.abs(dx)/w;if(p>0.3||(v>0.6&&p>0.12))avGestGo(dx<0?1:-1);else avGestReset(true);}
},{passive:true});
document.addEventListener('touchcancel',()=>{if(!AV_G.cand)return;AV_G.cand=false;if(AV_G.mode==='scrub')avScrubRelease(false);else avGestReset(true);},{passive:true});


