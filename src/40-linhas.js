/* ══ v13.38 — LINHAS E FOLHAS ══
   Em toda a app, uma lista é feita de linhas curtas e tocar numa abre a mesma folha do Cofre, com o resto e as ações.
   Antes cada área tinha os seus cartões, com quatro ou cinco botões em cada um. */
const LN={acts:[]};
function lnRow(o){
  return '<button type="button" class="doc-card'+(o.cls?' '+o.cls:'')+'" data-k="'+esc(o.id)+'" data-act="'+o.act+'" data-arg="'+esc(o.id)+'">'
    +'<span class="doc-file-icon">'+(o.icon||avIco(o.ic))+'</span><span class="doc-card-info"><b class="doc-card-title">'+esc(o.t||'—')+'</b>'+(o.s?'<small class="doc-card-cat">'+o.s+'</small>':'')+'</span>'+(o.tag||'')+'</button>';
}
// prazo: vermelho se já passou, dourado até 30 dias
function lnWhen(n){return '<span class="doc-expiry-badge '+(n<0?'expired':'soon')+'">'+calWhenLabel(n)+'</span>';}
/* {ic|icon, t, s, rows:[[nome, valor em HTML, {copy,mask}]], html, main:[texto,fn], acts:[[texto,fn]], del:[texto,fn,{hold}]}
   «copy» e «mask» recebem o texto verdadeiro: fica aqui em memória, nunca no HTML */
function lnSheet(o){
  if(!AVN.sheet)AVN.ret=document.activeElement;
  const en=currentLang==='en',ov=avnBox(),F=[],ic=s=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';
  const b=(l,fn,c,x)=>{F.push(fn);return '<button type="button" class="'+c+'" data-act="'+(x||'lnDo')+'" data-args="['+(F.length-1)+']">'+l+'</button>';};
  const ib=(lbl,svg,fn)=>{F.push(fn);return '<button type="button" class="avn-ib" data-act="lnKeep" data-args="['+(F.length-1)+']" aria-label="'+lbl+'">'+ic(svg)+'</button>';};
  const COPY='<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',EYE='<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
  const row=([k,v,x],i)=>{x=x||{};let t='';
    if(x.mask){v='<span id="ln-v'+i+'" class="ln-mask">••••••••••</span>';t+=ib(en?'Show or hide':'Mostrar ou esconder',EYE,()=>{const e=document.getElementById('ln-v'+i);if(!e)return;const on=e.classList.toggle('ln-mask');e.textContent=on?'••••••••••':x.mask;});}
    if(x.copy)t+=ib((en?'Copy ':'Copiar ')+esc(k),COPY,()=>copyText(x.copy));
    return avnFld(esc(k),v,t?'<div class="ln-ib">'+t+'</div>':'');};
  const d=o.del;
  ov.innerHTML='<div class="modal avn-sheet" role="dialog" aria-modal="true" aria-label="'+esc(o.t||'')+'"><div class="avn-grab" aria-hidden="true"></div>'
    +'<div class="avn-sh-head"><span class="service-icon">'+(o.icon||avIco(o.ic))+'</span><div class="avn-sh-t"><b>'+esc(o.t||'—')+'</b>'+(o.s?'<small>'+o.s+'</small>':'')+'</div><button type="button" class="avn-x" data-act="avnClose" aria-label="'+(en?'Close':'Fechar')+'">✕</button></div>'
    +(o.rows||[]).filter(r=>r&&r[1]!==''&&r[1]!=null).map(row).join('')+(o.html||'')
    +(o.main?b(o.main[0],o.main[1],'btn btn-gold avn-main'):'')
    +((o.acts||[]).filter(Boolean).length?'<div class="avn-acts">'+o.acts.filter(Boolean).map(a=>b(a[0],a[1],'avn-a')).join('')+'</div>':'')
    +(d?b('<span aria-live="polite">'+d[0]+'</span>',d[1],'avn-a avn-del').replace('<button ',d[2]?'<button data-hold ':'<button '):'')+'</div>';
  LN.acts=F;avnShow(ov,'ln');
}
function lnDo(i){const f=LN.acts[i];avnClose();if(f)setTimeout(()=>{if(masterKey||presentationMode)f();},30);}
function lnKeep(i){const f=LN.acts[i];if(f)f();}
avHook('avnClose','after',()=>{LN.acts=[];});
avAllow('lnDo','lnKeep','assetOpen','arcOpen','trashOpen','totpOpen','subOpen','wifiOpen','infoOpen','personOpen','noteBack','pkPick');

