import { carregarNoticias } from '../lib/noticias.js';

// GET /api/noticias — notícias de economia e política econômica do Brasil e do G20.
// A CDN guarda por 2 minutos e serve a versão anterior enquanto busca uma nova.
export default async function handler(req, res) {
  try {
    const dados = await carregarNoticias();
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    res.status(200).json(dados);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ erro: 'Não foi possível buscar as notícias agora.', detalhe: String(e.message || e) });
  }
}
