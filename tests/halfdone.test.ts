/**
 * O que estava pela metade (revisão de 2026-12-24, segunda parte): coisa que o
 * doc pedia, ou que o código já tinha preparado, e que ninguém ligava.
 */

import { describe, expect, it } from 'vitest';
import { AIR, BLOCK_BY_NAME, BLOCKS, blockIdOf, makeState, stateBitsOf } from '../src/data/blocks';
import { ITEM_BY_NAME, itemId, makeStack } from '../src/data/items';
import { MOB_BY_NAME } from '../src/data/mobs';
import { FLAG_ANGRY, FLAG_PERSISTENT, FLAG_TAMED } from '../src/entity/mobstore';
import { Player } from '../src/entity/player';
import { STARE_TICKS } from '../src/entity/stare';
import { restoreMobs, snapshotMobs } from '../src/game/herdsave';
import { SaveGame } from '../src/game/savegame';
import { Session } from '../src/game/session';
import { settleAtBed, trySpawn } from '../src/game/spawnplacement';
import type { SaveDatabase } from '../src/save/db';
import { exportWorld, importWorld } from '../src/save/archive';
import { SaveManager } from '../src/save/savemanager';
import { newWorldMeta } from '../src/ui/menuflow';
import { ChunkColumn } from '../src/world/chunk';
import { DIM_NETHER, DIM_OVERWORLD } from '../src/data/dimensions';
import { FRONT_FACE } from '../src/world/mesh/blockinfo';
import { boxesFor, chestBits, chestFacing, FACING_STEP, SHAPE_CHEST } from '../src/world/mesh/shapes';
import { World } from '../src/world/world';

const GROUND = 63;
const TOP = GROUND + 1;
const IDLE = { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false };

const block = (name: string, bits = 0): number => makeState(BLOCK_BY_NAME.get(name)!.id, bits);
const mob = (name: string): number => MOB_BY_NAME.get(name)!.id;

const SIDES: readonly (readonly [string, number, number])[] = [
  ['+X', Math.PI / 2, 0], ['−X', -Math.PI / 2, 1], ['+Z', 0, 2], ['−Z', Math.PI, 3],
];

function flatChunk(cx: number, cz: number): ChunkColumn {
  const chunk = new ChunkColumn(cx, cz);
  for (let y = 0; y <= GROUND; y++) {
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
  for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) world.addChunk(flatChunk(cx, cz));
  const player = new Player(2.5, TOP, 2.5);
  const messages: string[] = [];
  let save: SaveGame | null = null;
  const session = new Session(world, player, {
    onOpenScreen: () => {}, onDeath: () => {}, onPickup: () => {},
    onMessage: (text) => { messages.push(text); },
    onDimensionChange: (dimension) => { save?.switchDimension(dimension); },
  });
  player.mode = 'survival';
  // Nenhum bicho além dos que o teste põe.
  session.spawner.runCycle = () => 0;
  session.spawner.populateChunk = () => 0;
  const itemsOf = (name: string): number => {
    let n = 0;
    session.items.forEach((_x, _y, _z, item) => { if (item === itemId(name)) n++; });
    return n;
  };
  return { world, player, session, messages, itemsOf, setSave: (s: SaveGame) => { save = s; } };
}

function run(session: Session, ticks: number): void {
  for (let i = 0; i < ticks; i++) session.tick();
}

