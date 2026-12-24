/**
 * Malha dos blocos que não são cubo (doc 04 §3).
 *
 * O greedy meshing trabalha com máscaras de bits de voxel cheio: planta, tocha,
 * laje e escada não cabem nele sem quebrar as máscaras. Elas saem por aqui, num
 * segundo passe sobre os mesmos 16³ da section, e entram no **mesmo buffer
 * recortado** — nada de uma terceira draw call por section.
 *
 * Duas geometrias, só:
 *
 * - **cruz** — dois quads na diagonal, dos dois lados: grama alta, flor, muda,
 *   plantação, teia.
 * - **caixas** — tudo o mais, com a lista vindo de `shapes.ts`: laje, escada,
 *   cerca, portão, alçapão, porta, grade, escada de mão, placa, quadro, cama,
 *   trilho e camada de neve.
 * - **poste** — a tocha, que ganhou geometria própria quando o formato de
 *   vértice passou a representar 1/16 de bloco. Até 2026-09-16 ela era uma
 *   cruz, porque um poste de 2/16 colapsava no arredondamento.
 *
 * **Conexão de cerca e grade é calculada aqui**, não guardada no estado
 * (doc 04 §2.5): quatro consultas de vizinho no meshing custam menos que quatro
 * bits em cada voxel do save.
 *
 * **Uma limitação herdada do formato de vértice**, consciente: `u`/`v` são
 * inteiros de 5 bits, então uma caixa parcial repete a textura inteira em vez
 * de mostrar só o pedaço correspondente. É por isso que a tocha tem textura
 * própria de poste, em faixas horizontais, e não um recorte da antiga.
 */

import {
  CPLX_BOXES, CPLX_CHEST, CPLX_CROSS, CPLX_DECOR, CPLX_RAIL, CPLX_TORCH,
  stageTexOf, shapeIdOf, type BlockTables,
} from './blockinfo';
import {
  CAMPFIRE_FLAME_INSET, CAMPFIRE_FLAME_Y, CAULDRON_INNER, CAULDRON_WATER_Y, POT_PLANT_INSET,
  POT_PLANT_Y, cauldronLevel,
} from './cozyshape';
import { WATER } from '../../data/blocks';
import { nbIndex } from './greedy';
import {
  BOX_STRIDE, CHEST_BODY_TOP, CHEST_LID_ANGLE, CHEST_MARGIN, CHEST_TOP,
  FACING_STEP, chestFacing, MAX_BOXES, NOT_STAIRS, SHAPE_CAMPFIRE, SHAPE_CAULDRON, SHAPE_FENCE, SHAPE_FENCE_GATE,
  SHAPE_FLOWER_POT,
  SHAPE_PANE, SHAPE_STAIRS, TORCH_FLOOR_TOP, TORCH_HALF, TORCH_WALL_BASE, TORCH_WALL_TOP,
  TORCH_WALL_Y0, TORCH_WALL_Y1, boxesFor, stairCornerFrom,
  railSlopeDir,
} from './shapes';
import {
  FACE_NEG_X, FACE_NEG_Y, FACE_NEG_Z, FACE_POS_X, FACE_PLANT, FACE_POS_Y, FACE_POS_Z,
} from '../../render/vertex';
import type { MeshBuilder } from '../../render/mesh';

/** Cantos de cada face de uma caixa: 0 = mínimo do eixo, 1 = máximo. */
const BOX_FACES: readonly (readonly number[])[] = [
  [1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1], // +X
  [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], // −X
  [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0], // +Y
  [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], // −Y
  [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], // +Z
  [1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0], // −Z
];

/** Vizinho de cada face, na mesma ordem de `BOX_FACES`. */
const FACE_STEP: readonly (readonly [number, number, number])[] = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];

/** Em que face cai cada face do baú (descrito com a frente em +Z) já girado. */
const CHEST_FACES: readonly (readonly number[])[] = [
  [5, 4, 2, 3, 0, 1], [4, 5, 2, 3, 1, 0], [0, 1, 2, 3, 4, 5], [1, 0, 2, 3, 5, 4],
];

