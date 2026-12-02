// Busca os dados no Banco Central do Brasil (SGS e Boletim Focus) e devolve
// três conjuntos já organizados para o painel: diario, mensal e focus.

const UA = { 'User-Agent': 'monitor-economico-brasil' };

const br = (d) =>
  `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;

async function getJSON(url) {
  const r = await fetch(url, { headers: UA, cache: 'no-store' });
  if (r.status !== 200) throw new Error(`BCB respondeu ${r.status} para ${url}`);
  return r.json();
}

// O gateway do Banco Central às vezes "trava" um endereço específico
// (responde 304 sem conteúdo ou erro). A mesma consulta escrita de outro
// jeito costuma funcionar, então tentamos algumas variações equivalentes.
async function tentar(urls) {
  let ultimoErro;
  for (const u of urls) {
    try { return await getJSON(u); } catch (e) { ultimoErro = e; }
  }
  throw ultimoErro;
}

async function sgs(serie, inicio, fim) {
  const base = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json`;
  const antes = new Date(inicio); antes.setUTCDate(antes.getUTCDate() - 1);
  const rows = await tentar([
    `${base}&dataInicial=${br(inicio)}&dataFinal=${br(fim)}`,
    `${base}&dataInicial=${br(inicio)}`,
    `${base}&dataInicial=${br(antes)}`,
    `${base}&dataInicial=${br(antes)}&dataFinal=${br(fim)}`,
  ]);
  if (!Array.isArray(rows) || !rows.length) throw new Error(`Série ${serie} veio vazia`);
  const res = new Map();
  for (const r of rows) {
    const [d, m, y] = r.data.split('/');
    res.set(`${y}-${m}-${d}`, Number(r.valor));
  }
  return res;
}

export async function carregarDados(agora = new Date()) {
  const hoje = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()));
  const iniD = new Date(hoje); iniD.setUTCDate(iniD.getUTCDate() - 550);
  const iniM = new Date(Date.UTC(hoje.getUTCFullYear() - 2, 0, 1));

  const mensalSeries = { ipca_mes: 433, ipca_12m: 13522, igpm_mes: 189, desemprego: 24369, divida_pib: 13762, pib_mensal_bi: 4380 };

  const filtro = "(Indicador eq 'IPCA' or Indicador eq 'Selic' or Indicador eq 'PIB Total' or Indicador eq 'Câmbio') and baseCalculo eq 0";
  const q = new URLSearchParams({
    $top: '60', $filter: filtro, $orderby: 'Data desc', $format: 'json',
    $select: 'Indicador,Data,DataReferencia,Mediana,numeroRespondentes',
  }).toString().replace(/\+/g, '%20');

  const [dol, eur, sel, cdi, focusRaw, ...mens] = await Promise.all([
    sgs(1, iniD, hoje), sgs(21619, iniD, hoje), sgs(432, iniD, hoje), sgs(4389, iniD, hoje),
    tentar([
      'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?' + q,
      'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?' + q + '&$skip=0',
    ]),
    ...Object.values(mensalSeries).map((s) => sgs(s, iniM, hoje)),
  ]);

  // Diário: Selic e CDI repetem o último valor nos dias sem divulgação
  const dias = [...new Set([...dol.keys(), ...eur.keys()])].sort();
  let ls = null, lc = null;
  const diario = dias.map((k) => {
    if (sel.has(k)) ls = sel.get(k);
    if (cdi.has(k)) lc = cdi.get(k);
    return { data: k, dolar: dol.get(k) ?? null, euro: eur.get(k) ?? null, selic: ls, cdi: lc };
  });

  // Mensal
  const chaves = Object.keys(mensalSeries);
  const meses = [...new Set(mens.flatMap((m) => [...m.keys()]))].sort();
  const mensal = meses.map((m) => {
    const row = { mes: m.slice(0, 7) };
    chaves.forEach((k, i) => {
      let v = mens[i].get(m) ?? null;
      if (k === 'pib_mensal_bi' && v != null) v = Math.round(v / 100) / 10;
      row[k] = v;
    });
    return row;
  });

  // Focus: pesquisa mais recente, ano corrente e seguinte
  const f = focusRaw.value || [];
  const ultima = f.reduce((a, r) => (r.Data > a ? r.Data : a), '');
  const nomes = { IPCA: 'IPCA (%)', Selic: 'Selic fim de ano (% a.a.)', 'PIB Total': 'PIB (% cresc.)', 'Câmbio': 'Dólar fim de ano (R$)' };
  const ordem = Object.values(nomes);
  const anos = [String(hoje.getUTCFullYear()), String(hoje.getUTCFullYear() + 1)];
  const focus = f
    .filter((r) => r.Data === ultima && anos.includes(r.DataReferencia) && nomes[r.Indicador])
    .map((r) => ({ indicador: nomes[r.Indicador], ano: r.DataReferencia, mediana: r.Mediana, respondentes: r.numeroRespondentes, data_pesquisa: r.Data }))
    .sort((a, b) => ordem.indexOf(a.indicador) - ordem.indexOf(b.indicador) || a.ano.localeCompare(b.ano));

  return { gerado_em: new Date().toISOString(), diario, mensal, focus };
}