describe('barco e carrinho voltam para a mochila', () => {
  /** Olhando reto para +Z, com o veículo a dois blocos. */
  function facing(kind: 'boat' | 'minecart') {
    const h = harness();
    h.player.yaw = 0;
    h.player.pitch = 0.6;
    const v = h.session.vehicles;
    if (kind === 'boat') v.boats.spawn(2.5, TOP, 4.5);
    else v.carts.spawn(2.5, TOP, 4.5);
    const pitch = Math.atan2(h.player.eyeHeight - 0.3, 2);
    const strike = (): boolean => v.strikeAlong(h.world, 0, -Math.sin(pitch), Math.cos(pitch));
    return { ...h, v, strike };
  }

  it.each(['boat', 'minecart'] as const)('bater meio segundo solta o item (%s)', (kind) => {
    const { v, strike, itemsOf } = facing(kind);
    const pool = kind === 'boat' ? v.boats : v.carts;
    for (let i = 0; i < 9; i++) expect(strike()).toBe(true);
    expect(pool.active).toBe(1);
    expect(strike()).toBe(true);
    expect(pool.active).toBe(0);
    expect(itemsOf(kind)).toBe(1);
    // Botão ainda apertado: o golpe continua gasto e o bloco atrás não quebra.
    expect(strike()).toBe(true);
    v.strikeEnd();
    expect(strike()).toBe(false);
  });

  it('soltar o botão no meio zera a contagem', () => {
    const { v, strike } = facing('boat');
    for (let i = 0; i < 9; i++) strike();
    v.strikeEnd();
    for (let i = 0; i < 9; i++) strike();
    expect(v.boats.active).toBe(1);
  });

  it('no criativo sai de primeira e não solta item', () => {
    const { v, strike, player, itemsOf } = facing('boat');
    player.mode = 'creative';
    strike();
    expect(v.boats.active).toBe(0);
    expect(itemsOf('boat')).toBe(0);
  });

  it('parede no caminho protege', () => {
    const { world, v, strike } = facing('boat');
    for (let y = TOP; y <= TOP + 2; y++) world.setBlock(2, y, 3, block('stone'), 'player');
    expect(strike()).toBe(false);
    expect(v.boats.active).toBe(1);
  });

  it('recolher outro barco não derruba quem está pilotando', () => {
    const { v, strike, player } = facing('boat');
    // O segundo barco é o último do pool: recolher o primeiro o muda de índice.
    v.boats.spawn(player.x, TOP, player.z);
    expect(v.tryRide()).toBe(true);
    for (let i = 0; i < 10; i++) strike();
    expect(v.boats.active).toBe(1);
    v.syncRider();
    expect(v.isRiding).toBe(true);
    expect(player.x).toBeCloseTo(2.5);
    expect(player.z).toBeCloseTo(2.5);
  });
});

describe('fornalha e baú olham para quem os colocou', () => {
  it.each(SIDES)('olhando para %s', (_name, yaw, look) => {
    for (const name of ['furnace', 'chest']) {
      const { world, player, session } = harness();
      player.yaw = yaw;
      player.pitch = 0.6;
      session.inventory.set(0, makeStack(itemId(name)));
      session.interaction.updateTarget();
      const target = session.interaction.state.target!;
      expect(session.useHeld()).toBe(true);
      const bits = stateBitsOf(world.getBlock(target.x, target.y + 1, target.z));
      const front = name === 'furnace' ? bits : chestFacing(bits);
      // `look ^ 1`: a frente encara o jogador.
      expect(front).toBe(look ^ 1);
    }
  });

  it('a tranca sai da face da frente, e o baú antigo continua em +Z', () => {
    const boxes = new Float32Array(64);
    expect(chestFacing(0)).toBe(2);
    for (let facing = 0; facing < 4; facing++) {
      const bits = chestBits(facing);
      expect(chestFacing(bits)).toBe(facing);
      // O bit da tampa aberta é outro.
      expect(bits & 1).toBe(0);
      expect(chestFacing(bits | 1)).toBe(facing);
      const count = boxesFor(SHAPE_CHEST, bits, 0, boxes);
      const o = (count - 1) * 6;
      const cx = (boxes[o] + boxes[o + 3]) / 2 - 0.5;
      const cz = (boxes[o + 2] + boxes[o + 5]) / 2 - 0.5;
      expect(Math.sign(Math.round(cx * 100))).toBe(FACING_STEP[facing][0]);
      expect(Math.sign(Math.round(cz * 100))).toBe(FACING_STEP[facing][1]);
    }
  });

  it('a fornalha só tem boca na frente, acesa ou apagada', () => {
    for (const name of ['furnace', 'furnace_lit']) {
      const tex = BLOCK_BY_NAME.get(name)!.tex as { side: string; front: string };
      expect(tex.side).toBe('block/furnace_side');
      expect(tex.front).not.toBe(tex.side);
    }
    expect(FRONT_FACE.slice(0, 4)).toEqual([0, 1, 4, 5]);
  });

  it('abrir a tampa não gira o baú', () => {
    const { world, session } = harness();
    const state = block('chest', chestBits(0));
    world.setBlock(4, TOP, 4, state, 'player');
    session.tiles.create(4, TOP, 4, blockIdOf(state));
    session.workbench.open(4, TOP, 4);
    const open = stateBitsOf(world.getBlock(4, TOP, 4));
    expect(open & 1).toBe(1);
    expect(chestFacing(open)).toBe(0);
  });
});

