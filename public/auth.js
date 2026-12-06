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
          aviso('Conta criada. Enviamos um link de confirmação para ' + email + '. Abra o e-mail e depois entre aqui.', 'ok');
        }
      } else if (modo === 'recuperar') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        aviso('Se houver uma conta com esse e-mail, você vai receber um link para criar uma nova senha.', 'ok');
      } else if (modo === 'nova') {
        const { error } = await sb.auth.updateUser({ password: senha });
        if (error) throw error;
        $('senha').value = '';
        const { data } = await sb.auth.getSession();
        mostrarPainel(data.session);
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

  async function mostrarPainel(sessao) {
    tela.hidden = true; app.hidden = false;
    const u = sessao.user;
    $('usuario-nome').textContent = u.user_metadata?.nome || u.email;
    sb.from('perfis').select('nome').eq('id', u.id).maybeSingle().then(({ data }) => {
      if (data?.nome) $('usuario-nome').textContent = data.nome;
    });
    if (!painelIniciado) {
      painelIniciado = true;
      // O painel só é montado depois do login, com a área já visível para os gráficos medirem a largura
      await carregarScript('app.js');
      await carregarScript('noticias.js');
      await carregarScript('g20.js');
    }
  }

  function mostrarLogin() {
    app.hidden = true; tela.hidden = false;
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
      if (evento === 'PASSWORD_RECOVERY') { app.hidden = true; tela.hidden = false; trocar('nova'); return; }
      if (modo === 'nova') return;
      if (sessao) mostrarPainel(sessao); else mostrarLogin();
    }, 0);
  });
})();
