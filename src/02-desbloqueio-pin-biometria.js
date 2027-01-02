// ══ CRYPTO ══ → js/crypto.js

// ══ INDEXEDDB KV (handles de ficheiros) ══
// Uma só ligação reutilizada (antes abria-se uma nova em cada leitura/escrita e nenhuma era fechada)
let _idbP=null;
function idbOpen(){
  if(_idbP)return _idbP;
  _idbP=new Promise((res,rej)=>{
    const r=indexedDB.open('ciphervault',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('kv');
    r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();_idbP=null;};db.onclose=()=>{_idbP=null;};res(db);};
    r.onerror=()=>{_idbP=null;rej(r.error);};
  });
  return _idbP;
}
function idbTx(mode,run){
  const attempt=retry=>idbOpen().then(db=>new Promise((res,rej)=>{
    const tx=db.transaction('kv',mode);
    tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error('abort'));
    run(tx.objectStore('kv'),tx,res,rej);
  })).catch(e=>{if(retry&&e&&e.name==='InvalidStateError'){_idbP=null;return attempt(false);}throw e;});
  return attempt(true);
}
async function idbSet(k,v){return idbTx('readwrite',(st,tx,res)=>{st.put(v,k);tx.oncomplete=()=>res();});}
async function idbGet(k){return idbTx('readonly',(st,tx,res,rej)=>{const rq=st.get(k);rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);});}
async function idbDel(k){return idbTx('readwrite',(st,tx,res)=>{st.delete(k);tx.oncomplete=()=>res();});}

// ══ FILE SYSTEM ACCESS ══
let vaultFileHandle=null;
/* v13.23: na app Android nunca. O motor de browser dos telemóveis recentes já tem esta função, mas a autorização do
   ficheiro perde-se quando a app fecha e não há como voltar a dá-la: cada gravação à mão falhava e deixava cópias nas
   Transferências. Na app o cofre vive cá dentro (e no Drive), como nos browsers sem acesso a ficheiros. */
const FSA_OK=!avIsApp()&&'showOpenFilePicker' in window;
async function vaultHandleGet(){if(!FSA_OK)return null;try{return await idbGet('vaultHandle')||null;}catch(e){return null;}}
async function refreshContinueBtn(){
  const wrap=document.getElementById('l-continue-wrap');if(!wrap)return;
  if(!FSA_OK){wrap.style.display='none';return;}
  try{
    const h=await vaultHandleGet();
    if(h){
      wrap.style.display='flex';
      document.getElementById('l-continue-name').textContent=h.name;
    }else wrap.style.display='none';
  }catch(e){wrap.style.display='none';}
}
async function showFileMeta(file){
  const el=document.getElementById('l-file-meta');
  if(!el||!file)return;
  const en=currentLang==='en';
  const warn=[];let ago='';
  if(file.lastModified){
    const diff=Date.now()-file.lastModified,days=Math.floor(diff/86400000),hrs=Math.floor(diff/3600000);
    if(days>=1)ago=en?`${days} day(s) ago`:`há ${days} dia(s)`;
    else if(hrs>=1)ago=en?`${hrs}h ago`:`há ${hrs}h`;
    else ago=en?'less than 1h ago':'há menos de 1h';
    if(days>=30)warn.push('⚠️ '+(en?'This copy is over a month old.':'Esta cópia tem mais de um mês.'));
  }
  try{
    const obj=JSON.parse(await file.text());
    const fmt=obj&&obj.payload&&obj.payload.v?obj.payload.v:1;
    if(fmt>3)warn.push('<span style="color:var(--red)">⚠️ '+(en?'Saved by a newer app version.':'Gravado por uma versão mais recente da app.')+'</span>');
  }catch(e){}
  const fn=document.getElementById('l-file-name');
  if(fn)fn.textContent=file.name+(ago?' · '+(en?'saved ':'gravado ')+ago:'');
  el.innerHTML=warn.map(w=>'<div>'+w+'</div>').join('');
  el.style.display=warn.length?'block':'none';
}
async function continueLastVault(){
  if(lockedOut)return;
  try{
    const h=await vaultHandleGet();if(!h)return;
    let perm=await h.queryPermission({mode:'readwrite'});
    if(perm!=='granted')perm=await h.requestPermission({mode:'readwrite'});
    if(perm!=='granted'){toast(currentLang==='en'?'Permission denied.':'Permissão negada.');return;}
    vaultFileHandle=h;lockSwipeNeed=false;
    const file=await h.getFile();
    pendingVaultFile=file;
    document.getElementById('login-state-initial').style.display='none';
    document.getElementById('login-state-open').style.display='block';
    document.getElementById('open-step-file').style.display='none';
    document.getElementById('open-step-pw').style.display='block';
    document.getElementById('l-file-name').textContent='📁 '+file.name;
    document.getElementById('master-pw').value='';
    showFileMeta(file);
    refreshQuickUnlock(true);
  }catch(e){
    toast(currentLang==='en'?'Could not open the file.':'Não foi possível abrir o ficheiro.');
    try{await idbDel('vaultHandle');}catch(_){}
    refreshContinueBtn();
  }
}
async function forgetLastVault(ev){
  if(ev)ev.stopPropagation();
  try{await idbDel('vaultHandle');}catch(e){}
  await forgetQuickUnlock();
  vaultFileHandle=null;
  refreshContinueBtn();
  toast(currentLang==='en'?'File forgotten.':'Ficheiro esquecido.');
}
async function pickVaultFile(){
  if(!FSA_OK){document.getElementById('file-input').click();return;}
  try{
    const[h]=await window.showOpenFilePicker({types:[{description:'Aurora Vault',accept:{'application/octet-stream':['.vault','.cofre']}}]});
    vaultFileHandle=h;
    try{await idbSet('vaultHandle',h);}catch(e){}
    const file=await h.getFile();
    pendingVaultText=null;lockHeldPw=null;
    pendingVaultFile=file;
    document.getElementById('open-step-file').style.display='none';
    document.getElementById('open-step-pw').style.display='block';
    document.getElementById('l-file-name').textContent=file.name;
    document.getElementById('master-pw').value='';
    showFileMeta(file);lockSubText();
    refreshQuickUnlock(true);
  }catch(e){/* cancelado */}
}

