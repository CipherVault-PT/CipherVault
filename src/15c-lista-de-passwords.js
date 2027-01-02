/* ══ v9.72 — passwords fora do HTML dos botões · lista de passwords desenhada em lotes ══ */
function avEntry(id){return (typeof vault!=='undefined'?vault:[]).find(x=>x.id===id);}
function avCopyPw(id){const e=avEntry(id);if(e&&e.pw)copyText(e.pw,t('pwCopied'));}
function avGoSite(id){const e=avEntry(id);if(e&&e.url)goToSiteEntry(e.url,e.pw);}
function avReadTogglePw(id){const e=avEntry(id),el=document.getElementById('read-pw');if(!e||!el)return;
  const hide=()=>{el.textContent='••••••••••••';el.classList.add('masked');};
  if(el.classList.contains('masked'))avPwGate(()=>{el.classList.remove('masked');avPwReveal(el,e.pw,hide);});
  else{avPwForget(el);hide();}}
let _avChunk={tok:0,grid:null,arr:null,i:0};
// Os lotes seguintes só entram depois de o anterior estar pintado (um rAF + um temporizador = já passou um fotograma) e em tempo livre:
// antes, o 2.º lote entrava antes do 1.º fotograma — abrir o Cofre desenhava logo os cartões todos.
function avChunkLater(f){requestAnimationFrame(()=>setTimeout(()=>(window.requestIdleCallback?requestIdleCallback(f,{timeout:200}):f()),0));}
function avChunkRender(grid,head,arr){
  const tok=++_avChunk.tok,FIRST=innerWidth>1000?18:8,STEP=12; // 1.º lote = o que cabe no ecrã; depois, lotes pequenos (não travam o deslizar)
  _avChunk.grid=grid;_avChunk.arr=arr;_avChunk.i=Math.min(FIRST,arr.length);_avChunk.wait=null;
  grid.innerHTML=head+arr.slice(0,_avChunk.i).join('');
  const next=()=>{
    if(tok!==_avChunk.tok||_avChunk.i>=arr.length)return;
    // aba escondida (ex.: o Início depois de desbloquear): os lotes seguintes esperam até o Cofre ser aberto
    const tab=grid.closest('[id^="tab-"]');if(tab&&!tab.classList.contains('active')){_avChunk.wait=next;return;}
    grid.insertAdjacentHTML('beforeend',arr.slice(_avChunk.i,_avChunk.i+STEP).join(''));_avChunk.i+=STEP;
    if(_avChunk.i<arr.length)avChunkLater(next);
  };
  if(_avChunk.i<arr.length)avChunkLater(next);
}
function avChunkResume(){const f=_avChunk.wait;if(!f)return;_avChunk.wait=null;avChunkLater(f);} // depois de o Cofre aparecer
function avFlushChunks(){const c=_avChunk;c.wait=null;if(c.grid&&c.arr&&c.i<c.arr.length){c.grid.insertAdjacentHTML('beforeend',c.arr.slice(c.i).join(''));c.i=c.arr.length;}}


/* ── abas vazias: botão para começar (só aparece quando a aba não tem nada) ── */
function avEnhanceEmpty(forTab){
  const T=forTab||avCurTab;
  const k=AV_TAB_ADD[T],t=k&&avFind(k);
  const tab=document.getElementById('tab-'+T);if(!tab)return;
  tab.querySelectorAll('.av-empty-cta').forEach(b=>{const br=b.previousElementSibling;if(br&&br.tagName==='BR')br.remove();b.remove();});
  const en=avEn(),desk=avIsDesk();
  // Notas: a mensagem é o espaço «nenhuma nota aberta» — com notas, não precisa de dica nem de botão
  if(T==='notes'){
    const txt=document.getElementById('notes-empty-txt'),has=typeof notes!=='undefined'&&notes.some(n=>!n.archived);
    if(txt)txt.textContent=has?(en?'Select a note':'Seleciona uma nota'):(en?'No notes yet':'Ainda não tens notas');
    const ne=document.getElementById('notes-empty');if(ne){let hint=ne.querySelector('.av-empty-hint');if(has){if(hint)hint.remove();}else{if(!hint){hint=document.createElement('div');hint.className='av-empty-hint';ne.appendChild(hint);}hint.textContent=avHintText(t,en,desk);}}
    return;
  }
  if(!t)return;
  tab.querySelectorAll('.empty-state:not([data-filter]),.av-empty').forEach(es=>{
    if(/＋/.test(es.textContent.replace((es.querySelector('.av-empty-hint')||{}).textContent||'','')))return; // já aponta para o ＋
    let hint=es.querySelector('.av-empty-hint');
    if(!hint){hint=document.createElement('div');hint.className='av-empty-hint';es.appendChild(hint);}
    hint.textContent=avHintText(t,en,desk);
  });
}
function avHintText(t,en,desk){
  const lbl=t?avT(t.n):(en?'Add':'Adicionar');
  return desk?(en?'↗ Tap “＋ '+lbl+'” at the top to get started.':'↗ Toca em «＋ '+lbl+'», em cima, para começar.'):(en?'↘ Tap the ＋ at the bottom right to get started.':'↘ Toca no ＋ em baixo, à direita, para começar.');
}
(function(){
  avHook('tab','after',()=>{requestAnimationFrame(()=>{try{avEnhanceEmpty();}catch(e){}});});
  avHook('renderAll','after',()=>{requestAnimationFrame(()=>{try{avEnhanceEmpty();}catch(e){}});});
})();


