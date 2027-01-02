/* ══ v9.83 — BLOQUEAR EM SEGUNDO PLANO (com margem para copiar/colar) · BOTÃO «VOLTAR» DENTRO DA APP ══ */
function avBgLockSecs(){try{const v=localStorage.getItem('av_bg_lock');if(v===null||v==='')return 15;const n=parseInt(v,10);return [0,15,60,300,-1].includes(n)?n:15;}catch(e){return 15;}}
async function avSetBgLock(v){
  // v13.13: «Nunca» continua a existir, mas diz o que significa antes de ficar escolhido
  if(v<0&&(function(){try{return localStorage.getItem('av_bg_lock')!=='-1';}catch(e){return true;}})()){
    const en0=avEn();
    if(!await avConfirm(en0?'With «Never», the vault stays open when you leave the app — anyone who picks up your unlocked phone sees everything. Use it only if you lock the phone itself.':'Com «Nunca», o cofre fica aberto quando sais da app — quem pegar no telemóvel desbloqueado vê tudo. Usa só se bloqueias sempre o próprio telemóvel.',{title:en0?'Never lock in the background?':'Nunca bloquear em segundo plano?',ok:en0?'Use «Never»':'Usar «Nunca»',danger:true}))return;
  }
  try{localStorage.setItem('av_bg_lock',String(v));}catch(e){}avRenderSettings();const en=avEn();
  toast(v<0?(en?'The app won’t lock when you leave it.':'A app não bloqueia ao sair.'):v===0?(en?'Locks as soon as you leave the app.':'Bloqueia logo que saíres da app.'):(en?'Locks '+(v<60?v+' s':(v/60)+' min')+' after you leave the app.':'Bloqueia '+(v<60?v+' s':(v/60)+' min')+' depois de saíres da app.'));}
let _avHiddenAt=0,_avBgT=0,_avExtUntil=0,_avFlushP=null;
// a escolher um ficheiro / partilhar / nas definições do Android: dá-se este tempo a mais, não um passe livre de 10 min
const AV_EXT_GRACE=3*60e3;
function avExtBusy(){return Date.now()<_avExtUntil;}
function avMarkExternal(ms){_avExtUntil=Date.now()+(ms||10*60e3);}
document.addEventListener('click',e=>{const t=e.target;if(t&&t.tagName==='INPUT'&&t.type==='file')avMarkExternal();},true);
(function(){
  try{if(navigator.share){const sh=navigator.share.bind(navigator);navigator.share=function(){avMarkExternal();return sh.apply(null,arguments);};}}catch(e){}
  ['showOpenFilePicker','showSaveFilePicker'].forEach(k=>{try{if(window[k]){const f=window[k].bind(window);window[k]=function(){avMarkExternal();return f.apply(null,arguments);};}}catch(e){}});
})();
/* v13.23: bloquear à mão (cadeado, Ctrl+L, Aurora, definições rápidas) ou por inatividade grava primeiro. Antes, o que
   se guardava mesmo antes de bloquear perdia-se: a gravação automática só corre uns segundos depois. */
async function lockSafe(){
  if(!masterKey&&!presentationMode)return;
  if(masterKey&&hasUnsaved&&!presentationMode)try{await Promise.race([saveFile({auto:true}),new Promise(r=>setTimeout(r,4000))]);}catch(e){}
  if(masterKey||presentationMode)lockApp();
}
async function avBgLockNow(){
  if(typeof masterKey==='undefined'||!masterKey)return;
  if(presentationMode){try{exitPresentationMode(true);}catch(e){}}   // demonstração por cima do cofre verdadeiro: bloqueia-o
  try{if(_avFlushP||_avUpN)await Promise.race([Promise.resolve(_avFlushP).then(()=>_avDQ),new Promise(r=>setTimeout(r,4000))]);}catch(e){}   // e o envio para o Drive, se estiver a meio
  try{if(hasUnsaved)await Promise.race([saveFile({auto:true}),new Promise(r=>setTimeout(r,4000))]);}catch(e){}   // grava primeiro…
  try{avCardHideAll(true);}catch(e){}
  if(masterKey){lockApp();lockAutoOk=true;}   // …bloqueia depois; quem volta à app tem logo o pedido para entrar
}
document.addEventListener('visibilitychange',()=>{
  const secs=avBgLockSecs();
  if(document.hidden){
    if(typeof masterKey==='undefined'||!masterKey||secs<0)return;
    _avHiddenAt=Date.now();
    _avFlushP=hasUnsaved&&!presentationMode?Promise.resolve().then(()=>saveFile({auto:true})).catch(()=>{}):null;   // grava já ao sair
    clearTimeout(_avBgT);
    const wait=secs*1000+(avExtBusy()?AV_EXT_GRACE:0);    // a escolher ficheiro / partilhar: mais uns minutos, não para sempre
    if(wait===0){avBgLockNow();return;}
    _avBgT=setTimeout(()=>{if(document.hidden)avBgLockNow();},wait);
  }else{
    clearTimeout(_avBgT);
    const away=_avHiddenAt?Date.now()-_avHiddenAt:0;_avHiddenAt=0;
    const ext=avExtBusy();_avExtUntil=0;
    // o Android pode ter «congelado» a app: ao voltar confirma o tempo fora e bloqueia antes de mostrar o conteúdo
    if(typeof masterKey!=='undefined'&&masterKey&&secs>=0&&away>=secs*1000+(ext?AV_EXT_GRACE:0))avBgLockNow();
  }
});

