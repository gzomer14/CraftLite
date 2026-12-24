/**
 * Correnteza (revisão de 2026-12-24): para onde a água de uma célula corre.
 *
 * Sai do nível dos vizinhos, sem guardar nada: a água escorre para o vizinho
 * mais raso, e para o vazio que tem água um andar abaixo (a beira da queda).
 * Mar, lago e rio gerado são só fonte, então neles a conta dá zero.
 *
 * Quem chama já sabe que está na água; em terra firme isto não custa nada.
 */

import { WATER, blockIdOf, defOf } from '../data/blocks';
import { fluidLevel } from './fluids';
import type { World } from './world';

/** Empurrão por tick. Contra a corrente se nada, mas bem devagar. */
export const CURRENT_PUSH = 0.014;

/** Direção da corrente da última `currentAt` que devolveu true, normalizada. */
export const CURRENT = { x: 0, z: 0 };

const DIRS = [1, 0, -1, 0, 0, 1, 0, -1] as const;

/** Escreve em `CURRENT` a corrente da célula. Devolve false se a água está parada. */
export function currentAt(world: World, x: number, y: number, z: number): boolean {
  const here = world.getBlock(x, y, z);
  if (blockIdOf(here) !== WATER) return false;
  const level = fluidLevel(here);
  let fx = 0;
  let fz = 0;
  for (let d = 0; d < 8; d += 2) {
    const nx = x + DIRS[d];
    const nz = z + DIRS[d + 1];
    const beside = world.getBlock(nx, y, nz);
    let drop = 0;
    if (blockIdOf(beside) === WATER) drop = fluidLevel(beside) - level;
    else if (!defOf(beside).solid && blockIdOf(world.getBlock(nx, y - 1, nz)) === WATER) {
      drop = 8 - level;
    }
    fx += DIRS[d] * drop;
    fz += DIRS[d + 1] * drop;
  }
  const length = Math.hypot(fx, fz);
  if (length === 0) return false;
  CURRENT.x = fx / length;
  CURRENT.z = fz / length;
  return true;
}