/** Buffers reusados — este passe não pode alocar por voxel. */
const CORNERS = new Float32Array(12);
const BOXES = new Float32Array(MAX_BOXES * BOX_STRIDE);

/**
 * Desenha todos os blocos complexos do interior da section.
 * Devolve quantos quads emitiu.
 */
export function meshComplex(
  blocks: Uint16Array, light: Uint8Array, tables: BlockTables, out: MeshBuilder,
): number {
  let quads = 0;
  for (let y = 0; y < 16; y++) {
    for (let z = 0; z < 16; z++) {
      for (let x = 0; x < 16; x++) {
        const state = blocks[nbIndex(x, y, z)];
        const id = state & 0x3ff;
        const kind = tables.complex[id];
        if (kind === 0) continue;

        const bits = (state >>> 10) & 0x3f;
        const tex = stageTexOf(tables, id, bits);
        const tint = tables.tint[id];
        // Luz do próprio voxel: ele é vazado, então é ele que está iluminado.
        const lightByte = light[nbIndex(x, y, z)];
        const blockLight = Math.max(lightByte & 0xf, tables.emission[id]);
        const skyLight = (lightByte >>> 4) & 0xf;

        if (kind === CPLX_CROSS) {
          quads += emitCross(
            out, x, y, z, tex, blockLight, skyLight, tint,
            tables.sways[id] === 1 ? FACE_PLANT : FACE_POS_Y,
          );
        } else if (kind === CPLX_TORCH) {
          // A base da tocha de chão encosta no apoio: quando ele é opaco, a
          // tampa de baixo é um quad que ninguém nunca vê.
          const hidden = (bits & 7) > 3
            && tables.occludes[blocks[nbIndex(x, y - 1, z)] & 0x3ff] === 1;
          quads += emitTorch(
            out, x, y, z, bits & 7, tables.texSide[id], tables.texBottom[id],
            tables.texTop[id], blockLight, skyLight, hidden,
          );
        } else if (kind === CPLX_CHEST) {
          quads += emitChest(
            out, x, y, z, (bits & 1) !== 0, chestFacing(bits),
            tables.texTop[id], tables.texSide[id], tables.texBottom[id], tables.texFront[id],
            blockLight, skyLight,
          );
        } else if (kind === CPLX_RAIL) {
          quads += emitRail(out, x, y, z, bits & 0xf, tex, blockLight, skyLight, tint);
        } else if (kind === CPLX_BOXES) {
          const shape = shapeIdOf(tables, id);
          const links = shape === SHAPE_STAIRS
            ? stairCornerAt(blocks, tables, x, y, z, bits)
            : needsConnections(shape) ? connectionsAt(blocks, tables, x, y, z) : 0;
          const count = boxesFor(shape, bits, links, BOXES);
          for (let b = 0; b < count; b++) {
            quads += emitBox(
              blocks, tables, out, x, y, z, b, count, id, tex, blockLight, skyLight, tint,
            );
          }
        } else if (kind === CPLX_DECOR) {
          const shape = shapeIdOf(tables, id);
          const count = boxesFor(shape, bits, 0, BOXES);
          for (let b = 0; b < count; b++) {
            quads += emitBox(
              blocks, tables, out, x, y, z, b, count, id, tex, blockLight, skyLight, tint, false,
            );
          }
          quads += emitFilling(out, tables, x, y, z, shape, id, bits, blockLight, skyLight);
        }
      }
    }
  }
  return quads;
}

/** Formas cuja geometria depende dos vizinhos (doc 04 §2.5). */
function needsConnections(shape: number): boolean {
  return shape === SHAPE_FENCE || shape === SHAPE_PANE;
}

/**
 * Forma de canto da escada, a partir das quatro escadas vizinhas (doc 04 §3).
 *
 * Mesma ideia da conexão de cerca — geometria derivada do vizinho, sem custar
 * bit de save —, mas com regra própria: cerca liga em qualquer coisa sólida,
 * escada só faz canto com outra escada perpendicular e do mesmo lado de cima.
 */
