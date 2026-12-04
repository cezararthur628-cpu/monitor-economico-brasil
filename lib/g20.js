// Dados do G20 (19 países + União Europeia) a partir de fontes oficiais internacionais,
// que compilam as estatísticas de cada país num padrão comparável:
//  - FMI, World Economic Outlook (DataMapper): PIB, crescimento, inflação, dívida
//  - BIS (Banco de Compensações Internacionais): taxa básica de juros de cada banco central
//  - Banco Mundial (WDI), que reúne UNODC, FAO, OIT, ONU-População e o próprio Banco Mundial
//  - IBGE (SIDRA): população estimada do Brasil

export const PAISES = [
  { iso3: 'ARG', iso2: 'AR', nome: 'Argentina', bis: 'AR', bc: 'Banco Central de la República Argentina' },
  { iso3: 'AUS', iso2: 'AU', nome: 'Austrália', bis: 'AU', bc: 'Reserve Bank of Australia' },
  { iso3: 'BRA', iso2: 'BR', nome: 'Brasil', bis: 'BR', bc: 'Banco Central do Brasil' },
  { iso3: 'CAN', iso2: 'CA', nome: 'Canadá', bis: 'CA', bc: 'Bank of Canada' },
  { iso3: 'CHN', iso2: 'CN', nome: 'China', bis: 'CN', bc: "People's Bank of China" },
  { iso3: 'FRA', iso2: 'FR', nome: 'França', bis: 'XM', bc: 'Banco Central Europeu' },
  { iso3: 'DEU', iso2: 'DE', nome: 'Alemanha', bis: 'XM', bc: 'Banco Central Europeu' },
  { iso3: 'IND', iso2: 'IN', nome: 'Índia', bis: 'IN', bc: 'Reserve Bank of India' },
  { iso3: 'IDN', iso2: 'ID', nome: 'Indonésia', bis: 'ID', bc: 'Bank Indonesia' },
  { iso3: 'ITA', iso2: 'IT', nome: 'Itália', bis: 'XM', bc: 'Banco Central Europeu' },
  { iso3: 'JPN', iso2: 'JP', nome: 'Japão', bis: 'JP', bc: 'Bank of Japan' },
  { iso3: 'KOR', iso2: 'KR', nome: 'Coreia do Sul', bis: 'KR', bc: 'Bank of Korea' },
  { iso3: 'MEX', iso2: 'MX', nome: 'México', bis: 'MX', bc: 'Banco de México' },
  { iso3: 'RUS', iso2: 'RU', nome: 'Rússia', bis: 'RU', bc: 'Banco Central da Rússia' },
  { iso3: 'SAU', iso2: 'SA', nome: 'Arábia Saudita', bis: 'SA', bc: 'Saudi Central Bank' },
  { iso3: 'ZAF', iso2: 'ZA', nome: 'África do Sul', bis: 'ZA', bc: 'South African Reserve Bank' },
  { iso3: 'TUR', iso2: 'TR', nome: 'Turquia', bis: 'TR', bc: 'Banco Central da Turquia' },
  { iso3: 'GBR', iso2: 'GB', nome: 'Reino Unido', bis: 'GB', bc: 'Bank of England' },
  { iso3: 'USA', iso2: 'US', nome: 'Estados Unidos', bis: 'US', bc: 'Federal Reserve' },
  { iso3: 'EUU', iso2: 'EU', nome: 'União Europeia', bis: 'XM', bc: 'Banco Central Europeu', imf: 'EU', grupo: true },
];

const UA = { 'User-Agent': 'monitor-economico-brasil' };

async function getText(url, ms = 25000) {
  const r = await fetch(url, { headers: UA, cache: 'no-store', signal: AbortSignal.timeout(ms) });
  if (r.status !== 200) throw new Error(`HTTP ${r.status} em ${url}`);
  return r.text();
}
const getJSON = async (url, ms) => JSON.parse(await getText(url, ms));

