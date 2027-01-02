/* ══ v9.70 — PARTILHAR → AURORA VAULT · LER CÓDIGO DE BARRAS · LER VALIDADE (OCR) ══ */
async function avSharePurgeOld(){
  try{const c=await caches.open('av-share');const mr=await c.match('./__share/meta');if(!mr)return;
    let at=0;try{at=(await mr.json()).at||0;}catch(e){}
    if(Date.now()-at>3600000)for(const k of await c.keys())await c.delete(k);}catch(e){}
}
if(typeof caches!=='undefined')avSharePurgeOld();
async function avShareImport(){
  let c;
  try{c=await caches.open('av-share');}catch(e){return;}
  const mr=await c.match('./__share/meta');
  try{history.replaceState(null,'',location.pathname);}catch(e){}
  if(!mr)return;
  let meta=null;try{meta=await mr.json();}catch(e){}
  const files=[];
  if(meta&&Array.isArray(meta.files))for(const f of meta.files){try{const r=await c.match(f.key);if(r){const bl=await r.blob();files.push(new File([bl],f.name||'ficheiro',{type:f.type||bl.type||''}));}}catch(e){}}
  try{for(const k of await c.keys())await c.delete(k);}catch(e){}
  const ok=await avShareApply(meta,files);
  const sk=meta&&+meta.skipped||0;
  if(ok&&sk)setTimeout(()=>toast(avEn()?sk+' file(s) left out (too big).':sk+' ficheiro(s) ficaram de fora (grandes demais).'),2800);
}
/* Qualquer site (formulário para /share-target) ou app Android (Partilhar) consegue mandar coisas para aqui:
   nada entra no cofre sem a pessoa ver o que chegou e confirmar. */
function avShareSummary(meta,files,en){
  const clean=v=>String(v||'').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  const sz=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
  const out=files.slice(0,10).map(f=>'• '+(clean(f.name).slice(0,80)||(en?'file':'ficheiro'))+' ('+sz(f.size||0)+')');
  const t=clean([meta&&meta.title,meta&&meta.text,meta&&meta.url].filter(Boolean).join(' — '));
  if(t)out.push((en?'Text: «':'Texto: «')+(t.length>160?t.slice(0,160)+'…':t)+'»');
  return out.join('\n');
}
/* O que chegou de «Partilhar → Aurora Vault» (browser: service worker; app Android: ver 30-app-android):
   ficheiros vão para Documentos; só texto vira uma nota. */
async function avShareApply(meta,files){
  const en=avEn();files=files||[];
  if(!files.length&&!(meta&&(meta.text||meta.url)))return false;
  const ok=await avConfirm((en?'Something was shared with Aurora Vault:\n\n':'Chegou uma partilha para a Aurora Vault:\n\n')+avShareSummary(meta,files,en)
    +(en?'\n\nOnly save it if you shared this yourself just now. Save to the vault?':'\n\nSó guardes se foste tu que partilhaste isto agora. Guardar no cofre?'));
  if(!ok){toast(en?'Share discarded — nothing was saved.':'Partilha descartada — nada foi guardado.');return false;}
  if(files.length){
    const made=[];
    for(const f of files){
      const data=await new Promise(res=>{const rd=new FileReader();rd.onload=()=>res(rd.result);rd.onerror=()=>res(null);rd.readAsDataURL(f);});if(!data)continue;
      const d={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),title:(f.name||'').replace(/\.[^.]+$/,'')||(en?'Shared document':'Documento partilhado'),cat:'outro',date:'',expiry:'',desc:((meta&&meta.text)||'').slice(0,500),folderId:null,file:{name:f.name,size:f.size,type:f.type,data},createdAt:Date.now()};
      documents.push(d);made.push(d);
    }
    if(!made.length)return false;
    try{logActivity('add',made.map(d=>d.title).join(', '),'📥');}catch(e){}
    markUnsaved();renderAll();switchTab('docs');
    setTimeout(()=>{try{openDocModal(made[0].id);}catch(e){}},300);
    toast(made.length===1?(en?'📥 Shared file saved in Documents — check the name and expiry.':'📥 Ficheiro partilhado guardado em Documentos — confirma o nome e a validade.'):(en?`📥 ${made.length} shared files saved in Documents.`:`📥 ${made.length} ficheiros partilhados guardados em Documentos.`));
  }else if(meta&&(meta.text||meta.url)){
    switchTab('notes');newNote();
    const n=notes.find(x=>x.id===editingNoteId);
    if(n){n.title=(meta.title||(en?'Shared':'Partilhado')).slice(0,80);n.body=[meta.text,meta.url].filter(Boolean).join('\n');try{showNoteEditor(n);renderNotesList();}catch(e){}}
    markUnsaved();toast(en?'📥 Shared text saved as a note.':'📥 Texto partilhado guardado numa nota.');
  }
  return true;
}

