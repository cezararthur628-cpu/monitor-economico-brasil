(() => {
  const $ = (id) => document.getElementById(id);
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const num = (v, n) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }));
  const el = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
    }
    filhos.forEach((f) => f != null && e.append(f));
    return e;
  };
  const info = (tip, rotulo) => el('button', { type: 'button', class: 'info', 'aria-label': `O que é: ${rotulo}?`, 'data-tip': tip, text: 'i' });

  const mesAno = (d) => { const [y, m] = d.split('-'); return `${MESES[+m - 1]}/${y}`; };
  const diasDesde = (d) => (Date.now() - new Date(d + 'T00:00:00Z')) / 86400000;

  // ---------- Definição dos indicadores ----------
  // melhor: 'baixo' | 'alto' | null — usado só para ordenar e para a análise
  const M = {
    pib_usd: { nome: 'PIB', curto: 'PIB (US$)', un: 'US$ bilhões', melhor: 'alto',
      tip: 'Valor de tudo que o país produz em um ano, convertido em dólares.',
      fmt: (v) => (v >= 1000 ? 'US$ ' + num(v / 1000, 2) + ' tri' : 'US$ ' + num(v, 0) + ' bi') },
    crescimento: { nome: 'Crescimento do PIB', curto: 'Crescimento', un: '%', melhor: 'alto',
      tip: 'Quanto a economia cresce no ano, já sem a inflação. Estimativa do FMI.',
      fmt: (v) => num(v, 1) + '%' },
    inflacao: { nome: 'Inflação', curto: 'Inflação', un: '%', melhor: 'baixo',
      tip: 'Alta média dos preços no ano. Estimativa do FMI.', fmt: (v) => num(v, 1) + '%' },
    juros: { nome: 'Juros básicos', curto: 'Juros básicos', un: '% ao ano', melhor: null,
      tip: 'Juro básico definido pelo banco central. Referência para todo o crédito.',
      fmt: (v) => num(v, 2) + '%' },
    divida: { nome: 'Dívida pública', curto: 'Dívida (% PIB)', un: '% do PIB', melhor: 'baixo',
      tip: 'Dívida do governo comparada ao PIB. Alta, pressiona juros e impostos.', fmt: (v) => num(v, 1) + '%' },
    pib_pc: { nome: 'PIB per capita', curto: 'PIB por pessoa', un: 'US$', melhor: 'alto',
      tip: 'PIB dividido pela população. Indica a renda média por pessoa.', fmt: (v) => 'US$ ' + num(v, 0) },
    desemprego: { nome: 'Desemprego', curto: 'Desemprego', un: '%', melhor: 'baixo',
      tip: 'Fatia de quem quer trabalhar e não acha emprego. Estimativa da OIT.', fmt: (v) => num(v, 1) + '%' },
    populacao: { nome: 'População', curto: 'População', un: 'habitantes', melhor: null,
      tip: 'Número de habitantes do país.',
      fmt: (v) => (v >= 1e9 ? num(v / 1e9, 2) + ' bi' : num(v / 1e6, 1) + ' mi') },
    pop_cresc: { nome: 'Crescimento da população', curto: 'Cresc. população', un: '% ao ano', melhor: null,
      tip: 'Quanto a população cresceu no último ano. Negativo: está encolhendo.', fmt: (v) => num(v, 2) + '%' },
    vida: { nome: 'Expectativa de vida', curto: 'Expectativa de vida', un: 'anos', melhor: 'alto',
      tip: 'Quantos anos, em média, vive quem nasce hoje no país.', fmt: (v) => num(v, 1) + ' anos' },
    homicidios: { nome: 'Homicídios', curto: 'Homicídios por 100 mil', un: 'por 100 mil hab.', melhor: 'baixo',
      tip: 'Assassinatos por 100 mil habitantes em um ano. Principal medida de violência.', fmt: (v) => num(v, 1) },
    subnutricao: { nome: 'Fome (subnutrição)', curto: 'Fome', un: '% da população', melhor: 'baixo',
      tip: 'Parte da população que não come o suficiente para uma vida ativa.',
      // A FAO só publica "menos de 2,5%" abaixo desse nível
      fmt: (v) => (v <= 2.5 ? '< 2,5%' : num(v, 1) + '%') },
    inseg_alim: { nome: 'Insegurança alimentar', curto: 'Insegurança alimentar', un: '% da população', melhor: 'baixo',
      tip: 'Quem comeu menos ou pulou refeições por falta de dinheiro.', fmt: (v) => num(v, 1) + '%' },
    pobreza: { nome: 'Pobreza extrema', curto: 'Pobreza extrema', un: '% da população', melhor: 'baixo',
      tip: 'Quem vive com menos de US$ 3 por dia (ajustado ao custo de vida).', fmt: (v) => num(v, 1) + '%' },
    gini: { nome: 'Desigualdade (Gini)', curto: 'Desigualdade (Gini)', un: '0 a 100', melhor: 'baixo',
      tip: 'Desigualdade de renda de 0 a 100. Quanto maior, mais desigual o país.', fmt: (v) => num(v, 1) },
  };
  const ECO = ['pib_usd', 'crescimento', 'inflacao', 'juros', 'divida', 'pib_pc', 'desemprego'];
  const SOC = ['populacao', 'pop_cresc', 'vida', 'homicidios', 'subnutricao', 'inseg_alim', 'pobreza', 'gini'];

  let G = null; // dados da API
  let paisSel = 'BRA';
  const ord = { eco: { k: 'pib_usd', asc: false }, soc: { k: 'populacao', asc: false } };

  const d = (p, k) => p.dados[k];
  const v = (p, k) => (p.dados[k] ? p.dados[k].v : null);
  const paises = () => G.paises.filter((p) => !p.grupo);
  const mediana = (k) => {
    const xs = paises().map((p) => v(p, k)).filter((x) => x != null).sort((a, b) => a - b);
    if (!xs.length) return null;
    const m = Math.floor(xs.length / 2);
    return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
  };
  const posicao = (k, iso3, desc = true) => {
    const xs = paises().filter((p) => v(p, k) != null).sort((a, b) => (desc ? v(b, k) - v(a, k) : v(a, k) - v(b, k)));
    return { pos: xs.findIndex((p) => p.iso3 === iso3) + 1, total: xs.length };
  };

  // Rótulo do período de cada dado
  function periodo(k, x) {
    if (!x) return '';
    if (k === 'juros') return mesAno(x.data);
    if (['pib_usd', 'pib_pc', 'crescimento', 'inflacao', 'divida'].includes(k)) return x.ano + (+x.ano >= G.ano_referencia ? ' (est.)' : '');
    return x.ano;
  }
  const velho = (k, x) => (k === 'juros' ? diasDesde(x.data) > 120 : G.ano_referencia - +x.ano >= 5);

  // ---------- Tabelas ----------
  function tabela(id, chaves, grupo) {
    const t = $(id); t.replaceChildren();
    const o = ord[grupo];
    const cab = el('tr', {}, el('th', { scope: 'col', text: 'País' }));
    chaves.forEach((k) => {
      const est = ['pib_usd', 'pib_pc', 'crescimento', 'inflacao', 'divida'].includes(k) ? ` ${G.ano_referencia}` : '';
      const b = el('button', { type: 'button', class: 'ord', text: M[k].curto + est });
      if (o.k === k) b.setAttribute('aria-sort', o.asc ? 'ascending' : 'descending');
      b.addEventListener('click', () => { o.asc = o.k === k ? !o.asc : false; o.k = k; tabela(id, chaves, grupo); });
      cab.append(el('th', { scope: 'col' }, el('span', { class: 'th-wrap' }, b, info(M[k].tip, M[k].nome))));
    });
    t.append(el('thead', {}, cab));
    const corpo = el('tbody');
    const lista = [...paises()].sort((a, b) => {
      const x = v(a, o.k), y = v(b, o.k);
      if (x == null) return 1; if (y == null) return -1;
      return o.asc ? x - y : y - x;
    });
    const ue = G.paises.find((p) => p.grupo);
    [...lista, ue].filter(Boolean).forEach((p) => {
      const tr = el('tr', { class: [p.iso3 === 'BRA' ? 'destaque' : '', p.grupo ? 'grupo' : ''].join(' ').trim(), tabindex: '0' });
      tr.append(el('td', { text: p.nome }));
      chaves.forEach((k) => {
        const x = d(p, k);
        const td = el('td', { text: x ? M[k].fmt(x.v) : '—' });
        if (x && (grupo === 'soc' || k === 'juros' || k === 'desemprego')) td.append(el('span', { class: 'ano' + (velho(k, x) ? ' velho' : ''), text: periodo(k, x) }));
        tr.append(td);
      });
      const abrir = () => { paisSel = p.iso3; $('sel-pais').value = p.iso3; detalhe(); location.hash = 'pais'; mostrar('g20'); $('pais').scrollIntoView({ behavior: 'smooth' }); };
      tr.addEventListener('click', (e) => { if (!e.target.closest('.info')) abrir(); });
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') abrir(); });
      corpo.append(tr);
    });
    t.append(corpo);
  }

  // ---------- Ranking em barras ----------
  function ranking(id, k, notaId) {
    const box = $(id); box.replaceChildren();
    const m = M[k];
    const lista = G.paises.filter((p) => v(p, k) != null).sort((a, b) => v(b, k) - v(a, k));
    const anos = [...new Set(lista.map((p) => periodo(k, d(p, k))))];
    $(notaId).textContent = `${m.nome}, em ${m.un}. ${anos.length === 1 ? 'Dados de ' + anos[0] + '.' : 'Ano do dado mais recente de cada país ao lado do valor.'}`;
    const W = Math.max(280, box.clientWidth || 600);
    const lin = 26, H = lista.length * lin + 8;
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', `${m.nome} nos países do G20, do maior para o menor`);
    // largura do nome mais longo
    const tmp = svg.append('g'); let wn = 0, wv = 0;
    lista.forEach((p) => {
      wn = Math.max(wn, tmp.append('text').text(p.nome).node().getComputedTextLength());
      const t = m.fmt(v(p, k)) + (anos.length > 1 ? `  ${periodo(k, d(p, k))}` : '');
      wv = Math.max(wv, tmp.append('text').attr('class', 'v').text(t).node().getComputedTextLength());
    });
    tmp.remove();
    const x0 = Math.ceil(wn) + 10, x1 = W - Math.ceil(wv) - 10;
    const lo = Math.min(0, d3.min(lista, (p) => v(p, k)));
    const x = d3.scaleLinear().domain([lo, d3.max(lista, (p) => v(p, k)) || 1]).range([x0, Math.max(x0 + 40, x1)]);
    lista.forEach((p, i) => {
      const y = i * lin + 4, val = v(p, k);
      const cor = p.iso3 === 'BRA' ? 'var(--c1)' : p.iso3 === paisSel ? 'var(--c0)' : p.grupo ? 'var(--axis)' : 'color-mix(in srgb, var(--c0) 45%, var(--panel))';
      svg.append('text').attr('x', x0 - 8).attr('y', y + lin / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'middle')
        .style('font-weight', p.iso3 === 'BRA' ? 600 : 400).text(p.nome);
      svg.append('rect').attr('x', Math.min(x(0), x(val))).attr('y', y + 4).attr('height', lin - 10)
        .attr('width', Math.max(1, Math.abs(x(val) - x(0)))).attr('rx', 3).style('fill', cor);
      svg.append('text').attr('class', 'v').attr('x', Math.max(x(val), x(0)) + 6).attr('y', y + lin / 2).attr('dominant-baseline', 'middle')
        .text(m.fmt(val) + (anos.length > 1 ? `  ${periodo(k, d(p, k))}` : ''));
    });
    if (lo < 0) svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', H).style('stroke', 'var(--axis)');
  }

  // ---------- País em detalhe ----------
  function cartao(k, x, extra) {
    const m = M[k];
    return el('article', { class: 'tile' },
      el('h3', {}, m.nome, ' ', info(m.tip, m.nome)),
      el('div', { class: 'val', text: x ? m.fmt(x.v) : '—' }),
      el('div', { class: 'meta', text: x ? `${m.un} · ${periodo(k, x)}${extra ? ' · ' + extra : ''}` : 'sem dado publicado' }));
  }

  function comparar(valor, med, fmt) {
    if (valor == null || med == null) return null;
    const dif = valor - med;
    const rel = Math.abs(dif) < 0.05 * Math.max(Math.abs(med), 0.1) ? 'próximo da' : dif > 0 ? 'acima da' : 'abaixo da';
    return `${rel} mediana do G20 (${fmt(med)})`;
  }

  function detalhe() {
    const p = G.paises.find((x) => x.iso3 === paisSel);
    const cards = $('pais-cards'); cards.replaceChildren();
    [...ECO, ...SOC].forEach((k) => cards.append(cartao(k, d(p, k), k === 'juros' && d(p, k) ? p.banco_central : '')));

    const lis = [];
    const f = (k) => M[k].fmt;
    const ano = G.ano_referencia;
    if (!p.grupo && v(p, 'pib_usd') != null) {
      const r = posicao('pib_usd', p.iso3);
      lis.push(`${r.pos}ª maior economia entre os ${r.total} países do G20, com PIB de ${f('pib_usd')(v(p, 'pib_usd'))} em ${ano} (estimativa do FMI).`);
    }
    if (v(p, 'crescimento') != null) lis.push(`Crescimento estimado de ${f('crescimento')(v(p, 'crescimento'))} em ${d(p, 'crescimento').ano}, ${comparar(v(p, 'crescimento'), mediana('crescimento'), f('crescimento'))}.`);
    if (v(p, 'inflacao') != null) lis.push(`Inflação média estimada de ${f('inflacao')(v(p, 'inflacao'))} em ${d(p, 'inflacao').ano}, ${comparar(v(p, 'inflacao'), mediana('inflacao'), f('inflacao'))}.`);
    if (v(p, 'juros') != null && v(p, 'inflacao') != null) {
      const real = v(p, 'juros') - v(p, 'inflacao');
      const reais = paises().filter((q) => v(q, 'juros') != null && v(q, 'inflacao') != null).map((q) => ({ iso3: q.iso3, r: v(q, 'juros') - v(q, 'inflacao') })).sort((a, b) => b.r - a.r);
      const pos = reais.findIndex((q) => q.iso3 === p.iso3) + 1;
      let t = `Juro real aproximado de ${num(real, 1)}% (juro básico de ${f('juros')(v(p, 'juros'))} menos a inflação estimada)`;
      if (pos) t += pos === 1 ? `, o mais alto entre ${reais.length} países do G20` : `, o ${pos}º mais alto entre ${reais.length} países do G20`;
      if (velho('juros', d(p, 'juros'))) t += `. Atenção: a última taxa informada ao BIS é de ${mesAno(d(p, 'juros').data)}`;
      lis.push(t + '.');
    }
    if (v(p, 'divida') != null) lis.push(`Dívida pública de ${f('divida')(v(p, 'divida'))} do PIB, ${comparar(v(p, 'divida'), mediana('divida'), f('divida'))}.`);
    if (v(p, 'desemprego') != null) lis.push(`Desemprego de ${f('desemprego')(v(p, 'desemprego'))} em ${d(p, 'desemprego').ano} pela estimativa da OIT, ${comparar(v(p, 'desemprego'), mediana('desemprego'), f('desemprego'))}.`);
    if (v(p, 'homicidios') != null) {
      const med = mediana('homicidios'), h = v(p, 'homicidios');
      const vezes = h / med;
      lis.push(`Taxa de homicídios de ${num(h, 1)} por 100 mil habitantes em ${d(p, 'homicidios').ano}` +
        (vezes >= 1.5 ? `, ${num(vezes, 1)} vezes a mediana do G20 (${num(med, 1)}).` : vezes <= 0.67 ? `, abaixo da mediana do G20 (${num(med, 1)}).` : `, perto da mediana do G20 (${num(med, 1)}).`));
    }
    if (v(p, 'inseg_alim') != null) lis.push(`${f('inseg_alim')(v(p, 'inseg_alim'))} da população em insegurança alimentar moderada ou grave em ${d(p, 'inseg_alim').ano}, ${comparar(v(p, 'inseg_alim'), mediana('inseg_alim'), f('inseg_alim'))}.`);
    if (v(p, 'gini') != null && !p.grupo) {
      const r = posicao('gini', p.iso3);
      lis.push(`Índice de Gini de ${num(v(p, 'gini'), 1)} (${d(p, 'gini').ano}): ${r.pos === 1 ? 'o país mais desigual' : r.pos + 'º mais desigual'} entre ${r.total} países do G20 com dado.`);
    }
    const ul = $('pais-analise'); ul.replaceChildren(...lis.map((t) => el('li', { text: t })));
  }

  // ---------- Brasil em números ----------
  function brasilSocial() {
    const p = G.paises.find((x) => x.iso3 === 'BRA');
    const box = $('br-social'); box.replaceChildren();
    const ib = G.brasil_ibge;
    box.append(ib ? el('article', { class: 'tile' },
      el('h3', {}, 'População', ' ', info('Número de habitantes do Brasil, pela estimativa oficial do IBGE.', 'População')),
      el('div', { class: 'val', text: num(ib.v / 1e6, 1) + ' mi' }),
      el('div', { class: 'meta', text: `IBGE · estimativa ${ib.ano}` })) : cartao('populacao', d(p, 'populacao')));
    ['homicidios', 'inseg_alim', 'pobreza', 'gini', 'vida'].forEach((k) => box.append(cartao(k, d(p, k))));
  }

  // ---------- Montagem ----------
  function opcoes(sel, chaves, atual) {
    sel.replaceChildren(...chaves.map((k) => new Option(M[k].nome, k)));
    sel.value = atual;
  }
  function desenhar() {
    if (!G) return;
    tabela('tab-eco', ECO, 'eco');
    tabela('tab-soc', SOC, 'soc');
    if (!$('aba-g20').hidden) { ranking('ch-rank-eco', $('rank-eco').value, 'rank-eco-nota'); }
    if (!$('aba-sociedade').hidden) { ranking('ch-rank-soc', $('rank-soc').value, 'rank-soc-nota'); }
    detalhe(); brasilSocial();
  }

  let carregando = null;
  function carregar() {
    if (carregando) return carregando;
    carregando = fetch('/api/g20')
      .then((r) => r.json().then((j) => { if (!r.ok) throw new Error(j.detalhe || j.erro); return j; }))
      .then((j) => {
        G = j;
        document.querySelectorAll('.g-carregando').forEach((e) => (e.hidden = true));
        opcoes($('rank-eco'), ECO, 'crescimento');
        opcoes($('rank-soc'), SOC, 'homicidios');
        $('sel-pais').replaceChildren(...G.paises.map((p) => new Option(p.nome, p.iso3)));
        $('sel-pais').value = paisSel;
        document.querySelectorAll('.g-ano').forEach((e) => (e.textContent = `${G.ano_referencia} em diante`));
        $('g-gerado').textContent = new Date(G.gerado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        desenhar();
      })
      .catch((e) => {
        console.error(e); carregando = null;
        document.querySelectorAll('.g-carregando').forEach((x) => (x.hidden = true));
        document.querySelectorAll('.g-erro').forEach((x) => (x.hidden = false));
      });
    return carregando;
  }

  $('rank-eco').addEventListener('change', () => ranking('ch-rank-eco', $('rank-eco').value, 'rank-eco-nota'));
  $('rank-soc').addEventListener('change', () => ranking('ch-rank-soc', $('rank-soc').value, 'rank-soc-nota'));
  $('sel-pais').addEventListener('change', (e) => { paisSel = e.target.value; detalhe(); ranking('ch-rank-eco', $('rank-eco').value, 'rank-eco-nota'); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => {
    if (!G) return;
    if (!$('aba-g20').hidden) ranking('ch-rank-eco', $('rank-eco').value, 'rank-eco-nota');
    if (!$('aba-sociedade').hidden) ranking('ch-rank-soc', $('rank-soc').value, 'rank-soc-nota');
  }, 150); });

  // ---------- Abas (pelo endereço: #brasil, #g20, #sociedade, #noticias) ----------
  const ABAS = ['brasil', 'g20', 'sociedade', 'noticias'];
  function mostrar(aba) {
    ABAS.forEach((a) => { $('aba-' + a).hidden = a !== aba; });
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.dataset.aba === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('foot-g20').hidden = aba !== 'g20' && aba !== 'sociedade';
    if (aba === 'g20' || aba === 'sociedade') carregar().then(() => desenhar());
    dispatchEvent(new CustomEvent('aba', { detail: aba }));
    dispatchEvent(new Event('resize')); // redesenha os gráficos da aba que apareceu
  }
  function rota() {
    const h = location.hash.slice(1);
    mostrar(h === 'pais' ? 'g20' : ABAS.includes(h) ? h : 'brasil');
  }
  addEventListener('hashchange', rota);
  rota();
})();
