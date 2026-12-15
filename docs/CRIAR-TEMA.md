# Criar um tema novo (prompts para IA de imagem)

Um tema é um cenário + um herói + um inimigo, desenhados em pixel art. Este guia tem os prompts que usamos para
gerar o **Cavaleiro** e o tema de ficção científica, em forma de modelo: troque os campos `{ENTRE CHAVES}` pela sua
ideia e cole numa IA de imagem (ChatGPT, Gemini, Midjourney…).

> Atalho: peça ao Claude Code *"use o docs/CRIAR-TEMA.md e gere os prompts de um tema de {sua ideia}"*. Ele
> preenche os campos e devolve os 9 prompts prontos para colar.

## O que você precisa gerar

| Arquivo | Nome na cena | Quando aparece |
|---|---|---|
| `referencia.png` | — | Só para guiar a IA (não vai para o app) |
| `fundo.png` | `fundo` | Sempre, atrás de tudo |
| `heroi-golpe.png` | `luta` | Trabalhando: o ataque principal |
| `heroi-ataque2.png` *(opcional)* | `tiro` | Trabalhando: um 2º ataque, que alterna com o 1º |
| `heroi-acena.png` | `acena` | Esperando você (permissão, pergunta, plano) |
| `heroi-vitoria.png` | `triunfo` | Terminou |
| `heroi-descanso1.png` | `afia` | Nada acontecendo (1ª ação de descanso) |
| `heroi-descanso2.png` | `escudo` | Nada acontecendo (2ª ação de descanso) |
| `inimigo-anda.png` | `orcAnda` | Trabalhando: o inimigo chega |
| `inimigo-cai.png` | `orcCai` | Trabalhando: o inimigo é derrotado |

## Regras que valem para todas as folhas

O recorte automático (`arte/processar.py`) só funciona se a imagem seguir estas regras. Elas já estão nos prompts:

- **4 quadros numa linha só**, igualmente espaçados, **alinhados pelos pés** na mesma linha de base, corpo inteiro;
- herói **virado para a direita**, inimigo **virado para a esquerda**;
- **fundo magenta liso (`#FF00FF`)**, sem cenário, sem chão, sem sombra, sem texto, sem grade;
- mesmo tamanho de pixel e contorno escuro em todas as folhas (anexe sempre as referências);
- evite magenta e rosa forte no personagem (somem junto com o fundo).

## Passo a passo

1. Gere a **referência** (prompt 0) até gostar do estilo. Ela define o visual de tudo.
2. Gere o **fundo** (prompt 1) anexando a referência.
3. Gere cada **folha** (prompts 2 a 9) anexando **a referência e o fundo**. Uma imagem por prompt.
4. Salve com os nomes da tabela em `arte/temas-locais/<tema>/` e siga [Colocar no app](#colocar-no-app).

## Campos para preencher

| Campo | Exemplo (Cavaleiro) | Exemplo (ficção científica) |
|---|---|---|
| `{HEROI}` | crusader knight (brown hair, white tabard with red cross, chainmail, steel armor, white cape with red lining) | armored space soldier (bulky dark-blue power armor with gold trim, huge rounded shoulder pads with a plain white sword-over-shield emblem, red eye lenses, white loincloth tabard) |
| `{ARMA}` | a longsword | a chainsword |
| `{GOLPE}` | slashing forward with a glowing white-yellow slash arc | slashing forward with a glowing orange slash arc and sparks |
| `{ATAQUE2}` | — | holding a large boxy rifle with both hands: 1) aiming, 2) firing with a bright muzzle flash, 3) recoil with smoke, 4) back to aiming with a wisp of smoke |
| `{DESCANSO1}` | kneeling on one knee, sharpening the sword across his knee with a whetstone; tiny orange sparks | kneeling on one knee, cleaning his rifle across his knee with a cloth; a small shine on the metal |
| `{DESCANSO2}` | holding a heater shield (red cross on white) and polishing it with a cloth in circles | lifting off his helmet to reveal a young man with short brown hair, then holding it under his arm, relaxed |
| `{INIMIGO}` | green orc warrior with a big axe (tusks, leather armor, spiked shoulder pad, fur loincloth) | big hunched green ork (huge underbite with tusks, scrap-metal armor, red spiked shoulder pad, crude cleaver axe) |
| `{CENARIO}` | crumbling stone ruins with a lit wall torch on the left, a castle on a hill with white banners, blue mountains at dusk, an orc camp with a tent and wooden stakes on the right | gothic sci-fi citadel at dusk: cathedral ruins with candles on the left, a giant statue, flying gunships, a heavy cannon emplacement on the right |
| `{ESTILO}` | 16-bit 2D side-scrolling game pixel art | 16-bit 2D side-scrolling game pixel art |

## Prompts

### 0. `referencia.png`
```text
A wide {ESTILO} battle scene: the {HEROI} with {ARMA} fighting the {INIMIGO}. Setting: {CENARIO}. Grass platform over a
rocky cliff as the ground, characters standing on it, side view. Rich detailed pixel art, dark outlines, vibrant
palette, wide 21:9 format.
```

### 1. `fundo.png`
```text
Using the attached image as the style and scene reference: create the exact same scene in {ESTILO}, same palette, same
pixel size, dark outlines — but with NO characters at all. Keep: {CENARIO}; the grass platform over a rocky cliff.
Leave the ground in the middle completely empty. Wide 21:9 format (about 1536×672).
```

