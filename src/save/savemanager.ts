/**
 * Orquestra o salvamento (doc 11 §3).
 *
 * Três regras que vieram do doc e que decidem o design:
 *
 * 1. **Escrita fora do frame** — `requestIdleCallback`, no máximo 8 chunks por
 *    lote, para não segurar a transação nem estourar o orçamento.
 * 2. **Autosave a cada 60 s** e ao sair.
 * 3. **Rede de segurança em `localStorage`** para posição e inventário: o
 *    IndexedDB é assíncrono e `beforeunload` não espera por ele.
 */

import { ChunkColumn } from '../world/chunk';
import { compressChunk, decompressChunk } from './serialize';
import {
  SaveDatabase, STORE_PLAYERS, STORE_SETTINGS, STORE_WORLDS, dimensionIdFor, playerKeyFor,
  type PlayerSave, type WorldMeta,
} from './db';

/** Ticks entre autosaves: 60 s a 20 Hz. */
export const AUTOSAVE_TICKS = 1200;
/** Chunks por lote — o doc pede no máximo 8. */
const CHUNKS_PER_BATCH = 8;
const LOCAL_KEY_PREFIX = 'craftlite.emergency.';

export interface SaveStats {
  /** Chunks esperando gravação. */
  pending: number;
  /** Timestamp do último autosave concluído. */
  lastSaveAt: number;
  saving: boolean;
  /** Última falha, para a UI avisar. */
  lastError: string | null;
}

/**
 * Coluna que saiu da memória sem conseguir ir para o disco (M23).
 *
 * Guarda os bytes já comprimidos e a chave da dimensão em que ela vivia: a
 * dimensão pode virar antes da nova tentativa.
 */
interface Orphan {
  storeId: string;
  cx: number;
  cz: number;
  data: Uint8Array | ChunkColumn;
}

/**
 * true se a falha é de espaço (doc 11 §4). O IndexedDB rejeita com um
 * `DOMException` de nome `QuotaExceededError`; o nome basta, e funciona com o
 * erro que um teste monta à mão.
 */
export function isQuotaError(error: unknown): boolean {
  return typeof error === 'object' && error !== null
    && (error as { name?: unknown }).name === 'QuotaExceededError';
}

export class SaveManager {
  private readonly db: SaveDatabase;
  private readonly worldId: string;
  private dimension = 0;
  private ticksSinceSave = 0;
  private revision = 0;
  private readonly dirty = new Map<number, { chunk: ChunkColumn; revision: number }>();
  /** Descargas em curso ou à espera de nova tentativa, com a chave de origem. */
  private readonly orphans = new Map<string, Orphan>();
  /** Uma fila para os lotes e as descargas. Uma gravação antiga nunca passa uma nova. */
  private writes: Promise<void> = Promise.resolve();

  readonly stats: SaveStats = { pending: 0, lastSaveAt: 0, saving: false, lastError: null };

  /**
   * Avisado quando uma gravação falha.
   *
   * `flush` e `saveAndForget` engolem a exceção para não derrubar o frame, e
   * escreviam só em `stats.lastError` — que **nada no código lia**. O grosso do
   * save é chunk, então estourar a cota parava de gravar o mundo construído em
   * silêncio absoluto (doc 11 §4 pede o oposto). Quem liga isto é o `SaveGame`.
   */
  onError: ((message: string, quota: boolean) => void) | null = null;

  /**
   * Avisado quando uma coluna gravada não abre (M23). Antes o `catch` devolvia
   * `null` calado, a seed gerava o terreno por cima e a primeira mudança na
   * coluna gravava a seed sobre o registro: o que foi construído ali sumia sem
   * ninguém saber. Os bytes vão para a quarentena antes (`quarantineKey`).
   */
  onCorrupt: ((cx: number, cz: number) => void) | null = null;

  constructor(db: SaveDatabase, worldId: string) {
    this.db = db;
    this.worldId = worldId;
  }

