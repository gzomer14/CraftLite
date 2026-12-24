/**
 * Shaders de terreno. Ficam como template strings para não custar um fetch
 * extra no boot (doc 01 §2).
 *
 * Duas variantes: WebGL2 (GLSL ES 3.00, atributos inteiros descompactados com
 * bit ops) e WebGL1 (GLSL ES 1.00, atributos em float). Sem branch dinâmico no
 * fragment — as variantes saem por `#define` na compilação (doc 01 §5.5).
 */

import { TINT_COUNT, TINT_DYE_BASE } from '../../data/tints';
import { COLORMAP_KINDS, COLORMAP_SIZE } from '../biometint';
import { ATLAS_TEXEL_300 } from './atlaspages';

/**
 * Tabela de tints indexada pelo campo `tint` do vértice (M13: uniform, montada
 * de `data/tints.ts`). Era uma constante de quatro cores; um uniform serve os
 * dois GLSL — o 1.00 não tem array constante — e cresce com os corantes.
 */
const TINT_TABLE = `
uniform vec3 uTints[${TINT_COUNT}];`;

/** Curva de luz do original: pow(0.8, 15 - light), com piso ambiente. */
const LIGHT_FN = `
float lightCurve(float level) {
  return pow(0.8, 15.0 - level);
}`;

/**
 * Gira e espelha o ladrilho por bloco (revisão de 2026-12-24): a mesma grama
 * repetida em fileira desenhava faixas num campo aberto. Oito orientações
 * sorteadas pela posição do bloco na section; conta inteira em `highp`, que o
 * GLSL 3.00 garante no fragment. Só no T1 e no T2 (`GRASS_TURN`): são umas dez
 * instruções por pixel opaco, e no T0 a grama fica como era. No WebGL1 também.
 */
const TURN_FN = `
vec2 turnTile(vec2 uv) {
  highp ivec2 cell = ivec2(floor(uv)) & 15;
  highp int h = cell.x * 374 + cell.y * 668 + 91;
  h = (h ^ (h >> 5)) * 1274;
  h = h ^ (h >> 9);
  vec2 f = fract(uv);
  f = mix(f, 1.0 - f, vec2(h & 1, (h >> 1) & 1));
  return mix(f, f.yx, float((h >> 2) & 1));
}`;

/**
 * Folha, planta e água em movimento (M31, revisão de 2026-12-24). Só no vertex,
 * só no T1 e no T2 em WebGL2 (`WAVE`): no T0 o código nem é compilado. Custa
 * dois senos por vértice de folha ou planta, e nada por pixel.
 *
 * `uWave` = (deriva x, deriva z, tempo, amplitude). As frequências são múltiplos
 * de 0,1 e o tempo dá a volta em 20π (`terrain.ts`), então ela não aparece.
 */
const WAVE_VS = `
#ifdef WAVE
uniform vec4 uWave;

vec3 waveOffset(vec3 at, uint face, uint tint, float v) {
  // Planta: o pé fica e a ponta vai. Folhagem: o bloco inteiro, pela posição.
  float weight = face == 6u ? 1.0 - v : tint == 2u ? 0.6 : 0.0;
  if (weight == 0.0) return vec3(0.0);
  float a = uWave.z * 1.7 + at.x * 0.7 + at.z * 0.4 + at.y * 0.5;
  float b = uWave.z * 1.3 + at.z * 0.8 - at.x * 0.3;
  return vec3(sin(a), 0.0, sin(b)) * uWave.w * weight;
}
#endif`;

