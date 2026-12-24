/**
 * Regressões da revisão geral de 2026-12-24.
 *
 * Quase todas vêm de duas famílias: conta de direção com o seno trocado (certa
 * olhando para norte e sul, espelhada para leste e oeste — e os testes antigos
 * só olhavam para o norte) e regra do doc escrita na tabela sem ninguém ler.
 */

import { describe, expect, it } from 'vitest';
import { BLOCK_BY_NAME, blockIdOf, defOf, makeState, stateBitsOf } from '../src/data/blocks';
import { DIM_NETHER } from '../src/data/dimensions';
import { itemId, makeStack } from '../src/data/items';
import { MOB_BY_NAME } from '../src/data/mobs';
import { Boats } from '../src/entity/boat';
import { Player } from '../src/entity/player';
import { MobSpawner } from '../src/entity/spawn';
import { Session } from '../src/game/session';
import { ARMOR_START, Inventory } from '../src/game/inventory';
import { ChunkColumn } from '../src/world/chunk';
import { fluidLevel } from '../src/world/fluids';
import { boxesFor, FACING_STEP, SHAPE_FENCE_GATE, SHAPE_STAIRS } from '../src/world/mesh/shapes';
import { World } from '../src/world/world';

const GROUND = 63;
const TOP = GROUND + 1;
const IDLE = { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false };

const block = (name: string, bits = 0): number => makeState(BLOCK_BY_NAME.get(name)!.id, bits);
const mob = (name: string): number => MOB_BY_NAME.get(name)!.id;

/** Os quatro lados: yaw e a direção para onde ele aponta. */
const SIDES: readonly (readonly [string, number, number, number])[] = [
  ['+Z', 0, 0, 1], ['+X', Math.PI / 2, 1, 0], ['−Z', Math.PI, 0, -1], ['−X', -Math.PI / 2, -1, 0],
];

function harness() {
  const world = new World(4242);
  for (let cz = -2; cz <= 2; cz++) {
    for (let cx = -2; cx <= 2; cx++) {
      const chunk = new ChunkColumn(cx, cz);
      for (let y = 0; y <= GROUND; y++) {
        for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) chunk.setBlock(x, y, z, block('stone'));
      }
      chunk.recomputeHeightMap();
      for (const section of chunk.sections) {
        section.blockLight = new Uint8Array(2048);
        section.skyLight = new Uint8Array(2048);
      }
      world.addChunk(chunk);
    }
  }
  const player = new Player(2.5, TOP, 2.5);
  const messages: string[] = [];
  const session = new Session(world, player, {
    onOpenScreen: () => {}, onDeath: () => {}, onPickup: () => {},
    onMessage: (text) => { messages.push(text); },
  });
  player.mode = 'survival';
  // Nenhum bicho além dos que o teste põe.
  session.spawner.runCycle = () => 0;
  return { world, player, session, messages };
}

