// Confere se quem chama a API é um usuário aprovado no Supabase.
export const SUPABASE_URL = 'https://himcfdwujnzebzbspira.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_QFkHO9majoBS37cPWkgIpA_HkYSfJKA';

const memo = new Map(); // token → { ok, t }, para não consultar o Supabase a cada pedido

// Devolve 'ok', 'sem-login' ou 'nao-aprovado'
export async function verificarAcesso(authorization) {
  const token = /^Bearer\s+(\S+)$/i.exec(authorization || '')?.[1];
  if (!token) return 'sem-login';
  const m = memo.get(token);
  if (m && Date.now() - m.t < 60_000) return m.r;
  // Com o token do usuário, o RLS só deixa ver o próprio perfil (o admin, que é sempre
  // aprovado, vê todos). Se voltar alguma linha aprovada, quem chamou está liberado.
  const r = await fetch(`${SUPABASE_URL}/rest/v1/perfis?select=id&status=eq.aprovado&limit=1`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
  });
  let res;
  if (r.status === 401 || r.status === 403) res = 'sem-login';
  else if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  else res = (await r.json()).length ? 'ok' : 'nao-aprovado';
  if (memo.size > 1000) memo.clear();
  memo.set(token, { r: res, t: Date.now() });
  return res;
}

const MSG = {
  'sem-login': [401, 'Faça login para ver os dados.'],
  'nao-aprovado': [403, 'Seu cadastro ainda não foi aprovado.'],
};

// Para as funções da Vercel: responde o erro e devolve false se o acesso for negado
export async function exigirAprovado(req, res) {
  let r;
  try { r = await verificarAcesso(req.headers.authorization); }
  catch (e) { res.setHeader('Cache-Control', 'no-store'); res.status(503).json({ erro: 'Não foi possível conferir o login agora.' }); return false; }
  if (r === 'ok') return true;
  res.setHeader('Cache-Control', 'no-store');
  res.status(MSG[r][0]).json({ erro: MSG[r][1], motivo: r });
  return false;
}

// Guarda o resultado de uma busca na memória da função por alguns minutos
export function emCache(fn, ms) {
  let c = null;
  return async () => {
    if (c && Date.now() - c.t < ms) return c.v;
    const v = await fn();
    c = { v, t: Date.now() };
    return v;
  };
}
