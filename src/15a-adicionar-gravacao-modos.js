/* ══ v9.70 — ＋ ADICIONAR · GRAVAÇÃO AUTOMÁTICA · MODO SIMPLES/COMPLETO · PRIMEIROS PASSOS ══ */
const AV_ADD=[
 {k:'password',ic:'🔑',t:['Palavra-passe','Password'],d:['Login de um site ou app','Login for a site or app'],n:['Nova palavra-passe','New password'],tab:'vault',run:()=>openModal()},
 {k:'card',ic:'💳',t:['Cartão bancário','Bank card'],d:['Número, validade e banco','Number, expiry and bank'],n:['Novo cartão','New card'],tab:'cards',run:()=>openCardModal()},
 {k:'store',ic:'🎟️',t:['Cartão de loja','Store card'],d:['Mostra o código de barras na caixa','Shows the barcode at the till'],n:['Novo cartão de loja','New store card'],tab:'store',run:()=>openStoreModal()},
 {k:'doc',ic:'📄',t:['Documento','Document'],d:['Foto ou PDF — CC, seguro, fatura','Photo or PDF — ID, insurance, invoice'],n:['Novo documento','New document'],tab:'docs',run:()=>openDocModal()},
 {k:'note',ic:'📝',t:['Nota','Note'],d:['Texto privado e encriptado','Private, encrypted text'],n:['Nova nota','New note'],tab:'notes',run:()=>newNote()},
 {k:'totp',ic:'🔐',t:['Código 2FA','2FA code'],d:['Os códigos de 6 dígitos','The 6-digit codes'],n:['Novo código 2FA','New 2FA code'],tab:'totp',run:()=>{if(typeof aurTotpLocked==='function'&&aurTotpLocked()){toast(currentLang==='en'?'Unlock the 2FA vault first — then tap “New 2FA code”.':'Desbloqueia primeiro o cofre 2FA — depois toca em «Novo código 2FA».');return;}openTotpModal();}}
];
const AV_ADD_MORE=[
 {k:'warranty',ic:'🧾',t:['Garantia','Warranty'],n:['Nova garantia','New warranty'],tab:'warranty',run:()=>openAssetModal('warranty')},
 {k:'vehicle',ic:'🚗',t:['Veículo','Vehicle'],n:['Novo veículo','New vehicle'],tab:'vehicle',run:()=>openAssetModal('vehicle')},
 {k:'license',ic:'🪪',t:['Licença','Licence'],n:['Nova licença','New licence'],tab:'license',run:()=>openAssetModal('license')},
 {k:'date',ic:'📅',t:['Data importante','Important date'],n:['Nova data','New date'],tab:'dates',run:()=>openAssetModal('dates')},
 {k:'sub',ic:'🔁',t:['Subscrição','Subscription'],tab:null,run:()=>openSubModal()},
 {k:'wifi',ic:'WIFI_ICON',t:['Rede Wi-Fi','Wi-Fi network'],tab:null,simple:true,run:()=>openWifiManager()},
 {k:'person',ic:'🆔',t:['Pessoa (Info)','Person (Info)'],n:['Nova pessoa','New person'],tab:'info',simple:true,run:()=>addPerson()}
];
const AV_TAB_ADD={info:'person',vault:'password',totp:'totp',cards:'card',store:'store',docs:'doc',notes:'note',warranty:'warranty',vehicle:'vehicle',license:'license',dates:'date'};
let avCurTab='dashboard';
const avEn=()=>typeof currentLang!=='undefined'&&currentLang==='en';
const avT=a=>a?(avEn()?a[1]:a[0]):'';
function avIsDesk(){return !(window.matchMedia&&matchMedia('(max-width:768px)').matches);}
function avFind(k){return AV_ADD.concat(AV_ADD_MORE).find(x=>x.k===k);}
function avAddType(k){
  const t=avFind(k);if(!t)return;avAddClose();
  try{if(t.tab&&t.tab!==avCurTab&&typeof switchTab==='function')switchTab(t.tab);}catch(e){}
  setTimeout(()=>{try{t.run();}catch(e){console.warn('Adicionar:',e);}},80);
}
function avAddMain(e){if(e)e.stopPropagation();const k=AV_TAB_ADD[avCurTab];if(k)avAddType(k);else avAddMenu(e);}
function avAddLabel(){
  const el=document.getElementById('tb-add-txt');if(!el)return;
  const k=AV_TAB_ADD[avCurTab],t=k&&avFind(k);
  el.textContent=t?avT(t.n):(avEn()?'Add':'Adicionar');
  const main=document.getElementById('tb-add-main');if(main)main.title=el.textContent;
  const ch=document.getElementById('tb-add-chev');if(ch){const l=avEn()?'Choose what to add':'Escolher o que adicionar';ch.title=l;ch.setAttribute('aria-label',l);}
  const fab=document.getElementById('av-fab-add');if(fab)fab.setAttribute('aria-label',avEn()?'Add':'Adicionar');
}
let _avAddOpenedAt=0;
function avAddCloseSafe(){if(Date.now()-_avAddOpenedAt<400)return;avAddClose();}
function avAddClose(){const p=document.getElementById('av-add-pop'),d=document.getElementById('av-add-dim');if(p)p.classList.remove('open');if(d)d.classList.remove('open');}
function avAddMenu(e){
  if(e)e.stopPropagation();
  let p=document.getElementById('av-add-pop'),d=document.getElementById('av-add-dim');
  if(p&&p.classList.contains('open')){avAddClose();return;}
  if(!p){d=document.createElement('div');d.id='av-add-dim';d.className='av-dim';d.onclick=avAddCloseSafe;document.body.appendChild(d);
    p=document.createElement('div');p.id='av-add-pop';p.className='av-pop';document.body.appendChild(p);}
  const en=avEn(),full=avMode()==='full';
  p.innerHTML='<div class="av-grab"></div><h4>'+(en?'What do you want to store?':'O que queres guardar?')+'</h4><div class="av-list">'
   +AV_ADD.filter(t=>!avTabHidden(t.tab)).map((t,i)=>'<button class="av-it'+(i===0?' hl':'')+'" role="menuitem" data-act="avAddType" data-arg="'+esc(t.k)+'"><span class="ic">'+t.ic+'</span><span><b>'+avT(t.t)+'</b><i>'+avT(t.d)+'</i></span></button>').join('')+'</div>'
   +((full||AV_ADD_MORE.some(t=>t.simple))?'<h4>'+(en?'More':'Mais')+'</h4><div class="av-more">'+AV_ADD_MORE.filter(t=>(full||t.simple)&&!avTabHidden(t.tab)).map(t=>'<button data-act="avAddType" data-arg="'+esc(t.k)+'">'+t.ic+' '+avT(t.t)+'</button>').join('')+'</div>':'')
   +'<button class="av-aur" data-act="avAddAurora">✨ '+(en?'Or tell Aurora: <b>"add Netflix"</b>':'Ou escreve à Aurora: <b>"adiciona a Netflix"</b>')+'</button>';
  if(avIsDesk()){
    p.classList.remove('sheet');d.classList.remove('open');
    const a=document.getElementById('tb-add');const r=a?a.getBoundingClientRect():{bottom:60,right:window.innerWidth-20};
    p.style.top=Math.round(r.bottom+8)+'px';p.style.right=Math.max(10,Math.round(window.innerWidth-r.right))+'px';p.style.left='auto';p.style.bottom='auto';
  }else{p.classList.add('sheet');p.style.top='auto';p.style.right='0';p.style.left='0';d.classList.add('open');}
  p.classList.add('open');_avAddOpenedAt=Date.now();
}
document.addEventListener('click',e=>{const p=document.getElementById('av-add-pop');if(p&&p.classList.contains('open')&&!p.contains(e.target))avAddCloseSafe();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')avAddClose();});

/* ── gravação automática ── */
let avSeq=0,avSaving=false,_avAsT=0,_avAsBusy=false;
function autoSaveOn(){try{return localStorage.getItem('av_autosave')!=='0';}catch(e){return true;}}
function avToggleAutosave(){try{localStorage.setItem('av_autosave',autoSaveOn()?'0':'1');}catch(e){}avRenderSettings();avRenderSaveState();if(autoSaveOn()&&hasUnsaved)avScheduleAutoSave();toast(autoSaveOn()?(avEn()?'Autosave on.':'Gravação automática ligada.'):(avEn()?'Autosave off — use “Save file now” in the ⋯ menu.':'Gravação automática desligada — usa «Guardar ficheiro agora» no menu ⋯.'));}
let avLastInput=0,avLastDriveUp=0,_avFlushT=0;
document.addEventListener('input',()=>{avLastInput=Date.now();},true);
document.addEventListener('keydown',()=>{avLastInput=Date.now();},true);
function avDriveFlushLater(ms){clearTimeout(_avFlushT);_avFlushT=setTimeout(async()=>{_avFlushT=0;if(!driveOn()||!navigator.onLine)return;try{await driveFlushPending(true);avLastDriveUp=Date.now();}catch(e){}},Math.max(1000,ms));}
function avFlushNow(){if(_avFlushT){clearTimeout(_avFlushT);_avFlushT=0;try{driveFlushPending(true);}catch(e){}avLastDriveUp=Date.now();}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)avFlushNow();});
function avScheduleAutoSave(){
  if(!autoSaveOn()||presentationMode||!masterKey||(typeof vaultReadOnly!=='undefined'&&vaultReadOnly))return;
  clearTimeout(_avAsT);_avAsT=setTimeout(avAutoSaveRun,2500);
}
async function avAutoSaveRun(){
  if(!hasUnsaved||!masterKey)return;
  if(_avAsBusy||document.querySelector('.modal-overlay.open,.open[id$="-overlay"]')){_avAsT=setTimeout(avAutoSaveRun,2500);return;}
  if(Date.now()-avLastInput<2000){_avAsT=setTimeout(avAutoSaveRun,1500);return;} // ainda a escrever → espera
  _avAsBusy=true;avSaving=true;avRenderSaveState();
  const seq=avSeq;
  try{await saveFile({auto:true});}catch(e){}
  _avAsBusy=false;avSaving=false;
  if(avSeq!==seq){hasUnsaved=true;const b=document.querySelector('.btn-save-file');if(b)b.classList.add('has-changes');avScheduleAutoSave();}
  avRenderSaveState();
}
function avRenderSaveState(){
  const b=document.getElementById('tb-save-state'),tx=document.getElementById('tb-saved-txt');if(!b||!tx)return;
  const en=avEn();let cls='',txt,tip;
  if(avSaving){cls='saving';txt=en?'Saving…':'A gravar…';tip=txt;}
  else if(hasUnsaved){cls='dirty';txt=autoSaveOn()?(en?'Saving soon':'Por gravar'):(en?'Not saved':'Por gravar');tip=en?'Unsaved changes — tap to save now':'Alterações por gravar — toca para gravar já';}
  else{txt=en?'Saved':'Guardado';tip=autoSaveOn()?(en?'Saved automatically — tap to save the file now':'Gravado automaticamente — toca para gravar o ficheiro já'):(en?'Saved':'Gravado');}
  b.className='tb-saved'+(cls?' '+cls:'');tx.textContent=txt;b.title=tip;b.setAttribute('aria-label',tip);
}
function avSaveClick(){clearTimeout(_avAsT);saveFile();}
(function(){
  avHook('markUnsaved','after',()=>{if(!presentationMode){avSeq++;avRenderSaveState();avScheduleAutoSave();}});
  avHook('markSaved','after',()=>{avRenderSaveState();setTimeout(()=>{try{avOnboardRender();}catch(e){}},50);});
})();

