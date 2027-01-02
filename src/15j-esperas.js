/* ══ ESPERAS — um componente para cada tipo, usado em toda a app ══
   waitBtn   rodinha dentro do botão: curto, sem mudar de tamanho; o botão não aceita segundo toque
   waitBar   barra com o progresso verdadeiro; sem total conhecido mostra só o texto (nunca uma percentagem inventada)
   waitSkel  linhas com a forma da lista que vem aí; só aparecem se demorar
   Se falhar, fica uma mensagem com «Tentar outra vez». Com menos movimento, nada roda nem desliza. */
const WAIT={btns:new WeakSet(),float:null};
function waitSay(t){   // leitores de ecrã
  let e=document.getElementById('av-wait-sr');
  if(!e){e=document.createElement('div');e.id='av-wait-sr';e.className='sr-only';e.setAttribute('role','status');document.body.appendChild(e);}
  e.textContent=t||'';
}
function waitSize(b){b=+b||0;const en=avEn(),l=en?'en-GB':'pt-PT';return b<1048576?Math.max(1,Math.round(b/1024)).toLocaleString(l)+' KB':(b/1048576).toLocaleString(l,{maximumFractionDigits:1,minimumFractionDigits:1})+' MB';}
// corre fn com a rodinha no botão. Um segundo toque enquanto espera não faz nada (devolve undefined)
// se fn devolver 'ok', o botão confirma com um «✓» curto
async function waitBtn(btn,fn,o){
  if(typeof btn==='string')btn=document.getElementById(btn);
  if(!btn)return fn();
  if(WAIT.btns.has(btn))return;
  const stop=waitOn(btn,o);
  try{const r=await fn();stop(r==='ok');return r;}finally{stop();}
}
// o mesmo, quando a espera é só uma parte da função: liga a rodinha e devolve a função que a desliga
function waitOn(btn,o){
  o=o||{};if(typeof btn==='string')btn=document.getElementById(btn);
  if(!btn||WAIT.btns.has(btn))return ()=>{};
  WAIT.btns.add(btn);btn.setAttribute('aria-busy','true');btn.setAttribute('aria-disabled','true');
  const t=setTimeout(()=>{
    btn.style.setProperty('--av-c',getComputedStyle(btn).color);btn.classList.add('av-busy');   // a rodinha é desenhada em CSS: mudar o texto do botão não a apaga
    waitSay(o.label||(avEn()?'Please wait…':'Aguarda um momento…'));
  },o.delay==null?150:o.delay);
  return ok=>{
    if(!WAIT.btns.has(btn))return;
    clearTimeout(t);WAIT.btns.delete(btn);btn.classList.remove('av-busy');btn.removeAttribute('aria-busy');btn.removeAttribute('aria-disabled');
    btn.style.removeProperty('--av-c');waitSay('');if(ok)avOk(btn);
  };
}
// prazo para o que não tem um próprio: nada fica à espera para sempre
function waitLimit(p,ms){let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error('tempo')),ms);})]).finally(()=>clearTimeout(t));}
// deixa o ecrã desenhar antes de um trabalho pesado que o prende
function waitPaint(){return new Promise(r=>{const t=setTimeout(r,120);requestAnimationFrame(()=>setTimeout(()=>{clearTimeout(t);r();},0));});}
/* waitBar(sítio,{text,cancel,keep,delay,inline}) — sítio: elemento, id, ou null para a faixa por cima da barra de baixo.
   Devolve set(feito,total[,'n'|'%']), say(texto), end(), done(texto), fail(texto,repetir), noCancel(), signal e cancelled. */
