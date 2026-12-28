/* ══ v9.92 — AVISO DE NOVA VERSÃO ══
   Pergunta ao servidor só se o ficheiro da app mudou (pedido HEAD, minúsculo — o sw.js deixa-o passar direto).
   Só quando muda descarrega a página uma vez, para ler o número da versão. Compara com a versão que está a correr. */
const AV_UPD={last:0,snooze:0,ver:null,busy:false};
function avVerCmp(a,b){const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1;}return 0;}
async function avUpdSig(){try{const r=await fetch('./index.html',{method:'HEAD',cache:'no-store'});if(!r.ok)return null;return (r.headers.get('ETag')||'')+'|'+(r.headers.get('Last-Modified')||'')+'|'+(r.headers.get('Content-Length')||'');}catch(e){return null;}}
async function avUpdCheck(force){
  if(avIsApp())return avAppUpdCheck(force);   // app Android: versões novas vêm dos lançamentos no GitHub
  if(AV_UPD.busy||!navigator.onLine||location.protocol==='file:')return;
  if(!force&&Date.now()-AV_UPD.last<30*60e3)return;
  AV_UPD.busy=true;AV_UPD.last=Date.now();
  try{
    const sig=await avUpdSig();if(!sig)return;
    let st=null;try{st=JSON.parse(localStorage.getItem('av_upd')||'null');}catch(e){}
    if(!st||st.sig!==sig){
      const txt=await (await fetch('./index.html',{cache:'no-store'})).text();
      const m=txt.match(/name="app-version" content="([\d.]+)"/)||txt.match(/const APP_VERSION='([\d.]+)'/);st={sig,ver:m?m[1]:null};
      try{localStorage.setItem('av_upd',JSON.stringify(st));}catch(e){}
    }
    AV_UPD.ver=(st.ver&&avVerCmp(st.ver,APP_VERSION)>0)?st.ver:null;
    if(AV_UPD.ver&&Date.now()>AV_UPD.snooze&&typeof masterKey!=='undefined'&&masterKey)avUpdShowWhenFree(0);
  }catch(e){}finally{AV_UPD.busy=false;}
}
function avUpdShow(){const en=avEn(),v=AV_UPD.ver;if(!v)return;
  avNudge(en?'There’s a <b>new version</b> of the app: <b>v'+v+'</b> (you have v'+APP_VERSION+').':'Há uma <b>versão nova</b> da app: <b>v'+v+'</b> (tens a v'+APP_VERSION+').',
    [{label:en?'Update':'Atualizar',fn:avUpdApply},{label:en?'Later':'Mais tarde',fn:()=>{AV_UPD.snooze=Date.now()+6*3600e3;}}],60000);
  const n=document.getElementById('av-nudge');if(n)n.dataset.kind='upd';}
function avUpdShowWhenFree(tries){  // não atropela outro aviso (ex.: resumo da semana): espera que feche
  const n=document.getElementById('av-nudge');
  if(n&&n.classList.contains('show')&&n.dataset.kind!=='upd'&&tries<30){setTimeout(()=>avUpdShowWhenFree(tries+1),2000);return;}
  if(typeof AVT!=='undefined'&&AVT.on){setTimeout(()=>avUpdShowWhenFree(tries+1),4000);return;}
  if(!(typeof masterKey!=='undefined'&&masterKey))return;avUpdShow();}
async function avUpdApply(){
  if(avIsApp())return avAppUpdInstall();
  toast(avEn()?'Updating…':'A atualizar…');
  try{if(hasUnsaved)await Promise.race([saveFile({auto:true}),new Promise(r=>setTimeout(r,4000))]);}catch(e){}   // grava primeiro
  try{avFlushNow();if(driveOn())await Promise.race([new Promise(r=>setTimeout(r,60)).then(()=>_avDQ),new Promise(r=>setTimeout(r,4000))]);}catch(e){}   // e acaba o envio para o Drive
  try{sessionStorage.setItem('av_upd_to',AV_UPD.ver);}catch(e){}
  setTimeout(()=>location.reload(),350);
}
function avUpdAfter(){  // depois de recarregar: confirma se a versão nova chegou mesmo
  let to=null;try{to=sessionStorage.getItem('av_upd_to');sessionStorage.removeItem('av_upd_to');}catch(e){}
  if(!to)return;const en=avEn();
  if(avVerCmp(APP_VERSION,to)>=0)toast(en?'✓ Updated to v'+APP_VERSION:'✓ Atualizada para a v'+APP_VERSION);
  else toast(en?'The new version hasn’t reached the server yet — try again in a few minutes.':'A versão nova ainda não chegou ao servidor — tenta daqui a uns minutos.');
}
(function(){
  avHook('unlock','after',()=>{AV_UPD.snooze=0;setTimeout(avUpdAfter,1200);setTimeout(()=>avUpdCheck(true),6000);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&typeof masterKey!=='undefined'&&masterKey)avUpdCheck(false);});
  window.addEventListener('online',()=>{if(typeof masterKey!=='undefined'&&masterKey)avUpdCheck(false);});
})();


/* v9.92 — a escolha do modo de entrada vale só para este ecrã de entrada */
(function(){
  avHook('unlock','before',()=>{_avUserMode=null;});
  avHook('lock','before',()=>{_avUserMode=null;});
})();


/* ══ v9.93 — durante uma transição, os elementos que ficam parados (botões flutuantes) não mudam de visibilidade:
   o browser cancelava a transição se um deles desaparecesse a meio (ex.: botão da Aurora ao chegar ao Dashboard) ══ */
window.__aurFabRaw=function(){return aurFabCore.apply(this,arguments);};
avHook('aurFab','before',ctx=>{if(document.documentElement.classList.contains('av-vt'))ctx.skip=true;});