describe('direção: os quatro lados, não só o norte', () => {
  it.each(SIDES)('o escudo apara de frente e não pelas costas (%s)', (_name, yaw, dx, dz) => {
    const { player, session } = harness();
    session.inventory.set(0, makeStack(itemId('shield')));
    player.yaw = yaw;
    session.useHeld();
    // O empurrão aponta para longe do atacante: de frente, ele vem contra o olhar.
    session.combat.hurtPlayer(8, 'mob', -dx * 0.4, -dz * 0.4);
    const front = 20 - session.survival.health;
    session.survival.health = 20;
    session.survival.invulnerable = 0;
    session.combat.hurtPlayer(8, 'mob', dx * 0.4, dz * 0.4);
    expect(front).toBeLessThan(20 - session.survival.health);
  });

  it.each(SIDES)('o barco anda para onde se olha (%s)', (_name, yaw, dx, dz) => {
    const { world } = harness();
    const boats = new Boats();
    boats.spawn(8.5, TOP, 8.5);
    for (let i = 0; i < 5; i++) { boats.drive(0, 1, yaw); boats.tick(world); }
    expect((boats.x[0] - 8.5) * dx + (boats.z[0] - 8.5) * dz).toBeGreaterThan(0.05);
  });

  /** Coloca `name` no chão à frente, olhando para `yaw`, e devolve os bits. */
  function place(name: string, yaw: number, dx: number, dz: number, high = false): number {
    const { world, player, session } = harness();
    player.setPosition(8.5, TOP, 8.5);
    player.yaw = yaw;
    const x = 8 + dx * 2;
    const z = 8 + dz * 2;
    session.inventory.set(0, makeStack(itemId(name)));
    // Mira a face de cima do chão; `high`, a metade alta de uma parede.
    if (high) world.setBlock(x + dx, TOP, z + dz, block('stone'), 'player');
    const s = session.interaction.state as { target: unknown };
    s.target = high
      ? { hit: true, x: x + dx, y: TOP, z: z + dz, nx: -dx, ny: 0, nz: -dz, px: x, py: TOP + 0.8, pz: z, distance: 2, state: block('stone') }
      : { hit: true, x, y: GROUND, z, nx: 0, ny: 1, nz: 0, px: x + 0.5, py: TOP, pz: z + 0.5, distance: 2, state: block('stone') };
    expect(session.interaction.tryPlace(session.inventory.held)).toBe(true);
    return stateBitsOf(world.getBlock(x, TOP, z));
  }

  it.each(SIDES)('a escada sobe para longe de quem coloca (%s)', (_name, yaw, dx, dz) => {
    const out = new Float32Array(64);
    const count = boxesFor(SHAPE_STAIRS, place('oak_stairs', yaw, dx, dz), 0, out);
    // O degrau é a última caixa: o centro dela fica do lado de lá.
    const o = (count - 1) * 6;
    const cx = (out[o] + out[o + 3]) / 2 - 0.5;
    const cz = (out[o + 2] + out[o + 5]) / 2 - 0.5;
    expect(cx * dx + cz * dz).toBeGreaterThan(0.2);
  });

  it('a escada inverte quando o clique cai na metade de cima (doc 06 §5)', () => {
    expect(place('oak_stairs', 0, 0, 1) & 4).toBe(0);
    expect(place('oak_stairs', 0, 0, 1, true) & 4).toBe(4);
  });

  it.each(SIDES)('a placa guarda a direção do olhar, que é a que o texto lê (%s)', (_name, yaw, dx, dz) => {
    expect(FACING_STEP[place('oak_sign', yaw, dx, dz) & 3]).toEqual([dx, dz]);
  });

  it.each(SIDES)('o portão fecha a passagem em vez de ficar de lado (%s)', (_name, yaw, dx, dz) => {
    const out = new Float32Array(64);
    const count = boxesFor(SHAPE_FENCE_GATE, place('oak_fence_gate', yaw, dx, dz), 0, out);
    expect(count).toBe(3);
    // A travessa (terceira caixa) é comprida no eixo que cruza o olhar.
    const alongX = out[12 + 3] - out[12];
    const alongZ = out[12 + 5] - out[12 + 2];
    expect(dx === 0 ? alongX > alongZ : alongZ > alongX).toBe(true);
  });

  it.each([1, -1])('o auto-pulo de lado sobe o degrau do lado certo (strafe %i)', (strafe) => {
    const { world, player } = harness();
    player.autoJump = true;
    // yaw 0: a direita da câmera é −X.
    const wall = strafe > 0 ? 0 : 4;
    for (let z = -3; z < 8; z++) {
      for (let k = 0; k < 4; k++) {
        world.setBlock(wall + (strafe > 0 ? -k : k), TOP, z, block('stone'), 'player');
      }
    }
    let highest = 0;
    for (let i = 0; i < 40; i++) {
      player.tick(world, { ...IDLE, strafe });
      if (player.onGround) highest = Math.max(highest, player.y);
    }
    expect(highest).toBeCloseTo(TOP + 1, 3);
  });
});

describe('tiro de mob', () => {
  it('a flecha do esqueleto chega ao jogador e não fere quem atirou', () => {
    const { player, session } = harness();
    session.dayNight.setTimeOfDay(18000);
    session.mobs.spawn(mob('skeleton'), 2.5, TOP, 10.5);
    let hurt = false;
    for (let i = 0; i < 400 && !hurt; i++) {
      player.setPosition(2.5, TOP, 2.5);
      session.tick();
      hurt = session.survival.health < 20;
    }
    expect(hurt).toBe(true);
    expect(session.mobs.store.health[0]).toBe(20);
  });

  it('a bola de fogo do ghast não estoura nele mesmo', () => {
    const { player, session } = harness();
    const at: number[] = [];
    session.combat.explodeAt = (_x, _y, z) => { at.push(z); };
    session.mobs.spawn(mob('ghast'), 2.5, TOP + 6, 22.5);
    for (let i = 0; i < 400 && at.length === 0; i++) {
      player.setPosition(2.5, TOP, 2.5);
      session.tick();
    }
    expect(at.length).toBeGreaterThan(0);
    expect(at[0]).toBeLessThan(12);
  });

  it('a flecha do dispensador continua ferindo mob', () => {
    const { session } = harness();
    const i = session.mobs.spawn(mob('zombie'), 6.5, TOP, 2.5);
    session.projectiles.spawn(4.5, TOP + 1, 2.5, 1, 0, 0, 3, false);
    for (let t = 0; t < 10; t++) session.projectiles.tick(session.world);
    expect(session.mobs.store.health[i]).toBeLessThan(20);
  });

  it('matar com flecha conta como matar', () => {
    const { session } = harness();
    session.mobs.spawn(mob('zombie'), 6.5, TOP, 2.5);
    session.projectiles.spawn(4.5, TOP + 1, 2.5, 1, 0, 0, 50, true);
    for (let t = 0; t < 10; t++) session.projectiles.tick(session.world);
    expect(session.journal.stats.get('mobs_killed')).toBe(1);
  });
});