/* ── modo simples / completo ── */
function avMode(){try{return localStorage.getItem('av_mode')==='simple'?'simple':'full';}catch(e){return 'full';}}
function avApplyMode(){
  const simple=avMode()==='simple';document.body.classList.toggle('av-simple',simple);
  const subs=document.getElementById('dash-subs-section');if(subs)subs.classList.toggle('av-empty',!(typeof subscriptions!=='undefined'&&subscriptions.length));
  if(simple&&typeof groupOfTab==='function'&&['bens','archive'].includes(groupOfTab(avCurTab))&&typeof switchTab==='function')switchTab('dashboard');
}
function avSetMode(m){try{localStorage.setItem('av_mode',m==='simple'?'simple':'full');}catch(e){}avApplyMode();avRenderSettings();try{renderDashboard();}catch(e){}toast(m==='simple'?(avEn()?'Simple mode — only the essentials.':'Modo Simples — só o essencial.'):(avEn()?'Complete mode — every feature visible.':'Modo Completo — todas as funções à vista.'));}
function avRenderSettings(){return avHooked('avRenderSettings',avRenderSettingsCore,this,arguments);}   // v13.15: extensível por avHook('avRenderSettings',…)
function avRenderSettingsCore(){
  const en=avEn(),s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('s-use-title',en?'🧭 Usage':'🧭 Utilização');
  s('s-autosave-lbl',en?'Autosave':'Gravação automática');
  s('s-autosave-desc',FSA_OK?(en?'Saves by itself after every change — to the file (once it has permission) and to Drive.':'Grava sozinha depois de cada alteração — no ficheiro (se já tiver autorização) e no Drive.')
    :(en?'Saves by itself after every change: inside the app and, if connected, to Google Drive.':'Grava sozinha depois de cada alteração: dentro da app e, se estiver ligado, no Google Drive.'));
  s('s-autosave-btn',autoSaveOn()?(en?'On':'Ligada'):(en?'Off':'Desligada'));
  s('s-mode-lbl',en?'App mode':'Modo da app');
  s('s-mode-desc',en?'Simple: just the essentials. Complete: every feature (assets, archive, reports…).':'Simples: só o essencial. Completo: todas as funções (bens, arquivo, relatórios…).');
  s('s-mode-simple',en?'Simple':'Simples');s('s-mode-full',en?'Complete':'Completo');
  s('s-lockhide-lbl',en?'When you leave the app (background), lock:':'Ao sair da app (segundo plano), bloquear:');s('bg-0',en?'Now':'Logo');s('bg--1',en?'∞ Never':'∞ Nunca');
  s('s-bglock-hint',en?'Gives you time to copy a password and paste it in another app. After that it asks for your fingerprint / PIN.':'Dá-te tempo para copiares uma palavra-passe e colares noutra app. Depois disso, pede a impressão digital / PIN.');
  s('s-idlelock-lbl',en?'Without using the app, lock after:':'Sem mexer na app, bloquear depois de:');
  [0,15,60,300,-1].forEach(v=>{const b=document.getElementById('bg-'+v);if(b)b.classList.toggle('active',avBgLockSecs()===v);});
  s('s-nudge-lbl',en?'Aurora suggestions':'Sugestões da Aurora');s('s-nudge-desc',en?'Small tips after you save (e.g. store the 2FA code, read an expiry date from a photo).':'Pequenas sugestões depois de gravares (ex.: guardar o código 2FA, ler a validade de uma foto).');
  s('s-nudge-on',en?'On':'Ligadas');s('s-nudge-off',en?'Off':'Desligadas');
  {const a=document.getElementById('s-nudge-on'),b=document.getElementById('s-nudge-off');if(a)a.classList.toggle('on',avNudgesOn());if(b)b.classList.toggle('on',!avNudgesOn());}
  s('s-sw-lbl',en?'Tab transitions':'Transições entre abas');s('s-sw-desc',en?'When you swipe sideways, on the phone.':'Ao deslizar o dedo para o lado, no telemóvel.');
  s('s-sw-parallax','Parallax');s('s-sw-stack',en?'Stacked cards':'Cartões em pilha');s('s-sw-reveal',en?'Aurora reveal':'Revelação Aurora');s('s-sw-fade',en?'Soft slide':'Deslize suave');s('s-sw-off',en?'Off':'Desligado');
  ['parallax','stack','reveal','fade','off'].forEach(k=>{const b=document.getElementById('s-sw-'+k);if(b)b.classList.toggle('on',avSwStyle()===k);});
  {const rm=document.getElementById('s-sw-rm'),red=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);if(rm){rm.style.display=red?'block':'none';rm.textContent=en?'⚠ Your phone has «Remove animations» turned on — transitions stay off (Accessibility settings).':'⚠ O teu telemóvel tem «Remover animações» ligado — as transições ficam desligadas (Definições do telemóvel → Acessibilidade).';}}
  s('s-auto-lbl',en?'Automatic theme':'Tema automático');s('s-auto-desc',en?'Follows your phone or computer light/dark mode: your dark theme at night, your light theme by day.':'Segue o modo claro/escuro do telemóvel ou computador: usa o teu tema escuro à noite e o teu tema claro de dia.');
  s('s-auto-on',en?'On':'Ligado');s('s-auto-off',en?'Off':'Desligado');
  {const a=document.getElementById('s-auto-on'),b=document.getElementById('s-auto-off');if(a)a.classList.toggle('on',avThemeAuto());if(b)b.classList.toggle('on',!avThemeAuto());}
  const bkr=document.getElementById('s-bk-row');if(bkr){bkr.style.display=FSA_OK?'none':'';
    s('s-bk-lbl',en?'Automatic copy to Downloads':'Cópia automática para as Transferências');
    const drv=typeof driveOn==='function'&&driveOn(),sg=bkr.querySelector('.av-seg');if(sg)sg.style.display=drv?'none':'';   // com o Drive ligado a cópia não é feita: os botões não fariam nada
    s('s-bk-desc',drv?(en?'With Google Drive connected this copy is not made: the vault is already there. If you turn Drive off, you can choose it here again.':'Com o Google Drive ligado, esta cópia não é feita: o cofre já está lá. Se desligares o Drive, voltas a poder escolhê-la aqui.')
      :avIsApp()?(en?'The vault lives inside the app. For safety, an encrypted copy is also saved to Downloads/Aurora Vault when something changed. You can delete older copies; the newest is enough.':'O cofre vive dentro da app. Por segurança, é guardada também uma cópia encriptada em Transferências/Aurora Vault, quando há alterações. Podes apagar as cópias antigas; basta a mais recente.')
      :en?'This browser keeps the vault inside the app. For safety, an encrypted copy is saved to Downloads — only when something changed. You can delete older copies; the newest is enough.':'Este browser guarda o cofre na app. Por segurança, é feita uma cópia encriptada nas Transferências — só quando há alterações. Podes apagar as cópias antigas; basta a mais recente.');
    s('s-bk-weekly',en?'Weekly':'Semanal');s('s-bk-daily',en?'Daily':'Diária');s('s-bk-off',en?'Off':'Desligada');
    ['weekly','daily','off'].forEach(k=>{const b=document.getElementById('s-bk-'+k);if(b)b.classList.toggle('on',avBackupFreq()===k);});}
  const a=document.getElementById('s-mode-simple'),b=document.getElementById('s-mode-full');
  if(a)a.classList.toggle('on',avMode()==='simple');if(b)b.classList.toggle('on',avMode()==='full');
}
function avMoreTop(item,I,en){
  if(!avIsDesk())return item('avAddMenu()',I('<path d="M12 5v14M5 12h14"/>'),en?'Add…':'Adicionar…',en?'Choose what to add':'Escolher o que adicionar');
  const on=typeof privacyOn!=='undefined'&&privacyOn;
  return item('togglePrivacy()',I(on?'<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>':'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),on?(en?'Privacy mode · on':'Modo privado · ligado'):(en?'Privacy mode':'Modo de privacidade'),'');
}
// barra de baixo à vista (estilos novos no telemóvel): a Aurora e o arquivo já estão lá, não se repetem no menu ⚙️
function avBnavOn(){const n=document.getElementById('sk-bnav');return !!(n&&n.getClientRects().length&&getComputedStyle(n).display!=='none');}
function avMoreMid(item,I,en){
  let h=item('saveFile()',I('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),FSA_OK?(en?'Save file now':'Guardar ficheiro agora'):(en?'Save now':'Guardar agora'),autoSaveOn()?(en?'Autosave is on':'Gravação automática ligada'):'');
  if(!FSA_OK)h+=item('avExportVault()',I('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),en?'Export a copy (.vault)':'Exportar cópia do cofre (.vault)',en?'Keep it somewhere safe':'Guarda-a num sítio seguro');
  if(avMode()==='simple'&&!avBnavOn())h+=item("switchGroup('archive')",I('<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>'),en?'Archive & trash':'Arquivo e reciclagem','');
  return h;
}

/* ── primeiros passos (cofres novos) ── */
async function avOnbSteps(){
  let quick=false;
  try{quick=!!(await getPinRec());}catch(e){}
  if(!quick){try{quick=!!(await idbGet('qu_bio'));}catch(e){}}
  let bk=false;try{bk=(typeof driveOn==='function'&&driveOn())||!!localStorage.getItem('cv_lastbk')||localStorage.getItem('av_bk_done')==='1';}catch(e){}
  const V=typeof vault!=='undefined'?vault:[];
  return [
    {k:'create',done:true,t:['Criar o teu cofre','Create your vault']},
    {k:'pw',done:V.length>0,t:['Guardar a primeira palavra-passe','Store your first password'],d:['Por exemplo, a do teu email. Demora 30 segundos.','For example, your email. Takes 30 seconds.'],b:['Adicionar','Add'],fn:"avAddType('password')"},
    {k:'quick',done:quick,t:['Entrar com PIN ou impressão digital','Unlock with PIN or fingerprint'],d:['Para não teres de escrever a palavra-passe mestra sempre.','So you don’t have to type the master password every time.'],b:['Configurar','Set up'],fn:"openSettingsTab('seguranca')"},
    {k:'bk',done:bk,t:['Guardar uma cópia de segurança','Make a backup copy'],d:(window.matchMedia&&matchMedia('(pointer:coarse)').matches)?['Se perderes o telemóvel, não perdes nada.','If you lose your phone, you lose nothing.']:['Se o computador avariar, não perdes nada.','If your computer breaks, you lose nothing.'],b:['Fazer cópia','Back up'],fn:'avOnbBackup()'},
    {k:'imp',opt:true,done:localStorage.getItem('av_imp_done')==='1',t:['Trazer as palavras-passe do Chrome','Bring your passwords from Chrome'],d:['Importa tudo de uma vez em vez de escrever.','Import everything at once instead of typing.'],b:['Importar','Import'],fn:"openSettingsTab('dados')"}
  ];
}
function avOnbBackup(){try{downloadBackupNow();localStorage.setItem('av_bk_done','1');}catch(e){}setTimeout(()=>{try{avOnboardRender();}catch(e){}},600);}
function avOnbHide(){try{localStorage.setItem('av_onb_hide','1');}catch(e){}const b=document.getElementById('av-onboard');if(b)b.remove();}
let _avOnbRun=0;
async function avOnboardRender(){
  const run=++_avOnbRun;
  const host=document.getElementById('dash-greeting');
  let box=document.getElementById('av-onboard');
  if(!host||typeof masterKey==='undefined'||!masterKey||presentationMode||localStorage.getItem('av_onb_hide')==='1'){if(box)box.remove();return;}
  const st=await avOnbSteps();if(run!==_avOnbRun)return;
  const req=st.filter(s=>!s.opt),done=req.filter(s=>s.done).length;
  if(done===req.length){if(box)box.remove();return;}
  if(!box){box=document.createElement('div');box.id='av-onboard';box.className='av-onb';}
  if(box.previousElementSibling!==host)host.insertAdjacentElement('afterend',box);
  const en=avEn(),nextK=(st.find(s=>!s.done&&!s.opt)||{}).k;let n=0;
  if(avMode()==='simple')avTourOffer();
  box.innerHTML='<div class="av-onb-h"><h3>'+(en?'First steps':'Primeiros passos')+'</h3><span><button data-act="avTourStart" style="color:var(--accent-ink);margin-right:10px">🎓 '+(en?'Guided tour':'Visita guiada')+'</button><button data-act="avOnbHide">'+(en?'Hide':'Esconder')+'</button></span></div>'
   +'<p class="av-onb-lead">'+(en?'A few quick steps and your vault is ready to use.':'Uns passos rápidos e o teu cofre fica pronto a usar.')+'</p>'
   +'<div class="av-onb-bar"><i style="width:'+Math.round(done/req.length*100)+'%"></i></div><div class="av-onb-prog">'+done+(en?' of ':' de ')+req.length+(en?' done':' concluídos')+'</div>'
   +st.map(s=>{if(!s.opt)n++;return '<div class="av-step'+(s.done?' done':'')+(s.k===nextK?' next':'')+'"><div class="dot">'+(s.done?'✓':(s.opt?'＋':n))+'</div><div><div class="st">'+avT(s.t)+(s.opt?'<span class="av-opt">'+(en?'optional':'opcional')+'</span>':'')+'</div>'+(s.done||!s.d?'':'<div class="sd">'+avT(s.d)+'</div>')+'</div>'+(s.done||!s.fn?'':'<button class="sb" '+avActAttrs(s.fn)+'>'+avT(s.b)+'</button>')+'</div>';}).join('')
   +'<div class="av-tip" data-act="auroraOpenSafe">💡 '+(en?'Not sure where to start? Tell Aurora, for example: <b>"save my Gmail password"</b> — she does the rest.':'Não sabes por onde começar? Escreve à Aurora, por exemplo: <b>"guarda a palavra-passe do Gmail"</b> — ela trata do resto.')+'</div>';
}

/* ── ligações à app existente ── */
(function(){
  avHook('tab','after',ctx=>{avCurTab=ctx.args[0];avAddLabel();try{avChunkResume();}catch(e){}});
  avHook('renderGreeting','after',()=>{avApplyMode();avOnboardRender();});
  avHook('setLang','after',()=>{avAddLabel();avRenderSaveState();avRenderSettings();avOnboardRender();avEnhanceEmpty();});
  avHook('openSettings','after',()=>avRenderSettings());
  avHook('switchSettingsTab','after',ctx=>{if(ctx.args[0]==='geral')avRenderSettings();});   // o Drive pode ter mudado em «Dados»
  avHook('importCSV','before',()=>{try{localStorage.setItem('av_imp_done','1');}catch(e){}});
  const fab=document.createElement('button');fab.id='av-fab-add';fab.type='button';fab.textContent='＋';fab.setAttribute('aria-label','Adicionar');let _lp=0,_lpDone=false;fab.addEventListener('pointerdown',()=>{_lpDone=false;clearTimeout(_lp);_lp=setTimeout(()=>{_lpDone=true;avAddMenu();try{navigator.vibrate&&navigator.vibrate(30);}catch(e){}},550);});['pointerup','pointerleave','pointercancel'].forEach(ev=>fab.addEventListener(ev,()=>clearTimeout(_lp)));fab.onclick=e=>{if(_lpDone){_lpDone=false;e.stopPropagation();return;}avAddMain(e);};fab.oncontextmenu=e=>e.preventDefault();document.body.appendChild(fab);
  // «app aberta» (mostra o botão +, ajusta margens): logo ao desbloquear/bloquear; a verificação periódica fica de reserva
  const appOnSync=()=>{const on=typeof masterKey!=='undefined'&&!!masterKey&&!presentationMode&&document.getElementById('app')&&document.getElementById('app').classList.contains('visible');document.body.classList.toggle('av-app-on',!!on);};
  setInterval(appOnSync,800);avHook('unlock','after',()=>{appOnSync();setTimeout(appOnSync,0);});avHook('lock','after',appOnSync);avHook('tab','after',appOnSync);
  avAddLabel();avRenderSaveState();avApplyMode();avRenderSettings();
})();
/* v13.11: no telemóvel o ＋ esconde-se ao deslizar para baixo (deixa ver e tocar no fim das linhas) e volta ao subir */
(function(){
  let y0=0,busy=false;
  const run=()=>{busy=false;const y=window.scrollY||document.documentElement.scrollTop||0,d=y-y0;
    if(Math.abs(d)<10)return;
    document.body.classList.toggle('av-fab-off',d>0&&y>80);y0=y;};
  window.addEventListener('scroll',()=>{if(!busy){busy=true;requestAnimationFrame(run);}},{passive:true});
  avHook('tab','after',()=>{document.body.classList.remove('av-fab-off');y0=window.scrollY||0;});
})();
