import type { MedalId } from '../../shared/index.ts';
import { svg } from './dom.ts';

/**
 * Medals and ribbons, drawn for this game from written descriptions (docs/CREDITS.md). German ones without the swastika: its place stays empty.
 * One unit is one millimetre, so that they lie beside each other in their true size.
 */
type Stripe = readonly [colour: string, width: number];
const mirrored = (...half: Stripe[]): Stripe[] => [...half, ...half.slice(0, -1).reverse()];
const INCH = 25.4;
const wide = (colour: string, inch: number): Stripe => [colour, inch * INCH];
const [RED, WHITE, BLUE, SCARLET] = ['#b02a33', '#ece9df', '#2f3f7f', '#b3262b'];
interface MedalDef {
  name: string;
  /** What it was given for, in one line. */
  why: string;
  ribbon?: Stripe[];
  /** How it hangs: a straight ribbon, one through a ring, or a five-cornered mount. */
  hangs: 'straight' | 'ring' | 'mount' | 'pinned';
  body: string;
}

const pt = (cx: number, cy: number, r: number, a: number) => [cx + Math.sin(a) * r, cy - Math.cos(a) * r] as const;
const P = (...pts: (readonly [number, number])[]) => `M${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
/** A star with raised edges: each arm has a side in the light and one in the shade. */
function star(cx: number, cy: number, r: number, light: string, dark: string, inner = 0.382): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const tip = pt(cx, cy, r, a);
    for (const side of [-1, 1]) {
      const lit = side < 0;
      out += `<path d="${P([cx, cy], tip, pt(cx, cy, r * inner, a + (side * Math.PI) / 5))}" fill="${lit ? light : dark}"/>`;
    }
  }
  return out;
}
const outline = (cx: number, cy: number, r: number, inner = 0.382) => P(...Array.from({ length: 10 }, (_, i) => pt(cx, cy, i % 2 ? r * inner : r, (i * Math.PI) / 5)));
/** A wreath of small leaves around a point. `gap` = how much stays open at the top. */
function wreath(cx: number, cy: number, rx: number, ry: number, leaf: number, light: string, dark: string, gap = 0.35, n = 11): string {
  let out = '';
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = Math.PI - (i / (n - 1)) * (Math.PI - gap);
    const [x, y] = [cx + s * Math.sin(a) * rx, cy - Math.cos(a) * ry];
    const turn = (s * (-a + Math.PI / 2 + 0.45) * 180) / Math.PI;
    out += `<ellipse cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="${leaf}" ry="${(leaf * 0.46).toFixed(2)}" transform="rotate(${(-turn).toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})" fill="${i % 2 ? light : dark}"/>`;
  }
  return out;
}
const word = (text: string, x: number, y: number, size: number, fill: string, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" font-family="Overpass, sans-serif" font-weight="800" fill="${fill}" ${extra}>${text}</text>`;
/** The iron cross: arms that open in soft curves, black iron in a silver frame. */
const cross = (c: number, y: number, r: number) => {
  const arm = (k: number, q: number) => { const o = r * q; const i = r * 0.17; return [0, 1, 2, 3].map((n) => { const t = (n * Math.PI) / 2; const R = ([px, py]: [number, number]) => `${(c + px * Math.cos(t) - py * Math.sin(t)).toFixed(2)} ${(y + px * Math.sin(t) + py * Math.cos(t)).toFixed(2)}`; return `${n ? 'L' : 'M'}${R([-i, -i])}Q${R([-i * 1.25, -r * 0.62])} ${R([-o, -r * k])}L${R([o, -r * k])}Q${R([i * 1.25, -r * 0.62])} ${R([i, -i])}`; }).join('') + 'Z'; };
  return `<path d="${arm(1, 0.56)}" fill="none" stroke="#5d605d" stroke-width="1.1"/><path d="${arm(0.95, 0.53)}" fill="#1b1c1c" stroke="url(#silver)" stroke-width="2.2" stroke-linejoin="miter"/><path d="${arm(0.87, 0.45)}" fill="none" stroke="rgb(255 255 255 / .13)" stroke-width=".5"/>${word('1939', c, y + r * 0.78, r * 0.2, '#a9aca7')}`;
};

