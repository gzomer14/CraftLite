/**
 * Barco, carrinho e cavalo (`steed.ts`, M27) do ponto de vista do jogador:
 * montar, pilotar, descer e salvar (doc 14 — M6 e M7).
 *
 * Saiu da `Session` em 2026-09-22 (M13, "dividir os três módulos gigantes").
 * As entidades em si continuam em `entity/boat.ts` e `entity/minecart.ts`;
 * aqui fica só o que liga o jogador a elas.
 */

import { BOAT_SEAT_HEIGHT, BOAT_WIDTH, Boats } from '../entity/boat';
import { CART_SEAT_HEIGHT, CART_WIDTH, type Minecarts } from '../entity/minecart';
import { rayBoxDistance, wallDistance } from '../entity/mobpick';
import { ITEM_BY_NAME, type ItemStack } from '../data/items';
import { mobDef } from '../data/mobs';
import type { MobStore } from '../entity/mobstore';
import type { Player } from '../entity/player';
import type { World } from '../world/world';
import type { Steed } from './steed';

/** Alcance para montar num barco. */
const BOAT_MOUNT_RANGE = 2.5;
/** Alcance para montar num carrinho — menor: ele é menor que o barco. */
const CART_MOUNT_RANGE = 1.8;
/** Altura da caixa que o golpe acerta, nos dois. */
const HULL_HEIGHT = 0.6;
/**
 * Ticks batendo até o veículo soltar (meio segundo). Não é instantâneo para
 * que minerar ao lado do trilho não recolha o carrinho por acidente.
 */
const BREAK_TICKS = 10;

/**
 * Um veículo serializado (M7). `dir` só existe no carrinho: o barco anda para
 * onde o yaw aponta, o carrinho anda ao longo do trilho.
 */
export interface VehicleRecord {
  kind: 'boat' | 'minecart';
  x: number;
  y: number;
  z: number;
  yaw: number;
  dir?: number;
}

/** O que montar e quebrar um veículo faz no resto do jogo. */
export interface VehicleEvents {
  /** Montou: vira conquista da primeira vez. */
  mounted(kind: 'boat' | 'minecart'): void;
  drop(stack: ItemStack, x: number, y: number, z: number): void;
  sound(name: string, x: number, y: number, z: number): void;
}

export class Vehicles {
  readonly boats = new Boats();
  readonly carts: Minecarts;
  /** O bicho montado; ele mesmo vai para o save com os mobs (`herdsave.ts`). */
  readonly steed: Steed;
  private readonly player: Player;
  private readonly events: VehicleEvents;
  /** Índice do barco que o jogador pilota, ou −1. */
  private riding = -1;
  /** Índice do carrinho que o jogador pilota, ou −1. Nunca os dois ao mesmo tempo. */
  private ridingCart = -1;
  /** Ticks seguidos batendo no veículo mirado (`strikeAlong`). */
  private strikes = 0;
  /** O golpe já recolheu um veículo; nada mais quebra até soltar o botão. */
  private spent = false;

  constructor(player: Player, carts: Minecarts, steed: Steed, events: VehicleEvents) {
    this.player = player;
    this.carts = carts;
    this.steed = steed;
    this.events = events;
  }

  get isRiding(): boolean {
    return this.riding >= 0 || this.ridingCart >= 0 || this.steed.isRiding;
  }

  tick(world: World): void {
    this.boats.tick(world);
    this.carts.tick(world);
    this.steed.tick();
  }

  /**
   * Monta no veículo mais próximo, ou desce do que está pilotando.
   *
   * O carrinho vem antes do barco porque um carrinho parado num trilho dentro
   * d'água é o único caso em que os dois disputam, e ali quem manda é o trilho.
   */
  tryRide(): boolean {
    if (this.isRiding) {
      this.leave();
      return true;
    }
    const p = this.player;
    const cart = this.carts.findNear(p.x, p.y, p.z, CART_MOUNT_RANGE);
    if (cart >= 0) {
      this.ridingCart = cart;
      this.events.mounted('minecart');
      return true;
    }
    const index = this.boats.findNear(p.x, p.y, p.z, BOAT_MOUNT_RANGE);
    if (index < 0) return false;
    this.riding = index;
    this.events.mounted('boat');
    return true;
  }

  /** Desce do que estiver pilotando: no botão, na morte e na troca de dimensão. */
  leave(): void {
    this.riding = -1;
    this.ridingCart = -1;
    this.steed.leave();
  }

  /**
   * Bate no veículo mirado (revisão de 2026-12-24): até aqui não havia como
   * recolher um barco nem um carrinho depois de postos no mundo.
   *
   * Devolve true enquanto o golpe é do veículo — o chamador usa isso para não
   * quebrar o bloco atrás dele, inclusive logo depois de o veículo sair, com o
   * botão ainda apertado. Quem está pilotando não bate no próprio veículo.
   */
  strikeAlong(world: World, dx: number, dy: number, dz: number): boolean {
    if (this.spent) return true;
    const p = this.player;
    const oy = p.y + p.eyeHeight;
    let boat = -1;
    let cart = -1;
    let best = p.reach;
    for (let i = 0; i < this.boats.active; i++) {
      if (i === this.riding) continue;
      const d = hullDistance(p.x, oy, p.z, dx, dy, dz,
        this.boats.x[i], this.boats.y[i], this.boats.z[i], BOAT_WIDTH / 2);
      if (d >= 0 && d < best) { best = d; boat = i; }
    }
    for (let i = 0; i < this.carts.active; i++) {
      if (i === this.ridingCart) continue;
      const d = hullDistance(p.x, oy, p.z, dx, dy, dz,
        this.carts.x[i], this.carts.y[i], this.carts.z[i], CART_WIDTH / 2);
      if (d >= 0 && d < best) { best = d; cart = i; boat = -1; }
    }
    if ((boat < 0 && cart < 0) || wallDistance(world, p.x, oy, p.z, dx, dy, dz, best) < best) {
      this.strikes = 0;
      return false;
    }
    if (++this.strikes < BREAK_TICKS && p.mode !== 'creative') return true;

    this.strikes = 0;
    this.spent = true;
    const pool = cart >= 0 ? this.carts : this.boats;
    const index = cart >= 0 ? cart : boat;
    const x = pool.x[index];
    const y = pool.y[index];
    const z = pool.z[index];
    if (cart >= 0) this.removeCart(cart);
    else this.removeBoat(boat);
    this.events.sound(cart >= 0 ? 'break/metal' : 'break/wood', x, y, z);
    // No criativo o item não cai: a mão de lá não gastou nenhum para pôr.
    const item = ITEM_BY_NAME.get(cart >= 0 ? 'minecart' : 'boat');
    if (item !== undefined && p.mode === 'survival') {
      this.events.drop({ item: item.id, count: 1, damage: 0 }, x, y + 0.3, z);
    }
    return true;
  }

