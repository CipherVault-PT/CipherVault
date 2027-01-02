/* ══ v9.82 — CARTÕES ESTILO REVOLUT ══
   Na frente só os últimos 4 dígitos. Os dados (número, validade, CVV, PIN) só entram na página depois de confirmares
   a identidade (impressão digital / PIN / palavra-passe mestra — a mesma verificação do ecrã de entrada) e saem outra vez ao esconder. */
const AV_CC={open:null,timer:0,left:0,authAt:0};
const AV_EYE='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const AV_EYE_OFF='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
const AV_COPY='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
function avCardNet(num){const d=String(num||'').replace(/\D/g,'');if(/^4/.test(d))return 'visa';if(/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(d))return 'mc';if(/^3[47]/.test(d))return 'amex';if(/^(6011|65|64[4-9])/.test(d))return 'discover';return '';}
function avCardNetHTML(num,small){const n=avCardNet(num);const st=small?' style="position:static;font-size:1rem"':'';
  if(n==='visa')return '<span class="av-cc-net"'+st+'>VISA</span>';if(n==='mc')return '<span class="av-cc-net mc"'+st+'><i></i><i></i></span>';if(n==='amex')return '<span class="av-cc-net"'+st+'>AMEX</span>';if(n==='discover')return '<span class="av-cc-net"'+st+'>DISCOVER</span>';return '';}
