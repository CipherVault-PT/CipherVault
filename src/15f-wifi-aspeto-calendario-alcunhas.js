/* ══ v9.77 — WI-FI NO DASHBOARD (com o símbolo de Wi-Fi a sério) ══ */
function avWifiIcon(sz){sz=sz||16;return '<svg class="av-wico" width="'+sz+'" height="'+sz+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5.2 12.6a10.3 10.3 0 0 1 13.6 0"/><path d="M8.6 16.3a5.2 5.2 0 0 1 6.8 0"/><circle cx="12" cy="19.9" r="1.35" fill="currentColor" stroke="none"/></svg>';}
(function(){const w=AV_ADD_MORE.find(x=>x.k==='wifi');if(w)w.ic=avWifiIcon(14);})();
function avWifiCard(){
  const launch=document.querySelector('.aur-launch');let card=document.getElementById('av-wifi-card');
  const nets=(typeof wifiNets!=='undefined'?wifiNets:[]);
  if(!launch||!nets.length||presentationMode){if(card)card.remove();return;}
  if(!card){card=document.createElement('div');card.id='av-wifi-card';card.className='av-wifi';}
  let side=document.getElementById('av-side');
  if(!side){side=document.createElement('div');side.id='av-side';}
  if(side.previousElementSibling!==launch)launch.insertAdjacentElement('afterend',side);
  const al=document.getElementById('aur-alerts');if(al&&al.parentElement!==side)side.insertBefore(al,side.firstChild);
  if(card.parentElement!==side)side.appendChild(card);
  const en=avEn();
  card.innerHTML='<div class="av-wifi-h"><span>'+avWifiIcon(13)+' Wi-Fi</span><button data-act="openWifiManager" title="'+(en?'Manage Wi-Fi networks':'Gerir redes Wi-Fi')+'">⚙ '+(en?'Manage':'Gerir')+'</button></div>'
   +nets.slice(0,4).map(n=>'<button class="av-wifi-n" data-act="openWifiNetQR" data-arg="'+esc(n.id)+'" title="'+(en?'Show QR code and password':'Mostrar QR code e password')+'">'+avWifiIcon(17)+'<b>'+esc(n.name||n.ssid)+'</b><i>'+(en?'Show QR ›':'Mostrar QR ›')+'</i></button>').join('')
   +(nets.length>4?'<button class="av-wifi-n" data-act="openWifiManager"><b style="font-weight:500;color:var(--text-muted)">+'+(nets.length-4)+(en?' more':' mais')+'</b></button>':'');
}
(function(){
  if(typeof renderGreeting==='function'){const rg=renderGreeting;renderGreeting=function(){const r=rg.apply(this,arguments);try{avWifiCard();}catch(e){}return r;};}
  if(typeof renderWifiBar==='function'){const rw=renderWifiBar;renderWifiBar=function(){const r=rw.apply(this,arguments);try{avWifiCard();}catch(e){}return r;};}
  if(typeof aurAlertsRender==='function'){const ar=aurAlertsRender;aurAlertsRender=function(){const r=ar.apply(this,arguments);try{avWifiCard();}catch(e){}return r;};}
})();


/* ══ v9.81 — ASPETO (iniciais · OLED · automático) · CALENDÁRIO DO TELEMÓVEL · AURORA (alcunhas · sugestões · resumo semanal · limpeza guiada) ══ */
function avHash(s){let h=5381;s=String(s||'');for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36);}
function avMono(name){
  const w=String(name||'?').replace(/[^\p{L}\p{N} ]/gu,' ').trim().split(/\s+/).filter(Boolean);
  const ini=(w.length>1?(w[0][0]+w[1][0]):(w[0]||'?').slice(0,2)).toUpperCase();
  let h=0;const n=String(name||'');for(let i=0;i<n.length;i++)h=(h*31+n.charCodeAt(i))%360;
  return '<span class="service-icon av-mono" style="background:linear-gradient(135deg,hsl('+h+',52%,46%),hsl('+((h+28)%360)+',58%,34%))" aria-hidden="true">'+esc(ini)+'</span>';
}
/* tema OLED: preto puro (poupa bateria nos ecrãs AMOLED), com o dourado da Aurora */
(function(){try{if(!THEME_PRESETS.some(t=>t.id==='oled')){const i=THEME_PRESETS.findIndex(t=>!t.dark);THEME_PRESETS.splice(i<0?THEME_PRESETS.length:i,0,{id:'oled',name:'OLED',emoji:'🖤',dark:true,bg:'#000000',accent:'#c9a84c',text:'#ece8dc'});}}catch(e){}})();
/* tema automático: alterna entre o teu tema escuro e o teu tema claro conforme o sistema */
function avThemeAuto(){try{return localStorage.getItem('av_theme_auto')==='1';}catch(e){return false;}}
function avApplyAutoTheme(){if(!avThemeAuto()||!window.matchMedia||typeof setTheme!=='function')return;const want=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';if(typeof currentTheme==='undefined'||currentTheme!==want)setTheme(want);}
function avSetThemeAuto(on){try{localStorage.setItem('av_theme_auto',on?'1':'0');}catch(e){}if(on)avApplyAutoTheme();avRenderSettings();toast(on?(avEn()?'Automatic theme on — follows your device.':'Tema automático ligado — segue o teu dispositivo.'):(avEn()?'Automatic theme off.':'Tema automático desligado.'));}
(function(){
  try{if(window.matchMedia){const mq=matchMedia('(prefers-color-scheme: dark)');(mq.addEventListener?mq.addEventListener('change',avApplyAutoTheme):mq.addListener(avApplyAutoTheme));}}catch(e){}
  if(typeof toggleTheme==='function'){const tt=toggleTheme;toggleTheme=function(){if(avThemeAuto()){try{localStorage.setItem('av_theme_auto','0');}catch(e){}toast(avEn()?'Automatic theme turned off (you chose manually).':'Tema automático desligado (escolheste à mão).');}return tt.apply(this,arguments);};}
  setTimeout(avApplyAutoTheme,50);
})();

/* ── calendário do telemóvel (.ics): só nomes e datas, nunca passwords ── */
function avIcsEsc(s){return String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');}
function avIcsFold(l){if(l.length<=73)return l;let o='',r=l;while(r.length>73){o+=r.slice(0,73)+'\r\n ';r=r.slice(73);}return o+r;}
function avCalEvents(onlyLabel){
  let ev=[];try{ev=calCollectEvents();}catch(e){}
  const t0=new Date();t0.setHours(0,0,0,0);const lim=new Date(t0);lim.setFullYear(lim.getFullYear()+2);
  return ev.map(e=>{const v=e.date;const d=v instanceof Date?new Date(v.getTime()):new Date(String(v).slice(0,10)+'T00:00:00');d.setHours(0,0,0,0);return Object.assign({},e,{d});})
    .filter(e=>!isNaN(e.d)&&e.d>=t0&&e.d<=lim&&(!onlyLabel||e.label===onlyLabel));
}
function avBuildIcs(ev){
  const en=avEn(),z=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+z(d.getMonth()+1)+z(d.getDate());
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const K={renew:['Renova','Renews'],doc:['Validade','Expires'],card:['Cartão expira','Card expires']};
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Aurora Vault//PT','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Aurora Vault'];
  ev.forEach(e=>{const nx=new Date(e.d);nx.setDate(nx.getDate()+1);const k=K[e.type];
    const title=(k?avT(k)+': ':'⏳ ')+e.label+(e.type==='renew'&&e.amount?' ('+e.amount+' €)':'');
    L.push('BEGIN:VEVENT','UID:av-'+e.type+'-'+avHash(e.label+'|'+ymd(e.d))+'@aurora-vault','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+ymd(e.d),'DTEND;VALUE=DATE:'+ymd(nx),'SUMMARY:'+avIcsEsc(title),'DESCRIPTION:'+avIcsEsc(en?'Reminder from Aurora Vault':'Lembrete do Aurora Vault'),'TRANSP:TRANSPARENT',
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+avIcsEsc(title),'TRIGGER:-P7D','END:VALARM','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+avIcsEsc(title),'TRIGGER:-P1D','END:VALARM','END:VEVENT');});
  L.push('END:VCALENDAR');return L.map(avIcsFold).join('\r\n');
}
async function avExportICS(onlyLabel){
  const en=avEn(),ev=avCalEvents(onlyLabel);
  if(!ev.length){toast(en?'No upcoming renewals or expiry dates to export.':'Não há renovações nem validades futuras para exportar.');return 0;}
  const file=new File([avBuildIcs(ev)],onlyLabel?'aurora-vault-'+avHash(onlyLabel)+'.ics':'aurora-vault-renovacoes.ics',{type:'text/calendar'});
  if(!avIsDesk()&&navigator.canShare&&navigator.share){try{if(navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Aurora Vault'});toast(en?'📲 Choose your calendar app to add the dates.':'📲 Escolhe a app de calendário para juntar as datas.');return ev.length;}}catch(e){if(e&&e.name==='AbortError')return 0;}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
  toast(en?'📲 '+ev.length+' dates exported (names and dates only) — open the file to add them to your calendar.':'📲 '+ev.length+(ev.length===1?' data exportada':' datas exportadas')+' (só nomes e datas) — abre o ficheiro para as juntar ao calendário.');
  return ev.length;
}
(function(){
  if(typeof openCalendar!=='function')return;const oc=openCalendar;
  openCalendar=function(){const r=oc.apply(this,arguments);setTimeout(()=>{try{
    const ov=[...document.querySelectorAll('[id$="-overlay"].open,.modal-overlay.open')].find(o=>/cal/i.test(o.id))||[...document.querySelectorAll('[id$="-overlay"].open')].pop();
    const t=ov&&ov.querySelector('.modal-title');if(!t)return;let b=t.querySelector('.av-cal-exp');
    if(!b){b=document.createElement('button');b.className='av-cal-exp';b.type='button';b.onclick=e=>{e.stopPropagation();avExportICS();};t.style.display='flex';t.style.alignItems='center';t.style.gap='10px';t.appendChild(b);}
    b.textContent=avEn()?'📲 Send to phone calendar':'📲 Enviar para o calendário do telemóvel';
  }catch(e){}},60);return r;};
})();

/* ── sugestões discretas da Aurora (depois de gravar) ── */
function avNudgesOn(){try{return localStorage.getItem('av_nudges')!=='0';}catch(e){return true;}}
function avSetNudges(on){try{localStorage.setItem('av_nudges',on?'1':'0');}catch(e){}avRenderSettings();}
function avNudgeClose(){const _n=document.getElementById('av-nudge');if(_n)_n._closed=true;const n=document.getElementById('av-nudge');if(n){n.classList.remove('show');clearTimeout(n._t);}}
function avNudge(html,actions,ms){
  if(typeof AVT!=='undefined'&&AVT.on)return;
  let n=document.getElementById('av-nudge');if(!n){n=document.createElement('div');n.id='av-nudge';n.setAttribute('role','status');document.body.appendChild(n);}
  clearTimeout(n._t);
  n.innerHTML='<span class="av-nudge-ic">✨</span><div class="av-nudge-tx">'+html+'</div>'+(actions||[]).map((a,i)=>'<button class="av-nudge-b'+(i===0?' go':'')+'" data-i="'+i+'">'+a.label+'</button>').join('')+'<button class="av-nudge-x" aria-label="'+(avEn()?'Close':'Fechar')+'">✕</button>';
  n.querySelectorAll('.av-nudge-b').forEach(b=>b.onclick=()=>{avNudgeClose();try{actions[+b.dataset.i].fn();}catch(e){}});
  n.querySelector('.av-nudge-x').onclick=avNudgeClose;
  n._closed=false;requestAnimationFrame(()=>{if(!n._closed)n.classList.add('show');});n._t=setTimeout(avNudgeClose,ms||12000);
}
function avTotpHas(name){try{if(typeof aurTotpLocked==='function'&&aurTotpLocked())return true;const k=aurNorm(name||'');return (typeof totp!=='undefined'?totp:[]).some(t=>{const x=aurNorm(t.issuer||t.name||'');return x&&(x.includes(k)||k.includes(x));});}catch(e){return true;}}
function avSuggestEntry(e){
  if(!avNudgesOn()||!e||e.isWifi)return;const en=avEn(),nm='<b>'+esc(e.name)+'</b>';
  if(typeof getPwScore==='function'&&e.pw&&getPwScore(e.pw)<2){avNudge(en?'The password for '+nm+' is weak.':'A password do '+nm+' é fraca.',[{label:en?'Make a strong one':'Gerar uma forte',fn:()=>{editEntry(e.id);setTimeout(()=>{try{openPwGen();}catch(x){}},350);}}]);return;}
  if(!avTotpHas(e.name))avNudge(en?'Saved '+nm+'. Does this account use 2FA? Keep the code here too.':'Guardaste '+nm+'. Esta conta tem 2FA? Guarda cá também o código.',[{label:en?'Add 2FA code':'Adicionar código 2FA',fn:()=>avAddType('totp')}]);
}
function avSuggestDoc(d){
  if(!avNudgesOn()||!d)return;const en=avEn(),nm='<b>'+esc(d.title||d.name||'')+'</b>';
  if(d.expiry)avNudge(en?'I’ll remind you before '+nm+' expires. Add it to your phone calendar too?':'Aviso-te antes de '+nm+' expirar. Juntar também ao calendário do telemóvel?',[{label:en?'📲 Add to calendar':'📲 Juntar ao calendário',fn:()=>avExportICS(d.title||d.name)}]);
  else if(d.file&&/^image\//.test(d.file.type||''))avNudge(en?'Want me to read the expiry date of '+nm+' from the photo?':'Queres que eu leia a validade de '+nm+' da foto?',[{label:en?'🔍 Read expiry':'🔍 Ler validade',fn:()=>{openDocModal(d.id);setTimeout(()=>{try{avOcrDoc();}catch(x){}},450);}}]);
}
(function(){
  if(typeof saveEntry==='function'){const se=saveEntry;saveEntry=function(){const ids=new Set((vault||[]).map(v=>v.id));const r=se.apply(this,arguments);setTimeout(()=>{try{const nw=vault.find(v=>!ids.has(v.id));if(nw)avSuggestEntry(nw);}catch(e){}},450);return r;};}
  if(typeof saveDoc==='function'){const sd=saveDoc;saveDoc=function(){const ids=new Set((documents||[]).map(v=>v.id));const r=sd.apply(this,arguments);setTimeout(()=>{try{const nw=documents.find(v=>!ids.has(v.id));if(nw)avSuggestDoc(nw);}catch(e){}},450);return r;};}
})();

/* ── alcunhas: «quando eu disser banco, é o Millennium» ── */
// guardadas dentro do cofre (encriptadas); as antigas, que estavam em claro no browser, passam para lá uma vez
function avAliases(){
  if(typeof payloadExtras==='undefined')return {};
  const m=payloadExtras.aurMem=payloadExtras.aurMem||{};
  if(!m.words){m.words={};try{const old=JSON.parse(localStorage.getItem('av_aliases')||'{}');if(old&&Object.keys(old).length){Object.assign(m.words,old);if(typeof markUnsaved==='function')markUnsaved();}localStorage.removeItem('av_aliases');}catch(e){}}
  return m.words;
}
function avAliasSaveAll(o){if(typeof payloadExtras==='undefined')return;const m=payloadExtras.aurMem=payloadExtras.aurMem||{};m.words=o;if(typeof markUnsaved==='function')markUnsaved();}
function avAliasItems(){const out=[];const add=(a,f)=>(a||[]).forEach(x=>{const n=x&&f(x);if(n)out.push(String(n));});
  try{add(vault,x=>!x.archived&&x.name);add(bankCards,x=>x.name||x.bank);add(storeCards,x=>x.name);add(documents,x=>x.title||x.name);add(assets,x=>x.name);add(personalInfo,x=>x.name);add(typeof subscriptions!=='undefined'?subscriptions:[],x=>x.name);}catch(e){}return out;}
function avAliasResolve(t){const k=aurNorm(t).trim();if(!k)return null;const items=avAliasItems();return items.find(n=>aurNorm(n)===k)||items.find(n=>aurNorm(n).includes(k))||items.find(n=>k.includes(aurNorm(n))&&aurNorm(n).length>=3)||null;}
function avAliasCmd(raw){
  const n=aurNorm(raw).replace(/[«»"“”]/g,'').replace(/[?!.]+$/,'').trim();let m;
  if(/^(que |quais )?(as )?(minhas )?(alcunhas|apelidos)( tenho)?$|^(my )?aliases$/.test(n))return {list:true};
  if((m=n.match(/^(?:esquece|apaga|remove|tira|forget|delete)(?: a| the)? (?:alcunha|apelido|alias) (.+)$/)))return {del:m[1].trim()};
  if((m=n.match(/^(?:alcunha|apelido|alias)\s*:?\s*(.+?)\s*(?:=|->|e|é|means|is)\s*(?:o |a |the )?(.+)$/)))return {set:[m[1],m[2]],explicit:true};
  if((m=n.match(/^quando (?:eu )?(?:disser|escrever|digo)\s+(.+?)\s*,?\s*(?:e|é|quero dizer|refiro-me a|refiro me a|significa)\s+(?:o |a )?(.+)$/)))return {set:[m[1],m[2]],explicit:true};
  if((m=n.match(/^when i (?:say|type) (.+?),? i mean (?:the |my )?(.+)$/)))return {set:[m[1],m[2]],explicit:true};
  // «o banco é o Revolut» ensina uma alcunha; «o login e a senha do netflix» é um pedido (sem acentos, «e» parece «é»)
  if((m=n.match(/^(?:o|a) (?:meu |minha )?([a-z0-9 ]{2,24}?) (?:e|é) (?:o|a) (.+)$/))&&!/^(que|qual|quanto|onde|como)\b/.test(m[1])
    &&!/^(id|login|user|username|utilizador|email|mail|password|pass|senha|pin|codigo|cvv|nif|iban)$/.test(m[1].trim())&&!/^(password|pass|senha|palavra[ -]?passe|pin|codigo|cvv|utilizador|user|login|email)\b/.test(m[2])
    &&avAliasResolve(m[2]))return {set:[m[1],m[2]]};
  return null;
}
function avAliasHandle(raw){
  const c=avAliasCmd(raw);if(!c)return false;const dl=aurDetectLang(raw);if(dl)AUR.lang=dl;const A=avAliases();
  if(c.list){const ks=Object.keys(A);aurSay(ks.length?aurL('🏷️ As tuas alcunhas:\n','🏷️ Your aliases:\n')+ks.map(k=>'• <b>'+aurEsc(k)+'</b> → '+aurEsc(A[k])).join('\n'):aurL('Ainda não tens alcunhas. Experimenta: «quando eu disser banco, é o Millennium».','No aliases yet. Try: “when I say bank, I mean Millennium”.'));return true;}
  if(c.del){const k=aurNorm(c.del).trim();if(A[k]){delete A[k];avAliasSaveAll(A);aurSay(aurL('🏷️ Esqueci a alcunha «','🏷️ Forgot the alias “')+aurEsc(k)+aurL('».','”.'));}else aurSay(aurL('Não tenho nenhuma alcunha «','I don’t have an alias “')+aurEsc(k)+aurL('».','”.'));return true;}
  const alias=aurNorm(c.set[0]).trim(),target=avAliasResolve(c.set[1])||c.set[1].trim();
  if(!alias||alias.length>30){return false;}
  A[alias]=target;avAliasSaveAll(A);
  const found=!!avAliasResolve(c.set[1]);
  aurSay(aurL('🏷️ Combinado: quando disseres <b>«'+aurEsc(alias)+'»</b>, percebo <b>'+aurEsc(target)+'</b>.','🏷️ Got it: when you say <b>“'+aurEsc(alias)+'”</b>, I’ll understand <b>'+aurEsc(target)+'</b>.')+(found?'':aurL('\n<span class="a-dim">(Ainda não encontrei nada com esse nome no cofre.)</span>','\n<span class="a-dim">(I couldn’t find anything with that name in the vault yet.)</span>')),[{label:aurL('Experimentar: password do '+alias,'Try: '+alias+' password'),fn:()=>aurQuick(aurL('password do '+alias,alias+' password'))}]);
  return true;
}
function avApplyAliases(raw){
  if(/^\s*(esquece|esquecer|forget|apaga a alcunha|remove a alcunha)\b/i.test(raw||''))return raw;
  const A=avAliases(),ks=Object.keys(A).sort((a,b)=>b.length-a.length);if(!ks.length)return raw;
  let n=' '+aurNorm(raw)+' ',hit=false;
  ks.forEach(k=>{const re=new RegExp('([\\s,.;:!?«»"“”(])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=[\\s,.;:!?«»"“”)])','g');if(re.test(n)){hit=true;n=n.replace(re,'$1'+aurNorm(A[k]));}});
  return hit?n.trim():raw;
}

/* ── resumo semanal (aviso discreto ao entrar numa semana nova; não é mais uma caixa no Dashboard) ── */
function avWeekId(d){const t=new Date(d||Date.now());t.setHours(0,0,0,0);t.setDate(t.getDate()-((t.getDay()+6)%7));return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');}
function avWeakList(){const V=(typeof vault!=='undefined'?vault:[]).filter(v=>v&&!v.archived&&v.pw);const cnt={};V.forEach(v=>{cnt[v.pw]=(cnt[v.pw]||0)+1;});return V.filter(v=>(typeof getPwScore==='function'&&getPwScore(v.pw)<2)||cnt[v.pw]>1);}
function avWeekSummary(){
  AUR.lang=aurAppLang();const en=avEn();
  const t0=new Date();t0.setHours(0,0,0,0);const t7=new Date(t0);t7.setDate(t7.getDate()+7);
  const ev=avCalEvents().filter(e=>e.d<t7).sort((a,b)=>a.d-b.d);
  const subs=ev.filter(e=>e.type==='renew'),other=ev.filter(e=>e.type!=='renew');
  const tot=subs.reduce((s,e)=>s+(parseFloat(String(e.amount||0).replace(',','.'))||0),0);
  const weak=avWeakList().length,old=(typeof vault!=='undefined'?vault:[]).filter(v=>v&&!v.archived&&v.pw&&v.pwUpdated&&Date.now()-v.pwUpdated>365*864e5).length;
  const dd=d=>d.toLocaleDateString(en?'en-GB':'pt-PT',{weekday:'short',day:'2-digit',month:'2-digit'});
  let h=aurL('🗓️ <b>A tua semana</b>\n','🗓️ <b>Your week</b>\n');
  h+=other.length?other.slice(0,5).map(e=>'• ⏳ '+aurEsc(e.label)+' — '+dd(e.d)).join('\n')+'\n':aurL('• Nada expira esta semana ✓\n','• Nothing expires this week ✓\n');
  if(subs.length)h+='• 🔁 '+subs.length+aurL(subs.length===1?' subscrição renova':' subscrições renovam',subs.length===1?' subscription renews':' subscriptions renew')+(tot?' · '+tot.toFixed(2).replace('.',en?'.':',')+' €':'')+'\n';
  h+=weak?'• 🛡️ '+weak+aurL(weak===1?' password fraca ou repetida':' passwords fracas ou repetidas',weak===1?' weak or reused password':' weak or reused passwords')+'\n':aurL('• 🛡️ Passwords em ordem ✓\n','• 🛡️ Passwords look good ✓\n');
  if(old)h+='• 🔑 '+old+aurL(old===1?' password com mais de 1 ano':' passwords com mais de 1 ano',old===1?' password older than a year':' passwords older than a year');
  const ch=[];if(weak)ch.push({label:aurL('🛡️ Rever passwords fracas','🛡️ Fix weak passwords'),fn:()=>avCleanupStart()});if(ev.length)ch.push({label:aurL('📲 Enviar para o calendário','📲 Send to calendar'),fn:()=>avExportICS()});
  aurSay(h.replace(/\n$/,''),ch);
}
(function(){
  avHook('unlock','after',()=>{setTimeout(()=>{try{
    if(!masterKey||presentationMode)return;const wk=avWeekId();if(localStorage.getItem('av_week_seen')===wk)return;
    if(!(typeof vault!=='undefined'&&vault.length))return;
    localStorage.setItem('av_week_seen',wk);
    avNudge(avEn()?'Your <b>weekly summary</b> is ready.':'O teu <b>resumo da semana</b> está pronto.',[{label:avEn()?'See':'Ver',fn:()=>{auroraOpen();avWeekSummary();}}],15000);
  }catch(e){}},5000);});
})();

/* ── limpeza guiada das passwords fracas ou repetidas (uma a uma) ── */
const AVC={q:[],i:0,newPw:null,done:0,undo:null};
function avCleanupStart(){
  try{auroraOpen();}catch(e){}AUR.lang=aurAppLang();
  AVC.q=avWeakList().map(v=>v.id);AVC.i=0;AVC.done=0;AVC.newPw=null;AVC.undo=null;
  if(!AVC.q.length){aurSay(aurL('🛡️ Não tens passwords fracas nem repetidas. Excelente!','🛡️ You have no weak or reused passwords. Excellent!'));return;}
  aurSay(aurL('🛡️ Vamos rever <b>'+AVC.q.length+'</b> '+(AVC.q.length===1?'password':'passwords')+', uma de cada vez. Para cada uma: eu gero uma nova, tu mudas no site e eu guardo aqui.','🛡️ Let’s review <b>'+AVC.q.length+'</b> '+(AVC.q.length===1?'password':'passwords')+', one at a time. For each: I make a new one, you change it on the site, and I save it here.'));
  avCleanupStep();
}
function avCleanupCur(){return vault.find(v=>v.id===AVC.q[AVC.i]);}
function avCleanupStep(){
  while(AVC.i<AVC.q.length&&!avWeakList().some(v=>v.id===AVC.q[AVC.i]))AVC.i++;
  if(AVC.i>=AVC.q.length){aurSay(aurL('✅ Terminado! Atualizaste <b>'+AVC.done+'</b> '+(AVC.done===1?'password':'passwords')+'.','✅ Done! You updated <b>'+AVC.done+'</b> '+(AVC.done===1?'password':'passwords')+'.'));return;}
  const v=avCleanupCur(),V=avWeakList(),reused=(vault||[]).filter(x=>x.id!==v.id&&!x.archived&&x.pw===v.pw).map(x=>x.name);
  const why=reused.length?aurL('repetida também em: '+reused.slice(0,3).map(aurEsc).join(', '),'also used in: '+reused.slice(0,3).map(aurEsc).join(', ')):aurL('password fraca','weak password');
  aurSay('🛡️ <b>'+(AVC.i+1)+aurL(' de ',' of ')+AVC.q.length+'</b> · <b>'+aurEsc(v.name)+'</b>'+(v.user?' <span class="a-dim">('+aurEsc(v.user)+')</span>':'')+'\n'+why,
    [{label:aurL('🔑 Gerar nova e copiar','🔑 Make a new one & copy'),fn:()=>avCleanupGen()},{label:aurL('↩ Saltar','↩ Skip'),fn:()=>{AVC.i++;avCleanupStep();}},{label:aurL('⏹ Parar','⏹ Stop'),fn:()=>aurSay(aurL('Ok, parei. Continuas quando quiseres: «rever passwords fracas».','Ok, stopped. Continue anytime: “fix weak passwords”.'))}]);
}
function avCleanupGen(){
  const v=avCleanupCur();if(!v)return avCleanupStep();
  AVC.newPw=aurGenPw(20);try{copyText(AVC.newPw,aurL('Password nova copiada','New password copied'));}catch(e){}
  const ch=[];
  if(v.url)ch.push({label:aurL('🌐 Abrir o site','🌐 Open the site'),fn:()=>{let u=String(v.url).trim();if(!/^https?:\/\//i.test(u))u='https://'+u;try{window.open(u,'_blank','noopener');}catch(e){}}});
  ch.push({label:aurL('✓ Já mudei — guardar','✓ Changed it — save'),fn:()=>avCleanupSave()},{label:aurL('↩ Saltar','↩ Skip'),fn:()=>{AVC.newPw=null;AVC.i++;avCleanupStep();}});
  aurSay(aurL('📋 Copiei uma password nova (20 caracteres).\n1) Abre o site e muda lá a password — cola esta.\n2) Volta aqui e toca em «Já mudei — guardar».','📋 I copied a new password (20 characters).\n1) Open the site and change the password there — paste this one.\n2) Come back and tap “Changed it — save”.'),ch);
}
function avCleanupSave(){
  const v=avCleanupCur();if(!v||!AVC.newPw)return avCleanupStep();
  AVC.undo={id:v.id,pw:v.pw,at:v.pwUpdated};v.pw=AVC.newPw;v.pwUpdated=Date.now();AVC.newPw=null;AVC.done++;
  try{logActivity('edit',v.name,'🛡️');}catch(e){}markUnsaved();try{renderAll();}catch(e){}
  aurSay(aurL('✓ Guardado: <b>'+aurEsc(v.name)+'</b> tem agora uma password forte.','✓ Saved: <b>'+aurEsc(v.name)+'</b> now has a strong password.'),[{label:aurL('Próxima →','Next →'),fn:()=>{AVC.i++;avCleanupStep();}},{label:aurL('↶ Desfazer','↶ Undo'),fn:()=>{const u=AVC.undo,x=u&&vault.find(y=>y.id===u.id);if(x){x.pw=u.pw;x.pwUpdated=u.at;AVC.done=Math.max(0,AVC.done-1);markUnsaved();try{renderAll();}catch(e){}aurSay(aurL('↶ Voltei a pôr a password anterior do <b>'+aurEsc(x.name)+'</b>.','↶ Restored the previous password for <b>'+aurEsc(x.name)+'</b>.'),[{label:aurL('Continuar','Continue'),fn:()=>avCleanupStep()}]);}}}]);
}

/* ── ligação à Aurora: alcunhas, resumo semanal, limpeza, calendário ── */
(function(){
  aurStage('alcunhas',40,(raw,ah)=>{
    if(typeof AVF!=='undefined'&&AVF.q&&AVF.q.awaiting)return ah(raw); // ficheiro à espera de destino: nomes de pastas ficam tal e qual
    if(raw&&avAliasHandle(raw))return true;
    const n=aurNorm(raw||'').replace(/[?!.]+$/,'').trim();
    const setL=()=>{const dl=aurDetectLang(raw);if(dl)AUR.lang=dl;};
    if(/^(resumo (da|desta) semana|a minha semana|como (esta|vai) a minha semana|weekly summary|my week|week summary)$/.test(n)){setL();avWeekSummary();return true;}
    if(/^(limpeza( das passwords)?|limpa(r)? (as )?passwords( fracas)?|rev(er|e) (as )?passwords( fracas)?|melhora(r)? (as )?(minhas )?passwords|passwords fracas|fix (my )?weak passwords|clean ?up (my )?passwords|weak passwords)$/.test(n)){setL();avCleanupStart();return true;}
    if(/\b(envia|enviar|exporta|exportar|mete|meter|poe|por|junta|juntar|adiciona|adicionar)\b.*\b(renovacoes|datas|validades|lembretes|avisos)\b.*\bcalendario\b|\b(export|send|add)\b.*\b(renewals|dates|reminders)\b.*\bcalendar\b/.test(n)){setL();aurSay(aurL('📲 A preparar as datas para o teu calendário…','📲 Preparing the dates for your calendar…'));avExportICS();return true;}
    return ah(avApplyAliases(raw));
  });
})();


