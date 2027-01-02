/* ══ v13.36 — DEFINIÇÕES: uma lista, e cada linha abre só o seu assunto ══
   Antes a roda dentada abria um menu com outra roda lá dentro, e cinco separadores com vários assuntos em cada um.
   Cada secção do index.html tem um data-sec; uma página é um conjunto de secções. */
const SET_PG={
  entrar:{s:['entrar','bloqueio'],ic:'cadeado',t:['Entrar e bloquear','Unlock and lock'],d:setDEntrar},
  mestra:{ic:'chave',t:['Palavra-passe mestra','Master password'],go:()=>openChangePwModal()},
  fugas:{s:['fugas'],ic:'escudo',t:['Fugas de palavras-passe','Password breaches'],d:()=>leakAutoOn()?['Verifica uma vez por mês','Checks once a month']:['Verificação mensal desligada','Monthly check off']},
  copias:{s:['drive','copias','gravar'],ic:'nuvem',t:['Google Drive e cópias','Google Drive and backups'],d:setDCopias},
  preencher:{s:['preencher'],ic:'nota',t:['Preenchimento automático','Autofill'],app:true,d:()=>avAfOn()?['Ligado','On']:['Desligado','Off']},
  avisos:{s:['avisos'],ic:'relogio',t:['Avisos de validades','Expiry reminders'],d:()=>notifsOn?['Ligados','On']:['Desligados','Off']},
  ficheiros:{s:['csv'],ic:'repete',t:['Importar e exportar','Import and export'],d:()=>['CSV, PDF e partilhar contas','CSV, PDF and sharing accounts']},
  wifi:{ic:'wifi',t:['Partilhar Wi-Fi','Share Wi-Fi'],go:()=>openWifiManager()},
  heranca:{s:['heranca'],ic:'certificado',t:['Herança digital','Digital legacy']},
  aspeto:{s:['aspeto','idioma'],ic:'paleta',t:['Aspeto e idioma','Appearance and language'],d:()=>{const o=avSkin()==='onix',c=currentTheme==='light';return[(o?'Ónix & Ouro':'Nórdico')+' · '+(c?'Claro':'Escuro')+' · Português',(o?'Ónix & Ouro':'Nordic')+' · '+(c?'Light':'Dark')+' · English'];}},
  nome:{s:['nome'],ic:'pessoa',t:['O teu nome','Your name'],d:()=>[vaultName||'Por escrever',vaultName||'Not set']},
  aurora:{s:['sugestoes','ia'],ic:'brilho',t:['Aurora','Aurora'],d:()=>avNudgesOn()?['Sugestões ligadas','Suggestions on']:['Sugestões desligadas','Suggestions off']},
  sobre:{s:['ajuda','legal'],ic:'ideia',t:['Ajuda e sobre','Help and about'],d:()=>['Visita guiada · versão '+APP_VERSION,'Guided tour · version '+APP_VERSION]}
};
const SET_GRP=[[['Segurança','Security'],['entrar','mestra','fugas']],[['O teu cofre','Your vault'],['copias','preencher','avisos','ficheiros','wifi','heranca']],[['A app','The app'],['aspeto','nome','aurora','sobre']]];
const SETN={page:'',list:false,run:0};   // page: página aberta; list: veio da lista (o «voltar» regressa a ela)
async function setDEntrar(){
  let pin=null,bio=null;try{pin=await getPinRec();bio=await idbGet('qu_bio');}catch(e){}
  const q=avBgLockSecs(),f=q<0?['não bloqueia ao sair','doesn’t lock when you leave']:q===0?['bloqueia logo','locks at once']:q<60?['bloqueia ao fim de '+q+' s','locks after '+q+' s']:['bloqueia ao fim de '+q/60+' min','locks after '+q/60+' min'];
  const m=bio?['Impressão digital','Fingerprint']:pin?['PIN','PIN']:['Só a palavra-passe','Password only'];
  return[m[0]+' · '+f[0],m[1]+' · '+f[1]];
}
function setDCopias(){
  if(driveOn())return avBkGet('av_bk_pend')?['Por enviar para o Drive','Waiting to go to Drive']:['Drive em dia','Drive up to date'];
  const l=avBkGet('av_off_copy'),n=l?Math.floor((Date.now()-l)/864e5):0;
  return l?['Última cópia '+avRelDays(-n,false),'Last copy '+avRelDays(-n,true)]:['Ainda não tens cópia fora daqui','No copy outside this device yet'];
}
// a lista desenha-se já; o que precisa de ir ver ao armazenamento (PIN, impressão digital) chega a seguir, sem mexer nas linhas
function setList(){
  const box=document.getElementById('s-list'),en=currentLang==='en'?1:0,run=++SETN.run;if(!box)return;
  box.innerHTML=SET_GRP.map(([g,ks])=>'<section aria-label="'+g[en]+'"><h3 class="s-gt">'+g[en]+'</h3><div class="hm-l">'+ks.filter(k=>!SET_PG[k].app||avIsApp()).map(k=>{const p=SET_PG[k];
    return '<button type="button" class="hm-r" data-act="setOpen" data-arg="'+k+'">'+avIco(p.ic)+'<span><b>'+p.t[en]+'</b>'+(p.d?'<small id="s-d-'+k+'">&nbsp;</small>':'')+'</span><i aria-hidden="true">›</i></button>';}).join('')+'</div></section>').join('');
  Object.entries(SET_PG).forEach(([k,p])=>{if(!p.d)return;const put=v=>{const e=document.getElementById('s-d-'+k);if(e&&run===SETN.run)e.textContent=v[en];};
    try{const r=p.d();if(r&&r.then)r.then(put).catch(()=>{});else put(r);}catch(e){}});
}
// textos fixos destas páginas: curtos à vista, a explicação inteira em «Como funciona»
const SET_TX=[
  ['s-lang-lbl','Idioma','Language'],
  ['s-quick-title','Entrar sem a palavra-passe','Get in without the password'],['s-quick-more','Como funciona','How it works'],
  ['s-timeout-title','Bloquear sozinho','Lock by itself'],
  ['s-notif-title','Avisos de validades','Expiry reminders'],['s-notif-btn-txt','Avisar antes do prazo','Remind me in time'],['s-notif-desc','Documentos, cartões e subscrições: 30, 7 e 2 dias antes, e no próprio dia.','Documents, cards and subscriptions: 30, 7 and 2 days ahead, and on the day itself.'],
  ['s-leak-now-t','Ver a segurança do cofre','See vault security'],['s-leak-now-d','O que falta tratar, e verificar as fugas agora.','What’s left to fix, and check for breaches now.'],['s-leak-more','Como funciona','How it works'],
  ['s-heranca-btn-txt','Folha para a família','Sheet for your family'],['s-heranca-desc','Um PDF para guardar: como chegar às tuas contas, se te acontecer alguma coisa.','A PDF to keep safe: how to reach your accounts if something happens to you.'],
  ['s-pen-btn-txt','Descarregar a app para uma pen','Download the app for a USB stick'],['s-pen-desc','A app e uma cópia encriptada do cofre, que abre num computador sem internet.','The app and an encrypted copy of the vault, which opens on a computer with no internet.'],
  ['s-drive-title','Google Drive','Google Drive'],['s-drive-sw-lbl','Sincronizar','Sync'],['s-drive-more','Como funciona','How it works'],
  ['drive-now-t','Sincronizar agora','Sync now'],['drive-upload-t','Enviar o cofre atual para o Drive','Send the current vault to Drive'],
  ['drive-link-t','Já tenho o cofre no Drive','The vault is already on Drive'],['drive-link-d','Usa o ficheiro que lá está, em vez de criar outro.','Uses the file that’s there instead of creating another.'],
  ['drive-hist-t','Versões anteriores','Earlier versions'],['drive-hist-d','Voltar a uma versão guardada no Drive.','Go back to a version kept on Drive.'],
  ['drive-forget-t','Desligar e esquecer','Disconnect and forget'],['drive-forget-d','Este dispositivo deixa de conhecer o Drive. O ficheiro fica lá.','This device stops knowing your Drive. The file stays there.'],
  ['s-ja-t','Exportar cópia do cofre','Export a copy of the vault'],['s-ja-desc','Um ficheiro encriptado. Guarda-o fora deste dispositivo.','An encrypted file. Keep it outside this device.'],
  ['s-csv-import-d','Contas vindas do browser ou de outro gestor.','Accounts from a browser or another manager.'],['s-csv-export-d','Sem encriptação: apaga o ficheiro depois de o usares.','Not encrypted: delete the file once you’ve used it.'],['s-pdf-export-d','As contas em papel. Também sem encriptação.','Your accounts on paper. Not encrypted either.'],
  ['s-help-title','Visita guiada','Guided tour'],['s-help-desc','Um minuto para ver onde está cada coisa.','One minute to see where everything is.'],
  ['s-legal-title','Privacidade','Privacy'],['s-legal-desc','O que a app guarda, onde fica e o que sai do teu dispositivo.','What the app stores, where it stays and what leaves your device.'],
  ['s-vaultinfo-title','O cofre em números','The vault in numbers'],['s-af-more-t','Não aparece numa app?','Not showing in an app?']
];
function setShow(k){
  const en=currentLang==='en'?1:0,p=SET_PG[k],m=document.querySelector('#settings-overlay .modal');SETN.page=p?k:'';
  document.querySelectorAll('#settings-overlay [data-sec]').forEach(e=>{const i=p&&p.s?p.s.indexOf(e.dataset.sec):-1;e.classList.toggle('on',i>=0);e.style.order=i>0?i:'';});
  const one=p&&p.s&&p.s.length===1;m.classList.toggle('s-one',!!one);   // uma secção só: o título da página já diz tudo
  document.getElementById('s-list').hidden=!!p;
  const b=document.getElementById('s-back');b.hidden=!p;b.setAttribute('aria-label',en?'Back to Settings':'Voltar às Definições');
  document.getElementById('settings-title').textContent=p?p.t[en]:t('settingsTitle');
  ['pt','en'].forEach(l=>{const x=document.getElementById('s-lang-'+l),on=(l==='en')===!!en;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);});
  SET_TX.forEach(([id,...v])=>{const e=document.getElementById(id);if(e)e.textContent=v[en];});
}
// abrir um assunto: nomes antigos (Aurora, avisos, atalhos) levam ao sítio novo
const SET_OLD={geral:'',seguranca:'entrar',dados:'copias'};
function switchSettingsTab(){return avHooked('switchSettingsTab',switchSettingsTabCore,this,arguments);}
function switchSettingsTabCore(k){
  k=Object.hasOwn(SET_OLD,k)?SET_OLD[k]:k;
  if(k&&!Object.hasOwn(SET_PG,k))k='';
  if(!k)setList();
  setShow(k);
  const m=document.querySelector('#settings-overlay .modal');if(m)m.scrollTop=0;
}
function setOpen(k){
  if(!Object.hasOwn(SET_PG,k))return;
  if(SET_PG[k].go)return SET_PG[k].go();
  SETN.list=true;SETN.top=document.querySelector('#settings-overlay .modal').scrollTop;switchSettingsTab(k);
  document.getElementById('s-back').focus({preventScroll:true});
}
function setHome(){
  const k=SETN.page;SETN.list=false;switchSettingsTab('');
  const m=document.querySelector('#settings-overlay .modal'),b=document.querySelector('#s-list [data-arg="'+k+'"]');m.scrollTop=SETN.top||0;if(b)b.focus({preventScroll:true});
}
// «voltar» do telemóvel: primeiro a lista, depois fecha
function setBack(){const o=document.getElementById('settings-overlay');if(!o.classList.contains('open')||!SETN.page||!SETN.list)return false;setHome();return true;}
function setExport(){return avExportVault();}
function setSafe(){closeSettings();openHealthCheck();}
function openSettings(){return avHooked('openSettings',openSettingsCore,this,arguments);}
function openSettingsCore(){
  SETN.list=false;SETN.top=0;
  try{setTimeout(()=>renderDriveSettings(),60);}catch(e){}
  applySettingsLang();
  switchSettingsTab('');
  const ni=document.getElementById('s-name-input');if(ni)ni.value=vaultName||'';
  renderQuickSettings();renderSnapshotSettings();renderExportSettings();renderVaultInfo();renderCatManager();
  document.getElementById('settings-overlay').classList.add('open');
}
// o que se muda numa página (ou o idioma) fica logo escrito na lista
avHook('setLang','after',()=>{if(document.getElementById('settings-overlay').classList.contains('open')){applySettingsLang();setList();setShow(SETN.page);}});
avAllow('setOpen','setHome','setExport','setSafe','setPinSwitch','driveSyncNow');
