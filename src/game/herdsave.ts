/**
 * Bichos do jogador no save (revisão de 2026-12-24, doc 11 §1).
 *
 * Mob selvagem continua fora do disco: ele nasce de novo com o chunk
 * (`populateChunk`). O que se grava é o bicho **em que o jogador mexeu** —
 * domado, alimentado, nascido no curral, tosquiado, tingido ou atraído com
 * comida —, que é exatamente quem carrega `FLAG_PERSISTENT`. Antes o lobo
 * domado sumia ao sair do mundo, e ao atravessar um portal.
 *
 * Ficam de fora os moradores (a aldeia repõe os seus) e o dragão com os
 * cristais, que marcam a mesma flag mas são de `dragonfight.ts`.
 */

import { MOB_BY_NAME, mobDef } from '../data/mobs';
import { FLAG_PERSISTENT, FLAG_TAMED, type MobStore } from '../entity/mobstore';

export interface MobRecord {
  /** Nome em `data/mobs.ts` — o id pode mudar de dono, o nome não. */
  kind: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  health: number;
  tamed?: boolean;
  /** Cor e tosquia da ovelha (`husbandry.ts`). */
  variant?: number;
  /** Ticks até virar adulto. */
  grow?: number;
  /** Ticks até poder cruzar de novo. */
  breed?: number;
}

/** Os bichos do jogador vivos nesta dimensão. */
export function snapshotMobs(s: MobStore): MobRecord[] {
  const out: MobRecord[] = [];
  for (let i = 0; i < s.active; i++) {
    const def = mobDef(s.type[i]);
    if (!s.hasFlag(i, FLAG_PERSISTENT) || s.village.member[i] === 1) continue;
    if (def.traits.noClip === true || def.category === 'hostile' || s.health[i] <= 0) continue;
    const record: MobRecord = {
      kind: def.name, x: s.x[i], y: s.y[i], z: s.z[i], yaw: s.yaw[i], health: s.health[i],
    };
    if (s.hasFlag(i, FLAG_TAMED)) record.tamed = true;
    if (s.variant[i] !== 0) record.variant = s.variant[i];
    if (s.growTicks[i] > 0) record.grow = s.growTicks[i];
    if (s.breedCooldown[i] > 0) record.breed = s.breedCooldown[i];
    out.push(record);
  }
  return out;
}

/**
 * Recoloca os bichos do save. Quem está em coluna que ainda não chegou fica
 * parado até ela chegar (`Mobs.tick`), então ninguém cai pelo vazio.
 */
export function restoreMobs(s: MobStore, records: readonly MobRecord[]): void {
  for (const record of records) {
    const def = MOB_BY_NAME.get(record.kind);
    // Bicho de um mod que não está mais ligado, ou arquivo mexido à mão.
    if (def === undefined || ![record.x, record.y, record.z].every(Number.isFinite)) continue;
    const i = s.spawn(def.id, record.x, record.y, record.z, record.variant ?? 0);
    if (i < 0) return;
    s.yaw[i] = record.yaw;
    s.prevYaw[i] = record.yaw;
    s.headYaw[i] = record.yaw;
    if (record.grow !== undefined) s.makeBaby(i, record.grow);
    if (record.health > 0) s.health[i] = record.health;
    s.breedCooldown[i] = record.breed ?? 0;
    s.setFlag(i, FLAG_PERSISTENT, true);
    if (record.tamed === true) s.setFlag(i, FLAG_TAMED, true);
  }
}
