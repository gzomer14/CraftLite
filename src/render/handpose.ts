/**
 * Animação e pose do item na mão: aritmética pura, sem GL (testável em Node).
 *
 * **Quatro jeitos de segurar** (`HandHold`), e a diferença entre eles é o que faz
 * o item parecer segurado em vez de colado na tela:
 *
 *  - `block` — o cubo, girado de lado para mostrar três faces;
 *  - `tool` — cabo no punho, cabeça para cima e para a frente, com o gume voltado
 *    para onde se olha. Gira **em volta do punho**, no plano da própria
 *    ferramenta: é o arco de uma machadada;
 *  - `item` — comida, lingote, poção: quase de frente, com uma nesga de lado;
 *  - `face` — bússola, relógio e mapa: de frente, como quem lê.
 *
 * Ferramenta e item giram **a partir do raio de visão** até a mão, e não do eixo
 * da câmera. No canto de um celular deitado esse raio já sai uns 35° para a
 * direita; com um giro fixo a chapa ficava de perfil justo na tela mais comum,
 * e era por isso que machado, picareta e espada pareciam a mesma tira torta
 * (relato do usuário, 2026-12-24).
 */

/** FOV da mão, menor que o do mundo (doc 01 §191). Exportado para o teste
 * poder conferir que a pose cai dentro do frustum. */
export const HAND_FOV = 55 * (Math.PI / 180);
/** Ticks que um balanço completo leva. */
export const SWING_TICKS = 6;

/**
 * Estado da animação da mão — golpe e balanço de caminhada.
 *
 * Fica fora do `HandRenderer` porque é aritmética pura: assim dá para testar
 * sem GL, e o que precisava de teste é justamente a regra abaixo.
 *
 * **`tick()` tem que ser chamado todo tick de simulação, sem exceção**, mesmo
 * com uma tela de contêiner aberta e mesmo parado. Ele é quem iguala
 * `previous` a `current`; parar de chamá-lo congela os dois em valores
 * diferentes, e aí `swingAt(alpha)` varre o golpe inteiro a cada frame, para
 * sempre. Era o que acontecia ao abrir a bancada com a mão vazia: a guarda de
 * "tela aberta" saía do tick antes da mão, e ela vibrava para frente e para
 * trás até fechar a tela (relato de campo 2026-09-12).
 */
export class HandAnimation {
  private swingTicks = 0;
  private prevSwingTicks = 0;
  private bob = 0;
  private prevBob = 0;

  /** Dispara o balanço. Um golpe em curso não é reiniciado. */
  swing(): void {
    if (this.swingTicks <= 0) this.swingTicks = SWING_TICKS;
  }

  /** true quando a mão está parada — a pose não depende mais de `alpha`. */
  get settled(): boolean {
    return this.swingTicks === 0 && this.prevSwingTicks === 0;
  }

  /** `speed` é o deslocamento horizontal do jogador no tick. */
  tick(speed: number): void {
    this.prevSwingTicks = this.swingTicks;
    this.prevBob = this.bob;
    if (this.swingTicks > 0) this.swingTicks--;
    this.bob += Math.min(speed, 0.4) * 1.6;
    if (this.bob > Math.PI * 2) {
      this.bob -= Math.PI * 2;
      this.prevBob -= Math.PI * 2;
    }
  }

  /** Fase do golpe em 0..1, interpolada para o frame. */
  swingAt(alpha: number): number {
    return lerpTicks(this.prevSwingTicks, this.swingTicks, alpha) / SWING_TICKS;
  }

  /** Fase do balanço de caminhada, em radianos. */
  bobAt(alpha: number): number {
    return lerpTicks(this.prevBob, this.bob, alpha);
  }
}

/** Interpola dois valores de tick, para o balanço não andar a 20 Hz na tela. */
function lerpTicks(previous: number, current: number, alpha: number): number {
  return previous + (current - previous) * alpha;
}

/** Como o item é segurado. Ver o cabeçalho do módulo. */
export type HandHold = 'block' | 'tool' | 'item' | 'face';

/** Pose da mão, em espaço de view (a câmera é a origem, olhando para −Z). */
export interface HandPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  /** Giro no plano do desenho; positivo leva a ponta para a esquerda. */
  roll: number;
  scale: number;
}

export function createPose(): HandPose {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1 };
}

/**
 * Pose para um instante do balanço e do passo.
 *
 * `swing` 0..1 é o golpe, `bob` a fase do caminhar em radianos e `aspect` a
 * proporção da tela. Separado do resto porque é pura matemática — dá para
 * testar sem GL, e foi o que pegou a primeira versão desenhando a mão **fora
 * do frustum**.
 *
 * A posição é **ancorada nas bordas da projeção**, não em números fixos: a
 * meia-altura visível na distância `z` é `tan(fov/2)·|z|`, e a meia-largura é
 * essa altura vezes o aspecto. Com coordenadas fixas a mão que fica no canto
 * de um celular em paisagem sai da tela num monitor 21:9, e some de vez em
 * retrato.
 */
