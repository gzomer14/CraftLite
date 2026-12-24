# 15 — Status do projeto

> **Este é o documento de entrada de qualquer sessão de desenvolvimento.**
> Quem chega sem contexto lê este arquivo primeiro: ele diz o que está pronto, o que está aberto e
> qual é o próximo passo. **É uma foto**, não um diário: o porquê de cada decisão antiga, volta a
> volta, está no [histórico](15-historico.md); o que mudou em cada sessão, arquivo a arquivo, no
> [16-auditoria.md](16-auditoria.md).
>
> Os documentos 00 a 14 são **normativos**: descrevem o que o jogo deve ser. Este é **descritivo**:
> reflete o código de hoje e é atualizado ao fim de cada entrega.

**Última atualização:** 2026-12-24 18:28 UTC — **os bichos do M27** (última das quatro entregas da revisão
de 24/12 pedidas pelo usuário). Do M27 faltam a guia e a etiqueta de nome.
O M35 segue como o último marco implementado; no código vem o M36 e, em aparelhos físicos, o M22.
Veja os [critérios de aceite no roadmap](14-roadmap.md#estabilização-antes-do-m27).

---

## 1. Panorama

| Marco | Entrega | Status | Pendências |
|---|---|---|---|
| **M0** Esqueleto | Vite + TS, WebGL2/1, tier, loop 20 Hz, texturas procedurais, debug | ✅ concluído | — |
| **M1** Mundo visível | chunks paletizados, ruído + splines, 10 biomas, cavernas, minérios, greedy meshing, frustum culling, céu e fog | ✅ concluído | — |
| **M2** Interação | física do jogador, raycast, quebrar/colocar, hotbar, luz por flood fill, dia/noite | ✅ concluído | — |
| **M3** Mobile | toque completo, HUD responsivo, presets por tier, escala dinâmica, PWA offline | ✅ **validado em T0 real (J7 Metal): 60 FPS, RD 4, escala 1,00, heap estável** | — |
| **M4** Sobrevivência | inventário 46 slots, crafting, fornalha, baú duplo, ferramentas, vida/fome, itens no chão, fluidos, save ligado, telas de mundo e opções, sprites de item, livro de receitas, inventário criativo | ✅ concluído | — |
| **M5** Vida no mundo | 12 mobs com IA/animação/spawn, combate, armadura, cama, som procedural, árvores e plantas | ✅ concluído | — |
| **M6** Profundidade | agricultura, reprodução, XP, encantamento, estruturas, clima, arco, conquistas | ✅ concluído | — |
| **M7** Extras | redstone, Nether, trilhos, import/export, resource pack | ✅ concluído | multijogador P2P fora de escopo (ver abaixo) |
| **Acabamento** pós-M7 | tabela de Vídeo e Acessibilidade completas, teclas remapeáveis, 9 sliders de som, fogo que se espalha, morcego, boneco do jogador, miniatura e tamanho do mundo, canto de escada, som no resource pack | ✅ concluído | **nada disso foi visto em aparelho ainda** |
| **Controle** pós-M7 | perfis por família (DualSense, DualShock 4, Xbox, Switch Pro), mapeamento completo do doc 09 §3, navegação de interface por gamepad, opções de analógico | ✅ concluído | — |
| **Controle, 2ª passada** | `□` abre a mochila, botão e intenção viraram tabelas separadas, navegação espacial nos menus, cursor no analógico direito, clique direito no gatilho esquerdo | ✅ validado com DualSense por Bluetooth | — |
| **Controle, 3ª passada** | direcional ←/→ troca o item da mão; painel de teste de controle em Opções | ✅ concluído | causa achada e fora do jogo — ver §3 |
| **Controle, 4ª passada** | navegação quieta até o controle ser empurrado, anel de foco próprio, só o que está desenhado entra na travessia | ✅ concluído | — |
| **Modo de jogo** | trocar entre Criativo e Sobrevivência no mesmo mundo, pela pausa, com o modo guardado no save | ✅ concluído | — |
| **HUD** | coxa de frango desenhada no lugar do retângulo da fome; vida, ar, fome e armadura somem no Criativo | ✅ concluído | — |
| **Câmera** | rotação lida por quadro desenhado, não no tick de 20 Hz | ✅ concluído | — |
| **Toque, Modo A** | dedo que girou a câmera deixa de ser candidato a quebrar | ✅ concluído | — |
| **M8** Presença dos objetos | vértice em 1/16 de bloco, tocha de verdade, porta e cama de duas células, item na mão com volume, contorno do tamanho da forma, vidro visível, escada que escala, baú e fornalha acesa, placa com texto, quadro com arte, oito cores de lã e cama, tampa de baú que abre | ✅ **validado em campo em 2026-09-17** | — |
| **Terreno** pós-M8 | blend 5×5 do `heightOffset` de bioma e teto macio: a parede de 29 blocos entre montanha e planície virou encosta, e o platô chapado em Y=124 virou cordilheira | ✅ **validado em campo** | muda o terreno gerado: **mundo antigo ganha costura** (ver §4) |
| **Placa, 2ª passada** | tábua lisa e clara no lugar da tábua de carvalho com rabisco, e um campo de texto só com quebra de linha interpretada | ✅ concluído | — |
| **M9** Gente no mundo | aldeão com rotina e troca, aldeia de verdade, golem, reputação | ✅ **validado em campo em 2026-09-24** | — |
| **M10** Saber onde se está | bússola, relógio, mapa, marcador, estatísticas, espectador, itens no chão no save | ✅ **validado em campo em 2026-09-24** | — |
| **M11** O que os documentos já pediam | areia que cai, pedregulho de lava, balde, tesoura, ovelha colorida, planta que cresce, efeitos de status, comidas e estruturas que faltavam, nascimento em terra firme, smoke test | ✅ **validado em campo em 2026-09-23** | — |
| **M12** O mundo chega antes do jogador | culling por conectividade e por direção de face, cópia de vizinhança fora da thread principal, luz na borda do chunk | ✅ **validado em campo em 2026-09-23** | preset do T0 não revisto (sem T0 na mão) — §3 |
| **M13** Casa em ordem | uso de item como dado, `session.ts` e `main.ts` abaixo de 700 linhas, lã e cama em 16 cores por tint | ✅ **validado em campo em 2026-09-23** | — |
| **M14** Água e paisagem | visão submersa, rios, pesca, afogado, lua com fases, biomas por tint, selva | ✅ **validado em campo em 2026-09-24** | muda o terreno gerado: **mundo antigo ganha costura** (§3) |
| **M15** Oficina | bigorna, reparo na grade, funil, dispensador, comparador, observador | ✅ **validado em campo em 2026-09-24** (depois da 1ª volta corrigida: telas e funil) | — |
| **M16** Um fim para a jornada | fortaleza do Nether, blaze, poções, olho do ender, End, dragão, créditos, bruxa | ✅ concluído em 2026-09-24 | **não visto em aparelho**; End em T0 não medido (§6) |
| **M17** Alcance | menu Idioma (doc 08 §3.11) com `en`, primeira hora guiada, seed compartilhável | ✅ concluído em 2026-09-25 | **não visto em aparelho** (visto no Chrome headless, em pt e en, desktop e celular emulado) |
| **M18** Casa em ordem, 2ª volta | cinco módulos abaixo do teto, memória de áudio com folga, varredura de idioma pelo destino | ✅ concluído em 2026-09-25 | — |
| **M19** Pontas soltas | enderman no End, dragão que quebra, sopra e morre devagar, ilhas de fora e portal de passagem, tint no WebGL1 | ✅ concluído em 2026-09-25 | **não visto em aparelho** (End visto no Chrome headless) |
| **M20** Jogar junto na mesma rede | multijogador por WebRTC só na rede local, sinalização por QR, sem servidor; o mundo e os dados do convidado só no aparelho do anfitrião | 🚧 **no jogo**, ligação e save do convidado vistos em aparelho (2026-09-27); nome, chat, combate, contêineres, cama, placa, dimensões, mundo em volta do convidado — `npm run smoke:room` (21 passos) | aceite do doc 14 é do usuário (M22); duas voltas de código no M30 |
| **M21** Mods | mods escritos no repositório, cada um um pedaço de bundle próprio, ligados e desligados na tela Mods; **desligados, a página baixa um arquivo só, o de antes** (teste e build cobram); mod de exemplo | ✅ concluído em 2026-09-27 | **não visto em aparelho** (visto no Chrome headless); na sala do M20, mods diferentes não entram |
| **M22** Aparelho e MVP | domínio, PWA do J7, aceite do M20, roteiro de campo M16–M21, Firefox e Safari, declarar o MVP | ⬜ proposto em 2026-10-19 | do usuário |
| **M23** Correções verificadas | coluna perdida na gravação, cota cheia (doc 11 §4), coluna corrompida em quarentena, fogo nos mobs e chama visível, dica fora da vida, mochila no T0 deitado, save do convidado, escada em quina de três — e a regra de canto de escada, que estava trocada | ✅ concluído em 2026-10-19 | **não visto em aparelho** (visto no Chromium, desktop e 640×360) |
| **M24** Casa em ordem, 3ª volta | seis módulos cortados por papel (e um teste que cobra o teto de 700), este documento de volta a foto, CI nos PRs com smoke, smoke como root | ✅ concluído em 2026-10-19 | CI **verde** na primeira rodada (PR #9, 3 min); falta vê-lo vermelho num teste quebrado de propósito |
| **M25** Folga para crescer | atlas de 512 camadas (duas páginas quando a GPU pede), inglês e telas raras fora do pedaço do jogo, vozes de mob sob demanda | ✅ concluído em 2026-10-19 | **não visto em aparelho**; as duas páginas nunca rodaram numa GPU de 256 por array |
| **M26** Aconchego | fogueira e caldeirão (doc 00), lanterna, vaso, moldura de item, tronco descascado, terracota e concreto nas 16 cores | ✅ concluído em 2026-10-19 | **não visto em aparelho** (visto no Chromium, de dia e de noite); na sala, moldura e fogueira não viajam (§5) |
| **M27** Bichos | cavalo com sela, gato, coelho, peixes vivos, guia, etiqueta | 🚧 cavalo, gato, coelho e peixes em 2026-12-24 | faltam **guia** e **etiqueta de nome**; não visto em aparelho |
| **M28** Lugares para achar | templos do deserto e da selva, fundo do mar, planalto de terracota, mapa do tesouro | ⬜ proposto em 2026-10-19 | — |
| **M29** Ameaça | invasão de saqueadores, besta, tridente, fantasma noturno | ⬜ proposto em 2026-10-19 | — |
| **M30** Sala, 2ª volta | golpe no boneco, inventário conferido, mods da sala sem tela, PvP opcional, teto de mobs por jogador | ⬜ proposto em 2026-10-19 | depende do aceite do M20 |
| **M31** Horizonte | terreno distante, folhas e água que se mexem — só T1+ | ⬜ proposto em 2026-10-19 | — |
| **M32** Interface nova | um tema só, nenhuma tela rola num celular deitado, ✕ e toque fora no lugar do "Fechar", JOGAR que continua, pausa em ladrilhos, opções em abas — pedido do usuário | ✅ concluído em 2026-10-20 | **não visto em aparelho** (visto no Chromium, em 640×360, 844×390 e 1280×720) |
| **M33** Integridade dos mundos e salvamentos | restauração, dimensões, gravações concorrentes, mapa e arquivos | ✅ implementado em 2026-12-13 | falta validar em aparelho |
| **M34** Correções de inventário e fabricação | cursor, grades temporárias, Shift e pilhas com nome | ✅ implementado em 2026-12-13 | falta validar em aparelho |
| **M35** Estabilidade do PWA e multiplayer | atualização offline, pareamento, save do convidado e testes de rede | ✅ implementado em 2026-12-13 | falta validar em dois aparelhos no M22 |
| **M36** Otimização e manutenção técnica | custo do autosave, limpeza, workers, abertura de mundo e CI | ⬜ planejado | **próximo de código** (§6), antes do M27 |

Legenda: ✅ pronto · 🚧 em andamento · ⬜ não iniciado

O multijogador saiu do escopo do M7 por decisão do usuário (2026-09-13) e voltou como **M20**
(2026-09-27), só na rede local e sem servidor; o doc 12 §2 foi revisto para isso.

---

## 2. Métricas atuais

Em 24/12/2026, os quatro portões confirmaram 2.723 testes em 143 arquivos, lint e build verdes,
327,9 KB em português e 341,6 KB em inglês com gzip. Até o M36, use
`SIZE_BUDGET_KB=350 npm run size` para reproduzir o limite do CI.
O Chromium local confirmou jogo, mods, encaixe, atualização offline e aviso de rede. Sem candidatos
locais neste ambiente, a conexão entre dois navegadores foi verificada no [GitHub Actions](https://github.com/gzomer14/CraftLite/actions/runs/49163986636).
A revisão do mesmo dia mediu 386 ms na pior ação de inventário.
As demais medições são do fechamento do M32 ou da data indicada em cada linha.

| | Valor | Orçamento | Fonte |
|---|---|---|---|
| Bundle (gzip, o jogo sem mod) | **327,9 KB em português** (folga 22,1) e **341,6 em inglês** (inclui 13,6 do pacote `l/`). Antes dos bichos do M27 eram 324,6 e 338,1 KB. Antes da 3ª entrega da revisão de 24/12 eram 323,3 e 336,8 KB. Antes das ferramentas na mão eram 322,5 e 336,0 KB. Antes da 2ª entrega da revisão de 24/12 eram 320,1 e 333,5 KB. Antes das melhorias visuais eram 316,1 e 329,5 KB. Antes da revisão de 24/12 eram 315,6 e 329,1 KB. Antes do M35 eram 315,2 e 328,6 KB. Antes do M34 eram 315,2 e 328,5 KB. Antes do M33 eram 313,8 e 327,1 KB. O M32 somou 8,1 (o CSS das telas e os ícones). Eram 305,7 e 318,7 ao fechar o M26 (+6,1), 299,6 e 312,5 ao fechar o M25, e 311,2 nos dois antes dele (311,0 antes do M24; 308,3 antes do M23; a série completa está no [histórico](15-historico.md)). O orçamento cobra o inglês, o caminho mais pesado | < 350 KB | `npm run size` |
| Pedaço "depois" (`u/`) | **4,8 KB**: exportar e importar mundo, créditos, editor de placa, cota cheia; baixado na primeira vez que se usa uma delas, e no precache (abre offline) | fora do orçamento de abertura | `npm run size` |
| Testes | **2723**, 143 arquivos (2707 antes dos bichos do M27, 2690 antes da 3ª entrega da revisão de 24/12, 2682 antes das ferramentas na mão, 2642 antes da 2ª entrega da revisão de 24/12, 2629 antes das melhorias visuais, 2587 antes da revisão de 24/12, 2582 antes do M35, 2557 antes do M34, 2539 antes do M33, 2524 antes do M32, 2436 antes do M26; 2424 antes do M25; 2423 antes do M24; 2404 antes do M23) | manter verde | `npm test` |
| Smoke test de navegador | **15 passos verdes** com cota cheia, importação interrompida, falha na leitura dos baús, persistência de blocos, Shift, pilhas nomeadas e duas recargas com itens em trânsito | verde | `npm run smoke` |
| Atualização offline (M35) | Após o 503 e após a instalação completa, carregou o terreno e salvou em PT e EN | verde | `npm run smoke:pwa` |
| Sem endereço local (M35) | Anfitrião e convidado recebem aviso e podem tentar de novo sem exibir QR ou código | verde | `npm run smoke:ice` |
| Smoke test da rede (M20.0) | **7 passos verdes** no CI, conexão direta IPv4 entre dois Chrome, ida e volta de 0,30 ms, perda 0/300 e 39,7 MB/s | verde | `npm run smoke:net` |
| Toque nas telas de inventário, CPU 6× mais lenta | **91–268 ms** por ação (abrir o livro de receitas, tocar numa receita, tocar num slot; varia entre rodadas; 233 no pior ao fechar o M25, 142 ao fechar o M26, 335 ao fechar o M32); eram **~3 000 ms** com a folha de sprites como `data:` URL — no J7, 5–10 s | ≤ 600 ms | `npm run bench:ui` |
| Mochila num T0 deitado (640×360) | **cabe sem rolar**, o ✕ à vista (M23; antes o painel ia a 410 px e o botão ficava em 354) | sem rolagem | `npm run bench:ui` |
| Telas num celular deitado (M32) | **27 telas × 2 tamanhos (640×360 e 844×390), nenhuma rola nem corta caixa**: título, as seis abas de opções, mods, texturas, mundos, criar, falhas de lista e abertura, mochila, receitas, bancada, fornalha, baú, encantamento, bigorna, preparo, pausa, conquistas, estatísticas, criativo, morte. Só quatro listas rolam por dentro | nenhuma rola | `npm run ui:fit` |
| Smoke test da sala (M20) | **21 passos verdes** no CI, incluindo blocos, avatares, chat, troca de modo, baú, luz, dimensões, troca de pilhas nomeadas e persistência só no anfitrião | verde | `npm run smoke:room` |
| Bloco do anfitrião no convidado | **10 ms** de mediana entre cinco viagens no CI, de 2 a 16 ms | < 150 ms (aceite do M20) | `npm run smoke:room` |
| Smoke test da câmera (M20) | **3 passos verdes** no CI, leitura do QR inclinado e borrado por webcam simulada em 487 ms | verde | `npm run smoke:camera` |
| Leitor de QR próprio | lê a partir de **~4,1 px por módulo** e com trapézio de até **30%** (borda de cima com 70% da de baixo); falha com 45% e a 3,3 px/módulo; **~10 ms** por quadro de 640×480 no Node (cinco leituras e a foto sintética em 59 ms) | < 120 ms/quadro | `tests/qrread.test.ts` |
| Pedaços da rede (`n/` e `rede.html`) | **32,3 KB**; abrir ou entrar numa sala baixa ~27 KB. Fora do jogo sem sala, dentro do precache (a sala abre sem internet) | sem orçamento (o jogo sem sala é que tem) | `npm run size` |
| Código de pareamento | **119 caracteres** com IP à vista, **138** com mDNS (72 e 84 bytes + CRC); QR versão 7–8, lido pelo OpenCV na captura da página | QR ≤ versão 8 | `tests/net.test.ts` |
| Smoke test dos mods (M21) | **6 passos verdes**: sem mod, **um** arquivo de código; ligar pela tela Mods; o cristal no mundo, com luz 14; desligar volta a um arquivo e apaga a escolha; o mundo pede o mod | verde | `npm run smoke:mods` |
| Pedaços que só baixam com mod (`m/`) | **47,6 KB**: ponto de entrada 1,9, mod de exemplo 0,6, worker com mods 0,4 + o worker de sempre como pedaço, 44,7 | sem orçamento (o jogo sem mod é que tem) | `npm run size` |
| Textos de interface | **~500 chaves**, as mesmas em `pt` e `en` (o compilador cobra); **nenhum literal com cara de português** fora de `data/strings/pt.ts` e dos campos de nome das tabelas | varredura verde | `tests/i18n.test.ts` |
| Geração de chunk do End nas ilhas de fora | **~2,8 ms** (1089 chunks em ~3 s, com o santuário) | < 25 ms | `tests/theend.test.ts` |
| Primeira hora guiada | três troncos de bétula → **picareta de pedra**, só pelo livro de receitas, com a dica andando a cada passo | aceite do M17 | `tests/firsthour.test.ts` |
| Camadas de atlas | **244 de 512** (folga 268; o teto era 256 até o M25) — **244** com o M26 (+21: fogueira, caldeirão 2, lanterna 2, vaso 2, moldura, troncos descascados 10, terracota, terracota tingida e concreto — as 16 cores de cada um saem do tint); **223** com o M16 (+11: verruga, suporte, pedra do End, moldura com e sem olho, portal do End, ovo); **212** com a oficina (+11: bigorna, funil, dispensador, liberador, comparador, observador); 201 com a selva; 194 antes do M14 | folga ≥ 64 (M25) | `tests/atlasroom.test.ts` |
| Memória de áudio | **boot 0,74 MB, pico 2,46** (M25: as vozes de mob nascem na primeira vez que o mob faz som, num orçamento de 1,5 MB que despeja o mob ouvido há mais tempo; a primeira voz do zumbi levou 43 ms no Chromium). Tudo renderizado daria **3,08 MB** com as vozes do M27 (curtas; os peixes usam a da lula); eram **2,924 MB** (M18: taxa exata de Nyquist por receita, teto do teste baixado para 3,2); antes **3,442 MB** com as vozes do blaze, da bruxa, do dragão e do cristal (§5: perto do teto de novo); **3,140 MB** no M15 (3,497 no M14, colado no teto): degrau de ¼ da taxa para som grave, sem tirar nenhum (§4) | < 3,5 MB, folga ≥ 1 MB no pico (M25) | `tests/voicecache.test.ts`, `tests/audio.test.ts` |
| Mapa explorado (M10) | **0,23 ms por segundo de jogo**; 500 blocos = 16 regiões, ~146 KB; voando a 20 blocos/s, zero buraco | < 1 ms/s; ≤ 64 regiões | `tests/journal.test.ts` |
| Geração de chunk | **6,4 ms** (mediana; 6,2 antes do rio) | < 25 ms | `tests/perf.test.ts` |
| Clima do tint de bioma, thread principal | **8–9 µs por chunk** (até 32 por quadro) | < 60 µs | `tests/perf.test.ts` |
| Rio (seed 2, 768×768 blocos) | atravessa deserto e planície; maior degrau **≤ 8** | sem parede | `tests/rivers.test.ts` |
| Pesca | **≥ 10 peixes em 5 min** de jogo, reagindo em 0,3 s | 10 em 5 min (aceite do M14) | `tests/fishing.test.ts` |
| Dragão com os dez cristais | **0,04 ms** no 3º pior de 300 ticks | < 1 ms (aceite do M16) | `tests/theend.test.ts` |
| Cadeia do tronco ao dragão | olho do ender, arco, espada de diamante, obsidiana e as cinco poções alcançáveis só com o que o mundo dá | aceite do M16 | `tests/journey.test.ts` |
| 32 funis movendo item | **0,35 ms** no pior tick (funil + circuito) | < 5 ms (aceite do M15) | `tests/workshop.test.ts` |
| Bigorna e fornalha automática | picareta de diamante encantada **10% → 100%** com 4 diamantes, sem perder o encantamento; baú → funil → fornalha funde **64 de 64** | aceite do M15 | `tests/workshop.test.ts` |
| Geração de chunk do Nether | 5,1 ms (mediana; 3,8 antes de a luz entrar) | < 25 ms | `tests/perf.test.ts` |
| Meshing de section | 0,64 ms (mediana) | < 8 ms | `tests/perf.test.ts` |
| Meshing de um piso de 256 tochas | **1,10 ms** (o pior caso construível da forma nova) | < 2 ms | `tests/perf.test.ts` |
| Ferramenta na mão, pixels sombreados (16:9) | picareta, machado, espada, pá e enxada: **3,8 a 6,6% da tela** (eram 4,3 a 4,7, com o item menor e de perfil); mesma draw call, 192 a 324 vértices | sem crescimento relevante | calculado pela geometria, não medido em GPU |
| Tick de 20 mobs | 0,20 ms | << 50 ms | `tests/mobs.test.ts` |
| Tick de 20 aldeões com rotina (indo para casa) | **0,08 ms** | < 1 ms (aceite do M9) | `tests/village.test.ts` |
| Aldeões que entram em casa ao entardecer | **47 de 47**, em 11 aldeias de seeds diferentes, 2 min de jogo | ≥ 80% no teste | `tests/village.test.ts` (1 aldeia) e medido à mão (11) |
| Tick de circuito (fio de 64) | 0,83 ms | < 5 ms | `tests/perf.test.ts` |
| Tick de fogo (256 chamas, o teto) | **0,03 ms** | < 2 ms | `tests/perf.test.ts` |
| Acabamento do estilo Nítido (atlas inteiro) | **3,0 ms**, uma vez no boot (eram 2,1 com 31 texturas a menos) | < 60 ms | `tests/perf.test.ts` |
| Folha de sprites em volume (32 px) | **36,6 ms**, uma vez no boot (eram 33,9 antes dos corantes e das camas coloridas) | < 200 ms | `tests/perf.test.ts` |
| Maior degrau entre colunas vizinhas | **6 blocos** (eram 37: a parede de bioma) | sem parede vertical | `tests/heightfield.test.ts` |
| Colunas chapadas no teto do mundo | **0%** (eram 10,3% da região, 54,3% das de montanha) | zero | `tests/heightfield.test.ts` |
| Mundo de RD 16 pronto, sem relógio | **51 pumps** (165 antes do M12; eram 1315) | — | `tests/dimensionrace.test.ts` |
| Mundo de RD 16 pronto, orçamento de despacho real (60 FPS) | **183–196 pumps** (415–437 antes do M12) | — | medido à mão, depende do relógio |
| Colunas em 40 ciclos com 4 vagas (RD 8) | **101** (86 antes do M12; eram 44) | — | `tests/dimensionrace.test.ts` |
| Pedido de malha na thread principal | **0,32 ms por coluna** (eram 8 × 0,26 ms de vizinhança em JS) | < 2 ms | `tests/perf.test.ts` |
| Culling por conectividade (RD 8) | busca **0,98 ms** (ao trocar de section), quadro **0,10 ms** | < 8 ms / < 1 ms | `tests/perf.test.ts` |
| Sections desenhadas numa caverna (Y≈21, RD 8) | **29%** das que têm malha no frustum | ≤ 50% (aceite do M12) | `tests/sectioncull.test.ts` |
| Costura de luz de uma coluna nova | **0,55 ms** | < 4 ms | `tests/perf.test.ts` |
| FPS em T0 real (2017) | **60**, RD 4, escala 1,00 (Galaxy J7 Metal) | 30 estáveis | teste manual |
| Render em T0 | **2,7 ms** de 33,3 ms de orçamento | ≤ 8 ms (soma do doc 02 §2) | overlay F3 no aparelho |
| Heap em T0 | **20 MB**, estável na sessão | sem crescimento | overlay F3 no aparelho |
| FPS em celular atual | **75, T2, RD 16, escala 1,00, render 2,6 ms** (S24 Ultra) | — | teste manual |
| Abertura em 3G rápido | **2,82 s** até a tela de título (2026-09-25, 301,8 KB); o M21 mediu +0,5% lado a lado; o M25, lado a lado com o build de antes (servidos localmente, sem gzip): **5,96 → 5,64 s em português**, 5,82 → 5,81 s em inglês | < 5 s (PROMPT.md §11) | `npm run slow-network` com `URL` local |
| Sessão longa (voo contínuo) | **92,5 min, 0 erros, 0 travamentos** | 2 h sem crash (PROMPT.md §11) | `npm run soak` |
| Heap na sessão longa | **37,8 MB no início, 44,2 no fim**; média por faixa de 15 min entre 42,8 e 47,2 | sem crescimento | `npm run soak` |
| FPS na sessão longa | mediana **60**, mínimo 50, nenhuma amostra abaixo de 30 | 30 estáveis | `npm run soak` |
| Mundo gerado na sessão longa | **67 621 blocos** percorridos, anel estável em 489 colunas | — | `npm run soak` |
| Abertura em 3G lento | 9,61 s | — | `npm run slow-network` |
| Abertura sem limite de rede | 2,89 s | — | `npm run slow-network` |
| Bytes na rede até o título | **178,7 KB** estimados (174,8 KB do bundle, servido em gzip; a medida de campo é de 2026-09-14, com 169,1) | < 350 KB | `npm run slow-network` |

---

---

## 3. Detalhe por marco

Uma linha por marco: o que existe e onde. **O porquê de cada decisão, os números de cada volta e os
relatos de campo estão no [histórico](15-historico.md)** — `grep` pelo marco ou pelo módulo.

| Marco | O que existe | Onde começar a ler |
|---|---|---|
| M0 | contexto WebGL2 com fallback WebGL1, tier e presets, loop de 20 Hz com interpolação, atlas procedural em `TEXTURE_2D_ARRAY`, F3 | `render/gl.ts`, `core/tier.ts`, `core/loop.ts`, `render/atlas.ts` |
| M1 | chunks paletizados, splines de terreno, biomas com blend, cavernas, minérios, greedy meshing com AO nos workers, pipeline por prioridade, frustum, céu e fog | `world/gen/`, `world/mesh/greedy.ts`, `world/pipeline.ts` |
| M2 | física do doc 06, raycast DDA, quebrar e colocar, hotbar, luz por flood fill incremental, dia e noite | `entity/player.ts`, `world/lighting.ts`, `game/interaction.ts` |
| M3 | toque (joystick, modos A e B, multitoque), safe areas, tela cheia, gamepad, PWA offline, escala dinâmica — **60 FPS no J7 Metal (T0), RD 4** | `input/touch.ts`, `core/pwa.ts`, `render/dynamicscale.ts` |
| M4 | inventário de 46 slots, crafting 2×2/3×3, fornalha, baú duplo, ferramentas, vida e fome, itens no chão, fluidos, save, telas de mundo e opções, sprites de item, livro de receitas, criativo | `game/inventory.ts`, `game/crafting.ts`, `game/savegame.ts`, `ui/containers/` |
| M5 | mobs em tabela (22 tipos hoje, com o dragão e o cristal do End), IA por goals, pathfinding, spawn, combate, armadura, cama, som procedural, árvores e plantas | `data/mobs.ts`, `entity/mobs.ts`, `entity/ai/`, `audio/synth.ts` |
| M6 | agricultura, reprodução, XP, encantamento, estruturas, clima, arco, escudo, conquistas | `game/farming.ts`, `game/enchanting.ts`, `data/structures.ts`, `game/weather.ts` |
| M7 | redstone, Nether, trilhos e carrinho, import/export `.clw`, resource pack | `world/redstone.ts`, `world/gen/nether.ts`, `world/rails.ts`, `save/archive.ts`, `render/pack.ts` |
| Pós-M7 | vídeo e acessibilidade completos, teclas remapeáveis, sliders de som, fogo que se espalha, morcego, boneco do jogador, controle por família (DualSense, Xbox, Switch Pro) com navegação de menu, modo de jogo pela pausa, estilo de textura Nítido | `ui/screens/options.ts`, `world/fire.ts`, `data/gamepads.ts`, `input/uinav.ts` |
| M8 | vértice em 1/16 de bloco, tocha, porta e cama de duas células, item na mão com volume, contorno da forma, vidro, escada de mão, baú que abre, placa com texto, quadro com arte | `world/mesh/shapes.ts`, `render/hand.ts`, `game/signs.ts` |
| Terreno | blend 5×5 do relevo de bioma e teto macio (o fim das paredes de 29 blocos) | `world/gen/heightfield.ts` |
| M9 | aldeão com rotina e troca, aldeia, golem, reputação, sino | `entity/ai/villagegoals.ts`, `game/trading.ts`, `game/village.ts` |
| M10 | bússola, relógio, mapa e marcadores, estatísticas, espectador, itens no chão no save | `game/journal.ts`, `ui/screens/mapscreen.ts`, `ui/markerbar.ts` |
| M11 | a dívida normativa: areia que cai, pedregulho, balde, tesoura, ovelha colorida, efeitos, comidas, estruturas, nascimento em terra, smoke test | `world/falling.ts`, `game/effects.ts`, `scripts/smoke.mjs` |
| M12 | culling por conectividade e por face, vizinhança copiada fora da thread principal, luz na borda do chunk | `render/sectioncull.ts`, `world/neighborhood.ts`, `world/lighting.ts` |
| M13 | uso de item como dado, lã e cama em 16 cores por tint | `game/itemuse.ts`, `data/tints.ts` |
| M14 | visão submersa, rios, pesca, afogado, lua, biomas por tint, selva | `render/medium.ts`, `world/gen/heightfield.ts`, `game/fishing.ts`, `render/biometint.ts` |
| M15 | bigorna, reparo, funil, dispensador, comparador, observador | `game/anvil.ts`, `world/redstoneparts.ts` |
| M16 | fortaleza do Nether, blaze, poções, olho do ender, End, dragão, créditos, bruxa | `game/brewing.ts`, `game/dragonfight.ts`, `world/gen/end.ts` |
| M17 | idioma inglês (`data/strings/`), primeira hora guiada, seed compartilhável | `core/i18n.ts`, `game/guide.ts`, `core/seedcode.ts` |
| M18 | casa em ordem (cinco módulos cortados), memória de áudio com folga | — |
| M19 | enderman no End, dragão que quebra e sopra, ilhas de fora, portal de passagem, tint no WebGL1 | `game/endgateway.ts` |
| M20 🚧 | sala na rede local por WebRTC sem servidor, QR com leitor próprio, o convidado salvo no anfitrião, combate, contêineres, cama, placa, dimensões, âncoras do pipeline | `src/net/` (entrada em `game/netgate.ts`); o desenho no histórico, "M20 no jogo" |
| M21 | mods escritos no repositório, cada um um pedaço de bundle; sem mod, um arquivo só | `src/mods/`; a receita abaixo |
| M23 | save que não perde coluna, tela de cota cheia, quarentena de coluna corrompida, fogo nos mobs com chama à vista, mochila no T0 deitado, cadência do save do convidado, canto de escada certo | `save/savemanager.ts`, `ui/screens/storagefull.ts`, `entity/mobrules.ts`, `world/mesh/stairshape.ts` |
| M24 | seis módulos cortados por papel e o teto de 700 linhas como teste, este documento de volta a foto, CI nos PRs com smoke, smoke como root | `tests/modulesize.test.ts`, `.github/workflows/portoes.yml`, `scripts/chrome.mjs` |
| M25 | inglês num pacote à parte, telas raras num pedaço "depois", vozes de mob sob demanda, atlas de 512 camadas com duas páginas quando a GPU pede | `data/strings/pack.en.ts`, `ui/lategate.ts`, `audio/voicecache.ts`, `render/shaders/atlaspages.ts` |
| M26 | fogueira, caldeirão, lanterna, vaso, moldura de item, tronco descascado, terracota e concreto nas 16 cores — 44 blocos, todos linha de tabela | `data/cozy.ts`, `game/campfire.ts`, `game/cozy.ts`, `world/mesh/cozyshape.ts` |
| M32 | menus, pausa e opções adaptados à tela deitada | `ui/screens/`, `scripts/ui-fit.mjs` |
| M33 | protege a restauração, as trocas de dimensão, a fila de escritas e a importação | `main.ts`, `game/savegame.ts`, `save/`, `world/pipeline.ts` |
| M34 | restaura itens em trânsito, verifica o espaço por receita e conserva nomes, dano e encantamentos | `game/playersave.ts`, `game/inventory.ts`, `game/workbench.ts` |
| M35 | atualização offline por versão, nova tentativa de pareamento e save de pilhas nomeadas | `public/sw.js`, `net/link.ts`, `net/savecadence.ts`, `scripts/smoke-*.mjs` |
| M36 ⬜ | medir autosave, tratar falhas dos workers e alinhar o orçamento local | `save/db.ts`, `main.ts`, `world/pipeline.ts`, `scripts/size-report.mjs` |

### M35 — Estabilidade do PWA e multiplayer ✅ — 2026-12-13

- O service worker instala os arquivos essenciais em lote. Uma falha impede a ativação e
  mantém o conjunto anterior. O HTML com parâmetros também usa o cache da versão ativa.
- Jogo e `rede.html` fecham a tentativa sem candidato UDP local, orientam sobre Wi-Fi e
  permissão de rede e oferecem nova tentativa em PT e EN. O convidado pode reutilizar a oferta.
- A assinatura percorre os nomes sem alocar no tick. Em `tests/netroom.test.ts`, o anfitrião
  recebeu a troca no 20º tick e devolveu os nomes após desconexão simulada sem `BYE`.
  No CI, o registro salvo no anfitrião preservou a ordem Vila, Casa.
- O fluxo **Rede local** verifica a câmera simulada, a conexão por código, a partida e a
  ausência de candidatos em PRs que alteram a rede ou seus testes. O Wi-Fi real segue no M22.

### Como escrever um mod (a receita)

1. **Pasta e catálogo.** `src/mods/<id>/mod.ts` com `export default` um `ModDef`. Uma linha em
   `MOD_CATALOG` (`mods/catalog.ts`: nome e descrição em `pt` e `en`, `heavy: true` se pesa) e uma
   em `MOD_LOADERS` (`mods/loaders.ts`). O teste cobra que os dois batem.
2. **Faixas.** Escolha `blockBase` e `itemBase` que não cruzem os mods que existem (o teste liga
   todos juntos e recusa cruzamento). **Só acrescente no fim** das listas `blocks` e `items`: o id é
   a posição, e ele está no save de quem jogou.
3. **Nomes com prefixo** `<id>:` em blocos, itens, texturas e silhuetas. Todo bloco e item com o
   nome em inglês em `en` (o M17 cobra).
4. **Só `import type` de fora da pasta do mod.** O que o mod usa em tempo de execução chega por
   parâmetro: os operadores de textura em `textures(g)`, o mundo, o jogador, a vida e o inventário
   em `tick(ctx)`. Um import de valor quebra o build (`size-report`) e o teste de isolamento.
5. **Conteúdo é tabela.** Arma é uma linha em `items` com `attack`, `attackSpeed`, `durability` e
   `tool: { kind: 'sword', … }`; a arte é uma silhueta em `itemShapes` e uma linha em `itemArt`; a
   receita, uma linha em `recipes`. Precisou de comportamento que a tabela não tem? Abra um ponto
   de extensão novo do jeito do tick: montado no boot, só com o mod ligado, nunca consultado por
   quadro.
6. **Teste do mod** em `tests/`, carregando o jogo com ele (`loadGame([mod])` em
   `tests/mods.test.ts` é o molde). Um mod pode ser pesado; o jogo sem ele, não — os portões e o
   `npm run smoke:mods` continuam valendo.
7. **Limites:** atlas de 512 camadas no total (o jogo usa 244; o exemplo, 1) — o teste soma todos os
   mods do catálogo; mob, som, estrutura e conquista de mod ainda não têm tabela aberta.

---

## 4. Correções fora de marco

Bugs de marcos fechados corrigidos depois, desde 2026-09-27. **Os de antes (≈170 linhas) estão no
[histórico](15-historico.md), §4.** Uma correção nova entra aqui, no topo.

| Data | Onde | O que era |
|---|---|---|
| 2026-12-24 | `game/vehicles.ts` | **A câmera andava aos trancos em cima de barco e carrinho**: sentar o jogador igualava a posição anterior à nova, e não sobrava o que interpolar. Só mudava a 20 Hz. |
| 2026-12-24 | `game/spawnplacement.ts` | Morrer pilotando deixava o veículo montado, e quem renascia era puxado de volta para ele. |
| 2026-12-24 | `entity/player.ts`, `world/physics.ts` | Agachado, o jogador caía da borda. Agora o passo encurta até ainda haver chão; degrau de até 0,6 não conta como borda, e pular continua passando. |
| 2026-12-24 | `world/current.ts`, `entity/itementity.ts`, `entity/mobstore.ts`, `entity/boat.ts` | **Água corrente não empurrava nada e item afundava.** A corrente sai do nível dos vizinhos (mar e lago dão zero) e leva jogador, bicho, item e barco; o item sobe e assenta na tona. Só paga quem está na água. |
| 2026-12-24 | `render/terrain.ts`, `render/shaders/terrain.glsl.ts`, `world/mesh/complex.ts` | Folha, planta e água se mexem (parte do M31), com opção de Vídeo. **Só no vertex e só em T1 e T2 com WebGL2**: no T0 o código nem é compilado, e lá a opção não faz nada. Falta o brilho do sol na água. |
| 2026-12-24 | `render/handpose.ts` (novo), `render/hand.ts`, `render/itemmodel.ts`, `data/itemart.ts` | **Ferramenta na mão parecia uma tira torta**: o giro era fixo no eixo da câmera, e no canto de uma tela larga a chapa ficava de perfil, com a ponta para a direita. Agora ferramenta e item giram a partir do raio de visão, a ferramenta é presa pelo cabo (`GRIPS`, uma linha por silhueta) e o golpe gira em volta do punho. A lateral busca a cor por dentro do contorno, e a espada ganhou guarda. O verso da casca é descartado e o quad vai só até o desenho, o que segura o custo. Bloco e mão vazia não mudaram. |
| 2026-12-24 | `core/poskey.ts` (novo) e os sete módulos que tinham a cópia | **Com X negativo, posições empilhadas viravam uma só**: a chave tinha 59 bits e um double guarda 53, então o Y se perdia. Dois baús ou fornalhas um sobre o outro dividiam o registro, e colocar o segundo **apagava o que havia no primeiro**; placa, trilho, circuito e água perdiam atualizações em metade do mundo. A chave nunca foi para o save. |
| 2026-12-24 | `world/fluids.ts` | **Água (e lava) caindo se espalhava para os lados em cada andar**: um balde no alto de uma torre de 13 blocos passava de 30 mil células, 512 por tick. Agora cai em colunas e só se espalha onde pousa. O que já alagou num mundo antigo escorre quando alguém mexer por perto. |
| 2026-12-24 | `game/vehicles.ts`, `input/playeractions.ts` | **Barco e carrinho não podiam ser recolhidos**: `removeAt` existia sem chamador. Meio segundo batendo solta o item; quem pilota outro continua montado. |
| 2026-12-24 | `game/interaction.ts`, `world/mesh/shapes.ts`, `world/mesh/complex.ts`, `data/textures.ts` | **Fornalha e baú nasciam sempre virados para o mesmo lado** (doc 06 §5). Boca e fechadura só na frente. A frente do baú mora nos bits 1..2, com zero em +Z: o baú antigo fica como estava; a **fornalha antiga passa a mostrar a boca só em +X**. |
| 2026-12-24 | `entity/stare.ts` | Encarar a cabeça do enderman por meio segundo o provoca (doc 07 §2). |
| 2026-12-24 | `entity/player.ts`, `main.ts` | A câmera saltava ao subir laje e escada: `stepOffset` era calculado e ninguém lia. |
| 2026-12-24 | `world/support.ts`, `data/blocks.ts` | **Escada de mão, placa, porta, quadro e moldura ficavam no ar** quando o apoio sumia. A regra de apoio, que tinha duas cópias, é uma só; os três tipos novos aceitam qualquer sólido. |
| 2026-12-24 | `game/spawnplacement.ts` | **Renascer na cama não conferia se ela existia**: agora confere quando a coluna chega, procura lugar ao lado, e sem cama avisa e volta ao começo. |
| 2026-12-24 | `game/herdsave.ts`, `game/savegame.ts`, `save/archive.ts` | **Lobo domado e criação sumiam** ao sair do mundo e ao atravessar um portal. Vai para o save o bicho em que o jogador mexeu (domado, alimentado, nascido, tosquiado, tingido ou atraído com comida); o selvagem continua nascendo com o chunk. Arquivo exportado na v4. |
| 2026-12-24 | `render/texgen.ts`, `data/textures.ts`, `data/texturestyle.ts` | **Xadrez miúdo em todo bloco**: o `dither` chega a 25% (`DITHER_GAIN`). Folha com tufos e menos furos, tijolo com a luz do lado certo (relevo negativo no acabamento: traço escuro é fresta), casca com veios. |
| 2026-12-24 | `data/textures.ts`, `render/shaders/terrain.glsl.ts` | **A lateral da grama era terra multiplicada pelo verde do bioma**, e a franja existia sem uso. Agora `block/grass_side` marca a franja com alfa 0,75 e só ela é tingida; por baixo, terra sem tint. |
| 2026-12-24 | `data/textures.ts` (`block/water`) | **Mar quase preto**: a receita já era azul e o tint do bioma a multiplicava de novo. |
| 2026-12-24 | `render/hand.ts`, `render/itemsprites.ts`, `data/tints.ts` | Grama e folha apareciam **brancas na mão**: só a lã era tingida ali. O item ficou menor (0,5 para 0,36 da meia-altura). |
| 2026-12-24 | `render/scenefeed.ts`, `game/weather.ts` | Na tempestade o terreno escurecia, mas **bicho, item e mão não**. Uma conta só (`rainDayFactor`); o `skyLightCap`, que ninguém lia, saiu. |
| 2026-12-24 | `data/biomes.ts`, `world/gen/terrain.ts` | Areia encostando em parede de neve: bioma `snowy_beach`, com a neve descendo em manchas. **Mundo antigo ganha costura** só na praia fria. |
| 2026-12-24 | `render/shaders/terrain.glsl.ts`, `render/terrain.ts` | Faixas de grama repetida no campo aberto: cada bloco gira o ladrilho (`GRASS_TURN`, só T1 e T2 em WebGL2). |
| 2026-12-24 | `ui/panorama.ts`, `ui/screens/title.ts` | O fundo do título era um degradê (doc 08 §3.1 pede panorama): agora é uma paisagem de blocos desenhada uma vez na CPU, parada no T0. |
| 2026-12-24 | `ui/controlhint.ts`, `ui/hudstyle.ts` | A dica de controles tapava a mira; o objetivo tinha letra de ~5 px no celular. Dica no alto, e o HUD na fonte do tema. |
| 2026-12-24 | `entity/projectile.ts`, `game/sessionwiring.ts` | **Nenhum tiro de mob chegava ao jogador** (M5/M7): a flecha nasce dentro da caixa do esqueleto e acertava o próprio esqueleto no primeiro subpasso; a bola do ghast estourava nele mesmo. Tiro de mob agora leva `FLAG_FROM_MOB` e não acerta mob; o do dispensador continua ferindo. Matar com flecha passou a contar nas conquistas e estatísticas. Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `game/interaction.ts`, `game/playercombat.ts`, `entity/boat.ts`, `entity/player.ts` | **Direção espelhada**: quatro contas usavam o seno do yaw com o sinal trocado, certas olhando para um eixo e erradas no outro. O texto da placa saía nas costas (leste/oeste), a escada subia de costas (norte/sul), o escudo aparava pelas costas, o barco ia para o lado contrário e o auto-pulo de lado sondava o degrau oposto. `facingFromYaw` saiu; ficou só `facing4FromLook`. O teste antigo afirmava a convenção errada. **Bloco já colocado não muda.** Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `game/interaction.ts` | **O portão nascia de lado** nas quatro direções (a travessa corria ao longo do olhar), e a escada nunca invertia ao clicar na metade de cima (doc 06 §5). Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `entity/player.ts` | **Nadar e descer escada de mão acumulavam queda**: meio minuto na água e um passo na margem custavam a vida inteira. Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `entity/player.ts`, `game/session.ts`, `game/survival.ts` | **Fome (doc 06 §7)**: com 6 ou menos ainda se corria; pular e apanhar não gastavam nada. As regras estavam na tabela e ninguém as lia. Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `world/fire.ts`, `world/fluids.ts`, `game/worldsystems.ts` | **Luz órfã**: o fogo que apagava deixava a luz; a lava que escorria não iluminava e a que virava obsidiana continuava acesa. Trocar fogo ou lava por bloco vazado também. Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `world/fluids.ts` | **A fonte infinita de água não existia** (doc 03 §9). Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `entity/mobpick.ts`, `entity/mobs.ts` | **O golpe e o clique atravessavam parede**, e minerar com um mob do outro lado não quebrava o bloco. Só cubo inteiro barra: cerca e laje continuam deixando passar. Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `entity/ai/goals.ts`, `entity/spawn.ts` | O creeper acendia o pavio embaixo de quem estava no alto (distância só horizontal). No Pacífico, animal nenhum voltava a nascer. Regressão em `tests/review.test.ts`. |
| 2026-12-24 | `game/inventory.ts`, `game/session.ts`, `game/blockuse.ts` | A casa de armadura aceitava qualquer item pela tecla 1–9 e pelo arraste. Segurar o botão no barco montava e descia a cada tick. A cama usada no Nether virava ponto de renascimento com as coordenadas de lá. Regressão em `tests/review.test.ts`. |
| 2026-12-13 | `public/sw.js` | Um 503 no worker descartava o cache funcional. O novo cache só entra em uso após a instalação completa. O HTML permanece com os módulos da mesma versão. |
| 2026-12-13 | `net/signal.ts`, `net/savecadence.ts`, `scripts/smoke-*.mjs` | A sala gerava códigos sem endereço, ignorava trocas só de nome e os testes procuravam um botão antigo. Agora há nova tentativa, conferência de nomes e seletores separados para a página de prova e o título. |
| 2026-12-13 | `game/workbench.ts`, `game/inventory.ts` | O livro devolvia duas vezes um ingrediente se o seguinte faltasse. Agora só esvazia a grade e preserva os metadados. Os atalhos de soltar e trocar pela barra também ignoram a prévia de fabricação. |
| 2026-12-13 | `ui/screens/worlds.ts` | **Menu de mundos do M32.** O clique fechava o menu e perdia a seleção antes de exportar, copiar a seed ou pedir confirmação de exclusão. O botão agora passa o mundo selecionado diretamente à ação. O teste de navegador cobre as três ações e cancela a exclusão. |
| 2026-10-20 | `main.ts`, `ui/gameflow.ts` | **"Sair do Mundo" da tela de morte não saía** (desde o M4): o botão chamava o mesmo `respawn` do "Reaparecer". Agora renasce (o save não guarda jogador morto) e grava e sai pelo mesmo caminho do *Salvar e Sair* da pausa (`GameFlow.saveAndQuit`). Achado no M32. Regressão em `tests/m32ui.test.ts`. |
| 2026-10-20 | `ui/screens/pause.ts` | **A lista de conquistas mostrava "Consiga #logs"** (M17): o alvo por tag não passava pelo nome legível que a linha de objetivo já usava (`displayOfTarget`). Agora sai "um tronco qualquer". Achado no M32, na captura da pausa. Regressão em `tests/m32ui.test.ts`. |
| 2026-10-19 | `data/mobs.ts`, `entity/spawn.ts`, `tests/theend.test.ts` | **O enderman às vezes nascia no alto de uma coluna de obsidiana do End** (M19), fora de alcance e ocupando a vaga dos hostis da ilha: a regra aceitava qualquer chão sólido. Ninguém viu no jogo; quem viu foi o teste, que deixava o spawner no `Math.random` e falhava em ~1 de 27 rodadas — e assim **derrubou o deploy do GitHub Pages** depois do merge do PR #9 (o CI do PR tinha passado por sorte). Agora a regra tem chão por dimensão (`groundIn`: no End, só pedra do End), e o teste roda 100 sementes fixas; sem a correção, 7 delas falham com o mesmo erro do deploy. |
| 2026-10-19 | `world/mesh/shapes.ts` | **A regra de canto de escada estava trocada** desde o acabamento pós-M7 (2026-09-14). Um vizinho perpendicular do lado alto fazia canto **interno**, e no gênero (e pela geometria) é **externo**; com o vizinho do lado aberto, o contrário. Numa pirâmide de escadas, a quina saía com o degrau cheio. O teste antigo olhava só um lado da face compartilhada; o novo compara os dois. Mundo salvo não muda, porque o canto é derivado dos vizinhos e não fica no save: a escada já construída passa a mostrar o canto certo. Achado no M23. |
| 2026-10-19 | `ui/gameflow.ts`, `main.ts` | **Trocar Criativo/Sobrevivência pela pausa fechava a sala da rede local** (M20 × modo de jogo). O fluxo tinha um `saveAll` só, que gravava **e** saía da sala (`leaveRoom`), e a troca de modo grava o mundo: o anfitrião fechava a sala, e o convidado era derrubado. Agora são duas peças, e só *Salvar e Sair* sai. Regressão no `npm run smoke:room`, que falha com o código antigo. Achado na revisão do M23. |
| 2026-10-19 | `save/serialize.ts` | **Coluna corrompida deixava duas promessas rejeitadas sem dono** (`writer.write` e `writer.close` da descompressão), e o navegador mostrava "Uncaught (in promise)". A falha já chegava pelo `read`; agora as duas têm `catch`. Achado pelo teste do M23. |
| 2026-10-19 | `save/savemanager.ts` | **Coluna descarregada perdida quando a gravação falhava** (M4): saía de `dirty` antes do `putChunks`. M23. |
| 2026-09-28 | `net/link.ts`, `net/linkhealth.ts` | **A sala caía a cada 2–3 minutos com o J7 Metal de anfitrião** (M20; campo, com um S24 Ultra de convidado). A ligação tratava `disconnected` como o fim, e esse estado do WebRTC é passageiro: aparece quando as verificações de consentimento atrasam alguns segundos (Wi-Fi de celular antigo em economia de energia) e volta sozinho a `connected`. Agora `disconnected` é "instável": os dois lados avisam na tela e no chat e esperam 20 s. Só `failed`, `closed`, um canal fechado, um envio que falha na fila cheia, ou a espera esgotada, derrubam. **Toda queda mostra o motivo** (na tela do convidado e no chat do anfitrião), para o próximo teste dizer qual foi. O canal rápido também deixa de enfileirar posição quando a fila passa de 256 KB. A causa no aparelho é a mais provável, **não medida**: o smoke não consegue interromper a rede entre dois Chrome. Regressão em `tests/linkhealth.test.ts`. |
| 2026-09-28 | `render/itemsprites.ts` | **Cada toque na mochila, bancada, fornalha e livro de receitas levava 5–10 s no J7 Metal** (T0, campo). O jogo rodava a 60 FPS. A folha de sprites (M4) ia ao CSS como `data:` URL de ~480 mil caracteres dentro de `--item-sheet`, e cada slot, receita e célula a resolvia a cada recálculo de estilo: 57 botões de receita recriados por toque. Agora é uma `blob:` URL. Medido com a CPU 6× mais lenta: ~3 000 ms por ação antes, 91–212 ms depois. Regressão em `npm run bench:ui` (orçamento de 600 ms) e em `tests/itemsprites.test.ts`. |
| 2026-09-28 | `public/manifest.webmanifest`, `ui/screenmode.ts` | **O app instalado não abria no Android 8.1** (J7 Metal, campo: *"CraftLite não está respondendo, CraftLite parou"*). No navegador, o jogo abria. Causa provável, não reproduzida: `"orientation": "landscape"` no manifesto. O Android 8 derruba uma atividade translúcida que fixa orientação (*"Only fullscreen opaque activities can request orientation"*), e a tela de abertura do WebAPK é translúcida. A orientação saiu do manifesto — **desvio do doc 11 §7**, escrito em `ui/screenmode.ts`, que já trava a paisagem no primeiro toque. O Chrome do Android 8 parou no 138. **A conferir no aparelho**, desinstalando antes. |
| 2026-09-27 | `net/blockreact.ts`, `net/host.ts`, `net/guest.ts` | **O buraco aberto pelo outro jogador ficava escuro** (M20; campo, com captura). O bloco que chega pela rede entra por `world.setBlock(…, 'network')`, e a luz só é recalculada por quem muda o bloco (a interação, o fluido): ninguém a recalculava, nem no anfitrião nem no convidado. Agora os dois recalculam, e o anfitrião também cuida de fluido, contêiner e placa, como o caminho local. Regressão em `tests/netroom.test.ts` (sem a correção, falha — conferido) e no smoke da sala (luz 15 no fundo do poço). |
| 2026-09-27 | `game/session.ts`, `input/playeractions.ts` | **Porta, alavanca e alçapão abriam e fechavam num clique** (desde a porta do M8; campo, como convidado, mas é do jogo). Com o botão direito seguro, o pedido de usar chega a cada tick (20 por segundo), e só colocar bloco tinha intervalo: um clique de 100 ms virava a porta duas vezes. Agora o bloco mirado só responde no tick em que o botão desceu, e segurar o botão sobre a porta não coloca o bloco da mão nela. Comer e colocar bloco seguem valendo com o botão seguro. Regressão em `tests/workshop.test.ts`. |
| 2026-09-27 | `input/keyboard.ts`, `input/controls.ts`, `input/keybinds.ts` | **`Ctrl`+`D` (correr para a direita) abria "salvar favorito" do Chrome** (campo). A repetição da tecla segurada saía antes do `preventDefault`, e as teclas de andar nem estavam na lista do jogo. Agora toda tecla de ação, inclusive na repetição, é do jogo enquanto o mouse está travado. **`Ctrl`+`W` é reservado pelo Chrome** e só se segura com a Keyboard Lock API em tela cheia pedida pela página: o **F11 do jogo** faz isso (`input/keylock.ts`), e **W duas vezes** corre sem `Ctrl`. Regressão em `tests/keyinput.test.ts`. |
| 2026-09-27 | `input/wheelsteps.ts`, `input/controls.ts` | **A roda do mouse "às vezes não funcionava"** (campo). Cada evento `wheel` andava uma casa; a roda de alta resolução, o touchpad e o Chrome no Linux mandam um dente em vários eventos pequenos, e a seleção dava voltas e parava onde estava. Agora evento grande anda uma casa e os pequenos somam até um dente. **Hipótese, não medida no mouse do usuário.** Regressão em `tests/keyinput.test.ts`. |

---

## 5. Pendências abertas

### Estabilização · revisão de 13/12/2026

Dos [19 achados da revisão](14-roadmap.md#estabilização-antes-do-m27), dez foram tratados
no M33, quatro no M34 e quatro no M35. O achado 19, sobre o orçamento de tamanho, segue no M36.

| Marco | Pendência e evidência |
|---|---|
| M36 | O autosave mede o mundo inteiro, a exclusão deixa cópias de emergência e o limite local de tamanho ainda é 60 KB. Medir o custo, tratar falhas dos workers e separar a abertura de mundo. |

As pendências anteriores seguem abaixo, com as verificações de outubro e os registros de campo.

### De código — conferidas no código

| Pendência | Onde | Marco que fecha |
|---|---|---|
| O boneco do outro jogador não balança o braço ao bater (só ao andar) | `net/avatars.ts` (`limbSwing` só de passo) | M30 |
| Inventário e movimento do convidado são confiados — desvio consciente do doc 12 §6; o alcance do pedido de bloco é 10, não 6 (folga do atraso) | `net/host.ts` (comentário do módulo) | M30 (inventário) |
| O convidado não liga sozinho os mods do anfitrião: recusa com a lista | `net/guest.ts` (`HELLO` com `activeModIds`) | M30 |
| O teto de mobs por categoria é um só para a sala | `entity/spawn.ts` | M30 |
| O convidado não vê mob pegando fogo (`fireTicks` não viaja) | `net/mobsync.ts` | M30 |
| O convidado que cai sem `BYE` perde até 10 s de **posição** | `net/savecadence.ts` | — |
| O convidado não atravessa portal sozinho: a sala segue o anfitrião — desvio consciente do doc 14 | `net/dimensionsync.ts` | — (decisão) |
| Mod não tem tabela de mob, som, estrutura nem conquista; nem uso de item próprio, nem ouvinte de `world.setBlock` | `mods/types.ts` | quando o primeiro mod pedir |
| Tirar um mod de um mundo de propósito não existe: o mundo pede os mods do último save | `mods/worldmods.ts` | — |
| A quarentena guarda a coluna corrompida, mas recuperar é manual (não há tela) | `save/savemanager.ts` | — |
| O jogo usa o primeiro controle ligado e ignora o resto | `input/gamepad.ts` (`firstConnected`) | — (sem multijogador local) |
| O worker de sempre sai duas vezes no `dist/` (em `assets/` e como pedaço em `m/`, 44,7 KB que só baixam com mod) | `vite.config.ts` | — |
| Na sala, a moldura e a comida da fogueira não viajam: o convidado não vê o item, e o clique dele nelas é engolido | `game/cozy.ts` (`remoteTiles`), `net/containersync.ts` | M30 |
| A pose do item na moldura e na fogueira (shader dos itens) não rodou no caminho WebGL1 | `render/itemrender.ts` | M22 (Safari antigo) |
| As duas páginas de atlas só rodaram com o limite forçado (`?atlasLayers`), nunca numa GPU que diz 256; e o caminho do WebGL1 não foi exercitado no M25 | `render/atlas.ts` | quando o atlas passar de 256 |
| A primeira voz de um mob não toca se gerá-la passar de 400 ms (no Chromium: 43 ms; no T0, não medido) | `audio/engine.ts` (`LATE_PLAY_MS`) | M22 (medir) |
| A prova do CI vermelho (um PR com teste quebrado de propósito) | `.github/workflows/portoes.yml` | quando o usuário quiser |
| *Tamanho do texto* e *alto contraste* (Acessibilidade) só valem no HUD: nenhuma tela de menu os lê — nem as de antes, nem as do M32 —, e o `ui:fit` mede só com o texto em 100% | `ui/hud.ts` (`--hud-text`, `.high-contrast`) | — |

### De aparelho — não vistos, ou não medidos

| O quê | De quando | Fecha em |
|---|---|---|
| M35 em dois aparelhos no mesmo Wi-Fi, câmera, código manual, queda e reconexão com pilhas nomeadas | 2026-12-13 | M22 |
| M34 em celular, incluindo troca de aplicativo com a bancada aberta, mochila cheia e fabricação por toque | 2026-12-13 | M22 |
| M33 em celular de baixo desempenho, incluindo ocultar e reabrir o jogo, atravessar portais e importar um mundo grande | 2026-12-13 | M22 |
| Domínio `craftlite.zomertech.com.br` configurado (Cloudflare e Pages) e o jogo instalando e abrindo offline lá | 2026-10-18 | M22 |
| **O app instalado (PWA) não abre no J7 Metal** (Android 8.1): sem orientação no manifesto, a tela preta aparece e fecha. Causa não achada | 2026-09-28 | M22 |
| Aceite do M20: 30 min de sala; J7 anfitrião com um convidado **longe** (as âncoras) acima de 30 FPS; um aparelho nos dados móveis **não** fecha a ligação; a sala com o J7 de anfitrião por 10 min sem cair | 2026-09-27/28 | M22 |
| M20, segunda e terceira voltas em aparelho: nome e chat (teclado do celular), mob atrás do convidado, baú e fornalha, dormir juntos, placa, portal com a sala, construir longe do anfitrião, F11 com trava de teclado, roda do mouse | 2026-09-27 | M22 |
| M20 sem câmera nenhuma (dois computadores digitando o código, depende de mDNS) | 2026-09-27 | M22 |
| M16 e M19: o End inteiro, o dragão e as ilhas de fora, e **o FPS no T0** | 2026-09-24/25 | M22 |
| M17: a primeira hora no celular, de preferência com alguém que nunca jogou; o jogo em inglês; copiar e colar a seed | 2026-09-25 | M22 |
| M21: o PWA sem mod e **offline** (o boot e o precache mudaram), e o mod de exemplo | 2026-09-27 | M22 |
| M23: a tela de cota cheia, a borda de fogo e a fagulha no mob, escadas em L e em pirâmide, a mochila deitada | 2026-10-19 | M22 |
| M25: o jogo em inglês e **offline** (o pacote `l/` e o pedaço `u/` vêm do precache), exportar e importar mundo, a placa, o primeiro som de cada mob no T0 | 2026-10-19 | M22 |
| M26: a fogueira (fumaça e luz) e a moldura no T0, e o FPS com uma vila de fogueiras e lanternas | 2026-10-19 | M22 |
| M32: as telas novas no celular de verdade — a barra do navegador come altura que o Chromium emulado não come; **abrir o jogo em pé** (o aviso desde o carregamento, e o primeiro toque no título girando a tela para paisagem; no app instalado do J7, a trava); o balão de dica; arrastar pilha na mochila encolhida; o teclado virtual na busca do criativo e no nome do mundo | 2026-10-20 | M22 |
| No T0: a cor de grama por bioma (duas leituras de textura por vértice) e se o RD 5 cabe | 2026-09-23/24 | M22 |
| Firefox (computador e Android) e **Safari no iPhone**: nunca rodaram | — | M22 |
| Do acabamento de setembro, nunca olhados com atenção em aparelho: nuvens (custo de preenchimento), fogo que se espalha, contorno em alto contraste e modo daltônico, o boneco do inventário com as quatro peças de armadura, o Modo A de toque, `.clw` exportado e reimportado de verdade, `.ogg` real num resource pack | 2026-09-14 | M22 |
| Controle, segunda passada: o cursor do analógico direito na mochila, `L2` como clique direito, a navegação espacial, criar mundo só de controle; DualSense por cabo e um controle de Xbox (a família foi escrita sem nunca ter sido ligada) | 2026-09-14 | M22 |
| A abertura **medida no celular**: no desktop ~2 s entre o documento pronto e o título são CPU de boot, e é essa metade que cresce num T0 | 2026-09-14 | M22 |
| Uma sessão longa **jogando** no celular (o `npm run soak` cobre só voo: 92,5 min sem erro) | 2026-09-14 | M22 |

### Desvios conscientes que valem lembrar

Estão nos comentários dos módulos; os que mudam o que o jogador vê:
- **Mundo antigo ganha costura** onde o terreno gerado mudou (terreno de 2026-09-17, rios e clima
  do M14): não há migração possível, a saída é mundo novo.
- **Pareamento lembrado** do M20 deixado de fora (exige reescrever credenciais ICE no SDP à mão);
  com o leitor pela webcam, ninguém digita código.
- **Mod ligado sem rede antes de ter sido baixado:** o jogo abre sem o mod, e o mundo que o pede
  não abre.
- **Concreto sem pó** (M26): sai direto da bancada; e o clique na moldura devolve o item em vez de
  girá-lo.
- **A lista de uma aba de opções rola** (M32): é a exceção à regra "nada rola", junto com a lista de
  receitas, a de conquistas e a grade do criativo. A moldura em volta fica parada.

---

## 6. Próximo passo recomendado

**Próximo trabalho de código — M36.** Seguir o [roadmap](14-roadmap.md#estabilização-antes-do-m27).

1. Medir o autosave com 100, 1.000 e 10.000 colunas e retirar a varredura completa.
2. Limpar as cópias de emergência após confirmar a exclusão do mundo.
3. Tratar falhas dos workers e separar de `main.ts` o fluxo de abertura de mundos.
4. Alinhar o limite de 350 KB local e no CI e automatizar o teste offline. A câmera já roda no fluxo de rede.

**O que falta do M27** (doc 14): **guia** e **etiqueta de nome**. O usuário adiantou os bichos em
24/12; cavalo, gato, coelho e peixes estão prontos. Folga hoje: 22,1 KB de bundle em português e 8,4 em
inglês (é o inglês que o CI cobra), 0,12 MB de voz até o teto do teste, e **2 peles de entidade**: no
WebGL1 a 65ª quadruplica a textura (`tests/animals.test.ts` cobra). Bicho novo com pele própria precisa
de folga antes. Tela nova segue as sete regras do M32 e entra no `scripts/ui-fit.mjs`.

**Do usuário: o M22** (aparelho e MVP). O roteiro, numa sessão de celular, em ordem:

1. **Domínio:** no Cloudflare, CNAME `craftlite` → `gzomer14.github.io` só DNS (nuvem cinza); no
   GitHub, *Settings → Pages → Custom domain* = `craftlite.zomertech.com.br` e *Enforce HTTPS*.
   Depois, abrir, instalar e abrir offline no endereço novo. Os mundos do endereço antigo ficam lá.
2. **O PWA no J7:** `about://webapks` no Chrome do J7 (versão do *Shell APK*, *Update Status*,
   captura); com um computador, depuração USB e `adb logcat -b crash` enquanto o app abre — a
   primeira exceção diz a causa. Enquanto isso, *Adicionar à tela inicial → Criar atalho* abre sem o
   WebAPK. Sem o log, as hipóteses baratas (uma de cada vez): `display: standalone` sem
   `display_override`, e um ícone `maskable` próprio.
3. **A sala (M20):** computador e celular na mesma Wi-Fi; abrir pela pausa, entrar pelo título,
   ler os QRs pela câmera e pela webcam. Jogar 30 min: blocos nos dois sentidos, nome e chat, zumbi
   atrás do convidado, baú, dormir juntos, placa, portal do Nether. O convidado sai e volta com o
   inventário. **J7 de anfitrião com o convidado longe: FPS no F3** (acima de 30). Um aparelho nos
   dados móveis tentando entrar: não pode ligar. Se a sala cair, o motivo aparece entre parênteses.
4. **Os primeiros minutos (M17):** a dica do alto anda sozinha do tronco à picareta de pedra;
   inglês em Opções → Idioma; copiar e colar a seed em Mundos.
5. **O caminho até o dragão (M16, M19):** suporte de preparo, fortaleza do Nether, olho do ender,
   o End com os endermen, os cristais, o dragão (sem piscar branco, com o sopro), o portal de
   passagem e as ilhas de fora, os créditos. **FPS no T0** com o dragão.
6. **M23:** fogo num campo com vacas (pegam fogo e soltam fagulha); entrar no fogo (borda laranja
   embaixo, some na água); a mochila deitada inteira, com o ✕ ao lado de *Receitas*; um L de
   escadas e um telhado em pirâmide; na sala, o convidado pega um item e desliga o Wi-Fi — ao voltar,
   o item está lá.
   **M26:** uma fogueira com carne em cima (pronta em 30 s, a fumaça subindo), de noite com
   lanternas em volta — o FPS no F3 do T0; uma espada numa moldura na parede; uma flor num vaso; o
   machado num tronco.
   **M32:** abrir cada tela deitado — mochila, bancada, pausa, opções, criativo, criar mundo — e
   conferir que nada fica cortado com a barra do navegador à vista; fechar tocando fora.
7. **Navegadores:** o jogo no Firefox (computador e Android) e no Safari do iPhone. Anotar o que
   funciona, o que degrada e o que quebra.
8. **Declarar o MVP** com os critérios de "pronto" do doc 14 — três já estão medidos (3G, sessão
   longa sem crash, zero assets); faltam 30 FPS no T0 com o conteúdo de hoje e os controles nos três
   jeitos.

---

## 7. Como manter este documento

Ao terminar qualquer entrega — marco, correção ou ajuste:

1. Atualize a linha do marco no §1 e no §3 (uma linha; o detalhe novo vai no §3 só enquanto o marco
   é o mais recente, e depois desce para o histórico).
2. Pendência criada ou fechada: §5. **Fechada sai da tabela** — o registro de que existiu fica no
   doc 16 e, quando for o caso, no histórico.
3. Bug de marco anterior corrigido: linha no topo do §4.
4. Refaça as métricas do §2 (`npm test`, `npm run build`, `npm run size`).
5. Registre os arquivos tocados em [16-auditoria.md](16-auditoria.md).
6. Atualize a data de "Última atualização" no topo, com **um** parágrafo — o anterior sai.
7. Se o documento passar de ~800 linhas, desça o detalhe dos marcos fechados para o
   [histórico](15-historico.md), acrescentando ao fim dele com a data.
