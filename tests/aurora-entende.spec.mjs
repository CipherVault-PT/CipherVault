import { test, expect, openApp, createVault } from './fixtures.mjs';

// Aurora percebe o dia a dia: calão, erros, pedidos indiretos, «como faço…», inglês — tudo no âmbito da app
const SEED = () => {
  const day = 864e5, iso = d => new Date(Date.now() + d * day).toISOString().slice(0, 10);
  vault.push({ id: 'g', name: 'Gmail', cat: 'email', user: 'carlos@gmail.com', pw: 'Gm#2024abcXY', url: 'gmail.com' },
    { id: 'n', name: 'Netflix', cat: 'social', user: 'carlos@gmail.com', pw: 'Gm#2024abcXY', url: 'netflix.com' },
    { id: 's', name: 'Santander', cat: 'banco', user: '123456', pw: '1234', url: 'santander.pt' },
    { id: 'f', name: 'Facebook', cat: 'social', user: 'carlitos', pw: 'fb-pass-99!Zq', url: 'facebook.com' },
    { id: 'r', name: 'Revolut', cat: 'banco', user: '+351912345678', pw: 'Rv!2025-xyzQ', url: 'revolut.com' },
    { id: 'fin', name: 'Portal das Finanças', cat: 'outro', user: '123456789', pw: 'Fin#2026abc!', url: 'portaldasfinancas.gov.pt', pwUpdated: Date.now() - 3600e3 });
  documents.push({ id: 'd', title: 'Cartão de Cidadão', cat: 'pessoal', expiry: iso(20) }, { id: 'd2', title: 'Escritura da casa', cat: 'casa' },
    { id: 'd4', title: 'Passaporte', cat: 'pessoal', expiry: iso(-5) },
    // dados escritos à mão (não saem do texto): marcados como já lidos na versão atual para não serem recalculados
    { id: 'e1', title: 'Fatura EDP agosto', cat: 'casa', text: 'EDP Comercial Fatura Total a pagar 52,10 EUR', facts: { kind: 'fatura', entity: 'EDP', total: 52.1, issueDate: iso(-40), dueDate: iso(3) }, textAt: 1, factsV: AV_FACTS_V },
    { id: 'e2', title: 'Fatura MEO', cat: 'casa', text: 'MEO fatura internet fibra total 39,99', facts: { kind: 'fatura', entity: 'MEO', total: 39.99, issueDate: iso(0) }, textAt: 1, factsV: AV_FACTS_V });
  bankCards.push({ id: 'b', bank: 'CGD', name: 'CGD Visa', number: '4111111111111111', expiry: '12/28', pin: '4321', cvv: '987' }, { id: 'b2', bank: 'Revolut', number: '5555555555554444', expiry: '03/27', pin: '1111', cvv: '123' });
  storeCards.push({ id: 'sc', name: 'Continente', number: '2600000012345' });
  notes.push({ id: 'no', title: 'Ideias para o jantar', body: 'bacalhau com natas' });
  subscriptions.push({ id: 'u1', name: 'Spotify', amount: 7.99, cycle: 'monthly', renewDay: '9' }, { id: 'u2', name: 'Disney Plus', amount: 13.99, cycle: 'monthly', renewDay: '3' });
  assets.push({ id: 'v', kind: 'vehicle', name: 'Golf', plate: '12-AB-34', inspection: iso(34), insurance: iso(167), fuel: [{ id: 'q', date: iso(-40), liters: 40, euros: 70 }, { id: 'q2', date: iso(-10), liters: 35, euros: 62 }] },
    { id: 'wt', kind: 'warranty', name: 'TV Samsung', buyDate: iso(-600), years: 2, store: 'Worten', price: '599' },
    { id: 'li', kind: 'license', name: 'Microsoft Office', key: 'XXXXX-YYYYY-ZZZZZ' },
    { id: 'dt', kind: 'dates', name: 'Aniversário da Mãe', date: iso(12), yearly: true });
  wifiNets.push({ id: 'wn', name: 'Casa', ssid: 'MEO-1234', pw: 'wifi-pass', sec: 'WPA' }, { id: 'wn2', name: 'Escritório', ssid: 'NOS-Office', pw: 'office-2026', sec: 'WPA' });
  totp.push({ id: 't', name: 'GitHub', secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1' });
  personalInfo.push({ id: 'p', name: 'Carlos Silva', fields: [{ id: 'f1', label: 'NIF', value: '123456789' }, { id: 'f3', label: 'Nº Utente', value: '987654321' }, { id: 'f6', label: 'Data de nascimento', value: '1990-05-17' }] },
    { id: 'p2', name: 'Ana Silva', fields: [{ id: 'a1', label: 'NIF', value: '987654321' }] });
  vaultName = 'Carlos';
  avDocRefreshFacts();   // o que o cofre faz 4 s depois de abrir: aqui já, para não depender da velocidade da máquina
  renderAll();
};

// [pedido, o que a resposta tem de conter]
const CASES = [
  // erros de escrita e calão
  ['qual a pasword do gmial', /Gmail[\s\S]*carlos@gmail\.com/],
  ['qual o pim do cartao da cgd', /PIN do cartão CGD/],
  ['qnd expira o cc', /Cartão de Cidadão expira/],
  ['n me lembro da password do facebook', /Facebook[\s\S]*carlitos/],
  ['bora ver os codigos', /2FA/],
  ['qual a password da net', /Qual rede/],
  ['ajuda-me a encontrar a password do banco', /Santander[\s\S]*Revolut/],
  // passwords
  ['tenho a password do instagram guardada?', /não tens Instagram guardado/],
  ['preciso de uma password nova', /Palavra-passe forte \(20 caracteres\)/],
  ['cria uma password com 12 letras', /Palavra-passe forte \(12 caracteres\)/],
  ['as minhas passwords são seguras?', /Pontuação[\s\S]*Fracas/],
  ['tenho contas com a mesma password?', /repetida[\s\S]*Gmail/],
  ['qual foi a última password que mudei', /última palavra-passe que mudaste foi a de Portal das Finanças/],
  // cartões
  ['quando expira o cartao da revolut', /Revolut[\s\S]*válido até 03\/27/],
  ['que cartoes tenho', /Tens 2 cartões[\s\S]*CGD Visa[\s\S]*Revolut/],
  ['qual o cvv do visa', /CVV do cartão CGD/],
  ['tenho cartão do lidl?', /não tens cartão Lidl guardado/],
  // documentos e faturas
  ['onde está o meu cartao de cidadao', /Abri o documento Cartão de Cidadão/],
  ['mostra os documentos pessoais', /Documentos pessoais \(2\)/],
  ['tenho a escritura da casa?', /Escritura da casa/],
  ['vou viajar, o passaporte está em dia?', /Passaporte expirou/],
  ['when does my passport expire', /Passaporte expired/],
  ['quanto foi a ultima conta da luz', /EDP[\s\S]*52,10/],
  ['faturas deste mês', /Faturas este mês \(1[\s\S]*MEO/],
  ['que faturas tenho por pagar', /por pagar \(1[\s\S]*EDP[\s\S]*pagar até/],
  ['what bills do i have to pay', /unpaid[\s\S]*EDP/],
  // notas
  ['procura bacalhau nas notas', /Ideias para o jantar/],
  // info
  ['quando faço anos', /17 de maio[\s\S]*faltam/],
  ['vou ao médico, qual o meu número de utente?', /987654321/],
  // subscrições
  ['qual a subscricao mais cara', /mais cara é Disney Plus/],
  ['a netflix cobra quanto?', /Netflix não está nas tuas subscrições/],
  // veículos e bens
  ['quando acaba o seguro', /Seguro[\s\S]*Golf/],
  ['vou abastecer, quanto gastei da última vez?', /Último abastecimento do Golf[\s\S]*62,00/],
  ['onde comprei a tv', /Worten/],
  ['qual a chave do office', /XXXXX-YYYYY-ZZZZZ/],
  ['quando é o aniversário da mãe', /Aniversário da Mãe[\s\S]*em 12 dias/],
  ['tudo sobre o golf', /Tudo o que tens sobre golf/],
  // «como faço…» e segurança
  ['como adiciono uma password', /Toca em ＋/],
  ['como funciona o 2fa', /segundo código/],
  ['como importo passwords do chrome', /CSV[\s\S]*Importar/],
  ['o meu cofre está seguro?', /AES-256/],
  ['onde ficam guardados os meus dados', /no teu dispositivo/],
  ['is my vault safe', /AES-256/],
  ['how do i import passwords', /Import/],
  // conversa
  ['como estás', /obrigada/],
  ['quem és tu', /Sou a Aurora/],
  ['não percebi', /Sem problema/],
  ['alguma coisa urgente?', /coisas para tratar/],
  ['modo escuro', /Modo escuro ligado/],
  ['codigos de autenticacao', /códigos 2FA/],
  ['abre a aba das garantias', /Garantias/],
  ['lembra-me amanhã de ligar ao banco', /Vou agendar[\s\S]*Ligar ao banco/],
  // 4.ª ronda: Wi-Fi, notas, contas, sites, definições
  ['qual o nome da rede de casa', /chama-se MEO-1234/],
  ['lê-me a nota do jantar', /bacalhau com natas/],
  ['quantas contas de banco tenho', /2 contas[\s\S]*Santander, Revolut/],
  ['qual o site do santander', /santander\.pt/],
  ['que sites tenho guardados', /Sites guardados/],
  ['o gmail é favorito?', /não está nos favoritos/],
  ['qual a versão da app', /Aurora Vault v\d/],
  ['ativa o bloqueio automático', /bloqueio automático[\s\S]*Entrar e bloquear/],
  ['quanto tempo falta para o código do github mudar', /GitHub[\s\S]*válido/],
  ['tenho 2fa no gmail?', /não tens código 2FA do Gmail/],
];

test.describe('Aurora percebe o dia a dia', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(SEED);
    await page.evaluate(() => { window.avAuth = () => new Promise(() => {}); window.openReadMode = () => {}; auroraOpen(); });
  });

  const ask = (page, cases) => page.evaluate(async cases => {
    const out = [];
    for (const [q, reSrc] of cases) {
      const box = document.getElementById('aurora-msgs'), before = box.children.length;
      AUR.pending = null; aurQuick(q);
      await new Promise(r => setTimeout(r, 30));
      document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open'));
      const txt = [...box.children].slice(before + 1).map(m => m.innerText.replace(/\s+/g, ' ')).join(' ‖ ');
      if (!new RegExp(reSrc).test(txt)) out.push(q + '  →  ' + txt.slice(0, 160)
        // estado interno no momento da falha (falha intermitente no iPhone: para se perceber a causa)
        + `  [trace=${AUR.trace} v=${vault.length} d=${documents.length} c=${bankCards.length} idx=${AUR_IDX ? AUR_IDX.E.length : '-'} ver=${AUR_DATA_VER} cands=${(() => { try { const F = aurFrame(q); return F.cands.slice(0, 3).map(e => e.name + ':' + e.score.toFixed(2)).join(',') || '-'; } catch (e) { return 'erro:' + e.message; } })()} aberto=${!!masterKey} err=${AUR_IDX_ERR || '-'}]`);
    }
    return out;
  }, cases.map(([q, re]) => [q, re.source]));

  test(`${CASES.length} pedidos do dia a dia`, async ({ page }) => {
    expect(await ask(page, CASES)).toEqual([]);
    // se o índice teve de ser refeito (falha rara no Safari), fica registado o porquê
    const err = await page.evaluate(() => AUR_IDX_ERR);
    if (err) console.log('Aurora — índice refeito: ' + err);
  });

  // v12.3: se a construção do índice falhar a meio (visto raramente no Safari), a Aurora refaz e não guarda um índice vazio
  test('o índice das entradas nunca fica vazio se a construção falhar', async ({ page }) => {
    const r = await page.evaluate(() => {
      const orig = aurIndexAdd; let n = 0;
      aurIndexAdd = function () { if (n++ < 40) throw new Error('falha simulada'); return orig.apply(this, arguments); };
      AUR_IDX = null; AUR_IDX_ERR = '';
      const E = aurIndex(); aurIndexAdd = orig;
      return { n: E.length, cached: !!AUR_IDX && AUR_IDX.E === E, err: AUR_IDX_ERR };
    });
    expect(r.n).toBeGreaterThan(20);
    expect(r.cached).toBe(true);
    expect(r.err).toMatch(/falha simulada/);
    expect(await ask(page, [['tenho a escritura da casa?', /Escritura da casa/]])).toEqual([]);
  });

  // v12.3: a conta também pelo utilizador, email ou site; «id» e «login» (com a password) são o utilizador
  test('contas pelo utilizador, email ou site', async ({ page }) => {
    await page.evaluate(() => {
      vault.push({ id: 'st1', name: 'Steam', cat: 'jogos', user: 'junkiequaresma', pw: 'St3am!pass1', url: 'store.steampowered.com' },
        { id: 'st2', name: 'Steam', cat: 'jogos', user: 'outro_jogador', pw: 'St3am!pass2', url: 'store.steampowered.com' });
      renderAll();
    });
    expect(await ask(page, [
      ['da-me o id e pass do junkiequaresma', /Steam[\s\S]*junkiequaresma[\s\S]*Palavra-passe/],
      ['qual a password do outro_jogador', /Steam[\s\S]*outro_jogador[\s\S]*Palavra-passe/],
      ['password da steam', /qual é\?[\s\S]*junkiequaresma[\s\S]*outro_jogador/],
      ['qual a conta do carlitos', /Facebook[\s\S]*carlitos/],
      ['o login e a senha do netflix', /Netflix[\s\S]*carlos@gmail\.com/],
      ['qual o id do cartao de cidadao', /Cartão de Cidadão|Info/],
    ].map(([q, re]) => [q, re]))).toEqual([]);
  });

  test('ações numa frase: nota, favorito, duplicar, pasta, subscrição, email de outra pessoa', async ({ page }) => {
    const r = await page.evaluate(async () => {
      const say = async q => { AUR.pending = null; aurQuick(q); await new Promise(r => setTimeout(r, 30)); };
      await say('cria uma nota a dizer comprar pão');
      await say('põe o gmail nos favoritos');
      await say('duplica a entrada do facebook');
      await say('move o netflix para a pasta entretenimento'); aurYes();
      await say('adiciona a subscrição da hbo por 9,99 por mês'); aurYes();
      await say('cancela o spotify'); aurYes();
      await say('adiciona o email da ana: ana@mail.pt'); aurYes();
      await say('renomeia o santander para Santander Particulares'); aurYes();
      const folder = vaultFolders.find(f => f.name === 'Entretenimento');
      return {
        note: notes.some(n => n.title === 'Comprar pão'),
        fav: vault.find(v => v.id === 'g').fav,
        dup: vault.some(v => v.name === 'Facebook (cópia)'),
        moved: !!folder && vault.find(v => v.id === 'n').folderId === folder.id,
        hbo: subscriptions.find(s => s.name === 'HBO')?.amount,
        spotify: subscriptions.some(s => s.name === 'Spotify'),
        email: personalInfo.find(p => p.id === 'p2').fields.find(f => f.label === 'Email')?.value,
        renamed: vault.find(v => v.id === 's').name,
        vaultCount: vault.length,
      };
    });
    expect(r).toEqual({ note: true, fav: true, dup: true, moved: true, hbo: 9.99, spotify: false, email: 'ana@mail.pt', renamed: 'Santander Particulares', vaultCount: 7 });
  });

  test('frases perigosas não criam nem apagam nada', async ({ page }) => {
    const before = await page.evaluate(() => vault.length);
    const r = await page.evaluate(async () => {
      vault.find(v => v.id === 's').archived = true;
      for (const q of ['tenho a password do instagram guardada?', 'como adiciono uma password', 'cria uma password com 12 letras', 'põe o gmail nos favoritos', 'n me lembro da password do facebook',
        'o gmail é favorito?', 'bloqueia depois de 5 minutos', 'tira o santander do arquivo']) {
        AUR.pending = null; aurQuick(q); await new Promise(r => setTimeout(r, 30));
      }
      return { n: vault.length, pending: !!AUR.pending, dates: assets.filter(a => a.kind === 'dates').length, unlocked: !!masterKey, trash: trash.length, santander: !vault.find(v => v.id === 's').archived };
    });
    expect(r).toEqual({ n: before, pending: false, dates: 1, unlocked: true, trash: 0, santander: true });
  });
});

// nomes de contas com palavras que a Aurora conhece («Assinatura» = subscrição, «Segurança Social» = NISS):
// o nome ganha — a palavra só conta como pedido se vier de fora do nome
test.describe('Aurora: nomes de contas com palavras-chave', () => {
  const NAMED = [
    ['password de Assinatura APK (GitHub)', /Assinatura APK \(GitHub\)[\s\S]*android/],
    ['qual a password da assinatura apk', /Assinatura APK \(GitHub\)[\s\S]*android/],
    ['assinatura apk', /Assinatura APK \(GitHub\)/],
    ['password do github', /GitHub[\s\S]*carlos[\s\S]*github\.com/],
    ['assinaturas', /Subscrições \(2\)/],
    ['quanto pago de assinaturas', /Gastas 31,97\s€\/mês/],
    ['password da segurança social', /Segurança Social[\s\S]*11223344/],
    ['segurança social', /Segurança Social[\s\S]*11223344/],
    ['password do banco ctt', /Banco CTT[\s\S]*bancoctt\.pt/],
    ['as minhas passwords são seguras?', /Pontuação/],
  ];
  const WITH_INFO = [
    ['qual o meu numero da segurança social', /Nº Segurança Social de Carlos Silva[\s\S]*11122233344/],
    ['password da segurança social', /Segurança Social[\s\S]*11223344[\s\S]*seg-social\.pt/],
  ];
  const ask = (page, cases) => page.evaluate(async cases => {
    const out = [];
    for (const [q, reSrc] of cases) {
      const box = document.getElementById('aurora-msgs'), before = box.children.length;
      AUR.pending = null; aurQuick(q);
      await new Promise(r => setTimeout(r, 30));
      document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open'));
      const txt = [...box.children].slice(before + 1).map(m => m.innerText.replace(/\s+/g, ' ')).join(' ‖ ');
      if (!new RegExp(reSrc).test(txt)) out.push(q + '  →  ' + txt.slice(0, 160) + `  [trace=${AUR.trace}]`);
    }
    return out;
  }, cases.map(([q, re]) => [q, re.source]));

  test('o nome da conta ganha às palavras-chave', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vault.push({ id: 'a', name: 'Assinatura APK (GitHub)', cat: 'outro', user: 'android', pw: 'Kp#9xQ2zLm', url: '' },
        { id: 'g', name: 'GitHub', cat: 'outro', user: 'carlos', pw: 'Gh!1234abcd', url: 'github.com' },
        { id: 'ss', name: 'Segurança Social', cat: 'outro', user: '11223344', pw: 'Ss!1234abcd', url: 'seg-social.pt' },
        { id: 'bc', name: 'Banco CTT', cat: 'banco', user: 'carlos', pw: 'Bc!1234abcd', url: 'bancoctt.pt' });
      subscriptions.push({ id: 'u1', name: 'Netflix', amount: 22.98, cycle: 'monthly', renewDay: '9' }, { id: 'u2', name: 'Spotify', amount: 8.99, cycle: 'monthly', renewDay: '3' });
      renderAll();
      window.avAuth = () => new Promise(() => {}); window.openReadMode = () => {}; auroraOpen();
    });
    expect(await ask(page, NAMED)).toEqual([]);
    await page.evaluate(() => { personalInfo.push({ id: 'p', name: 'Carlos Silva', fields: [{ id: 'f1', label: 'Nº Segurança Social', value: '11122233344' }] }); renderAll(); });
    expect(await ask(page, WITH_INFO)).toEqual([]);
  });
});

