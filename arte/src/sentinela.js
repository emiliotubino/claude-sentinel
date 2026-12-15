(function () {
  // ======================= AJUSTES =======================
  const FINISH_MINUTES = 15;         // por quanto tempo comemorar depois que uma sessão termina
  const SOUND = true;                // false desliga todos os sons
  const VOLUME = 0.6;                // 0 a 1
  const REPEAT_SECONDS = 90;         // repete o som enquanto continuar esperando (0 = só uma vez)
  const SONS = { permissao: true, pergunta: true, plano: true, terminou: true, inicio: false };
  const IDLE_SECONDS = 12;           // tempo de cada ação de descanso
  // =======================================================

  const _META = __META__;            // posição de cada quadro (gerado por build.py): de um tema só ou { tema: ... }
  const METAS = _META.fundo ? { cavaleiro: _META } : _META;
  const FONTE = '__FONTE__';         // 'work' no Custom HTML; 'push' no plugin do PhoneBox; 'ilha' no app da ilha do Mac
  const W = 1894, H = 830;

  // ---------- temas: escala de cada folha no mundo, posições, textos e efeitos do cenário ----------
  const TEMAS = {
    cavaleiro: {
      nome: 'Cavaleiro', GROUND: 622, ataques: ['luta'], parada: 1060,
      SCALE: { luta: 2.1, acena: 1.6, triunfo: 1.75, afia: 1.6, escudo: 1.55, orcAnda: 1.7, orcCai: 1.7 },
      KX: { fight: 640, wave: 900, finished: 900, afia: 860, escudo: 860 },
      textos: { luta: '⚔ Lutando contra orcs…', afia: 'Afiando a espada…', escudo: 'Polindo o escudo…', vitoria: 'Vitória!' },
      faisca: [250, 470],   // onde saem as faíscas ao afiar (a partir do cavaleiro)
      cenario(t) {          // tocha: brilho tremulando e brasas
        glow(140, 292, 190 + Math.sin(t * 11) * 12, 'rgba(255,150,60,1)', .32 + Math.sin(t * 23) * .05);
        if (Math.random() < .3) spawn(138 + Math.random() * 12, 270, (Math.random() - .5) * 20, -60 - Math.random() * 60, 1.2 + Math.random(), Math.random() < .5 ? '#ffb347' : '#ff7a1a', -10, 6);
        if (Math.random() < .06) spawn(Math.random() * W, 560, (Math.random() - .5) * 10, -20 - Math.random() * 20, 3, '#ffd27a', 0, 3);
      },
    },
    warhammer: {
      nome: 'Warhammer', GROUND: 626, ataques: ['luta', 'tiro'], parada: 1080, paradaTiro: 1330,
      SCALE: { luta: 2.05, tiro: 1.95, acena: 1.65, triunfo: 1.6, afia: 1.35, escudo: 1.55, orcAnda: 1.65, orcCai: 1.65 },
      KX: { fight: 640, wave: 900, finished: 900, afia: 860, escudo: 900 },
      textos: { luta: '⚔ Purgando os orks…', afia: 'Limpando o bolter…', escudo: 'Tirando o capacete…', vitoria: 'Pelo Imperador!' },
      faisca: null, balao: { wave: 130, finished: 210 },
      cenario(t) {          // velas tremulando e cinzas no ar
        [[126, 398], [168, 398], [534, 342]].forEach(([x, y], i) => glow(x, y, 70 + Math.sin(t * 9 + i) * 8, 'rgba(255,190,90,1)', .3 + Math.sin(t * 17 + i * 2) * .06));
        if (Math.random() < .08) spawn(Math.random() * W, H * .2 + Math.random() * H * .5, 15 + Math.random() * 25, 8 + Math.random() * 10, 4, Math.random() < .5 ? '#c9b8d9' : '#8a7a99', 0, 3);
      },
    },
  };
  let TEMA = 'cavaleiro', CFG = TEMAS.cavaleiro, META = METAS.cavaleiro, SCALE = {}, KX = {}, GROUND = 622;
  const asset = (tema, name) => { const el = document.getElementById(tema === 'cavaleiro' ? 'a-' + name : `a-${tema}-${name}`); return el ? el.src : ''; };

  const $ = (id) => document.getElementById(id);
  const cv = $('scene'), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------- carrega sprites (JPEG + máscara de recorte) ----------
  const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const CACHE = {};
  let SPR = {}, BG = null, ready = false;
  async function carregar(tema) {
    if (CACHE[tema]) return CACHE[tema];
    const meta = METAS[tema], spr = {};
    const bg = await img(asset(tema, 'fundo'));
    for (const name of Object.keys(meta)) {
      if (name === 'fundo' || name === 'escala') continue;
      const [c, m] = await Promise.all([img(asset(tema, name)), img(asset(tema, name + '-mask'))]);
      const k = document.createElement('canvas'); k.width = meta[name].w; k.height = meta[name].h;
      const g = k.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0);
      spr[name] = k;
    }
    return (CACHE[tema] = { bg, spr });
  }
  async function usarTema(tema) {
    if (!METAS[tema] || !TEMAS[tema]) tema = 'cavaleiro';
    const c = await carregar(tema);
    TEMA = tema; CFG = TEMAS[tema]; META = METAS[tema]; BG = c.bg; SPR = c.spr;
    GROUND = CFG.GROUND; KX = CFG.KX; SCALE = {};
    for (const k in CFG.SCALE) SCALE[k] = CFG.SCALE[k] * (META.escala || 2) / 2;   // as folhas do plugin são menores
    window.cavaleiroEscala = SCALE; window.cavaleiroPos = KX;
    parts.length = 0; ready = true; refresh();
    return tema;
  }
  // primeiro quadro do aceno, recortado, para o ícone da ilha compacta
  function icone() {
    const f = META.acena.frames[0], k = document.createElement('canvas'); k.width = f.w; k.height = f.h;
    k.getContext('2d').drawImage(SPR.acena, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); return k.toDataURL('image/png');
  }
  function spr(name, i, x, y, alpha) {
    const f = META[name].frames[i], s = SCALE[name];
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.drawImage(SPR[name], f.x, f.y, f.w, f.h, Math.round(x - f.ax * s), Math.round(y - f.ay * s), Math.round(f.w * s), Math.round(f.h * s));
    ctx.globalAlpha = 1;
  }
  const frameAt = (t, fps, n) => ((Math.floor(Math.max(0, t) * fps) % n) + n) % n;

  // ---------- partículas em "pixels" grandes ----------
  const parts = [];
  const spawn = (x, y, vx, vy, life, col, grav, size) => parts.push({ x, y, vx, vy, life, max: life, col, grav, size: size || 6 });
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6); ctx.fillStyle = p.col;
      const s = p.size; ctx.fillRect(Math.round(p.x / 3) * 3, Math.round(p.y / 3) * 3, s, s);
    }
    ctx.globalAlpha = 1;
  }
  function glow(x, y, r, col, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }

  // ---------- balão de fala em pixel art ----------
  const BUBBLE = { permissao: ['#ffd34d', '#7a4b07', '!'], pergunta: ['#7cb8ff', '#173a7a', '?'], plano: ['#c4b5fd', '#3b1d7a', '📜'], terminou: ['#6ee787', '#14532d', '✓'] };
  function bubble(x, y, kind, t) {
    const [fill, ink, ch] = BUBBLE[kind], b = Math.round(Math.abs(Math.sin(t * 5)) * -9 / 3) * 3;
    const w = 132, h = 108; y += b;
    ctx.fillStyle = '#140f1a'; ctx.fillRect(x - 6, y - 6, w + 12, h + 12); ctx.fillRect(x + 18, y + h, 30, 18); ctx.fillRect(x + 12, y + h + 12, 18, 18);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); ctx.fillRect(x + 24, y + h, 18, 12); ctx.fillRect(x + 18, y + h + 12, 9, 9);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x + 6, y + 6, w - 12, 6);
    ctx.fillStyle = ink; ctx.font = `900 ${ch.length > 1 ? 66 : 84}px "Courier New", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, x + w / 2, y + h / 2 + 6);
  }

  // ---------- estados ----------
  let mode = 'idle', waitKind = 'permissao';
  let idleAct = 'afia', idleSince = 0, stateSince = 0, lastMode = 'idle';
  let fightStart = 0, lastHit = -1, shakeUntil = 0, flashAt = -9, flashX = 1010, lastShot = -1;

  function drawScene(t, dt) {
    let sx = 0, sy = 0;
    if (t < shakeUntil) { sx = (Math.random() < .5 ? -1 : 1) * 6; sy = (Math.random() < .5 ? -1 : 1) * 3; }
    ctx.save(); ctx.translate(sx, sy);
    ctx.drawImage(BG, 0, 0, W, H);
    CFG.cenario(t);

    const st = Math.max(0, t - stateSince);
    const fade = Math.min(1, st / .35);
    if (mode === 'busy') drawFight(t);
    else if (mode === 'waiting') {
      spr('acena', frameAt(st, 5, 4), KX.wave, GROUND, fade);
      bubble(KX.wave + ((CFG.balao || {}).wave || 130), 120, waitKind, t);
    } else if (mode === 'finished') {
      spr('triunfo', frameAt(st, 6, 4), KX.finished, GROUND, fade);
      glow(KX.finished + 18, 230, 160, 'rgba(255,230,140,1)', .22 + Math.sin(t * 4) * .06);
      if (Math.random() < .25) spawn(KX.finished - 120 + Math.random() * 260, 180 + Math.random() * 300, 0, -30, 1, Math.random() < .5 ? '#fff4c2' : '#ffd34d', 0, 6);
      bubble(KX.finished + ((CFG.balao || {}).finished || 110), 120, 'terminou', t);
    } else {
      if (t - idleSince > IDLE_SECONDS) { idleSince = t; idleAct = idleAct === 'afia' ? 'escudo' : 'afia'; }
      const a = Math.min(1, (t - idleSince) / .4);
      spr(idleAct, frameAt(t, idleAct === 'afia' ? 5 : 4, 4), KX[idleAct], GROUND, Math.min(a, fade));
      if (idleAct === 'afia' && CFG.faisca && Math.random() < .25) spawn(KX.afia + CFG.faisca[0], CFG.faisca[1], 40 + Math.random() * 80, -40 - Math.random() * 60, .4, '#ffe27a', 300, 3);
    }
    drawParts(dt);
    // clarão do golpe
    const fa = 1 - (t - flashAt) / .25;
    if (fa > 0) glow(flashX, 420, 220, 'rgba(255,245,210,1)', fa * .9);
    ctx.restore();
  }

  // luta: o orc chega andando, o herói ataca (corte ou tiro, alternando quando o tema tem os dois), o orc cai e some
  const CYCLE = 3.6, T_RAISE = 1.55, T_SLASH = 1.8, T_FOLLOW = 2.1, T_BACK = 2.6;
  function drawFight(t) {
    const p = Math.max(0, t - fightStart) % CYCLE, cyc = Math.floor((t - fightStart) / CYCLE);
    const atq = CFG.ataques[cyc % CFG.ataques.length], tiro = atq === 'tiro';
    const kf = p < T_RAISE ? 0 : p < T_SLASH ? 1 : p < T_FOLLOW ? 2 : p < T_BACK ? 3 : 0;
    const stop = tiro ? CFG.paradaTiro : CFG.parada;
    // tiro: clarão na boca da arma e rastro até o orc
    if (tiro && p >= T_RAISE && p < T_FOLLOW && lastShot !== cyc) {
      lastShot = cyc;
      const f = META.tiro.frames[1], s = SCALE.tiro, bx = KX.fight + (f.w - f.ax) * s - 30, by = GROUND - f.h * s * .58;
      for (let i = 0; i < 14; i++) spawn(bx + i * (stop - 60 - bx) / 14, by + (Math.random() - .5) * 6, 900, 0, .12, i % 2 ? '#ffd34d' : '#fff4c2', 0, 9);
      glow(bx, by, 120, 'rgba(255,200,90,1)', .8);
    }
    // orc
    if (p < T_SLASH) {
      const k = Math.min(1, p / 1.5), x = 2050 - (2050 - stop) * (1 - Math.pow(1 - k, 2));
      spr('orcAnda', k < 1 ? frameAt(p, 7, 4) : 0, x, GROUND);
    } else {
      if (cyc !== lastHit) {
        lastHit = cyc; shakeUntil = t + .22; flashAt = t; flashX = stop - 50;
        for (let i = 0; i < 40; i++) spawn(stop - 60, 430, 120 + Math.random() * 380, -120 - Math.random() * 340, .8 + Math.random() * .5, Math.random() < .65 ? '#c0182b' : '#7a0d18', 900, 6);
        for (let i = 0; i < 18; i++) spawn(stop - 60, 430, (Math.random() - .3) * 600, (Math.random() - .6) * 500, .25, '#fff4c2', 0, 6);
      }
      const q = p - T_SLASH, fi = q < .2 ? 0 : q < .45 ? 1 : q < .7 ? 2 : 3;
      const x = stop + Math.min(q, .7) * 200;
      const alpha = p > 3.1 ? Math.max(0, 1 - (p - 3.1) / .45) : 1;
      spr('orcCai', fi, x, GROUND, alpha);
    }
    spr(atq, kf, KX.fight, GROUND + (kf === 0 ? Math.round(Math.sin(t * 4) * 1.5) * 3 : 0));
  }

  let lastT = 0, pausado = false;
  function frame(ms) {
    const t = ms / 1000, dt = Math.min(.05, t - lastT || .016); lastT = t;
    requestAnimationFrame(frame);
    if (ready && !pausado) try { drawScene(t, dt); } catch (e) { ctx.restore(); console.error(e); }
  }

  // ---------- som (sintetizado) ----------
  let actx = null, lastAlert = 0, mudo = false;
  function audio() {
    if (!SOUND) return null;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return null; }
    if (actx.state === 'suspended') actx.resume().then(showMute, () => {});
    showMute(); return actx;
  }
  function showMute() { $('mute').style.display = SOUND && (!actx || actx.state !== 'running') ? '' : 'none'; }
  function env(g, s, d, gain, a) { a = a || .015; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(gain * VOLUME, s + a); g.gain.setValueAtTime(gain * VOLUME, s + Math.max(a, d * .6)); g.gain.exponentialRampToValueAtTime(.0001, s + d); }
  function note(c, fq, s, d, type, gain, cut, slide) {
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(fq, s); if (slide) o.frequency.exponentialRampToValueAtTime(slide, s + d);
    f.type = 'lowpass'; f.frequency.value = cut || 3000; env(g, s, d, gain);
    o.connect(f); f.connect(g); g.connect(c.destination); o.start(s); o.stop(s + d + .05);
  }
  function noise(c, s, d, gain, type, fq, q) {
    const n = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = b; f.type = type; f.frequency.value = fq; f.Q.value = q || 1; env(g, s, d, gain);
    src.connect(f); f.connect(g); g.connect(c.destination); src.start(s); src.stop(s + d + .02);
  }
  const SOUNDS = {
    permissao(c, t) { [[392, 0, .14], [392, .16, .14], [523, .32, .14], [659, .48, .5]].forEach(([f, a, d]) => { note(c, f, t + a, d, 'sawtooth', .22, 1800); note(c, f * 2, t + a, d, 'square', .04, 2500); }); },
    pergunta(c, t) { [523, 659, 784, 988, 1175].forEach((f, i) => note(c, f, t + i * .09, .7, 'triangle', .22)); note(c, 880, t + .55, .45, 'sine', .25, 4000, 1320); },
    plano(c, t) { for (let i = 0; i < 12; i++) noise(c, t + i * .05, .06, .35 * (.5 + i / 24), 'bandpass', 180, 1.2); [262, 330, 392, 523].forEach((f) => note(c, f, t + .62, .9, 'sawtooth', .1, 1400)); noise(c, t + .62, .25, .5, 'lowpass', 120); },
    terminou(c, t) { [[784, 0], [1047, .18], [1319, .36]].forEach(([f, a]) => { note(c, f, t + a, 1.1, 'sine', .3); note(c, f * 2.01, t + a, .6, 'sine', .06); }); },
    inicio(c, t) { [0, .16].forEach((a) => { noise(c, t + a, .18, .3, 'highpass', 3500); note(c, 2637, t + a, .35, 'sine', .08); note(c, 3951, t + a, .25, 'sine', .05); }); },
  };
  const PRIORITY = ['permissao', 'pergunta', 'plano', 'terminou', 'inicio'];
  function play(kind) {
    if (mudo || !SONS[kind]) return; const c = audio(); if (!c) return;
    if (kind !== 'terminou' && kind !== 'inicio') lastAlert = Date.now();
    window.cavaleiroUltimoSom = kind; SOUNDS[kind](c, c.currentTime + .05);
  }
  ['pointerdown', 'touchstart', 'click'].forEach((ev) => document.addEventListener(ev, () => audio(), { passive: true }));

  // ---------- sessões do Claude ----------
  function kindOf(s) {
    const w = String(s.waitingFor || '');
    if (/question|pergunta|AskUserQuestion/i.test(w)) return 'pergunta';
    if (/plan/i.test(w)) return 'plano';
    return 'permissao';
  }
  const TEXT = {
    permissao: ['O Claude pede permissão!', 'pedem permissão!'],
    pergunta: ['O Claude tem uma pergunta!', 'têm perguntas!'],
    plano: ['O Claude quer aprovar um plano!', 'querem aprovar planos!'],
  };
  const IDLE_TEXT = { get afia() { return CFG.textos.afia; }, get escudo() { return CFG.textos.escudo; } };
  let sessions = [], foco = null;   // foco: id da sessão escolhida na pilha da ilha (null = todas)
  const lastStatus = new Map(), finished = new Map(), DONE = new Set(['idle', 'completed', 'stopped']);

  function update(list) {
    sessions = (list || []).filter((s) => s && s.tool === 'claude');
    const ev = new Set();
    for (const s of sessions) {
      const b = lastStatus.get(s.id);
      if (s.status === 'waiting' && b !== 'waiting') ev.add(kindOf(s));
      if (b === 'busy' && DONE.has(s.status)) { finished.set(s.id, { name: s.name, at: Date.now() }); ev.add('terminou'); evento('sessoes', 1); }
      if (b && b !== 'busy' && s.status === 'busy') ev.add('inicio');
      if (s.status === 'busy' || s.status === 'waiting') finished.delete(s.id);
      lastStatus.set(s.id, s.status);
    }
    refresh();
    const top = PRIORITY.find((k) => ev.has(k) && SONS[k]); if (top) play(top);
  }

  function refresh() {
    for (const [id, f] of finished) if (Date.now() - f.at > FINISH_MINUTES * 60000) finished.delete(id);
    if (foco && !sessions.some((s) => s.id === foco)) foco = null;
    const vis = foco ? sessions.filter((s) => s.id === foco) : sessions;
    const fin = foco ? new Map([...finished].filter(([id]) => id === foco)) : finished;
    const waiting = vis.filter((s) => s.status === 'waiting').sort((a, b) => PRIORITY.indexOf(kindOf(a)) - PRIORITY.indexOf(kindOf(b)));
    const busy = vis.filter((s) => s.status === 'busy');
    const t = performance.now() / 1000;
    mode = waiting.length ? 'waiting' : fin.size ? 'finished' : busy.length ? 'busy' : 'idle';
    if (mode !== lastMode) { stateSince = t; if (mode === 'busy') { fightStart = t; lastHit = -1; } if (mode === 'idle') idleSince = t; lastMode = mode; }
    if (mode === 'waiting' && REPEAT_SECONDS > 0 && lastAlert && Date.now() - lastAlert > REPEAT_SECONDS * 1000) play(kindOf(waiting[0]));
    showMute();

    const hud = $('hud'); hud.className = '';
    if (mode === 'waiting') {
      waitKind = kindOf(waiting[0]);
      hud.className = waitKind === 'pergunta' ? 'q' : waitKind === 'plano' ? 'plan' : 'alert';
      const tx = TEXT[waitKind];
      $('capT').textContent = waiting.length === 1 ? tx[0] : `${waiting.length} sessões ${waiting.every((s) => kindOf(s) === waitKind) ? tx[1] : 'precisam de você!'}`;
      $('capS').textContent = waiting.map((s) => s.waitingFor ? `${s.name} — ${s.waitingFor}` : s.name).join(' · ');
    } else if (mode === 'finished') {
      hud.className = 'done';
      const names = [...fin.values()].map((f) => f.name);
      $('capT').textContent = names.length === 1 ? `${CFG.textos.vitoria} Missão cumprida!` : `${CFG.textos.vitoria} ${names.length} missões cumpridas!`;
      $('capS').textContent = names.join(' · ') + ' — toque para dispensar';
    } else if (mode === 'busy') {
      hud.className = 'busy';
      $('capT').textContent = CFG.textos.luta;
      $('capS').textContent = (busy.length > 1 ? `${busy.length} sessões: ` : '') + busy.map((s) => s.name).join(' · ');
    } else {
      $('capT').textContent = IDLE_TEXT[idleAct];
      $('capS').textContent = 'Nenhuma sessão precisando de você';
    }
  }
  setInterval(() => { if (mode === 'idle') $('capT').textContent = IDLE_TEXT[idleAct]; }, 300);
  setInterval(refresh, 5000);
  // XP: um orc derrotado a cada ciclo de luta enquanto alguma sessão trabalha
  const evento = (tipo, n) => { try { if (window.sentinela && window.sentinela.aoEvento) window.sentinela.aoEvento(tipo, n); } catch (_) {} };
  let lutando = 0;
  setInterval(() => { if (sessions.some((s) => s.status === 'busy')) { lutando += 1; if (lutando >= CYCLE) { lutando -= CYCLE; evento('orcs', 1); } } }, 1000);
  $('wrap').addEventListener('click', () => { if (finished.size) { finished.clear(); refresh(); } });

  // ---------- testes ----------
  window.cavaleiroTeste = (m) => {
    const TX = { permissao: 'Permissão para rodar Bash', waiting: 'Permissão para rodar Bash', pergunta: 'Claude has a question', plano: 'Use ExitPlanMode' };
    const fake = (status, wf) => [{ id: 'teste', tool: 'claude', status, name: 'Minha sessão', waitingFor: wf || null }];
    finished.clear(); lastStatus.clear(); lastAlert = 0;
    if (m === 'terminou' || m === 'finished') { update(fake('busy')); update(fake('idle')); }
    else if (TX[m]) update(fake('waiting', TX[m]));
    else if (m === 'busy') { update(fake('idle')); update(fake('busy')); }
    else update([]);
  };
  window.cavaleiroSons = (k) => play(k);
  window.cavaleiroSom = () => actx && actx.state;

  // ---------- controle de fora (app da ilha do Mac) ----------
  window.sentinela = {
    atualizar: (list) => update(list),
    estado: () => ({
      mode, waitKind,
      esperando: sessions.filter((s) => s.status === 'waiting').length,
      trabalhando: sessions.filter((s) => s.status === 'busy').length,
      terminadas: finished.size,
      sessaoEsperando: ((foco ? sessions.filter((s) => s.id === foco) : sessions).find((s) => s.status === 'waiting') || {}).id || null,
      foco,
    }),
    // cada sessão com o seu estado: pergunta | permissao | plano | busy | finished | idle
    sessoes: () => sessions.map((s) => ({ id: s.id, name: s.name, at: s.at, waitingFor: s.waitingFor,
      estado: s.status === 'waiting' ? kindOf(s) : s.status === 'busy' ? 'busy' : finished.has(s.id) ? 'finished' : 'idle' })),
    focar: (id) => { foco = id || null; refresh(); },
    dispensar: () => { if (finished.size) { finished.clear(); refresh(); } },
    pausar: (sim) => { pausado = !!sim; },
    som: (kind) => play(kind),
    silenciar: (sim) => { mudo = !!sim; },
    temas: () => Object.keys(METAS).filter((k) => TEMAS[k]).map((id) => ({ id, nome: TEMAS[id].nome })),
    tema: (nome) => (nome ? usarTema(nome) : Promise.resolve(TEMA)),
    icone: () => icone(),
  };

  // ---------- plugin: sessões chegam como valores "claude-sentinel.<sessão>" enviados pelos hooks ----------
  const PUSH = new Map();
  const VELHO_MS = 12 * 3600e3;
  function ouvirPush() {
    if (!window.phonebox || typeof phonebox.on !== 'function') return;
    const aplicar = (items) => {
      for (const [key, item] of Object.entries(items || {})) {
        if (!key.startsWith('claude-sentinel.')) continue;
        const d = item && item.data;
        if (d && typeof d === 'object' && d.status) PUSH.set(key, Object.assign({}, d, { _at: item.at }));
        else PUSH.delete(key);
      }
      const agora = Date.now();
      for (const [k, d] of PUSH) { const at = typeof d._at === 'number' ? d._at : (Date.parse(d._at || d.at || '') || agora); if (agora - at > VELHO_MS) PUSH.delete(k); }
      update([...PUSH.values()].map((d) => ({ id: d.id, tool: 'claude', name: String(d.name || 'Claude'), status: String(d.status), waitingFor: d.waitingFor ? String(d.waitingFor) : null })));
    };
    phonebox.on('push', aplicar);
    if (phonebox.data && phonebox.data.push) aplicar(phonebox.data.push);
  }

  // ---------- início ----------
  usarTema(new URLSearchParams(location.search).get('tema') || 'cavaleiro').then(() => {
    refresh();
    const demo = new URLSearchParams(location.search).get('demo');
    if (demo) cavaleiroTeste(demo);
    else if (FONTE === 'push') ouvirPush();
    else if (FONTE === 'ilha') { audio(); const w = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ilha; if (w) w.postMessage({ tipo: 'pronto', temas: window.sentinela.temas() }); }
    else if (window.phonebox && typeof phonebox.on === 'function') phonebox.on('work', (w) => update(w && w.sessions));
    else {
      const poll = () => fetch('http://127.0.0.1:8765/api/work').then((r) => r.json()).then((w) => update(w.sessions)).catch(() => {});
      poll(); setInterval(poll, 3000);
    }
  });
  showMute();
  requestAnimationFrame(frame);
})();
