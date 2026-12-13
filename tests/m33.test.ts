/** Regressões da revisão de 13/12/2026 (M33). */
import { expect, it, vi } from 'vitest';
import { itemId } from '../src/data/items';
import { quarantineKey, SaveManager } from '../src/save/savemanager';
import { SaveGame } from '../src/game/savegame';
import { Session } from '../src/game/session';
import { Player } from '../src/entity/player';
import { World } from '../src/world/world';
import { ChunkColumn } from '../src/world/chunk';
import { BLOCK_BY_NAME, makeState, AIR } from '../src/data/blocks';
import { newWorldMeta } from '../src/ui/menuflow';
import { dimensionIdFor, SaveDatabase, STORE_CHUNKS, STORE_WORLDS, STORE_SETTINGS } from '../src/save/db';
import { importWorld, packArchive, unpackArchive, ARCHIVE_VERSION } from '../src/save/archive';
import { serializeChunk } from '../src/save/serialize';
import { DIM_NETHER } from '../src/data/dimensions';

const gold = makeState(BLOCK_BY_NAME.get('gold_block')!.id);
const chest = { kind: 'chest', x: 1, y: 65, z: 1, slots: [itemId('diamond'), 3, 0] };

function column() {
  const c = new ChunkColumn(0, 0);
  c.setBlock(2, 60, 2, gold);
  c.modified = true;
  return c;
}
function fakeDb() {
  const rows = new Map<string, unknown>();
  const chunks = new Map<string, Uint8Array>();
  return {
    rows, chunks,
    async put(store: string, value: unknown, key?: unknown) {
      rows.set(store + '/' + JSON.stringify(key), structuredClone(value));
    },
    async get(store: string, key: unknown) {
      return structuredClone(rows.get(store + '/' + JSON.stringify(key)));
    },
    async delete(store: string, key: unknown) {
      rows.delete(store + '/' + JSON.stringify(key));
    },
    async getAll() { return []; },
    async putChunks(id: string, entries: readonly [number, number, Uint8Array][]) {
      for (const [x, z, data] of entries) chunks.set([id, x, z].join('/'), data.slice());
    },
    async getChunk(id: string, x: number, z: number) { return chunks.get([id, x, z].join('/')); },
    async worldSize() { return 0; },
  };
}
function game(db = fakeDb()) {
  const meta = { ...newWorldMeta('Teste', '123', 'survival', 2), id: 'teste' };
  const manager = new SaveManager(db as unknown as SaveDatabase, meta.id);
  const player = new Player(1, 65, 1);
  const world = new World(123);
  const session = new Session(world, player, {
    onDeath() {}, onPickup() {}, onOpenScreen() {},
    onDimensionChange(d) { save.switchDimension(d); },
  });
  const onError = vi.fn();
  const onSaved = vi.fn();
  const save = new SaveGame(manager, session, player, meta, { onError, onSaved });
  save.attach();
  return { db, manager, save, session, inv: session.inventory, meta, onError, onSaved };
}

it('01 preserva a edição feita enquanto o lote anterior grava', async () => {
  const { db, manager } = game();
  const c = column();
  manager.markDirty(c);
  const write = db.putChunks.bind(db);
  vi.spyOn(db, 'putChunks').mockImplementationOnce(async (id, batch) => {
    c.setBlock(2, 60, 2, AIR);
    manager.markDirty(c);
    await write(id, batch);
  });
  await manager.flush();
  await manager.flush();
  expect((await manager.loadChunk(0, 0))?.getBlock(2, 60, 2)).toBe(AIR);
});

it('02 uma coluna descarregada continua disponível antes do fim da gravação', async () => {
  const { manager } = game();
  const pending = manager.saveAndForget(column());
  const back = await manager.loadChunk(0, 0);
  await pending;
  expect(back?.getBlock(2, 60, 2)).toBe(gold);
});

