import { h } from './dom.ts';

/** What is printed on the keys of this keyboard, by the place of the key. The game goes by the place, so that W A S D is a cross on every keyboard. */
const printed = new Map<string, string>();
/** Asks the browser once. Without an answer the names are those of an American keyboard. */
export async function learnKeys(): Promise<void> {
  const layout = await (navigator as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().catch(() => undefined);
  for (const [code, name] of layout ?? []) if (/^Key[A-Z]$/.test(code) && /^\S$/u.test(name)) printed.set(code, name.toUpperCase());
}
export const keyName = (key: string): string => printed.get(`Key${key}`) ?? key;
/** The picture of a key: "M", "Shift", "F1". */
export const keyCap = (key: string): HTMLElement => h('kbd', null, keyName(key));
