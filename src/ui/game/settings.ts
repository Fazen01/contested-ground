import type { Quality } from '../../shared/index.ts';

/** What the player has chosen for this computer. Kept in the browser, separate from saved games. */
export interface Settings {
  quality: Quality;
  scale: number;
  volume: { master: number; battle: number; voices: number; ambient: number; ui: number };
  /** Go back to normal speed when something important happens. */
  slowDown: boolean;
  /** Pause as soon as the enemy is first seen. */
  pauseOnContact: boolean;
  edgeScroll: boolean;
  /** What two fingers on a touchpad do. Pinching always zooms. */
  fingers: 'zoom' | 'move';
  /** Dark stains where men were hit. */
  blood: boolean;
  /** Always show the names of own teams on the map. */
  names: boolean;
  /** Which notes pop up on the map during a battle: all, only when a team asks something, or none. The list of reports always has them all. */
  notes: 'all' | 'asked' | 'none';
  lessonDone: boolean;
  /** Show how fast the picture is drawn. */
  fps: boolean;
  /** Army screen: the team in the field, instead of drawings of their weapons. */
  stage: boolean;
  /** Notes for new players during a battle, and which have been given. */
  advice: boolean;
  told: string[];
}
const KEY = 'contested-ground.settings';
const DEFAULTS: Settings = {
  quality: 'medium', scale: 1, volume: { master: 0.8, battle: 0.9, voices: 0.8, ambient: 0.55, ui: 0.5 },
  slowDown: true, pauseOnContact: true, edgeScroll: false, fingers: 'zoom', blood: true, names: true, notes: 'all', lessonDone: false, fps: false, stage: true, advice: true, told: [],
};

function read(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return { ...DEFAULTS, ...saved, volume: { ...DEFAULTS.volume, ...saved.volume } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}
export const settings: Settings = read();

export function saveSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch { /* A browser that refuses storage still plays. */ }
  applySettings();
}
export function applySettings(): void {
  document.documentElement.style.setProperty('--scale', String(settings.scale));
}
