# 14 — Roadmap, Marcos e Critérios de Aceite

> **Referências "doc 15 §N" escritas antes de 2026-10-19** apontam para o doc 15 daquela época, que
> está inteiro em [15-historico.md](15-historico.md), com as mesmas seções. O doc 15 de hoje é a
> foto enxuta do M24.

Ordem de execução pensada para que **exista algo jogável cedo** e para que o risco técnico maior
(performance em celular fraco) seja atacado no começo, não no fim.

> **Regra de ouro:** ao fim de cada marco, testar em um celular real de baixo desempenho antes de
> seguir. Se o marco não bate a meta de FPS, otimizar antes de adicionar conteúdo.

---

**Próximo marco de código** — M36. Consulte a [ordem de estabilização](#estabilização-antes-do-m27)
e os critérios de aceite dos quatro marcos aprovados em dezembro.

## M0 — Esqueleto e renderizador (a fundação)
**Entregar:** um cubo texturizado girando na tela, com o loop de jogo e o debug overlay.

- [ ] Vite + TypeScript strict, target es2017, build com report de tamanho.
- [ ] Canvas em tela cheia, contexto WebGL2 com fallback WebGL1, detecção de tier.
- [ ] Loop fixo 20 Hz + render por rAF com interpolação.
- [ ] Gerador procedural de texturas + `TEXTURE_2D_ARRAY`.
- [ ] Overlay de debug com FPS e gráfico de frame time.

**Aceite:** 60 FPS em desktop, 60 em celular, bundle < 60 KB gzip.

---

## M1 — Mundo de voxels visível
**Entregar:** um terreno gerado que dá para olhar e voar por cima.

- [ ] Estrutura de chunk com paleta, sections e sentinela de section vazia.
- [ ] Ruído (Perlin/Simplex + FBM + domain warp) e geração de heightmap.
- [ ] Greedy meshing binário no worker.
- [ ] Frustum culling + pipeline de carregamento por prioridade.
- [ ] Câmera livre (voo) com mouse + teclado.
- [ ] Céu com gradiente e fog.

**Aceite:** render distance 8 a 60 FPS no desktop; **render distance 4 a 30 FPS no T0**;
sem hitch visível ao voar em linha reta por 2 minutos.

---

## M2 — Jogador e interação
**Entregar:** dá para andar, pular, quebrar e colocar blocos.

- [ ] Física do jogador com as constantes do doc 06 (sweep AABB, auto-step, atrito).
- [ ] Raycast DDA + contorno de seleção.
- [ ] Quebrar com tempo/estágios/partículas; colocar com rotação automática.
- [ ] Hotbar com 9 slots e seleção.
- [ ] Iluminação: skylight + block light com flood fill incremental, AO no meshing.
- [ ] Ciclo dia/noite.

**Aceite:** colocar uma tocha atualiza a luz em < 16 ms; a sensação de andar/pular bate com a
referência (testar pulando em blocos de 1 e 1.5 de altura).

---

## M3 — Mobile jogável (marco crítico — não pular)
**Entregar:** o jogo roda e é jogável **de verdade** num celular antigo.

- [ ] Controles de toque completos (joystick, câmera, quebrar/colocar, modo A e B).
- [ ] Layout de HUD responsivo com safe areas, fullscreen + lock de orientação.
- [ ] Presets automáticos por tier + escala dinâmica de resolução.
- [ ] PWA instalável, service worker, funciona offline.

**Aceite:** 30 FPS estáveis com render distance 4 em um aparelho de 2016–2018, jogando por
10 minutos sem crash e sem crescimento de memória (checar no perfil de heap).

---

## M4 — Sobrevivência
**Entregar:** o loop de jogo completo.

- [ ] Inventário 46 slots com **todas** as interações de slot do doc 08 §3.5.
- [ ] Crafting 2×2 e 3×3, matcher shaped/shapeless com espelhamento, livro de receitas.
- [ ] Fornalha, baú, baú duplo (tile entities + persistência).
- [ ] Ferramentas com tier, durabilidade e velocidade de quebra correta.
- [ ] Vida, fome, saturação, exaustão, dano, morte, respawn.
- [ ] Item entities (drop, merge, coleta, despawn).
- [ ] Água e lava com espalhamento.
- [ ] Salvar/carregar em IndexedDB, tela de seleção e criação de mundos.

**Aceite:** é possível começar do zero, cortar madeira, craftar picareta de pedra, minerar ferro,
fazer fornalha, cozinhar comida e dormir — sem bugs bloqueantes.

---

## M5 — Vida no mundo
- [ ] Mobs passivos e hostis com modelos, animação procedural e IA por goals.
- [ ] Spawn/despawn com caps por tier; pathfinding com orçamento.
- [ ] Combate: dano, knockback, cooldown de ataque, invulnerabilidade.
- [ ] Cama (definir spawn, pular a noite), armadura.
- [ ] Sons procedurais completos.
- [ ] Biomas (10) com blend e tint; cavernas e minérios balanceados.

**Aceite:** a primeira noite é assustadora e justa; 20 mobs não derrubam o FPS abaixo de 28 no T0.

---

## M6 — Profundidade
- [ ] Agricultura (trigo, cenoura, batata), reprodução de animais.
- [ ] XP, encantamento simplificado (mesa + níveis + 8 encantamentos).
- [ ] Estruturas: dungeon, aldeia, ravina, mina.
- [ ] Clima (chuva, tempestade), fases da lua.
- [ ] Barco, arco e flecha, escudo.
- [ ] Placas, quadros, cercas, portões, alçapões, escadas/lajes de todos os materiais.
- [ ] Conquistas/avanços com toasts.

---

## M7 — Extras
- [ ] Redstone básico (dust, tocha, botão, alavanca, placa de pressão, porta, pistão, repetidor).
- [ ] Nether (dimensão, portal, netherrack, ghast/zombified piglin).
- [ ] Trilhos e carrinho de mina.
- [ ] Multijogador P2P (doc 12).
- [ ] Import/export de mundos.
- [ ] Suporte a resource pack customizado.

---

## M8 — Presença dos objetos

> Acrescentado em 2026-09-16, a pedido do usuário: *"gostaria que você fizesse uma revisão
> completa no código (…) as texturas chapadas das ferramentas, a tocha que não parece uma tocha,
> a cama e a porta que são blocos únicos"*. É um marco de **acabamento**, não de conteúdo: nada
> aqui acrescenta mecânica, tudo aqui faz o que já existe parecer o que é.

A causa-raiz dos três sintomas era a mesma e estava no formato de vértice: a posição era
guardada em **meios-blocos**, então toda caixa mais fina que 0,5 colapsava no arredondamento.
Poste de cerca, grade, porta, botão, alavanca, placa de pressão e o levantamento do trilho eram
planos de espessura zero — não faltava textura, faltava **volume representável**.

- [x] Posição do vértice em **1/16 de bloco** (9 bits por eixo), sem sair dos 8 bytes.
- [x] Textura **por face** nas formas de caixa (o topo da laje deixa de usar o desenho da lateral).
- [x] **Tocha** como poste de 2/16, com encaixe de chão e de parede, inclinada na parede, com
      fagulha saindo da brasa.
- [x] **Porta e cama** ocupando duas células, com as metades nascendo e morrendo juntas por
      qualquer causa (jogador, explosão, fogo, pistão).
- [x] **Item na mão extrudado**: frente, verso e uma borda por aresta da silhueta.
- [x] **Contorno do bloco mirado** do tamanho da forma, e não sempre um cubo.
- [x] Bloco que exige apoio cai quando o apoio some, **mesmo sem ser de redstone** (trilho comum,
      tocha).
- [x] **Vidro visível.** Ele era desenhado com alfa 0,28 no passe **recortado**, cujo shader
      descarta tudo abaixo de 0,5: nenhum pixel sobrevivia e uma janela colocada não deixava rastro
      na tela. Virou moldura opaca com reflexo em diagonal e miolo vazado — vê-se através e vê-se
      que existe.
- [x] **Escada de mão** com dois montantes e três degraus, e **que escala**: ela era decoração, o
      jogador atravessava como se fosse ar.
- [x] **Baú** com corpo, tampa e tranca, menor que o bloco.
- [x] **Fornalha acesa**: dois ids como a lâmpada de redstone, com emissão 13 e a boca em brasa.
- [x] Porta nas outras madeiras (bétula e pinheiro), com receita por material — a genérica de
      `#planks` dava porta de carvalho com tábua de bétula.
- [x] **Sprite do inventário segue a forma do bloco.** Ele desenhava sempre um cubo: cerca, laje,
      placa, alçapão, escada e portão são todos de tábua e viravam **o mesmo desenho**. Agora a
      silhueta sai de `boxesFor`, a mesma lista que o mundo desenha; planta e trilho aparecem como
      o próprio ladrilho, de frente.
- [x] **Texturas emprestadas.** Abóbora e melancia eram literalmente `block/oak_planks`; muda,
      samambaia, cana e arbusto seco dividiam a grama alta; acácia usava carvalho. Cada uma tem a
      sua.
- [x] **Fornalha com cara de fornalha** (boca, grelha e moldura) e **baú que não se confunde com a
      bancada** — a separação é de valor, não de detalhe.
- [x] **Placa com texto escrito pelo jogador.** Fonte 5×7 em `data/font.ts` (acento é composição,
      não glifo), folha de 128×128 gerada por código, texto guardado por posição e desenhado num
      passe próprio — um quad por glifo, como os mobs. Não entra no mesh do chunk porque é
      **por instância**: duas placas do mesmo bloco escrevem coisas diferentes.
- [x] **Quadro com arte gerada por código.** Quatro telas escritas com o operador `pattern` —
      paisagem, girassol, caveira e montanha à noite — escolhidas pela **posição** do bloco, nos
      bits 2–3 do estado. Era um desenho só, e uma parede de quadros repetia a mesma imagem.
- [x] **Cama nas outras cores**, e as lãs que faltavam: oito cores saindo de `data/dyes.ts`, com
      corante, lã, cama e receitas derivados dela. A cama colorida não custou **uma linha** de
      lógica: dormir e morrer em duas metades saem de `shape: 'bed'` e de `multi`.
      Oito e não dezesseis por orçamento de atlas — cada cor custa quatro camadas e o teto é 256.
- [x] **Tampa do baú que abre de verdade.** ~~Exige rotação, e a geometria do jogo é de caixas
      alinhadas aos eixos (doc 04 §3); precisa de um segundo formato de vértice para existir.~~
      **Não precisava.** O mesher já escreve quad de quatro cantos arbitrários (`addPolyQuad`) —
      é assim que a tocha de parede fica torta e que a rampa de trilho existe. O formato de vértice
      guarda **posição**, não transformação: a tampa girada é a mesma caixa com os oito cantos
      rodados na CPU, na hora de meshar. Abrir é um bit no estado do bloco e um remesh de uma
      section; a animação quadro a quadro é que custaria caro, e por isso o ângulo é binário.

**Critério de aceite:** num aparelho, olhar de perto uma tocha de parede, uma cerca isolada, uma
porta fechada, uma janela de vidro e uma picareta na mão, e não conseguir apontar nenhuma peça
"chapada" nem invisível. Descer um poço de escada sem cair. Ler uma placa escrita. Orçamento de
meshing intocado: uma section com um piso de 256 tochas continua abaixo de 2 ms. **Falta só a
parte do aparelho** — o resto está entregue e medido (doc 15 §2 e §3).

---

## M9 — Gente no mundo ✅

> Proposta de 2026-09-16. Depende do M8 só no espírito: primeiro as coisas parecem coisas,
> depois o mundo fica habitado.

- [x] **Aldeão** com profissão, rotina de dia e noite (trabalha, dorme na cama, entra em casa ao
      anoitecer) e troca por esmeralda — a tabela de trocas é dado, como tudo o mais.
      *(2026-09-23: quatro ofícios em `data/villagers.ts`; rotina em `entity/ai/villagegoals.ts`.)*
- [x] **Aldeia de verdade**: várias casas ligadas por caminho, poço no meio, cercado de plantação,
      e sino. Hoje a aldeia é um punhado de casas soltas.
      *(2026-09-23: `world/gen/village.ts`; o sino fica pendurado no poço.)*
- [x] **Golem de ferro** que nasce na aldeia e defende quem mora lá. *(Um por aldeia, com o poço;
      não se constrói golem nem nasce um novo com o tempo.)*
- [x] **Reputação**: bater em aldeão fecha as trocas por um tempo. *(Um dia de jogo, por aldeia,
      gravado na meta do mundo; o golem da aldeia se vira contra o jogador.)*
- [x] Sons de aldeia (bigorna ao longe, porta, sino) no mesmo sintetizador de sempre.

**Critério de aceite:** chegar numa aldeia ao entardecer e ver os aldeões entrarem em casa
sozinhos; trocar dois itens sem abrir nenhum menu que não exista hoje. 20 aldeões no tick sem
passar de 1 ms (o orçamento atual de 20 mobs é 0,20 ms). *(2026-09-23: 47 de 47 aldeões deitados
na própria cama em 11 aldeias; a troca é uma tela do sistema de contêineres — ver doc 15 §3 —;
20 aldeões em 0,08 ms por tick.)*

---

## M10 — Saber onde se está ✅

> Proposta de 2026-09-16. O jogo tem 10 biomas, duas dimensões e mundo infinito, e **nenhuma
> forma de se localizar** além de olhar em volta. Feito em 2026-09-23 (doc 15 §3).

- [x] **Bússola** e **relógio** como itens, desenhados com a agulha girando de verdade.
- [x] **Mapa** que preenche conforme o jogador anda, guardado no save como uma imagem pequena por
      região (o `.clw` já tem miniatura — é a mesma máquina).
- [x] **Marcador** de ponto de interesse, colocado pelo jogador, visível na borda da tela.
- [x] **Tela de estatísticas**: blocos minerados, distância andada, mortes, tempo de jogo. Os
      números já passam todos por `game/achievements.ts`.
- [x] **Modo espectador** no criativo: atravessar parede e voar sem colisão, que é a ferramenta de
      quem constrói grande.
- [x] **Itens no chão vão para o save** (acrescentado a pedido em 2026-09-23): o inventário da
      morte sobrevive a sair do mundo.

**Critério de aceite:** sair da base, andar 500 blocos, e voltar usando só o mapa e o marcador.
O mapa não pode custar mais que 1 ms por segundo de jogo nem crescer o save de forma ilimitada.
**Medido** (`tests/journal.test.ts`, terreno da seed 2): o caminho inteiro no mapa, a volta lendo
só o marcador, **0,27 ms por segundo de jogo**, 16 regiões e ~135 KB comprimidos; teto de 64
regiões (2 MB sem compressão).

---

## Avaliação de 2026-09-22 — M11 a M17

> Acrescentado em 2026-09-22, a pedido do usuário: *"Faça uma avaliação completa no projeto, para
> entender o que falta implementar, se possui melhorias claras de performance, funcionalidades
> faltantes (…) e adicionar como novos marcos. Quero esse jogo o melhor possível"*.
>
> Tudo o que aparece abaixo como **falta** foi conferido no código (`grep`, leitura do módulo),
> não suposto. O arquivo e a linha estão ao lado de cada item para quem for implementar conferir
> de novo antes de começar — o código anda, e a linha pode ter mudado.

**O achado que muda a leitura do projeto:** o doc 15 e o README diziam que *"nenhum documento
normativo tem pendência de funcionalidade"*. **Não é verdade.** Os docs 03, 04, 05, 07 e 08 pedem
coisas que não existem — algumas pequenas (a areia não cai), algumas estruturais (não há sistema de
efeitos). Elas viraram o **M11**, que é o primeiro da fila por ser dívida, e não desejo.

**O que a avaliação não achou:** problema de orçamento. O T0 real rodou a 60 FPS com 2,7 ms de
render num orçamento de 33,3; o bundle está em 60% do teto; o save, a luz incremental e o meshing
estão bem desenhados. A performance que falta é de **carregamento** (o mundo nasce mais devagar do
que o jogador anda, doc 15 §3 M3) e de **alcance visual**, não de quadro — por isso o M12 é sobre
o pipeline, e não sobre o shader.

### Ordem recomendada

```
M11 dívida normativa ──► M13 casa em ordem ──► M12 carregamento ──► M9 gente ──► M10 localização
                              │                                          │
                              └── folga de atlas ──► M14 água ──► M15 oficina ──► M16 fim da jornada
M17 alcance (idioma e primeira hora) pode andar em paralelo com qualquer um.
```

O M13 vem **antes** do conteúdo novo porque dois itens dele destravam os outros: o uso de item como
dado (sem ele, o balde do M11 é o 12º `try*` em sequência na `Session`) e a folga de atlas (sem
ela, o M14 e o M16 não cabem nas 44 camadas que sobram).

---

## M11 — O que os documentos já pediam ✅

> Dívida normativa. Nada aqui é ideia nova: cada item está escrito num doc de 00 a 14 e não existia
> no código. **Fechado em 2026-09-22**, no mesmo dia da avaliação — detalhe no doc 15 §3.

- [x] **Areia, areia vermelha e cascalho caem** (doc 03 §9, doc 04 §2.1). `world/falling.ts`: a
      flag `gravity` ganhou leitor. Entidade num pool, desenhada no próprio passe de terreno
      (`render/fallingblocks.ts`); para no primeiro sólido, atravessa água, e a que cai numa tocha
      vira item.
- [x] **Lava corrente + água = pedregulho** (doc 03 §9). E o encontro dos dois fluidos passou a
      existir dos dois lados: a água, que anda seis vezes mais rápido, **apagava** a lava por onde
      passava. Os ids crus de `world/fluids.ts` saíram. O módulo não tinha teste nenhum; agora tem.
- [x] **Balde que funciona**: água, lava e leite, pela tabela de uso de item (M13, abaixo). Lava
      queima 20 000 ticks e devolve o balde; o bolo devolve os três baldes na grade.
- [x] **Tesoura**: item, receita, tosquia (1–3 lãs da cor) e folha colhida inteira.
- [x] **Ovelha colorida**: 85% branca, o resto nas outras sete cores; corante tinge; a lã volta
      pastando. A cor é o `variant` da `MobStore`, que já dizia "cor da ovelha" e ninguém escrevia.
- [x] **Muda por espécie** — e, achado no caminho, **nenhuma planta crescia**: a muda não virava
      árvore, cana e cacto não subiam, a grama não se espalhava e flor boiava sem chão (doc 03 §9
      inteiro). `data/plants.ts` + `world/growth.ts`; a forma da árvore saiu para `world/trees.ts`
      para a geração e a muda usarem a mesma receita, **sem mudar um sorteio**.
- [x] **Efeitos de status** como tabela (`data/effects.ts`, `game/effects.ts`): Fome,
      Regeneração, Absorção e Veneno, com HUD (`ui/effectsbar.ts`) e save.
- [x] **Comidas do doc 05 §4**: maçã dourada, ensopado (com os cogumelos, em caverna e pântano),
      biscoito e bolo de 7 fatias comido no bloco.
- [x] **Bloco de carvão e pedra lisa** — e, achado no caminho, **nenhum bloco queimava**: tábua,
      tronco e muda, os três do doc 05 §5, ganharam `fuel`.
- [x] **Galinha põe ovo**, ovo e bola de neve são arremessáveis, um ovo em oito choca.
- [x] **Enderman pega e põe** terra, areia, planta e abóbora — nunca pedra nem construção.
- [x] **Poço do deserto, cabana de bruxa e naufrágio**, no fim da tabela para não mudar o sal das
      estruturas antigas.
- [x] **Smoke test de navegador** (`npm run smoke`): carrega, cria mundo, anda 10 s, quebra,
      salva, recarrega e confere. **7 passos verdes** em Chrome headless.

**Achado pelo smoke test, corrigido no marco:** o jogador nascia **sempre** na coluna (0, 0), e
metade das seeds põe mar ali. O worker agora procura terra firme em anéis
(`world/gen/spawnsearch.ts`), e o ponto fica no meta do mundo.

**Critério de aceite:** ✅ cumprido por teste — torre de areia desaba (`tests/falling.test.ts`),
gerador de pedregulho funciona (`tests/fluids.test.ts`), bétula replantada dá bétula
(`tests/plants.test.ts`), smoke test verde. **Falta o olho num aparelho** (doc 15 §6).

---

## M12 — O mundo chega antes do jogador ✅

> Performance de **carregamento e alcance**. O custo de quadro já está folgado em todos os tiers;
> o que o jogador sente é o mundo aparecendo atrasado ao voar e a distância de render baixa no
> celular fraco.

- [x] **Culling por conectividade de sections.** *(2026-09-23: `render/sectioncull.ts`; a busca não poda pelo frustum e visita cada section uma vez — motivos no módulo.)* O PROMPT.md §4.2 o chama de *"fortemente
      recomendado (corta 60–80% do trabalho em cavernas)"* e **não foi feito**: `buildDrawLists`
      (`render/chunkrenderer.ts:150`) só faz frustum, e `grep -i occlusion src` só acha o AO do
      mesher. O worker já varre a section inteira ao meshar; é ali que se calcula, por flood fill
      do ar, quais das 6 faces se enxergam (15 bits por section). No render, BFS a partir da
      section da câmera, atravessando só faces conectadas e só para longe dela.
- [x] **Culling por direção de face.** *(2026-09-23: opaco e recortado; o translúcido fica de fora.)* O mesh opaco de uma section sai misturado; agrupando os
      índices em 6 faixas (uma por normal, o `face:3` já está no vértice), a section fora do plano
      da câmera desenha só as faixas voltadas para ela. Em terreno aberto, metade das faces laterais
      e todas as de baixo nunca são vistas — o ganho é em vértice, que é o que a GPU móvel paga.
- [x] **A cópia da vizinhança sai da thread principal.** *(2026-09-23, com desvio: sem espelho no worker — seriam N cópias do mundo; vão as sections cruas, um pedido por coluna, e o worker monta a vizinhança. Ver doc 15 §3.)* Cada job de malha copia 18³ blocos e luz
      no main thread, ~0,26 ms por section (`world/pipeline.ts:87`), e é esse orçamento que decide
      quantas sections saem por quadro. Com um espelho das colunas **dentro** do worker (ele gerou a
      coluna; só precisa receber os `setBlock` depois), o despacho vira uma mensagem de coordenada.
      `SharedArrayBuffer` não é opção: o GitHub Pages não serve COOP/COEP.
- [x] **Luz que atravessa a borda do chunk na geração.** *(2026-09-23: `Lighting.stitchColumn`.)* Hoje ela para na borda —
      `world/gen/terrain.ts:514`, *"essa é a aproximação aceita"* —, o que deixa uma aresta reta de
      sombra onde um barranco, uma boca de caverna ou um lago de lava cruzam a fronteira. Quando o
      vizinho chega, semear o flood fill de `world/lighting.ts` com as bordas das duas colunas.
- [ ] **Rever o preset de T0 com o que sobrar.** *(não feito: sem T0 na mão.)* Render de 2,7 ms em 33,3 é folga para RD 5 ou 6;
      o que segurou o RD 4 foi a geração. Precisa de um T0 na mão — o J7 Metal não está mais com o
      usuário (doc 15 §5) — ou fica como está.

**Critério de aceite:** `tests/dimensionrace.test.ts` (colunas em 40 ciclos, RD 8) **pelo menos
1,5×** o valor atual de 86 *(2026-09-23: deu 101, 1,17× — o teste, sem relógio e com 4 vagas meio a
meio, mede a divisão de vagas e não o custo do despacho; com o orçamento de 60 FPS o mundo de RD 16
ficou pronto em 2,2× menos quadros. Doc 15 §3)*; numa caverna a Y=20 com RD 8, **metade ou menos** das sections do
frustum vão para a lista de desenho; nenhuma aresta de luz visível na fronteira de chunk num teste
com lava encostada na borda. Orçamentos do `tests/perf.test.ts` intocados.

---

## M13 — Casa em ordem ✅

> Manutenção que **destrava** conteúdo. Nenhum item aqui aparece para o jogador; todos mudam quanto
> custa o próximo item que aparece. **Fechado em 2026-09-22.**

- [x] **Uso de item como dado.** `game/itemuse.ts` (as ações) e `game/itemuser.ts` (a espera entre
      cliques e a contagem de segurar). Cada item tem uma lista de usos em ordem de tentativa
      (`ItemDef.uses`), derivada da tabela: a cenoura é `['plant', 'eat']`. Os onze `try*` da
      `Session` migraram; o que ficou nela é o que é do **bloco** (`game/blockuse.ts`) ou do veículo.
- [x] **Dividir os módulos gigantes.** `session.ts` 2042 → **697** linhas, `main.ts` 1411 →
      **682**. Saíram `vehicles`, `tiles`, `workbench`, `playercombat`, `blockuse`, `worldsystems`,
      `sessionwiring`, `itemuser`, `entity/spawnerblocks`, `render/scenefeed`, `render/ambience`,
      `input/playeractions`, `ui/hudfeed`, `ui/gameflow`, `ui/gamescreens`, `game/playfield`,
      `audio/audiostart`, `core/lifecycle` e outros utilitários. `ui/containers/screen.ts` caiu de
      1117 para 890 (CSS e clique de contêiner saíram).
- [x] **Folga de atlas.** Tint de 2 para 6 bits no vértice (2 bits do `texLayer`, que tinha 10 para
      256 camadas, e 2 livres da palavra 0), tabela de cores num uniform (`data/tints.ts`). Lã e cama
      viraram um desenho cinza cada; na cama, madeira e travesseiro têm alfa 0,75 e o passe recortado
      não os tinge. **Dezesseis cores** agora, e o atlas caiu de 222 para **194 camadas**.

**Critério de aceite:** ✅ `session.ts` e `main.ts` abaixo de 700, suíte inteira sem mudar de
expectativa de comportamento (só testes que liam o código-fonte ou o formato de bits mudaram);
o balde, a tesoura e o ovo entraram sem tocar na cadeia da `Session`; 16 cores com 4 camadas, contra
32 das 8 antigas. Smoke test verde.

---

## M14 — Água e paisagem ✅

> O mundo é bonito de cima e igual de dentro. Mergulhar não muda nada na tela, e não há rio.
> **Fechado em 2026-09-24** — detalhe no doc 15 §3.

- [x] **Ver de dentro da água e da lava.** `render/medium.ts`: névoa azul curta e escura com a luz,
      laranja quase opaca na lava, lidas do bloco do olho no próprio quadro; um uniform a mais
      (`uMediumTint`) no terreno e nas entidades, sem passe novo.
- [x] **Rios.** Ruído de canal em `world/gen/heightfield.ts`, com vale de margem que alarga com o
      desnível e some no terreno alto; bioma de rio só por tint e decoração — zero camadas.
- [x] **Pesca**: vara, boia, bacalhau cru e assado, XP de 1 a 6, estatística e conquista
      (`game/fishing.ts`, `data/fishing.ts`).
- [x] **Afogado**: nasce no escuro em rio e mar e nada atrás do jogador em três dimensões.
- [x] **Lua com fases visível**, com os mares desenhados. Para ela aparecer, o céu foi corrigido:
      sol e lua estavam trocados desde o M1 (doc 15 §4).
- [x] **Biomas de variação que só custam tint:** floresta de bétula, planície florida, pântano mais
      escuro — e o próprio tint por bioma, que o doc 03 §4.3 pedia e não existia
      (`render/biometint.ts`). **Selva** com as cinco camadas da madeira nova; o cacau cai da folha.

**Critério de aceite:** mergulhar e emergir muda a tela em menos de um quadro; um rio atravessa
pelo menos dois biomas numa seed de teste sem degrau de parede; pescar 10 peixes em 5 minutos de
jogo. Geração de chunk continua abaixo de 25 ms (hoje 6,4). **Os quatro medidos** — ver doc 15 §3.

---

## M15 — Oficina ✅

> Meio de jogo. Hoje a ferramenta encantada quebra e acabou, e o circuito não tem como mexer em
> item. **Fechado em 2026-09-24** — detalhe no doc 15 §3.

- [x] **Bigorna**: reparar ferramenta com o material, juntar duas ferramentas e dois livros
      encantados, dar nome. Custo em nível, como a mesa de encantamento (`game/anvil.ts`).
- [x] **Reparo na grade**: duas ferramentas iguais e gastas viram uma com a soma, sem
      encantamento. Receita especial do casador (`matchRepair`).
- [x] **Funil, dispensador e liberador**: o circuito passa a mexer em item (`game/itemflow.ts`).
- [x] **Comparador e observador** (`world/redstoneparts.ts`).
- [x] **Livro encantado** como item guardável, saído da mesa de encantamento, que a bigorna
      consome.

**Critério de aceite:** uma picareta de diamante encantada volta de 10% para 100% de durabilidade
sem perder o encantamento; uma fornalha alimentada por funil a partir de um baú funde 64 minérios
sem o jogador tocar. Tick de circuito com 32 funis abaixo de 5 ms (o orçamento atual do fio de 64).
**Os três medidos** — 10% → 100% com 4 diamantes; 64 de 64; 0,35 ms no pior tick.

---

## M16 — Um fim para a jornada ✅

> O jogo não tem objetivo. Não há chefe, não há créditos, e o loop "minerar → descer → sobreviver"
> não aponta para lugar nenhum. É o marco maior desta lista. **Fechado em 2026-09-24** — detalhe no
> doc 15 §3.

- [x] **Fortaleza do Nether** com **blaze**, e a vara de blaze que o doc 05 §5 já lista como
      combustível (`world/gen/fortress.ts`).
- [x] **Poções**, com o suporte de preparo, a verruga do Nether e o sistema de efeitos do M11: cura,
      força, velocidade, visão noturna, resistência ao fogo. A tabela de receitas de poção é dado
      (`data/potions.ts`, `game/brewing.ts`).
- [x] **Olho do ender** (pérola, que já cai do enderman, + pó de blaze): arremessado, voa na
      direção da fortaleza (`game/journeyuses.ts`).
- [x] **Fortaleza** subterrânea com biblioteca e a sala do portal (`world/gen/stronghold.ts`).
- [x] **O End**: terceira dimensão. Ilhas de pedra do End, obsidiana em colunas, cristais
      (`world/gen/end.ts`) — só a ilha principal, sem as de fora (desvio, doc 15 §3).
- [x] **O dragão**: voo por caminho, cristais que curam, ovo, e **créditos** com o tempo de jogo e
      as estatísticas do M10 (`entity/ai/dragongoals.ts`, `game/dragonfight.ts`).

**Critério de aceite:** um mundo novo pode ser **terminado** — do primeiro tronco ao dragão — sem
comando nem modo criativo. O End em T0 a 30 FPS; o dragão no tick abaixo de 1 ms.
**Medido o que dá para medir sem o aparelho:** a cadeia de itens do tronco ao olho do ender, às
armas e às cinco poções fecha só com o que o mundo dá (`tests/journey.test.ts`); cada elo que
precisa de mundo roda de verdade (`tests/theend.test.ts`); o dragão com os dez cristais custa
**0,04 ms** no pior tick. O End em T0 não foi medido (sem T0 na mão).

---

## M17 — Alcance ✅

> Quem ainda não joga. O jogo só fala português e não ensina nada.

- [x] **Idioma** (doc 08 §3.11: *"Menu raiz: Vídeo, Controles, Som, **Idioma**,
      Acessibilidade"*). O menu não existe (`ui/screens/options.ts:292–296` tem quatro seções). Os
      textos saem para `data/strings/pt.ts`, com um `t('chave')` barato, e entra `en` como segundo
      idioma. O custo em bundle é para medir, não para supor. (`core/i18n.ts`,
      `data/strings/`; os nomes de conteúdo ficam na tabela e o inglês deles em
      `names.en.ts` — desvio, doc 15 §3. **Medido: 15,9 KB**.)
- [x] **Primeira hora guiada**, por dica contextual e não por tutorial em pop-up: *"segure para
      quebrar"* até o primeiro tronco, *"abra a mochila"* até a primeira bancada — cada dica some
      quando a conquista correspondente de `data/achievements.ts` sai. Desligável.
      (`data/guide.ts`, `ui/objectiveline.ts`: some pela conquista **ou** pelo item na mochila.)
- [x] **Compartilhar seed** na tela do mundo: copiar, colar e um código curto.
      (`core/seedcode.ts`: `03NQ-K8NH`.)

**Critério de aceite:** o jogo inteiro em inglês sem um texto em português sobrando (teste que
varre as chaves); um jogador novo chega à picareta de pedra sem ler nada fora do jogo.
**Medido o que dá para medir sem gente:** `tests/i18n.test.ts` varre as chaves, os nomes de
conteúdo e **o código-fonte** atrás de literal em português fora do lugar; o jogo foi visto em
inglês no Chrome headless sem palavra em português. `tests/firsthour.test.ts` leva três troncos de
bétula à picareta de pedra só pelo livro de receitas, com a dica andando a cada passo. Ninguém novo
jogou ainda.

---

## M18 — Casa em ordem, segunda volta ✅

> Acrescentado em 2026-09-25, a pedido do usuário: *"Pode seguir com sua ordem e implementar tudo
> para concluirmos esse MVP"*. Dívida técnica acumulada do M14 ao M17, sem conteúdo novo.

- [x] **Os cinco módulos acima do teto** (doc 15 §5) abaixo de ~700 linhas, cortados por papel:
      circuito (`world/redstone.ts` 1116 → 640: `redstoneroles`, `redstonepower`,
      `redstonepiston`, `redstoneplates`), tela de contêiner (957 → 690: `slotview`,
      `slotgestures`), mobs (895 → 683: `mobcare`, `mobpick`, `mobrules`), sessão (889 → 702:
      `sessionbuild`, `mobclick`, `dimensionhop`) e `main.ts` (749 → 700: `blockfeedback`,
      `startingkit`, `storagewarning`).
- [x] **Memória de áudio com folga** (3,442 de 3,5 MB): taxa de amostragem exata de Nyquist por
      receita, e não três degraus.
- [x] **A varredura de idioma pelo destino** (M17 deixou passar texto sem acento nem
      palavra-função).

**Critério de aceite:** nenhum teste muda de resultado; a memória de áudio abaixo de 3,2 MB sem
tirar som. **Medido:** 2,92 MB; a suíte inteira verde a cada corte.

---

## M19 — Pontas soltas ✅

> Acrescentado em 2026-09-25, no mesmo pedido. Os desvios e pendências de conteúdo que os marcos
> anteriores declararam no doc 15 §5.

- [x] **Enderman no End** — a ilha ficava vazia fora da luta (`SPAWN_RULES.enderman.dimension`).
- [x] **O dragão quebra o que atravessa**, menos a ilha, as colunas e o portal
      (`breaksBlocksExcept`); **sopra** uma nuvem que fere, pousado; e **morre devagar**
      (`deathTicks`): sobe girando com raios de luz antes de cair.
- [x] **As ilhas de fora do End**, a partir de 768 blocos, com santuário e baú, e o **portal de
      passagem** que aparece quando o dragão cai (`world/gen/end.ts`, `game/endgateway.ts`).
- [x] **Casa de aldeia sem cama** (seed 1): procurada em 80 seeds, não se reproduz; a tolerância
      do teste saiu.
- [x] **Tint de bioma no WebGL1** (`render/biometint.ts`): textura no vertex onde o aparelho tem.

**Critério de aceite:** cada item com teste; o End visto no navegador. **Medido:**
`tests/theend.test.ts` (enderman, agonia, quebra, sopro, ilhas, santuário, portal de passagem de
ida com o de volta), `tests/biometint.test.ts` (WebGL1) e `tests/village.test.ts` (sem
tolerância). Visto no Chrome headless: a agonia, o portal de passagem, as ilhas; WebGL1 e WebGL2
com o mesmo tint.

---

## Pedido de 2026-09-27 — M20 e M21

> Acrescentado em 2026-09-27, a pedido do usuário: *"Vamos criar dois novos marcos então, um será o
> multiplayer, que deverá permitir jogar entre plataformas (Celular junto com computador), e
> exclusivamente local (…) Outro marco que quero que você crie é uma possibilidade de criação de
> mods no jogo (…) ao desativar o mod, o jogo precisa funcionar exatamente da mesma forma que
> funciona, principalmente com o exato mesmo desempenho sem mod algum"*.
>
> Os dois marcos compartilham uma regra que vale mais que qualquer item da lista: **quem não usa,
> não paga.** O jogo sozinho, sem sala aberta e sem mod ligado, baixa os mesmos bytes, roda o
> mesmo tick e desenha o mesmo quadro de hoje. O código de rede e o de cada mod ficam em pedaços
> de bundle separados (`import()`), baixados só quando alguém abre uma sala ou liga um mod.

### Ordem recomendada

```
M20.0 prova de conexão em dois aparelhos (precisa do usuário) ──► M20 resto
M21 mods ─────────────────────────────────────────────────────────┘ (M20 manda a lista de mods)
```

O M21 pode começar já: dá para validá-lo inteiro aqui, com teste e navegador. O M20 começa por uma
**prova de conexão** que só se valida com dois aparelhos reais na mesma rede — é o maior risco dos
dois marcos, e se ela falhar o desenho de sinalização muda antes de escrever o resto.

---

## M20 — Jogar junto na mesma rede 🚧 (no jogo; falta aparelho)

> Multijogador **só na rede local**, entre celular e computador, **sem servidor nenhum**. Um
> aparelho abre uma sala a partir de um mundo dele; quem está na mesma rede entra. O mundo, e tudo
> do convidado nele — posição, inventário, vida, XP —, fica **só no aparelho que abriu a sala**. O
> [doc 12](12-multiplayer.md) foi revisto para esta decisão (§2).

**O limite do navegador, dito antes de desenhar:** uma página web não consegue abrir uma porta nem
anunciar nada na rede. Não existe, no navegador, "procurar salas na rede" como num jogo instalado.
O que dá para fazer sem servidor:

- **Conexão direta por WebRTC** (`RTCDataChannel`), com a lista de servidores ICE **vazia** — sem
  STUN e sem TURN. Sem eles, os únicos caminhos que a conexão encontra são os endereços da própria
  rede local. **Fora da rede local, a conexão não fecha: o limite de "só na mesma rede" é da
  física da ligação, não de uma regra que alguém possa burlar.**
- **Sinalização pela tela, e não por servidor.** Para abrir a ligação, os dois lados trocam uma
  vez uma descrição curta (quem sou, chave, endereço). No lugar do servidor de sinalização do doc
  12 antigo: o anfitrião mostra um **QR code** (e um código em texto, para quem não tem câmera); o
  convidado lê e mostra o QR de resposta, que o anfitrião lê. A sala é "visível" só para quem vê a
  tela do anfitrião — é a versão honesta de "só quem está na rede vê a sala".

### Checklist

- [x] **M20.0 — Prova de conexão, antes de tudo.** Uma página de teste escondida (sem jogo) que
      liga um celular Android e um computador na mesma rede Wi-Fi com `iceServers: []`, troca de
      descrição por QR nos dois sentidos, e mede ida e volta de 1000 mensagens. **Validar no
      aparelho do usuário:** Chrome Android ↔ Chrome/Edge no computador, e se der, Firefox. Riscos a
      medir aqui, e não depois: endereço `.local` (mDNS) que o Android não resolve, roteador com
      **isolamento de cliente** (Wi-Fi de visitante) que bloqueia a ligação, e câmera de
      computador para ler o QR. **Se a prova falhar, o marco para e volta para decisão do
      usuário** — as alternativas (servidor de sinalização local, servidor na nuvem) mudam o que
      foi pedido.
      **Construída em 2026-09-27, esperando os aparelhos:** `rede.html` (`src/net/probe.ts`), um
      ponto de entrada à parte que o jogo não baixa. Mede 500 idas e voltas, a perda de 300
      mensagens no canal rápido e a velocidade com 4 MB, e escreve um relatório para copiar.
      `npm run smoke:net` liga dois Chrome na mesma máquina pela página, com e sem mDNS. O que
      falta é o que só o usuário pode fazer: rodar em dois aparelhos numa rede Wi-Fi de verdade.
      **Passou em aparelho em 2026-09-27:** celular Android (Chrome 154) e computador na mesma rede,
      nos dois sentidos. A ligação fechou **83 ms** (computador anfitrião) e **161 ms** (celular
      anfitrião) depois do último código; ida e volta de 4,4–4,6 ms na mediana, 0 de 300 pacotes
      rápidos perdidos, 3,2–4,8 MB/s. O caminho foi o endereço real do celular (a permissão da
      câmera revela o IP) ↔ o computador, que ficou escondido atrás do mDNS. O M20 segue.
- [ ] **A sinalização compacta** (`net/pairing.ts`): descrição reduzida ao que importa (chave
      ICE, impressão digital DTLS, candidatos) em ~100 bytes, com versão e verificação. Leitor de
      QR **escrito aqui** (zero dependência, doc 13), com `BarcodeDetector` quando o aparelho tem.
      O certificado do anfitrião fica guardado (`RTCCertificate` vai para o IndexedDB), então um
      convidado já pareado reconhece o mesmo anfitrião da próxima vez.
      **Feito:** `net/signal.ts` (72–84 bytes, SDP remontado aceito pelo Chrome), `net/base32.ts`
      (texto com CRC-16), `net/qr.ts` (gerador, conferido com o leitor do OpenCV), leitura por
      `BarcodeDetector` (`net/scan.ts`), e **leitor de QR próprio** (`net/qrread.ts`) para o
      computador ler pela webcam. **Não feito, de propósito:** o certificado guardado e o
      pareamento lembrado — exigem reescrever as credenciais ICE no SDP à mão, frágil entre
      navegadores, e com a webcam ninguém digita código (doc 15 §3, M20).
- [x] **Abrir sala a partir do mundo** (pausa → *Abrir para a rede local*). Só o dono do mundo
      tem o botão, porque o mundo só existe no aparelho dele. Nome do anfitrião, limite de
      jogadores (**4 no total com anfitrião T0**, 6 em T1+), lista de quem está dentro com
      *expulsar*. **Feito** (`net/host.ts`, `net/roomui.ts`); o jogo não para com a sala aberta.
- [x] **Entrar numa sala** (tela de título → *Entrar em sala na rede*): ler o QR, mostrar o de
      resposta, nome do jogador. O convidado **não escolhe mundo e não cria save**: a sessão dele
      roda em modo remoto, sem `SaveManager`. **Feito** (`net/guest.ts`; `main.ts` com
      `RemoteStart`).
- [x] **Protocolo binário do doc 12 §4** (`net/protocol.ts`), com `DataView` e sem JSON no
      caminho quente: dois canais (posição sem garantia; blocos, inventário e chat confiáveis),
      versão do protocolo e do build no `HELLO` — build diferente não entra, com mensagem clara.
      **Feito** (`net/protocol.ts`): o "build" é a impressão digital dos nomes de bloco e item, e
      os mods ligados também precisam bater. Sem chat ainda.
- [x] **O mundo chega ao convidado sem virar arquivo nele.** O convidado gera o terreno da seed
      localmente (é determinístico) e o anfitrião manda **só os chunks que diferem da geração**.
      Nada disso toca o IndexedDB do convidado; ao sair, some. (Limite honesto: a seed viaja para
      o aparelho do convidado, porque é ela que evita mandar o mundo inteiro pela rede. O que o
      jogador construiu só existe no anfitrião.) **Feito**: o smoke da sala confere 0 mundo e 0
      chunk no banco do convidado depois de sair.
- [ ] **O anfitrião é a autoridade** (doc 12 §6): valida alcance, cadência, se o item existe no
      inventário do convidado; mobs, tempo, clima, fluidos, circuito e fogo rodam só nele. O
      convidado prevê o próprio movimento e o bloco que colocou, e corrige quando o anfitrião
      discorda (doc 12 §5). **Em parte:** alcance validado (10 blocos, com folga do atraso),
      simulação só no anfitrião (`net/follower.ts`), bloco otimista com `BLOCK_DENY`. **Desvio
      consciente:** inventário e movimento do convidado são confiados, sem cadência nem *rewind*
      (comentário de `net/host.ts`).
- [x] **O convidado é salvo no mundo do anfitrião**: `STORE_PLAYERS` já é chaveado por
      `[worldId, playerId]` (`save/db.ts`). O convidado tem um `playerId` estável guardado nas
      configurações do aparelho dele — ao voltar, ele reaparece onde saiu, com o que tinha. O
      anfitrião salva no mesmo ritmo do save de hoje. **Feito**: o convidado manda o próprio
      `PlayerSave` a cada 10 s e ao sair; o anfitrião o grava com o `worldId` dele.
- [x] **Mais de um jogador no mundo**: o anel de chunks carregados, o nascimento de mobs, a mira
      dos mobs, o sono (todos na cama) e os portais passam a olhar para uma lista de jogadores, e
      não para um. **Com a sala fechada, a lista tem um jogador e o código faz o que faz hoje.**
      **Feito, com um desvio (2026-09-27, segunda e terceira voltas):** a mira dos mobs olha a
      lista (cada mob mira o jogador vivo mais perto), o sono espera todos na cama, o anel de
      chunks ganhou âncoras em volta de cada convidado e o spawn roda em volta de cada um.
      **Desvio:** o portal é do anfitrião. A sala inteira segue a dimensão dele
      (`net/dimensionsync.ts`), porque manter duas dimensões carregadas é o que o M7 evitou por
      memória (doc 15 §3).
- [ ] **Ver o outro**: o boneco do jogador (acabamento pós-M7) com nome em cima, interpolado com
      100 ms de atraso (doc 12 §5); item na mão; golpe e dano entre jogadores **desligado por
      padrão** (opção da sala). **Em parte:** o boneco interpolado (`net/avatars.ts`) e os mobs
      do anfitrião no convidado (`net/mobsync.ts`); **nome em cima** desde a segunda volta
      (`net/nametags.ts`) e **item na mão** desde a terceira volta. Sem o braço balançando; golpe
      entre jogadores não existe (o padrão pedido é desligado).
- [x] **Chat** curto, com teclado virtual no celular, e as mensagens de entrou/saiu. **Feito na
      segunda volta** (`net/chat.ts`): `T`/`Enter` no computador, botão 💬 no toque.
- [x] **Caiu a rede**: o convidado volta ao título com aviso, e o anfitrião salva o convidado na
      hora em que ele some. O anfitrião que fecha o jogo derruba a sala (não há migração de
      anfitrião). **Feito:** o convidado vê o aviso e volta ao título em 4 s; o anfitrião guarda o
      último save que recebeu dele (até 10 s antes da queda).

**Critério de aceite:** celular e computador, na mesma rede, jogam juntos 30 min — um quebra, o
outro vê em menos de 150 ms; o convidado sai, volta e está onde estava, com o mesmo inventário; o
aparelho do convidado não tem nenhum dado do mundo depois de sair (conferido no IndexedDB). Num
aparelho em outra rede (dados móveis), a ligação **não fecha**. **O jogo sem sala aberta mede o
mesmo de antes:** bundle inicial igual (o código de rede é pedaço à parte), `tests/perf.test.ts` e
o tick de 20 mobs sem regressão, e o T0 com o anfitrião e um convidado **acima de 30 FPS**.

---

## M21 — Mods ✅

> Conteúdo e comportamento que o jogador liga e desliga num menu. O fluxo pedido: o usuário pede
> (*"crie um mod que adicione armas"*), o mod é escrito aqui, no repositório, e aparece na tela
> **Mods** para ligar ou desligar.
>
> **O ponto fundamental, nas palavras do pedido:** *"sem o usuario ativar mod algum, o jogo
> continuará super leve e performatico exatamente como é hoje"*. Todo o desenho abaixo existe para
> que essa frase vire **teste que falha o build**, e não promessa. **Fechado em 2026-09-27** —
> detalhe, números e a receita para escrever mod no doc 15 §3.

**O que um mod é:** uma pasta `src/mods/<id>/` com um `mod.ts` cujo `export default` é um `ModDef`
(`src/mods/types.ts`) — id, versão, faixas de id, e **linhas das mesmas tabelas de `src/data/`**
(blocos, itens, receitas, fundição, texturas procedurais, silhuetas e arte de sprite, nomes em
inglês), mais, quando o conteúdo não basta, um **sistema de tick**. Regra de código do projeto
mantida: acrescentar arma é linha de tabela, não `case` novo. Mod não traz asset de fora — textura
é gerada por código, como o resto (doc 13). Mobs, sons, estruturas e conquistas de mod ainda não
têm tabela aberta: entram do mesmo jeito quando o primeiro mod pedir.

**Quem escreve mod:** só o repositório. Mod é código TypeScript compilado junto com o jogo; não
existe carregar arquivo de mod baixado da internet. Isso é o que mantém o jogo sem risco de
segurança, e é o que foi pedido (o mod é criado aqui, a pedido). Mod de terceiro fica para o
futuro, se um dia fizer sentido — e então com outro desenho (dado sem código).

### Como "desligado custa zero" vira fato

1. **Dois pontos de entrada.** O `index.html` tem um script de três linhas que lê a lista de mods
   no `localStorage`: sem mod, sobe o `main` como sempre (com `modulepreload` no `<head>`, para a
   busca começar no mesmo instante de antes); com mod, sobe `mods/boot.ts`, que baixa os mods,
   confere, deixa as definições num global e só então importa o `main`.
2. **As tabelas leem os mods ao se montar** (`mods/active.ts`). Como o global já existe quando o
   `main` é avaliado, `BLOCKS`, `ITEMS`, receitas, texturas e arte nascem com as linhas dos mods, e
   nenhuma tabela derivada (atlas, sprites, índices por nome, tabelas do mesher) precisa ser
   refeita. Sem mod, cada tabela percorre uma lista vazia **uma vez, no boot**.
3. **Ids fixos por construção.** Blocos de mod em 768–1023, itens de mod em 4096–8191, com o id =
   `base + posição`. O jogo base fica abaixo das duas faixas (há teste), então o save não precisa de
   tabela de tradução e as linhas do jogo nunca mudam de id.
4. **Nenhum `if (mod)` no caminho quente.** O tick de mod embrulha o `tick` **daquela instância** da
   `Session` só quando algum mod ligado tem tick; sem nenhum, roda o método do protótipo, o de
   antes.
5. **Worker com mods à parte** (`workers/chunk.modworker.ts`): lê os ids no próprio nome, carrega
   os mesmos mods e só então importa o worker de sempre. Sem mod, a página sobe o worker de antes.
6. **Isolamento que o Rollup respeita:** mod só importa **tipos** do jogo, e o jogo não importa o
   carregador. Um import fora dessa regra faria o `main.js` depender de um pedaço compartilhado —
   uma requisição a mais sem mod nenhum. Um teste cobra a regra no fonte, e o relatório de tamanho
   reprova o build se o pedaço principal importar outro arquivo.
7. **O precache do service worker** leva só o jogo (`a/`); o que é de mod (`m/`) entra no cache
   quando é baixado a primeira vez.

### Checklist

- [x] **Registro nas tabelas** (`mods/active.ts`, e cada tabela de `src/data/` lendo `ACTIVE_MODS`
      ao se montar), com **nome com prefixo do mod** (`exemplo:cristal_luz`). *Desvio:* não há
      etapa de "congelar" nem alocação no boot — os ids são fixos por faixa (item 3 acima), o que
      tira a tabela de tradução do save.
- [x] **Sistema de tick de mod** (`mods/systems.ts`), montado na `Session` só com mod de tick
      ligado. *Desvio:* uso de item e ouvinte de `world.setBlock` de mod ficam para o primeiro mod
      que pedir; entram do mesmo jeito, montados no boot.
- [x] **Tela Mods** (título → *Mods*, `ui/screens/mods.ts`): lista do catálogo, liga/desliga,
      descrição, aviso "pode pesar" para mod declarado pesado, *Recarregar* só quando a escolha
      difere do que está rodando. *Desvio:* a tela fica no pedaço principal (~1 KB), e não à parte:
      um `import()` no jogo traria o ajudante de pré-carga do Vite e quebraria a regra de o jogo
      sem mod ser um arquivo só. O custo em bytes de cada mod está no `npm run size`, não na tela.
- [x] **Mods e mundos**: `WorldMeta.mods` guarda os mods ligados no último save; mundo jogado sem
      mod não ganha o campo. *Desvio:* no lugar do bloco "de mod ausente", o mundo **não abre** sem
      os mods que pede — a tela oferece ligá-los e recarregar (`mods/worldmods.ts`). Não perde dado
      e não exige um bloco-fantasma no mesher; tirar um mod de um mundo de propósito fica para o
      futuro.
- [ ] **Mods e M20** — depende do M20, que não existe ainda. O desenho continua o de cima: o
      anfitrião manda a lista no `WELCOME`, e o convidado liga os mesmos só para a sessão.
      **Em parte (2026-09-27):** o convidado manda os mods ligados no `HELLO`, e mods diferentes
      não entram — a recusa diz quais o anfitrião usa. Ligar sozinho os do anfitrião, não.
- [x] **Mod de demonstração** (`src/mods/exemplo/`): o **Cristal de Luz**, que brilha como a pedra
      luminosa e cura meio coração a cada 2 s quem fica em cima; o **Fragmento de Cristal**, com
      silhueta própria; vidro + redstone → 2 fragmentos, 4 fragmentos → 1 cristal.
- [x] **Receita para escrever mod** — doc 15 §3, M21.

**Critério de aceite — o de desempenho falha o build:**

- [x] `npm run size` separa o jogo (`a/`, worker, HTML) do que só baixa com mod (`m/`); o orçamento
      de 350 KB vale para o jogo, e o build **reprova** se o pedaço principal importar outro
      arquivo. **Medido:** pedaço principal +1,9 KB (≤ 2 KB), worker +0,3, HTML +0,2 — o jogo foi de
      302,2 para 304,7 KB (arredondado).
- [x] Sem mod, **nenhum pedaço de mod é pedido** (`npm run smoke:mods`: a página baixa **um**
      arquivo de código, o mesmo de antes do M21), e as tabelas, o índice de camadas e as tabelas
      do mesher são **idênticas** com o global ausente ou vazio; com o mod ligado, as linhas do
      jogo continuam idênticas (`tests/mods.test.ts`).
- [x] `tests/perf.test.ts` sem mudança de número nem de tolerância. **Abertura em 3G rápido,
      medida lado a lado com o build de antes:** 2 720 → 2 733 ms (+0,5%), média de duas rodadas.
- [x] O mod de demonstração ligado: o bloco nasce, brilha (luz 14, a mesma da pedra luminosa), vai
      para o save e volta; desligado, o jogo volta a um arquivo só e o mundo pede o mod antes de
      abrir. *Desvio:* "abre com bloco de mod ausente" virou "não abre sem o mod" (acima).

---

## Avaliação de 2026-10-19 — M22 a M31

> Acrescentado em 2026-10-19, a pedido do usuário, ao retomar o projeto depois de três semanas:
> *"De uma analisada geral detalhada, para entender o que falta de desenvolvimento, se possui
> Marcos pendentes, e também analise com detalhe para criar novos Marcos para deixar o jogo
> excelente, correções de bugs, tudo."*

**A foto, conferida e não lembrada.** Portões verdes (2404 testes, lint, build, 308,3 KB de 350) e
os smokes de navegador todos verdes na mesma tarde: jogo (7 passos), mods (6), sala (19) e o bench
das telas de inventário (pior ação 203 ms com CPU 6× mais lenta). De M0 a M21, **só o M20 está
aberto**, e o que falta nele é do aparelho (o critério de aceite de 30 min, o T0 anfitrião acima de
30 FPS e os dados móveis) e de duas voltas de código (golpe no boneco, autoridade sobre o
inventário). Nenhuma issue nem PR aberto no GitHub.

**O que a avaliação achou** (cada item conferido no código, com o lugar, no doc 15 §5):

- **Defeitos de verdade, pequenos:** coluna modificada que **se perde** se a gravação falhar na
  descarga; o caminho do doc 11 §4 para cota cheia (pausar, explicar, oferecer apagar mundo) **não
  existe** — só uma mensagem de 6 s; mob **não pega fogo** no fogo, **não apaga** na água, e nem mob
  nem jogador **mostram a chama**; a dica de teclado cobre os corações enquanto o ponteiro está
  solto; a mochila passa 50 px da tela de um T0 deitado (360 px) e pede rolagem; o convidado que
  cai perde até 10 s.
- **Dívida normativa:** a **fogueira** e o **caldeirão** do doc 00 §3 (segundo círculo) nunca
  foram feitos; **Firefox** nunca rodou (o doc 14 pede todo marco) e **Safari/iPhone** nunca foi
  sequer citado.
- **Casa:** seis módulos de código acima de 700 linhas; o doc 15, que é o documento **de entrada**,
  tem 3 300 linhas e 318 KB; o CI só roda na `main` (PR não passa pelos portões) e não roda smoke.
- **O que trava conteúdo novo:** atlas em **223 de 256** camadas, áudio em **2,92 de 3,5 MB** e
  bundle em **308 de 350 KB**. Os marcos de conteúdo abaixo cabem só se o M25 vier antes.

### Ordem recomendada em outubro de 2026

Em dezembro, o planejamento passou a incluir o [M33 ao M36](#estabilização-antes-do-m27)
antes do M27. O diagrama abaixo registra a proposta original.

```
M22 aparelho e MVP (do usuário, em paralelo com tudo)
M23 correções ✅ ──► M24 casa em ordem ✅ ──► M25 folga ✅ ──► M26 aconchego ✅ ─┐
                                                   ├─► M27 bichos    ├─► M29 ameaça
                                                   └─► M28 lugares ──┘
M30 sala, segunda volta (depois do aceite do M20 no M22)
M31 horizonte (depois do M24; só T1+, o T0 não paga)
```

A regra que vale para todos é a do M20/M21: **quem não usa não paga**, e o T0 é o juiz. Conteúdo
novo entra como linha de tabela e com o custo medido em bytes, camadas e memória de áudio.

---

## M22 — Aparelho e MVP ⬜

> O que só o usuário pode fazer, juntado num lugar só. Hoje está espalhado pelo doc 15 §6 em
> treze itens, alguns de setembro.

- [ ] **Domínio próprio** (doc 15 §6, 0a): CNAME no Cloudflare, domínio no Pages, HTTPS; conferir
      que o jogo abre, instala e funciona offline no endereço novo.
- [ ] **O PWA que fecha no J7.** Primeiro o diagnóstico (`about://webapks`, `adb logcat -b crash`).
      Sem o log, as duas hipóteses baratas para testar **uma de cada vez**: `display: standalone`
      sem `display_override`, e um ícone `maskable` próprio (hoje é o mesmo arquivo do `any`).
      Nenhuma das duas está provada.
- [ ] **Aceite do M20:** 30 min de sala; o J7 anfitrião com um convidado longe (as âncoras) acima
      de 30 FPS; um aparelho nos dados móveis **não** fecha a ligação.
- [ ] **M35 em dois aparelhos no mesmo Wi-Fi.** Entrar por QR usando a câmera, trocar duas
      pilhas com nomes diferentes e esperar a conferência de um segundo. Desconectar sem sair
      pelo menu, reconectar por código manual e conferir nomes e posições. Repetir invertendo
      os métodos. Registrar aparelhos, navegadores e resultado.
- [ ] **O roteiro de campo de M16–M21**, numa sessão só (End, dragão, idioma, seed, mods, PWA
      offline) — doc 15 §6, item 1.
- [ ] **Navegadores que nunca rodaram:** Firefox no computador e no Android; **Safari no iPhone**
      (sem pointer lock e sem tela cheia de verdade no iPhone; o jogo tem que degradar, não
      quebrar — doc 00 §4.4).
- [ ] **Declarar o MVP** (critérios de "pronto" abaixo), com a data, no doc 15 e no README.

**Critério de aceite:** os cinco critérios de "pronto" com medida de aparelho, e a lista de
navegadores com resultado (funciona / degrada / quebra, e onde).

---

## M23 — Correções verificadas ✅

> Defeitos achados na avaliação de 2026-10-19, todos conferidos no código. Cada um entra com
> teste de regressão, como manda o CLAUDE.md. **Fechado em 2026-10-19** — detalhe no doc 15 §3.

- [x] **Coluna perdida se a gravação falha na descarga** (`save/savemanager.ts`,
      `saveAndForget`): a coluna sai de `dirty` **antes** do `putChunks`; se a gravação falhar
      (cota cheia, aba fechando), ela já saiu da memória e não volta a nenhuma fila. Guardar o
      comprimido numa fila de nova tentativa até gravar. **Feito:** a coluna órfã espera
      comprimida, vai para o disco no próximo `flush`, e quem a pede antes disso (o pipeline ou o
      convidado da sala) a recebe da fila, não da seed.
- [x] **Cota cheia como o doc 11 §4 manda:** hoje `QuotaExceededError` vira uma linha de HUD de 6 s
      (`main.ts`, `store.save_failed`) e o jogo segue sem salvar. Pausar, explicar e oferecer a tela
      de mundos com o tamanho de cada um (que já existe, M7) para apagar. **Feito**
      (`ui/screens/storagefull.ts`): a tela pausa, mostra o espaço usado, lista os outros mundos
      do maior para o menor com *Apagar*, e tem *Tentar salvar de novo* e *Continuar sem salvar*.
      *Desvio:* a lista está na própria tela, e não na tela de mundos — sair do mundo aberto com o
      save falhando perderia o que não foi gravado.
- [x] **Coluna corrompida some calada** (`savemanager.ts`, `loadChunk`): o `catch` devolve `null` e
      o terreno da seed toma o lugar do que foi construído. Avisar o jogador e **não** sobrescrever
      o registro até ele decidir (guardar os bytes originais para recuperar depois). **Feito com
      desvio:** os bytes vão para a quarentena (`<mundo>.corrupt.<cx>.<cz>`) e o jogador é
      avisado; não há tela de decisão, porque para um registro que o jogo não lê ela só poderia
      oferecer "gerar de novo" (comentário de `quarantine`).
- [x] **Fogo nos mobs** (`entity/mobrules.ts`, `environmentHarm`): bloco de fogo não acende o mob,
      água não apaga (o zumbi que pega fogo de dia e pula no rio continua queimando), e nem o mob
      nem o jogador **mostram a chama** — o jogador só vê o coração descer. Chama no modelo do mob
      (camada no passe de entidades) e na borda da tela do jogador, os dois desligados com o fogo
      apagado. **Feito:** fogo acende e fere, água apaga e vence o sol. *Desvio:* a chama do mob
      é de partícula (duas fagulhas por tick, o emissor das tochas), não uma camada no passe de
      entidades — custa zero draw call. A tela do jogador ganhou a borda de fogo
      (`ui/burnoverlay.ts`), embaixo da vida. O convidado da sala não vê a chama dos mobs (o
      `fireTicks` não viaja).
- [x] **A dica de teclado cobre os corações** com o ponteiro solto (`ui/controlhint.ts`: a dica
      fica a `30 × --px` do chão, na faixa da vida e da fome). Subir para cima da faixa ou para o
      centro. **Feito:** logo abaixo da mira.
- [x] **A mochila não cabe num T0 deitado:** em 640×360 o painel vai até 410 px e a tela rola
      (conferido no Chrome com toque emulado). Compactar a linha de baixo ou a margem para caber
      sem rolagem a partir de 360 px de altura. **Feito:** o que ficava fora era o botão
      *Fechar*; deitado, ele sobe para a linha do título. `npm run bench:ui` cobra.
- [x] **O convidado que cai perde até 10 s** (`net/guest.ts`, `SAVE_EVERY = 200`): mandar o save
      também quando o inventário muda, com teto de um por segundo. **Feito**
      (`net/savecadence.ts`).
- [x] **Escada em quina de três** (doc 15 §6, item 13): `stairCornerFrom` não confere a escada de
      mesma direção ao lado, que no gênero impede o canto. E a mesma função **aloca um array por
      escada** no mesher (`const neighbors = [...]`), contra a regra do caminho quente. **Feito, e
      achou um defeito maior:** a regra de canto estava **trocada** desde o acabamento pós-M7 —
      vizinho do lado alto fazia canto interno, e é externo. O teste novo mede a continuidade dos
      dois lados da face.
- [x] **Doc 15 contradiz a si mesmo:** o cabeçalho do M3 no §3 ainda diz ⚠️ e o §1 diz validado.
      *(Corrigido junto com esta avaliação.)*
- [x] **Achados no caminho:** a coluna corrompida deixava duas promessas rejeitadas sem dono na
      descompressão (`save/serialize.ts`), "Uncaught (in promise)" no console; e trocar o modo
      de jogo pela pausa **fechava a sala** do M20, porque o mesmo `saveAll` gravava e saía da
      sala (`ui/gameflow.ts`). Os dois corrigidos, com regressão.

**Critério de aceite:** um teste de regressão por item; o smoke do jogo com uma gravação que falha
de propósito (cota simulada) mostra a tela de cota cheia e não perde a coluna. **Cumprido:**
`tests/savefailure.test.ts`, `mobfire.test.ts`, `m23polish.test.ts` e `staircorners.test.ts`;
`npm run smoke` com dois passos novos (a tela abre com o banco recusando, e com o espaço de volta
grava e fecha; o bloco quebrado continua quebrado depois de recarregar).

---

## M24 — Casa em ordem, terceira volta ✅

> **Fechado em 2026-10-19**, menos a prova do CI vermelho (abaixo) — detalhe no doc 15 §3.

- [x] **Módulos acima de 700 linhas** (fora as tabelas de dados): `ui/hud.ts` 738,
      `entity/mobs.ts` 716, `game/session.ts` 715, `world/pipeline.ts` 714,
      `render/itemsprites.ts` 713, `world/mesh/shapes.ts` 919 (899 antes do M23). Corte por papel, como no M18.
      **Feito**, sem mudar importador (o que saiu é re-exportado). O maior módulo de código é o
      `main.ts`, com 698, e **o teto virou teste** (`tests/modulesize.test.ts`).
- [x] **O doc 15 de volta a ser foto:** 3 300 linhas e 318 KB, com parágrafos de setembro que não
      valem mais (o §5 ainda diz "não há pendência de funcionalidade" no meio das pendências). O
      histórico de cada volta vai para o doc 16, que já é o histórico; o 15 fica com o §1, as
      métricas, uma linha de detalhe por marco, as pendências **abertas** e o próximo passo — meta
      de ~600 linhas. **Feito, com desvio:** o doc 15 de antes foi inteiro, sem edição, para
      `docs/15-historico.md`, e não para o doc 16 — o 16 é um registro por sessão com grid de
      arquivos, e a narrativa por marco não cabe nesse formato. O 15 novo tem ~360 linhas, e as
      pendências foram conferidas uma a uma contra o §5 e o §6 antigos.
- [x] **CI nos PRs:** o `pages.yml` só roda em push na `main`, então um PR chega sem portão. Um
      workflow de PR com os quatro portões, e o `npm run smoke` e o `smoke:mods` (o Chrome do
      `ubuntu-latest` serve). **Feito** (`.github/workflows/portoes.yml`).
- [x] **Smoke como root:** os scripts não sobem o Chrome num container de root sem um invólucro com
      `--no-sandbox` (conferido nesta avaliação). Pôr a flag sozinho quando `process.getuid() === 0`.
      **Feito** em `scripts/chrome.mjs`, que substituiu as oito cópias de `chromeBin()`.

**Critério de aceite:** nenhum módulo de código acima de 700; doc 15 abaixo de 800 linhas sem
perder pendência aberta (conferir uma a uma); PR de teste com o CI vermelho num teste quebrado de
propósito. **Os dois primeiros cumpridos. O terceiro, pela metade:** o CI rodou **verde** no PR #9
(3 min, os quatro portões e os dois smokes); a prova do vermelho fica para quando o usuário quiser
um PR de teste.

---

## M25 — Folga para crescer ✅

> Os três tetos que decidem quanto conteúdo cabe. Sem este marco, os M26–M29 juntos não cabem.
> **Fechado em 2026-10-19** — detalhe e números no doc 15 §3.

- [x] **Atlas:** 223 de 256 camadas. Uma segunda página de atlas (outro `TEXTURE_2D_ARRAY`,
      escolhida por um bit do vértice) ou camadas compartilhadas por tint (como a lã do M13).
      Medir o custo no T0 antes de escolher. **Feito:** a camada ganhou o 9º bit do vértice
      (tirado do tint, que tinha 6 bits para 20 cores) — teto de **512** —, e o atlas vira duas
      páginas só na GPU que não aceita todas as camadas num array (`ATLAS_PAGES`). Hoje, com 223
      camadas, nenhum aparelho paga nada; com duas páginas forçadas (`?atlasLayers=128`) o
      Chromium desenha igual. *Não medido no T0* (não há como, sem conteúdo acima de 256 ou sem
      uma GPU de 256 por array).
- [x] **Bundle:** 308,3 de 350 KB. O inglês embutido (~12 KB) vira pedaço sob demanda, como a sala
      do M20 — o doc 15 já marcava como o primeiro candidato. **Feito, e mais:** o inglês é um
      pacote à parte que o `index.html` baixa só para quem joga em inglês, em paralelo com o jogo;
      e um pedaço "depois" (`u/`) leva export/import de mundo, créditos, editor de placa e a tela de
      cota cheia, baixados na primeira vez que se usam. **Em português o jogo abre com 299,6 KB**
      (folga 50,4); em inglês, 312,5 (1,3 acima do de antes). *Medido e descartado:* separar os
      dois idiomas — o português sozinho comprime para quase o que ele economizava.
- [x] **Áudio:** 2,92 de 3,5 MB. Sons de mob gerados sob demanda na primeira vez que o mob aparece,
      e não todos no boot. **Feito** na primeira vez que o mob **faz som** (`audio/voicecache.ts`):
      o boot renderiza 0,74 MB, e as vozes ficam num orçamento de 1,5 MB, saindo a do mob ouvido há
      mais tempo. Pico: 2,46 MB.

**Critério de aceite:** folga de **≥ 64 camadas**, **≥ 50 KB** de bundle e **≥ 1 MB** de áudio;
abertura em 3G e T0 sem regressão. **Cumprido, menos o T0:** 289 camadas, 50,4 KB (em português) e
1,04 MB (atlas e áudio cobrados por teste; o bundle, pelo `size-report`); 3G rápido lado a lado com o build de antes, servidos localmente: 5,96 →
5,64 s em português e 5,82 → 5,81 s em inglês (média de duas). O T0 é do M22.

---

## M26 — Aconchego ✅

> Blocos que deixam a base com cara de casa. Dois deles o doc 00 §3 já pedia.
> **Fechado em 2026-10-19** — detalhe no doc 15 §3.

- [x] **Fogueira** (doc 00 §3): luz, fumaça em partícula, cozinha quatro itens devagar sem
      combustível, fere quem pisa, a água apaga. **Feito:** luz 15, coluna de fumaça, quatro casas
      que assam o que a fornalha transforma em comida (30 s), 1 de dano a cada meio segundo em
      cima dela (jogador e mob, sem acender); balde de água ou pá apagam, isqueiro acende.
- [x] **Caldeirão** (doc 00 §3, "poções/caldeirão"): guarda água de balde, enche frasco, apaga o
      jogador em chamas. **Feito**, com três níveis; o frasco d'água devolve um. *Desvio:* apagar
      o jogador não gasta água, e a chuva não enche.
- [x] **Lanterna** (pendurada e no chão), **vaso de flor**, **moldura de item** (mostra o item no
      mundo pelo passe dos itens do chão). **Feito;** o vaso aceita onze plantas. *Desvio:* o
      clique na moldura com item devolve o item (não gira), e o soco quebra a moldura.
- [x] **Tronco descascado** (machado no tronco) e **terracota** e **concreto** nas 16 cores pelo
      tint, que não custa camada por cor. **Feito.** *Desvio:* o concreto sai direto da bancada,
      sem o pó que endurece na água.

**Critério de aceite:** cada bloco é linha de tabela; a fogueira assa carne em ~30 s; 16 cores de
concreto custam ≤ 2 camadas. **Cumprido:** 44 blocos novos, todos linhas da tabela (ids 245–288);
a carne fica pronta em 600 ticks; as 16 cores de concreto custam **1** camada, e as de terracota,
outra (`tests/cozy.test.ts`). O M26 inteiro custou 21 camadas de atlas (244 de 512) e 6,1 KB de
bundle (305,7 de 350).

---

## M27 — Bichos 🚧

- [x] **Cavalo** com sela, montaria pelo sistema de veículos (`game/vehicles.ts`), domado
      montando várias vezes; no toque, o joystick conduz (2026-12-24, `game/steed.ts`; a sela se
      fabrica com três couros e um ferro).
- [x] **Gato** (domado com peixe; o creeper foge dele), **coelho** e **peixes vivos** (bacalhau e
      salmão nadando; a pesca do M14 já tem o item).
- [ ] **Guia** (laço) e **etiqueta de nome**, que impede o bicho de sumir.

**Critério de aceite:** tick de 20 mobs sem regressão no `tests/mobs.test.ts`; vozes novas dentro
do orçamento de áudio do M25.

---

## M28 — Lugares para achar ⬜

> Hoje o mundo tem masmorra, mina, aldeia, poço do deserto, cabana, naufrágio, fortaleza e o End.
> Falta motivo para atravessar o deserto, a selva e o mar.

- [ ] **Templo do deserto** (armadilha de TNT, baús) e **templo da selva** (alavancas e flechas
      — o circuito do M7 já faz).
- [ ] **O fundo do mar:** hoje é água sobre areia. Alga e erva marinha (decoração do oceano) e
      uma ruína submersa com baú.
- [ ] **Um bioma de cor:** planalto de terracota (badlands), que reaproveita a terracota do M26.
- [ ] **Mapa do tesouro** nos baús do naufrágio, levando a um baú enterrado (o mapa do M10 desenha
      o X).

**Critério de aceite:** geração de chunk ainda < 25 ms (`tests/perf.test.ts`); cada estrutura é
linha de `data/structures.ts`; a seed de teste tem uma de cada a < 1 500 blocos do nascimento.

---

## M29 — Ameaça ⬜

- [ ] **Patrulha e invasão de saqueadores**: o sino do M9 chama os aldeões para casa, o golem
      defende; vencer a invasão dá recompensa.
- [ ] **Besta** (crossbow), carregada e solta, e o **tridente** caindo do afogado.
- [ ] **Fantasma noturno** para quem passa três noites sem dormir — dá função à cama além do
      nascimento.

**Critério de aceite:** a invasão inteira (até 3 ondas) num T0 acima de 30 FPS; tudo desligável
na dificuldade Pacífico.

---

## M30 — Sala, segunda volta ⬜

> Depende do aceite do M20 no M22. Fecha os dois itens marcados "em parte" no checklist do M20.

- [ ] **O golpe no boneco** (braço balançando) e o dano no boneco (pisca vermelho).
- [ ] **O anfitrião confere o inventário** (doc 12 §6): o item usado ou posto existe no
      inventário que ele guarda do convidado. O movimento continua confiado (desvio do M20).
- [ ] **Mods iguais sem tela:** o convidado liga só para a sessão os mods do anfitrião (o desenho
      do M21), em vez da recusa com a lista.
- [ ] **Golpe entre jogadores** como opção da sala, desligado por padrão (doc 14, M20).
- [ ] **Teto de mobs por jogador**, não por sala (doc 15 §5: com mais gente cada um vê menos
      bichos).

**Critério de aceite:** `npm run smoke:room` com os passos novos; o mesmo critério de 30 min do
M20, agora com três aparelhos.

---

## M31 — Horizonte ⬜

> O jogo bonito para quem tem aparelho para isso, sem tirar um quadro do T0. Tudo opção de Vídeo,
> desligada no preset T0.

- [ ] **Terreno distante simplificado** além do alcance de visão (uma malha de altura por região,
      sem blocos) — a montanha a 400 blocos aparece antes de o chunk chegar.
- [x] **Folhas e plantas balançando** no vertex shader, e a água com o desenho correndo
      (2026-12-24, `render/terrain.ts`, opção "Folhas e água em movimento").
- [ ] **Brilho do sol** na água.

**Critério de aceite:** no T0, tudo desligado e `tests/perf.test.ts` igual; no S24 (T2) ligado,
60 FPS com RD 16.

---

## M32 — Interface nova ✅

> **Pedido de 2026-10-20:** *"Estou achando todos os menus extremamente carregados, vários botões,
> sempre botão para fechar, todas as janelas no celular precisam de scroll para descer e subir
> para ver as janelas completas (inventário, crafting) ou menus. […] Queria algo bonito,
> extremamente chamativo e intuitivo, zero dúvidas sobre nada."* A proposta foi um canvas de
> desenho aprovado pelo usuário no mesmo dia, com sete regras. **Fechado em 2026-10-20** —
> detalhe no doc 15 §3.

**As sete regras** (valem para toda tela nova daqui em diante):

1. **Nada rola em 640×360 nem em 844×390.** Só uma lista longa rola, dentro da própria caixa, com
   a moldura parada em volta.
2. **Não existe botão "Fechar".** Fecha pelo ✕ do canto, tocando fora do painel, pelo mesmo botão
   que abriu ou pelo voltar.
3. **Uma ação principal verde por tela.**
4. **Nada desabilitado à vista:** o que não serve agora não aparece.
5. **Ícone e palavra em todo botão.**
6. **Dica uma vez só, num balão** ("Entendi"), e não um parágrafo fixo.
7. **Um visual só:** azul-noite, verde e dourado, e só a fonte do sistema (sem fonte de terceiros).

**Fase 1 — base visual e contêineres**

- [x] **Tema** (`ui/theme.ts`): cores como variáveis, o ✕, os botões de bloco, as abas, os ícones
      desenhados em SVG por código, o balão de dica.
- [x] **Mochila, bancada, baú e fornalha** sem rolar: a escala encolhe até o painel caber
      (`ContainerScreen.fit`); armadura e criação lado a lado; o livro de receitas numa coluna à
      esquerda, aberto pela aba "Receitas" com o número do que dá para fazer.

**Fase 2 — título, mundos, criar, pausa**

- [x] **Título:** um JOGAR verde que continua o último mundo, e cinco atalhos com ícone (Mundos,
      Jogar junto, Opções, Texturas, Mods).
- [x] **Mundos:** cartões na horizontal; o ⋯ guarda copiar seed, exportar e apagar.
      **Criar:** nome, dois cartões grandes de modo, e seed e dificuldade em "Mais opções".
- [x] **Pausa:** CONTINUAR e Salvar e Sair à esquerda, ladrilhos à direita (com "7 de 29",
      "agora: Sobrevivência"); conquistas e estatísticas abrem no lugar dos ladrilhos.
      **Morte:** REAPARECER verde.

**Fase 3 — opções, criativo, receitas**

- [x] **Opções em abas** (Vídeo, Som, Controles, Jogo, Acessibilidade, Idioma), com interruptor e
      segmento no lugar de caixa e lista, e "Restaurar esta aba".
- [x] **Criativo** sem rolar a janela; **livro de receitas** com busca e filtro numa linha.
- [x] **Mods e Texturas** com o ✕.

**Critério de aceite:** um teste automático abre todas as telas em 640×360 e em 844×390 e falha se
alguma rolar. **Cumprido:** `npm run ui:fit` (25 telas × 2 tamanhos), no CI dos PRs.
*Desvio consciente da regra 1:* a lista da aba de opções rola por dentro (Vídeo tem 19 campos;
em 360 px cabem cinco linhas), como a de receitas, a de conquistas e a grade do criativo.

---

## Estabilização antes do M27

**Ordem de execução aprovada em 13/12/2026** — M33 → M34 → M35 → M36 → M27 (Bichos).
O M22 continua em paralelo para validar o jogo em aparelhos reais. Os demais marcos mantêm
seu escopo e sua numeração.

Os números entre parênteses identificam os 19 achados da revisão de
[`3ae9de1`](https://github.com/gzomer14/CraftLite/commit/3ae9de1153d9900c7951bcf925d894ce8c2860c2).
Cada correção deve incluir um teste que reproduza o problema. Use cópias descartáveis de mundos
para simular falhas. Registre os resultados no [status](15-status.md) e na
[auditoria](16-auditoria.md).

## M33 — Integridade dos mundos e salvamentos ✅

**Implementado em 13/12/2026.** Os testes de regressão e o Chromium cobrem os critérios abaixo.
A validação em aparelho físico segue no M22.

**Objetivo.** Uma falha de leitura ou gravação deve deixar recuperável a última cópia válida do
mundo. Começar pelos casos de sobrescrita e de mistura entre dimensões.

- [x] **Abertura segura (12, 13).** Distinguir mundo novo de erro ao abrir o IndexedDB ou ler
      jogador, baús e terreno. Bloquear escritas automáticas e de emergência durante uma
      restauração incompleta. Permitir nova tentativa sem recarregar a página.
- [x] **Portais (03).** Se a gravação da origem falhar, impedir que o destino leia ou escreva
      com a chave da outra dimensão. Preservar o estado da origem até concluir a troca.
- [x] **Colunas em gravação (01, 02).** Manter pendentes as edições feitas enquanto um lote
      grava. Ao voltar a uma coluna recém-descarregada, recuperar a revisão mais nova. Aguardar
      gravações em curso antes de sair.
- [x] **Mapa e confirmação (04, 14).** Repetir a gravação de regiões alteradas e esquecidas após
      falha. Só emitir sucesso quando todas as escritas obrigatórias da tentativa terminarem.
- [x] **Recuperação e arquivos (09, 10, 11).** Detectar colunas truncadas e preservar os bytes
      em quarentena. Recusar um arquivo `.clw` incompleto conforme sua versão, manter a leitura dos
      formatos antigos válidos e limpar os dados de uma importação interrompida.

**Critérios de aceite**

- [x] Interromper a leitura de um baú com três diamantes, ocultar a aba e tentar de novo.
      O baú volta com os três itens. Uma falha ao atravessar o portal mantém um bloco de ouro
      exclusivo da superfície fora do Nether.
- [x] Editar um bloco durante o autosave, descarregar a coluna e voltar antes de terminar a
      escrita. Após salvar e reabrir, vale a última edição. Uma falha parcial gera só erro e a
      nova tentativa recupera também o mapa sem revisitar a área.
- [x] Importar exemplos válidos das versões 1 a 3 e comparar os dados previstos em cada versão.
      Um arquivo truncado ou falta de espaço no último lote não deixa mundo parcial nem registros
      órfãos após a recuperação.

---

## M34 — Correções de inventário e fabricação ✅

**Implementado em 13/12/2026.** Os testes de regressão e o Chromium cobrem os critérios abaixo.
A validação em aparelho físico segue no M22.

**Objetivo.** Conservar os itens do jogador ao mover pilhas, fabricar e interromper a partida.

- [x] **Itens em trânsito (05, 06).** Recuperar o cursor e os ingredientes da bancada 3×3 ao
      salvar com a tela aberta. Conferir também bigorna e mesa de encantamento. Excluir a prévia
      do resultado e devolver cada item uma única vez, inclusive com a mochila cheia.
- [x] **Fabricação com Shift (07).** Conferir a capacidade antes de inserir cada receita.
      Se o resultado inteiro não couber, deixar a grade e os slots intactos nessa tentativa.
- [x] **Pilhas com nomes (08).** Usar a mesma regra de compatibilidade de item, dano, nome e
      encantamentos em clique simples, botão direito, duplo clique, arraste e transferência rápida.

**Critérios de aceite**

- [x] No navegador com IndexedDB, guardar dois diamantes e segurar três no cursor. Recarregar
      com a mochila aberta e recuperar exatamente cinco. Repetir com ingredientes na bancada,
      incluindo uma saída com a aba oculta e uma restauração pela cópia de emergência.
- [x] Fabricar quatro tábuas com um tronco e espaço para zero a quatro tábuas. Só com quatro
      vagas a receita consome o tronco e entrega as quatro. Repetir em lote e confirmar que as
      pilhas “Casa” e “Ponte” continuam separadas.

---

## M35 — Estabilidade do PWA e multiplayer ✅

**Implementado em 13/12/2026.** O Chromium local abriu o mundo nas quatro combinações de versão
e idioma. O [fluxo de rede](https://github.com/gzomer14/CraftLite/actions/runs/49163986636)
testou dois navegadores no mesmo computador. O teste com dois aparelhos continua aberto no M22.

**Objetivo.** Conservar o jogo offline durante atualizações e explicar quando a sala local não
consegue estabelecer uma conexão. A validação em Wi-Fi real faz parte do M22.

- [x] **Atualização do PWA (16).** Validar os arquivos essenciais antes de ativar a versão nova
      e apagar a anterior. Preservar o HTML, o módulo principal, o worker de terreno, o pacote de
      idioma e as telas disponíveis offline.
- [x] **Sala local (17).** Se o WebRTC terminar a coleta sem um endereço local utilizável, mostrar
      a causa e oferecer nova tentativa antes de exibir o QR ou o código. Manter a ligação local.
- [x] **Convidado (15).** Detectar a troca de pilhas que diferem apenas pelo nome na próxima
      conferência de inventário e preservar os nomes ao reconectar.
- [x] **Testes de rede (18).** Corrigir a seleção do botão de convidado de `rede.html` em
      `smoke:camera` e `smoke:net`. Distinguir botão ausente de conexão indisponível e preservar
      o caminho “Jogar junto” da tela de título em `smoke:room`.

**Critérios de aceite**

- [x] Simular HTTP 503 no download do worker durante uma atualização. Desligar a rede e abrir
      um mundo em português e em inglês. Depois, concluir uma atualização com rede e repetir.
- [x] Com zero candidatos, orientar o jogador sem deixá-lo esperando pelo pareamento. Com rede
      disponível, passar em `smoke:camera`, `smoke:net` e `smoke:room`. Verificar a troca de
      nomes no próximo intervalo de um segundo e a restauração após desconexão.
- [x] Registrar no M22 a prova com dois aparelhos no mesmo Wi-Fi, por câmera e por código
      manual, incluindo reconexão. A execução em navegador local cobre apenas parte desse teste.

---

## M36 — Otimização e manutenção técnica ⬜

**Objetivo.** Medir e reduzir o trabalho recorrente do jogo, facilitar a manutenção da abertura
de mundos e alinhar a verificação local com a do CI.

- [ ] **Autosave.** Comparar tempos com 100, 1.000 e 10.000 colunas, mantendo o mesmo número
      de edições. Evitar a varredura completa a cada minuto e conferir o tamanho exibido com
      mapas, miniaturas e dados de jogadores.
- [ ] **Exclusão.** Remover as cópias de emergência locais e de convidados somente após
      confirmar a exclusão do mundo correspondente.
- [ ] **Workers.** Tratar falha de inicialização ou ausência de resposta. Liberar os pedidos,
      limitar as tentativas e permitir voltar ao menu se o terreno não carregar.
- [ ] **Inicialização.** Extrair de `main.ts` o fluxo de abertura de mundos e testar pelo caminho
      real as decisões de recuperação do M33.
- [ ] **Tamanho e CI (19).** Alinhar `npm run size` ao limite de 350 KB do CI, conservar o
      ajuste por `SIZE_BUDGET_KB` e atualizar as instruções. Automatizar os testes de atualização
      offline e câmera simulada em ambiente compatível.

**Critérios de aceite**

- [ ] Publicar as medidas antes e depois nas três escalas. Um autosave com uma edição não deve
      percorrer todas as colunas. Excluir um de dois mundos preserva integralmente o outro.
- [ ] Interromper o worker durante o nascimento e conseguir retornar ao menu. Repetir os testes
      do M33 após a extração do fluxo de abertura.
- [ ] Passar em testes, lint, build e tamanho, com o mesmo resultado local e no CI para o limite
      de 350 KB. Confirmar que um limite menor que o tamanho medido falha. Repetir `smoke`,
      `smoke:mods`, `ui:fit` e `bench:ui` (até 600 ms por ação com CPU 6× mais lenta).

---

## Testes obrigatórios (a manter verde desde M1)

| Tipo | O que cobrir |
|---|---|
| **Unit (vitest)** | matcher de receitas (incluindo espelhamento e deslocamento), paleta de chunk (set/get com todos os `bitsPerBlock`), serialização round-trip, flood fill de luz, fórmula de tempo de quebra, greedy meshing (contagem de quads em casos conhecidos), splines de terreno |
| **Determinismo** | mesma seed → mesmo chunk, gerado em qualquer ordem e com qualquer número de workers |
| **Performance (CI)** | benchmark de meshing e de geração com limites que falham o build se regredirem > 20% |
| **Smoke (Playwright)** | carregar a página, criar mundo, andar 10 s, quebrar um bloco, salvar, recarregar, verificar que o bloco continua quebrado |
| **Memória** | rodar 10 min com render distance 8 e afirmar que o heap não cresce monotonicamente |
| **Manual, todo marco** | celular de referência T0, Chrome e Firefox, desktop Linux/Windows, tela de 320 px |

## Critérios de "pronto" do projeto

1. Abre em < 5 s numa conexão 3G e < 350 KB.
2. 30 FPS em celular de 2016 com render distance 4.
3. Um jogador consegue jogar 2 horas sem crash, sem perda de progresso e sem travas.
4. Nenhum asset de terceiros no repositório.
5. Todos os controles funcionam por toque, teclado e gamepad.
