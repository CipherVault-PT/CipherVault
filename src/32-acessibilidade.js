/* ══ v13.12 — janelas acessíveis ══
   Todas as janelas (.modal-overlay e o modo de leitura) passam a ser diálogos para os leitores de ecrã
   (role="dialog", aria-modal, título), o foco entra quando abrem, fica lá dentro com Tab/Shift+Tab e volta ao
   botão que as abriu quando fecham. Antes, com o teclado, o foco saía da janela e perdia-se ao fechar. */
const AV_DLG={stack:[]};
const AV_DLG_SEL='.modal-overlay,#read-modal';
function avDlgBox(ov){return ov.querySelector(':scope>.modal,:scope>[role="dialog"],:scope>[role="alertdialog"]')||ov.firstElementChild||ov;}
function avDlgPrep(ov){
  const box=avDlgBox(ov);
  if(!box.hasAttribute('role'))box.setAttribute('role','dialog');
  box.setAttribute('aria-modal','true');
  if(!box.hasAttribute('aria-label')&&!box.hasAttribute('aria-labelledby')){
    const t=box.querySelector('.modal-title,h1,h2,h3,h4,.t2-lock-title,.read-title');
    if(t){if(!t.id)t.id='avdlg-'+(ov.id||'x')+'-t';box.setAttribute('aria-labelledby',t.id);}
  }
  if(!box.hasAttribute('tabindex'))box.tabIndex=-1;
  return box;
}
function avDlgVisible(e){return !!(e.offsetParent!==null||e.getClientRects().length)&&getComputedStyle(e).visibility!=='hidden';}
function avDlgFocusables(box){
  return [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(avDlgVisible);
}
function avDlgIsOpen(ov){return ov.classList.contains('open')&&getComputedStyle(ov).display!=='none';}
function avDlgOpened(ov){
  if(AV_DLG.stack.some(r=>r.ov===ov))return;
  const a=document.activeElement;
  AV_DLG.stack.push({ov,ret:(a&&a!==document.body&&!ov.contains(a))?a:null});
  const box=avDlgPrep(ov);
  // as janelas que já põem o foco num campo fazem-no aos ~100 ms; as outras recebem-no na própria janela
  setTimeout(()=>{if(!avDlgIsOpen(ov))return;const f=document.activeElement;
    if(f&&f!==document.body&&(ov.contains(f)||(f.closest&&f.closest('#av-ask,#av-auth,.modal-overlay.open,[role="dialog"],[role="alertdialog"]'))))return;   // já está numa janela (esta ou uma pergunta por cima)
    try{box.focus({preventScroll:true});}catch(e){}},180);
}
function avDlgClosed(ov){
  const i=AV_DLG.stack.findIndex(r=>r.ov===ov);if(i<0)return;
  const rec=AV_DLG.stack.splice(i,1)[0];
  const f=document.activeElement;
  if(f&&f!==document.body&&!ov.contains(f))return;               // o foco já foi para outro lado de propósito
  const r=rec.ret;if(r&&r.isConnected&&avDlgVisible(r))try{r.focus({preventScroll:true});}catch(e){}
  if(ov.contains(document.activeElement))document.activeElement.blur();   // a janela ainda está a sair: um Enter não volta a carregar no botão
}
function avDlgTopOpen(){
  for(let i=AV_DLG.stack.length-1;i>=0;i--){const r=AV_DLG.stack[i];if(r.ov.isConnected&&avDlgIsOpen(r.ov))return r.ov;}
  return null;
}
(function(){
  const seen=new WeakMap();
  const check=ov=>{const open=ov.classList.contains('open'),was=seen.get(ov)||false;if(open===was)return;seen.set(ov,open);
    if(open)avDlgOpened(ov);else avDlgClosed(ov);};
  new MutationObserver(ms=>{
    for(const m of ms){
      if(m.type==='attributes'){const t=m.target;if(t.matches&&t.matches(AV_DLG_SEL))check(t);}
      else m.addedNodes.forEach(n=>{if(n.nodeType===1&&n.matches&&n.matches(AV_DLG_SEL))check(n);});
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  document.querySelectorAll(AV_DLG_SEL).forEach(o=>seen.set(o,o.classList.contains('open')));
  // Tab e Shift+Tab ficam dentro da janela de cima (a pergunta e a confirmação de identidade tratam de si próprias)
  document.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    if(document.querySelector('#av-ask.open,#av-auth.open'))return;
    const ov=avDlgTopOpen();if(!ov)return;
    const box=avDlgBox(ov),list=avDlgFocusables(box);
    if(!list.length){e.preventDefault();try{box.focus();}catch(_){}return;}
    const first=list[0],last=list[list.length-1],a=document.activeElement;
    if(!box.contains(a)){e.preventDefault();(e.shiftKey?last:first).focus();return;}
    if(e.shiftKey&&(a===first||a===box)){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&a===last){e.preventDefault();first.focus();}
  },true);
})();
