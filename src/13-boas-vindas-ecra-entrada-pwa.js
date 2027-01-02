// ══ WELCOME SCREEN ══
let welcomeStep=0;
function renderWelcome(){
  const steps=(T[currentLang]||T.pt).welcomeSteps||T.pt.welcomeSteps;
  const total=steps.length;
  const step=steps[Math.min(welcomeStep,total-1)];
  const isFirst=welcomeStep===0;
  const isLast=welcomeStep>=total-1;
  const dots=[...Array(total)].map((_,i)=>`<div class="welcome-dot${i===welcomeStep?' active':''}"></div>`).join('');
  const inner=document.getElementById('welcome-inner');
  if(!inner)return;
  inner.innerHTML=`
    <div class="welcome-step active">
      <div class="welcome-icon">${step.icon}</div>
      <div class="welcome-title">${step.title}</div>
      <div class="welcome-text">${step.text}</div>
      <div class="welcome-dots">${dots}</div>
      <div class="welcome-btns">
        ${!isFirst?`<button class="btn btn-ghost" data-act="prevWelcome">${t('wBtnPrev')}</button>`:''}
        ${isLast
          ?`<button class="btn btn-gold" style="min-width:160px" data-act="skipWelcome">${t('wBtnDone')}</button>`
          :`<button class="btn btn-gold" style="min-width:160px" data-act="nextWelcome">${isFirst?t('wBtnStart'):t('wBtnNext')}</button>`
        }
      </div>
      ${!isLast?`<button class="welcome-skip" data-act="skipWelcome">${t('wBtnSkip')}</button>`:''}
    </div>`;
}
function showWelcome(){
  welcomeStep=0;
  try{renderWelcome();}catch(e){console.warn('renderWelcome error:',e);return;}
  setTimeout(()=>{
    const el=document.getElementById('welcome-screen');
    if(el)el.classList.add('show');
  },400);
}
function nextWelcome(){
  try{
    const total=(T[currentLang]||T.pt).welcomeSteps.length;
    if(welcomeStep>=total-1){skipWelcome();return;}
    welcomeStep++;renderWelcome();
  }catch(e){skipWelcome();}
}
function prevWelcome(){
  if(welcomeStep<=0)return;
  try{welcomeStep--;renderWelcome();}catch(e){}
}
function skipWelcome(){
  welcomeStep=0;
  try{
    const el=document.getElementById('welcome-screen');
    if(el)el.classList.remove('show');
  }catch(e){}
  try{localStorage.setItem('cv_welcomed','1');}catch(e){}
}
function checkFirstTime(){
  try{
    const welcomed=localStorage.getItem('cv_welcomed');
    if(!welcomed){showWelcome();}
  }catch(e){}
}

