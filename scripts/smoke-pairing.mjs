/** Controles comuns aos testes de pareamento da página de prova e do jogo. */
import { setTimeout as wait } from 'node:timers/promises';

export const clickButton = (label, root = 'document') => `(() => {
  const button = [...${root}.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(${JSON.stringify(label)}));
  if (!button) throw new Error('Botão ausente: ' + ${JSON.stringify(label)});
  button.click();
  return true;
})()`;

export async function waitCode(cdp, root = '#app') {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    const result = await cdp.avaliar(`(() => {
      const panel = document.querySelector('${root}');
      return {
        error: panel?.querySelector('[data-no-candidates]')?.textContent,
        code: panel?.querySelector('.code, .net-code')?.textContent,
      };
    })()`);
    if (result.error) throw new Error('WebRTC indisponível neste ambiente. ' + result.error);
    if (result.code) return result.code;
    await wait(200);
  }
  throw new Error('Tempo esgotado aguardando o código em ' + root);
}
