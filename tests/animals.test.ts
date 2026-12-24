/**
 * Bichos do M27: cavalo que se doma montando, gato que espanta creeper, coelho
 * aos pulinhos e peixe que não sai da água.
 */

import { describe, expect, it } from 'vitest';
import { HORSE_COATS } from '../src/data/animals';
import { BLOCK_BY_NAME, WATER, makeState } from '../src/data/blocks';
import { ITEM_BY_NAME, itemId, makeStack } from '../src/data/items';
import { MOBS, MOB_BY_NAME } from '../src/data/mobs';
import { MOB_SKINS } from '../src/data/mobskins';
import { spawnVariant } from '../src/entity/husbandry';
import { FLAG_PERSISTENT, FLAG_TAMED } from '../src/entity/mobstore';
import { Player } from '../src/entity/player';
import { restoreMobs, snapshotMobs } from '../src/game/herdsave';
import { Session } from '../src/game/session';
import { BUCK_TICKS, isSaddled } from '../src/game/steed';
import { entitySkinNames } from '../src/render/entityatlas';
import { ChunkColumn } from '../src/world/chunk';
import { World } from '../src/world/world';

const GROUND = 63;
const TOP = GROUND + 1;
const block = (name: string): number => makeState(BLOCK_BY_NAME.get(name)!.id);
const mob = (name: string): number => MOB_BY_NAME.get(name)!.id;

function flatChunk(cx: number, cz: number): ChunkColumn {
  const chunk = new ChunkColumn(cx, cz);
  for (let y = GROUND - 8; y <= GROUND; y++) {
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) chunk.setBlock(x, y, z, block('stone'));
  }
  chunk.recomputeHeightMap();
  for (const section of chunk.sections) {
    section.blockLight = new Uint8Array(2048);
    section.skyLight = new Uint8Array(2048).fill(255);
  }
  return chunk;
}

function harness() {
  const world = new World(4242);
  for (let cz = -3; cz <= 3; cz++) for (let cx = -3; cx <= 3; cx++) world.addChunk(flatChunk(cx, cz));
  const player = new Player(2.5, TOP, 2.5);
  const messages: string[] = [];
  const session = new Session(world, player, {
    onOpenScreen: () => {}, onDeath: () => {}, onPickup: () => {},
    onMessage: (text) => { messages.push(text); },
  });
  player.mode = 'survival';
  session.spawner.runCycle = () => 0;
  session.mobs.random = () => 0.5;
  const store = session.mobs.store;
  const put = (name: string, x: number, z: number, variant = 0): number =>
    session.mobs.spawn(mob(name), x, TOP, z, variant);
  const hold = (name: string | null): void => {
    session.inventory.slots[session.inventory.selected] = name === null ? null : makeStack(itemId(name), 1);
  };
  /** Clique direito mirando o meio do mob. */
  const click = (i: number, fresh = true): boolean => {
    const dx = store.x[i] - player.x;
    const dy = store.centerY(i) - (player.y + player.eyeHeight);
    const dz = store.z[i] - player.z;
    const l = Math.hypot(dx, dy, dz);
    return session.useOnMob(dx / l, dy / l, dz / l, fresh);
  };
  const run = (n: number): void => { for (let i = 0; i < n; i++) session.tick(); };
  return { world, player, session, store, messages, put, hold, click, run };
}

describe('tabelas', () => {
  it('toda pele de variante existe, e as peles cabem em 64 camadas', () => {
    for (const def of MOBS) {
      for (const skin of def.traits.variantSkins ?? []) expect(MOB_SKINS[skin], skin).toBeDefined();
    }
    const names = entitySkinNames();
    expect(new Set(names).size).toBe(names.length);
    // No WebGL1 o atlas é um quadrado de potência de dois: a 65ª pele
    // quadruplicaria a textura. Contam-se também as da ovelha (15 cores e tosquia).
    expect(names.length + 16).toBeLessThanOrEqual(64);
  });

  it('o cavalo nasce com uma das pelagens, sem sela', () => {
    const def = MOB_BY_NAME.get('horse')!;
    expect(def.traits.variantSkins).toHaveLength(HORSE_COATS * 2);
    const seen = new Set<number>();
    for (let r = 0; r < 1; r += 0.05) seen.add(spawnVariant(def, () => r));
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });
});

