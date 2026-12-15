/* ══ v12.8 — APP ANDROID (APK) ══
   A mesma app, dentro de um APK feito com o Capacitor. Este ficheiro liga-a ao Android e só faz alguma coisa lá
   (avIsApp()); no browser fica tudo como sempre.
   · impressão digital e PIN com chaves no chip do telemóvel (ver 02 e 03: bioCreateCred, prfEval, pinSeal/pinOpen)
   · ficheiros: cópias e exportações vão para Transferências/Aurora Vault; anexos abrem noutra app
   · imprimir / guardar em PDF (folhas de recuperação e herança); links abrem no browser
   · área de transferência marcada como sensível; notificações nativas; botão «voltar»; cor da barra de estado
   · Google Drive pela autorização do Android; versões novas a partir dos lançamentos no GitHub
   · sem capturas de ecrã (opção em Definições → Segurança) */

const AV_APP={secure:true,version:null};

// ── impressão digital: o mesmo papel do WebAuthn PRF (chave HMAC no chip, só depois da impressão digital) ──
async function avAppPrf(credIdArr,saltArr){
  const en=avEn();
  try{
    const r=await avNative('bioPrf',{id:b64e(arrToBytes(credIdArr)),salt:b64e(arrToBytes(saltArr)),title:'Aurora Vault',
      subtitle:en?'Confirm with your fingerprint':'Confirma com a tua impressão digital',cancel:en?'Cancel':'Cancelar'});
    return b64d(r.out);
  }catch(e){
    const code=e&&e.code,err=new Error(code||'failed');
    if(code==='cancelled')err.name='NotAllowedError';
    if(code==='invalidated'||code==='gone'){
      err.avGone=true;
      toast(en?'Your phone’s fingerprints changed — turn biometrics on again in Settings.':'As impressões digitais do telemóvel mudaram — volta a ativar a biometria nas Definições.');
    }
    if(code==='lockout')toast(en?'Too many attempts — use the PIN or the password.':'Demasiadas tentativas — usa o PIN ou a palavra-passe.');
    throw err;
  }
}

// ── Google Drive: a Google não deixa entrar com a conta dentro de uma página; pede-se a autorização ao Android ──
async function avAppDriveAuth(interactive,stale){
  if(!dCfg('cid'))throw new Error('sem-id');
  if(!stale&&driveToken&&Date.now()<driveTokenExp-60000)return driveToken;
  if(interactive)avMarkExternal(5*60e3);   // a janela da Google tapa a app: não bloquear por isso
  try{
    const r=await avNative('driveToken',{interactive:!!interactive,invalidate:stale||'',account:dCfg('hint')||''});
    driveToken=r.token;driveTokenExp=Date.now()+(r.expiresIn||3300)*1000;
    return driveToken;
  }catch(e){
    const code=e&&e.code;
    if(code==='config')toast(avEn()
      ?'Google Drive isn’t enabled for the Android app yet (an «Android» credential is missing in Google Cloud).'
      :'A Google Drive ainda não está ativada na app Android (falta a credencial «Android» na Google Cloud).');
    throw new Error(code==='interaction'?'sem-token':code==='cancelled'?'cancelado':(code||'falhou'));
  }
}

// ── versões novas: lançamentos do GitHub (o Android confirma a assinatura antes de instalar) ──
const AV_APPUPD={last:0,info:null,busy:false,retry:false};
async function avAppUpdCheck(force){
  if(AV_APPUPD.busy||!navigator.onLine)return;
  if(Date.now()-AV_APPUPD.last<(force?30*60e3:6*3600e3))return;
  AV_APPUPD.busy=true;AV_APPUPD.last=Date.now();
  try{
    const r=await avNative('checkUpdate');
    AV_APPUPD.info=r&&r.available&&r.url?r:null;
    AV_UPD.ver=AV_APPUPD.info?AV_APPUPD.info.version:null;
    if(AV_UPD.ver&&Date.now()>AV_UPD.snooze&&typeof masterKey!=='undefined'&&masterKey)avUpdShowWhenFree(0);
  }catch(e){}finally{AV_APPUPD.busy=false;}
}
async function avAppUpdInstall(){
  const i=AV_APPUPD.info,en=avEn();if(!i||!i.url)return;
  try{if(hasUnsaved)await Promise.race([saveFile({auto:true}),new Promise(r=>setTimeout(r,4000))]);}catch(e){}   // grava primeiro
  try{avFlushNow();}catch(e){}
  toast(en?'Downloading the update…':'A descarregar a atualização…');
  avMarkExternal(10*60e3);
  try{
    const r=await avNative('installUpdate',{url:i.url});
    if(r&&r.needsPermission){
      AV_APPUPD.retry=true;
      toast(en?'Allow «Install unknown apps» for Aurora Vault, then come back.':'Autoriza «Instalar apps desconhecidas» para o Aurora Vault e volta à app.');
    }
  }catch(e){
    toast(e&&e.code==='invalid'
      ?(en?'The downloaded file isn’t an official Aurora Vault — it was not installed.':'O ficheiro descarregado não é uma versão oficial do Aurora Vault — não foi instalado.')
      :(en?'Could not download the update. Try again later.':'Não foi possível descarregar a atualização. Tenta mais tarde.'));
  }
}

