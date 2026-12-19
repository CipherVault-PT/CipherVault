/* ═══════════ AURORA + IA DO TELEMÓVEL (Gemini Nano, corre no aparelho) ═══════════
   Só no APK, com «Aurora com IA do telemóvel» ligado (Definições → Sobre).
   1. Filtro: frases com ar de segredo (password, email, número longo), pedidos que mudam dados (registar, mudar,
      apagar, exportar…) e respostas a uma pergunta da Aurora vão só para a Aurora — nunca para a IA.
   2. Nas outras, a IA lê a frase primeiro e escolhe uma ação de AUR_NANO_ACTS; a Aurora confere-a com o que ela própria
      percebeu da frase e executa-a com os dados do cofre. CONVERSA («olá, tudo bem?») tem resposta da IA, em texto simples.
   3. Se a IA não souber, falhar ou a ação não bater certo, responde a Aurora normal.
   Para a IA só vai a frase escrita (nunca dados do cofre, nem as respostas da Aurora); a resposta só é aceite se for uma
   ação da lista e o item estiver escrito na própria frase; nenhuma ação apaga, muda ou exporta dados. */
const AUR_NANO={busy:false,depth:0,last:null,hinted:false,seq:0};
const AUR_NANO_WEAK=new Set(['vague','find:near','find:none','suggest']);
// conceitos que mudam dados: frases com eles não vão para a IA, e uma frase vinda da IA nunca os pode ter
const AUR_NANO_UNSAFE=['ADD','CHANGE','DELETE','ARCHIVE','RESTORE','EMPTY','APPLY','ON','OFF','SCHEDULE','EXPORT','SYNC','SAVE'];
// dom: domínios da Aurora compatíveis com a ação (se a frase tiver outro domínio, a Aurora é que sabe); sem dom: qualquer
const AUR_NANO_ACTS={
  VER_PASSWORD:{need:1,dom:['D_PW','D_EMAIL'],pt:i=>'palavra-passe de '+i,en:i=>'password for '+i},
  CODIGO_2FA:{dom:['D_2FA','D_2FAW','D_PW'],pt:i=>i?'codigo 2fa do '+i:'codigos 2fa',en:i=>i?'2fa code for '+i:'2fa codes'},
  ABRIR:{need:1,pt:i=>'abre '+i,en:i=>'open '+i},
  PROCURAR:{need:1,pt:i=>'procura '+i,en:i=>'search '+i},
  SUBSCRICOES:{dom:['D_SUBS','D_MONEY'],pt:()=>'subscrições',en:()=>'subscriptions'},
  GASTOS:{dom:['D_SUBS','D_MONEY'],pt:()=>'quanto pago de subscrições',en:()=>'how much do i spend on subscriptions'},
  EXPIRA:{dom:['D_EXPIRY','D_DOC','D_CARD','D_BANK','D_SUBS','D_WARRANTY','D_LICENSE','D_VEHICLE','D_DATES','D_ASSETS','D_CAL'],pt:()=>'o que expira nos proximos 3 meses',en:()=>'what expires in the next 3 months'},
  // «resumo» logo a seguir a abrir um documento seria o resumo desse documento: aqui vai direto ao do cofre
  RESUMO:{dom:['D_SUMMARY'],pt:()=>'ponto de situação do cofre',en:()=>'vault status overview',run:()=>aurSummary()},
  SEGURANCA:{dom:['D_SEC','D_AUDIT','D_PW','D_MASTER'],pt:()=>'tenho palavras-passe fracas',en:()=>'any weak passwords'},
  GERAR_PASSWORD:{dom:['D_PW'],pt:()=>'gera uma palavra-passe forte',en:()=>'generate a strong password'},
  CARTOES:{dom:['D_CARD','D_BANK','D_STORE'],pt:()=>'que cartoes tenho',en:()=>'what cards do i have'},
  DOCUMENTOS:{dom:['D_DOC'],pt:()=>'mostra os documentos',en:()=>'show my documents'},
  NOTAS:{dom:['D_NOTE'],pt:()=>'mostra as minhas notas',en:()=>'show my notes'},
  WIFI:{dom:['D_WIFI','D_PW'],pt:i=>i?'password do wifi '+i:'redes wifi',en:i=>i?'wifi password for '+i:'wifi networks'},
  DADO_PESSOAL:{need:1,dom:['D_INFO','D_FIELD'],pt:i=>'qual o meu '+i,en:i=>'what is my '+i},
  CALENDARIO:{dom:['D_CAL','D_DATES'],pt:()=>'o que tenho esta semana',en:()=>'what do i have this week'},
  AJUDA:{pt:()=>'ajuda',en:()=>'help'},
  CONVERSA:{chat:1,dom:[],pt:()=>'conversa',en:()=>'chat'}
};
// domínios que não decidem nada sozinhos (aparecem em quase todas as frases)
const AUR_NANO_ANYDOM=new Set(['D_VAULT','D_SETTINGS']);

