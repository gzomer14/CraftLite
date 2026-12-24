/**
 * Pose do item na mão (doc 01 §191).
 *
 * A primeira versão usava coordenadas fixas e desenhava a mão **fora do
 * frustum**: ela simplesmente não aparecia, e nada no código acusava — o draw
 * call acontecia, os vértices iam para a GPU e o resultado caía fora da tela.
 * É o tipo de erro que só um teste de geometria pega, porque não há exceção,
 * não há log e não há teste de render neste projeto.
 */
import { describe, expect, it } from 'vitest';
import {
  createPose, handPose, HandAnimation, HAND_FOV, SWING_TICKS, type HandHold, type HandPose,
} from '../src/render/handpose';
import { GRIPS, ITEM_ART, SHAPES } from '../src/data/itemart';

const pose = createPose;

/** Meia-altura e meia-largura visíveis na distância da mão. */
function halfExtents(p: HandPose, aspect: number): { w: number; h: number } {
  const h = Math.tan(HAND_FOV / 2) * Math.abs(p.z);
  return { w: h * aspect, h };
}

/** Do celular em retrato ao monitor ultrawide. */
const ASPECTS = [0.46, 0.75, 1, 1.78, 2.2, 3.2];

describe('a mão fica dentro da tela', () => {
  it('o centro cai no frustum em qualquer aspecto e em qualquer ponto do golpe', () => {
    for (const aspect of ASPECTS) {
      for (let step = 0; step <= 10; step++) {
        const p = handPose(step / 10, 0, aspect, pose());
        const { w, h } = halfExtents(p, aspect);
        expect(Math.abs(p.x), `x fora em aspect ${aspect}, swing ${step / 10}`).toBeLessThan(w);
        expect(Math.abs(p.y), `y fora em aspect ${aspect}, swing ${step / 10}`).toBeLessThan(h);
      }
    }
  });

  it('fica no canto inferior direito, não no meio da tela', () => {
    for (const aspect of ASPECTS) {
      const p = handPose(0, 0, aspect, pose());
      const { w, h } = halfExtents(p, aspect);
      expect(p.x / w).toBeGreaterThan(0.4);   // direita
      expect(p.y / h).toBeLessThan(-0.4);     // baixo
    }
  });

  it('a mão acompanha a tela: mais largo, mais para a direita', () => {
    const estreito = handPose(0, 0, 1, pose()).x;
    const largo = handPose(0, 0, 2.2, pose()).x;
    expect(largo).toBeGreaterThan(estreito);
  });

  it('a escala nunca é zero nem negativa', () => {
    for (const aspect of ASPECTS) {
      expect(handPose(0.5, 0, aspect, pose()).scale).toBeGreaterThan(0);
    }
  });
});

describe('balanço', () => {
  it('começa e termina na mesma pose', () => {
    const inicio = handPose(0, 0, 1.78, pose());
    const fim = handPose(1, 0, 1.78, pose());
    expect(fim.x).toBeCloseTo(inicio.x, 6);
    expect(fim.y).toBeCloseTo(inicio.y, 6);
    expect(fim.pitch).toBeCloseTo(inicio.pitch, 6);
  });

  it('no meio do golpe a mão desce e gira', () => {
    const descanso = handPose(0, 0, 1.78, pose());
    const meio = handPose(0.5, 0, 1.78, pose());
    expect(meio.y).toBeLessThan(descanso.y);
    expect(meio.pitch).toBeGreaterThan(descanso.pitch);
  });
});

describe('passo', () => {
  it('andar move a mão, parar não', () => {
    const a = handPose(0, 0, 1.78, pose());
    const b = handPose(0, Math.PI / 2, 1.78, pose());
    expect(a.x === b.x && a.y === b.y).toBe(false);
  });

  it('o balanço do passo é pequeno perto do golpe', () => {
    const parado = handPose(0, 0, 1.78, pose());
    const andando = handPose(0, Math.PI / 3, 1.78, pose());
    const golpe = handPose(0.5, 0, 1.78, pose());
    expect(Math.abs(andando.y - parado.y)).toBeLessThan(Math.abs(golpe.y - parado.y) / 4);
  });
});


/*
 * Vibração da mão com a tela aberta (relato de campo 2026-09-12: "ao abrir a
 * bancada com a mão vazia, ela fica se movimentando rapidamente para frente e
 * para trás").
 *
 * `tick()` é quem iguala `previous` a `current`. A guarda de "tela de
 * contêiner aberta" no laço saía antes dele, então o golpe disparado pelo
 * mesmo clique que abriu a bancada ficava congelado com `previous = 0` e
 * `current = SWING_TICKS`: `swingAt(alpha)` virava o próprio `alpha`, e a mão
 * completava um golpe inteiro por frame, sem fim.
 */
