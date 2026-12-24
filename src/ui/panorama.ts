/**
 * O panorama do título (doc 08 §3.1): uma paisagem de blocos ao fundo.
 *
 * O doc pede o mundo girando atrás do menu, e isso exigiria manter o renderer
 * vivo antes de existir mundo. Até a revisão de 2026-12-24 o fundo era um
 * degradê com três faixas. Agora é **uma imagem**, calculada uma vez por
 * lançamento de raio na CPU, com as texturas do próprio atlas: não toca no GL,
 * não sobe chunk e não custa nada depois de pronta. O passeio lento é um
 * `transform` do CSS, e no T0 a imagem fica parada, como o doc pede.
 *
 * O trabalho sai em fatias de poucos milissegundos por quadro, para o menu
 * responder ao toque desde o primeiro instante, e para quando o título fecha.
 */

import { Noise } from '../core/noise';
import { hash2 } from '../core/rng';

/** Lado e altura da maquete, em blocos. */
export const SIDE = 128;
export const HEIGHT = 48;
const WATER_Y = 12;
const FAR = 150;
/** Quanto de cada quadro o desenho pode tomar. */
const SLICE_MS = 6;

const AIR = 0;
const GRASS = 1;
const DIRT = 2;
const STONE = 3;
const SAND = 4;
const WATER = 5;
const LOG = 6;
const LEAVES = 7;

/** Pixels RGBA 16×16 de uma textura do atlas; `null` se ela não existe. */
export type TextureSource = (name: string) => Uint8ClampedArray | null;

const NAMES = [
  'grass_top', 'dirt', 'stone', 'sand', 'oak_log_side', 'oak_leaves', 'grass_side', 'water',
];
const TOP = 0, SOIL = 1, ROCK = 2, BEACH = 3, BARK = 4, LEAF = 5, FRINGE = 6, WAVE = 7;

const GRASS_TINT = [0.57, 0.74, 0.35] as const;
const LEAF_TINT = [0.44, 0.65, 0.2] as const;
/** Direção do sol, já normalizada: alto, à esquerda de quem olha. */
const SUN = [-0.55, 0.62, -0.56] as const;

/** A maquete: morros, um lago e árvores, sempre iguais. */
export function buildScene(seed = 7): Uint8Array {
  const grid = new Uint8Array(SIDE * SIDE * HEIGHT);
  const noise = new Noise(seed, 1);
  const heights = new Uint8Array(SIDE * SIDE);
  for (let z = 0; z < SIDE; z++) {
    for (let x = 0; x < SIDE; x++) {
      // Vale no meio, morro crescendo para os lados e para o fundo.
      const side = Math.abs(x - SIDE / 2) / (SIDE / 2);
      const back = z / SIDE;
      const h = 9 + side * 11 + back * back * 13
        + noise.fbm2(x, z, 3, 0.028) * (9 + back * 14);
      const top = Math.max(3, Math.min(HEIGHT - 10, Math.round(h)));
      heights[z * SIDE + x] = top;
      for (let y = 0; y <= Math.max(top, WATER_Y); y++) {
        let block = STONE;
        if (y > top) block = WATER;
        else if (top <= WATER_Y + 1) block = SAND;
        else if (top > 33) block = STONE;
        else if (y === top) block = GRASS;
        else if (y > top - 3) block = DIRT;
        grid[(y * SIDE + z) * SIDE + x] = block;
      }
    }
  }
  for (let z = 4; z < SIDE - 4; z += 5) {
    for (let x = 4; x < SIDE - 4; x += 5) {
      const h = hash2(seed, x, z, 77);
      if ((h & 255) > 105) continue;
      const tx = x + ((h >>> 8) % 4), tz = z + ((h >>> 12) % 4);
      const ground = heights[tz * SIDE + tx];
      if (grid[(ground * SIDE + tz) * SIDE + tx] !== GRASS || tz < 22) continue;
      plantTree(grid, tx, ground, tz, 4 + ((h >>> 16) % 3));
    }
  }
  return grid;
}

function plantTree(grid: Uint8Array, x: number, ground: number, z: number, trunk: number): void {
  const top = ground + trunk;
  for (let y = top - 2; y <= top + 1; y++) {
    const r = y >= top ? 1 : 2;
    for (let oz = -r; oz <= r; oz++) {
      for (let ox = -r; ox <= r; ox++) {
        if (y !== top - 1 && Math.abs(ox) === r && Math.abs(oz) === r) continue;
        const i = (y * SIDE + z + oz) * SIDE + x + ox;
        if (y < HEIGHT && grid[i] === AIR) grid[i] = LEAVES;
      }
    }
  }
  for (let y = ground + 1; y < top; y++) grid[(y * SIDE + z) * SIDE + x] = LOG;
}