function stairCornerAt(
  blocks: Uint16Array, tables: BlockTables, x: number, y: number, z: number, bits: number,
): number {
  return stairCornerFrom(
    bits,
    stairBitsAt(blocks, tables, x, y, z, 0),
    stairBitsAt(blocks, tables, x, y, z, 1),
    stairBitsAt(blocks, tables, x, y, z, 2),
    stairBitsAt(blocks, tables, x, y, z, 3),
  );
}

/** Bits da escada vizinha em `dir`, ou `NOT_STAIRS` se não houver escada lá. */
function stairBitsAt(
  blocks: Uint16Array, tables: BlockTables, x: number, y: number, z: number, dir: number,
): number {
  const step = FACING_STEP[dir];
  const state = blocks[nbIndex(x + step[0], y, z + step[1])];
  if (shapeIdOf(tables, state & 0x3ff) !== SHAPE_STAIRS) return NOT_STAIRS;
  return (state >>> 10) & 0x3f;
}

/**
 * Máscara de vizinhos a que uma cerca ou grade se liga: bloco opaco, outra
 * cerca/grade, ou portão. É o mínimo para uma cerca parecer uma cerca.
 */
function connectionsAt(
  blocks: Uint16Array, tables: BlockTables, x: number, y: number, z: number,
): number {
  let mask = 0;
  for (let dir = 0; dir < 4; dir++) {
    const step = FACING_STEP[dir];
    const neighbor = blocks[nbIndex(x + step[0], y, z + step[1])] & 0x3ff;
    const shape = shapeIdOf(tables, neighbor);
    const links = tables.occludes[neighbor] === 1
      || shape === SHAPE_FENCE || shape === SHAPE_PANE || shape === SHAPE_FENCE_GATE;
    if (links) mask |= 1 << dir;
  }
  return mask;
}

/**
 * Duas diagonais do bloco, visíveis dos dois lados.
 *
 * A face é +Y só pela sombra (planta recebe o sol de cima); o quad está de pé,
 * e `upright` põe a linha 0 do desenho no alto — sem isso flor, muda, grama
 * alta e plantação nasciam de ponta-cabeça (correção de 2026-09-23).
 */
function emitCross(
  out: MeshBuilder, x: number, y: number, z: number,
  tex: number, blockLight: number, skyLight: number, tint: number, face: number,
): number {
  setCorners(x, y, z, 0, 0, 1, 1);
  out.addPolyQuad(CORNERS, face, tex, blockLight, skyLight, tint, true, true);
  setCorners(x, y, z, 1, 0, 0, 1);
  out.addPolyQuad(CORNERS, face, tex, blockLight, skyLight, tint, true, true);
  return 2;
}

/**
 * Tocha: um poste de 2/16, de pé no chão ou **torto** na parede (M8).
 *
 * Os oito cantos saem de duas seções quadradas — a de baixo e a de cima — e as
 * quatro laterais ligam uma à outra. Quando as duas seções estão desalinhadas,
 * o poste inclina; é assim que a tocha de parede fica presa embaixo e afastada
 * em cima, sem nenhuma matriz de rotação nem um segundo formato de vértice.
 *
 * Seis quads por tocha, contra dois da cruz que ela substituiu. O custo é real
 * e está no orçamento de `tests/perf.test.ts`: tocha é decoração, não terreno.
 */
