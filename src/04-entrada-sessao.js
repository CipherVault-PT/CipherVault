// ══ LOCK SCREEN ══
function toggleField(id){const i=document.getElementById(id);i.type=i.type==='password'?'text':'password';}

// ══ LOGIN FLOW ══
let pendingVaultFile=null;
let pendingVaultText=null;

function backToInitial(){
  pendingVaultFile=null;pendingVaultText=null;lockHeldPw=null;
  document.getElementById('login-state-initial').style.display='block';
  document.getElementById('login-state-open').style.display='none';
  document.getElementById('login-state-new').style.display='none';
  document.getElementById('lock-error').textContent='';
  document.getElementById('attempts-warn').textContent='';
  lockSubText();lockMineLinks();
}
function startOpenVault(){
  if(lockedOut)return;
  lockSwipeNeed=false;
  pendingVaultFile=null;pendingVaultText=null;lockHeldPw=null;
  document.getElementById('login-state-initial').style.display='none';
  document.getElementById('login-state-open').style.display='block';
  document.getElementById('open-step-file').style.display='block';
  document.getElementById('open-step-pw').style.display='none';
  lockSubText();
  try{pickVaultFile();}catch(e){}
}
function startNewVault(){
  if(lockedOut)return;
  pendingVaultFile=null;pendingVaultText=null;lockHeldPw=null;
  document.getElementById('login-state-initial').style.display='none';
  document.getElementById('login-state-new').style.display='block';
  document.getElementById('new-pw1').value='';
  document.getElementById('new-pw2').value='';
  document.getElementById('new-pw-match').textContent='';
  avFocusSoon('new-pw1',100);
}
function backToFileStep(){
  pendingVaultFile=null;pendingVaultText=null;
  const fm=document.getElementById('l-file-meta');if(fm)fm.style.display='none';
  document.getElementById('open-step-file').style.display='block';
  document.getElementById('open-step-pw').style.display='none';
  document.getElementById('lock-error').textContent='';
}
function onFileSelected(e){
  const file=e.target.files[0];if(!file)return;
  pendingVaultText=null;lockHeldPw=null;
  pendingVaultFile=file;
  // Show password step
  document.getElementById('open-step-file').style.display='none';
  document.getElementById('open-step-pw').style.display='block';
  document.getElementById('l-file-name').textContent=file.name;
  document.getElementById('master-pw').value='';
  showFileMeta(file);lockSubText();
  refreshQuickUnlock(true);
  e.target.value='';
}
async function submitOpenVault(pwArg,qk){
  if(lockedOut){avLwTick();return;}
  if(!pendingVaultFile&&!pendingVaultText){
    if(typeof pwArg==='string'){lockHeldPw=pwArg;lockHeldQk=qk||null;}
    if(!(await lockEnsureFile()))return;
  }
  lockHeldPw=null;lockHeldQk=null;
  if(!pendingVaultFile&&!pendingVaultText)return;
  const quick=typeof pwArg==='string';
  const pw=quick?pwArg:document.getElementById('master-pw').value;
  if(!quick&&pw.length<4){setLockError(t('lockMinChars'));return;}
  if(_openBusy)return;
  _openBusy=true;const stop=waitOn('l-enter-btn',{delay:300,label:currentLang==='en'?'Opening the vault…':'A abrir o cofre…'});
  let text,salt,iter,key,data,fromFile=false,stage='file';
  try{
    fromFile=!((quick||!pendingVaultFile)&&pendingVaultText);
    text=fromFile?await pendingVaultFile.text():pendingVaultText;
    const container=JSON.parse(text);
    if(!container||!Array.isArray(container.salt)||!container.payload)throw new Error('not-a-vault');
    salt=new Uint8Array(container.salt);iter=containerIter(container);
    stage='key';
    // Chave guardada no PIN/biometria para este mesmo salt → sem PBKDF2
    if(qk&&qk.k&&qk.i===iter&&qk.s===b64e(salt)){
      try{key=await importRawKey(b64d(qk.k));data=await decrypt(key,container.payload);}catch(e){key=null;}
    }
    if(!key){key=await deriveKey(pw,salt,iter);data=await decrypt(key,container.payload);}
  }catch{
    _openBusy=false;stop();
    // ficheiro que não é um cofre: não conta como palavra-passe errada
    if(stage==='file'){setLockError(t('lockErrFile'));return;}
    if(quick){
      await clearQuickUnlock();
      await refreshQuickUnlock();
      setLockError(currentLang==='en'
        ?'Saved unlock no longer matches this vault — use the master password.'
        :'O desbloqueio guardado já não corresponde a este cofre — usa a palavra-passe mestra.');
      return;
    }
    handleFailedAttempt();
    return;
  }
  stop();
  if(fromFile&&!await avKeepOtherVault(vaultSaltOf(text))){_openBusy=false;return;}
  _openBusy=false;
  // Só depois de desencriptar com sucesso: com uma palavra-passe errada a chave ficava definida e um Ctrl+S
  // no ecrã de entrada gravava um cofre vazio (com a chave errada) por cima do ficheiro verdadeiro.
  window._salt=salt;window._iter=iter;masterPwRaw=pw;masterKey=key;if(!quick)avMasterAt=Date.now();
  if(quick&&!quickFresh(qk))refreshQuickSecrets();
  try{
    vault=data.vault||data||[];notes=data.notes||[];bankCards=data.bankCards||[];activityLog=data.activityLog||[];documents=data.documents||[];trash=data.trash||[];totp=data.totp||[];customCats=data.customCats||[];docFolders=data.docFolders||[];currentFolderId=null;vaultFolders=data.vaultFolders||[];currentVaultFolderId=null;wifiNets=data.wifiNets||[];legacyNote=data.legacyNote||'';legacyOwner=data.legacyOwner||'';personalInfo=data.personalInfo||[];subscriptions=data.subscriptions||[];storeCards=data.storeCards||[];assets=data.assets||[];vaultName=data.vaultName||'';
  totpRecWrap=data.totpRecWrap||null;totpEnc=data.totpEnc||null;totpKey=null;totpUnlocked=false;
  totp=totpRecWrap?[]:(data.totp||[]);cleanOldTrash();
  payloadExtras={};
  Object.keys(data).forEach(k=>{if(!KNOWN_KEYS.includes(k)&&!AV_BAD_KEYS.has(k))payloadExtras[k]=data[k];});
  vaultReadOnly=(Number(data.fmt)||1)>VAULT_FMT;
  check2faMismatch();
  checkVaultFormat();
    pendingVaultText=text;avLwReset();doUnlock();touchPinExpiry();maybePromptPinRenew();
    setTimeout(()=>{try{maybeUpgradeKdf();}catch(e){}},1500);
    if(_pinUpgradeDue){_pinUpgradeDue=false;setTimeout(()=>{if(masterKey&&!presentationMode)openPinSetup('upgrade');},1600);}
    setTimeout(()=>{try{renderNotifBtn();checkNotifs();}catch(e){}},2500);
    applyPendingGo();
    if(fromFile)vaultLinkOpenedFile(text).catch(()=>{});
    setTimeout(()=>{try{driveCheckOnOpen();}catch(e){}},500);
  }catch(e){
    console.error('open vault:',e);
    masterKey=null;masterPwRaw='';window._iter=0;
    setLockError(currentLang==='en'?'The vault could not be loaded.':'Não foi possível carregar o cofre.');
  }
}
let _openBusy=false;
function pickPresetColor(type,color){applyColor(type,color);const p=document.getElementById('picker-'+type);if(p)p.value=color;renderPresetHighlights();}
function pickFlag(id){selectedFlag=id;renderFlagPicker();}
function pickStoreColor(c){selectedStoreColor=c;renderStoreColors();}
function pickSubColor(c){selectedSubColor=c;renderSubColors();}
function fillField(id,v){const el=document.getElementById(id);if(el){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));}}
function hcGoEntry(id){closeHealthCheck();goToEntry(id);}
function readShare(id){closeReadMode();openShareModal(id);}
function readEdit(id){closeReadMode();editEntry(id);}
function avAddAurora(){avAddClose();if(typeof auroraOpen==='function')auroraOpen();}
// Chamada escrita como texto («fn('x')») → atributos data-act/data-args (para geradores que recebem a ação em texto)
function avActAttrs(call){
  const m=/^(\w+)\((.*)\)$/.exec(String(call).trim());if(!m){console.warn('avActAttrs:',call);return '';}
  const args=m[2].trim()?m[2].split(',').map(a=>{a=a.trim();return /^'.*'$/.test(a)?a.slice(1,-1):a==='null'?null:a==='true'?true:a==='false'?false:Number(a);}):[];
  return 'data-act="'+m[1]+'"'+(args.length?' data-args="'+esc(JSON.stringify(args))+'"':'');
}
function t2mgrSetup(){close2faManager();open2faSetup();}
function openSettingsTab(t){openSettings();if(typeof switchSettingsTab==='function')switchSettingsTab(t);}
function auroraOpenSafe(){if(typeof auroraOpen==='function')auroraOpen();}
// v13.11: na disposição nova abre a folha da conta (copiar/mostrar), não o formulário de edição
function gsOpenEntry(id){closeGlobalSearch();if(typeof avnOn==='function'&&avnOn()&&typeof avnOpen==='function'){switchTab('vault');setTimeout(()=>avnOpen(id),60);}else editEntry(id);}
function gsOpen2fa(id){
  closeGlobalSearch();switchTab('totp');
  setTimeout(()=>{const c=document.getElementById('totp-code-'+id),card=c&&c.closest('.totp-card');if(!card)return;
    card.scrollIntoView({block:'center',behavior:'smooth'});card.classList.add('av-flash');setTimeout(()=>card.classList.remove('av-flash'),1600);},120);
}
function vaultFindClear(){const v=document.getElementById('vault-find');if(v&&v.value){v.value='';renderCards();}}
avAllow('gsOpen2fa','vaultFindClear');
avHook('lock','before',()=>{const v=document.getElementById('vault-find');if(v)v.value='';});
function gsOpenNote(id){closeGlobalSearch();switchTab('notes');setTimeout(()=>selectNote(id),150);}
function gsOpenCards(){closeGlobalSearch();switchTab('cards');}
function closeSyncModal(){const m=document.getElementById('sync-modal');if(m)m.classList.remove('open');}
function setEntryField(i,key,v){if(entryFields[i])entryFields[i][key]=v;}
function readOpenDoc(id){closeReadMode();switchTab('docs');setTimeout(()=>openDocModal(id),150);}
function readGoFolder(id){closeReadMode();switchTab('docs');goToFolder(id||null);}
function auroraHeadTap(){if(window.matchMedia('(max-width:760px)').matches)auroraToggleMin();}
function aurLaunchKey(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();auroraOpen();}}
function avGaScan(){avGaClose();openQrScanner('gauth');}
function avWalEdit(id){avWalClose(true);editStoreCard(id);}
function avWalDelete(id){avWalClose(true);deleteStoreCard(id);}
function avAlToggleAll(){AV_AL_ALL=!AV_AL_ALL;aurAlertsRender();}
function avCardPinTap(id,el){avCardPin(el,id);}
function onEntryPwInput(){checkPwStrength();checkDuplicate();}
function totpOpenGaImport(){closeTotpModal();avGaOpen();}
function onNewPw1Input(){checkNewPwMatch();renderPwStrength('new-pw1','new-pw-strength');}
function checkNewPwMatch(){
  const p1=document.getElementById('new-pw1').value;
  const p2=document.getElementById('new-pw2').value;
  const el=document.getElementById('new-pw-match');
  if(!p2){el.textContent='';return;}
  if(p1===p2){
    el.textContent='✓ '+(currentLang==='en'?'Passwords match!':'Palavras-passe iguais!');
    el.style.color='var(--green)';
  }else{
    el.textContent='✗ '+(currentLang==='en'?'Passwords do not match':'Palavras-passe diferentes');
    el.style.color='var(--red)';
  }
}
/* v13.16 — regra da palavra-passe mestra (só ao criar o cofre e ao mudá-la; abrir um cofre que já existe não passa
   por aqui). A cópia cifrada pode estar no Drive e quem a apanhar pode tentar adivinhar sem limite de tentativas: por
   isso pelo menos 12 caracteres e nada de óbvio — palavra-passe comum (mesmo com números/símbolos à volta), poucos
   caracteres diferentes, ou quase tudo uma sequência do teclado/números/alfabeto. */
