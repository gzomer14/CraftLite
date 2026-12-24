/**
 * Montar num bicho (M27): domar o cavalo, selar e conduzir.
 *
 * O cavalo é um mob do pool como outro qualquer; o que muda enquanto alguém o
 * monta é só quem escolhe o destino dele (`MobStore.ridden`). A física, a
 * colisão e o pulo de um bloco são os de todo mob, então montar não custa nada
 * a mais por tick, e quem não monta não paga nada.
 *
 * Domar é montar: sem dono, ele escoiceia por três segundos e ou aceita, ou
 * derruba. Domado, só obedece com sela. No toque, o joystick conduz e a câmera
 * escolhe a direção, como no barco.
 */

import { t } from '../core/i18n';
import { mobDef } from '../data/mobs';
import { FLAG_PERSISTENT, FLAG_TAMED, turnTowards, type MobStore } from '../entity/mobstore';
import type { Mobs } from '../entity/mobs';
import type { Player } from '../entity/player';

/** Quanto dura a doma, e a chance de ele aceitar no fim. */
export const BUCK_TICKS = 60;
export const TAME_CHANCE = 1 / 3;
/** De quanto em quanto tempo ele muda de rumo enquanto escoiceia. */
const BUCK_TURN = 8;
/** Quão longe à frente fica o destino de quem é conduzido, em blocos. */
const LEAD = 8;
const JUMP_COOLDOWN = 10;

export interface SteedEvents {
  message(text: string): void;
  sound(name: string, x: number, y: number, z: number): void;
  /** Gasta o item da mão — a sela posta. */
  consumeHeld(): void;
}

export function isSaddled(store: MobStore, i: number): boolean {
  const traits = mobDef(store.type[i]).traits;
  return traits.mount !== undefined && store.variant[i] >= (traits.coats ?? 1);
}

export class Steed {
  private readonly player: Player;
  /** O pool nasce depois dos veículos, na `Session`: pede-se na hora. */
  private readonly mobs: () => Mobs;
  private readonly events: SteedEvents;
  /** Ticks que faltam da doma, ou 0. */
  private bucking = 0;

  constructor(player: Player, mobs: () => Mobs, events: SteedEvents) {
    this.player = player;
    this.mobs = mobs;
    this.events = events;
  }

  get isRiding(): boolean {
    return this.mobs().store.ridden >= 0;
  }

  /**
   * Clique direito no bicho, com `item` na mão. Devolve true se era de montar.
   * Só o aperto (`fresh`) monta: segurando, ele subia e descia a cada tick.
   */
  interact(i: number, item: string | undefined, fresh: boolean): boolean {
    const s = this.mobs().store;
    const traits = mobDef(s.type[i]).traits;
    if (traits.mount === undefined || s.isBaby(i)) return false;
    if (!fresh) return true;

    const tamed = s.hasFlag(i, FLAG_TAMED);
    if (item === 'saddle' && !isSaddled(s, i)) {
      if (!tamed) {
        this.events.message(t('msg.tame_first'));
        return true;
      }
      s.variant[i] += traits.coats ?? 1;
      this.events.sound('place/generic', s.x[i], s.centerY(i), s.z[i]);
      this.events.consumeHeld();
      return true;
    }

    s.ridden = i;
    s.clearMoveTarget(i);
    s.panicTicks[i] = 0;
    this.bucking = tamed ? 0 : BUCK_TICKS;
    if (tamed && !isSaddled(s, i)) this.events.message(t('msg.needs_saddle'));
    return true;
  }

  /** O que o jogador pede neste tick: andar para onde olha, e pular. */
  drive(forward: number, jump: boolean): void {
    const s = this.mobs().store;
    const i = s.ridden;
    if (i < 0 || this.bucking > 0 || !isSaddled(s, i)) return;
    const def = mobDef(s.type[i]);
    const speed = (def.traits.mount?.speed ?? def.speed) / def.speed;
    const yaw = this.player.yaw;
    s.headYaw[i] = yaw;
    if (forward > 0) {
      s.setMoveTarget(
        i, s.x[i] + Math.sin(yaw) * LEAD, s.y[i], s.z[i] + Math.cos(yaw) * LEAD,
        speed * forward,
      );
    } else {
      s.clearMoveTarget(i);
      s.yaw[i] = turnTowards(s.yaw[i], yaw, 0.3);
    }
    if (jump && s.onGround[i] === 1 && s.jumpCooldown[i] <= 0) {
      s.vy[i] = def.traits.mount?.jump ?? 0;
      s.jumpCooldown[i] = JUMP_COOLDOWN;
    }
  }

  /** Um tick da doma: corre sem rumo e, no fim, aceita ou derruba. */
  tick(): void {
    if (this.bucking <= 0) return;
    const mobs = this.mobs();
    const s = mobs.store;
    const i = s.ridden;
    if (i < 0) { this.bucking = 0; return; }

    if (this.bucking % BUCK_TURN === 0) {
      const angle = mobs.random() * Math.PI * 2;
      s.setMoveTarget(i, s.x[i] + Math.sin(angle) * LEAD, s.y[i], s.z[i] + Math.cos(angle) * LEAD, 3);
      if (s.onGround[i] === 1) s.vy[i] = 0.3;
    }
    if (--this.bucking > 0) return;

    s.clearMoveTarget(i);
    const voice = `mob/${mobDef(s.type[i]).sound}`;
    if (mobs.random() < TAME_CHANCE) {
      s.setFlag(i, FLAG_TAMED, true);
      s.setFlag(i, FLAG_PERSISTENT, true);
      this.events.sound(`${voice}_ambient`, s.x[i], s.centerY(i), s.z[i]);
      this.events.message(t('msg.tamed'));
      return;
    }
    this.events.sound(`${voice}_hurt`, s.x[i], s.centerY(i), s.z[i]);
    this.events.message(t('msg.not_tamed'));
    this.leave();
  }

  /** Desce, no lugar do bicho. */
  leave(): void {
    const s = this.mobs().store;
    const i = s.ridden;
    this.bucking = 0;
    if (i < 0) return;
    s.ridden = -1;
    s.clearMoveTarget(i);
    this.player.setPosition(s.x[i], s.y[i], s.z[i]);
    this.player.fallDistance = 0;
  }
}
