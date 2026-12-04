import { carregarG20 } from '../lib/g20.js';

// GET /api/g20 — indicadores econômicos e sociais do G20.
// Dados anuais e juros diários: a CDN guarda por 6 horas e serve a versão
// anterior por até 7 dias enquanto busca uma nova.
export default async function handler(req, res) {
  try {
    const dados = await carregarG20();
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=604800');
    res.status(200).json(dados);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ erro: 'Não foi possível buscar os dados internacionais.', detalhe: String(e.message || e) });
  }
}
