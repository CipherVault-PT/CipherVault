/* ══ v9.75 — COFRE GUARDADO NA APP (browsers sem acesso direto a ficheiros) + DIAGNÓSTICO ══
   Sem acesso direto a ficheiros (Chrome Android < 132, Samsung Internet, Firefox, iPhone…), o cofre encriptado
   vive no armazenamento da app neste dispositivo: abre direto no PIN/impressão digital e grava sem downloads.
   Cópias em ficheiro passam a ser pedidas (Definições → Importar, exportar e partilhar) e há um lembrete se o Drive estiver desligado. */
async function avDevInit(migr){
  let loc=null;try{loc=await localVaultGet();}catch(e){}
  if(!loc||!loc.json||pendingVaultFile||pendingVaultText)return false;
  pendingVaultText=loc.json;lockSwipeNeed=true;lockSwipeRetry=false;lockShowPwStep();AV_MIGR=!!migr;
  if(!FSA_OK){try{localStorage.setItem('av_dev_mode','1');}catch(e){}}
  const fn=document.getElementById('l-file-name');if(fn)fn.textContent=migr?(currentLang==='en'?'Copy on this device (most recent)':'Cópia deste dispositivo (a mais recente)'):(driveOn()?(currentLang==='en'?'Vault on this device, synced with Drive':'Cofre neste dispositivo, sincronizado com o Drive'):(currentLang==='en'?'Vault stored on this device':'Cofre guardado neste dispositivo'));
  const fm=document.getElementById('l-file-meta');if(fm)fm.style.display='none';
  await refreshQuickUnlock(true);
  return true;
}
function avDevPersist(){
  try{if(localStorage.getItem('av_persist_asked')==='1')return;localStorage.setItem('av_persist_asked','1');}catch(e){}
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}
}
/* v13.17 — aviso de cópias de segurança. O cofre não vive num servidor: se o telemóvel se perder sem uma cópia noutro
   sítio, perde-se tudo. Só avisa quando há alterações que ainda não estão em nenhuma cópia fora deste dispositivo:
   · com o Google Drive ligado — alterações por enviar há 2 dias ou mais (p. ex. o login da Google expirou): urgente;
   · sem Drive — alterações sem cópia exportada há 14 dias ou mais (urgente a partir de 45).
   Contam como cópia fora do dispositivo: envio para o Drive, «Exportar», «Descarregar cópia» e o kit da pen com o cofre.
   (As cópias automáticas para as Transferências ficam no mesmo telemóvel: não contam.) */
