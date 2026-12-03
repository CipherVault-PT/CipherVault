/* ══ v9.95 — LEITOR DE QR HÍBRIDO: o do browser quando existe; a jsQR (incluída, funciona sem internet) nos outros (Chrome no Windows, iPhone…) ══ */
function avQrCanvasDetect(src){
  if(typeof jsQR!=='function')return [];
  const w0=src.videoWidth||src.width||0,h0=src.videoHeight||src.height||0;if(!w0||!h0)return [];
  const sc=Math.min(1,1000/Math.max(w0,h0)),w=Math.round(w0*sc),hh=Math.round(h0*sc);
  const c=avQrCanvasDetect._c||(avQrCanvasDetect._c=document.createElement('canvas'));c.width=w;c.height=hh;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0,w,hh);
  const r=jsQR(ctx.getImageData(0,0,w,hh).data,w,hh,{inversionAttempts:'attemptBoth'});
  return r&&r.data?[{rawValue:r.data}]:[];
}
// A biblioteca jsQR (130 KB) só é carregada quando o browser não tem leitor de QR próprio e é mesmo precisa
let _avJsQRP=null;
function avLoadJsQR(){
  if(typeof jsQR==='function')return Promise.resolve();
  if(_avJsQRP)return _avJsQRP;
  _avJsQRP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/jsqr.js?v=1.4.0';s.async=true;
    s.onload=()=>res();s.onerror=()=>{_avJsQRP=null;s.remove();rej(new Error('jsqr'));};document.head.appendChild(s);});
  return _avJsQRP;
}
function avMakeQrDetector(){
  let nat=null,n=0;try{if('BarcodeDetector' in window)nat=new BarcodeDetector({formats:['qr_code']});}catch(e){nat=null;}
  if(!nat)avLoadJsQR().catch(()=>{});
  return {async detect(src){
    if(nat){try{const r=await nat.detect(src);if(r&&r.length)return r;if(++n%3)return [];}catch(e){nat=null;}}
    try{await avLoadJsQR();}catch(e){return [];}
    return avQrCanvasDetect(src);
  }};
}
/* ══ v9.95 — IMPORTAR DO GOOGLE AUTHENTICATOR (QR «Transferir contas» → otpauth-migration) ══ */
const AV_GA={id:null,size:1,got:new Set(),accs:[]};
function avB32enc(bytes){const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,val=0,out='';for(const b of bytes){val=(val<<8)|b;bits+=8;while(bits>=5){out+=A[(val>>>(bits-5))&31];bits-=5;}val&=(1<<bits)-1;}if(bits>0)out+=A[(val<<(5-bits))&31];return out;}
function avPbRead(buf){let i=0;const out=[];const vi=()=>{let x=0,m=1,b;do{b=buf[i++];x+=(b&127)*m;m*=128;}while(b&128&&i<buf.length);return x;};
  while(i<buf.length){const key=vi(),f=Math.floor(key/8),t=key%8;
    if(t===0)out.push({f,v:vi()});else if(t===2){const len=vi();out.push({f,b:buf.subarray(i,i+len)});i+=len;}else if(t===1)i+=8;else if(t===5)i+=4;else break;}
  return out;}