// ══ READ MODE ══
function openReadMode(id){
  const entry=vault.find(v=>v.id===id);if(!entry)return;
  const content=document.getElementById('read-content');
  const catLabel=getCatLabel(entry.cat);
  const userIcon2=avEntryIcon(entry);
  const brandSvg=userIcon2?null:getBrandIcon(entry);
  const brandBadge=userIcon2?`<div class="read-brand-emoji">${userIcon2}</div>`:(brandSvg?`<div class="read-brand-logo">${brandSvg}</div>`:`<div class="read-brand-emoji">${getServiceIcon(entry.name)||'🔐'}</div>`);
  let html=`
    <div class="read-brand-head">${brandBadge}</div>
    <span class="read-card-cat">${vaultCatInfo(entry.cat).icon} ${esc(vaultCatInfo(entry.cat).label)}</span>
    <div class="read-card-title">${esc(entry.name)}</div>`;
  if(entry.user)html+=`<div class="read-field"><span class="read-field-label">${t('cardUser')}</span><div class="read-field-value">${esc(entry.user)}</div></div>`;
  if(entry.pw)html+=`<div class="read-field"><span class="read-field-label">${t('cardPw')}</span><div class="read-field-value masked" id="read-pw">••••••••••••</div></div>`;
  if(entry.url)html+=`<div class="read-field"><span class="read-field-label">${t('cardUrl')}</span><div class="read-field-value" style="font-size:.9rem;color:var(--accent-ink)">${esc(entry.url)}</div></div>`;
  if(entry.notes)html+=`<div class="read-field"><span class="read-field-label">${t('cardNotes')}</span><div class="read-field-value" style="font-size:.95rem;font-family:inherit;color:var(--text-muted)">${esc(entry.notes)}</div></div>`;
  if((entry.tags||[]).length)html+=`<div class="read-field"><span class="read-field-label">${currentLang==='en'?'Tags':'Etiquetas'}</span><div style="display:flex;gap:6px;flex-wrap:wrap">${entry.tags.map(tag=>`<span class="card-tag" style="font-size:0.736rem;padding:4px 10px">${esc(tag)}</span>`).join('')}</div></div>`;
  (entry.fields||[]).forEach(f=>{html+=`<div class="read-field"><span class="read-field-label">${esc(f.k)}</span><div class="read-old"><span class="read-field-value">${esc(f.v)}</span>${f.v?`<button class="card-btn" data-act="copyText" data-arg="${esc(f.v)}" data-arg2="${currentLang==='en'?'Copied!':'Copiado!'}">${currentLang==='en'?'Copy':'Copiar'}</button>`:''}</div></div>`;});
  // anexos e palavras-passe anteriores: só apareciam nos cartões da disposição antiga
  const en=currentLang==='en',ats=normalizeAttachments(entry),old=entry.pwHistory||[];
  if(ats.length)html+=`<div class="read-field"><span class="read-field-label">${en?'Attachments':'Anexos'}</span>${attachChips(entry,'vault')}</div>`;
  if(old.length)html+=`<div class="read-field"><span class="read-field-label">${en?'Previous passwords':'Palavras-passe anteriores'}</span>${old.map((_,i)=>`<div class="read-old"><span class="read-field-value masked" id="hist-pw-${esc(entry.id)}-${i}">••••••••</span><button class="card-btn" data-act="toggleHistPw" data-arg="${esc(entry.id)}" data-arg2="${i}">${en?'Show':'Mostrar'}</button><button class="card-btn" data-act="avCopyHistPw" data-arg="${esc(entry.id)}" data-arg2="${i}">${en?'Copy':'Copiar'}</button></div>`).join('')}</div>`;
  content.innerHTML=html;
  const actions=document.getElementById('read-actions');
  let actHtml='';
  if(entry.pw)actHtml+=`<button class="btn btn-gold" data-act="avReadTogglePw" data-arg="${esc(entry.id)}">${currentLang==='en'?'Show/Hide Password':'Mostrar/esconder palavra-passe'}</button>`;
  if(entry.pw)actHtml+=`<button class="btn btn-ghost" data-act="avCopyPw" data-arg="${esc(entry.id)}">${currentLang==='en'?'Copy Password':'Copiar palavra-passe'}</button>`;
  if(isWifiEntry(entry))actHtml+=`<button class="btn btn-ghost" data-act="openWifiQR" data-arg="${esc(entry.id)}">📶 ${currentLang==='en'?'WiFi QR':'QR WiFi'}</button>`;
  if(entry.url)actHtml+=`<button class="btn btn-ghost" data-act="avGoSite" data-arg="${esc(entry.id)}">${t('btnGoSite')}</button>`;
  actHtml+=`<button class="btn btn-ghost" data-act="readShare" data-arg="${esc(entry.id)}">🔗 ${currentLang==='en'?'Share QR':'Partilhar QR'}</button>`;
  actHtml+=`<button class="btn btn-ghost" data-act="readReviewed" data-arg="${esc(entry.id)}">${entry.reviewedAt?'✓ '+reviewedLabel(entry.reviewedAt):(en?'Mark as reviewed':'Marcar como revista')}</button>`;
  actHtml+=`<button class="btn btn-ghost" data-act="readEdit" data-arg="${esc(entry.id)}">${t('btnEdit')}</button>`;
  actions.innerHTML=actHtml;
  document.getElementById('read-modal').classList.add('open');
}