// ── sem capturas de ecrã ──
async function avSetSecure(on){
  const en=avEn();
  try{await avNative('setSecure',{on:!!on});AV_APP.secure=!!on;}catch(e){}
  avAppRenderSecure();
  toast(on?(en?'Screenshots blocked.':'Capturas de ecrã bloqueadas.'):(en?'Screenshots allowed.':'Capturas de ecrã permitidas.'));
}
function avAppRenderSecure(){
  const en=avEn(),s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('s-secure-lbl',en?'Block screenshots':'Bloquear capturas de ecrã');
  s('s-secure-desc',en?'No one (not even other apps) can capture the vault’s screen, and the app shows blank in the recent apps list.'
    :'Ninguém (nem outras apps) consegue fotografar o ecrã do cofre, e a app aparece em branco na lista de apps recentes.');
  const a=document.getElementById('s-secure-on'),b=document.getElementById('s-secure-off');
  if(a){a.textContent=en?'On':'Ligado';a.classList.toggle('on',AV_APP.secure);}
  if(b){b.textContent=en?'Off':'Desligado';b.classList.toggle('on',!AV_APP.secure);}
}

// ── ficheiros ──
function avBlobB64(b){
  return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).replace(/^data:[^,]*,/,''));r.onerror=()=>rej(r.error);r.readAsDataURL(b);});
}
const AV_EXT={'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp','image/gif':'.gif','text/plain':'.txt','text/html':'.html','text/calendar':'.ics','text/csv':'.csv'};
async function avAppSaveHref(href,name){
  const en=avEn();
  try{
    const b=await (await fetch(href)).blob();
    const r=await avNative('saveDownload',{name,mime:(b.type||'').split(';')[0],data:await avBlobB64(b)});
    toast('📥 '+(en?'Saved in ':'Guardado em ')+(r&&r.folder?r.folder.replace(/^Download\b/,en?'Downloads':'Transferências'):'Transferências')+' ✓');
  }catch(e){toast(en?'Could not save the file.':'Não foi possível guardar o ficheiro.');}
}
async function avAppOpenHref(href){
  try{
    const b=await (await fetch(href)).blob(),mime=(b.type||'application/octet-stream').split(';')[0];
    avMarkExternal(10*60e3);
    await avNative('openFile',{name:'anexo'+(AV_EXT[mime]||''),mime,data:await avBlobB64(b)});
  }catch(e){toast(e&&e.code==='noapp'?(avEn()?'No app on this phone can open this file.':'Nenhuma app deste telemóvel abre este ficheiro.'):(avEn()?'Could not open the file.':'Não foi possível abrir o ficheiro.'));}
}
// Folha para imprimir / guardar em PDF (a app abria-a numa janela nova do browser)
function avAppSheet(){
  const en=avEn();
  let ov=document.getElementById('av-sheet-ov');if(ov)ov.remove();
  ov=document.createElement('div');ov.id='av-sheet-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
  ov.innerHTML='<div class="av-sheet-bar"><button type="button" class="av-sheet-x">✕ '+(en?'Close':'Fechar')+'</button>'
    +'<button type="button" class="av-sheet-p">🖨️ '+(en?'Print / save PDF':'Imprimir / guardar PDF')+'</button></div>'
    +'<iframe class="av-sheet-fr" title="'+(en?'Document':'Documento')+'"></iframe>';
  document.body.appendChild(ov);
  const w=ov.querySelector('iframe').contentWindow;
  const print=()=>{
    try{
      avMarkExternal(10*60e3);
      avNative('printHtml',{html:'<!doctype html>'+w.document.documentElement.outerHTML,name:'Aurora Vault'})
        .catch(()=>toast(en?'Printing isn’t available.':'Impressão indisponível.'));
    }catch(e){}
  };
  try{w.print=print;}catch(e){}
  ov.querySelector('.av-sheet-x').addEventListener('click',()=>ov.remove());
  ov.querySelector('.av-sheet-p').addEventListener('click',print);
  return w;
}