describe('encarar o enderman', () => {
  function stare() {
    const h = harness();
    const i = h.session.mobs.spawn(mob('enderman'), 2.5, TOP, 12.5);
    const s = h.session.mobs.store;
    const look = (up = 0): void => {
      // Segura o bicho no lugar: o que se mede é o olhar, não o passeio.
      s.x[i] = 2.5; s.y[i] = TOP; s.z[i] = 12.5;
      h.player.yaw = 0;
      const dy = s.eyeY(i) - (h.player.y + h.player.eyeHeight) + up;
      h.player.pitch = -Math.atan2(dy, 10);
      h.session.tick();
    };
    return { ...h, i, s, look };
  }

  it('meio segundo olhando para a cabeça provoca', () => {
    const { s, i, look } = stare();
    for (let n = 0; n < STARE_TICKS - 1; n++) look();
    expect(s.hasFlag(i, FLAG_ANGRY)).toBe(false);
    look();
    expect(s.hasFlag(i, FLAG_ANGRY)).toBe(true);
    expect(s.hasTarget[i]).toBe(1);
  });

  it('olhar para os pés, através da parede ou no criativo não provoca', () => {
    const feet = stare();
    for (let n = 0; n < 30; n++) feet.look(-2);
    expect(feet.s.hasFlag(feet.i, FLAG_ANGRY)).toBe(false);

    const wall = stare();
    for (let y = TOP; y < TOP + 4; y++) wall.world.setBlock(2, y, 6, block('stone'), 'player');
    for (let n = 0; n < 30; n++) wall.look();
    expect(wall.s.hasFlag(wall.i, FLAG_ANGRY)).toBe(false);

    const creative = stare();
    creative.player.mode = 'creative';
    for (let n = 0; n < 30; n++) creative.look();
    expect(creative.s.hasFlag(creative.i, FLAG_ANGRY)).toBe(false);
  });
});

describe('câmera no degrau', () => {
  it('subir uma laje não dá salto entre dois quadros', () => {
    const { world, player } = harness();
    for (let z = 5; z < 30; z++) for (let x = 0; x < 6; x++) world.setBlock(x, TOP, z, block('oak_slab'), 'player');
    player.yaw = 0;
    let last = player.eyeY(1);
    let climbed = 0;
    for (let i = 0; i < 40; i++) {
      player.tick(world, { ...IDLE, forward: 1 });
      // O fim de um tick é o começo do outro: sem emenda.
      expect(Math.abs(player.eyeY(0) - last)).toBeLessThan(1e-9);
      climbed = Math.max(climbed, player.eyeY(1) - player.eyeY(0));
      last = player.eyeY(1);
      if (player.y > TOP + 0.4 && player.stepOffset === 0) break;
    }
    expect(player.y).toBeGreaterThan(TOP + 0.4);
    // O corpo subiu meio bloco num tick; o olho, bem menos que isso.
    expect(climbed).toBeGreaterThan(0);
    expect(climbed).toBeLessThan(0.2);
  });
});

