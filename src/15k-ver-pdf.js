/* ══ VER UM PDF DENTRO DA APP ══
   O browser do Android que corre a app não mostra PDFs: a janela ficava em branco. No telemóvel desenhamos as páginas com o
   pdf.js que já vem na app (nada sai do aparelho); no PC continua o leitor do browser. Só as páginas perto do ecrã ficam em memória. */
const PDFV={run:0,doc:null,io:null,z:1,t:0,pinch:null};
const PDFV_MAX=4;
function pdfOwn(){return avIsApp()||!avIsDesk()||navigator.pdfViewerEnabled===false;}
function pdfClose(){
  PDFV.run++;clearTimeout(PDFV.t);PDFV.pinch=null;
  if(PDFV.io)PDFV.io.disconnect();if(PDFV.doc)try{PDFV.doc.destroy();}catch(e){}
  PDFV.io=PDFV.doc=null;PDFV.z=1;
  const bar=document.getElementById('docview-bar');if(bar)bar.hidden=true;
}
avHook('lock','before',pdfClose);
async function pdfOpen(body,data){
  pdfClose();const run=PDFV.run,en=avEn();
  body.innerHTML='<div class="dv-wait" role="status"><i class="av-spin" aria-hidden="true"></i>'+(en?'Opening the PDF…':'A abrir o PDF…')+'</div>';
  let doc=null;
  try{
    const lib=await avLoadPdf(),buf=new Uint8Array(await (await fetch(data)).arrayBuffer());
    if(run!==PDFV.run)return;
    doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;
    const first=(await doc.getPage(1)).getViewport({scale:1});
    if(run!==PDFV.run){doc.destroy();return;}
    PDFV.doc=doc;
    body.innerHTML='<div class="dv-pgs">'+Array.from({length:doc.numPages},(_,i)=>'<div class="dv-pg" data-p="'+(i+1)+'" role="img" aria-label="'+(en?'Page ':'Página ')+(i+1)+'" style="aspect-ratio:'+first.width+'/'+first.height+'"></div>').join('')+'</div>';
    body.scrollTop=0;
    PDFV.io=new IntersectionObserver(L=>L.forEach(x=>{x.target.dataset.on=x.isIntersecting?'1':'';if(x.isIntersecting)pdfDraw(x.target);else{x.target._w=0;x.target.textContent='';}}),{root:body,rootMargin:'400px 0px'});
    body.querySelectorAll('.dv-pg').forEach(p=>PDFV.io.observe(p));
    document.getElementById('docview-bar').hidden=false;pdfBar();
  }catch(e){
    if(doc&&doc!==PDFV.doc)try{doc.destroy();}catch(_){}
    if(run!==PDFV.run)return;
    pdfClose();
    body.innerHTML=docNoPreview('pdf',en,e&&e.name==='PasswordException'
      ?(en?'This PDF is password-protected. Download it to open in another app.':'Este PDF tem palavra-passe. Transfere-o para o abrir noutra app.')
      :(en?'This PDF could not be shown here. Download it to open in another app.':'Não foi possível mostrar este PDF aqui. Transfere-o para o abrir noutra app.'));
  }
}
async function pdfDraw(el){
  const run=PDFV.run,doc=PDFV.doc,w=Math.min(3000,Math.round(el.clientWidth*Math.min(3,window.devicePixelRatio||1)));
  if(!doc||!w||el._w===w)return;el._w=w;
  const ok=()=>run===PDFV.run&&el._w===w&&el.dataset.on==='1';
  try{
    const pg=await doc.getPage(+el.dataset.p);if(!ok())return;
    const v1=pg.getViewport({scale:1}),v=pg.getViewport({scale:w/v1.width}),cv=document.createElement('canvas');
    cv.width=w;cv.height=Math.round(v.height);
    await pg.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;
    if(!ok())return;
    el.style.aspectRatio=v1.width+'/'+v1.height;el.replaceChildren(cv);   // só troca com a página pronta: ao ampliar não pisca
  }catch(e){if(ok())el._w=0;}
}
function pdfBar(){
  const b=document.getElementById('docview-body'),n=PDFV.doc?PDFV.doc.numPages:0;if(!n)return;
  const mid=b.getBoundingClientRect().top+b.clientHeight/2,pg=[...b.querySelectorAll('.dv-pg')].find(p=>p.getBoundingClientRect().bottom>mid);
  document.getElementById('docview-page').textContent=(pg?pg.dataset.p:n)+' / '+n;
  document.getElementById('docview-zoom').textContent=Math.round(PDFV.z*100)+' %';
  const[less,more]=document.querySelectorAll('#docview-bar button');less.disabled=PDFV.z<=1;more.disabled=PDFV.z>=PDFV_MAX;
}
// amplia à volta do ponto (x,y) da janela; sem ponto (botões), o cimo fica no sítio
function pdfSetZoom(z,x,y){
  const b=document.getElementById('docview-body'),g=b.querySelector('.dv-pgs');if(!g)return;
  z=Math.min(PDFV_MAX,Math.max(1,z));if(x==null){x=b.clientWidth/2;y=0;}
  const k=z/PDFV.z,l=(b.scrollLeft+x)*k-x,t=(b.scrollTop+y)*k-y;
  PDFV.z=z;g.style.width=z*100+'%';b.scrollLeft=l;b.scrollTop=t;pdfBar();
  clearTimeout(PDFV.t);PDFV.t=setTimeout(()=>b.querySelectorAll('.dv-pg[data-on="1"]').forEach(pdfDraw),160);
}
function pdfZoom(d){pdfSetZoom(PDFV.z*(d>0?1.5:1/1.5));}
avAllow('pdfZoom');
{const b=document.getElementById('docview-body');let r=0;
  const two=e=>{const[p,q]=e.touches,o=b.getBoundingClientRect();return {d:Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY),x:(p.clientX+q.clientX)/2-o.left,y:(p.clientY+q.clientY)/2-o.top};};
  b.addEventListener('scroll',()=>{if(PDFV.doc&&!r)r=requestAnimationFrame(()=>{r=0;pdfBar();});},{passive:true});
  b.addEventListener('touchstart',e=>{PDFV.pinch=PDFV.doc&&e.touches.length===2?{d:two(e).d||1,z:PDFV.z}:null;},{passive:true});
  b.addEventListener('touchmove',e=>{if(!PDFV.pinch||e.touches.length!==2)return;e.preventDefault();const t=two(e);pdfSetZoom(PDFV.pinch.z*t.d/PDFV.pinch.d,t.x,t.y);},{passive:false});
  b.addEventListener('touchend',()=>{PDFV.pinch=null;},{passive:true});
  addEventListener('resize',()=>{if(PDFV.doc)pdfSetZoom(PDFV.z);});}
