
/* ══ ESTILOS — Ónix & Ouro e Nórdico (v13.31: saíram a Safira & Platina, o Clássico e as outras entradas) ══
   O estilo e o movimento ficam neste browser (js/skin-boot.js aplica-os antes de a página se desenhar).
   Ecrã de entrada: a Joia, uma pedra lapidada só deste cofre, que apanha a luz. Tocar-lhe pede a impressão digital. */
const SK_SKINS=['onix','nordico'],SK_MOTIONS=['completo','suave','desligado'];
function skGet(k,d){try{return localStorage.getItem(k)||d;}catch(e){return d;}}
function skSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
function skEn(){return typeof currentLang!=='undefined'&&currentLang==='en';}
function skMotion(){const m=document.documentElement.getAttribute('data-motion');return SK_MOTIONS.includes(m)?m:'suave';}
function skStill(){return skMotion()==='desligado'||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
function skDashLabel(){return skEn()?'Home':'Início';}
// o que os estilos retirados tinham guardado neste browser já não serve para nada
try{['av_entry','cv_theme_colors','cv_bg'].forEach(k=>localStorage.removeItem(k));}catch(e){}

/* ── Escolhas (Definições → Aspeto) ── */
function setSkin(){return avHooked('setSkin',setSkinCore,this,arguments);}   // v13.15: extensível por avHook('setSkin',…)
function setSkinCore(s){
  if(!SK_SKINS.includes(s)||s===avSkin())return skRenderSettings();
  skSet('av_skin',s);
  document.documentElement.setAttribute('data-skin',s);
  try{applyThemeColors(currentTheme);buildManifest();}catch(e){}
  skDecorate();skArtBuild();skRenderSettings();
  try{positionTabIndicator();}catch(e){}
  const n={onix:'Ónix & Ouro',nordico:skEn()?'Nordic':'Nórdico'}[s];
  toast((skEn()?'Style: ':'Estilo: ')+n);
}
function setMotion(m){
  if(!SK_MOTIONS.includes(m))return;
  skSet('av_motion',m);
  document.documentElement.setAttribute('data-motion',m);
  skArtBuild();skRenderSettings();
}
// escolher à mão desliga o «Tema automático» (como no botão do tema)
function setSkinMode(mode){if(mode!=='dark'&&mode!=='light')return;setTheme(mode);try{buildManifest();}catch(e){}skRenderSettings();}
avAllow('setSkin','setMotion','setSkinMode','skSealTap','skMoreOpen','skMoreClose','skMoreGo');

function skRenderSettings(){
  const box=document.getElementById('sk-settings');if(!box)return;
  const en=skEn(),s=avSkin(),m=skMotion(),dark=currentTheme!=='light';
  const opt=(act,arg,on,cls,name,sub)=>`<button type="button" class="sk-opt${on?' on':''}" data-act="${act}" data-arg="${arg}" aria-pressed="${on}"><span class="sk-thumb ${cls}" aria-hidden="true"></span><b>${name}</b><small>${sub}</small></button>`;
  const seg=(act,items,cur)=>`<div class="sk-seg" role="group">${items.map(([v,l])=>`<button type="button" data-act="${act}" data-arg="${v}" aria-pressed="${v===cur}" class="${v===cur?'on':''}">${l}</button>`).join('')}</div>`;
  box.innerHTML=`<div class="settings-title">✨ ${en?'Style':'Estilo'}</div>
  <div class="sk-opts sk-4">
    ${opt('setSkin','onix',s==='onix','sk-th-onix','Ónix &amp; Ouro',en?'Black and gold, elegant':'Preto e dourado, elegante')}
    ${opt('setSkin','nordico',s==='nordico','sk-th-nordico',en?'Nordic':'Nórdico',en?'Pine green and amber, cosy':'Verde-pinho e âmbar, acolhedor')}
  </div>
  <div class="sk-lbl">${en?'Mode':'Modo'}</div>
  ${seg('setSkinMode',[['dark',en?'Dark':'Escuro'],['light',en?'Light':'Claro']],dark?'dark':'light')}
  <div class="sk-lbl">${en?'Motion':'Movimento'}</div>
  ${seg('setMotion',[['completo',en?'Full':'Completo'],['suave',en?'Gentle':'Suave'],['desligado',en?'Off':'Desligado']],m)}
  <small class="sk-note">${m==='desligado'?(en?'No animations — the lightest on the battery.':'Sem animações — o mais leve para a bateria.')
    :m==='completo'?(en?'Gentle ambient movement, even when you are not touching.':'Movimento ambiente suave, mesmo sem tocares.'):(en?'Discreet: it reacts when you touch or type.':'Discreto: reage quando tocas ou escreves.')}</small>`;
  box.querySelectorAll('.sk-seg').forEach(b=>fxPillKeep(b,b.firstElementChild.dataset.act));
}
avHook('openSettings','after',()=>skRenderSettings());

/* ── Assinatura do cofre: vem do salt do cofre aberto (público, está no ficheiro) e fica neste browser.
   Uma página falsa noutro endereço não consegue ler isto — por isso não sabe desenhar a tua joia. ── */
async function skSaveSig(){
  try{
    if(typeof presentationMode!=='undefined'&&presentationMode)return;
    const s=window._salt;if(!s||!s.length)return;
    const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(s)));
    const hex=[...h.slice(0,16)].map(b=>b.toString(16).padStart(2,'0')).join('');
    if(skGet('av_sig','')!==hex)skSet('av_sig',hex);
  }catch(e){}
}
/* ── Joia (v12): uma pedra lapidada, desenhada em vetor. O corte (número de faces, proporções, rotação e a cor do «fogo»)
   vem da assinatura do cofre: cada cofre tem a sua. A luz segue o rato, o dedo ou a inclinação do telemóvel; só se
   redesenha quando a luz muda (parada não gasta nada). ── */