function avCardGroup(num){const d=String(num||'').replace(/\D/g,'');if(!d)return '—';if(avCardNet(d)==='amex')return [d.slice(0,4),d.slice(4,10),d.slice(10)].filter(Boolean).join(' ');return d.replace(/(.{4})/g,'$1 ').trim();}
function renderBankCards(){
  if(!window.AV_LOADED)return;   // chamada durante o carregamento (cofre ainda fechado, sem cartões): o resto da app ainda não existe
  const grid=document.getElementById('cards-grid-area');if(!grid)return;
  avCardHideAll(true);
  const en=avEn(),activeCards=bankCards.filter(cd=>!cd.archived);
  if(!activeCards.length){grid.innerHTML='<div class="empty-state" style="grid-column:1/-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg><p>'+t('cardEmpty')+'</p></div>';try{avEnhanceEmpty();}catch(e){}return;}
  const TL=t('cardTypeLabels')||{};
  const ib=(fn,svg,lbl,cls)=>'<button class="av-cc-ib'+(cls?' '+cls:'')+'" '+(cls==='danger'?'data-hold ':'')+avActAttrs(fn)+' title="'+lbl+'" aria-label="'+lbl+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+svg+'</svg></button>';
  grid.innerHTML=activeCards.map(card=>{
    const d=String(card.number||'').replace(/\D/g,''),last4=d.slice(-4)||'••••',col=avSafeColor(card.color,'#1a3a6b');
    return '<div class="bank-card-wrap av-cc" id="cc-'+esc(card.id)+'">'
     +'<div class="av-cc-scene" data-act="avCardSceneTap" data-arg="'+esc(card.id)+'"><div class="av-cc-card">'
     +'<div class="av-cc-face av-cc-front" style="background:linear-gradient(135deg,'+col+','+col+'cc)">'
     +'<div class="av-cc-top"><span class="av-cc-bank">'+esc(card.bank||'')+'</span>'+(card.type&&TL[card.type]?'<span class="av-cc-badge">'+esc(TL[card.type])+'</span>':'')+'</div>'
     +'<div class="av-cc-chip"></div><svg class="av-cc-nfc" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8.5 8.5a5 5 0 0 1 0 7M12 6a8.5 8.5 0 0 1 0 12M15.5 3.5a12 12 0 0 1 0 17"/></svg>'
     +'<div class="av-cc-num">•••• •••• •••• '+esc(last4)+'</div><div class="av-cc-holder">'+esc(card.holder||'')+'</div>'+avCardNetHTML(d)
     +'</div><div class="av-cc-face av-cc-back" id="cc-back-'+esc(card.id)+'" style="background:linear-gradient(135deg,'+col+','+col+'cc)"></div>'
     +'</div></div>'
     +'<div class="av-cc-bar">'
     +'<button class="av-cc-reveal" id="cc-btn-'+esc(card.id)+'" data-act="avCardReveal" data-arg="'+esc(card.id)+'">'+AV_EYE+'<span>'+(en?'Show details':'Mostrar dados')+'</span></button>'
     +'<div class="av-cc-acts">'
     +ib("openCardModal('"+card.id+"')",'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',en?'Edit':'Editar')
     +ib("archiveCard('"+card.id+"')",'<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',en?'Archive':'Arquivar')
     +ib("deleteCard('"+card.id+"')",'<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',en?'Delete':'Apagar','danger')
     +'</div></div>'
     +'<div class="av-cc-timer" id="cc-timer-'+esc(card.id)+'"></div>'
     +(card.notes?'<div class="av-cc-notes">'+esc(card.notes)+'</div>':'')+'</div>';
  }).join('');
}
function avCardBackHTML(c){
  const en=avEn(),d=String(c.number||'').replace(/\D/g,'');
  return '<div class="av-cc-stripe"></div>'
   +'<div class="av-cc-top"><span class="av-cc-bank">'+esc(c.bank||'')+'</span>'+avCardNetHTML(d,true)+'</div>'
   +'<div class="av-cc-row"><div><small>'+(en?'Card number':'Número do cartão')+'</small><div class="av-cc-big">'+esc(avCardGroup(d))+'</div></div>'+(d?'<button class="av-cc-cp" title="'+(en?'Copy number':'Copiar número')+'" data-act="avCardCopy" data-arg="'+esc(c.id)+'" data-arg2="number" data-stop>'+AV_COPY+'</button>':'')+'</div>'
   +'<div class="av-cc-row"><div><small>'+(en?'Expiry':'Validade')+'</small><div class="av-cc-mid">'+esc(c.expiry||'—')+'</div></div>'
   +'<div><small>CVV</small><div class="av-cc-mid">'+esc(c.cvv||'—')+'</div></div>'
   +(c.pin?'<div><small>PIN</small><div class="av-cc-mid av-cc-pin" data-act="avCardPinTap" data-arg="'+esc(c.id)+'" data-this data-stop>••••</div></div>':'')
   +'<div style="flex:1;text-align:right"><small>'+(en?'Holder':'Titular')+'</small><div class="av-cc-mid" style="font-size:0.74rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(c.holder||'—')+'</div></div>'
   +(c.cvv?'<button class="av-cc-cp" title="'+(en?'Copy CVV':'Copiar CVV')+'" data-act="avCardCopy" data-arg="'+esc(c.id)+'" data-arg2="cvv" data-stop>'+AV_COPY+'</button>':'')+'</div>';
}
function avCardPin(el,id){const c=bankCards.find(x=>x.id===id);if(!c||AV_CC.open!==id)return;el.textContent=el.textContent==='••••'?c.pin:'••••';}
function avCardCopy(id,f){const c=bankCards.find(x=>x.id===id);if(!c||AV_CC.open!==id)return;const v=f==='number'?String(c.number||'').replace(/\D/g,''):String(c[f]||'');if(v)copyText(v,f==='number'?(avEn()?'Card number copied':'Número do cartão copiado'):(avEn()?'CVV copied':'CVV copiado'));}
function avCardSceneTap(id){if(AV_CC.open===id)avCardHide(id);}
async function avCardReveal(id){
  if(AV_CC.open===id){avCardHide(id);return;}
  const c=bankCards.find(x=>x.id===id);if(!c)return;
  const ok=await avAuth(avEn()?'To show the card details':'Para mostrar os dados do cartão');if(!ok)return;
  avCardHideAll(true);
  const wrap=document.getElementById('cc-'+id),back=document.getElementById('cc-back-'+id);if(!wrap||!back)return;
  back.innerHTML=avCardBackHTML(c);wrap.classList.add('flipped');AV_CC.open=id;
  const b=document.getElementById('cc-btn-'+id);if(b)b.innerHTML=AV_EYE_OFF+'<span>'+(avEn()?'Hide details':'Esconder dados')+'</span>';
  AV_CC.left=30;avCardTick();clearInterval(AV_CC.timer);AV_CC.timer=setInterval(avCardTick,1000);
}
function avCardTick(){const id=AV_CC.open;if(!id){clearInterval(AV_CC.timer);return;}const el=document.getElementById('cc-timer-'+id);
  if(AV_CC.left<=0){avCardHide(id);return;}if(el)el.textContent=(avEn()?'Hides automatically in ':'Esconde-se sozinho em ')+AV_CC.left+' s';AV_CC.left--;}