const AV_MPW_MIN=12;
const AV_MPW_WORDS=new Set(['password','palavrapasse','passe','senha','qwerty','azerty','aurora','auroravault','cofre','vault','ciphervault','benfica','sporting','portugal','lisboa','porto','admin','welcome','iloveyou','teamo','amor','segredo','secret']);
const AV_MPW_SEQ='01234567890123456789abcdefghijklmnopqrstuvwxyzqwertyuiopasdfghjklzxcvbnmqwertzuiop1qaz2wsx3edc';
function avMpwSeqShare(low){
  const s=AV_MPW_SEQ+'|'+[...AV_MPW_SEQ].reverse().join('');let cov=new Array(low.length).fill(false);
  for(let i=0;i<low.length;i++)for(let j=low.length;j>=i+4;j--){if(s.includes(low.slice(i,j))){for(let k=i;k<j;k++)cov[k]=true;break;}}
  return cov.filter(Boolean).length/low.length;
}
function avMasterPwProblem(pw){
  pw=String(pw||'');
  if(pw.length<AV_MPW_MIN)return t('newMinChars');
  const low=pw.toLowerCase(),letters=low.replace(/[^a-z]/g,'');
  if(new Set(low).size<=3||isCommonPassword(pw)||isCommonPassword(low.replace(/^[^a-z]+|[^a-z]+$/g,''))||AV_MPW_WORDS.has(letters)||COMMON_PWS.has(letters)||avMpwSeqShare(low)>=0.75)return t('mpwWeak');
  return null;
}
// Onde o cofre vive dentro da app só cabe um: antes de outro lhe ocupar o lugar, o que lá está vai para as Transferências
async function avExportLocal(){
  let l=null;try{l=await localVaultGet();}catch(e){}
  if(!l||!l.json)return;
  const d=new Date(),z=n=>String(n).padStart(2,'0');
  downloadVault(JSON.parse(l.json),'ciphervault_anterior_'+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'_'+z(d.getHours())+z(d.getMinutes())+'.vault');
}
async function avKeepOtherVault(salt){   // false: a pessoa desistiu de abrir o outro
  if(FSA_OK)return true;
  let l=null;try{l=await localVaultGet();}catch(e){}
  if(!l||!l.json||vaultSaltOf(l.json)===salt)return true;
  const en=currentLang==='en';
  const ok=await avConfirm(en?'This device stores another vault. If you change anything in the one you’re opening, it takes that place here.\n\nI’ll save an encrypted copy of the current one to Downloads first.':'Este dispositivo guarda outro cofre. Se mudares alguma coisa no que vais abrir, ele fica no lugar do atual.\n\nAntes disso, guardo nas Transferências uma cópia encriptada do atual.',{title:en?'Open another vault?':'Abrir outro cofre?',ok:en?'Save copy and open':'Guardar cópia e abrir',focusOk:true});
  if(ok)await avExportLocal();
  return ok;
}
function submitNewVault(){return waitBtn('l-create-btn',submitNewVaultRun,{delay:300,label:currentLang==='en'?'Creating the vault…':'A criar o cofre…'});}
async function submitNewVaultRun(){
  if(lockedOut)return;
  const p1=document.getElementById('new-pw1').value;
  const p2=document.getElementById('new-pw2').value;
  // o ficheiro do cofre também vai para o Drive: uma palavra-passe curta descobre-se por tentativa e erro
  {const e=avMasterPwProblem(p1);if(e){setLockError(e);return;}}
  if(p1!==p2){setLockError(currentLang==='en'?'Passwords do not match!':'As palavras-passe não coincidem!');return;}
  // O cofre novo não pode herdar o destino de gravação do anterior (ficheiro memorizado, cópia no dispositivo, Drive)
  if(!FSA_OK||driveOn()){
    const en=currentLang==='en',msgs=[];
    let hasLocal=false;try{const l=await localVaultGet();hasLocal=!!(l&&l.json);}catch(e){}
    if(!FSA_OK&&hasLocal)msgs.push(en?'This device already stores a vault — the new one takes its place here. I’ll save an encrypted copy of the current one to Downloads first.':'Este dispositivo já guarda um cofre — o novo fica no lugar dele. Antes disso, guardo nas Transferências uma cópia encriptada do atual.');
    if(driveOn())msgs.push(en?'Google Drive sync will be turned off on this device, so the vault on Drive is not replaced.':'A sincronização com o Google Drive fica desligada neste dispositivo, para o cofre que está no Drive não ser substituído.');
    if(msgs.length&&!await avConfirm(msgs.join('\n\n')+'\n\n'+(en?'Continue?':'Continuar?')))return;
    if(!FSA_OK&&hasLocal)await avExportLocal();
    if(driveOn()){dCfg('on',null);dCfg('vsalt',null);}
  }
  vaultFileHandle=null;pendingVaultFile=null;pendingVaultText=null;
  resetVaultState();
  masterPwRaw=p1;avMasterAt=Date.now();
  const nm=document.getElementById('new-name');
  vaultName=nm?nm.value.trim():'';
  const salt=crypto.getRandomValues(new Uint8Array(16));
  masterKey=await deriveKey(p1,salt,KDF_ITER);
  window._salt=salt;window._iter=KDF_ITER;
  try{localStorage.setItem('av_mode','simple');localStorage.removeItem('av_onb_hide');}catch(e){}
  doUnlock();
}
// Keep old names as aliases for drag-drop compatibility
async function newVault(){submitNewVault();}
/* v13.11 — tentativas falhadas: pausa crescente (30 s → 1 min → 5 min → 15 min → 30 min) que continua depois de
   recarregar. Antes pedia «Recarrega a página» (sem sentido na app Android) e recarregar repunha as 5 tentativas.
   A proteção a sério contra adivinhar é a derivação lenta da chave; isto evita tentativas à mão e é honesto. */
