/* ══ MOVIMENTO — o mesmo gesto curto em toda a app, sempre com ida e volta ══
   Janelas, perguntas e menus: só CSS (fim do styles.css). Aqui fica o que o CSS não faz sozinho:
   avOk      «✓» no botão, só depois de ter corrido mesmo bem
   avShift   as linhas de uma lista deslizam para o sítio novo quando uma sai, entra ou muda de lugar
   avGhost   imagem de um menu a sair, quando o menu verdadeiro já voltou para o sítio dele
   avEmpty   esvazia uma janela só depois de ela sair
   Nada disto atrasa um toque: o trabalho já está feito quando o efeito começa. Ao bloquear, nada fica a desaparecer. */
const AVM={tap:null,tapT:0,ok:new WeakMap(),cutT:0};
// fica em último para este gancho correr antes de todos os outros (os «before» correm do fim para o princípio)
avHook('lock','before',()=>{const h=document.documentElement;h.classList.add('av-cut');clearTimeout(AVM.cutT);AVM.cutT=setTimeout(()=>h.classList.remove('av-cut'),400);});
function avCut(){return document.documentElement.classList.contains('av-cut');}
function avEmpty(ov){
  if(skStill()||avCut()){ov.innerHTML='';return;}
  const box=ov.firstElementChild;   // se entretanto abriu outra pergunta, o conteúdo já é dela
  if(box){
    // enquanto sai é só imagem: não recebe teclas, e a palavra-passe escrita não espera pelo fim do efeito
    if(box.contains(document.activeElement))document.activeElement.blur();
    box.inert=true;
    if(ov.id==='av-auth')box.querySelectorAll('input').forEach(i=>{i.value='';});
    if(ov.id!=='avn-sheet')box.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));   // a pergunta seguinte tem campos com os mesmos nomes
  }
  setTimeout(()=>{if(box&&box.parentNode===ov&&!ov.classList.contains('open'))ov.innerHTML='';},240);
}
avHook('lock','before',()=>{['av-ask','av-auth','avn-sheet'].forEach(id=>{const o=document.getElementById(id);if(o&&!o.classList.contains('open'))o.innerHTML='';});});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,[role="button"],[data-act]');if(b&&!b.closest('#av-auth,#av-ask')){AVM.tap=b;AVM.tapT=performance.now();}},true);
function avGhost(el){
  if(skStill()||avCut()||document.hidden||!el.isConnected)return;
  const g=el.cloneNode(true);g.classList.add('out');g.inert=true;g.setAttribute('aria-hidden','true');g.removeAttribute('role');
  [g,...g.querySelectorAll('*')].forEach(e=>{e.removeAttribute('id');e.removeAttribute('data-act');});
  document.body.appendChild(g);setTimeout(()=>g.remove(),150);
}
avHook('lock','before',()=>document.querySelectorAll('body>.cbx-menu.out').forEach(g=>g.remove()));
function avOk(btn){
  if(typeof btn==='string')btn=document.getElementById(btn);
  if(!btn||!btn.isConnected||btn.classList.contains('av-busy'))return;
  clearTimeout(AVM.ok.get(btn));
  if(!btn.classList.contains('av-ok')){btn.style.setProperty('--av-c',getComputedStyle(btn).color);btn.classList.add('av-ok');fxMagOut(btn);fxCheck(btn);}
  AVM.ok.set(btn,setTimeout(()=>{btn.classList.remove('av-ok');fxUncheck(btn);if(!btn.classList.contains('av-busy'))btn.style.removeProperty('--av-c');},1100));
}
// o botão «Copiar» em que se tocou (copiar também acontece por atalhos e pela Aurora: aí não há botão para marcar)
function avOkCopy(){
  const b=AVM.tap;AVM.tap=null;
  if(b&&b.tagName==='BUTTON'&&/cop(y|i)/i.test([b.dataset.act,b.title,b.getAttribute('aria-label'),b.textContent].join(' ')))avOk(b);
}
const AVM_ROWS='#cards-grid .entry-card[id],.bank-card-wrap[id],.doc-card[data-k],.totp-card[data-k],.note-item[data-k],:is(.sub-row,.info-person,.asset-card,.wifi-row)[data-k]';
function avRows(){
  const m=new Map(),l=document.querySelectorAll(AVM_ROWS);if(l.length>400)return m;
  l.forEach(e=>{const r=e.getBoundingClientRect();if(r.height&&r.bottom>-200&&r.top<innerHeight+200)m.set(e.id||e.dataset.k,{e,x:r.left,y:r.top,w:r.width,h:r.height,over:!!e.closest('.modal-overlay'),p:e.parentElement});});
  return m;
}
// apagou-se algo: redesenha a lista dele e, se estiver à vista outro separador (Início, Arquivo…), esse também
function avRedraw(tab,draw){avShift(()=>{draw();if(avActiveTab()!==tab)renderAll();});}
function avShift(draw){
  if(skStill()||avCut()||document.hidden)return draw();
  // linhas acabadas de desenhar têm uma altura provisória (content-visibility): medidas assim, partiam todas do sítio errado
  const was=avRows(),h=document.documentElement;if(was.size){h.classList.add('av-meas');requestAnimationFrame(()=>requestAnimationFrame(()=>h.classList.remove('av-meas')));}
  const out=draw();if(!was.size)return out;
  const o={duration:220,easing:'cubic-bezier(.2,.8,.2,1)'};
  const now=avRows(),gone=[...was].filter(([k,w])=>!now.has(k)&&!w.e.isConnected).map(x=>x[1]);
  if(gone.length&&gone.length<4)Object.assign(o,{duration:FX_FOLD-60,delay:60,easing:'cubic-bezier(.45,0,.25,1)',fill:'backwards'});   // ao ritmo da dobra
  fxGone(gone,now.size);
  now.forEach((n,k)=>{
    const w=was.get(k);if(w&&w.e===n.e&&w.x===n.x&&w.y===n.y)return;
    if(!w)n.e.animate([{opacity:0},{opacity:1}],o);
    else if(w.x!==n.x||w.y!==n.y)n.e.animate([{transform:'translate('+(w.x-n.x)+'px,'+(w.y-n.y)+'px)'},{transform:'none'}],o);
  });
  return out;
}
/* ── Folhas que sobem de baixo: arrastam-se para baixo para fechar ──
   Só as que têm pega («+», separadores, detalhes da conta, «Mais»). As janelas com campos por preencher não: um gesto
   sem querer deitava fora o que se escreveu. Também vale arrastar no fundo escuro. */
