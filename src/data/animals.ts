/**
 * Os bichos do M27: cavalo, gato, coelho, bacalhau e salmão.
 *
 * As três tabelas deles num arquivo só (mob, nascimento e pele), porque a de
 * `mobs.ts` já está no teto de linhas; quem as junta às outras são `mobs.ts` e
 * `mobskins.ts`. O modelo de cada um está em `mobmodels.ts`.
 *
 * Pele por variante: a do cavalo tem as pelagens primeiro e as mesmas com sela
 * depois, na mesma ordem (`HORSE_COATS`, `game/steed.ts`).
 */

import type { GoalName, MobSpec, SpawnRule } from './mobs';
import type { SkinRecipe } from '../render/skingen';

type Rgb = [number, number, number];

/** Pelagens do cavalo; a variante `n + HORSE_COATS` é a `n` com sela. */
export const HORSE_COATS = 3;
const CAT_COATS = 3;
const RABBIT_COATS = 2;

/** Bicho de pasto, como a vaca. */
const GRAZER: readonly GoalName[] = [
  'floatInWater', 'panic', 'breed', 'followItem', 'wander', 'lookAtPlayer',
];

const HORSE_SKINS = ['horse', 'horse_white', 'horse_black'];

export const ANIMAL_SPECS: readonly MobSpec[] = [
  {
    id: 22, name: 'horse', display: 'Cavalo', category: 'passive',
    health: 22, width: 1.2, height: 1.7, speed: 1.6,
    followRange: 12, xp: [1, 3],
    drops: [{ item: 'leather', count: [0, 2] }],
    goals: GRAZER, model: 'horse', skin: 'horse', sound: 'horse',
    despawnable: false,
    traits: {
      temptItem: 'apple', breedItem: 'apple', coats: HORSE_COATS,
      variantSkins: [...HORSE_SKINS, ...HORSE_SKINS.map((name) => `${name}_saddled`)],
      /*
       * 8,5 blocos/s: metade a mais que correr. O gênero passa disso, mas quem
       * carrega o mundo na frente do cavalo é um celular fraco com alcance 4.
       */
      mount: { speed: 8.5, jump: 0.62, seat: 0.95 },
    },
  },
  {
    id: 23, name: 'cat', display: 'Gato', category: 'passive',
    health: 10, width: 0.6, height: 0.7, speed: 3.2,
    followRange: 12, xp: [1, 3],
    drops: [{ item: 'string', count: [0, 2] }],
    // Cruzar e comida vêm antes de seguir o dono, que nunca larga o tick.
    goals: [
      'floatInWater', 'panic', 'breed', 'followItem', 'followOwner', 'wander', 'lookAtPlayer',
    ],
    model: 'cat', skin: 'cat', sound: 'cat',
    despawnable: false,
    traits: {
      tameItem: 'cod', tameChance: 1 / 3, temptItem: 'cod', breedItem: 'cod', coats: CAT_COATS,
      variantSkins: ['cat', 'cat_gray', 'cat_black'],
    },
  },
  {
    id: 24, name: 'rabbit', display: 'Coelho', category: 'passive',
    health: 3, width: 0.4, height: 0.55, speed: 2.4,
    followRange: 8, xp: [1, 3],
    // Sem a pele do gênero, que só serve para virar couro: cai o couro.
    drops: [{ item: 'rabbit', count: [0, 1] }, { item: 'leather', count: 1, chance: 0.3 }],
    goals: GRAZER, model: 'rabbit', skin: 'rabbit', sound: 'rabbit',
    despawnable: false,
    traits: {
      hops: true, temptItem: 'carrot', breedItem: 'carrot', coats: RABBIT_COATS,
      variantSkins: ['rabbit', 'rabbit_white'],
    },
  },
  {
    id: 25, name: 'cod', display: 'Bacalhau', category: 'water',
    health: 3, width: 0.5, height: 0.35, speed: 1.6,
    followRange: 8, xp: [1, 3],
    drops: [{ item: 'cod', count: 1 }],
    goals: ['panic', 'wander'], model: 'fish', skin: 'cod', sound: 'squid',
    despawnable: true, traits: { swims: true, aquatic: true },
  },
  {
    id: 26, name: 'salmon', display: 'Salmão', category: 'water',
    health: 3, width: 0.5, height: 0.35, speed: 2,
    followRange: 8, xp: [1, 3],
    drops: [{ item: 'salmon', count: 1 }],
    goals: ['panic', 'wander'], model: 'fish', skin: 'salmon', sound: 'squid',
    despawnable: true, traits: { swims: true, aquatic: true },
  },
];