describe('queda', () => {
  it('nadar não acumula queda', () => {
    const { world, player } = harness();
    for (let y = GROUND - 12; y <= GROUND; y++) {
      for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) world.setBlock(x, y, z, block('water'), 'player');
    }
    player.setPosition(4.5, GROUND - 1, 4.5);
    let up = false;
    for (let i = 0; i < 400; i++) {
      if (player.y < GROUND - 8) up = true;
      if (player.y > GROUND - 1) up = false;
      player.tick(world, { ...IDLE, jump: up });
    }
    expect(player.fallDistance).toBeLessThan(1);
  });

  it('descer pela escada de mão não machuca', () => {
    const { world, player, session } = harness();
    for (let y = TOP; y < TOP + 20; y++) {
      world.setBlock(3, y, 2, block('stone'), 'player');
      world.setBlock(2, y, 2, block('ladder', 0), 'player');
    }
    player.setPosition(2.5, TOP + 15, 2.5);
    for (let i = 0; i < 400 && !player.onGround; i++) {
      const before = player.fallDistance;
      player.tick(world, IDLE);
      if (player.onGround) session.applyFallDamage(before);
    }
    expect(player.onGround).toBe(true);
    expect(session.survival.health).toBe(20);
  });
});

describe('fome (doc 06 §7)', () => {
  it('com fome 6 ou menos não se corre', () => {
    const { world, player, session } = harness();
    session.survival.hunger = 6;
    session.tick();
    player.tick(world, { ...IDLE, forward: 1, sprint: true });
    expect(player.sprinting).toBe(false);
    session.survival.hunger = 7;
    session.tick();
    player.tick(world, { ...IDLE, forward: 1, sprint: true });
    expect(player.sprinting).toBe(true);
  });

  it('pular e apanhar custam exaustão', () => {
    const { world, player, session } = harness();
    const added: number[] = [];
    session.survival.addExhaustion = (amount) => { added.push(amount); };
    for (let i = 0; i < 3; i++) player.tick(world, IDLE);
    player.tick(world, { ...IDLE, jump: true });
    session.tick();
    expect(added).toEqual([0.05]);
    session.survival.damage(1, 'mob');
    expect(added).toEqual([0.05, 0.1]);
  });
});

describe('luz de fogo e lava', () => {
  it('o fogo que apaga leva a luz embora', () => {
    const { world, session } = harness();
    session.fire.ignite(5, TOP, 5);
    expect(world.getBlockLight(6, TOP, 5)).toBeGreaterThan(10);
    for (let i = 0; i < 4000 && world.getBlock(5, TOP, 5) !== 0; i++) session.fire.tick();
    expect(world.getBlock(5, TOP, 5)).toBe(0);
    expect(world.getBlockLight(6, TOP, 5)).toBe(0);
  });

  it('a lava que escorre ilumina, e a que vira obsidiana apaga', () => {
    const { world, session } = harness();
    world.setBlock(9, TOP, 9, block('lava'), 'player');
    session.lighting.onBlockChanged(9, TOP, 9, 0, block('lava'));
    session.fluids.scheduleAround(9, TOP, 9);
    for (let i = 0; i < 200; i++) session.fluids.tick();
    expect(defOf(world.getBlock(11, TOP, 9)).name).toBe('lava');
    expect(world.getBlockLight(11, TOP, 9)).toBe(15);
    world.setBlock(9, TOP + 1, 9, block('water'), 'player');
    session.fluids.scheduleAround(9, TOP + 1, 9);
    for (let i = 0; i < 600; i++) session.fluids.tick();
    expect(defOf(world.getBlock(9, TOP, 9)).name).toBe('obsidian');
    expect(world.getBlockLight(9, TOP + 3, 9)).toBe(0);
  });

  it('pôr uma cerca no lugar da lava apaga a luz dela', () => {
    const { world, player, session } = harness();
    player.setPosition(8.5, TOP, 5.5);
    world.setBlock(8, GROUND, 8, block('lava'), 'player');
    session.lighting.onBlockChanged(8, GROUND, 8, block('stone'), block('lava'));
    expect(world.getBlockLight(8, TOP, 8)).toBeGreaterThan(10);
    session.inventory.set(0, makeStack(itemId('oak_fence')));
    (session.interaction.state as { target: unknown }).target = {
      hit: true, x: 8, y: GROUND, z: 9, nx: 0, ny: 0, nz: -1, px: 8.5, py: GROUND + 0.5, pz: 9, distance: 3, state: block('stone'),
    };
    expect(session.interaction.tryPlace(session.inventory.held)).toBe(true);
    expect(world.getBlockLight(8, TOP, 8)).toBe(0);
  });
});

