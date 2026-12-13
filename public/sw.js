/**
 * Service worker do CraftLite (doc 11 §7).
 *
 * O HTML e os módulos formam uma versão só. Revalidar o HTML isoladamente
 * poderia apontar o jogo offline para módulos que ainda não foram instalados.
 * Só os extras (como mods) são revalidados em segundo plano.
 *
 * Só entra em cache o que é do próprio site. Requisição de terceiro passa
 * direto — o jogo não tem nenhuma, e cachear às cegas é como se acumula lixo.
 */

const VERSION = self.__CRAFTLITE_VERSION__ || 'dev';
const CACHE = `craftlite-${VERSION}`;

/**
 * Tudo que o jogo precisa para abrir sem rede.
 *
 * `__CRAFTLITE_ASSETS__` é substituído no build pela lista real de arquivos
 * emitidos (bundle, worker de chunks, ícones) — sem isso, o precache era só o
 * HTML e o jogo **dependia de ter sido aberto uma vez com rede** para o bundle
 * entrar no cache sob demanda. Instalar o PWA e só depois ficar offline dava
 * uma tela em branco.
 */
const ASSETS = self.__CRAFTLITE_ASSETS__ || [];
const SHELL = ['./', './index.html', './manifest.webmanifest', ...ASSETS];

const urls = SHELL.map((path) => new URL(path, self.registration.scope).href);
const shell = new Set(urls);

async function install() {
  // Um sw.js copiado sem a injeção do build não pode substituir o jogo.
  if (ASSETS.length === 0) throw new Error('Lista de arquivos ausente');
  const cache = await caches.open(CACHE);
  try {
    // addAll é atômico. Um 503 ou erro de escrita rejeita o install inteiro.
    await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
    // Alguns servidores devolvem a página de erro com status 200.
    for (const url of urls) {
      if (!url.endsWith('.js')) continue;
      const response = await cache.match(url);
      if (!/javascript|ecmascript/i.test(response?.headers.get('Content-Type') ?? '')) {
        throw new Error(`Módulo inválido: ${url}`);
      }
    }
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
  await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(install());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('craftlite-') && key !== CACHE)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Parâmetros como a semente não mudam o arquivo servido.
  const key = url.origin + url.pathname;
  if (shell.has(key)) {
    event.respondWith(caches.match(key, { cacheName: CACHE }).then((cached) => cached ?? fetch(request)));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      // Só guarda resposta completa e válida; opaque/erro poluiria o cache.
      if (response.ok && response.type === 'basic') {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => undefined);

  if (cached !== undefined) {
    // Revalida em segundo plano sem segurar a resposta.
    event_waitUntil(network);
    return cached;
  }

  const response = await network;
  if (response !== undefined) return response;

  // Offline e sem cache: navegação cai no shell, o resto falha honestamente.
  if (request.mode === 'navigate') {
    const shell = await cache.match('./index.html');
    if (shell !== undefined) return shell;
  }
  return new Response('Offline', { status: 503, statusText: 'Offline' });
}

/** `event.waitUntil` fora do handler não existe; isto só evita unhandled rejection. */
function event_waitUntil(promise) {
  promise.catch(() => undefined);
}

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