export function handPose(
  swing: number, bob: number, aspect: number, out: HandPose, hold: HandHold = 'block',
): HandPose {
  // Meia senoide: sai da posição de descanso, vai ao extremo e volta.
  const arc = Math.sin(swing * Math.PI);
  out.roll = 0;
  if (hold === 'tool') return toolPose(arc, bob, aspect, out);
  if (hold === 'item') return itemPose(arc, bob, aspect, out);
  if (hold === 'face') return facingPose(arc, bob, aspect, out);
  const z = -0.78 + arc * 0.06;
  const halfHeight = Math.tan(HAND_FOV / 2) * Math.abs(z);
  const halfWidth = halfHeight * aspect;

  out.z = z;
  // 0.70 da borda direita e 0.74 da inferior: o item fica no canto, longe da
  // mira, e com a base cortada pela borda como se saísse de baixo da tela.
  out.x = halfWidth * 0.70 - arc * halfWidth * 0.10 + Math.cos(bob) * halfWidth * 0.02;
  // O descanso em 0.62 deixa espaço para o golpe descer 0.30 sem que o centro
  // da mão saia por baixo da tela — junto, 0.92 da meia-altura.
  out.y = -halfHeight * 0.62 - arc * halfHeight * 0.30
    + Math.abs(Math.sin(bob)) * halfHeight * 0.04;
  out.yaw = 0.62 - arc * 0.5;
  out.pitch = 0.18 + arc * 1.1;
  // A escala segue a altura visível, senão a mão encolhe em tela estreita.
  // Era 0,5: o cubo, visto pela diagonal, tomava perto de 40% da altura da tela
  // e tapava o canto onde se anda (revisão de 2026-12-24).
  out.scale = halfHeight * 0.36;
  return out;
}

/**
 * Ferramenta: aqui `x`/`y` são o **punho**, não o centro do desenho. Ele fica
 * perto da borda de baixo, e a cabeça sobe na direção da mira.
 */
function toolPose(arc: number, bob: number, aspect: number, out: HandPose): HandPose {
  const z = -0.82;
  const halfHeight = Math.tan(HAND_FOV / 2) * Math.abs(z);
  const halfWidth = halfHeight * aspect;
  out.z = z;
  out.x = halfWidth * 0.68 - arc * halfWidth * 0.14 + Math.cos(bob) * halfWidth * 0.02;
  out.y = -halfHeight * 0.80 + arc * halfHeight * 0.10
    + Math.abs(Math.sin(bob)) * halfHeight * 0.04;
  // Do raio de visão, mais um tanto: o gume aponta para longe do jogador.
  out.yaw = -Math.atan2(halfWidth * 0.68, -z) - 0.62;
  out.pitch = 0;
  out.roll = 0.2 + arc * 1.2;
  out.scale = halfHeight * 0.56;
  return out;
}

/** Item sem cabo: quase de frente, com a espessura aparecendo de um lado. */
function itemPose(arc: number, bob: number, aspect: number, out: HandPose): HandPose {
  const z = -0.78;
  const halfHeight = Math.tan(HAND_FOV / 2) * Math.abs(z);
  const halfWidth = halfHeight * aspect;
  out.z = z;
  out.x = halfWidth * 0.66 - arc * halfWidth * 0.12 + Math.cos(bob) * halfWidth * 0.02;
  out.y = -halfHeight * 0.58 - arc * halfHeight * 0.16
    + Math.abs(Math.sin(bob)) * halfHeight * 0.04;
  out.yaw = -Math.atan2(halfWidth * 0.66, -z) - 0.42;
  out.pitch = -0.1 - arc * 0.5;
  out.scale = halfHeight * 0.36;
  return out;
}

/**
 * Pose de leitura (campo, 2026-09-23): bússola, relógio e mapa de frente para
 * quem olha, mais baixos e mais perto do meio que a ferramenta, quase sem giro.
 * Na pose de ferramenta — 35° de lado e inclinada — a face do mostrador virava
 * uma fita, e não se via para onde a agulha apontava.
 */
function facingPose(arc: number, bob: number, aspect: number, out: HandPose): HandPose {
  const z = -0.78 + arc * 0.04;
  const halfHeight = Math.tan(HAND_FOV / 2) * Math.abs(z);
  const halfWidth = halfHeight * aspect;
  out.z = z;
  out.x = halfWidth * 0.42 - arc * halfWidth * 0.05 + Math.cos(bob) * halfWidth * 0.015;
  out.y = -halfHeight * 0.5 - arc * halfHeight * 0.12
    + Math.abs(Math.sin(bob)) * halfHeight * 0.03;
  out.yaw = 0.12 - arc * 0.2;
  out.pitch = -0.32 + arc * 0.4;
  out.scale = halfHeight * 0.36;
  return out;
}