it('02 sair espera a descarga e grava a edição do retorno por último', async () => {
  const { save, manager, db } = game();
  let release!: () => void;
  let started!: () => void;
  const writing = new Promise<void>((resolve) => { started = resolve; });
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const write = db.putChunks.bind(db);
  vi.spyOn(db, 'putChunks').mockImplementationOnce(async (id, batch) => {
    started();
    await wait;
    await write(id, batch);
  });
  save.unloadChunk(column());
  await writing;
  const back = (await manager.loadChunk(0, 0))!;
  expect(back.getBlock(2, 60, 2)).toBe(gold);
  back.setBlock(2, 60, 2, AIR);
  manager.markDirty(back);
  const leaving = save.saveAll();
  release();
  expect(await leaving).toBe(true);
  expect((await game(db).save.loadChunk(0, 0))?.getBlock(2, 60, 2)).toBe(AIR);
});

it('03 falha ao gravar a superfície não pode devolver superfície no Nether', async () => {
  const { manager, db, save, session, onError } = game();
  await manager.saveAndForget(column());
  vi.spyOn(db, 'put').mockRejectedValueOnce(new Error('falha ao gravar baús'));
  session.enterDimension(DIM_NETHER);
  await expect(save.loadChunk(0, 0)).rejects.toThrow();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(save.blocked).toBe(true);
  save.retrySwitch();
  expect(await save.loadChunk(0, 0)).toBeNull();
  expect(save.blocked).toBe(false);
  session.enterDimension(0);
  expect((await save.loadChunk(0, 0))?.getBlock(2, 60, 2)).toBe(gold);
});

it('03 repete só a leitura se a origem já foi salva', async () => {
  const { db, manager, session, save } = game();
  const key = dimensionIdFor('teste', DIM_NETHER) + '.tiles';
  await db.put(STORE_SETTINGS, [chest], key);
  vi.spyOn(manager, 'loadTiles').mockRejectedValueOnce(new Error('falha no destino'));
  const write = vi.spyOn(manager, 'saveTiles');
  session.enterDimension(DIM_NETHER);
  await expect(save.loadChunk(0, 0)).rejects.toThrow();
  save.retrySwitch();
  await save.loadChunk(0, 0);
  expect(write).toHaveBeenCalledTimes(1);
  expect(session.tiles.saved[0].get(0)?.count).toBe(3);
  expect(await db.get(STORE_SETTINGS, key)).toEqual([chest]);
});

it('04 repete a gravação do mapa depois de uma falha transitória', async () => {
  const { session, manager, save, onError } = game();
  session.world.addChunk(column());
  session.journal.map.explore(session.world, 2, 2);
  expect(session.journal.map.dirty.size).toBe(1);
  vi.spyOn(manager, 'saveMapRegions').mockRejectedValueOnce(new Error('sem espaço'));
  expect(await save.saveAll()).toBe(false);
  expect(onError).toHaveBeenCalled();
  expect(await save.saveAll()).toBe(true);
  expect(await manager.loadMapRegions()).toHaveLength(1);
});

it('04 repete também a exclusão de uma região esquecida', async () => {
  const { session, manager, db, save } = game();
  await manager.saveMapRegions([[42, new Uint8Array([1])]], [], [42]);
  session.journal.map.forgotten.add(42);
  vi.spyOn(db, 'delete').mockRejectedValueOnce(new Error('ocupado'));
  expect(await save.saveAll()).toBe(false);
  expect(session.journal.map.forgotten.has(42)).toBe(true);
  expect(await save.saveAll()).toBe(true);
  expect(await db.get(STORE_SETTINGS, 'teste.map.42')).toBeUndefined();
  expect(await manager.loadMapRegions()).toEqual([]);
});

it('09 não aceita um arquivo v3 cortado antes do diário', () => {
  const { meta } = game();
  const data = packArchive({ meta, version: ARCHIVE_VERSION, players: [], dimensions: [],
    items: [{ dimension: 0, items: [1, 2, 3] }] });
  const offset = Buffer.from(data).lastIndexOf('[{"dimension"');
  expect(offset).toBeGreaterThan(0);
  expect(() => unpackArchive(data.slice(0, offset - 1))).toThrow();
});