describe('cavalo', () => {
  it('montar sem domar: ele escoiceia, e aceita ou derruba', () => {
    const { session, store, messages, put, hold, click, run } = harness();
    hold(null);
    const horse = put('horse', 4.5, 2.5);
    expect(click(horse)).toBe(true);
    expect(session.vehicles.isRiding).toBe(true);
    run(BUCK_TICKS); // 0,5 > 1/3: não aceitou
    expect(session.vehicles.isRiding).toBe(false);
    expect(store.hasFlag(horse, FLAG_TAMED)).toBe(false);

    session.player.setPosition(store.x[horse] - 2, TOP, store.z[horse]);
    click(horse);
    session.mobs.random = () => 0.1;
    run(BUCK_TICKS);
    expect(store.hasFlag(horse, FLAG_TAMED)).toBe(true);
    expect(store.hasFlag(horse, FLAG_PERSISTENT)).toBe(true);
    expect(session.vehicles.isRiding).toBe(true);
    expect(messages).toHaveLength(2);
  });

  it('a sela só vai no domado, e só com ela o joystick conduz', () => {
    const { session, player, store, put, hold, click, run } = harness();
    const horse = put('horse', 4.5, 2.5, 1);
    hold('saddle');
    click(horse);
    expect(isSaddled(store, horse)).toBe(false);
    expect(session.vehicles.isRiding).toBe(false);

    store.setFlag(horse, FLAG_TAMED, true);
    click(horse);
    expect(isSaddled(store, horse)).toBe(true);
    expect(store.variant[horse]).toBe(1 + HORSE_COATS);
    expect(session.inventory.held).toBeNull();

    click(horse);
    player.yaw = 0;
    const from = store.z[horse];
    for (let i = 0; i < 60; i++) { session.vehicles.drive(1); run(1); }
    // 8,5 blocos/s por 3 s, menos a arrancada.
    expect(store.z[horse] - from).toBeGreaterThan(20);
    expect(store.z[horse] - from).toBeLessThan(27);
    expect(player.z).toBeCloseTo(store.z[horse], 6);
    expect(player.y).toBeGreaterThan(store.y[horse] + 0.5);
    // A câmera interpola entre a posição anterior e a de agora.
    expect(player.z - player.prevZ).toBeGreaterThan(0.3);

    session.vehicles.drive(0);
    run(20);
    const rest = store.z[horse];
    run(20);
    expect(store.z[horse]).toBeCloseTo(rest, 3);
  });

  it('pula cerca de dois blocos com o jogador em cima', () => {
    const { session, store, put, click, hold, run } = harness();
    hold(null);
    const horse = put('horse', 4.5, 2.5, HORSE_COATS);
    store.setFlag(horse, FLAG_TAMED, true);
    run(3);
    click(horse);
    let top = 0;
    session.vehicles.drive(0, true);
    for (let i = 0; i < 30; i++) { run(1); top = Math.max(top, store.y[horse] - TOP); }
    expect(top).toBeGreaterThan(1.5);
    expect(top).toBeLessThan(2.6);
  });

  it('segurar o botão não monta, e quem está montado desce em vez de montar em outro', () => {
    const { session, store, put, hold, click } = harness();
    hold(null);
    const a = put('horse', 4.5, 2.5);
    const b = put('horse', 2.5, 4.5);
    expect(click(a, false)).toBe(true);
    expect(session.vehicles.isRiding).toBe(false);
    click(a);
    expect(store.ridden).toBe(a);
    expect(click(b)).toBe(false);
    session.useHeld(true);
    expect(session.vehicles.isRiding).toBe(false);
    expect(session.player.y).toBeCloseTo(store.y[a]);
  });

  it('o índice do montado acompanha a troca do pool, e some com a morte dele', () => {
    const { session, store, put, hold, click } = harness();
    hold(null);
    const cow = put('cow', 20.5, 20.5);
    const horse = put('horse', 4.5, 2.5);
    click(horse);
    session.mobs.damage(cow, 100, 'fire');
    expect(store.ridden).toBe(cow);
    expect(store.type[store.ridden]).toBe(mob('horse'));
    session.mobs.damage(store.ridden, 100, 'fire');
    expect(session.vehicles.isRiding).toBe(false);
  });

  it('selado, morto deixa a sela; e a sela fica no save', () => {
    const { session, store, put } = harness();
    const horse = put('horse', 10.5, 10.5, 2 + HORSE_COATS);
    store.setFlag(horse, FLAG_TAMED, true);
    store.setFlag(horse, FLAG_PERSISTENT, true);
    const saved = snapshotMobs(store);
    store.clear();
    restoreMobs(store, saved);
    expect(isSaddled(store, 0)).toBe(true);
    expect(store.hasFlag(0, FLAG_TAMED)).toBe(true);
    session.mobs.damage(0, 100, 'fire');
    let saddles = 0;
    session.items.forEach((_x, _y, _z, item) => { if (item === itemId('saddle')) saddles++; });
    expect(saddles).toBe(1);
  });

  it('o potro herda a pelagem sem a sela, e não se monta', () => {
    const { session, store, put, hold, click } = harness();
    hold(null);
    const a = put('horse', 8.5, 8.5, 1 + HORSE_COATS);
    const b = put('horse', 9.5, 8.5, 1);
    session.mobs.breed(a, b);
    expect(store.variant[2]).toBe(1);
    session.player.setPosition(store.x[2] - 1.5, TOP, store.z[2] + 1.5);
    click(2);
    expect(store.ridden).not.toBe(2);
  });

  it('morrer pilotando solta: renascer não puxa de volta', () => {
    const { session, put, hold, click } = harness();
    hold(null);
    click(put('horse', 4.5, 2.5));
    session.respawn(0, 0);
    expect(session.vehicles.isRiding).toBe(false);
  });
});