const AV_BK={drivePendDays:2,warnDays:14,urgentDays:45};
function avBkGet(k){try{return +localStorage.getItem(k)||0;}catch(e){return 0;}}
function avBkDirty(){try{if(!localStorage.getItem('av_bk_since'))localStorage.setItem('av_bk_since',String(Date.now()));}catch(e){}}
function avBkClean(){try{localStorage.removeItem('av_bk_since');localStorage.removeItem('av_bk_pend');localStorage.setItem('av_off_copy',String(Date.now()));}catch(e){}}
function avBkPend(p){try{if(p){if(!localStorage.getItem('av_bk_pend'))localStorage.setItem('av_bk_pend',String(Date.now()));}else localStorage.removeItem('av_bk_pend');}catch(e){}try{homeRender();}catch(e){}}
function avBackupAlert(){
  if((typeof presentationMode!=='undefined'&&presentationMode)||typeof masterKey==='undefined'||!masterKey)return null;
  const has=[vault,notes,documents,bankCards,totp,personalInfo].some(a=>Array.isArray(a)&&a.length);if(!has)return null;
  const en=avEn(),now=Date.now(),D=864e5;
  if(typeof driveOn==='function'&&driveOn()){
    const p=avBkGet('av_bk_pend');if(!p)return null;
    const d=Math.floor((now-p)/D);if(d<AV_BK.drivePendDays)return null;
    return {k:'bk:drive:'+d,sev:3,n:-2,ic:'☁️',
      t:en?'<b>Google Drive</b> hasn’t received your changes for '+d+' days':'O <b>Google Drive</b> não recebe as tuas alterações há '+d+' dias',
      s:en?'Tap to sign in again and send them — for now they’re only on this device':'Toca para voltar a entrar e enviá-las — por agora só estão neste dispositivo',go:()=>driveSyncNow()};
  }
  const s=avBkGet('av_bk_since');if(!s)return null;
  const d=Math.floor((now-s)/D);if(d<AV_BK.warnDays)return null;
  const last=avBkGet('av_off_copy');
  const when=last?(en?'the last one outside this device was ':'a última fora deste dispositivo foi ')+avRelDays(-Math.floor((now-last)/D),en):(en?'there’s none outside this device yet':'ainda não há nenhuma fora deste dispositivo');
  return {k:'bk:exp:'+d,sev:d>=AV_BK.urgentDays?3:2,n:-1,ic:'💾',
    t:en?'Changes from <b>'+d+' days</b> ago have no backup':'Há <b>'+d+' dias</b> de alterações sem cópia de segurança',
    s:(en?'Tap to export a copy — ':'Toca para exportar uma cópia — ')+when+(en?' (or turn on Google Drive)':' (ou liga o Google Drive)'),go:()=>avExportVault()};
}
avHook('markUnsaved','before',()=>{if(typeof masterKey!=='undefined'&&masterKey&&!(typeof presentationMode!=='undefined'&&presentationMode))avBkDirty();});
async function avExportVault(){
  const en=avEn();
  try{if(hasUnsaved)await saveFile({auto:true});}catch(e){}
  let l=null;try{l=await localVaultGet();}catch(e){}
  if(!l||!l.json){toast(en?'Nothing to export yet — save first.':'Ainda não há nada para exportar — grava primeiro.');return;}
  const d=new Date(),z=n=>String(n).padStart(2,'0');
  downloadVault(JSON.parse(l.json),'ciphervault_'+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'.vault');
  try{localStorage.setItem('av_last_export',String(Date.now()));}catch(e){}
  avBkClean();
  toast(en?'Copy exported (encrypted) — keep it somewhere safe.':'Cópia exportada (encriptada) — guarda-a num sítio seguro.');
  try{aurAlertsRender();}catch(e){}
}
function avBrowser(){
  const ua=navigator.userAgent||'';let m;
  if(/; wv\)/.test(ua))return {n:'WebView (browser dentro de outra app)',v:0};
  if((m=ua.match(/SamsungBrowser\/(\d+)/)))return {n:'Samsung Internet',v:+m[1]};
  if((m=ua.match(/EdgA?\/(\d+)/)))return {n:'Edge',v:+m[1]};
  if((m=ua.match(/OPR\/(\d+)/)))return {n:'Opera',v:+m[1]};
  if((m=ua.match(/(?:Firefox|FxiOS)\/(\d+)/)))return {n:'Firefox',v:+m[1]};
  if((m=ua.match(/CriOS\/(\d+)/)))return {n:'Chrome (iPhone)',v:+m[1]};
  if((m=ua.match(/Chrome\/(\d+)/)))return {n:'Chrome',v:+m[1]};
  if(/Safari/.test(ua)&&(m=ua.match(/Version\/(\d+)/)))return {n:'Safari',v:+m[1]};
  return {n:'?',v:0};
}
async function avRenderDiag(){
  const el=document.getElementById('av-diag');if(!el)return;const en=avEn();
  const ttl=document.getElementById('s-diag-title');if(ttl)ttl.textContent=en?'Diagnostics':'Diagnóstico';
  const ua=navigator.userAgent||'',br=avBrowser();
  const os=/Android/.test(ua)?'Android':/iPhone|iPad|iPod/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':/Mac OS/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'?';
  let persisted=null;try{if(navigator.storage&&navigator.storage.persisted)persisted=await navigator.storage.persisted();}catch(e){}
  const inst=avIsApp()||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  const Y=en?'yes':'sim',N=en?'no':'não';
  const where=FSA_OK?(vaultFileHandle?(en?'file «':'ficheiro «')+esc(vaultFileHandle.name)+'»':(en?'file (chosen when opening)':'ficheiro (escolhido ao abrir)')):(en?'app storage on this device':'armazenamento da app neste dispositivo');
  const rows=[
    [en?'Browser':'Browser',avIsApp()?(en?'Android app (APK)':'App Android (APK)'):esc(br.n)+(br.v?' '+br.v:'')+' · '+os+(inst?(en?' · installed app':' · app instalada'):'')],
    [en?'Direct file access':'Acesso direto a ficheiros',FSA_OK?Y:N],
    [en?'Where the vault lives':'Onde está o cofre',where],
    [en?'Persistent storage':'Armazenamento persistente',persisted===null?'—':(persisted?Y:N)],
    ['Google Drive',(typeof driveOn==='function'&&driveOn())?(en?'connected':'ligado'):(en?'off':'desligado')],
    [en?'App version':'Versão da app','v'+(typeof APP_VERSION!=='undefined'?APP_VERSION:'?')]
  ];
  let tip='';
  if(!FSA_OK){
    if(br.n==='Chrome'&&br.v&&br.v<132&&os==='Android')tip=en?'Update Chrome to version 132 or later so the app can use the vault file directly.':'Atualiza o Chrome para a versão 132 ou mais recente para a app poder usar o ficheiro do cofre diretamente.';
    else if(avIsApp())tip=en?'The vault is kept (encrypted) inside the app on this phone. Connect Google Drive or export a copy regularly (Settings → Import, export and share).':'O cofre fica guardado (encriptado) dentro da app, neste telemóvel. Liga o Google Drive ou exporta uma cópia de vez em quando (Definições → Importar, exportar e partilhar).';
    else tip=en?'This browser can’t open files directly, so the vault is kept (encrypted) in the app on this device. Connect Google Drive or export a copy regularly (Settings → Import, export and share).':'Este browser não abre ficheiros diretamente, por isso o cofre fica guardado (encriptado) na app, neste dispositivo. Liga o Google Drive ou exporta uma cópia de vez em quando (Definições → Importar, exportar e partilhar).';
  }
  el.innerHTML=rows.map(r=>'<div style="display:flex;justify-content:space-between;gap:12px;border-top:1px solid var(--border);padding:3px 0"><span>'+r[0]+'</span><b style="color:var(--text);font-weight:500;text-align:right">'+r[1]+'</b></div>').join('')+(tip?'<div style="margin-top:8px;line-height:1.6">'+tip+'</div>':'');
}
(function(){
  avHook('switchSettingsTab','after',ctx=>{if(ctx.args[0]==='sobre')avRenderDiag();});
  avHook('openSettings','after',()=>avRenderDiag());
  // lembrete de cópia quando o cofre só vive neste dispositivo e o Drive está desligado
  avHook('aurAlerts','after',ctx=>{const out=ctx.result;try{
    const b=avBackupAlert(),day=new Date().toISOString().slice(0,10);
    if(b&&aurAlertsDismissed()[avHashKey(b.k)]!==day)out.unshift({k:b.k,ic:b.ic,html:b.t+' — '+b.s,run:b.go});
  }catch(e){}ctx.result=out.slice(0,4);});
})();