const SK_GEM_PAL=[[0,230,168],[31,182,255],[123,92,255],[255,95,184],[255,207,90]];
const SK_GEM_TONE={onix:{d:[[12,11,10],[126,90,26]],l:[[247,243,234],[212,176,98]]},nordico:{d:[[10,22,19],[14,100,76]],l:[[244,243,236],[100,186,154]]}};
const SKG={lx:-.35,ly:-.45,px:0,py:0,ptr:false,raf:0,amb:0,hand:0,tl:0,tilt:false,open:false,
  can:!!(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission!=='function'&&window.isSecureContext)};
function skGemHue(t){t=((t%1)+1)%1;const n=SK_GEM_PAL.length,x=t*n,i=Math.floor(x),f=x-i,a=SK_GEM_PAL[i%n],b=SK_GEM_PAL[(i+1)%n];return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];}
function skGemSpec(sig){
  const b=/^[0-9a-f]{32}$/.test(sig||'')?sig.match(/../g).map(x=>parseInt(x,16)):null;
  if(!b)return{n:8,rt:.5,rs:.7,rot:Math.PI/8,hue:.02};
  const n=[8,8,10,12,6,8,10,8][b[0]%8];
  return{n,rt:.44+(b[1]/255)*.12,rs:.64+(b[2]/255)*.1,rot:(b[3]/255)*(Math.PI*2/n),hue:b[4]/255};
}
function skGemBuild(sig){
  const S=skGemSpec(sig),n=S.n,R=150,C=200,TAU=Math.PI*2,f=v=>v.toFixed(1);
  const P=(a,r)=>[C+Math.cos(a)*r,C+Math.sin(a)*r];
  const T=[],M=[],G=[],Q=[],cu=[],F=[]; // mesa, estrelas, cintura, pavilhão, culaça; faces = [pontos, anel, inclinação]
  for(let k=0;k<n;k++){const a=S.rot+k*TAU/n;T.push(P(a,R*S.rt));M.push(P(a+Math.PI/n,R*S.rs));cu.push(P(a+Math.PI/n,R*S.rt*.2));}
  for(let j=0;j<2*n;j++){const a=S.rot+j*Math.PI/n;G.push(P(a,R));Q.push(P(a,R*S.rt*(j%2?.62:.94)));}
  for(let j=0;j<2*n;j++)F.push([[cu[Math.floor(j/2)%n],Q[j],Q[(j+1)%(2*n)]],0,-.42+(j%2?.16:-.1)]);
  for(let j=0;j<2*n;j++)F.push([[Q[j],Q[(j+1)%(2*n)],T[Math.floor((j+1)/2)%n]],1,-.2+(j%2?-.12:.12)]);
  for(let k=0;k<n;k++)F.push([[T[k],T[(k+1)%n],M[k]],2,.3]);
  for(let k=0;k<n;k++)F.push([[T[k],M[k],G[2*k],M[(k+n-1)%n]],3,.5]);
  for(let k=0;k<n;k++){F.push([[M[k],G[2*k],G[2*k+1]],4,.74]);F.push([[M[k],G[2*k+1],G[(2*k+2)%(2*n)]],4,.74]);}
  // três camadas (pavilhão, coroa, cintura): ao abrir, cada uma roda e afasta-se como camada própria —
  // é a placa gráfica que as anima, sem repintar; poucas camadas e pouca ampliação para não pesar na memória
  const L=['','',''];
  F.forEach(([pts,ring,tilt])=>{
    const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length-C,cy=pts.reduce((s,p)=>s+p[1],0)/pts.length-C;
    L[ring>>1]+=`<polygon points="${pts.map(p=>f(p[0])+','+f(p[1])).join(' ')}" data-a="${Math.atan2(cy,cx).toFixed(3)}" data-t="${tilt}" data-r="${ring}"/>`;
  });
  L[0]+=`<polygon class="sk-gem-cu" points="${cu.map(p=>f(p[0])+','+f(p[1])).join(' ')}"/>`;
  L[2]+=`<circle class="sk-gem-rim" cx="200" cy="200" r="${R+4}"/><circle class="sk-gem-rim2" cx="200" cy="200" r="${R+11}"/>`;
  return `<span class="sk-gem" data-hue="${S.hue.toFixed(3)}" data-n="${F.length}">${L.map((g,r)=>`<svg class="sk-gem-l" viewBox="0 0 400 400" style="--r:${r}" aria-hidden="true">${g}</svg>`).join('')}</span>`;
}
// Luz: cada face tem uma direção; a cor mistura o corpo da pedra com o «fogo» da aurora onde a luz bate
function skGemLight(svg,lx,ly,lit){
  const F=svg._f||(svg._f=[...svg.querySelectorAll('polygon[data-a]')].map(p=>{const a=+p.dataset.a,t=+p.dataset.t,s=Math.sin(t);return{p,a,inn:+p.dataset.r<2,n:[Math.cos(a)*s,Math.sin(a)*s,Math.cos(t)],c:''};}));
  const light=document.documentElement.getAttribute('data-theme')==='light',tn=SK_GEM_TONE[avSkin()][light?'l':'d'],base=tn[0],body=tn[1];
  const hue=+svg.dataset.hue||0,m=Math.hypot(lx,ly,.85),L=[lx/m,ly/m,.85/m],hm=Math.hypot(L[0],L[1],L[2]+1),H=[L[0]/hm,L[1]/hm,(L[2]+1)/hm];
  for(let i=0;i<F.length;i++){
    const fc=F[i],N=fc.n,inn=fc.inn,on=lit>i?1:0;
    const d=Math.max(0,N[0]*L[0]+N[1]*L[1]+N[2]*L[2]),sp=Math.pow(Math.max(0,N[0]*H[0]+N[1]*H[1]+N[2]*H[2]),60);
    const fire=Math.min(1,Math.pow(inn?d*1.25:d,inn?1.2:2.2)*(inn?1.15:1.5)+on*.55),hc=skGemHue(fc.a/(Math.PI*2)+hue+(inn?.45:0)+.16*(L[0]-L[1]));
    const b=Math.min(1,(inn?.1:.2)+d*(inn?.8:.55)+on*.2),mix=light?.34+b*.66:b,w=Math.min(.92,sp*1.3);
    let c='rgb(';
    for(let k=0;k<3;k++){const col=body[k]+(hc[k]-body[k])*fire,v=base[k]+(col-base[k])*mix;c+=Math.round(v+(255-v)*w)+(k<2?',':')');}
    if(c!==fc.c){fc.c=c;fc.p.setAttribute('fill',c);}
  }
}
function skGemPaint(){
  const svg=document.querySelector('#sk-art .sk-gem');if(!svg)return;
  if(SKG.ptr){SKG.ptr=false;const r=svg.getBoundingClientRect(),k=r.width*.75||1,cl=v=>Math.max(-1.3,Math.min(1.3,v));SKG.lx=cl((SKG.px-r.left-r.width/2)/k);SKG.ly=cl((SKG.py-r.top-r.height/2)/k);}
  const n=+svg.dataset.n||0;
  skGemLight(svg,SKG.lx,SKG.ly,SKG.open?n:Math.round(Math.min(1,skTyped/8)*n));
}
function skGemQueue(){if(!SKG.raf)SKG.raf=requestAnimationFrame(()=>{SKG.raf=0;skGemPaint();});}
function skGemLive(){const art=document.getElementById('sk-art'),ls=document.getElementById('lock-screen');return !!art&&!SKG.open&&!!ls&&ls.style.display!=='none'&&skMotion()!=='desligado';}
// a luz segue o rato em todo o ecrã; o dedo só quando começa em cima da pedra (fora dela, arrastar é para deslizar o ecrã)
function skGemTouch(e){
  if(e.type==='pointerdown'){
    const g=document.querySelector('#sk-art .sk-gem'),r=g&&g.getBoundingClientRect();
    if(r&&Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<=r.width*.42)SKG.fin=e.pointerId;
    else if(e.isPrimary)SKG.fin=null;
  }
  return SKG.fin!=null&&SKG.fin===e.pointerId;
}
function skGemPointer(e){if(!skGemLive()||((e.pointerType==='touch'||e.pointerType==='pen')&&!skGemTouch(e)))return;SKG.px=e.clientX;SKG.py=e.clientY;SKG.ptr=true;SKG.hand=performance.now()+4000;skGemQueue();}
document.addEventListener('pointermove',skGemPointer,{passive:true});
document.addEventListener('pointerdown',skGemPointer,{passive:true});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,e=>{if(e.pointerId===SKG.fin)SKG.fin=null;},{passive:true}));
function skGemTilt(e){
  if(e.gamma==null||e.beta==null||!skGemLive())return;
  const now=performance.now();if(now<SKG.hand)return;
  const lx=Math.max(-1,Math.min(1,e.gamma/28)),ly=Math.max(-1,Math.min(1,(e.beta-48)/28));
  if(Math.abs(lx-SKG.lx)+Math.abs(ly-SKG.ly)<.03)return;
  SKG.lx+=(lx-SKG.lx)*.4;SKG.ly+=(ly-SKG.ly)*.4;SKG.tl=now;skGemQueue();
}
// o sensor de inclinação só fica ligado enquanto a joia está no ecrã (não gasta bateria com o cofre aberto)
function skGemSensors(on){
  const ok=!!on&&SKG.can&&!skStill()&&!!window.matchMedia&&matchMedia('(pointer:coarse)').matches;
  if(ok===SKG.tilt)return;SKG.tilt=ok;
  window[ok?'addEventListener':'removeEventListener']('deviceorientation',skGemTilt);
}
// «Completo»: a luz passeia devagar pela pedra quando ninguém lhe mexe (~24 fps, só com a joia à vista)
function skGemAmbient(){
  cancelAnimationFrame(SKG.amb);SKG.amb=0;
  if(skMotion()!=='completo'||skStill())return;
  let last=0;
  const tick=ts=>{
    SKG.amb=0;if(!skGemLive()&&!SKG.open)return;
    SKG.amb=requestAnimationFrame(tick);
    if(SKG.open||document.hidden||ts-last<42||ts<SKG.hand||ts<SKG.tl+3000)return;last=ts;
    const a=ts/2600;SKG.lx=.62*Math.cos(a);SKG.ly=.5*Math.sin(a*1.3)-.12;skGemPaint();
  };
  SKG.amb=requestAnimationFrame(tick);
}
// ao abrir: a pedra acende-se toda e os anéis abrem-se como um diafragma (o resto é CSS: #lock-screen.sk-opening)
function skGemOpen(){
  const svg=document.querySelector('#sk-art .sk-gem');
  if(svg&&!skStill()){SKG.lx=0;SKG.ly=-.1;SKG.ptr=false;SKG.open=true;skGemPaint();}
  setTimeout(()=>{SKG.open=false;const ls=document.getElementById('lock-screen');if(!ls||ls.style.display==='none')skGemSensors(false);},900);
}