  /**
   * Troca a dimensão dos chunks. **Grava o que estiver pendente antes**: os
   * chunks sujos da fila são do lado que está sendo deixado, e escrevê-los com
   * a chave nova os perderia dos dois lados.
   */
  async setDimension(dimension: number): Promise<boolean> {
    if (dimension === this.dimension) return true;
    do {
      if (!await this.flush()) return false;
    } while (this.dirty.size > 0 || this.orphans.size > 0);
    this.dimension = dimension;
    return true;
  }

  /** Id de armazenamento dos chunks da dimensão atual. */
  private get chunkStoreId(): string {
    return dimensionIdFor(this.worldId, this.dimension);
  }

  /** Marca uma coluna para gravação. Chamado por quem observa `modified`. */
  markDirty(chunk: ChunkColumn): void {
    if (!chunk.modified) return;
    const key = chunkKey(chunk.cx, chunk.cz);
    const entry = this.dirty.get(key);
    if (entry === undefined) this.dirty.set(key, { chunk, revision: ++this.revision });
    else {
      entry.chunk = chunk;
      entry.revision = ++this.revision;
    }
    this.stats.pending = this.dirty.size + this.orphans.size;
  }

  /** Um tick: conta para o autosave. */
  tick(): void {
    this.ticksSinceSave++;
    if (this.ticksSinceSave >= AUTOSAVE_TICKS) {
      this.ticksSinceSave = 0;
      void this.flush();
    }
  }

  private enqueue(write: () => Promise<void>): Promise<boolean> {
    const result = this.writes.then(async () => {
      this.stats.saving = true;
      this.stats.lastError = null;
      try {
        await write();
        this.stats.lastSaveAt = Date.now();
        return true;
      } catch (error) {
        this.reportError(error);
        return false;
      } finally {
        this.stats.saving = false;
        this.stats.pending = this.dirty.size + this.orphans.size;
      }
    });
    this.writes = result.then(() => undefined);
    return result;
  }

  /** Inclui as descargas anteriores e preserva edições feitas durante o lote. */
  flush(): Promise<boolean> {
    return this.enqueue(async () => {
      const storeId = this.chunkStoreId;
      for (const [key, orphan] of [...this.orphans]) await this.writeOrphan(key, orphan);
      // Limita a passagem aos pedidos existentes. Um bloco que muda todo tick
      // não pode impedir o salvamento do jogador e dos baús.
      const keys = Array.from(this.dirty.keys());
      for (let i = 0; i < keys.length; i += CHUNKS_PER_BATCH) {
        const batch: [number, number, Uint8Array][] = [];
        const revisions: [number, number][] = [];
        for (const key of keys.slice(i, i + CHUNKS_PER_BATCH)) {
          const entry = this.dirty.get(key);
          if (entry === undefined) continue; // a coluna foi descarregada
          const { chunk, revision } = entry;
          revisions.push([key, revision]);
          batch.push([chunk.cx, chunk.cz, await compressChunk(chunk)]);
        }
        if (batch.length > 0) await this.db.putChunks(storeId, batch);
        for (const [key, revision] of revisions) {
          if (this.dirty.get(key)?.revision === revision) this.dirty.delete(key);
        }
        if (i + CHUNKS_PER_BATCH < keys.length) await idle();
      }
    });
  }

  /** Publica a coluna antes do primeiro await, inclusive durante a compressão. */
  async saveAndForget(chunk: ChunkColumn): Promise<void> {
    if (!chunk.modified) return;
    const storeId = this.chunkStoreId;
    const { cx, cz } = chunk;
    const key = orphanKey(storeId, cx, cz);
    this.dirty.delete(chunkKey(cx, cz));
    const orphan = { storeId, cx, cz, data: chunk };
    this.orphans.set(key, orphan);
    this.stats.pending = this.dirty.size + this.orphans.size;
    await this.enqueue(() => this.writeOrphan(key, orphan));
  }

  private async writeOrphan(key: string, orphan: Orphan): Promise<void> {
    if (this.orphans.get(key) !== orphan) return;
    if (orphan.data instanceof ChunkColumn) orphan.data = await compressChunk(orphan.data);
    await this.db.putChunks(orphan.storeId, [[orphan.cx, orphan.cz, orphan.data]]);
    if (this.orphans.get(key) === orphan) this.orphans.delete(key);
  }