function emitTorch(
  out: MeshBuilder, x: number, y: number, z: number, mount: number,
  texSide: number, texBottom: number, texTop: number,
  blockLight: number, skyLight: number, hideBottom: boolean,
): number {
  const h = TORCH_HALF;
  const wall = mount <= 3;
  const y0 = y + (wall ? TORCH_WALL_Y0 : 0);
  const y1 = y + (wall ? TORCH_WALL_Y1 : TORCH_FLOOR_TOP);

  let bx = x + 0.5; let bz = z + 0.5;
  let tx = bx; let tz = bz;
  if (wall) {
    const step = FACING_STEP[mount];
    bx += step[0] * TORCH_WALL_BASE;
    bz += step[1] * TORCH_WALL_BASE;
    tx += step[0] * TORCH_WALL_TOP;
    tz += step[1] * TORCH_WALL_TOP;
  }

  // As quatro laterais, cada uma ligando a seção de baixo à de cima.
  torchSide(out, FACE_POS_X, bx + h, bz + h, bx + h, bz - h, tx + h, tz - h, tx + h, tz + h,
    y0, y1, texSide, blockLight, skyLight);
  torchSide(out, FACE_NEG_X, bx - h, bz - h, bx - h, bz + h, tx - h, tz + h, tx - h, tz - h,
    y0, y1, texSide, blockLight, skyLight);
  torchSide(out, FACE_POS_Z, bx - h, bz + h, bx + h, bz + h, tx + h, tz + h, tx - h, tz + h,
    y0, y1, texSide, blockLight, skyLight);
  torchSide(out, FACE_NEG_Z, bx + h, bz - h, bx - h, bz - h, tx - h, tz - h, tx + h, tz - h,
    y0, y1, texSide, blockLight, skyLight);

  // Topo (a brasa) e base: as duas seções quadradas.
  torchCap(out, FACE_POS_Y, tx, tz, y1, h, texTop, blockLight, skyLight);
  if (hideBottom) return 5;
  torchCap(out, FACE_NEG_Y, bx, bz, y0, h, texBottom, blockLight, skyLight);
  return 6;
}

/** Uma lateral do poste: dois cantos embaixo, dois em cima. */
function torchSide(
  out: MeshBuilder, face: number,
  ax: number, az: number, bxp: number, bzp: number,
  cx: number, cz: number, dx: number, dz: number,
  y0: number, y1: number, tex: number, blockLight: number, skyLight: number,
): void {
  CORNERS[0] = ax; CORNERS[1] = y0; CORNERS[2] = az;
  CORNERS[3] = bxp; CORNERS[4] = y0; CORNERS[5] = bzp;
  CORNERS[6] = cx; CORNERS[7] = y1; CORNERS[8] = cz;
  CORNERS[9] = dx; CORNERS[10] = y1; CORNERS[11] = dz;
  out.addPolyQuad(CORNERS, face, tex, blockLight, skyLight, 0, false);
}

/** Tampa quadrada do poste, no topo (`+Y`) ou na base (`−Y`). */
function torchCap(
  out: MeshBuilder, face: number, cx: number, cz: number, y: number, h: number,
  tex: number, blockLight: number, skyLight: number,
): void {
  if (face === FACE_POS_Y) {
    CORNERS[0] = cx - h; CORNERS[1] = y; CORNERS[2] = cz + h;
    CORNERS[3] = cx + h; CORNERS[4] = y; CORNERS[5] = cz + h;
    CORNERS[6] = cx + h; CORNERS[7] = y; CORNERS[8] = cz - h;
    CORNERS[9] = cx - h; CORNERS[10] = y; CORNERS[11] = cz - h;
  } else {
    CORNERS[0] = cx - h; CORNERS[1] = y; CORNERS[2] = cz - h;
    CORNERS[3] = cx + h; CORNERS[4] = y; CORNERS[5] = cz - h;
    CORNERS[6] = cx + h; CORNERS[7] = y; CORNERS[8] = cz + h;
    CORNERS[9] = cx - h; CORNERS[10] = y; CORNERS[11] = cz + h;
  }
  out.addPolyQuad(CORNERS, face, tex, blockLight, skyLight, 0, false);
}

/**
 * Baú (M8): corpo, tranca e uma tampa que gira na dobradiça de trás.
 *
 * Descrito com a tranca em +Z e a dobradiça na aresta de cima do lado −Z, e
 * girado depois para a frente que o estado guarda (`chestFacing`). O ângulo é binário — fechado ou aberto — e não uma
 * animação: cada quadro de animação seria um estado de bloco novo, e estado
 * novo é `setBlock`, que suja a section, remesha e marca o chunk para salvar.
 * Quatro disso por abertura de baú custaria mais que o movimento vale. Abrir e
 * fechar custa **um** remesh de uma section (0,67 ms medidos) cada.
 */
