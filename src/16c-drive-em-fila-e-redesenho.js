/* ══ v9.85 — ENVIOS PARA O DRIVE EM FILA (um de cada vez) · SEMPRE A VERSÃO MAIS RECENTE ══
   Dois envios ao mesmo tempo (ex.: ao sair da app) podiam fazer uma versão antiga chegar por último ao Drive e
   à cópia local (que, nos browsers sem acesso a ficheiros, é o próprio cofre). */
let _avDQ=Promise.resolve();
(function(){
  if(typeof driveSafeUpload!=='function')return;const inner=driveSafeUpload;
  driveSafeUpload=function(json,interactive){
    const run=async()=>{let j=json;
      try{const l=await localVaultGet();if(l&&l.json&&l.json!==j){if(!l.pending&&typeof l.at==='number')return null;/* já enviada uma mais recente */ j=l.json;}}catch(e){}
      return inner(j,interactive);};
    const p=_avDQ.then(run,run);_avDQ=p.catch(()=>{});return p;
  };
})();
/* limpa o animation:none deixado por um gesto cancelado, para a animação de entrada normal das abas funcionar */
avHook('tab','before',()=>{if(!(typeof AV_SW!=='undefined'&&AV_SW.on))document.querySelectorAll('.av-sw-still').forEach(el=>el.classList.remove('av-sw-still'));document.querySelectorAll('[id^="tab-"]').forEach(el=>{if(el.style.animationName==='none'&&!(typeof AV_SW!=='undefined'&&AV_SW.on))el.style.animation='';});});


/* ══ v9.89 — abas: só redesenhar se algo mudou (dados, idioma, pasta, filtros, modo privado) ══ */
let avDataVer=0;const AV_ONCE={};
function avTabKey(k){const el=document.getElementById('tab-'+k);let ui='';if(el)el.querySelectorAll('input,select').forEach(i=>{if(i.type!=='file'&&i.type!=='password')ui+=(i.id||i.name||'')+'='+(i.type==='checkbox'?i.checked:i.value)+';';});
  return avDataVer+'|'+currentLang+'|'+(typeof currentFolderId!=='undefined'?currentFolderId:'')+'|'+(typeof currentVaultFolderId!=='undefined'?currentVaultFolderId:'')+'|'+(typeof privacyOn!=='undefined'?privacyOn:'')+'|'+avMode()+'|'+JSON.stringify(avHiddenTabs())+'|'+ui+'|'+(k==='dashboard'?new Date().toDateString()+' '+new Date().getHours():'');}
function avOnce(k,fn,arg){const key=avTabKey(k);if(AV_ONCE[k]===key)return;AV_ONCE[k]=key;fn(arg);}
(function(){if(typeof markUnsaved==='function'){const mu=markUnsaved;markUnsaved=function(){avDataVer++;return mu.apply(this,arguments);};}
  if(typeof renderAll==='function'){const ra=renderAll;renderAll=function(){avDataVer++;const r=ra.apply(this,arguments);try{const c=avActiveTab();if(c!=='totp')AV_ONCE[c]=avTabKey(c);}catch(e){}  /* só a aba à vista foi desenhada; as outras ficam por desenhar até serem abertas */return r;};}})();