  /** Colunas descarregadas esperando nova tentativa de gravação. */
  get orphanCount(): number {
    return this.orphans.size;
  }

  /** Guarda e propaga a falha: o jogador precisa saber que parou de salvar. */
  private reportError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.stats.lastError = message;
    this.onError?.(message, isQuotaError(error));
  }

  /**
   * Carrega uma coluna salva, ou `null` se nunca foi modificada.
   *
   * A órfã vem antes do banco: ela é mais nova que o que está lá. Volta para a
   * memória e para `dirty`, que passa a ser o caminho dela até o disco.
   */
  async loadChunk(cx: number, cz: number): Promise<ChunkColumn | null> {
    const storeId = this.chunkStoreId;
    const key = orphanKey(storeId, cx, cz);
    const orphan = this.orphans.get(key);
    if (orphan !== undefined) {
      const chunk = orphan.data instanceof ChunkColumn
        ? orphan.data : await decompressChunk(orphan.data);
      chunk.modified = true;
      if (this.orphans.get(key) === orphan && storeId === this.chunkStoreId) {
        this.orphans.delete(key);
        this.markDirty(chunk);
      }
      return chunk;
    }
    // Erro do banco não significa coluna ausente. O pipeline deve repetir a leitura.
    const data = await this.db.getChunk(storeId, cx, cz);
    if (data === undefined) return null;
    try {
      const chunk = await decompressChunk(data);
      if (chunk.cx !== cx || chunk.cz !== cz) throw new Error('Coordenadas inválidas.');
      chunk.modified = true;
      return chunk;
    } catch {
      await this.quarantine(storeId, cx, cz, data);
      return null;
    }
  }

  /**
   * Coluna que não abre (M23): os bytes vão para `quarantineKey` antes de a
   * seed gerar por cima, e o jogador é avisado. *Desvio consciente do doc 14
   * (M23), que pedia não sobrescrever até o jogador decidir:* uma tela de
   * decisão para um registro que o jogo não sabe ler não teria o que oferecer
   * além de "gerar de novo". Guardar o original deixa a recuperação possível
   * depois, e o mundo segue.
   */
  private async quarantine(storeId: string, cx: number, cz: number, data: Uint8Array): Promise<void> {
    // Só liberar a geração quando a cópia estiver a salvo.
    await this.db.put(STORE_SETTINGS, data, quarantineKey(storeId, cx, cz));
    this.onCorrupt?.(cx, cz);
  }

  /**
   * Os bytes gravados de uma coluna de **qualquer** dimensão, sem abrir (M20):
   * o anfitrião no Nether ainda serve a superfície ao convidado.
   */
  async loadChunkData(dimension: number, cx: number, cz: number): Promise<Uint8Array | undefined> {
    const storeId = dimensionIdFor(this.worldId, dimension);
    const orphan = this.orphans.get(orphanKey(storeId, cx, cz));
    if (orphan !== undefined) {
      return orphan.data instanceof ChunkColumn ? compressChunk(orphan.data) : orphan.data;
    }
    try {
      return await this.db.getChunk(storeId, cx, cz);
    } catch {
      return undefined;
    }
  }

  async saveWorldMeta(meta: WorldMeta): Promise<void> {
    meta.lastPlayed = Date.now();
    await this.db.put(STORE_WORLDS, meta);
  }

  /**
   * Mede o mundo no banco e grava o número na meta (doc 11 §5).
   *
   * `sizeBytes` nascia 0 e ficava 0 para sempre: a tela de seleção mostrava
   * "—" em todo mundo, e não havia como o jogador saber qual apagar quando o
   * aviso de cota do doc 11 §4 aparecesse. A medição é uma varredura, então
   * acontece junto do `saveAll` e não a cada autosave de chunk.
   *
   * Falhar aqui não pode derrubar o salvamento: o tamanho é informação, o
   * mundo é o dado.
   */
  async measureWorld(meta: WorldMeta): Promise<void> {
    try {
      meta.sizeBytes = await this.db.worldSize(this.worldId);
    } catch {
      // Banco ocupado ou indisponível: fica com o número anterior.
    }
  }

  /** Grava a miniatura do mundo (PNG). Falha em silêncio: é enfeite. */
  async saveThumbnail(png: Uint8Array): Promise<void> {
    try {
      await this.db.saveThumbnail(this.worldId, png);
    } catch {
      // Sem miniatura a tela de seleção mostra o quadro vazio de sempre.
    }
  }

  async savePlayer(player: PlayerSave): Promise<void> {
    await this.db.put(STORE_PLAYERS, player, playerKeyFor(this.worldId, player.playerId));
    // A aba pode ter sido ocultada durante a gravação deste lote. Não
    // substituir uma posição mais recente pela foto do início do autosave.
    const latest = this.readEmergency(player.playerId);
    if (player.savedAt === undefined || (latest?.savedAt ?? 0) < player.savedAt) {
      this.writeEmergency(player);
    }
  }

  /**
   * Tile entities do mundo (baús e fornalhas com conteúdo).
   *
   * Ficam num registro só, fora dos chunks: são poucas dezenas por mundo e
   * embuti-las no formato de chunk obrigaria a subir a versão do save por uma
   * coisa que cabe em um `put`.
   */
  /**
   * Tile entities da **dimensão atual**.
   *
   * A chave é a de dimensão, não a do mundo: baú no Nether e baú na superfície
   * são listas diferentes. Com a chave única de antes, atravessar o portal
   * gravava a lista do Nether por cima da da superfície e o conteúdo de todo
   * baú de casa sumia (bug do M7, corrigido antes de sair).
   *
   * Para a superfície `dimensionIdFor` devolve o `worldId` puro, então mundo
   * salvo antes do M7 continua abrindo sem migração.
   */
  async saveTiles(tiles: readonly unknown[]): Promise<void> {
    await this.db.put(STORE_SETTINGS, tiles, `${this.chunkStoreId}.tiles`);
  }

  async loadTiles<T>(): Promise<T[]> {
    const stored = await this.db.get<T[]>(STORE_SETTINGS, `${this.chunkStoreId}.tiles`);
    return stored ?? [];
  }

  /** Veículos da dimensão atual — barco e carrinho (M7). Mesma regra de chave. */
  async saveVehicles(vehicles: readonly unknown[]): Promise<void> {
    await this.db.put(STORE_SETTINGS, vehicles, `${this.chunkStoreId}.vehicles`);
  }

  async loadVehicles<T>(): Promise<T[]> {
    const stored = await this.db.get<T[]>(STORE_SETTINGS, `${this.chunkStoreId}.vehicles`);
    return stored ?? [];
  }

  /** Bichos do jogador na dimensão atual (`game/herdsave.ts`). Mesma regra de chave. */
  async saveMobs(mobs: readonly unknown[]): Promise<void> {
    await this.db.put(STORE_SETTINGS, mobs, `${this.chunkStoreId}.mobs`);
  }

  async loadMobs<T>(): Promise<T[]> {
    return (await this.db.get<T[]>(STORE_SETTINGS, `${this.chunkStoreId}.mobs`)) ?? [];
  }

  /**
   * Itens no chão da dimensão atual (M10), achatados por `ItemEntities`.
   * Mesma regra de chave dos veículos: o monte da morte no Nether não aparece
   * na superfície.
   */
  /** Itens no chão: números por item e, no fim, os nomes (M15, ver `ItemEntities`). */
  async saveItems(items: readonly (number | string)[]): Promise<void> {
    await this.db.put(STORE_SETTINGS, items, `${this.chunkStoreId}.items`);
  }

  async loadItems(): Promise<(number | string)[]> {
    const stored = await this.db.get<(number | string)[]>(STORE_SETTINGS, `${this.chunkStoreId}.items`);
    return stored ?? [];
  }

  /**
   * Mapa explorado (M10): um registro por região, mais um índice com as chaves
   * de todas. Só a superfície tem mapa, então a chave é a do mundo.
   *
   * Por região, e não num registro só: o mapa pode chegar a 2 MB, e regravar
   * tudo a cada autosave por causa de uma região mudada seria o save inteiro
   * do mundo de novo. O índice existe para carregar sem busca por prefixo.
   */
  async saveMapRegions(
    changed: readonly (readonly [number, Uint8Array])[], forgotten: readonly number[],
    index: readonly number[],
  ): Promise<void> {
    for (const [key, bytes] of changed) {
      await this.db.put(STORE_SETTINGS, bytes, `${this.worldId}.map.${key}`);
    }
    for (const key of forgotten) await this.db.delete(STORE_SETTINGS, `${this.worldId}.map.${key}`);
    await this.db.put(STORE_SETTINGS, [...index], `${this.worldId}.map`);
  }

  async loadMapRegions(): Promise<[number, Uint8Array][]> {
    const index = await this.db.get<number[]>(STORE_SETTINGS, `${this.worldId}.map`);
    const out: [number, Uint8Array][] = [];
    for (const key of index ?? []) {
      const bytes = await this.db.get<Uint8Array>(STORE_SETTINGS, `${this.worldId}.map.${key}`);
      if (bytes !== undefined) out.push([key, bytes]);
    }
    return out;
  }

  /**
   * O registro do jogador, **o mais recente dos dois**.
   *
   * Antes o do IndexedDB vencia sempre e o de emergência era só o plano B para
   * quando ele não existisse. Mas os dois são escritos em momentos diferentes —
   * o do banco em `saveAll`, o de emergência ao sair da página — e fechar a aba
   * depois de jogar deixava o de emergência **mais novo**, com a posição e o
   * inventário atuais, enquanto o jogo carregava o do banco, parado na última
   * saída limpa. O jogador voltava para onde tinha saído da vez anterior.
   */
  async loadPlayer(playerId: string): Promise<PlayerSave | undefined> {
    const stored = await this.db.get<PlayerSave>(
      STORE_PLAYERS, playerKeyFor(this.worldId, playerId),
    );
    const emergency = this.readEmergency(playerId);
    if (stored === undefined) return emergency;
    if (emergency === undefined) return stored;
    return (emergency.savedAt ?? 0) > (stored.savedAt ?? 0) ? emergency : stored;
  }

  /**
   * Rede de segurança síncrona (doc 11 §3): `beforeunload` não espera o
   * IndexedDB, mas `localStorage` grava na hora. É pequeno o bastante para caber.
   */
  writeEmergency(player: PlayerSave): void {
    try {
      player.savedAt ??= Date.now();
      localStorage.setItem(
        LOCAL_KEY_PREFIX + this.worldId + '.' + player.playerId,
        JSON.stringify(player),
      );
    } catch {
      // Cota ou modo privado: seguir sem a rede de segurança.
    }
  }

  private readEmergency(playerId: string): PlayerSave | undefined {
    try {
      const raw = localStorage.getItem(LOCAL_KEY_PREFIX + this.worldId + '.' + playerId);
      if (raw === null) return undefined;
      return JSON.parse(raw) as PlayerSave;
    } catch {
      return undefined;
    }
  }

  clearEmergency(playerId: string): void {
    try {
      localStorage.removeItem(LOCAL_KEY_PREFIX + this.worldId + '.' + playerId);
    } catch {
      // nada a fazer
    }
  }
}

function orphanKey(storeId: string, cx: number, cz: number): string {
  return `${storeId}|${cx}|${cz}`;
}

/** Onde ficam os bytes de uma coluna que não abriu (M23). */
export function quarantineKey(storeId: string, cx: number, cz: number): string {
  return `${storeId}.corrupt.${cx}.${cz}`;
}

function chunkKey(cx: number, cz: number): number {
  return (cx & 0x3fffff) * 0x400000 + (cz & 0x3fffff);
}

/** `requestIdleCallback` com fallback — Safari antigo não tem. */
function idle(): Promise<void> {
  return new Promise<void>((resolve) => {
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void, options: { timeout: number }) => number })
      .requestIdleCallback;
    if (ric !== undefined) ric(() => resolve(), { timeout: 250 });
    else setTimeout(resolve, 0);
  });
}