it('10 importação interrompida não deixa colunas órfãs', async () => {
  const { meta } = game();
  const data = packArchive({ meta, version: ARCHIVE_VERSION, players: [],
    dimensions: [{ dimension: 0, tiles: [], vehicles: [], chunks: [
      { cx: 0, cz: 0, data: new Uint8Array([0, ...serializeChunk(column())]) },
    ] }] });
  const db = new SaveDatabase();
  const writes: string[] = [];
  const tx = {
    onabort: null as (() => void) | null,
    abort: vi.fn(() => tx.onabort?.()),
    objectStore: (name: string) => ({
      put() {
        writes.push(name);
        if (name === STORE_WORLDS) throw new Error('sem espaço');
      },
    }),
  };
  const transaction = vi.fn(() => tx);
  vi.spyOn(db, 'getAll').mockResolvedValue([]);
  vi.spyOn(db, 'open').mockResolvedValue({ transaction } as unknown as IDBDatabase);
  await expect(importWorld(db, data)).rejects.toThrow('sem espaço');
  expect(writes).toEqual([STORE_CHUNKS, STORE_WORLDS]);
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(tx.abort).toHaveBeenCalledTimes(1);
});

it('11 uma coluna sem os dados de blocos aciona a quarentena', async () => {
  const { db, manager } = game();
  const truncated = new Uint8Array([0, ...serializeChunk(column()).slice(0, 18)]);
  await db.putChunks('teste', [[0, 0, truncated]]);
  const onCorrupt = vi.fn();
  manager.onCorrupt = onCorrupt;
  vi.spyOn(db, 'put').mockRejectedValueOnce(new Error('sem espaço'));
  await expect(manager.loadChunk(0, 0)).rejects.toThrow('sem espaço');
  expect(onCorrupt).not.toHaveBeenCalled();
  expect(await manager.loadChunk(0, 0)).toBeNull();
  expect(await db.get(STORE_SETTINGS, quarantineKey('teste', 0, 0))).toEqual(truncated);
  expect(onCorrupt).toHaveBeenCalled();
});

it('12 ocultar a aba durante a falha não apaga os três diamantes do baú', async () => {
  const { db, save, manager, session } = game();
  const key = 'teste.tiles';
  await db.put(STORE_SETTINGS, [chest], key);
  vi.spyOn(manager, 'loadTiles').mockRejectedValueOnce(new Error('leitura interrompida'));
  const emergency = vi.spyOn(manager, 'writeEmergency');
  await expect(save.load()).rejects.toThrow('leitura interrompida');
  save.writeEmergency();
  expect(emergency).not.toHaveBeenCalled();
  expect(await save.saveAll()).toBe(false);
  expect(await db.get(STORE_SETTINGS, key)).toEqual([chest]);
  await save.load();
  expect(session.tiles.saved[0].get(0)).toMatchObject({ item: itemId('diamond'), count: 3 });
  expect(await save.saveAll()).toBe(true);
  expect(await manager.loadTiles()).toMatchObject([chest]);
});

it('12 um lote antigo não substitui a posição salva ao ocultar a aba', async () => {
  const { save, manager, session } = game();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(12345);
  const shelf = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => shelf.get(key) ?? null,
    setItem: (key: string, value: string) => shelf.set(key, value),
  });
  try {
    vi.spyOn(manager, 'flush').mockImplementationOnce(async () => {
      session.player.setPosition(40, 70, 9);
      save.writeEmergency();
      return true;
    });
    expect(await save.saveAll()).toBe(true);
    expect((await manager.loadPlayer('local'))?.x).toBe(40);
    session.player.setPosition(41, 70, 9);
    expect(await save.saveAll()).toBe(true);
    expect((await manager.loadPlayer('local'))?.x).toBe(41);
  } finally {
    clock.mockRestore();
    vi.unstubAllGlobals();
  }
});

it('13 tenta abrir o banco de novo depois de uma falha transitória', async () => {
  const open = vi.fn(() => {
    const request = { error: new Error('temporário'), onerror: () => {} };
    queueMicrotask(() => request.onerror());
    return request;
  });
  vi.stubGlobal('indexedDB', { open });
  try {
    const db = new SaveDatabase();
    await expect(db.open()).rejects.toThrow('temporário');
    await expect(db.open()).rejects.toThrow('temporário');
    expect(open).toHaveBeenCalledTimes(2);
  } finally { vi.unstubAllGlobals(); }
});

it('14 não anuncia sucesso se apenas as colunas falharam', async () => {
  const { manager, db, save, onError, onSaved } = game();
  manager.markDirty(column());
  vi.spyOn(db, 'putChunks').mockRejectedValue(new Error('falha no lote'));
  expect(await save.saveAll()).toBe(false);
  expect(onError).toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
});
