// ══ STATE ══
(function(){
  try{
    if(location.hash&&location.hash.indexOf('access_token')>=0&&window.opener){
      window.opener.postMessage({avOAuth:location.hash},location.origin);
      window.close();
    }
  }catch(e){}
})();
const APP_VERSION='13.35';
/* v13.21: caracteres invisíveis que invertem o texto (ex.: «‮gnp.exe» parece «exe.png») — tirados ao mostrar nomes */
const AV_BIDI=/[\u202a-\u202e\u2066-\u2069]/g;
function avBidiClean(s){return String(s).replace(AV_BIDI,'');}
/* App Android (v12.8): a mesma app dentro de um APK (Capacitor). O que é só do Android passa por avIsApp()/avNative();
   no browser nada disto corre. */
const AV_IS_APP=(()=>{try{return !!(window.Capacitor&&typeof window.Capacitor.isNativePlatform==='function'&&window.Capacitor.isNativePlatform());}catch(e){return false;}})();
function avIsApp(){return AV_IS_APP;}
function avNative(method,opts){return window.Capacitor.nativePromise('AuroraNative',method,opts||{});}
if(AV_IS_APP)try{document.documentElement.classList.add('av-app');}catch(e){}
/* ── Ganchos (v12.7): em vez de cada parte da app «reembrulhar» lockApp/doUnlock/switchTab (trocando a função por outra que chama a antiga),
   regista o que quer fazer antes ou depois. Mesma ordem de antes (os «antes» correm do último registado para o
   primeiro, como faziam as camadas; os «depois» pela ordem de registo), mas cada gancho corre protegido:
   uma limpeza que falhe já não impede, por exemplo, o cofre de bloquear. */
const AV_HOOKS={};
// v13.11: põe o foco num campo pouco depois de abrir uma janela — mas não o rouba se já estiveres a escrever noutro
// campo da mesma janela (antes, quem escrevia depressa via o texto ir parar ao primeiro campo)
function avFocusSoon(id,ms){setTimeout(()=>{const el=document.getElementById(id);if(!el)return;
  const box=el.closest('.modal-overlay,[id$="-overlay"],.login-modal,.modal')||el.parentElement,a=document.activeElement;
  if(a&&a!==document.body&&a!==el&&box&&box.contains(a)&&a.matches&&a.matches('input,textarea,select'))return;
  try{el.focus();}catch(e){}},ms||100);}
/* v13.15: um gancho «antes» pode tratar ele próprio a chamada (ctx.skip=true e, se quiser, ctx.result) — o original não
   corre, nem os «antes»/«depois» registados ANTES dele (como acontecia quando uma camada não chamava a de dentro); um
   gancho «depois» pode trocar o resultado (ctx.result=…) e um «antes» os argumentos (ctx.args); os «no fim» (finally) correm
   sempre, mesmo que o original dê erro. Cada gancho tem o seu n.º de registo para manter a ordem. */
let AV_HOOK_N=0;
function avHook(name,when,fn){const h=AV_HOOKS[name]||(AV_HOOKS[name]={before:[],after:[],finally:[]});h[when].push({f:fn,n:++AV_HOOK_N});}
function avRunHook(name,when,f,ctx){try{f(ctx);}catch(e){try{console.warn('Gancho '+name+'/'+when+':',e);}catch(x){}}}
function avHooked(name,core,self,args){
  const h=AV_HOOKS[name],ctx={args:Array.prototype.slice.call(args)};
  let cut=0;   // n.º de registo do gancho que tratou a chamada: os registados antes dele já não correm
  if(h)for(let i=h.before.length-1;i>=0;i--){const k=h.before[i];avRunHook(name,'before',k.f,ctx);if(ctx.skip){cut=k.n;break;}}
  try{
    if(!ctx.skip)ctx.result=core.apply(self,ctx.args);
    if(h)for(const k of h.after.slice())if(k.n>cut)avRunHook(name,'after',k.f,ctx);
    return ctx.result;
  }finally{if(h)for(const k of h.finally.slice())if(k.n>cut)avRunHook(name,'finally',k.f,ctx);}   // «no fim», mesmo com erro
}
/* «2027-07-10» é esse dia, aqui. new Date('2027-07-10') é meia-noite em Londres: no verão dava mais uma hora (e «amanhã» no
   próprio dia), nos Açores dava o dia anterior. */