/* ── garantias, licenças, veículos e datas ── */
function assetOpen(id){
  const a=assets.find(x=>x.id===id);if(!a)return;
  const en=currentLang==='en'?1:0,sch=ASSET_SCHEMA[a.kind],when=Object.fromEntries(assetDates(a).map(d=>[avIsoDay(d.date),calDaysUntil(d.date)]));
  const rows=sch.fields.filter(f=>f.k!=='name'&&f.t!=='check'&&a[f.k]).map(f=>{
    const v=a[f.k],l=f.l[en];
    if(f.k==='key')return[l,'',{mask:v,copy:v}];
    if(f.t==='date'){const n=when[v];return[l,esc(avDateTxt(v))+(n!==undefined&&n<=30?' '+lnWhen(n):'')];}
    if(f.t==='money')return[l,fmtMoney(parseFloat(v)||0)];
    return[l,f.t==='textarea'?'<span class="avn-notes">'+esc(v)+'</span>':esc(v),f.k==='plate'||f.k==='email'?{copy:v}:0];
  }).map(r=>r[2]&&r[2].mask?[r[0],' ',r[2]]:r);
  if(a.kind==='warranty')assetDates(a).forEach(d=>rows.push([en?'Warranty ends':'Fim da garantia',esc(avDateTxt(avIsoDay(d.date)))+' '+(calDaysUntil(d.date)<=30?lnWhen(calDaysUntil(d.date)):'')]));
  if(a.kind==='dates'&&a.yearly)rows.push([en?'Repeats':'Repete',en?'Every year':'Todos os anos']);
  lnSheet({ic:sch.icon,t:a.name,s:sch.title[en],rows,html:attachChips(a,'asset'),
    main:a.kind==='vehicle'?[(en?'Refuelling':'Abastecimentos')+(a.fuel&&a.fuel.length?' ('+a.fuel.length+')':''),()=>openFuelModal(id)]:a.kind==='license'&&a.key?[en?'Copy the key':'Copiar a chave',()=>copyAssetKey(id)]:null,
    acts:[[en?'Edit':'Editar',()=>openAssetModal(a.kind,id)]],del:[en?'Delete':'Apagar',()=>deleteAsset(id),1]});
}
function assetRow(a){
  const en=currentLang==='en',D=assetDates(a).map(x=>({...x,n:calDaysUntil(x.date)})).sort((x,y)=>x.n-y.n),late=D.filter(x=>x.n<0),nx=late[late.length-1]||D.find(x=>x.n>=0);
  const s=[a.kind==='warranty'?a.store:a.kind==='license'?a.email:a.kind==='vehicle'?a.plate:'',...(nx?[(nx.sub?nx.sub+' ':'')+(nx.n<=30?'':avDateTxt(avIsoDay(nx.date)))]:[]),...D.filter(x=>x!==nx&&x.n<=30).map(x=>(x.sub?x.sub+' ':'')+calWhenLabel(x.n))].filter(x=>x&&x.trim()).map(x=>esc(x.trim())).join(' · ');
  return lnRow({id:a.id,act:'assetOpen',ic:ASSET_SCHEMA[a.kind].icon,t:a.name,s,tag:nx&&nx.n<=30?lnWhen(nx.n):'',cls:'asset-card'});
}

/* ── arquivo ── */
const ARC={vault:{get:()=>vault,ic:e=>avnIcon(e),t:e=>e.name,s:e=>e.user,see:id=>openReadMode(id),back:id=>restoreEntry(id),del:id=>deleteEntry(id)},
  doc:{get:()=>documents,ico:d=>getDocAutoIcon(d),t:d=>d.title,s:d=>getDocCatLabel(d.cat),see:id=>openDocPreview(id),back:id=>restoreDoc(id),del:id=>deleteDoc(id)},
  card:{get:()=>bankCards,ico:()=>'💳',t:c=>c.bank||c.name,s:c=>c.expiry,back:id=>restoreCard(id),del:id=>deleteCard(id)},
  note:{get:()=>notes,ico:()=>'📝',t:n=>n.title||(currentLang==='en'?'Untitled note':'Nota sem título'),s:n=>(n.body||'').slice(0,60),back:id=>restoreNote(id),del:id=>deleteNoteById(id)}};
function arcRows(k){const A=ARC[k];return A.get().filter(x=>x.archived).map(x=>lnRow({id:k+':'+x.id,act:'arcOpen',icon:A.ic?A.ic(x):avIco(A.ico(x)),t:A.t(x),s:esc(A.s(x)||'')})).join('');}
function arcOpen(key){
  const i=key.indexOf(':'),k=key.slice(0,i),id=key.slice(i+1),A=ARC[k],x=A&&A.get().find(y=>y.id===id);if(!x)return;const en=currentLang==='en';
  lnSheet({icon:A.ic?A.ic(x):avIco(A.ico(x)),t:A.t(x),s:en?'In the archive':'No arquivo',rows:k==='note'?[[en?'Note':'Nota','<span class="avn-notes">'+esc(x.body||'')+'</span>']]:[],
    main:[t('btnRestore'),()=>A.back(id)],acts:[A.see&&[en?'View':'Ver',()=>A.see(id)]],del:[en?'Delete':'Apagar',()=>A.del(id),1]});
}