### 2. `heroi-golpe.png`
```text
Using the attached images as reference, create a sprite sheet of the {HEROI} with {ARMA} in {ESTILO}, same palette,
same pixel size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all
aligned by the feet on the same baseline, full body, facing right: 1) battle stance holding the weapon ready,
2) raising the weapon back for a strike, 3) {GOLPE}, 4) follow-through after the strike. No scenery, no ground, no
shadow. Flat solid magenta background (#FF00FF) filling the whole image.
```

### 3. `heroi-ataque2.png` (opcional)
```text
Using the attached images as reference, create a sprite sheet of the {HEROI} in {ESTILO}, same palette, same pixel
size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all aligned by
the feet on the same baseline, full body, facing right, {ATAQUE2}. No scenery, no ground, no shadow. Flat solid magenta
background (#FF00FF) filling the whole image.
```

### 4. `heroi-acena.png`
```text
Using the attached images as reference, create a sprite sheet of the {HEROI} in {ESTILO}, same palette, same pixel
size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all aligned by
the feet on the same baseline, full body, turned toward the viewer, {ARMA} planted in the ground beside him with one
hand resting on it, the other hand raised high above his head waving: 1) hand to the left, 2) hand in the center,
3) hand to the right, 4) hand in the center. Friendly expression. No scenery, no ground, no shadow. Flat solid magenta
background (#FF00FF) filling the whole image.
```

### 5. `heroi-vitoria.png`
```text
Using the attached images as reference, create a sprite sheet of the {HEROI} with {ARMA} in {ESTILO}, same palette,
same pixel size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all
aligned by the feet on the same baseline, full body, facing right, victory pose: raising the weapon straight up to the
sky in triumph, a small sparkle traveling along it, slightly different in each frame. No scenery, no ground, no
shadow. Flat solid magenta background (#FF00FF) filling the whole image.
```

### 6. `heroi-descanso1.png`
```text
Using the attached images as reference, create a sprite sheet of the {HEROI} in {ESTILO}, same palette, same pixel
size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all aligned on
the same baseline, full body, facing right, {DESCANSO1}; the motion slightly different in each frame. No scenery, no
ground, no shadow. Flat solid magenta background (#FF00FF) filling the whole image.
```

### 7. `heroi-descanso2.png`
```text
Using the attached images as reference, create a sprite sheet of the {HEROI} in {ESTILO}, same palette, same pixel
size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all aligned by
the feet on the same baseline, full body, facing right, {DESCANSO2}; the motion slightly different in each frame. No
scenery, no ground, no shadow. Flat solid magenta background (#FF00FF) filling the whole image.
```

### 8. `inimigo-anda.png`
```text
Using the attached images as reference, create a sprite sheet of the {INIMIGO} in {ESTILO}, same palette, same pixel
size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all aligned by
the feet on the same baseline, full body, facing left, a menacing walk cycle with the weapon raised: 1) left foot
forward, 2) passing, 3) right foot forward, 4) passing. No scenery, no ground, no shadow. Flat solid magenta
background (#FF00FF) filling the whole image.
```

### 9. `inimigo-cai.png`
```text
Using the attached images as reference, create a sprite sheet of the {INIMIGO} in {ESTILO}, same palette, same pixel
size, dark outlines, same scale as in the scene. 4 frames side by side in a single row, evenly spaced, all aligned by
the feet on the same baseline, full body, facing left, being defeated: 1) hit and staggering back, 2) falling
backwards, dropping the weapon, 3) hitting the ground, 4) lying flat on the ground, defeated. No scenery, no ground,
no shadow. Flat solid magenta background (#FF00FF) filling the whole image.
```

## Dicas

- Se a IA desenhar 3 ou 5 quadros, peça de novo: o recorte precisa de **exatamente 4**.
- Se o fundo vier com degradê ou textura, peça *"perfectly flat solid #FF00FF, no gradient, no texture"*.
- Personagens de tamanhos diferentes entre folhas são normais: a escala de cada folha se ajusta no tema.
- Não use personagens, logotipos ou símbolos de marcas de terceiros se for publicar o tema.

## Colocar no app

1. Salve as imagens em `arte/temas-locais/<tema>/` (essa pasta fica fora do Git).
2. Em `arte/processar.py`, acrescente o tema em `TEMAS`:
   ```python
   'meutema': {
       'local': True, 'fundo': 'fundo.png',
       'folhas': {
           'luta': 'heroi-golpe.png', 'tiro': 'heroi-ataque2.png', 'acena': 'heroi-acena.png',
           'triunfo': 'heroi-vitoria.png', 'afia': 'heroi-descanso1.png', 'escudo': 'heroi-descanso2.png',
           'orcAnda': 'inimigo-anda.png', 'orcCai': 'inimigo-cai.png',
       },
   },
   ```
   (sem o 2º ataque, apague a linha `'tiro'`).
3. Em `arte/src/sentinela.js`, acrescente o tema em `TEMAS` copiando o `warhammer` e ajustando: `nome`, `ataques`
   (`['luta']` ou `['luta', 'tiro']`), `SCALE` (tamanho de cada folha), `GROUND` (altura do chão no fundo), `textos`
   e `cenario(t)` (brilhos e partículas do cenário).
4. Rode:
   ```bash
   python3 -I arte/processar.py meutema
   ```
   ```bash
   python3 -I arte/build.py && macos/empacotar.sh
   ```
5. Abra o app e escolha o tema no clique direito › **Tema**. Para acertar escalas e posições, abra
   `macos/Recursos/ilha-local.html?tema=meutema&demo=busy` num navegador (com um servidor local) e use no console
   `cavaleiroTeste('plano')`, `cavaleiroTeste('terminou')`, `cavaleiroTeste('idle')`.