// ══ DESBLOQUEIO RÁPIDO (PIN 24h + biometria WebAuthn PRF) ══
const PIN_MAX_TRIES=5,PIN_ITER=600000;
const PIN_DURATIONS={'1':1,'7':7,'30':30,'never':null};
function pinDurationKey(){try{return localStorage.getItem('cv_pin_days')||'30';}catch(e){return '30';}}
function pinDurationMs(){const d=PIN_DURATIONS[pinDurationKey()];return d===null||d===undefined?null:d*86400000;}
function pinExpiryFromNow(){const ms=pinDurationMs();return ms===null?null:Date.now()+ms;}
function pinDurationLabel(k){
  const en=currentLang==='en';
  return{'1':en?'1 day':'1 dia','7':en?'7 days':'7 dias','30':en?'30 days':'30 dias','never':en?'Never expires':'Sem expirar'}[k]||k;
}
function bytesToArr(u8){return Array.from(u8);}
function arrToBytes(a){return new Uint8Array(a);}
async function pinKeyFrom(pin,salt){
  const km=await crypto.subtle.importKey('raw',new TextEncoder().encode('cvpin:'+pin),{name:'PBKDF2'},false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:PIN_ITER,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function wrapSecret(key,text){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(text)));
  return{iv:bytesToArr(iv),wrapped:bytesToArr(ct)};
}
async function unwrapSecret(key,rec){
  const out=await crypto.subtle.decrypt({name:'AES-GCM',iv:arrToBytes(rec.iv)},key,arrToBytes(rec.wrapped));
  return new TextDecoder().decode(out);
}
function pinEnabledFlag(v){
  try{if(v===undefined)return localStorage.getItem('cv_pin_on')==='1';localStorage.setItem('cv_pin_on',v?'1':'0');}catch(e){}
  return !!v;
}
/* O PIN e a biometria guardam (encriptados) a palavra-passe e a chave já derivada do cofre:
   assim abrir com PIN custa uma só derivação e a biometria é imediata. Registos antigos só têm a palavra-passe. */
const PIN_LEN=6;
let _quKeys={};
// Tudo o que lê e regrava os registos do PIN/biometria corre em fila: em paralelo, um sobrepunha-se ao outro
// (e o contador de tentativas do PIN era contornável)
let _pinQ=Promise.resolve();
function pinSerial(fn){return function(...a){const p=_pinQ.then(()=>fn(...a));_pinQ=p.catch(()=>{});return p;};}
const b64e=u8=>btoa(String.fromCharCode(...u8));
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function quickSecret(){
  const raw=masterKey&&KEY_RAW.get(masterKey);
  if(!raw||!window._salt)return masterPwRaw;
  return 'AVQ2:'+JSON.stringify({pw:masterPwRaw,k:b64e(raw),s:b64e(window._salt),i:curIter()});
}
function parseQuickSecret(txt){
  if(!txt.startsWith('AVQ2:'))return{pw:txt};
  const o=JSON.parse(txt.slice(5));return{pw:o.pw,qk:o};
}
/* O registo do PIN (já encriptado com o PIN) vai selado outra vez com uma chave que não sai do dispositivo.
   App Android: chave do chip de segurança — quem copiar os dados da app não consegue tentar PINs noutro computador.
   Browser: chave AES deste browser, não exportável — quem levar só o registo não consegue tentar PINs noutro lado.
   (No browser não há chip: quem copiar o disco inteiro leva também a chave. Por isso o aviso nas definições.) */
