import { carregarDados } from '../lib/bcb.js';

// Função da Vercel: GET /api/dados
// O cache da CDN guarda a resposta por 30 min e serve a versão anterior
// enquanto busca uma nova, para não consultar o Banco Central a cada visita.
export default async function handler(req, res) {
  try {
    const dados = await carregarDados();
    res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
    res.status(200).json(dados);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ erro: 'Não foi possível buscar os dados do Banco Central.', detalhe: String(e.message || e) });
  }
}