export const ANIMAL_SPAWNS: Record<string, SpawnRule> = {
  horse: { light: 'bright', ground: ['grass_block'], minY: 60, maxY: 110, biomes: ['plains', 'savanna', 'flower_plains'], packMin: 2, packMax: 3, weight: 4 },
  cat: { light: 'bright', ground: ['grass_block'], minY: 60, maxY: 110, biomes: ['plains', 'forest', 'swamp', 'birch_forest', 'jungle'], packMin: 1, packMax: 1, weight: 3 },
  rabbit: { light: 'bright', ground: ['grass_block', 'sand', 'snow_block', 'podzol'], minY: 60, maxY: 115, biomes: ['desert', 'snowy_plains', 'taiga', 'flower_plains', 'forest'], packMin: 2, packMax: 3, weight: 5 },
  cod: { light: 'any', ground: [], inWater: true, minY: 45, maxY: 62, biomes: ['ocean', 'river', 'beach', 'snowy_beach'], packMin: 2, packMax: 4, weight: 8 },
  salmon: { light: 'any', ground: [], inWater: true, minY: 45, maxY: 62, biomes: ['ocean', 'river'], packMin: 1, packMax: 3, weight: 6 },
};

const INK: Rgb = [26, 24, 28];
const SADDLE: Rgb = [122, 66, 34];

function horse(base: Rgb, mane: Rgb, saddled: boolean): SkinRecipe {
  return {
    base, noise: 0.08,
    parts: { mane, tail: mane, snout: [base[0] * 0.75, base[1] * 0.75, base[2] * 0.75], leg: [base[0] * 0.8, base[1] * 0.8, base[2] * 0.8] },
    details: [
      { kind: 'eyes', part: 'head', color: INK, y: 0.2, size: 1, gap: 3 },
      { kind: 'mouth', part: 'snout', color: INK, y: 0.6, w: 4, h: 1 },
      ...(saddled ? [{ kind: 'saddle' as const, part: 'body', color: SADDLE }] : []),
    ],
  };
}

function cat(base: Rgb, stripe: Rgb, eyes: Rgb): SkinRecipe {
  return {
    base, noise: 0.08,
    parts: { snout: [236, 226, 212], tail: stripe },
    details: [
      { kind: 'band', part: 'body', color: stripe, y: 0.2, h: 1 },
      { kind: 'band', part: 'body', color: stripe, y: 0.6, h: 1 },
      { kind: 'eyes', part: 'head', color: eyes, y: 0.3, size: 1, gap: 2 },
    ],
  };
}

function rabbit(base: Rgb, tail: Rgb): SkinRecipe {
  return {
    base, noise: 0.1, parts: { tail },
    details: [{ kind: 'eyes', part: 'head', color: INK, y: 0.35, size: 1, gap: 2 }],
  };
}

function fish(base: Rgb, belly: Rgb, fin: Rgb): SkinRecipe {
  return {
    base, noise: 0.1, parts: { tail: fin, fin },
    details: [{ kind: 'band', part: 'body', color: belly, y: 0.7, h: 1 }],
  };
}

const BROWN: Rgb = [128, 82, 48];
const DARK: Rgb = [46, 32, 24];
const WHITE: Rgb = [226, 222, 214];
const BLACK: Rgb = [54, 48, 48];

export const ANIMAL_SKINS: Record<string, SkinRecipe> = {
  horse: horse(BROWN, DARK, false),
  horse_white: horse(WHITE, [178, 172, 164], false),
  horse_black: horse(BLACK, [28, 24, 26], false),
  horse_saddled: horse(BROWN, DARK, true),
  horse_white_saddled: horse(WHITE, [178, 172, 164], true),
  horse_black_saddled: horse(BLACK, [28, 24, 26], true),
  cat: cat([214, 142, 70], [172, 98, 40], [92, 150, 70]),
  cat_gray: cat([150, 150, 152], [104, 104, 108], [202, 172, 66]),
  cat_black: cat([48, 44, 50], [34, 30, 36], [214, 186, 62]),
  rabbit: rabbit([150, 118, 84], [226, 216, 200]),
  rabbit_white: rabbit([232, 230, 226], [250, 250, 250]),
  cod: fish([172, 148, 104], [222, 208, 176], [140, 116, 80]),
  salmon: fish([186, 74, 62], [214, 158, 132], [96, 110, 78]),
};
