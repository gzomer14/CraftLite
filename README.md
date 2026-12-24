# CraftLite

Este repositório contém **a especificação completa** de um jogo de mundo aberto em voxels para
navegador — um jogo de minerar-e-construir que roda em praticamente qualquer máquina, incluindo
celulares antigos — e a **implementação em andamento**.

**Estado atual: os oito marcos, de M0 a M7, estão concluídos; o M8 — acabamento visual — fechou
em 2026-09-17 e foi validado em aparelho no mesmo dia; e o M11 e o M13 fecharam em 2026-09-22.** A avaliação
completa daquele dia achou 13 itens que os documentos normativos pediam e o código não tinha, e o
M11 os entregou com mais quatro achados no caminho: plantas que não cresciam (a madeira não era
renovável), blocos que não queimavam, água que apagava lava e o jogador nascendo no mar. Há agora um
smoke test de navegador (`npm run smoke`), e o M13 reorganizou o código (a `Session` e o `main.ts` perderam
dois terços) e deu 16 cores à lã e à cama; os dois foram validados em aparelho em 2026-09-23. O **M12** fechou
no mesmo dia e foi validado em aparelho: culling por conectividade, faces viradas para a câmera,
vizinhança de malha montada no worker e luz que atravessa a borda do chunk. Em seguida o **M9** deu
gente ao mundo: aldeões com ofício que trabalham de dia, entram em casa ao entardecer e dormem na
cama; troca por esmeralda; aldeia com caminhos, hortas e sino; golem de ferro e reputação —
validado em aparelho. O **M10** deu ao jogador como se localizar: bússola e relógio com o mostrador
girando, mapa explorado, marcadores na borda da tela, estatísticas, espectador no Criativo, e os
itens no chão passaram a ir para o save — validado em aparelho. O **M14** (2026-09-24) mexeu na água
e na paisagem: ver de dentro da água e da lava, rios que descem até o mar, pesca, o afogado, a lua
com oito fases, a cor da grama, da folha e da água por bioma (com floresta de bétula, planície
florida e pântano) e a selva — e no caminho pôs o sol no céu de dia, que desde o M1 passava a
meia-noite a pino — validado em aparelho. O **M15** abriu a oficina: bigorna (consertar, juntar,
livro encantado, dar nome), reparo na grade, o livro encantado saído da mesa, e o circuito
mexendo em item — funil, dispensador, liberador, comparador e observador — validado em aparelho.
O **M16** deu um fim à jornada: a fortaleza do Nether com o blaze, poções no suporte de preparo, o
olho do ender, a fortaleza da superfície com a sala do portal, o End, o dragão com os cristais, o
ovo e os créditos — e a bruxa. Ainda não visto em aparelho. O **M17** (2026-09-25) abriu o jogo
para quem não lê português: menu **Idioma** com inglês (segue o aparelho por padrão), uma dica na
linha do alto do HUD que ensina do primeiro tronco à picareta de pedra com o gesto do aparelho na
mão, e a seed em código curto (`03NQ-K8NH`) para copiar e colar. O **M18** pôs a casa em ordem
(módulos grandes cortados por papel, memória de áudio com folga) e o **M19** fechou as pontas
soltas: enderman no End, o dragão que quebra, sopra e morre devagar, as ilhas de fora do End com
o portal de passagem, e o tint de bioma no WebGL1. M16 a M19 ainda não vistos em aparelho — o
roteiro está no doc 15 §6. O **M21** (2026-09-27) abriu o jogo a **mods**: cada mod é uma pasta em
`src/mods/`, escrita a pedido, que o jogador liga e desliga na tela **Mods** do título. Sem mod
ligado, a página baixa o mesmo arquivo único de antes — o build e um smoke test de navegador
(`npm run smoke:mods`) cobram isso —, e o primeiro mod, o de exemplo, traz um cristal que brilha e
cura quem fica em cima. O **M20**, multijogador só na rede local (celular com computador, sem
servidor), começou pela prova de conexão: a página `rede.html` liga dois aparelhos trocando um QR ou
um código em texto e mede a ligação. Ela passou em aparelho em 2026-09-27: celular e computador na mesma
rede se ligaram em ~0,1 s, com ~4,5 ms de ida e volta. **No mesmo dia, entrou no jogo:** pausa →
*Abrir para a rede local* no dono do mundo, título → *Entrar numa sala* no outro aparelho, troca de
QR (câmera no celular, webcam no computador, com um leitor de QR escrito aqui) e o convidado entra
no mundo do anfitrião — blocos nos dois sentidos, o boneco do outro, os mobs, e o convidado salvo
**no aparelho do anfitrião**, sem deixar mundo nenhum no dele. Jogar sozinho não baixa nada disso.
Testado em aparelho no mesmo dia (a ligação e o save do convidado passaram). Na segunda volta
entraram:
- nome em cima de cada jogador e chat;
- mobs que miram e ferem o convidado, e apanham dele;
- baú e fornalha para o convidado;
- dormir juntos;
- texto de placa.