function openDocPreview(id){
  const doc=documents.find(d=>d.id===id);if(!doc)return;
  const content=document.getElementById('read-content');
  const catInfo=DOC_CATS[doc.cat]||{icon:'📋'};
  const fileIcon=doc.file?getFileIcon(doc.file.name):'📎';
  const autoIcon=getDocAutoIcon(doc);
  const expStatus=getExpiryStatus(doc.expiry);
  let html=`
    <span class="read-card-cat">${catInfo.icon} ${getDocCatLabel(doc.cat)}</span>
    <div class="read-card-title">${autoIcon} ${esc(doc.title)}</div>`;
  html+=`<div class="read-field"><span class="read-field-label">${currentLang==='en'?'Location':'Localização'}</span><div class="read-field-value" style="font-size:.85rem">📍 ${esc(folderPathLabel(doc.folderId||null))}</div></div>`;
  if(doc.desc)html+=`<div class="read-field"><span class="read-field-label">${currentLang==='en'?'Description':'Descrição'}</span><div class="read-field-value" style="font-size:.95rem;font-family:inherit;color:var(--text-muted);line-height:1.6">${esc(doc.desc)}</div></div>`;
  if(doc.date)html+=`<div class="read-field"><span class="read-field-label">${currentLang==='en'?'Date':'Data'}</span><div class="read-field-value">${esc(avDateTxt(doc.date))}</div></div>`;
  if(doc.expiry){
    const badge=expStatus?`<span class="doc-expiry-badge ${expStatus.cls}" style="font-size:0.744rem;padding:4px 10px;margin-left:10px">⏰ ${expStatus.label}</span>`:'';
    html+=`<div class="read-field"><span class="read-field-label">${currentLang==='en'?'Expiry':'Validade'}</span><div class="read-field-value" style="display:flex;align-items:center">${esc(avDateTxt(doc.expiry))}${badge}</div></div>`;
  }
  if(doc.file)html+=`<div class="read-field"><span class="read-field-label">${currentLang==='en'?'File':'Ficheiro'}</span><div class="read-field-value" style="font-size:.85rem">${fileIcon} ${esc(doc.file.name)} <span style="color:var(--text-muted);font-size:.75rem">(${formatFileSize(docFileBytes(doc.file))})</span></div></div>`;
  else html+=`<div class="read-field"><div style="font-size:.78rem;color:var(--text-muted);font-style:italic">${currentLang==='en'?'No file attached':'Sem ficheiro anexado'}</div></div>`;
  content.innerHTML=html;
  const actions=document.getElementById('read-actions');
  let actHtml='';
  if(doc.file)actHtml+=`<button class="btn btn-gold" data-act="downloadDoc" data-arg="${esc(doc.id)}">${currentLang==='en'?'⬇ Download':'⬇ Transferir'}</button>`;
  actHtml+=`<button class="btn btn-ghost" data-act="readOpenDoc" data-arg="${esc(doc.id)}">${t('btnEdit')}</button>`;
  actHtml+=`<button class="btn btn-ghost" data-act="readGoFolder" data-arg="${esc(doc.folderId||'')}">${currentLang==='en'?'Open folder':'Abrir pasta'}</button>`;
  actions.innerHTML=actHtml;
  document.getElementById('read-modal').classList.add('open');
}

function closeReadMode(){document.getElementById('read-modal').classList.remove('open');}

// ══ DRAG & DROP VAULT FILE ══
document.addEventListener('dragover',e=>{
  if(!document.getElementById('lock-screen').style.display||document.getElementById('lock-screen').style.display==='flex'||document.getElementById('lock-screen').style.display===''){
    e.preventDefault();
    document.getElementById('drag-overlay').classList.add('show');
  }
});
document.addEventListener('dragleave',e=>{
  if(!e.relatedTarget||e.relatedTarget===document.body){
    document.getElementById('drag-overlay').classList.remove('show');
  }
});
document.addEventListener('drop',e=>{
  e.preventDefault();
  document.getElementById('drag-overlay').classList.remove('show');
  const file=e.dataTransfer?.files[0];
  if(!file)return;
  const ls=document.getElementById('lock-screen');
  if(!ls||ls.style.display==='none'||lockedOut)return;   // com o cofre aberto, isto não é para aqui
  if(/\.(vault|cofre)$/i.test(file.name)){
    // Antes: backToInitial()/startOpenVault() apagavam o ficheiro largado e abriam o seletor — e a palavra-passe
    // acabava por ser tentada noutro ficheiro (o memorizado). Um ficheiro largado não tem «handle»: gravar pede o destino.
    backToInitial();
    pendingVaultFile=file;vaultFileHandle=null;
    document.getElementById('login-state-initial').style.display='none';
    document.getElementById('login-state-new').style.display='none';
    document.getElementById('login-state-open').style.display='block';
    document.getElementById('open-step-file').style.display='none';
    document.getElementById('open-step-pw').style.display='block';
    document.getElementById('l-file-name').textContent='📁 '+file.name;
    document.getElementById('master-pw').value='';
    showFileMeta(file);lockSubText();
    refreshQuickUnlock(true);
  }
});

try{applyLangStatic();}catch(e){console.warn('applyLangStatic error:',e);}
try{
  // Apply saved theme and colors
  document.documentElement.setAttribute('data-theme',currentTheme);
  document.getElementById('theme-btn') && (document.getElementById('theme-btn').textContent=currentTheme==='dark'?'🌙':'☀️');
  applyThemeColors(currentTheme);
}catch(e){console.warn('applyThemeColors error:',e);}
try{renderHowTo();}catch(e){console.warn('renderHowTo error:',e);}
try{refreshContinueBtn();}catch(e){}

/* ══ ENTRADA DIRETA — cofre memorizado → pede logo o PIN ══
   O PIN desembrulha a chave guardada neste dispositivo e não precisa do ficheiro; o ficheiro só é
   lido no momento de entrar. O Chrome exige um toque para autorizar o acesso ao ficheiro, por isso
   essa autorização é pedida ao tocar no campo ou em «Entrar no Cofre» — nunca sozinha. */
