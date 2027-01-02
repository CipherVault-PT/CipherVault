
/* ══ INTERIOR (v12.4) — Cofre em lista com folha de detalhes ══ */
const AVN={sheet:null,pwT:0,ret:null};
avAllow('avnOpen','avnClose','avnPw','avnDo');

// a v12.4 guardava aqui as contas usadas recentemente; já não são usadas
try{localStorage.removeItem('av_recent');}catch(e){}

function avnIcon(e){
  const userIcon=avEntryIcon(e);
  const brand=userIcon?null:(typeof getBrandIcon==='function'?getBrandIcon(e):null);
  const svc=userIcon?userIcon:(brand?`<span class="brand-logo">${brand}</span>`:null);
  return svc?`<span class="service-icon">${svc}</span>`:avMono(e.name);
}
function avnHost(u){try{return new URL(/^[a-z]+:\/\//i.test(u)?u:'https://'+u).hostname.replace(/^www\./,'');}catch(e){return String(u||'');}}

// ── Cofre: tocar numa conta abre a folha com os detalhes e as ações ──
document.addEventListener('click',e=>{
  const card=e.target.closest&&e.target.closest('#cards-grid .entry-card');
  if(!card||e.target.closest('button,a,input,select,textarea,label'))return;
  const id=card.dataset.arg||card.id.replace(/^card-/,'');
  if(id){e.preventDefault();avnOpen(id);}
});
// teclado: o nome de cada conta recebe foco e abre a folha com Enter ou espaço.
// (era a linha inteira, mas a linha tem lá dentro o botão de copiar — um botão dentro de outro os leitores de ecrã não alcançam)
avHook('renderCards','after',()=>{const en=currentLang==='en';document.querySelectorAll('#cards-grid .entry-card .card-name').forEach(n=>{n.tabIndex=0;n.setAttribute('role','button');n.setAttribute('aria-label',(en?'Open ':'Abrir ')+n.textContent.trim());});});
document.addEventListener('keydown',e=>{
  if((e.key!=='Enter'&&e.key!==' ')||!e.target.matches||!e.target.matches('#cards-grid .entry-card .card-name'))return;
  const card=e.target.closest('.entry-card');if(!card)return;
  e.preventDefault();avnOpen(card.dataset.arg||card.id.replace(/^card-/,''));
});
function avnBox(){
  let ov=document.getElementById('avn-sheet');
  if(!ov){ov=document.createElement('div');ov.id='avn-sheet';ov.className='modal-overlay avn-sheet-ov';ov.dataset.act='avnClose';ov.setAttribute('data-self','');document.body.appendChild(ov);}
  return ov;
}
function avnFld(k,v,btn){return `<div class="avn-f"><div><div class="avn-k">${k}</div><div class="avn-v">${v}</div></div>${btn||''}</div>`;}
function avnShow(ov,id){
  AVN.sheet=id;ov.classList.add('open');
  setTimeout(()=>{const d=ov.querySelector('.avn-sheet');if(d){d.tabIndex=-1;d.focus({preventScroll:true});}},60);
}
// um documento: a mesma folha do Cofre, com tudo o que se pode fazer com ele
function openDocPreview(id){
  const d=documents.find(x=>x.id===id);if(!d)return;
  if(!AVN.sheet)AVN.ret=document.activeElement;
  const en=currentLang==='en',ov=avnBox(),x=getExpiryStatus(d.expiry),f=d.file,i=esc(d.id),sz=f?formatFileSize(docFileBytes(f)):'';
  const act=(fn,l)=>`<button type="button" class="avn-a" data-act="avnDo" data-arg="${fn}" data-arg2="${i}">${l}</button>`;
  ov.innerHTML=`<div class="modal avn-sheet" role="dialog" aria-modal="true" aria-label="${esc(d.title)}">
    <div class="avn-grab" aria-hidden="true"></div>
    <div class="avn-sh-head"><span class="service-icon">${avIco(getDocAutoIcon(d))}</span><div class="avn-sh-t"><b>${esc(d.title)}</b><small>${getDocCatLabel(d.cat)}${d.folderId?' · '+esc(folderPathLabel(d.folderId)):''}</small></div>
      <button type="button" class="avn-x" data-act="avnClose" aria-label="${en?'Close':'Fechar'}">✕</button></div>
    ${d.desc?avnFld(en?'Description':'Descrição',`<span class="avn-notes">${esc(d.desc)}</span>`):''}
    ${d.date?avnFld(en?'Date':'Data',esc(avDateTxt(d.date))):''}
    ${d.expiry?avnFld(en?'Expiry':'Validade',esc(avDateTxt(d.expiry)),x&&x.cls!=='ok'?`<span class="doc-expiry-badge ${x.cls}">${x.label}</span>`:''):''}
    ${avnFld(en?'File':'Ficheiro',f?esc(f.name)+(sz?` <small class="avn-cd">${sz}</small>`:''):`<span class="avn-notes">${en?'No file attached':'Sem ficheiro anexado'}</span>`)}
    ${f?`<button type="button" class="btn btn-gold avn-main" data-act="avnDo" data-arg="previewDoc" data-arg2="${i}">${en?'Open document':'Abrir documento'}</button>`:''}
    <div class="avn-acts">${f?act('downloadDoc',en?'Download':'Transferir'):''}${act('openDocModal',en?'Edit':'Editar')}</div>
    <div class="avn-acts">${act('openMoveModal',en?'Move':'Mover')}${d.archived?act('restoreDoc',t('btnRestore')):act('archiveDoc',en?'Archive':'Arquivar')}${d.folderId&&!d.archived&&!(avCurTab==='docs'&&currentFolderId===d.folderId)?act('docFolder',en?'Open folder':'Abrir pasta'):''}</div>
    <button type="button" class="avn-a avn-del" data-hold data-act="avnDo" data-arg="deleteDoc" data-arg2="${i}"><span aria-live="polite">${en?'Delete':'Apagar'}</span></button>
  </div>`;
  avnShow(ov,id);
}
function docFolder(id){const d=documents.find(x=>x.id===id);if(d){switchTab('docs');docPick('all');goToFolder(avFolderOf(d.folderId,docFolders));}}
function avnOpen(id){
  const x=typeof avEntry==='function'?avEntry(id):null;if(!x)return;
  if(!AVN.sheet)AVN.ret=document.activeElement;
  const en=currentLang==='en',ov=avnBox();
  const ic=s=>`<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const COPY=ic('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),EYE=ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
  const act=(fn,label)=>`<button type="button" class="avn-a" data-act="avnDo" data-arg="${fn}" data-arg2="${esc(x.id)}">${label}</button>`;
  const weak=x.pw&&getPwScore(x.pw)<2;
  // a estrela enche-se como um copo ao marcar, e esvazia ao tirar
  const S='M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1L3.2 9.6l6.1-.8z',star=`<svg class="fx-star${x.fav?' on':''}${AVN.fav===id?' go':''}" viewBox="0 0 24 24" aria-hidden="true"><clipPath id="fx-st"><path d="${S}"/></clipPath><g clip-path="url(#fx-st)"><path class="fx-w b" d="M-24 3q6-3.4 12 0t12 0 12 0 12 0 12 0V34H-24z"/><path class="fx-w" d="M-24 3q6-3.4 12 0t12 0 12 0 12 0 12 0V34H-24z"/></g><path class="fx-o" d="${S}"/></svg>`;
  AVN.fav=null;
  ov.innerHTML=`<div class="modal avn-sheet" role="dialog" aria-modal="true" aria-label="${esc(x.name)}">
    <div class="avn-grab" aria-hidden="true"></div>
    <div class="avn-sh-head">${avnIcon(x)}<div class="avn-sh-t"><b>${esc(x.name)}</b>${x.url?`<small>${esc(avnHost(x.url))}</small>`:''}</div>
      <button type="button" class="avn-x" data-act="avnClose" aria-label="${en?'Close':'Fechar'}">✕</button></div>
    ${x.user?avnFld(t('cardUser'),esc(x.user),`<button type="button" class="avn-ib" data-act="copyText" data-arg="${esc(x.user)}" aria-label="${en?'Copy user':'Copiar utilizador'}">${COPY}</button>`):''}
    ${x.pw?avnFld(t('cardPw')+(weak?` <span class="avn-weak">${en?'weak':'fraca'}</span>`:''),`<span id="avn-pw" class="avn-mask">••••••••••</span><small id="avn-pw-cd" class="avn-cd" aria-live="polite"></small>`,`<button type="button" class="avn-ib" data-act="avnPw" data-arg="${esc(x.id)}" aria-label="${en?'Show password':'Mostrar palavra-passe'}">${EYE}</button>`):''}
    ${x.notes?avnFld(t('cardNotes'),`<span class="avn-notes">${esc(x.notes)}</span>`):''}
    ${x.pw?`<button type="button" class="btn btn-gold avn-main" data-act="avCopyPw" data-arg="${esc(x.id)}">${en?'Copy password':'Copiar palavra-passe'}</button>`:''}
    <div class="avn-acts">${x.url?act('avGoSite',en?'Open site':'Abrir site'):''}${act('openReadMode',en?'View':'Ver')}${act('editEntry',en?'Edit':'Editar')}</div>
    <div class="avn-acts avn-acts2">${act('toggleFav',star+(en?'Favourite':'Favorito')).replace('<button ','<button aria-pressed="'+!!x.fav+'" ')}${act('openMoveModal',en?'Move':'Mover')}${act('archiveEntry',en?'Archive':'Arquivar')}</div>
    <button type="button" class="avn-a avn-del" data-hold data-act="avnDo" data-arg="deleteEntry" data-arg2="${esc(x.id)}"><span aria-live="polite">${en?'Delete':'Apagar'}</span></button>
  </div>`;
  if(ov.classList.contains('open'))ov.firstElementChild.classList.add('no-in');   // só mudou um dado (favorito): não volta a entrar
  avnShow(ov,id);
}
function avnClose(){
  const ov=document.getElementById('avn-sheet');if(!ov||!ov.classList.contains('open'))return;
  ov.classList.remove('open');avEmpty(ov);AVN.sheet=null;clearInterval(AVN.pwT);
  // o foco volta à linha ou ao botão que abriu a folha
  const r=AVN.ret;AVN.ret=null;if(r&&r.isConnected&&r!==document.body)try{r.focus({preventScroll:true});}catch(e){}
}
// mostrar a palavra-passe: confirma que és tu; esconde-se sozinha em 30 s, com contagem (como o cartão)
function avnPw(id){
  const x=avEntry(id),el=document.getElementById('avn-pw');if(!x||!el)return;
  clearInterval(AVN.pwT);
  const cd=document.getElementById('avn-pw-cd');
  const hide=()=>{clearInterval(AVN.pwT);const e2=document.getElementById('avn-pw');if(e2){e2.textContent='••••••••••';e2.classList.add('avn-mask');}const c2=document.getElementById('avn-pw-cd');if(c2)c2.textContent='';};
  if(!el.classList.contains('avn-mask')){avPwForget(el);hide();return;}
  avPwGate(()=>{
    if(!el.isConnected)return;
    el.classList.remove('avn-mask');avPwReveal(el,x.pw,hide);
    let left=AV_PWV.secs;const en=currentLang==='en',tick=()=>{if(cd)cd.textContent=en?'Hides in '+left+' s':'Esconde-se em '+left+' s';left--;};
    tick();AVN.pwT=setInterval(()=>{if(left<0){clearInterval(AVN.pwT);return;}tick();},1000);
  });
}
// ações da folha: fecha-a e faz a mesma ação que o cartão faria
const AVN_ACTS=new Set(['avGoSite','openReadMode','editEntry','toggleFav','openMoveModal','archiveEntry','deleteEntry','previewDoc','downloadDoc','openDocModal','archiveDoc','restoreDoc','deleteDoc','docFolder']);
function avnDo(fn,id){
  if(!AVN_ACTS.has(fn))return;
  if(fn==='toggleFav'){AVN.fav=id;const f=avFn(fn);if(f)f(id);return avnOpen(id);}
  avnClose();const f=avFn(fn);if(!f)return;
  setTimeout(()=>fn==='openMoveModal'?f(id,avEntry(id)?'vault':'doc'):f(id),30);
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')avnClose();});
avHook('lock','before',()=>avnClose());
avHook('tab','before',()=>avnClose());