describe('animação da mão', () => {
  it('sem tick, o golpe disparado varre a pose inteira a cada frame', () => {
    const animation = new HandAnimation();
    animation.swing();
    // É o estado congelado: começo e fim do frame em pontos opostos do golpe.
    expect(animation.swingAt(0)).toBe(0);
    expect(animation.swingAt(1)).toBe(1);
    expect(animation.settled).toBe(false);
  });

  it('com tick todo tick, o golpe termina e a pose para de depender do alpha', () => {
    const animation = new HandAnimation();
    animation.swing();
    // Parado, com tela aberta: `speed` 0, mas o tick acontece.
    for (let i = 0; i < SWING_TICKS + 1; i++) animation.tick(0);

    expect(animation.settled, 'o golpe tem que acabar').toBe(true);
    expect(animation.swingAt(0)).toBe(animation.swingAt(1));
    for (let step = 0; step <= 4; step++) {
      expect(animation.swingAt(step / 4), 'mão parada não se mexe dentro do frame').toBe(0);
    }
  });

  it('parado e sem golpe, o balanço de caminhada não anda', () => {
    const animation = new HandAnimation();
    for (let i = 0; i < 10; i++) animation.tick(0);
    expect(animation.bobAt(0)).toBe(animation.bobAt(1));
  });
});

describe('pose de leitura (bússola, relógio e mapa)', () => {
  /*
   * Campo, 2026-09-23: na pose de ferramenta a bússola ficava de perfil, e
   * "fica horrível de enxergar para onde ela realmente está apontando".
   */
  it('de frente para quem olha, e dentro da tela em qualquer ponto do golpe', () => {
    for (const aspect of ASPECTS) {
      for (let step = 0; step <= 10; step++) {
        const p = handPose(step / 10, 0, aspect, pose(), 'face');
        const { w, h } = halfExtents(p, aspect);
        expect(Math.abs(p.x)).toBeLessThan(w);
        expect(Math.abs(p.y)).toBeLessThan(h);
      }
      const rest = handPose(0, 0, aspect, pose(), 'face');
      const tool = handPose(0, 0, aspect, pose());
      // Quase sem giro de lado — a ferramenta gira 0,62 rad.
      expect(Math.abs(rest.yaw)).toBeLessThan(0.2);
      expect(Math.abs(rest.yaw)).toBeLessThan(Math.abs(tool.yaw) / 3);
    }
  });

  it('só os itens de leitura usam a pose de frente', () => {
    expect(ITEM_ART.compass.hold).toBe('face');
    expect(ITEM_ART.clock.hold).toBe('face');
    expect(ITEM_ART.map.hold).toBe('face');
    expect(ITEM_ART.iron_sword.hold).toBeUndefined();
  });
});

/*
 * Ferramenta segurada pelo cabo (relato do usuário, 2026-12-24: "ficam muito
 * estranhas na mão [...] a ponta virada para a direita"). O giro era fixo no
 * eixo da câmera, e no canto de uma tela larga a chapa ficava de perfil.
 */
describe('ferramenta e item na mão', () => {
  /** Quanto da frente do desenho o olho vê: 1 = de frente, 0 = de perfil. */
  function facingEye(p: HandPose): number {
    const len = Math.hypot(p.x, p.z);
    // Normal da chapa (+Z girado em Y) contra a direção da mão até o olho.
    return (Math.sin(p.yaw) * -p.x + Math.cos(p.yaw) * -p.z) / len;
  }

  it('mostra a frente do desenho, igual em qualquer largura de tela', () => {
    for (const hold of ['tool', 'item'] as HandHold[]) {
      const base = facingEye(handPose(0, Math.PI / 2, 1, pose(), hold));
      expect(base, hold).toBeGreaterThan(0.75);
      expect(base, `${hold} ainda precisa de um lado à mostra`).toBeLessThan(0.97);
      for (const aspect of ASPECTS) {
        expect(facingEye(handPose(0, Math.PI / 2, aspect, pose(), hold)), `${hold} em ${aspect}`)
          .toBeCloseTo(base, 2);
      }
    }
  });

  it('o punho fica na tela em qualquer ponto do golpe', () => {
    for (const hold of ['tool', 'item'] as HandHold[]) {
      for (const aspect of ASPECTS) {
        for (let step = 0; step <= 10; step++) {
          const p = handPose(step / 10, 0, aspect, pose(), hold);
          const { w, h } = halfExtents(p, aspect);
          expect(Math.abs(p.x)).toBeLessThan(w);
          expect(Math.abs(p.y)).toBeLessThan(h);
        }
      }
    }
  });

  it('a ponta aponta para a mira, e o golpe a derruba para a frente', () => {
    const rest = handPose(0, 0, 1.78, pose(), 'tool');
    const hit = handPose(0.5, 0, 1.78, pose(), 'tool');
    // Rolar positivo leva a ponta para a esquerda, que é onde a mira está.
    expect(rest.roll).toBeGreaterThan(0);
    expect(hit.roll).toBeGreaterThan(rest.roll + 0.8);
    expect(handPose(1, 0, 1.78, pose(), 'tool').roll).toBeCloseTo(rest.roll, 6);
  });

  it('todo punho cai em cima do desenho, e no pé dele', () => {
    for (const shape of Object.keys(GRIPS)) {
      const rows = SHAPES[shape];
      expect(rows, shape).toBeDefined();
      const { x, y } = GRIPS[shape];
      let near = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          near ||= (rows[Math.floor(y) + dy]?.[Math.floor(x) + dx] ?? '.') !== '.';
        }
      }
      expect(near, `${shape}: punho no vazio`).toBe(true);
      expect(y, `${shape}: punho no alto`).toBeGreaterThan(8);
    }
  });

  it('as cinco ferramentas têm punho', () => {
    for (const kind of ['pickaxe', 'axe', 'shovel', 'hoe', 'sword']) {
      expect(GRIPS[ITEM_ART[`iron_${kind}`].shape], kind).toBeDefined();
    }
  });
});