function waitBar(host,o){
  o=o||{};if(typeof host==='string')host=document.getElementById(host);
  if(host&&!o.inline&&!host.getClientRects().length&&!host.parentElement?.getClientRects().length)host=null;   // o ecrã já fechou
  const en=avEn(),ac=new AbortController(),float=!host;
  if(float){if(WAIT.float)WAIT.float.end();document.querySelectorAll('.av-wait.float.out').forEach(x=>x.remove());}
  const el=document.createElement('div');el.className='av-wait'+(float?' float':'');
  el.innerHTML='<div class="av-wait-top"><i class="av-spin" aria-hidden="true"></i><span class="av-wait-tx"></span><span class="av-wait-n"></span></div>'
    +'<div class="av-wait-tr" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden><i></i></div><div class="av-wait-b"></div>';
  const q=s=>el.querySelector(s),tx=q('.av-wait-tx'),n=q('.av-wait-n'),tr=q('.av-wait-tr'),bx=q('.av-wait-b');
  const btn=(t,fn,cls)=>{const b=document.createElement('button');b.type='button';b.className='av-wait-btn'+(cls||'');b.textContent=t;b.onclick=fn;bx.appendChild(b);return b;};
  let over=false,gone=false,last='',timer=0;const src=fxBarBtn();   // o botão em que se tocou também mostra o progresso
  const ctl={signal:ac.signal,cancelled:false,el,keep:!!o.keep,
    say(t){if(over||t===last)return;last=t;tx.textContent=t;tr.setAttribute('aria-label',t);if(el.isConnected)waitSay(t);},
    set(done,total,unit){
      if(over)return;done=Math.max(0,+done||0);total=+total||0;
      const f=unit==='n'?String:waitSize,ok=total>0&&done<=total;
      el.classList.toggle('bar',ok);tr.hidden=!ok;
      n.textContent=unit==='%'?(ok?Math.floor(done*100/total)+' %':''):ok?(unit==='n'?'':Math.floor(done*100/total)+' % · ')+f(done)+(en?' of ':' de ')+f(total):done?f(done):'';
      if(ok){const p=Math.floor(done*100/total);tr.setAttribute('aria-valuenow',p);tr.setAttribute('aria-valuetext',n.textContent);tr.firstElementChild.style.transform='scaleX('+done/total+')';el.classList.toggle('inbtn',fxBar(src,done/total));}
    },
    noCancel(){bx.innerHTML='';},
    abort(){if(!over&&!ctl.cancelled){ctl.cancelled=true;ac.abort();}ctl.end();},
    end(){if(gone)return;gone=over=true;clearTimeout(timer);waitSay('');fxBarEnd(src);
      if(float&&el.isConnected&&!skStill()&&!avCut()){el.classList.add('out');el.inert=true;setTimeout(()=>el.remove(),200);}else el.remove();
      if(WAIT.float===ctl){WAIT.float=null;document.body.classList.remove('av-wait-on');}},
    // correu bem e falta um passo fora da app: diz qual é durante uns segundos
    done(t,ms){if(over)return;clearTimeout(timer);fxBarEnd(src);show();bx.innerHTML='';n.textContent='';el.classList.remove('bar');el.classList.add('good');{const sp=el.querySelector('.av-spin');if(sp)fxCheck(sp);}tr.hidden=true;ctl.say(t);over=true;setTimeout(()=>ctl.end(),ms||6000);},
    fail(t,retry){
      if(over)return;clearTimeout(timer);fxBarEnd(src);show();el.classList.add('bad');el.classList.remove('bar');tr.hidden=true;n.textContent='';bx.innerHTML='';
      ctl.say(t);over=true;el.setAttribute('role','alert');
      const close=()=>ctl.end();
      if(retry)btn(avEn()?'Try again':'Tentar outra vez',()=>{close();retry();},' go');
      btn(avEn()?'Close':'Fechar',close);
    }};
  function show(){
    if(el.isConnected)return;
    if(float){document.body.appendChild(el);document.body.classList.add('av-wait-on');}else{host.querySelectorAll(':scope>.av-wait').forEach(x=>x.remove());host.appendChild(el);}
    waitSay(last);
  }
  if(float)WAIT.float=ctl;
  if(o.cancel)btn(en?'Cancel':'Cancelar',()=>{ctl.abort();if(typeof o.cancel==='function')o.cancel();});
  ctl.say(o.text||'');
  if(o.delay)timer=setTimeout(()=>{if(!over)show();},o.delay);else show();
  return ctl;
}
// linhas de espera numa lista; devolve a função que as tira. Só aparecem depois de 200 ms, para não piscar
function waitSkel(host,rows,label){
  if(typeof host==='string')host=document.getElementById(host);if(!host)return ()=>{};
  host.setAttribute('aria-busy','true');
  const t=setTimeout(()=>{
    host.innerHTML='<div class="av-skel" aria-hidden="true">'+'<div class="av-skel-r"><span><b></b><b></b></span><em></em></div>'.repeat(rows||3)+'</div>';waitSay(label||(avEn()?'Loading…':'A carregar…'));
  },200);
  return ()=>{
    clearTimeout(t);host.removeAttribute('aria-busy');waitSay('');
    if(host.querySelector('.av-skel')&&!skStill()){host.classList.add('fx-un');setTimeout(()=>host.classList.remove('fx-un'),480);}   // o brilho passa e deixa ficar o conteúdo
  };
}
// mensagem de erro no lugar de uma lista, com o botão para repetir
function waitListFail(host,text,retry){
  if(typeof host==='string')host=document.getElementById(host);if(!host)return;
  host.innerHTML='';const w=waitBar(host);w.fail(text,retry);const b=host.querySelectorAll('.av-wait-btn');if(retry&&b.length>1)b[b.length-1].remove();
}
avHook('lock','before',()=>{if(WAIT.float&&!WAIT.float.keep)WAIT.float.abort();});
