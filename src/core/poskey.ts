/**
 * Posição de bloco num número só, para `Map` e `Set` sem alocar string.
 *
 * 23 bits por eixo horizontal (±4 milhões de blocos) e 7 para Y (mundo de 128):
 * 53 bits, o que um double guarda sem arredondar. Até 2026-12-24 seis módulos
 * tinham cada um a sua cópia, com 26 bits por eixo. São 59 bits: com X negativo
 * o número perdia os seis de baixo, que são o Y, e blocos empilhados viravam a
 * mesma posição. Dois baús um sobre o outro dividiam o mesmo registro, e o
 * circuito e a água perdiam atualizações.
 */

const AXIS = 0x800000;
const MASK = AXIS - 1;
const SIGN = AXIS / 2;
const LAYERS = 128;

export function positionKey(x: number, y: number, z: number): number {
  return ((x & MASK) * AXIS + (z & MASK)) * LAYERS + (y & (LAYERS - 1));
}

export function yOfKey(key: number): number {
  return key % LAYERS;
}

export function xOfKey(key: number): number {
  return signed(Math.floor(key / (LAYERS * AXIS)));
}

export function zOfKey(key: number): number {
  return signed(Math.floor(key / LAYERS) % AXIS);
}

function signed(value: number): number {
  return value >= SIGN ? value - AXIS : value;
}