/* ── reciclagem ── */
function trashLeft(it){return Math.max(0,TRASH_DAYS-Math.floor((Date.now()-it.deletedAt)/86400000));}
function trashRow(it,i){
  const en=currentLang==='en',m=TRASH_TYPE_META[it.type]||{icon:'📄',label:{pt:'Item',en:'Item'}},n=trashLeft(it);
  return lnRow({id:String(i),act:'trashOpen',ic:m.icon,t:trashItemName(it),s:(m.label[currentLang]||m.label.pt)+' · '+timeAgo(it.deletedAt),tag:'<span class="doc-expiry-badge '+(n<=5?'expired':'soon')+'">'+n+(en?(n===1?' day':' days'):(n===1?' dia':' dias'))+'</span>',cls:'trash-card'});
}
function trashOpen(i){
  const it=trash[+i];if(!it)return;const en=currentLang==='en',m=TRASH_TYPE_META[it.type]||{icon:'📄',label:{pt:'Item',en:'Item'}},n=trashLeft(it);
  // a lista pode mudar com a folha aberta (outro item expira): procura-se sempre o que se viu
  const at=f=>()=>{const k=trash.indexOf(it);if(k>=0)f(k);};
  lnSheet({ic:m.icon,t:trashItemName(it),s:m.label[currentLang]||m.label.pt,rows:[[en?'Deleted':'Apagado',timeAgo(it.deletedAt)],[en?'Gone for good in':'Desaparece de vez daqui a',n+(en?(n===1?' day':' days'):(n===1?' dia':' dias'))]],
    main:[en?'Restore':'Restaurar',at(restoreTrashItem)],del:[en?'Delete forever':'Apagar já',at(deleteTrashForever)]});
}

/* ── códigos 2FA ── */
function totpOpen(id){
  const x=totp.find(y=>y.id===id);if(!x)return;const en=currentLang==='en';
  lnSheet({ic:'relogio',t:x.name,s:esc(x.account||''),rows:x.recovery?[[en?'Recovery codes':'Códigos de recuperação','<span class="avn-notes">'+esc(x.recovery)+'</span>',{copy:x.recovery}]]:[],
    main:[en?'Copy the code':'Copiar o código',()=>copyTotpCode(id)],acts:[[en?'Edit':'Editar',()=>openTotpModal(id)]],del:[en?'Delete':'Apagar',()=>deleteTotp(id),1]});
}

/* ── subscrições ── */
function subOpen(id){
  const s=subscriptions.find(x=>x.id===id);if(!s)return;const en=currentLang==='en',nx=subNextCharge(s),n=nx?calDaysUntil(nx):null;
  lnSheet({ic:'🔁',t:s.name,s:en?'Subscription':'Subscrição',rows:[[en?'Price':'Valor',fmtMoney(parseFloat(s.amount)||0)+' '+(s.cycle==='yearly'?(en?'a year':'por ano'):(en?'a month':'por mês'))],[en?'Next charge':'Próxima cobrança',nx?esc(avDateTxt(avIsoDay(nx)))+' '+(n<=7?lnWhen(n):''):'']],
    main:[en?'Edit':'Editar',()=>editSub(id)],del:[en?'Delete':'Apagar',()=>deleteSub(id),1]});
}

/* ── redes Wi-Fi ── */
function wifiOpen(id){
  const n=wifiNets.find(x=>x.id===id);if(!n)return;const en=currentLang==='en';
  lnSheet({ic:'wifi',t:n.name||n.ssid,s:esc(n.ssid),rows:n.pw?[[en?'Password':'Palavra-passe',' ',{mask:n.pw,copy:n.pw}]]:[],
    main:[en?'Show the QR':'Mostrar o QR',()=>openWifiNetQR(id)],acts:[[en?'Edit':'Editar',()=>editWifiNet(id)]],del:[en?'Delete':'Apagar',()=>deleteWifiNet(id),1]});
}

