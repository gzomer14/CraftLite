/**
 * Onde o jogador entra no mundo, e quando a física pode começar (doc 11 §2).
 *
 * Módulo próprio, e não uma função solta no `main.ts`, porque ele decide se o
 * jogador guarda a posição que veio do save — e isso precisava de teste: o
 * `main.ts` chama `boot()` no topo e não pode ser importado por um teste.
 */

import { defOf } from '../data/blocks';
import { DIM_OVERWORLD } from '../data/dimensions';
import { SEA_LEVEL, WORLD_HEIGHT } from '../world/chunk';
import { isBedAt } from '../world/multiblock';
import { t } from '../core/i18n';
import type { World } from '../world/world';
import type { Player } from '../entity/player';
import type { Session } from './session';

/** Coluna do mundo em que o jogador está. */
function columnOf(player: Player): { cx: number; cz: number } {
  return { cx: Math.floor(player.x) >> 4, cz: Math.floor(player.z) >> 4 };
}

/**
 * Segura a simulação até existir chão sob o jogador e, **em mundo novo**, o põe
 * em cima dele. Devolve true quando o jogo pode começar a simular.
 *
 * `restored` é o caminho do save, e nele a posição **não pode ser tocada**: ela
 * veio do disco. Antes esta função reposicionava sempre, então sair do mundo e
 * voltar teletransportava o jogador para o ponto onde a partida começou — a
 * coluna (0,0) — por mais longe que ele tivesse construído (relato de campo
 * 2026-09-12).
 *
 * A espera vale nos dois casos: sem a coluna carregada o jogador cai pelo vazio
 * antes de o chão chegar.
 */
export function trySpawn(world: World, player: Player, restored: boolean): boolean {
  if (restored) {
    const { cx, cz } = columnOf(player);
    return world.getChunk(cx, cz) !== undefined;
  }
  // A coluna é a do ponto de nascimento, onde o jogador já foi posto antes do
  // primeiro chunk chegar (`world/gen/spawnsearch.ts`); era sempre a (0, 0).
  const x = Math.floor(player.x);
  const z = Math.floor(player.z);
  const chunk = world.getChunk(x >> 4, z >> 4);
  if (chunk === undefined) return false;
  const height = chunk.heightMap[((z & 15) << 4) | (x & 15)];
  if (height <= 0) return false;
  player.setPosition(x + 0.5, freeStandY(world, x, Math.max(height + 1, SEA_LEVEL + 1), z), z + 0.5);
  return true;
}

/**
 * Primeira altura, a partir de `y` para cima, com pés e cabeça fora de bloco
 * sólido. O mapa de altura diz onde está o topo, mas é a última defesa contra
 * nascer dentro de um tronco (relato de campo 2026-09-23: renascer "dentro da
 * árvore tomando dano").
 */
export function freeStandY(world: World, x: number, y: number, z: number): number {
  let feet = Math.max(1, Math.floor(y));
  while (feet < WORLD_HEIGHT - 2
    && (defOf(world.getBlock(x, feet, z)).solid || defOf(world.getBlock(x, feet + 1, z)).solid)) feet++;
  return feet;
}

/** Células em volta da cama onde dá para ficar de pé: a própria, depois os lados. */
const BESIDE_BED: readonly (readonly [number, number])[] = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
];

/** true se pés e cabeça cabem com os pés em `(x, y, z)`. */
function fits(world: World, x: number, y: number, z: number): boolean {
  return !defOf(world.getBlock(x, y, z)).solid && !defOf(world.getBlock(x, y + 1, z)).solid;
}

/**
 * Põe o jogador na cama dele: em cima, ou ao lado se o teto baixou. Devolve
 * false — sem mexer nele — se a cama sumiu ou foi emparedada.
 */
function standAtBed(session: Session): boolean {
  const { player, world, spawnX: x, spawnY, spawnZ: z } = session;
  if (!isBedAt(world, x, spawnY - 1, z)) return false;
  if (fits(world, x, spawnY, z)) {
    player.setPosition(x + 0.5, spawnY, z + 0.5);
    return true;
  }
  for (const [dx, dz] of BESIDE_BED) {
    if (!fits(world, x + dx, spawnY - 1, z + dz)) continue;
    if (!defOf(world.getBlock(x + dx, spawnY - 2, z + dz)).solid) continue;
    player.setPosition(x + dx + 0.5, spawnY - 1, z + dz + 0.5);
    return true;
  }
  return false;
}

/**
 * Renasce no ponto da cama, se houver, senão no spawn do mundo.
 * `spawnX`/`spawnZ` são o spawn do mundo, não o do jogador. Saiu da `Session`
 * no M24 (ela passava de 700 linhas).
 *
 * Devolve true se a posição é exata (a cama). Sem cama, a altura é só um
 * palpite enquanto a coluna não chegou: quem chama segura a física e deixa
 * `trySpawn` assentar o jogador no topo da coluna quando ela carregar.
 *
 * Até a revisão de 2026-12-24 ninguém conferia se a cama **ainda estava lá**:
 * quem a tirou do lugar renascia no ar, e quem ergueu uma parede em cima dela
 * renascia dentro da pedra. Cama longe não dá para conferir na hora, porque a
 * coluna dela não está no mundo: `session.bedUnchecked` fica ligado e
 * `settleAtBed` confere quando ela chegar.
 */
export function respawnPlayer(session: Session, spawnX: number, spawnZ: number): boolean {
  const { player } = session;
  session.survival.respawn();
  // Quem morria no barco renascia e era puxado de volta para ele.
  session.vehicles.leave();
  player.fallDistance = 0;
  /*
   * Morrer fora da superfície devolve o jogador **à superfície**, não ao
   * ponto de renascimento com o Nether ainda carregado: a cama fica do outro
   * lado, e renascer com as coordenadas de lá dentro daqui é cair num mar de
   * lava. A troca de dimensão é a mesma do portal, sem portal.
   */
  session.enterDimension(DIM_OVERWORLD);
  session.bedUnchecked = session.spawnY >= 0;
  if (session.bedUnchecked) {
    player.setPosition(session.spawnX + 0.5, session.spawnY, session.spawnZ + 0.5);
    return settleAtBed(session, spawnX, spawnZ);
  }
  toWorldSpawn(session, spawnX, spawnZ);
  return false;
}

/**
 * Confere a cama de quem renasceu, quando a coluna dela estiver no mundo.
 * Devolve o `restored` de `trySpawn`: true enquanto a posição da cama vale,
 * false se o jogador foi mandado para o spawn do mundo.
 */
export function settleAtBed(session: Session, spawnX: number, spawnZ: number): boolean {
  if (!session.world.isLoaded(session.spawnX, session.spawnZ)) return true;
  session.bedUnchecked = false;
  if (standAtBed(session)) return true;
  session.spawnY = -1;
  session.events.onMessage?.(t('msg.no_bed'));
  toWorldSpawn(session, spawnX, spawnZ);
  return false;
}

function toWorldSpawn(session: Session, x: number, z: number): void {
  const { player, world } = session;
  const height = world.getChunk(x >> 4, z >> 4)?.heightMap[((z & 15) << 4) | (x & 15)] ?? 70;
  const y = freeStandY(world, x, Math.min(height + 1, WORLD_HEIGHT - 2), z);
  player.setPosition(x + 0.5, Math.min(y, WORLD_HEIGHT - 2), z + 0.5);
}