const AV_LW={k:'av_lockwait',tm:0};
function avLwGet(){
  let o=null;try{o=JSON.parse(localStorage.getItem(AV_LW.k)||'null');}catch(e){}
  if(!o||typeof o.n!=='number')return {n:0,until:0,t:0};
  if(Date.now()>(o.until||0)&&Date.now()-(o.t||0)>36e5)return {n:0,until:0,t:0};   // 1 h sem erros: recomeça
  return o;
}
function avLwSet(o){try{if(o)localStorage.setItem(AV_LW.k,JSON.stringify(o));else localStorage.removeItem(AV_LW.k);}catch(e){}}
function avLwSecs(n){return [30,60,300,900,1800][Math.min(Math.max(n-MAX_ATTEMPTS,0),4)];}
function avLwFmt(s){return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function avLwRem(r){
  const en=currentLang==='en';
  return en?(r===1?'1 attempt left':r+' attempts left')+' before a 30-second pause.'
           :(r===1?'Falta 1 tentativa':'Faltam '+r+' tentativas')+' antes de uma pausa de 30 s.';
}
function avLwTick(){
  clearTimeout(AV_LW.tm);
  const o=avLwGet(),left=Math.ceil(((o.until||0)-Date.now())/1000);
  const pw=document.getElementById('master-pw'),aw=document.getElementById('attempts-warn'),en=currentLang==='en';
  if(left>0){
    lockedOut=true;if(pw)pw.disabled=true;
    if(aw)aw.textContent='⏳ '+(en?'Too many wrong attempts. Try again in ':'Demasiadas tentativas erradas. Tenta outra vez daqui a ')+avLwFmt(left)+'.';
    AV_LW.tm=setTimeout(avLwTick,1000);return;
  }
  if(lockedOut){lockedOut=false;if(pw)pw.disabled=false;if(aw)aw.textContent=en?'You can try again.':'Já podes tentar outra vez.';}
}
function avLwReset(){clearTimeout(AV_LW.tm);avLwSet(null);failedAttempts=0;lockedOut=false;}
function handleFailedAttempt(){
  if(typeof avFailRecord==='function')avFailRecord('pw');
  const o=avLwGet();o.n++;o.t=Date.now();failedAttempts=o.n;
  if(o.n>=MAX_ATTEMPTS){o.until=Date.now()+avLwSecs(o.n)*1000;avLwSet(o);setLockError(t('lockErrTooMany'));avLwTick();return;}
  avLwSet(o);
  setLockError(t('lockErr'));
  document.getElementById('attempts-warn').textContent='⚠️ '+avLwRem(MAX_ATTEMPTS-o.n);
}
// v13.11: o erro fica até voltares a escrever (antes desaparecia ao fim de 4 s) e é anunciado (role="alert")
function setLockError(msg){const el=document.getElementById('lock-error');if(el)el.textContent=msg;}
(function(){
  const clear=()=>{const el=document.getElementById('lock-error');if(el&&el.textContent)el.textContent='';};
  ['master-pw','pin-input','new-pw1','new-pw2'].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('input',clear);});
  avLwTick();
})();

