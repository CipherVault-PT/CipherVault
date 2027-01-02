/* ══ MANTER PREMIDO ══
   Botões com data-hold só agem depois de premidos HOLD_MS: a barra enche e, se se larga antes, volta atrás. Um toque curto
   explica-se. Com o teclado ou um leitor de ecrã não se consegue manter premido: aí pergunta-se. */
const HOLD_MS=900,HOLD={b:null,t:0,x:0,y:0,seen:0};
function holdStop(){const b=HOLD.b;clearTimeout(HOLD.t);HOLD.b=null;if(b)b.classList.remove('holding');return b;}
function holdRun(b){if(b&&b.isConnected)avCall(b.dataset.act,b);}
function holdTip(b){
  const en=currentLang==='en',s=b.querySelector('span');if(!s||b.dataset.tip)return;
  const was=s.textContent;b.dataset.tip='1';s.textContent=en?'Press and hold to delete':'Mantém premido para apagar';
  setTimeout(()=>{s.textContent=was;delete b.dataset.tip;},1800);
}
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest&&e.target.closest('[data-hold]');holdStop();if(!b||e.button||!e.isPrimary)return;
  Object.assign(HOLD,{b,x:e.clientX,y:e.clientY,seen:Date.now()});b.classList.add('holding');
  HOLD.t=setTimeout(()=>{holdStop();HOLD.seen=Date.now();try{navigator.vibrate&&navigator.vibrate(25);}catch(x){}holdRun(b);},HOLD_MS);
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
  const en=currentLang==='en';avConfirm(en?'Delete this account? It goes to the recycle bin.':'Apagar esta conta? Vai para a reciclagem.',{ok:en?'Delete':'Apagar',danger:true}).then(ok=>{if(ok)holdRun(b);});
},true);
avHook('lock','before',holdStop);