var lockHasMine=false;   // este dispositivo já tem um cofre
let lockHeldPw=null,lockHeldQk=null,lockEnsureP=null;
function lockOnPwStep(){const o=document.getElementById('login-state-open'),s=document.getElementById('open-step-pw');return !!(o&&s&&o.style.display!=='none'&&s.style.display!=='none');}
function lockSubText(){
  const en=currentLang==='en',sub=document.getElementById('l-panel-sub');if(!sub)return;
  const newOn=document.getElementById('login-state-new')&&document.getElementById('login-state-new').style.display!=='none';
  sub.style.display=lockOnPwStep()?'none':'';   // com o cofre já escolhido, a joia e o botão chegam
  sub.textContent=lockOnPwStep()?'':newOn?(en?'Create your vault':'Cria o teu cofre'):lockHasMine?(en?'Another vault':'Outro cofre'):(en?'Choose how to begin':'Escolhe como queres começar');
}
function lockLangExtras(){
  const en=currentLang==='en';
  const s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('l-enter-txt',en?'Enter the Vault':'Entrar no Cofre');
  s('l-forget-mine',en?'Forget my vault on this device':'Esquecer o meu cofre neste dispositivo');
  s('lock-encrypt-short',avSeal().short);
  s('l-master-label',en?'Master password':'Palavra-passe mestra');
  lockStartLabels();lockSwipeText();
  if(lockOnPwStep()&&typeof applyUnlockMode==='function')try{applyUnlockMode(false);}catch(e){}
}
function lockShowPwStep(){return avHooked('lockShowPwStep',lockShowPwStepCore,this,arguments);}   // v13.15: extensível por avHook('lockShowPwStep',…)
function lockShowPwStepCore(){
  ['login-state-initial','login-state-new'].forEach(i=>{const e=document.getElementById(i);if(e)e.style.display='none';});
  document.getElementById('login-state-open').style.display='block';
  document.getElementById('open-step-file').style.display='none';
  document.getElementById('open-step-pw').style.display='block';
  document.getElementById('master-pw').value='';
  lockSubText();
}
async function lockDirectInit(){
  if(pendingVaultFile||pendingVaultText||lockedOut)return false;
  if(!FSA_OK)return avDevInit();
  const hd=await vaultHandleGet();
  if(!hd&&!pendingVaultFile&&!pendingVaultText&&localStorage.getItem('av_dev_mode')==='1')return avDevInit(true);
  if(!hd||pendingVaultFile||pendingVaultText)return false;
  vaultFileHandle=hd;lockSwipeNeed=true;lockSwipeRetry=false;lockShowPwStep();
  const fn=document.getElementById('l-file-name');if(fn)fn.textContent=hd.name||'';
  const fm=document.getElementById('l-file-meta');if(fm)fm.style.display='none';
  let granted=false;
  try{granted=(await hd.queryPermission({mode:'readwrite'}))==='granted';}catch(e){}
  if(granted){try{const f=await hd.getFile();pendingVaultFile=f;showFileMeta(f);}catch(e){granted=false;}}
  if(!granted&&await lockUseSyncedCopy(hd))return true;
  await refreshQuickUnlock(granted);
  return true;
}
/* Com o Drive ligado, desbloqueia pela cópia encriptada interna (sempre atualizada ao gravar) em vez do ficheiro:
   o Chrome no Android não guarda a autorização do ficheiro, e assim não pergunta nada. Depois de entrar, o Drive
   sincroniza como sempre; o ficheiro só é pedido quando se grava à mão. */