function doUnlock(){return avHooked('unlock',doUnlockCore,this,arguments);}
function doUnlockCore(){
  const lockScreen=document.getElementById('lock-screen');
  const app=document.getElementById('app');
  const reduce=(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)||document.documentElement.getAttribute('data-motion')==='desligado';
  /* Estilos novos: abertura curta no estilo do ecrã de entrada (~0,5 s; nada com «Movimento: desligado»);
     o Clássico mantém a porta do cofre com o escudo grande */
  const skinNew=avSkin()!=='classico',still=reduce;
  if(skinNew){lockScreen.classList.remove('sk-opening');if(!still){void lockScreen.offsetWidth;lockScreen.classList.add('sk-opening');}}
  const vdEarly=document.getElementById('vault-door');
  if(!skinNew&&vdEarly&&!reduce){vdEarly.classList.remove('show');void vdEarly.offsetWidth;vdEarly.classList.add('show');}
  const unlockDelay=skinNew?(still?60:470):(reduce?300:1000);
  lockScreen.style.transition=skinNew?'opacity .18s ease':'opacity .4s ease';
  const unlockKey=masterKey;
  const stillOpen=()=>!!masterKey&&masterKey===unlockKey;
  setTimeout(()=>{if(stillOpen())lockScreen.style.opacity='0';},skinNew?(still?0:300):(reduce?0:150));
  setTimeout(()=>{
    if(!stillOpen()){lockScreen.style.opacity='1';lockScreen.style.transition='';lockScreen.classList.remove('sk-opening');const vd=document.getElementById('vault-door');if(vd)vd.classList.remove('show');return;}
    lockScreen.style.display='none';
    lockScreen.style.opacity='1';
    lockScreen.style.transition='';
    lockScreen.classList.remove('sk-opening');
    // Make sure app is fully reset before showing
    app.style.display='';
    app.classList.remove('visible');
    // Force reflow
    void app.offsetHeight;
    app.classList.add('visible');
    const vd=document.getElementById('vault-door');
    if(vd&&!reduce&&!skinNew){setTimeout(()=>vd.classList.remove('show'),700);}
    const fl=document.getElementById('unlock-flash');
    if(fl&&!skinNew){fl.classList.remove('play');void fl.offsetWidth;fl.classList.add('play');}
    setTimeout(positionTabIndicator,80);
    document.getElementById('master-pw').value='';
    try{document.querySelectorAll('#app>[id^="tab-"].active').forEach(el=>{if(el.id!=='tab-dashboard')el.classList.remove('active');});document.getElementById('tab-dashboard').classList.add('active');}catch(e){}
    try{renderAll();}catch(e){console.warn('renderAll error:',e);}
    startAutoLock();
    switchTab('dashboard');
    setTimeout(()=>checkFirstTime(),600);
  },unlockDelay);
}
// Apaga da memória TODOS os dados do cofre (antes ficavam para trás info pessoal, subscrições, cartões de loja,
// bens e o nome — e um cofre novo criado a seguir herdava-os)
function resetVaultState(){return avHooked('resetVaultState',resetVaultStateCore,this,arguments);}   // v13.15: extensível por avHook('resetVaultState',…)
function resetVaultStateCore(){
  vault=[];notes=[];bankCards=[];activityLog=[];documents=[];trash=[];totp=[];customCats=[];docFolders=[];currentFolderId=null;vaultFolders=[];currentVaultFolderId=null;wifiNets=[];legacyNote='';legacyOwner='';
  personalInfo=[];subscriptions=[];storeCards=[];assets=[];vaultName='';
  totpEnc=null;totpRecWrap=null;totpKey=null;totpUnlocked=false;session2faRaw=null;payloadExtras={};vaultReadOnly=false;
  pendingImportData=[];pendingDocFile=null;entryAttachment=null;entryAttachments=[];assetAttachments=[];entryFields=[];
}
function lockApp(){return avHooked('lock',lockAppCore,this,arguments);}
function lockAppCore(){
  // demonstração aberta por cima do cofre verdadeiro: sai dela e bloqueia mesmo (antes só saía, e o cofre ficava aberto)
  if(presentationMode){const real=!!masterKey&&!demoFromLock;exitPresentationMode(real);if(!real)return;}
  try{closeGlobalSearch();}catch(e){}
  try{closeQrScanner();}catch(e){}
  resetVaultState();masterKey=null;masterPwRaw='';window._iter=0;_quKeys={};avMasterAt=0;currentCat='all';currentTag='';
  hasUnsaved=false;editingNoteId=null;editingId=null;
  stopAutoLock();
  const app=document.getElementById('app');
  app.classList.remove('visible');
  app.style.display='none';
  const lockScreen=document.getElementById('lock-screen');
  lockScreen.style.display='flex';
  lockScreen.style.opacity='1';
  const icon=document.getElementById('vault-icon');
  icon.classList.remove('unlocking');
  icon.style.opacity='1';
  icon.style.transform='';
  // Close any open modals
  document.querySelectorAll('.modal-overlay.open').forEach(m=>m.classList.remove('open'));
  document.getElementById('welcome-screen').classList.remove('show');
  lockReady();
  try{lockSubText();auroraSkyStart();}catch(e){}
  try{avFlushNow();}catch(e){}
}