function avGaParse(raw){
  const m=/^otpauth-migration:\/\/offline\?(?:.*&)?data=([^&]+)/i.exec(String(raw||'').trim());if(!m)return null;
  try{let b64=decodeURIComponent(m[1]).replace(/ /g,'+').replace(/-/g,'+').replace(/_/g,'/');while(b64.length%4)b64+='=';
    const bin=atob(b64),buf=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
    const td=new TextDecoder(),r={accs:[],size:1,index:0,id:0};
    for(const t of avPbRead(buf)){
      if(t.f===1&&t.b){const a={secret:'',name:'',issuer:'',algorithm:'SHA1',digits:6,type:'totp',counter:0};
        for(const q of avPbRead(t.b)){if(q.f===1&&q.b)a.secret=avB32enc(q.b);else if(q.f===2&&q.b)a.name=td.decode(q.b);else if(q.f===3&&q.b)a.issuer=td.decode(q.b);
          else if(q.f===4)a.algorithm=({1:'SHA1',2:'SHA256',3:'SHA512',4:'MD5'})[q.v]||'SHA1';else if(q.f===5)a.digits=q.v===2?8:6;else if(q.f===6)a.type=q.v===1?'hotp':'totp';else if(q.f===7)a.counter=q.v;}
        if(a.secret)r.accs.push(a);}
      else if(t.f===3)r.size=t.v||1;else if(t.f===4)r.index=t.v||0;else if(t.f===5)r.id=t.v||0;}
    return r.accs.length?r:null;
  }catch(e){return null;}
}
function avGaNorm(s){return String(s||'').toUpperCase().replace(/[\s=\-]/g,'');}
function avGaSplit(a){let svc=a.issuer||'',acc=a.name||'';if(acc.includes(':')){const p=acc.split(':');if(!svc)svc=p[0].trim();acc=p.slice(1).join(':').trim();}if(!svc){svc=acc||'Conta';acc='';}return {svc,acc};}
function avGaAdd(r){
  if(AV_GA.id!==r.id){AV_GA.id=r.id;AV_GA.size=r.size;AV_GA.got=new Set();AV_GA.accs=[];}
  AV_GA.got.add(r.index);const have=new Set(AV_GA.accs.map(a=>avGaNorm(a.secret)));
  r.accs.forEach(a=>{if(!have.has(avGaNorm(a.secret))){have.add(avGaNorm(a.secret));AV_GA.accs.push(a);}});
}
function avGaHandleRaw(raw){const r=avGaParse(raw);if(!r)return false;avGaAdd(r);avGaResults();return true;}
function avGaOv(){let o=document.getElementById('av-ga');if(!o){o=document.createElement('div');o.id='av-ga';o.onclick=e=>{if(e.target===o)avGaClose();};document.body.appendChild(o);}return o;}
function avGaClose(){const o=document.getElementById('av-ga');if(o){o.classList.remove('open');o.innerHTML='';}}
function avGaOpen(){
  const en=avEn();
  if(typeof totpRecWrap!=='undefined'&&totpRecWrap&&!totpUnlocked){toast(en?'Unlock the 2FA tab first.':'Desbloqueia primeiro a aba 2FA.');try{switchTab('totp');}catch(e){}return;}
  const o=avGaOv();
  o.innerHTML='<div class="av-ga-box"><button class="av-ga-x" data-act="avGaClose" aria-label="'+(en?'Close':'Fechar')+'">✕</button><h4>📲 '+(en?'Import from Google Authenticator':'Importar do Google Authenticator')+'</h4>'
   +'<div class="av-ga-sub">'+(en?'Brings all your 2FA codes at once. They keep working in Google Authenticator too.':'Traz todos os teus códigos 2FA de uma vez. Continuam a funcionar também no Google Authenticator.')+'</div>'
   +'<ol>'+(en?'<li>In <b>Google Authenticator</b>: menu <b>☰ → Transfer accounts → Export accounts</b>.</li><li>Pick the accounts → <b>Next</b>. A QR code appears (with many accounts, several).</li><li>Read each QR here.</li>':'<li>No <b>Google Authenticator</b>: menu <b>☰ → Transferir contas → Exportar contas</b>.</li><li>Escolhe as contas → <b>Seguinte</b>. Aparece um QR (com muitas contas, aparecem vários).</li><li>Lê cada QR aqui.</li>')+'</ol>'
   +'<div class="av-ga-warn">⚠ '+(en?'Is Authenticator on <b>this</b> phone? You can’t scan your own screen: open Aurora Vault on your <b>PC or another device</b> to read the QR.':'O Authenticator está <b>neste</b> telemóvel? Não consegues ler o teu próprio ecrã: abre o Aurora Vault no <b>PC ou noutro aparelho</b> para ler o QR.')+'</div>'
   +'<div class="av-ga-warn">🔐 '+(en?'<b>A photo of this QR holds ALL your 2FA codes.</b> Never send it by WhatsApp or email — move it by cable or directly between your devices, and <b>delete the photo</b> right after importing.':'<b>Uma foto deste QR contém TODOS os teus códigos 2FA.</b> Nunca a envies por WhatsApp nem por email — passa-a por cabo ou diretamente entre os teus aparelhos, e <b>apaga a foto</b> logo a seguir a importar.')+'</div>'
   +'<button class="av-ga-go" data-act="avGaScan">📷 '+(en?'Scan QR with the camera':'Ler QR com a câmara')+'</button>'
   +'<button class="av-ga-alt" data-click="av-ga-file">🖼️ '+(en?'Load a photo of the QR':'Carregar foto do QR')+'</button></div>';
  o.classList.add('open');
}
async function avGaFile(ev){
  const f=ev.target.files&&ev.target.files[0];ev.target.value='';if(!f)return;const en=avEn();
  try{const bmp=await createImageBitmap(f);const r=await avMakeQrDetector().detect(bmp);
    if(!r.length){toast(en?'No QR code found in that photo.':'Não encontrei nenhum QR nessa foto.');return;}
    if(!avGaHandleRaw(r[0].rawValue))toast(en?'That QR is not a Google Authenticator export.':'Esse QR não é uma exportação do Google Authenticator.');
  }catch(e){toast(en?'Could not read the photo.':'Não foi possível ler a foto.');}
}
function avGaResults(){
  const en=avEn(),o=avGaOv(),have=new Set((totp||[]).map(x=>avGaNorm(x.secret)));
  const cols=['#4a7bd8','#b3124d','#0a66c2','#2e9e47','#e2231a','#7b4ae2','#e07b1a','#127b7b'];
  const rows=AV_GA.accs.map((a,i)=>{const {svc,acc}=avGaSplit(a),dup=have.has(avGaNorm(a.secret)),bad=!otpAlgo(a.algorithm);
    const ini=svc.replace(/[^A-Za-zÀ-ÿ0-9 ]/g,'').split(/\s+/).filter(Boolean).map(w=>w[0]).join('').slice(0,2).toUpperCase()||'?';
    const col=cols[[...svc].reduce((s,c)=>s+c.charCodeAt(0),0)%cols.length];
    return '<label class="av-ga-row'+(dup||bad?' off':'')+'"><input type="checkbox" data-i="'+i+'"'+(dup||bad?' disabled':' checked')+' data-change="avGaCount"><span class="av-ga-ini" style="background:'+col+'">'+esc(ini)+'</span><span class="av-ga-tx"><b>'+esc(svc)+'</b><i>'+esc(acc||'—')+'</i></span>'
      +(dup?'<span class="av-ga-tag">'+(en?'already there':'já existe')+'</span>':bad?'<span class="av-ga-tag">'+(en?'not supported':'não suportado')+'</span>':'')+'</label>';}).join('');
  const more=AV_GA.got.size<AV_GA.size;
  o.innerHTML='<div class="av-ga-box"><button class="av-ga-x" data-act="avGaClose" aria-label="'+(en?'Close':'Fechar')+'">✕</button><h4>'+(en?'Found '+AV_GA.accs.length+' account'+(AV_GA.accs.length===1?'':'s'):'Encontrei '+AV_GA.accs.length+' conta'+(AV_GA.accs.length===1?'':'s'))+'</h4>'
   +'<div class="av-ga-ok">✓ '+(AV_GA.size>1?(en?'QR '+AV_GA.got.size+' of '+AV_GA.size+' read':'QR '+AV_GA.got.size+' de '+AV_GA.size+' lido'+(AV_GA.got.size>1?'s':''))+(more?(en?' — read the next one to bring the rest':' — lê o próximo para trazer o resto'):''):(en?'QR read':'QR lido'))+'</div>'
   +rows+'<div class="av-ga-sub" style="margin-top:10px">'+(en?'Accounts you already have stay out, so nothing is duplicated.':'As que já tens no cofre ficam de fora, para não duplicar.')+'</div>'
   +(more?'<button class="av-ga-alt" data-act="avGaScan">📷 '+(en?'Read the next QR':'Ler o próximo QR')+'</button>':'')
   +'<button class="av-ga-go" id="av-ga-imp" data-act="avGaImport"></button></div>';
  o.classList.add('open');avGaCount();
}
function avGaCount(){const b=document.getElementById('av-ga-imp');if(!b)return;const n=[...document.querySelectorAll('#av-ga input[type=checkbox]:checked')].length,en=avEn();
  b.disabled=!n;b.textContent=n?(en?'Import '+n+' account'+(n===1?'':'s'):'Importar '+n+' conta'+(n===1?'':'s')):(en?'Nothing to import':'Nada para importar');}
