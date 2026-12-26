import type { CampaignState, Order, Placement, Side, TeamRecord } from '../../shared/index.ts';
import type { QuickChoice } from './quick.ts';

/** A battle is kept as its start and the player's orders: the same start and the same orders give the same battle. */
export interface SavedBattle {
  orders: { tick: number; order: Order }[];
  placement: Record<string, Placement> | undefined;
  tick: number;
  checksum: number;
}
export type SaveData =
  | { kind: 'quick'; choice: QuickChoice; teams: TeamRecord[]; platoons: Record<string, number> | undefined; battle: SavedBattle }
  | { kind: 'campaign'; state: CampaignState; battle?: { index: number; teams: TeamRecord[]; platoons: Record<string, number> | undefined; run: SavedBattle } };
export interface Save { id: string; name: string; when: number; about: string; data: SaveData }
export type SaveHead = Omit<Save, 'data'> & { kind: SaveData['kind'] };
/** The one the game keeps by itself. */
export const AUTO = 'auto';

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
  const db = await open();
  return new Promise((ok, no) => {
    const r = make(db.transaction('saves', mode).objectStore('saves'));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error ?? new Error('The saved game could not be read.'));
  });
}
export const readSave = (id: string): Promise<Save | undefined> => run('readonly', (s) => s.get(id) as IDBRequest<Save | undefined>);
export const removeSave = (id: string): Promise<unknown> => run('readwrite', (s) => s.delete(id));
export async function writeSave(save: Save): Promise<void> {
  await run('readwrite', (s) => s.put(save));
}
export async function listSaves(): Promise<SaveHead[]> {
  const all = await run('readonly', (s) => s.getAll() as IDBRequest<Save[]>);
  return all.map(({ data, ...head }) => ({ ...head, kind: data.kind })).sort((a, b) => b.when - a.when);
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