async function lockUseSyncedCopy(hd){
  if(typeof driveOn!=='function'||!driveOn())return false;
  let loc=null,link=null;
  try{loc=await localVaultGet();link=await idbGet('av_local_link');}catch(e){}
  if(!loc||!loc.json||!link||link.name!==hd.name||!link.salt||vaultSaltOf(loc.json)!==link.salt)return false;
  if(pendingVaultFile||pendingVaultText)return false;
  pendingVaultText=loc.json;
  const en=currentLang==='en',fn=document.getElementById('l-file-name');
  if(fn)fn.textContent='☁️ '+hd.name+' · '+(en?'synced with Drive':'sincronizado com o Drive');
  await refreshQuickUnlock(true);
  return true;
}
function lockEnsureFile(){
  if(pendingVaultFile||pendingVaultText)return Promise.resolve(true);
  if(lockEnsureP)return lockEnsureP;
  lockEnsureP=(async()=>{
    const en=currentLang==='en';
    const hd=vaultFileHandle||await vaultHandleGet();
    if(!hd){lockOtherVault();return false;}
    try{
      let perm=await hd.queryPermission({mode:'readwrite'});
      if(perm!=='granted')perm=await hd.requestPermission({mode:'readwrite'});
      if(perm!=='granted'){setLockError(en?'Allow access to the vault file to continue.':'Autoriza o acesso ao ficheiro do cofre para continuar.');return false;}
      vaultFileHandle=hd;
      const f=await hd.getFile();pendingVaultFile=f;showFileMeta(f);
      return true;
    }catch(e){
      if(e&&(e.name==='SecurityError'||e.name==='NotAllowedError')){setLockError(en?'Tap “Enter the Vault” to allow access to the file.':'Toca em «Entrar no Cofre» para autorizar o acesso ao ficheiro.');return false;}
      toast(en?'Could not open the file.':'Não foi possível abrir o ficheiro.');
      try{await idbDel('vaultHandle');}catch(_){}
      vaultFileHandle=null;lockOtherVault();return false;
    }
  })();
  lockEnsureP.finally(()=>{lockEnsureP=null;});
  return lockEnsureP;
}
function lockFieldTap(kind){
  const el=document.getElementById(kind==='pin'?'pin-input':'master-pw');
  if(el&&document.activeElement!==el)el.focus();
  if(!pendingVaultFile&&!pendingVaultText)lockEnsureFile();
}
function lockToggleEye(id){
  const el=document.getElementById(id);if(!el)return;
  el.type=el.type==='password'?'text':'password';
  const b=el.parentElement&&el.parentElement.querySelector('.lk-eye');if(b)b.classList.toggle('on',el.type==='text');
  el.focus();
}
async function lockEnter(){
  if(lockedOut)return;
  const en=currentLang==='en';
  if(lockHeldPw){const pw=lockHeldPw,qk=lockHeldQk;if(await lockEnsureFile())submitOpenVault(pw,qk);return;}
  if(unlockMode==='bio')return lockBioStart();
  if(unlockMode==='pin'){
    const el=document.getElementById('pin-input');
    const n=quickAvail.pinLen;
    if(el&&el.value.length>=n)return onPinInput();
    const ok=await lockEnsureFile();
    if(el)el.focus();
    const err=document.getElementById('pin-err');
    if(ok&&err)err.textContent=en?`Enter your ${n}-digit PIN.`:`Introduz o PIN de ${n} dígitos.`;
    return;
  }
  const mp=document.getElementById('master-pw');
  if(mp&&!mp.value){mp.focus();if(!pendingVaultFile&&!pendingVaultText)lockEnsureFile();return;}
  return submitOpenVault();
}
async function lockMineLinks(){
  const box=document.getElementById('l-mine-links');if(!box)return;
  const hd=await vaultHandleGet();
  let dev=false;if(!FSA_OK){try{const l=await localVaultGet();dev=!!(l&&l.json);}catch(e){}}
  lockHasMine=!!(pendingVaultFile||pendingVaultText||hd||dev);
  box.style.display=hd?'flex':'none';
  avDevHint(!FSA_OK&&!lockHasMine);
  lockStartLabels();lockSubText();
}
/* v13.23: com um cofre já neste dispositivo, este ecrã é «Outro cofre»: o primeiro botão volta ao teu, e sai o que é
   para quem começa (dados de exemplo, «Primeiro uso?»). A palavra-passe só se pede depois de escolher o que fazer. */
function lockStartLabels(){
  const en=currentLang==='en',m=lockHasMine,s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;},show=(id,on)=>{const e=document.getElementById(id);if(e)e.style.display=on?'':'none';};
  s('lk-start-msg',m?(en?'Go back to yours, or choose another one.':'Volta ao teu, ou escolhe outro.'):(en?'Create a new vault or open one you already have.':'Cria um cofre novo ou abre um que já tenhas.'));
  s('l-back-mine-txt',en?'Back to my vault':'Voltar ao meu cofre');s('l-back-mine-sub',en?'Still stored on this device':'Continua guardado neste dispositivo');
  s('l-btn-open-txt',m?(en?'Open another vault':'Abrir outro cofre'):(en?'Load vault':'Carregar cofre'));s('l-btn-open-sub',en?'Choose a .vault file I already have':'Escolher um ficheiro .vault que já tenho');
  s('l-btn-new-txt',en?'Create vault':'Criar cofre');s('l-btn-new-sub',en?'Start fresh — free and offline':'Começar do zero — grátis e offline');
  show('l-back-mine',m);show('l-demo-btn',!m);show('l-first-use',!m);
  // o que se espera primeiro vem em cima e a cheio: criar (primeira vez) ou voltar ao meu
  const n=document.getElementById('l-btn-new'),o=document.getElementById('l-btn-open');
  if(n&&o){n.classList.toggle('gold',!m);if(m)o.after(n);else n.after(o);}
}
function lockOtherVault(){
  document.getElementById('login-state-open').style.display='none';
  document.getElementById('login-state-new').style.display='none';
  document.getElementById('login-state-initial').style.display='block';
  document.getElementById('lock-error').textContent='';
  lockSubText();lockMineLinks();
}
function lockBackToMine(){
  if(pendingVaultFile||pendingVaultText){lockShowPwStep();refreshQuickUnlock(false);return;}
  lockDirectInit().then(ok=>{if(!ok)lockMineLinks();});
}
async function lockForgetMine(){
  const en=currentLang==='en';
  if(!await avConfirm(en?'Forget the remembered vault on this device? The PIN and biometrics of this device are removed too. The file itself is not touched.':'Esquecer o cofre memorizado neste dispositivo? O PIN e a biometria deste dispositivo também são apagados. O ficheiro em si não é alterado.'))return;
  try{await idbDel('vaultHandle');}catch(e){}
  await forgetQuickUnlock();
  vaultFileHandle=null;pendingVaultFile=null;pendingVaultText=null;lockHeldPw=null;
  lockMineLinks();toast(en?'Vault forgotten on this device.':'Cofre esquecido neste dispositivo.');
}

