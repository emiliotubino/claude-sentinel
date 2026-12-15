// App da ilha do Mac. O lado nativo (Swift) chama:
//   ilha.expandir(sim), ilha.layout({notch}), ilha.tema(nome), ilha.fixada(sim)
//   ilha.perguntas(lista), ilha.uso({plano, tokens}), ilha.prs({...}), ilha.progresso({orcs, sessoes})
// e recebe mensagens por webkit.messageHandlers.ilha: fixar, responder, abrir, progresso.
(function () {
  const $ = (id) => document.getElementById(id);
  const enviar = (m) => { const h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ilha; if (h) h.postMessage(m); };
  const ICONE = { busy: '⚔', permissao: '!', pergunta: '?', plano: '📜', finished: '✓' };
  const fmt = (n) => n == null ? '–' : n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' bi' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi'
    : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : String(n);
  let expandida = false, fixada = false, pagina = 'cena';
  let perguntas = [], prs = {}, progresso = {}, uso = {};

  // ---------- abas ----------
  function irPara(pg) {
    pagina = pg;
    document.querySelectorAll('#abas button[data-pg]').forEach((b) => b.classList.toggle('ativa', b.dataset.pg === pg));
    document.querySelectorAll('.pg').forEach((s) => { s.hidden = s.id !== pg; });
    window.sentinela.pausar(!expandida || pg !== 'cena');
    if (pg === 'uso') desenharUso(); if (pg === 'conquistas') desenharConquistas();
  }
  document.querySelectorAll('#abas button[data-pg]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.pg)));
  $('fechar').addEventListener('click', (e) => { e.stopPropagation(); enviar({ tipo: 'fixar', sim: false }); });
  let rolagem = 0;
  $('ilha').addEventListener('wheel', (e) => {   // rolagem horizontal do trackpad troca de aba
    if (!expandida || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    rolagem += e.deltaX;
    if (Math.abs(rolagem) > 60) {
      const ordem = ['cena', 'conquistas', 'uso'], i = ordem.indexOf(pagina) + (rolagem > 0 ? 1 : -1);
      rolagem = 0; if (i >= 0 && i < ordem.length) irPara(ordem[i]);
    }
  }, { passive: true });
  // clicar na ilha aberta a mantém aberta até clicar fora
  $('ilha').addEventListener('pointerdown', (e) => { if (expandida && !fixada && e.target.id !== 'fechar') enviar({ tipo: 'fixar', sim: true }); });
  document.querySelectorAll('.irSessao').forEach((b) => b.addEventListener('click', () => {
    const p = perguntaAtual(), e = window.sentinela.estado();
    enviar({ tipo: 'abrir', sessao: p ? p.sessao : String(e.sessaoEsperando || '').replace(/^claude:/, '') });
  }));

  // ---------- pergunta ----------
  let mostrando = null, passo = 0, respostas = {}, marcadas = new Set(), enviadaAte = 0;
  const perguntaAtual = () => perguntas[0] || null;
  function desenharPergunta() {
    const p = perguntaAtual(), card = $('pergunta');
    if (Date.now() < enviadaAte) return;
    if (!p) { card.hidden = true; mostrando = null; return; }
    if (!mostrando || mostrando.ficha !== p.ficha) { mostrando = p; passo = 0; respostas = {}; marcadas = new Set(); if (expandida) irPara('cena'); }
    const q = p.questions[passo] || {};
    card.hidden = false; card.className = '';
    $('pqCabeca').textContent = q.header || 'Pergunta';
    $('pqSessao').textContent = p.name || '';
    $('pqTexto').textContent = q.question || '';
    $('pqPasso').textContent = p.questions.length > 1 ? `${passo + 1} de ${p.questions.length}` : '';
    $('pqEnviar').hidden = !q.multiSelect;
    const box = $('pqOpcoes'); box.textContent = '';
    for (const o of q.options || []) {
      const b = document.createElement('button');
      const t = document.createElement('b'); t.textContent = o.label; b.appendChild(t);
      if (o.description) { const d = document.createElement('small'); d.textContent = o.description; b.title = o.description; b.appendChild(d); }
      if (marcadas.has(o.label)) b.classList.add('marcada');
      b.addEventListener('click', () => {
        if (q.multiSelect) { marcadas.has(o.label) ? marcadas.delete(o.label) : marcadas.add(o.label); b.classList.toggle('marcada'); }
        else escolher(o.label);
      });
      box.appendChild(b);
    }
    tempo();
  }
  function escolher(valor) {
    const p = mostrando, q = p.questions[passo];
    respostas[q.question] = valor; marcadas = new Set();
    if (passo + 1 < p.questions.length) { passo++; desenharPergunta(); return; }
    enviar({ tipo: 'responder', sessao: p.sessao, ficha: p.ficha, answers: respostas });
    perguntas = perguntas.filter((x) => x.ficha !== p.ficha);
    const card = $('pergunta'); card.className = 'enviada'; card.textContent = '';
    card.innerHTML = ''; const ok = document.createElement('div'); ok.textContent = '✓ Resposta enviada'; card.appendChild(ok);
    enviadaAte = Date.now() + 1500;
    setTimeout(() => { restaurarCartao(); desenharPergunta(); }, 1500);
  }
  $('pqEnviar').addEventListener('click', () => { if (marcadas.size) escolher([...marcadas].join(', ')); });
  const modelo = $('pergunta').innerHTML;
  function restaurarCartao() {
    const card = $('pergunta'); card.className = ''; card.innerHTML = modelo;
    $('pqEnviar').addEventListener('click', () => { if (marcadas.size) escolher([...marcadas].join(', ')); });
    card.querySelectorAll('.irSessao').forEach((b) => b.addEventListener('click', () => enviar({ tipo: 'abrir', sessao: (perguntaAtual() || mostrando || {}).sessao })));
  }
  function tempo() {
    const p = perguntaAtual(); if (!p || !$('pqTempo')) return;
    const s = Math.max(0, Math.round(p.ate - Date.now() / 1000));
    $('pqTempo').textContent = s > 0 ? `${s} s` : '';
    if (s <= 0) { perguntas = perguntas.filter((x) => x !== p); desenharPergunta(); }
  }
  setInterval(tempo, 500);

  // ---------- conquistas ----------
  const MEDALHAS = [
    ['🩸', 'Primeiro sangue', '1 PR mesclado no ano', (d) => d.mescladosAno >= 1],
    ['⚔️', 'Semana de guerra', '10 PRs abertos na semana', (d) => d.abertosSemana >= 10],
    ['🏰', 'Campanha', '30 PRs mesclados no mês', (d) => d.mescladosMes >= 30],
    ['👹', 'Caçador de orcs', '100 orcs derrotados', (d) => d.orcs >= 100],
    ['💀', 'Flagelo dos orcs', '1.000 orcs derrotados', (d) => d.orcs >= 1000],
    ['🛡️', 'Incansável', '50 sessões terminadas', (d) => d.sessoes >= 50],
    ['👑', 'Mestre de armas', 'Chegar ao nível 10', (d) => d.nivel >= 10],
  ];
  function desenharConquistas() {
    const a = prs.abertos || {}, m = prs.mesclados || {};
    const orcs = progresso.orcs || 0, sessoes = progresso.sessoes || 0;
    const xp = 50 * (a.ano || 0) + 100 * (m.ano || 0) + 10 * sessoes + orcs;
    const nivel = Math.max(1, Math.floor(Math.sqrt(xp / 100)));
    const base = 100 * nivel * nivel, prox = 100 * (nivel + 1) * (nivel + 1);
    $('cqNivel').textContent = `Nível ${nivel}`;
    $('cqBarra').style.width = Math.min(100, Math.max(0, (xp - (nivel === 1 ? 0 : base)) / (prox - (nivel === 1 ? 0 : base)) * 100)) + '%';
    $('cqXP').textContent = `${xp.toLocaleString('pt-BR')} / ${prox.toLocaleString('pt-BR')} XP`;
    document.querySelectorAll('#cqPRs td[data-k]').forEach((td) => { const [g, k] = td.dataset.k.split('.'); const v = (prs[g] || {})[k]; td.textContent = v == null ? '–' : v; });
    $('cqOrcs').textContent = orcs.toLocaleString('pt-BR'); $('cqSessoes').textContent = sessoes.toLocaleString('pt-BR');
    const d = { mescladosAno: m.ano || 0, mescladosMes: m.mes || 0, abertosSemana: a.semana || 0, orcs, sessoes, nivel };
    const box = $('cqMedalhas'); box.textContent = '';
    for (const [ic, nome, desc, ok] of MEDALHAS) {
      const el = document.createElement('span'); el.className = 'medalha' + (ok(d) ? ' ganha' : ''); el.title = desc;
      el.textContent = `${ic} ${nome}`; box.appendChild(el);
    }
    $('cqAviso').textContent = prs.erro === 'sem-gh' ? 'Instale e faça login no GitHub CLI (gh) para contar seus PRs.'
      : prs.erro ? 'Não consegui consultar o GitHub agora; tento de novo em 15 min.' : prs.em ? '' : 'Consultando seus PRs no GitHub…';
  }

  // ---------- uso ----------
  function falta(seg) {
    if (!seg) return ''; const s = seg - Date.now() / 1000; if (s <= 0) return '· reiniciou';
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d = Math.floor(h / 24);
    return '· reinicia em ' + (d >= 1 ? `${d} d ${h % 24} h` : h ? `${h} h ${m} min` : `${m} min`);
  }
  function desenharUso() {
    const pl = uso.plano || {}, lim = pl.limites || {}, tk = uso.tokens || {};
    for (const [k, id] of [['five_hour', 'us5'], ['seven_day', 'usSem']]) {
      const v = lim[k] || {};
      $(id).style.width = (v.usado || 0) + '%';
      $(id).style.background = v.usado >= 90 ? '#ef4444' : v.usado >= 70 ? '#f59e0b' : '#22c55e';
      $(id + 'Txt').textContent = v.usado == null ? '–' : Math.round(v.usado) + '%';
      $(id === 'us5' ? 'us5Rein' : 'usSemRein').textContent = falta(v.reinicia);
    }
    $('usAviso').textContent = pl.limites ? '' : 'Os limites aparecem depois da próxima resposta do Claude (vêm da status line).';
    document.querySelectorAll('#usTokens td[data-t]').forEach((td) => { const [p, k] = td.dataset.t.split('.'); td.textContent = tk.pronto ? fmt((tk[p] || {})[k] || 0) : '…'; });
    const ss = Object.values(pl.sessoes || {}).sort((a, b) => b.em - a.em)[0];
    $('usSessao').textContent = ss ? `Última sessão: ${ss.nome || ''} · ${ss.modelo || ''} · contexto ${Math.round(ss.contexto || 0)}%`
      + (ss.custo != null ? ` · custo estimado US$ ${ss.custo.toFixed(2)} (preço de tabela)` : '') : '';
  }

  // ---------- pílula compacta ----------
  function mini() {
    const e = window.sentinela.estado(), m = $('mini');
    let classe = '', texto = '', cor = '';
    if (e.mode === 'waiting') {
      classe = e.waitKind === 'pergunta' ? 'q' : e.waitKind === 'plano' ? 'plan' : 'alert';
      cor = { alert: '#fbbf24', q: '#60a5fa', plan: '#a78bfa' }[classe];
      texto = ICONE[e.waitKind] + (e.esperando > 1 ? ' ' + e.esperando : '');
    } else if (e.mode === 'finished') { classe = 'done'; texto = ICONE.finished; }
    else if (e.mode === 'busy') { classe = 'busy'; texto = ICONE.busy + (e.trabalhando > 1 ? ' ' + e.trabalhando : ''); }
    m.className = classe;
    $('miniTexto').textContent = texto;
    $('ilha').classList.toggle('chama', e.mode === 'waiting');
    if (cor) $('ilha').style.setProperty('--cor-chama', cor);
    $('irCena').hidden = !(e.mode === 'waiting' && e.sessaoEsperando) || !$('pergunta').hidden;
  }

  // ---------- XP: junta os eventos e manda ao app a cada 10 s ----------
  const pendente = { orcs: 0, sessoes: 0 };
  window.sentinela.aoEvento = (tipo, n) => { if (tipo in pendente) pendente[tipo] += n; };
  setInterval(() => { if (pendente.orcs || pendente.sessoes) { enviar(Object.assign({ tipo: 'progresso' }, pendente)); pendente.orcs = pendente.sessoes = 0; } }, 10000);

  window.ilha = {
    expandir(sim) {
      expandida = !!sim;
      $('ilha').classList.toggle('compacta', !sim);
      if (sim && perguntaAtual()) irPara('cena');
      window.sentinela.pausar(!sim || pagina !== 'cena');
    },
    fixada(sim) { fixada = !!sim; $('ilha').classList.toggle('fixada', fixada); },
    tema(nome) { return window.sentinela.tema(nome).then(() => { $('miniIcone').src = window.sentinela.icone(); }); },
    layout(o) { document.documentElement.style.setProperty('--notch', ((o && o.notch) || 0) + 'px'); },
    perguntas(lista) {
      const ant = JSON.stringify(perguntas.map((p) => p.ficha));
      perguntas = (lista || []).filter((p) => p && p.ficha && Array.isArray(p.questions) && p.questions.length).sort((a, b) => a.ate - b.ate);
      if (JSON.stringify(perguntas.map((p) => p.ficha)) !== ant) desenharPergunta();
    },
    uso(u) { uso = u || {}; if (pagina === 'uso') desenharUso(); },
    prs(p) { prs = p || {}; desenharConquistas(); },
    progresso(p) { progresso = p || {}; desenharConquistas(); },
  };
  setInterval(() => { mini(); if (pagina === 'uso') desenharUso(); if (pagina === 'conquistas') desenharConquistas(); }, 1000);
  window.ilha.expandir(false);
  desenharConquistas(); desenharUso(); mini();
})();
