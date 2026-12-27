import type { CampaignState, Order, PendingBattle, Placement, Side, TeamRecord } from '../../shared/index.ts';
import type { QuickChoice } from './quick.ts';

/** A battle is kept as its start and the player's orders: the same start and the same orders give the same battle. */
export interface SavedBattle {
  orders: { tick: number; order: Order }[];
  placement: Record<string, Placement> | undefined;
  tick: number;
  /** null = nobody has seen this moment, so there is nothing to compare with. */
  checksum: number | null;
}
export type SaveData =
  | { kind: 'quick'; choice: QuickChoice; teams: TeamRecord[]; platoons: Record<string, number> | undefined; against?: TeamRecord[] | undefined; battle: SavedBattle }
  | { kind: 'campaign'; state: CampaignState; queue: PackedBattle[]; battle?: { teams: TeamRecord[]; platoons: Record<string, number> | undefined; run: SavedBattle } };
/** A battle of the campaign without its map, which is large and can be built again from its name. */
export type PackedBattle = Omit<PendingBattle, 'setup'> & { map: string; setup: Omit<PendingBattle['setup'], 'map'> };
export function packBattle(b: PendingBattle): PackedBattle {
  const { map, ...setup } = b.setup;
  return { ...b, map: map.id, setup };
}
export interface Save { id: string; name: string; when: number; about: string; data: SaveData }
/** What the list of saved games shows. `where` = the battle map, or the campaign with its front line. */
export type SaveHead = Omit<Save, 'data'> & { kind: SaveData['kind']; where: { map?: string; area?: { def: string; holders: CampaignState['holders']; player: Side } } };
const whereOf = (d: SaveData): SaveHead['where'] => (d.kind === 'quick' ? { map: d.choice.map } : d.battle && d.queue[0] ? { map: d.queue[0].map } : { area: { def: d.state.def, holders: d.state.holders, player: d.state.player } });
/** What the game keeps by itself: one battle, and one place for every campaign, so that a battle in between costs nobody his campaign. */
export const AUTO = 'auto';
export const autoSlot = (data: SaveData): string => (data.kind === 'campaign' ? campaignSlot(data.state.def) : AUTO);
export const campaignSlot = (id: string): string => `${AUTO}-${id}`;
export const isAuto = (id: string): boolean => id === AUTO || id.startsWith(`${AUTO}-`);

/** Why nothing can be kept, in words for the player. Known after the first try, null when all is well. */
let trouble: string | null = null;
export const cannotKeep = (): string | null => trouble;
const reason = (e: unknown): string => ((e as DOMException | null)?.name === 'QuotaExceededError' ? 'There is no room left on this computer, so the game cannot keep anything.'
  : 'This browser does not let the game keep anything. A private window is the most common reason.');

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('contested-ground', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error ?? new Error('The browser does not allow saved games here.'));
  });
  return opening;
}
async function run<T>(mode: IDBTransactionMode, make: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  try {
    const db = await open();
    const out = await new Promise<T>((ok, no) => {
      const all = db.transaction('saves', mode);
      const r = make(all.objectStore('saves'));
      // Something is only kept when the whole is finished: a full disk says so at the very end.
      all.oncomplete = () => ok(r.result);
      all.onabort = all.onerror = () => no(all.error ?? r.error ?? new Error('The saved game could not be read.'));
    });
    if (mode === 'readwrite') { trouble = null; stay(); }
    return out;
  } catch (e) {
    trouble = reason(e);
    opening = null;
    throw e;
  }
}
let asked = false;
/** Browsers throw away what pages keep when room is short, unless a page has asked them not to. Those that would ask the player are left alone. */
function stay(): void {
  if (asked || !('userAgentData' in navigator)) return;
  asked = true;
  void navigator.storage?.persist?.().catch(() => undefined);
}
export const readSave = (id: string): Promise<Save | undefined> => run('readonly', (s) => s.get(id) as IDBRequest<Save | undefined>);
export const removeSave = (id: string): Promise<unknown> => run('readwrite', (s) => s.delete(id));
export async function writeSave(save: Save): Promise<void> {
  await run('readwrite', (s) => s.put(save));
}
export async function listSaves(): Promise<SaveHead[]> {
  const all = await run('readonly', (s) => s.getAll() as IDBRequest<Save[]>);
  return all.map(({ data, ...head }) => ({ ...head, kind: data.kind, where: whereOf(data) })).sort((a, b) => b.when - a.when);
}

const MARK = 'contested-ground save 1';
export function exportSave(save: Save): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ mark: MARK, save })], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${save.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'Contested Ground'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function importSave(file: File): Promise<Save> {
  let read: { mark?: string; save?: Save };
  try {
    read = JSON.parse(await file.text()) as typeof read;
  } catch {
    throw new Error('This file is not a saved game.');
  }
  if (read.mark !== MARK || !read.save?.data?.kind) throw new Error('This file is not a saved game from Contested Ground.');
  const save = { ...read.save, id: newId() };
  await writeSave(save);
  return save;
}
export const newId = (): string => `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
export const playerOrders = (log: { tick: number; side: Side; order: Order }[], side: Side): SavedBattle['orders'] => log.filter((l) => l.side === side).map(({ tick, order }) => ({ tick, order }));