function emitChest(
  out: MeshBuilder, x: number, y: number, z: number, open: boolean, facing: number,
  texTop: number, texSide: number, texBottom: number, texFront: number,
  blockLight: number, skyLight: number,
): number {
  const a = CHEST_MARGIN;
  const b = 1 - CHEST_MARGIN;
  let quads = 0;

  // Corpo e tranca: caixas comuns, iguais abertas ou fechadas.
  quads += chestBox(out, x, y, z, a, 0, a, b, CHEST_BODY_TOP, b, 0,
    facing, texTop, texSide, texBottom, texFront, blockLight, skyLight);
  quads += chestBox(
    out, x, y, z, 7 / 16, CHEST_BODY_TOP - 2 / 16, b, 9 / 16, CHEST_BODY_TOP + 2 / 16,
    b + 1 / 16, 0, facing, texTop, texSide, texBottom, texFront, blockLight, skyLight,
  );
  // Tampa: a mesma caixa, girada em volta da dobradiça quando aberta.
  quads += chestBox(out, x, y, z, a, CHEST_BODY_TOP, a, b, CHEST_TOP, b,
    open ? CHEST_LID_ANGLE : 0, facing, texTop, texSide, texBottom, texFront, blockLight, skyLight);
  return quads;
}

/**
 * Uma caixa do baú, girada por `angle` em volta do eixo X que passa pela
 * dobradiça — a aresta `(y = CHEST_TOP, z = CHEST_MARGIN)`.
 *
 * Com `angle` zero é uma caixa alinhada aos eixos como qualquer outra; o seno e
 * o cosseno saem 0 e 1 e as contas se reduzem à identidade.
 */
function chestBox(
  out: MeshBuilder, x: number, y: number, z: number,
  x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, angle: number,
  facing: number,
  texTop: number, texSide: number, texBottom: number, texFront: number,
  blockLight: number, skyLight: number,
): number {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let face = 0; face < 6; face++) {
    const corner = BOX_FACES[face];
    const tex = face === 2 ? texTop : face === 3 ? texBottom : face === 4 ? texFront : texSide;
    for (let i = 0; i < 4; i++) {
      const lx = corner[i * 3] === 0 ? x0 : x1;
      const ly = corner[i * 3 + 1] === 0 ? y0 : y1;
      const lz = corner[i * 3 + 2] === 0 ? z0 : z1;
      const dy = ly - CHEST_TOP;
      const dz = lz - CHEST_MARGIN;
      const rz = CHEST_MARGIN + dz * cos - dy * sin;
      // Giro em volta do centro do bloco: a peça é descrita com a frente em +Z.
      CORNERS[i * 3] = x + (facing === 0 ? rz : facing === 1 ? 1 - rz : facing === 2 ? lx : 1 - lx);
      CORNERS[i * 3 + 1] = y + CHEST_TOP + dz * sin + dy * cos;
      CORNERS[i * 3 + 2] = z + (facing === 0 ? 1 - lx : facing === 1 ? lx : facing === 2 ? rz : 1 - rz);
    }
    out.addPolyQuad(CORNERS, CHEST_FACES[facing][face], tex, blockLight, skyLight, 0, false);
  }
  return 6;
}

/**
 * Trilho: **um quad só**, deitado ou inclinado (M7).
 *
 * A rampa é a única geometria do jogo que não é caixa alinhada aos eixos, e é
 * por isso que ela tem um caminho próprio aqui em vez de uma forma em
 * `shapes.ts`. Os quatro cantos saem direto, como na cruz da planta.
 *
 * Visível dos dois lados: um trilho é fino, e olhar por baixo de uma ponte não
 * pode mostrar um buraco.
 */