/** Desenha a maquete linha a linha num buffer RGBA. */
export class PanoramaPainter {
  readonly pixels: Uint8ClampedArray;
  /** Próxima linha a desenhar; `height` quando acabou. */
  row = 0;
  private readonly grid = buildScene();
  private readonly tex: (Uint8ClampedArray | null)[];
  private readonly rgb = new Float32Array(3);

  constructor(readonly width: number, readonly height: number, source: TextureSource) {
    this.pixels = new Uint8ClampedArray(width * height * 4);
    this.tex = NAMES.map((name) => source(`block/${name}`));
  }

  get done(): boolean {
    return this.row >= this.height;
  }

  paintRow(): void {
    const { width, height, row, rgb } = this;
    const aspect = width / height;
    // A linha é a mesma em toda a largura; o olhar desce um pouco.
    const v = (0.5 - (row + 0.5) / height) * 1.05 - 0.13;
    for (let x = 0; x < width; x++) {
      const u = ((x + 0.5) / width - 0.5) * 1.05 * aspect;
      const inv = 1 / Math.sqrt(u * u + v * v + 1);
      this.trace(u * inv, v * inv, inv);
      const o = (row * width + x) << 2;
      this.pixels[o] = rgb[0] * 255;
      this.pixels[o + 1] = rgb[1] * 255;
      this.pixels[o + 2] = rgb[2] * 255;
      this.pixels[o + 3] = 255;
    }
    this.row = row + 1;
  }

  /** Um raio do olho: a cor sai em `rgb`. */
  private trace(dx: number, dy: number, dz: number): void {
    const { grid, rgb } = this;
    const ex = SIDE / 2 + 0.5, ey = 25.5, ez = 1.5;
    let x = Math.floor(ex), y = Math.floor(ey), z = Math.floor(ez);
    const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1, sz = dz < 0 ? -1 : 1;
    const ix = Math.abs(1 / (dx || 1e-9)), iy = Math.abs(1 / (dy || 1e-9)), iz = Math.abs(1 / (dz || 1e-9));
    let tx = (dx < 0 ? ex - x : x + 1 - ex) * ix;
    let ty = (dy < 0 ? ey - y : y + 1 - ey) * iy;
    let tz = (dz < 0 ? ez - z : z + 1 - ez) * iz;
    for (;;) {
      let t: number;
      let axis: number;
      if (tx < ty && tx < tz) { t = tx; tx += ix; x += sx; axis = 0; }
      else if (ty < tz) { t = ty; ty += iy; y += sy; axis = 1; }
      else { t = tz; tz += iz; z += sz; axis = 2; }
      if (t > FAR || x < 0 || z < 0 || x >= SIDE || z >= SIDE || y < 0 || (y >= HEIGHT && dy >= 0)) break;
      if (y >= HEIGHT) continue;
      const block = grid[(y * SIDE + z) * SIDE + x];
      if (block === AIR) continue;
      const px = ex + dx * t, py = ey + dy * t, pz = ez + dz * t;
      if (!this.texel(block, axis, px, py, pz)) continue;

      let light = axis === 1 ? 1 : axis === 0 ? 0.74 : 0.86;
      // Um passo para fora da face, senão o bloco faz sombra em si mesmo.
      const nx = axis === 0 ? -sx * 0.02 : 0;
      const ny = axis === 1 ? -sy * 0.02 : 0;
      const nz = axis === 2 ? -sz * 0.02 : 0;
      if (this.shaded(px + nx, py + ny, pz + nz)) light *= 0.62;
      for (let c = 0; c < 3; c++) rgb[c] *= light;
      if (block === WATER) {
        rgb[0] = rgb[0] * 0.7 + 0.18; rgb[1] = rgb[1] * 0.7 + 0.24; rgb[2] = rgb[2] * 0.7 + 0.28;
      }
      const f = t / 105;
      const fog = 1 - Math.exp(-f * f);
      rgb[0] += (0.74 - rgb[0]) * fog;
      rgb[1] += (0.86 - rgb[1]) * fog;
      rgb[2] += (0.98 - rgb[2]) * fog;
      return;
    }
    this.sky(dx, dy, dz);
  }