/* ── Arte do ecrã de entrada ── */
let skTyped=0;
function skArtBuild(){
  const host=document.querySelector('#lock-screen .lc-left');if(!host)return;
  let art=document.getElementById('sk-art');
  if(!art){art=document.createElement('div');art.id='sk-art';art.className='sk-art';host.prepend(art);}
  art.innerHTML=`<div class="sk-stage sk-joia"><button type="button" class="sk-gem-btn" id="sk-seal" data-act="skSealTap">${skGemBuild(skGet('av_sig',''))}</button></div>
      <div class="sk-txt"><div class="sk-brand"><i aria-hidden="true"></i><span>AURORA VAULT</span><i aria-hidden="true"></i></div><p class="sk-hint" id="sk-hint"></p></div>`;
  skTyped=0;skSealState();skTypeFx();
  const ls=document.getElementById('lock-screen'),live=ls&&ls.style.display!=='none';
  skGemSensors(live);if(live)skGemAmbient();
}
function skHint(bio){
  const en=skEn(),touch=(typeof avIsApp==='function'&&avIsApp())||!window.matchMedia||matchMedia('(pointer:coarse)').matches;
  if(/^[0-9a-f]{32}$/.test(skGet('av_sig','')))return bio?(en?'This is your vault’s jewel.<br>Tap it to unlock.':'Esta é a joia do teu cofre.<br>Toca-lhe para entrar.'):(en?'This is your vault’s jewel.<br>If you don’t recognise it, don’t type anything.':'Esta é a joia do teu cofre.<br>Se não a reconheceres, não escrevas nada.');
  return bio?(en?'Tap the jewel to unlock.':'Toca na joia para entrar.'):touch&&SKG.can&&!skStill()?(en?'Tilt your phone: the jewel catches the light.':'Inclina o telemóvel: a joia apanha a luz.')
    :touch||skMotion()==='desligado'?(en?'The jewel lights up as you type.':'A joia ganha luz enquanto escreves.'):(en?'Move the mouse: the jewel catches the light.':'Mexe o rato: a joia apanha a luz.');
}
// O selo: com impressão digital disponível pede-a já (é o toque que o browser exige); senão leva ao campo certo
function skSealState(){
  const b=document.getElementById('sk-seal');if(!b)return;
  const en=skEn(),bio=typeof lockOnPwStep==='function'&&lockOnPwStep()&&typeof unlockMode!=='undefined'&&unlockMode==='bio'&&!lockedOut;
  b.setAttribute('aria-label',bio?(en?'Unlock with fingerprint':'Entrar com a impressão digital'):(en?'Type the master password':'Escrever a palavra-passe mestra'));
  b.classList.toggle('bio',!!bio);
  const ls=document.getElementById('lock-screen');if(ls)ls.classList.toggle('sk-bio',!!bio);
  const h=document.getElementById('sk-hint');
  if(h)h.innerHTML=skHint(bio);
}
function skSealTap(){
  if(typeof lockedOut!=='undefined'&&lockedOut)return;
  if(lockOnPwStep()){
    if(unlockMode==='bio'){if(lockSwipeNeed)return lockSwipeGo();return lockBioStart();}
    const el=document.getElementById(unlockMode==='pin'?'pin-input':'master-pw');if(el)el.focus();return;
  }
  const nw=document.getElementById('login-state-new');
  if(nw&&nw.style.display!=='none')document.getElementById('new-pw1').focus();
}
// Reage ao que se escreve (só o número de caracteres — nunca o conteúdo)
function skTypeFx(){skGemPaint();}
document.addEventListener('input',e=>{
  const id=e.target&&e.target.id;
  if(!['master-pw','pin-input','new-pw1'].includes(id))return;
  skTyped=Math.min(40,(e.target.value||'').length);skTypeFx();
},true);
// Atualiza o selo quando o modo de desbloqueio muda
avHook('applyUnlockMode','after',()=>{skTyped=0;skTypeFx();skSealState();});
avHook('lockShowPwStep','after',()=>{skTyped=0;skTypeFx();skSealState();});
avHook('lock','after',()=>{if(typeof avNudgeClose==='function')avNudgeClose();skTyped=0;skArtBuild();}); // a sugestão aberta não fica por cima do ecrã de entrada
// Uma vez, a quem tinha um dos estilos retirados: diz o que mudou
function skIntro(){
  if(skGet('av_skin_moved','')!=='1'||(typeof presentationMode!=='undefined'&&presentationMode))return;
  setTimeout(()=>{try{
    if(typeof avBootSlot==='function'&&!avBootSlot())return;   // já houve outra mensagem: fica para a próxima
    const en=skEn(),t2=document.getElementById('toast');if(!t2||t2.classList.contains('show'))return;
    skSet('av_skin_moved','0');
    t2.textContent=en?'The app now has two styles: Ónix & Ouro and Nordic. Choose in Settings → Appearance.':'A app tem agora dois estilos: Ónix & Ouro e Nórdico. Escolhe em Definições → Aspeto.';
    t2.classList.add('show');clearTimeout(_toastT);_toastT=setTimeout(()=>t2.classList.remove('show'),7000);}catch(e){}},1800);
}
avHook('unlock','before',()=>{skSaveSig();skIntro();skGemOpen();});