const AVM_SHEETS=[['#av-add-pop.sheet.open',()=>avAddClose()],['#av-tabs-pop.sheet.open',()=>avTabsClose()],['#avn-sheet.open>.avn-sheet',()=>avnClose()],['.avn-sheet-ov:is(#cv-sheet,#cv-sec).open>.avn-sheet',()=>cvClose()],['#sk-more-overlay.open>.modal',()=>skMoreClose()],
  // a Aurora só pelo cabeçalho (o resto é a conversa, que se percorre); recolhida, puxar para cima volta a abri-la
  ['#aurora-panel.open',()=>auroraClose(),'.aurora-grab,.aurora-head',()=>document.getElementById('aurora-panel').classList.remove('min','has-new')]];
const AVM_D={el:null,close:null,up:null,base:0,y:0,x:0,dy:0,t:0,on:false};
function avSheetDrop(){const e=AVM_D.el;AVM_D.el=null;AVM_D.on=false;if(e){e.style.transition='';e.style.transform='';}}
document.addEventListener('touchstart',e=>{
  if(AVM_D.el)avSheetDrop();   // segundo dedo: larga
  if(e.touches.length!==1||!window.matchMedia||!matchMedia('(max-width:768px)').matches||avAskOpen())return;
  const f=AVM_SHEETS.map(([s,...r])=>[document.querySelector(s),...r]).find(([el])=>el);if(!f)return;
  const el=f[0],bar=f[2],dim=!bar&&e.target.classList&&(e.target.classList.contains('av-dim')||e.target===el.parentElement);
  if(bar?!aurIsMobile()||!(el.contains(e.target)&&e.target.closest(bar)):!dim&&!(el.contains(e.target)&&el.scrollTop<=0))return;   // com a lista a meio, o dedo serve para a percorrer
  const t=e.touches[0];const base=bar?new DOMMatrix(getComputedStyle(el).transform).f:0;
  Object.assign(AVM_D,{el,close:f[1],up:base>1?f[3]:null,base,x:t.clientX,y:t.clientY,dy:0,t:performance.now(),on:false});
},{passive:true});
document.addEventListener('touchmove',e=>{
  const D=AVM_D;if(!D.el)return;const t=e.touches[0],dy=t.clientY-D.y,dx=t.clientX-D.x;
  if(!D.on){
    if(Math.abs(dy)<8&&Math.abs(dx)<8)return;
    if((dy<=0&&!D.up)||Math.abs(dx)>Math.abs(dy)){D.el=null;return;}
    D.on=true;D.el.style.transition='none';
  }
  D.dy=Math.max(-D.base,dy);D.el.style.transform='translateY('+(D.base+D.dy)+'px)';
},{passive:true});
document.addEventListener('touchend',()=>{
  const D=AVM_D,el=D.el;if(!el)return;if(!D.on){D.el=null;return;}
  const far=Math.min(el.offsetHeight*.28,(el.offsetHeight-D.base)*.4),fast=Math.abs(D.dy)>24&&Math.abs(D.dy)/Math.max(1,performance.now()-D.t)>.5,go=D.dy>far||(D.dy>0&&fast),up=D.up&&(D.dy<-60||(D.dy<0&&fast))?D.up:null,close=D.close;
  el.style.transition='';void el.offsetHeight;   // a partir daqui desliza: para baixo se fecha, de volta ao sítio se não
  if(go)close();else if(up)up();
  avSheetDrop();
},{passive:true});
document.addEventListener('touchcancel',avSheetDrop,{passive:true});
avHook('lock','before',avSheetDrop);

/* fim da página no telemóvel: numa página que mal desliza (até 80 px) o «＋» fica à vista, e a última linha tem de acabar acima dele;
   nas outras o «＋» esconde-se ao descer */
function avFoot(){const b=document.body;b.classList.remove('av-short');if(document.documentElement.scrollHeight<=innerHeight+80)b.classList.add('av-short');}
{let r=0;const q=()=>{if(!r)r=requestAnimationFrame(()=>{r=0;if(masterKey)avFoot();});};
  avHook('tab','after',q);avHook('renderAll','after',q);addEventListener('resize',q);avHook('unlock','after',()=>setTimeout(q,700));
  // e sempre que o conteúdo muda de altura: os cartões acabam de se arrumar depois de a página aparecer, e a conta saía errada
  if(typeof ResizeObserver==='function'){const o=new ResizeObserver(q);document.querySelectorAll('#app .content').forEach(c=>o.observe(c));}}