// ---------- Banco Mundial ----------
const WB = {
  populacao: { id: 'SP.POP.TOTL', fonte: 'Banco Mundial (ONU População e institutos nacionais)' },
  pop_cresc: { id: 'SP.POP.GROW', fonte: 'Banco Mundial' },
  vida: { id: 'SP.DYN.LE00.IN', fonte: 'Banco Mundial (ONU População)' },
  desemprego: { id: 'SL.UEM.TOTL.ZS', fonte: 'OIT, estimativa modelada (via Banco Mundial)' },
  homicidios: { id: 'VC.IHR.PSRC.P5', fonte: 'UNODC (via Banco Mundial)' },
  subnutricao: { id: 'SN.ITK.DEFC.ZS', fonte: 'FAO (via Banco Mundial)' },
  inseg_alim: { id: 'SN.ITK.MSFI.ZS', fonte: 'FAO, escala FIES (via Banco Mundial)' },
  pobreza: { id: 'SI.POV.DDAY', fonte: 'Banco Mundial, Plataforma de Pobreza e Desigualdade' },
  gini: { id: 'SI.POV.GINI', fonte: 'Banco Mundial, Plataforma de Pobreza e Desigualdade' },
};

async function bancoMundial(id) {
  const codigos = PAISES.map((p) => p.iso3).join(';');
  const url = `https://api.worldbank.org/v2/country/${codigos}/indicator/${id}?format=json&mrnev=1&per_page=100`;
  let ultimoErro;
  for (let i = 0; i < 2; i++) {
    try {
      const d = await getJSON(url, 30000);
      const out = {};
      for (const r of d[1] || []) if (r.value != null) out[r.countryiso3code] = { v: r.value, ano: r.date };
      return out;
    } catch (e) { ultimoErro = e; }
  }
  throw ultimoErro;
}

// ---------- FMI ----------
const IMF = {
  pib_usd: { id: 'NGDPD', fonte: 'FMI, World Economic Outlook' },
  pib_pc: { id: 'NGDPDPC', fonte: 'FMI, World Economic Outlook' },
  crescimento: { id: 'NGDP_RPCH', fonte: 'FMI, World Economic Outlook' },
  inflacao: { id: 'PCPIPCH', fonte: 'FMI, World Economic Outlook' },
  divida: { id: 'GGXWDG_NGDP', fonte: 'FMI, World Economic Outlook' },
};

// Fonte principal: API SDMX do FMI (api.imf.org), uma única consulta com tudo.
// O DataMapper (imf.org) bloqueia alguns servidores na nuvem, por isso fica como reserva.
const SDMX_UE = 'G998'; // código da União Europeia no WEO em SDMX
let sdmxPromessa = null;
function fmiSDMX(ano) {
  if (sdmxPromessa) return sdmxPromessa;
  const paises = PAISES.map((p) => (p.grupo ? SDMX_UE : p.iso3)).join('+');
  const inds = Object.values(IMF).map((m) => m.id).join('+');
  const url = `https://api.imf.org/external/sdmx/2.1/data/IMF.RES,WEO/${paises}.${inds}.A?startPeriod=${ano - 1}&endPeriod=${ano + 1}`;
  sdmxPromessa = (async () => {
    const r = await fetch(url, { headers: { ...UA, Accept: 'application/vnd.sdmx.data+csv;version=1.0.0' }, cache: 'no-store', signal: AbortSignal.timeout(30000) });
    if (r.status !== 200) throw new Error(`HTTP ${r.status} em ${url}`);
    const linhas = lerCSV((await r.text()).replace(/^﻿/, ''));
    const out = {}; // out[indicador][iso3][ano] = valor
    for (const l of linhas) {
      if (l.OBS_VALUE === '' || l.OBS_VALUE == null) continue;
      const iso3 = l.COUNTRY === SDMX_UE ? 'EUU' : l.COUNTRY;
      let v = Number(l.OBS_VALUE);
      if (l.INDICATOR === 'NGDPD') v = v / 1e9; // vem em dólares; o painel usa bilhões
      ((out[l.INDICATOR] ??= {})[iso3] ??= {})[l.TIME_PERIOD] = v;
    }
    if (!Object.keys(out).length) throw new Error('FMI (SDMX) respondeu sem dados');
    return out;
  })();
  sdmxPromessa.catch(() => { sdmxPromessa = null; });
  return sdmxPromessa;
}

