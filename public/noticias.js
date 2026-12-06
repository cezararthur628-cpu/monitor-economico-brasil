// Aba Notícias: economia e política econômica do Brasil e do G20, atualizada a cada 2 minutos.
(() => {
  const $ = (id) => document.getElementById(id);
  const ATUALIZA = 2 * 60 * 1000;
  const POR_PAGINA = 30;

  const PAIS = {
    BRA: 'Brasil', ARG: 'Argentina', AUS: 'Austrália', CAN: 'Canadá', CHN: 'China', FRA: 'França', DEU: 'Alemanha',
    IND: 'Índia', IDN: 'Indonésia', ITA: 'Itália', JPN: 'Japão', KOR: 'Coreia do Sul', MEX: 'México', RUS: 'Rússia',
    SAU: 'Arábia Saudita', ZAF: 'África do Sul', TUR: 'Turquia', GBR: 'Reino Unido', USA: 'Estados Unidos',
    EUU: 'União Europeia', MUNDO: 'Mundo',
  };
  const TEMA = {
    juros: 'Juros', inflacao: 'Inflação', fiscal: 'Contas públicas', comercio: 'Comércio exterior', mercados: 'Mercados',
    energia: 'Energia e commodities', emprego: 'Emprego', crescimento: 'Atividade e PIB', politica: 'Política',
  };

  let todas = [];
  let vistas = null; // links já mostrados, para marcar as novas
  let novas = new Set();
  let limite = POR_PAGINA;
  let timer = null;
  let ativa = false;
  let ultimaBusca = 0;
  const filtro = { regiao: 'todos', pais: '', tema: '', alto: false, busca: '' };

  const tira = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function haQuanto(iso) {
    const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.round(h / 24);
    return d === 1 ? 'ontem' : `há ${d} dias`;
  }

  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function cartao(n, destaque) {
    const c = el('article', 'noticia' + (destaque ? ' destaque' : '') + (n.impacto === 'alto' ? ' alto' : ''));
    const topo = el('div', 'n-selos');
    if (n.impacto === 'alto') topo.append(el('span', 'selo-n alto', 'Alto impacto'));
    if (novas.has(n.link)) topo.append(el('span', 'selo-n nova', 'Nova'));
    if (n.oficial) topo.append(el('span', 'selo-n oficial', 'Fonte oficial'));
    n.paises.slice(0, 3).forEach((p) => topo.append(el('span', 'selo-n pais', PAIS[p] || p)));
    n.temas.filter((t) => t !== 'politica' || n.temas.length === 1).slice(0, 2).forEach((t) => topo.append(el('span', 'selo-n tema', TEMA[t] || t)));
    if (n.idioma === 'en') topo.append(el('span', 'selo-n idioma', 'Em inglês'));
    c.append(topo);
    const h = el('h3', 'n-titulo');
    const a = el('a', null, n.titulo);
    a.href = n.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
    h.append(a);
    c.append(h);
    if (n.resumo && !destaque) c.append(el('p', 'n-resumo', n.resumo));
    const pe = el('p', 'n-pe');
    pe.append(el('b', null, n.fonte), document.createTextNode(' · '));
    const t = el('time', null, haQuanto(n.data));
    t.dateTime = n.data;
    t.title = new Date(n.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    pe.append(t);
    c.append(pe);
    return c;
  }

  function filtradas() {
    const q = tira(filtro.busca.trim());
    return todas.filter((n) => {
      if (filtro.regiao === 'brasil' && !n.paises.includes('BRA')) return false;
      if (filtro.regiao === 'mundo' && n.paises.length === 1 && n.paises[0] === 'BRA') return false;
      if (filtro.pais && !n.paises.includes(filtro.pais)) return false;
      if (filtro.tema && !n.temas.includes(filtro.tema)) return false;
      if (filtro.alto && n.impacto !== 'alto') return false;
      if (q && !tira(`${n.titulo} ${n.resumo} ${n.fonte}`).includes(q)) return false;
      return true;
    });
  }

  function desenhar() {
    const lista = filtradas();
    // Destaques: as 4 notícias de alto impacto mais recentes
    const dest = lista.filter((n) => n.impacto === 'alto').slice(0, 4);
    $('n-destaques-sec').hidden = !dest.length || filtro.alto;
    $('n-destaques').replaceChildren(...dest.map((n) => cartao(n, true)));
    const usados = new Set(filtro.alto ? [] : dest.map((n) => n.link));
    const resto = lista.filter((n) => !usados.has(n.link));
    $('n-lista').replaceChildren(...resto.slice(0, limite).map((n) => cartao(n, false)));
    $('n-vazio').hidden = lista.length > 0;
    $('n-mais').hidden = resto.length <= limite;
    $('n-contagem').textContent = `${lista.length} ${lista.length === 1 ? 'notícia' : 'notícias'}` +
      (lista.length !== todas.length ? ` de ${todas.length}` : '') + ' nos últimos 4 dias';
  }

  function status() {
    if (!ultimaBusca) return;
    const h = new Date(ultimaBusca).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    $('n-status').textContent = `Atualizado às ${h}` + (novas.size && vistas ? ` · ${novas.size} ${novas.size === 1 ? 'nova' : 'novas'}` : '');
  }

  async function buscar() {
    $('n-status').textContent = 'Atualizando…';
    try {
      const r = await fetch('/api/noticias', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro || 'Falha ao carregar');
      const antes = vistas;
      todas = j.noticias;
      novas = new Set(antes ? todas.filter((n) => !antes.has(n.link)).map((n) => n.link) : []);
      vistas = new Set(todas.map((n) => n.link));
      ultimaBusca = Date.parse(j.gerado_em) || Date.now();
      $('n-erro').hidden = true;
      $('n-carregando').hidden = true;
      $('n-fontes').textContent = [...new Set(j.fontes.map((f) => f.fonte))].join(', ');
      desenhar();
      status();
    } catch (e) {
      console.error(e);
      $('n-carregando').hidden = true;
      if (!todas.length) $('n-erro').hidden = false;
      $('n-status').textContent = 'Sem conexão com as fontes; tentando de novo em 2 min';
    }
  }

  function agendar() {
    clearInterval(timer);
    timer = setInterval(() => { if (ativa && document.visibilityState === 'visible') buscar(); }, ATUALIZA);
  }

  // Filtros
  const PAISES_G20 = ['BRA', 'ARG', 'AUS', 'CAN', 'CHN', 'FRA', 'DEU', 'IND', 'IDN', 'ITA', 'JPN', 'KOR', 'MEX', 'RUS', 'SAU', 'ZAF', 'TUR', 'GBR', 'USA', 'EUU'];
  $('n-pais').append(...PAISES_G20.map((p) => new Option(PAIS[p], p)).sort((a, b) => a.text.localeCompare(b.text, 'pt')));
  $('n-tema').append(...Object.entries(TEMA).map(([k, v]) => new Option(v, k)));
  document.querySelectorAll('[data-regiao]').forEach((b) => b.addEventListener('click', () => {
    filtro.regiao = b.dataset.regiao;
    document.querySelectorAll('[data-regiao]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (filtro.regiao === 'brasil') { filtro.pais = ''; $('n-pais').value = ''; }
    limite = POR_PAGINA; desenhar();
  }));
  $('n-pais').addEventListener('change', (e) => { filtro.pais = e.target.value; limite = POR_PAGINA; desenhar(); });
  $('n-tema').addEventListener('change', (e) => { filtro.tema = e.target.value; limite = POR_PAGINA; desenhar(); });
  $('n-alto').addEventListener('change', (e) => { filtro.alto = e.target.checked; limite = POR_PAGINA; desenhar(); });
  let tb; $('n-busca').addEventListener('input', (e) => { clearTimeout(tb); tb = setTimeout(() => { filtro.busca = e.target.value; limite = POR_PAGINA; desenhar(); }, 200); });
  $('n-mais').addEventListener('click', () => { limite += POR_PAGINA; desenhar(); });
  $('n-atualizar').addEventListener('click', buscar);

  // Mantém o "há X min" em dia sem buscar de novo
  setInterval(() => { if (ativa && todas.length) document.querySelectorAll('#aba-noticias time').forEach((t) => (t.textContent = haQuanto(t.dateTime))); }, 30000);

  // Ao voltar para a aba do navegador, atualiza se já passou o intervalo
  document.addEventListener('visibilitychange', () => {
    if (ativa && document.visibilityState === 'visible' && Date.now() - ultimaBusca > ATUALIZA) buscar();
  });

  addEventListener('aba', (e) => {
    ativa = e.detail === 'noticias';
    if (!ativa) return;
    if (!todas.length || Date.now() - ultimaBusca > ATUALIZA) buscar();
    agendar();
  });
})();
