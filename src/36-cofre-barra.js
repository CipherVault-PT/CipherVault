/* ══ BARRA DO COFRE NO TELEMÓVEL ══
   Antes havia quatro faixas por cima da lista (Cofre/2FA, categorias, segurança e botões) e só cabia uma conta no ecrã.
   Agora é uma linha: o que se está a ver, a ordem, a nota de segurança e «⋯»; cada uma abre uma folha que sobe de baixo.
   No PC há espaço: continuam as categorias ao lado e o cartão de segurança à vista. */
const CV_SORT={fav:['Favoritas','Favourites'],name:['A→Z','A→Z'],date:['Recentes','Recent'],cat:['Categoria','Category']};
const cvMq=window.matchMedia?matchMedia('(max-width:768px)'):null;
function cvBar(){
  const bar=document.getElementById('cv-bar');if(!bar)return;
  if(!masterKey&&!presentationMode){bar.innerHTML='';return;}   // bloqueado: não fica aqui nada do cofre
  const en=currentLang==='en',D='<svg class="cv-d" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  if(AV_SEL.on){bar.innerHTML='<button type="button" class="cv-p on" id="cv-cancel" data-act="selToggleMode">✕ '+(en?'Cancel the selection':'Cancelar a seleção')+'</button>';return;}
  const act=vault.filter(e=>!e.archived),all=currentCat==='all'&&!currentTag,n=currentTag?act.filter(e=>(e.tags||[]).includes(currentTag)).length:currentCat==='all'?act.length:act.filter(e=>e.cat===currentCat).length;
  const cat=currentCat==='all'?null:allEntryCats().find(c=>c.key===currentCat),name=currentTag||(cat?cat.label:en?'All':'Todas'),ico=currentTag?'🏷️':cat?cat.icon:'';
  const sort=CV_SORT[document.getElementById('sort-select').value]||CV_SORT.fav,score=act.length?calcSecurityScore():null;
  const col=score>=80?'var(--green)':score>=50?'var(--accent-ink)':'var(--red)';
  bar.innerHTML='<button type="button" class="cv-p cv-cat'+(all?'':' on')+'" id="cv-cat" data-act="cvOpen" data-arg="cat" aria-haspopup="dialog" aria-label="'+esc((en?'Category: ':'Categoria: ')+name+', '+n)+'">'+(ico?'<span aria-hidden="true">'+avSafeIcon(ico)+'</span>':'')+'<b>'+esc(name)+'</b><small>'+n+'</small>'+D+'</button>'
    +'<button type="button" class="cv-p cv-sort" id="cv-sort" data-act="cvOpen" data-arg="sort" aria-haspopup="dialog" aria-label="'+(en?'Sort: ':'Ordenar: ')+sort[en?1:0]+'"><b>'+sort[en?1:0]+'</b>'+D+'</button>'
    +(score===null?'':'<button type="button" class="cv-p cv-score" id="cv-score" data-act="cvOpen" data-arg="sec" aria-haspopup="dialog" aria-label="'+(en?'Security: '+score+' out of 100':'Segurança: '+score+' em 100')+'" style="color:'+col+'"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg><b>'+score+'</b></button>')
    +'<button type="button" class="cv-p cv-more" id="cv-more" data-act="cvOpen" data-arg="more" aria-haspopup="dialog" aria-label="'+(en?'More vault options':'Mais opções do cofre')+'">⋯</button>';
}
function cvRows(k){
  const en=currentLang==='en',row=(on,fn,arg,ico,txt,n)=>'<button type="button" class="cv-r'+(on?' on':'')+'"'+(k==='more'?'':' aria-pressed="'+!!on+'"')+' data-act="cvDo" data-arg="'+fn+'" data-arg2="'+esc(arg)+'">'+(ico?'<span class="cv-i" aria-hidden="true">'+ico+'</span>':'')+'<b>'+esc(txt)+'</b>'+(n==null?'':'<small>'+n+'</small>')+'<i aria-hidden="true">'+(on?'✓':'')+'</i></button>';
  if(k==='sort'){const v=document.getElementById('sort-select').value;return [...document.getElementById('sort-select').options].map(o=>row(o.value===v,'sort',o.value,'',o.textContent)).join('');}
  if(k==='more'){
    const v=vaultView(),S=(id)=>{const s=document.querySelector('#'+id+' svg');return s?s.outerHTML:'';};
    return '<div class="av-seg cv-view" role="group" aria-label="'+(en?'How to show the accounts':'Como mostrar as contas')+'">'+[['compact','Lista','List'],['normal','Quadrados','Grid']].map(([x,p,e])=>'<button type="button" class="'+(v===x?'on':'')+'" aria-pressed="'+(v===x)+'" data-act="cvDo" data-arg="view" data-arg2="'+x+'">'+(en?e:p)+'</button>').join('')+'</div>'
      +row(0,'select','',S('vault-select-btn'),en?'Select several accounts':'Selecionar várias contas')+row(0,'folder','',S('vault-newfolder-btn'),en?'New folder':'Nova pasta')
      +row(0,'qr','',S('tb-qrimport-btn'),en?'Scan an entry’s QR code':'Ler o QR de uma entrada')+row(0,'cats','',S('view-compact'),en?'Manage categories':'Gerir categorias');
  }
  const act=vault.filter(e=>!e.archived),cnt={};act.forEach(e=>{cnt[e.cat]=(cnt[e.cat]||0)+1;});
  const tags=[...new Set(act.flatMap(e=>e.tags||[]))].sort((a,b)=>a.localeCompare(b));
  return row(currentCat==='all'&&!currentTag,'cat','all',avSafeIcon(CATS.all.icon),en?'All':'Todas',act.length)
    +allEntryCats().filter(c=>cnt[c.key]||c.key===currentCat||customCats.some(x=>x.key===c.key)).map(c=>row(currentCat===c.key&&!currentTag,'cat',c.key,avSafeIcon(c.icon),c.label,cnt[c.key]||0)).join('')
    +(tags.length?'<div class="cv-t">'+t('sbTags')+'</div>'+tags.map(x=>row(currentTag===x,'tag',x,'🏷️',x,act.filter(e=>(e.tags||[]).includes(x)).length)).join(''):'');
}
function cvOpen(k){
  const en=currentLang==='en';
  if(k!=='sec'){
    document.getElementById('cv-title').textContent={cat:en?'Show':'Mostrar',sort:en?'Sort by':'Ordenar por',more:en?'Vault options':'Opções do cofre'}[k];
    document.getElementById('cv-rows').innerHTML=cvRows(k);
  }else document.getElementById('cv-sec-title').textContent=en?'Vault security':'Segurança do cofre';
  document.querySelectorAll('#cv-sheet .avn-x,#cv-sec .avn-x').forEach(b=>b.setAttribute('aria-label',en?'Close':'Fechar'));
  const ov=document.getElementById(k==='sec'?'cv-sec':'cv-sheet');ov.classList.add('open');ov.dataset.k=k;
  setTimeout(()=>{const s=ov.querySelector('.avn-sheet'),on=ov.querySelector('.cv-r.on');if(!ov.classList.contains('open'))return;s.tabIndex=-1;s.focus({preventScroll:true});if(on)on.scrollIntoView({block:'nearest'});},60);
}
function cvClose(){
  document.querySelectorAll('#cv-sheet.open,#cv-sec.open').forEach(ov=>{
    const inside=ov.contains(document.activeElement);ov.classList.remove('open');
    const b=document.getElementById({cat:'cv-cat',sort:'cv-sort',sec:'cv-score',more:'cv-more'}[ov.dataset.k]);if(inside&&b)b.focus({preventScroll:true});
  });
}
const CV_DO={cat:a=>selectCat(a),tag:a=>selectTag(a),sort:a=>{document.getElementById('sort-select').value=a;avShift(renderCards);},view:a=>setView(a),select:()=>selToggleMode(true),
  folder:()=>openFolderModal(null,'vault'),qr:()=>openQrScanner('share'),cats:()=>openCatManager()};
function cvDo(k,a){if(!Object.hasOwn(CV_DO,k))return;cvClose();CV_DO[k](a);cvBar();}
avAllow('cvOpen','cvClose','cvDo');
// no telemóvel o cartão de segurança vive dentro da folha; no PC volta ao sítio dele
function cvPlace(){
  const card=document.getElementById('vault-securebar'),home=document.querySelector('#tab-vault .content-header'),inSheet=document.getElementById('cv-sec-body');
  if(cvMq&&cvMq.matches){if(card.parentElement!==inSheet)inSheet.appendChild(card);}
  else{if(card.nextElementSibling!==home)home.before(card);cvClose();}
}
cvPlace();if(cvMq&&cvMq.addEventListener)cvMq.addEventListener('change',cvPlace);
avHook('renderCards','after',cvBar);
avHook('tab','before',cvClose);avHook('lock','before',cvClose);
avHook('selToggleMode','after',cvBar);
document.addEventListener('keydown',e=>{if(e.key==='Escape')cvClose();});
// a auditoria abre a sua janela: a folha sai da frente
document.getElementById('cv-sec').addEventListener('click',e=>{if(e.target.closest('[data-act="openHealthCheck"]'))cvClose();},true);
