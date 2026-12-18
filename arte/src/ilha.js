// App da ilha do Mac. O lado nativo (Swift) chama:
//   ilha.expandir(sim), ilha.layout({notch, topo}), ilha.tema(nome), ilha.fixada(sim)
//   ilha.perguntas(lista), ilha.uso({plano, tokens}), ilha.prs({...}), ilha.progresso({orcs, sessoes})
// e recebe mensagens por webkit.messageHandlers.ilha: fixar, responder, abrir, progresso.
(function () {
  const $ = (id) => document.getElementById(id);
  const enviar = (m) => { const h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ilha; if (h) h.postMessage(m); };
  const ICONE = { busy: '⚔', permissao: '!', pergunta: '?', plano: '📜', finished: '✓' };
  const fmt = (n) => n == null ? '–' : n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' bi' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi'
    : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : String(n);
  let expandida = false, fixada = false, pagina = 'cena';
  let escriba = { itens: [] }, desdeEscrita = 0;
  let perguntas = [], prs = {}, progresso = {}, uso = {}, cacadas = [], listaPRs = {};

  // ---------- abas ----------
  function irPara(pg) {
    pagina = pg;
    document.querySelectorAll('#abas button[data-pg]').forEach((b) => b.classList.toggle('ativa', b.dataset.pg === pg));
    document.querySelectorAll('.pg').forEach((s) => { s.hidden = s.id !== pg; });
    $('sobreBtn').classList.toggle('ativa', pg === 'sobre');
    window.sentinela.pausar(!expandida || pg !== 'cena');
    if (pg === 'uso') desenharUso(); if (pg === 'conquistas') desenharConquistas(); if (pg === 'huntings') desenharCacadas(); if (pg === 'prs') desenharPRs();
    if (pg === 'escriba') desenharEscriba();
    if (pg === 'sobre') { desenharSobre(); enviar({ tipo: 'sobre', acao: 'abrir' }); }
    if (pg === 'agenda') { desenharAgenda(); enviar({ tipo: 'agenda', acao: 'abrir' }); }
    if (pg === 'grimorio') { desenharGrimorio(); enviar({ tipo: 'grimorio', acao: 'abrir' }); }
    if (pg === 'mindnote') { desenharNotas(true); enviar({ tipo: 'notas', acao: 'listar' }); }
    enviar({ tipo: 'tamanho', grande: pg === 'escriba' || pg === 'grimorio' || pg === 'agenda' || pg === 'mindnote' });
  }
  document.querySelectorAll('#abas button[data-pg]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.pg)));
  $('sobreBtn').addEventListener('click', () => irPara(pagina === 'sobre' ? 'cena' : 'sobre'));
  $('fechar').addEventListener('click', (e) => { e.stopPropagation(); enviar({ tipo: 'fixar', sim: false }); });
  let rolagem = 0;
  $('ilha').addEventListener('wheel', (e) => {   // rolagem horizontal do trackpad troca de aba
    if (!expandida || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    rolagem += e.deltaX;
    if (Math.abs(rolagem) > 60) {
      const ordem = ['cena', 'agenda', 'huntings', 'prs', 'conquistas', 'uso', 'escriba', 'mindnote'], i = ordem.indexOf(pagina) + (rolagem > 0 ? 1 : -1);
      rolagem = 0; if (i >= 0 && i < ordem.length) irPara(ordem[i]);
    }
  }, { passive: true });
  // clicar na ilha aberta a mantém aberta até clicar fora
  $('ilha').addEventListener('pointerdown', (e) => { if (expandida && !fixada && e.target.id !== 'fechar') enviar({ tipo: 'fixar', sim: true }); });
  document.querySelectorAll('.irSessao').forEach((b) => b.addEventListener('click', () => {
    const p = perguntaAtual(), alvo = sessaoAlvo();
    enviar({ tipo: 'abrir', sessao: p ? p.sessao : String((alvo || {}).id || '').replace(/^claude:/, '') });
  }));

  // ---------- pilha de sessões ativas (à esquerda da Cena) ----------
  // Com 2 ou mais sessões ativas, a pilha mostra cada uma; clicar foca a cena nela (clicar de novo volta a todas).
  const ORDEM_ESTADO = { pergunta: 0, permissao: 0, plano: 1, busy: 2, finished: 3, idle: 4 };
  const ICONE_ESTADO = { pergunta: '?', permissao: '!', plano: '📜', busy: '⚔', finished: '✓', idle: '·' };
  const DICA_ESTADO = { pergunta: 'tem uma pergunta', permissao: 'pede permissão', plano: 'quer aprovar um plano', busy: 'trabalhando', finished: 'terminou', idle: 'parada' };
  const focoAtual = () => window.sentinela.estado().foco;
  function sessaoAlvo() {   // a sessão do botão "Ir até a sessão": a focada, a que espera, a que trabalha, a mais recente
    const lista = window.sentinela.sessoes(), foco = focoAtual();
    if (foco) return lista.find((s) => s.id === foco) || null;
    return [...lista].sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado] || String(b.at || '').localeCompare(String(a.at || '')))[0] || null;
  }
  function focar(id) { window.sentinela.focar(id); mostrando = null; desenharPergunta(); pilha(); }
  let pilhaAntes = '';
  function pilha() {
    const ativas = window.sentinela.sessoes().filter((s) => s.estado !== 'idle')
      .sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado] || String(a.name).localeCompare(String(b.name)));
    const foco = focoAtual(), mostra = ativas.length >= 2 || (foco && ativas.length);
    const chave = JSON.stringify([mostra, foco, ativas.map((s) => [s.id, s.estado, s.name])]);
    $('cena').classList.toggle('compilha', !!mostra);
    if (chave === pilhaAntes) return; pilhaAntes = chave;
    const p = $('pilha'); p.hidden = !mostra; p.textContent = '';
    if (!mostra) return;
    const item = (id, icone, nome, estado, dica) => {
      const b = el('button', 'sess ' + estado + (id === foco ? ' sel' : ''));
      b.title = dica; b.append(el('i', null, icone), el('span', null, nome));
      b.addEventListener('click', (e) => { e.stopPropagation(); focar(id === foco ? null : id); });
      return b;
    };
    p.append(item(null, '◎', `Todas (${ativas.length})`, 'todas', 'Mostrar todas as sessões'));
    if (!foco) p.lastChild.classList.add('sel');
    for (const s of ativas) p.append(item(s.id, ICONE_ESTADO[s.estado], s.name, s.estado, `${s.name}: ${DICA_ESTADO[s.estado]}`));
  }

  // ---------- pedidos: pergunta, permissão, plano ----------
  // Pergunta e permissão: o hook espera ~20 s a resposta. Plano: só leitura (aprovar é na sessão).
  let mostrando = null, passo = 0, respostas = {}, marcadas = new Set(), enviadaAte = 0, vistoAberto = false, negando = false;
  const perguntaAtual = () => { const f = focoAtual(); return (f ? perguntas.find((p) => 'claude:' + p.sessao === f) : perguntas[0]) || null; };
  const el = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };
  const botao = (texto, cls, fn) => { const b = el('button', cls, texto); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
  const irSessao = () => botao('Ir até a sessão ↗', 'irSessao', () => enviar({ tipo: 'abrir', sessao: (mostrando || {}).sessao }));
  const NOME_FERRAMENTA = { Bash: 'Rodar comando', Edit: 'Editar arquivo', MultiEdit: 'Editar arquivo', Write: 'Criar arquivo',
    Read: 'Ler arquivo', WebFetch: 'Abrir página', WebSearch: 'Pesquisar na web', NotebookEdit: 'Editar notebook' };

  function markdown(txt) {   // o básico para ler um plano: títulos, listas, negrito, código
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    let html = '', bloco = false;
    for (const linha of String(txt).split('\n')) {
      if (/^```/.test(linha)) { html += bloco ? '</pre>' : '<pre>'; bloco = !bloco; continue; }
      if (bloco) { html += esc(linha) + '\n'; continue; }
      let m;
      if ((m = linha.match(/^(#{1,4})\s+(.*)/))) html += `<h${Math.min(4, m[1].length + 1)}>${inline(m[2])}</h${Math.min(4, m[1].length + 1)}>`;
      else if ((m = linha.match(/^(\s*)([-*]|\d+\.)\s+(.*)/))) html += `<div class="li" style="padding-left:${8 + m[1].length * 6}px">${/\d/.test(m[2]) ? esc(m[2]) : '•'} ${inline(m[3])}</div>`;
      else if (linha.trim()) html += `<p>${inline(linha)}</p>`;
    }
    return html + (bloco ? '</pre>' : '');
  }

  function desenharPergunta() {
    const p = perguntaAtual(), card = $('pergunta');
    if (Date.now() < enviadaAte) return;
    if (!p) { card.hidden = true; mostrando = null; return; }
    if (!mostrando || mostrando.ficha !== p.ficha) {
      mostrando = p; passo = 0; respostas = {}; marcadas = new Set(); negando = false; vistoAberto = expandida;
      if (expandida) irPara('cena');
    }
    card.hidden = false; card.className = 'tipo-' + (p.tipo || 'pergunta'); card.textContent = '';
    const topo = el('div', 'topo'), corpo = el('div', 'corpo'), rodape = el('div', 'rodape');
    card.append(topo, corpo, rodape);
    const tempo = el('span', 'tempo'); tempo.id = 'pqTempo';

    if (p.tipo === 'permissao') {
      topo.append(el('span', 'chip amarelo', 'Permissão'), el('span', 'sessao', p.name || ''), tempo);
      const d = p.detalhes || {};
      corpo.append(el('div', 'titulo', (NOME_FERRAMENTA[p.ferramenta] || p.ferramenta || 'Ferramenta') + '?'));
      if (d.description) corpo.append(el('div', 'desc', d.description));
      const alvo = d.command || d.file_path || d.path || d.url || d.pattern || d.prompt || d.entrada;
      if (alvo) corpo.append(el('pre', 'alvo', alvo));
      if (d.novo) corpo.append(el('pre', 'alvo novo', d.novo));
      if (negando) {
        const motivo = el('input', 'texto'); motivo.placeholder = 'Por quê? Diga ao Claude o que fazer (opcional)'; motivo.id = 'pqMotivo';
        motivo.addEventListener('keydown', (e) => { if (e.key === 'Enter') decidir('deny', motivo.value); });
        corpo.append(motivo); setTimeout(() => motivo.focus(), 50);
        rodape.append(botao('Negar', 'acao negar', () => decidir('deny', motivo.value)), botao('Voltar', 'acao', () => { negando = false; desenharPergunta(); }));
      } else {
        rodape.append(botao('Permitir', 'acao permitir', () => decidir('allow')), botao('Negar…', 'acao negar', () => { negando = true; pedirFoco(); desenharPergunta(); }));
      }
      rodape.append(el('span', 'passo'), irSessao());
    } else if (p.tipo === 'plano') {
      topo.append(el('span', 'chip roxo', 'Plano'), el('span', 'sessao', p.name || ''));
      const md = el('div', 'plano'); md.innerHTML = markdown(p.plano); corpo.append(md);
      rodape.append(el('span', 'passo', 'Aprove ou peça mudanças na sessão'), irSessao());
    } else {
      const q = p.questions[passo] || {};
      topo.append(el('span', 'chip', q.header || 'Pergunta'), el('span', 'sessao', p.name || ''), tempo);
      corpo.append(el('div', 'titulo', q.question || ''));
      const box = el('div', 'opcoes');
      for (const o of q.options || []) {
        const b = el('button'); b.appendChild(el('b', null, o.label));
        if (o.description) { b.appendChild(el('small', null, o.description)); b.title = o.description; }
        if (marcadas.has(o.label)) b.classList.add('marcada');
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (q.multiSelect) { marcadas.has(o.label) ? marcadas.delete(o.label) : marcadas.add(o.label); b.classList.toggle('marcada'); }
          else escolher(o.label);
        });
        box.appendChild(b);
      }
      corpo.append(box);
      const livre = el('input', 'texto'); livre.placeholder = 'Outra resposta… (Enter envia)'; livre.id = 'pqLivre';
      livre.addEventListener('focus', pedirFoco);
      livre.addEventListener('keydown', (e) => { if (e.key === 'Enter' && livre.value.trim()) escolher(livre.value.trim()); });
      corpo.append(livre);
      if (q.multiSelect) rodape.append(botao('Responder', 'acao', () => { if (marcadas.size) escolher([...marcadas].join(', ')); }));
      rodape.append(el('span', 'passo', p.questions.length > 1 ? `${passo + 1} de ${p.questions.length}` : ''), irSessao());
    }
    tempo.textContent = '';
    contar();
  }
  // digitar precisa da janela com foco: fixa a ilha aberta
  function pedirFoco() { if (!fixada) enviar({ tipo: 'fixar', sim: true }); }
  function concluir(texto) {
    const p = mostrando;
    perguntas = perguntas.filter((x) => x.ficha !== p.ficha);
    const card = $('pergunta'); card.className = 'enviada'; card.textContent = ''; card.appendChild(el('div', null, texto));
    enviadaAte = Date.now() + 1500; mostrando = null;
    setTimeout(desenharPergunta, 1500);
  }
  function escolher(valor) {
    const p = mostrando, q = p.questions[passo];
    respostas[q.question] = valor; marcadas = new Set();
    if (passo + 1 < p.questions.length) { passo++; desenharPergunta(); return; }
    enviar({ tipo: 'responder', sessao: p.sessao, ficha: p.ficha, answers: respostas });
    concluir('✓ Resposta enviada');
  }
  function decidir(decisao, motivo) {
    const p = mostrando;
    enviar({ tipo: 'decidir', sessao: p.sessao, ficha: p.ficha, decisao, motivo: motivo || '' });
    concluir(decisao === 'allow' ? '✓ Permitido' : '✕ Negado');
  }
  function soltar() {   // saiu da ilha sem responder: o pedido vai logo para o Claude
    const p = mostrando;
    if (!p || p.tipo === 'plano') return;
    enviar({ tipo: 'soltar', sessao: p.sessao, ficha: p.ficha });
    perguntas = perguntas.filter((x) => x.ficha !== p.ficha); mostrando = null; desenharPergunta();
  }
  function contar() {
    const p = perguntaAtual(), t = $('pqTempo'); if (!p) return;
    const s = Math.max(0, Math.round(p.ate - Date.now() / 1000));
    if (t) t.textContent = p.tipo === 'plano' || s <= 0 ? '' : `${s} s`;
    if (s <= 0) { perguntas = perguntas.filter((x) => x !== p); desenharPergunta(); }
  }
  setInterval(contar, 500);

  // ---------- HUNTINGS (caçadas) ----------
  // Recompensa em hours pela prioridade; caçada aberta continua no dia seguinte ("↻ 2 d").
  const HOURS = { baixa: 1, media: 2, alta: 4, urgente: 8 };
  const COR = { baixa: '#71717a', media: '#60a5fa', alta: '#f59e0b', urgente: '#ef4444' };
  const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 86400000);
  let prioridade = 'media', historico = false;
  const mudarCacada = (m) => enviar(Object.assign({ tipo: 'cacada' }, m));
  function hoursDesde(inicio) { return cacadas.filter((c) => c.feita && c.feita >= inicio).reduce((t, c) => t + (HOURS[c.prioridade] || 0), 0); }
  function inicioSemana() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dia(d); }
  function linhaCacada(c, hoje) {
    const li = el('div', 'cacada' + (c.feita ? ' feita' : ''));
    const marca = botao(c.feita ? '✓' : '', 'marca', () => mudarCacada({ acao: c.feita ? 'desfazer' : 'concluir', id: c.id }));
    marca.style.borderColor = COR[c.prioridade];
    li.append(marca, el('span', 'tit', c.titulo));
    if (c.projeto) li.append(el('span', 'proj', c.projeto));
    const atraso = c.feita ? 0 : diasEntre(c.criada || hoje, hoje);
    if (atraso > 0) li.append(el('span', 'atraso', `↻ ${atraso} d`));
    const h = el('span', 'hours', `${HOURS[c.prioridade] || 0} h`); h.style.color = COR[c.prioridade]; li.append(h);
    li.append(botao('×', 'apagar', () => mudarCacada({ acao: 'apagar', id: c.id })));
    return li;
  }
  function desenharCacadas() {
    const hoje = dia(), lista = $('hLista'); lista.textContent = '';
    const ordemP = { urgente: 0, alta: 1, media: 2, baixa: 3 };
    $('hHist').textContent = historico ? 'Hoje' : 'Histórico';
    $('hResumo').textContent = `Hoje: ${hoursDesde(hoje)} hours · semana: ${hoursDesde(inicioSemana())} hours · ${cacadas.filter((c) => !c.feita).length} caçadas abertas`;
    if (!historico) {
      const abertas = cacadas.filter((c) => !c.feita).sort((a, b) => ordemP[a.prioridade] - ordemP[b.prioridade] || (a.criada || '').localeCompare(b.criada || ''));
      const feitas = cacadas.filter((c) => c.feita === hoje);
      abertas.concat(feitas).forEach((c) => lista.append(linhaCacada(c, hoje)));
      if (!abertas.length && !feitas.length) lista.append(el('div', 'vazio', 'Nenhuma caçada. Escreva acima ou peça ao Claude: /claude-sentinel:cacada'));
      return;
    }
    const porDia = {};
    cacadas.filter((c) => c.feita).forEach((c) => (porDia[c.feita] = porDia[c.feita] || []).push(c));
    const dias = Object.keys(porDia).sort().reverse().slice(0, 30);
    if (!dias.length) lista.append(el('div', 'vazio', 'Nenhuma caçada concluída ainda.'));
    for (const d of dias) {
      const total = porDia[d].reduce((t, c) => t + (HOURS[c.prioridade] || 0), 0);
      const nome = new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
      lista.append(el('div', 'diaCab', `${d === hoje ? 'Hoje' : nome.charAt(0).toUpperCase() + nome.slice(1)} · ${total} hours`));
      porDia[d].forEach((c) => lista.append(linhaCacada(c, hoje)));
    }
  }
  $('hTitulo').addEventListener('focus', pedirFoco);
  $('hTitulo').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.value.trim()) return;
    mudarCacada({ acao: 'criar', titulo: e.target.value.trim(), prioridade }); e.target.value = '';
  });
  document.querySelectorAll('#hPrio button').forEach((b) => b.addEventListener('click', () => {
    prioridade = b.dataset.p; document.querySelectorAll('#hPrio button').forEach((x) => x.classList.toggle('sel', x === b));
  }));
  $('hHist').addEventListener('click', () => { historico = !historico; desenharCacadas(); });

  // ---------- PRs: abertos nos últimos 7 dias e mesclados hoje ----------
  const CI = { SUCCESS: ['✓', '#4ade80', 'CI passou'], FAILURE: ['✕', '#ef4444', 'CI falhou'], ERROR: ['✕', '#ef4444', 'CI com erro'],
    PENDING: ['●', '#fbbf24', 'CI rodando'], EXPECTED: ['●', '#fbbf24', 'CI esperando'] };
  const REVISAO = { APPROVED: ['Aprovado', 'verde'], CHANGES_REQUESTED: ['Mudanças pedidas', 'vermelho'], REVIEW_REQUIRED: ['Aguardando revisão', 'cinza'] };
  function gravidade(p) {   // problemas primeiro, mesclados por último
    if (p.estado === 'MERGED') return 9;
    if (p.ci === 'FAILURE' || p.ci === 'ERROR' || p.revisao === 'CHANGES_REQUESTED' || p.conflito) return 0;
    if (p.revisao === 'APPROVED' && p.ci === 'SUCCESS') return 1;
    return p.rascunho ? 3 : 2;
  }
  // repositório escolhido na aba PRs ('' = todos); fica guardado entre aberturas
  const repoEscolhido = () => { try { return window.localStorage.getItem('prRepo') || ''; } catch (e) { return ''; } };
  const prsDoRepo = () => { const r = repoEscolhido(); return (listaPRs.itens || []).filter((p) => !r || p.repo === r); };
  function desenharRepos() {
    const sel = $('prRepo'), atual = repoEscolhido(), conta = {};
    for (const p of listaPRs.itens || []) conta[p.repo] = (conta[p.repo] || 0) + 1;
    if (atual && !(atual in conta)) conta[atual] = 0;
    const repos = Object.keys(conta).sort((a, b) => a.localeCompare(b));
    sel.textContent = '';
    sel.append(new Option(`Todos os repositórios (${(listaPRs.itens || []).length})`, ''));
    for (const r of repos) sel.append(new Option(`${r} (${conta[r]})`, r));
    sel.value = atual;
  }
  function desenharPRs() {
    const lista = $('prLista'); lista.textContent = '';
    desenharRepos();
    const itens = prsDoRepo().slice().sort((a, b) => gravidade(a) - gravidade(b) || String(b.criado).localeCompare(String(a.criado)));
    const abertos = itens.filter((p) => p.estado === 'OPEN').length, mesclados = itens.length - abertos;
    const min = listaPRs.em ? Math.round((Date.now() / 1000 - listaPRs.em) / 60) : null;
    $('prResumo').textContent = listaPRs.erro === 'sem-gh' ? 'Instale e faça login no GitHub CLI (gh) para ver seus PRs.'
      : listaPRs.erro ? 'Não consegui consultar o GitHub agora.'
      : !listaPRs.em ? 'Consultando o GitHub…'
      : `${abertos} abertos (últimos 7 dias) · ${mesclados} mesclados hoje · atualizado ${min < 1 ? 'agora' : `há ${min} min`}`;
    if (listaPRs.em && !itens.length) lista.append(el('div', 'vazio', repoEscolhido() ? 'Nenhum PR seu neste repositório nos últimos 7 dias.' : 'Nenhum PR aberto nos últimos 7 dias.'));
    for (const p of itens) {
      const li = el('div', 'pr' + (p.estado === 'MERGED' ? ' mesclado' : ''));
      const [ic, cor, dica] = p.estado === 'MERGED' ? ['⇣', '#a78bfa', 'Mesclado'] : CI[p.ci] || ['–', '#71717a', 'Sem CI'];
      const s = el('span', 'ci', ic); s.style.color = cor; s.title = dica; li.append(s);
      li.append(el('span', 'num', '#' + p.numero), el('span', 'tit', p.titulo));
      if (!repoEscolhido()) li.append(el('span', 'repo', String(p.repo).split('/').pop()));
      if (p.estado === 'MERGED') li.append(el('span', 'selo roxo', 'Mesclado'));
      else {
        if (p.rascunho) li.append(el('span', 'selo cinza', 'Rascunho'));
        if (p.conflito) li.append(el('span', 'selo vermelho', 'Conflito'));
        const r = REVISAO[p.revisao]; if (r && !p.rascunho) li.append(el('span', 'selo ' + r[1], r[0]));
      }
      if (p.estado === 'OPEN') {
        const r = el('button', 'revisar', '✦ AI Review');
        r.title = 'Abre uma sessão nova no app Claude que revisa o PR como um tech lead: segue o padrão de código e os .md do projeto e faz perguntas onde houver inconsistência ou ambiguidade';
        r.addEventListener('click', (e) => { e.stopPropagation(); enviar({ tipo: 'revisarPR', repo: p.repo, numero: p.numero, url: p.url }); });
        li.append(r);
      }
      if (p.estado === 'OPEN' && (p.ci === 'FAILURE' || p.ci === 'ERROR')) {
        const c = el('button', 'corrigir', '⚒ Corrigir CI');
        c.title = 'Abre uma sessão nova no app Claude, na pasta do repositório, pedindo para investigar e corrigir o CI';
        c.addEventListener('click', (e) => { e.stopPropagation(); enviar({ tipo: 'corrigirCI', repo: p.repo, numero: p.numero, url: p.url }); });
        li.append(c);
      }
      li.title = `${p.repo}#${p.numero} · ${dica}`;
      li.addEventListener('click', () => enviar({ tipo: 'abrirPR', url: p.url }));
      lista.append(li);
    }
  }
  $('prRepo').addEventListener('change', (e) => { try { window.localStorage.setItem('prRepo', e.target.value); } catch (x) {} desenharPRs(); placar(); });
  $('prAtualizar').addEventListener('click', () => { listaPRs = {}; desenharPRs(); enviar({ tipo: 'atualizarPRs' }); });

  // ---------- conquistas ----------
  const MEDALHAS = [
    ['🩸', 'Primeiro sangue', '1 PR mesclado no ano', (d) => d.mescladosAno >= 1],
    ['⚔️', 'Semana de guerra', '10 PRs abertos na semana', (d) => d.abertosSemana >= 10],
    ['🏰', 'Campanha', '30 PRs mesclados no mês', (d) => d.mescladosMes >= 30],
    ['👹', 'Caçador de orcs', '100 orcs derrotados', (d) => d.orcs >= 100],
    ['💀', 'Flagelo dos orcs', '1.000 orcs derrotados', (d) => d.orcs >= 1000],
    ['🛡️', 'Incansável', '50 sessões terminadas', (d) => d.sessoes >= 50],
    ['🏹', 'Caçador implacável', '100 hours de caçadas no ano', (d) => d.hours >= 100],
    ['👑', 'Mestre de armas', 'Chegar ao nível 10', (d) => d.nivel >= 10],
  ];
  function desenharConquistas() {
    const a = prs.abertos || {}, m = prs.mesclados || {};
    const orcs = progresso.orcs || 0, sessoes = progresso.sessoes || 0;
    const ano = new Date().getFullYear() + '-01-01', mes = dia().slice(0, 8) + '01';
    const hoursAno = hoursDesde(ano);
    const xp = 50 * (a.ano || 0) + 100 * (m.ano || 0) + 10 * sessoes + orcs + 25 * hoursAno;
    document.querySelectorAll('#cqPRs td[data-h]').forEach((td) => { td.textContent = hoursDesde({ semana: inicioSemana(), mes, ano }[td.dataset.h]); });
    const nivel = Math.max(1, Math.floor(Math.sqrt(xp / 100)));
    const base = 100 * nivel * nivel, prox = 100 * (nivel + 1) * (nivel + 1);
    $('cqNivel').textContent = `Nível ${nivel}`;
    $('cqBarra').style.width = Math.min(100, Math.max(0, (xp - (nivel === 1 ? 0 : base)) / (prox - (nivel === 1 ? 0 : base)) * 100)) + '%';
    $('cqXP').textContent = `${xp.toLocaleString('pt-BR')} / ${prox.toLocaleString('pt-BR')} XP`;
    document.querySelectorAll('#cqPRs td[data-k]').forEach((td) => { const [g, k] = td.dataset.k.split('.'); const v = (prs[g] || {})[k]; td.textContent = v == null ? '–' : v; });
    $('cqOrcs').textContent = orcs.toLocaleString('pt-BR'); $('cqSessoes').textContent = sessoes.toLocaleString('pt-BR');
    const d = { mescladosAno: m.ano || 0, mescladosMes: m.mes || 0, abertosSemana: a.semana || 0, orcs, sessoes, nivel, hours: hoursAno };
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
    // reunião em até 5 min: a ilha inteira fica azul até a hora de início
    $('ilha').classList.toggle('reuniao', reuniaoPerto());
    // um aviso cobre a pílula: o pedido do Claude que espera resposta aparece por cima dele
    const p = $('miniPedido'); p.hidden = e.mode !== 'waiting' || $('miniAviso').hidden;
    p.textContent = texto; p.style.color = cor; $('miniAviso').classList.toggle('compedido', !p.hidden);
    if (cor) $('ilha').style.setProperty('--cor-chama', cor);
    const alvo = sessaoAlvo();
    $('irCena').hidden = !alvo || !$('pergunta').hidden;
    if (alvo) $('irCena').title = 'Abrir a sessão ' + alvo.name;
    pilha();
  }

  // ---------- placar da Cena: caçadas de hoje, PRs abertos, orcs de hoje ----------
  function placar() {
    const hoje = dia();
    const feitas = cacadas.filter((c) => c.feita === hoje).length, abertas = cacadas.filter((c) => !c.feita).length;
    $('plCacadas').textContent = `${feitas}/${feitas + abertas}`;
    $('plPRs').textContent = listaPRs.itens ? prsDoRepo().filter((p) => p.estado === 'OPEN').length : '–';
    $('miniCacadas').hidden = !abertas; $('miniCacadas').querySelector('b').textContent = abertas;
    $('plOrcs').textContent = (((progresso.orcsDia || {})[hoje] || 0) + pendente.orcs).toLocaleString('pt-BR');
    const r = proximaReuniao(); $('plAgendaBtn').hidden = !r;
    if (r) { $('plAgenda').textContent = r.inicio <= Date.now() / 1000 ? 'agora' : hhmm(r.inicio); $('plAgendaBtn').title = 'Próxima reunião: ' + r.titulo; }
  }
  document.querySelectorAll('#placar button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); irPara(b.dataset.ir); }));

  // ---------- XP: junta os eventos e manda ao app a cada 10 s ----------
  const pendente = { orcs: 0, sessoes: 0 };
  window.sentinela.aoEvento = (tipo, n) => { if (tipo in pendente) pendente[tipo] += n; };
  setInterval(() => { if (pendente.orcs || pendente.sessoes) { enviar(Object.assign({ tipo: 'progresso' }, pendente)); pendente.orcs = pendente.sessoes = 0; } }, 10000);

  // ---------- escriba: melhora o texto e traduz para inglês (claude -p, pelo app) ----------
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MODOS = {
    traduzir: ['Traduzir', 'Escreva em português… o Escriba melhora o texto e traduz para inglês (Enter envia, ⇧Enter quebra a linha)'],
    ingles: ['Traduzir', 'Cole um texto em inglês: o Escriba traduz para português (Enter envia, ⇧Enter quebra a linha)'],
  };
  const NOME_MODO = { ingles: 'EN → PT', atalho: '⌃⌥T', revisao: 'Revisão', pr: 'PR', formal: 'Formal', curto: 'Curto' };
  // localStorage pode não existir (ou lançar erro) na página local do app: nunca deixar isso quebrar a ilha
  const guardado = { ler(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    gravar(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* sem memória do modo */ } } };
  let modo = guardado.ler('escribaModo') || 'traduzir'; if (!MODOS[modo]) modo = 'traduzir';
  function mudarModo(m) {
    modo = m; guardado.gravar('escribaModo', m);
    document.querySelectorAll('#eModos button').forEach((b) => b.classList.toggle('sel', b.dataset.m === m));
    $('eEnviar').textContent = MODOS[m][0]; $('eTexto').placeholder = MODOS[m][1];
  }
  document.querySelectorAll('#eModos button').forEach((b) => b.addEventListener('click', () => mudarModo(b.dataset.m)));
  mudarModo(modo);
  function escrever() {
    const t = $('eTexto').value.trim();
    if (!t || escriba.escrevendo) return;
    enviar({ tipo: 'escriba', acao: 'escrever', texto: t, modo });
    escriba.escrevendo = true; escriba.erro = null; desdeEscrita = Date.now(); desenharEscriba();
  }
  $('eEnviar').addEventListener('click', escrever);
  $('eTexto').addEventListener('focus', pedirFoco);
  $('eTexto').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); escrever(); } });
  $('eLimpar').addEventListener('click', () => { if ((escriba.itens || []).length) enviar({ tipo: 'escriba', acao: 'limpar' }); });
  $('eLista').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.apagar) enviar({ tipo: 'escriba', acao: 'apagar', id: b.dataset.apagar });
    if (b.classList.contains('copiar')) {
      enviar({ tipo: 'escriba', acao: 'copiar', texto: b.parentElement.querySelector('.txt').textContent });
      b.textContent = '✓ Copiado'; b.classList.add('ok'); setTimeout(() => { b.textContent = 'Copiar'; b.classList.remove('ok'); }, 1400);
    }
  });
  function estadoEscriba() {
    const e = $('eEstado');
    e.classList.toggle('erro', !!escriba.erro && !escriba.escrevendo);
    e.textContent = escriba.escrevendo ? `✒ O Escriba está transcrevendo a mensagem… ${Math.round((Date.now() - (desdeEscrita || Date.now())) / 1000)} s`
      : escriba.erro ? '⚠ ' + escriba.erro : '';
    $('eEnviar').disabled = !!escriba.escrevendo;
  }
  function desenharEscriba() {
    estadoEscriba();
    const bloco = (rot, txt, cls, titulo) => txt ? `<div class="ebloco ${cls || ''}"><span class="rot" title="${titulo}">${rot}</span><div class="txt">${esc(txt)}</div><button class="copiar">Copiar</button></div>` : '';
    const itens = escriba.itens || [];
    $('eLista').innerHTML = itens.length ? itens.map((i) => `<div class="eitem">
      <div class="orig">${NOME_MODO[i.modo] ? `<span class="modo">${NOME_MODO[i.modo]}</span>` : ''}<span>${esc(i.original)}</span><button data-apagar="${esc(i.id)}" title="Apagar">×</button></div>
      ${bloco('🇧🇷', i.melhorado, '', 'Português')}${bloco('🇺🇸', i.ingles, '', 'Inglês')}
      ${(i.alternativas || []).map((a) => bloco(i.modo === 'pr' ? '🏷' : '↳', a, 'alt', i.modo === 'pr' ? 'Sugestão de título' : 'Outra forma em inglês')).join('')}
      ${bloco('✒', i.texto, '', 'Resposta')}
      ${i.notas ? `<div class="nota">💡 ${esc(i.notas)}</div>` : ''}</div>`).join('')
      : '<div class="sub">Escreva um texto acima. A melhoria em português e a tradução para inglês aparecem aqui.</div>';
  }

  // ---------- agenda: reuniões de hoje do Calendário do Mac ----------
  let agenda = {};
  const hhmm = (t) => new Date(t * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const reuniaoPerto = () => {   // a mesma antecedência do aviso na pílula (antecedenciaReuniao no app)
    const agora = Date.now() / 1000;
    return (agenda.eventos || []).some((e) => !e.diaTodo && e.inicio > agora && e.inicio - agora <= 300);
  };
  function proximaReuniao() {
    const agora = Date.now() / 1000;
    return (agenda.eventos || []).find((e) => !e.diaTodo && e.fim > agora);
  }
  function desenharAgenda() {
    const lista = $('aLista'), agora = Date.now() / 1000;
    $('aDia').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase());
    $('aDiaTodo').textContent = ''; lista.textContent = '';
    if (agenda.acesso !== 'ok') {
      $('aResumo').textContent = '';
      const v = el('div', 'avazio');
      if (agenda.acesso === 'negado') {
        v.append(el('div', '', 'A ilha não tem acesso ao Calendário. Permita o Claude Sentinel em Ajustes do Sistema › Privacidade e Segurança › Calendários.'));
        const b = el('button', 'acao', 'Abrir os Ajustes'); b.addEventListener('click', () => enviar({ tipo: 'agenda', acao: 'ajustes' })); v.append(b);
      } else {
        v.append(el('div', '', 'Mostre aqui as reuniões de hoje do app Calendário do Mac (inclui as contas Google e Outlook adicionadas a ele). Nada sai do seu Mac.'));
        const b = el('button', 'acao permitir', 'Permitir acesso ao Calendário'); b.addEventListener('click', () => enviar({ tipo: 'agenda', acao: 'permitir' })); v.append(b);
      }
      lista.append(v); return;
    }
    const eventos = agenda.eventos || [], comHora = eventos.filter((e) => !e.diaTodo);
    for (const e of eventos.filter((x) => x.diaTodo)) { const s = el('span', '', e.titulo); s.style.setProperty('--c', e.cor); s.title = e.calendario; $('aDiaTodo').append(s); }
    const faltam = comHora.filter((e) => e.fim > agora).length;
    $('aResumo').textContent = comHora.length ? `${comHora.length} ${comHora.length === 1 ? 'reunião' : 'reuniões'} · ${faltam ? faltam + ' pela frente' : comHora.length === 1 ? 'já passou' : 'todas já passaram'}` : '';
    if (!comHora.length) lista.append(el('div', 'avazio', 'Nenhuma reunião hoje. 🛡️ Dia livre para caçar.'));
    let rolarPara = null;
    for (const e of comHora) {
      const li = el('div', 'ev'); li.style.setProperty('--c', e.cor);
      const comeca = e.inicio - agora, dura = Math.round((e.fim - e.inicio) / 60), ativo = e.fim > agora;
      if (!ativo) li.classList.add('passou'); else if (comeca <= 0) li.classList.add('agora'); else if (comeca <= 600) li.classList.add('logo');
      if (ativo && !rolarPara) rolarPara = li;
      const quando = el('div', 'quando'); quando.append(el('b', null, hhmm(e.inicio)), el('small', null, hhmm(e.fim)));
      const corpo = el('div', 'corpo'), sub = el('div', 'sub');
      sub.textContent = [dura >= 60 ? `${Math.floor(dura / 60)} h${dura % 60 ? ' ' + (dura % 60) + ' min' : ''}` : `${dura} min`,
        plataforma(e.link), e.calendario].filter(Boolean).join(' · ');
      corpo.append(el('div', 'tit', e.titulo), sub);
      li.append(quando, corpo);
      if (comeca <= 0 && ativo) li.append(el('span', 'selo verde', `agora · faltam ${Math.ceil((e.fim - agora) / 60)} min`));
      else if (comeca > 0 && comeca <= 3600) li.append(el('span', 'selo ' + (comeca <= 600 ? 'vermelho' : 'cinza'), `em ${Math.ceil(comeca / 60)} min`));
      if (e.link && ativo) {
        const entrar = () => enviar({ tipo: 'agenda', acao: 'entrar', url: e.link });
        const b = el('button', 'entrar', 'Entrar ↗'); b.title = 'Abrir no Google Chrome: ' + e.link;
        b.addEventListener('click', (x) => { x.stopPropagation(); entrar(); }); li.append(b);
        li.classList.add('clicavel'); li.addEventListener('click', entrar);
      }
      if (comeca <= 0 && ativo) {   // barra de quanto da reunião já passou
        const barra = el('i', 'progresso'); barra.style.width = Math.min(100, (agora - e.inicio) / (e.fim - e.inicio) * 100) + '%'; li.append(barra);
      }
      li.title = [e.titulo, e.local, e.calendario, e.link && ativo ? 'Clique para entrar pelo Google Chrome' : ''].filter(Boolean).join(' · ');
      lista.append(li);
    }
    if (rolarPara) requestAnimationFrame(() => { lista.scrollTop = Math.max(0, rolarPara.offsetTop - lista.offsetTop - 4); });
  }
  function plataforma(link) {
    if (!link) return '';
    const h = (() => { try { return new URL(link).hostname; } catch { return ''; } })();
    for (const [chave, nome] of [['meet.google', 'Google Meet'], ['zoom.', 'Zoom'], ['teams.', 'Teams'], ['webex', 'Webex'], ['whereby', 'Whereby'], ['jitsi', 'Jitsi'], ['around', 'Around'], ['slack', 'Slack']])
      if (h.includes(chave)) return nome;
    return 'chamada';
  }

  // ---------- MindNote: notas separadas por arquivo (~/.claude-sentinel/notas/<nome>.md) ----------
  // A página guarda o texto 0,7 s depois da última tecla; a lista volta do app a cada 5 s (pega o que o Claude anotou).
  let notas = [], notaAtual = null, notaSuja = false, notaTimer = null, notaPrevia = false, apagarArmado = null;
  const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nomeDeNota = (t) => String(t || '').replace(/[\/\\:\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[.\s]+/, '').replace(/\.md$/i, '').slice(0, 80).trim();
  const notaDe = (nome) => notas.find((n) => n.nome === nome) || null;
  function quandoNota(t) {
    const d = new Date(t * 1000), hoje = new Date();
    return d.toDateString() === hoje.toDateString() ? 'hoje ' + hhmm(t) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }
  function salvarNota() {
    clearTimeout(notaTimer); notaTimer = null;
    if (!notaSuja || !notaAtual) return;
    const texto = $('nTexto').value, n = notaDe(notaAtual);
    if (n) { n.texto = texto; n.em = Date.now() / 1000; }
    notaSuja = false;
    enviar({ tipo: 'notas', acao: 'salvar', nome: notaAtual, texto });
    desenharListaNotas();
  }
  function recebeuNotas(d) {
    if (d.erro) { $('nErro').textContent = d.erro; $('nErro').hidden = false; setTimeout(() => { $('nErro').hidden = true; }, 3000); }
    for (const n of d.notas || []) {   // com texto não salvo, a página manda na nota aberta
      if (notaSuja && n.nome === notaAtual) n.texto = $('nTexto').value;
    }
    notas = d.notas || [];
    let mudou = false;
    if (d.criada) { notaAtual = d.criada; notaPrevia = false; mudou = true; }
    if (d.renomeada) { notaAtual = d.renomeada; mudou = true; }
    if (notaAtual && !notaDe(notaAtual)) { notaAtual = null; mudou = true; }
    if (pagina === 'mindnote') desenharNotas(mudou);
    if (d.criada && pagina === 'mindnote') { const i = $('nNome'); i.focus(); i.select(); }
  }
  function ordenarNotas(lista) { return lista.slice().sort((a, b) => (b.fixada - a.fixada) || (b.em - a.em)); }
  function desenharListaNotas() {
    const termo = semAcento($('nBusca').value.trim()), lista = $('nLista'); lista.textContent = '';
    if (!notaAtual && notas.length && !termo) notaAtual = ordenarNotas(notas)[0].nome;
    const achadas = ordenarNotas(notas).filter((n) => !termo || semAcento(n.nome).includes(termo) || semAcento(n.texto).includes(termo));
    for (const n of achadas) {
      const b = el('button', 'nitem' + (n.nome === notaAtual ? ' sel' : ''));
      b.append(el('span', 'nt', (n.fixada ? '📌 ' : '') + n.nome));
      let resumo = (n.texto.split('\n').find((l) => l.trim()) || 'vazia').replace(/^[#>\-*\s]+|\[[ x]\]\s*/g, '');
      if (termo && !semAcento(n.nome).includes(termo)) resumo = n.texto.split('\n').find((l) => semAcento(l).includes(termo)) || resumo;
      b.append(el('span', 'ns', quandoNota(n.em) + ' · ' + resumo.trim()));
      b.addEventListener('click', () => { salvarNota(); notaAtual = n.nome; apagarArmado = null; desenharNotas(true); });
      lista.append(b);
    }
    if (!achadas.length) lista.append(el('div', 'sub', termo ? 'Nada encontrado.' : 'Nenhuma nota ainda.'));
  }
  function desenharNotas(trocou) {
    desenharListaNotas();
    const n = notaDe(notaAtual);
    $('nVazia').hidden = !!n; $('nNome').hidden = $('nTexto').hidden = !n;
    document.querySelectorAll('.ncab button').forEach((b) => { b.hidden = !n; });
    if (!n) { $('nPrevia').hidden = true; return; }
    if (trocou || document.activeElement !== $('nNome')) $('nNome').value = n.nome;
    const t = $('nTexto');
    if (trocou || (!notaSuja && t.value !== n.texto)) {   // atualiza com o que veio do arquivo, mantendo o cursor
      const [a, z] = [t.selectionStart, t.selectionEnd]; t.value = n.texto;
      if (!trocou) t.setSelectionRange(a, z);
    }
    $('nFixar').classList.toggle('sel', !!n.fixada); $('nFixar').title = n.fixada ? 'Desafixar' : 'Fixar no topo';
    $('nVer').textContent = notaPrevia ? 'Editar' : 'Prévia';
    t.hidden = notaPrevia; $('nPrevia').hidden = !notaPrevia;
    if (notaPrevia) desenharPrevia(n.texto);
    $('nApagar').textContent = apagarArmado === n.nome ? 'Apagar? clique de novo' : 'Apagar';
    $('nApagar').classList.toggle('confirmar', apagarArmado === n.nome);
  }
  function desenharPrevia(texto) {   // Markdown básico; clicar numa tarefa marca/desmarca no arquivo
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<u>$1</u>');
    let html = '', bloco = false;
    String(texto).split('\n').forEach((linha, i) => {
      if (/^```/.test(linha)) { html += bloco ? '</pre>' : '<pre>'; bloco = !bloco; return; }
      if (bloco) { html += esc(linha) + '\n'; return; }
      let m;
      if ((m = linha.match(/^(\s*)[-*]\s+\[([ xX])\]\s*(.*)/))) {
        const feita = m[2] !== ' ';
        html += `<label class="tarefa${feita ? ' feita' : ''}" data-l="${i}" style="padding-left:${m[1].length * 6}px"><input type="checkbox"${feita ? ' checked' : ''}><span>${inline(m[3])}</span></label>`;
      } else if ((m = linha.match(/^(#{1,3})\s+(.*)/))) html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`;
      else if ((m = linha.match(/^(\s*)([-*]|\d+\.)\s+(.*)/))) html += `<div class="li" style="padding-left:${8 + m[1].length * 6}px">${/\d/.test(m[2]) ? esc(m[2]) : '•'} ${inline(m[3])}</div>`;
      else if ((m = linha.match(/^>\s?(.*)/))) html += `<blockquote>${inline(m[1])}</blockquote>`;
      else if (/^\s*(---|\*\*\*)\s*$/.test(linha)) html += '<hr>';
      else if (linha.trim()) html += `<p>${inline(linha)}</p>`;
    });
    $('nPrevia').innerHTML = html + (bloco ? '</pre>' : '') || '<p class="sub">Nota vazia.</p>';
    $('nPrevia').querySelectorAll('label.tarefa').forEach((l) => l.addEventListener('click', (e) => {
      e.preventDefault();
      const linhas = $('nTexto').value.split('\n'), i = +l.dataset.l;
      linhas[i] = linhas[i].replace(/\[([ xX])\]/, (_, c) => (c === ' ' ? '[x]' : '[ ]'));
      $('nTexto').value = linhas.join('\n'); notaSuja = true; salvarNota(); desenharNotas(false);
    }));
  }
  $('nTexto').addEventListener('input', () => { notaSuja = true; clearTimeout(notaTimer); notaTimer = setTimeout(salvarNota, 700); });
  $('nTexto').addEventListener('blur', salvarNota);
  $('nBusca').addEventListener('input', desenharListaNotas);
  $('nNova').addEventListener('click', () => { salvarNota(); $('nBusca').value = ''; enviar({ tipo: 'notas', acao: 'criar', nome: 'Nova nota' }); });
  $('nPasta').addEventListener('click', () => enviar({ tipo: 'notas', acao: 'abrirPasta' }));
  function renomearNota() {
    const novo = nomeDeNota($('nNome').value);
    if (!notaAtual || !novo || novo === notaAtual) { $('nNome').value = notaAtual || ''; return; }
    salvarNota(); enviar({ tipo: 'notas', acao: 'renomear', de: notaAtual, nome: novo });
  }
  $('nNome').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); renomearNota(); $('nTexto').focus(); } if (e.key === 'Escape') { $('nNome').value = notaAtual || ''; $('nTexto').focus(); } });
  $('nNome').addEventListener('blur', renomearNota);
  $('nFixar').addEventListener('click', () => { const n = notaDe(notaAtual); if (n) enviar({ tipo: 'notas', acao: 'fixar', nome: n.nome, sim: !n.fixada }); });
  $('nVer').addEventListener('click', () => { salvarNota(); notaPrevia = !notaPrevia; desenharNotas(false); });
  $('nApagar').addEventListener('click', () => {
    if (apagarArmado !== notaAtual) { apagarArmado = notaAtual; desenharNotas(false); setTimeout(() => { if (apagarArmado) { apagarArmado = null; if (pagina === 'mindnote') desenharNotas(false); } }, 3000); return; }
    apagarArmado = null; notaSuja = false; clearTimeout(notaTimer);
    enviar({ tipo: 'notas', acao: 'apagar', nome: notaAtual }); notaAtual = null;
  });

  // ---------- grimório: pedidos favoritos que abrem uma sessão nova do Claude ----------
  let grimorio = { feiticos: [], projetos: [] }, editando = null;
  function pastaEscolhida() { return $('gPasta').value; }
  function desenharGrimorio() {
    const sel = $('gPasta'), atual = sel.value || grimorio.ultimaPasta || '';
    const projetos = grimorio.projetos || [];
    sel.innerHTML = projetos.length ? projetos.map((p) => `<option value="${esc(p.caminho)}" title="${esc(p.caminho)}">${esc(p.nome)}${p.pai ? ' · ' + esc(p.pai) : ''}</option>`).join('')
      : '<option value="">Nenhum projeto ainda: escolha uma pasta</option>';
    if (projetos.some((p) => p.caminho === atual)) sel.value = atual;
    const f = grimorio.feiticos || [];
    $('gLista').innerHTML = f.length ? f.map((x, i) => `<div class="feitico" data-id="${esc(x.id)}">
      <div class="corpo"><div class="nome">${esc(x.titulo)}</div><div class="prev">${esc(x.texto)}</div></div>
      ${i > 0 ? '<button class="mini subir" title="Subir">↑</button>' : ''}<button class="mini editar" title="Editar">✎</button><button class="mini apagar" title="Apagar">×</button>
      <button class="acao permitir lancar" ${projetos.length ? '' : 'disabled'}>Lançar ↗</button></div>`).join('')
      : '<div class="sub">Nenhum feitiço. Crie um com “+ Novo feitiço”.</div>';
  }
  function abrirForm(x) {
    editando = x ? x.id : ''; $('gForm').hidden = false; $('gTitulo').value = x ? x.titulo : ''; $('gTexto').value = x ? x.texto : '';
    pedirFoco(); $('gTitulo').focus();
  }
  $('gNovo').addEventListener('click', () => abrirForm(null));
  $('gCancelar').addEventListener('click', () => { $('gForm').hidden = true; editando = null; });
  $('gSalvar').addEventListener('click', () => {
    const titulo = $('gTitulo').value.trim(), texto = $('gTexto').value.trim();
    if (!titulo || !texto) return;
    enviar({ tipo: 'grimorio', acao: 'salvar', id: editando || '', titulo, texto });
    $('gForm').hidden = true; editando = null;
  });
  ['gTitulo', 'gTexto'].forEach((id) => $(id).addEventListener('focus', pedirFoco));
  $('gEscolher').addEventListener('click', () => enviar({ tipo: 'grimorio', acao: 'escolherPasta' }));
  $('gLista').addEventListener('click', (e) => {
    const b = e.target.closest('button'), card = e.target.closest('.feitico'); if (!b || !card) return;
    const id = card.dataset.id, x = (grimorio.feiticos || []).find((f) => f.id === id);
    if (b.classList.contains('lancar')) { const pasta = pastaEscolhida(); if (pasta) enviar({ tipo: 'grimorio', acao: 'lancar', id, pasta }); }
    else if (b.classList.contains('editar')) abrirForm(x);
    else if (b.classList.contains('subir')) enviar({ tipo: 'grimorio', acao: 'mover', id, para: -1 });
    else if (b.classList.contains('apagar')) {   // dois cliques: o primeiro pede confirmação
      if (b.dataset.certeza) enviar({ tipo: 'grimorio', acao: 'apagar', id });
      else { b.dataset.certeza = '1'; b.textContent = 'Apagar?'; b.style.color = '#f87171'; setTimeout(() => { delete b.dataset.certeza; b.textContent = '×'; b.style.color = ''; }, 2500); }
    }
  });

  // ---------- sobre: versão, links e atualizar ----------
  let sobre = {};
  document.querySelectorAll('#sobre a[data-url]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); enviar({ tipo: 'abrirPR', url: a.dataset.url }); }));
  $('sAtualizar').addEventListener('click', () => {
    if (sobre.estado === 'nova') { enviar({ tipo: 'sobre', acao: 'atualizar' }); sobre = Object.assign({}, sobre, { estado: 'atualizando', etapa: 'Começando' }); }
    else if (sobre.estado !== 'atualizando' && sobre.estado !== 'verificando') { enviar({ tipo: 'sobre', acao: 'verificar' }); sobre = Object.assign({}, sobre, { estado: 'verificando' }); }
    desenharSobre();
  });
  function desenharSobre() {
    $('sIcone').src = window.sentinela.icone();
    $('sVersao').textContent = sobre.versao ? 'Versão ' + sobre.versao : '';
    const b = $('sAtualizar'), e = $('sEstado');
    const est = sobre.estado || 'verificando';
    e.className = 'sub ' + est;
    e.textContent = {
      verificando: 'Procurando atualizações…',
      ok: `✓ Você está na versão mais recente${sobre.ultima ? ` (GitHub: ${sobre.ultima})` : ''}.`,
      nova: `Nova versão disponível: ${sobre.ultima}.`,
      atualizando: `⏳ ${sobre.etapa || 'Atualizando'}…`,
      reabrindo: '✓ Atualizado. Reabrindo a ilha…',
      erro: '⚠ ' + (sobre.erro || 'Algo deu errado.'),
    }[est] || '';
    b.textContent = est === 'nova' ? `Atualizar para ${sobre.ultima}` : est === 'atualizando' || est === 'reabrindo' ? 'Atualizando…' : 'Procurar atualizações';
    b.classList.toggle('permitir', est === 'nova');
    b.disabled = est === 'verificando' || est === 'atualizando' || est === 'reabrindo';
  }

  window.ilha = {
    expandir(sim) {
      if (!sim && expandida && vistoAberto && !fixada) soltar();
      if (sim && mostrando) vistoAberto = true;
      expandida = !!sim;
      $('ilha').classList.toggle('compacta', !sim);
      if (sim && perguntaAtual()) irPara('cena');
      window.sentinela.pausar(!sim || pagina !== 'cena');
    },
    fixada(sim) { fixada = !!sim; $('ilha').classList.toggle('fixada', fixada); },
    tema(nome) { return window.sentinela.tema(nome).then(() => { $('miniIcone').src = window.sentinela.icone(); }); },
    // notch: largura do notch (pílula fechada); topo: altura da faixa do notch, que a ilha aberta deixa vazia
    layout(o) { const r = document.documentElement.style; r.setProperty('--notch', ((o && o.notch) || 0) + 'px'); r.setProperty('--topo', ((o && o.topo) || 0) + 'px'); },
    perguntas(lista) {
      const ant = JSON.stringify(perguntas.map((p) => p.ficha));
      const ok = (p) => p && p.ficha && (p.tipo === 'permissao' || p.tipo === 'plano' || (Array.isArray(p.questions) && p.questions.length));
      // pergunta e permissão (com tempo correndo) antes do plano
      perguntas = (lista || []).filter(ok).sort((a, b) => (a.tipo === 'plano') - (b.tipo === 'plano') || a.ate - b.ate);
      // pedido novo de outra sessão: a cena passa a focar nela
      const antes = JSON.parse(ant), novo = perguntas.find((p) => !antes.includes(p.ficha) && p.tipo !== 'plano');
      if (novo && focoAtual() && focoAtual() !== 'claude:' + novo.sessao) window.sentinela.focar('claude:' + novo.sessao);
      if (JSON.stringify(perguntas.map((p) => p.ficha)) !== ant) desenharPergunta();
    },
    uso(u) { uso = u || {}; if (pagina === 'uso') desenharUso(); },
    prs(p) { prs = p || {}; desenharConquistas(); },
    progresso(p) { progresso = p || {}; desenharConquistas(); },
    listaPRs(d) { if (d && d.carregando && listaPRs.em) return; listaPRs = d || {}; if (pagina === 'prs') desenharPRs(); },
    sobre(d) { sobre = d || {}; if (pagina === 'sobre') desenharSobre(); },
    agenda(d) { agenda = d || {}; if (pagina === 'agenda') desenharAgenda(); placar(); mini(); },
    notas(d) { recebeuNotas(d || {}); },
    grimorio(d) { grimorio = d || { feiticos: [], projetos: [] }; if (pagina === 'grimorio') desenharGrimorio(); },
    // aviso curto na pílula fechada (Escriba pelo atalho ⌃⌥T); texto null tira o aviso
    aviso(d) { const t = d && d.texto; $('miniAviso').hidden = !t; $('miniAviso').textContent = t || ''; mini(); },
    escriba(d) {
      const antes = escriba.escrevendo, assinatura = JSON.stringify((escriba.itens || []).map((i) => i.id));
      escriba = d || { itens: [] }; if (!Array.isArray(escriba.itens)) escriba.itens = [];
      if (escriba.escrevendo && !desdeEscrita) desdeEscrita = Date.now();
      if (antes && !escriba.escrevendo && !escriba.erro) $('eTexto').value = '';
      if (!escriba.escrevendo) desdeEscrita = 0;
      if (pagina === 'escriba') { if (JSON.stringify(escriba.itens.map((i) => i.id)) !== assinatura) desenharEscriba(); else estadoEscriba(); }
    },
    cacadas(d) {
      const lista = (d && Array.isArray(d.cacadas)) ? d.cacadas.filter((c) => c && c.id && c.titulo) : [];
      if (JSON.stringify(lista) === JSON.stringify(cacadas)) return;
      cacadas = lista; if (pagina === 'huntings') desenharCacadas();
    },
  };
  setInterval(() => { mini(); placar(); if (pagina === 'uso') desenharUso(); if (pagina === 'conquistas') desenharConquistas(); if (pagina === 'escriba' && escriba.escrevendo) estadoEscriba(); if (pagina === 'agenda' && Date.now() % 30000 < 1000) desenharAgenda(); if (pagina === 'mindnote' && expandida && Date.now() % 5000 < 1000) enviar({ tipo: 'notas', acao: 'listar' }); }, 1000);
  window.ilha.expandir(false);
  desenharConquistas(); desenharUso(); mini();
})();
