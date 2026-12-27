import type { Contact, OrderKind, TeamKind } from '../../shared/index.ts';
import { svg } from './dom.ts';

/**
 * Drawn for this game. Team symbols follow the logic of 1940s map symbols: a box, and inside it what the team fights with.
 * All are plain lines, so the same drawing works as SVG in the panels and as Path2D on the map.
 */
type Glyph = { line?: string; fill?: string };

/** Inside a 28 x 18 box with its corner at 0,0. */
/** `autoRifle` = infantry whose fire comes from automatic weapons: BAR teams and submachine-gun squads. */
export type Sign = TeamKind | 'autoRifle' | 'unknown';
export const TEAM_GLYPHS: Record<Sign, Glyph> = {
  rifle: { line: 'M0 0 28 18M28 0 0 18' },
  autoRifle: { line: 'M0 0 28 18M28 0 0 18M14 18v-4.800' },
  machineGun: { line: 'M14 15V3M10.5 6.5 14 3l3.5 3.5M9.5 15h9M11 11.5h6' },
  mortar: { line: 'M14 11V2.5M11.2 5 14 2.3 16.8 5M17.2 13.4a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0' },
  antiTank: { line: 'M0 18 14 1.5 28 18' },
  gun: { line: 'M14 15.5v-13M8.5 6v7M19.5 6v7M8.5 9.5h11' },
  engineer: { line: 'M6.5 13V5.5h15V13M14 5.5V13' },
  scout: { line: 'M0 18 28 0' },
  sniper: { line: 'M14 2.8v4M14 11.2v4M7.8 9h4M16.2 9h4', fill: 'M15.3 9a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0' },
  medic: { fill: 'M12.2 3h3.6v4.2h4.2v3.6h-4.2V15h-3.6v-4.2H8V7.2h4.2z' },
  vehicle: { line: 'M9.5 4.5h9a4.5 4.5 0 0 1 0 9h-9a4.5 4.5 0 0 1 0-9' },
  platoonHq: { line: 'M0 5.5h28', fill: 'M12.2 11.8a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0' },
  companyHq: { line: 'M0 5.5h28', fill: 'M7.7 11.8a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0M16.7 11.8a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0' },
  unknown: { line: 'M11 6.6C11 4.7 12.3 3.7 14 3.7s3 1 3 2.6c0 2.3-3 2.2-3 4.7', fill: 'M15 14a1 1 0 1 1-2 0 1 1 0 0 1 2 0' },
};
export const GUESS_KIND: Record<Contact['guess'], TeamKind | 'unknown'> = {
  infantry: 'rifle', machineGun: 'machineGun', gun: 'antiTank', mortar: 'mortar', vehicle: 'vehicle', tank: 'vehicle', unknown: 'unknown',
};
export const GUESS_WORDS: Record<Contact['guess'], string> = {
  infantry: 'Infantry', machineGun: 'Machine gun', gun: 'Gun', mortar: 'Mortar', vehicle: 'Vehicle', tank: 'Tank', unknown: 'Enemy',
};

export function teamSymbol(kind: Sign, cls = ''): SVGSVGElement {
  const g = TEAM_GLYPHS[kind];
  return svg(`<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M0 0h28v18H0z"/>${g.line ? `<path d="${g.line}"/>` : ''}</g>${
    g.fill ? `<path fill="currentColor" d="${g.fill}"/>` : ''}`, '-1 -1 30 20', `symbol ${cls}`);
}