/* ══ v9.76 — CÓPIA AUTOMÁTICA PARA AS TRANSFERÊNCIAS (browsers sem acesso direto a ficheiros) ══
   O cofre continua encriptado (é o mesmo ficheiro .vault). Só quando houve alterações, no máximo 1× por
   semana (ou dia), e só em momentos com gesto do utilizador (gravar, entrar, bloquear). Desligada com o Drive ligado. */
let AV_MIGR=false;
function avBackupFreq(){try{const v=localStorage.getItem('av_bk_freq');return v==='daily'||v==='off'?v:'weekly';}catch(e){return 'weekly';}}
function avSetBkFreq(v){try{localStorage.setItem('av_bk_freq',v);}catch(e){}avRenderSettings();const en=avEn();
  toast(v==='off'?(en?'Automatic copy off — remember to export a copy (Settings → Import, export and share).':'Cópia automática desligada — lembra-te de exportar (Definições → Importar, exportar e partilhar).'):(v==='daily'?(en?'Automatic copy: daily (when something changed).':'Cópia automática: diária (quando há alterações).'):(en?'Automatic copy: weekly (when something changed).':'Cópia automática: semanal (quando há alterações).')));}
function avMarkChange(){try{localStorage.setItem('av_last_change',String(Date.now()));}catch(e){}}
async function avAutoBackupMaybe(){
  if(FSA_OK||presentationMode)return false;
  if(typeof driveOn==='function'&&driveOn())return false;
  const f=avBackupFreq();if(f==='off')return false;
  const period=f==='daily'?864e5:7*864e5,last=+localStorage.getItem('av_wk_last')||0,ch=+localStorage.getItem('av_last_change')||0;
  if(last&&ch<=last)return false;
  if(last&&Date.now()-last<period)return false;
  let l=null;try{l=await localVaultGet();}catch(e){}
  if(!l||!l.json)return false;
  const d=new Date(),z=n=>String(n).padStart(2,'0');
  downloadVault(JSON.parse(l.json),'ciphervault_backup_'+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'.vault');
  try{localStorage.setItem('av_wk_last',String(Date.now()));localStorage.setItem('av_last_export',String(Date.now()));}catch(e){}
  const en=avEn();
  toast(en?'Backup copy saved to Downloads (encrypted). You can delete older copies.':'Cópia de segurança guardada nas Transferências (encriptada). Podes apagar as antigas.');
  return true;
}
function avDevHint(show){
  let el=document.getElementById('l-dev-hint');
  if(!show){if(el)el.style.display='none';return;}
  if(!el){const init=document.getElementById('login-state-initial');if(!init)return;el=document.createElement('div');el.id='l-dev-hint';el.style.cssText='margin-top:14px;padding:10px 12px;border-radius:10px;border:1px dashed rgba(var(--accent-rgb),.45);font-size:.66rem;line-height:1.6;color:var(--text-muted);text-align:left';init.appendChild(el);}
  const en=avEn();el.style.display='block';
  if(avIsApp()){el.innerHTML=en?'The vault is kept inside the app on this phone. <b>Lost access?</b> Tap <b>Load vault</b> and choose the most recent copy in <i>Downloads/Aurora Vault</i>.':'O cofre fica guardado dentro da app neste telemóvel. <b>Perdeste o acesso?</b> Toca em <b>Carregar cofre</b> e escolhe a cópia mais recente em <i>Transferências/Aurora Vault</i>.';return;}
  el.innerHTML=en?'In this browser the vault is kept inside the app. <b>Lost access?</b> Tap <b>Load vault</b> and choose the most recent copy in Downloads (<i>ciphervault_backup_YYYY-MM-DD.vault</i>).':'Neste browser o cofre fica guardado na app. <b>Perdeste o acesso?</b> Toca em <b>Carregar cofre</b> e escolhe a cópia mais recente nas Transferências (<i>ciphervault_backup_AAAA-MM-DD.vault</i>).';
}
(function(){
  avHook('unlock','after',()=>{
    setTimeout(()=>{try{avAutoBackupMaybe();}catch(e){}
      if(AV_MIGR&&FSA_OK){AV_MIGR=false;try{toast(avEn()?'Your browser can now save to a file — tap “Not saved” / Save to choose where to create the vault file.':'O teu browser já consegue guardar num ficheiro — toca em «Por gravar» / Guardar para escolheres onde criar o ficheiro do cofre.');hasUnsaved=true;avRenderSaveState();}catch(e){}}
    },2500);});
  avHook('lock','before',()=>avAutoBackupMaybe());
  avHook('markSaved','after',()=>{if(vaultFileHandle&&FSA_OK)localStorage.removeItem('av_dev_mode');});
})();