describe('quem perde o apoio cai', () => {
  const WALL = 5;
  function wallAt(name: string, bits: number) {
    const h = harness();
    h.world.setBlock(WALL, TOP + 1, 5, block('stone'), 'player');
    // Encostado em −X da parede: a parede fica na direção +X (bits 0).
    h.world.setBlock(WALL - 1, TOP + 1, 5, block(name, bits), 'player');
    run(h.session, 2);
    expect(blockIdOf(h.world.getBlock(WALL - 1, TOP + 1, 5))).toBe(BLOCK_BY_NAME.get(name)!.id);
    return h;
  }

  it.each(['ladder', 'painting', 'item_frame', 'oak_sign'])('%s, quando a parede some', (name) => {
    const { world, session, itemsOf } = wallAt(name, 0);
    world.setBlock(WALL, TOP + 1, 5, AIR, 'player');
    run(session, 2);
    expect(world.getBlock(WALL - 1, TOP + 1, 5)).toBe(AIR);
    expect(itemsOf(name)).toBe(1);
  });

  it('a placa fica se ainda houver chão, e o texto sai com ela', () => {
    const { world, session } = harness();
    world.setBlock(4, TOP, 4, block('oak_sign', 0), 'player');
    session.writeSign(4, TOP, 4, ['oi']);
    world.setBlock(5, TOP, 4, block('stone'), 'player');
    world.setBlock(5, TOP, 4, AIR, 'player');
    run(session, 2);
    expect(session.signs.get(4, TOP, 4)).not.toBeNull();
    world.setBlock(4, GROUND, 4, AIR, 'player');
    run(session, 2);
    expect(world.getBlock(4, TOP, 4)).toBe(AIR);
    expect(session.signs.get(4, TOP, 4)).toBeNull();
  });

  it('a moldura devolve o item que mostrava', () => {
    const { world, session, itemsOf } = wallAt('item_frame', 0);
    const frame = session.tiles.create(WALL - 1, TOP + 1, 5, BLOCK_BY_NAME.get('item_frame')!.id)
      ?? session.tiles.at(WALL - 1, TOP + 1, 5)!;
    frame.set(0, makeStack(itemId('diamond')));
    world.setBlock(WALL, TOP + 1, 5, AIR, 'player');
    run(session, 2);
    expect(itemsOf('diamond')).toBe(1);
  });

  it('a porta cai inteira, e solta uma porta só', () => {
    const { world, session, itemsOf } = harness();
    world.setBlock(4, TOP, 4, block('oak_door'), 'player');
    world.setBlock(4, TOP + 1, 4, block('oak_door_top'), 'player');
    run(session, 2);
    expect(world.getBlock(4, TOP + 1, 4)).not.toBe(AIR);
    world.setBlock(4, GROUND, 4, AIR, 'player');
    run(session, 2);
    expect(world.getBlock(4, TOP, 4)).toBe(AIR);
    expect(world.getBlock(4, TOP + 1, 4)).toBe(AIR);
    expect(itemsOf('oak_door')).toBe(1);
  });

  it('toda porta que o item coloca declara o chão; a folha de cima, não', () => {
    for (const def of BLOCKS) {
      if (def?.shape !== 'door') continue;
      expect(def.support, def.name).toBe(def.multi?.root === true ? 'floor' : 'none');
    }
  });

  it('parede em coluna que não carregou não derruba o quadro', () => {
    const { world, session } = harness();
    // A borda do mundo de teste: x = 47 é a última coluna carregada.
    world.setBlock(47, TOP + 1, 5, block('painting', 0), 'player');
    run(session, 2);
    expect(world.getBlock(47, TOP + 1, 5)).not.toBe(AIR);
  });
});