/* ── botão «voltar» (Android/navegador): fecha o que está aberto em vez de sair da app ── */
let _avBackAt=0,_avTabBack=false;const _avTabStack=[];
function avAppOpen(){const a=document.getElementById('app');return typeof masterKey!=='undefined'&&!!masterKey&&!!a&&a.classList.contains('visible');}
function avGuard(){try{if(!history.state||!history.state.av)history.pushState({av:1},'');}catch(e){}}
function avTopOverlay(){
  const ovs=[...document.querySelectorAll('.modal-overlay.open,[id$="-overlay"].open')].filter(o=>getComputedStyle(o).display!=='none');
  if(!ovs.length)return null;
  return ovs.map((o,i)=>({o,i,z:parseInt(getComputedStyle(o).zIndex,10)||0})).sort((a,b)=>b.z-a.z||b.i-a.i)[0].o;
}
function avCloseOverlay(o){
  const b=[...o.querySelectorAll('button,[data-act]')].find(x=>/close|fechar|cancel/i.test((x.dataset.act||'')+' '+(x.className||'')+' '+(x.getAttribute('aria-label')||'')));
  if(b){b.click();if(!o.classList.contains('open')||(typeof avAskOpen==='function'&&avAskOpen()))return;}
  o.classList.remove('open');
}
function avBackHandle(){
  const q=s=>document.querySelector(s);
  if(typeof avAskOpen==='function'&&avAskOpen()){avAskClose(false);return true;}
  if(typeof AV_SEL!=='undefined'&&AV_SEL.on&&!document.querySelector('.modal-overlay.open')){selToggleMode(false);return true;}
  if(q('#av-tabs-pop.open')){avTabsClose();return true;}
  const auth=q('#av-auth.open');if(auth){const x=auth.querySelector('.av-auth-x');if(x)x.click();else auth.classList.remove('open');return true;}
  if(typeof AVT!=='undefined'&&AVT.on){avTourEnd();return true;}
  if(q('#av-scan')){avScanClose();return true;}
  if(q('#av-add-pop.open')){avAddClose();return true;}
  if(setBack())return true;
  const ov=avTopOverlay();if(ov){avCloseOverlay(ov);return true;}
  if(avCurTab==='notes'&&matchMedia('(max-width:768px)').matches&&noteBack())return true;
  const ap=q('#aurora-panel.open');if(ap&&!ap.classList.contains('min')){aurClose(true);return true;}
  if(q('.topbar.m-search')){tbToggleSearch();return true;}
  const si=document.getElementById('search-input');if(si&&si.value){closeGlobalSearch();return true;}
  if(typeof AV_CC!=='undefined'&&AV_CC.open){avCardHideAll();return true;}
  if(_avTabStack.length){const t=_avTabStack.pop();_avTabBack=true;try{switchTab(t);}finally{_avTabBack=false;}return true;}
  if(avCurTab!=='dashboard'){_avTabBack=true;try{switchTab('dashboard');}finally{_avTabBack=false;}return true;}
  return false;
}
window.addEventListener('popstate',()=>{
  if(!avAppOpen())return;
  /* um «voltar» gerado pelo próprio deslize (o browser/Android toma o deslize para a direita como «voltar») não conta */
  if((typeof AV_S!=='undefined'&&AV_S.on)||(typeof AV_G!=='undefined'&&(AV_G.busy||Date.now()-(AV_G.lastSwipe||0)<600))){avGuard();return;}                                  // bloqueada: o «voltar» comporta-se normalmente
  if(avBackHandle()){avGuard();return;}
  if(Date.now()-_avBackAt<2200){_avBackAt=0;try{history.back();}catch(e){}return;}   // 2.º toque no Dashboard → sair
  _avBackAt=Date.now();toast(avEn()?'Press back again to exit':'Toca outra vez em «voltar» para sair');avGuard();
});
(function(){
  avHook('tab','before',ctx=>{ctx.prev=typeof avCurTab!=='undefined'?avCurTab:null;});
  avHook('tab','after',ctx=>{const prev=ctx.prev,t=ctx.args[0];
    if(!_avTabBack&&prev&&prev!==t){_avTabStack.push(prev);if(_avTabStack.length>20)_avTabStack.shift();}});
  avHook('unlock','after',()=>{_avTabStack.length=0;setTimeout(avGuard,300);});
  avHook('lock','before',()=>{_avTabStack.length=0;});
})();


