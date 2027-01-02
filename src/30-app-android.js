/* ══ v12.8 — APP ANDROID (APK) ══
   A mesma app, dentro de um APK feito com o Capacitor. Este ficheiro liga-a ao Android e só faz alguma coisa lá
   (avIsApp()); no browser fica tudo como sempre.
   · impressão digital e PIN com chaves no chip do telemóvel (ver 02 e 03: bioCreateCred, prfEval, pinSeal/pinOpen)
   · ficheiros: cópias e exportações vão para Transferências/Aurora Vault; anexos abrem noutra app
   · imprimir / guardar em PDF (folhas de recuperação e herança); links abrem no browser
   · área de transferência marcada como sensível; notificações nativas; botão «voltar»; cor da barra de estado
   · Google Drive pela autorização do Android; versões novas a partir dos lançamentos no GitHub
   · sem capturas de ecrã (opção em Definições → Segurança)
   v13.0
   · preenchimento automático noutras apps e nos browsers (índice das contas que só abre com a impressão digital)
   · avisos de validades com a app fechada (marcados no telemóvel)
   · atalhos no ícone (tocar e manter), «Partilhar → Aurora Vault», botão «Bloquear» nas definições rápidas */

const AV_APP={secure:true,version:null,sdk:0,genAlone:false};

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
  if(AV_APPUPD.dl)return;
  AV_APPUPD.dl=true;
  avMarkExternal(10*60e3);
  const w=waitBar(null,{text:en?'Downloading the update…':'A descarregar a atualização…',keep:true,cancel:()=>{avNative('updCancel').catch(()=>{});}});
  const poll=setInterval(async()=>{try{const d=await avNative('updState');if(!d||!d.active)return;
    if(d.total&&d.done>=d.total){w.noCancel();w.say(en?'Checking the file…':'A confirmar o ficheiro…');}
    w.set(d.done,d.total);}catch(e){}},400);
  try{
    const r=await avNative('installUpdate',{url:i.url});
    if(r&&r.started)w.done(en?'Downloaded. Confirm the installation on the Android screen.':'Descarregada. Confirma a instalação no ecrã do Android.',8000);else w.end();
    if(r&&r.needsPermission){
      AV_APPUPD.retry=true;
      toast(en?'Allow «Install unknown apps» for Aurora Vault, then come back.':'Autoriza «Instalar apps desconhecidas» para o Aurora Vault e volta à app.');
    }
  }catch(e){
    const c=e&&e.code;
    if(w.cancelled||c==='cancelled')w.end();
    else if(c==='invalid')w.fail(en?'The downloaded file isn’t an official Aurora Vault — it was not installed.':'O ficheiro descarregado não é uma versão oficial do Aurora Vault — não foi instalado.');
    else w.fail(navigator.onLine?(en?'Could not download the update.':'Não foi possível descarregar a atualização.'):(en?'The download stopped: no Internet connection.':'A descarga parou: sem ligação à Internet.'),()=>avAppUpdInstall());
  }finally{clearInterval(poll);AV_APPUPD.dl=false;}
}

