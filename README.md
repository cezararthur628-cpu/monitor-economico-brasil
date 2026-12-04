# Monitor Econômico Brasil

Painel diário da economia brasileira: dólar e euro (PTAX), Selic e CDI, IPCA, desemprego, dívida bruta e expectativas do Boletim Focus.

Os dados vêm ao vivo das APIs públicas do Banco Central do Brasil:

- **SGS** (`api.bcb.gov.br`): séries 1, 21619, 432, 4389, 433, 13522, 189, 24369, 13762 e 4380
- **Focus** (`olinda.bcb.gov.br`): `ExpectativasMercadoAnuais`

Abas G20 e Sociedade (19 países e União Europeia):

- **FMI**, World Economic Outlook (DataMapper): PIB, PIB per capita, crescimento, inflação e dívida pública
- **BIS**, `WS_CBPOL`: taxa básica de juros de cada banco central
- **Banco Mundial** (WDI), com dados de UNODC (homicídios), FAO (fome e insegurança alimentar), OIT (desemprego) e ONU (população, expectativa de vida), além de pobreza extrema e Gini
- **IBGE**, SIDRA tabela 6579: população estimada do Brasil

## Como funciona

- `public/` — a página (HTML + JavaScript, gráficos com D3).
- `api/g20.js` e `lib/g20.js` — dados do G20; resposta em cache por 6 horas.
- `api/dados.js` — função serverless da Vercel que consulta o Banco Central e devolve tudo em um JSON. A resposta fica em cache na CDN por 30 minutos.
- `lib/bcb.js` — a consulta e a organização dos dados.

## Rodar localmente

Requer Node 18 ou mais novo.

```bash
npm run dev
```

Abra http://localhost:3000.

## Publicar na Vercel

1. Suba este repositório para o GitHub.
2. Em https://vercel.com/new, importe o repositório. Não precisa mudar nenhuma configuração.
3. A cada `git push`, a Vercel publica a nova versão.