export const TERRAIN_VS_300 = `#version 300 es
precision highp float;

layout(location = 0) in uvec2 aPacked;

uniform mat4 uViewProj;
uniform vec3 uChunkOrigin;
uniform float uDayFactor;      // 0 = noite, 1 = dia
uniform float uMinSkyLight;    // luz ambiente mínima (não deixa a noite ficar preta)
#ifdef BIOME_TINT
// M14: tint por bioma (\`render/biometint.ts\`). Clima da coluna numa textura
// toroidal, e a cor numa tabela clima → cor, uma faixa por tipo de tint.
uniform sampler2D uClimate;
uniform sampler2D uColormap;
uniform float uClimateInv;     // 1 / lado da textura de clima
uniform float uBiomeTint;      // 0 no Nether: volta à tabela fixa
#endif

out vec3 vUv;                  // xy = uv em tiles, z = camada do array
out float vLight;
out vec3 vTint;
out float vDye;
out float vFogDepth;

${TINT_TABLE}
${LIGHT_FN}
${WAVE_VS}

const float AO_LEVELS[4] = float[4](0.55, 0.70, 0.85, 1.0);
// Luz direcional falsa por face — dá volume sem custar nada.
// A sétima é a planta em cruz, que não olha para lado nenhum (FACE_PLANT).
const float FACE_SHADE[7] = float[7](0.80, 0.80, 1.00, 0.55, 0.90, 0.90, 1.00);

void main() {
  uint w0 = aPacked.x;
  uint w1 = aPacked.y;

  // Posição em dezesseis avos de bloco dentro da section (0..256).
  vec3 local = vec3(
    float(w0 & 511u),
    float((w0 >> 9) & 511u),
    float((w0 >> 18) & 511u)
  ) * 0.0625;

  uint face  = (w0 >> 27) & 7u;

  // Camada em 9 bits (M25): os 8 baixos na palavra 1, o alto no topo da 0.
  float layer = float((w1 & 255u) | (((w0 >> 31) & 1u) << 8));
  float bl    = float((w1 >> 8) & 15u);
  float sl    = float((w1 >> 12) & 15u);
  uint ao     = (w1 >> 16) & 3u;
  uint tint   = ((w1 >> 18) & 15u) | (((w0 >> 30) & 1u) << 4);
  float u    = float((w1 >> 22) & 31u);
  float v    = float((w1 >> 27) & 31u);

  vec4 world = vec4(uChunkOrigin + local, 1.0);
#ifdef WAVE
  world.xyz += waveOffset(world.xyz, face, tint, v);
#endif
  gl_Position = uViewProj * world;

  vUv = vec3(u, v, layer);
#ifdef WAVE
  // Água: o desenho deriva por cima e escorre pelos lados (19 ladrilhos por
  // volta do tempo, para fechar inteiro).
  if (tint == 3u) vUv.xy += face == 2u ? uWave.xy : vec2(0.0, -fract(uWave.z * 0.302394));
#endif
#ifdef GRASS_TURN
  // Topo da grama: UV presa ao mundo, para o giro por bloco não mudar quando
  // o greedy refaz os quads. Ver TURN_FN.
  bool grassTop = tint == 1u && face == 2u;
  if (grassTop) vUv.xy = local.xz;
#endif

  float light = max(bl, sl * uDayFactor);
  vLight = max(lightCurve(light), uMinSkyLight) * AO_LEVELS[ao] * FACE_SHADE[face];
  vec3 tintColor = uTints[tint];
#ifdef BIOME_TINT
  // Grama, folha e água (1..3). O canto do bloco cai entre quatro texels, e a
  // filtragem linear faz a média das quatro colunas — o blend do doc 03 §4.3.
  if (tint >= 1u && tint <= 3u && uBiomeTint > 0.5) {
    vec2 climate = textureLod(uClimate, world.xz * uClimateInv, 0.0).rg;
    float row = float(tint - 1u) * ${COLORMAP_SIZE}.0 + clamp(climate.y * ${COLORMAP_SIZE}.0, 0.5, ${COLORMAP_SIZE - 0.5});
    tintColor = textureLod(uColormap, vec2(climate.x, row / ${COLORMAP_SIZE * COLORMAP_KINDS}.0), 0.0).rgb;
  }
#endif
  vTint = tintColor;
  vDye = tint >= ${TINT_DYE_BASE}u ? 1.0 : 0.0;
  // Bloco de grama: por baixo é terra sem tint, e de lado só a franja é tingida.
  if (tint == 1u && face != 2u && face != 6u) {
    vDye = 2.0;
    if (face == 3u) vTint = vec3(1.0);
  }
#ifdef GRASS_TURN
  if (grassTop) vDye = -1.0;
#endif
  vFogDepth = gl_Position.w;
}
`;

