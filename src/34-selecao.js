/* ══ v13.14 — selecionar várias contas no Cofre ══
   «Selecionar» na barra do Cofre: tocar numa conta marca-a em vez de a abrir; em baixo aparece a barra com
   Mover, Arquivar e Apagar (com «Desfazer»). Esc, «voltar», bloquear ou mudar de aba terminam a seleção. */
const AV_SEL={on:false,ids:new Set(),moving:null};
function selIdOf(card){return card&&card.id?card.id.replace(/^card-/,''):null;}
function selPaint(){
  document.querySelectorAll('#cards-grid .entry-card').forEach(c=>{const on=AV_SEL.ids.has(selIdOf(c));c.classList.toggle('sel',on);if(AV_SEL.on)c.setAttribute('aria-selected',String(on));else c.removeAttribute('aria-selected');});
  const bar=document.getElementById('av-selbar');if(!bar)return;
  const en=currentLang==='en',n=AV_SEL.ids.size;
  bar.querySelector('.selbar-n').textContent=n?(en?n+' selected':(n===1?'1 selecionada':n+' selecionadas')):(en?'Tap the accounts you want to move, archive or delete':'Toca nas contas que queres mover, arquivar ou apagar');
  bar.querySelectorAll('[data-need]').forEach(b=>b.disabled=!n);
}
function selToggleMode(){return avHooked('selToggleMode',selToggleModeCore,this,arguments);}
function selToggleModeCore(on){
  AV_SEL.on=typeof on==='boolean'?on:!AV_SEL.on;AV_SEL.ids.clear();
  document.body.classList.toggle('av-sel',AV_SEL.on);
  const en=currentLang==='en';
  let bar=document.getElementById('av-selbar');
  if(AV_SEL.on&&!bar){
    bar=document.createElement('div');bar.id='av-selbar';bar.setAttribute('role','toolbar');
    bar.innerHTML='<span class="selbar-n" aria-live="polite"></span><button type="button" data-act="selMove" data-need>'+(en?'Move':'Mover')+'</button><button type="button" data-act="selArchive" data-need>'+(en?'Archive':'Arquivar')+'</button><button type="button" class="selbar-del" data-hold data-act="selDelete" data-need>'+(en?'Delete':'Apagar')+'</button><button type="button" class="selbar-x" data-act="selToggleMode" aria-label="'+(en?'Done':'Concluir')+'">✕</button>';
    document.body.appendChild(bar);
  }
  if(bar)bar.classList.toggle('show',AV_SEL.on);
  const b=document.getElementById('vault-select-btn');if(b){b.classList.toggle('on',AV_SEL.on);b.setAttribute('aria-pressed',String(AV_SEL.on));}
  selLabel();selPaint();
}
function selLabel(){
  const en=currentLang==='en',b=document.getElementById('vault-select-btn'),tx=document.getElementById('vault-select-txt');
  if(tx)tx.textContent=AV_SEL.on?(en?'Cancel':'Cancelar'):(en?'Select':'Selecionar');
  const v=AV_SEL.on?(en?'Cancel the selection':'Cancelar a seleção'):(en?'Select several accounts to move, archive or delete':'Selecionar várias contas para mover, arquivar ou apagar');
  if(b){b.title=v;b.setAttribute('aria-label',v);}
}
function selChosen(){return vault.filter(v=>AV_SEL.ids.has(v.id));}
function selDelete(){
  const L=selChosen();if(!L.length)return;const en=currentLang==='en',recs=[];
  L.forEach(e=>{logActivity('delete',e.name,'🗑️');const r={type:'vault',data:e,deletedAt:Date.now()};trash.unshift(r);recs.push(r);});
  const ids=new Set(L.map(e=>e.id));vault=vault.filter(v=>!ids.has(v.id));
  selToggleMode(false);avShift(renderAll);markUnsaved();
  avUndoSnack(en?L.length+' moved to the recycle bin':(L.length===1?'1 conta movida':L.length+' contas movidas')+' para a reciclagem',()=>{
    recs.slice().reverse().forEach(r=>{const i=trash.indexOf(r);if(i>=0){trash.splice(i,1);vault.push(r.data);}});avShift(renderAll);markUnsaved();});
}
function selArchive(){
  const L=selChosen();if(!L.length)return;const en=currentLang==='en';
  L.forEach(e=>{e.archived=true;logActivity('archive',e.name,'📦');});
  selToggleMode(false);avShift(renderAll);markUnsaved();
  avUndoSnack(en?L.length+' archived':(L.length===1?'1 conta arquivada':L.length+' contas arquivadas'),()=>{L.forEach(e=>{delete e.archived;});avShift(renderAll);markUnsaved();});
}
function selMove(){
  const L=selChosen();if(!L.length)return;
  AV_SEL.moving=L.map(e=>e.id);openMoveModal(L[0].id,'vault');
  const en=currentLang==='en',nm=document.getElementById('move-doc-name');
  if(nm&&L.length>1)nm.textContent=en?L.length+' accounts':L.length+' contas';
  document.querySelectorAll('#move-list .move-opt[disabled]').forEach(b=>{b.disabled=false;b.dataset.act='confirmMoveDoc';});
}
avAllow('selToggleMode','selDelete','selArchive','selMove');
// mover várias contas de uma vez: trata ela a escolha da pasta (o original move um documento)
avHook('confirmMoveDoc','before',ctx=>{
  if(!AV_SEL.moving)return;
  ctx.skip=true;const folderId=ctx.args[0];
  const ids=new Set(AV_SEL.moving);AV_SEL.moving=null;
  vault.forEach(v=>{if(ids.has(v.id))v.folderId=folderId||null;});
  closeMoveModal();selToggleMode(false);rerenderScope('vault');markUnsaved();
  toast((currentLang==='en'?'Moved to ':'Movidas para ')+scopePathLabel(folderId||null,'vault')+' ✓');});
avHook('closeMoveModal','before',()=>{AV_SEL.moving=null;});
(function(){
  // em modo de seleção, tocar numa conta marca-a (antes de qualquer outro botão da linha reagir)
  document.addEventListener('click',e=>{
    if(!AV_SEL.on)return;const card=e.target.closest&&e.target.closest('#cards-grid .entry-card');if(!card)return;
    e.preventDefault();e.stopImmediatePropagation();
    const id=selIdOf(card);if(!id)return;if(AV_SEL.ids.has(id))AV_SEL.ids.delete(id);else AV_SEL.ids.add(id);selPaint();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&AV_SEL.on&&!document.querySelector('.modal-overlay.open,#av-ask.open')){e.stopImmediatePropagation();selToggleMode(false);}},true);
  const g=document.getElementById('cards-grid');if(g)new MutationObserver(()=>{if(AV_SEL.on)selPaint();}).observe(g,{childList:true});
  avHook('tab','before',()=>{if(AV_SEL.on)selToggleMode(false);});
  avHook('lock','before',()=>{if(AV_SEL.on)selToggleMode(false);});
})();

// v13.15: último ficheiro — a partir daqui todas as partes da app estão carregadas (ver renderBankCards/aurAlertsRender)
window.AV_LOADED=true;