describe('água', () => {
  function trench(floor: string) {
    const h = harness();
    for (const x of [4, 5, 6]) h.world.setBlock(x, GROUND, 4, 0, 'player');
    h.world.setBlock(5, GROUND - 1, 4, block(floor), 'player');
    for (const x of [4, 6]) {
      h.world.setBlock(x, GROUND, 4, block('water'), 'player');
      h.session.fluids.scheduleAround(x, GROUND, 4);
    }
    for (let i = 0; i < 100; i++) h.session.fluids.tick();
    return h.world.getBlock(5, GROUND, 4);
  }

  it('duas fontes encostadas criam a terceira (doc 03 §9)', () => {
    const state = trench('stone');
    expect(defOf(state).name).toBe('water');
    expect(fluidLevel(state)).toBe(0);
  });

  it('sem chão embaixo, não', () => {
    expect(fluidLevel(trench('air'))).toBeGreaterThan(0);
  });
});

describe('golpe', () => {
  it('não atravessa parede, e atravessa cerca', () => {
    const { world, session } = harness();
    const i = session.mobs.spawn(mob('zombie'), 2.5, TOP, 5.2);
    world.setBlock(2, TOP + 1, 4, block('stone'), 'player');
    expect(session.combat.attackAlong(0, 0, 1)).toBe(false);
    expect(session.mobs.store.health[i]).toBe(20);
    world.setBlock(2, TOP + 1, 4, block('oak_fence'), 'player');
    expect(session.combat.attackAlong(0, 0, 1)).toBe(true);
    expect(session.mobs.store.health[i]).toBeLessThan(20);
  });

  it('o creeper não acende o pavio embaixo de quem está no alto', () => {
    const { world, player, session } = harness();
    for (let y = TOP; y < TOP + 8; y++) world.setBlock(2, y, 2, block('stone'), 'player');
    session.dayNight.setTimeOfDay(18000);
    session.mobs.spawn(mob('creeper'), 3.6, TOP, 2.5);
    let blasts = 0;
    session.combat.explodeAt = () => { blasts++; };
    for (let i = 0; i < 200; i++) { player.setPosition(2.5, TOP + 8, 2.5); session.tick(); }
    expect(blasts).toBe(0);
  });
});

describe('miudezas', () => {
  it('casa de armadura recusa terra pela tecla e pelo arraste', () => {
    const inventory = new Inventory();
    inventory.set(0, makeStack(itemId('dirt'), 5));
    inventory.click(ARMOR_START, 'left', { hotbarKey: 0 });
    expect(inventory.get(ARMOR_START)).toBeNull();
    inventory.cursor = makeStack(itemId('dirt'), 8);
    inventory.distribute([ARMOR_START, 10], 'left');
    expect(inventory.get(ARMOR_START)).toBeNull();
    expect(inventory.get(10)?.count).toBe(8);
  });

  it('segurar o botão no barco monta uma vez só', () => {
    const { session } = harness();
    session.vehicles.boats.spawn(2.5, TOP, 3.5);
    for (let i = 0; i < 4; i++) {
      session.useHeld(i === 0);
      expect(session.vehicles.isRiding).toBe(true);
    }
    session.useHeld(true);
    expect(session.vehicles.isRiding).toBe(false);
  });

  it('cama fora da superfície não vira ponto de renascimento', () => {
    const { world, session, messages } = harness();
    const bed = [...BLOCK_BY_NAME.values()].find((def) => def.shape === 'bed')!;
    world.setBlock(5, TOP, 5, makeState(bed.id), 'gen');
    world.dimension = DIM_NETHER;
    expect(blockIdOf(world.getBlock(5, TOP, 5))).toBe(bed.id);
    expect(session.blockUse.bed(5, TOP, 5)).toBe(true);
    expect(session.spawnY).toBe(-1);
    expect(messages).toHaveLength(1);
  });

  it('no pacífico nascem bichos, e nenhum monstro', () => {
    const { world, session } = harness();
    const spawner = new MobSpawner(world, session.mobs, session.spawner.caps, 4);
    spawner.difficulty = 0;
    const seen = new Set<string>();
    spawner.runCycle = (category) => { seen.add(category); return 0; };
    for (let i = 0; i < 400; i++) spawner.tick(0, TOP, 0);
    expect([...seen].sort()).toEqual(['ambient', 'passive', 'water']);
  });
});
