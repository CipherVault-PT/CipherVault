/* Aspeto: aplica o estilo (Safira & Platina, Ónix & Ouro, Nórdico ou Clássico), o ecrã de entrada e o movimento antes de a página
   se desenhar — assim não pisca o aspeto antigo. As escolhas ficam neste browser (Definições → Aspeto). */
/* Segurança: a app nunca corre dentro de outro site. Se alguém a puser numa moldura (iframe) para enganar cliques
   (botões falsos por cima dos verdadeiros), ela salta para a janela inteira ou, se não puder, fica em branco.
   Num site estático não há cabeçalhos HTTP (frame-ancestors); esta é a proteção possível. */
(function () {
  if (window.top === window.self) return;
  document.documentElement.style.display = 'none';
  try { window.top.location = window.self.location.href; } catch (e) {}
})();
(function () {
  var d = document.documentElement;
  var get = function (k, v) { try { return localStorage.getItem(k) || v; } catch (e) { return v; } };
  var skin = get('av_skin', 'safira');
  if (!/^(safira|onix|nordico|classico)$/.test(skin)) skin = 'safira';
  var motion = get('av_motion', 'suave');
  if (!/^(completo|suave|desligado)$/.test(motion)) motion = 'suave';
  var E = ['joia', 'lanterna', 'constelacao', 'aurora'], first = skin === 'safira' ? 'joia' : 'lanterna', entry = get('av_entry', first);
  if (entry === 'surpresa') {
    var n = new Date(), day = Math.floor((n - new Date(n.getFullYear(), 0, 0)) / 864e5);
    entry = E[day % 4];
  }
  if (E.indexOf(entry) < 0) entry = first;
  var mode = get('cv_theme_mode', 'dark');
  if (get('av_theme_auto', '0') === '1' && window.matchMedia) mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  d.setAttribute('data-skin', skin);
  if (skin !== 'classico') d.classList.add('sk-new');
  d.setAttribute('data-motion', motion);
  d.setAttribute('data-entry', entry);
  var layout = get('av_layout', 'nova');
  d.setAttribute('data-layout', layout === 'atual' ? 'atual' : 'nova');
  d.setAttribute('data-theme', mode === 'light' ? 'light' : 'dark');
  var fonts = skin === 'classico'
    ? ['jetbrains-mono-latin-400-normal', 'playfair-display-latin-400-normal']
    : skin === 'safira' ? ['jost-latin-400-normal', 'marcellus-latin-400-normal']
    : skin === 'onix' ? ['inter-latin-400-normal', 'bodoni-moda-latin-500-normal'] : ['manrope-latin-400-normal', 'fraunces-latin-400-normal'];
  if (location.protocol !== 'file:') fonts.forEach(function (f) { // no kit da pen as fontes já vão dentro do ficheiro
    var l = document.createElement('link');
    l.rel = 'preload'; l.as = 'font'; l.type = 'font/woff2'; l.crossOrigin = 'anonymous';
    l.href = 'vendor/fonts/' + f + '.woff2';
    document.head.appendChild(l);
  });
})();