/* ── Interior: menu lateral no PC, barra de baixo no telemóvel (com a Aurora ao centro) ── */
function skDecorate(){
  const d=document.getElementById('grp-dash-txt');if(d)d.textContent=skDashLabel();
  const lg=document.querySelector('.topbar-logo');if(lg)lg.textContent='AURORA VAULT';
  skNavBuild();skNavSync();
}
const SK_NAV=[['dashboard','home'],['cofre','vault'],['aurora','aur'],['totp','totp'],['more','more']];
const SK_ICO={
  home:'<path d="M4 11l8-7 8 7v9H4z"/>',
  vault:'<rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  totp:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/>',
  more:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  aur:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>'
};
// «Cofre» abre sempre as palavras-passe (o grupo lembra-se da última aba, que podia ser o 2FA — v13.19)
const SK_NAV_GO={dashboard:'data-act="switchGroup" data-arg="dashboard"',cofre:'data-act="switchTab" data-arg="vault"',totp:'data-act="switchTab" data-arg="totp"',more:'data-act="skMoreOpen"'};
function skNavBuild(){
  let nav=document.getElementById('sk-bnav');
  if(nav)return skNavLabels();
  const app=document.getElementById('app');if(!app)return;
  nav=document.createElement('nav');nav.id='sk-bnav';nav.className='sk-bnav';
  nav.innerHTML=SK_NAV.map(([k,ic])=>k==='aurora'
    ?`<button type="button" class="sk-bn-aur" data-act="auroraOpen" data-k="aurora"><span><svg viewBox="0 0 24 24" aria-hidden="true">${SK_ICO.aur}</svg></span></button>`
    :`<button type="button" class="sk-bn" data-k="${k}" ${SK_NAV_GO[k]}><svg viewBox="0 0 24 24" aria-hidden="true">${SK_ICO[ic]}</svg><span></span></button>`).join('');
  app.appendChild(nav);skNavLabels();
}
function skNavLabels(){
  const nav=document.getElementById('sk-bnav');if(!nav)return;const en=skEn();
  const L={dashboard:en?'Home':'Início',cofre:en?'Vault':'Cofre',totp:'2FA',more:en?'More':'Mais'};
  nav.setAttribute('aria-label',en?'Main navigation':'Navegação principal');
  nav.querySelectorAll('.sk-bn').forEach(b=>{b.querySelector('span').textContent=L[b.dataset.k];});
  const a=nav.querySelector('.sk-bn-aur');if(a)a.setAttribute('aria-label',en?'Open Aurora AI':'Abrir a Aurora AI');
}
function skNavSync(cur){
  const nav=document.getElementById('sk-bnav');if(!nav)return;
  const tab=cur||(typeof avCurTab!=='undefined'?avCurTab:'dashboard'),g=typeof groupOfTab==='function'?groupOfTab(tab):'dashboard';
  const k=tab==='totp'?'totp':g==='dashboard'?'dashboard':g==='cofre'?'cofre':'more';
  nav.querySelectorAll('.sk-bn').forEach(b=>{const on=b.dataset.k===k;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
}
avHook('renderTabNav','after',ctx=>skNavSync(ctx.args[0]));
avHook('setLang','after',()=>{skDecorate();skArtBuild();skRenderSettings();});

// «Mais» (v13.19): só as outras áreas, cada uma com as suas secções — privacidade, bloquear, calendário e definições estão na barra de cima
const SK_MORE=[
  ['cards',['Cartões','Cards'],[['cards','💳','Bancários','Bank'],['store','🎟️','De loja','Store']]],
  ['docs',['Documentos','Documents'],[['docs','📁','Documentos','Documents'],['notes','📝','Notas','Notes'],['info','🆔','Dados pessoais','Personal info']]],
  ['bens',['Bens e datas','Assets & dates'],[['subs','🔁','Subscrições','Subscriptions'],['warranty','🧾','Garantias','Warranties'],['license','🔑','Licenças','Licences'],['vehicle','🚗','Veículos','Vehicles'],['dates','🎂','Datas','Dates']]],
  ['archive',['Arquivo','Archive'],[['archive','📦','Arquivo','Archive'],['trash','🗑️','Reciclagem','Trash']]]
];
function skMoreGroups(){
  const hid=typeof avHiddenTabs==='function'?avHiddenTabs():[],simple=typeof avMode==='function'&&avMode()==='simple';
  return SK_MORE.filter(([g])=>!hid.includes(g)&&!(simple&&g==='bens')&&document.getElementById('grp-btn-'+g));
}
function skMoreOpen(){
  let ov=document.getElementById('sk-more-overlay');
  if(!ov){ov=document.createElement('div');ov.id='sk-more-overlay';ov.className='modal-overlay sk-more';ov.dataset.act='skMoreClose';ov.setAttribute('data-self','');document.body.appendChild(ov);}
  const en=skEn(),cur=typeof avCurTab!=='undefined'?avCurTab:'';
  const it=([t,ic,pt,e])=>`<button type="button" class="sk-more-it" data-act="skMoreGo" ${t==='subs'?'data-arg="openSubsScreen"':`data-arg="switchTab" data-arg2="${t}"`}${t===cur?' aria-current="page"':''}><span aria-hidden="true">${ic}</span>${en?e:pt}</button>`;
  ov.innerHTML=`<div class="modal sk-more-sheet" role="dialog" aria-modal="true" aria-label="${en?'More':'Mais'}"><div class="sk-more-h">${en?'More':'Mais'}</div>
    ${skMoreGroups().map(([g,l,leaves])=>`<section class="sk-more-sec" aria-label="${en?l[1]:l[0]}"><div class="sk-more-st">${en?l[1]:l[0]}</div><div class="sk-more-grid">${leaves.map(it).join('')}</div></section>`).join('')}
    <button type="button" class="btn btn-ghost sk-more-x" data-act="skMoreClose">${en?'Close':'Fechar'}</button></div>`;
  ov.classList.add('open');
  setTimeout(()=>{const f=ov.querySelector('.sk-more-it');if(f)f.focus({preventScroll:true});},40);
}
function skMoreClose(){const ov=document.getElementById('sk-more-overlay');if(ov&&ov.classList.contains('open')){ov.classList.remove('open');const b=document.querySelector('#sk-bnav [data-k="more"]');if(b&&document.activeElement&&ov.contains(document.activeElement))b.focus({preventScroll:true});}}
document.addEventListener('keydown',e=>{if(e.key==='Escape')skMoreClose();});
function skMoreGo(fn,arg){skMoreClose();const f=avFn(fn);if(f)setTimeout(()=>arg?f(arg):f(),30);}

try{skDecorate();skArtBuild();}catch(e){console.warn('Estilos:',e);}