const ORDER_GLYPHS: Record<OrderKind, Glyph> = {
  move: { line: 'M4 12h14M12.5 6.5 18.5 12l-6 5.5' },
  fast: { line: 'M3 12h16M8 6.5l6 5.5-6 5.5M14 6.5l6 5.5-6 5.5' },
  sneak: { line: 'M3 20h18M4 13.5c2-3 4-3 6 0s4 3 6 0l2-2.5M14 10.5l4.3-.4.5 4.3' },
  advance: { line: 'M4 7.5h9M9.5 4 13.5 7.5 9.5 11M10 16.5h9M15.5 13l4 3.5-4 3.5M4 16.5h2.5' },
  fire: { line: 'M12 3v5M12 16v5M3 12h5M16 12h5M17.5 12a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0', fill: 'M13.2 12a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0' },
  smoke: { line: 'M7 18a3.5 3.5 0 0 1-.6-6.95 3.3 3.3 0 0 1 3-4.3 4.2 4.2 0 0 1 7.7 1.1 3.5 3.5 0 0 1 3.4 3.6M10 18h5M18 18h2.5M7.5 21h8' },
  hold: { line: 'M5 8.5a10 10 0 0 1 14 0M7.5 13.5v5h9v-5M12 11v7.5' },
  ambush: { line: 'M3 13c2.5 3.6 5.5 5.3 9 5.3s6.5-1.7 9-5.3M6.3 16.2l-1.6 2.5M12 18.3v3M17.7 16.2l1.6 2.5M12 11V3.5M9.3 6 12 3.3 14.7 6' },
  assault: { line: 'M3 12h9M8.5 8l4 4-4 4M14 4.5h6.5v15H14' },
  fallBack: { line: 'M12 4v12M6.5 11 12 16.5 17.5 11M5 20.5h14' },
  cancel: { line: 'M6 6l12 12M18 6 6 18' },
};
const GLYPHS = {
  pause: { fill: 'M7 5h3.4v14H7zM13.6 5H17v14h-3.4z' },
  play: { fill: 'M8 5l11 7-11 7z' },
  play2: { fill: 'M4 6l8 6-8 6zM12 6l8 6-8 6z' },
  wait: { fill: 'M3 6l6 6-6 6zM10 6l6 6-6 6zM17.4 6H20v12h-2.6z' },
  play4: { fill: 'M2 7l6 5-6 5zM9 7l6 5-6 5zM16 7l6 5-6 5z' },
  eye: { line: 'M2.5 12C5 7.8 8.2 5.7 12 5.7s7 2.1 9.5 6.3c-2.5 4.2-5.7 6.3-9.5 6.3S5 16.2 2.5 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0' },
  flare: { line: 'M12 21v-8M12 3v2.5M5.5 5.5l1.8 1.8M18.5 5.5l-1.8 1.8M4 11.5h2.5M17.5 11.5H20', fill: 'M14.5 10.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0' },
  menu: { line: 'M4 7h16M4 12h16M4 17h16' },
  sheet: { line: 'M3.5 5.5 9 3.5l6 2 5.5-2v15L15 20.5l-6-2-5.5 2zM9 3.5v15M15 5.5v15' },
  reports: { line: 'M5.500 3.500h13v17h-13zM9 8h6M9 12h6M9 16h3.500' },
  man: { fill: 'M12 3.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6M6.5 20v-4.5c0-3 2-4.5 5.5-4.5s5.5 1.5 5.5 4.5V20z' },
  skull: { line: 'M12 3v18M6.5 9h11' },
  cross: { fill: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z' },
  flag: { line: 'M6 21V4M6 4.5h12l-3 4 3 4H6' },
  clock: { line: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0M12 7v5.3l3.5 2' },
  back: { line: 'M20 12H5M10.5 6.5 5 12l5.5 5.5' },
  plus: { line: 'M12 5v14M5 12h14' },
  minus: { line: 'M5 12h14' },
  warning: { line: 'M12 4 21.5 20H2.5zM12 10v4.5M12 16.8v.7' },
  shells: { line: 'M7 20V10c0-3 1-5 2.5-7 1.5 2 2.5 4 2.5 7v10zM15 20v-7c0-2 .7-3.5 1.8-5 1.1 1.5 1.8 3 1.8 5v7zM7 16.5h5' },
  sun: { line: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7' },
  moon: { line: 'M19.5 14.2A8 8 0 1 1 10 4.3a6.3 6.3 0 0 0 9.5 9.9' },
  cloud: { line: 'M7 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.5-1 4.5 4.5 0 0 1 .4 9z' },
  rain: { line: 'M7 14.5a3.8 3.8 0 0 1-.4-7.6 5.5 5.5 0 0 1 10.5-.8 4.2 4.2 0 0 1 .4 8.4M9 16l-1.5 4M13 16l-1.5 4M17 16l-1.5 4' },
  fog: { line: 'M4 8h16M6 12h14M4 16h13M8 20h10M8 4h9' },
  snow: { line: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9' },
  sound: { line: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' },
  full: { line: 'M4 9.500V4h5.500M14.500 4H20v5.500M20 14.500V20h-5.500M9.500 20H4v-5.500' },
  replay: { line: 'M5 5v5h5M5.5 10a7.5 7.5 0 1 1-1 5' },
  join: { line: 'M3.5 6c5.500 0 6 6 10.500 6M3.5 18c5.500 0 6-6 10.500-6h6M16.800 8.500 20.300 12l-3.500 3.500' },
  star: { fill: 'M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7z' },
} satisfies Record<string, Glyph>;
export type IconName = keyof typeof GLYPHS;

const draw = (g: Glyph, cls: string) => svg(`${g.line ? `<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="${g.line}"/>` : ''}${
  g.fill ? `<path fill="currentColor" d="${g.fill}"/>` : ''}`, '0 0 24 24', `icon ${cls}`);
export const orderIcon = (kind: OrderKind, cls = '') => draw(ORDER_GLYPHS[kind], cls);
export const icon = (name: IconName, cls = '') => draw(GLYPHS[name], cls);

const paths = new Map<string, { line?: Path2D; fill?: Path2D }>();
function path2d(key: string, g: Glyph) {
  let p = paths.get(key);
  if (!p) {
    p = { ...(g.line && { line: new Path2D(g.line) }), ...(g.fill && { fill: new Path2D(g.fill) }) };
    paths.set(key, p);
  }
  return p;
}
/** The same symbols on a canvas, centred on x,y. The caller sets colours. */
export function paintTeamGlyph(ctx: CanvasRenderingContext2D, kind: Sign, x: number, y: number, width: number): void {
  const p = path2d(`t-${kind}`, TEAM_GLYPHS[kind]);
  const s = width / 28;
  ctx.save();
  ctx.translate(x - width / 2, y - 9 * s);
  ctx.scale(s, s);
  if (p.line) ctx.stroke(p.line);
  if (p.fill) ctx.fill(p.fill);
  ctx.restore();
}
export function paintOrderGlyph(ctx: CanvasRenderingContext2D, kind: OrderKind, x: number, y: number, size: number): void {
  const p = path2d(`o-${kind}`, ORDER_GLYPHS[kind]);
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  if (p.line) ctx.stroke(p.line);
  if (p.fill) ctx.fill(p.fill);
  ctx.restore();
}
