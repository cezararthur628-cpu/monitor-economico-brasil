// Notícias de economia e política econômica do Brasil e do G20.
// Lê os feeds RSS públicos dos portais, classifica por país, tema e impacto,
// e devolve só o que tem relação com economia.

const FEEDS = [
  // Brasil
  { id: 'g1-eco', fonte: 'g1 Economia', url: 'https://g1.globo.com/rss/g1/economia/', pais: 'BRA', economia: true },
  { id: 'g1-pol', fonte: 'g1 Política', url: 'https://g1.globo.com/rss/g1/politica/', pais: 'BRA' },
  { id: 'ab-eco', fonte: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml', pais: 'BRA', economia: true },
  { id: 'ab-pol', fonte: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/politica/feed.xml', pais: 'BRA' },
  { id: 'estadao', fonte: 'Estadão Economia', url: 'https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/economia/', pais: 'BRA', economia: true },
  { id: 'folha-mer', fonte: 'Folha Mercado', url: 'https://feeds.folha.uol.com.br/mercado/rss091.xml', pais: 'BRA', economia: true },
  { id: 'folha-pod', fonte: 'Folha Poder', url: 'https://feeds.folha.uol.com.br/poder/rss091.xml', pais: 'BRA' },
  { id: 'infomoney', fonte: 'InfoMoney', url: 'https://www.infomoney.com.br/feed/', pais: 'BRA', economia: true },
  { id: 'exame', fonte: 'Exame', url: 'https://exame.com/feed/', pais: 'BRA', economia: true },
  { id: 'moneytimes', fonte: 'Money Times', url: 'https://www.moneytimes.com.br/feed/', pais: 'BRA', economia: true },
  { id: 'istoe', fonte: 'IstoÉ Dinheiro', url: 'https://www.istoedinheiro.com.br/feed/', pais: 'BRA', economia: true },
  { id: 'linea', fonte: 'Bloomberg Línea', url: 'https://www.bloomberglinea.com.br/arc/outboundfeeds/rss/?outputType=xml', pais: 'BRA', economia: true },
  { id: 'poder360', fonte: 'Poder360', url: 'https://www.poder360.com.br/feed/', pais: 'BRA' },
  { id: 'cnn', fonte: 'CNN Brasil', url: 'https://www.cnnbrasil.com.br/feed/', pais: 'BRA' },
  // G20 e mundo, em português
  { id: 'inv-bc', fonte: 'Investing.com Brasil', url: 'https://br.investing.com/rss/news_95.rss', economia: true },
  { id: 'inv-mundo', fonte: 'Investing.com Brasil', url: 'https://br.investing.com/rss/news_14.rss', economia: true },
  { id: 'inv-cambio', fonte: 'Investing.com Brasil', url: 'https://br.investing.com/rss/news_1.rss', economia: true },
  { id: 'euronews', fonte: 'Euronews', url: 'https://pt.euronews.com/rss?level=theme&name=business', economia: true },
  { id: 'ab-int', fonte: 'Agência Brasil', url: 'https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml' },
  { id: 'g1-mundo', fonte: 'g1 Mundo', url: 'https://g1.globo.com/rss/g1/mundo/' },
  { id: 'bbc-br', fonte: 'BBC News Brasil', url: 'https://feeds.bbci.co.uk/portuguese/rss.xml' },
  { id: 'dw-br', fonte: 'DW Brasil', url: 'https://rss.dw.com/rdf/rss-br-all' },
  { id: 'rfi', fonte: 'RFI Brasil', url: 'https://www.rfi.fr/br/rss' },
];

// Palavras (sem acento, minúsculas) que indicam cada país. Um "*" no fim aceita continuação.
const PAISES = {
  BRA: ['brasil', 'brasileir*', 'lula', 'haddad', 'copom', 'selic', 'ibovespa', 'petrobras', 'planalto', 'brasilia', 'galipolo', 'tebet', 'brazil*', 'bolsonaro', 'stf', 'alcolumbre', 'hugo motta', 'tarcisio'],
  ARG: ['argentin*', 'milei', 'buenos aires'],
  AUS: ['australia*', 'australian*', 'albanese'],
  CAN: ['canada', 'canadense*', 'canadian*', 'ottawa', 'carney'],
  CHN: ['china', 'chines*', 'chinese', 'pequim', 'beijing', 'xi jinping', 'yuan'],
  FRA: ['franca', 'frances*', 'france', 'french', 'macron', 'paris'],
  DEU: ['alemanha', 'alema*', 'germany', 'german', 'berlim', 'berlin', 'bundesbank', 'merz'],
  IND: ['india', 'indian*', 'indiano*', 'modi', 'rupee*', 'rupia*', 'rbi', 'reserve bank of india'],
  IDN: ['indonesia*'],
  ITA: ['italia', 'italian*', 'italy', 'meloni'],
  JPN: ['japao', 'japones*', 'japan*', 'toquio', 'tokyo', 'boj', 'bank of japan', 'banco do japao', 'iene', 'yen'],
  KOR: ['coreia do sul', 'sul-corean*', 'south korea*', 'seul', 'seoul'],
  MEX: ['mexico', 'mexican*', 'mexicano*', 'sheinbaum'],
  RUS: ['russia', 'russo', 'russa', 'russian*', 'moscou', 'moscow', 'putin', 'kremlin'],
  SAU: ['arabia saudita', 'saudi*', 'riad', 'riyadh', 'opep', 'opec'],
  ZAF: ['africa do sul', 'south africa*', 'sul-african*', 'joanesburgo', 'johannesburg', 'ramaphosa'],
  TUR: ['turquia', 'turkey', 'turkiye', 'turco', 'turca', 'turkish', 'erdogan', 'ancara', 'ankara'],
  GBR: ['reino unido', 'britanic*', 'british', 'britain', 'uk', 'londres', 'london', 'bank of england', 'banco da inglaterra', 'starmer', 'reeves'],
  USA: ['estados unidos', 'eua', 'americano*', 'norte-american*', 'u.s.', 'united states', 'fed', 'federal reserve', 'fomc', 'trump', 'washington', 'wall street', 'powell', 'treasury', 'tesouro americano'],
  EUU: ['uniao europeia', 'european union', 'bce', 'ecb', 'banco central europeu', 'european central bank', 'zona do euro', 'eurozone', 'euro area', 'bruxelas', 'brussels', 'comissao europeia', 'european commission', 'lagarde'],
};

// Temas econômicos. "politica" sozinho não basta para entrar na lista.
const TEMAS = {
  juros: ['juro*', 'selic', 'copom', 'taxa basica', 'politica monetaria', 'interest rate*', 'rate cut*', 'rate hike*', 'monetary policy', 'fomc', 'banco central', 'central bank*', 'fed', 'bce', 'ecb', 'boj', 'rbi'],
  inflacao: ['inflacao', 'inflacion*', 'ipca', 'igp-m', 'deflacao', 'precos', 'inflation*', 'cpi', 'consumer prices', 'custo de vida', 'cost of living'],
  fiscal: ['orcamento*', 'arcabouco', 'fiscal', 'imposto*', 'tributar*', 'tributo*', 'divida publica', 'deficit', 'superavit', 'gasto* publico*', 'budget*', 'tax', 'taxes', 'tax cut*', 'public debt', 'government debt', 'spending', 'isencao', 'imposto de renda', 'ldo', 'loa', 'emendas'],
  comercio: ['tarifa*', 'tariff*', 'exportac*', 'importac*', 'exportador*', 'importador*', 'exportar', 'importar', 'exports', 'imports', 'comercio exterior', 'trade', 'balanca comercial', 'sancoes economicas', 'sanction*', 'embargo*', 'acordo comercial', 'trade deal', 'mercosul', 'omc', 'wto'],
  mercados: ['bolsa*', 'ibovespa', 'dolar', 'cambio', 'acoes', 'stock*', 'wall street', 'mercado financeiro', 'markets', 'bonds', 'bond market*', 'bond yield*', 'titulos publicos', 'treasur*', 'bitcoin', 'cripto*', 'investidor*', 'investor*'],
  energia: ['petroleo', 'petrobras', 'gas natural', 'energia', 'oil', 'opep', 'opec', 'commodit*', 'minerio', 'combustive*', 'gasolina', 'diesel', 'crude', 'brent', 'energy'],
  emprego: ['desemprego', 'emprego*', 'caged', 'salario minimo', 'payroll*', 'jobs', 'unemployment', 'labor market', 'labour market', 'mercado de trabalho', 'wages'],
  crescimento: ['pib', 'gdp', 'recessao', 'recession', 'crescimento economico', 'economic growth', 'atividade economica', 'producao industrial', 'industrial output', 'varejo', 'retail sales', 'economia', 'economy', 'economic'],
  politica: ['governo', 'congresso', 'senado', 'camara', 'eleic*', 'election*', 'presidente', 'ministro', 'ministra', 'stf', 'projeto de lei', 'parlamento', 'parliament', 'decreto', 'medida provisoria', 'g20', 'cupula', 'summit', 'reforma', 'regulac*', 'regulation*'],
};

// Palavras que costumam indicar notícia de impacto direto na economia
const ALTO = ['copom', 'selic', 'fomc', 'decisao de juros', 'rate decision', 'corta juros', 'sobe juros', 'eleva juros', 'reduz juros', 'mantem juros', 'raises rates', 'cuts rates', 'holds rates',
  'tarifa*', 'tariff*', 'pib', 'gdp', 'ipca', 'inflacao', 'inflation', 'cpi', 'recessao', 'recession', 'reforma tributaria', 'arcabouco', 'orcamento', 'budget',
  'sancoes economicas', 'sanction*', 'rating', 'calote', 'default', 'guerra comercial', 'trade war', 'opep', 'opec', 'shutdown', 'teto de gastos', 'debt ceiling',
  'desemprego', 'unemployment', 'payroll*', 'g20', 'imposto de renda', 'salario minimo', 'banco central', 'central bank'];

const tira = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function regex(lista) {
  const partes = lista.map((p) => (p.endsWith('*') ? esc(p.slice(0, -1)) + '[a-z]*' : esc(p)));
  return new RegExp(`(?:^|[^a-z0-9])(?:${partes.join('|')})(?=$|[^a-z0-9])`);
}
const RX_PAIS = Object.fromEntries(Object.entries(PAISES).map(([k, v]) => [k, regex(v)]));
const RX_TEMA = Object.fromEntries(Object.entries(TEMAS).map(([k, v]) => [k, regex(v)]));
const RX_ALTO = ALTO.map((p) => regex([p]));

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
function texto(s) {
  if (!s) return '';
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let i = 0; i < 2; i++) { // alguns feeds escapam o HTML duas vezes
    s = s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENT[e.toLowerCase()] ?? m;
    });
    s = s.replace(/<[^>]+>/g, ' ');
  }
  return s.replace(/\s+/g, ' ').trim();
}
function tag(bloco, nomes) {
  for (const n of nomes) {
    const m = bloco.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
    if (m && m[1].trim()) return m[1];
  }
  return '';
}
function link(bloco) {
  const t = texto(tag(bloco, ['link']));
  if (/^https?:\/\//.test(t)) return t;
  const a = bloco.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)/i) || bloco.match(/<link[^>]*href=["']([^"']+)/i);
  if (a) return a[1].replace(/&amp;/g, '&');
  const g = texto(tag(bloco, ['guid']));
  return /^https?:\/\//.test(g) ? g : '';
}
function resumo(s, max = 240) {
  s = texto(s);
  if (s.length <= max) return s;
  const c = s.slice(0, max);
  return c.slice(0, Math.max(c.lastIndexOf(' '), max - 30)).replace(/[,;:.\s]+$/, '') + '…';
}

async function lerFeed(f) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(f.url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MonitorEconomicoG20/1.0)', Accept: 'application/rss+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error(`${f.fonte} respondeu ${r.status}`);
    const buf = new Uint8Array(await r.arrayBuffer());
    const cab = new TextDecoder('latin1').decode(buf.slice(0, 200));
    const enc = /encoding=["']([^"']+)/i.exec(cab)?.[1]?.toLowerCase() || 'utf-8';
    const xml = new TextDecoder(/8859-1|latin1|windows-1252/.test(enc) ? 'windows-1252' : 'utf-8').decode(buf);
    const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
    return blocos.map((b) => {
      const quando = new Date(texto(tag(b, ['pubDate', 'dc:date', 'published', 'updated'])));
      return {
        titulo: texto(tag(b, ['title'])),
        link: link(b),
        resumo: resumo(tag(b, ['description', 'summary', 'content:encoded', 'content'])),
        data: isNaN(quando) ? null : quando.toISOString(),
      };
    }).filter((n) => n.titulo && n.link);
  } finally {
    clearTimeout(t);
  }
}

