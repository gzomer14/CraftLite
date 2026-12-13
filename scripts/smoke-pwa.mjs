/** M35 — atualização interrompida e recuperação do jogo offline em PT e EN. */
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { conectar } from './cdp.mjs';
import { chromeBin, chromeFlags } from './chrome.mjs';

let version = 1;
let offline = false;
let failWorker = false;
let failures = 0;
const types = {
  '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
const server = createServer((req, res) => {
  // Derruba a origem também para as requisições do próprio service worker.
  if (offline) return req.socket.destroy();
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve('dist', '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(resolve('dist') + '/') || !existsSync(file) || !statSync(file).isFile()) {
    return res.writeHead(404).end();
  }
  if (failWorker && path.startsWith('/assets/chunk.worker')) {
    failures++;
    return res.writeHead(503).end();
  }
  let bytes = readFileSync(file);
  if (path === '/sw.js') {
    bytes = bytes.toString().replace(/const VERSION = "[^"]+"/, `const VERSION = "smoke${version}"`);
  } else if (file.endsWith('/index.html')) {
    bytes = bytes.toString().replace('<html ', `<html data-build="${version}" `);
  }
  res.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': types[extname(file)] });
  res.end(bytes);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = 'http://127.0.0.1:' + server.address().port + '/';
const port = 9379;
const chrome = spawn(chromeBin(), [...chromeFlags(), '--headless=new', '--use-gl=angle',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
  '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'cl-pwa-')), '--remote-debugging-port=' + port, 'about:blank'],
{ stdio: 'ignore', env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } });
let c;
async function check(code, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await c.avaliar(code).catch(() => false)) return;
    await wait(200);
  }
  throw new Error('Tempo esgotado aguardando ' + code);
}

async function update(expected) {
  await c.avaliar(`(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    window.updateState = '';
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.onstatechange = () => { window.updateState = worker.state; };
    }, { once: true });
    await reg.update();
  })()`);
  await check(`window.updateState === '${expected}'`);
}

async function openOffline(build, language, create = false) {
  await c.avaliar(`localStorage.setItem('craftlite.settings.v1', JSON.stringify({language:'${language}'}));
    window.oldPage = true`);
  offline = true;
  await c.enviar('Page.navigate', { url: url + '?smoke&langTest=' + language });
  await check("!window.oldPage && !!document.querySelector('#title-screen .play')");
  assert.equal(await c.avaliar('document.documentElement.dataset.build'), String(build));
  assert.equal(await c.avaliar("document.querySelector('#title-screen .play .label').textContent"),
    language === 'pt' ? 'Jogar' : 'Play');
  await c.avaliar("document.querySelector('#title-screen .play').click()");
  if (create) {
    for (const label of ['Criar novo', 'Criar e jogar']) {
      await check(`(() => {
        const button = [...document.querySelectorAll('#worlds-screen button')].find(b => b.textContent.startsWith('${label}'));
        if (!button) return false;
        button.click();
        return true;
      })()`);
    }
  }
  await check('window.__craftlite?.player.onGround === true', 120000);
  assert.equal(await c.avaliar('window.__craftlite.save.saveAll()'), true);
  console.log(`✓ Versão ${build} em ${language} offline, terreno carregado e mundo salvo`);
}

try {
  c = await conectar(port);
  await c.enviar('Page.navigate', { url });
  await check("!!document.getElementById('title-screen') && !!navigator.serviceWorker.controller");
  const files = await c.avaliar(`(async () => {
    const cache = await caches.open('craftlite-smoke1');
    return (await cache.keys()).map(req => new URL(req.url).pathname);
  })()`);
  for (const prefix of ['/index.html', '/a/', '/assets/chunk.worker', '/l/', '/n/', '/u/']) {
    assert.ok(files.some(file => file.startsWith(prefix)), 'Ausente no cache: ' + prefix);
  }
  version = 2;
  failWorker = true;
  await update('redundant');
  assert.ok(failures > 0, 'O servidor deveria ter recusado o worker');
  assert.deepEqual(await c.avaliar('caches.keys()'), ['craftlite-smoke1']);
  // Mesmo online, a versão antiga deve continuar servindo o próprio HTML.
  assert.ok(await c.avaliar("fetch('./').then(r => r.text()).then(html => html.includes('data-build=\"1\"'))"));
  await openOffline(1, 'pt', true);
  await openOffline(1, 'en');
  offline = false;
  failWorker = false;
  await update('activated');
  assert.deepEqual(await c.avaliar('caches.keys()'), ['craftlite-smoke2']);
  await openOffline(2, 'pt');
  await openOffline(2, 'en');
} finally {
  c?.fechar();
  chrome.kill();
  server.close();
}