/* ══ ECRÃ DE ENTRADA v10.8 — cofre memorizado: «desliza para cima» → impressão digital (ou PIN, ou palavra-passe);
   primeira vez: palavra-passe mestra logo à vista + «Carregar cofre» / «Criar cofre» ══ */
var lockSwipeNeed=false,lockBioPrompting=false,lockSwipeRetry=false,lockMoreOn=false;
// «Outras formas de entrar»: abre e fecha a lista (PIN, palavra-passe mestra, outro cofre)
function lockMore(on){
  lockMoreOn=typeof on==='boolean'?on:!lockMoreOn;
  const b=document.getElementById('lk-more'),l=document.getElementById('lk-opts');if(!b||!l)return;
  // a lista sai logo do sítio e o que está à volta desliza uma só vez até ao lugar novo (antes saltava para cima e depois para baixo)
  const calm=skStill()||avCut(),mv=calm?[]:[...document.querySelectorAll('#lock-screen .sk-art,#lk-more')],was=mv.map(e=>e.getBoundingClientRect().top);
  if(!calm&&!lockMoreOn&&!l.hidden)lockGhost(l);
  b.setAttribute('aria-expanded',String(lockMoreOn));l.hidden=!lockMoreOn;
  if(lockMoreOn)try{l.scrollIntoView({block:'nearest'});}catch(e){}
  mv.forEach(e=>e.getAnimations().filter(a=>a.id==='lk-mv').forEach(a=>a.cancel()));
  mv.forEach((e,i)=>{const d=was[i]-e.getBoundingClientRect().top;if(Math.abs(d)>1)e.animate([{translate:'0 '+d+'px'},{translate:'0 0'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)',id:'lk-mv'});});
}
// a lista a desaparecer é só uma imagem: não ocupa espaço nem recebe toques
function lockGhost(l){
  const r=l.getBoundingClientRect(),g=l.cloneNode(true);g.classList.add('out');g.inert=true;g.setAttribute('aria-hidden','true');
  [g,...g.querySelectorAll('*')].forEach(e=>{e.removeAttribute('id');e.removeAttribute('data-act');});
  g.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px';
  document.getElementById('lock-screen').appendChild(g);setTimeout(()=>g.remove(),160);
}
// Pede a impressão digital já (tem de ser dentro do gesto: deslizar, tocar ou escolher o ficheiro); se não der, volta o «desliza»
function lockBioStart(){
  lockBioPrompting=true;lockSwipeNeed=false;
  applyUnlockMode(false);
  return Promise.resolve(doBioUnlock(false)).then(r=>{
    lockBioPrompting=false;
    if(r==='ok'||r==='busy'||(typeof masterKey!=='undefined'&&masterKey))return;
    if(r==='gone'){lockSwipeRetry=false;return;}
    lockSwipeNeed=true;lockSwipeRetry=true;applyUnlockMode(false);
  },()=>{lockBioPrompting=false;lockSwipeNeed=true;lockSwipeRetry=true;applyUnlockMode(false);});
}
/* Abrir a app (ou voltar a ela depois de bloqueada por estar fora) pede logo a forma de entrar escolhida, sem gesto nenhum.
   Uma vez só: se se cancela, ou se foi a pessoa que bloqueou, fica o convite a deslizar — senão o pedido voltava no segundo a seguir.
   No browser a impressão digital precisa de um gesto; aí só o PIN e a palavra-passe aparecem logo. */
var lockAutoOk=true;
function lockAuto(){
  if(!lockAutoOk||document.hidden||masterKey||lockedOut||lockBioPrompting||lockMoreOn||!lockSwipeNeed||!lockOnPwStep())return;
  if(unlockMode==='bio'&&!avIsApp())return;
  lockAutoOk=false;lockSwipeGo();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(!lockBioPrompting)lockAutoOk=true;}   // o pedido do Android pode esconder a página: não conta como sair
  else setTimeout(lockAuto,250);
});
function lockSwipeText(){
  const en=currentLang==='en',touch=!window.matchMedia||matchMedia('(pointer:coarse)').matches;
  const tk=lockSwipeRetry?(en?'Try again':'Tentar outra vez'):unlockMode==='pin'?(en?'Unlock with the PIN':'Entrar com o PIN'):unlockMode==='master'?(en?'Unlock with the password':'Entrar com a palavra-passe'):touch?(en?'Unlock with your fingerprint':'Entrar com a impressão digital'):(en?'Unlock with biometrics':'Entrar com a biometria');
  const el=document.getElementById('lk-swipe-txt');if(el)el.textContent=tk;
  const sw=document.getElementById('lk-swipe');if(sw){sw.setAttribute('aria-label',tk);sw.classList.toggle('again',lockSwipeRetry);sw.dataset.modo=unlockMode;}
  const h=document.getElementById('lk-swipe-hint');if(h)h.textContent=lockSwipeRetry?(en?'Swipe up to try again':'Desliza para tentar outra vez'):(en?'Swipe up to unlock':'Desliza para cima para entrar');
}
// no telemóvel, enquanto se espera pelo gesto (seja qual for a forma de entrar), o ecrã é só a joia e o convite a deslizar
function lockIsSwipe(){return lockOnPwStep()&&!lockedOut&&(unlockMode==='bio'||lockSwipeNeed);}
function lockSwipeApply(){
  const sw=document.getElementById('lk-swipe');if(!sw)return;
  // enquanto o Android espera pelo dedo fica tudo como está: sem links nem caixas a aparecer por trás do pedido (v13.23)
  const on=(lockSwipeNeed||(lockBioPrompting&&unlockMode==='bio'))&&!lockedOut&&lockOnPwStep();
  sw.style.display=on?'':'none';sw.classList.remove('gone');sw.style.removeProperty('--dy');
  ['quick-unlock','master-entry','l-enter-btn'].forEach(id=>{const e=document.getElementById(id);if(e)e.classList.toggle('lk-hide',on);});
  const ln=document.getElementById('unlock-links');if(ln)ln.classList.toggle('lk-wait',lockBioPrompting);   // à espera do dedo: escondido, sem mexer no resto
  if(on)lockSwipeText();
  const ls=document.getElementById('lock-screen');
  if(ls){ls.classList.toggle('sk-bio',lockIsSwipe());ls.classList.toggle('lk-go',lockBioPrompting&&unlockMode==='bio');ls.style.removeProperty('--up');}
}
function lockSwipeGo(){
  if(!lockSwipeNeed)return;
  lockSwipeNeed=false;
  const sw=document.getElementById('lk-swipe');
  if(sw)sw.classList.add('gone');
  if(unlockMode==='bio'){lockSwipeRetry=false;return lockBioStart();}
  const ls=document.getElementById('lock-screen');if(ls)ls.classList.add('lk-go');
  setTimeout(()=>{
    // o PIN ou a palavra-passe sobem de baixo, a continuar o gesto; a joia desliza até ao lugar novo
    const calm=skStill()||avCut(),art=document.querySelector('#lock-screen .sk-art'),y=art?art.getBoundingClientRect().top:0;
    lockSwipeApply();
    const box=document.getElementById(unlockMode==='pin'?'quick-unlock':'master-entry'),el=document.getElementById(unlockMode==='pin'?'pin-input':'master-pw'),o={duration:380,easing:'cubic-bezier(.2,.9,.25,1)',fill:'backwards'};
    if(!calm){
      if(art)art.animate([{translate:'0 '+(y-art.getBoundingClientRect().top)+'px'},{translate:'0 0'}],o);
      [box,document.getElementById('l-enter-btn'),document.getElementById('unlock-links')].forEach((e,i)=>{if(e&&e.getClientRects().length)e.animate([{opacity:0,translate:'0 90px'},{opacity:1,translate:'0 0'}],{...o,delay:i*45});});
    }
    if(el)el.focus({preventScroll:true});
  },sw?180:0);
}
(function(){
  const sw=typeof document!=='undefined'&&document.getElementById('lk-swipe');if(!sw)return;
  let y0=null,dy=0,t0=0;const ls=document.getElementById('lock-screen');
  // um toque também serve (rato, leitor de ecrã, quem não consegue deslizar). Só no «click»: ao levantar o dedo o botão saía
  // do sítio e o mesmo toque acertava no que lá aparecia
  let swiped=0;   // com o rato, deslizar também acaba num «click»: conta uma vez só
  sw.addEventListener('click',()=>{if(Date.now()-swiped>500)lockSwipeGo();});
  const up=v=>{if(v)ls.style.setProperty('--up',v.toFixed(3));else ls.style.removeProperty('--up');};   // 0 parado, 1 chegou para entrar
  const end=e=>{
    if(y0===null)return;
    const d=dy,fast=d<-26&&-d/Math.max(1,e.timeStamp-t0)>.5;y0=null;dy=0;sw.classList.remove('drag');ls.classList.remove('lk-drag');up(0);
    if(e.type==='pointerup'&&(d<-60||fast)){swiped=Date.now();return lockSwipeGo();}
    sw.style.removeProperty('--dy');
    if(d>-6)return;   // é um toque: trata-o o «click», a seguir
    if(e.type==='pointerup'){swiped=Date.now();sw.classList.remove('nudge');void sw.offsetWidth;sw.classList.add('nudge');}
  };
  // desliza-se em qualquer sítio livre do ecrã, não só em cima do convite; a joia fica de fora (arrastar nela mexe a luz)
  const free=t=>t===sw||sw.contains(t)||(ls.classList.contains('sk-bio')&&!lockMoreOn&&!t.closest('button,a,input,[data-act],.login-modal'));
  ls.addEventListener('pointerdown',e=>{if(!lockSwipeNeed||!e.isPrimary||e.button||!free(e.target))return;y0=e.clientY;dy=0;t0=e.timeStamp;sw.classList.add('drag');ls.classList.add('lk-drag');try{(sw.contains(e.target)?sw:ls).setPointerCapture(e.pointerId);}catch(_){}});
  ls.addEventListener('pointermove',e=>{if(y0===null)return;dy=Math.min(0,e.clientY-y0);sw.style.setProperty('--dy',Math.max(dy,-140)+'px');up(Math.min(1,-dy/110));});
  ls.addEventListener('pointerup',end);ls.addEventListener('pointercancel',end);
  sw.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();lockSwipeGo();}});
})();
// «voltar» do Android no ecrã de entrada: recua um passo, até ao meu cofre; só depois fecha a app
function lockBack(){
  const vis=id=>{const e=document.getElementById(id);return !!e&&e.style.display!=='none';};
  if(lockBioPrompting)return false;
  if(lockMoreOn){lockMore(false);return true;}
  if(vis('login-state-new')||(vis('login-state-open')&&vis('open-step-file'))){backToInitial();return true;}
  if(vis('login-state-initial')&&lockHasMine){lockBackToMine();return true;}
  return false;
}
function lockStartOpen(){startOpenVault();}
function lockStartNew(){startNewVault();}