export const TERRAIN_FS_300 = `#version 300 es
precision mediump float;
precision mediump sampler2DArray;

in vec3 vUv;
in float vLight;
in vec3 vTint;
in float vDye;
in float vFogDepth;

uniform sampler2DArray uAtlas;
${ATLAS_TEXEL_300}
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uMediumTint;     // M14: tom de dentro da água ou da lava; branco no ar

out vec4 fragColor;

#ifdef GRASS_TURN
${TURN_FN}
#endif

void main() {
#ifdef GRASS_TURN
  // \`vDye\` negativo é o topo da grama; o programa opaco não usa corante.
  vec2 st = mix(fract(vUv.xy), turnTile(vUv.xy), step(vDye, -0.5));
#else
  vec2 st = fract(vUv.xy);
#endif
  vec4 texel = atlasTexel(st, vUv.z, vUv.xy);
#ifdef ALPHA_TEST
  if (texel.a < 0.5) discard;
  // Corante só tinge pixel de alfa cheio: madeira e travesseiro da cama são
  // marcados com 0,75 no desenho (\`data/textures.ts\`, M13).
  vec3 tint = mix(vTint, vec3(1.0), vDye * step(texel.a, 0.9));
#else
  // Lateral da grama (\`vDye\` 2): alfa 0,75 é franja, 1 é terra. Rampa, e não
  // degrau, porque nos mips os dois se misturam.
  vec3 tint = mix(vTint, vec3(1.0), step(1.5, vDye) * clamp(texel.a * 4.0 - 3.0, 0.0, 1.0));
#endif
  vec3 color = texel.rgb * vLight * tint * uMediumTint;

  float f = vFogDepth * uFogDensity;
  float fog = 1.0 - exp(-f * f);
  color = mix(color, uFogColor, clamp(fog, 0.0, 1.0));

  fragColor = vec4(color, texel.a);
}
`;

// ---------------------------------------------------------------------------
// Fallback WebGL1: mesmos cálculos, atributos em float.
// ---------------------------------------------------------------------------