// «AÇÃO|ITEM» → {id,item}, ou null. O item tem de estar escrito no pedido: a IA não inventa nomes nem acrescenta ordens.
function aurNanoParse(ans,raw){
  if(!ans)return null;
  const lines=String(ans).split('\n').map(l=>l.replace(/^[\s`*>-]+/,'').trim()).filter(Boolean);
  const line=lines.find(l=>/^[A-Za-z0-9_]{3,20}\s*\|/.test(l))||lines[0]||'';
  const m=line.match(/^([A-Za-z0-9_]{3,20})\s*\|\s*(.*)$/)||line.match(/^([A-Z0-9_]{3,20})$/);
  if(!m)return null;
  const id=m[1].toUpperCase(),a=AUR_NANO_ACTS[id];
  if(!a)return null;
  let item=String(m[2]||'').replace(/^[\s"'«»“”`]+|[\s"'«»“”`.?!,;:]+$/g,'').trim();
  if(item.length>60)return null;
  if(item){
    const nr=' '+aurNorm(raw).replace(/[^a-z0-9@.\s-]/g,' ').replace(/\s+/g,' ')+' ';
    const words=aurNorm(item).replace(/[^a-z0-9@.\s-]/g,' ').split(/\s+/).filter(Boolean);
    if(!words.length||!words.every(w=>nr.indexOf(w)>=0)){if(a.need)return null;item='';}
  }
  if(a.need&&!item)return null;
  return {id,item};
}
function aurNanoPhrase(act,lang){const a=AUR_NANO_ACTS[act.id];return a?a[lang==='en'?'en':'pt'](act.item):'';}
function aurNanoUnsafe(phrase){try{const F=aurFrame(phrase);return AUR_NANO_UNSAFE.some(k=>F.c.has(k));}catch(e){return true;}}
// frase que não pode ir para a IA: segredos, emails, números longos, ou pedidos que mudam dados
function aurNanoPrivate(raw){
  const t=String(raw||'');
  if(/[\w.+-]+@[\w-]+\.[\w.-]+/.test(t))return true;
  if((t.match(/\d/g)||[]).length>=7)return true;
  if(t.split(/\s+/).some(aurSecretTok))return true;
  return aurNanoUnsafe(t);
}
// a ação da IA bate certo com o que a Aurora percebeu? (ex.: «quanto gastei de gasolina» não são subscrições)
function aurNanoFits(act,raw){
  const a=AUR_NANO_ACTS[act.id];if(!a||!a.dom)return true;
  let F;try{F=aurFrame(raw);}catch(e){return true;}
  return [...F.c].filter(k=>k.indexOf('D_')===0&&!AUR_NANO_ANYDOM.has(k)).every(k=>a.dom.includes(k));
}
function aurNanoCan(raw){
  if(typeof avIsApp!=='function'||!avIsApp()||typeof avNanoOn!=='function'||!avNanoOn())return false;
  if(typeof AV_AI!=='undefined'&&AV_AI.status&&AV_AI.status!=='available')return false;
  if(AUR_NANO.busy||AUR_NANO.depth||AUR.pending)return false;
  const t=String(raw||'').trim();return t.length>=2&&t.length<=300;
}
// corre fn guardando o que a Aurora diria, para decidir depois se aparece
function aurNanoCapture(fn){
  const out=AUR.out,buf=[];
  AUR.out=(h,cls)=>{buf.push([h,cls]);return null;};
  let r;try{r=fn();}finally{AUR.out=out;}
  return {r,trace:AUR.trace,flush:()=>{buf.forEach(([h,cls])=>AUR.out(h,cls));return r;}};
}
function aurNanoHint(){
  // telemóvel compatível com a opção desligada: a Aurora diz uma vez por sessão que pode perceber melhor
  if(AUR_NANO.hinted||typeof avIsApp!=='function'||!avIsApp()||avNanoOn()||typeof AV_AI==='undefined'||AV_AI.status!=='available')return;
  AUR_NANO.hinted=true;
  aurSay('<span class="a-dim">💡 '+aurL('Neste telemóvel posso usar a IA do próprio aparelho para perceber melhor pedidos como este — sem enviar nada do cofre.','On this phone I can use the device’s own AI to understand requests like this one better — without sending anything from your vault.')+'</span>',
    [{label:aurL('Ligar em Definições','Turn on in Settings'),fn:()=>{aurClose();if(typeof openSettings==='function'){openSettings();switchSettingsTab('sobre');}}}]);
}
// texto da IA numa conversa: só texto simples, curto, sem marcas
function aurNanoChatText(s){
  return String(s||'').replace(/^\s*(?:aurora|resposta|answer)\s*:\s*/i,'').replace(/[*_`]+/g,'').replace(/^[ \t]*[#>]+[ \t]*/gm,'').replace(/https?:\/\/\S+/g,'').replace(/\s+\n/g,'\n').trim().slice(0,320);
}
function aurNanoAsk(raw){
  AUR_NANO.busy=true;
  const my=AUR_NANO.seq,lang=AUR.lang,typing=AUR.out('<span class="a-typing"><i></i><i></i><i></i></span>','ai typing');
  const done=()=>{AUR_NANO.busy=false;if(typing&&typing.remove)typing.remove();};
  // a Aurora de sempre (sem IA)
  const plain=()=>{AUR.lang=lang;AUR_NANO.depth++;try{return aurCoreBase(raw);}finally{AUR_NANO.depth--;}};
  return avNative('aiTranslate',{text:String(raw).slice(0,300)}).then(r=>{
    if(my!==AUR_NANO.seq){done();return true;}   // entretanto já se pediu outra coisa
    const act=r&&!r.err?aurNanoParse(r.answer,raw):null;
    AUR_NANO.last={raw,answer:r&&r.answer,err:r&&r.err,ms:r&&r.ms,act};
    if(!act||!aurNanoFits(act,raw)){done();return plain();}
    const A=AUR_NANO_ACTS[act.id];
    if(A.chat)return avNative('aiChat',{text:String(raw).slice(0,300)}).then(c=>{
      done();if(my!==AUR_NANO.seq)return true;
      const txt=c&&!c.err?aurNanoChatText(c.answer):'';
      if(!txt)return plain();
      AUR.lang=lang;AUR.trace='nano:CONVERSA';
      return aurSay(aurEsc(txt));
    },()=>{done();return my===AUR_NANO.seq?plain():true;});
    done();
    const phrase=aurNanoPhrase(act,lang);
    if(!phrase||aurNanoUnsafe(phrase))return plain();
    AUR.lang=lang;AUR_NANO.depth++;
    let second;try{second=aurNanoCapture(()=>{if(A.run){AUR.trace='core:direct';return A.run();}return aurCoreBase(phrase);});}finally{AUR_NANO.depth--;}
    // a ação da IA não deu em nada: a Aurora tenta com a frase original
    if(AUR_NANO_WEAK.has(second.trace))return plain();
    AUR.lang=lang;
    aurSay('<span class="a-dim">✨ '+aurL('Percebi: «','I understood: «')+aurEsc(phrase)+'»</span>');
    AUR.trace='nano:'+act.id+'>'+second.trace;
    return second.flush();
  },()=>{done();AUR_NANO.last={raw,err:'bridge'};return my===AUR_NANO.seq?plain():true;});
}
// a Aurora de sempre continua a ser aurCoreBase; com a opção ligada, a IA lê primeiro (fora as frases privadas)
const aurCoreBase=aurCoreCore;
avHook('aurCore','before',ctx=>{
  if(AUR_NANO.depth)return;
  const raw=ctx.args[0];ctx.nano=true;
  AUR_NANO.seq++;
  if(aurNanoCan(raw)&&!aurNanoPrivate(raw)){aurNanoAsk(raw);ctx.skip=true;ctx.result=true;}
});
avHook('aurCore','after',ctx=>{if(ctx.nano&&AUR_NANO_WEAK.has(AUR.trace))aurNanoHint();});