// ── sem capturas de ecrã ──
// Ligar é livre; desligar (deixar fotografar o cofre) pede a impressão digital, o PIN ou a palavra-passe mestra — quem
// apanhar o telemóvel com o cofre aberto não o consegue fazer. E volta a ligar-se sozinho quando o cofre bloqueia.
async function avSetSecure(on){
  const en=avEn();on=!!on;
  if(!on&&AV_APP.secure&&!(await avAuth(en?'Allow screenshots of the vault until it locks':'Permitir capturas de ecrã do cofre até ele bloquear'))){avAppRenderSecure();return;}
  try{await avNative('setSecure',{on});AV_APP.secure=on;}catch(e){}
  avAppRenderSecure();
  toast(on?(en?'Screenshots blocked.':'Capturas de ecrã bloqueadas.'):(en?'Screenshots allowed until the vault locks.':'Capturas de ecrã permitidas até o cofre bloquear.'));
}
function avAppRenderSecure(){
  const en=avEn(),s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('s-secure-lbl',en?'Block screenshots':'Bloquear capturas de ecrã');
  s('s-secure-desc',en?'No one (not even other apps) can capture the vault’s screen, and the app shows blank in the recent apps list. Turning it off asks for your fingerprint or password and only lasts until the vault locks.'
    :'Ninguém (nem outras apps) consegue fotografar o ecrã do cofre, e a app aparece em branco na lista de apps recentes. Desligar pede a impressão digital ou a palavra-passe e só dura até o cofre bloquear.');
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
  const en=avEn(),w=waitBar(null,{text:en?'Saving the file to Downloads…':'A guardar o ficheiro nas Transferências…',delay:300});
  try{
    const b=await (await fetch(href)).blob();
    const r=await waitLimit(avNative('saveDownload',{name,mime:(b.type||'').split(';')[0],data:await avBlobB64(b)}),120000);
    w.end();
    toast('📥 '+(en?'Saved in ':'Guardado em ')+(r&&r.folder?r.folder.replace(/^Download\b/,en?'Downloads':'Transferências'):'Transferências')+' ✓');
  }catch(e){w.end();toast(en?'Could not save the file.':'Não foi possível guardar o ficheiro.');}
}
async function avAppOpenHref(href){
  const w=waitBar(null,{text:avEn()?'Opening the file…':'A abrir o ficheiro…',delay:300});
  try{
    const b=await (await fetch(href)).blob(),mime=(b.type||'application/octet-stream').split(';')[0];
    avMarkExternal(10*60e3);
    await waitLimit(avNative('openFile',{name:'anexo'+(AV_EXT[mime]||''),mime,data:await avBlobB64(b)}),60000);
    w.end();
  }catch(e){w.end();toast(e&&e.code==='noapp'?(avEn()?'No app on this phone can open this file.':'Nenhuma app deste telemóvel abre este ficheiro.'):(avEn()?'Could not open the file.':'Não foi possível abrir o ficheiro.'));}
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

// ── preenchimento automático: as contas também noutras apps e nos browsers (com a impressão digital) ──
const AV_AF={st:null,last:'',t:0,pend:null,inboxPending:false,inboxDone:[],inboxSent:'',importing:false};
function avAfOn(){try{return localStorage.getItem('av_af')==='1';}catch(e){return false;}}
function avAfHost(u){
  u=String(u||'').trim();if(!u)return '';
  try{const h=siteHref(u);return /^https?:/i.test(h)?new URL(h).hostname.toLowerCase():'';}catch(e){return '';}
}
// Só o necessário para preencher: nome, utilizador, password e sites. O Android cifra-o logo (ver AutofillVault).
function avAfIndex(){
  const e=[];
  (typeof vault!=='undefined'?vault:[]).forEach(v=>{
    if(!v||v.archived||v.isWifi===true||(!v.url&&typeof isWifiEntry==='function'&&isWifiEntry(v)))return;   // redes Wi-Fi não são contas
    const u=String(v.user||''),p=String(v.pw||'');if(!u&&!p)return;
    const h=[],add=x=>{const s=avAfHost(x);if(s&&!h.includes(s))h.push(s);};
    add(v.url);
    (v.fields||[]).forEach(f=>{if(f&&f.v&&(/url|site|link|web|endere|login/i.test(f.k||'')||/^https?:\/\//i.test(f.v)))add(f.v);});
    e.push({i:String(v.id),n:String(v.name||''),u,p,h});
  });
  return JSON.stringify({v:1,e});
}
async function avAfPush(force){
  if(!avIsApp()||!avAfOn()||typeof masterKey==='undefined'||!masterKey||presentationMode)return;
  const data=avAfIndex();if(!force&&data===AV_AF.last)return;
  AV_AF.last=data;
  try{await avNative('afUpdate',{data});}
  catch(e){
    AV_AF.last='';
    /* A chave foi apagada: impressões digitais novas no telemóvel (podem ser de outra pessoa) ou o preenchimento foi
       desligado entretanto. Nunca se cria outra sozinha — fica desligado até o voltares a ligar nas Definições.
       (Sem afDisable: as contas guardadas à espera na caixa de entrada não se perdem e o serviço continua escolhido.) */
    if(e&&e.code==='nokey'&&avAfOn()){
      try{localStorage.setItem('av_af','0');}catch(_){}
      const en=avEn();if(typeof avBootSlot==='function')avBootSlot(true);
      avNudge(en?'🔐 Your phone’s fingerprints changed, so autofill was turned off. Turn it on again in Settings → Security (your fingerprint will be asked).'
        :'🔐 As impressões digitais do telemóvel mudaram e o preenchimento automático foi desligado. Liga-o outra vez em Definições → Segurança (pede a tua impressão digital).',
        [{label:en?'Settings':'Definições',fn:()=>{try{openSettings();switchSettingsTab('seguranca');}catch(_){}}}],20000);
      try{avAfRender();}catch(_){}
    }
  }
}
function avAfSoon(){if(!avAfOn())return;clearTimeout(AV_AF.t);AV_AF.t=setTimeout(()=>avAfPush(false),1500);}
async function avAfStatus(){try{AV_AF.st=await avNative('afStatus');}catch(e){AV_AF.st=null;}return AV_AF.st;}
async function avAfSet(on){
  const en=avEn();
  if(!on){
    try{localStorage.setItem('av_af','0');}catch(e){}
    AV_AF.last='';
    try{await avNative('afDisable');}catch(e){}
    await avAfRender();
    toast(en?'Autofill off — the accounts were removed from it.':'Preenchimento automático desligado — as contas saíram dele.');
    return;
  }
  const st=await avAfStatus();
  if(st&&st.supported===false){toast(en?'This phone has no autofill.':'Este telemóvel não tem preenchimento automático.');return;}
  if(st&&st.bio===false){toast(en?'Register a fingerprint in Android settings first.':'Regista primeiro uma impressão digital nas definições do Android.');return;}
  try{await avNative('afEnable');}catch(e){toast(en?'Could not turn it on: there’s no fingerprint on this phone.':'Não foi possível ligar: não há impressão digital registada no telemóvel.');return;}
  try{localStorage.setItem('av_af','1');}catch(e){}
  await avAfPush(true);
  await avAfInboxEnsure();
  const s2=await avAfStatus();
  if(s2&&!s2.selected)await avAfPick();
  else{await avAfRender();toast(en?'✓ Autofill on.':'✓ Preenchimento automático ligado.');}
}
// Escolher o Aurora Vault como serviço de preenchimento (janela do próprio Android)
async function avAfPick(){
  const en=avEn();
  avMarkExternal(5*60e3);
  try{
    const r=await avNative('afSettings');
    toast(r&&r.selected
      ?(en?'✓ Ready! In other apps, tap «Aurora Vault» under the login field.':'✓ Pronto! Nas outras apps, toca em «Aurora Vault» por baixo do campo de entrada.')
      :(en?'Choose «Aurora Vault» as the autofill service.':'Escolhe «Aurora Vault» como serviço de preenchimento automático.'));
  }catch(e){}
  await avAfRender();
}
async function avAfSaveSet(on){try{await avNative('afSetSave',{on:!!on});}catch(e){}await avAfRender();}
// nome das contas nas sugestões, antes da impressão digital: ao desligar apagam-se já do telemóvel; ao ligar voltam com o índice
async function avAfNamesSet(on){try{await avNative('afSetNames',{on:!!on});}catch(e){}if(on)await avAfPush(true);await avAfRender();}
async function avAfRender(){
  if(!avIsApp()||!document.getElementById('s-af-row'))return;
  const en=avEn(),st=(await avAfStatus())||{},on=avAfOn();
  const s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('s-af-lbl',en?'Autofill':'Preenchimento automático');
  s('s-af-desc',en?'Your accounts in other apps and in the browser: tap your account under the login field (or on the keyboard) and confirm with your fingerprint. Strong passwords for new accounts and resets, too.'
    :'As tuas contas noutras apps e no browser: toca na tua conta por baixo do campo de entrada (ou no teclado) e confirma com a impressão digital. Também sugere palavras-passe fortes nas contas novas e quando redefines uma.');
  let txt='',cls='';
  if(st.supported===false)txt=en?'Not available on this phone.':'Indisponível neste telemóvel.';
  else if(on&&st.ready&&st.selected){txt=en?'✓ On':'✓ Ativo';cls='ok';}
  else if(on&&!st.selected){txt=en?'One step missing: choose Aurora Vault in Android.':'Falta um passo: escolher o Aurora Vault no Android.';cls='warn';}
  else if(on)txt=en?'Getting ready…':'A preparar…';
  const state=document.getElementById('s-af-state');
  if(state){state.textContent=txt;state.className='av-af-state'+(cls?' '+cls:'');state.hidden=!txt;}
  const a=document.getElementById('s-af-on'),b=document.getElementById('s-af-off');
  if(a){a.textContent=en?'On':'Ligado';a.classList.toggle('on',on);}
  if(b){b.textContent=en?'Off':'Desligado';b.classList.toggle('on',!on);}
  const more=document.getElementById('s-af-more');if(more)more.hidden=!on;
  const pick=document.getElementById('s-af-pick');if(pick)pick.hidden=!(on&&st.supported!==false&&!st.selected);
  s('s-af-pick-txt',en?'Choose Aurora Vault in Android':'Escolher o Aurora Vault no Android');
  s('s-afsave-lbl',en?'Offer to save new accounts':'Oferecer para guardar contas novas');
  s('s-afsave-desc',en?'When you create or sign in to an account the vault doesn’t have, Android asks if it should be saved here — one tap and it goes into the vault.'
    :'Quando crias ou entras numa conta que o cofre não tem, o Android pergunta se a queres guardar — um toque e ela entra no cofre.');
  const c=document.getElementById('s-afsave-on'),d=document.getElementById('s-afsave-off');
  if(c){c.textContent=en?'On':'Ligado';c.classList.toggle('on',st.save!==false);}
  if(d){d.textContent=en?'Off':'Desligado';d.classList.toggle('on',st.save===false);}
  s('s-afnames-lbl',en?'Show accounts in the suggestions':'Mostrar as contas nas sugestões');
  s('s-afnames-desc',en?'Tapping a login field shows the name and username of that site or app’s account straight away; after your fingerprint it’s filled in. Someone holding your unlocked phone can see that name — never the password.'
    :'Ao tocar num campo de entrada aparece logo o nome e o utilizador da conta desse site ou app; depois da impressão digital fica preenchido. Quem tiver o telemóvel desbloqueado na mão pode ver esse nome — nunca a palavra-passe.');
  const f=document.getElementById('s-afnames-on'),g=document.getElementById('s-afnames-off');
  if(f){f.textContent=en?'On':'Ligado';f.classList.toggle('on',st.names!==false);}
  if(g){g.textContent=en?'Off':'Desligado';g.classList.toggle('on',st.names===false);}
  s('s-af-diag',avAfDiagText(st.diag,en));
  s('s-af-chrome',en?'Chrome: Settings → Autofill services → «Autofill using another service». Firefox works straight away. Samsung Internet only fills in with password managers approved by Samsung (Aurora Vault isn’t one yet): there, copy the password in the app.'
    :'Chrome: Definições → Serviços de preenchimento automático → «Preencher com outro serviço». O Firefox funciona logo. O Samsung Internet só preenche com gestores aprovados pela Samsung (o Aurora Vault ainda não está): aí, copia a palavra-passe na app.');
  // botão «Bloquear» nas definições rápidas
  s('s-tile-lbl',en?'«Lock» button in quick settings':'Botão «Bloquear» nas definições rápidas');
  s('s-tile-desc',AV_APP.sdk>=33
    ?(en?'Pull down the top bar and lock the vault with one tap.':'Puxa a barra de cima e bloqueia o cofre num toque.')
    :(en?'Pull down the top bar → ✏️ Edit → drag «Aurora Vault».':'Puxa a barra de cima → ✏️ Editar → arrasta «Aurora Vault».'));
  const tb=document.getElementById('s-tile-add');if(tb){tb.hidden=AV_APP.sdk<33;tb.textContent=en?'Add':'Adicionar';}
}
// Diagnóstico: o último pedido que o Android fez ao Aurora Vault (que app e quantos campos reconheceu) — para perceber
// porque é que num site não aparece nada sem adivinhar
function avAfDiagText(d,en){
  if(!d||!d.at)return en?'Last request: none yet — tap a login field in another app.':'Último pedido: ainda nenhum — toca num campo de entrada noutra app.';
  const min=Math.max(0,Math.round((Date.now()-d.at)/60000));
  const ago=min<1?(en?'just now':'agora mesmo'):min<60?(en?min+' min ago':'há '+min+' min'):(en?Math.round(min/60)+' h ago':'há '+Math.round(min/60)+' h');
  const found=[];
  if(d.user)found.push(d.user+(en?(d.user===1?' username':' usernames'):(d.user===1?' utilizador':' utilizadores')));
  if(d.pass)found.push(d.pass+(en?(d.pass===1?' password':' passwords'):(d.pass===1?' palavra-passe':' palavras-passe')));
  if(d.neu)found.push(d.neu+(en?' new password':' palavra-passe nova'));
  const what=found.length?(en?'found ':'encontrei ')+found.join(', ')
    :(en?'no login field recognised ('+(d.seen||0)+' text fields)':'nenhum campo de entrada reconhecido ('+(d.seen||0)+' campos de texto)');
  return (en?'Last request: ':'Último pedido: ')+(d.app||'?')+' · '+ago+' · '+what+(d.compat?(en?' · compatibility mode':' · modo de compatibilidade'):'');
}
async function avTileAdd(){
  const en=avEn();
  try{
    const r=await avNative('tileAdd');
    toast(r&&r.result===1?(en?'The button is already in quick settings.':'O botão já está nas definições rápidas.')
      :r&&r.added?(en?'✓ Button added to quick settings.':'✓ Botão adicionado às definições rápidas.')
      :(en?'Not added.':'Não foi adicionado.'));
  }catch(e){toast(en?'Pull down the top bar → ✏️ Edit → drag «Aurora Vault».':'Puxa a barra de cima → ✏️ Editar → arrasta «Aurora Vault».');}
}

// ── IA do telemóvel (Gemini Nano, corre no aparelho): o teste (pergunta fixa) e o interruptor da Aurora com IA ──
// testing e downloading à parte: o download (minutos) não pode prender o botão «Testar», nem sumir ao bloquear o cofre.
// status: o último estado conhecido do modelo (null = ainda não se perguntou nesta sessão)
const AV_AI={testing:false,downloading:false,last:null,status:null,probing:null,dl:null,size:0,poll:0};
function avNanoOn(){try{return localStorage.getItem('av_aur_nano')==='1';}catch(e){return false;}}
function avNanoSet(on){
  try{localStorage.setItem('av_aur_nano',on?'1':'0');}catch(e){}
  const en=avEn();
  toast(on?(en?'✨ Aurora now uses the phone’s AI to understand your requests.':'✨ A Aurora passa a usar a IA do telemóvel para perceber os teus pedidos.'):(en?'Aurora back to basics (no phone AI).':'A Aurora volta ao básico (sem a IA do telemóvel).'));
  avAiRender();
}
// estado do modelo sem fazer pergunta nenhuma (rápido); uma vez por sessão, ou quando se pede
function avAiStatus(force){
  if(!avIsApp())return Promise.resolve(null);
  if(AV_AI.status&&!force)return Promise.resolve(AV_AI.status);
  if(AV_AI.probing)return AV_AI.probing;
  AV_AI.probing=avNative('aiProbe',{ask:false}).then(r=>{AV_AI.status=(r&&r.status)||'unavailable';return AV_AI.status;})
    .catch(()=>(AV_AI.status='unavailable')).finally(()=>{AV_AI.probing=null;});
  return AV_AI.probing;
}
function avAiRender(){
  if(!avIsApp()||!document.getElementById('s-ai-sec'))return;
  const en=avEn(),s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('s-ai-title',en?'✨ Phone AI':'✨ IA do telemóvel');
  s('s-ai-lbl',en?'Test the phone’s AI':'Testar a IA do telemóvel');
  s('s-ai-desc',en?'Checks whether this phone lets Aurora Vault use the AI that runs inside it (Gemini Nano), with no internet. The test asks a fixed question — nothing from your vault is sent.'
    :'Vê se este telemóvel deixa o Aurora Vault usar a IA que corre dentro dele (Gemini Nano), sem internet. O teste faz uma pergunta fixa — nada do teu cofre é enviado.');
  s('s-ai-test',en?'Test':'Testar');
  s('s-ai-dl',en?'Download the model':'Descarregar o modelo');
  s('s-ai-copy',en?'Copy result':'Copiar resultado');
  s('s-ainano-lbl',en?'Aurora with the phone’s AI':'Aurora com IA do telemóvel');
  s('s-ainano-desc',en?'The phone’s AI reads your requests first (and chats with you) and Aurora answers with your vault’s data. Only the sentence you type goes to the AI — never anything from your vault, nor sentences with passwords, emails or numbers. The AI can’t delete or change anything.'
    :'A IA do telemóvel lê primeiro os teus pedidos (e conversa contigo) e a Aurora responde com os dados do cofre. Só a frase que escreves vai para a IA — nunca dados do cofre, nem frases com palavras-passe, emails ou números. A IA não consegue apagar nem alterar nada.');
  const on=avNanoOn(),a=document.getElementById('s-ainano-on'),b=document.getElementById('s-ainano-off');
  if(a){a.textContent=en?'On':'Ligado';a.classList.toggle('on',on);}
  if(b){b.textContent=en?'Off':'Desligado';b.classList.toggle('on',!on);}
  const row=document.getElementById('s-ainano-row');if(row)row.hidden=AV_AI.status!=='available';
  if(AV_AI.last||AV_AI.downloading)avAiShow(AV_AI.last);
  if(!AV_AI.status)avAiStatus().then(()=>{const r=document.getElementById('s-ainano-row');if(r)r.hidden=AV_AI.status!=='available';});
}
const avMB=b=>Math.max(0,Math.round((b||0)/1048576)).toLocaleString(avEn()?'en-GB':'pt-PT');
function avAiLines(r,en){
  const L=[];
  if(r.status==='available'){
    L.push(en?'✅ Available — this phone lets Aurora Vault use its AI.':'✅ Disponível — este telemóvel deixa o Aurora Vault usar a IA dele.');
    if(r.model)L.push((en?'Model: ':'Modelo: ')+r.model);
    if(AV_AI.size)L.push((en?'Model size: ':'Tamanho do modelo: ')+avMB(AV_AI.size)+' MB');
    if(r.answer!=null){
      L.push((en?'Answer in ':'Resposta em ')+(Math.round((r.ms||0)/100)/10).toLocaleString(en?'en-GB':'pt-PT')+' s: «'+r.answer+'»');
      L.push(r.right?(en?'✓ It understood the request.':'✓ Percebeu o pedido.'):(en?'✗ It did not understand the request.':'✗ Não percebeu o pedido.'));
    }
  }else if(r.status==='downloadable')L.push(en?'⬇️ Supported, but the model is not on the phone yet. Android can download it (Wi‑Fi recommended).':'⬇️ Suportado, mas o modelo ainda não está no telemóvel. O Android pode descarregá-lo (de preferência em Wi‑Fi).');
  else if(r.status==='downloading')L.push(en?'⏳ Android is downloading the model. Test again in a few minutes.':'⏳ O Android está a descarregar o modelo. Volta a testar daqui a uns minutos.');
  else if(r.status==='unavailable')L.push(en?'❌ This phone does not let other apps use its AI (or Android AICore needs an update in the Play Store).':'❌ Este telemóvel não deixa outras apps usarem a IA dele (ou o Android AICore precisa de ser atualizado na Play Store).');
  else L.push((en?'⚠️ The test failed.':'⚠️ O teste falhou.'));
  if(r.err)L.push((en?'Detail: ':'Detalhe: ')+r.err);
  return L;
}
function avAiDlMsg(en){
  const d=AV_AI.dl||{},t=d.total||0,n=d.done||0;
  const prog=t>0?' '+avMB(n)+(en?' of ':' de ')+avMB(t)+' MB ('+Math.min(100,Math.floor(n*100/t))+' %)':n>0?' '+avMB(n)+' MB':'';
  return (en?'⏳ Android is downloading the model…':'⏳ O Android está a descarregar o modelo…')+prog+'\n'
    +(en?'You can keep using the app; the test runs by itself at the end (and you get a notice if the app is in the background).':'Podes continuar a usar a app; no fim o teste corre sozinho (e recebes um aviso se a app estiver em segundo plano).');
}
function avAiShow(r){
  const en=avEn(),out=document.getElementById('s-ai-out'),dl=document.getElementById('s-ai-dl'),cp=document.getElementById('s-ai-copy');
  const dling=AV_AI.downloading&&(!r||r.status!=='available');
  if(out){out.textContent=dling?avAiDlMsg(en):r?avAiLines(r,en).join('\n'):'';out.hidden=!dling&&!r;}
  if(dl)dl.hidden=dling||!r||r.status!=='downloadable';
  if(cp)cp.hidden=dling||!r;
}
async function avAiTest(){
  if(AV_AI.testing)return;
  const en=avEn(),out=document.getElementById('s-ai-out'),btn=document.getElementById('s-ai-test');
  AV_AI.testing=true;if(btn)btn.disabled=true;
  if(out&&!AV_AI.downloading){out.hidden=false;out.textContent=en?'Testing… (the first answer can take a few seconds)':'A testar… (a primeira resposta pode demorar uns segundos)';}
  let r;try{r=await avNative('aiProbe',{ask:true});}catch(e){r={status:'error',err:String((e&&e.message)||e)};}
  AV_AI.testing=false;if(btn)btn.disabled=false;
  AV_AI.last=r||{status:'error'};
  if(['available','downloadable','downloading','unavailable'].includes(AV_AI.last.status))AV_AI.status=AV_AI.last.status;
  avAiShow(AV_AI.last);avAiRender();
  // download começado noutra altura (ex.: a app foi fechada): acompanha-o, para mostrar o progresso e avisar no fim
  if(AV_AI.last.status==='downloading'&&!AV_AI.downloading)avAiDownload(true);
}
async function avAiDownload(follow){
  const en=avEn();
  if(AV_AI.downloading){toast(en?'Already downloading — wait a few minutes.':'Já está a descarregar — espera uns minutos.');return avAiShow(AV_AI.last);}
  if(follow!==true&&!await avConfirm(en?'Android will download the AI model (a large file — use Wi‑Fi). The download is done by Android (AICore), not by Aurora Vault. Continue?'
    :'O Android vai descarregar o modelo de IA (é um ficheiro grande — usa Wi‑Fi). Quem descarrega é o Android (AICore), não o Aurora Vault. Continuar?'))return;
  AV_AI.downloading=true;AV_AI.dl=null;avAiShow(AV_AI.last);
  clearInterval(AV_AI.poll);
  AV_AI.poll=setInterval(async()=>{
    try{const d=await avNative('aiDlState');if(d&&(d.total||d.done)){AV_AI.dl=d;if(AV_AI.downloading)avAiShow(AV_AI.last);}}catch(e){}
  },1500);
  let r;try{r=await avNative('aiDownload');}catch(e){r={ok:false,err:String((e&&e.message)||e)};}
  clearInterval(AV_AI.poll);AV_AI.downloading=false;
  if(r&&r.ok){if(r.total)AV_AI.size=r.total;AV_AI.status='available';toast(avEn()?'✓ Model downloaded.':'✓ Modelo descarregado.');return avAiTest();}
  AV_AI.last={status:'downloadable',err:(en?'Download failed: ':'O download falhou: ')+((r&&r.err)||'')};avAiShow(AV_AI.last);
}
function avAiCopy(){
  if(!AV_AI.last)return;
  const en=avEn();
  copyText('Aurora Vault v'+APP_VERSION+' · '+(en?'Phone AI test':'Teste da IA do telemóvel')+'\n'+avAiLines(AV_AI.last,en).join('\n'),en?'Result copied ✓':'Resultado copiado ✓');
}

// ── conta nova escrita noutra app («Guardar no Aurora Vault?»): abre o formulário já preenchido para confirmares ──
function avAfSameSite(v,host){
  const a=avAfHost(v&&v.url).replace(/^www\./,''),b=String(host||'').replace(/^www\./,'');
  return !!a&&!!b&&(a===b||a.endsWith('.'+b)||b.endsWith('.'+a));
}
function avAfField(id,v){const el=document.getElementById(id);if(!el)return;el.value=v;try{el.dispatchEvent(new Event('input',{bubbles:true}));}catch(e){}}
async function avAfSaveFlow(){
  if(typeof masterKey==='undefined'||!masterKey||presentationMode)return;
  let s;try{s=await avNative('afTakeSave');}catch(e){return;}
  if(!s||!s.password)return;
  const en=avEn(),host=s.browser?String(s.domain||'').replace(/^www\./,''):'',where=host||s.label||s.pkg||'';
  const lc=x=>String(x||'').trim().toLowerCase();
  const cands=(vault||[]).filter(v=>v&&!v.archived&&(host?avAfSameSite(v,host):lc(v.name)===lc(s.label)));
  const same=cands.find(v=>lc(v.user)===lc(s.user))||(!s.user&&cands.length===1?cands[0]:undefined);   // redefinir: sem utilizador no ecrã
  const link=!host&&s.pkg?'app:'+s.pkg:'';
  if(same&&same.pw===s.password){
    if(link)avNative('afLink',{key:link,id:same.id}).catch(()=>{});
    toast(en?'This account is already in the vault ✓':'Esta conta já está no cofre ✓');return;
  }
  // «esta app → esta conta» só fica lembrado se guardares ESTE formulário (a conta que se abriu, ou a nova)
  const pend=link?{key:link,at:Date.now(),id:same?same.id:null}:null;
  if(same){
    openModal(same.id);AV_AF.pend=pend;
    setTimeout(()=>{avAfField('f-pw',s.password);toast(en?'New password for '+where+' — check and save.':'Palavra-passe nova de '+where+' — confirma e guarda.');},350);
    return;
  }
  avAfNewForm(s,where,host,pend);
}
function avAfNewForm(s,where,host,pend){
  const en=avEn();
  openModal();AV_AF.pend=pend;
  setTimeout(()=>{
    avAfField('f-name',where);avAfField('f-user',s.user||'');avAfField('f-pw',s.password);
    if(host)avAfField('f-url','https://'+host);
    toast(en?'New account from '+where+' — check and save.':'Conta nova de '+where+' — confirma e guarda.');
  },350);
}

// ── caixa de entrada: «Guardar no Aurora Vault?» → Guardar, e a conta entra sozinha no cofre ──
// O Android cifra cada conta nova com a chave pública do cofre (RSA-OAEP SHA-256 + AES-256-GCM, ver InboxCrypto.java);
// a chave privada vive aqui dentro do cofre (encriptada com a palavra-passe mestra), por isso só o cofre aberto as lê.
const AV_AF_INBOX_AAD='AuroraVault/inbox/v1';
function avAfInboxRec(){try{const r=typeof payloadExtras!=='undefined'&&payloadExtras&&payloadExtras.afInbox;return r&&r.pub&&r.priv?r:null;}catch(e){return null;}}
async function avAfInboxEnsure(){
  if(!avIsApp()||!avAfOn()||typeof masterKey==='undefined'||!masterKey||presentationMode||vaultReadOnly)return;
  const rec=avAfInboxRec();
  if(rec){if(!AV_AF.inboxPending)avAfInboxSend(rec.pub);return;}
  try{
    const kp=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
    const pub=b64e(new Uint8Array(await crypto.subtle.exportKey('spki',kp.publicKey)));
    const priv=b64e(new Uint8Array(await crypto.subtle.exportKey('pkcs8',kp.privateKey)));
    if(!masterKey||avAfInboxRec())return;
    payloadExtras.afInbox={v:1,pub,priv,at:Date.now()};
    // o telemóvel só recebe a chave pública depois de o cofre a ter gravado (senão podia guardar contas que nunca abririam)
    AV_AF.inboxPending=true;
    markUnsaved();
  }catch(e){}
}
// entrega a chave pública ao telemóvel uma vez por sessão (gravação automática e abertura do cofre podiam repetir)
function avAfInboxSend(pub){
  if(!pub||AV_AF.inboxSent===pub)return;
  AV_AF.inboxSent=pub;
  avNative('afInbox',{pub}).catch(()=>{if(AV_AF.inboxSent===pub)AV_AF.inboxSent='';});
}
async function avAfInboxKey(){
  const rec=avAfInboxRec();if(!rec)return null;
  try{return await crypto.subtle.importKey('pkcs8',b64d(rec.priv),{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt']);}catch(e){return null;}
}
async function avAfInboxOpen(key,data){
  const o=JSON.parse(data);if(!o||o.v!==1)throw new Error('formato');
  const raw=new Uint8Array(await crypto.subtle.decrypt({name:'RSA-OAEP'},key,b64d(o.k)));
  const aes=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);raw.fill(0);
  const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(o.iv),additionalData:new TextEncoder().encode(AV_AF_INBOX_AAD)},aes,b64d(o.d));
  return JSON.parse(new TextDecoder().decode(pt));
}
/* Junta uma conta vinda da caixa de entrada (sem formulário à frente): a mesma conta com outra password é atualizada
   (a anterior fica no histórico); se não existir, é criada. «A mesma conta» é estrita, porque não há confirmação:
   - browser verificado: mesmo utilizador e o site da conta é o endereço gravado, ou o domínio registável dele (calculado
     no telemóvel com a lista pública de sufixos) — nunca um site «parente» qualquer;
   - app: mesmo utilizador e a conta já associada a ESTA app (o nome que a app mostra não prova nada). Sem associação,
     entra como conta nova.
   Sem utilizador no ecrã (redefinir a palavra-passe): só há dúvida se houver várias contas desse site. Com uma só, é
   essa; com várias entra à parte, com uma nota, e tu decides. */
function avAfSameHost(v,host,site){const h=avAfHost(v&&v.url).replace(/^www\./,'');return !!h&&(h===host||(!!site&&h===site));}
function avAfSetPw(e,pw){
  e.pwHistory=[e.pw,...(e.pwHistory||[])].filter(Boolean).slice(0,3);
  e.pw=pw;e.pwUpdated=Date.now();
}
async function avAfApplySaved(s){
  const str=(x,n)=>String(x==null?'':x).slice(0,n),lc=x=>String(x||'').trim().toLowerCase();
  const user=str(s&&s.user,300),pw=str(s&&s.password,1000),pkg=str(s&&s.pkg,200),label=str(s&&s.label,120);
  if(!pw)return null;
  const host=s.browser?avAfHost(s.domain).replace(/^www\./,''):'',site=s.browser?str(s.site,255).toLowerCase().replace(/^www\./,''):'';
  const link=!host&&pkg?'app:'+pkg:'';
  const active=(vault||[]).filter(v=>v&&!v.archived),here=host?active.filter(v=>avAfSameHost(v,host,site)):[];
  const live=user?active.filter(v=>lc(v.user)===lc(user)):active;
  let same=null;
  if(host)same=here.find(v=>lc(v.user)===lc(user))||(!user&&here.length===1?here[0]:null);
  else if(link){let id=null;try{id=(await avNative('afLinked',{key:link})||{}).id||null;}catch(e){}if(id)same=live.find(v=>v.id===id)||null;}
  if(!same&&!host)same=live.find(v=>lc(v.name)===lc(label)&&v.pw===pw)||null;   // a mesma conta, igual: não duplica
  if(!same&&!user&&here.some(v=>v.pw===pw))same=here.find(v=>v.pw===pw);        // já tinha entrado com esta
  if(same){
    if(link)avNative('afLink',{key:link,id:same.id}).catch(()=>{});
    if(same.pw===pw)return{kind:'same',e:same};
    avAfSetPw(same,pw);
    return{kind:'updated',e:same};
  }
  const now=Date.now();
  const e={id:now.toString(36)+Math.random().toString(36).slice(2,6),name:host||label||pkg||'Conta',cat:'outro',user,pw,url:host?'https://'+host:'',
    notes:!user&&here.length>1?(avEn()?'New password saved from '+host+', where you have '+here.length+' accounts: move it to the right one.'
      :'Palavra-passe nova guardada de '+host+', onde tens '+here.length+' contas: passa-a para a certa.'):'',
    tags:[],flag:'',fields:[],folderId:null,isWifi:false,attachments:[],fav:false,archived:false,icon:'⭐',
    createdAt:now,order:vault.length,pwUpdated:now,pwHistory:null,reviewedAt:null};
  vault.push(e);
  if(link)avNative('afLink',{key:link,id:e.id}).catch(()=>{});
  return{kind:'added',e};
}
// grava-se junto com a própria conta, no mesmo cofre (as últimas 40; são só nomes de ficheiros: hora e número ao acaso)
function avAfMarkDone(name){payloadExtras.afDone=(Array.isArray(payloadExtras.afDone)?payloadExtras.afDone:[]).filter(n=>n!==name).concat(name).slice(-40);}
async function avAfInboxImport(){
  if(!avIsApp()||typeof masterKey==='undefined'||!masterKey||presentationMode||vaultReadOnly||AV_AF.importing)return;
  const key=await avAfInboxKey();if(!key)return;
  AV_AF.importing=true;
  try{
    let r;try{r=await avNative('afInboxTake');}catch(e){return;}
    const items=(r&&r.items)||[],done=[],added=[],updated=[],gen=[];
    // o cofre sabe o que já importou: se a app fechou antes de o telemóvel apagar a cópia, não entra outra vez
    const seen=new Set(Array.isArray(payloadExtras.afDone)?payloadExtras.afDone:[]);
    for(const it of items){
      if(seen.has(it.name)){done.push(it.name);continue;}
      let s;try{s=await avAfInboxOpen(key,it.data);}catch(e){continue;}   // de outro cofre: fica à espera (apaga-se ao fim de 30 dias)
      if(s&&s.gen){gen.push({name:it.name,s});continue;}   // palavra-passe forte acabada de escolher: pergunta-se no fim
      done.push(it.name);
      const res=await avAfApplySaved(s);
      if(res&&res.kind!=='same')avAfMarkDone(it.name);
      if(res&&res.kind==='added')added.push(res.e);else if(res&&res.kind==='updated')updated.push(res.e);
    }
    const ask=gen.filter(g=>!avAfHasPw(g.s.password)||!done.push(g.name));   // já está no cofre: não há nada a perguntar
    if(ask.length)setTimeout(()=>avAfGenAsk(ask),900);
    if(!done.length)return;
    AV_AF.inboxDone=(AV_AF.inboxDone||[]).concat(done);   // só se apagam do telemóvel depois de o cofre estar gravado
    if(!added.length&&!updated.length){avAfInboxFlush();return;}
    const en=avEn(),all=added.concat(updated);
    try{all.forEach(e=>logActivity(added.includes(e)?'add':'edit',e.name,'🔐'));}catch(e){}
    markUnsaved();renderAll();
    const nm=e=>'<b>'+esc(e.name)+'</b>';
    const msg=added.length===1&&!updated.length?(en?'Saved the new account '+nm(added[0])+' 🔐':'Guardei a conta nova '+nm(added[0])+' 🔐')
      :updated.length===1&&!added.length?(en?'Updated the password of '+nm(updated[0])+' (the old one stays in the history) 🔐':'Atualizei a palavra-passe de '+nm(updated[0])+' (a anterior fica no histórico) 🔐')
      :(en?'Saved '+all.length+' accounts from autofill 🔐':'Guardei '+all.length+' contas do preenchimento automático 🔐');
    setTimeout(()=>avNudge(msg,[{label:en?'View':'Ver',fn:()=>{try{switchTab('vault');editEntry(all[0].id);}catch(e){}}}],15000),400);
  }finally{AV_AF.importing=false;}
}
/* Palavras-passe fortes escolhidas noutra app ou site: o Android guardou-as no momento em que as escolheste, porque ao
   redefinir uma palavra-passe não pergunta nada. Só tu sabes se o site a aceitou e de que conta é, por isso pergunta-se:
   nada é substituído sem dizeres. «Mais tarde» volta a perguntar da próxima vez que abrires o cofre. Com o cofre já
   aberto, é o Android que avisa quando voltas à app (MainActivity.onResume → avNativeGo). */
function avAfHasPw(pw){return !pw||(vault||[]).some(v=>v&&(v.pw===pw||(v.pwHistory||[]).includes(pw)));}
function avAfGenFree(){
  return new Promise(res=>{
    const t0=Date.now(),go=()=>{
      if(typeof masterKey==='undefined'||!masterKey||presentationMode||vaultReadOnly||Date.now()-t0>10*60e3)return res(false);
      if(!document.hidden&&!document.querySelector('.modal-overlay.open,#av-auth.open')&&!avAskOpen()&&!(typeof AVT!=='undefined'&&AVT.on))return res(true);
      setTimeout(go,700);
    };go();
  });
}
async function avAfGenAsk(list){
  if(AV_AF.genAsking)return;
  AV_AF.genAsking=true;AV_AF.genLater=AV_AF.genLater||new Set();
  try{
    for(const it of list){
      if(AV_AF.genLater.has(it.name))continue;
      if(!await avAfGenFree())return;
      if(!avAfHasPw(it.s.password))await avAfGenOne(it);
    }
  }finally{AV_AF.genAsking=false;}
}
function avAfGenPlace(s){return s.browser?avAfHost(s.domain).replace(/^www\./,''):avBidiClean(s.label||s.pkg||'');}
// contas prováveis: no browser, as desse site; numa app, a que lhe está associada ou as que têm o nome dela
async function avAfGenCands(s,active){
  if(s.browser){
    const host=avAfGenPlace(s),site=String(s.site||'').toLowerCase().replace(/^www\./,'');
    return active.filter(v=>avAfSameHost(v,host,site));
  }
  let id=null;try{id=(await avNative('afLinked',{key:'app:'+s.pkg})||{}).id||null;}catch(e){}
  const linked=id&&active.find(v=>v.id===id);if(linked)return[linked];
  const lb=aurNorm(avAfGenPlace(s));
  return lb.length<3?[]:active.filter(v=>{const n=aurNorm(v.name||'');return n.length>2&&(n.includes(lb)||lb.includes(n));});
}
async function avAfGenOne(it){
  const s=it.s,en=avEn(),where=avAfGenPlace(s),active=(vault||[]).filter(v=>v&&!v.archived&&!v.isWifi);
  const cands=await avAfGenCands(s,active),rest=active.filter(v=>!cands.includes(v)).sort((a,b)=>String(a.name).localeCompare(String(b.name),'pt'));
  if(!masterKey)return;
  const d=new Date(s.at||Date.now()),hh=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const when=d.toDateString()===new Date().toDateString()?(en?'today at ':'hoje às ')+hh:d.toLocaleDateString(en?'en-GB':'pt-PT')+(en?' at ':' às ')+hh;
  const box=document.createElement('label');box.className='av-ask-pick form-group';
  const cap=document.createElement('span');cap.textContent=en?'Save it in':'Guardar em';
  const sel=document.createElement('select');sel.id='av-gen-acc';box.append(cap,sel);
  const opt=(to,value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;to.append(o);};
  const nm=v=>avBidiClean((v.name||'')+(v.user?' · '+v.user:''));
  if(cands.length>1)opt(sel,'',en?'Choose the account…':'Escolhe a conta…');
  cands.forEach(v=>opt(sel,v.id,nm(v)));
  opt(sel,'+',en?'New account':'Conta nova');
  if(rest.length){const g=document.createElement('optgroup');g.label=en?'Other accounts':'Outras contas';rest.forEach(v=>opt(g,v.id,nm(v)));sel.append(g);}
  const p=avAsk({title:en?'Strong password to save':'Palavra-passe forte por guardar',
    text:en?'You created it in '+where+', '+when+'. If you did use it there, save it in the right account — the previous one stays in the history.'
      :'Criaste-a em '+where+', '+when+'. Se a chegaste a usar lá, guarda-a na conta certa — a anterior fica no histórico.',
    body:box,ok:en?'Save':'Guardar',cancel:en?'Later':'Mais tarde',extra:en?'I didn’t use it — delete':'Não a usei — apagar',focusOk:true});
  const ok=document.getElementById('av-ask-ok');
  const upd=()=>{if(ok)ok.disabled=!sel.value;};sel.onchange=upd;upd();
  if(!sel.value)setTimeout(()=>{try{sel.focus();}catch(x){}},60);
  const r=await p,to=sel.value;
  if(!masterKey||!r){AV_AF.genLater.add(it.name);return;}
  if(r==='extra'){
    AV_AF.genLater.add(it.name);
    const t=setTimeout(()=>avNative('afInboxDone',{names:[it.name]}).catch(()=>{}),6300);   // só se apaga quando já não dá para desfazer
    avUndoSnack(en?'Password deleted':'Palavra-passe apagada',()=>{clearTimeout(t);AV_AF.genLater.delete(it.name);avAfGenAsk([it]);});
    return;
  }
  if(to==='+'){
    // sai da caixa de entrada quando o formulário estiver guardado (se o fechares, volta a perguntar da próxima vez)
    AV_AF.genLater.add(it.name);
    const host=s.browser?where:'';
    avAfNewForm(s,where,host,!host&&s.pkg?{key:'app:'+s.pkg,at:Date.now(),id:null}:null);
    return;
  }
  const e=vault.find(v=>v.id===to);if(!e)return;
  avAfSetPw(e,s.password);avAfMarkDone(it.name);
  AV_AF.inboxDone=(AV_AF.inboxDone||[]).concat(it.name);
  try{logActivity('edit',e.name,'🔐');}catch(x){}
  markUnsaved();renderAll();
  toast(en?'✓ New password saved in '+avBidiClean(e.name):'✓ Palavra-passe nova guardada em '+avBidiClean(e.name));
}
function avAfInboxFlush(){
  const n=AV_AF.inboxDone||[];if(!n.length||hasUnsaved)return;
  AV_AF.inboxDone=[];
  avNative('afInboxDone',{names:n}).catch(()=>{AV_AF.inboxDone=(AV_AF.inboxDone||[]).concat(n);});
}

// ── avisos de validades com a app fechada: a lista dos próximos avisos fica marcada no telemóvel ──
let _avRemT=0;
function avAppRemind(){if(!avIsApp())return;clearTimeout(_avRemT);_avRemT=setTimeout(avAppRemindNow,400);}
function avAppRemindItems(){
  const en=avEn(),today=new Date();today.setHours(0,0,0,0);
  let ev=[];try{ev=calCollectEvents();}catch(e){return null;}
  const items=[];
  ev.forEach(e=>{
    if(!e||e.type==='holiday')return;
    const d=new Date(e.date);if(isNaN(d))return;d.setHours(0,0,0,0);
    const ymd=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    [30,7,2,0].forEach(n=>{   // como na app: 30, 7, 2 e 0 dias antes, às 9h
      const day=new Date(d);day.setDate(day.getDate()-n);if(day<today)return;
      day.setHours(9,0,0,0);
      const when=n===0?(en?'today':'hoje'):n===1?(en?'tomorrow':'amanhã'):(en?'in '+n+' days':'em '+n+' dias');
      items.push({k:avHashKey(e.type+'|'+e.label+'|'+ymd+'|'+n),at:day.getTime(),t:'Aurora Vault — '+calTypeLabel(e.type),b:e.label+' · '+when});
    });
  });
  return items.sort((a,b)=>a.at-b.at).slice(0,400);
}
function avAppRemindNow(){
  if(!notifsOn){avNative('remindSet',{items:[]}).catch(()=>{});return;}
  if(typeof masterKey==='undefined'||!masterKey||presentationMode)return;
  const items=avAppRemindItems();if(!items)return;
  avNative('remindSet',{items}).catch(()=>{});
}
// a app pergunta uma vez (e mais duas, com semanas de intervalo) se queres os avisos no telemóvel
function avAppAskNotifs(){
  if(notifsOn||presentationMode)return;
  let a={};try{a=JSON.parse(localStorage.getItem('av_notif_ask')||'{}')||{};}catch(e){}
  if((a.n||0)>=3||Date.now()-(a.at||0)<21*864e5)return;
  setTimeout(()=>{
    if(notifsOn||typeof masterKey==='undefined'||!masterKey||presentationMode)return;
    const cur=document.getElementById('av-nudge');if(cur&&cur.classList.contains('show'))return;   // não atropela outro aviso
    if(document.querySelector('.modal-overlay.open'))return;
    const en=avEn();
    try{localStorage.setItem('av_notif_ask',JSON.stringify({n:(a.n||0)+1,at:Date.now()}));}catch(e){}
    avNudge(en?'Want reminders on your phone when a document, card or subscription is about to expire? They work even with the app closed.'
      :'Queres avisos no telemóvel quando um documento, cartão ou subscrição estiver a expirar? Funcionam mesmo com a app fechada.',
      [{label:en?'🔔 Turn on':'🔔 Ativar avisos',fn:()=>{if(!notifsOn)toggleNotifs();}},{label:en?'Not now':'Agora não',fn:()=>{}}],20000);
  },5000);
}

// ── atalhos do ícone, avisos tocados, contas novas e partilhas: o que ficou à espera de o cofre abrir ──
const AV_PEND={save:false,share:false,inbox:false};
async function avNativeGo(){
  let r;try{r=await avNative('takeLaunch');}catch(e){return;}
  if(!r)return;
  if(r.go)pendingGo=r.go;
  if(r.save)AV_PEND.save=true;
  if(r.share)AV_PEND.share=true;
  if(r.inbox)AV_PEND.inbox=true;
  const open=typeof masterKey!=='undefined'&&!!masterKey;
  if(open){avAppPending();return;}
  if(r.save||r.share)toast(avEn()?(r.save?'Unlock the vault to save the new account.':'Unlock the vault to save what you shared.')
    :(r.save?'Desbloqueia o cofre para guardar a conta nova.':'Desbloqueia o cofre para guardar o que partilhaste.'));
}
function avAppPending(){
  if(pendingGo)applyPendingGo();
  if(AV_PEND.save){AV_PEND.save=false;setTimeout(avAfSaveFlow,800);}
  if(AV_PEND.share){AV_PEND.share=false;setTimeout(avAppShareIn,900);}
  if(AV_PEND.inbox){AV_PEND.inbox=false;setTimeout(avAfInboxImport,700);}
}
async function avAppShareIn(){
  if(typeof masterKey==='undefined'||!masterKey||presentationMode)return;
  let m;try{m=await avNative('takeShare');}catch(e){return;}
  if(!m)return;
  const en=avEn(),files=[];
  for(let i=0;i<(m.files||[]).length;i++){
    const f=m.files[i];
    try{const r=await avNative('shareFile',{i});files.push(new File([await b64ToU8(r.data)],f.name||'ficheiro',{type:f.type||''}));}catch(e){}
  }
  avNative('shareDone').catch(()=>{});
  const text=String(m.text||'').trim(),url=/^https?:\/\/\S+$/i.test(text)?text:'';
  const ok=files.length||text?await avShareApply({title:m.title||'',text:url?'':text,url},files):true;
  if(ok&&m.skipped)setTimeout(()=>toast(en?m.skipped+' file(s) left out (too big or unreadable).':m.skipped+' ficheiro(s) ficaram de fora (grandes demais ou ilegíveis).'),2800);
}
// «Gerar password» no ícone: o gerador sozinho, com «Copiar» em vez de «Usar esta password»
function avAppGen(){
  if(typeof openPwGen!=='function')return;
  openPwGen();
  const formOpen=document.getElementById('modal-overlay')?.classList.contains('open');
  AV_APP.genAlone=!formOpen;
  const b=document.getElementById('pwgen-use-btn');if(b&&AV_APP.genAlone)b.textContent=avEn()?'📋 Copy':'📋 Copiar';
}

(function(){
  if(!avIsApp())return;
  const en=()=>avEn();

  // Google Drive: no Android quem autoriza é o próprio Android (credencial «Android» da Google Cloud); a credencial web
  // não serve para nada aqui, mas a app conta com uma para ligar a Drive — fica a do Aurora Vault, sem pedir para colar
  try{if(!dCfg('cid'))dCfg('cid',AV_BUILTIN_CID);}catch(e){}

  // estado inicial (versão, capturas)
  avNative('info').then(r=>{AV_APP.secure=r.secure!==false;AV_APP.version=r.versionName||null;AV_APP.sdk=r.sdk||0;avAppRenderSecure();}).catch(()=>{});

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
    if(!avAppOpen()){const ov=avTopOverlay();if(ov){avCloseOverlay(ov);return true;}return lockBack();}
    if(avBackHandle())return true;
    if(Date.now()-_avBackAt<2200){_avBackAt=0;return false;}
    _avBackAt=Date.now();toast(en()?'Press back again to exit':'Toca outra vez em «voltar» para sair');return true;
  };

  // ao bloquear: apaga anexos abertos noutras apps e fecha a folha de impressão
  avHook('lock','after',()=>{
    AV_AF.pend=null;
    if(AV_AF.genAsking)avAskClose(false);   // a pergunta mostra nomes de contas: não fica por cima do ecrã bloqueado
    avNative('clearTemp').catch(()=>{});const sh=document.getElementById('av-sheet-ov');if(sh)sh.remove();
    // capturas de ecrã permitidas só até bloquear
    if(!AV_APP.secure){AV_APP.secure=true;avNative('setSecure',{on:true}).catch(()=>{});avAppRenderSecure();}
    avNative('appState',{unlocked:false}).catch(()=>{});
  });
  avHook('openSettings','after',()=>{avAppRenderSecure();avAfRender();avAiRender();});
  avHook('setLang','after',()=>{avAppRenderSecure();avAfRender();avAiRender();avAppRemind();});

  // cofre aberto: botão das definições rápidas, o que ficou à espera, índice do preenchimento, avisos
  avHook('unlock','after',()=>{
    avNative('appState',{unlocked:true}).catch(()=>{});
    // Aurora com IA do telemóvel: saber já se o modelo está pronto (sem fazer pergunta nenhuma)
    if(avNanoOn())setTimeout(()=>avAiStatus(true),4000);
    setTimeout(avAppPending,900);
    setTimeout(()=>avAfPush(true),2500);
    AV_AF.inboxPending=false;AV_AF.inboxDone=[];AV_AF.inboxSent='';AV_AF.genLater=new Set();
    setTimeout(()=>{avAfInboxEnsure();avAfInboxImport();},1200);
    avAppAskNotifs();
  });
  avHook('markSaved','after',()=>setTimeout(()=>{
    if(hasUnsaved)return;   // alguma coisa mudou durante a gravação: espera pela próxima
    if(AV_AF.inboxPending&&avAfInboxRec()){AV_AF.inboxPending=false;avAfInboxSend(avAfInboxRec().pub);}
    avAfInboxFlush();
  },0));
  // o cofre mudou: atualiza o índice e os avisos (só quando acalma)
  let remT=0;
  const changed=()=>{avAfSoon();clearTimeout(remT);remT=setTimeout(avAppRemind,3000);};
  avHook('markUnsaved','after',changed);
  avHook('renderAll','after',avAfSoon);

  // conta guardada a partir do preenchimento automático numa app: lembra «esta app → esta conta»
  avHook('saveEntry','before',ctx=>{ctx.af={p:AV_AF.pend,ed:editingId,ids:new Set((vault||[]).map(v=>v.id))};});
  avHook('saveEntry','after',ctx=>{
      const {p,ed,ids}=ctx.af;
      {
        const closed=!document.getElementById('modal-overlay').classList.contains('open');
        if(p&&closed&&Date.now()-p.at<30*60e3){
          // só o formulário que veio da app: a conta que se abriu (p.id) ou a conta nova criada a partir dele
          const nw=p.id?(ed===p.id?vault.find(v=>v.id===ed):null):(!ed?vault.find(v=>!ids.has(v.id)):null);
          if(nw)avNative('afLink',{key:p.key,id:nw.id}).catch(()=>{});
          AV_AF.pend=null;
        }
      }
  });
  // fechar o formulário sem guardar esquece a associação pendente (não passa para a próxima conta que gravares)
  avHook('closeModal','after',()=>{if(!document.getElementById('modal-overlay').classList.contains('open'))AV_AF.pend=null;});
  // gerador aberto pelo atalho do ícone: copia em vez de «usar» (não há formulário aberto)
  avHook('usePwGen','before',ctx=>{
      if(!AV_APP.genAlone)return;
      ctx.skip=true;
      const v=(document.getElementById('pwgen-result')||{}).value||'';
      if(v)copyText(v,t('pwCopied'));
      closePwGen();
  });
  avHook('closePwGen','after',()=>{
      if(AV_APP.genAlone){AV_APP.genAlone=false;const b=document.getElementById('pwgen-use-btn');if(b)b.textContent=t('pwgenUse');}
  });

  // atalho, aviso ou partilha que abriu a app (o Android avisa também quando a app já está aberta)
  window.avNativeGo=avNativeGo;
  avNativeGo();

  // depois de autorizar «Instalar apps desconhecidas», volta a mostrar o aviso da versão nova
  document.addEventListener('visibilitychange',()=>{
    // de volta das definições do Android (preenchimento automático): atualiza o estado
    if(!document.hidden&&document.getElementById('settings-overlay')?.classList.contains('open'))avAfRender();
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
  // «Carregar cofre»: o Android não conhece a extensão .vault e a app fechava-se ao abrir a janela — mostra todos os ficheiros
  const fi=document.getElementById('file-input');if(fi)fi.removeAttribute('accept');
  document.addEventListener('DOMContentLoaded',()=>{barStyle();try{new MutationObserver(barSoon).observe(document.body,{attributes:true,attributeFilter:['class','style']});}catch(e){}});
  if(document.body)barStyle();
})();
