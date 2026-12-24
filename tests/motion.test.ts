/**
 * Movimento (revisão de 2026-12-24, terceira parte): quem agacha não cai da
 * borda, a água que corre empurra, o item boia, e a planta sabe que balança.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { BLOCK_BY_NAME, WATER, makeState } from '../src/data/blocks';
import { itemId, makeStack } from '../src/data/items';
import { MOB_BY_NAME } from '../src/data/mobs';
import { Boats } from '../src/entity/boat';
import { ItemEntities } from '../src/entity/itementity';
import { MobStore } from '../src/entity/mobstore';
import { Player } from '../src/entity/player';
import { SettingsStore } from '../src/game/settings';
import { TERRAIN_VS_100, TERRAIN_VS_300, withDefines } from '../src/render/shaders/terrain.glsl';
import { buildLayerIndex } from '../src/render/layers';
import { FACE_PLANT } from '../src/render/vertex';
import { ChunkColumn } from '../src/world/chunk';
import { CURRENT, currentAt } from '../src/world/current';
import { makeFluid } from '../src/world/fluids';
import { buildBlockTables } from '../src/world/mesh/blockinfo';
import { World } from '../src/world/world';

const GROUND = 63;
const TOP = GROUND + 1;
const SNEAK = { forward: 1, strafe: 0, jump: false, sneak: true, sprint: false };
const IDLE = { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false };

const block = (name: string, bits = 0): number => makeState(BLOCK_BY_NAME.get(name)!.id, bits);

/** Mundo de ar com uma plataforma de pedra de `size`×`size` com topo em y = 64. */
function platform(size: number): World {
  const world = new World(7);
  for (let cz = -1; cz <= 1; cz++) for (let cx = -1; cx <= 1; cx++) world.addChunk(new ChunkColumn(cx, cz));
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) world.setBlock(x, GROUND, z, block('stone'), 'gen');
  }
  return world;
}

/** Canal de água para +X: fonte em x = 1, um nível a mais por bloco, até x = 8. */
function canal(): World {
  const world = platform(12);
  for (let x = 0; x < 12; x++) {
    world.setBlock(x, TOP, 4, block('stone'), 'gen');
    world.setBlock(x, TOP, 6, block('stone'), 'gen');
  }
  world.setBlock(0, TOP, 5, block('stone'), 'gen');
  for (let x = 1; x <= 8; x++) world.setBlock(x, TOP, 5, makeFluid(WATER, x - 1), 'gen');
  return world;
}

/** Poça parada: 5×5 de fontes, com `depth` blocos de fundura. */
function pool(depth: number): World {
  const world = platform(12);
  for (let y = TOP; y < TOP + depth; y++) {
    for (let z = 2; z < 7; z++) for (let x = 2; x < 7; x++) world.setBlock(x, y, z, makeFluid(WATER, 0), 'gen');
  }
  return world;
}

function survivor(x: number, z: number, yaw = 0): Player {
  const player = new Player(x, TOP, z);
  player.mode = 'survival';
  player.yaw = yaw;
  return player;
}

describe('agachado não cai da borda', () => {
  it.each([
    ['reto', 0], ['na diagonal da quina', Math.PI / 4], ['quase paralelo à borda', 0.1],
  ])('%s', (_name, yaw) => {
    const world = platform(4);
    const player = survivor(2.5, 2.5, yaw);
    for (let i = 0; i < 200; i++) player.tick(world, SNEAK);
    expect(player.y).toBe(TOP);
    // Chega até a beirada de verdade: o centro passa da borda do bloco.
    expect(player.z).toBeGreaterThan(4);
    expect(player.z).toBeLessThan(4.31);
  });

  it('em pé, cai', () => {
    const world = platform(4);
    const player = survivor(2.5, 2.5);
    for (let i = 0; i < 60; i++) player.tick(world, { ...SNEAK, sneak: false });
    expect(player.y).toBeLessThan(TOP - 1);
  });

  it('descer meio bloco agachado continua possível', () => {
    const world = platform(4);
    for (let x = 0; x < 4; x++) {
      world.setBlock(x, GROUND, 4, block('stone_slab'), 'gen');
      world.setBlock(x, GROUND, 5, block('stone_slab'), 'gen');
    }
    const player = survivor(2.5, 2.5);
    for (let i = 0; i < 60 && player.z < 5; i++) player.tick(world, SNEAK);
    expect(player.y).toBeCloseTo(GROUND + 0.5, 3);
  });

  it('pular agachado ainda passa da borda', () => {
    const world = platform(4);
    const player = survivor(2.5, 3.9);
    for (let i = 0; i < 60; i++) player.tick(world, { ...SNEAK, jump: true });
    expect(player.y).toBeLessThan(TOP - 1);
  });
});