function avCardHide(id,instant){
  const wrap=document.getElementById('cc-'+id);if(wrap)wrap.classList.remove('flipped');
  if(AV_CC.open===id){AV_CC.open=null;clearInterval(AV_CC.timer);}
  const t=document.getElementById('cc-timer-'+id);if(t)t.textContent='';
  const b=document.getElementById('cc-btn-'+id);if(b)b.innerHTML=AV_EYE+'<span>'+(avEn()?'Show details':'Mostrar dados')+'</span>';
  const clear=()=>{const bk=document.getElementById('cc-back-'+id);if(bk&&AV_CC.open!==id)bk.innerHTML='';};
  if(instant)clear();else setTimeout(clear,850);
}
function avCardHideAll(instant){if(AV_CC.open)avCardHide(AV_CC.open,instant);}
/* confirmação de identidade (mesma verificação do ecrã de entrada) */
function avAuth(sub,opt){
  const onlyMaster=!!(opt&&opt.only==='master');   // só a palavra-passe mestra (para ativar o PIN ou a biometria)
  if(!onlyMaster&&Date.now()-AV_CC.authAt<60000)return Promise.resolve(true);
  if(AV_CC.asking)return AV_CC.asking;   // o pedido do Android ainda está a abrir: um segundo toque não pede outra vez
  const p=new Promise(async resolve=>{
    const en=avEn();let hasPin=false,hasBio=false;
    if(!onlyMaster){try{hasPin=!!(await getPinRec());}catch(e){}try{hasBio=!!(await idbGet('qu_bio'));}catch(e){}}
    let ov=document.getElementById('av-auth');if(!ov){ov=document.createElement('div');ov.id='av-auth';document.body.appendChild(ov);}
    let done=false;const finish=ok=>{if(done)return;done=true;AV_CC.asking=null;ov.classList.remove('open');avEmpty(ov);if(ok)AV_CC.authAt=Date.now();resolve(ok);};
    const same=pw=>!masterPwRaw||pw===masterPwRaw;
    const FP='<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 11c0 3.5-1 6.5-3 9M8.5 7.5A5 5 0 0 1 17 11c0 2-.3 4-1 6M5.5 9.5A8 8 0 0 1 12 4a8 8 0 0 1 8 8c0 1.5-.2 3-.5 4.3M12 15c-.3 2-1 4-2 5.5M15 13.5c0 2.5-.5 5-1.5 7"/></svg>';
    const BIO_NO=en?'Cancelled — tap the fingerprint to try again.':'Cancelado — toca na impressão digital para tentar outra vez.',BIO_ERR=en?'Couldn’t confirm — try again or use another method.':'Não foi possível confirmar — tenta outra vez ou usa outro método.';
    const bio=async()=>{AV_CC.why=sub;try{return await tryBio();}finally{AV_CC.why='';}};
    const show=(mode,msg)=>{
      const alt=[];if(mode!=='bio'&&hasBio)alt.push(['bio',en?'Use fingerprint':'Usar impressão digital']);if(mode!=='pin'&&hasPin)alt.push(['pin',en?'Use PIN':'Usar PIN']);if(mode!=='master')alt.push(['master',en?'Use master password':'Usar palavra-passe mestra']);
      let body='';
      if(mode==='bio')body='<button class="av-auth-fp" id="av-auth-fp" aria-label="'+(en?'Use fingerprint':'Usar impressão digital')+'">'+FP+'</button><h4>'+(en?'Confirm it’s you':'Confirma que és tu')+'</h4><p>'+esc(sub)+'</p>';
      else body='<h4 style="margin-top:6px">'+(en?'Confirm it’s you':'Confirma que és tu')+'</h4><p>'+esc(sub)+'</p><input class="av-auth-in" id="av-auth-in" '+(mode==='pin'?'type="password" inputmode="numeric" autocomplete="off" placeholder="PIN"':'type="password" autocomplete="current-password" placeholder="'+(en?'Master password':'Palavra-passe mestra')+'" style="letter-spacing:1px;font-weight:500"')+'><button class="av-auth-go" id="av-auth-go">'+(en?'Confirm':'Confirmar')+'</button>';
      ov.innerHTML='<div class="av-auth-box" role="dialog" aria-modal="true"><button class="av-auth-x" aria-label="'+(en?'Cancel':'Cancelar')+'">✕</button>'+body+'<div class="av-auth-err" id="av-auth-err"></div><div class="av-auth-alt">'+alt.map(a=>'<button data-m="'+a[0]+'">'+a[1]+'</button>').join('')+'</div></div>';
      ov.classList.add('open');
      ov.querySelector('.av-auth-x').onclick=()=>finish(false);
      ov.onclick=e=>{if(e.target===ov)finish(false);};
      ov.querySelectorAll('.av-auth-alt button').forEach(b=>b.onclick=()=>show(b.dataset.m));
      const err=m=>{const e=document.getElementById('av-auth-err');if(e)e.textContent=m;};
      if(mode==='bio'){const go=async()=>{err('');const r=await bio();if(r&&r.pw&&same(r.pw))finish(true);else if(r&&r.gone){hasBio=false;show(hasPin?'pin':'master');}else if(r&&r.err==='cancelled')err(BIO_NO);else err(BIO_ERR);};
        document.getElementById('av-auth-fp').onclick=go;if(msg)err(msg);else go();}
      else{const inp=document.getElementById('av-auth-in'),gob=document.getElementById('av-auth-go');setTimeout(()=>inp.focus(),60);
        const go=async()=>{const v=inp.value;if(!v)return;const stop=waitOn(gob,{delay:200});gob.disabled=true;err('');
          if(mode==='pin'){const r=await tryPin(v);stop();gob.disabled=false;
            if(r&&r.pw&&same(r.pw))return finish(true);
            if(r&&r.blocked){hasPin=false;err(en?'PIN blocked after too many tries — use the master password.':'PIN bloqueado por tentativas a mais — usa a palavra-passe mestra.');setTimeout(()=>show('master'),1400);return;}
            if(r&&r.gone){hasPin=false;show('master');return;}
            inp.value='';err((en?'Wrong PIN':'PIN errado')+(r&&r.left!=null?(en?' — '+r.left+' tries left':' — faltam '+r.left+' tentativas'):''));}
          else{stop();gob.disabled=false;if(masterPwRaw&&v===masterPwRaw){avMasterAt=Date.now();return finish(true);}inp.value='';err(en?'Wrong password':'Palavra-passe errada');}};
        gob.onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go();if(e.key==='Escape')finish(false);};}
    };
    if(!hasBio)return show(hasPin?'pin':'master');
    // com impressão digital quem pergunta é só o sistema (antes aparecia a nossa janela por baixo da dele).
    // A nossa só abre se não der: para tentar outra vez ou escolher o PIN ou a palavra-passe
    const k0=masterKey,r=await bio();
    if(masterKey!==k0)return finish(false);   // o cofre bloqueou entretanto
    if(r&&r.pw&&same(r.pw))return finish(true);
    if(r&&r.gone){hasBio=false;return show(hasPin?'pin':'master');}
    show('bio',r&&r.err==='cancelled'?BIO_NO:BIO_ERR);
  });
  AV_CC.asking=p;p.finally(()=>{if(AV_CC.asking===p)AV_CC.asking=null;});
  return p;
}
/* v13.11 — ver uma palavra-passe pede a mesma confirmação que os dados do cartão (impressão digital → PIN →
   palavra-passe mestra), com os mesmos 60 s de folga. Copiar não pede: não mostra nada no ecrã.
   O que se mostra esconde-se sozinho ao fim de 30 s, ao mudar de aba, ao ir para segundo plano e ao bloquear. */
