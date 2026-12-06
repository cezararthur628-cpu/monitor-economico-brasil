(() => {
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const num = (v, n) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }));
  const pct = (v, n = 2) => (v == null ? '—' : (v > 0 ? '+' : '') + num(v, n) + '%');
  const pdate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d || 1)); };
  const dia = (s) => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
  const mesAno = (s) => { if (!s) return '—'; const [y, m] = s.split('-'); return `${MESES[+m - 1]}/${y}`; };
  const $ = (id) => document.getElementById(id);
  const put = (id, txt, cls) => { const el = $(id); if (!el) return; el.textContent = txt; el.classList.remove('good', 'bad', 'warn'); if (cls) el.classList.add(cls); };
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  let DADOS = null;
  let periodo = 180;

  // Último fechamento, com variação sobre o dia anterior e sobre 30 dias antes
  function hoje(diario) {
    const r = diario.filter((d) => d.dolar != null);
    const u = r[r.length - 1], a = r[r.length - 2];
    const t = pdate(u.data); t.setUTCDate(t.getUTCDate() - 30);
    const ts = t.toISOString().slice(0, 10);
    const m30 = [...r].reverse().find((d) => d.data <= ts) || r[0];
    const p = (x, y) => Math.round((x / y - 1) * 10000) / 100;
    return { ...u, dolar_dia: p(u.dolar, a.dolar), dolar_30d: p(u.dolar, m30.dolar), euro_dia: p(u.euro, a.euro) };
  }

  // Valor mais recente de cada série mensal, com mês e valor anterior
  function ultimo(mensal, k) {
    const i = mensal.map((d) => d[k]).findLastIndex((v) => v != null);
    return i < 0 ? {} : { v: mensal[i][k], mes: mensal[i].mes, ant: i > 0 ? mensal[i - 1][k] : null };
  }

  function linha(el, o) {
    el.replaceChildren();
    const rows = o.rows;
    if (!rows.length) { el.textContent = 'Sem dados no período.'; return; }
    const W = Math.max(240, el.clientWidth || 600), H = W < 480 ? 200 : 230;
    const m = { t: 10, r: 14, b: 26, l: 40 };
    const xs = rows.map((r) => pdate(r[o.x]));
    const vals = rows.flatMap((r) => o.series.map((s) => r[s.key])).filter((v) => v != null);
    let lo = d3.min(vals), hi = d3.max(vals);
    if (o.band) { lo = Math.min(lo, o.band[0]); hi = Math.max(hi, o.band[1]); }
    const pad = (hi - lo) * 0.08 || 0.5;
    const y = d3.scaleLinear().domain([lo - pad, hi + pad]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label);
    const ticksY = y.ticks(5);
    const tmp = svg.append('g'); let maxw = 0;
    ticksY.forEach((t) => { const tx = tmp.append('text').attr('class', 'tick-m').text(o.yfmt(t)); maxw = Math.max(maxw, tx.node().getComputedTextLength()); });
    tmp.remove();
    m.l = Math.ceil(maxw) + 10;
    const x = d3.scaleUtc().domain(d3.extent(xs)).range([m.l, W - m.r]);
    if (o.band) {
      svg.append('rect').attr('x', m.l).attr('width', W - m.r - m.l).attr('y', y(o.band[1])).attr('height', y(o.band[0]) - y(o.band[1]))
        .style('fill', 'var(--band)').style('opacity', 0.12);
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(o.ref)).attr('y2', y(o.ref)).style('stroke', 'var(--axis)').style('stroke-dasharray', '4 4');
    }
    svg.append('g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).tickValues(ticksY).tickSize(-(W - m.l - m.r)).tickFormat(o.yfmt))
      .call((g) => g.select('.domain').remove())
      .call((g) => g.selectAll('.tick line').style('stroke', 'var(--grid)'));
    const nx = Math.max(2, Math.min(7, Math.floor((W - m.l) / 80)));
    const xfmt = (d) => (o.daily ? `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}` : `${MESES[d.getUTCMonth()]}/${String(d.getUTCFullYear()).slice(2)}`);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).ticks(nx).tickFormat(xfmt).tickSizeOuter(0))
      .call((g) => g.selectAll('.tick line').remove())
      .call((g) => g.select('.domain').style('stroke', 'var(--axis)'));
    const cores = ['var(--c0)', 'var(--c1)'];
    const defs = svg.append('defs');
    const uid = 'g' + Math.random().toString(36).slice(2, 8);
    o.series.forEach((s, i) => {
      // Área em degradê sob a linha (mais forte na primeira série)
      const gid = `${uid}-${i}`;
      const g = defs.append('linearGradient').attr('id', gid).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
      g.append('stop').attr('offset', '0%').style('stop-color', cores[i]).style('stop-opacity', i === 0 ? 0.35 : 0.16);
      g.append('stop').attr('offset', '100%').style('stop-color', cores[i]).style('stop-opacity', 0);
      const area = d3.area().defined((r) => r[s.key] != null).x((r, j) => x(xs[j])).y0(H - m.b).y1((r) => y(r[s.key])).curve(d3.curveMonotoneX);
      svg.append('path').datum(rows).attr('d', area).style('fill', `url(#${gid})`);
    });
    o.series.forEach((s, i) => {
      const ln = d3.line().defined((r) => r[s.key] != null).x((r, j) => x(xs[j])).y((r) => y(r[s.key])).curve(d3.curveMonotoneX);
      svg.append('path').datum(rows).attr('d', ln).style('fill', 'none').style('stroke', cores[i]).style('stroke-width', 2.25).style('stroke-linejoin', 'round')
        .style('filter', `drop-shadow(0 0 6px color-mix(in srgb, ${cores[i]} 45%, transparent))`);
      const li = rows.map((r) => r[s.key]).findLastIndex((v) => v != null);
      if (li >= 0) svg.append('circle').attr('cx', x(xs[li])).attr('cy', y(rows[li][s.key])).attr('r', 4).style('fill', cores[i]).style('stroke', 'var(--panel)').style('stroke-width', 2);
    });
    const guia = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--axis)').style('opacity', 0);
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.append(tip);
    const bis = d3.bisector((d) => d).center;
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointerdown pointermove', (ev) => {
        const [px] = d3.pointer(ev); const i = bis(xs, x.invert(px)); const r = rows[i];
        guia.attr('x1', x(xs[i])).attr('x2', x(xs[i])).style('opacity', 1);
        tip.replaceChildren();
        const h = document.createElement('strong'); h.textContent = o.daily ? dia(r[o.x]) : mesAno(r[o.x]); tip.append(h);
        o.series.forEach((s) => { const d = document.createElement('div'); d.textContent = `${s.label}: ${r[s.key] == null ? '—' : o.tfmt(r[s.key])}`; tip.append(d); });
        tip.hidden = false;
        const tw = tip.offsetWidth; let left = x(xs[i]) + 12; if (left + tw > W) left = x(xs[i]) - tw - 12;
        tip.style.left = Math.max(0, left) + 'px'; tip.style.top = m.t + 'px';
      })
      .on('pointerleave pointercancel', () => { tip.hidden = true; guia.style('opacity', 0); });
  }

  function graficos() {
    if (!DADOS) return;
    const { diario, mensal } = DADOS;
    const t = pdate(diario[diario.length - 1].data); t.setUTCDate(t.getUTCDate() - periodo);
    const ts = t.toISOString().slice(0, 10);
    const rec = diario.filter((d) => d.data >= ts);
    linha($('ch-cambio'), { rows: rec, x: 'data', daily: true, label: 'Cotação do dólar e do euro no período',
      series: [{ key: 'dolar', label: 'Dólar' }, { key: 'euro', label: 'Euro' }], yfmt: (v) => num(v, 2), tfmt: (v) => 'R$ ' + num(v, 4) });
    linha($('ch-juros'), { rows: rec, x: 'data', daily: true, label: 'Selic meta e CDI no período',
      series: [{ key: 'selic', label: 'Selic meta' }, { key: 'cdi', label: 'CDI' }], yfmt: (v) => num(v, 1), tfmt: (v) => num(v, 2) + '%' });
    linha($('ch-ipca'), { rows: mensal.filter((r) => r.ipca_12m != null), x: 'mes', label: 'IPCA acumulado em 12 meses comparado ao intervalo da meta',
      series: [{ key: 'ipca_12m', label: 'IPCA 12m' }], band: [1.5, 4.5], ref: 3, yfmt: (v) => num(v, 1), tfmt: (v) => num(v, 2) + '%' });
    linha($('ch-des'), { rows: mensal.filter((r) => r.desemprego != null), x: 'mes', label: 'Taxa de desocupação ao longo do tempo',
      series: [{ key: 'desemprego', label: 'Desocupação' }], yfmt: (v) => num(v, 1), tfmt: (v) => num(v, 1) + '%' });
  }

  function render() {
    const { diario, mensal, focus, gerado_em } = DADOS;
    const h = hoje(diario);
    const ip = ultimo(mensal, 'ipca_12m'), im = ultimo(mensal, 'ipca_mes'), de = ultimo(mensal, 'desemprego'), dv = ultimo(mensal, 'divida_pib');

    put('v-dolar', 'R$ ' + num(h.dolar, 4)); put('v-dolar-dia', pct(h.dolar_dia)); put('v-dolar-30', pct(h.dolar_30d));
    put('v-euro', 'R$ ' + num(h.euro, 4)); put('v-euro-dia', pct(h.euro_dia));
    put('v-selic', num(h.selic, 2) + '%'); put('v-cdi', num(h.cdi, 2) + '%');
    put('v-ipca', num(ip.v, 2) + '%', ip.v > 4.5 || ip.v < 1.5 ? 'warn' : null); put('v-ipca-ref', mesAno(ip.mes)); put('v-ipca-mes', pct(im.v));
    put('v-des', num(de.v, 1) + '%'); put('v-des-ant', num(de.ant, 1) + '%');
    put('v-des-ref', 'tri. até ' + mesAno(de.mes), de.v < de.ant ? 'good' : de.v > de.ant ? 'bad' : null);
    put('v-div', num(dv.v, 1) + '%'); put('v-div-ant', num(dv.ant, 1) + '%');
    put('v-div-ref', mesAno(dv.mes), dv.v > dv.ant ? 'bad' : dv.v < dv.ant ? 'good' : null);

    const anos = [...new Set(focus.map((f) => f.ano))].sort();
    put('focus-a1', anos[0] || '—'); put('focus-a2', anos[1] || '—');
    put('focus-data', focus[0] ? dia(focus[0].data_pesquisa) : '—');
    const tb = $('focus-body'); tb.replaceChildren();
    const linhas = [];
    focus.forEach((f) => {
      let r = linhas.find((l) => l.indicador === f.indicador);
      if (!r) { r = { indicador: f.indicador, v: [null, null], resp: 0 }; linhas.push(r); }
      r.v[anos.indexOf(f.ano)] = f.mediana; r.resp = Math.max(r.resp, f.respondentes);
    });
    const fm = (ind, v) => (v == null ? '—' : ind.startsWith('Dólar') ? 'R$ ' + num(v, 2) : num(v, 2) + '%');
    const NOME = {
      'IPCA (%)': ['Inflação (IPCA)', 'Inflação que o mercado espera para o ano.'],
      'Selic fim de ano (% a.a.)': ['Selic em dezembro', 'Juro básico do país que o mercado espera no fim do ano.'],
      'PIB (% cresc.)': ['Crescimento do PIB', 'PIB é tudo que o país produz. Aqui, quanto deve crescer no ano.'],
      'Dólar fim de ano (R$)': ['Dólar em dezembro', 'Preço do dólar em reais que o mercado espera no fim do ano.'],
    };
    linhas.forEach((r) => {
      const tr = tb.insertRow();
      const [nome, tip] = NOME[r.indicador] || [r.indicador, null];
      const span = document.createElement('span'); span.className = 'ind'; span.textContent = nome;
      if (tip) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'info'; b.textContent = 'i';
        b.setAttribute('aria-label', `O que é: ${nome}?`); b.dataset.titulo = nome; b.dataset.tip = tip;
        span.append(b);
      }
      tr.insertCell().append(span);
      tr.insertCell().textContent = fm(r.indicador, r.v[0]);
      tr.insertCell().textContent = fm(r.indicador, r.v[1]);
      const cr = tr.insertCell(); cr.className = 'col-resp'; cr.textContent = String(r.resp);
    });

    put('foot-data', dia(h.data));
    put('foot-gerado', new Date(gerado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }));
    $('app').classList.remove('loading');
    graficos();
  }

  // Explicações: passar o mouse (computador) ou tocar (celular) no ícone "i"
  const pop = $('pop');
  const temHover = matchMedia('(hover: hover) and (pointer: fine)');
  let atual = null;
  function posicionar() {
    if (!atual) return;
    const r = atual.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const w = Math.min(340, vw - 24);
    pop.style.width = w + 'px';
    const left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, vw - w - 12));
    const h = pop.offsetHeight;
    let top = r.bottom + 10;
    if (top + h > innerHeight - 8 && r.top - h - 10 > 0) top = r.top - h - 10;
    pop.style.left = left + scrollX + 'px';
    pop.style.top = top + scrollY + 'px';
  }
  function abrir(b) {
    if (atual && atual !== b) fechar();
    atual = b;
    pop.textContent = b.dataset.tip || '';
    pop.hidden = false;
    b.setAttribute('aria-expanded', 'true');
    b.setAttribute('aria-describedby', 'pop');
    posicionar();
  }
  function fechar() {
    if (!atual) return;
    atual.setAttribute('aria-expanded', 'false');
    atual.removeAttribute('aria-describedby');
    atual = null; pop.hidden = true;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.info');
    if (b) { if (atual === b && !temHover.matches) fechar(); else abrir(b); return; }
    if (!e.target.closest('#pop')) fechar();
  });
  document.addEventListener('mouseover', (e) => { if (!temHover.matches) return; const b = e.target.closest('.info'); if (b) abrir(b); });
  document.addEventListener('mouseout', (e) => {
    if (!temHover.matches) return;
    const b = e.target.closest('.info');
    if (b && b === atual && !b.contains(e.relatedTarget)) fechar();
  });
  document.addEventListener('focusin', (e) => { const b = e.target.closest && e.target.closest('.info'); if (b && b.matches(':focus-visible')) abrir(b); });
  document.addEventListener('focusout', (e) => { if (e.target === atual) fechar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  addEventListener('resize', posicionar);
  addEventListener('scroll', posicionar, { passive: true });

  $('periodo').addEventListener('change', (e) => { periodo = +e.target.value; graficos(); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(graficos, 150); });

  window.apiFetch('/api/dados')
    .then((r) => r.json().then((j) => { if (!r.ok) throw new Error(j.erro || 'Falha ao carregar'); return j; }))
    .then((j) => { DADOS = j; render(); })
    .catch((e) => {
      $('erro').hidden = false; console.error(e);
    });
})();
