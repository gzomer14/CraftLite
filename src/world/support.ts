/**
 * O apoio de um bloco (doc 04 §3, M7): a regra única que a colocação e a queda
 * consultam.
 *
 * Eram duas cópias, uma em `game/interaction.ts` e outra em `redstone.ts`, e
 * cada tipo novo de apoio teria de entrar nas duas do mesmo jeito. Quem perde o
 * apoio vira item em `Redstone.dropUnsupported`.
 */

import { BLOCKS, blockIdOf, stateBitsOf } from '../data/blocks';
import { FACING_STEP } from './mesh/shapes';
import { ROLES, mountDir } from './redstoneroles';
import type { World } from './world';

/** Bloco inteiro: sólido e opaco. É o apoio de tocha, pó, trilho e planta. */
function isFull(world: World, x: number, y: number, z: number): boolean {
  return ROLES.conductive[blockIdOf(world.getBlock(x, y, z))] === 1;
}

/**
 * Qualquer coisa sólida: vidro, laje e cerca seguram porta, quadro e placa.
 * Mais solto que `isFull` de propósito — são peças de decoração, e exigir bloco
 * cheio derrubaria casas que já estão de pé nos mundos salvos.
 */
function isSolid(world: World, x: number, y: number, z: number): boolean {
  return BLOCKS[blockIdOf(world.getBlock(x, y, z))]?.solid === true;
}

/**
 * true se `state`, em `(x, y, z)`, tem onde se apoiar.
 *
 * Apoio em coluna que não está carregada conta como presente: fora do mundo
 * carregado o `getBlock` responde ar, e o quadro na divisa do chunk cairia.
 */
export function hasSupport(
  world: World, state: number, x: number, y: number, z: number,
): boolean {
  const id = blockIdOf(state);
  const def = BLOCKS[id];
  if (def === undefined) return true;
  switch (def.support) {
    case 'none':
      return true;
    case 'below':
      // Cana sobre cana, cacto sobre cacto: a coluna é o próprio apoio.
      return isFull(world, x, y - 1, z)
        || (def.stackable && blockIdOf(world.getBlock(x, y - 1, z)) === id);
    case 'mount': {
      const dir = mountDir(stateBitsOf(state) & 7);
      return !world.isLoaded(x + dir[0], z + dir[2])
        || isFull(world, x + dir[0], y + dir[1], z + dir[2]);
    }
    case 'floor':
      return isSolid(world, x, y - 1, z);
    case 'wall':
    case 'floor_or_wall': {
      if (def.support === 'floor_or_wall' && isSolid(world, x, y - 1, z)) return true;
      const step = FACING_STEP[stateBitsOf(state) & 3];
      return !world.isLoaded(x + step[0], z + step[1])
        || isSolid(world, x + step[0], y, z + step[1]);
    }
  }
}
