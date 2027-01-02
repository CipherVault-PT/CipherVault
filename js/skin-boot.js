/* Aspeto: aplica o estilo (Ónix & Ouro ou Nórdico) e o movimento antes de a página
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
  // a v13.31 ficou só com dois estilos: quem tinha Safira & Platina (o de origem) ou o Clássico passa para o Ónix & Ouro
  var skin = get('av_skin', '');
  if (skin !== 'onix' && skin !== 'nordico') {
    try { if (skin || get('av_skin_intro', '') === '2') localStorage.setItem('av_skin_moved', '1'); localStorage.setItem('av_skin', 'onix'); } catch (e) {}
    skin = 'onix';
  }
  var mode = get('cv_theme_mode', 'dark');
  // o «Tema automático» saiu (v13.32): quem o tinha ligado fica com o modo em que estava
  if (get('av_theme_auto', '')) try {
    if (get('av_theme_auto', '') === '1' && window.matchMedia) localStorage.setItem('cv_theme_mode', mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    localStorage.removeItem('av_theme_auto');
  } catch (e) {}
  d.setAttribute('data-skin', skin);
  d.classList.add('sk-new');
  // movimento: sempre completo (a escolha saiu na v13.32); só para quando o próprio aparelho pede menos animações
  var less = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var motion = function () { d.setAttribute('data-motion', less && less.matches ? 'desligado' : 'completo'); };
  motion(); if (less && less.addEventListener) less.addEventListener('change', motion);
  try { localStorage.removeItem('av_motion'); } catch (e) {}
  try { localStorage.removeItem('av_layout'); } catch (e) {} // a disposição «Anterior» saiu (v13.32)
  d.setAttribute('data-theme', mode === 'light' ? 'light' : 'dark');
  var fonts = skin === 'onix' ? ['inter-latin-400-normal', 'bodoni-moda-latin-500-normal'] : ['manrope-latin-400-normal', 'fraunces-latin-400-normal'];
  if (location.protocol !== 'file:') fonts.forEach(function (f) { // no kit da pen as fontes já vão dentro do ficheiro
    var l = document.createElement('link');
    l.rel = 'preload'; l.as = 'font'; l.type = 'font/woff2'; l.crossOrigin = 'anonymous';
    l.href = 'vendor/fonts/' + f + '.woff2';
    document.head.appendChild(l);
  });
})();
