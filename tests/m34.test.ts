/** M34 — conservação dos itens entre a tela, o save e o mundo. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemId, makeStack, type ItemStack } from '../src/data/items';
import { Player } from '../src/entity/player';
import { Container } from '../src/game/container';
import {
  CRAFT_RESULT, CRAFT_START, Inventory, MAIN_END, MAIN_START,
} from '../src/game/inventory';
import { insertOne } from '../src/game/itemflow';
import { SaveGame } from '../src/game/savegame';
import { Session } from '../src/game/session';
import { SaveDatabase } from '../src/save/db';
import { SaveManager } from '../src/save/savemanager';
import { clickContainer } from '../src/ui/containers/containerclick';
import { newWorldMeta } from '../src/ui/menuflow';
import { World } from '../src/world/world';

const diamond = itemId('diamond');
const planks = itemId('oak_planks');
const log = itemId('oak_log');
const tool = { ...makeStack(itemId('iron_pickaxe')), damage: 42, ench: 3, name: 'Mina' };
const named = (name: string, count = 1): ItemStack => ({ ...makeStack(planks, count), name });

function game(rows = new Map<string, unknown>()) {
  const db = {
    async get(store: string, key: unknown) {
      return structuredClone(rows.get(store + JSON.stringify(key)));
    },
    async put(store: string, value: unknown, key?: unknown) {
      rows.set(store + JSON.stringify(key), structuredClone(value));
    },
    async worldSize() { return 0; },
  };
  const meta = { ...newWorldMeta('Teste', '123', 'survival', 2), id: 'm34' };
  const manager = new SaveManager(db as unknown as SaveDatabase, meta.id);
  const player = new Player(1, 65, 1);
  const session = new Session(new World(123), player, {
    onDeath() {}, onPickup() {}, onOpenScreen() {},
    onDimensionChange(dimension) { save.switchDimension(dimension); },
  });
  const save = new SaveGame(manager, session, player, meta);
  return { rows, session, save, inv: session.inventory, work: session.workbench };
}

afterEach(() => vi.unstubAllGlobals());

describe('05 e 06 · salvar com a tela aberta', () => {
  it('preserva os dois diamantes guardados e os três no cursor sem fechar a mochila', async () => {
    const { inv, work, rows, save } = game();
    work.toggleInventory();
    inv.set(0, makeStack(diamond, 2));
    inv.set(1, makeStack(diamond, 3));
    inv.click(1, 'left');
    expect(await save.saveAll()).toBe(true);
    expect(work.openScreen).toBe('inventory');
    expect(inv.cursor?.count).toBe(3);
    expect(inv.countOf(diamond)).toBe(2);
    const next = game(rows);
    expect(await next.save.load()).toBe(true);
    expect(next.inv.countOf(diamond)).toBe(5);
    expect(next.inv.cursor).toBeNull();
    expect(next.save.snapshot().inTransit).toBeUndefined();
    await next.save.saveAll();
    const again = game(rows);
    await again.save.load();
    expect(again.inv.countOf(diamond)).toBe(5);
  });

  it('restaura a bancada pela cópia de emergência e não altera o retrato durante o save', async () => {
    const shelf = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => shelf.get(key) ?? null,
      setItem: (key: string, value: string) => shelf.set(key, value),
    });
    const { rows, work, save, inv } = game();
    await save.saveAll();
    work.setScreen('crafting', work.bench);
    work.bench.set(8, makeStack(log, 2));
    work.refreshCraftResult();
    inv.cursor = { ...tool };
    expect(inv.get(CRAFT_RESULT)?.count).toBe(4);
    const snapshot = save.snapshot();
    save.writeEmergency();
    expect(work.bench.get(8)?.count).toBe(2);
    work.bench.get(8)!.count--;
    inv.cursor.damage++;
    expect(snapshot.inTransit).toEqual([tool, makeStack(log, 2)]);
    expect(snapshot.inventory[CRAFT_RESULT * 3]).toBe(0);
    const next = game(rows);
    await next.save.load();
    expect(next.inv.countOf(log)).toBe(2);
    expect(next.inv.countOf(planks)).toBe(0);
    expect(next.inv.get(0)).toEqual(tool);
    expect(next.work.bench.isEmpty).toBe(true);
  });

  it('lê o formato anterior da grade 2×2 e descarta a prévia antiga', () => {
    const { save, inv } = game();
    inv.set(CRAFT_START, makeStack(log, 2));
    const saved = save.snapshot();
    expect(saved.inTransit).toBeUndefined();
    saved.inventory.splice(CRAFT_RESULT * 3, 3, planks, 4, 0);
    const next = game();
    next.save.restore(saved);
    expect(next.inv.countOf(log)).toBe(2);
    expect(next.inv.countOf(planks)).toBe(0);
    expect(next.inv.get(CRAFT_START)).toBeNull();
    expect(next.inv.get(CRAFT_RESULT)).toBeNull();
  });

  it('devolve as duas entradas da bigorna, sem criar a prévia nem cobrar níveis', async () => {
    const { rows, work, save, session } = game();
    work.setScreen('anvil', work.anvil);
    work.anvil.set(0, { ...tool });
    work.anvil.set(1, makeStack(itemId('iron_ingot'), 2));
    work.anvilName = 'Nova';
    work.refreshAnvil();
    expect(work.anvil.get(2)?.name).toBe('Nova');
    session.xp.setTotal(77);
    await save.saveAll();
    const next = game(rows);
    await next.save.load();
    expect(next.inv.get(0)).toEqual(tool);
    expect(next.inv.countOf(tool.item)).toBe(1);
    expect(next.inv.countOf(itemId('iron_ingot'))).toBe(2);
    expect(next.session.xp.total).toBe(77);
  });

  it('devolve a ferramenta e o lápis da mesa de encantamento', async () => {
    const { rows, work, save } = game();
    const lapis = itemId('lapis_lazuli');
    work.setScreen('enchanting', work.enchantTable);
    work.enchantTable.set(0, { ...tool });
    work.enchantTable.set(1, makeStack(lapis, 7));
    await save.saveAll();
    const next = game(rows);
    await next.save.load();
    expect(next.inv.get(0)).toEqual(tool);
    expect(next.inv.countOf(lapis)).toBe(7);
    expect(next.session.items.active).toBe(0);
  });

  it('na mochila cheia só a sobra cai aos pés do jogador, junto dos itens já no Nether', async () => {
    const { rows, session, save, work, inv } = game();
    session.enterDimension(1);
    expect(await save.saveAll()).toBe(true);
    session.items.spawn(4, 64, 1, makeStack(log));
    for (let i = 0; i < MAIN_END; i++) inv.set(i, makeStack(planks, 64));
    inv.set(0, makeStack(diamond, 63));
    inv.cursor = makeStack(diamond, 3);
    work.setScreen('crafting', work.bench);
    work.bench.set(8, { ...tool });
    expect(await save.saveAll()).toBe(true);
    const next = game(rows);
    await next.save.load();
    expect(next.session.world.dimension).toBe(1);
    expect(next.inv.countOf(diamond)).toBe(64);
    expect(next.session.items.active).toBe(3);
    expect(next.save.snapshot().inTransit).toBeUndefined();
    expect(await next.save.saveAll()).toBe(true);
    const again = game(rows);
    await again.save.load();
    const floor = again.session.items;
    expect(floor.active).toBe(3);
    const stacks: ItemStack[] = [];
    const one = makeStack(0);
    while (floor.takeOneIn(0, 64, 0, 2, 66, 2, one)) stacks.push({ ...one });
    expect(stacks).toHaveLength(3);
    expect(stacks.filter((s) => s.item === diamond)).toHaveLength(2);
    expect(stacks).toContainEqual(tool);
    expect(floor.active).toBe(1);
  });
});

describe('07 · só fabricar receitas inteiras', () => {
  it.each([0, 1, 2, 3, 4, 5, 7, 8, 12])('espaço disponível para tábuas = %i', (space) => {
    const { inv } = game();
    for (let i = 0; i < MAIN_END; i++) inv.set(i, makeStack(planks, 64));
    inv.set(0, makeStack(planks, 64 - space));
    inv.set(CRAFT_START, makeStack(log, 3));
    const before = structuredClone(inv.slots);
    const crafts = Math.floor(space / 4);
    inv.onChange = vi.fn();
    expect(inv.click(CRAFT_RESULT, 'left', { shift: true })).toBe(crafts > 0);
    expect(inv.countOf(planks)).toBe(MAIN_END * 64 - space + 4 * crafts);
    expect(inv.get(CRAFT_START)?.count ?? 0).toBe(3 - crafts);
    if (crafts === 0) {
      expect(inv.slots).toEqual(before);
      expect(inv.onChange).not.toHaveBeenCalled();
    }
  });

  it('soma vagas na barra e na mochila sem contar uma pilha com nome', () => {
    const { inv, work } = game();
    for (let i = 0; i < MAIN_END; i++) inv.set(i, makeStack(planks, 64));
    inv.set(0, makeStack(planks, 62));
    inv.set(1, named('Casa', 4));
    inv.set(MAIN_START, makeStack(planks, 62));
    work.setScreen('crafting', work.bench);
    work.bench.set(7, makeStack(log, 2));
    work.refreshCraftResult();
    expect(inv.click(CRAFT_RESULT, 'left', { shift: true })).toBe(true);
    expect(inv.get(0)?.count).toBe(64);
    expect(inv.get(MAIN_START)?.count).toBe(64);
    expect(inv.get(1)).toEqual(named('Casa', 4));
    expect(work.bench.get(7)?.count).toBe(1);
  });

  it('mantém os metadados de uma receita e não troca nem descarta a prévia', () => {
    const inv = new Inventory();
    inv.set(CRAFT_RESULT, { ...named('Casa', 4), ench: 2, damage: 1 });
    inv.takeResult = () => { inv.slots[CRAFT_RESULT] = null; };
    expect(inv.click(CRAFT_RESULT, 'left', { hotbarKey: 0 })).toBe(false);
    expect(inv.dropFrom(CRAFT_RESULT, true)).toBe(false);
    inv.cursor = named('Ponte');
    expect(inv.click(CRAFT_RESULT, 'left')).toBe(false);
    expect(inv.click(CRAFT_RESULT, 'left', { shift: true })).toBe(true);
    expect(inv.get(0)).toEqual({ ...named('Casa', 4), ench: 2, damage: 1 });
    expect(inv.cursor).toEqual(named('Ponte'));
  });

  it('o livro devolve uma única vez a pilha original se faltar ingrediente', () => {
    const { inv, work } = game();
    const stack = { ...named('Casa'), ench: 2 };
    inv.set(0, { ...stack });
    expect(work.autoFillRecipe({
      resultItem: itemId('stick'), resultCount: 4, width: 1, height: 2,
      cells: [[planks], [planks]], shapeless: false,
    })).toBe(false);
    expect(inv.countOf(planks)).toBe(1);
    expect(inv.get(0)).toEqual(stack);
    expect(inv.get(CRAFT_START)).toBeNull();
  });
});

describe('08 · uma regra para juntar pilhas', () => {
  it.each(['left', 'right'] as const)('preserva os nomes com %s na mochila e no baú', (button) => {
    const inv = new Inventory();
    inv.set(0, named('Casa', 3));
    inv.set(1, named('Ponte', 2));
    inv.click(0, 'left');
    inv.click(1, button);
    expect(inv.get(1)).toEqual(named('Casa', 3));
    expect(inv.cursor).toEqual(named('Ponte', 2));
    const chest = new Container('chest', 2, 0, 0, 0);
    chest.set(0, named('Casa', 4));
    clickContainer(inv, chest, 'chest', 0, button, false);
    expect(chest.get(0)).toEqual(named('Ponte', 2));
    expect(inv.cursor).toEqual(named('Casa', 4));
  });

  it.each([{ name: 'Ponte' }, { ench: 1 }, { damage: 1 }, { item: log }])(
    'respeita a diferença de %o no duplo clique, arraste e Shift', (different) => {
      const inv = new Inventory();
      const other = { ...named('Casa', 2), ...different };
      inv.cursor = named('Casa', 4);
      inv.set(0, { ...other });
      inv.set(1, { ...named('Casa', 2), ench: 0 });
      inv.doubleClick();
      expect(inv.cursor.count).toBe(6);
      inv.distribute([0, 1], 'right');
      expect(inv.get(0)).toEqual(other);
      expect(inv.get(1)?.count).toBe(1);
      inv.set(MAIN_START, { ...other });
      inv.set(MAIN_START + 1, named('Casa'));
      inv.click(1, 'left', { shift: true });
      expect(inv.get(MAIN_START)).toEqual(other);
      expect(inv.get(MAIN_START + 1)?.count).toBe(2);
    },
  );

  it('baú, funil e transferência rápida só completam a pilha de mesmo nome', () => {
    const chest = new Container('chest', 2, 0, 0, 0);
    chest.set(0, named('Ponte'));
    chest.set(1, named('Casa', 60));
    expect(chest.giveStack(named('Casa', 4))).toBe(0);
    expect(insertOne(chest, named('Casa'), 'above')).toBe(false);
    expect(insertOne(chest, named('Ponte'), 'above')).toBe(true);
    const inv = new Inventory();
    inv.set(0, named('Ponte'));
    clickContainer(inv, chest, 'chest', 1, 'left', true);
    expect(inv.get(0)?.count).toBe(1);
    expect(inv.get(1)).toMatchObject(named('Casa', 64));
    expect(chest.get(0)).toEqual(named('Ponte', 2));
  });
});