// v13.7 — «Olá aurora» é um cumprimento; «como está o meu cofre» é o ponto de situação; registar com ID e pass
test.describe('Aurora: cumprimentos, estado do cofre e registos com password', () => {
  test('o nome dela, o cofre e a password no sítio certo', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const out = await page.evaluate(async () => {
      assets.push({ id: 'dt', kind: 'dates', name: 'Aniversário da Aurora', date: '2027-03-01', yearly: true });
      vault.push({ id: 'g', name: 'Gmail', user: 'eu@gmail.com', pw: 'Gm#2024abcXY!q', url: 'gmail.com' }); renderAll();
      window.openReadMode = () => {}; auroraOpen();
      const ask = async q => { const box = document.getElementById('aurora-msgs'), n = box.children.length; aurQuick(q); await new Promise(r => setTimeout(r, 30)); document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); return [...box.children].slice(n + 1).map(m => m.innerText.replace(/\s+/g, ' ')).join(' ‖ '); };
      const r = {};
      for (const q of ['Olá aurora', 'obrigado, aurora!', 'quando é o aniversário da aurora', 'Como esta o meu cofre?', 'how is my vault']) { AUR.pending = null; r[q] = await ask(q); }
      AUR.pending = null; r.id = await ask('Aurora, regista este ID e pass: joao.silva@gmail.com Xk9#mP2qLz');
      r.svc = await ask('Netflix');
      const added = AUR.pending; AUR.pending = null;
      AUR.pending = null; r.spot = await ask('regista a password do spotify Ab12!cd34xy com o utilizador eu@gmail.com');
      const spot = AUR.pending; AUR.pending = null;
      return { r, okId: !!added, okSpot: !!spot };
    });
    expect(out.r['Olá aurora']).toMatch(/Olá! Em que te posso ajudar/);
    expect(out.r['obrigado, aurora!']).toMatch(/De nada/);
    expect(out.r['quando é o aniversário da aurora']).toMatch(/Aniversário da Aurora: 01\/03\/2027/);
    expect(out.r['Como esta o meu cofre?']).toMatch(/Ponto de situação/);
    expect(out.r['how is my vault']).toMatch(/Status overview/);
    // sem serviço dito: pergunta; depois usa a password escrita (não gera outra, nem a põe no nome)
    expect(out.r.id).toMatch(/Para que serviço é este acesso/);
    expect(out.r.svc).toMatch(/Serviço: Netflix[\s\S]*Utilizador: joao\.silva@gmail\.com[\s\S]*10 caracteres/);
    expect(out.r.svc).not.toContain('Xk9#');
    expect(out.r.spot).toMatch(/Serviço: Spotify[\s\S]*Utilizador: eu@gmail\.com[\s\S]*11 caracteres/);
    expect(out.r.spot).not.toContain('Ab12!');
    expect(out.okId && out.okSpot).toBe(true);
  });
});