const AV_PWV={list:new Set(),secs:30};
function avPwGate(fn){
  if(typeof presentationMode!=='undefined'&&presentationMode)return Promise.resolve(fn());
  return avAuth(avEn()?'To show the password':'Para mostrar a palavra-passe').then(ok=>ok?fn():undefined);
}
// mostra o texto num elemento e regista como esconder (hide) — volta a esconder ao fim de 30 s
function avPwReveal(el,pw,hide){
  if(!el)return;
  el.textContent=pw;fxDecode(el,pw);
  const rec={el,hide,t:setTimeout(()=>avPwHideOne(rec),AV_PWV.secs*1000)};
  AV_PWV.list.add(rec);
}
function avPwHideOne(rec){clearTimeout(rec.t);AV_PWV.list.delete(rec);try{rec.hide();}catch(e){}}
function avPwHideAll(){[...AV_PWV.list].forEach(avPwHideOne);try{if(typeof entryPwMask==='function'&&document.getElementById('f-pw')?.type==='text'&&editingId)entryPwMask();}catch(e){}}
function avPwForget(el){[...AV_PWV.list].filter(r=>r.el===el).forEach(r=>{clearTimeout(r.t);AV_PWV.list.delete(r);});}
(function(){
  avHook('tab','before',()=>avPwHideAll());
  avHook('lock','before',()=>{avPwHideAll();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)avPwHideAll();});
})();
(function(){
  avHook('tab','before',()=>{avCardHideAll(true);});
  avHook('lock','before',()=>{avCardHideAll(true);AV_CC.authAt=0;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){avCardHideAll(true);AV_CC.authAt=0;}});
  // (a confirmação antes de editar um cartão está agora dentro de openCardModal)
  avHook('openCardModal','after',()=>{const l=document.getElementById('card-cvv-lbl');if(l)l.innerHTML='CVV <span style="font-size:0.7rem;color:var(--text-muted);letter-spacing:1px">'+(avEn()?'(optional · encrypted)':'(opcional · encriptado)')+'</span>';});
})();