function avDay(v){const s=String(v||'');return new Date(/^\d{4}-\d\d-\d\d$/.test(s)?s+'T00:00:00':s);}
// a data anual que vem a seguir: um 29 de fevereiro fica a 28 nos anos que não o têm, e volta a 29 nos que têm
function avNextYearly(d){
  const t=new Date();t.setHours(0,0,0,0);
  const at=y=>new Date(y,d.getMonth(),Math.min(d.getDate(),new Date(y,d.getMonth()+1,0).getDate()));
  const n=at(t.getFullYear());return n<t?at(t.getFullYear()+1):n;
}
// «12,99», «12.99» e «1.299,50» são números; o que não for devolve NaN. A vírgula não pode depender do idioma do telemóvel
// num valor em euros, «1.299» são mil duzentos e noventa e nove (ninguém escreve milésimas de euro); em litros não, «45,235» é normal
function avNum(v,euros){
  let s=String(v==null?'':v).replace(/[\s€]/g,'');
  if(euros&&/^\d{1,3}([.,]\d{3})+$/.test(s)&&!/^0/.test(s))return parseFloat(s.replace(/[.,]/g,''));
  const c=s.lastIndexOf(','),p=s.lastIndexOf('.');
  if(c>=0&&p>=0)s=c>p?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else s=s.replace(',','.');
  return /^-?\d*\.?\d+$|^-?\d+\.$/.test(s)?parseFloat(s):NaN;
}
function avNumShow(v){const n=String(v==null?'':v);return currentLang==='en'?n:n.replace('.',',');}
// ícones de linha partilhados (renomear e apagar pastas usavam emojis, diferentes em cada telemóvel)
const AV_IC_EDIT='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
const AV_IC_DEL='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/></svg>';
// «2027-07-10» como se escreve: 10/07/2027
function avDateTxt(v){const d=avDay(v);return isNaN(d)?String(v||''):d.toLocaleDateString(currentLang==='en'?'en-GB':'pt-PT',{day:'2-digit',month:'2-digit',year:'numeric'});}
function avIsoDay(d){const x=d?new Date(d):new Date(),z=n=>String(n).padStart(2,'0');return x.getFullYear()+'-'+z(x.getMonth()+1)+'-'+z(x.getDate());}
let vault=[],notes=[],masterKey=null,masterPwRaw='',currentCat='all',currentTag='',editingId=null;
let activityLog=[];
let trash=[];
let totp=[];let customCats=[];let docFolders=[];let currentFolderId=null;let vaultFolders=[];let currentVaultFolderId=null;let wifiNets=[];let editingWifiId=null;let legacyNote='';let legacyOwner='';
let totpEnc=null,totpRecWrap=null,totpKey=null,totpUnlocked=false;
const VAULT_FMT=2;
// chaves de um ficheiro que nunca se copiam para objetos da app (mudariam o protótipo — «prototype pollution»)
const AV_BAD_KEYS=new Set(['__proto__','constructor','prototype']);
const KNOWN_KEYS=['savedAt','fmt','vault','notes','bankCards','activityLog','documents','trash','totp','customCats','docFolders','vaultFolders','wifiNets','legacyNote','legacyOwner','totpEnc','totpRecWrap','personalInfo','subscriptions','storeCards','assets','vaultName'];
let payloadExtras={},vaultReadOnly=false;let currentDocSort='added';let lastSavedAt=null;let totpCounters={};
let failedAttempts=0,lockedOut=false,autoLockCountdown=null,autoLockSeconds=300,autoLockSecondsLeft=300;
let currentTheme='dark',currentLang='pt',currentAccent='gold';
let editingNoteId=null,entryTags=[],entryAttachment=null;
let entryAttachments=[],assetAttachments=[];
const MAX_ATTEMPTS=5;
const CATS={all:{icon:'◈'},email:{icon:'📧'},banco:{icon:'🏦'},jogo:{icon:'🎮'},social:{icon:'💬'},trabalho:{icon:'💼'},outro:{icon:'📁'}};

