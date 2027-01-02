
/* ══ v10.23 — ações dos cartões numa só linha: a principal com texto, as outras só com ícone ══ */
const AVX={raf:0};
const AVX_EXTRA=/^(toggleReviewed$|openMoveModal$|archive|delete|remove|move)/i;
const AVX_EMOJI=/^\s*([\p{Extended_Pictographic}️‍⃣]+)/u;
function avxPrep(b){
  const svg=b.querySelector('svg'),txt=b.textContent||'',em=txt.match(AVX_EMOJI);
  const lbl=txt.replace(AVX_EMOJI,'').trim();
  if(!lbl)return false;
  const ic=document.createElement('span');ic.className='cbx-i';
  if(svg){svg.removeAttribute('width');svg.removeAttribute('height');ic.appendChild(svg);}else if(em)ic.textContent=em[1];
  const l=document.createElement('span');l.className='cbx-l';l.textContent=lbl;
  b.textContent='';if(ic.childNodes.length)b.appendChild(ic);b.appendChild(l);
  if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',lbl);
  if(/delete|remove/i.test(b.dataset.act||''))b.classList.add('danger');
  return !!ic.childNodes.length;
}
function avxEnhance(box){
  box.dataset.avx='1';
  const bs=[...box.children].filter(e=>e.matches('button.card-btn')&&e.style.display!=='none');
  if(bs.length<2)return;
  const icon=new Map(bs.map(b=>[b,avxPrep(b)]));
  const main=bs.find(b=>!AVX_EXTRA.test(b.dataset.act||''))||bs[0];
  const rest=bs.filter(b=>b!==main);
  box.classList.add('cbx');box.prepend(main);main.classList.add('cbx-main');
  rest.forEach(b=>{if(icon.get(b)){b.classList.add('cbx-ico');if(!b.title)b.title=b.getAttribute('aria-label');}box.appendChild(b);});
}
function avxScan(){
  AVX.raf=0;
  if(AVX.q){const q=AVX.q;AVX.q=null;q.forEach(b=>{if(b.isConnected&&!b.dataset.avx)avxEnhance(b);});}
  else document.querySelectorAll('.card-actions:not([data-avx])').forEach(avxEnhance); // 1.ª vez: a página toda
}
(function(){
  if(typeof document==='undefined')return;
  const go=()=>{if(!AVX.raf)AVX.raf=requestAnimationFrame(avxScan);};
  // só quando entram cartões novos (antes revia a página inteira a cada mudança — até a cada letra que a Aurora escreve)
  // junta só os cartões que entraram (antes procurava-se na página inteira a cada lote)
  const add=n=>{if(n.nodeType!==1)return;const q=AVX.q||(AVX.q=new Set());if(n.matches('.card-actions'))q.add(n);n.querySelectorAll('.card-actions:not([data-avx])').forEach(b=>q.add(b));};
  new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)add(n);if(AVX.q&&AVX.q.size)go();else AVX.q=null;}).observe(document.documentElement,{childList:true,subtree:true});go();
})();

/* ══ v10.27 — categorias do cofre: geridas a partir do próprio Cofre, com ícone escolhido num toque ══ */
function openCatManager(){
  const en=avEn(),s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;};
  s('s-cats-title',en?'Categories':'Categorias');
  s('cats-intro',en?'Create your own categories to organise the vault. Pick an icon, a name and a colour.':'Cria as tuas categorias para organizar o cofre. Escolhe um ícone, um nome e uma cor.');
  s('cats-close-btn',en?'Close':'Fechar');
  pickCatIcon(document.getElementById('catmgr-icon')?.value||'📁');
  renderCatManager();
  document.getElementById('cats-overlay').classList.add('open');
  setTimeout(()=>{const n=document.getElementById('catmgr-name');if(n&&!('ontouchstart' in window))n.focus();},80);
}
function closeCatManager(){document.getElementById('cats-overlay').classList.remove('open');}
function pickCatIcon(icon){
  const inp=document.getElementById('catmgr-icon');if(inp)inp.value=icon||'📁';
  document.querySelectorAll('#catmgr-icons .catmgr-ic').forEach(b=>{const on=b.dataset.arg===inp.value;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false');b.setAttribute('aria-label',avIcoLbl(b.dataset.arg));});
}

/* ══ v10.27 — definições mais simples ══ */
function avSetAutosave(on){if(autoSaveOn()!==!!on)avToggleAutosave();else avRenderSettings();}
// Google Drive: só aparecem os botões que fazem sentido no estado atual
function avDriveTidy(){
  const cid=(dCfg('cid')||'').trim(),fid=dCfg('fid'),official=typeof avBuiltinOk==='function'&&avBuiltinOk();
  const show=(id,on)=>{const e=document.getElementById(id);if(e)e.style.display=on?'':'none';};
  const guide=document.querySelector('#drive-adv .dq-guide');
  const adv=!official||!!(guide&&guide.open)||(!!cid&&cid!==(typeof AV_BUILTIN_CID!=='undefined'?AV_BUILTIN_CID:''));
  ['s-drive-cid-lbl','drive-cid','drive-save-cid-btn'].forEach(id=>show(id,adv));
  show('drive-upload-btn',!fid&&!!cid&&!(official&&cid===AV_BUILTIN_CID&&document.getElementById('dq-go')));
  show('drive-link-btn',!fid);
  show('drive-toggle-btn',!!fid);
  show('drive-hist-btn',!!fid);
  show('drive-forget-btn',!!(fid||(cid&&!avIsApp())));   // na app Android a credencial vem preenchida: «Esquecer» só depois de ligar
  if(guide&&!guide._avx){guide._avx=1;guide.addEventListener('toggle',avDriveTidy);}
}
(function(){
  avHook('avDriveQuickRender','after',()=>avDriveTidy());
  avHook('renderDriveSettings','after',()=>avDriveTidy());
  avHook('avRenderSettings','after',()=>{
    try{const en=avEn(),on=autoSaveOn(),a=document.getElementById('s-autosave-on'),b=document.getElementById('s-autosave-off');
      if(a){a.textContent=en?'On':'Ligada';a.classList.toggle('on',on);}if(b){b.textContent=en?'Off':'Desligada';b.classList.toggle('on',!on);}}catch(e){}
  });
})();

/* ══ v10.29 — uma janela aberta a partir de outra fica por cima dela (antes valia a ordem no HTML: o leitor de QR
   abria escondido por trás de «Novo código 2FA») ══ */
(function(){
  if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
  const z=o=>parseInt(getComputedStyle(o).zIndex,10)||0;
  new MutationObserver(ms=>{for(const m of ms){
    const o=m.target;if(!o.classList||!o.classList.contains('modal-overlay'))continue;
    const was=/(^|\s)open(\s|$)/.test(m.oldValue||''),now=o.classList.contains('open');
    if(was===now)continue;
    o.style.zIndex='';if(!now)continue;
    const top=Math.max(0,...[...document.querySelectorAll('.modal-overlay.open')].filter(x=>x!==o).map(z));
    if(top>=z(o))o.style.zIndex=String(top+1);
  }}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});
})();