  /** O botão de quebrar foi solto. */
  strikeEnd(): void {
    this.strikes = 0;
    this.spent = false;
  }

  /** Tira do pool, que troca com o último: quem pilotava o último muda de índice. */
  private removeBoat(i: number): void {
    this.boats.removeAt(i);
    if (this.riding === this.boats.active) this.riding = i;
  }

  private removeCart(i: number): void {
    this.carts.removeAt(i);
    if (this.ridingCart === this.carts.active) this.ridingCart = i;
  }

  /**
   * Pilota o veículo com o eixo de movimento do jogador.
   * Chamado por `main.ts` no lugar do tick de física do jogador.
   */
  drive(forward: number, jump = false): void {
    if (this.ridingCart >= 0) {
      this.carts.drive(this.ridingCart, forward, this.player.yaw);
      return;
    }
    if (this.riding < 0) {
      this.steed.drive(forward, jump);
      return;
    }
    this.boats.drive(this.riding, forward, this.player.yaw);
  }

  /** Cola o jogador no veículo que ele pilota, e o solta se o veículo sumiu. */
  syncRider(): void {
    if (this.ridingCart >= 0) {
      if (this.ridingCart >= this.carts.active) { this.ridingCart = -1; return; }
      this.seat(
        this.carts.x[this.ridingCart],
        this.carts.y[this.ridingCart] + CART_SEAT_HEIGHT,
        this.carts.z[this.ridingCart],
      );
      return;
    }
    if (this.riding < 0) return;
    if (this.riding >= this.boats.active) { this.riding = -1; return; }
    this.seat(
      this.boats.x[this.riding],
      this.boats.y[this.riding] + BOAT_SEAT_HEIGHT,
      this.boats.z[this.riding],
    );
  }

  /** O mesmo para o cavalo, que anda no tick dos mobs, depois deste. */
  syncSteed(store: MobStore): void {
    const i = store.ridden;
    if (i < 0) return;
    const seat = mobDef(store.type[i]).traits.mount?.seat ?? 0;
    this.seat(store.x[i], store.y[i] + seat, store.z[i]);
  }

  /**
   * Põe o jogador no assento guardando de onde ele veio. `setPosition` iguala a
   * posição anterior à nova, e a câmera, que interpola entre as duas, andava aos
   * trancos de 20 Hz em cima de barco e carrinho (achado em 2026-12-24).
   */
  private seat(x: number, y: number, z: number): void {
    const p = this.player;
    const px = p.x;
    const py = p.y;
    const pz = p.z;
    p.setPosition(x, y, z);
    p.prevX = px; p.prevY = py; p.prevZ = pz;
    p.fallDistance = 0;
  }

  /**
   * Barcos e carrinhos da dimensão atual, para o save (M7).
   *
   * Barco e carrinho **não eram salvos** desde que existem: sair do mundo e
   * voltar sumia com os dois. O trilho ficava; o carrinho em cima dele, não.
   */
  snapshot(): VehicleRecord[] {
    const out: VehicleRecord[] = [];
    for (let i = 0; i < this.boats.active; i++) {
      out.push({
        kind: 'boat',
        x: this.boats.x[i], y: this.boats.y[i], z: this.boats.z[i],
        yaw: this.boats.yaw[i],
      });
    }
    for (let i = 0; i < this.carts.active; i++) {
      out.push({
        kind: 'minecart',
        x: this.carts.x[i], y: this.carts.y[i], z: this.carts.z[i],
        yaw: this.carts.yaw[i], dir: this.carts.dir[i],
      });
    }
    return out;
  }

  /** Recoloca os veículos que vieram do save. Substitui o que houver. */
  restore(records: readonly VehicleRecord[]): void {
    this.clear();
    for (const record of records) {
      if (record.kind === 'minecart') this.carts.spawn(record.x, record.y, record.z, record.dir ?? 0);
      else this.boats.spawn(record.x, record.y, record.z, record.yaw);
    }
  }

  /** Esquece tudo (troca de dimensão, restauração). */
  clear(): void {
    this.boats.clear();
    this.carts.clear();
    this.leave();
  }
}

/** Distância do raio até a caixa de um veículo pousado em `(x, y, z)`, ou −1. */
function hullDistance(
  ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
  x: number, y: number, z: number, half: number,
): number {
  return rayBoxDistance(
    ox, oy, oz, dx, dy, dz, x - half, y, z - half, x + half, y + HULL_HEIGHT, z + half,
  );
}
