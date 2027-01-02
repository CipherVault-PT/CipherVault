/* ══ Verificar fugas uma vez por mês (opcional, desligada de início) ══
   Usa a mesma consulta do botão manual: de cada palavra-passe só saem os 5 primeiros caracteres do SHA-1.
   O resultado diz que contas estão em risco: fica dentro do cofre cifrado (payloadExtras.leakChk), nunca em localStorage.
   Vai com o cofre para os outros dispositivos, que assim não repetem a verificação do mês. */
const LEAK={every:30*864e5,retry:864e5,busy:false,t:0};
function leakAutoOn(){try{return localStorage.getItem('av_leak_auto')==='1';}catch(e){return false;}}
function leakRec(){const r=typeof payloadExtras!=='undefined'&&payloadExtras.leakChk;return r&&typeof r==='object'?{at:+r.at||0,hits:r.hits&&typeof r.hits==='object'?r.hits:{}}:{at:0,hits:{}};}
// marca da palavra-passe verificada: quando a mudas, o aviso sai logo, sem esperar pelo mês seguinte
function leakMark(e){return avSha256Hex('leak|'+e.id+'|'+e.pw).slice(0,24);}   // igual em todos os dispositivos (avHashKey não é)
function leakedEntries(){const h=leakRec().hits;return vault.filter(e=>!e.archived&&e.pw&&Object.hasOwn(h,e.id)&&h[e.id]===leakMark(e));}
// Map: palavra-passe → vezes em fugas (-1: não deu para verificar). Devolve null se o cofre for bloqueado a meio.
async function leakScan(pws,onStep,giveUp,job){
  const k0=masterKey,count=new Map();let failed=0,row=0,i=0;
  for(const pw of pws){
    if(job&&job.cancelled)return {count,failed,cancelled:true};
    if(onStep)onStep(++i);
    if(giveUp&&row>=giveUp){failed++;count.set(pw,-1);continue;}   // sem serviço: não insiste com as outras todas
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000),off=()=>ctrl.abort();
    if(job)job.signal.addEventListener('abort',off,{once:true});
    try{
      const hash=await sha1Hex(pw),suffix=hash.slice(5);
      const resp=await fetch('https://api.pwnedpasswords.com/range/'+hash.slice(0,5),{signal:ctrl.signal});
      if(!resp.ok)throw new Error('http');
      const line=(await resp.text()).split('\n').find(l=>l.split(':')[0].trim().toUpperCase()===suffix);
      count.set(pw,line?parseInt(line.split(':')[1].trim(),10)||0:0);row=0;
    }catch(e){failed++;row++;count.set(pw,-1);}
    clearTimeout(timer);if(job)job.signal.removeEventListener('abort',off);
    if(!masterKey||masterKey!==k0)return null;
  }
  return job&&job.cancelled?{count,failed,cancelled:true}:{count,failed};
}
// guarda o resultado; devolve quantas contas passaram agora a estar em fugas. Com falhas, a data não avança (volta a tentar)
function leakSave(list,scan){
  if(vaultReadOnly||presentationMode)return 0;
  const old=leakRec(),hits={};let fresh=0;
  list.forEach(e=>{
    const n=scan.count.get(e.pw),m=leakMark(e),had=Object.hasOwn(old.hits,e.id)&&old.hits[e.id]===m;
    if(n>0||(!(n>=0)&&had)){hits[e.id]=m;if(!had)fresh++;}
  });
  const at=scan.failed?old.at:Date.now();
  if(at!==old.at||syncStable(hits)!==syncStable(old.hits)){payloadExtras.leakChk={at,hits};markUnsaved();}
  leakRender();try{aurAlertsRender();}catch(e){}
  return fresh;
}
function leakDue(){
  if(!leakAutoOn()||!masterKey||presentationMode||vaultReadOnly||!navigator.onLine||LEAK.busy)return false;
  if(navigator.connection&&navigator.connection.saveData)return false;   // poupança de dados ligada no telemóvel
  let tried=0;try{tried=+localStorage.getItem('av_leak_try')||0;}catch(e){}
  const now=Date.now(),at=leakRec().at;
  return !(at&&now>=at&&now-at<LEAK.every)&&!(tried&&now>=tried&&now-tried<LEAK.retry);
}
async function leakAutoRun(){
  if(!leakDue())return false;
  const list=vault.filter(e=>!e.archived&&e.pw).map(e=>({id:e.id,pw:e.pw}));if(!list.length)return false;
  LEAK.busy=true;try{localStorage.setItem('av_leak_try',String(Date.now()));}catch(e){}
  try{
    const scan=await leakScan([...new Set(list.map(e=>e.pw))],null,3);if(!scan)return false;
    if(!scan.failed)try{localStorage.removeItem('av_leak_try');}catch(e){}
    const n=leakSave(list,scan),en=avEn();
    if(n)avNudge(en?'<b>'+n+'</b> '+(n===1?'password appeared':'passwords appeared')+' in known breaches. Change '+(n===1?'it':'them')+' soon.':'<b>'+n+'</b> '+(n===1?'palavra-passe apareceu':'palavras-passe apareceram')+' em fugas conhecidas. Muda-'+(n===1?'a':'as')+' assim que puderes.',[{label:en?'See':'Ver',fn:()=>leakOpen()}],20000);
    return true;
  }finally{LEAK.busy=false;leakRender();}
}
// a auditoria já com as contas em fugas à vista (ficam a seguir aos gráficos)
function leakOpen(){openHealthCheck();requestAnimationFrame(()=>{const e=document.querySelector('.hc-issue.leak');if(e)e.scrollIntoView({block:'center'});});}
function avLeakAuto(on){
  try{localStorage.setItem('av_leak_auto',on?'1':'0');localStorage.removeItem('av_leak_try');}catch(e){}
  document.querySelectorAll('.leak-offer').forEach(b=>b.remove());
  const en=avEn();toast(on?(en?'Monthly check on.':'Verificação mensal ligada.'):(en?'Monthly check off.':'Verificação mensal desligada.'));
  if(on)leakAutoRun();
  leakRender();
}
function leakRender(){
  const en=avEn(),s=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t;},on=leakAutoOn(),r=leakRec();
  s('s-leak-title',en?'Password breaches':'Fugas de palavras-passe');
  s('s-leak-lbl',en?'Check once a month':'Verificar uma vez por mês');
  s('s-leak-desc',en?'When you open the vault, compares your passwords with lists of known breaches (Have I Been Pwned). Your passwords never leave this device: only 5 characters of a code calculated from each one are sent.'
    :'Ao abrires o cofre, compara as tuas palavras-passe com listas de fugas conhecidas (Have I Been Pwned). As palavras-passe nunca saem daqui: só são enviados 5 caracteres de um código calculado a partir de cada uma.');
  s('s-leak-on',en?'On':'Ligada');s('s-leak-off',en?'Off':'Desligada');
  const a=document.getElementById('s-leak-on'),b=document.getElementById('s-leak-off');if(a)a.classList.toggle('on',on);if(b)b.classList.toggle('on',!on);
  hcLeakRender();
  const n=masterKey?leakedEntries().length:0;
  s('s-leak-state',LEAK.busy?(en?'Checking now…':'A verificar agora…'):r.at?(en?'Last check: ':'Última verificação: ')+new Date(r.at).toLocaleDateString(en?'en-GB':'pt-PT',{day:'numeric',month:'long',year:'numeric'})
    +(n?(en?' · '+n+' to change':' · '+n+' por mudar'):(en?' · nothing found':' · nada encontrado')):'');
}
avHook('unlock','after',()=>{clearTimeout(LEAK.t);LEAK.t=setTimeout(()=>{leakAutoRun().catch(()=>{});},12000);});   // depois do Drive e dos avisos de abertura
avHook('lock','before',()=>clearTimeout(LEAK.t));
avHook('openSettings','after',()=>leakRender());
avHook('setLang','after',()=>leakRender());