// v13.8 — «onde guardei…» é procurar (não adicionar); «resumo» depois de abrir um documento continua a ser o do cofre
test('Aurora: «onde guardei o contrato» e «resumo» depois de abrir um documento', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  const out = await page.evaluate(async () => {
    documents.push({ id: 'c', title: 'Contrato da casa', cat: 'casa' }); renderAll();
    window.openReadMode = () => {}; window.openDocPreview = () => {}; auroraOpen();
    const ask = async q => { const box = document.getElementById('aurora-msgs'), n = box.children.length; AUR.pending = null; aurQuick(q); await new Promise(r => setTimeout(r, 40)); document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); return [...box.children].slice(n + 1).map(m => m.innerText.replace(/\s+/g, ' ')).join(' ‖ '); };
    const r = {};
    for (const q of ['onde guardei o contrato?', 'onde é que pus o contrato da casa', 'where did i put the contract']) r[q] = await ask(q);
    await ask('abre o contrato da casa'); r.resumo = await ask('resumo');
    await ask('abre o contrato da casa'); r.isso = await ask('resume isso');
    return r;
  });
  for (const q of ['onde guardei o contrato?', 'onde é que pus o contrato da casa']) expect(out[q]).toMatch(/Abri o documento Contrato da casa/);
  expect(out['where did i put the contract']).toMatch(/Opened the document Contrato da casa/);
  expect(out.resumo).toMatch(/Ponto de situação/);
  expect(out.isso).toMatch(/Contrato da casa/);
  expect(out.isso).not.toMatch(/Ponto de situação/);
});
