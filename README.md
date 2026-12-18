# claude-sentinel

Um cavaleiro em pixel art numa "ilha" preta no topo da tela do Mac, que avisa quando uma sessão do
[Claude Code](https://claude.com/claude-code) precisa de você.

Projeto independente e não oficial: não tem ligação com a Anthropic. Quer o cavaleiro no celular? Veja o projeto
irmão [phonebox-claude-sentinel](https://github.com/emiliotubino/phonebox-claude-sentinel), para o
[PhoneBox](https://github.com/ersinkoc/phonebox).

- **Compacta:** a pílula mostra só o cavaleirinho, o símbolo do estado e um ponto de cor. Quando o Claude precisa de
  você, ela brilha na cor do aviso e toca um som.
- **Ao passar o mouse:** a ilha se expande e mostra a cena animada.
- **Clique direito:** sons, abrir ao iniciar o Mac e sair. Não tem ícone no Dock.

| Estado da sessão | Na pílula | O que o cavaleiro faz | Som |
|---|---|---|---|
| Pedindo permissão | ! amarelo | Acena | Corneta |
| Fazendo uma pergunta | ? azul | Acena | Harpa |
| Pedindo aprovação de plano | 📜 roxo | Acena | Tambor + acorde |
| Terminou | ✓ verde | Ergue a espada (vitória) | Sino |
| Trabalhando | ⚔ vermelho | Luta contra orcs | — |
| Nada acontecendo | — | Afia a espada / pole o escudo | — |

Precisa de macOS 13 ou mais novo e das ferramentas de compilação Swift (Xcode ou `xcode-select --install`).

## Páginas da ilha aberta

A pílula fechada mostra o ícone do herói, o número de caçadas abertas (🏹) e o estado das sessões.

Passe o mouse na pílula para abrir a ilha; clique nela para deixá-la aberta (clique fora ou no × para soltar).
No topo há oito abas (também trocam com rolagem lateral do trackpad):

- **Cena:** a animação, com um placar no canto: 🏹 caçadas de hoje (concluídas/total), PRs abertos e 💀 orcs
  derrotados hoje (clique para ir à aba de cada um). Com duas ou mais sessões ativas (trabalhando, com pedido ou
  recém-terminadas), uma pilha à esquerda mostra cada uma com o seu estado: clique numa para a cena (e o pedido)
  mostrar só ela; **Todas** volta ao geral. Um pedido novo de outra sessão muda o foco para ela.
  **Ir até a sessão ↗** fica sempre no canto: vai para a sessão focada, senão a que espera você, a que trabalha ou
  a mais recente. No app Claude abre a própria sessão (pelo link `claude://code/continue`, que não é documentado e
  pode mudar); no terminal ou editor, traz o app para frente.
- **Agenda:** as reuniões de hoje do app **Calendário do Mac** (inclui as contas Google, Outlook e iCloud
  adicionadas a ele em Ajustes do Sistema › Contas de Internet), com a cor de cada calendário. Eventos de dia
  inteiro ficam no topo; reuniões que você recusou ou canceladas não aparecem. A que está acontecendo fica azul, a
  que começa em até 10 min fica laranja, e a lista já rola até a próxima. Clicar na reunião (ou em **Entrar ↗**) abre o
  link da chamada (Meet, Zoom, Teams, Webex…, achado no evento) no **Google Chrome**; sem o Chrome, no navegador padrão. Cinco minutos
  antes de cada reunião **a ilha inteira fica azul**, até a hora de início, e a pílula fechada avisa ("📅 Daily em
  3 min"). Se o Claude pedir algo nesse meio-tempo, o símbolo do pedido (?, ! ou 📜) aparece por cima. O placar da Cena
  mostra a hora da próxima. Na primeira vez, clique em **Permitir acesso ao Calendário**: o macOS pergunta uma vez
  (para não perguntar de novo a cada atualização, veja *Permissões que ficam*). Nada sai do seu Mac.
- **Pedidos do Claude**, na própria Cena (só com a ilha aberta no Mac):
  - **Pergunta:** as opções, ou uma resposta escrita no campo "Outra resposta…";
  - **Permissão:** o comando ou arquivo, com **Permitir** e **Negar…** (o motivo escrito volta ao Claude);
  - **Plano:** o plano formatado, para ler; aprovar continua na sessão.

  Pergunta e permissão esperam **20 s** na ilha (o hook do plugin entrega a resposta); passou o tempo, ou você
  tirou o mouse da ilha sem responder, o pedido segue na hora para o Claude. Enquanto a ilha espera, o pedido não
  aparece no Claude. Mude o tempo com a variável `CLAUDE_SENTINEL_ESPERA` (segundos; `0` desliga).
- **Huntings:** suas caçadas (tarefas) do dia. Recompensa em **hours** pela prioridade: baixa 1, média 2, alta 4,
  urgente 8. Caçada não concluída passa para o dia seguinte (marcada com "↻ 2 d"); **Histórico** mostra o que foi
  concluído por dia. Crie na ilha ou pelo Claude: `/claude-sentinel:cacada revisar o PR do cache, urgente`.
- **PRs:** seus PRs abertos nos últimos 7 dias, com CI, revisão e conflito (problemas primeiro), e os mesclados
  hoje. Clique para abrir no GitHub. Atualiza a cada 5 min ou no ↻. No seletor do topo, escolha um repositório
  ou **Todos os repositórios** (a escolha fica guardada e vale também para o placar da Cena).
  Cada PR aberto tem o botão **✦ AI Review**: abre uma sessão nova no app Claude, na pasta do repositório, que
  revisa o PR como o tech lead do projeto. Ela lê o PR e a discussão, aprende o padrão (CLAUDE.md, README,
  CONTRIBUTING, docs, lint e o código vizinho) e responde com resumo e veredito, pontos por gravidade com
  `arquivo:linha`, e perguntas para o autor onde houver inconsistência, ambiguidade ou ação pouco clara, prontas
  para colar como comentário. Só revisa: não muda código nem publica nada sem você pedir.
  PR com CI falhando ganha também **⚒ Corrigir CI**: abre uma sessão nova no app Claude, na pasta do repositório, já com o pedido de
  investigar a falha (`gh pr checks`, `gh run view --log-failed`) e corrigir; você só envia. A pasta vem dos
  projetos onde você usou o Claude Code; se não achar, a ilha pergunta uma vez e lembra.
- **Conquistas:** nível e XP, seus PRs abertos e mesclados na semana, no mês e no ano (pelo GitHub CLI, `gh`, já
  logado; consulta a cada 15 min), orcs derrotados, sessões terminadas e medalhas.
  XP: PR aberto 50, PR mesclado 100, sessão terminada 10, orc 1, hour de caçada 25. O nível n pede 100·n² XP.
- **Uso:** limites de 5 horas e da semana do seu plano, com o tempo até reiniciar, e tokens de hoje, 7 e 30 dias.
  - Os limites vêm da **status line** do plugin (`scripts/statusline.py`), que o Claude Code chama a cada resposta.
    Configure em `~/.claude/settings.json` (o `/claude-sentinel:instalar` oferece fazer isso):
    `"statusLine": {"type": "command", "command": "python3 ~/.claude-sentinel/statusline.py"}`.
    Só aparecem para assinantes Pro/Max.
  - Os tokens são somados dos registros do Claude Code em `~/.claude/projects/` (formato interno, pode mudar).
- **Escriba:** escreva um texto (Enter envia, ⇧Enter quebra a linha) e o escriba devolve o português melhorado,
  a tradução para inglês e até duas outras formas em inglês, cada uma com **Copiar**. A ilha cresce nesta aba.
  Dois modos:
  - **Melhorar e traduzir** (padrão): o português melhorado e o inglês;
  - **Inglês → Português:** a tradução de um texto em inglês que você recebeu, com uma nota sobre expressões e
    termos que valha saber.

  Usa o Claude Code do seu Mac (`claude -p`, modelo Sonnet com esforço médio, sem ferramentas e sem hooks; conta
  no seu plano, de 5 a 10 s por texto). Guarda os últimos 40 em `~/.claude-sentinel/escriba.json`. Para mudar o jeito dele, escreva
  suas instruções em `~/.claude-sentinel/escriba.md` (a resposta precisa continuar no formato JSON das instruções
  padrão, em `macos/Sources/main.swift`).
- **MindNote:** suas anotações, cada assunto num arquivo para não misturar. Cada nota é um `.md` em
  `~/.claude-sentinel/notas/` (o nome do arquivo é o título): abre em qualquer editor e entra no seu backup.
  Escreva à vontade: salva sozinho. **Prévia** mostra o Markdown formatado (títulos, listas, `- [ ]` tarefas que
  você marca com um clique). A busca procura no nome e no texto, sem ligar para acentos; 📌 fixa a nota no topo;
  **Apagar** (duas vezes) manda para o Lixo. Peça ao Claude "anota na nota Ideias que…" ou use
  `/claude-sentinel:nota`: ele acrescenta no fim (cria a nota se não existir), lê, lista e busca, mas nunca apaga.

**Escriba em qualquer app (⌃⌥T):** selecione um texto em qualquer lugar e aperte **⌃⌥T** (Control + Option + T).
Se o texto estiver em inglês, vem em português; em português (ou outro idioma), vem em inglês. A tradução vai para
a área de transferência (é só ⌘V) e para o histórico do Escriba; a pílula avisa enquanto traduz e quando copiou.
Sem permissão de Acessibilidade, copie o texto antes (⌘C, depois ⌃⌥T). Para a ilha copiar a seleção sozinha,
clique com o botão direito na ilha › **Escriba (⌃⌥T): copiar a seleção sozinho…** e permita o Claude Sentinel em
Ajustes do Sistema › Privacidade e Segurança › Acessibilidade. Para não permitir
de novo a cada atualização, veja *Permissões que ficam*.

Tudo fica no seu Mac, em `~/.claude-sentinel/`; só o `gh` consulta o GitHub, e o Escriba manda o texto ao Claude.

Nos campos da ilha valem ⌘C, ⌘V, ⌘X, ⌘A e ⌘Z.

O **ⓘ** no canto esquerdo da barra de abas abre o **Sobre**: versão instalada, autor, link do código e
**Atualizar**. A ilha consulta a versão publicada no GitHub; havendo uma nova, o botão baixa o código
(`git pull` na pasta de onde o app foi compilado, ou um clone em `~/.claude-sentinel/fonte` se ela não for um
repositório Git), recompila (cerca de 1 min, precisa das ferramentas Swift), troca o app, atualiza o plugin pelo
`claude` e reabre a ilha. O passo a passo está em `macos/atualizar.sh`.

## Temas

O clique direito na ilha tem **Tema**, para trocar o cenário e os personagens. O repositório traz o tema
**Cavaleiro**. Dá para criar outros com folhas de sprites próprias:

Os prompts prontos para gerar um tema numa IA de imagem estão em [docs/CRIAR-TEMA.md](docs/CRIAR-TEMA.md).

1. Gere as folhas no mesmo padrão das do cavaleiro (`arte/imagens-originais/`): 4 quadros numa linha, alinhados pelos
   pés, virados para a direita (o inimigo para a esquerda), fundo magenta liso (`#FF00FF`). O fundo do cenário pode
   ser mais largo; as laterais são cortadas.
2. Coloque as imagens em `arte/temas-locais/<tema>/` e registre o tema em `TEMAS` no `arte/processar.py` (nome de cada
   folha) e no `arte/src/sentinela.js` (escalas, posições, textos e efeitos do cenário). Um tema pode ter dois ataques
   que se alternam, como corte e tiro.
3. Rode `processar.py`, `build.py` e `empacotar.sh`.

`arte/temas-locais/` fica fora do Git: os temas dali entram só no app que você compila (`macos/Recursos/ilha-local.html`).
Use essa pasta para artes que não podem ser publicadas.

## Instalar pelo Claude Code

Este repositório é um plugin e um marketplace do Claude Code. Dentro do Claude Code:

```
/plugin marketplace add emiliotubino/claude-sentinel
```

```
/plugin install claude-sentinel@claude-sentinel
```

Depois:

- `/claude-sentinel:instalar` compila o app e o coloca na pasta Aplicativos.
- `/claude-sentinel:testar` faz o cavaleiro passar por cada estado.

## Instalar à mão

```bash
macos/empacotar.sh
```

```bash
open "macos/build/Claude Sentinel.app"
```

### Permissões que ficam

O macOS liga cada permissão (Calendário, Acessibilidade) à assinatura do app. Sem certificado, cada compilação
parece outro app e ele pergunta tudo de novo. Para evitar, crie uma vez um certificado só seu e compile de novo:

```bash
macos/certificado.sh
```

Ele fica nas suas Chaves como **Claude Sentinel Local**, vale só neste Mac e não é marcado como confiável para nada.
Na primeira assinatura o macOS pode pedir a senha do Mac: escolha **Sempre Permitir**. Depois da troca, permita o
Calendário e a Acessibilidade mais uma vez. Para desfazer, apague o certificado no app Acesso às Chaves.

Para usar todo dia, mova o `Claude Sentinel.app` para a pasta Aplicativos e ligue **Abrir ao iniciar o Mac** no
clique direito. O app não é assinado por uma conta de desenvolvedor Apple: em outro Mac, abra com clique direito ›
Abrir na primeira vez.

Sem o plugin, a ilha não sabe de nada: são os **hooks** do plugin que contam o estado de cada sessão.

## Como a ilha sabe o estado

Os hooks do plugin (`hooks/hooks.json` e `scripts/avisar.py`) gravam um arquivo por sessão em
`~/.claude-sentinel/sessoes/`, e o app lê essa pasta a cada 2 segundos. Nada sai do computador.

O arquivo tem só o id da sessão, o nome da pasta, o estado (trabalhando, esperando, parado) e o motivo da espera
(o nome da ferramenta), mais os ids dos subagentes ativos. Nunca o texto das mensagens, comandos ou arquivos.
Para desligar, defina `CLAUDE_SENTINEL_OFF=1`.

Subagentes contam como batalha: enquanto algum trabalha (inclusive em segundo plano, depois que o turno principal
acabou), a sessão segue trabalhando; ela só fica parada quando o último termina. Um subagente sem sinal por 20 min
é dado como encerrado.

## Pastas

- `.claude-plugin/`: o manifesto do plugin e o do marketplace.
- `skills/instalar`, `skills/testar`: os comandos `/claude-sentinel:instalar` e `/claude-sentinel:testar`.
- `hooks/`, `scripts/`: os hooks que gravam o estado das sessões.
- `macos/`: o app da ilha (Swift). A página `Recursos/ilha.html` é gerada.
- `arte/`: o código da animação (`src/`), as folhas de sprites geradas por IA (`imagens-originais/`) e os scripts.

## Alterar imagens ou código

```bash
python3 -I arte/processar.py
```

```bash
python3 -I arte/build.py
```

```bash
macos/empacotar.sh
```

`processar.py` recorta os quadros, remove o fundo magenta e comprime as imagens em `arte/assets/` (usa só o Python
padrão e o `sips` do macOS); só é preciso quando as imagens mudam. `build.py` junta `arte/src/` com as imagens e gera
`macos/Recursos/ilha.html`. Ajustes rápidos (volume, sons, tempo da vitória) ficam no topo de `arte/src/sentinela.js`.

Para conferir o plugin: `claude plugin validate .`

## Créditos

- Imagens geradas por IA a partir de prompts deste projeto.
- A arte é a mesma do [phonebox-claude-sentinel](https://github.com/emiliotubino/phonebox-claude-sentinel).
- Licença: veja [LICENSE](LICENSE).
