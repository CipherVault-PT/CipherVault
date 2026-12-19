/* ══ v9.94 — LIGAR A GOOGLE DRIVE NUM TOQUE (credencial do Aurora Vault) · GUIA PARA CREDENCIAL PRÓPRIA ══
   A credencial (Client ID) não é secreta: identifica a app junto da Google. Cada pessoa entra com a SUA conta e o cofre
   (encriptado) vai para a SUA Drive; o acesso é só ao ficheiro que a app cria (drive.file). Só funciona neste endereço. */
const AV_BUILTIN_CID='303044981135-58639c5nk2rrpv1njjoq4o5ht4vojde4.apps.googleusercontent.com';
const AV_BUILTIN_ORIGIN='https://ciphervault-pt.github.io';
function avBuiltinOk(){return avIsApp()||location.origin===AV_BUILTIN_ORIGIN;}
function avDriveQuickRender(){return avHooked('avDriveQuickRender',avDriveQuickRenderCore,this,arguments);}   // v13.15: extensível por avHook('avDriveQuickRender',…)
function avDriveQuickRenderCore(){
  const box=document.getElementById('drive-quick');if(!box)return;
  const en=avEn(),cid=(dCfg('cid')||'').trim(),fid=dCfg('fid'),official=avBuiltinOk(),tail=s=>'…'+s.replace('.apps.googleusercontent.com','').slice(-6);
  let o='';
  if(official&&!fid&&(!cid||cid===AV_BUILTIN_CID)){
    o+='<div class="dq-box"><b class="t">'+(en?'No Google Drive copy yet':'Ainda sem cópia na Google Drive')+'</b>'
      +'<p>'+(en?'One tap: sign in with <b>your</b> Google account and the vault (already encrypted) gets a copy in <b>your</b> Drive. Nobody else can access it.':'Um toque: entras com a <b>tua</b> conta Google e o cofre (já encriptado) passa a ter cópia na <b>tua</b> Drive. Mais ninguém lhe tem acesso.')+'</p>'
      +'<button class="dq-go" id="dq-go" data-act="avDriveQuick">☁️ '+(en?'Connect my Google Drive':'Ligar a minha Google Drive')+'</button>'
      +'<div class="dq-hint">'+(en?'Already have this vault in Drive on another device? Use «Use an existing Drive file» below instead.':'Já tens este cofre na Drive noutro dispositivo? Usa antes «Usar um ficheiro já existente na Drive», mais abaixo.')+'</div></div>';
  }
  if(official&&cid){
    if(cid===AV_BUILTIN_CID)o+='<div class="dq-ok">✓ '+(en?'Your credential matches the one the app offers to new users on this address.':'A tua credencial é a mesma que a app oferece a quem liga a Drive neste endereço.')+'</div>';
    else o+='<div class="dq-warn">⚠ '+(en?'The credential the app offers to new users (ends in '+tail(AV_BUILTIN_CID)+') differs from yours (ends in '+tail(cid)+'). If yours is the right one, send it to Claude as text.':'A credencial que a app oferece a quem liga a Drive pela primeira vez (termina em '+tail(AV_BUILTIN_CID)+') é diferente da tua (termina em '+tail(cid)+'). Se a tua é a correta, envia-a ao Claude em texto.')+'</div>';
  }
  const org=esc(location.origin);
  o+='<details class="dq-guide"'+(official?'':' open')+'><summary>'+(en?'Use my own credential (advanced)':'Usar uma credencial própria (avançado)')+'</summary><ol>'
    +(en?'<li>Create a project in Google Cloud and enable the <b>Google Drive API</b>.</li><li>In <b>OAuth consent screen</b>: type External, fill in the name and email, then <b>Publish app</b> (otherwise access expires every 7 days).</li><li>In <b>Credentials → Create credentials → OAuth client ID</b>: type <b>Web application</b>.</li><li>Under <b>Authorized JavaScript origins</b>, add: <code>'+org+'</code></li><li>Copy the <b>Client ID</b>, paste it in the field below → Save credential.</li>'
        :'<li>Cria um projeto na Google Cloud e ativa a <b>Google Drive API</b>.</li><li>Em <b>Ecrã de consentimento OAuth</b>: tipo Externo, preenche o nome e o email, e depois <b>Publicar app</b> (senão o acesso expira de 7 em 7 dias).</li><li>Em <b>Credenciais → Criar credenciais → ID de cliente OAuth</b>: tipo <b>Aplicação Web</b>.</li><li>Em <b>Origens JavaScript autorizadas</b>, junta: <code>'+org+'</code></li><li>Copia o <b>ID de cliente</b> e cola-o no campo abaixo → Guardar credencial.</li>')
    +'</ol><button class="dq-open" data-act="avDriveConsole">'+(en?'Open Google Cloud Console ↗':'Abrir a Google Cloud Console ↗')+'</button></details>';
  box.innerHTML=o;
  const st=document.getElementById('drive-state');
  if(st&&!cid&&official)st.textContent=en?'Not configured — tap «Connect my Google Drive».':'Por configurar — toca em «Ligar a minha Google Drive».';
}
async function avDriveQuick(){
  const inp=document.getElementById('drive-cid');if(inp)inp.value=AV_BUILTIN_CID;
  saveDriveCid();                 // o mesmo que colar a credencial e carregar em «Guardar credencial»…
  await driveFirstUpload();       // …e depois em «Enviar o cofre atual para o Drive» (pede confirmação e trata do envio)
  try{renderDriveSettings();}catch(e){}
}
function avDriveConsole(){window.open('https://console.cloud.google.com/apis/credentials','_blank','noopener');}
avHook('renderDriveSettings','after',()=>avDriveQuickRender());

