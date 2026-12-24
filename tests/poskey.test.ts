/**
 * A chave de posição (correção de 2026-12-24): com X negativo ela perdia o Y, e
 * o que estava empilhado virava uma posição só.
 */

import { describe, expect, it } from 'vitest';
import { positionKey, xOfKey, yOfKey, zOfKey } from '../src/core/poskey';
import { BLOCK_BY_NAME, makeState } from '../src/data/blocks';
import { itemId, makeStack } from '../src/data/items';
import { Tiles } from '../src/game/tiles';
import { ChunkColumn } from '../src/world/chunk';
import { Redstone } from '../src/world/redstone';
import { World } from '../src/world/world';

const block = (name: string, bits = 0): number => makeState(BLOCK_BY_NAME.get(name)!.id, bits);

describe('chave de posição', () => {
  it('vai e volta em todos os quadrantes e em toda altura', () => {
    for (const x of [-4194304, -30000, -300, -1, 0, 1, 299, 4194303]) {
      for (const z of [-4194304, -17, -1, 0, 1, 4194303]) {
        for (const y of [0, 1, 63, 64, 65, 127]) {
          const key = positionKey(x, y, z);
          expect(Number.isSafeInteger(key)).toBe(true);
          expect([xOfKey(key), yOfKey(key), zOfKey(key)]).toEqual([x, y, z]);
        }
      }
    }
  });
});

describe('com X negativo', () => {
  function world(): World {
    const w = new World(1);
    for (let cz = -2; cz <= 1; cz++) for (let cx = -2; cx <= 1; cx++) w.addChunk(new ChunkColumn(cx, cz));
    return w;
  }

  it('dois baús empilhados são dois', () => {
    const w = world();
    const tiles = new Tiles(w, { onDrop: () => {}, onChanged: () => {} } as never);
    const chest = BLOCK_BY_NAME.get('chest')!.id;
    tiles.create(-5, 64, -5, chest);
    tiles.at(-5, 64, -5)!.slots[0] = makeStack(itemId('diamond'), 3);
    tiles.create(-5, 65, -5, chest);
    expect(tiles.at(-5, 65, -5)!.isEmpty).toBe(true);
    expect(tiles.at(-5, 64, -5)!.slots[0]!.count).toBe(3);
  });

  it('o pó de redstone acende em altura par e ímpar', () => {
    for (const y of [64, 65]) {
      const w = world();
      for (let x = -9; x < -3; x++) w.setBlock(x, y - 1, -5, block('stone'), 'gen');
      const redstone = new Redstone(w);
      redstone.attach();
      for (let x = -8; x < -4; x++) w.setBlock(x, y, -5, block('redstone_wire'), 'player');
      w.setBlock(-4, y, -5, block('redstone_block'), 'player');
      for (let i = 0; i < 40; i++) redstone.tick();
      expect(redstone.powerAt(-8, y, -5), `y=${y}`).toBeGreaterThan(0);
    }
  });
});
