import { carregarDados } from '../lib/bcb.js';
import { exigirAprovado, emCache } from '../lib/acesso.js';

// Função da Vercel: GET /api/dados (só para usuários aprovados)
// Os dados ficam 30 min na memória da função para não consultar o Banco Central a cada visita.
const dadosBCB = emCache(carregarDados, 30 * 60 * 1000);

export default async function handler(req, res) {
  if (!(await exigirAprovado(req, res))) return;
  try {
    const dados = await dadosBCB();
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).json(dados);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ erro: 'Não foi possível buscar os dados do Banco Central.', detalhe: String(e.message || e) });
  }
}
