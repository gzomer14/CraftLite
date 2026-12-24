/**
 * Liga o save ao jogo (doc 11).
 *
 * A camada de persistência (`save/`) já sabia gravar chunk, jogador e mundo; o
 * que faltava era **quem chama**. É este módulo: ele observa as mudanças de
 * bloco para marcar chunk sujo, responde ao pipeline quando um chunk pedido já
 * existe no disco, conta o autosave e serializa jogador e tile entities.
 *
 * Fica fora de `main.ts` de propósito: assim o ciclo inteiro
 * (gravar → recarregar → conferir) roda em teste, com um banco falso.
 *
 * O que **não** é salvo: nada que possa ser recalculado. Chunk nunca tocado
 * volta da seed, luz é recomputada ao carregar, e mob selvagem não persiste (doc
 * 11 §2). O bicho em que o jogador mexeu, sim: ver `herdsave.ts`.
 * Item no chão persiste desde o M10: é o inventário da morte que o jogador
 * ainda vai buscar, e não se recalcula.
 */

import { ChunkColumn } from '../world/chunk';
import { computeChunkLight } from '../world/gen/terrain';
import { Container, Furnace, type ContainerKind } from './container';
import { BrewingStand } from './brewing';
import { Campfire } from './campfire';
import { restoreMobs, snapshotMobs, type MobRecord } from './herdsave';
import type { SignRecord } from './signs';
import { TICKS_PER_DAY } from './daynight';
import { AUTOSAVE_TICKS, isQuotaError, type SaveManager } from '../save/savemanager';
import type { PlayerSave, WorldMeta } from '../save/db';
import type { Player } from '../entity/player';
import type { Session, VehicleRecord } from './session';
import { encodeRegion } from './worldmap';
import { restorePlayer, snapshotPlayer } from './playersave';
import type { ItemStack } from '../data/items';
import { modsToRecord } from '../mods/worldmods';

/** Id do jogador local. O multiplayer do M7 vai usar outros (doc 12). */
export const LOCAL_PLAYER = 'local';

/**
 * Tile entity serializada. Duas famílias dividem a mesma lista no save: o
 * contêiner, que guarda itens, e a placa, que guarda texto (M8). O `kind`
 * separa as duas na leitura.
 */
export type TileRecord = ContainerRecord | SignRecord;

/** Contêiner serializado. `slots` são triplas [item, count, damage]. */
export interface ContainerRecord {
  kind: ContainerKind;
  x: number;
  y: number;
  z: number;
  slots: number[];
  /** Encantamentos, um inteiro por slot (M6). Ver `PlayerSave.enchants`. */
  enchants?: number[];
  /** Nomes da bigorna por slot (M15). Ver `PlayerSave.names`. */
  names?: (string | null)[];
  /** true = baú de estrutura, salvo mesmo vazio para não reabastecer (M6). */
  persistent?: boolean;
  /** Fornalha: [burnTicks, burnTotal, cookTicks]. */
  burn?: [number, number, number];
  /** Suporte de preparo (M16): [preparos pagos, ticks que faltam]. */
  brew?: [number, number];
  /** Fogueira (M26): ticks assando de cada casa. */
  cook?: number[];
}

interface DimensionState {
  tiles: TileRecord[];
  vehicles: readonly VehicleRecord[];
  items: readonly (number | string)[];
  /** Os bichos do jogador (`herdsave.ts`). */
  mobs: readonly MobRecord[];
}

export interface SaveGameOptions {
  /**
   * Chamado quando a gravação falha, para a UI avisar. `quota` diz se foi falta
   * de espaço, que o doc 11 §4 trata com tela própria (M23).
   */
  onError?: (message: string, quota: boolean) => void;
  /** Uma coluna gravada não abriu e foi gerada de novo (M23). */
  onCorrupt?: (cx: number, cz: number) => void;
  /** Um `saveAll` inteiro gravou sem falha (M23: a cota voltou a ter espaço). */
  onSaved?: () => void;
  /**
   * Miniatura do mundo em PNG, ou `null` se não houver uma pronta.
   *
   * Quem tira a foto é o render (o canvas precisa estar desenhado no mesmo
   * quadro, ver `main.ts`); o save só a guarda. Fica como callback para este
   * módulo continuar testável sem canvas nenhum.
   */
  captureThumbnail?: () => Uint8Array | null;
}