const AV_FILE_ORIGIN=location.protocol==='file:';
async function pinDevKey(create){
  let k=null;try{k=await idbGet('qu_dk');}catch(e){}
  if(k||!create)return k||null;
  k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  await idbSet('qu_dk',k);
  return k;
}
async function pinSeal(w){
  const inner=JSON.stringify({iv:w.iv,wrapped:w.wrapped});
  if(avIsApp()){const r=await avNative('ksSeal',{data:inner});return{ks:r.sealed};}
  const k=await pinDevKey(true),iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(inner)));
  return{bs:{iv:b64e(iv),data:b64e(ct)}};
}
async function pinOpen(rec){
  if(rec.ks){const r=await avNative('ksOpen',{sealed:rec.ks});return JSON.parse(r.data);}
  if(rec.bs){
    const k=await pinDevKey(false);if(!k)throw new Error('nodk');
    const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(rec.bs.iv)},k,b64d(rec.bs.data));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  return rec;
}
function pinPut(rec,sealed){delete rec.iv;delete rec.wrapped;delete rec.ks;delete rec.bs;return Object.assign(rec,sealed);}
// registos de antes do selo do browser: selam-se no primeiro PIN certo
async function pinResealOld(rec,inner){if(!rec.ks&&!rec.bs){try{pinPut(rec,await pinSeal(inner));}catch(e){}}}
function quickFresh(qk){return !!(qk&&masterKey&&window._salt&&qk.i===curIter()&&qk.s===b64e(window._salt));}
const refreshQuickSecrets=pinSerial(async function(){
  if(!masterPwRaw||!masterKey)return;
  const sec=quickSecret();
  try{
    const kp=_quKeys.pin,rec=kp&&await getPinRec();
    if(rec&&sameBytes(rec.salt,kp.salt)){const w=await wrapSecret(kp.key,sec);pinPut(rec,await pinSeal(w));await idbSet('qu_pin',rec);}
  }catch(e){}
  try{
    const kb=_quKeys.bio,rec=kb&&await idbGet('qu_bio');
    if(rec&&sameBytes(rec.credId,kb.credId)){const w=await wrapSecret(kb.key,sec);rec.iv=w.iv;rec.wrapped=w.wrapped;await idbSet('qu_bio',rec);}
  }catch(e){}
});
const savePinUnlock=pinSerial(async function(pin){
  if(!masterPwRaw||AV_FILE_ORIGIN)return false;
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const key=await pinKeyFrom(pin,salt);
  const w=await wrapSecret(key,quickSecret());
  let sealed;try{sealed=await pinSeal(w);}catch(e){return false;}
  await idbSet('qu_pin',pinPut({salt:bytesToArr(salt),expiresAt:pinExpiryFromNow(),tries:0,len:pin.length},sealed));
  _quKeys.pin={key,salt:bytesToArr(salt)};
  pinEnabledFlag(true);
  return true;
});
async function getPinRec(){
  try{
    const rec=await idbGet('qu_pin');
    if(!rec)return null;
    if(rec.expiresAt&&Date.now()>rec.expiresAt){await idbDel('qu_pin');return null;}
    return rec;
  }catch(e){return null;}
}
const tryPin=pinSerial(tryPinRun);
async function tryPinRun(pin){
  const rec=await getPinRec();
  if(!rec)return{gone:true};
  let inner;
  try{inner=await pinOpen(rec);}catch(e){await idbDel('qu_pin');return{gone:true};}   // chave do chip perdida: não é PIN errado
  try{
    const key=await pinKeyFrom(pin,arrToBytes(rec.salt));
    const q=parseQuickSecret(await unwrapSecret(key,inner));
    await pinResealOld(rec,inner);
    rec.tries=0;rec.expiresAt=pinExpiryFromNow();await idbSet('qu_pin',rec);
    _quKeys.pin={key,salt:rec.salt};
    return{...q,len:rec.len||4};
  }catch(e){
    rec.tries=(rec.tries||0)+1;
    if(rec.tries>=PIN_MAX_TRIES){await idbDel('qu_pin');return{blocked:true};}
    await idbSet('qu_pin',rec);
    return{left:PIN_MAX_TRIES-rec.tries};
  }
}
const clearPinUnlock=pinSerial(async function(keepFlag){
  try{await idbDel('qu_pin');}catch(e){}
  if(!keepFlag)pinEnabledFlag(false);
});
// ── Biometria ──
async function bioSupported(){
  if(avIsApp()){try{return !!(await avNative('bioAvailable')).available;}catch(e){return false;}}
  if(AV_FILE_ORIGIN||!window.PublicKeyCredential||!window.isSecureContext)return false;
  try{return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();}catch(e){return false;}
}
async function prfEval(credIdArr,saltArr){
  if(avIsApp())return avAppPrf(credIdArr,saltArr);
  const assertion=await navigator.credentials.get({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials:[{type:'public-key',id:arrToBytes(credIdArr)}],
    userVerification:'required',timeout:60000,
    extensions:{prf:{eval:{first:arrToBytes(saltArr)}}}
  }});
  const r=assertion?.getClientExtensionResults?.();
  const first=r&&r.prf&&r.prf.results&&r.prf.results.first;
  return first?new Uint8Array(first):null;
}
async function prfToKey(bytes){
  return crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
// Cria a credencial da biometria. No browser é uma passkey com PRF; na app Android, uma chave HMAC no chip do telemóvel
// que só trabalha depois da impressão digital (faz o mesmo papel que o PRF).
async function bioCreateCred(rpName,userName){
  if(avIsApp()){try{const r=await avNative('bioCreate');return{credId:bytesToArr(b64d(r.id))};}catch(e){return{err:'create'};}}
  let cred;
  try{
    cred=await navigator.credentials.create({publicKey:{
      challenge:crypto.getRandomValues(new Uint8Array(32)),
      rp:{name:rpName,id:location.hostname},
      user:{id:crypto.getRandomValues(new Uint8Array(16)),name:userName,displayName:rpName},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
      timeout:60000,extensions:{prf:{}}
    }});
  }catch(e){return{err:e&&e.name==='NotAllowedError'?'cancelled':'create'};}
  if(!cred)return{err:'create'};
  const ext=cred.getClientExtensionResults?.();
  if(ext&&ext.prf&&ext.prf.enabled===false)return{err:'noprf'};
  return{credId:bytesToArr(new Uint8Array(cred.rawId))};
}
// 1.ª leitura logo a seguir a criar: cancelar não é «dispositivo sem suporte»; e a chave que ficou por usar é apagada
async function bioFirstPrf(credId,salt){
  try{const prf=await prfEval(credId,salt);if(prf)return{prf};}
  catch(e){bioKeyDel(credId);return{err:e&&e.name==='NotAllowedError'?'cancelled':'noprf'};}
  bioKeyDel(credId);return{err:'noprf'};
}
async function saveBioUnlock(){
  if(!masterPwRaw)return{err:'nopw'};
  if(!await bioSupported())return{err:'unsupported'};
  const c=await bioCreateCred('Aurora Vault','Aurora Vault');if(c.err)return c;
  const credId=c.credId;
  const salt=bytesToArr(crypto.getRandomValues(new Uint8Array(32)));
  const f=await bioFirstPrf(credId,salt);if(f.err)return f;
  const prf=f.prf;
  const key=await prfToKey(prf);
  const w=await wrapSecret(key,quickSecret());
  await pinSerial(()=>idbSet('qu_bio',{credId,salt,iv:w.iv,wrapped:w.wrapped}))();
  _quKeys.bio={key,credId};
  return{ok:true};
}
async function tryBio(){
  let rec;
  try{rec=await idbGet('qu_bio');}catch(e){rec=null;}
  if(!rec)return{gone:true};
  let prf;
  try{prf=await prfEval(rec.credId,rec.salt);}
  catch(e){
    if(e&&e.avGone){await clearBioUnlock();return{gone:true};}   // app Android: impressões digitais mudaram → volta a ativar
    return{err:e&&e.name==='NotAllowedError'?'cancelled':'failed'};
  }
  if(!prf)return{err:'failed'};
  try{
    const key=await prfToKey(prf);
    const q=parseQuickSecret(await unwrapSecret(key,rec));
    _quKeys.bio={key,credId:rec.credId};
    return q;
  }catch(e){return{err:'failed'};}
}
const touchPinExpiry=pinSerial(async function(){
  try{
    const rec=await idbGet('qu_pin');
    if(!rec)return;
    rec.expiresAt=pinExpiryFromNow();
    await idbSet('qu_pin',rec);
  }catch(e){}
});
async function setPinDuration(v){
  const days=k=>{const d=PIN_DURATIONS[k];return d===null?Infinity:(d||0);};
  if(days(v)>days(pinDurationKey())&&!(await avAuthMaster(currentLang==='en'?'To keep the PIN valid for longer':'Para o PIN valer durante mais tempo'))){renderQuickSettings();return;}
  try{localStorage.setItem('cv_pin_days',v);}catch(e){}
  await touchPinExpiry();
  renderQuickSettings();
  const en=currentLang==='en';
  toast((en?'PIN validity: ':'Validade do PIN: ')+pinDurationLabel(v));
}
// apaga o registo da biometria e, na app Android, a chave dele no chip do telemóvel
function bioKeyDel(credId){if(avIsApp()&&credId)avNative('bioDelete',{id:b64e(arrToBytes(credId))}).catch(()=>{});}
async function bioRecDel(k){try{const r=await idbGet(k);if(r)bioKeyDel(r.credId);}catch(e){}try{await idbDel(k);}catch(e){}}
const clearBioUnlock=pinSerial(async function(){await bioRecDel('qu_bio');});
async function clearQuickUnlock(){_quKeys={};await clearPinUnlock();await clearBioUnlock();}
// «Esquecer»: o PIN e a biometria guardam a palavra-passe mestra — saem também. (A chave do selo do browser fica: o PIN
// do cofre 2FA também a usa, e sem os registos do PIN ela não abre nada.)
async function forgetQuickUnlock(){try{await clearQuickUnlock();}catch(e){}}
/* Kit da pen (a app aberta a partir de ficheiros): todas as páginas abertas a partir do disco partilham o mesmo
   armazenamento, por isso aqui não há PIN nem biometria — e os que lá tenham ficado de versões anteriores saem. */
if(AV_FILE_ORIGIN)setTimeout(()=>{clearQuickUnlock().catch(()=>{});['qu_dk','t2_pin','t2_bio'].forEach(k=>idbDel(k).catch(()=>{}));},0);
/* Ativar o PIN ou a biometria (ou alargar a validade do PIN) guarda a palavra-passe mestra neste dispositivo:
   pede-a outra vez — quem só tem a app aberta à frente não o consegue fazer. Não aceita o PIN como prova.
   Se a palavra-passe foi escrita há menos de 5 minutos, não volta a pedir. */
let avMasterAt=0;
function avAuthMaster(sub){
  if(Date.now()-avMasterAt<5*60000)return Promise.resolve(true);
  return avAuth(sub,{only:'master'});
}

// ── UI do ecrã de login ──
let unlockMode='master',quickAvail={bio:false,pin:false,pinLen:PIN_LEN},_pinUpgradeDue=false;
async function refreshQuickUnlock(auto){
  if(!document.getElementById('quick-unlock'))return;
  let bioRec=null;
  try{bioRec=await idbGet('qu_bio');}catch(e){}
  quickAvail.bio=!!bioRec&&await bioSupported();
  const pinRec=await getPinRec();
  quickAvail.pin=!!pinRec;quickAvail.pinLen=(pinRec&&pinRec.len)||4;
  { /* respeita o modo que a pessoa escolheu neste ecrã de entrada (a preparação do ecrã corre várias vezes e apagava a escolha) */
    const pf=(typeof _avUserMode!=='undefined')?_avUserMode:null;
    unlockMode=(pf&&(pf==='master'||(pf==='pin'&&quickAvail.pin)||(pf==='bio'&&quickAvail.bio)))?pf:(quickAvail.bio?'bio':(quickAvail.pin?'pin':'master'));}
  applyUnlockMode(auto===true);
  setTimeout(lockAuto,250);   // depois de o ecrã estar desenhado
}
function applyUnlockMode(){return avHooked('applyUnlockMode',applyUnlockModeCore,this,arguments);}   // v13.15: extensível por avHook('applyUnlockMode',…)
function applyUnlockModeCore(autoBio){
  const en=currentLang==='en';
  const q=document.getElementById('quick-unlock');
  const bioBtn=document.getElementById('bio-btn');
  const pinEntry=document.getElementById('pin-entry');
  const masterEntry=document.getElementById('master-entry');
  const links=document.getElementById('unlock-links');
  if(!q||!bioBtn||!pinEntry||!masterEntry||!links)return;
  bioBtn.style.display='none';
  pinEntry.style.display=unlockMode==='pin'?'block':'none';
  masterEntry.style.display=unlockMode==='master'?'block':'none';
  q.style.display=unlockMode==='pin'?'block':'none';
  const bt=document.getElementById('bio-btn-txt');
  if(bt)bt.textContent=en?'Unlock with biometrics':'Desbloquear com biometria';
  const pl=document.getElementById('l-pin-label');
  if(pl)pl.textContent=en?'Enter your PIN':'Introduz o teu PIN';
  // v13.23: uma só ligação, «Outras formas de entrar», que abre a lista com o nome e para que serve cada uma
  const ic=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const opt=(act,arg,i,tt,sub)=>`<button type="button" class="lk-opt" data-act="${act}"${arg?` data-arg="${arg}"`:''}>${ic(i)}<span><b>${tt}</b><small>${sub}</small></span></button>`;
  const parts=[];
  if(unlockMode!=='bio'&&quickAvail.bio)parts.push(opt('setUnlockMode','bio','<path d="M12 11v3a7 7 0 0 1-1.2 4M8.5 19.5A10 10 0 0 0 9 14v-2a3 3 0 0 1 6 0v1a14 14 0 0 1-1.6 7M5.6 15.5c.3-1 .4-2 .4-3.500a6 6 0 0 1 12 0c0 2-.1 3.600-.5 5.200M4.200 8.500a9 9 0 0 1 15.600 0"/>',en?'Biometrics':'Impressão digital',en?'The quickest way':'A forma mais rápida'));
  if(unlockMode!=='pin'&&quickAvail.pin)parts.push(opt('setUnlockMode','pin','<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>','PIN',en?'The '+quickAvail.pinLen+'-digit code':'O código de '+quickAvail.pinLen+' dígitos'));
  if(unlockMode!=='master')parts.push(opt('setUnlockMode','master','<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2.500 2.500"/>',en?'Master password':'Palavra-passe mestra',en?'Always works, even without the others':'Funciona sempre, mesmo sem as outras'));
  parts.push(opt('lockOtherVault','','<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.500-2"/>',en?'Another vault':'Outro cofre',en?'Open or create a different one':'Abrir ou criar um diferente'));
  const eb=document.getElementById('l-enter-btn');if(eb)eb.style.display=unlockMode==='bio'?'none':'';
  const et=document.getElementById('l-enter-txt');if(et)et.textContent=en?'Enter the Vault':'Entrar no Cofre';
  const ml=document.getElementById('l-master-label');if(ml)ml.textContent=en?'Master password':'Palavra-passe mestra';
  links.innerHTML=`<button type="button" class="unlock-link lk-more" id="lk-more" data-act="lockMore" aria-expanded="false" aria-controls="lk-opts">${en?'Other ways to unlock':'Outras formas de entrar'}</button><div class="lk-opts" id="lk-opts" hidden>${parts.join('')}</div>`;
  links.style.display='flex';lockMoreOn=false;
  if(unlockMode==='pin'){
    const pi=document.getElementById('pin-input');
    if(pi){pi.value='';pi.type='password';pi.maxLength=quickAvail.pinLen;pi.placeholder='•'.repeat(quickAvail.pinLen);const pe=document.getElementById('pin-err');if(pe)pe.textContent='';setTimeout(()=>pi.focus(),120);}
  }
  if(unlockMode==='master')setTimeout(()=>{const mp=document.getElementById('master-pw');if(mp)mp.focus();},120);
  if(unlockMode==='bio'&&!lockBioPrompting){if(autoBio&&!lockSwipeNeed){lockSwipeApply();return lockBioStart();}lockSwipeNeed=true;}
  lockSwipeApply();
}
let _avUserMode=null;
function setUnlockMode(m){
  _avUserMode=m;unlockMode=m;lockSwipeRetry=false;
  if(m==='bio'){lockSwipeNeed=false;return lockBioStart();}
  lockSwipeNeed=false;applyUnlockMode(false);
}
async function onPinInput(){
  const el=document.getElementById('pin-input');
  el.value=el.value.replace(/\D/g,'');
  if(el.value.length<quickAvail.pinLen)return;
  const pin=el.value.slice(0,quickAvail.pinLen);  // lido já: o ecrã pode refrescar-se (e limpar o campo) enquanto se espera pelo cofre
  if(!(await lockEnsureFile()))return;
  el.value='';
  const en=currentLang==='en';
  const err=document.getElementById('pin-err');
  const slow=setTimeout(()=>{err.textContent=en?'Opening…':'A abrir…';},300);
  const res=await tryPin(pin);clearTimeout(slow);
  if(res.pw){err.textContent='';_pinUpgradeDue=res.len<PIN_LEN;submitOpenVault(res.pw,res.qk);return;}
  if(!res.gone&&typeof avFailRecord==='function')avFailRecord('pin');
  if(res.blocked){
    err.textContent=en?'Too many attempts — PIN disabled.':'Demasiadas tentativas — PIN desativado.';
    setTimeout(refreshQuickUnlock,1600);return;
  }
  if(res.gone){err.textContent=en?'PIN expired. Use the master password.':'O PIN expirou. Usa a palavra-passe mestra.';setTimeout(refreshQuickUnlock,1600);return;}
  err.textContent=(en?'Wrong PIN. ':'PIN errado. ')+(en?`${res.left} attempt(s) left.`:`Restam ${res.left} tentativa(s).`);
  setTimeout(()=>{const pi=document.getElementById('pin-input');if(pi)pi.focus();},60);
}
let bioBusy=false;
async function doBioUnlock(isAuto){
  if(bioBusy||unlockMode!=='bio')return 'busy';
  bioBusy=true;
  const en=currentLang==='en';
  try{
    if(!pendingVaultFile&&!pendingVaultText&&!(await lockEnsureFile()))return 'fail';
    const res=await tryBio();
    if(res.pw){submitOpenVault(res.pw,res.qk);return 'ok';}
    if(res.gone){refreshQuickUnlock();return 'gone';}
    if(res.err==='cancelled')return 'cancel';
    toast(en?'Biometrics failed. Try again or use the PIN.':'Biometria falhou. Tenta outra vez ou usa o PIN.');
    return 'fail';
  }finally{bioBusy=false;}
}

// ── Configuração (Definições) ──
let _pinSetupProven=false;
function openPinSetup(renew){
  const en=currentLang==='en';
  if(!masterPwRaw){toast(en?'Open the vault first.':'Abre o cofre primeiro.');return;}
  if(AV_FILE_ORIGIN){toast(en?'No PIN when the app runs from files (USB kit).':'Sem PIN quando a app corre a partir de ficheiros (kit da pen).');return;}
  _pinSetupProven=renew==='upgrade';   // logo a seguir a abrir com o PIN antigo de 4 dígitos
  document.getElementById('pinsetup-title').textContent=en?'🔢 Quick PIN':'🔢 PIN Rápido';
  document.getElementById('pinsetup-intro').textContent=renew==='upgrade'
    ?(en?'For extra security the PIN now has 6 digits. Choose a new one — your current PIN keeps working until you do.':'Para mais segurança, o PIN passa a ter 6 dígitos. Escolhe um novo — o PIN atual continua a funcionar até o fazeres.')
    :renew
    ?(en?'Your PIN expired. Set it again to keep using it on this device.':'O teu PIN expirou. Define-o outra vez para continuares a usá-lo neste dispositivo.')
    :(en?`A 6-digit PIN to reopen this vault on this device (${pinDurationLabel(pinDurationKey()).toLowerCase()}). The master password always works as a fallback.`:`Um PIN de 6 dígitos para reabrir este cofre neste dispositivo (${pinDurationLabel(pinDurationKey()).toLowerCase()}). A palavra-passe mestra funciona sempre como alternativa.`);
  document.getElementById('ps-pin1-lbl').textContent=en?'PIN (6 digits)':'PIN (6 dígitos)';
  document.getElementById('ps-pin2-lbl').textContent=en?'Confirm PIN':'Confirmar PIN';
  document.getElementById('ps-ok-btn').textContent=en?'Enable':'Ativar';
  document.getElementById('ps-cancel-btn').textContent=renew?(en?'Later':'Mais tarde'):(en?'Cancel':'Cancelar');
  ['ps-pin1','ps-pin2'].forEach(i=>document.getElementById(i).value='');
  document.getElementById('ps-err').textContent='';
  document.getElementById('pinsetup-overlay').classList.add('open');
  // v13.11: só põe o foco no 1.º campo se ainda não estiveres a escrever noutro da janela (antes roubava-o)
  setTimeout(()=>{const ov=document.getElementById('pinsetup-overlay'),a=document.activeElement;if(ov.classList.contains('open')&&!(a&&ov.contains(a)))document.getElementById('ps-pin1').focus();},100);
}
// Sequências, repetições e datas de nascimento (DDMMAA / AAAA) são as primeiras a ser tentadas
function weakPin(p){
  if(/^(\d)\1+$/.test(p)||/^(\d\d)\1+$/.test(p)||/^(\d{3})\1$/.test(p))return true;
  const up='01234567890',dn='09876543210';if(up.includes(p)||dn.includes(p))return true;
  if(p.length===6){const d=+p.slice(0,2),m=+p.slice(2,4);if(d>=1&&d<=31&&m>=1&&m<=12)return true;if(/^(19|20)\d\d/.test(p.slice(2))&&+p.slice(0,2)<=12)return true;}
  return ['123123','112233','121212','159753','147258','258369','696969','102030'].includes(p);
}
function closePinSetup(){document.getElementById('pinsetup-overlay').classList.remove('open');}
function confirmPinSetup(){return waitBtn('ps-ok-btn',confirmPinSetupRun);}
async function confirmPinSetupRun(){
  const en=currentLang==='en';
  const p1=document.getElementById('ps-pin1').value.replace(/\D/g,'');
  const p2=document.getElementById('ps-pin2').value.replace(/\D/g,'');
  const err=document.getElementById('ps-err');
  if(p1.length!==PIN_LEN){err.textContent=en?'The PIN must have 6 digits.':'O PIN tem de ter 6 dígitos.';return;}
  if(p1!==p2){err.textContent=en?'The PINs do not match.':'Os PINs não coincidem.';return;}
  if(weakPin(p1)){
    if(!await avConfirm(en?'That PIN is very easy to guess. Use it anyway?':'Esse PIN é muito fácil de adivinhar. Usar mesmo assim?'))return;
  }
  if(!_pinSetupProven&&!(await avAuthMaster(en?'To set the PIN of this device':'Para definir o PIN deste dispositivo')))return;
  const ok=await savePinUnlock(p1);
  if(!ok){err.textContent=en?'Could not save the PIN.':'Não foi possível guardar o PIN.';return;}
  closePinSetup();renderQuickSettings();
  toast(en?'PIN enabled ✓':'PIN ativado ✓');
}
async function doBioSetup(){
  const en=currentLang==='en';
  let rec=null;try{rec=await idbGet('qu_bio');}catch(e){}
  if(rec){
    if(!await avConfirm(en?'Remove biometric unlock from this device?':'Remover o desbloqueio por biometria deste dispositivo?'))return;
    await clearBioUnlock();renderQuickSettings();
    toast(en?'Biometrics removed.':'Biometria removida.');return;
  }
  if(!await bioSupported()){
    toast(en?'No biometric sensor available on this device/browser.':'Sem sensor biométrico disponível neste dispositivo/browser.');return;
  }
  if(!(await avAuthMaster(en?'To enable biometric unlock':'Para ativar o desbloqueio por biometria')))return;
  toast(en?'Confirm with your biometrics...':'Confirma com a tua biometria...');
  const res=await saveBioUnlock();
  if(res.ok){renderQuickSettings();toast(en?'Biometric unlock enabled ✓':'Desbloqueio por biometria ativado ✓');return;}
  if(res.err==='cancelled')return;
  if(res.err==='noprf'){
    await avAlert(en?'This browser’s biometrics (e.g. Windows Hello in Edge) cannot encrypt yet — it is missing the WebAuthn “PRF” extension.\n\nIt usually works with an up-to-date Windows 11, or in a browser whose passkey manager supports PRF (Chrome with Google passkeys did). Meanwhile, use the PIN.'
      :'A biometria deste browser (p. ex. o Windows Hello no Edge) ainda não consegue cifrar — falta-lhe a extensão «PRF» do WebAuthn.\n\nCostuma funcionar com um Windows 11 atualizado, ou num browser cujo gestor de passkeys suporte PRF (o Chrome com as passkeys da Google funcionava). Entretanto, usa o PIN.');
    await clearBioUnlock();return;
  }
  toast(en?'Could not enable biometrics.':'Não foi possível ativar a biometria.');
}
function renderExportSettings(){
  const en=currentLang==='en';
  const t1=document.getElementById('s-export-title');
  if(t1)t1.textContent=en?'📤 Share selected entries':'📤 Partilhar entradas selecionadas';
  const ot=document.getElementById('export-open-txt');
  if(ot)ot.textContent=en?'Choose & export':'Escolher e exportar';
  const desc=document.getElementById('export-desc');
  if(desc)desc.textContent=en?'Export a few entries as their own encrypted file — to give family or a colleague only what they need.':'Exporta algumas entradas como um ficheiro encriptado próprio — para dares à família ou a um colega só o que precisam.';
}
async function renderSnapshotSettings(){
  const en=currentLang==='en';
  const t1=document.getElementById('s-snap-title');
  if(t1)t1.textContent=en?'💾 Backups':'💾 Cópias de Segurança';
  const ot=document.getElementById('snap-open-txt');
  if(ot)ot.textContent=en?'View & restore snapshots':'Ver e restaurar cópias';
  const list=await getSnapshots();
  const desc=document.getElementById('snap-desc');
  if(desc)desc.textContent=en
    ?`${list.length} of ${SNAP_KEEP} snapshots kept on this device, encrypted. A new one is saved each time you save the vault.`
    :`${list.length} de ${SNAP_KEEP} cópias guardadas neste dispositivo, encriptadas. É criada uma nova sempre que gravas o cofre.`;
}
async function renderQuickSettings(){
  const st=document.getElementById('quick-status');if(!st)return;
  const en=currentLang==='en';
  document.getElementById('s-quick-title').textContent=en?'🔓 Quick Unlock':'🔓 Desbloqueio Rápido';
  const pinRec=await getPinRec();
  let bioRec=null;try{bioRec=await idbGet('qu_bio');}catch(e){}
  const bioOk=await bioSupported();
  const lines=[];
  if(pinRec){
    let when;
    if(!pinRec.expiresAt)when=en?'no expiry':'sem expirar';
    else{
      const ms=Math.max(0,pinRec.expiresAt-Date.now());
      const days=Math.floor(ms/86400000);
      when=days>=1
        ?(en?`${days} day(s) left`:`faltam ${days} dia(s)`)
        :(en?`~${Math.max(1,Math.round(ms/3600000))}h left`:`faltam ~${Math.max(1,Math.round(ms/3600000))}h`);
    }
    lines.push(`🔢 <strong style="color:var(--accent-ink)">${en?'PIN active':'PIN ativo'}</strong> — ${when}`);
  }else lines.push(`🔢 ${en?'PIN not set':'PIN não configurado'}`);
  if(bioRec)lines.push(`👆 <strong style="color:var(--accent-ink)">${en?'Biometrics active':'Biometria ativa'}</strong> ${en?'on this device':'neste dispositivo'}`);
  else lines.push(`👆 ${bioOk?(en?'Biometrics available — not enabled':'Biometria disponível — por ativar'):(en?'No biometric sensor here':'Sem sensor biométrico aqui')}`);
  st.innerHTML=lines.join('<br>');
  document.getElementById('pin-cfg-txt').textContent=pinRec?(en?'Change / remove PIN':'Alterar / remover PIN'):(en?'Set up PIN':'Configurar PIN');
  const bcb=document.getElementById('bio-cfg-btn');
  document.getElementById('bio-cfg-txt').textContent=bioRec?(en?'Remove biometrics':'Remover biometria'):(en?'Enable biometrics':'Ativar biometria');
  // v13.13: sem sensor fica com ar de desligado mas legível (era 50% de opacidade, ~2,5:1) e diz-se aos leitores de ecrã
  if(bcb){const off=!(bioOk||bioRec);bcb.style.opacity=off?'.78':'1';bcb.style.borderStyle=off?'dashed':'';if(off)bcb.setAttribute('aria-disabled','true');else bcb.removeAttribute('aria-disabled');}
  const durSel=document.getElementById('pin-dur');
  if(durSel){
    durSel.innerHTML=Object.keys(PIN_DURATIONS).map(k=>`<option value="${k}">${pinDurationLabel(k)}</option>`).join('');
    durSel.value=pinDurationKey();
  }
  const durLbl=document.getElementById('pin-dur-lbl');
  if(durLbl)durLbl.textContent=en?'PIN validity':'Validade do PIN';
  const durRow=document.getElementById('pin-dur-row');
  if(durRow)durRow.style.display=pinRec?'flex':'none';
  document.getElementById('quick-note').textContent=avIsApp()
    ?(en?'Stored only on this phone, encrypted and sealed with a key from its security chip. The master password is always required on new devices and after the PIN expires.'
        :'Guardado só neste telemóvel, encriptado e selado com uma chave do chip de segurança. A palavra-passe mestra continua sempre a ser precisa em dispositivos novos e depois de o PIN expirar.')
    :(window.matchMedia&&matchMedia('(pointer:coarse)').matches)   // v13.13: no browser do telemóvel não se fala de computador nem de BitLocker
    ?(en?'Stored only in this browser, encrypted and tied to it. A browser has no security chip: a 6-digit PIN does not hold against someone who copies this phone’s data — for the PIN to be sealed in the phone’s chip, use the Android app. The master password is always required on new devices and after the PIN expires.'
        :'Guardado só neste browser, encriptado e preso a ele. Um browser não tem chip de segurança: um PIN de 6 dígitos não resiste a quem copiar os dados deste telemóvel — para o PIN ficar selado no chip do telemóvel, usa a app Android. A palavra-passe mestra continua sempre a ser precisa em dispositivos novos e depois de o PIN expirar.')
    :en?'Stored only in this browser, encrypted and tied to it. A browser has no security chip: a 6-digit PIN does not hold against someone who copies this computer’s disk — use it only on your own computer, with disk encryption (BitLocker) on. The master password is always required on new devices and after the PIN expires.'
    :'Guardado só neste browser, encriptado e preso a ele. Um browser não tem chip de segurança: um PIN de 6 dígitos não resiste a quem copiar o disco deste computador — usa-o só no teu computador, com a encriptação do disco (BitLocker) ligada. A palavra-passe mestra continua sempre a ser precisa em dispositivos novos e depois de o PIN expirar.';
}
async function maybePromptPinRenew(){
  if(!pinEnabledFlag())return;
  const rec=await getPinRec();
  if(rec)return;
  setTimeout(()=>{if(masterKey&&!presentationMode)openPinSetup(true);},1200);
}