Na terceira volta, a sala passou a seguir o anfitrião entre dimensões: ele atravessa o portal e
todos vão junto. O anfitrião mantém o mundo rodando em volta de cada convidado, e o boneco mostra
o item na mão.

**Integridade dos mundos (M33, 13/12/2026).** Se a leitura falhar, use **Tentar de novo**.
O jogo espera a restauração antes de salvar. Portais preservam os dados de cada dimensão e
uma importação interrompida é desfeita pelo IndexedDB. Arquivos `.clw` das versões 1 a 3
continuam abrindo.

**Inventário e fabricação (M34, 13/12/2026).** Ao reabrir o mundo, os itens no cursor, na
grade de criação, na bigorna e na mesa de encantamento voltam à mochila. O excedente fica
aos pés do jogador. Shift só fabrica o que couber por inteiro e pilhas com nomes diferentes
permanecem separadas.

**PWA e multiplayer (M35, 13/12/2026).** Se uma atualização falhar, o jogo conserva a versão
offline anterior. Sem endereço local disponível, a sala orienta a conferir o Wi-Fi e permite
tentar de novo. Trocar duas pilhas que só diferem pelo nome também dispara o salvamento do
convidado na próxima conferência de um segundo.

O [plano de estabilização](docs/14-roadmap.md#estabilização-antes-do-m27) segue com a manutenção
técnica (M36). O M22 continua em paralelo com os testes em aparelhos reais.

**Bichos (M27, 24/12/2026).** Cavalo que se doma montando e se conduz com sela, gato que espanta o
creeper, coelho, bacalhau e salmão nadando. Faltam a guia e a etiqueta de nome.

**Roteiro de outubro (2026-10-19).** Uma avaliação geral, ao retomar o projeto, montou o roteiro
M22–M31 no doc 14: validar em aparelho e declarar o MVP (M22), corrigir os defeitos que ela achou
(M23), pôr a casa em ordem (M24), abrir folga de atlas, bundle e áudio (M25) e, com ela, conteúdo
novo — fogueira e caldeirão, bichos, templos e fundo do mar, invasão de saqueadores (M26–M29) —,
a segunda volta da sala (M30) e o horizonte para aparelhos fortes (M31). O **M23** fechou no mesmo
dia: o save não perde mais coluna quando a gravação falha, a cota cheia abre uma tela que pausa e
oferece apagar outros mundos, mob pega fogo no fogo e apaga na água com a chama à vista, a mochila
cabe num celular fraco deitado, e o canto de escada, que saía trocado, ficou certo. O **M24** pôs a casa
em ordem: nenhum módulo de código passa de 700 linhas (e um teste cobra), o doc 15 voltou a ser
uma foto curta, e todo pull request passa pelos testes e pelos smokes no CI. O **M25** abriu a
folga: o inglês e as telas raras saíram do arquivo principal (em português o jogo abre com 50 KB
de sobra no orçamento), as vozes dos mobs são geradas na primeira vez que o mob faz som, e o atlas
passou a caber 512 texturas. O **M26** trouxe o aconchego: fogueira que assa sem combustível e
solta fumaça, caldeirão, lanterna, vaso de flor, moldura de item, tronco descascado, e terracota e
concreto nas dezesseis cores.

**Interface nova (M32, 2026-10-20).** A pedido do usuário — menus carregados, "Fechar" em toda
parte, janelas que rolavam no celular —, todas as telas foram refeitas num visual só (azul-noite,
verde e dourado): nenhuma rola num celular deitado, o ✕ e o toque fora fecham, cada tela tem uma
ação principal verde, todo botão tem ícone e palavra. O JOGAR do título continua o último mundo,
a pausa virou ladrilhos e as opções, abas. Um teste (`npm run ui:fit`) abre as 27 telas em
640×360 e 844×390 e falha se alguma rolar. Com o celular em pé, o jogo não abre: um aviso pede
para girar o aparelho desde o carregamento.

- **M0 — esqueleto:** Vite + TypeScript strict, renderer WebGL2 próprio com fallback WebGL1,
  detecção de tier, loop de 20 Hz com interpolação, gerador procedural de texturas alimentando um
  `TEXTURE_2D_ARRAY`, overlay de debug.
- **M1 — mundo visível:** chunks paletizados, geração por splines com 10 biomas, cavernas e
  8 minérios, greedy meshing binário com AO em Web Workers, pipeline por prioridade, frustum
  culling, céu com gradiente e fog.
- **M2 — jogador e interação:** física com as constantes do doc 06 (sweep AABB, auto-step,
  atrito), raycast DDA com contorno de seleção, quebrar com tempo/estágios/partículas, colocar
  com rotação, hotbar de 9 slots, iluminação por flood fill incremental, ciclo dia/noite.
- **M3 — mobile jogável:** controles de toque completos (joystick flutuante, câmera por arraste,
  modos A e B), multitoque real por `pointerId`, HUD com safe areas, tela cheia e trava de
  orientação, opções persistidas, gamepad, e PWA instalável que funciona offline.
- **M4 — sobrevivência:** inventário de 46 slots com todas as interações do doc 08 §3.5,
  crafting 2×2 e 3×3 com matcher shaped/shapeless e **livro de receitas** com busca e
  auto-preenchimento, fornalha, baú e baú duplo, ferramentas com durabilidade, vida/fome/morte,
  itens no chão, fluidos, **sprites de item** (bloco em isométrica, resto por máscara),
  **inventário criativo** com abas e busca, **telas de título, mundos e opções**, e o
  **save em IndexedDB ligado de ponta a ponta**: autosave, saída segura e recarga do que mudou.
- **M5 — vida no mundo:** 12 mobs com modelo de caixas, skin procedural e animação por senoides;
  IA declarativa por goals com pathfinding A* orçado (200 nós, 2 buscas por tick) e fallback de
  steering; spawn/despawn com caps por tier; combate com dano, empurrão, cooldown por arma e
  invulnerabilidade; armadura nos 4 slots com a fórmula do doc; creeper que explode, esqueleto que
  atira, slime que se divide, enderman que teleporta, lobo que se doma com osso; cama que define o
  renascimento e pula a noite; **áudio sintetizado no boot** (60 sons + música procedural), e **árvores e plantas por
  bioma** — sem elas não há madeira e o jogo não começa.
- **M6 — profundidade:** **agricultura** (enxada, terra arada com umidade, trigo, cenoura e batata
  com 8 idades) e **reprodução de animais**; **geometria de forma** — laje, escada, cerca, portão,
  alçapão, porta, placa, quadro, escada de mão e trilho como listas de caixas, com o desenho e a
  colisão lendo a **mesma** tabela; **experiência** (orbes vindos de minério, mob e fornalha, com
  barra e nível no HUD) e **encantamento** (mesa que conta as estantes, três ofertas pagas em
  níveis e lápis-lazúli, 8 encantamentos guardados como 3 bits cada dentro da pilha);
  **estruturas** (dungeon com spawner e baús, mina com trilhos e teias, aldeia com poço, casas e
  aldeões, e ravinas); **clima** (chuva e tempestade determinísticas pela seed, que escurecem o céu
  e deixam hostil nascer de dia) e **8 fases da lua**; **arco, escudo e barco**; e **conquistas**
  com toast no canto e lista no menu de pausa.
- **M7 — extras:** **redstone** — pó com 15 níveis de energia, alavanca, botão,
  placa de pressão, tocha inversora, repetidor com quatro atrasos, lâmpada, bloco de redstone e
  pistão (comum e pegajoso, empurrando até 12 blocos). O circuito é uma fila incremental drenada
  dentro do mesmo tick, com teto duro: o fio inteiro acende no tick em que a alavanca é puxada, e
  um oscilador patológico custa um frame ruim, nunca uma trava. E o **Nether**: dimensão própria com
  gerador de salões sobre um mar de lava, portal de obsidiana aceso com isqueiro, escala 1:8 que o
  torna um atalho de viagem, save separado por dimensão, água que evapora, névoa vermelha sem ciclo
  de dia, e dois mobs — o porco zumbi e o **ghast**, que voa e atira bola de fogo a 30 blocos. Só
  uma dimensão fica carregada por vez: atravessar grava, descarrega e recarrega, porque num aparelho
  de 2 GB manter as duas seria pagar o dobro por nada. E os **trilhos**: o trilho descobre a própria
  forma olhando os vizinhos — reta, curva ou rampa —, o motorizado empurra quando energizado e freia
  quando não, o detector vira fonte de redstone com carrinho em cima, e o **carrinho de mina** anda
  preso à linha sem uma única consulta de colisão. E **import/export de mundos**: um arquivo `.clw`
  com todas as dimensões, os baús e os veículos, que leva o mundo do celular para o computador sem
  passar por servidor nenhum. O multijogador P2P **saiu do escopo** deste marco por decisão do
  projeto, e voltou como M20, só na rede local.
- **Dois estilos de textura**, ambos gerados por código e trocáveis em Opções → Vídeo. O
  **Clássico** é o procedural cru; o **Nítido** passa cada ladrilho por relevo direcional, realce,
  tom e chanfro de borda, e transforma as máscaras de item em sólidos iluminados — mesma silhueta
  quadriculada, com volume, especular por material e contorno. Não é resource pack e não baixa
  nada: são os mesmos desenhos, iluminados. Custo em jogo: zero dos dois lados, porque só muda os
  bytes gerados no boot.
- **Acabamento pós-M7:** a tabela de Vídeo e a de Acessibilidade do doc 08 ficaram inteiras —
  distância de simulação, gráficos Rápido/Bonito, **nuvens** (um plano no céu com a forma feita no
  shader, uma draw call), partículas, névoa, iluminação suave, balanço da câmera, contador de FPS,
  vsync, modo daltônico, contorno em alto contraste, distorção e flashes do céu. Mais **teclas
  remapeáveis**, **nove sliders de som** (o motor ganhou os barramentos que faltavam), **fogo que se
  espalha** — o `flammable` da tabela de blocos estava lá desde o M1 sem ninguém lendo —, o
  **morcego**, o **boneco do jogador** no inventário, **miniatura e tamanho** na tela de mundos,
  **canto de escada** e **som no resource pack**.
- **M8 — presença dos objetos:** o acabamento que faltava, e a causa dos três sintomas era uma só.
  A posição do vértice era guardada em **meios-blocos**, então toda caixa mais fina que 0,5
  colapsava no arredondamento: poste de cerca e grade de vidro **não tinham geometria nenhuma**, e
  porta, alçapão, botão e alavanca eram planos de espessura zero. A precisão foi para **1/16 de
  bloco sem sair dos 8 bytes por vértice** — e com ela vieram a **tocha de verdade** (poste com
  brasa, inclinada quando presa na parede, soltando fagulha), a **porta e a cama de duas células**,
  o **item na mão extrudado** (a espada tem lado, e a lateral da lâmina tem a cor da lâmina) e o
  **contorno do bloco mirado do tamanho da peça**. Blocos de duas células são uma linha na tabela:
  quem garante que as duas metades morrem juntas mora no `setBlock`, então vale para o creeper, o
  fogo e o pistão sem nenhum deles saber que porta tem duas metades.
  Na segunda passada do marco vieram o **vidro** — que não estava fosco, estava **invisível**: a
  textura tinha alfa 0,28 e o passe recortado descarta tudo abaixo de 0,5, então nenhum pixel dela
  chegava à tela —, a **escada de mão**, que era decoração e agora se escala, o **baú** com corpo,
  tampa e tranca, a **fornalha** que acende a boca e ilumina em volta enquanto queima, e a **porta**
  nas outras madeiras.
  Na terceira passada, o **sprite do inventário passou a seguir a forma do bloco**: ele desenhava
  sempre um cubo, e cerca, laje, placa, alçapão, escada e portão, todos de tábua, eram o mesmo
  desenho no slot. A silhueta agora sai da mesma lista de caixas que o mundo desenha e que a física
  colide, e planta e trilho aparecem como o próprio ladrilho. Junto foram embora as texturas
  emprestadas — abóbora e melancia eram **literalmente** `block/oak_planks` —, a fornalha ganhou
  boca e grelha, e o baú deixou de ser confundível com a bancada.
  A quarta passada fechou o marco: **placa com texto escrito pelo jogador** (fonte 5×7 gerada por
  código, com acento por composição, desenhada no mundo num passe de um quad por glifo), **quadro
  com quatro telas** escolhidas pela posição do bloco, **oito cores** de lã, cama e corante saindo
  de uma tabela só — a cama colorida não custou uma linha de lógica, porque dormir e morrer em duas
  metades saem da forma e do `multi` — e a **tampa do baú que abre**, que o roteiro dava como
  impossível sem um formato de vértice novo: o mesher já escreve quad de quatro cantos arbitrários
  desde a tocha torta, e o formato guarda posição, não transformação.
  Depois de ir a campo, a placa voltou para a bancada duas vezes: a tábua dela era a de carvalho com
  três linhas de rabisco — a "escrita" ilegível que fazia o olho reconhecer uma placa **quando não
  havia texto de verdade** —, e o rabisco virou justamente o ruído que escondia o que o jogador
  escreveu. Agora ela é a única superfície do jogo desenhada para servir de **fundo de leitura**
  (luminância média 172 com desvio 4,7, contra 118 e 25,9 da tábua comum). E o editor, que era um
  campo por linha, virou **um campo só**: `Enter` quebra onde o jogador quiser, o resto desce por
  palavra, e uma prévia mostra exatamente o que a placa vai dizer.
- **Terreno, pós-M8:** as montanhas eram **pilares verticais**. A altura do bioma entrava em degrau
  — 29 blocos de desnível em um bloco entre montanha e planície —, o que o doc 03 §4.3 já previa
  ("sem isso, aparecem paredes retas entre biomas") e que o código nunca implementou; e o teto do
  mundo era um `clamp` duro em que 54% das colunas de montanha batiam, achatando a cordilheira num
  platô. Com a média 5×5 e um teto macio, o maior degrau entre colunas vizinhas caiu de **37 para
  6 blocos** e nenhuma coluna encosta mais no teto, sem custo de geração.
- **Controle:** DualSense, DualShock 4, Xbox e Switch Pro reconhecidos por fabricante/produto —
  o que muda entre eles é sobretudo o **nome do botão**, e o jogo passa a dizer `✕ ○ □ △` a quem
  segura um controle da Sony. Mapeamento completo do doc 09 §3, e **os menus navegáveis por
  gamepad**, sem o que não dá nem para entrar num mundo só com o controle na mão. Funciona por cabo
  ou Bluetooth, no computador e no celular. Nos menus o controle vira mouse: o direcional anda pela
  **geometria da tela** e não pela ordem do documento, o **analógico direito é um cursor** que
  aponta direto na casinha desejada, e o gatilho esquerdo vale **clique direito** — que é o que
  permite pegar metade de uma pilha.

Abre em **2,8 s em 3G rápido** (critério: < 5 s) e aguentou **92 min de voo contínuo sem um
erro**, com o heap estável e o anel de chunks fixo em 489 colunas ao longo de 67 mil blocos — os
dois medidos por `npm run slow-network` e `npm run soak`, que dirigem um Chrome de verdade.

**306 KB gzip** no total em português e 319 KB em inglês (código + worker + HTML + service worker; o pacote do inglês só baixa para quem joga em inglês, e o que só baixa com mod ligado, com sala aberta ou numa tela rara fica à parte), zero assets baixados
além de dois ícones de PWA de 6,7 KB, gerados por código.

Validado em aparelho alvo (**Galaxy J7 Metal**, Android 7, 2 GB, Mali-T830) em 2026-09-12:
**60 FPS com render distance 4**, escala de resolução em 1,00 e 2,7 ms de render num orçamento
de 33,3 ms — o dobro do alvo de 30 FPS. Voo contínuo, 15–20 mobs, chuva e travessia de biomas
sem queda de quadro; heap estável em 20 MB.

## Rodar

```bash
npm install
npm run dev        # servidor de desenvolvimento
npm test           # 2723 testes (vitest)
npm run build      # build de produção com typecheck
npm run size       # relatório de tamanho; falha se estourar o orçamento
npm run smoke      # abre o jogo num Chrome headless e joga o roteiro do doc 14 (precisa do build)
npm run smoke:pwa  # abre um mundo offline em PT e EN após uma atualização com erro e outra completa
npm run smoke:ice  # verifica aviso e nova tentativa sem endereço WebRTC local
npm run smoke:mods # liga e desliga o mod de exemplo e confere que o jogo sem mod baixa um arquivo só
npm run smoke:net  # dois Chrome se ligam pela página de prova de rede (rede.html)
npm run smoke:room # dois Chrome jogam juntos: sala, blocos, nome, chat, baú, mobs, Nether, convidado salvo no anfitrião
npm run smoke:camera # o leitor de QR próprio lê o QR da sala por uma webcam falsa
npm run bench:ui   # toque nas telas de inventário com a CPU 6× mais lenta (orçamento de 600 ms)
npm run ui:fit     # abre as 27 telas em 640×360 e 844×390 e falha se alguma rolar (M32)
npm run icons      # regenera os ícones do PWA
```

**Teclado e mouse:** clique para jogar, `WASD` mover, `Espaço` pular, `Shift` agachar,
`Ctrl` ou `W` duas vezes correr, botão esquerdo quebrar **ou atacar o mob mirado**, direito colocar (e usar cama,
baú, bancada, fornalha), botão do meio copiar bloco, `1`–`9` e roda do mouse trocam de item,
`E` inventário, `Esc` pausa, `F3` debug, `F11` tela cheia (no Chrome, com o teclado travado para
o jogo: `Ctrl`+`W` deixa de fechar a aba), `T` chat numa sala. Espaço duas vezes alterna o voo no
criativo.

**Som:** o áudio só liga no primeiro clique ou toque (política de autoplay do navegador) e é
todo sintetizado no boot — nada é baixado. Volume, música e legendas de som ficam nas opções.

**Toque:** metade esquerda é o joystick flutuante (empurrar até o limite por 300 ms corre);
metade direita gira a câmera. Toque curto coloca, toque longo quebra, e o raycast parte do dedo
(Modo A). O Modo B, com botões dedicados de quebrar/colocar e mira no centro, fica nas opções.
Três dedos abrem o debug.

**Gamepad:** analógicos para mover e olhar, `A` pular, `B` agachar, `X` colocar, `RT` quebrar,
`LB`/`RB` rolam a hotbar.

**Parâmetros de URL:** `?seed=texto` pula o menu e entra direto num mundo com essa seed;
`?mode=creative` começa no criativo; `?gl1` força o caminho de fallback WebGL1. Sem parâmetro, o
jogo abre na tela de título, com a lista de mundos salvos.

## Por onde começar

👉 **[docs/15-status.md](docs/15-status.md)** — o estado real do código: o que está pronto, o que
ficou pendente, o que depende de quê e qual é o próximo passo. É o primeiro arquivo a ler para
retomar o desenvolvimento. O histórico de alterações por sessão fica em
**[docs/16-auditoria.md](docs/16-auditoria.md)**, e a rotina que mantém os dois em dia está em
**[CLAUDE.md](CLAUDE.md)**.

👉 **[PROMPT.md](PROMPT.md)** — o prompt mestre, com a especificação e o plano de marcos (§12).
Entregue este arquivo, junto com a pasta `docs/`, a quem for implementar do zero.

## O que está definido

| | |
|---|---|
| **Alvo** | 30 FPS em Android de 2016 com 2 GB de RAM (medido: **60**); 60+ no desktop |
| **Bundle** | < 350 KB gzip, **zero assets baixados** (texturas e sons gerados por código) |
| **Stack** | TypeScript + Vite + WebGL2 puro, **zero dependências de runtime** |
| **Escopo do MVP** | mundo infinito, 10 biomas com árvores e plantas, cavernas, 8 minérios, 68 blocos, crafting 2×2/3×3, fornalha, baús, vida/fome/armadura, 12 mobs com IA, combate, cama, dia/noite, som procedural, saves locais, controles de toque completos |
| **Documentos** | 15 docs normativos + 14 wireframes SVG |

## Estrutura

```
PROMPT.md               ← o prompt mestre
src/
  main.ts                   bootstrap, detecção de device, wiring do loop
  core/                     loop 20 Hz, math, noise, rng, tier, events, zip
  data/                     tabelas declarativas: blocos, biomas, texturas, mobs, modelos, skins
  world/                    chunks, mundo, pipeline, vizinhança, física, raycast, luz
    gen/terrain.ts          splines, biomas, cavernas, ravinas, minérios, luz do céu
    gen/decorate.ts         árvores e plantas por bioma
    gen/structures.ts       dungeon, mina e aldeia a partir de peças declarativas
    mesh/greedy.ts          greedy meshing binário com AO
    mesh/shapes.ts          formas não-cubo como caixas (desenho e colisão)
  workers/                  protocolo tipado + worker de chunk (e o worker com mods)
  mods/                     mods (M21): tipos, catálogo, carregadores, ponto de entrada; um mod por pasta
  net/                      rede local (M20): sinal, QR (gerador e leitor), ligação WebRTC, sala, convidado, página de prova
  render/                   gl, atlas, texgen, mesh, terrain, sky, selection, particles,
                            entityatlas, skingen, mobrender, pack (resource pack do jogador)
  entity/                   jogador, itens no chão, orbes de XP, barcos, mobs (store, spawn,
                            projéteis), ai/
  game/                     sessão, inventário, crafting, contêineres, sobrevivência, drops,
                            combate, explosão, cama, dia/noite, agricultura, XP, encantamento,
                            clima, conquistas
  audio/                    síntese procedural, motor de vozes, música
  save/                     IndexedDB, serialização de chunk, autosave, arquivo `.clw`
  input/                    controls (camada única), keyboard, mouse, touch, gamepad,
                            navegação e cursor de interface
  ui/                       HUD, controles de toque, tela cheia/orientação, debug
    screens/                título, mundos, opções, texturas, mods, pausa, morte
    containers/             inventário, bancada, fornalha, baú, mesa de encantamento,
                            livro de receitas, criativo
public/                     manifest, service worker, ícones do PWA
tests/                      2723 testes, incluindo orçamento de performance e de luz
scripts/size-report.mjs     orçamento de bundle (falha o build se estourar)
docs/
  00-visao-geral.md         escopo, tiers de hardware, princípios
  01-arquitetura-tecnica.md stack, pastas, threads, renderer
  02-orcamento-performance.md budgets numéricos, greedy meshing, AO, anti-GC
  03-mundo-e-geracao.md     ruído, splines, biomas, cavernas, minérios, fluidos
  04-blocos.md              tabela de 68 blocos
  05-itens-e-receitas.md    itens, tiers, comida, receitas, fundição, drops
  06-jogador-e-fisica.md    constantes de movimento, colisão, quebra, vida, fome
  07-mobs-e-ia.md           mobs, goals, pathfinding, spawn, animação
  08-interface-ui.md        todas as telas, paleta, interações de slot
  09-controles-mobile.md    toque, gestos, teclado, gamepad
  10-audio.md               síntese procedural de som e música
  11-persistencia-e-saves.md IndexedDB, formato de save, PWA
  12-multiplayer.md         ganchos de arquitetura, protocolo P2P
  13-assets-e-arte.md       texturas procedurais, sprites, fonte, licença
  14-roadmap.md             marcos com checklist e critérios de aceite (M0–M21 com só o M20 aberto; M22–M31 propostos)
  15-status.md              estado real: status por marco, pendências, próximo passo
  15-historico.md           o doc 15 inteiro até 2026-10-19: o porquê de cada volta de cada marco
  16-auditoria.md           histórico por sessão, com grid de arquivos
  mockups/                  14 wireframes SVG + generate.py
```

Regenerar os wireframes:

```bash
python3 docs/mockups/generate.py
```

## Originalidade

Projeto independente, sem afiliação com nenhuma empresa de jogos. O que é reproduzido são
**mecânicas e convenções de layout** — arte, som, nome, logo, fonte e textos são criações originais
geradas por código. Nenhum asset de terceiros entra no repositório.
Detalhes em [docs/13-assets-e-arte.md](docs/13-assets-e-arte.md).