export class SaveGame {
  private readonly manager: SaveManager;
  private readonly session: Session;
  private readonly player: Player;
  private readonly meta: WorldMeta;
  private readonly options: SaveGameOptions;
  private unsubscribe: (() => void) | null = null;
  private restoring = false;
  private lastSnapshotAt = 0;
  private saving: Promise<boolean> = Promise.resolve(true);
  private switching: Promise<boolean> | null = null;
  /** A origem só pode ser descartada depois de persistida. */
  private transition: { to: number; origin: DimensionState | null } | null = null;

  get blocked(): boolean {
    return this.restoring || this.transition !== null;
  }

  constructor(
    manager: SaveManager, session: Session, player: Player, meta: WorldMeta,
    options: SaveGameOptions = {},
  ) {
    this.manager = manager;
    this.session = session;
    this.player = player;
    this.meta = meta;
    this.options = options;
    // Falha ao gravar chunk também é falha de save, e chega ao mesmo aviso.
    manager.onError = (message, quota) => this.options.onError?.(message, quota);
    manager.onCorrupt = (cx, cz) => this.options.onCorrupt?.(cx, cz);
  }

  get worldMeta(): WorldMeta {
    return this.meta;
  }

  /**
   * Passa a observar o mundo. Toda mudança de bloco que não veio da geração
   * marca a coluna para gravação — é o gatilho que faltava para o autosave
   * ter o que gravar.
   */
  attach(): void {
    this.unsubscribe = this.session.world.onBlockChange((change) => {
      if (change.source === 'gen' || this.blocked) return;
      const chunk = this.session.world.getChunk(change.x >> 4, change.z >> 4);
      if (chunk !== undefined) this.manager.markDirty(chunk);
    });
  }