describe('gato', () => {
  it('se doma com bacalhau e segue o dono', () => {
    const { session, store, put, hold, click, run } = harness();
    session.mobs.random = () => 0.1;
    hold('cod');
    const cat = put('cat', 4.5, 2.5);
    expect(click(cat)).toBe(true);
    expect(store.hasFlag(cat, FLAG_TAMED)).toBe(true);
    hold(null);
    store.x[cat] = 16.5;
    run(160);
    expect(Math.abs(store.x[cat] - session.player.x)).toBeLessThan(6);
  });

  it('o creeper foge dele, mesmo com o pavio aceso', () => {
    const { session, store, put, run } = harness();
    session.dayNight.setTimeOfDay(18000);
    const creeper = put('creeper', 4.5, 2.5);
    run(15);
    expect(store.fuse[creeper], 'sem gato, acende').toBeGreaterThan(0);
    put('cat', 3.5, 2.5);
    run(12);
    expect(store.fuse[creeper]).toBe(-1);
    run(30);
    expect(store.x[creeper]).toBeGreaterThan(6);
  });
});

describe('coelho e peixe', () => {
  it('o coelho anda aos pulinhos', () => {
    const { store, put, run } = harness();
    const rabbit = put('rabbit', 8.5, 8.5);
    run(5);
    store.setMoveTarget(rabbit, 16.5, TOP, 8.5);
    let hops = 0;
    let air = false;
    for (let i = 0; i < 60; i++) {
      run(1);
      const up = store.y[rabbit] > TOP + 0.05;
      if (up && !air) hops++;
      air = up;
    }
    expect(hops).toBeGreaterThan(3);
    expect(store.x[rabbit]).toBeGreaterThan(10);
  });

  it('o peixe nada sem sair da água', () => {
    const { world, session, store, run } = harness();
    for (let y = TOP; y < TOP + 3; y++) {
      for (let z = 6; z < 12; z++) {
        for (let x = 6; x < 12; x++) world.setBlock(x, y, z, makeState(WATER), 'gen');
      }
    }
    let seed = 1;
    session.mobs.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const fish = session.mobs.spawn(mob('cod'), 9, TOP + 1, 9);
    let moved = 0;
    for (let i = 0; i < 600; i++) {
      const x = store.x[fish];
      run(1);
      moved += Math.abs(store.x[fish] - x);
      const at = world.getBlock(
        Math.floor(store.x[fish]), Math.floor(store.y[fish] + 0.1), Math.floor(store.z[fish]),
      );
      expect(at & 0x3ff, `tick ${i}`).toBe(WATER);
    }
    expect(moved).toBeGreaterThan(2);
    expect(store.health[fish]).toBe(3);
  });

  it('fora da água ele sufoca', () => {
    const { store, put, run } = harness();
    put('salmon', 20.5, 20.5);
    run(80);
    expect(store.active).toBe(0);
  });

  it('o que eles deixam se cozinha', () => {
    for (const name of ['rabbit', 'salmon']) {
      expect(ITEM_BY_NAME.get(name)!.food).toBeDefined();
      expect(ITEM_BY_NAME.get(`cooked_${name}`)!.food!.hunger).toBeGreaterThan(ITEM_BY_NAME.get(name)!.food!.hunger);
    }
  });
});
