import type { Experience, Rng, SoldierRecord, TeamRecord } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { fullName, homes, ranks } from './data/names.ts';
import { templates } from './data/templates.ts';

const LEVELS: Experience[] = ['green', 'trained', 'experienced', 'veteran', 'elite'];
/** 0 for green to 4 for elite. */
export const experienceLevel = (e: Experience): number => LEVELS.indexOf(e);

/** Middle values are common, extremes are rare. */
const bell = (rng: Rng, lo: number, hi: number): number => lo + ((rng.next() + rng.next() + rng.next()) / 3) * (hi - lo);

export function raiseTeam(template: string, id: string, rng: Rng): TeamRecord {
  const t = templates[template];
  if (!t) throw new Error(`Unknown team type: ${template}`);
  const r = ranks[t.nation];
  // Paratroops and crews of heavy weapons were picked men. Everyone else is mostly trained, with a few old hands.
  const picked = template === 'deFallschirm' || t.kind === 'sniper' || t.kind === 'scout';
  const used = new Set<string>();
  const number = (id.match(/\d+/g) ?? []).reduce((n, x) => n + Number(x), 0);
  const soldiers = t.crew.map((seat, i): SoldierRecord => {
    let name = '';
    do name = fullName(t.nation, rng, number); while (used.has(name));
    used.add(name);
    const leads = i === 0;
    const helps = seat.role === 'assistant' || (!leads && seat.role === 'gunner');
    const roll = rng.next() + (leads ? 0.35 : helps ? 0.12 : 0) + (picked ? 0.25 : 0);
    const experience: Experience = roll < 0.22 ? 'green' : roll < 0.75 ? 'trained' : roll < 1.08 ? 'experienced' : roll < 1.45 ? 'veteran' : 'elite';
    const level = experienceLevel(experience);
    // By 1944 Germany and the Soviet Union took fathers of families as well.
    const elder = t.nation !== 'us' && !picked && (number * 5 + i * 7) % 11 === 0;
    const officer = leads && (t.kind === 'companyHq' || t.kind === 'platoonHq');
    return {
      id: `${id}-${i}`, name,
      age: officer ? rng.int(22, 31) : Math.max(leads ? 21 : 18, rng.int(18, 24 + level * 3)) + (elder && !leads ? 13 : 0),
      home: rng.pick(homes[t.nation]),
      rank: leads ? (t.kind === 'companyHq' ? r.company : t.kind === 'platoonHq' ? r.platoon : r.squad) : seat.role === 'assistant' ? r.assistant : level > 1 ? r.old : r.man,
      role: seat.role, weapon: seat.weapon, ...(seat.sidearm ? { sidearm: seat.sidearm } : {}), experience,
      traits: {
        nerve: clamp(bell(rng, 0.15, 0.85) + level * 0.05, 0, 1),
        aim: clamp(bell(rng, 0.15, 0.85) + (seat.role === 'marksman' ? 0.35 : 0), 0, 1),
        fitness: clamp(bell(rng, 0.3, 0.95), 0, 1),
        leadership: clamp(bell(rng, 0.05, 0.7) + (leads ? 0.25 : 0), 0, 1),
        initiative: clamp(bell(rng, 0.1, 0.9) + (leads ? 0.1 : 0), 0, 1),
      },
      health: 'fit', battles: level === 0 ? 0 : rng.int(level, level * 4), history: [],
    };
  });
  return { id, template, soldiers, ammo: { ...t.carried }, fatigue: 0, cohesion: picked ? 0.8 : 0.65 };
}