function classificar(n, f) {
  const t = ' ' + tira(`${n.titulo} ${n.resumo}`) + ' ';
  const tt = ' ' + tira(n.titulo) + ' ';
  const temas = Object.keys(RX_TEMA).filter((k) => RX_TEMA[k].test(t));
  const econ = temas.filter((k) => k !== 'politica');
  // Precisa ter assunto econômico, salvo comunicados oficiais de bancos centrais
  if (!econ.length && !f.oficial) return null;
  // "economia" genérico só conta se vier de um portal de economia ou junto de outro tema
  if (econ.length === 1 && econ[0] === 'crescimento' && !/\b(pib|gdp|recess)/.test(t) && !f.economia) return null;
  let paises = Object.keys(RX_PAIS).filter((k) => RX_PAIS[k].test(t));
  // "US" em maiúsculas (em inglês) indica Estados Unidos
  if (!paises.includes('USA') && /(^|[^A-Za-z])US([^A-Za-z]|$)/.test(`${n.titulo} ${n.resumo}`)) paises.push('USA');
  // O país do portal só vale quando a notícia não cita outro país
  if (f.pais && !paises.length) paises = [f.pais];
  if (!paises.length) paises = ['MUNDO'];
  let pontos = RX_ALTO.reduce((s, rx) => s + (rx.test(tt) ? 2 : rx.test(t) ? 1 : 0), 0);
  if (f.oficial && (temas.includes('juros') || temas.includes('inflacao'))) pontos += 2;
  if (econ.length >= 3) pontos += 1;
  return { temas: temas.length ? temas : ['politica'], paises, impacto: pontos >= 3 || (pontos >= 2 && econ.length >= 2) ? 'alto' : 'normal', pontos };
}

export async function carregarNoticias() {
  const agora = Date.now();
  const limite = agora - 4 * 24 * 3600 * 1000;
  const res = await Promise.allSettled(FEEDS.map((f) => lerFeed(f).then((itens) => ({ f, itens }))));
  const falhas = [];
  const vistos = new Set();
  const lista = [];
  res.forEach((r, i) => {
    if (r.status !== 'fulfilled') { falhas.push(FEEDS[i].fonte); return; }
    const { f, itens } = r.value;
    for (const n of itens) {
      const quando = n.data ? Date.parse(n.data) : null;
      if (!quando || quando < limite || quando > agora + 3600 * 1000) continue;
      const chave = tira(n.titulo).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 90);
      if (vistos.has(chave)) continue;
      const c = classificar(n, f);
      if (!c) continue;
      vistos.add(chave);
      lista.push({ ...n, fonte: f.fonte, oficial: !!f.oficial, ...c });
    }
  });
  lista.sort((a, b) => Date.parse(b.data) - Date.parse(a.data));
  return {
    gerado_em: new Date().toISOString(),
    total: lista.length,
    noticias: lista.slice(0, 400),
    fontes: FEEDS.map((f) => ({ fonte: f.fonte, url: f.url })),
    falhas,
  };
}
