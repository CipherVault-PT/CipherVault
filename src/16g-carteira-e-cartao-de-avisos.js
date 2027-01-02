/* ══ v9.95 — CARTÕES DE LOJA TIPO CARTEIRA ══ */
const AV_WAL={open:null,lock:null};
function avWalHex(c){if(/^#[0-9a-f]{6}$/i.test(c||''))return c;try{const a=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();if(/^#[0-9a-f]{6}$/i.test(a))return a;}catch(e){}return '#8a6e2f';}
function avWalInk(hex){const n=parseInt(hex.slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;return 0.2126*r+0.7152*g+0.0722*b>0.62?'#111':'#fff';}
function avWalBg(sc){const c=avWalHex(sc.color);let d=c;try{d=darkenHex(c,0.72);}catch(e){}return {bg:'linear-gradient(135deg,'+c+','+d+')',ink:avWalInk(c)};}
function avWalRender(){
  const box=document.getElementById('store-content');if(!box||!storeCards.length)return;
  const en=avEn(),open=storeCards.find(s=>s.id===AV_WAL.open)||null,rest=storeCards.filter(s=>s!==open);
  let o='<div class="av-wal"><div class="av-wal-hint">'+(open?(en?'Tap the card to close it':'Toca no cartão para o fechar'):(en?'Tap a card to show its barcode':'Toca num cartão para mostrar o código de barras'))+'</div>';
  if(open){const st=avWalBg(open),num=String(open.number||''),bars=num?barcodeSVG(num):'';
    o+='<div class="av-wc open" style="background:'+st.bg+';color:'+st.ink+'" data-act="avWalClose"><div class="av-wc-top"><b>'+esc(open.name||'')+'</b><span>'+(en?'STORE CARD':'CARTÃO DE LOJA')+'</span></div>'
      +'<div class="av-wc-code" data-act="" data-stop>'+(bars?'<div class="av-wc-bars">'+bars+'</div><div class="av-wc-num">'+esc(num)+'</div>':'<div class="av-wc-none">'+(en?'No number saved':'Sem número guardado')+'</div>')+'</div>'
      +'<div class="av-wc-foot"><button data-act="showBarcode" data-arg="'+esc(open.id)+'" data-stop>'+(en?'Full screen':'Ecrã inteiro')+'</button><button data-act="avWalEdit" data-arg="'+esc(open.id)+'" data-stop>✎ '+(en?'Edit':'Editar')+'</button><button data-hold data-act="avWalDelete" aria-label="'+(en?'Delete':'Apagar')+'" data-arg="'+esc(open.id)+'" data-stop>'+avIco('lixo')+'</button><span>'+(en?'Tap to close':'Toca para fechar')+'</span></div></div>';}
  o+=rest.map((sc,i)=>{const st=avWalBg(sc),num=String(sc.number||'').replace(/\s/g,'');
    return '<div class="av-wc stk" style="background:'+st.bg+';color:'+st.ink+';z-index:'+(i+1)+'" data-act="avWalOpen" data-arg="'+esc(sc.id)+'"><div class="av-wc-top"><b>'+esc(sc.name||'')+'</b><span>'+(num?'•••• '+esc(num.slice(-4)):'')+'</span></div></div>';}).join('');
  box.innerHTML=o+'</div>';
}
async function avWalOpen(id){AV_WAL.open=id;avWalRender();try{window.scrollTo({top:Math.max(0,(document.getElementById('store-content').getBoundingClientRect().top+scrollY)-120),behavior:'smooth'});}catch(e){}
  try{if('wakeLock' in navigator&&!AV_WAL.lock)AV_WAL.lock=await navigator.wakeLock.request('screen');}catch(e){AV_WAL.lock=null;}}
function avWalRelease(){try{if(AV_WAL.lock){AV_WAL.lock.release();}}catch(e){}AV_WAL.lock=null;}
function avWalClose(noRender){AV_WAL.open=null;avWalRelease();if(!noRender)avWalRender();}
(function(){
  avHook('renderStoreCards','after',()=>{if(AV_WAL.open&&!storeCards.find(s=>s.id===AV_WAL.open))avWalClose(true);avWalRender();});
  avHook('tab','before',ctx=>{if(ctx.args[0]!=='store'&&AV_WAL.open){AV_WAL.open=null;avWalRelease();}});
  avHook('lock','before',()=>{AV_WAL.open=null;avWalRelease();});
})();

/* ══ v9.95 — UM SÓ CARTÃO DE AVISOS (junta «Aurora · Avisos» e «Alertas & Relatório», por urgência, sem repetições) ══ */
let AV_AL_RUN=[],AV_AL_ALL=false;
function avRelDays(n,en){if(n===0)return en?'today':'hoje';if(n===1)return en?'tomorrow':'amanhã';if(n>1)return en?'in '+n+' days':'em '+n+' dias';const m=-n;return en?(m===1?'yesterday':m+' days ago'):(m===1?'ontem':'há '+m+' dias');}
function avDayN(d){try{return calDaysUntil(d instanceof Date?d:new Date(String(d).length<=10?d+'T00:00:00':d));}catch(e){return null;}}
function avAlertsModel(){
  const en=avEn(),out=[],names=a=>a.slice(0,3).map(e=>e.name).join(', ')+(a.length>3?' +'+(a.length-3):'');
  try{const b=avBackupAlert();if(b)out.push(b);}catch(e){}   // v13.17: cópias de segurança
  try{(subscriptions||[]).forEach(s=>{const d=subNextCharge(s);if(!d)return;const n=avDayN(d);if(n===null||n<0||n>14)return;
    out.push({k:'sub:'+s.id+':'+n,sev:n<=3?3:2,n,ic:'🔁',t:'<b>'+esc(s.name||'')+'</b> '+(en?'renews ':'renova ')+avRelDays(n,en)+(s.amount?' · '+fmtMoney(parseFloat(s.amount)):''),s:en?'Subscription':'Subscrição',go:()=>openSubsScreen()});});}catch(e){}
  try{(documents||[]).forEach(d=>{if(d.archived||!d.expiry)return;const n=avDayN(d.expiry);if(n===null||n>30||n<-90)return;
    out.push({k:'doc:'+d.id+':'+n,sev:n<0||n<=7?3:2,n,ic:'📄',t:'<b>'+esc(d.title||'')+'</b> '+(n<0?(en?'expired ':'expirou ')+avRelDays(n,en):(en?'expires ':'expira ')+avRelDays(n,en)),s:en?'Document':'Documento',go:()=>docGo(d.id)});});}catch(e){}
  try{(bankCards||[]).forEach(c=>{const e=c.archived?null:cardExpiryToDate(c.expiry);if(!e)return;const n=avDayN(e);if(n===null||n>60||n<-90)return;
    out.push({k:'card:'+c.id+':'+n,sev:n<0||n<=14?3:2,n,ic:'💳',t:'<b>'+esc(c.bank||'')+'</b> '+(n<0?(en?'card expired':'cartão expirou'):(en?'card expires ':'cartão expira ')+avRelDays(n,en)),s:en?'Bank card':'Cartão bancário',go:()=>cardGo(c.id)});});}catch(e){}
  try{(assets||[]).forEach(as=>{const ic={warranty:'🧾',license:'🔑',vehicle:'🚗',dates:'📅'}[as.kind]||'📌';assetDates(as).forEach(ev=>{const n=avDayN(ev.date);if(n===null||n>30||n<-90)return;
    out.push({k:'as:'+as.id+':'+(ev.sub||'')+':'+n,sev:n<0||n<=7?3:2,n,ic,t:'<b>'+esc(as.name||'')+(ev.sub?' ('+esc(ev.sub)+')':'')+'</b> '+(n<0?(en?'expired ':'expirou ')+avRelDays(n,en):avRelDays(n,en)),s:{warranty:en?'Warranty':'Garantia',license:en?'License':'Licença',vehicle:en?'Vehicle':'Veículo',dates:en?'Date':'Data'}[as.kind]||'',go:()=>switchTab(as.kind||'warranty')});});});}catch(e){}
  try{const L=leakedEntries();if(L.length)out.push({k:'leak:'+L.length,sev:3,n:-1,ic:'🚨',t:'<b>'+L.length+'</b> '+(en?(L.length===1?'password in known breaches':'passwords in known breaches'):(L.length===1?'palavra-passe em fugas conhecidas':'palavras-passe em fugas conhecidas')),s:names(L),go:()=>leakOpen()});}catch(e){}
  try{const A=vault.filter(e=>!e.archived&&e.pw),weak=A.filter(e=>getPwScore(e.pw)<2),common=A.filter(e=>isCommonPassword(e.pw)),map={};A.forEach(e=>{map[e.pw]=(map[e.pw]||0)+1;});const dups=A.filter(e=>map[e.pw]>1);
    const all=new Map();[...weak,...common,...dups].forEach(e=>all.set(e.id,e));
    if(all.size){const chips=[];if(weak.length)chips.push(weak.length+(en?' weak':(weak.length===1?' fraca':' fracas')));if(common.length)chips.push(common.length+(en?' very common':(common.length===1?' muito comum':' muito comuns')));if(dups.length)chips.push(dups.length+(en?' reused':(dups.length===1?' repetida':' repetidas')));
      out.push({k:'rev:'+all.size,sev:2,n:99,ic:'🛡️',t:'<b>'+all.size+'</b> '+(en?(all.size===1?'password to review':'passwords to review'):(all.size===1?'palavra-passe a rever':'palavras-passe a rever')),s:names([...all.values()]),chips,go:()=>avCleanupStart()});}
    const old=A.filter(e=>e.pwUpdated&&Date.now()-e.pwUpdated>365*864e5);
    if(old.length)out.push({k:'old:'+old.length,sev:1,n:99,ic:'⏳',t:'<b>'+old.length+'</b> '+(en?(old.length===1?'password over 1 year old':'passwords over 1 year old'):(old.length===1?'palavra-passe com mais de 1 ano':'palavras-passe com mais de 1 ano')),s:names(old),go:()=>openHealthCheck()});}catch(e){}
  try{const de=findDuplicateEntries();if(de.length)out.push({k:'dupe:'+de.length,sev:1,n:99,ic:'👥',t:'<b>'+de.length+'</b> '+(en?(de.length===1?'duplicated account':'duplicated accounts'):(de.length===1?'conta duplicada':'contas duplicadas')),s:de.map(g=>g.name).slice(0,3).join(', '),go:()=>openDedupeModal()});}catch(e){}
  const off=aurAlertsDismissed(),day=new Date().toISOString().slice(0,10);
  out.forEach(a=>{a.k=a.k.replace(/['"\\<>]/g,'');});
  return out.filter(a=>off[avHashKey(a.k)]!==day).sort((a,b)=>b.sev-a.sev||a.n-b.n);
}
function avAlGo(i){const a=AV_AL_RUN[i];if(a&&a.go)try{a.go();}catch(e){}}
// v13.11: o ✕ diz o que faz — esconde só até amanhã (volta a aparecer se ainda não estiver tratado)
function avAlX(i,ev){if(ev)ev.stopPropagation();const a=AV_AL_RUN[i];if(!a)return;try{aurAlertDismiss(a.k);}catch(e){}aurAlertsRender();toast(avEn()?'Hidden until tomorrow':'Escondido até amanhã');}
function aurAlertsRender(){
  if(typeof document==='undefined'||!window.AV_LOADED)return;   // (durante o carregamento: ainda não há avisos)
  const launch=document.querySelector('.aur-launch');let box=document.getElementById('aur-alerts');
  if(!launch||typeof masterKey==='undefined'||!masterKey){if(box)box.remove();return;}
  // no Início só o que precisa de ser tratado agora: cópias, fugas e o que já expirou. O resto está nos quadrados «Segurança» e «A seguir»
  const list=avAlertsModel().filter(a=>a.n<0||/^(bk|leak)/.test(a.k));AV_AL_RUN=list;
  if(!list.length){if(box)box.remove();return;}
  if(!box){box=document.createElement('div');box.id='aur-alerts';}
  box.className='aur-alerts avw';
  if(box.previousElementSibling!==launch)launch.insertAdjacentElement('afterend',box);
  const en=avEn(),shown=AV_AL_ALL?list:list.slice(0,4);
  box.innerHTML='<div class="avw-h"><span>'+(en?'Heads-up':'Avisos')+'</span>'+(list.length?'<b>'+list.length+'</b>':'')+'</div>'
   +(list.length?shown.map((a,i)=>'<div class="avw-row s'+a.sev+'" tabindex="0" data-act="avAlGo" data-enter="avAlGo" data-args="['+(i)+']"><span class="avw-ic">'+avIco(a.ic)+'</span><span class="avw-tx"><b>'+a.t+'</b>'+(a.s?'<i>'+esc(a.s)+'</i>':'')+(a.chips&&a.chips.length?'<span class="avw-chips">'+a.chips.map(c=>'<span>'+esc(c)+'</span>').join('')+'</span>':'')+'</span><button class="avw-x" data-act="avAlX" data-args="['+i+']" data-ev-last title="'+(en?'Hide until tomorrow':'Esconder até amanhã')+'" aria-label="'+(en?'Hide until tomorrow':'Esconder até amanhã')+'">✕</button></div>').join('')
     +(list.length>4?'<button class="avw-more" data-act="avAlToggleAll">'+(AV_AL_ALL?(en?'Show less ▴':'Mostrar menos ▴'):(en?'See all ('+list.length+') ▾':'Ver todos ('+list.length+') ▾'))+'</button>':'')
    :'<div class="avw-ok">✓ '+(en?'All good — no alerts':'Tudo em ordem — nenhum aviso')+'</div>');
}