function avGaImport(){
  const en=avEn(),sel=[...document.querySelectorAll('#av-ga input[type=checkbox]:checked')].map(x=>AV_GA.accs[+x.dataset.i]).filter(Boolean);if(!sel.length)return;
  const have=new Set((totp||[]).map(x=>avGaNorm(x.secret)));let n=0;
  sel.forEach((a,k)=>{const s=avGaNorm(a.secret);if(have.has(s)||!otpAlgo(a.algorithm))return;have.add(s);const {svc,acc}=avGaSplit(a);
    totp.push({id:(Date.now()+k).toString(36)+Math.random().toString(36).slice(2,5),name:svc,account:acc,secret:s,type:a.type,algorithm:a.algorithm,digits:a.digits,period:30,counter:a.type==='hotp'?a.counter:null,recovery:'',createdAt:Date.now()});n++;});
  if(n){try{logActivity('add',(en?n+' 2FA codes (Google Authenticator)':n+' códigos 2FA (Google Authenticator)'),'🔢');}catch(e){}markUnsaved();try{renderTotp();}catch(e){}}
  AV_GA.id=null;AV_GA.accs=[];AV_GA.got=new Set();avGaClose();
  toast(n?(en?'✓ '+n+' account'+(n===1?'':'s')+' imported':'✓ '+n+' conta'+(n===1?'':'s')+' importada'+(n===1?'':'s')):(en?'Nothing new to import.':'Nada de novo para importar.'));
}
(function(){
  if(typeof handleScannedQr==='function'){const h0=handleScannedQr;handleScannedQr=function(raw){
    if(qrScanMode!=='gauth')return h0.apply(this,arguments);
    const r=avGaParse(raw||'');
    if(!r){const st=document.getElementById('qrscan-status');if(st)st.textContent=avEn()?'That QR is not a Google Authenticator export. Keep trying or cancel.':'Esse QR não é uma exportação do Google Authenticator. Tenta outro ou cancela.';return false;}
    closeQrScanner();avGaAdd(r);avGaResults();return true;};}
  if(typeof renderTotp==='function'){const rt=renderTotp;renderTotp=function(){const x=rt.apply(this,arguments);try{const en=avEn(),b=document.getElementById('totp-ga-btn'),locked=typeof totpRecWrap!=='undefined'&&totpRecWrap&&!totpUnlocked;
    if(b)b.style.display=(locked||presentationMode)?'none':'';const t1=document.getElementById('totp-ga-txt');if(t1)t1.textContent=en?'Import from Google':'Importar do Google';
    const t2=document.getElementById('tf-ga-txt');if(t2)t2.textContent=en?'Import everything from Google Authenticator':'Importar tudo do Google Authenticator';}catch(e){}return x;};}
})();

