import { carregarG20 } from '../lib/g20.js';
import { exigirAprovado } from '../lib/acesso.js';

// GET /api/g20 — indicadores econômicos e sociais do G20 (só para usuários aprovados).
// Dados anuais e juros diários: ficam 6 horas na memória da função; se alguma fonte falhou, 5 minutos.
let cache = null;

export default async function handler(req, res) {
  if (!(await exigirAprovado(req, res))) return;
  try {
    const validade = cache && (cache.v.falhas.length ? 5 : 360) * 60 * 1000;
    if (!cache || Date.now() - cache.t > validade) cache = { v: await carregarG20(), t: Date.now() };
    res.setHeader('Cache-Control', 'private, max-age=600');
    res.status(200).json(cache.v);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ erro: 'Não foi possível buscar os dados internacionais.', detalhe: String(e.message || e) });
  }
}
