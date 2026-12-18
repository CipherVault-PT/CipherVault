/* ══ v13.12 — Início: quem abre o cofre vem buscar uma coisa ══
   No topo do Início ficam a pesquisa e as contas favoritas (copiar a palavra-passe num toque); a saudação, os avisos e os
   primeiros passos ficam por baixo. O 2FA passa a ter lugar próprio na barra do PC, como no telemóvel. */
function dqRender(){
  const box=document.getElementById('dash-quick');if(!box)return;
  if(typeof masterKey==='undefined'||!masterKey){box.innerHTML='';return;}
  const en=currentLang==='en';
  const favs=(vault||[]).filter(e=>e&&e.fav&&!e.archived).sort((a,b)=>(a.order||0)-(b.order||0)).slice(0,8);
  const COPY='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
  const ico=e=>typeof avnIcon==='function'?avnIcon(e):'<span class="dq-ic">'+esc((e.name||'?').slice(0,1).toUpperCase())+'</span>';
  box.innerHTML='<button type="button" class="dq-find" data-act="dqFind"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><span>'+(en?'Search everything':'Procurar em tudo')+'</span></button>'
    +(favs.length
      ?'<div class="dq-h">'+(en?'Favourites':'Favoritas')+'</div><div class="dq-favs">'+favs.map(e=>'<div class="dq-fav"><button type="button" class="dq-open" data-act="dqOpen" data-arg="'+esc(e.id)+'">'+ico(e)+'<span>'+esc(e.name)+'</span></button>'
        +(e.pw?'<button type="button" class="dq-copy" data-act="avCopyPw" data-arg="'+esc(e.id)+'" aria-label="'+(en?'Copy the password of ':'Copiar a palavra-passe de ')+esc(e.name)+'" title="'+(en?'Copy password':'Copiar palavra-passe')+'">'+COPY+'</button>':'')+'</div>').join('')+'</div>'
      :((vault||[]).length?'<div class="dq-empty">'+(en?'Mark accounts with ☆ Favourite to have them here, one tap away.':'Marca contas com ☆ Favorito para as teres aqui, a um toque.')+'</div>':''));
}
function dqFind(){
  if(typeof tbToggleSearch==='function'&&window.matchMedia&&matchMedia('(max-width:768px)').matches&&!document.querySelector('.topbar.m-search'))tbToggleSearch();
  const si=document.getElementById('search-input');if(si)setTimeout(()=>{try{si.focus();}catch(e){}},30);
}
function dqOpen(id){
  if(typeof avnOn==='function'&&avnOn()&&typeof avnOpen==='function'){avnOpen(id);return;}
  switchTab('vault');setTimeout(()=>{const c=document.getElementById('card-'+id);if(c){c.scrollIntoView({block:'center',behavior:'smooth'});c.classList.add('av-flash');setTimeout(()=>c.classList.remove('av-flash'),1600);}},120);
}
avAllow('dqFind','dqOpen');
avHook('renderAll','after',()=>{try{dqRender();}catch(e){}});
avHook('lock','before',()=>{const b=document.getElementById('dash-quick');if(b)b.innerHTML='';});
// 2FA na barra: acesa quando estás no 2FA (e o Cofre não)
avHook('renderTabNav','after',ctx=>{const t=ctx&&ctx.args?ctx.args[0]:null,b=document.getElementById('nav-2fa-btn'),c=document.getElementById('grp-btn-cofre');
  if(b)b.classList.toggle('active',t==='totp');if(c&&t==='totp')c.classList.remove('active');
  const tx=document.getElementById('nav-2fa-txt');if(tx)tx.textContent='2FA';});