  /** Cor da textura no ponto; `false` quando o texel é furado (folha). */
  private texel(block: number, axis: number, px: number, py: number, pz: number): boolean {
    const u = Math.floor((axis === 0 ? pz : px) * 16) & 15;
    const v = Math.floor((axis === 1 ? pz : -py) * 16) & 15;
    const o = ((v << 4) | u) << 2;
    let slot = block === DIRT ? SOIL : block === STONE ? ROCK : block === SAND ? BEACH
      : block === WATER ? WAVE : block === LOG ? BARK : block === LEAVES ? LEAF : TOP;
    let tint: readonly number[] | null = block === LEAVES ? LEAF_TINT : null;
    if (block === GRASS) {
      const fringe = this.tex[FRINGE];
      const onSide = axis !== 1;
      if (!onSide || (fringe !== null && fringe[o + 3] < 250)) tint = GRASS_TINT;
      slot = onSide ? FRINGE : TOP;
    } else if (block === WATER) {
      tint = WATER_TINT;
    }
    const tex = this.tex[slot];
    if (tex === null) {
      this.rgb.fill(0.6);
    } else {
      if (block === LEAVES && tex[o + 3] < 128) return false;
      this.rgb[0] = tex[o] / 255; this.rgb[1] = tex[o + 1] / 255; this.rgb[2] = tex[o + 2] / 255;
    }
    if (tint !== null) for (let c = 0; c < 3; c++) this.rgb[c] *= tint[c];
    return true;
  }

  /** O ponto está na sombra? Marcha curta em direção ao sol. */
  private shaded(px: number, py: number, pz: number): boolean {
    for (let t = 0.4; t < 26; t += 0.5) {
      const x = Math.floor(px + SUN[0] * t);
      const y = Math.floor(py + SUN[1] * t);
      const z = Math.floor(pz + SUN[2] * t);
      if (y >= HEIGHT || x < 0 || z < 0 || x >= SIDE || z >= SIDE) return false;
      const block = this.grid[(y * SIDE + z) * SIDE + x];
      if (block !== AIR && block !== WATER) return true;
    }
    return false;
  }

  /** Céu em degradê, com nuvens quadradas num plano alto. */
  private sky(dx: number, dy: number, dz: number): void {
    const { rgb } = this;
    const k = Math.min(1, Math.max(0, dy) * 2.1);
    rgb[0] = 0.74 - 0.48 * k;
    rgb[1] = 0.86 - 0.34 * k;
    rgb[2] = 0.98 - 0.08 * k;
    if (dy < 0.03) return;
    const t = 46 / dy;
    const cx = Math.floor((dx * t) / 14), cz = Math.floor((dz * t) / 14);
    if (t < 620 && (hash2(5, cx >> 1, cz, 19) & 255) < 62) {
      const a = 0.72 * (1 - t / 620);
      for (let c = 0; c < 3; c++) rgb[c] += (1 - rgb[c]) * a;
    }
  }
}

const WATER_TINT = [0.27, 0.5, 0.88] as const;

/** Liga o desenho a um `<canvas>`, em fatias por quadro. */
export class Panorama {
  readonly canvas = document.createElement('canvas');
  private painter: PanoramaPainter | null = null;
  private frame = 0;
  private finished = false;

  constructor(private readonly source: TextureSource, private readonly still: boolean) {
    this.canvas.className = still ? 'panorama' : 'panorama moving';
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  start(): void {
    if (this.finished || this.frame !== 0) return;
    this.frame = requestAnimationFrame(this.slice);
  }

  /** Para o trabalho; o que já saiu fica para a volta ao título. */
  stop(): void {
    if (this.frame !== 0) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private readonly slice = (): void => {
    this.frame = 0;
    if (this.painter === null) {
      const w = this.still ? 384 : 576;
      this.canvas.width = w;
      this.canvas.height = w / 2;
      this.painter = new PanoramaPainter(w, w / 2, this.source);
    }
    const painter = this.painter;
    const until = performance.now() + SLICE_MS;
    while (!painter.done && performance.now() < until) painter.paintRow();
    if (!painter.done) {
      this.frame = requestAnimationFrame(this.slice);
      return;
    }
    const ctx = this.canvas.getContext('2d');
    if (ctx !== null) {
      const image = ctx.createImageData(painter.width, painter.height);
      image.data.set(painter.pixels);
      ctx.putImageData(image, 0, 0);
      this.canvas.classList.add('ready');
    }
    this.finished = true;
    this.painter = null;
  };
}