/* ── ④ ler o código de barras do cartão de loja ── */
let _avScan=null;
function avScanClose(){
  const s=_avScan;_avScan=null;
  if(s){s.stop=true;try{s.stream.getTracks().forEach(t=>t.stop());}catch(e){}}
  const o=document.getElementById('av-scan');if(o)o.remove();
}
async function avScanStore(){
  const en=avEn();
  if(!('BarcodeDetector' in window)){toast(en?'This browser can’t read barcodes — type the number.':'Este browser não lê códigos de barras — escreve o número.');return;}
  const want=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','code_93','itf','codabar','qr_code','data_matrix','pdf417','aztec'];
  let formats=want;try{const sup=await BarcodeDetector.getSupportedFormats();formats=want.filter(f=>sup.includes(f));}catch(e){}
  let det;try{det=new BarcodeDetector({formats});}catch(e){toast(en?'Barcode reading unavailable.':'Leitura de códigos indisponível.');return;}
  const o=document.createElement('div');o.id='av-scan';
  o.style.cssText='position:fixed;inset:0;z-index:400;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center';
  o.innerHTML='<video playsinline muted style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;left:8%;right:8%;top:38%;height:24%;border:2px solid rgba(201,168,76,.9);border-radius:14px;box-shadow:0 0 0 9999px rgba(0,0,0,.45)"></div><div style="position:absolute;top:calc(var(--sa-top) + 18px);left:0;right:0;text-align:center;color:#fff;font:600 .9rem system-ui;text-shadow:0 1px 6px #000">'+(en?'Point the camera at the card’s barcode':'Aponta a câmara ao código de barras do cartão')+'</div><button type="button" data-act="avScanClose" style="position:absolute;bottom:calc(var(--sa-bottom) + 26px);padding:12px 26px;border-radius:30px;border:1px solid rgba(255,255,255,.4);background:rgba(0,0,0,.55);color:#fff;font:600 .9rem system-ui">'+(en?'Cancel':'Cancelar')+'</button>';
  document.body.appendChild(o);
  const sw=document.createElement('div');sw.className='av-scan-wait';sw.setAttribute('role','status');sw.innerHTML='<i class="av-spin" aria-hidden="true"></i> '+(en?'Starting the camera…':'A iniciar a câmara…');o.appendChild(sw);
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});}
  catch(e){avScanClose();toast(en?'Camera not allowed — you can type the number.':'Sem autorização da câmara — podes escrever o número.');return;}
  if(!o.isConnected){stream.getTracks().forEach(x=>x.stop());return;}   // fechado enquanto a câmara abria: não fica ligada
  const v=o.querySelector('video');v.srcObject=stream;try{await v.play();}catch(e){}
  sw.remove();
  _avScan={stream,stop:false};const me=_avScan;
  const tick=async()=>{
    if(me.stop)return;
    try{const r=await det.detect(v);if(r&&r.length&&r[0].rawValue){avScanFill(r[0].rawValue);return;}}catch(e){}
    setTimeout(tick,180);
  };
  tick();
}
function avScanFill(raw){
  avScanClose();
  const en=avEn(),val=String(raw).trim(),inp=document.getElementById('sc-number');
  if(inp){inp.value=/^[\d\s-]+$/.test(val)?val.replace(/[\s-]/g,''):val;inp.dispatchEvent(new Event('input',{bubbles:true}));}
  try{navigator.vibrate&&navigator.vibrate(60);}catch(e){}
  toast((en?'✓ Code read: ':'✓ Código lido: ')+val);
}
(function(){
  if(typeof openStoreModal!=='function')return;
  avHook('openStoreModal','after',()=>{const b=document.getElementById('sc-scan-btn');if(b){b.style.display=('BarcodeDetector' in window)?'block':'none';b.textContent=avEn()?'📷 Scan with the camera':'📷 Ler com a câmara';}});
})();