// No GLSL ES 1.00 o default de float é highp no vertex e mediump no fragment.
// Uniforms e varyings compartilhados precisam de qualificador explícito nos dois
// shaders, senão o link falha com "precisions differ".
export const TERRAIN_VS_100 = `
precision highp float;

attribute vec4 aPosFace;   // xyz = posição local em blocos, w = face
attribute vec4 aUvLight;   // xy = uv em tiles, z = camada, w = luz empacotada

uniform mat4 uViewProj;
uniform vec3 uChunkOrigin;
uniform float uDayFactor;
uniform float uMinSkyLight;
uniform highp vec2 uAtlasTiles;  // x = tiles por linha, y = 1/tilesPorLinha
#ifdef BIOME_TINT
// M19: o tint por bioma no WebGL1, como no WebGL2 — o clima vem em
// LUMINANCE_ALPHA (\`.ra\`), e a leitura no vertex é \`texture2DLod\`.
uniform sampler2D uClimate;
uniform sampler2D uColormap;
uniform highp float uClimateInv;
uniform float uBiomeTint;
#endif

varying highp vec2 vUv;
varying highp vec2 vTileOrigin;
varying mediump float vLight;
varying mediump vec3 vTint;
varying mediump float vDye;
varying highp float vFogDepth;

${TINT_TABLE}
${LIGHT_FN}

void main() {
  vec4 world = vec4(uChunkOrigin + aPosFace.xyz, 1.0);
  gl_Position = uViewProj * world;

  // "packed" e palavra reservada no GLSL ES 1.00, dai o nome "bits".
  float bits = aUvLight.w;
  float bl = mod(bits, 16.0);
  float sl = mod(floor(bits / 16.0), 16.0);
  float ao = mod(floor(bits / 256.0), 4.0);
  float tint = mod(floor(bits / 1024.0), 64.0);
  vec3 tintColor = uTints[int(tint)];
#ifdef BIOME_TINT
  if (tint > 0.5 && tint < 3.5 && uBiomeTint > 0.5) {
    vec2 climate = texture2DLod(uClimate, world.xz * uClimateInv, 0.0).ra;
    float row = (tint - 1.0) * ${COLORMAP_SIZE}.0 + clamp(climate.y * ${COLORMAP_SIZE}.0, 0.5, ${COLORMAP_SIZE - 0.5});
    tintColor = texture2DLod(uColormap, vec2(climate.x, row / ${COLORMAP_SIZE * COLORMAP_KINDS}.0), 0.0).rgb;
  }
#endif
  vDye = tint > ${TINT_DYE_BASE}.0 - 0.5 ? 1.0 : 0.0;

  float aoMul = 0.55 + ao * 0.15;
  float face = aPosFace.w;
  float shade = 0.9;
  if (face < 1.5)      shade = 0.80;
  else if (face < 2.5) shade = 1.00;
  else if (face < 3.5) shade = 0.55;
  else if (face > 5.5) shade = 1.00;

  float light = max(bl, sl * uDayFactor);
  vLight = max(lightCurve(light), uMinSkyLight) * aoMul * shade;
  vTint = tintColor;
  // Bloco de grama: por baixo é terra sem tint, e de lado só a franja é tingida.
  if (tint > 0.5 && tint < 1.5 && (face < 1.5 || (face > 2.5 && face < 5.5))) {
    vDye = 2.0;
    if (face > 2.5 && face < 3.5) vTint = vec3(1.0);
  }

  // Sem texture array: converte a camada em offset dentro do atlas 2D.
  float layer = aUvLight.z;
  vTileOrigin = vec2(mod(layer, uAtlasTiles.x), floor(layer * uAtlasTiles.y));
  vUv = aUvLight.xy;
  vFogDepth = gl_Position.w;
}
`;

export const TERRAIN_FS_100 = `
precision mediump float;

varying highp vec2 vUv;
varying highp vec2 vTileOrigin;
varying mediump float vLight;
varying mediump vec3 vTint;
varying mediump float vDye;
varying highp float vFogDepth;

uniform sampler2D uAtlas;
uniform highp vec2 uAtlasTiles;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uMediumTint;

void main() {
  // Repete o tile dentro da célula do atlas, com margem contra bleeding.
  highp vec2 inTile = fract(vUv);
  highp vec2 uv = (vTileOrigin + clamp(inTile, 0.002, 0.998)) * uAtlasTiles.y;
  vec4 texel = texture2D(uAtlas, uv);
#ifdef ALPHA_TEST
  if (texel.a < 0.5) discard;
  // Corante só tinge pixel de alfa cheio: madeira e travesseiro da cama são
  // marcados com 0,75 no desenho (\`data/textures.ts\`, M13).
  vec3 tint = mix(vTint, vec3(1.0), vDye * step(texel.a, 0.9));
#else
  // Lateral da grama (\`vDye\` 2): alfa 0,75 é franja, 1 é terra. Rampa, e não
  // degrau, porque nos mips os dois se misturam.
  vec3 tint = mix(vTint, vec3(1.0), step(1.5, vDye) * clamp(texel.a * 4.0 - 3.0, 0.0, 1.0));
#endif
  vec3 color = texel.rgb * vLight * tint * uMediumTint;

  float f = vFogDepth * uFogDensity;
  float fog = 1.0 - exp(-f * f);
  color = mix(color, uFogColor, clamp(fog, 0.0, 1.0));

  gl_FragColor = vec4(color, texel.a);
}
`;

/** Insere `#define`s logo depois da diretiva `#version`, se houver. */
export function withDefines(source: string, defines: readonly string[]): string {
  if (defines.length === 0) return source;
  const block = defines.map((d) => `#define ${d}`).join('\n');
  if (source.startsWith('#version')) {
    const nl = source.indexOf('\n');
    return `${source.slice(0, nl + 1)}${block}\n${source.slice(nl + 1)}`;
  }
  return `${block}\n${source}`;
}