(function(){
  if(!avIsApp())return;
  const en=()=>avEn();

  // Google Drive: no Android quem autoriza é o próprio Android (credencial «Android» da Google Cloud); a credencial web
  // não serve para nada aqui, mas a app conta com uma para ligar a Drive — fica a do Aurora Vault, sem pedir para colar
  try{if(!dCfg('cid'))dCfg('cid',AV_BUILTIN_CID);}catch(e){}

  // estado inicial (versão, capturas)
  avNative('info').then(r=>{AV_APP.secure=r.secure!==false;AV_APP.version=r.versionName||null;avAppRenderSecure();}).catch(()=>{});

  // janelas novas: links → browser; anexos → outra app; folhas → sobreposição com «Imprimir / guardar PDF»
  window.open=function(url){
    url=url==null?'':String(url);
    if(!url||url==='about:blank')return avAppSheet();
    if(/^(blob|data):/i.test(url)){avAppOpenHref(url);return null;}
    if(/^https?:/i.test(url))avNative('openUrl',{url}).catch(()=>toast(en()?'Could not open the link.':'Não foi possível abrir o link.'));
    return null;
  };

  // descarregar (exportações, cópias de segurança, anexos): Transferências/Aurora Vault, sem janelas
  document.addEventListener('click',e=>{
    const a=e.target&&e.target.closest&&e.target.closest('a[download]');if(!a)return;
    const href=a.getAttribute('href')||'';if(!/^(blob|data):/i.test(href))return;
    e.preventDefault();e.stopPropagation();
    avAppSaveHref(href,a.getAttribute('download')||'ficheiro');
  },true);

  // área de transferência: marcada como sensível (o teclado e a pré-visualização do Android não a mostram)
  try{
    const writeText=t=>avNative('copy',{text:String(t==null?'':t)});
    if(navigator.clipboard)Object.defineProperty(navigator.clipboard,'writeText',{value:writeText,configurable:true});
    else Object.defineProperty(navigator,'clipboard',{value:{writeText,readText:()=>Promise.reject(new Error('indisponível'))},configurable:true});
  }catch(e){}

  // notificações (validades e renovações): o código da app continua a usar «new Notification(…)»
  let perm='default';
  function AvNotification(title,opts){
    opts=opts||{};
    avNative('notification',{title:String(title||'Aurora Vault'),body:String(opts.body||''),tag:String(opts.tag||'aviso')}).catch(()=>{});
  }
  Object.defineProperty(AvNotification,'permission',{get:()=>perm});
  AvNotification.requestPermission=async()=>{try{perm=(await avNative('notifyPermission')).permission||perm;}catch(e){}return perm;};
  try{window.Notification=AvNotification;}catch(e){}
  avNative('notifyState').then(r=>{perm=r.permission||perm;}).catch(()=>{});

  // «voltar» do Android (MainActivity pergunta aqui antes de fechar a app)
  window.avNativeBack=function(){
    const sh=document.getElementById('av-sheet-ov');if(sh){sh.remove();return true;}
    if(!avAppOpen()){const ov=avTopOverlay();if(ov){avCloseOverlay(ov);return true;}return false;}
    if(avBackHandle())return true;
    if(Date.now()-_avBackAt<2200){_avBackAt=0;return false;}
    _avBackAt=Date.now();toast(en()?'Press back again to exit':'Toca outra vez em «voltar» para sair');return true;
  };

  // ao bloquear: apaga anexos abertos noutras apps e fecha a folha de impressão
  avHook('lock','after',()=>{avNative('clearTemp').catch(()=>{});const sh=document.getElementById('av-sheet-ov');if(sh)sh.remove();});
  avHook('openSettings','after',()=>avAppRenderSecure());
  avHook('setLang','after',()=>avAppRenderSecure());

  // depois de autorizar «Instalar apps desconhecidas», volta a mostrar o aviso da versão nova
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||!AV_APPUPD.retry||!AV_APPUPD.info)return;
    AV_APPUPD.retry=false;if(typeof masterKey!=='undefined'&&masterKey)setTimeout(()=>avUpdShowWhenFree(0),600);
  });

  // barra de estado e de gestos: ícones claros em temas escuros e escuros em temas claros
  let lastStyle='';
  const barStyle=()=>{
    try{
      const bg=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      const hx=bg.match(/^#([0-9a-f]{6})$/i),m=hx?[0,2,4].map(i=>parseInt(hx[1].substr(i,2),16)):(getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g)||[]).map(Number);
      if(m.length<3)return;
      const [r,g,b]=m,lum=(0.2126*r+0.7152*g+0.0722*b)/255;
      const st=lum<0.5?'DARK':'LIGHT';if(st===lastStyle)return;lastStyle=st;
      window.Capacitor.nativePromise('SystemBars','setStyle',{style:st}).catch(()=>{});
    }catch(e){}
  };
  let barT=0;const barSoon=()=>{clearTimeout(barT);barT=setTimeout(barStyle,120);};
  new MutationObserver(barSoon).observe(document.documentElement,{attributes:true,attributeFilter:['class','style','data-theme','data-skin']});
  document.addEventListener('DOMContentLoaded',()=>{barStyle();try{new MutationObserver(barSoon).observe(document.body,{attributes:true,attributeFilter:['class','style']});}catch(e){}});
  if(document.body)barStyle();
})();