function emitRail(
  out: MeshBuilder, x: number, y: number, z: number, shape: number,
  tex: number, blockLight: number, skyLight: number, tint: number,
): number {
  const slope = railSlopeDir(shape);
  // Alturas dos quatro cantos, na ordem (0,0) (1,0) (1,1) (0,1) em (x,z).
  const base = y + RAIL_LIFT;
  let h00 = base; let h10 = base; let h11 = base; let h01 = base;
  if (slope === 0) { h10 += 1; h11 += 1; }        // sobe para +X
  else if (slope === 1) { h00 += 1; h01 += 1; }   // sobe para −X
  else if (slope === 2) { h01 += 1; h11 += 1; }   // sobe para +Z
  else if (slope === 3) { h00 += 1; h10 += 1; }   // sobe para −Z

  CORNERS[0] = x; CORNERS[1] = h00; CORNERS[2] = z;
  CORNERS[3] = x + 1; CORNERS[4] = h10; CORNERS[5] = z;
  CORNERS[6] = x + 1; CORNERS[7] = h11; CORNERS[8] = z + 1;
  CORNERS[9] = x; CORNERS[10] = h01; CORNERS[11] = z + 1;
  out.addPolyQuad(CORNERS, FACE_POS_Y, tex, blockLight, skyLight, tint, true);
  return 1;
}

/** Quanto o trilho fica acima do chão, para não brigar com a face do bloco. */
const RAIL_LIFT = 1 / 16;

/** Plano vertical do canto `(ax,az)` ao canto `(bx,bz)` do bloco. */
function setCorners(
  x: number, y: number, z: number, ax: number, az: number, bx: number, bz: number,
): void {
  CORNERS[0] = x + ax; CORNERS[1] = y; CORNERS[2] = z + az;
  CORNERS[3] = x + bx; CORNERS[4] = y; CORNERS[5] = z + bz;
  CORNERS[6] = x + bx; CORNERS[7] = y + 1; CORNERS[8] = z + bz;
  CORNERS[9] = x + ax; CORNERS[10] = y + 1; CORNERS[11] = z + az;
}

/**
 * Uma caixa da lista, sem as faces que um vizinho opaco já esconde.
 *
 * A face só é descartada quando a caixa **encosta** naquela borda do bloco: uma
 * escada tem a face de trás colada na parede e a da frente no meio do ar.
 * Numa forma de várias caixas, só a primeira aceita esse descarte — as outras
 * podem estar erguidas do chão (o braço da cerca) e sumiriam por engano.
 */
function emitBox(
  blocks: Uint16Array, tables: BlockTables, out: MeshBuilder,
  x: number, y: number, z: number, boxIndex: number, boxCount: number,
  id: number, tex: number, blockLight: number, skyLight: number, tint: number,
  stagesPaint = true,
): number {
  const o = boxIndex * BOX_STRIDE;
  const x0 = BOXES[o]; const y0 = BOXES[o + 1]; const z0 = BOXES[o + 2];
  const x1 = BOXES[o + 3]; const y1 = BOXES[o + 4]; const z1 = BOXES[o + 5];
  const size = [x1 - x0, y1 - y0, z1 - z0];
  if (size[0] <= 0 || size[1] <= 0 || size[2] <= 0) return 0;

  let quads = 0;
  for (let face = 0; face < 6; face++) {
    if (boxIndex === 0 && boxCount === 1 && touchesEdge(face, x0, y0, z0, x1, y1, z1)) {
      const step = FACE_STEP[face];
      const neighbor = blocks[nbIndex(x + step[0], y + step[1], z + step[2])] & 0x3ff;
      if (tables.occludes[neighbor] === 1) continue;
    }
    const corners = BOX_FACES[face];
    for (let k = 0; k < 4; k++) {
      CORNERS[k * 3] = x + x0 + corners[k * 3] * size[0];
      CORNERS[k * 3 + 1] = y + y0 + corners[k * 3 + 1] * size[1];
      CORNERS[k * 3 + 2] = z + z0 + corners[k * 3 + 2] * size[2];
    }
    const faceTex = stagesPaint ? faceTexOf(tables, id, tex, face)
      : face === 2 ? tables.texTop[id] : face === 3 ? tables.texBottom[id] : tables.texSide[id];
    out.addPolyQuad(CORNERS, face, faceTex, blockLight, skyLight, tint, false);
    quads++;
  }
  return quads;
}

/**
 * Camada de textura de uma face da caixa.
 *
 * **Correção.** Até aqui toda face de toda caixa usava a textura de *lado*, e
 * por isso o topo de uma laje, de uma escada ou de uma cama saía com o desenho
 * da lateral. Quem tem textura por estado (o pó de redstone, cujo brilho é o
 * estado) continua com a mesma em todas as faces: lá o estado é que manda, não
 * a face.
 */
