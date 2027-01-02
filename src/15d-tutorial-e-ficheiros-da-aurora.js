/* ══ v9.74 — APRESENTAÇÃO ANIMADA DA AURORA (visita guiada) ══ */
// v13.19: segue a ordem do ecrã (baixo → cima), mostra os ícones novos da barra e «Saltar» passa só este passo
const AV_TOUR=[
 {k:'hello',t:['Olá! Sou a Aurora','Hi! I’m Aurora'],d:()=>['Tudo o que guardas aqui fica encriptado neste dispositivo e só tu o consegues abrir. Mostro-te o essencial em '+AV_TOUR.length+' passos — podes saltar qualquer um.','Everything you store here is encrypted on this device and only you can open it. I’ll show you the essentials in '+AV_TOUR.length+' steps — skip any you like.']},
 {k:'add',el:()=>avIsDesk()?document.getElementById('tb-add'):document.getElementById('av-fab-add'),t:['Tudo começa aqui: ＋ Adicionar','Everything starts here: ＋ Add'],d:['Palavras-passe, cartões, documentos, notas, códigos 2FA… Em cada área, este botão já sabe o que queres criar.','Passwords, cards, documents, notes, 2FA codes… In each area this button already knows what you want to create.'],task:['Toca no ＋ e guarda a tua primeira palavra-passe. Eu espero','Tap ＋ and save your first password. I’ll wait'],go:()=>avAddType('password'),check:s=>(typeof vault!=='undefined'?vault.length:0)>s.v0},
 {k:'tabs',el:()=>{const g=document.getElementById('grp-btn-dashboard'),tb=g&&g.parentElement;return avtVisible(tb)?tb:(document.getElementById('sk-bnav')||tb);},t:['As tuas áreas','Your areas'],d:()=>avBnavOn()?['Início, Cofre e 2FA estão sempre aqui em baixo. Cartões, documentos e o resto estão em «Mais».','Home, Vault and 2FA are always down here. Cards, documents and the rest are under «More».']:['Cofre (palavras-passe e 2FA), Cartões, Documentos, Bens e datas, Arquivo… Clica numa para a abrir.','Vault (passwords and 2FA), Cards, Documents, Assets & dates, Archive… Click one to open it.']},
 {k:'aurora',el:()=>{const l=document.querySelector('.aur-launch'),f=document.getElementById('aurora-fab');return avtVisible(l)?l:avtVisible(f)?f:(document.querySelector('.sk-bn-aur')||f);},t:['Fala comigo','Talk to me'],d:['Pede-me coisas por palavras: «qual o meu NIF?», «o que expira este mês?». E carrega ficheiros com o clipe — eu arrumo-os onde disseres.','Ask me things in plain words: “what’s my tax number?”, “what expires this month?”. And upload files with the paperclip — I’ll put them where you say.']},
 {k:'search',el:()=>avIsDesk()?document.getElementById('search-input'):document.getElementById('tb-search-btn'),t:['Pesquisa tudo','Search everything'],d:['Palavras-passe, documentos, cartões, notas… escreve e encontras em segundos.','Passwords, documents, cards, notes… type and find it in seconds.']},
 {k:'calendar',el:()=>document.getElementById('cal-topbar-btn'),t:['Calendário','Calendar'],d:['Validades, renovações, garantias e datas importantes, mês a mês — tudo o que guardaste com data aparece aqui.','Expiry dates, renewals, warranties and important dates, month by month — everything you saved with a date shows up here.']},
 {k:'privacy',el:()=>document.getElementById('privacy-btn'),t:['Modo de privacidade','Privacy mode'],d:()=>avtVisible(document.getElementById('privacy-btn'))?['O olho esconde os valores do ecrã — útil em público. Para ver um, toca e mantém.','The eye hides values on screen — handy in public. To see one, touch and hold.']:['No menu da roda dentada, «Modo de privacidade» esconde os valores do ecrã — passa o rato por cima para ver um.','In the gear menu, «Privacy mode» hides values on screen — hover to see one.']},
 {k:'saved',el:()=>document.getElementById('tb-save-state'),t:['Grava sozinho','Saves by itself'],d:['Verde: está tudo guardado. Amarelo: ainda está a gravar ou a enviar para o Google Drive — espera que volte a verde antes de fechar a app.','Green: everything is saved. Yellow: still saving or sending to Google Drive — wait for green before closing the app.']},
 {k:'more',el:()=>document.getElementById('tb-more-btn'),t:['Definições e opções','Settings & options'],d:['Segurança (PIN e impressão digital), cópias de segurança, Google Drive, idioma — e esta visita guiada, para a veres outra vez.','Security (PIN and fingerprint), backups, Google Drive, language — and this guided tour, to see it again.']},
 {k:'lock',el:()=>document.querySelector('.topbar-actions .tb-lock-btn'),t:['Bloquear','Lock'],d:['Quando terminares, bloqueia. Para entrares mais depressa, ativa o PIN ou a impressão digital em Definições → Segurança.','When you’re done, lock it. To get in faster, turn on PIN or fingerprint in Settings → Security.']}
];
const AVT={on:false,i:0,st:{},typ:0,poll:0,paused:false};
function avtReduce(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
// a visita guiada está nos «Primeiros passos», no menu da roda dentada (v13.19) e em Definições › Sobre; a Aurora também a abre com «tutorial»
function avHelpTour(){try{closeSettings();}catch(e){}setTimeout(avTourStart,260);}
avAllow('avHelpTour','avtPrev');
function avTourStart(){
  if(typeof masterKey==='undefined'||!masterKey)return;
  try{if(typeof aurClose==='function')aurClose(true);}catch(e){}
  try{avAddClose();tbCloseMore&&tbCloseMore();}catch(e){}
  document.querySelectorAll('.modal-overlay.open,[id$="-overlay"].open').forEach(o=>o.classList.remove('open'));
  try{if(avCurTab!=='dashboard')switchTab('dashboard');}catch(e){}
  window.scrollTo({top:0});
  let r=document.getElementById('avt-root');
  if(!r){r=document.createElement('div');r.id='avt-root';r.innerHTML='<div class="avt-block"></div><div class="avt-block"></div><div class="avt-block"></div><div class="avt-block"></div><div id="avt-spot" class="center"><i></i></div><div id="avt-bub" role="dialog" aria-live="polite"></div>';document.body.appendChild(r);}
  AVT.on=true;AVT.i=0;AVT.st={v0:typeof vault!=='undefined'?vault.length:0};AVT.paused=false;r.classList.remove('paused');
  try{localStorage.setItem('av_tour_offered','1');}catch(e){}
  document.addEventListener('keydown',avtKey,true);window.addEventListener('resize',avtPlace);
  clearInterval(AVT.poll);AVT.poll=setInterval(avtTick,450);
  avtRender();
}
function avtKey(e){if(!AVT.on||AVT.paused)return;if(e.key==='Escape'){e.preventDefault();avTourEnd();}else if(e.key==='ArrowRight'||e.key==='Enter'){const a=document.activeElement;if(a&&(/INPUT|TEXTAREA/.test(a.tagName)||(e.key==='Enter'&&a.closest&&a.closest('#avt-bub button'))))return;e.preventDefault();avtNext();}else if(e.key==='ArrowLeft'){e.preventDefault();avtPrev();}}
function avtVisible(el){if(!el)return false;const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0;}
function avtTarget(){const s=AV_TOUR[AVT.i];if(!s||!s.el)return null;const el=s.el();if(!avtVisible(el))return null;return el.getBoundingClientRect();}
function avtPlace(){
  if(!AVT.on)return;
  const spot=document.getElementById('avt-spot'),bub=document.getElementById('avt-bub'),bl=document.querySelectorAll('#avt-root .avt-block');if(!spot||!bub)return;
  const W=innerWidth,H=innerHeight,r=avtTarget(),p=8;
  let sx,sy,sw,sh;
  if(r){sx=r.left-p;sy=r.top-p;sw=r.width+2*p;sh=r.height+2*p;spot.classList.remove('center');}
  else{sx=W/2;sy=H/2;sw=0;sh=0;spot.classList.add('center');}
  avtMove(spot,sx,sy,{width:sw+'px',height:sh+'px'});
  // bloqueia cliques fora do foco (o elemento em foco continua clicável)
  const box=[[0,0,W,Math.max(0,sy)],[0,sy+sh,W,Math.max(0,H-sy-sh)],[0,sy,Math.max(0,sx),sh],[sx+sw,sy,Math.max(0,W-sx-sw),sh]];
  bl.forEach((b,i)=>{const q=box[i];Object.assign(b.style,{left:q[0]+'px',top:q[1]+'px',width:q[2]+'px',height:q[3]+'px'});});
  const bw=bub.offsetWidth||370,bh=bub.offsetHeight||200;let bx,by;
  if(!r){bx=(W-bw)/2;by=(H-bh)/2;}
  else{
    bx=Math.min(W-bw-14,Math.max(14,r.left+r.width/2-bw/2));
    if(r.bottom+22+bh<H)by=r.bottom+22;else if(r.top-22-bh>0)by=r.top-22-bh;else{by=Math.max(14,(H-bh)/2);bx=r.left>W/2?Math.max(14,r.left-bw-24):Math.min(W-bw-14,r.right+24);}
  }
  avtMove(bub,Math.round(bx),Math.round(by));
}
// move com transform (sem relayout); a 1.ª vez aparece logo no sítio, sem voar desde o canto
function avtMove(el,x,y,extra){
  const first=!el.style.transform;if(first)el.style.transition='none';
  Object.assign(el.style,extra||{},{transform:'translate('+x+'px,'+y+'px)'});
  if(first){void el.offsetWidth;el.style.transition='';}
}
function avtRender(){
  const s=AV_TOUR[AVT.i],bub=document.getElementById('avt-bub');if(!s||!bub)return;
  const en=avEn(),last=AVT.i===AV_TOUR.length-1,task=s.task&&!(s.check&&s.check(AVT.st));
  bub.classList.remove('show');
  bub.innerHTML='<div class="avt-h"><i>'+avIco('brilho')+'</i><span>Aurora · '+(en?'step ':'passo ')+(AVT.i+1)+(en?' of ':' de ')+AV_TOUR.length+'</span><button class="avt-x" data-act="avTourEnd" aria-label="'+(en?'Leave the tour':'Sair da visita')+'" title="'+(en?'Leave the tour':'Sair da visita')+'">✕</button></div><div class="avt-t">'+avT(s.t)+'</div><div class="avt-d" id="avt-d"></div>'
   +(task?'<div class="avt-task">'+avT(s.task)+'</div>':'')
   +'<div class="avt-dots" aria-hidden="true">'+AV_TOUR.map((x,i)=>'<span class="'+(i===AVT.i?'on':(i<AVT.i?'ok':''))+'"></span>').join('')+'</div>'
   +'<div class="avt-f">'+(AVT.i>0?'<button class="avt-b avt-back" data-act="avtPrev" aria-label="'+(en?'Previous step':'Passo anterior')+'">←</button>':'')
   +(task?'<button class="avt-b" data-act="avtNext">'+(en?'Skip this step':'Saltar este passo')+'</button><button class="avt-b go" data-act="avtShowMe">'+(en?'Show me':'Mostra-me')+'</button>'
         :'<button class="avt-b go" data-act="avtNext">'+(last?(en?'Finish':'Terminar'):(en?'Next →':'Seguinte →'))+'</button>')+'</div>';
  avtPlace();requestAnimationFrame(()=>{avtPlace();bub.classList.add('show');});
  const d=document.getElementById('avt-d'),txt=avT(typeof s.d==='function'?s.d():s.d);clearInterval(AVT.typ);
  if(avtReduce()){d.textContent=txt;}else{let n=0;AVT.typ=setInterval(()=>{n+=3;d.textContent=txt.slice(0,n);if(n>=txt.length)clearInterval(AVT.typ);},16);}
  const f=bub.querySelector('.avt-b.go');if(f)f.focus({preventScroll:true});
}
function avtNext(){if(AVT.i<AV_TOUR.length-1){AVT.i++;avtRender();}else avTourFinish();}
function avtPrev(){if(AVT.i>0){AVT.i--;avtRender();}}
function avtShowMe(){const s=AV_TOUR[AVT.i];AVT.paused=true;AVT.pauseAt=Date.now();document.getElementById('avt-root').classList.add('paused');try{s.go();}catch(e){}}
function avtTick(){
  if(!AVT.on)return;
  const s=AV_TOUR[AVT.i],root=document.getElementById('avt-root');if(!root)return;
  const busy=!!document.querySelector('.modal-overlay.open,[id$="-overlay"].open,#av-add-pop.open,#note-editor.open');
  if(s&&s.check&&s.check(AVT.st)&&!busy){AVT.paused=false;root.classList.remove('paused');avtNext();return;}
  if(busy&&!AVT.paused){AVT.paused=true;AVT.pauseAt=Date.now();root.classList.add('paused');return;}
  if(!busy&&AVT.paused&&Date.now()-AVT.pauseAt>600){AVT.paused=false;root.classList.remove('paused');avtRender();return;}
  if(!AVT.paused)avtPlace();
}
function avTourFinish(){
  const en=avEn(),bub=document.getElementById('avt-bub');AVT.i=AV_TOUR.length;
  const spot=document.getElementById('avt-spot');spot.classList.add('center');
  bub.innerHTML='<div class="avt-h"><i>'+avIco('brilho')+'</i>Aurora</div><div class="avt-t">'+(en?'You’re ready':'Estás pronto')+'</div><div class="avt-d">'+(en?'That’s it! Whenever you need me, ask. To see this again: gear menu → Guided tour.':'É isto! Sempre que precisares, pergunta-me. Para veres isto outra vez: menu da roda dentada → Visita guiada.')+'</div><div class="avt-dots" aria-hidden="true">'+AV_TOUR.map(()=>'<span class="ok"></span>').join('')+'</div><div class="avt-f"><button class="avt-b" data-act="avTourStart">'+(en?'Again':'Repetir')+'</button><button class="avt-b go" data-act="avTourEnd">'+(en?'Done':'Terminar')+'</button></div>';
  avtPlace();
  try{localStorage.setItem('av_tour_done','1');}catch(e){}
  if(!avtReduce()){const cx=innerWidth/2,cy=innerHeight/2;for(let k=0;k<40;k++){const s=document.createElement('i');s.className='avt-star';const a=Math.random()*Math.PI*2,dist=120+Math.random()*260;s.style.left=cx+'px';s.style.top=cy+'px';s.style.setProperty('--dx',Math.cos(a)*dist+'px');s.style.setProperty('--dy',Math.sin(a)*dist+'px');s.style.animationDelay=(Math.random()*.25)+'s';document.body.appendChild(s);setTimeout(()=>s.remove(),1800);}}
}
function avTourEnd(){AVT.on=false;clearInterval(AVT.poll);clearInterval(AVT.typ);document.removeEventListener('keydown',avtKey,true);window.removeEventListener('resize',avtPlace);const r=document.getElementById('avt-root');if(r)r.remove();}
function avTourOffer(){
  if(AVT.on||typeof masterKey==='undefined'||!masterKey)return;
  try{if(localStorage.getItem('av_tour_offered')==='1')return;localStorage.setItem('av_tour_offered','1');}catch(e){}
  setTimeout(()=>{try{auroraOpen();AUR.lang=aurAppLang();aurSay(aurL('Olá! Queres que te mostre como funciona o cofre? Demora 2 minutos.','Hi! Would you like me to show you how the vault works? It takes 2 minutes.'),[{label:aurL('Sim, mostra-me','Yes, show me'),fn:()=>avTourStart()},{label:aurL('Agora não','Not now'),fn:()=>aurSay(aurL('Ok! Quando quiseres, escreve «tutorial».','Ok! Whenever you like, type “tutorial”.'))}]);}catch(e){}},900);
}
const AV_TOUR_RX=/\b(tutorial|apresentacao|visita guiada|tour|guia rapido)\b|como funciona (a app|isto|o cofre|a aplicacao)|mostra[- ]?me como (funciona|se usa)|ensina[- ]?me|show me around|how does (this|the app|it) work/;
(function(){
  aurStage('ficheiros-tutorial',50,(raw,next)=>{
    if(typeof avFileHandleText==='function'&&avFileHandleText(raw))return true;
    if(AV_TOUR_RX.test(aurNorm(raw||''))){const dl=aurDetectLang(raw);if(dl)AUR.lang=dl;aurSay(aurL('Vamos a isso!','Let’s go!'));setTimeout(avTourStart,500);return true;}
    return next(raw);});
  avHook('aurHelp','after',()=>{aurSay(aurL('Queres uma apresentação guiada? Escreve «tutorial». Para guardar ficheiros, usa o clipe ou arrasta-os para aqui.','Want a guided tour? Type “tutorial”. To store files, use the paperclip or drag them here.'),[{label:aurL('Ver a apresentação','Start the tour'),fn:()=>avTourStart()}]);});
})();


/* ══ v9.74 — AURORA RECEBE FICHEIROS: lê, propõe o destino, cria pastas e guarda (sempre com confirmação) ══ */
const AV_PDF_URL='vendor/pdfjs-3.11.174/pdf.min.js'; // alojado aqui (ver o OCR acima)
const AV_PDF_WORKER=new URL('vendor/pdfjs-3.11.174/pdf.worker.min.js',location.href).href;
let _avPdf=null;
function avLoadPdf(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  if(_avPdf)return _avPdf;
  _avPdf=new Promise((res,rej)=>{const s=document.createElement('script');s.src=AV_PDF_URL;s.async=true;s.onload=()=>{if(!window.pdfjsLib)return rej(new Error('load'));try{if(!pdfjsLib.GlobalWorkerOptions.workerSrc)pdfjsLib.GlobalWorkerOptions.workerSrc=AV_PDF_WORKER;}catch(e){}res(window.pdfjsLib);};s.onerror=()=>{_avPdf=null;s.remove();rej(new Error('load'));};document.head.appendChild(s);});
  return _avPdf;
}
async function avPdfText(dataUrl){
  const lib=await avLoadPdf();
  const buf=new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());
  const doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;let out='';
  for(let p=1;p<=Math.min(3,doc.numPages);p++){const pg=await doc.getPage(p);const tc=await pg.getTextContent();out+=tc.items.map(x=>x.str).join(' ')+'\n';}
  try{doc.destroy();}catch(e){}
  return out.slice(0,8000);
}
async function avOcrText(dataUrl){
  if(location.protocol==='file:')return ''; // aberta a partir de ficheiros (pen): o browser não deixa correr o OCR
  const w=await avOcrWorker();
  try{const r=await w.recognize(dataUrl);return (r&&r.data&&r.data.text)||'';}finally{try{await w.terminate();}catch(e){}}
}
const AVF_KINDS=[
 {k:'identidade',cat:'pessoal',rx:/cartao de cidadao|citizen card|passaporte|passport|carta de conducao|driving licen|bilhete de identidade|titulo de residencia/,t:['documento de identificação','ID document'],f:['identificacao','identidade','pessoal','documentos pessoais']},
 // o recibo de vencimento traz por lei a apólice do seguro de acidentes de trabalho: tem de ganhar ao «seguro»
 {k:'trabalho',cat:'trabalho',rx:/contrato de trabalho|recibo de (vencimento|remuneracao|ordenado|salario)|vencimento base|salario base|remuneracao base|liquido a receber|total liquido|entidade patronal|payslip|pay slip|employment contract/,t:['documento de trabalho','work document'],f:['trabalho','emprego','ordenados','vencimentos']},
 {k:'seguro',cat:'pessoal',rx:/apolice|seguro|seguradora|insurance|policy/,t:['apólice de seguro','insurance policy'],f:['seguros','seguro']},
 {k:'carro',cat:'pessoal',rx:/\b(iuc|inspecao|ipo|dua|livrete|imposto unico de circulacao|oficina|revisao do carro)\b/,t:['documento do carro','car document'],f:['carro','automovel','veiculo','viatura','carros']},
 {k:'fatura',cat:'outro',rx:/fatura|factura|invoice|recibo|receipt|talao|garantia|warranty|nota de credito/,t:['fatura / recibo','invoice / receipt'],f:['faturas','garantias','compras','recibos']},
 {k:'saude',cat:'saude',rx:/receita medica|analises|relatorio medico|consulta|hospital|clinica|vacina|atestado medico/,t:['documento de saúde','health document'],f:['saude','medico','medicos']},
 {k:'banco',cat:'banco',rx:/extrato|credito habitacao|emprestimo|contrato de credito|bank statement|mortgage|\biban\b/,t:['documento bancário','bank document'],f:['banco','bancos','financas']},
 {k:'impostos',cat:'juridico',rx:/\birs\b|autoridade tributaria|\bimi\b|declaracao de rendimentos|nota de liquidacao|tax return/,t:['documento de impostos','tax document'],f:['impostos','irs','financas']},
 {k:'casa',cat:'juridico',rx:/escritura|caderneta predial|licenca de utilizacao|contrato de arrendamento|condominio|projeto de arquitetura/,t:['documento da casa','home document'],f:['casa','habitacao']},
 {k:'escola',cat:'educacao',rx:/certificado de habilitacoes|diploma|matricula escolar|universidade|escola|certificado de formacao/,t:['documento de educação','education document'],f:['educacao','escola','formacao']}
];
const AVF={q:null};
function avFolderPath(id){const out=[];let f=docFolders.find(x=>x.id===id),guard=0;while(f&&guard++<20){out.unshift(f.name);f=docFolders.find(x=>x.id===f.parentId);}return out;}
function avToks(s){return aurNorm(s||'').replace(/[^a-z0-9]+/g,' ').split(' ').filter(t=>t.length>=3);}
function avFileSuggest(q){
  const nameT=new Set(avToks(q.files.map(f=>f.name).join(' ')+' '+(q.kind?q.kind.f.join(' '):'')));
  const folders=(typeof docFolders!=='undefined'?docFolders:[]).map(f=>{const path=avFolderPath(f.id);let s=0;path.forEach(seg=>avToks(seg).forEach(t=>{if(nameT.has(t))s+=2;if(q.kind&&q.kind.f.includes(t))s+=3;}));return {f,path,s};}).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||b.path.length-a.path.length).slice(0,2);
  const allT=new Set(avToks(q.files.map(f=>f.name).join(' ')+' '+(q.text||'').slice(0,1500)));
  const assetsM=(typeof assets!=='undefined'?assets:[]).map(a=>({a,s:avToks(a.name).filter(t=>allT.has(t)).length})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,1);
  return {folders,assetsM};
}
function avAssetLabelFull(a){const m={warranty:['Garantia','Warranty'],license:['Licença','Licence'],vehicle:['Veículo','Vehicle'],dates:['Data','Date']}[a.kind]||['Bem','Asset'];return avT(m)+' · '+a.name;}
async function avFilesReceive(list){
  const en=avEn(),files=[...(list||[])].filter(f=>f&&f.size>=0).slice(0,10);if(!files.length)return;
  try{auroraOpen();}catch(e){}AUR.lang=aurAppLang();
  const big=files.filter(f=>f.size>50*1048576);
  if(big.length){aurSay(aurL('Ficheiros acima de 50 MB não podem ir para o cofre: ','Files over 50 MB can’t go into the vault: ')+big.map(f=>'<b>'+esc(f.name)+'</b>').join(', ')+'.');}
  const ok=files.filter(f=>f.size<=50*1048576);if(!ok.length)return;
  AUR.out(ok.map(f=>'<span class="av-fchip"><b>'+esc(f.name)+'</b> <span class="a-dim">· '+(typeof formatFileSize==='function'?formatFileSize(f.size):Math.round(f.size/1024)+' KB')+'</span></span>').join(''),'me');
  const typing=AUR.out('','ai'),w=waitBar(typing,{text:aurL('A abrir os ficheiros…','Opening the files…'),cancel:true});
  const read=await Promise.all(ok.map(f=>new Promise(res=>{const r=new FileReader();r.onload=()=>res({name:f.name,type:f.type||'',size:f.size,data:r.result});r.onerror=()=>res(null);r.readAsDataURL(f);})));
  const fl=read.filter(Boolean);
  let text='';
  // lê cada ficheiro (PDF e fotos, no dispositivo): o texto fica guardado com o documento para a Aurora responder depois
  const todo=fl.slice(0,5);let k=0;
  w.say(fl.some(f=>/^image\//.test(f.type))?aurL('A ler (as fotos demoram uns segundos)…','Reading (photos take a few seconds)…'):aurL('A ler…','Reading…'));
  for(const f of todo){if(w.cancelled||!masterKey)break;if(todo.length>1)w.set(k,todo.length,'n');k++;try{const r=typeof avDocExtractText==='function'?await avDocExtractText(f):{text:''};f.text=r.text||'';f.src=r.src||'';text+=f.text+'\n';}catch(e){f.text=null;}}
  w.end();if(typing&&typing.remove)typing.remove();
  if(!masterKey)return;
  const nt=aurNorm(fl.map(f=>f.name.replace(/[_\-.]+/g,' ')).join(' ')+' '+text);
  const kind=AVF_KINDS.find(k=>k.rx.test(nt))||null;
  let expiry='';try{const d=text&&avFindExpiry(text);if(d)expiry=d;}catch(e){}
  AVF.q={files:fl,kind,text,expiry,plan:null,awaiting:true};
  avFileAsk();
}
function avFileAsk(){
  const q=AVF.q;if(!q)return;const en=avEn(),n=q.files.length;
  const sug=avFileSuggest(q),chips=[];
  sug.assetsM.forEach(x=>chips.push({label:aurL('Anexar a ','Attach to ')+avAssetLabelFull(x.a),fn:()=>avFilePlan({dest:{type:'asset',id:x.a.id}})}));
  sug.folders.forEach(x=>chips.push({label:aurL('Documentos','Documents')+' › '+x.path.join(' › '),fn:()=>avFilePlan({dest:{type:'doc',path:x.path}})}));
  chips.push({label:aurL('Documentos (sem pasta)','Documents (no folder)'),fn:()=>avFilePlan({dest:{type:'doc',path:[]}})});
  chips.push({label:aurL('Nova pasta…','New folder…'),fn:()=>{AVF.q.ask='folder';aurSay(aurL('Como se chama a pasta? Podes pôr subpastas: «Casa/Seguros».','What’s the folder called? You can nest: “Home/Insurance”.'));}});
  if(typeof assets!=='undefined'&&assets.length)chips.push({label:aurL('Anexar a um bem…','Attach to an asset…'),fn:()=>aurSay(aurL('A qual?','Which one?'),assets.slice(0,10).map(a=>({label:avAssetLabelFull(a),fn:()=>avFilePlan({dest:{type:'asset',id:a.id}})})))});
  if(!q.expiry&&q.files.length===1&&/^image\//.test(q.files[0].type)&&!q.files[0].text)chips.push({label:aurL('Ler validade da foto','Read expiry from photo'),fn:()=>avFileOcr()});
  chips.push({label:aurL('Cancelar','Cancel'),fn:()=>{AVF.q=null;aurSay(aurL('Ok, não guardei nada.','Ok, nothing was saved.'));}});
  const what=q.kind?aurL(' Parece '+(n>1?'ser ':'uma ')+'<b>'+q.kind.t[0]+'</b>.',' Looks like '+(n>1?'':'a ')+'<b>'+q.kind.t[1]+'</b>.'):'';
  const exp=q.expiry?aurL('\nEncontrei a validade <b>','\nI found the expiry <b>')+aurDate(q.expiry)+'</b>.':'';
  const heavy=q.files.reduce((s,f)=>s+f.size,0)>15*1048576?aurL('\nSão ficheiros grandes — o cofre fica mais pesado de gravar e sincronizar.','\nThese are large files — the vault gets heavier to save and sync.'):'';
  aurSay(aurL(n>1?'Recebi <b>'+n+' ficheiros</b>.':'Recebi <b>'+esc(q.files[0].name)+'</b>.',n>1?'I got <b>'+n+' files</b>.':'I got <b>'+esc(q.files[0].name)+'</b>.')+what+exp+heavy+aurL('\nOnde queres guardar?','\nWhere should I store it?')+'<div class="a-dim" style="margin-top:6px">'+aurL('Ou diz-me por palavras: <i>«cria a pasta Casa/Seguros e guarda lá, chama-lhe Apólice Casa»</i>','Or tell me: <i>“create the folder Home/Insurance and put it there, call it Home Policy”</i>')+'</div>',chips);
}
async function avFileOcr(){
  const q=AVF.q;if(!q)return;const bub=AUR.out('','ai'),w=waitBar(bub,{text:aurL('A ler a foto…','Reading the photo…'),cancel:true});
  try{const t=await avOcrRead(q.files[0].data,w);w.end();if(bub)bub.remove();if(AVF.q!==q)return;q.text=(q.text||'')+'\n'+t;const d=avFindExpiry(t);if(d){q.expiry=d;}const nt=aurNorm(t);if(!q.kind)q.kind=AVF_KINDS.find(k=>k.rx.test(nt))||null;}
  catch(e){if(AVF.q!==q||w.cancelled){w.end();if(bub)bub.remove();if(AVF.q!==q)return;}else{w.fail(avOcrErr(e),()=>{if(bub)bub.remove();avFileOcr();});return;}}
  avFileAsk();
}
function avFileParse(raw){
  const r=' '+raw.trim()+' ',n=aurNorm(raw),out={};
  const STOP='(?=\\s+(?:e|and)\\s+(?:guarda|guardar|guarde|p[õo]e|mete|coloca|save|put|store)|\\s*[,;.]|\\s+(?:chama|call|name|com\\s+(?:a\\s+)?validade|validade|v[aá]lid|expir)|\\s*$)';
  if(/^(cancela|cancelar|nao|não|esquece|cancel|no|stop)$/i.test(raw.trim()))return {cancel:true};
  let m;
  if((m=r.match(new RegExp('(?:cria|criar|crie|faz|faca|faça|nova|novo|create|make|new)\\s+(?:uma\\s+|a\\s+|the\\s+|a new\\s+)?(?:nova\\s+)?(?:pasta|folder)\\s+(?:chamada\\s+|called\\s+|com o nome\\s+|named\\s+)?[«"]?([^»",;]+?)[»"]?'+STOP,'i'))))out.dest={type:'doc',path:m[1].split(/\s*[\/›>]\s*/).filter(Boolean),create:true};
  else if((m=r.match(new RegExp('(?:documentos|documents)\\s*[›>\\/]\\s*([^,;]+?)'+STOP,'i'))))out.dest={type:'doc',path:m[1].split(/\s*[\/›>]\s*/).filter(Boolean)};
  else if((m=r.match(new RegExp('(?:na|numa|para a|em|dentro da|in|into|to)\\s+(?:the\\s+)?(?:pasta|folder)\\s+[«"]?([^»",;]+?)[»"]?'+STOP,'i'))))out.dest={type:'doc',path:m[1].split(/\s*[\/›>]\s*/).filter(Boolean)};
  else if((m=r.match(new RegExp('(?:garantia|ve[íi]culo|carro|mota|licen[cç]a|\\bbem\\b|\\bbens\\b|warranty|vehicle|\\bcar\\b|licen[cs]e|asset)s?\\s*(?:d[oa]s?|of|to|for)?\\s+([^,;]+?)'+STOP,'i')))&&/\b(anexa|anexar|junta|juntar|poe|mete|coloca|guarda|attach|add|put)\b/.test(n)){
    const w=aurNorm(m[1]);const kw=/garantia|warranty/.test(n)?'warranty':/veiculo|carro|mota|vehicle|\bcar\b/.test(n)?'vehicle':/licen/.test(n)?'license':null;
    let best=null,bs=0;(assets||[]).forEach(a=>{const s=avToks(a.name).filter(t=>w.includes(t)).length+(kw&&a.kind===kw?.5:0);if(s>bs){bs=s;best=a;}});
    if(!best&&kw){const k=(assets||[]).filter(a=>a.kind===kw);if(k.length===1)best=k[0];}
    out.dest=best?{type:'asset',id:best.id}:{type:'unknown',what:m[1]};
  }
  else if((m=r.match(new RegExp('(?:password|acesso|conta|entrada|account|entry)\\s*(?:d[oa]|of|to|for)?\\s+([^,;]+?)'+STOP,'i')))&&/\b(anexa|anexar|junta|juntar|attach)\b/.test(n)){
    const w=aurNorm(m[1]);let best=null,bs=0;(vault||[]).forEach(v=>{const s=avToks(v.name).filter(t=>w.includes(t)).length;if(s>bs){bs=s;best=v;}});
    out.dest=best?{type:'entry',id:best.id}:{type:'unknown',what:m[1]};
  }
  else if(/\b(sem pasta|na raiz|raiz|so nos documentos|nos documentos|no folder|root)\b/.test(n))out.dest={type:'doc',path:[]};
  if((m=r.match(/(?:chama[- ]?lhe|chama-se|com o nome|d[aá]-lhe o nome|t[íi]tulo|call it|name it|named|title)\s+[«"]?([^»",;]+?)[»"]?(?=\s*[,;.]|\s+(?:com|e|and|validade|v[aá]lid|expir|na|em|in|into)\b|\s*$)/i)))out.name=m[1].trim();
  if((m=n.match(/(?:validade|valido ate|valida ate|expira(?:\s+a|\s+em)?|expiry|expires|valid until)\s*:?\s*(.{4,40})/))){const d=aurParseDate(m[1]);if(d){const z=x=>String(x).padStart(2,'0');out.expiry=d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());}}
  return out;
}
function avFileHandleText(raw){
  const q=AVF.q;if(!q||!q.awaiting||!raw)return false;
  const dl=aurDetectLang(raw);if(dl)AUR.lang=dl;
  if(q.ask==='folder'){q.ask=null;const path=raw.split(/\s*[\/›>]\s*/).map(s=>s.trim()).filter(Boolean);if(path.length){avFilePlan({dest:{type:'doc',path,create:true}});return true;}}
  const p=avFileParse(raw);
  if(p.cancel){AVF.q=null;aurSay(aurL('Ok, não guardei nada.','Ok, nothing was saved.'));return true;}
  if(!p.dest&&!p.name&&!p.expiry)return false;
  if(p.dest&&p.dest.type==='unknown'){aurSay(aurL('Não encontrei «','I couldn’t find “')+esc(p.dest.what)+aurL('». Escolhe um destino:','”. Pick a destination:'));avFileAsk();return true;}
  avFilePlan(p);return true;
}
function avFilePlan(p){
  const q=AVF.q;if(!q)return;const plan=q.plan||{};
  if(p.dest)plan.dest=p.dest;if(p.name)plan.name=p.name;if(p.expiry)plan.expiry=p.expiry;
  if(!plan.dest)plan.dest={type:'doc',path:[]};if(!plan.expiry&&q.expiry)plan.expiry=q.expiry;
  q.plan=plan;
  const en=avEn(),n=q.files.length;let where='';
  if(plan.dest.type==='doc'){
    let parent=null,exists=true;for(const seg of plan.dest.path){const f=docFolders.find(x=>(x.parentId||null)===parent&&aurNorm(x.name)===aurNorm(seg));if(!f){exists=false;break;}parent=f.id;}
    where='<b>'+aurL('Documentos','Documents')+(plan.dest.path.length?' › '+plan.dest.path.map(esc).join(' › '):'')+'</b>'+(exists?'':' <span class="a-dim">('+aurL('pasta nova','new folder')+')</span>');
  }else if(plan.dest.type==='asset'){const a=assets.find(x=>x.id===plan.dest.id);where='<b>'+esc(a?avAssetLabelFull(a):'?')+'</b> <span class="a-dim">('+aurL('anexo','attachment')+')</span>';}
  else if(plan.dest.type==='entry'){const v=vault.find(x=>x.id===plan.dest.id);where='<b>'+esc(v?v.name:'?')+'</b> <span class="a-dim">('+aurL('anexo da palavra-passe','password attachment')+')</span>';}
  const nm=plan.dest.type==='doc'?(n===1?'• <b>'+esc(plan.name||q.files[0].name.replace(/\.[^.]+$/,''))+'</b> ('+esc(q.files[0].name)+')\n':'• <b>'+n+aurL(' ficheiros',' files')+'</b>\n'):'• '+q.files.map(f=>esc(f.name)).join(', ')+'\n';
  const ex=plan.expiry&&plan.dest.type!=='entry'?'• '+aurL('validade ','expiry ')+'<b>'+aurDate(plan.expiry)+'</b> — '+aurL('aviso-te antes de expirar','I’ll remind you before it expires')+'\n':'';
  aurSay(aurL('Vou guardar:\n','I’ll store:\n')+nm+'• '+aurL('em ','in ')+where+'\n'+ex+aurL('Confirmas?','Confirm?'),[{label:aurL('Confirmar','Confirm'),fn:()=>avFileSave()},{label:aurL('Mudar destino','Change destination'),fn:()=>{q.plan.dest=null;avFileAsk();}},{label:aurL('Cancelar','Cancel'),fn:()=>{AVF.q=null;aurSay(aurL('Ok, não guardei nada.','Ok, nothing was saved.'));}}]);
}
function avFileSave(){
  const q=AVF.q;if(!q||!q.plan)return;const plan=q.plan,en=avEn(),n=q.files.length;const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  let openFn=null,where='';
  if(plan.dest.type==='doc'){
    let parent=null;
    for(const seg of plan.dest.path){let f=docFolders.find(x=>(x.parentId||null)===parent&&aurNorm(x.name)===aurNorm(seg));if(!f){f={id:'f'+nid(),name:seg,icon:'📁',parentId:parent};docFolders.push(f);}parent=f.id;}
    const made=q.files.map(f=>{const d={id:nid(),title:(n===1&&plan.name)?plan.name:(f.name.replace(/\.[^.]+$/,'')||f.name),cat:(q.kind&&q.kind.cat)||'outro',date:'',expiry:n===1?(plan.expiry||''):'',desc:'',folderId:parent,file:{name:f.name,size:f.size,type:f.type,data:f.data},createdAt:Date.now()};documents.push(d);if(f.text!=null&&typeof avDocSetText==='function')avDocSetText(d,f.text,f.src);return d;});AVF.made=made.map(d=>d.id);
    where=aurL('Documentos','Documents')+(plan.dest.path.length?' › '+plan.dest.path.join(' › '):'');
    openFn=()=>{switchTab('docs');currentFolderId=parent;try{renderDocs();}catch(e){}setTimeout(()=>{try{openDocModal(made[0].id);}catch(e){}},200);};
  }else if(plan.dest.type==='asset'){
    const a=assets.find(x=>x.id===plan.dest.id);if(!a){aurSay(aurL('Esse bem já não existe.','That asset no longer exists.'));return;}
    a.attachments=(Array.isArray(a.attachments)?a.attachments:[]).concat(q.files.map(f=>({id:nid(),name:f.name,type:f.type,size:f.size,data:f.data})));
    if(plan.expiry&&'expiry' in a&&!a.expiry)a.expiry=plan.expiry;
    where=avAssetLabelFull(a);openFn=()=>{switchTab(a.kind);setTimeout(()=>{try{openAssetModal(a.kind,a.id);}catch(e){}},200);};
  }else if(plan.dest.type==='entry'){
    const v=vault.find(x=>x.id===plan.dest.id);if(!v){aurSay(aurL('Essa palavra-passe já não existe.','That password no longer exists.'));return;}
    v.attachments=(Array.isArray(v.attachments)?v.attachments:[]).concat(q.files.map(f=>({id:nid(),name:f.name,type:f.type,size:f.size,data:f.data})));
    where=v.name;openFn=()=>{try{openReadMode(v.id);}catch(e){}};
  }
  AVF.q=null;
  try{logActivity('add',q.files.map(f=>f.name).join(', '),'📎');}catch(e){}
  markUnsaved();try{renderAll();}catch(e){}
  aurSay('✓ '+aurL(n>1?'Guardei '+n+' ficheiros em <b>':'Guardado em <b>',n>1?'Stored '+n+' files in <b>':'Stored in <b>')+esc(where)+'</b>.',[{label:aurL('Abrir','Open'),fn:()=>{aurClose();openFn&&openFn();}}]);
  if(AVF.made&&typeof avDocAfterSave==='function'){const ids=AVF.made;AVF.made=null;avDocAfterSave(ids);}
}
(function(){
  function wire(){
    const panel=document.getElementById('aurora-panel'),send=document.getElementById('aurora-send');
    if(send&&!document.getElementById('aurora-clip')){
      const b=document.createElement('button');b.id='aurora-clip';b.type='button';b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>';
      const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.id='aurora-file';inp.style.display='none';inp.onchange=()=>{const f=inp.files;avFilesReceive(f);inp.value='';};
      b.onclick=()=>inp.click();send.parentNode.insertBefore(b,send);send.parentNode.appendChild(inp);
    }
    const c=document.getElementById('aurora-clip');if(c){const l=avEn()?'Upload files':'Carregar ficheiros';c.title=l;c.setAttribute('aria-label',l);}
    if(panel&&!panel.dataset.avDrop){
      panel.dataset.avDrop='1';let dc=0;
      panel.addEventListener('dragenter',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){dc++;panel.dataset.drop=avEn()?'Drop here to store in the vault':'Larga aqui para guardar no cofre';panel.classList.add('av-drop');}});
      panel.addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault();});
      panel.addEventListener('dragleave',()=>{dc=Math.max(0,dc-1);if(!dc)panel.classList.remove('av-drop');});
      panel.addEventListener('drop',e=>{if(!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();dc=0;panel.classList.remove('av-drop');avFilesReceive(e.dataTransfer.files);});
    }
  }
  avHook('auroraOpen','after',()=>wire());
  setInterval(()=>{try{if(document.getElementById('aurora-panel'))wire();}catch(e){}},1500);
})();