// ══ TRANSLATIONS ══
const T={
  pt:{
    sub:'Cofre Digital Pessoal',sub2:'Palavras-passe · Documentos · Notas · Cartões',masterLabel:'Palavra-passe mestra',hint:'Mínimo 4 caracteres',
    openVault:'📂 Abrir Cofre',newVault:'✦ Novo Cofre',
    firstUseInfo:'<strong>Primeiro uso?</strong> Toca em <strong>Criar cofre</strong> e escolhe uma palavra-passe só tua.',
    howToTitle:'📖 Como usar o Aurora Vault',
    howCards:[
      ['01','Cria o Cofre','Clica <strong>Novo Cofre</strong> e define a tua palavra-passe mestra — a única chave que precisas de decorar.'],
      ['02','Guarda Tudo','Palavras-passe, <strong>notas seguras</strong>, cartões bancários e <strong>documentos</strong> reais (PDF, imagens, Word...) — tudo num só sítio.'],
      ['03','Autenticador 2FA','Lê o <strong>QR code</strong> dos sites com a câmara e a app gera os códigos de 6 dígitos — como o Google Authenticator.'],
      ['04','Encontra Rápido','Pesquisa <strong>em tudo</strong> na barra do topo, marca favoritos e vê alertas de palavras-passe fracas e documentos a expirar.'],
      ['05','Faz Teu','Cores totalmente personalizáveis, <strong>categorias próprias</strong>, QR do WiFi para visitas, PT/EN — e uma reciclagem de 30 dias.'],
      ['06','Guardar Ficheiro','<strong>Ctrl+S</strong> descarrega o <strong>.vault</strong> encriptado + um backup com data. Guarda na pen ou na cloud — só tu o abres.'],
    ],
    tbNew:'Nova entrada',tbImport:'Importar CSV',tbSave:'Guardar ficheiro',tbPdf:'Exportar PDF',tbCsv:'Exportar CSV',tbChangePw:'Alterar pass',tbLock:'Bloquear',
    tabDash:'📊 Dashboard',tabVault:'Cofre',tabNotes:'Notas',tabArchive:'Arquivo',
    allEntries:'Todas as Entradas',search:'Pesquisar em tudo...',
    sortFav:'Favoritas primeiro',sortName:'De A a Z',sortDate:'Mais recentes',sortCat:'Por categoria',
    catAll:'Todas',catEmail:'Email',catBanco:'Banco',catJogo:'Jogo',catSocial:'Social',catTrabalho:'Trabalho',catOutro:'Outro',
    dashTotal:'Total',dashWeak:'Fracas',dashDups:'Repetidas',dashOld:'Antigas',dashFavs:'Favoritos',
    alertEmpty:'O teu cofre está vazio.',alertEmptySub:'Toca em «＋ Adicionar», em cima, para começar.',
    alertWeak:'palavra-passe(s) fraca(s) detetada(s).',alertCommon:'conta(s) com palavras-passe muito comuns!',alertDups:'conta(s) com palavras-passe repetidas.',alertOld:'palavra-passe(s) com mais de 6 meses.',alertDupEntries:'entrada(s) duplicada(s).',
    alertGood:'Tudo em ordem! O teu cofre está seguro.',alertGoodSub:'Continua assim.',
    scoreLabels:['Crítico','Fraco','Razoável','Bom','Excelente'],
    modalNew:'Nova Entrada',modalEdit:'Editar Entrada',
    fName:'Nome / Serviço',fNamePh:'ex: Gmail',fIcon:'Ícone',fIconBtn:'Escolher',fCat:'Categoria',fUser:'Utilizador / Email',fUserPh:'utilizador@exemplo.com',
    fPw:'Palavra-passe',fPwPh:'palavra-passe',fPwGen:'Gerar',fUrl:'URL',fUrlPh:'https://exemplo.com',
    fTags:'Etiquetas',fAttach:'Anexo (imagem)',fNotes:'Notas',fNotesPh:'Informação adicional...',
    btnSave:'Guardar',btnCancel:'Cancelar',
    pwVeryWeak:'Muito fraca',pwWeak:'Fraca',pwMedium:'Média',pwGood:'Boa',pwStrong:'Forte',
    dupWarn:'⚠️ Esta palavra-passe já está a ser usada noutra conta!',
    cardUser:'Utilizador',cardPw:'Palavra-passe',cardUrl:'URL',cardNotes:'Notas',
    btnEdit:'Editar',btnDel:'Apagar',btnArchive:'Arquivar',btnRestore:'Restaurar',btnGoSite:'Ir para o site',btnRead:'Ver',
    globalSearchResults:'Resultados da pesquisa',globalSearchEmpty:'Nenhum resultado para',
    welcomeSteps:[
      {icon:'⬡',title:'Aurora Vault',text:'Bem-vindo ao teu <strong>cofre digital pessoal</strong>.<br>Guarda palavras-passe, documentos, notas, cartões bancários e muito mais.<br><br><strong>Encriptado, guardado no teu dispositivo, 100% teu.</strong>'},
      {icon:'🔐',title:'O teu Cofre',text:'Guarda os teus <strong>utilizadores e palavras-passe</strong> no separador <strong>Cofre</strong>.<br><br>Organiza por categorias e adiciona <strong>tags personalizadas</strong> para encontrar tudo rapidamente.'},
      {icon:'💳',title:'Cartões & Notas',text:'Guarda os teus <strong>cartões bancários com PIN</strong> no separador Cartões.<br><br>Usa as <strong>Notas seguras</strong> para PINs, IBANs, documentos ou qualquer texto encriptado.'},
      {icon:'💾',title:'Guarda sempre!',text:'Após cada alteração, clica em <strong>Guardar ficheiro</strong> na barra de topo.<br><br>Ficheiro <strong>ciphervault.vault</strong> encriptado com <strong>AES-256-GCM</strong>.<br><br>⚠️ <strong>Nunca percas a palavra-passe mestra</strong> — não há recuperação.'},
    ],
    wBtnStart:'Começar →',wBtnNext:'Seguinte →',wBtnPrev:'← Anterior',wBtnSkip:'Saltar',wBtnDone:'Entendido! 🎉',
    dragOverlay:'⬡ Largar para abrir cofre',
    pwHistory:'Histórico de palavras-passe',
    favAdd:'Marcar favorito',favRemove:'Remover favorito',
    pwOld:'⏰ Palavra-passe antiga (+6 meses)',pwRecent:'✓ Atualizada recentemente',
    emptyState:'Nenhuma entrada encontrada',emptyArchive:'Arquivo vazio',
    notesTitle:'Notas',notesEmpty:'Seleciona ou cria uma nota',notesNew:'Nova Nota',
    noteTitlePh:'Título da nota...',noteBodyPh:'Escreve aqui...',
    btnSaveNote:'Guardar nota',btnDelNote:'Apagar nota',
    archiveTitle:'Arquivo',
    settingsTitle:'⚙️ Definições',sTheme:'Tema',sAccent:'Cor de Destaque',sTimeout:'Auto-lock (minutos de inatividade)',sDark:'🌙 Escuro',sLight:'☀️ Claro',sClose:'Fechar',
    cpTitle:'🔑 Alterar Palavra-passe Mestra',cpInfo:'Será gerado um novo <strong style="color:var(--accent-ink)">ciphervault.vault</strong>. Substitui o antigo na pen!',
    cpCur:'Palavra-passe atual',cpNew:'Nova palavra-passe',cpConf:'Confirmar nova',cpSave:'Alterar e Guardar',
    cpErrWrong:'A palavra-passe atual está incorreta!',cpErrShort:'Mínimo 12 caracteres!',cpErrMatch:'As palavras-passe não coincidem!',cpErrSame:'A nova palavra-passe é igual à atual!',
    pwgenTitle:'⚙️ Gerador Avançado',pwgenLen:'Comprimento: ',pwgenResult:'Palavra-passe gerada',pwgenUse:'Usar esta palavra-passe',
    pgUpper:'A-Z',pgLower:'a-z',pgNumbers:'0-9',pgSymbols:'!@#$',
    importTitle:'📥 Importar contas',importConfirm:'Importar tudo',
    toastSaved:'Cofre guardado! ✓',toastLocked:'Bloqueado por inatividade.',toastPwChanged:'Palavra-passe alterada! ✓',
    toastAdded:'Entrada adicionada!',toastUpdated:'Entrada atualizada!',toastDeleted:'Entrada apagada.',
    toastArchived:'Entrada arquivada.',toastRestored:'Entrada restaurada.',
    toastInstalled:'Aurora Vault instalado! ✓',toastNoteSaved:'Nota guardada! ✓',toastNoteDeleted:'Nota apagada.',
    confirmDelete:'Apagar esta entrada?',confirmDeleteNote:'Apagar esta nota?',
    lockErr:'Palavra-passe errada.',lockErrFile:'Este ficheiro não é um cofre do Aurora Vault (.vault).',lockErrTooMany:'Palavra-passe errada.',
    
    lockMinChars:'Mínimo 4 caracteres!',newMinChars:'A palavra-passe mestra tem de ter pelo menos 12 caracteres (uma frase curta tua é o mais fácil de lembrar).',mpwWeak:'Essa palavra-passe é fácil de adivinhar (palavra comum, repetição ou sequência do teclado). Usa uma frase curta tua, por exemplo «gato-azul-come-pão».',lockFirstRequired:'Insere a palavra-passe primeiro!',
    sbCats:'Categorias',sbTags:'Etiquetas',tagAll:'Todas as etiquetas',
    userCopied:'Utilizador copiado!',pwCopied:'Palavra-passe copiada!',
    pwaTitle:'📲 Instalar Aurora Vault',pwaSub:'Instala como app!',pwaInstall:'Instalar',pwaDismiss:'Agora não',
    toNever:'∞ Nunca',
    // CARDS
    tabCards:'Cartões',cardsTitle:'Cartões Bancários',cardsAdd:'Adicionar cartão',
    cardModalNew:'💳 Novo Cartão',cardModalEdit:'💳 Editar Cartão',
    cardBank:'Banco / Emissor',cardBankPh:'ex: Santander, CGD, Visa...',
    cardHolder:'Nome no cartão',cardHolderPh:'ex: ANA SILVA',
    cardNumber:'Número do cartão',cardNumberPh:'**** **** **** 1234',
    cardExpiry:'Validade',cardType:'Tipo',
    cardTypeDebito:'💳 Débito',cardTypeCredito:'💰 Crédito',cardTypePrepago:'🎫 Pré-pago',cardTypeOutro:'📋 Outro',
    cardPin:'PIN',cardPinHint:'(encriptado)',
    cardNotes:'Notas',cardNotesPh:'IBAN, limite, observações...',
    cardColor:'Cor do cartão',
    cardExpired:'Cartão expirado!',cardExpiringSoon:'Cartão expira em breve',cardDaysLeft:'dias restantes',
    cardAdded:'Cartão adicionado!',cardUpdated:'Cartão atualizado!',cardDeleted:'Cartão apagado.',
    cardConfirmDelete:'Apagar este cartão?',cardEmpty:'Ainda não tens cartões.',
    cardSave:'Guardar',cardRequired:'Escreve o banco ou emissor do cartão.',nameRequired:'Escreve o nome do serviço (ex.: Gmail).',
    cardTypeLabels:{debito:'Débito',credito:'Crédito',prepago:'Pré-pago',outro:'Outro'},
  },
  en:{
    sub:'Your Personal Digital Vault',sub2:'Passwords · Documents · Notes · Cards',masterLabel:'Master password',hint:'Minimum 4 characters',
    openVault:'📂 Open Vault',newVault:'✦ New Vault',
    firstUseInfo:'<strong>First time?</strong> Tap <strong>Create vault</strong> and choose a password of your own.',
    howToTitle:'📖 How to use Aurora Vault',
    howCards:[
      ['01','Create the Vault','Click <strong>New Vault</strong> and set your master password — the only key you need to remember.'],
      ['02','Store Everything','Passwords, <strong>secure notes</strong>, bank cards and real <strong>documents</strong> (PDF, images, Word...) — all in one place.'],
      ['03','2FA Authenticator','Scan the sites\' <strong>QR code</strong> with your camera and the app generates the 6-digit codes — like Google Authenticator.'],
      ['04','Find It Fast','Search <strong>everything</strong> from the top bar, pin favourites and get alerts for weak passwords and expiring documents.'],
      ['05','Make It Yours','Fully customisable colours, <strong>your own categories</strong>, WiFi QR for guests, PT/EN — and a 30-day recycle bin.'],
      ['06','Save the File','<strong>Ctrl+S</strong> downloads the encrypted <strong>.vault</strong> + a dated backup. Keep it on a drive or cloud — only you can open it.'],
    ],
    tbNew:'New entry',tbImport:'Import CSV',tbSave:'Save file',tbPdf:'Export PDF',tbCsv:'Export CSV',tbChangePw:'Change pass',tbLock:'Lock',
    tabDash:'📊 Dashboard',tabVault:'Vault',tabNotes:'Notes',tabArchive:'Archive',
    allEntries:'All Entries',search:'Search everything...',
    sortFav:'Favourites first',sortName:'A to Z',sortDate:'Most recent',sortCat:'By category',
    catAll:'All',catEmail:'Email',catBanco:'Bank',catJogo:'Game',catSocial:'Social',catTrabalho:'Work',catOutro:'Other',
    dashTotal:'Total',dashWeak:'Weak',dashDups:'Repeated',dashOld:'Old',dashFavs:'Favourites',
    alertEmpty:'Your vault is empty.',alertEmptySub:'Tap “＋ Add” at the top to get started.',
    alertWeak:'weak password(s) detected.',alertCommon:'account(s) with very common passwords!',alertDups:'account(s) with repeated passwords.',alertOld:'password(s) not updated in over 6 months.',alertDupEntries:'duplicate entr(y/ies).',
    alertGood:'All good! Your vault is secure.',alertGoodSub:'Keep it up.',
    scoreLabels:['Critical','Weak','Fair','Good','Excellent'],
    modalNew:'New Entry',modalEdit:'Edit Entry',
    fName:'Name / Service',fNamePh:'e.g. Gmail',fIcon:'Icon',fIconBtn:'Choose',fCat:'Category',fUser:'Username / Email',fUserPh:'user@example.com',
    fPw:'Password',fPwPh:'password',fPwGen:'Generate',fUrl:'URL',fUrlPh:'https://example.com',
    fTags:'Tags',fAttach:'Attachment (image)',fNotes:'Notes',fNotesPh:'Additional info...',
    btnSave:'Save',btnCancel:'Cancel',
    pwVeryWeak:'Very weak',pwWeak:'Weak',pwMedium:'Medium',pwGood:'Good',pwStrong:'Strong',
    dupWarn:'⚠️ This password is already used in another account!',
    cardUser:'Username',cardPw:'Password',cardUrl:'URL',cardNotes:'Notes',
    btnEdit:'Edit',btnDel:'Delete',btnArchive:'Archive',btnRestore:'Restore',btnGoSite:'Go to site',btnRead:'View',
    globalSearchResults:'Search results',globalSearchEmpty:'No results for',
    welcomeSteps:[
      {icon:'⬡',title:'Aurora Vault',text:'Welcome to your <strong>personal digital vault</strong>.<br>Store passwords, documents, notes, bank cards and more.<br><br><strong>Encrypted, kept on your device, 100% yours.</strong>'},
      {icon:'🔐',title:'Your Vault',text:'Store your <strong>usernames and passwords</strong> in the <strong>Vault</strong> tab.<br><br>Organise by category and add <strong>custom tags</strong> to find everything quickly.'},
      {icon:'💳',title:'Cards & Notes',text:'Store your <strong>bank cards with PIN</strong> in the Cards tab.<br><br>Use <strong>Secure Notes</strong> for PINs, IBANs, documents or any encrypted text.'},
      {icon:'💾',title:'Always save!',text:'After every change, click <strong>Save file</strong> in the top bar.<br><br>A <strong>ciphervault.vault</strong> file encrypted with <strong>AES-256-GCM</strong> will be created.<br><br>⚠️ <strong>Never lose your master password</strong> — there is no recovery.'},
    ],
    wBtnStart:'Get started →',wBtnNext:'Next →',wBtnPrev:'← Back',wBtnSkip:'Skip',wBtnDone:'Got it! 🎉',
    dragOverlay:'⬡ Drop to open vault',
    pwHistory:'Password history',
    favAdd:'Add to favourites',favRemove:'Remove favourite',
    pwOld:'⏰ Old password (+6 months)',pwRecent:'✓ Recently updated',
    emptyState:'No entries found',emptyArchive:'Archive is empty',
    notesTitle:'Notes',notesEmpty:'Select or create a note',notesNew:'New Note',
    noteTitlePh:'Note title...',noteBodyPh:'Write here...',
    btnSaveNote:'Save note',btnDelNote:'Delete note',
    archiveTitle:'Archive',
    settingsTitle:'⚙️ Settings',sTheme:'Theme',sAccent:'Accent Colour',sTimeout:'Auto-lock (minutes of inactivity)',sDark:'🌙 Dark',sLight:'☀️ Light',sClose:'Close',
    cpTitle:'🔑 Change Master Password',cpInfo:'A new <strong style="color:var(--accent-ink)">ciphervault.vault</strong> will be generated. Replace the old one on your drive!',
    cpCur:'Current password',cpNew:'New password',cpConf:'Confirm new',cpSave:'Change & Save',
    cpErrWrong:'Current password is incorrect!',cpErrShort:'Minimum 12 characters!',cpErrMatch:'Passwords do not match!',cpErrSame:'New password is the same as current!',
    pwgenTitle:'⚙️ Advanced Generator',pwgenLen:'Length: ',pwgenResult:'Generated Password',pwgenUse:'Use this password',
    pgUpper:'A-Z',pgLower:'a-z',pgNumbers:'0-9',pgSymbols:'!@#$',
    importTitle:'📥 Import accounts',importConfirm:'Import all',
    toastSaved:'Vault saved! ✓',toastLocked:'Locked due to inactivity.',toastPwChanged:'Password changed! ✓',
    toastAdded:'Entry added!',toastUpdated:'Entry updated!',toastDeleted:'Entry deleted.',
    toastArchived:'Entry archived.',toastRestored:'Entry restored.',
    toastInstalled:'Aurora Vault installed! ✓',toastNoteSaved:'Note saved! ✓',toastNoteDeleted:'Note deleted.',
    confirmDelete:'Delete this entry?',confirmDeleteNote:'Delete this note?',
    lockErr:'Wrong password.',lockErrFile:'This file isn’t an Aurora Vault vault (.vault).',lockErrTooMany:'Wrong password.',
    
    lockMinChars:'Minimum 4 characters!',newMinChars:'The master password must have at least 12 characters (a short sentence of your own is easiest to remember).',mpwWeak:'That password is easy to guess (common word, repetition or keyboard sequence). Use a short sentence of your own, e.g. “blue-cat-eats-bread”.',lockFirstRequired:'Enter your password first!',
    sbCats:'Categories',sbTags:'Tags',tagAll:'All Tags',
    userCopied:'Username copied!',pwCopied:'Password copied!',
    pwaTitle:'📲 Install Aurora Vault',pwaSub:'Install as an app!',pwaInstall:'Install',pwaDismiss:'Not now',
    toNever:'∞ Never',
    // CARDS
    tabCards:'Cards',cardsTitle:'Bank Cards',cardsAdd:'Add card',
    cardModalNew:'💳 New Card',cardModalEdit:'💳 Edit Card',
    cardBank:'Bank / Issuer',cardBankPh:'e.g. Barclays, Visa...',
    cardHolder:'Name on card',cardHolderPh:'e.g. ANA SILVA',
    cardNumber:'Card number',cardNumberPh:'**** **** **** 1234',
    cardExpiry:'Expiry',cardType:'Type',
    cardTypeDebito:'💳 Debit',cardTypeCredito:'💰 Credit',cardTypePrepago:'🎫 Prepaid',cardTypeOutro:'📋 Other',
    cardPin:'PIN',cardPinHint:'(encrypted)',
    cardNotes:'Notes',cardNotesPh:'IBAN, limit, notes...',
    cardColor:'Card colour',
    cardExpired:'Card expired!',cardExpiringSoon:'Card expiring soon',cardDaysLeft:'days left',
    cardAdded:'Card added!',cardUpdated:'Card updated!',cardDeleted:'Card deleted.',
    cardConfirmDelete:'Delete this card?',cardEmpty:'No cards yet.',
    cardSave:'Save',cardRequired:'Enter the card’s bank or issuer.',nameRequired:'Enter the service name (e.g. Gmail).',
    cardTypeLabels:{debito:'Debit',credito:'Credit',prepago:'Prepaid',outro:'Other'},
  }
};
function t(k){return(T[currentLang]||T.pt)[k]||k;}

