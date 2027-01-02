/* ══ MANTER PREMIDO ══
   Botões com data-hold só agem depois de premidos HOLD_MS: a barra enche e, se se larga antes, volta atrás. Um toque curto
   explica-se. É assim em tudo o que se apaga (o que não vai para a reciclagem pergunta). Com o teclado ou um leitor de ecrã não se consegue manter premido: aí pergunta-se. */
const HOLD_MS=820,HOLD_LIT=120,HOLD={b:null,t:0,go:0,x:0,y:0,seen:0,veil:null};
const HOLD_ROWS='.entry-card,.bank-card-wrap,.doc-card,.totp-card,.note-item,.sub-row,.info-field,.info-person,.asset-card,.store-card,.wifi-row,.fuel-row,.av-wc';
// o que o botão apaga: um botão dentro do menu «⋯» pertence ao cartão de onde o menu saiu
function holdRow(b){const r=b.closest('.cbx-menu')&&AVX.home?AVX.home.closest(HOLD_ROWS):b.closest(HOLD_ROWS);return r&&r.getClientRects().length?r:null;}
// o dedo tapa os botões pequenos: é o próprio cartão que se vai enchendo
function holdVeil(row){
  const cc=row.querySelector('.av-cc-scene')||row,r=cc.getBoundingClientRect(),v=document.createElement('div');v.className='hold-veil'+(row.closest('.modal-overlay')?' over':'');v.setAttribute('aria-hidden','true');
  v.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;border-radius:'+getComputedStyle(row.querySelector('.av-cc-front')||row).borderRadius;
  document.body.appendChild(v);void v.offsetWidth;v.classList.add('on');return v;
}
function holdStop(){
  const b=HOLD.b,v=HOLD.veil;clearTimeout(HOLD.t);HOLD.b=HOLD.veil=null;if(b)b.classList.remove('holding');
  if(v){v.classList.add('out');setTimeout(()=>v.remove(),320);}
  return b;
}
function holdRun(b){
  if(!b||!b.isConnected)return;
  const row=holdRow(b),r=row&&row.getBoundingClientRect(),over=!!(row&&row.closest('.modal-overlay')),p=row&&row.parentElement,n=document.querySelectorAll('.fx-gone').length;
  avCall(b.dataset.act,b);if(AVX.menu)avxClose();
  // as listas que não animam sozinhas: a linha apagada também se fecha
  if(row&&!row.isConnected&&!skStill()&&document.querySelectorAll('.fx-gone').length===n)fxGone([{e:row,x:r.left,y:r.top,w:r.width,h:r.height,over,p}]);
}
function holdTip(b){
  const en=currentLang==='en',s=b.querySelector(':scope>[aria-live]'),tip=en?'Press and hold to delete':'Mantém premido para apagar';if(!s)return toast(tip);if(b.dataset.tip)return;
  const was=s.textContent;b.dataset.tip='1';s.textContent=tip;
  setTimeout(()=>{s.textContent=was;delete b.dataset.tip;},1800);
}
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest&&e.target.closest('[data-hold]');holdStop();if(!b||e.button||!e.isPrimary)return;
  Object.assign(HOLD,{b,x:e.clientX,y:e.clientY,seen:Date.now()});b.classList.add('holding');
  {const row=holdRow(b);if(row)HOLD.veil=holdVeil(row);}
  HOLD.t=setTimeout(()=>{
    // cheio: acende por um instante (já não se volta atrás) e só então apaga
    const v=HOLD.veil;HOLD.b=HOLD.veil=null;HOLD.seen=Date.now();b.classList.add('lit');if(v)v.classList.add('lit');
    try{navigator.vibrate&&navigator.vibrate(25);}catch(x){}
    HOLD.go=setTimeout(()=>{HOLD.seen=Date.now();b.classList.remove('holding','lit');if(v)v.remove();holdRun(b);},skStill()?0:HOLD_LIT);
  },HOLD_MS);
},true);
// arrastar o dedo (fechar a folha, percorrer a lista) não conta como premir
document.addEventListener('pointermove',e=>{if(HOLD.b&&Math.hypot(e.clientX-HOLD.x,e.clientY-HOLD.y)>14)holdStop();},true);
document.addEventListener('pointerup',()=>{const b=holdStop();HOLD.seen=Date.now();if(b)holdTip(b);},true);
document.addEventListener('pointercancel',holdStop,true);
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('[data-hold]'))e.preventDefault();});
window.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-hold]');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(Date.now()-HOLD.seen<700)return;   // o clique do próprio dedo: já foi tratado
  const en=currentLang==='en',gone=b.dataset.act==='deleteFuel';
  avConfirm(gone?(en?'Delete this refuel? It cannot be recovered.':'Apagar este abastecimento? Não dá para recuperar.'):(en?'Delete? It goes to the recycle bin.':'Apagar? Vai para a reciclagem.'),{ok:en?'Delete':'Apagar',danger:true}).then(ok=>{if(ok)holdRun(b);});
},true);
avHook('lock','before',()=>{clearTimeout(HOLD.go);holdStop();document.querySelectorAll('.hold-veil').forEach(v=>v.remove());});
