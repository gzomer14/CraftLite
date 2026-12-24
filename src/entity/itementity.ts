/**
 * Itens dropados no chão (doc 14, M4).
 *
 * São muitos e de vida curta, então tudo vive em arrays paralelos com um pool
 * de slots livres: dropar 64 blocos não pode gerar 64 objetos para o GC.
 *
 * Regras: caem com gravidade, deslizam pouco, **fundem** com pilhas iguais
 * próximas, são coletados quando o jogador chega perto e somem depois de
 * 5 minutos.
 */

import { WATER, blockIdOf, defOf } from '../data/blocks';
import { maxStackOf, type ItemStack } from '../data/items';
import { CURRENT, CURRENT_PUSH, currentAt } from '../world/current';
import { fluidHeight, fluidLevel } from '../world/fluids';
import type { World } from '../world/world';

/** Ticks até desaparecer: 5 minutos. */
const DESPAWN_TICKS = 6000;
/** Ticks antes de poder ser coletado — evita recolher o que acabou de sair da mão. */
const PICKUP_DELAY = 10;
/**
 * Ticks antes de o jogador poder recoletar o que ele **jogou fora** (2 s).
 *
 * Meio segundo não bastava: a caixa de coleta tem 1,3 de raio horizontal, o
 * item saía com um empurrão aleatório de ±0,05 e caía praticamente nos pés de
 * quem o jogou. Na prática, largar um item era vê-lo voltar para a mochila
 * sozinho — e o jogador sem uma forma de se livrar de nada (relato de campo
 * 2026-09-14). O arremesso para a frente resolve o caso normal; este atraso
 * resolve o resto, inclusive quem joga contra a parede e anda atrás do item.
 */
const THROWN_PICKUP_DELAY = 40;
/**
 * Caixa de coleta: a AABB do jogador expandida.
 *
 * Um raio esférico em torno do meio do corpo falha justamente no caso mais
 * comum — quebrar o bloco sob os próprios pés deixa o item ~1,6 abaixo do
 * centro, fora de qualquer esfera razoável, e o jogador vê o item no chão sem
 * conseguir pegá-lo.
 */
const PICKUP_HORIZONTAL = 1.3;
const PICKUP_BELOW = 1.5;
const PICKUP_ABOVE = 2.8;
/** Velocidade do arremesso, em blocos por tick. */
const THROW_SPEED = 0.3;
/** Raio em que duas pilhas iguais se fundem. */
const MERGE_RADIUS = 0.75;
const GRAVITY = -0.04;
const DRAG = 0.98;
const GROUND_FRICTION = 0.6;
/** Item na água: sobe até a tona devagar e deriva com a corrente. */
const FLOAT_SPEED = 0.05;
const FLOAT_EASE = 0.2;
/** Quanto do item fica debaixo da superfície. */
const FLOAT_DEPTH = 0.12;
const WATER_FRICTION = 0.9;

export class ItemEntities {
  private readonly x: Float64Array;
  private readonly y: Float64Array;
  private readonly z: Float64Array;
  private readonly prevX: Float64Array;
  private readonly prevY: Float64Array;
  private readonly prevZ: Float64Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly vz: Float32Array;
  private readonly item: Uint16Array;
  private readonly count: Uint8Array;
  private readonly damage: Uint16Array;
  /**
   * Encantamentos da pilha (`ItemStack.ench`). Sem isto a espada encantada que
   * caía na morte voltava comum ao ser recolhida (achado no M10).
   */
  private readonly ench: Int32Array;
  /**
   * Nome dado na bigorna (M15), ou `undefined`. Array comum e não tipado: quase
   * todo item do chão não tem nome, e a posição só guarda uma referência.
   */
  private readonly names: (string | undefined)[];
  private readonly age: Int32Array;
  /** Ticks que cada item ainda precisa esperar para poder ser coletado. */
  private readonly pickupAt: Int32Array;
  private readonly capacity: number;

  private activeCount = 0;

  /** Chamado quando o jogador coleta; devolve quanto não coube. */
  onPickup: ((stack: ItemStack) => number) | null = null;

  constructor(capacity = 512) {
    this.capacity = capacity;
    this.x = new Float64Array(capacity);
    this.y = new Float64Array(capacity);
    this.z = new Float64Array(capacity);
    this.prevX = new Float64Array(capacity);
    this.prevY = new Float64Array(capacity);
    this.prevZ = new Float64Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.vz = new Float32Array(capacity);
    this.item = new Uint16Array(capacity);
    this.count = new Uint8Array(capacity);
    this.damage = new Uint16Array(capacity);
    this.ench = new Int32Array(capacity);
    this.names = new Array<string | undefined>(capacity).fill(undefined);
    this.age = new Int32Array(capacity);
    this.pickupAt = new Int32Array(capacity);
  }

