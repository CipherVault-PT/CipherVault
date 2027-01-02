/* ══ INÍCIO ══
   Quatro quadrados, cada um com um número e uma linha: segurança, o que vem a seguir, subscrições e cópia. Por baixo, as
   favoritas, que copiam a palavra-passe num toque. Os avisos só aparecem quando há alguma coisa para tratar (16g).
   Pedido do dono: informação verdadeira, mas curta; o pormenor fica a um toque. */
const HOME={all:false};
function homeTiles(){
  const en=currentLang==='en',act=vault.filter(e=>!e.archived),P=act.filter(e=>e.pw),cap=s=>s.charAt(0).toUpperCase()+s.slice(1),T=[];
  // segurança
  const seen={};P.forEach(e=>{seen[e.pw]=(seen[e.pw]||0)+1;});
  const leaks=leakedEntries().length,weak=P.filter(e=>getPwScore(e.pw)<2||isCommonPassword(e.pw)).length,dup=P.filter(e=>seen[e.pw]>1).length,w=[];
  if(leaks)w.push(leaks+(en?' leaked':leaks===1?' exposta':' expostas'));if(weak)w.push(weak+(en?' weak':weak===1?' fraca':' fracas'));if(dup)w.push(dup+(en?' reused':dup===1?' repetida':' repetidas'));
  T.push(['sec',en?'Security':'Segurança',P.length?calcSecurityScore():'—',!P.length?(en?'No passwords yet':'Ainda sem palavras-passe'):w.length?w.slice(0,2).join(' · '):en?'All in order':'Tudo em ordem',leaks>0]);
  // o que vem a seguir (documentos, cartões, subscrições e bens)
  const nx=calCollectEvents().map(e=>({...e,n:calDaysUntil(e.date)})).filter(e=>e.n>=0).sort((a,b)=>a.n-b.n)[0];
  T.push(['next',en?'Coming up':'A seguir',!nx?'—':nx.n===0?(en?'Today':'Hoje'):nx.n===1?(en?'Tomorrow':'Amanhã'):nx.n+(en?' days':' dias'),nx?nx.label:en?'Nothing scheduled':'Nada marcado']);
  if(subscriptions.length)T.push(['subs',en?'Subscriptions':'Subscrições',fmtMoney(subscriptions.reduce((a,s)=>a+subMonthly(s),0)),(en?'a month · ':'por mês · ')+subscriptions.length+(en?(subscriptions.length===1?' service':' services'):subscriptions.length===1?' serviço':' serviços')]);
  else{const d=documents.filter(x=>!x.archived).length;T.push(['docs',en?'Documents':'Documentos',d,en?(d===1?'stored':'stored'):d===1?'guardado':'guardados']);}
  // cópia fora deste dispositivo
  if(driveOn()){const p=avBkGet('av_bk_pend');T.push(['copy',en?'Backup':'Cópia',p?(en?'To send':'Por enviar'):en?'Up to date':'Em dia','Google Drive']);}
  else{const l=avBkGet('av_off_copy');T.push(['copy',en?'Backup':'Cópia',l?cap(avRelDays(-Math.floor((Date.now()-l)/864e5),en)):en?'None':'Nenhuma',l?(en?'outside this device':'fora deste dispositivo'):en?'Make the first one':'Faz a primeira',!l]);}
  return T;
}
function homeRender(){return avHooked('homeRender',homeRenderCore,this,arguments);}
function homeRenderCore(){
  const box=document.getElementById('dash-home');if(!box)return;
  if(!masterKey&&!presentationMode){box.innerHTML='';return;}
  const en=currentLang==='en',favs=vault.filter(e=>e.fav&&!e.archived).sort((a,b)=>(a.order||0)-(b.order||0)),few=!HOME.all&&favs.length>8;
  box.innerHTML='<div class="hm-g">'+homeTiles().map(([k,l,v,s,bad])=>'<button type="button" class="hm-t'+(bad?' bad':'')+'" data-act="homeGo" data-arg="'+k+'"><small>'+l+'</small><b>'+esc(String(v))+'</b><span>'+esc(s)+'</span></button>').join('')+'</div>'
    +(favs.length?'<div class="hm-h"><b>'+(en?'Favourites':'Favoritas')+'</b><small>'+(en?'Tap to copy':'Toca para copiar')+'</small></div><div class="hm-f">'+(few?favs.slice(0,8):favs).map(e=>{const i=avnIcon(e);
      return '<button type="button" class="hm-fav" data-act="'+(e.pw?'avCopyPw':'avnOpen')+'" data-arg="'+esc(e.id)+'" aria-label="'+(e.pw?(en?'Copy the password of ':'Copiar a palavra-passe de '):en?'Open ':'Abrir ')+esc(e.name)+'">'+i+'<span>'+esc(e.name)+'</span></button>';}).join('')+'</div>'+(favs.length>8?'<button type="button" class="hm-all" data-act="homeFavs" aria-expanded="'+!few+'">'+(few?(en?'Show all '+favs.length:'Ver as '+favs.length):en?'Show fewer':'Ver menos')+'</button>':'')
      :vault.length?'<p class="hm-e">'+(en?'Mark accounts with ☆ Favourite to have them here, one tap away.':'Marca contas com ☆ Favorito para as teres aqui, a um toque.')+'</p>':'');
}
// os números rolam quando mudam (e a primeira vez, ao abrir o cofre)
avHook('homeRender','after',()=>document.querySelectorAll('#dash-home .hm-t').forEach(t=>{const b=t.querySelector('b');fxNum(b,t.dataset.arg,b.textContent);}));
function homeGo(k){
  if(k==='sec'){if(avIsDesk())openHealthCheck();else cvOpen('sec');}
  else if(k==='next')openCalendar();else if(k==='subs')openSubsScreen();else if(k==='docs')switchTab('docs');else if(k==='copy')openSettingsTab('dados');
}
function homeFavs(){HOME.all=!HOME.all;homeRender();const b=document.querySelector('.hm-all');if(b)b.focus({preventScroll:true});}
avAllow('homeGo','homeFavs');
avHook('lock','before',()=>{HOME.all=false;const b=document.getElementById('dash-home');if(b)b.innerHTML='';});
// 2FA na barra: acesa quando estás no 2FA (e o Cofre não)
avHook('renderTabNav','after',ctx=>{const t=ctx&&ctx.args?ctx.args[0]:null,b=document.getElementById('nav-2fa-btn'),c=document.getElementById('grp-btn-cofre');
  if(b)b.classList.toggle('active',t==='totp');if(c&&t==='totp')c.classList.remove('active');
  const tx=document.getElementById('nav-2fa-txt');if(tx)tx.textContent='2FA';});