describe('renascer na cama', () => {
  function withBed() {
    const h = harness();
    h.world.setBlock(9, TOP, 9, block('bed', 0), 'player');
    h.world.setBlock(10, TOP, 9, block('bed_head', 1), 'player');
    h.session.spawnX = 9; h.session.spawnY = TOP + 1; h.session.spawnZ = 9;
    return h;
  }

  it('cama no lugar: renasce nela', () => {
    const { session, player, messages } = withBed();
    expect(session.respawn(0, 0)).toBe(true);
    expect([player.x, player.z]).toEqual([9.5, 9.5]);
    expect(messages).toEqual([]);
  });

  it('cama tirada: avisa, esquece e volta ao começo', () => {
    const { world, session, player, messages } = withBed();
    world.setBlock(9, TOP, 9, AIR, 'player');
    expect(session.respawn(0, 0)).toBe(false);
    expect([player.x, player.y, player.z]).toEqual([0.5, TOP, 0.5]);
    expect(session.spawnY).toBe(-1);
    expect(messages).toHaveLength(1);
  });

  it('teto em cima da cama: renasce ao lado; emparedada, no começo', () => {
    const { world, session, player } = withBed();
    world.setBlock(9, TOP + 1, 9, block('stone'), 'player');
    expect(session.respawn(0, 0)).toBe(true);
    expect(player.y).toBe(TOP);
    expect(world.getBlock(Math.floor(player.x), TOP, Math.floor(player.z))).toBe(AIR);

    for (let z = 8; z <= 10; z++) {
      for (let x = 8; x <= 10; x++) {
        if (z !== 9 || x < 9) world.setBlock(x, TOP, z, block('stone'), 'player');
        world.setBlock(x, TOP + 1, z, block('stone'), 'player');
      }
    }
    expect(session.respawn(0, 0)).toBe(false);
  });

  it('cama longe: só confere quando a coluna chega', () => {
    const { world, session, player } = harness();
    session.spawnX = 200; session.spawnY = TOP + 1; session.spawnZ = 200;
    expect(session.respawn(0, 0)).toBe(true);
    expect(session.bedUnchecked).toBe(true);
    expect(trySpawn(world, player, settleAtBed(session, 0, 0))).toBe(false);
    // A coluna chega sem cama nenhuma.
    world.addChunk(flatChunk(200 >> 4, 200 >> 4));
    const restored = settleAtBed(session, 0, 0);
    expect(restored).toBe(false);
    expect(session.bedUnchecked).toBe(false);
    expect(trySpawn(world, player, restored)).toBe(true);
    expect([player.x, player.y, player.z]).toEqual([0.5, TOP, 0.5]);
  });
});

