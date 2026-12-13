/**
 * Smoke test de navegador (doc 14, "Testes obrigatórios"): *"carregar a página,
 * criar mundo, andar 10 s, quebrar um bloco, salvar, recarregar, verificar que o
 * bloco continua quebrado"*.
 *
 * Não existia até 2026-09-22 — os 1800 testes do vitest rodam sem GL nem DOM, e
 * nenhum deles abre o jogo de verdade. Este abre: serve o `dist/` num servidor
 * estático do próprio Node, sobe o Chrome instalado em headless e dirige a
 * página pelo protocolo de depuração (`cdp.mjs`), como o `soak`.
 *
 * O jogo expõe `window.__craftlite` **só** com `?smoke` na URL (ver `main.ts`):
 * é por ele que o teste mira o bloco e confere o mundo depois de recarregar.
 * Os cliques de menu são de verdade, nos botões da tela.
 *
 * Uso: `npm run build && npm run smoke`. Sai com código 1 se algum passo falhar.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { conectar } from './cdp.mjs';
import { chromeBin, chromeFlags } from './chrome.mjs';

const DIST = join(process.cwd(), 'dist');
const PORTA_CDP = Number(process.env.SMOKE_CDP_PORT ?? 9334);


const TIPOS = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};

/** Servidor estático mínimo do `dist/`. */
function servir() {
  const server = createServer((req, res) => {
    const caminho = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]));
    let arquivo = join(DIST, caminho);
    if (!arquivo.startsWith(DIST)) { res.writeHead(403).end(); return; }
    if (existsSync(arquivo) && statSync(arquivo).isDirectory()) arquivo = join(arquivo, 'index.html');
    if (!existsSync(arquivo)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
    res.end(readFileSync(arquivo));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function ate(cdp, expressao, limite = 60000, passo = 300) {
  const fim = Date.now() + limite;
  while (Date.now() < fim) {
    const v = await cdp.avaliar(expressao).catch(() => false);
    if (v) return v;
    await esperar(passo);
  }
  throw new Error(`tempo esgotado esperando: ${expressao.slice(0, 80)}`);
}

/** Script de página: helpers e o registro de erros, instalado a cada carga. */
const HELPERS = `(() => {
  if (window.__smoke !== undefined) return true;
  const smoke = { erros: [] };
  window.__smoke = smoke;
  addEventListener('error', (e) => smoke.erros.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => smoke.erros.push('promise: ' + String(e.reason)));
  smoke.tecla = (tipo, code) =>
    window.dispatchEvent(new KeyboardEvent(tipo, { code, key: code, bubbles: true }));
  smoke.botao = (raiz, texto) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(texto));
  smoke.visivel = (id) => { const e = document.getElementById(id); return e !== null && !e.hidden ? e : null; };
  return true;
})()`;

const passos = [];
function passo(nome, ok, detalhe = '') {
  passos.push({ nome, ok, detalhe });
  console.log(`${ok ? '✓' : '✗'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!ok) throw new Error(nome);
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/ não existe: rode `npm run build` antes.');
  process.exit(1);
}

const server = await servir();
const url = `http://127.0.0.1:${server.address().port}/?smoke`;
const perfil = mkdtempSync(join(tmpdir(), 'craftlite-smoke-'));
const chrome = spawn(chromeBin(), [...chromeFlags(),
  '--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORTA_CDP}`, `--user-data-dir=${perfil}`,
  '--no-first-run', '--no-default-browser-check', '--window-size=1280,720',
  '--autoplay-policy=no-user-gesture-required',
  '--lang=pt-BR', url,
  /*
   * Os cliques acham os botões pelo texto em português, e o idioma do jogo
   * segue o do navegador (M17): numa máquina em inglês ele abriria em inglês.
   * No Linux, quem decide o `navigator.language` do Chrome é o `LANG` do
   * ambiente — o `--lang` sozinho não basta.
   */
], { stdio: 'ignore', env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } });

let cdp;
try {
  cdp = await conectar(PORTA_CDP);
  await cdp.enviar('Runtime.enable');

  // 1. Carregar a página.
  await ate(cdp, "document.readyState === 'complete' && document.getElementById('title-screen') !== null");
  await cdp.avaliar(HELPERS);
  passo('a página carrega até a tela de título', true);

  // 2. Criar mundo (criativo, seed fixa), pelos botões de verdade.
  await cdp.avaliar(`(async () => {
    const s = window.__smoke;
    const titulo = document.getElementById('title-screen');
    s.botao(titulo, 'Jogar').click();
    await new Promise((r) => setTimeout(r, 500));
    const mundos = document.getElementById('worlds-screen');
    s.botao(mundos, 'Criar novo').click();
    await new Promise((r) => setTimeout(r, 400));
    const campos = [...mundos.querySelectorAll('input, select')].filter((c) => c.type !== 'file');
    const textos = campos.filter((c) => c.tagName === 'INPUT');
    // M32: o modo é um cartão grande, não mais um <select>.
    const modo = s.botao(mundos, 'Criativo');
    textos[0].value = 'Smoke'; textos[0].dispatchEvent(new Event('input', { bubbles: true }));
    textos[1].value = 'smoke-2026'; textos[1].dispatchEvent(new Event('input', { bubbles: true }));
    modo.click();
    s.botao(mundos, 'Criar e jogar').click();
    return true;
  })()`);
  // "Pisa" é `onGround`: o jogo só solta o jogador na gravidade quando o
  // terreno do nascimento chegou, e antes disso ele fica parado no ar. O
  // criativo nasce voando (doc 06 §9) — o voo é desligado para ele pousar.
  await ate(cdp, `(() => {
    const c = window.__craftlite;
    if (c === undefined) return false;
    c.player.flying = false;
    return c.player.onGround === true;
  })()`, 120000);
  passo('cria o mundo e o jogador pisa em chão carregado', true);

  // 3. Andar 10 s.
  const antes = JSON.parse(await cdp.avaliar('JSON.stringify([__craftlite.player.x, __craftlite.player.z])'));
  // Anda como gente: pula degrau (um toque de espaço por vez, longe do
  // anterior — dois em 300 ms ligam o voo) e vira 90° se empacar num tronco.
  const inicio = Date.now();
  let volta = 0;
  while (Date.now() - inicio < 10000) {
    await cdp.avaliar("__smoke.tecla('keydown', 'KeyW')");
    if (volta % 3 === 1) {
      await cdp.avaliar("__smoke.tecla('keydown', 'Space')");
      await esperar(120);
      await cdp.avaliar("__smoke.tecla('keyup', 'Space')");
    }
    if (volta % 6 === 5) await cdp.avaliar('__craftlite.player.yaw += Math.PI / 2');
    volta++;
    await esperar(400);
  }
  await cdp.avaliar("__smoke.tecla('keyup', 'KeyW')");
  const depois = JSON.parse(await cdp.avaliar('JSON.stringify([__craftlite.player.x, __craftlite.player.z])'));
  const andou = Math.hypot(depois[0] - antes[0], depois[1] - antes[1]);
  passo('anda 10 s', andou > 2, `${andou.toFixed(1)} blocos`);

  // 4. Quebrar um bloco: o que está debaixo dos pés, pelo caminho da interação.
  const alvo = JSON.parse(await cdp.avaliar(`(() => {
    const { session, player, world } = window.__craftlite;
    player.pitch = Math.PI / 2 - 0.01;
    session.interaction.updateTarget();
    const t = session.interaction.state.target;
    if (t === null) return 'null';
    const pos = [t.x, t.y, t.z];
    session.interaction.tickBreaking(true, null);
    return JSON.stringify({ pos, agora: world.getBlock(pos[0], pos[1], pos[2]) });
  })()`));
  passo('quebra um bloco', alvo !== null && alvo.agora === 0, JSON.stringify(alvo?.pos));

  // 4b. Cota cheia (M23, doc 11 §4): o banco recusa toda gravação, como no
  // aparelho sem espaço. A tela tem que abrir e, com o espaço de volta, o
  // "Tentar salvar de novo" grava e fecha — o bloco quebrado continua pendente
  // e vai para o disco aí, o que o passo 6 confere depois de recarregar.
  // A tela vem do pedaço "depois" (`u/`, M25): ela abre quando ele chega.
  await cdp.avaliar(`(async () => {
    window.__smoke.put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { throw new DOMException('cheio', 'QuotaExceededError'); };
    await window.__craftlite.save.saveAll();
    return true;
  })()`);
  const aberta = await ate(cdp, "__smoke.visivel('storage-full') !== null", 15000).catch(() => false);
  await cdp.avaliar(`(() => {
    IDBObjectStore.prototype.put = window.__smoke.put;
    const tela = window.__smoke.visivel('storage-full');
    if (tela !== null) window.__smoke.botao(tela, 'Tentar salvar').click();
    return true;
  })()`);
  passo('cota cheia: a tela abre (vinda do pedaço u/)', aberta === true);
  await ate(cdp, "__smoke.visivel('storage-full') === null", 15000);
  passo('cota cheia: com espaço de volta, "Tentar salvar de novo" grava e fecha', true);

  // 5. Salvar e sair pela pausa.
  await cdp.avaliar(`(async () => {
    __smoke.tecla('keydown', 'Escape'); __smoke.tecla('keyup', 'Escape');
    return true;
  })()`);
  await ate(cdp, "__smoke.visivel('pause-menu') !== null", 10000);
  await cdp.avaliar("__smoke.botao(document.getElementById('pause-menu'), 'Salvar e Sair').click(), true");
  // "Salvar e Sair" grava e **recarrega a página** (`main.ts`): é a saída do
  // jogo para o título. A página nova não tem `__smoke` — é assim que se sabe
  // que a recarga aconteceu, e não só que o título apareceu.
  await ate(cdp, `window.__smoke === undefined && document.readyState === 'complete'
    && document.getElementById('title-screen') !== null`, 30000);
  passo('salva, sai e a página recarrega até o título', true);

  // 5b. Exportar o mundo real e simular falta de espaço na última escrita da
  // importação. A transação precisa desfazer até os chunks já enfileirados.
  await cdp.avaliar(HELPERS);
  await cdp.avaliar("__smoke.botao(document.getElementById('title-screen'), 'Mundos').click(), true");
  await ate(cdp, "!!document.querySelector('#worlds-screen .more')", 10000);
  const selecionado = await cdp.avaliar(`(() => {
    const menu = document.querySelector('.world-menu');
    const more = document.querySelector('#worlds-screen .more');
    // Só observar o código e a confirmação. A cópia e a exclusão ficam simuladas.
    let seed = '', question = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: async (value) => { seed = value; } },
    });
    const confirm = window.confirm;
    window.confirm = message => { question = message; return false; };
    try {
      more.click();
      __smoke.botao(menu, 'Copiar seed').click();
      more.click();
      __smoke.botao(menu, 'Apagar').click();
      return seed.length > 0 && question.includes('Smoke');
    } finally {
      delete navigator.clipboard;
      window.confirm = confirm;
    }
  })()`);
  passo('o menu usa o mundo selecionado para a seed e a confirmação', selecionado === true);
  await cdp.avaliar(`(() => {
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      HTMLAnchorElement.prototype.click = click;
      __smoke.archive = fetch(this.href).then(r => r.blob());
    };
    document.querySelector('#worlds-screen .more').click();
    __smoke.botao(document.querySelector('.world-menu'), 'Exportar').click();
    return true;
  })()`);
  await ate(cdp, '!!__smoke.archive', 15000);
  await cdp.avaliar(`(async () => {
    const file = new File([await __smoke.archive], 'copia.clw');
    const files = new DataTransfer();
    files.items.add(file);
    const input = document.querySelector('#worlds-screen input[type=file]');
    input.files = files.files;
    const put = IDBObjectStore.prototype.put;
    __smoke.chunks = 0;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (this.name === 'chunks') __smoke.chunks++;
      if (this.name === 'worlds') {
        IDBObjectStore.prototype.put = put;
        __smoke.copyId = value.id;
        __smoke.db = this.transaction.db;
        throw new DOMException('interrupção de teste', 'QuotaExceededError');
      }
      return put.call(this, value, ...args);
    };
    input.dispatchEvent(new Event('change'));
    return true;
  })()`);
  await ate(cdp, '!!__smoke.copyId', 15000);
  const limpa = await cdp.avaliar(`(async () => {
    const { db, copyId, chunks } = __smoke;
    const stores = [...db.objectStoreNames];
    const tx = db.transaction(stores, 'readonly');
    const keys = await Promise.all(stores.map(name => new Promise((resolve, reject) => {
      const request = tx.objectStore(name).getAllKeys();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    })));
    return chunks > 0 && !JSON.stringify(keys).includes(copyId);
  })()`);
  passo('interromper a importação não deixa registros no IndexedDB', limpa === true);
  await cdp.avaliar("__smoke.botao(document.getElementById('worlds-screen'), 'Início').click(), true");

  // 6. Voltar ao mesmo mundo.
  await cdp.avaliar(`(async () => {
    const s = window.__smoke;
    // M33: interromper uma vez a leitura dos baús durante a abertura.
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'settings' && typeof key === 'string' && key.endsWith('.tiles')) {
        IDBObjectStore.prototype.get = get;
        throw new DOMException('Leitura interrompida', 'UnknownError');
      }
      return get.call(this, key);
    };
    // M32: o JOGAR do título continua o último mundo, sem passar pela lista.
    s.botao(document.getElementById('title-screen'), 'Jogar').click();
    return true;
  })()`);
  await ate(cdp, "__smoke.visivel('load-failed') !== null", 30000);
  await cdp.avaliar("__smoke.botao(__smoke.visivel('load-failed'), 'Tentar de novo').click(), true");
  passo('repete a leitura dos baús sem recarregar a página', true);
  const [x, y, z] = alvo.pos;
  const bloco = await ate(cdp, `(() => {
    const c = window.__craftlite; if (c === undefined) return false;
    if (!c.world.isLoaded(${x}, ${z})) return false;
    return 'id:' + c.world.getBlock(${x}, ${y}, ${z});
  })()`, 90000);
  passo('depois de recarregar, o bloco continua quebrado', bloco === 'id:0', bloco);

  // 7. M34: a mesma mochila sobrevive a duas recargas por caminhos distintos.
  const erros = [];
  async function recolherErros() {
    erros.push(...JSON.parse(await cdp.avaliar('JSON.stringify(window.__smoke.erros)')));
  }
  async function reabrir(soBanco) {
    await recolherErros();
    await cdp.enviar('Page.reload');
    await ate(cdp, "window.__smoke === undefined && document.readyState === 'complete' && !!document.getElementById('title-screen')");
    await cdp.avaliar(HELPERS);
    // No perfil descartável, tirar só a cópia de emergência do mundo de teste.
    if (soBanco) await cdp.avaliar(`localStorage.removeItem(${JSON.stringify(chave)}), true`);
    await cdp.avaliar("__smoke.botao(document.getElementById('title-screen'), 'Jogar').click(), true");
    await ate(cdp, 'window.__craftlite?.world.chunkCount > 2', 90000);
  }
  const chave = await cdp.avaliar("'craftlite.emergency.' + __craftlite.save.worldMeta.id + '.local'");
  const shift = await cdp.avaliar(`(() => {
    const { session, items } = __craftlite;
    const inv = session.inventory;
    const plank = items.get('oak_planks').id;
    const log = items.get('oak_log').id;
    const stack = (item, count) => ({ item, count, damage: 0 });
    session.workbench.toggleInventory();
    for (let i = 0; i < 36; i++) inv.set(i, stack(plank, 64));
    for (const space of [0, 1, 2, 3, 4, 6, 8]) {
      inv.set(0, stack(plank, 64 - space));
      inv.set(41, stack(log, 2));
      inv.click(45, 'left', { shift: true });
      const crafts = Math.floor(space / 4);
      if (inv.countOf(plank) !== 36 * 64 - space + 4 * crafts ||
          (inv.get(41)?.count ?? 0) !== 2 - crafts) return false;
    }
    for (let i = 0; i < 46; i++) inv.set(i, null);
    inv.set(0, { ...stack(plank, 3), name: 'Casa' });
    inv.set(1, { ...stack(plank, 2), name: 'Ponte' });
    inv.click(0, 'left');
    inv.click(1, 'left');
    const ok = inv.get(1)?.name === 'Casa' && inv.cursor?.name === 'Ponte';
    inv.click(0, 'left');
    return ok;
  })()`);
  passo('Shift só fabrica lotes inteiros e nomes diferentes continuam separados', shift === true);

  const salvo = await cdp.avaliar(`(async () => {
    const { session, items, save } = __craftlite;
    const inv = session.inventory;
    const item = items.get('diamond').id;
    inv.set(0, { item, count: 3, damage: 0 });
    inv.set(1, { item, count: 2, damage: 0 });
    inv.click(0, 'left');
    return await save.saveAll() && inv.cursor?.count === 3 && inv.countOf(item) === 2
      && session.workbench.openScreen === 'inventory';
  })()`);
  if (!salvo) throw new Error('não salvou com três diamantes no cursor');
  await reabrir(true);
  const cinco = await cdp.avaliar(`(() => {
    const { session, items } = __craftlite;
    return session.inventory.countOf(items.get('diamond').id) === 5 && session.inventory.cursor === null;
  })()`);
  passo('IndexedDB devolve uma só vez os dois diamantes guardados e os três do cursor', cinco === true);

  // O evento real da página executa a cópia síncrona. Interromper a escrita do
  // jogador no banco e impedir que beforeunload refaça a cópia durante o reload.
  const emergencia = await cdp.avaliar(`(async () => {
    const { session, items, save } = __craftlite;
    const inv = session.inventory, work = session.workbench;
    const diamond = items.get('diamond').id;
    work.setScreen('crafting', work.bench);
    if (!inv.take(diamond, 3)) return false;
    work.bench.set(8, { item: diamond, count: 3, damage: 0, name: 'Bancada' });
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'players') throw new DOMException('Teste de interrupção', 'UnknownError');
      return put.apply(this, args);
    };
    const persist = save.saveAll.bind(save);
    let pending;
    save.saveAll = () => (pending = persist());
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    save.writeEmergency = () => {};
    const saved = await pending;
    const copy = JSON.parse(localStorage.getItem(${JSON.stringify(chave)}));
    return saved === false && copy.inTransit?.[0]?.name === 'Bancada'
      && work.bench.get(8)?.count === 3 && inv.countOf(diamond) === 2;
  })()`);
  if (!emergencia) throw new Error('falhou a cópia de emergência da bancada');
  await reabrir(false);
  const bancada = await cdp.avaliar(`(() => {
    const { session, items } = __craftlite;
    const inv = session.inventory;
    return inv.countOf(items.get('diamond').id) === 5 && session.workbench.bench.isEmpty
      && inv.slots.find(s => s?.name === 'Bancada')?.count === 3;
  })()`);
  passo('aba oculta e banco interrompido recuperam os três diamantes da bancada', bancada === true);
  await recolherErros();
  passo('nenhum erro na página', erros.length === 0, erros.slice(0, 3).join(' | '));
  console.log(`\nsmoke: ${passos.length} passos, todos verdes`);
} catch (e) {
  console.error('\nsmoke FALHOU:', e.message);
  process.exitCode = 1;
} finally {
  cdp?.fechar();
  chrome.kill();
  server.close();
}
