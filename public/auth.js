// Login e cadastro com Supabase Auth.
// A chave publicável pode ficar no navegador: o acesso aos dados é controlado por RLS.
(() => {
  const SUPABASE_URL = 'https://himcfdwujnzebzbspira.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_QFkHO9majoBS37cPWkgIpA_HkYSfJKA';
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.sb = sb;

  const $ = (id) => document.getElementById(id);
  const tela = $('auth'), app = $('app'), form = $('auth-form'), msg = $('auth-msg');
  const campoNome = $('campo-nome'), campoSenha = $('campo-senha'), campoEmail = $('campo-email');
  const btn = $('auth-btn'), titulo = $('auth-titulo'), sub = $('auth-sub');
  let modo = 'entrar';
  let painelIniciado = false;

  const TEXTOS = {
    entrar: ['Entrar', 'Acesse o painel com seu e-mail e senha.', 'Entrar'],
    cadastrar: ['Criar conta', 'Cadastre-se de graça para acompanhar a economia.', 'Criar conta'],
    recuperar: ['Recuperar senha', 'Enviaremos um link para você criar uma nova senha.', 'Enviar link'],
    nova: ['Nova senha', 'Escolha uma nova senha para sua conta.', 'Salvar senha'],
  };

  const ERROS = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar. Procure a mensagem na sua caixa de entrada.',
    'User already registered': 'Este e-mail já tem cadastro. Tente entrar.',
    'Password should be at least 6 characters.': 'A senha precisa ter pelo menos 6 caracteres.',
    'Unable to validate email address: invalid format': 'Digite um e-mail válido.',
    'email rate limit exceeded': 'Muitas tentativas de envio de e-mail. Aguarde alguns minutos.',
    'New password should be different from the old password.': 'A nova senha precisa ser diferente da anterior.',
  };
  const traduz = (e) => {
    const m = e?.message || '';
    if (ERROS[m]) return ERROS[m];
    if (/^Email address .* is invalid$/.test(m)) return 'Este e-mail não foi aceito. Use um endereço de e-mail real.';
    if (/not authorized/i.test(m)) return 'Não foi possível enviar o e-mail de confirmação para este endereço agora.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
    return m || 'Algo deu errado. Tente de novo.';
  };

  function aviso(texto, tipo) {
    msg.textContent = texto || '';
    msg.className = 'auth-msg' + (tipo ? ' ' + tipo : '');
    msg.hidden = !texto;
  }

  function trocar(novo) {
    modo = novo;
    const [t, s, b] = TEXTOS[novo];
    titulo.textContent = t; sub.textContent = s; btn.textContent = b;
    campoNome.hidden = novo !== 'cadastrar';
    campoEmail.hidden = novo === 'nova';
    campoSenha.hidden = novo === 'recuperar';
    $('nome').required = novo === 'cadastrar';
    $('email').required = novo !== 'nova';
    $('senha').required = novo !== 'recuperar';
    $('senha').autocomplete = novo === 'entrar' ? 'current-password' : 'new-password';
    document.querySelector('[data-modo="recuperar"]').hidden = novo !== 'entrar';
    document.querySelector('[data-modo="entrar"]').hidden = novo !== 'recuperar';
    document.querySelectorAll('.auth-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ir === novo)));
    $('auth-tabs').hidden = novo === 'recuperar' || novo === 'nova';
    aviso('');
  }

  document.querySelectorAll('[data-ir]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); trocar(el.dataset.ir); }));
  $('ver-senha').addEventListener('click', () => {
    const s = $('senha'); const ver = s.type === 'password';
    s.type = ver ? 'text' : 'password';
    $('ver-senha').textContent = ver ? 'Ocultar' : 'Mostrar';
    $('ver-senha').setAttribute('aria-pressed', String(ver));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('email').value.trim(), senha = $('senha').value, nome = $('nome').value.trim();
    btn.disabled = true; aviso('');
    try {
      if (modo === 'entrar') {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      } else if (modo === 'cadastrar') {
        const { data, error } = await sb.auth.signUp({
          email, password: senha,
          options: { data: { nome }, emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        if (!data.session) {
          trocar('entrar'); $('email').value = email;
          aviso('Conta criada. Enviamos um link de confirmação para ' + email + '. Depois de confirmar, seu cadastro passa pela aprovação do administrador.', 'ok');
        }
      } else if (modo === 'recuperar') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        aviso('Se houver uma conta com esse e-mail, você vai receber um link para criar uma nova senha.', 'ok');
      } else if (modo === 'nova') {
        const { error } = await sb.auth.updateUser({ password: senha });
        if (error) throw error;
        $('senha').value = '';
        modo = 'entrar';
        const { data } = await sb.auth.getSession();
        entrar(data.session);
      }
    } catch (err) {
      aviso(traduz(err), 'erro');
    } finally {
      btn.disabled = false;
    }
  });

  function carregarScript(src) {
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = falha;
      document.body.appendChild(s);
    });
  }

  // Pedidos às APIs do site levam o token do usuário logado
  window.apiFetch = async (url) => {
    const { data } = await sb.auth.getSession();
    return fetch(url, { headers: { Authorization: 'Bearer ' + (data.session?.access_token || '') } });
  };

  const telas = { auth: tela, espera: $('espera'), app, admin: $('admin') };
  const ver = (nome) => Object.entries(telas).forEach(([k, el]) => { el.hidden = k !== nome; });

  let perfil = null;

  async function lerPerfil(u) {
    const { data, error } = await sb.from('perfis').select('nome,status,admin').eq('id', u.id).maybeSingle();
    if (error) throw error;
    return data;
  }

  // Decide para onde a pessoa vai depois do login, conforme a situação do cadastro
  async function entrar(sessao) {
    let p;
    try { p = await lerPerfil(sessao.user); }
    catch { ver('auth'); aviso('Não foi possível conferir seu cadastro agora. Tente de novo.', 'erro'); return; }
    perfil = p || { status: 'pendente', admin: false };
    if (perfil.status !== 'aprovado') return mostrarEspera();
    mostrarPainel(sessao);
  }

  function mostrarEspera() {
    const recusado = perfil.status === 'recusado';
    $('espera-titulo').textContent = recusado ? 'Acesso não liberado' : 'Cadastro em análise';
    $('espera-texto').textContent = recusado
      ? 'Seu cadastro não foi aprovado. Se acha que é um engano, entre em contato com o responsável pelo site.'
      : 'Recebemos seu cadastro. Assim que ele for aprovado, você poderá acessar o painel com o mesmo e-mail e senha.';
    $('espera-checar').hidden = recusado;
    $('espera-msg').hidden = true;
    ver('espera');
  }

  $('espera-checar').addEventListener('click', async () => {
    const { data } = await sb.auth.getSession();
    if (!data.session) return mostrarLogin();
    await entrar(data.session);
    if (perfil.status === 'pendente') {
      const m = $('espera-msg');
      m.textContent = 'Ainda não foi aprovado. Tente mais tarde.'; m.className = 'auth-msg'; m.hidden = false;
    }
  });
  $('espera-sair').addEventListener('click', () => sb.auth.signOut());

  async function mostrarPainel(sessao) {
    ver('app');
    const u = sessao.user;
    $('usuario-nome').textContent = perfil?.nome || u.user_metadata?.nome || u.email;
    $('abrir-admin').hidden = !perfil?.admin;
    if (perfil?.admin) contarPendentes();
    if (!painelIniciado) {
      painelIniciado = true;
      // O painel só é montado depois do login, com a área já visível para os gráficos medirem a largura
      await carregarScript('app.js');
      await carregarScript('g20.js');
    }
  }

  // ---------- Administração ----------
  let filtro = 'pendente';
  const fmtData = (s) => new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

  async function contarPendentes() {
    const { count } = await sb.from('perfis').select('id', { count: 'exact', head: true }).eq('status', 'pendente');
    const c = $('contador');
    c.textContent = count || ''; c.hidden = !count;
  }

  async function listar() {
    const lista = $('admin-lista'), erro = $('admin-erro');
    erro.hidden = true;
    const { data, error } = await sb.from('perfis').select('id,nome,email,status,criado_em,decidido_em')
      .eq('status', filtro).eq('admin', false).order('criado_em', { ascending: false });
    if (error) { erro.textContent = 'Não foi possível carregar os cadastros.'; erro.hidden = false; return; }
    if (!data.length) {
      const vazio = { pendente: 'Nenhum cadastro esperando aprovação.', aprovado: 'Nenhum usuário aprovado ainda.', recusado: 'Nenhum cadastro recusado.' };
      const p = document.createElement('p'); p.className = 'note'; p.textContent = vazio[filtro];
      lista.replaceChildren(p); return;
    }
    lista.replaceChildren(...data.map((u) => {
      const item = document.createElement('div'); item.className = 'admin-item';
      const quem = document.createElement('div'); quem.className = 'quem';
      const b = document.createElement('b'); b.textContent = u.nome || '(sem nome)';
      const selo = document.createElement('span'); selo.className = 'selo ' + u.status;
      selo.textContent = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado' }[u.status];
      b.append(selo);
      const info = document.createElement('span');
      info.textContent = `${u.email} · cadastro em ${fmtData(u.criado_em)}` + (u.decidido_em ? ` · decidido em ${fmtData(u.decidido_em)}` : '');
      quem.append(b, info);
      const botoes = document.createElement('div'); botoes.className = 'botoes';
      const acoes = u.status === 'pendente' ? [['aprovado', 'Aprovar', 'aprovar'], ['recusado', 'Recusar', 'recusar']]
        : u.status === 'aprovado' ? [['recusado', 'Bloquear', 'recusar']] : [['aprovado', 'Aprovar', 'aprovar']];
      acoes.forEach(([st, rotulo, cls]) => {
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = cls; bt.textContent = rotulo;
        bt.setAttribute('aria-label', `${rotulo} ${u.nome || u.email}`);
        bt.addEventListener('click', async () => {
          botoes.querySelectorAll('button').forEach((x) => (x.disabled = true));
          const { error: e } = await sb.rpc('definir_status', { usuario: u.id, novo_status: st });
          if (e) { erro.textContent = 'Não foi possível salvar: ' + e.message; erro.hidden = false; botoes.querySelectorAll('button').forEach((x) => (x.disabled = false)); return; }
          listar(); contarPendentes();
        });
        botoes.append(bt);
      });
      item.append(quem, botoes);
      return item;
    }));
  }

  document.querySelectorAll('[data-filtro]').forEach((bt) => bt.addEventListener('click', () => {
    filtro = bt.dataset.filtro;
    document.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === bt)));
    listar();
  }));
  $('abrir-admin').addEventListener('click', () => { ver('admin'); scrollTo(0, 0); listar(); });
  $('admin-voltar').addEventListener('click', () => { ver('app'); contarPendentes(); dispatchEvent(new Event('resize')); });

  function mostrarLogin() {
    ver('auth');
    perfil = null;
    if (modo === 'nova') return;
    trocar('entrar');
  }

  $('sair').addEventListener('click', async () => {
    await sb.auth.signOut();
    $('senha').value = '';
  });

  sb.auth.onAuthStateChange((evento, sessao) => {
    // Supabase recomenda não chamar o cliente dentro do callback: adia para o próximo ciclo
    setTimeout(() => {
      if (evento === 'PASSWORD_RECOVERY') { ver('auth'); trocar('nova'); return; }
      if (modo === 'nova') return;
      if (evento === 'TOKEN_REFRESHED' || evento === 'USER_UPDATED') return;
      if (sessao) entrar(sessao); else mostrarLogin();
    }, 0);
  });
})();