/* ── dados pessoais ── */
function infoOpen(pid,fid){
  const p=personalInfo.find(x=>x.id===pid),f=p&&(p.fields||[]).find(x=>x.id===fid);if(!f)return;const en=currentLang==='en';
  lnSheet({ic:'🪪',t:f.label,s:esc(p.name||''),rows:[[en?'Value':'Valor',f.sensitive?' ':esc(f.value||''),f.sensitive?{mask:f.value}:0]],
    main:[en?'Copy':'Copiar',()=>copyInfoField(pid,fid)],acts:[[en?'Edit':'Editar',()=>editInfoField(pid,fid)]],del:[en?'Delete':'Apagar',()=>deleteInfoField(pid,fid),1]});
}
function personOpen(pid){
  const p=personalInfo.find(x=>x.id===pid);if(!p)return;const en=currentLang==='en',n=(p.fields||[]).length;
  lnSheet({ic:'pessoa',t:p.name,s:n+(en?(n===1?' detail':' details'):(n===1?' dado':' dados')),main:[en?'Add a detail':'Adicionar um dado',()=>openInfoModal(pid)],acts:[[en?'Rename':'Mudar o nome',()=>renamePerson(pid)]],del:[en?'Delete person':'Apagar pessoa',()=>deletePerson(pid),1]});
}

/* ── notas: no telemóvel, a lista ou a nota; nunca as duas ao mesmo tempo ── */
function noteShown(on){const l=document.querySelector('.notes-layout');if(l)l.classList.toggle('open',on);}
function noteBack(){if(!editingNoteId)return false;if(notePrune())markUnsaved();editingNoteId=null;hideNoteEditor();renderNotesList();return true;}

/* ── todas as janelas com título levam um ✕, como a da conta ── */
document.querySelectorAll('.modal-overlay[data-act]>.modal').forEach(m=>{
  const ti=m.querySelector(':scope>.modal-title');if(!ti||m.querySelector('.f-x,.av-x'))return;
  const h=document.createElement('div');h.className='f-head ln-head';ti.classList.remove('u-jc-center');ti.replaceWith(h);h.append(ti);
  const x=document.createElement('button');x.type='button';x.className='f-x';x.dataset.act=m.parentElement.dataset.act;x.textContent='✕';x.setAttribute('aria-label','Fechar');h.append(x);
});
avHook('setLang','after',()=>document.querySelectorAll('.ln-head>.f-x').forEach(x=>x.setAttribute('aria-label',currentLang==='en'?'Close':'Fechar')));

/* ── listas de escolha: no telemóvel abrem numa folha da app, em vez da lista cinzenta do Android ── */
const PK={sel:null};
function pkOpen(sel){
  PK.sel=sel;const lb=sel.labels&&sel.labels[0]||(sel.closest('.form-group')||sel.parentElement).querySelector('label,span'),en=currentLang==='en';
  const nome=(lb?lb.textContent:sel.getAttribute('aria-label')||'').replace(/\s*[*(].*$/,'').trim()||(en?'Choose':'Escolher');
  if(!AVN.sheet)AVN.ret=sel;const ov=avnBox();
  ov.innerHTML='<div class="modal avn-sheet" role="dialog" aria-modal="true" aria-label="'+esc(nome)+'"><div class="avn-grab" aria-hidden="true"></div><div class="avn-sh-head"><div class="avn-sh-t"><b>'+esc(nome)+'</b></div><button type="button" class="avn-x" data-act="avnClose" aria-label="'+(en?'Close':'Fechar')+'">✕</button></div><div class="pk-l">'
    +[...sel.options].map((o,i)=>o.hidden||o.disabled?'':'<button type="button" class="cv-r'+(o.selected?' on':'')+'" aria-pressed="'+o.selected+'" data-act="pkPick" data-args="['+i+']"><b>'+esc(o.textContent)+'</b></button>').join('')+'</div></div>';
  avnShow(ov,'pk');const on=ov.querySelector('.cv-r.on');if(on)on.scrollIntoView({block:'nearest'});
}
function pkPick(i){
  const s=PK.sel;avnClose();if(!s||!s.isConnected||s.selectedIndex===i)return;
  s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));
}
document.addEventListener('mousedown',e=>{
  const s=e.target.closest&&e.target.closest('select');if(!s||s.disabled||s.multiple||!matchMedia('(pointer:coarse)').matches)return;
  e.preventDefault();pkOpen(s);
},true);

/* ── datas por extenso: com o telemóvel em inglês, o campo mostra «01/07/2027» e não se sabe qual é o mês ── */
function dtSay(i){
  let s=i.nextElementSibling;if(!s||!s.classList.contains('dt-say')){s=document.createElement('small');s.className='dt-say';i.after(s);}
  const d=i.value?avDay(i.value):null;
  s.textContent=d&&!isNaN(d)&&d.getFullYear()>1899?d.toLocaleDateString(currentLang==='en'?'en-GB':'pt-PT',{day:'numeric',month:'long',year:'numeric'}):'';
}
document.addEventListener('input',e=>{if(e.target.type==='date')dtSay(e.target);});
new MutationObserver(ms=>ms.forEach(m=>{if(m.target.classList.contains('open'))m.target.querySelectorAll('input[type=date]').forEach(dtSay);})).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
