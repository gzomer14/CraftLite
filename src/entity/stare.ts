/**
 * Encarar o enderman (doc 07 §2: "olhar para a cabeça dele por 0,5 s o torna
 * hostil"). `Mobs.provoke` existia para isto desde o M5 e ninguém o chamava:
 * dava para encarar o bicho à vontade (revisão de 2026-12-24).
 *
 * O módulo não sabe o nome do enderman: vale para quem tiver o traço
 * `angryWhenStared` em `data/mobs.ts`.
 */

import { createVec3, forwardFrom } from '../core/math';
import { mobDef } from '../data/mobs';
import { raycast } from '../world/raycast';
import type { World } from '../world/world';
import type { Mobs } from './mobs';
import { FLAG_ANGRY } from './mobstore';
import type { Player } from './player';

/** Ticks de olhar seguido até provocar: meio segundo. */
export const STARE_TICKS = 10;
/** Alcance do olhar, em blocos. */
const STARE_RANGE = 32;
/** Raio da cabeça que conta como "olhar para ela", em blocos. */
const HEAD_RADIUS = 0.45;

export class Stare {
  private readonly dir = createVec3();
  /** Ticks seguidos com alguém na mira. */
  private ticks = 0;

  /** Um tick de olhar. Só chame com o jogador vivo e no sobrevivência. */
  tick(mobs: Mobs, world: World, player: Player): void {
    const i = this.staredAt(mobs, world, player);
    if (i < 0) { this.ticks = 0; return; }
    if (++this.ticks < STARE_TICKS) return;
    this.ticks = 0;
    mobs.provoke(i);
  }

  /** O primeiro bicho calmo cuja cabeça está na linha do olhar, ou −1. */
  private staredAt(mobs: Mobs, world: World, player: Player): number {
    const s = mobs.store;
    const eye = player.y + player.eyeHeight;
    let aimed = false;
    for (let i = 0; i < s.active; i++) {
      if (mobDef(s.type[i]).traits.angryWhenStared !== true || s.hasFlag(i, FLAG_ANGRY)) continue;
      const dx = s.x[i] - player.x;
      const dy = s.eyeY(i) - eye;
      const dz = s.z[i] - player.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > STARE_RANGE || distance < 0.001) continue;
      if (!aimed) { forwardFrom(this.dir, player.yaw, player.pitch); aimed = true; }
      // Quão longe da cabeça passa a linha do olhar.
      const along = dx * this.dir[0] + dy * this.dir[1] + dz * this.dir[2];
      if (along <= 0 || distance * distance - along * along > HEAD_RADIUS * HEAD_RADIUS) continue;
      if (raycast(
        world, player.x, eye, player.z, dx / distance, dy / distance, dz / distance, distance,
      ).hit) continue;
      return i;
    }
    return -1;
  }
}