function faceTexOf(tables: BlockTables, id: number, tex: number, face: number): number {
  if (tables.hasStages[id] === 1) return tex;
  if (face === 2) return tables.texTop[id];
  if (face === 3) return tables.texBottom[id];
  return tables.texSide[id];
}

/**
 * O recheio de `CPLX_DECOR` (M26): a chama da fogueira acesa, a planta do vaso
 * e a água do caldeirão. As medidas vêm de `cozyshape.ts`, que é onde as
 * caixas em volta estão.
 */
function emitFilling(
  out: MeshBuilder, tables: BlockTables, x: number, y: number, z: number,
  shape: number, id: number, bits: number, blockLight: number, skyLight: number,
): number {
  if (shape === SHAPE_CAMPFIRE) {
    // A apagada não tem textura por estado: é a falta da chama.
    if (tables.hasStages[id] === 0) return 0;
    return emitInsetCross(out, x, y, z, CAMPFIRE_FLAME_INSET, CAMPFIRE_FLAME_Y, 1,
      stageTexOf(tables, id, 0), blockLight, skyLight);
  }
  if (shape === SHAPE_FLOWER_POT) {
    const plant = bits & 15;
    if (plant === 0) return 0;
    // Planta quadrada: tão alta quanto larga, saindo da terra do vaso.
    const top = POT_PLANT_Y + 1 - 2 * POT_PLANT_INSET;
    return emitInsetCross(out, x, y, z, POT_PLANT_INSET, POT_PLANT_Y, top,
      stageTexOf(tables, id, plant), blockLight, skyLight);
  }
  if (shape === SHAPE_CAULDRON) {
    const level = cauldronLevel(bits);
    if (level === 0) return 0;
    const wy = y + CAULDRON_WATER_Y[level];
    const a = CAULDRON_INNER;
    const b = 1 - CAULDRON_INNER;
    CORNERS[0] = x + a; CORNERS[1] = wy; CORNERS[2] = z + b;
    CORNERS[3] = x + b; CORNERS[4] = wy; CORNERS[5] = z + b;
    CORNERS[6] = x + b; CORNERS[7] = wy; CORNERS[8] = z + a;
    CORNERS[9] = x + a; CORNERS[10] = wy; CORNERS[11] = z + a;
    // A água leva o tint de bioma, como a do rio ao lado.
    out.addPolyQuad(CORNERS, FACE_POS_Y, tables.texTop[WATER], blockLight, skyLight,
      tables.tint[WATER], false);
    return 1;
  }
  return 0;
}

/** Cruz menor que o bloco: recua `inset` das bordas e vai de `y0` a `y1`. */
function emitInsetCross(
  out: MeshBuilder, x: number, y: number, z: number, inset: number, y0: number, y1: number,
  tex: number, blockLight: number, skyLight: number,
): number {
  const a = inset;
  const b = 1 - inset;
  for (let diagonal = 0; diagonal < 2; diagonal++) {
    const az = diagonal === 0 ? a : b;
    const bz = diagonal === 0 ? b : a;
    CORNERS[0] = x + a; CORNERS[1] = y + y0; CORNERS[2] = z + az;
    CORNERS[3] = x + b; CORNERS[4] = y + y0; CORNERS[5] = z + bz;
    CORNERS[6] = x + b; CORNERS[7] = y + y1; CORNERS[8] = z + bz;
    CORNERS[9] = x + a; CORNERS[10] = y + y1; CORNERS[11] = z + az;
    out.addPolyQuad(CORNERS, FACE_POS_Y, tex, blockLight, skyLight, 0, true, true);
  }
  return 2;
}

/** true se a face da caixa coincide com a borda do bloco naquele eixo. */
function touchesEdge(
  face: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
): boolean {
  if (face === 0) return x1 >= 1;
  if (face === 1) return x0 <= 0;
  if (face === 2) return y1 >= 1;
  if (face === 3) return y0 <= 0;
  if (face === 4) return z1 >= 1;
  return z0 <= 0;
}