try{lockDirectInit();}catch(e){}
try{lockMineLinks();lockLangExtras();lockSubText();}catch(e){}
try{const lv=document.getElementById('l-version');if(lv)lv.textContent='v'+APP_VERSION;}catch(e){}
try{applyPrivacy();}catch(e){}

// ══ PWA ══
try{buildManifest();}catch(e){console.warn('buildManifest:',e);}
if('serviceWorker' in navigator&&!avIsApp()){   // na app Android os ficheiros já vêm dentro do APK
  const hadController=!!navigator.serviceWorker.controller;
  let swReloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadController||swReloaded)return;
    swReloaded=true;
    const safe=!masterKey&&!document.querySelector('.modal-overlay.open');
    if(safe){location.reload();}
    else{
      window.__cvUpdateReady=true;
      toast(currentLang==='en'?'✨ Update ready — lock (Ctrl+L) to apply':'✨ Atualização pronta — bloqueia (Ctrl+L) para aplicar');
    }
  });
  // Só depois de a página carregar: na 1.ª visita, a instalação competia pela rede com a app e com a foto do fundo
  const avSwPrecache=reg=>{try{
    const urls=performance.getEntriesByType('resource').map(r=>r.name).filter(u=>u.startsWith(location.origin)&&/\.(webp|woff2)$/.test(new URL(u).pathname));
    const w=reg.active||navigator.serviceWorker.controller;if(urls.length&&w)w.postMessage({type:'av-precache',urls});
  }catch(e){}};
  const avSwRegister=()=>navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready).then(avSwPrecache).catch(()=>{});
  if(document.readyState==='complete')setTimeout(avSwRegister,800);
  else addEventListener('load',()=>setTimeout(avSwRegister,800),{once:true});
  avHook('lock','after',()=>{if(window.__cvUpdateReady)setTimeout(()=>location.reload(),300);});
}

