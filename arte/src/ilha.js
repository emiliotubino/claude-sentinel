// App da ilha do Mac: o lado nativo (Swift) chama ilha.expandir(true/false) ao passar o mouse
// e sentinela.atualizar(sessões) com os dados; aqui só desenhamos a versão compacta.
(function () {
  const $ = (id) => document.getElementById(id);
  const ICONE = { busy: '⚔', permissao: '!', pergunta: '?', plano: '📜', finished: '✓' };
  window.ilha = {
    expandir(sim) {
      $('ilha').classList.toggle('compacta', !sim);
      window.sentinela.pausar(!sim);
    },
    tema(nome) {
      return window.sentinela.tema(nome).then(() => { $('miniIcone').src = window.sentinela.icone(); });
    },
    layout(o) {
      document.documentElement.style.setProperty('--notch', ((o && o.notch) || 0) + 'px');
    },
  };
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
  }
  setInterval(mini, 300);
  window.ilha.expandir(false);
  mini();
})();
