// ══ STATE ══
(function(){
  try{
    if(location.hash&&location.hash.indexOf('access_token')>=0&&window.opener){
      window.opener.postMessage({avOAuth:location.hash},location.origin);
      window.close();
    }
  }catch(e){}
})();
const APP_VERSION='13.38';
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
const CATS={all:{icon:'🔐'},email:{icon:'📧'},banco:{icon:'🏦'},jogo:{icon:'🎮'},social:{icon:'💬'},trabalho:{icon:'💼'},outro:{icon:'📁'}};

// ══ TRANSLATIONS ══
const T={
  pt:{
    sub:'O teu cofre pessoal',sub2:'Palavras-passe · Documentos · Notas · Cartões',masterLabel:'Palavra-passe mestra',hint:'Mínimo 4 caracteres',
    openVault:'Abrir o cofre',newVault:'✦ Novo cofre',
    firstUseInfo:'<strong>Primeiro uso?</strong> Toca em <strong>Criar cofre</strong> e escolhe uma palavra-passe só tua.',
    howToTitle:'Como usar o Aurora Vault',
    howCards:[
      ['01','Cria o cofre','Toca em <strong>Novo cofre</strong> e escolhe a tua palavra-passe mestra: a única que precisas de decorar.'],
      ['02','Guarda tudo','Contas, <strong>notas</strong>, cartões e <strong>documentos</strong> (PDF, imagens, Word), no mesmo sítio.'],
      ['03','Códigos 2FA','Lê com a câmara o <strong>QR</strong> que o site mostra e a app passa a dar-te os códigos de 6 dígitos.'],
      ['04','Encontra depressa','A lupa procura <strong>em tudo</strong>. A app avisa-te das palavras-passe fracas e do que está a acabar o prazo.'],
      ['05','À tua maneira','Escolhes o estilo, as cores e as <strong>categorias</strong>. O que apagas fica 30 dias na reciclagem.'],
      ['06','Não percas nada','O cofre grava-se sozinho. Nas Definições podes ligar o <strong>Google Drive</strong> ou guardar uma cópia num ficheiro: só tu o abres.'],
    ],
    tbNew:'Nova conta',tbImport:'Importar CSV',tbSave:'Guardar ficheiro',tbPdf:'Exportar PDF',tbCsv:'Exportar CSV',tbChangePw:'Alterar pass',tbLock:'Bloquear',
    tabDash:'Início',tabVault:'Cofre',tabNotes:'Notas',tabArchive:'Arquivo',
    allEntries:'Todas as contas',search:'Pesquisar em tudo...',
    sortFav:'Favoritas primeiro',sortName:'De A a Z',sortDate:'Mais recentes',sortCat:'Por categoria',
    catAll:'Todas',catEmail:'Email',catBanco:'Banco',catJogo:'Jogo',catSocial:'Social',catTrabalho:'Trabalho',catOutro:'Outro',
    dashTotal:'Total',dashWeak:'Fracas',dashDups:'Repetidas',dashOld:'Antigas',dashFavs:'Favoritos',
    alertEmpty:'O teu cofre está vazio.',alertEmptySub:'Toca em «＋ Adicionar», em cima, para começar.',
    alertWeak:'palavra-passe(s) fraca(s) detetada(s).',alertCommon:'conta(s) com palavras-passe muito comuns!',alertDups:'conta(s) com palavras-passe repetidas.',alertOld:'palavra-passe(s) com mais de 6 meses.',alertDupEntries:'conta(s) duplicada(s).',
    alertGood:'Tudo em ordem! O teu cofre está seguro.',alertGoodSub:'Continua assim.',
    scoreLabels:['Crítico','Fraco','Razoável','Bom','Excelente'],
    modalNew:'Nova conta',modalEdit:'Editar conta',
    fName:'Nome / Serviço',fNamePh:'ex: Gmail',fIcon:'Ícone',fIconBtn:'Escolher',fCat:'Categoria',fUser:'Utilizador / Email',fUserPh:'utilizador@exemplo.com',
    fPw:'Palavra-passe',fPwPh:'palavra-passe',fPwGen:'Gerar',fUrl:'URL',fUrlPh:'https://exemplo.com',
    fTags:'Etiquetas',fAttach:'Anexo (imagem)',fNotes:'Notas',fNotesPh:'Informação adicional...',
    btnSave:'Guardar',btnCancel:'Cancelar',
    pwVeryWeak:'Muito fraca',pwWeak:'Fraca',pwMedium:'Média',pwGood:'Boa',pwStrong:'Forte',
    dupWarn:'Esta palavra-passe já está a ser usada noutra conta!',
    cardUser:'Utilizador',cardPw:'Palavra-passe',cardUrl:'URL',cardNotes:'Notas',
    btnEdit:'Editar',btnDel:'Apagar',btnArchive:'Arquivar',btnRestore:'Restaurar',btnGoSite:'Ir para o site',btnRead:'Ver',
    globalSearchResults:'Resultados da pesquisa',globalSearchEmpty:'Nenhum resultado para',
    welcomeSteps:[
      {title:'Aurora Vault',text:'Um cofre só teu, para contas, cartões, documentos e notas.'},
      {icon:'🔑',title:'Uma só palavra-passe',text:'É a única que tens de saber de cor. <strong>Ninguém a recupera por ti</strong>: guarda-a num papel, em casa.'},
      {icon:'🔐',title:'Grava-se sozinho',text:'Tudo fica encriptado neste dispositivo. Nas Definições podes ligar o Google Drive, para teres o cofre também no computador.'},
    ],
    wBtnStart:'Começar',wBtnNext:'Seguinte',wBtnPrev:'Anterior',wBtnSkip:'Saltar',wBtnDone:'Vamos lá',
    dragOverlay:'Larga para abrir o cofre',
    pwHistory:'Histórico de palavras-passe',
    favAdd:'Marcar favorito',favRemove:'Remover favorito',
    pwOld:'Palavra-passe antiga (+6 meses)',pwRecent:'✓ Atualizada recentemente',
    emptyState:'Nenhuma conta encontrada',emptyArchive:'Arquivo vazio',
    notesTitle:'Notas',notesEmpty:'Seleciona ou cria uma nota',notesNew:'Nova nota',
    noteTitlePh:'Título da nota...',noteBodyPh:'Escreve aqui...',
    btnSaveNote:'Guardar nota',btnDelNote:'Apagar nota',
    archiveTitle:'Arquivo',
    settingsTitle:'Definições',sTheme:'Tema',sAccent:'Cor de destaque',sTimeout:'Auto-lock (minutos de inatividade)',sDark:'Escuro',sLight:'Claro',sClose:'Fechar',
    cpTitle:'Mudar a palavra-passe mestra',cpInfo:'Será gerado um novo <strong style="color:var(--accent-ink)">ciphervault.vault</strong>. Substitui o antigo na pen!',
    cpCur:'Palavra-passe atual',cpNew:'Nova palavra-passe',cpConf:'Confirmar nova',cpSave:'Mudar e guardar',
    cpErrWrong:'A palavra-passe atual está incorreta!',cpErrShort:'Mínimo 12 caracteres!',cpErrMatch:'As palavras-passe não coincidem!',cpErrSame:'A nova palavra-passe é igual à atual!',
    pwgenTitle:'Gerar palavra-passe',pwgenLen:'Comprimento: ',pwgenResult:'Palavra-passe gerada',pwgenUse:'Usar esta palavra-passe',
    pgUpper:'A-Z',pgLower:'a-z',pgNumbers:'0-9',pgSymbols:'!@#$',
    importTitle:'Importar contas',importConfirm:'Importar tudo',
    toastSaved:'Cofre guardado! ✓',toastLocked:'Bloqueado por inatividade.',toastPwChanged:'Palavra-passe alterada! ✓',
    toastAdded:'Conta adicionada!',toastUpdated:'Conta atualizada!',toastDeleted:'Conta apagada.',
    toastArchived:'Conta arquivada.',toastRestored:'Conta restaurada.',
    toastInstalled:'Aurora Vault instalado! ✓',toastNoteSaved:'Nota guardada! ✓',toastNoteDeleted:'Nota apagada.',
    confirmDelete:'Apagar esta conta?',confirmDeleteNote:'Apagar esta nota?',
    lockErr:'Palavra-passe errada.',lockErrFile:'Este ficheiro não é um cofre do Aurora Vault (.vault).',lockErrTooMany:'Palavra-passe errada.',
    
    lockMinChars:'Mínimo 4 caracteres!',newMinChars:'A palavra-passe mestra tem de ter pelo menos 12 caracteres (uma frase curta tua é o mais fácil de lembrar).',mpwWeak:'Essa palavra-passe é fácil de adivinhar (palavra comum, repetição ou sequência do teclado). Usa uma frase curta tua, por exemplo «gato-azul-come-pão».',lockFirstRequired:'Insere a palavra-passe primeiro!',
    sbCats:'Categorias',sbTags:'Etiquetas',tagAll:'Todas as etiquetas',
    userCopied:'Utilizador copiado!',pwCopied:'Palavra-passe copiada!',
    pwaTitle:'Instalar Aurora Vault',pwaSub:'Instala como app!',pwaInstall:'Instalar',pwaDismiss:'Agora não',
    toNever:'∞ Nunca',
    // CARDS
    tabCards:'Cartões',cardsTitle:'Cartões bancários',cardsAdd:'Adicionar cartão',
    cardModalNew:'Novo cartão',cardModalEdit:'Editar cartão',
    cardBank:'Banco / Emissor',cardBankPh:'ex: Santander, CGD, Visa...',
    cardHolder:'Nome no cartão',cardHolderPh:'ex: ANA SILVA',
    cardNumber:'Número do cartão',cardNumberPh:'**** **** **** 1234',
    cardExpiry:'Validade',cardType:'Tipo',
    cardTypeDebito:'Débito',cardTypeCredito:'Crédito',cardTypePrepago:'Pré-pago',cardTypeOutro:'Outro',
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
    sub:'Your personal vault',sub2:'Passwords · Documents · Notes · Cards',masterLabel:'Master password',hint:'Minimum 4 characters',
    openVault:'Open the vault',newVault:'✦ New vault',
    firstUseInfo:'<strong>First time?</strong> Tap <strong>Create vault</strong> and choose a password of your own.',
    howToTitle:'How to use Aurora Vault',
    howCards:[
      ['01','Create the vault','Tap <strong>New vault</strong> and choose your master password: the only one you need to remember.'],
      ['02','Store everything','Accounts, <strong>notes</strong>, cards and <strong>documents</strong> (PDF, images, Word), in one place.'],
      ['03','2FA codes','Scan the <strong>QR</strong> the site shows and the app gives you the 6-digit codes.'],
      ['04','Find it fast','The magnifying glass searches <strong>everything</strong>. The app warns you about weak passwords and what is about to expire.'],
      ['05','Make it yours','Pick the style, the colours and the <strong>categories</strong>. What you delete stays 30 days in the recycle bin.'],
      ['06','Lose nothing','The vault saves itself. In Settings you can connect <strong>Google Drive</strong> or keep a copy in a file: only you can open it.'],
    ],
    tbNew:'New account',tbImport:'Import CSV',tbSave:'Save file',tbPdf:'Export PDF',tbCsv:'Export CSV',tbChangePw:'Change pass',tbLock:'Lock',
    tabDash:'Home',tabVault:'Vault',tabNotes:'Notes',tabArchive:'Archive',
    allEntries:'All accounts',search:'Search everything...',
    sortFav:'Favourites first',sortName:'A to Z',sortDate:'Most recent',sortCat:'By category',
    catAll:'All',catEmail:'Email',catBanco:'Bank',catJogo:'Game',catSocial:'Social',catTrabalho:'Work',catOutro:'Other',
    dashTotal:'Total',dashWeak:'Weak',dashDups:'Repeated',dashOld:'Old',dashFavs:'Favourites',
    alertEmpty:'Your vault is empty.',alertEmptySub:'Tap “＋ Add” at the top to get started.',
    alertWeak:'weak password(s) detected.',alertCommon:'account(s) with very common passwords!',alertDups:'account(s) with repeated passwords.',alertOld:'password(s) not updated in over 6 months.',alertDupEntries:'duplicate entr(y/ies).',
    alertGood:'All good! Your vault is secure.',alertGoodSub:'Keep it up.',
    scoreLabels:['Critical','Weak','Fair','Good','Excellent'],
    modalNew:'New account',modalEdit:'Edit account',
    fName:'Name / Service',fNamePh:'e.g. Gmail',fIcon:'Icon',fIconBtn:'Choose',fCat:'Category',fUser:'Username / Email',fUserPh:'user@example.com',
    fPw:'Password',fPwPh:'password',fPwGen:'Generate',fUrl:'URL',fUrlPh:'https://example.com',
    fTags:'Tags',fAttach:'Attachment (image)',fNotes:'Notes',fNotesPh:'Additional info...',
    btnSave:'Save',btnCancel:'Cancel',
    pwVeryWeak:'Very weak',pwWeak:'Weak',pwMedium:'Medium',pwGood:'Good',pwStrong:'Strong',
    dupWarn:'This password is already used in another account!',
    cardUser:'Username',cardPw:'Password',cardUrl:'URL',cardNotes:'Notes',
    btnEdit:'Edit',btnDel:'Delete',btnArchive:'Archive',btnRestore:'Restore',btnGoSite:'Go to site',btnRead:'View',
    globalSearchResults:'Search results',globalSearchEmpty:'No results for',
    welcomeSteps:[
      {title:'Aurora Vault',text:'A vault of your own, for accounts, cards, documents and notes.'},
      {icon:'🔑',title:'Just one password',text:'It is the only one you need to remember. <strong>Nobody can recover it for you</strong>: keep it on paper, at home.'},
      {icon:'🔐',title:'It saves itself',text:'Everything stays encrypted on this device. In Settings you can connect Google Drive, to have the vault on your computer too.'},
    ],
    wBtnStart:'Get started',wBtnNext:'Next',wBtnPrev:'Back',wBtnSkip:'Skip',wBtnDone:'Let’s go',
    dragOverlay:'Drop to open the vault',
    pwHistory:'Password history',
    favAdd:'Add to favourites',favRemove:'Remove favourite',
    pwOld:'Old password (+6 months)',pwRecent:'✓ Recently updated',
    emptyState:'No accounts found',emptyArchive:'Archive is empty',
    notesTitle:'Notes',notesEmpty:'Select or create a note',notesNew:'New note',
    noteTitlePh:'Note title...',noteBodyPh:'Write here...',
    btnSaveNote:'Save note',btnDelNote:'Delete note',
    archiveTitle:'Archive',
    settingsTitle:'Settings',sTheme:'Theme',sAccent:'Accent colour',sTimeout:'Auto-lock (minutes of inactivity)',sDark:'Dark',sLight:'Light',sClose:'Close',
    cpTitle:'Change the master password',cpInfo:'A new <strong style="color:var(--accent-ink)">ciphervault.vault</strong> will be generated. Replace the old one on your drive!',
    cpCur:'Current password',cpNew:'New password',cpConf:'Confirm new',cpSave:'Change and save',
    cpErrWrong:'Current password is incorrect!',cpErrShort:'Minimum 12 characters!',cpErrMatch:'Passwords do not match!',cpErrSame:'New password is the same as current!',
    pwgenTitle:'Generate a password',pwgenLen:'Length: ',pwgenResult:'Generated password',pwgenUse:'Use this password',
    pgUpper:'A-Z',pgLower:'a-z',pgNumbers:'0-9',pgSymbols:'!@#$',
    importTitle:'Import accounts',importConfirm:'Import all',
    toastSaved:'Vault saved! ✓',toastLocked:'Locked due to inactivity.',toastPwChanged:'Password changed! ✓',
    toastAdded:'Account added!',toastUpdated:'Account updated!',toastDeleted:'Account deleted.',
    toastArchived:'Account archived.',toastRestored:'Account restored.',
    toastInstalled:'Aurora Vault installed! ✓',toastNoteSaved:'Note saved! ✓',toastNoteDeleted:'Note deleted.',
    confirmDelete:'Delete this account?',confirmDeleteNote:'Delete this note?',
    lockErr:'Wrong password.',lockErrFile:'This file isn’t an Aurora Vault vault (.vault).',lockErrTooMany:'Wrong password.',
    
    lockMinChars:'Minimum 4 characters!',newMinChars:'The master password must have at least 12 characters (a short sentence of your own is easiest to remember).',mpwWeak:'That password is easy to guess (common word, repetition or keyboard sequence). Use a short sentence of your own, e.g. “blue-cat-eats-bread”.',lockFirstRequired:'Enter your password first!',
    sbCats:'Categories',sbTags:'Tags',tagAll:'All tags',
    userCopied:'Username copied!',pwCopied:'Password copied!',
    pwaTitle:'Install Aurora Vault',pwaSub:'Install as an app!',pwaInstall:'Install',pwaDismiss:'Not now',
    toNever:'∞ Never',
    // CARDS
    tabCards:'Cards',cardsTitle:'Bank cards',cardsAdd:'Add card',
    cardModalNew:'New card',cardModalEdit:'Edit card',
    cardBank:'Bank / Issuer',cardBankPh:'e.g. Barclays, Visa...',
    cardHolder:'Name on card',cardHolderPh:'e.g. ANA SILVA',
    cardNumber:'Card number',cardNumberPh:'**** **** **** 1234',
    cardExpiry:'Expiry',cardType:'Type',
    cardTypeDebito:'Debit',cardTypeCredito:'Credit',cardTypePrepago:'Prepaid',cardTypeOutro:'Other',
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

