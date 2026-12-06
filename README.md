# Monitor Econômico G20

Painel diário da economia do Brasil e do G20: dólar e euro (PTAX), Selic e CDI, IPCA, desemprego, dívida bruta e expectativas do Boletim Focus.

Os dados vêm ao vivo das APIs públicas do Banco Central do Brasil:

- **SGS** (`api.bcb.gov.br`): séries 1, 21619, 432, 4389, 433, 13522, 189, 24369, 13762 e 4380
- **Focus** (`olinda.bcb.gov.br`): `ExpectativasMercadoAnuais`

Abas G20 e Sociedade (19 países e União Europeia):

- **FMI**, World Economic Outlook (API SDMX, com DataMapper como reserva): PIB, PIB per capita, crescimento, inflação e dívida pública
- **BIS**, `WS_CBPOL`: taxa básica de juros de cada banco central
- **Banco Mundial** (WDI), com dados de UNODC (homicídios), FAO (fome e insegurança alimentar), OIT (desemprego) e ONU (população, expectativa de vida), além de pobreza extrema e Gini
- **IBGE**, SIDRA tabela 6579: população estimada do Brasil

## Notícias em tempo real

A aba Notícias junta manchetes de economia e de decisões políticas que afetam a economia, do Brasil e do G20.

- `lib/noticias.js` lê os feeds RSS públicos de portais em português: g1, Agência Brasil, Estadão, Folha, InfoMoney, Exame, Money Times, IstoÉ Dinheiro, Bloomberg Línea, Poder360, CNN Brasil, Investing.com Brasil, Euronews, BBC News Brasil, DW Brasil e RFI Brasil. Todas as notícias, inclusive as de outros países do G20, chegam em português.
- Cada notícia é classificada por país do G20, tema (juros, inflação, contas públicas, comércio exterior etc.) e impacto, por palavras-chave. Notícias sem assunto econômico ficam de fora.
- `api/noticias.js` fica 2 minutos em cache na CDN; a página busca de novo a cada 2 minutos enquanto a aba está aberta.
- O site mostra só título, resumo do próprio feed e link para a matéria original.

## Login e cadastro (Supabase)

O painel só aparece depois do login. A autenticação usa o **Supabase Auth** (e-mail e senha), no projeto `himcfdwujnzebzbspira` (região São Paulo).

- `public/auth.js` — tela de entrar, criar conta, recuperar senha e sair.
- Tabela `public.perfis` (nome de cada usuário), criada no cadastro por um gatilho e protegida por RLS: cada usuário só lê e edita o próprio perfil. A migração está em `supabase/migrations/`.
- A chave publicável do Supabase fica no navegador de propósito; ela não dá acesso além do que o RLS permite.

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
