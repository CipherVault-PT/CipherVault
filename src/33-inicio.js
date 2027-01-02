/* ══ INÍCIO ══
   A joia do cofre, com uma frase que diz como ele está; as favoritas, que copiam a palavra-passe num toque; e, só quando há
   alguma coisa, o que falta tratar e o que vem a seguir. Escolhido pelo dono entre quatro desenhos (v13.36): saíram os quadrados
   com números e as subscrições, que ele segue pelas notificações. Tocar na joia abre a «Segurança do cofre». */
const HOME={all:false,due:false,raf:0,t:0,lit:0,lx:-.35,ly:-.45};
function homeState(){
  const en=currentLang==='en'?1:0,P=vault.filter(e=>!e.archived&&e.pw),S=(pt,e)=>en?e:pt;
  const d=driveOn(),l=avBkGet('av_off_copy'),n=l?Math.floor((Date.now()-l)/864e5):0;
  const copy=d?(avBkGet('av_bk_pend')?S('Há alterações por enviar para o Drive.','Some changes are waiting to go to Drive.'):S('Cópia no Drive em dia.','Drive copy up to date.')):l?S('Última cópia ','Last copy ')+avRelDays(-n,!!en)+'.':S('Ainda não tens cópia fora daqui.','No copy outside this device yet.');
  if(!P.length)return{t:S('O teu cofre está pronto','Your vault is ready'),s:S('Guarda a primeira conta no botão «+».','Save your first account with the “+” button.'),score:100};
  const seen={};P.forEach(e=>{seen[e.pw]=(seen[e.pw]||0)+1;});
  const leaks=leakedEntries().length,fix=P.filter(e=>getPwScore(e.pw)<2||isCommonPassword(e.pw)||seen[e.pw]>1).length,score=calcSecurityScore();
  if(leaks)return{bad:true,score,t:leaks===1?S('Uma palavra-passe exposta','One exposed password'):S(leaks+' palavras-passe expostas',leaks+' exposed passwords'),s:S('Apareceram em fugas conhecidas. Toca para as mudares.','Found in known breaches. Tap to change them.')};
  if(fix)return{score,t:S('Quase tudo em ordem','Almost all in order'),s:(fix===1?S('1 palavra-passe para melhorar. ','1 password to improve. '):S(fix+' palavras-passe para melhorar. ',fix+' passwords to improve. '))+copy};
  return{score,t:!d&&!l?S('Falta uma cópia','One thing missing: a copy'):S('Tudo em ordem','All in order'),s:S('Palavras-passe fortes. ','Strong passwords. ')+copy};
}
function homeRender(){return avHooked('homeRender',homeRenderCore,this,arguments);}
function homeRenderCore(){
  const box=document.getElementById('dash-home');if(!box)return;
  if(!masterKey&&!presentationMode){box.innerHTML='';return;}
  const en=currentLang==='en',favs=vault.filter(e=>e.fav&&!e.archived).sort((a,b)=>(a.order||0)-(b.order||0)),few=!HOME.all&&favs.length>8,st=homeState(),sig=skGet('av_sig','');
  let j=document.getElementById('hm-j');
  // a pedra só se constrói uma vez (ou quando muda o cofre): refazê-la a cada alteração interrompia a luz
  if(!j){box.innerHTML='<button type="button" class="hm-j" id="hm-j" data-act="homeSafe"><span class="sk-stage sk-joia"></span><span class="hm-jt"><b></b><small></small></span></button><div id="hm-rest"></div>';j=document.getElementById('hm-j');}
  const g=j.querySelector('.sk-joia');if(g.dataset.sig!==sig||!g.firstChild){g.dataset.sig=sig;g.innerHTML=skGemBuild(sig);}
  j.classList.toggle('bad',!!st.bad);j.querySelector('b').textContent=st.t;j.querySelector('small').textContent=st.s;j.setAttribute('aria-label',st.t+'. '+st.s+' '+(en?'Open vault security':'Abrir a segurança do cofre'));
  HOME.lit=st.score;homePaint();homeShine();
  document.getElementById('hm-rest').innerHTML=(favs.length?'<div class="hm-h"><b>'+(en?'Favourites':'Favoritas')+'</b><small>'+(en?'Tap to copy':'Toca para copiar')+'</small></div><div class="hm-f">'+(few?favs.slice(0,8):favs).map(e=>'<button type="button" class="hm-fav" data-act="'+(e.pw?'avCopyPw':'avnOpen')+'" data-arg="'+esc(e.id)+'" aria-label="'+(e.pw?(en?'Copy the password of ':'Copiar a palavra-passe de '):en?'Open ':'Abrir ')+esc(e.name)+'">'+avnIcon(e)+'<span>'+esc(e.name)+'</span></button>').join('')+'</div>'+(favs.length>8?'<button type="button" class="hm-all" data-act="homeFavs" aria-expanded="'+!few+'">'+(few?(en?'Show all '+favs.length:'Ver as '+favs.length):en?'Show fewer':'Ver menos')+'</button>':'')
      :vault.length?'<p class="hm-e">'+(en?'Mark accounts with ☆ Favourite to have them here, one tap away.':'Marca contas com ☆ Favorito para as teres aqui, a um toque.')+'</p>':'')+'<div id="aur-alerts"></div>';
  aurAlertsRender();
}
// o que falta tratar (já passou, fugas, cópias) e o que vem a seguir. As palavras-passe fracas estão na joia e as subscrições no «Mais»
function aurAlertsRender(){
  const box=document.getElementById('aur-alerts');if(!box||!window.AV_LOADED)return;
  if(!masterKey){box.innerHTML='';return;}
  const en=avEn(),L=avAlertsModel().filter(a=>/^(bk|leak|doc|card|as):/.test(a.k)),now=L.filter(a=>a.n<0),next=L.filter(a=>a.n>=0).sort((a,b)=>a.n-b.n);
  AV_AL_RUN=[...now,...next];
  // o nome em cima e o que se passa por baixo: «Passaporte» / «Documento · expirou há 3 dias»
  const say=a=>{const m=/^<b>(.*?)<\/b> (.*)$/.exec(a.t);if(!m||!/^(doc|card|as):/.test(a.k))return[a.t.replace(/<\/?b>/g,''),esc(a.s||'')];const r=m[2];return[m[1],a.k[0]==='c'?r.charAt(0).toUpperCase()+r.slice(1):esc(a.s)+' · '+r];};
  const row=(a,i)=>'<div class="hm-rw'+(a.n<0?' bad':'')+'"><button type="button" class="hm-r" data-act="avAlGo" data-args="['+i+']">'+avIco(a.ic)+'<span><b>'+say(a)[0]+'</b><small>'+say(a)[1]+'</small></span>'+(a.n<0?'':'<i aria-hidden="true">›</i>')+'</button>'
    +(a.n<0?'<button type="button" class="hm-x" data-act="avAlX" data-args="['+i+']" data-ev-last title="'+(en?'Hide until tomorrow':'Esconder até amanhã')+'" aria-label="'+(en?'Hide until tomorrow':'Esconder até amanhã')+'">✕</button>':'')+'</div>';
  const part=(t,A,o,max)=>{if(!A.length)return'';const few=!HOME.due&&A.length>max;return'<div class="hm-h"><b>'+t+'</b></div><div class="hm-l">'+(few?A.slice(0,max):A).map((a,i)=>row(a,i+o)).join('')+'</div>'+(A.length>max?'<button type="button" class="hm-all" data-act="homeDue" aria-expanded="'+!few+'">'+(few?(en?'Show all '+A.length:'Ver os '+A.length):en?'Show fewer':'Ver menos')+'</button>':'');};
  box.innerHTML=part(en?'To sort out':'Para tratar',now,0,4)+part(en?'Coming up':'A seguir',next,now.length,3);
}
/* ── a luz da joia: um clarão que atravessa a pedra e depois descansa. Só com o Início à vista e nada por cima ── */
function homeGem(){return document.querySelector('#hm-j .sk-gem');}
function homePaint(){const g=homeGem();if(g)skGemLight(g,HOME.lx,HOME.ly,Math.round((+g.dataset.n||0)*HOME.lit/100));}
function homeLive(){return !!homeGem()&&!!masterKey&&!document.hidden&&avCurTab==='dashboard'&&!skStill()&&!document.querySelector('.modal-overlay.open');}
function homeShine(){
  clearTimeout(HOME.t);cancelAnimationFrame(HOME.raf);HOME.raf=0;
  if(!homeGem()||!masterKey||avCurTab!=='dashboard'||skStill())return;
  HOME.t=setTimeout(homeShine,7000);   // volta a passar daqui a pouco
  if(!homeLive())return;
  const t0=performance.now(),ms=2600;let last=0;
  const step=ts=>{
    if(!homeLive()){HOME.raf=0;return;}
    const k=Math.min(1,(ts-t0)/ms);
    if(ts-last>=40||k===1){last=ts;const a=-2.35+Math.PI*2*(k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2);HOME.lx=.72*Math.cos(a);HOME.ly=.66*Math.sin(a);homePaint();}
    HOME.raf=k<1?requestAnimationFrame(step):0;
  };
  HOME.raf=requestAnimationFrame(step);
}
avHook('tab','after',()=>homeShine());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)homeShine();});
new MutationObserver(()=>homePaint()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-skin']});   // as cores da pedra mudam com o estilo
function homeSafe(){openHealthCheck();}
function homeFavs(){HOME.all=!HOME.all;homeRender();const b=document.querySelector('.hm-all[data-act="homeFavs"]');if(b)b.focus({preventScroll:true});}
function homeDue(){HOME.due=!HOME.due;aurAlertsRender();}
avAllow('homeSafe','homeFavs','homeDue');
avHook('lock','before',()=>{HOME.all=HOME.due=false;clearTimeout(HOME.t);cancelAnimationFrame(HOME.raf);HOME.raf=0;const b=document.getElementById('dash-home');if(b)b.innerHTML='';});
// 2FA na barra: acesa quando estás no 2FA (e o Cofre não)
avHook('renderTabNav','after',ctx=>{const t=ctx&&ctx.args?ctx.args[0]:null,b=document.getElementById('nav-2fa-btn'),c=document.getElementById('grp-btn-cofre');
  if(b)b.classList.toggle('active',t==='totp');if(c&&t==='totp')c.classList.remove('active');
  const tx=document.getElementById('nav-2fa-txt');if(tx)tx.textContent='2FA';});