describe('os bichos do jogador vão para o save', () => {
  function fakeDb() {
    const rows = new Map<string, unknown>();
    const key = (store: string, k: unknown): string => `${store}/${JSON.stringify(k)}`;
    return {
      rows,
      async put(store: string, value: unknown, k?: unknown) { rows.set(key(store, k), structuredClone(value)); },
      async get(store: string, k: unknown) { return structuredClone(rows.get(key(store, k))); },
      async delete(store: string, k: unknown) { rows.delete(key(store, k)); },
      async getAll(store: string) {
        return [...rows].filter(([k]) => k.startsWith(`${store}/`)).map(([, v]) => structuredClone(v));
      },
      async allChunks() { return []; },
      async loadThumbnail() { return undefined; },
      async importRecords(records: Iterable<[string, unknown, unknown]>) {
        for (const [store, value, k] of records) rows.set(key(store, k), structuredClone(value));
      },
      async putChunks() { /* nada */ },
      async getChunk() { return undefined; },
      async worldSize() { return 0; },
    };
  }

  function saved(db = fakeDb()) {
    const h = harness();
    const meta = { ...newWorldMeta('Teste', '4242', 'survival', 2), id: 'teste' };
    const save = new SaveGame(new SaveManager(db as unknown as SaveDatabase, meta.id), h.session, h.player, meta);
    h.setSave(save);
    return { ...h, db, save };
  }

  it('lobo domado e ovelha tingida voltam; a vaca selvagem, não', async () => {
    const a = saved();
    const { store } = a.session.mobs;
    const wolf = a.session.mobs.spawn(mob('wolf'), 5.5, TOP, 5.5);
    a.session.mobs.random = () => 0;
    expect(a.session.mobs.tryTame(wolf, 'bone')).toBe('tamed');
    store.health[wolf] = 13;
    const sheep = a.session.mobs.spawn(mob('sheep'), 6.5, TOP, 5.5, 3);
    store.setFlag(sheep, FLAG_PERSISTENT, true);
    store.makeBaby(sheep, 500);
    a.session.mobs.spawn(mob('cow'), 7.5, TOP, 5.5);
    expect(await a.save.saveAll()).toBe(true);

    const b = saved(a.db);
    expect(await b.save.load()).toBe(true);
    const s = b.session.mobs.store;
    expect(s.active).toBe(2);
    expect(s.type[0]).toBe(mob('wolf'));
    expect([s.x[0], s.y[0], s.z[0], s.health[0]]).toEqual([5.5, TOP, 5.5, 13]);
    expect(s.hasFlag(0, FLAG_TAMED)).toBe(true);
    expect(s.variant[1]).toBe(3);
    expect(s.isBaby(1)).toBe(true);
    expect(s.hasFlag(1, FLAG_PERSISTENT)).toBe(true);
  });

  it('atravessar um portal e voltar não perde o lobo', async () => {
    const h = saved();
    const wolf = h.session.mobs.spawn(mob('wolf'), 5.5, TOP, 5.5);
    h.session.mobs.store.setFlag(wolf, FLAG_PERSISTENT | FLAG_TAMED, true);
    h.session.enterDimension(DIM_NETHER);
    await h.save.saveAll();
    expect(h.session.mobs.count).toBe(0);
    h.session.enterDimension(DIM_OVERWORLD);
    await h.save.saveAll();
    expect(h.session.mobs.count).toBe(1);
    expect(h.session.mobs.store.hasFlag(0, FLAG_TAMED)).toBe(true);
  });

  it('exportar e importar o mundo leva os bichos', async () => {
    const h = saved();
    const wolf = h.session.mobs.spawn(mob('wolf'), 5.5, TOP, 5.5);
    h.session.mobs.store.setFlag(wolf, FLAG_PERSISTENT, true);
    await h.save.saveAll();
    const meta = await importWorld(
      h.db as unknown as SaveDatabase, await exportWorld(h.db as unknown as SaveDatabase, 'teste'),
    );
    expect(await h.db.get('settings', `${meta.id}.mobs`)).toHaveLength(1);
  });

  it('dragão, morador e registro estragado ficam de fora', () => {
    const { session } = harness();
    const s = session.mobs.store;
    s.setFlag(session.mobs.spawn(mob('ender_dragon'), 0, 90, 0), FLAG_PERSISTENT, true);
    s.setFlag(session.mobs.spawn(mob('end_crystal'), 4, 90, 0), FLAG_PERSISTENT, true);
    const villager = session.mobs.spawn(mob('villager'), 8, TOP, 0);
    s.setFlag(villager, FLAG_PERSISTENT, true);
    s.village.member[villager] = 1;
    expect(snapshotMobs(s)).toEqual([]);
    s.clear();
    restoreMobs(s, [
      { kind: 'nao_existe', x: 0, y: 0, z: 0, yaw: 0, health: 1 },
      { kind: 'cow', x: Number.NaN, y: 0, z: 0, yaw: 0, health: 1 },
    ]);
    expect(s.active).toBe(0);
  });

  it('atrair com comida torna o bicho do jogador, até metade do pool', () => {
    const { session, player } = harness();
    session.inventory.set(0, makeStack(ITEM_BY_NAME.get('wheat')!.id));
    const s = session.mobs.store;
    for (let i = 0; i < s.capacity - 2; i++) {
      session.mobs.spawn(mob('cow'), player.x + 2 + (i % 5), TOP, player.z + 2 + ((i / 5) | 0) % 5);
    }
    run(session, 3);
    let kept = 0;
    for (let i = 0; i < s.active; i++) if (s.hasFlag(i, FLAG_PERSISTENT)) kept++;
    expect(kept).toBeGreaterThan(0);
    expect(kept).toBeLessThanOrEqual(s.capacity / 2);
  });
});