/* Bloquear deixa o ecrã de entrada pronto para o PIN ou a impressão digital do cofre que estava aberto
   (o texto encriptado é atualizado a cada gravação). Antes ficava no ecrã por onde se tinha entrado («Criar cofre»,
   «Carregar cofre») e pedia o ficheiro outra vez. Tudo síncrono: nada em segundo plano a trocar o cofre escolhido. */
function lockReady(){
  if(pendingVaultFile||pendingVaultText){
    if(!lockOnPwStep()){
      lockShowPwStep();
      const fn=document.getElementById('l-file-name'),en=currentLang==='en';
      if(fn&&!fn.textContent)fn.textContent=vaultFileHandle&&vaultFileHandle.name?vaultFileHandle.name:!FSA_OK?(en?'📱 Vault stored on this device':'📱 Cofre guardado neste dispositivo'):'';
    }
    lockSwipeNeed=true;lockSwipeRetry=false;refreshQuickUnlock(false);return;
  }
  backToInitial();
  try{lockDirectInit();}catch(e){}  // sem cofre carregado: como ao abrir a app
}

// ══ AUTO-LOCK ══
// Conta pelo relógio, não pelos «tiques»: com o PC a dormir ou o separador em segundo plano o browser pára os
// temporizadores e o contador ficava parado — ao voltar, o cofre continuava aberto horas depois.
let _alLast=0;
function startAutoLock(){
  stopAutoLock();
  if(autoLockSeconds===0){document.getElementById('autolock-badge').style.display='none';return;}
  _alLast=Date.now();autoLockSecondsLeft=autoLockSeconds;
  autoLockCountdown=setInterval(autoLockTick,1000);
  ['mousemove','keydown','click','touchstart'].forEach(ev=>document.addEventListener(ev,resetAutoLock,{passive:true}));
}
function autoLockTick(){
  autoLockSecondsLeft=autoLockSeconds-Math.floor((Date.now()-_alLast)/1000);
  if(autoLockSecondsLeft<=0){stopAutoLock();lockSafe().then(()=>toast(t('toastLocked')));}
}
function resetAutoLock(){_alLast=Date.now();autoLockSecondsLeft=autoLockSeconds;}
// ao voltar (separador, janela ou PC acordado) confirma logo o tempo que passou, sem esperar pelo próximo segundo
['visibilitychange','focus','pageshow'].forEach(ev=>(ev==='visibilitychange'?document:window).addEventListener(ev,()=>{if(autoLockCountdown&&!document.hidden)autoLockTick();}));
function stopAutoLock(){
  clearInterval(autoLockCountdown);autoLockCountdown=null;
  document.getElementById('autolock-badge').style.display='none';
  ['mousemove','keydown','click','touchstart'].forEach(ev=>document.removeEventListener(ev,resetAutoLock));
}
function setTimeout2(mins){
  autoLockSeconds=mins*60;
  document.querySelectorAll('.timeout-btn').forEach(b=>b.classList.remove('active'));
  const map={0:'to-0',1:'to-1',5:'to-5',10:'to-10',30:'to-30'};
  const el=document.getElementById(map[mins]);if(el)el.classList.add('active');
  if(autoLockCountdown)startAutoLock();
}