async function fmi(id, ano) {
  try {
    const todos = await fmiSDMX(ano);
    const serie = todos[id] || {};
    const out = {};
    for (const p of PAISES) {
      const s = serie[p.iso3];
      if (!s) continue;
      for (const a of [ano, ano - 1]) if (s[a] != null) { out[p.iso3] = { v: Math.round(s[a] * 1000) / 1000, ano: String(a), proximo: s[ano + 1] ?? null }; break; }
    }
    if (Object.keys(out).length >= 15) return out;
  } catch { /* tenta o DataMapper */ }
  return fmiDataMapper(id, ano);
}

async function fmiDataMapper(id, ano) {
  const d = await getJSON(`https://www.imf.org/external/datamapper/api/v1/${id}?periods=${ano - 1},${ano},${ano + 1}`, 30000);
  const serie = (d.values && d.values[id]) || {};
  const out = {};
  for (const p of PAISES) {
    const s = serie[p.imf || p.iso3];
    if (!s) continue;
    // Ano corrente (estimativa do FMI); se não houver, o anterior
    for (const a of [ano, ano - 1]) if (s[a] != null) { out[p.iso3] = { v: s[a], ano: String(a), proximo: s[ano + 1] ?? null }; break; }
  }
  return out;
}

// ---------- BIS: taxa básica de juros ----------
function lerCSV(txt) {
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) {
      if (c === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.filter((l) => l.length === cab.length).map((l) => Object.fromEntries(cab.map((k, i) => [k, l[i]])));
}

async function juros() {
  const areas = [...new Set(PAISES.map((p) => p.bis))].join('+');
  const txt = await getText(`https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D.${areas}?lastNObservations=1&format=csv`, 30000);
  const porArea = {};
  for (const r of lerCSV(txt)) if (r.OBS_VALUE !== '' && r.OBS_VALUE != null) porArea[r.REF_AREA] = { v: Number(r.OBS_VALUE), data: r.TIME_PERIOD };
  const out = {};
  for (const p of PAISES) if (porArea[p.bis]) out[p.iso3] = { ...porArea[p.bis], banco: p.bc };
  return out;
}

// ---------- IBGE: população estimada do Brasil ----------
async function ibgePopulacao() {
  const d = await getJSON('https://apisidra.ibge.gov.br/values/t/6579/n1/all/v/9324/p/last%201', 20000);
  const r = d[1];
  return { v: Number(r.V), ano: r.D3C, fonte: 'IBGE, estimativa da população residente (tabela 6579)' };
}

export async function carregarG20(agora = new Date()) {
  const ano = agora.getUTCFullYear();
  const tarefas = [
    ...Object.entries(WB).map(([k, m]) => ['wb', k, m, bancoMundial(m.id)]),
    ...Object.entries(IMF).map(([k, m]) => ['imf', k, m, fmi(m.id, ano)]),
    ['bis', 'juros', { fonte: 'BIS, taxas básicas dos bancos centrais' }, juros()],
    ['ibge', 'pop_ibge', {}, ibgePopulacao()],
  ];
  const res = await Promise.allSettled(tarefas.map((t) => t[3]));

  const paises = PAISES.map((p) => ({ iso3: p.iso3, nome: p.nome, grupo: !!p.grupo, banco_central: p.bc, dados: {} }));
  const fontes = {}, falhas = [];
  let brasilIBGE = null;

  res.forEach((r, i) => {
    const [tipo, chave, meta] = tarefas[i];
    if (r.status !== 'fulfilled') { falhas.push({ indicador: chave, erro: String(r.reason && r.reason.message || r.reason) }); return; }
    if (tipo === 'ibge') { brasilIBGE = r.value; return; }
    fontes[chave] = { fonte: meta.fonte, codigo: meta.id || 'WS_CBPOL' };
    for (const p of paises) if (r.value[p.iso3]) p.dados[chave] = r.value[p.iso3];
  });

  if (!paises.some((p) => Object.keys(p.dados).length)) throw new Error('Nenhuma fonte respondeu: ' + JSON.stringify(falhas));
  return { gerado_em: new Date().toISOString(), ano_referencia: ano, paises, fontes, brasil_ibge: brasilIBGE, falhas };
}
