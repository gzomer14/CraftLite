/**
 * O visual novo (melhorias de 2026-12-24): pontilhado, folha, tijolo, lateral da
 * grama, cor da água, praia nevada e o panorama do título.
 */
import { describe, expect, it } from 'vitest';
import { TEXTURES } from '../src/data/textures';
import { renderRecipe } from '../src/render/texgen';
import { FRINGE_ALPHA, inventoryTintOf } from '../src/data/tints';
import { BLOCK_BY_NAME, defOf, makeState, SAND, texOf } from '../src/data/blocks';
import {
  BIOME_BEACH, BIOME_OCEAN, BIOME_SNOWY_BEACH, BIOMES, pickBiome,
} from '../src/data/biomes';
import { TerrainNoise, generateChunk } from '../src/world/gen/terrain';
import { seedFromString } from '../src/core/rng';
import { SEA_LEVEL } from '../src/world/chunk';
import { PanoramaPainter, SIDE, HEIGHT, buildScene } from '../src/ui/panorama';
import { TERRAIN_FS_300, TERRAIN_VS_300 } from '../src/render/shaders/terrain.glsl';

const SEED = 12345;
const cache = new Map<string, Uint8ClampedArray>();
function tex(name: string): Uint8ClampedArray {
  let hit = cache.get(name);
  if (hit === undefined) {
    hit = renderRecipe(TEXTURES[name], SEED, tex);
    cache.set(name, hit);
  }
  return hit;
}
const luma = (d: Uint8ClampedArray, x: number, y: number): number => {
  const o = ((y & 15) * 16 + (x & 15)) << 2;
  return d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
};
const holes = (d: Uint8ClampedArray): number => {
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 128) n++;
  return n / 256;
};
const def = (name: string) => defOf(makeState(BLOCK_BY_NAME.get(name)!.id));

describe('texturas sem xadrez', () => {
  it('a pedra não alterna claro e escuro a cada pixel', () => {
    // O xadrez é a energia na frequência mais alta: soma com sinal (−1)^(x+y).
    const d = tex('block/stone');
    let checker = 0;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) checker += luma(d, x, y) * ((x + y) & 1 ? -1 : 1);
    }
    expect(Math.abs(checker) / 256).toBeLessThan(3);
  });

  it('as folhas têm furo, mas menos de um pixel em cada seis', () => {
    for (const name of ['oak_leaves', 'birch_leaves', 'spruce_leaves', 'jungle_leaves']) {
      const h = holes(tex(`block/${name}`));
      expect(h, name).toBeGreaterThan(0.01);
      expect(h, name).toBeLessThan(1 / 6);
    }
  });

  it('o tijolo recebe a luz de cima e da esquerda', () => {
    const d = tex('block/stone_bricks');
    let left = 0, right = 0, mortar = 0;
    for (let y = 2; y < 7; y++) { left += luma(d, 1, y); right += luma(d, 7, y); mortar += luma(d, 0, y); }
    expect(left).toBeGreaterThan(right);
    expect(mortar).toBeLessThan(right);
  });

  it('a água é quase cinza: a cor dela vem do bioma', () => {
    const d = tex('block/water');
    expect(d[2] - d[0]).toBeLessThan(40);
    expect(d[0]).toBeGreaterThan(180);
  });
});

describe('bloco de grama', () => {
  it('a lateral é terra com a franja marcada pelo alfa', () => {
    expect(texOf(def('grass_block'), 'side')).toBe('block/grass_side');
    const d = tex('block/grass_side');
    for (let x = 0; x < 16; x++) {
      expect(d[(x << 2) + 3]).toBe(FRINGE_ALPHA);
      expect(d[((15 * 16 + x) << 2) + 3]).toBe(255);
    }
  });

  it('na mão e no ícone, grama e folha têm cor, e pedra não', () => {
    expect(inventoryTintOf(def('grass_block'))).not.toBeNull();
    expect(inventoryTintOf(def('oak_leaves'))).not.toBeNull();
    expect(inventoryTintOf(def('stone'))).toBeNull();
  });

  it('o giro por bloco fica atrás do GRASS_TURN, fora do T0', () => {
    expect(TERRAIN_VS_300).toMatch(/#ifdef GRASS_TURN/);
    expect(TERRAIN_FS_300).toMatch(/#ifdef GRASS_TURN/);
  });
});

describe('praia nevada', () => {
  it('só existe no frio; no resto a praia é a de sempre', () => {
    expect(pickBiome(SEA_LEVEL, SEA_LEVEL, -0.8, 0, 0)).toBe(BIOME_SNOWY_BEACH);
    expect(pickBiome(SEA_LEVEL, SEA_LEVEL, 0.5, 0, 0)).toBe(BIOME_BEACH);
    expect(pickBiome(SEA_LEVEL - 9, SEA_LEVEL, -0.8, 0, 0)).toBe(BIOME_OCEAN);
    for (let i = 0; i < BIOMES.length; i++) expect(BIOMES[i].id).toBe(i);
  });

  it('mistura areia e neve na mesma praia', () => {
    const seed = seedFromString('vila-3');
    const noise = new TerrainNoise(seed);
    const snow = BLOCK_BY_NAME.get('snow_block')!.id;
    let sands = 0, snows = 0;
    // A costa fria em volta de (−744, −288) desta seed.
    for (let cz = -20; cz < -16; cz++) {
      for (let cx = -48; cx < -44; cx++) {
        const chunk = generateChunk(seed, noise, cx, cz, {
          caves: false, ores: false, decoration: false, structures: false,
        });
        for (let i = 0; i < 256; i++) {
          if (chunk.biomeMap[i] !== BIOME_SNOWY_BEACH) continue;
          for (let y = SEA_LEVEL + 8; y >= SEA_LEVEL; y--) {
            const id = defOf(chunk.getBlock(i & 15, y, i >> 4)).id;
            if (id === 0) continue;
            if (id === SAND) sands++;
            else if (id === snow) snows++;
            break;
          }
        }
      }
    }
    expect(sands).toBeGreaterThan(20);
    expect(snows).toBeGreaterThan(20);
  });
});

describe('panorama do título', () => {
  it('a maquete é a mesma toda vez e tem água, grama e árvore', () => {
    const a = buildScene();
    expect(a.length).toBe(SIDE * SIDE * HEIGHT);
    expect(a).toEqual(buildScene());
    const seen = new Set(a);
    for (const block of [1, 5, 6, 7]) expect(seen.has(block)).toBe(true);
  });

  it('pinta todas as linhas, com céu em cima e chão embaixo', () => {
    const p = new PanoramaPainter(48, 24, tex);
    while (!p.done) p.paintRow();
    const top = 24 << 2;
    expect(p.pixels[top + 2]).toBeGreaterThan(p.pixels[top]);
    for (let i = 3; i < p.pixels.length; i += 4) expect(p.pixels[i]).toBe(255);
    const ground = ((23 * 48 + 24) << 2);
    expect(p.pixels[ground + 2]).toBeLessThan(230);
  });

  it('sem textura nenhuma ainda desenha', () => {
    const p = new PanoramaPainter(8, 4, () => null);
    while (!p.done) p.paintRow();
    expect(p.row).toBe(4);
  });
});
