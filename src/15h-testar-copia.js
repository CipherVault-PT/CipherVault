/* ══ «Testar a minha cópia» ══
   Abre um ficheiro .vault só para confirmar que a palavra-passe mestra o abre e contar o que tem. Nada do que lá está
   passa para o cofre aberto nem é guardado: ficam no ecrã os números, e o conteúdo decifrado é logo largado. */
const AV_CT={file:null,run:0};
const AV_CT_MAX_ITER=10e6;   // um ficheiro estragado (ou feito para isso) não deixa a app a calcular para sempre
const ctEl=id=>document.getElementById(id);
function ctTexts(){
  const en=avEn(),s=(id,t)=>{const e=ctEl(id);if(e)e.textContent=t;};
  s('copytest-open-btn',en?'Test my backup':'Testar a minha cópia');
  s('copytest-open-desc',en?'Checks that a .vault file opens with your password. Your vault is not touched.':'Confirma que um ficheiro .vault abre com a tua palavra-passe. O teu cofre não é tocado.');
  s('copytest-title',en?'Test my backup':'Testar a minha cópia');
  s('copytest-pick',AV_CT.file?(en?'Choose another file':'Escolher outro ficheiro'):(en?'Choose the .vault file':'Escolher o ficheiro .vault'));
  s('copytest-pw-lbl',en?'Master password for this backup':'Palavra-passe mestra desta cópia');
  s('copytest-go',en?'Test':'Testar');s('copytest-close',en?'Close':'Fechar');
  s('copytest-note',en?'The backup is only read on this device. Nothing is sent, saved or changed.':'A cópia é só lida neste dispositivo. Nada é enviado, guardado ou alterado.');
}
function ctMsg(t,bad){const e=ctEl('copytest-msg');e.textContent=t||'';e.classList.toggle('bad',!!bad);}
function openCopyTest(){
  AV_CT.run++;AV_CT.file=null;
  if(avIsApp())ctEl('copytest-file').removeAttribute('accept');   // o seletor do Android não conhece «.vault»
  ctEl('copytest-pw').value='';ctEl('copytest-form').hidden=true;ctEl('copytest-name').textContent='';ctEl('copytest-out').innerHTML='';ctEl('copytest-go').disabled=false;
  ctMsg(avEn()?'Look for it in Downloads, on your USB drive or on Google Drive.':'Procura-a nas Transferências, na pen ou no Google Drive.');ctTexts();ctEl('copytest-overlay').classList.add('open');
}
function closeCopyTest(){
  AV_CT.run++;AV_CT.file=null;
  ctEl('copytest-overlay').classList.remove('open');ctEl('copytest-pw').value='';ctEl('copytest-out').innerHTML='';
}
function copyTestFile(e){
  const f=e.target.files[0];e.target.value='';if(!f)return;
  AV_CT.run++;AV_CT.file=f;ctEl('copytest-out').innerHTML='';ctEl('copytest-go').disabled=false;ctMsg('');
  ctEl('copytest-name').textContent=f.name;ctEl('copytest-pw').value='';ctEl('copytest-form').hidden=false;ctTexts();
  avFocusSoon('copytest-pw',100);
}
// quantos há de cada coisa; os códigos 2FA podem ter chave própria: sem ela só se sabe que lá estão (null)
function ctCount(d,totpN){
  const n=a=>Array.isArray(a)?a.length:0;
  return {vault:n(Array.isArray(d)?d:d.vault),totp:totpN,documents:n(d.documents),bankCards:n(d.bankCards),notes:n(d.notes),
    storeCards:n(d.storeCards),subscriptions:n(d.subscriptions),assets:n(d.assets),personalInfo:n(d.personalInfo),wifiNets:n(d.wifiNets)};
}
async function ctTotpCount(d){
  if(!d.totpRecWrap)return Array.isArray(d.totp)?d.totp.length:0;
  if(!d.totpEnc)return 0;
  if(totpUnlocked&&totpKey)try{return (await decryptTotpArray(totpKey,d.totpEnc)).length;}catch(e){}
  return null;
}
async function copyTestRun(){
  const f=AV_CT.file,pw=ctEl('copytest-pw').value,en=avEn(),run=++AV_CT.run,old=()=>run!==AV_CT.run;
  if(!f)return;
  if(!pw){ctMsg(en?'Type the master password.':'Escreve a palavra-passe mestra.',true);ctEl('copytest-pw').focus();return;}
  ctEl('copytest-out').innerHTML='';ctEl('copytest-go').disabled=true;ctMsg(en?'Opening the backup…':'A abrir a cópia…');
  const fail=t=>{if(old())return;ctEl('copytest-go').disabled=false;ctMsg(t,true);};
  let c;
  try{
    c=JSON.parse(await f.text());
    if(!c||!Array.isArray(c.salt)||!c.payload||containerIter(c)>AV_CT_MAX_ITER)throw 0;
  }catch(e){fail(en?'This file is not an Aurora Vault backup, or it is incomplete.':'Este ficheiro não é uma cópia do Aurora Vault, ou está incompleto.');return;}
  if(old())return;
  let d;
  try{d=await decrypt(await deriveKey(pw,new Uint8Array(c.salt),containerIter(c)),c.payload);if(!d||typeof d!=='object')throw 0;}
  catch(e){
    fail(masterPwRaw&&pw===masterPwRaw
      ?(en?'This is the password of your current vault, but it does not open this backup. It was made with another password, or the file is damaged.':'Esta é a palavra-passe do teu cofre atual, mas não abre esta cópia. Foi feita com outra palavra-passe, ou o ficheiro está estragado.')
      :(en?'This password does not open the backup. If you changed your master password after making it, try the old one.':'Esta palavra-passe não abre a cópia. Se mudaste a palavra-passe mestra depois de a fazer, experimenta a antiga.'));
    return;
  }
  const got=ctCount(d,await ctTotpCount(d)),last=+d.savedAt||Math.max(0,...(Array.isArray(d.activityLog)?d.activityLog:[]).map(a=>+(a&&a.ts)||0)),newer=(Number(d.fmt)||1)>VAULT_FMT;
  d=null;c=null;
  if(old())return;
  const cmp=!!masterKey&&!presentationMode;
  const now=cmp?ctCount({vault,documents,bankCards,notes,storeCards,subscriptions,assets,personalInfo,wifiNets},totpRecWrap&&!totpUnlocked?(totpEnc?null:0):totp.length):null;
  ctEl('copytest-go').disabled=false;ctEl('copytest-pw').value='';ctEl('copytest-form').hidden=true;ctMsg('');
  ctEl('copytest-out').innerHTML=ctResult(got,now,last,newer,cmp&&pw!==masterPwRaw);
}
function ctResult(got,now,last,newer,otherPw){
  const en=avEn(),L={vault:['Palavras-passe','Passwords'],totp:['Códigos 2FA','2FA codes'],documents:['Documentos','Documents'],bankCards:['Cartões bancários','Bank cards'],notes:['Notas','Notes'],
    storeCards:['Cartões de loja','Store cards'],subscriptions:['Subscrições','Subscriptions'],assets:['Bens','Assets'],personalInfo:['Dados pessoais','Personal info'],wifiNets:['Redes Wi-Fi','Wi-Fi networks']};
  const cell=v=>v===null?(en?'locked':'protegidos'):String(v),keys=Object.keys(L).filter(k=>k==='vault'||got[k]!==0||(now&&now[k]!==0));
  const empty=Object.values(got).every(v=>v===0),diff=now&&keys.some(k=>got[k]!==null&&now[k]!==null&&got[k]!==now[k]);
  const notes=[];
  if(last)notes.push((en?'Backup from ':'Cópia de ')+new Date(last).toLocaleDateString(en?'en-GB':'pt-PT',{day:'numeric',month:'long',year:'numeric'})+'.');
  if(diff)notes.push(en?'The numbers differ from your vault now. That is normal if you changed things after making the backup; if it is too far behind, make a new one.':'Os números são diferentes dos do teu cofre de agora. É normal se mexeste nele depois de fazer a cópia; se já está muito atrasada, faz uma nova.');
  if(otherPw)notes.push(en?'It opens with a different password from your current one. Do not forget it, or make a new backup.':'Abre com uma palavra-passe diferente da atual. Não a esqueças, ou faz uma cópia nova.');
  if(got.totp===null)notes.push(en?'The 2FA codes are there, but have their own lock: to see them on a new device you need the recovery code.':'Os códigos 2FA estão lá, mas têm fecho próprio: para os veres num dispositivo novo, precisas do código de recuperação.');
  if(newer)notes.push(en?'It was made by a newer version of the app: update before using it.':'Foi feita por uma versão mais recente da app: atualiza antes de a usares.');
  return '<div class="ct-ok'+(empty?' empty':'')+'">'+(empty?(en?'The backup opens, but it is empty.':'A cópia abre, mas está vazia.'):(en?'The backup opens.':'A cópia abre.'))+'</div>'
    +'<table class="ct-table"><thead><tr><td></td><th scope="col">'+(en?'In the backup':'Na cópia')+'</th>'+(now?'<th scope="col">'+(en?'Vault now':'Cofre agora')+'</th>':'')+'</tr></thead><tbody>'
    +keys.map(k=>'<tr><th scope="row">'+L[k][en?1:0]+'</th><td>'+cell(got[k])+'</td>'+(now?'<td>'+cell(now[k])+'</td>':'')+'</tr>').join('')+'</tbody></table>'
    +notes.map(n=>'<p>'+esc(n)+'</p>').join('');
}
avHook('lock','before',()=>closeCopyTest());
avHook('setLang','after',()=>ctTexts());
avHook('openSettings','after',()=>ctTexts());