describe('correnteza', () => {
  it('aponta para onde a água escorre, e a água parada não aponta', () => {
    const world = canal();
    expect(currentAt(world, 4, TOP, 5)).toBe(true);
    expect(CURRENT.x).toBeCloseTo(1);
    expect(CURRENT.z).toBeCloseTo(0);
    expect(currentAt(pool(2), 4, TOP, 4)).toBe(false);
    expect(currentAt(world, 10, TOP, 5)).toBe(false);
  });

  it('aponta para a beira da queda', () => {
    const world = platform(4);
    world.setBlock(3, TOP, 1, makeFluid(WATER, 0), 'gen');
    world.setBlock(4, GROUND, 1, makeFluid(WATER, 1), 'gen');
    expect(currentAt(world, 3, TOP, 1)).toBe(true);
    expect(CURRENT.x).toBeCloseTo(1);
  });

  it('leva o jogador, o bicho, o item e o barco', () => {
    const world = canal();
    const player = survivor(2.5, 5.5);
    const mobs = new MobStore(4);
    const pig = mobs.spawn(MOB_BY_NAME.get('pig')!.id, 2.5, TOP, 5.5);
    const items = new ItemEntities(4);
    items.spawn(2.5, TOP + 0.2, 5.5, makeStack(itemId('stone'), 1));
    const boats = new Boats();
    const boat = boats.spawn(2.5, TOP + 0.3, 5.5);
    for (let i = 0; i < 40; i++) {
      player.tick(world, IDLE);
      mobs.tickPhysics(world, pig);
      items.tick(world, 0, 200, 0);
      boats.tick(world);
    }
    let itemX = 0;
    items.forEach((x) => { itemX = x; });
    expect(player.x).toBeGreaterThan(3);
    expect(mobs.x[pig]).toBeGreaterThan(3);
    expect(itemX).toBeGreaterThan(3);
    expect(boats.x[boat]).toBeGreaterThan(3);
  });

  it('dá para nadar contra ela', () => {
    const world = canal();
    const player = survivor(5.5, 5.5, -Math.PI / 2);
    for (let i = 0; i < 100; i++) player.tick(world, { ...IDLE, forward: 1 });
    expect(player.x).toBeLessThan(4.5);
  });

  it('água parada não empurra, e voando no criativo também não', () => {
    const still = survivor(4.5, 4.5);
    const lake = pool(2);
    for (let i = 0; i < 60; i++) still.tick(lake, IDLE);
    expect(still.x).toBe(4.5);

    const world = canal();
    const flyer = survivor(3.5, 5.5);
    flyer.mode = 'creative';
    flyer.flying = true;
    for (let i = 0; i < 60; i++) flyer.tick(world, IDLE);
    expect(flyer.x).toBe(3.5);
  });
});

describe('item na água', () => {
  function drop(world: World, y: number, ticks: number): number {
    const items = new ItemEntities(4);
    items.spawn(4.5, y, 4.5, makeStack(itemId('stone'), 1));
    for (let i = 0; i < ticks; i++) items.tick(world, 0, 200, 0);
    let out = 0;
    items.forEach((_x, at) => { out = at; });
    return out;
  }

  it('sobe do fundo e assenta na tona', () => {
    const world = pool(3);
    const y = drop(world, TOP + 0.1, 300);
    expect(y).toBeGreaterThan(TOP + 2.5);
    expect(y).toBeLessThan(TOP + 3);
    // Assentou: não fica quicando.
    expect(Math.abs(drop(world, TOP + 0.1, 301) - y)).toBeLessThan(0.02);
  });

  it('em terra firme continua caindo até o chão', () => {
    expect(drop(platform(12), TOP + 3, 100)).toBeLessThan(TOP + 0.3);
  });
});

describe('folha, planta e água em movimento', () => {
  const tables = buildBlockTables(buildLayerIndex());
  const sways = (name: string): number => tables.sways[BLOCK_BY_NAME.get(name)!.id];

  it('balança o que está plantado, e só isso', () => {
    for (const name of ['tall_grass', 'poppy', 'oak_sapling', 'wheat']) expect(sways(name), name).toBe(1);
    for (const name of ['cobweb', 'fire', 'sugar_cane', 'vine', 'stone', 'torch']) expect(sways(name), name).toBe(0);
  });

  it('o T0 e o WebGL1 não levam nada disso no shader', () => {
    // O uniform só existe dentro do `#ifdef`, e o de WebGL1 nem o menciona.
    const body = TERRAIN_VS_300;
    const start = body.indexOf('uniform vec4 uWave');
    expect(body.lastIndexOf('#ifdef WAVE', start)).toBeGreaterThan(body.lastIndexOf('#endif', start));
    expect(withDefines(body, ['WAVE'])).toContain('#define WAVE');
    expect(TERRAIN_VS_100).not.toContain('uWave');
  });

  it('a sombra tem um valor para cada rótulo de face', () => {
    const shades = /FACE_SHADE\[(\d+)\] = float\[\d+\]\(([^)]*)\)/.exec(TERRAIN_VS_300)!;
    expect(Number(shades[1])).toBe(FACE_PLANT + 1);
    expect(shades[2].split(',')).toHaveLength(FACE_PLANT + 1);
  });

  beforeEach(() => {
    const data = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => { data.set(k, v); },
      removeItem: (k: string) => { data.delete(k); },
    };
    (globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: false });
  });

  it('a opção nasce ligada, e "Rápido" desliga', () => {
    const settings = new SettingsStore();
    expect(settings.get('waves')).toBe(true);
    settings.set('graphics', 'fast');
    expect(settings.get('waves')).toBe(false);
    settings.set('graphics', 'fancy');
    expect(settings.get('waves')).toBe(true);
  });
});