  get active(): number {
    return this.activeCount;
  }

/**
   * Solta um item no mundo, com um empurrão aleatório.
   *
   * `throwDir` é a direção do arremesso, normalizada — o olhar de quem jogou.
   * Sem ela o item apenas cai onde nasceu, que é o certo para o que sai de um
   * bloco quebrado.
   */
  spawn(
    x: number, y: number, z: number, stack: ItemStack,
    throwDir?: ArrayLike<number> | null,
  ): boolean {
    // Cheio: o mais velho dá a vaga. Item em coluna descarregada não envelhece
    // (abaixo), então o monte da morte, recente, é o último a sair.
    if (this.activeCount >= this.capacity && !this.evictOldest()) return false;
    const i = this.activeCount++;
    this.x[i] = x; this.y[i] = y; this.z[i] = z;
    this.prevX[i] = x; this.prevY[i] = y; this.prevZ[i] = z;

    if (throwDir !== undefined && throwDir !== null) {
      /*
       * Jogado pelo jogador: sai **na direção do olhar**, com força.
       *
       * Antes o "arremesso" era um empurrão aleatório de ±0,05 por eixo, que
       * derruba o item a menos de meio bloco de distância — dentro da caixa de
       * coleta, que tem 1,3. Com atrito e gravidade, 0,3 por tick põe o item a
       * uns três blocos à frente, que é onde o jogador espera vê-lo.
       */
      const spread = 0.02;
      this.vx[i] = throwDir[0] * THROW_SPEED + (Math.random() - 0.5) * spread;
      this.vy[i] = throwDir[1] * THROW_SPEED + 0.2;
      this.vz[i] = throwDir[2] * THROW_SPEED + (Math.random() - 0.5) * spread;
      this.pickupAt[i] = THROWN_PICKUP_DELAY;
    } else {
      this.vx[i] = (Math.random() - 0.5) * 0.08;
      this.vy[i] = 0.12;
      this.vz[i] = (Math.random() - 0.5) * 0.08;
      this.pickupAt[i] = PICKUP_DELAY;
    }

    this.item[i] = stack.item;
    this.count[i] = Math.min(255, stack.count);
    this.damage[i] = stack.damage;
    this.ench[i] = stack.ench ?? 0;
    this.names[i] = stack.name;
    this.age[i] = 0;
    return true;
  }

