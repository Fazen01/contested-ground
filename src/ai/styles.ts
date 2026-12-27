import type { Nation, Rng, TeamView } from '../shared/index.ts';

/** How a commander differs from the next one. The laws of nature are the same for all. */
export interface Style {
  id: string;
  name: string;
  /** One line for the player. */
  words: string;
  /** Accepted danger for one bound. 1 = normal. */
  risk: number;
  /** Seconds he waits for fire, smoke or a better moment before he changes something. */
  patience: number;
  /** How much his choice of plan varies. */
  whim: number;
  /** Share of the infantry kept back. */
  reserve: number;
  /** Share of the riflemen who attack somewhere else to hold the enemy there. */
  pinning: number;
  /** Share of men left at which he breaks off an attack that does not get on. */
  giveUp: number;
  /** Share of men left at which he gives up a place that he has to hold. */
  holdOut: number;
  /** Seconds the scouts get before the main body follows. */
  scouting: number;
  /** Metres at which his defenders open fire. */
  openFire: number;
  /** Readiness to hit back after losing ground, 0 to 1. */
  counter: number;
  /** Share of the company in the outposts. */
  outposts: number;
  /** Shells spent on places where the enemy is only suspected, 0 to 1. */
  shelling: number;
}

const base: Style = {
  id: 'steady', name: 'Steady', words: 'Does what the book says, and does it well.', risk: 1, patience: 45, whim: 0.25, reserve: 0.25, pinning: 0.25, giveUp: 0.6, holdOut: 0.46, scouting: 90, openFire: 130, counter: 0.6,
  outposts: 0.15, shelling: 0.5,
};
export const STYLES: Record<string, Style> = {
  steady: base,
  careful: { ...base, id: 'careful', name: 'Careful', words: 'Scouts long, shells first, and leaves before it is too late.', risk: 0.7, patience: 65, reserve: 0.3, giveUp: 0.69, holdOut: 0.56, scouting: 150, openFire: 110, counter: 0.4, outposts: 0.2, shelling: 0.7 },
  bold: { ...base, id: 'bold', name: 'Bold', words: 'Moves early, takes risks, and hits back at once.', risk: 1.5, patience: 25, whim: 0.35, reserve: 0.2, giveUp: 0.55, holdOut: 0.42, scouting: 45, openFire: 90, counter: 0.9, outposts: 0.1 },
  stubborn: { ...base, id: 'stubborn', name: 'Stubborn', words: 'Sticks to his plan and to his ground, whatever it costs.', risk: 1.15, patience: 55, whim: 0.15, giveUp: 0.44, holdOut: 0.32, counter: 0.7, openFire: 150 },
};

/** Germans hold thinly and hit back at once. Americans prepare with fire. Soviet attackers of 1944 mass on a narrow front. */
export function habits(style: Style, nation: Nation): Style {
  if (nation === 'de') return { ...style, counter: Math.min(1, style.counter + 0.2), reserve: Math.min(0.4, style.reserve + 0.05), openFire: style.openFire - 15 };
  if (nation === 'su') return { ...style, risk: style.risk * 1.15, reserve: Math.max(0.15, style.reserve - 0.07), pinning: 0.1, shelling: Math.min(1, style.shelling + 0.15), giveUp: style.giveUp - 0.05, holdOut: style.holdOut - 0.05 };
  return { ...style, shelling: Math.min(1, style.shelling + 0.25), patience: style.patience + 10 };
}

export function pickStyle(rng: Rng, id?: string): Style {
  const known = id === undefined ? undefined : STYLES[id];
  if (known) return known;
  const roll = rng.next();
  return STYLES[roll < 0.4 ? 'steady' : roll < 0.62 ? 'careful' : roll < 0.84 ? 'bold' : 'stubborn']!;
}

export function nationOf(teams: TeamView[]): Nation {
  let us = 0;
  let de = 0;
  let su = 0;
  for (const t of teams) {
    const text = `${t.template} ${t.soldiers[0]?.weapon ?? ''}`.toLowerCase();
    if (/^su|mosin|ppsh|ppd|dp27|maxim/.test(text)) su++;
    else if (/^de|kar98|mg34|mg42|mp40|g43|stg/.test(text)) de++;
    else if (/^us|m1|bar|thompson/.test(text)) us++;
  }
  return su > us && su > de ? 'su' : de > us ? 'de' : 'us';
}