/* ── ⑤ ler a validade de uma foto (OCR local, motor descarregado 1× e guardado offline) ──
   Leitor, motor e dicionários (português e inglês) vêm deste site (vendor/), nunca de servidores de terceiros:
   é código que corre com o cofre aberto, por isso tem de ser exatamente a versão testada. */
const AV_OCR_DIR='vendor/tesseract-5.1.1/';
const AV_OCR_URL=AV_OCR_DIR+'tesseract.min.js';
function avWasmSimd(){try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));}catch(e){return false;}}
async function avOcrWorker(logger){
  const T=await avLoadTesseract(),base=new URL(AV_OCR_DIR,location.href).href;
  return T.createWorker(['por','eng'],1,{
    workerPath:base+'worker.min.js',workerBlobURL:false,
    corePath:base+(avWasmSimd()?'tesseract-core-simd-lstm.js':'tesseract-core-lstm.js'),
    langPath:base.replace(/\/$/,''),gzip:true,
    ...(logger?{logger}:{})
  });
}
let _avTess=null;
function avLoadTesseract(){
  if(window.Tesseract)return Promise.resolve(window.Tesseract);
  if(_avTess)return _avTess;
  _avTess=new Promise((res,rej)=>{const s=document.createElement('script');s.src=AV_OCR_URL;s.async=true;s.onload=()=>window.Tesseract?res(window.Tesseract):rej(new Error('load'));s.onerror=()=>{_avTess=null;s.remove();rej(new Error('load'));};document.head.appendChild(s);});
  return _avTess;
}
const AV_MON={jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12};
function avFindExpiry(text){
  if(!text)return null;
  const t=String(text).replace(/(?<=\d)[oO]|[oO](?=\d)/g,'0').replace(/(?<=\d)[lI|]|[lI|](?=\d)/g,'1');
  const lines=t.split(/\r?\n/),today=new Date();today.setHours(0,0,0,0);
  const KEY=/(v[aá]lid|validade|expir|until|at[eé]\b|date of expiry|expiry|4\s?b\b|caduc)/i,BAD=/(nasc|birth|emiss|issue|emitid|4\s?a\b|\b3\b)/i;
  const out=[];
  const push=(d,m,y,li)=>{y=+y;if(y<100)y+=2000;d=+d;m=+m;if(m<1||m>12||d<1||d>31||y<1990||y>2099)return;const dt=new Date(y,m-1,d);if(dt.getMonth()!==m-1)return;
    const ctx=(lines[li]||'')+' '+(lines[li-1]||'');let s=0;if(KEY.test(ctx))s+=3;if(BAD.test(lines[li]||''))s-=3;if(dt>=today)s+=1;else s-=2;out.push({dt,s});};
  lines.forEach((ln,i)=>{
    let m;const re=/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4}|\d{2})(?!\d)/g;
    while((m=re.exec(ln)))push(m[1],m[2],m[3],i);
    const re2=/(?<!\d)(\d{2})\s(\d{2})\s(\d{4})(?!\d)/g;while((m=re2.exec(ln)))push(m[1],m[2],m[3],i);
    const re3=/(\d{1,2})\s*([A-Za-zÀ-ú]{3})[A-Za-zÀ-ú\/]*\s*(\d{4}|\d{2})(?!\d)/g;
    while((m=re3.exec(ln))){const mo=AV_MON[m[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')];if(mo)push(m[1],mo,m[3],i);}
  });
  if(!out.length)return null;
  out.sort((a,b)=>b.s-a.s||b.dt-a.dt);
  const d=out[0].dt,z=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());
}
// O leitor descarrega-se uma vez (depois vem da memória). Os tamanhos são os dos ficheiros de vendor/: há um teste que os confirma
const AV_OCR_SIZE={'tesseract.min.js':66695,'worker.min.js':123724,'tesseract-core-simd-lstm.js':124396,'tesseract-core-simd-lstm.wasm':2859709,'tesseract-core-lstm.js':124391,'tesseract-core-lstm.wasm':2859424,'por.traineddata.gz':1392239,'eng.traineddata.gz':2952873};
async function avOcrFetch(w){
  const core=avWasmSimd()?'tesseract-core-simd-lstm':'tesseract-core-lstm',list=['tesseract.min.js','worker.min.js',core+'.js',core+'.wasm','por.traineddata.gz','eng.traineddata.gz'];
  const total=list.reduce((s,f)=>s+AV_OCR_SIZE[f],0);let base=0;
  for(const f of list){
    const r=await dDown({signal:w.signal,set:n=>w.set(Math.min(base+n,total),total)})(AV_OCR_DIR+f,{});
    if(!r.ok)throw new Error('load');
    await r.arrayBuffer();base+=AV_OCR_SIZE[f];
  }
}
// lê uma foto com o progresso à vista; cancelar para mesmo o leitor
async function avOcrRead(data,w){
  const en=avEn();let worker=null;
  const stop=new Promise((_,rej)=>{const f=()=>rej(new Error('cancelado'));if(w.signal.aborted)f();else w.signal.addEventListener('abort',f,{once:true});});stop.catch(()=>{});
  try{
    w.say(en?'Getting the reader (downloaded only once)…':'A preparar o leitor (só se descarrega uma vez)…');
    try{await avOcrFetch(w);}catch(e){if(w.cancelled)throw e;if(!navigator.onLine&&!window.Tesseract)throw new Error('load');}   // já guardado de outra forma: o leitor ainda pode abrir
    w.set(0,0);w.say(en?'Opening the reader…':'A abrir o leitor…');
    const making=avOcrWorker(m=>{if(m&&m.status==='recognizing text')w.set(m.progress||0,1,'%');});
    making.then(x=>{if(w.cancelled)x.terminate();}).catch(()=>{});
    worker=await Promise.race([waitLimit(making,60000),stop]);
    w.say(en?'Reading the photo…':'A ler a foto…');
    const r=await Promise.race([waitLimit(worker.recognize(data),90000),stop]);
    return (r&&r.data&&r.data.text)||'';
  }finally{if(worker)try{worker.terminate();}catch(e){}}
}
function avOcrErr(e){
  const en=avEn(),m=e&&e.message;
  return !navigator.onLine||m==='load'?(en?'No Internet: the reader has to be downloaded once (about 7 MB).':'Sem internet: o leitor tem de ser descarregado uma vez (cerca de 7 MB).')
    :m==='tempo'?(en?'The photo is taking too long to read.':'A foto está a demorar demasiado a ler.'):(en?'Couldn’t read the photo.':'Não consegui ler a foto.');
}
let _avOcrW=null;
async function avOcrDoc(){
  const en=avEn(),st=document.getElementById('doc-ocr-status');
  const f=typeof pendingDocFile!=='undefined'?pendingDocFile:null;
  if(!f||!/^image\//.test(f.type||'')||!f.data){toast(en?'Attach a photo of the document first (JPG/PNG).':'Junta primeiro uma foto do documento (JPG/PNG).');return;}
  await waitBtn('doc-ocr-btn',async()=>{
    st.textContent='';st.style.display='block';
    const w=_avOcrW=waitBar(st,{text:en?'Getting ready…':'A preparar…',cancel:true}),here=()=>pendingDocFile===f;   // mudou de documento: o resultado já não é deste
    const say=m=>{w.end();if(here())st.textContent=m;};
    try{
      const d=avFindExpiry(await avOcrRead(f.data,w));
      if(!here()){w.end();return;}
      if(d){const inp=document.getElementById('doc-expiry');if(inp)inp.value=d;const p=d.split('-');say((en?'✓ Expiry found: ':'✓ Validade encontrada: ')+p[2]+'/'+p[1]+'/'+p[0]+(en?' — check it before saving.':' — confirma antes de gravar.'));}
      else say(en?'I couldn’t find an expiry date in this photo — fill it in by hand.':'Não encontrei uma data de validade nesta foto — preenche à mão.');
    }catch(e){if(w.cancelled||!here())w.end();else w.fail(avOcrErr(e),()=>avOcrDoc());}
  },{delay:0});
}
(function(){
  if(typeof openDocModal!=='function')return;
  const stop=()=>{if(_avOcrW){_avOcrW.abort();_avOcrW=null;}};avHook('openDocModal','before',stop);avHook('lock','before',stop);
  avHook('openDocModal','after',()=>{const b=document.getElementById('doc-ocr-btn'),s=document.getElementById('doc-ocr-status');if(b)b.textContent=avEn()?'🔍 Read the expiry from the photo':'🔍 Ler a validade da foto';if(s){s.style.display='none';s.textContent='';}});
})();