  /**
   * Tira **uma** unidade do primeiro item dentro da caixa (M15: o funil suga
   * o que cai em cima dele) e escreve a pilha de 1 em `out`. Devolve false se
   * não há item ali, ou se ele ainda não pode ser coletado.
   */
  takeOneIn(
    x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, out: ItemStack,
  ): boolean {
    for (let i = 0; i < this.activeCount; i++) {
      const x = this.x[i];
      const y = this.y[i];
      const z = this.z[i];
      if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) continue;
      // `pickupAt` é a idade a partir da qual o item pode ser recolhido.
      if (this.age[i] < this.pickupAt[i]) continue;
      out.item = this.item[i];
      out.count = 1;
      out.damage = this.damage[i];
      out.ench = this.ench[i];
      if (this.names[i] === undefined) delete out.name;
      else out.name = this.names[i];
      this.count[i]--;
      if (this.count[i] <= 0) this.removeAt(i);
      return true;
    }
    return false;
  }

  /** Devolve uma unidade tirada por `takeOneIn` que não coube (M15). */
  putBack(out: ItemStack, x: number, y: number, z: number): void {
    this.spawn(x, y, z, out);
    this.pickupAt[this.activeCount - 1] = 0;
  }

  /** Um tick: física, fusão, coleta e despawn. */
  tick(world: World, playerX: number, playerY: number, playerZ: number): void {
    for (let i = 0; i < this.activeCount; i++) {
      this.prevX[i] = this.x[i];
      this.prevY[i] = this.y[i];
      this.prevZ[i] = this.z[i];
      /*
       * Coluna descarregada: o item fica parado e não envelhece, como o mob.
       * Antes ele caía pelo "ar" de fora do mundo carregado e sumia — o
       * inventário de quem morria longe do ponto de renascimento se perdia
       * enquanto o jogador voltava andando —, e os 5 min corriam mesmo longe.
       */
      if (!world.isLoaded(Math.floor(this.x[i]), Math.floor(this.z[i]))) continue;
      this.age[i]++;

      if (this.age[i] > DESPAWN_TICKS) {
        this.removeAt(i);
        i--;
        continue;
      }

      this.integrate(world, i);

      if (this.age[i] >= this.pickupAt[i]) {
        if (this.tryPickup(i, playerX, playerY, playerZ)) { i--; continue; }
      }
    }

    this.mergeNearby();
  }

  /** Gravidade, arrasto e colisão simplificada (só o eixo Y importa aqui). */
  private integrate(world: World, i: number): void {
    if (!this.float(world, i)) {
      this.vy[i] += GRAVITY;
      this.vy[i] *= DRAG;
    }

    const nextY = this.y[i] + this.vy[i];
    const belowSolid = defOf(world.getBlock(
      Math.floor(this.x[i]), Math.floor(nextY - 0.05), Math.floor(this.z[i]),
    )).solid;

    if (this.vy[i] < 0 && belowSolid) {
      this.y[i] = Math.floor(nextY) + 1;
      this.vy[i] = 0;
      this.vx[i] *= GROUND_FRICTION;
      this.vz[i] *= GROUND_FRICTION;
    } else {
      this.y[i] = nextY;
    }

    // Horizontal: só anda se o destino não for sólido.
    const nx = this.x[i] + this.vx[i];
    const nz = this.z[i] + this.vz[i];
    if (!defOf(world.getBlock(Math.floor(nx), Math.floor(this.y[i]), Math.floor(this.z[i]))).solid) {
      this.x[i] = nx;
    } else {
      this.vx[i] = 0;
    }
    if (!defOf(world.getBlock(Math.floor(this.x[i]), Math.floor(this.y[i]), Math.floor(nz))).solid) {
      this.z[i] = nz;
    } else {
      this.vz[i] = 0;
    }
  }

  /**
   * Na água o item boia (revisão de 2026-12-24): afundava, e o que caía no mar
   * ficava no fundo. Devolve false em terra firme.
   */
  private float(world: World, i: number): boolean {
    const x = Math.floor(this.x[i]);
    const y = Math.floor(this.y[i]);
    const z = Math.floor(this.z[i]);
    const here = world.getBlock(x, y, z);
    if (blockIdOf(here) !== WATER) return false;
    // Com água em cima a tona é mais alta: sobe sem parar até lá.
    const covered = blockIdOf(world.getBlock(x, y + 1, z)) === WATER;
    const target = covered ? y + 2 : y + fluidHeight(fluidLevel(here)) - FLOAT_DEPTH;
    const rise = (target - this.y[i]) * FLOAT_EASE;
    this.vy[i] = Math.max(-FLOAT_SPEED, Math.min(FLOAT_SPEED, rise));
    this.vx[i] *= WATER_FRICTION;
    this.vz[i] *= WATER_FRICTION;
    if (currentAt(world, x, y, z)) {
      this.vx[i] += CURRENT.x * CURRENT_PUSH;
      this.vz[i] += CURRENT.z * CURRENT_PUSH;
    }
    return true;
  }

  private tryPickup(i: number, px: number, py: number, pz: number): boolean {
    // `py` é a base do jogador; a caixa vai de um pouco abaixo dos pés até
    // acima da cabeça.
    const dx = this.x[i] - px;
    const dz = this.z[i] - pz;
    const dy = this.y[i] - py;
    if (Math.abs(dx) > PICKUP_HORIZONTAL || Math.abs(dz) > PICKUP_HORIZONTAL) return false;
    if (dy < -PICKUP_BELOW || dy > PICKUP_ABOVE) return false;
    if (this.onPickup === null) return false;

    const stack: ItemStack = {
      item: this.item[i], count: this.count[i], damage: this.damage[i], ench: this.ench[i],
    };
    if (this.names[i] !== undefined) stack.name = this.names[i];
    const leftover = this.onPickup(stack);
    if (leftover >= this.count[i]) return false; // inventário cheio: fica no chão
    if (leftover > 0) {
      this.count[i] = leftover;
      return false;
    }
    this.removeAt(i);
    return true;
  }

  /**
   * Funde pilhas iguais próximas. Sem isso, minerar uma veia de carvão deixa
   * 8 entidades separadas no chão, cada uma custando física e render.
   */
  private mergeNearby(): void {
    for (let i = 0; i < this.activeCount; i++) {
      for (let j = i + 1; j < this.activeCount; j++) {
        if (this.item[i] !== this.item[j] || this.damage[i] !== this.damage[j]
          || this.ench[i] !== this.ench[j] || this.names[i] !== this.names[j]) continue;
        const max = maxStackOf(this.item[i]);
        if (this.count[i] >= max) break;

        const dx = this.x[i] - this.x[j];
        const dy = this.y[i] - this.y[j];
        const dz = this.z[i] - this.z[j];
        if (dx * dx + dy * dy + dz * dz > MERGE_RADIUS * MERGE_RADIUS) continue;

        const moved = Math.min(max - this.count[i], this.count[j]);
        this.count[i] += moved;
        this.count[j] -= moved;
        if (this.count[j] <= 0) {
          this.removeAt(j);
          j--;
        }
      }
    }
  }

  /** Troca com o último: remover do meio sem realocar. */
  /** Tira o item mais velho do pool. false se o pool está vazio. */
  private evictOldest(): boolean {
    let oldest = -1;
    for (let i = 0; i < this.activeCount; i++) {
      if (oldest < 0 || this.age[i] > this.age[oldest]) oldest = i;
    }
    if (oldest < 0) return false;
    this.removeAt(oldest);
    return true;
  }

  private removeAt(i: number): void {
    const last = --this.activeCount;
    if (i === last) return;
    this.x[i] = this.x[last]; this.y[i] = this.y[last]; this.z[i] = this.z[last];
    this.prevX[i] = this.prevX[last];
    this.prevY[i] = this.prevY[last];
    this.prevZ[i] = this.prevZ[last];
    this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last]; this.vz[i] = this.vz[last];
    this.item[i] = this.item[last];
    this.count[i] = this.count[last];
    this.damage[i] = this.damage[last];
    this.ench[i] = this.ench[last];
    this.names[i] = this.names[last];
    this.names[last] = undefined;
    this.age[i] = this.age[last];
    this.pickupAt[i] = this.pickupAt[last];
  }

  /** Percorre as entidades ativas para o render, sem alocar. */
  forEach(
    fn: (x: number, y: number, z: number, item: number, count: number, age: number) => void,
    alpha = 1,
  ): void {
    for (let i = 0; i < this.activeCount; i++) {
      fn(
        this.prevX[i] + (this.x[i] - this.prevX[i]) * alpha,
        this.prevY[i] + (this.y[i] - this.prevY[i]) * alpha,
        this.prevZ[i] + (this.z[i] - this.prevZ[i]) * alpha,
        this.item[i], this.count[i], this.age[i],
      );
    }
  }

  clear(): void {
    this.activeCount = 0;
  }

  /**
   * Os itens no chão para o save (M10), achatados em `ITEM_RECORD` números por
   * item: posição, item, quantidade, dano, encantamento e idade. Sem isso
   * sair do mundo apagava o inventário da morte que o jogador ia buscar.
   * Velocidade não vai: o item volta parado, e a gravidade faz o resto.
   */
  snapshot(): (number | string)[] {
    const out: (number | string)[] = [];
    for (let i = 0; i < this.activeCount; i++) {
      out.push(
        round2(this.x[i]), round2(this.y[i]), round2(this.z[i]),
        this.item[i], this.count[i], this.damage[i], this.ench[i], this.age[i],
      );
    }
    /*
     * Nomes da bigorna (M15), depois de todos os registros: a marca `NAMES` e
     * pares `[índice, nome]`. Save de antes do M15 não tem a marca, e save do
     * M15 sem item nomeado no chão fica igual ao de antes.
     */
    let marked = false;
    for (let i = 0; i < this.activeCount; i++) {
      const name = this.names[i];
      if (name === undefined) continue;
      if (!marked) { out.push(NAMES); marked = true; }
      out.push(i, name);
    }
    return out;
  }

  /** Devolve ao mundo o que `snapshot` gravou. Substitui o que houver. */
  restore(flat: readonly (number | string)[] | undefined): void {
    this.activeCount = 0;
    this.names.fill(undefined);
    if (flat === undefined) return;
    const end = flat.indexOf(NAMES);
    const records = end < 0 ? flat.length : end;
    const index = new Int32Array(Math.floor(records / ITEM_RECORD)).fill(-1);
    for (let k = 0; k + ITEM_RECORD <= records && this.activeCount < this.capacity; k += ITEM_RECORD) {
      const item = flat[k + 3] as number;
      const count = flat[k + 4] as number;
      if (!(item > 0) || !(count > 0)) continue;
      const i = this.activeCount++;
      index[k / ITEM_RECORD] = i;
      this.x[i] = flat[k] as number; this.y[i] = flat[k + 1] as number; this.z[i] = flat[k + 2] as number;
      this.prevX[i] = this.x[i]; this.prevY[i] = this.y[i]; this.prevZ[i] = this.z[i];
      this.vx[i] = 0; this.vy[i] = 0; this.vz[i] = 0;
      this.item[i] = item;
      this.count[i] = Math.min(255, count);
      this.damage[i] = flat[k + 5] as number;
      this.ench[i] = flat[k + 6] as number;
      this.age[i] = flat[k + 7] as number;
      this.pickupAt[i] = 0;
    }
    if (end < 0) return;
    for (let k = end + 1; k + 1 < flat.length; k += 2) {
      const i = index[flat[k] as number] ?? -1;
      const name = flat[k + 1];
      if (i >= 0 && typeof name === 'string') this.names[i] = name;
    }
  }
}

/** Números por item em `snapshot`. */
export const ITEM_RECORD = 8;
/** Marca da seção de nomes no fim do `snapshot` (M15). */
export const NAMES = 'names';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