  detach(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /**
   * O evento é síncrono e vem antes de a sessão limpar a origem. Enquanto a
   * transição estiver pendente não há simulação, geração nem save do destino.
   * Na restauração inicial já lemos a dimensão certa, sem regravar a origem.
   */
  switchDimension(dimension: number): void {
    if (this.blocked) return;
    this.transition = { to: dimension, origin: this.dimensionState() };
    void this.resumeSwitch();
  }

  private resumeSwitch(): Promise<boolean> {
    if (this.switching !== null) return this.switching;
    const transition = this.transition;
    if (transition === null) return Promise.resolve(true);
    this.switching = this.saving.then(async () => {
      try {
        if (transition.origin !== null) {
          await this.writeDimension(transition.origin);
          if (!await this.manager.setDimension(transition.to)) return false;
          // Se a leitura falhar, a próxima tentativa já usa a chave nova.
          transition.origin = null;
        }
        this.applyDimension(await this.readDimension());
        this.transition = null;
        return true;
      } catch (error) {
        this.reportError(error);
        return false;
      } finally {
        this.switching = null;
      }
    });
    return this.switching;
  }

  /** O jogo repete a tentativa enquanto a viagem está suspensa. */
  retrySwitch(): void {
    if (this.transition !== null && this.switching === null) void this.resumeSwitch();
  }

  /** Contêineres e placas da dimensão atual, na mesma lista. */
  private tileRecords(): TileRecord[] {
    const out: TileRecord[] = this.session.tiles.saved.map(tileFrom);
    for (const sign of this.session.signs.records()) out.push(sign);
    return out;
  }

  /** Um registro lido do save volta a ser placa ou contêiner. */
  private restoreTile(record: TileRecord): void {
    if (record.kind === 'sign') this.session.signs.restore(record);
    else this.session.tiles.restore(containerFrom(record));
  }

  private dimensionState(): DimensionState {
    return {
      tiles: this.tileRecords(),
      vehicles: this.session.vehicles.snapshot(),
      items: this.session.items.snapshot(),
      mobs: snapshotMobs(this.session.mobs.store),
    };
  }

  private async writeDimension(state: DimensionState): Promise<void> {
    await this.manager.saveTiles(state.tiles);
    await this.manager.saveVehicles(state.vehicles);
    await this.manager.saveItems(state.items);
    await this.manager.saveMobs(state.mobs);
  }

  /** Ler tudo antes de instalar o primeiro baú permite repetir sem duplicar. */
  private async readDimension(): Promise<DimensionState> {
    const [tiles, vehicles, items, mobs] = await Promise.all([
      this.manager.loadTiles<TileRecord>(), this.manager.loadVehicles<VehicleRecord>(),
      this.manager.loadItems(), this.manager.loadMobs<MobRecord>(),
    ]);
    return { tiles, vehicles, items, mobs };
  }

  private applyDimension(state: DimensionState): void {
    for (const record of state.tiles) this.restoreTile(record);
    this.session.vehicles.restore(state.vehicles);
    this.session.items.restore(state.items);
    restoreMobs(this.session.mobs.store, state.mobs);
  }

  /** Só a ausência de um registro autoriza gerar da seed. */
  async loadChunk(cx: number, cz: number): Promise<ChunkColumn | null> {
    if (this.switching !== null) await this.switching;
    if (this.blocked) throw new Error('Restauração pendente.');
    const chunk = await this.manager.loadChunk(cx, cz);
    if (chunk === null) return null;
    // A luz não é salva (doc 11 §2): recalcula antes de entregar, senão a
    // coluna volta iluminada por igual e a caverna fica em pleno dia.
    computeChunkLight(chunk);
    return chunk;
  }

  /** Coluna saindo de alcance: grava se foi tocada. */
  unloadChunk(chunk: ChunkColumn): void {
    if (this.blocked || !chunk.modified) return;
    void this.manager.saveAndForget(chunk);
  }

  /**
   * Um tick. A cada `AUTOSAVE_TICKS` (60 s) grava **tudo**.
   *
   * Antes o autosave chamava só `manager.tick()`, que despeja **apenas os
   * chunks**. Jogador, baús e a meta do mundo tinham um único caminho de
   * gravação: o botão "Salvar e sair". Quem fechasse a aba perdia o conteúdo
   * dos baús e a hora do dia, e voltava com a posição da última saída limpa —
   * no celular, onde `beforeunload` quase nunca dispara, isso era o caso
   * comum, não a exceção (relato de campo 2026-09-12).
   */
  tick(): void {
    this.ticksSinceSave++;
    if (this.ticksSinceSave < AUTOSAVE_TICKS) return;
    this.ticksSinceSave = 0;
    void this.saveAll();
  }

  // --- jogador --------------------------------------------------------------

  /** Estado do jogador no formato do save. */
  snapshot(): PlayerSave {
    const player = snapshotPlayer(this.session, this.player, this.meta.id, LOCAL_PLAYER);
    // A aba pode fechar no mesmo milissegundo em que o autosave começou.
    this.lastSnapshotAt = Math.max(Date.now(), this.lastSnapshotAt + 1);
    player.savedAt = this.lastSnapshotAt;
    return player;
  }

  /** Aplica um save de jogador ao estado vivo. */
  restore(saved: PlayerSave): void {
    restorePlayer(this.session, this.player, saved);
  }

  /**
   * Registro de outro jogador neste mundo (M20): o convidado de uma sala na
   * rede local. Fica no mesmo banco, chaveado por `[worldId, playerId]`.
   */
  loadPlayerRecord(playerId: string): Promise<PlayerSave | undefined> {
    return this.manager.loadPlayer(playerId);
  }

  savePlayerRecord(record: PlayerSave): Promise<void> {
    return this.manager.savePlayer(record);
  }

  /** Coluna gravada de uma dimensão, ainda comprimida (M20: servir o convidado). */
  loadChunkData(dimension: number, cx: number, cz: number): Promise<Uint8Array | undefined> {
    return this.manager.loadChunkData(dimension, cx, cz);
  }

  private ticksSinceSave = 0;

  /** Carrega jogador e tile entities. Devolve false se o mundo é novo. */
  async load(): Promise<boolean> {
    // Uma rejeição mantém a trava até uma tentativa completa ter sucesso.
    this.restoring = true;
    const saved = await this.manager.loadPlayer(LOCAL_PLAYER);
    if (!await this.manager.setDimension(saved?.dimension ?? 0)) throw new Error('Dimensão pendente.');
    const [state, regions] = await Promise.all([this.readDimension(), this.manager.loadMapRegions()]);

    // `time` do save é o total desde o início do mundo; o tick do dia sai dele.
    this.session.dayNight.totalTicks = this.meta.time;
    this.session.dayNight.time = this.meta.time % TICKS_PER_DAY;
    this.session.weather.setSeed(this.session.world.seed);
    this.session.survival.difficulty = this.meta.difficulty;
    this.session.villages.loadBans(this.meta.villageBans);
    this.session.dragonFight.restore(this.meta.end);
    this.session.journal.map.load(regions);
    // Trocar de dimensão limpa o chão. Restaurá-lo antes de devolver os
    // itens do jogador evita que o excedente de uma mochila cheia desapareça.
    if (saved !== undefined) this.session.enterDimension(saved.dimension ?? 0);
    this.applyDimension(state);
    if (saved !== undefined) {
      this.lastSnapshotAt = saved.savedAt ?? 0;
      this.restore(saved);
    }
    this.restoring = false;
    return saved !== undefined;
  }

  /** Grava tudo: chunks, jogador, tile entities e a meta do mundo. */
  async saveAll(): Promise<boolean> {
    if (this.restoring) return false;
    if (this.transition !== null && !await this.resumeSwitch()) return false;
    this.saving = this.saving.then(() => this.persist());
    return this.saving;
  }

  private async persist(): Promise<boolean> {
    if (this.blocked) return false;
    try {
      // Capturar a mesma dimensão e o mesmo instante, inclusive se um portal
      // for atravessado enquanto o IndexedDB está terminando o lote anterior.
      const state = this.dimensionState();
      const player = this.snapshot();
      this.meta.time = this.session.dayNight.totalTicks;
      this.meta.difficulty = this.session.survival.difficulty;
      this.meta.gameMode = this.player.mode;
      this.meta.villageBans = this.session.villages.saveBans();
      this.meta.end = this.session.dragonFight.snapshot();
      const mods = modsToRecord();
      if (mods !== undefined) this.meta.mods = mods;
      if (!await this.manager.flush()) return false;
      await this.manager.savePlayer(player);
      await this.writeDimension(state);
      await this.saveMap();
      // Mede **depois** de gravar os chunks: senão o número seria o do mundo
      // de antes deste save.
      await this.manager.measureWorld(this.meta);
      await this.manager.saveWorldMeta(this.meta);
      const png = this.options.captureThumbnail?.() ?? null;
      if (png !== null) await this.manager.saveThumbnail(png);
      this.options.onSaved?.();
      return true;
    } catch (error) {
      this.reportError(error);
      return false;
    }
  }

  /** Grava as regiões do mapa que mudaram e apaga as que o teto esqueceu. */
  private async saveMap(): Promise<void> {
    const map = this.session.journal.map;
    if (map.dirty.size === 0 && map.forgotten.size === 0) return;
    const changed: [number, Uint8Array][] = [];
    for (const key of map.dirty) {
      const region = map.regions.get(key);
      if (region !== undefined) changed.push([key, encodeRegion(region)]);
    }
    const forgotten = [...map.forgotten];
    map.dirty.clear();
    map.forgotten.clear();
    try {
      await this.manager.saveMapRegions(changed, forgotten, [...map.regions.keys()]);
    } catch (error) {
      // Uma região pode ter sido esquecida ou revisitada durante a escrita.
      for (const [key] of changed) if (map.regions.has(key)) map.dirty.add(key);
      for (const key of forgotten) if (!map.regions.has(key)) map.forgotten.add(key);
      throw error;
    }
  }

  private reportError(error: unknown): void {
    this.options.onError?.(error instanceof Error ? error.message : String(error), isQuotaError(error));
  }

  /**
   * Rede de segurança síncrona para o `beforeunload` (doc 11 §3): o IndexedDB
   * não termina a tempo, o `localStorage` termina.
   */
  writeEmergency(): void {
    if (!this.blocked) this.manager.writeEmergency(this.snapshot());
  }
}

/** Container → registro serializável. */
export function tileFrom(container: Container): ContainerRecord {
  const slots: number[] = new Array(container.size * 3).fill(0);
  const enchants: number[] = new Array(container.size).fill(0);
  let names: (string | null)[] | undefined;
  for (let i = 0; i < container.size; i++) {
    const stack = container.get(i);
    if (stack === null) continue;
    slots[i * 3] = stack.item;
    slots[i * 3 + 1] = stack.count;
    slots[i * 3 + 2] = stack.damage;
    enchants[i] = stack.ench ?? 0;
    if (stack.name !== undefined) {
      names ??= new Array<string | null>(container.size).fill(null);
      names[i] = stack.name;
    }
  }

  const record: TileRecord = {
    kind: container.kind, x: container.x, y: container.y, z: container.z, slots, enchants,
  };
  if (names !== undefined) record.names = names;
  if (container.persistent) record.persistent = true;
  if (container instanceof Furnace) {
    record.burn = [container.burnTicks, container.burnTotal, container.cookTicks];
  }
  if (container instanceof BrewingStand) record.brew = [container.fuel, container.brewTicks];
  if (container instanceof Campfire) record.cook = Array.from(container.cookTicks);
  return record;
}

/** Registro serializado → container vivo. */
export function containerFrom(record: ContainerRecord): Container {
  const size = record.slots.length / 3;
  const container = record.kind === 'furnace'
    ? new Furnace(record.x, record.y, record.z)
    : record.kind === 'brewing'
      ? new BrewingStand(record.x, record.y, record.z)
      : record.kind === 'campfire'
        ? new Campfire(record.x, record.y, record.z)
        : new Container(record.kind, size, record.x, record.y, record.z);

  for (let i = 0; i < size && i < container.size; i++) {
    const item = record.slots[i * 3];
    const count = record.slots[i * 3 + 1];
    if (item > 0 && count > 0) {
      container.slots[i] = withName({
        item, count, damage: record.slots[i * 3 + 2], ench: record.enchants?.[i] ?? 0,
      }, record.names?.[i]);
    }
  }

  container.persistent = record.persistent === true;

  if (container instanceof Furnace && record.burn !== undefined) {
    container.burnTicks = record.burn[0];
    container.burnTotal = record.burn[1];
    container.cookTicks = record.burn[2];
  }
  if (container instanceof BrewingStand && record.brew !== undefined) {
    container.fuel = record.brew[0];
    container.brewTicks = record.brew[1];
  }
  if (container instanceof Campfire && record.cook !== undefined) {
    container.cookTicks.set(record.cook.slice(0, container.cookTicks.length));
  }
  return container;
}

/** A pilha com o nome do save, se houver um (M15). */
function withName(stack: ItemStack, name: string | null | undefined): ItemStack {
  if (typeof name === 'string' && name !== '') stack.name = name;
  return stack;
}