const DEFS: Record<MedalId, MedalDef> = {
  purpleHeart: {
    name: 'Purple Heart', why: 'For wounds received in action, or for those who died of them.', hangs: 'straight',
    ribbon: mirrored(wide(WHITE, 1 / 8), wide('#5a2d79', 9 / 8)),
    body: `<path d="M22 86.500C8 75 3.500 67.500 3.500 59.500c0-6.500 4.600-10.500 9.800-10.500 4 0 7 2 8.700 5.300C23.700 51 26.700 49 30.700 49c5.200 0 9.800 4 9.800 10.500 0 8-4.500 15.500-18.500 27z" fill="url(#gold)" stroke="#6f5114" stroke-width=".5"/>
      <path d="M22 81.500C10.800 72 7 66 7 59.800c0-4.500 2.900-7.300 6.500-7.300 4.200 0 6.900 3 8.500 7.200 1.600-4.200 4.300-7.200 8.500-7.200 3.600 0 6.500 2.800 6.500 7.300C37 66 33.200 72 22 81.500z" fill="url(#purple)"/>
      <path d="M19 74.500c.6-2.300.5-3.600-.4-5-1.200-.2-2-.5-1.900-1.500l.2-1.200-1-.6 1.300-2.500c-.2-3 1.500-5.200 4.600-5.300 3.100 0 5.200 2.200 5.200 5.300 0 1.900-.5 3-.9 4.200 1.600.3 2.200 1.300 2 2.700-1-.6-1.700-.4-2.100.4.3 1.700 1.600 2.700 3 3.700z" fill="url(#gold)"/>
      <path d="M18.700 43h6.600v4c0 2-1.500 3.200-3.300 4-1.800-.8-3.300-2-3.300-4z" fill="#ece9df" stroke="#9a7420" stroke-width=".5"/><path d="M18.900 46.100h6.200M19 48.200h6" stroke="#b02a33" stroke-width=".9"/><path d="M20.200 44.500h.01M22 44.500h.01M23.800 44.500h.01" stroke="#b02a33" stroke-width="1" stroke-linecap="round"/>
      <path d="M17.500 50c-2.500 0-4.200-1.400-4.800-3.600 2.600-.2 4.400 1.100 4.800 3.600zM26.500 50c2.500 0 4.200-1.400 4.800-3.600-2.600-.2-4.400 1.100-4.800 3.600z" fill="#44703a"/>`,
  },
  bronzeStar: {
    name: 'Bronze Star', why: 'For brave or outstanding service in the field.', hangs: 'straight',
    ribbon: mirrored(wide(WHITE, 1 / 32), wide(SCARLET, 9 / 16), wide(WHITE, 1 / 32), wide(BLUE, 1 / 8)),
    body: `<path d="${outline(22, 66, 20)}" fill="#6d4722"/>${star(22, 66, 19.3, '#c8925a', '#8a5a2c')}<circle cx="22" cy="66" r="4.200" fill="#a06d3a" stroke="#6d4722" stroke-width=".5"/>${star(22, 66, 3.3, '#e0b17c', '#9a6a38')}`,
  },
  silverStar: {
    name: 'Silver Star', why: 'For gallantry in action.', hangs: 'straight',
    ribbon: mirrored(wide(BLUE, 3 / 32), wide(WHITE, 3 / 64), wide(BLUE, 7 / 32), wide(WHITE, 7 / 32), wide(RED, 7 / 32)),
    body: `<path d="${outline(22, 66, 20)}" fill="#77560f"/>${star(22, 66, 19.3, '#e3c271', '#a98130')}<circle cx="22" cy="66" r="6.700" fill="#c9a24a"/>${wreath(22, 66, 5.6, 5.6, 1.5, '#efd48c', '#a07a2a', 0.3, 10)}${star(22, 66, 2.6, '#ffffff', '#b9bdbd')}`,
  },
  distinguishedServiceCross: {
    name: 'Distinguished Service Cross', why: 'For extraordinary heroism. Only one medal stands above it.', hangs: 'straight',
    ribbon: mirrored(wide(RED, 1 / 8), wide(WHITE, 1 / 16), wide('#26345f', 1)),
    body: `<path d="M17.700 44.500h8.600l1.700 3.200-1.900 11.400h9.300l3.300-1.700 0 0 3.200 1.700v8.600l-3.200 1.700-3.300-1.700h-9.300l1.900 16.900-1.700 3.200h-8.600l-1.700-3.200 1.900-16.900H8.600l-3.300 1.700-3.200-1.700v-8.600l3.200-1.700 3.300 1.700h9.300L16 47.700z" fill="url(#bronze)" stroke="#5c3b1b" stroke-width=".6"/>
      <path d="M22 57.500c1.300 0 2 .9 1.900 2.200 5.500-2.700 9.500-2.600 13.300-1.200-1.300 5-6 8.600-11.300 9.200l1.600 4.300-3.300-1.600L22 73.500l-2.200-3.100-3.300 1.600 1.600-4.300C12.800 67.100 8.100 63.500 6.800 58.500c3.800-1.400 7.800-1.500 13.300 1.200-.1-1.300.6-2.200 1.900-2.200z" fill="#e2b27a" stroke="#6d4722" stroke-width=".5"/>
      <path d="M11.500 75.500c7 3.200 14 3.200 21 0l1 3.400c-7.600 3.300-15.400 3.300-23 0z" fill="#c8925a" stroke="#5c3b1b" stroke-width=".5"/>${word('FOR VALOR', 22, 80.2, 2.5, '#4a2e14')}`,
  },
  woundBadge: {
    name: 'Wound Badge', why: 'For one or two wounds. Black iron, no ribbon.', hangs: 'pinned',
    body: `<ellipse cx="22" cy="45" rx="18.500" ry="22" fill="#1d1f1f"/><ellipse cx="22" cy="45" rx="13" ry="16.500" fill="#2f3232"/>${wreath(22, 45, 16, 19.4, 3.4, '#5c605e', '#3b3f3e', 0.2, 12)}
      <path d="M11 34 33 58M33 34 11 58" stroke="#686c69" stroke-width="2.200" stroke-linecap="round"/><path d="M12.800 54.200l3.400 3.400M31.200 54.200l-3.400 3.400" stroke="#868a86" stroke-width="1.600" stroke-linecap="round"/>
      <path d="M12.500 47.500c0-8 3.800-12.800 9.500-12.800s9.500 4.800 9.500 12.800l1.800 4.300c-3 1.500-6-1-11.300-1s-8.300 2.500-11.300 1z" fill="url(#iron)" stroke="#171919" stroke-width=".6"/><path d="M12.700 47.700c6-1.500 12.600-1.500 18.600 0" stroke="#8d918d" stroke-width=".7" fill="none"/>`,
  },
  ironCross2: { name: 'Iron Cross, 2nd class', why: 'For bravery before the enemy.', hangs: 'ring', ribbon: mirrored(['#1c1c1c', 4], [WHITE, 4], ['#a92a2c', 14]), body: cross(22, 66, 21.5) },
  ironCross1: { name: 'Iron Cross, 1st class', why: 'For another three or four acts of bravery after the first. Pinned on the breast.', hangs: 'pinned', body: cross(22, 45, 21.5) },
  closeCombatClasp: {
    name: 'Close Combat Clasp', why: 'For fifteen days on which he fought man against man. Bronze.', hangs: 'pinned',
    body: `<path d="M-26 45l3-4.500 6 1.500 1-3.200 8 2.600 1.500-3L8 40.500v9L-6.500 51.600-8 48.600l-8 2.600-1-3.200-6 1.500zM70 45l-3-4.500-6 1.500-1-3.200-8 2.600-1.500-3L36 40.500v9l14.500 2.100 1.500-3 8 2.600 1-3.200 6 1.500z" fill="url(#bronze)" stroke="#5c3b1b" stroke-width=".5"/>
      <path d="M-23 45H8M67 45H36M-16 42.500l4 2.500-4 2.500M-6 41.500l4.500 3.500-4.500 3.500M60 42.500 56 45l4 2.500M50 41.500 45.500 45l4.500 3.500" stroke="#5c3b1b" stroke-width=".8" fill="none"/>
      <rect x="8.500" y="32" width="27" height="26" rx="1" fill="url(#bronze)" stroke="#5c3b1b" stroke-width=".6"/><rect x="11" y="34.500" width="22" height="21" fill="#7a5026"/>
      <path d="M13.500 53 30 36.500l1.500.2-.1 1.500L15 54.500z" fill="#e2b27a"/><path d="M13 50.200l4.800 4.800" stroke="#e2b27a" stroke-width="1.500"/><path d="M30.500 53.500 18 41" stroke="#d6a266" stroke-width="2"/><rect x="12.600" y="36" width="6.600" height="5" transform="rotate(45 15.900 38.500)" fill="#d6a266" stroke="#5c3b1b" stroke-width=".4"/>`,
  },
  tankDestruction: {
    name: 'Tank Destruction Badge', why: 'For a tank destroyed alone, with a weapon carried by hand. Sewn on the upper arm.', hangs: 'pinned',
    body: `<rect x="-22" y="28.500" width="88" height="33" fill="#b4b7b2"/><path d="M-22 29.500h88M-22 45h88M-22 60.500h88M-22 37h88M-22 53h88" stroke="rgb(255 255 255 / .3)" stroke-width=".8" stroke-dasharray="1.200 .8"/><path d="M-22 41h88M-22 49h88" stroke="rgb(0 0 0 / .1)" stroke-width=".8" stroke-dasharray=".8 1.200"/>
      <path d="M-22 30.500h88v4h-88zM-22 55.500h88v4h-88z" fill="#1c1d1c"/>
      <path d="M1 50.500l2-4.500 5-1.200 1-3.300h6l1.500-4.500h11l2 2.500h17.500v1.600H29.800l.7 3.200 8.500 1 3 5-3.500 3.200H5z" fill="#2a2b29"/><path d="M4 50.300h35" stroke="#73766f" stroke-width=".6"/><path d="M8 51.800h.01M13 51.800h.01M18 51.800h.01M23 51.800h.01M28 51.800h.01M33 51.800h.01M37 51.500h.01" stroke="#7d8079" stroke-width="2.200" stroke-linecap="round"/>`,
  },
  courage: {
    name: 'Medal "For Courage"', why: 'For personal bravery in battle. The one that soldiers valued most.', hangs: 'mount',
    ribbon: mirrored(['#3c5a96', 2], ['#9b9f9f', 20]),
    body: `<circle cx="22" cy="68" r="18.500" fill="url(#silver)" stroke="#686b69" stroke-width=".6"/><circle cx="22" cy="68" r="17" fill="none" stroke="#8b8f8c" stroke-width=".6"/>
      <path d="M14 55.500h6M17 54v3.200M19.500 58.800h5.500M22.200 57.400v3M26 55h5.500M28.700 53.600v3" stroke="#6f7371" stroke-width="1"/>
      ${word('ЗА', 22, 66.4, 5.6, '#a3282c')}${word('ОТВАГУ', 22, 72.2, 6, '#a3282c', 'textLength="27"')}
      <path d="M11.500 79l1.500-2.600h5l1-1.900h6.500l.8 1.100h5v.9h-4.500l.4 1.200 4.600.2 1 1.600-1.500 1.700H13z" fill="#747876"/>${word('СССР', 22, 84.4, 2.6, '#a3282c')}`,
  },
  battleMerit: {
    name: 'Medal "For Battle Merit"', why: 'For skill and courage that helped to win a fight.', hangs: 'mount',
    ribbon: mirrored(['#c9a63c', 2], ['#9b9f9f', 20]),
    body: `<circle cx="22" cy="67" r="17" fill="url(#silver)" stroke="#686b69" stroke-width=".6"/><circle cx="22" cy="67" r="15.200" fill="none" stroke="#8b8f8c" stroke-width=".5"/>${word('СССР', 22, 57.6, 3.4, '#a3282c')}
      ${word('ЗА', 22, 63, 4.2, '#a3282c')}${word('БОЕВЫЕ', 22, 67.6, 4.4, '#a3282c', 'textLength="21"')}${word('ЗАСЛУГИ', 22, 72.2, 4.4, '#a3282c', 'textLength="24"')}
      <path d="M12.500 80 31 74.200M31.500 80 13 74.200" stroke="#747876" stroke-width="1.300" stroke-linecap="round"/><path d="M29.500 80.600c1.500.4 2.600-.4 2.600-1.700" stroke="#747876" stroke-width="1" fill="none"/>`,
  },
  glory3: {
    name: 'Order of Glory, 3rd class', why: 'For soldiers and sergeants, for a deed of courage in battle. Silver.', hangs: 'mount',
    ribbon: mirrored(['#d9822b', 1.6], ['#1f1d1b', 4.4], ['#d9822b', 3.8], ['#1f1d1b', 4.4]),
    body: `<path d="${outline(22, 70, 23)}" fill="#6b6f6d"/>${star(22, 70, 22.3, '#e4e6e2', '#a3a7a4', 0.42)}<circle cx="22" cy="70" r="9.600" fill="url(#silver)" stroke="#6b6f6d" stroke-width=".6"/>
      ${wreath(22, 70, 8, 8, 1.7, '#b9bcb9', '#858987', 0.5, 9)}<path d="M20 74v-6.500h.7v-3h.7l.6-3 .6 3h.7v3h.7V74z" fill="#6b6f6d"/><path d="M22 59.800l.5 1.200h-1z" fill="#a3282c"/><path d="M14.500 74.200c5 1.800 10 1.800 15 0l.6 3.100c-5.400 1.900-10.800 1.900-16.200 0z" fill="#a3282c"/>${word('СЛАВА', 22, 77.9, 2.7, '#ece9df')}`,
  },
  redStar: {
    name: 'Order of the Red Star', why: 'For great service in the defence of the country. Worn without a ribbon.', hangs: 'pinned',
    ribbon: mirrored(['#7c1f2b', 9.5], ['#a9adab', 5]),
    body: `<path d="${outline(22, 47, 25)}" fill="#8f9391"/>${star(22, 47, 23.6, '#c23a36', '#8a1f22', 0.42)}<circle cx="22" cy="47" r="8.400" fill="url(#silver)" stroke="#6b6f6d" stroke-width=".7"/><circle cx="22" cy="47" r="6.300" fill="#c9ccc8" stroke="#8a8e8b" stroke-width=".5"/>
      <path d="M20.700 52.500l.3-4-1-2.500 1.300-1.700c-.4-.9 0-2.200 1-2.200.9 0 1.400.8 1.200 1.700l1.800 1.500-.7 3 .7 4.200z" fill="#5f6361"/><path d="M18.200 50.500l7.300-7" stroke="#5f6361" stroke-width=".8"/><path d="M20 58.500c1.500 1.300 3.600.9 4.300-.8M21 60l3.400-3.200" stroke="#d6d9d5" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
  },
};

const metal = (id: string, a: string, b: string, c: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const METALS = metal('gold', '#f3da93', '#cda241', '#8f6a1c') + metal('silver', '#f1f2ee', '#c0c3bf', '#8b8f8c') + metal('bronze', '#dfa970', '#a9733c', '#744a21') + metal('iron', '#5e6260', '#363a39', '#202322')
  + '<radialGradient id="purple" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#7d4a9c"/><stop offset="1" stop-color="#4a2466"/></radialGradient>'
  + '<linearGradient id="silk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".25" stop-color="#fff" stop-opacity=".14"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>';
let made = 0;
/** Several drawings on one page: each needs names of its own for its metals. */
const own = (markup: string): string => { const k = `m${made++}`; return markup.replace(/id="(\w+)"/g, `id="${k}$1"`).replace(/url\(#(\w+)\)/g, `url(#${k}$1)`); };
const stripes = (list: Stripe[], x: number, y: number, w: number, h: number): string => {
  const k = w / list.reduce((n, s) => n + s[1], 0);
  let at = x;
  return list.map(([c, s]) => { const r = `<rect x="${at.toFixed(2)}" y="${y}" width="${(s * k + 0.05).toFixed(2)}" height="${h}" fill="${c}"/>`; at += s * k; return r; }).join('');
};

export const medalName = (id: MedalId): string => DEFS[id].name;
export const medalWhy = (id: MedalId): string => DEFS[id].why;
export const MEDALS = Object.keys(DEFS) as MedalId[];
/** The whole medal as it hangs on the breast. */
export function medal(id: MedalId, cls = ''): SVGSVGElement {
  const d = DEFS[id];
  const band = d.ribbon;
  let top = '';
  if (band && d.hangs === 'straight') top = `<g clip-path="url(#cut)">${stripes(band, 4.5, 3, 35, 42)}</g><clipPath id="cut"><path d="M4.500 3h35v31L25 42.500h-6L4.500 34z"/></clipPath><path d="M4.500 3h35v31L25 42.500h-6L4.500 34z" fill="url(#silk)"/><path d="M4.500 3h35v1.600h-35z" fill="rgb(0 0 0 / .28)"/><circle cx="22" cy="44" r="2" fill="none" stroke="#8f7a4a" stroke-width="1"/>`;
  if (band && d.hangs === 'ring') top = `<g clip-path="url(#cut)">${stripes(band, 7, 3, 30, 40)}</g><clipPath id="cut"><path d="M7 3h30l-6.500 34.500-8.500 3-8.500-3z"/></clipPath><path d="M7 3h30l-6.500 34.500-8.500 3-8.500-3z" fill="url(#silk)"/><ellipse cx="22" cy="41.500" rx="6" ry="3.200" fill="none" stroke="#a9aca7" stroke-width="1.300"/>`;
  if (band && d.hangs === 'mount') top = `<g clip-path="url(#cut)">${stripes(band, 5, 4, 34, 40)}</g><clipPath id="cut"><path d="M9 4h26l4 15-17 22L5 19z"/></clipPath><path d="M9 4h26l4 15-17 22L5 19z" fill="url(#silk)" stroke="rgb(0 0 0 / .35)" stroke-width=".5"/><circle cx="22" cy="44.500" r="2.200" fill="none" stroke="#9a9e9b" stroke-width="1.100"/>`;
  const box = id === 'closeCombatClasp' || id === 'tankDestruction' ? '-28 20 100 50' : d.hangs === 'pinned' ? '-5 18 54 54' : id === 'glory3' ? '-3 0 50 94' : '-1 0 46 90';
  return svg(own(`<defs>${METALS}</defs>${top}${d.body}`), box, `medal ${cls}`);
}
/** An oak leaf for every time it was given again. */
const leaves = (n: number): string => Array.from({ length: Math.min(3, n) }, (_, i) => `<path transform="translate(${(17.5 + (i - (Math.min(3, n) - 1) / 2) * 7).toFixed(1)} 5)" d="M-2.900 .4c.4-1 1.200-.8 1.300-1.500.2-.9 1.300-.8 1.600-.2.3-.6 1.400-.7 1.600.2.1.7.9.5 1.300 1.500-.5.9-1.300.6-1.500 1.200-.3.8-1.200.7-1.400.1-.2.6-1.100.7-1.400-.1-.2-.6-1-.3-1.500-1.200z" fill="#c58b4c" stroke="#4a2e14" stroke-width=".5"/>`).join('');
/** The short ribbon that is worn every day. What never had one is shown as a small drawing of itself. */
export function ribbon(id: MedalId, times = 1): SVGSVGElement {
  const band = DEFS[id].ribbon;
  if (!band) return medal(id, 'as-ribbon');
  return svg(own(`<defs>${METALS}</defs>${stripes(band, 0, 0, 35, 10)}<path d="M0 0h35v10H0z" fill="url(#silk)"/>${leaves(times - 1)}<path d="M0 0h35v10H0z" fill="none" stroke="rgb(0 0 0 / .4)" stroke-width=".6"/>`), '0 0 35 10', 'ribbon');
}
