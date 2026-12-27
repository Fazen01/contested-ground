import type { Battlegroup, CampaignState, Deed, Honour, Medal, MedalId, Nation, Rng, SoldierRecord, TeamRecord } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { sim } from '../sim/index.ts';
import { fitMen, isVehicle, leaderFirst, led } from './muster.ts';

/**
 * Who gets a medal, and who gets the rank of a man who has fallen. Rare and earned: most battles give none, and what is given arrives days later,
 * also for those who did not live to see it. Where the facts come from stands in NOTES.md.
 */
export const MEDALS: Record<MedalId, { name: string; nation: Nation; for: 'bravery' | 'wound' | 'badge' }> = {
  purpleHeart: { name: 'Purple Heart', nation: 'us', for: 'wound' },
  bronzeStar: { name: 'Bronze Star', nation: 'us', for: 'bravery' },
  silverStar: { name: 'Silver Star', nation: 'us', for: 'bravery' },
  distinguishedServiceCross: { name: 'Distinguished Service Cross', nation: 'us', for: 'bravery' },
  woundBadge: { name: 'Wound Badge', nation: 'de', for: 'wound' },
  ironCross2: { name: 'Iron Cross, 2nd class', nation: 'de', for: 'bravery' },
  ironCross1: { name: 'Iron Cross, 1st class', nation: 'de', for: 'bravery' },
  closeCombatClasp: { name: 'Close Combat Clasp', nation: 'de', for: 'badge' },
  tankDestruction: { name: 'Tank Destruction Badge', nation: 'de', for: 'badge' },
  battleMerit: { name: 'Medal "For Battle Merit"', nation: 'su', for: 'bravery' },
  courage: { name: 'Medal "For Courage"', nation: 'su', for: 'bravery' },
  glory3: { name: 'Order of Glory, 3rd class', nation: 'su', for: 'bravery' },
  redStar: { name: 'Order of the Red Star', nation: 'su', for: 'bravery' },
};

const has = (m: SoldierRecord, id: MedalId): number => (m.medals ?? []).filter((x) => x.id === id).length;
export const nationOf = (t: TeamRecord): Nation => sim.templates[t.template]?.nation ?? 'us';
const OFFICER = /Lieutenant|Captain|leutnant|Leutnant|Hauptmann/;

// ---------------------------------------------------------------- after a battle

/** What a deed is worth, or nothing. `sure` is the luck of being seen by somebody who writes it down: 0 to 1, small is lucky. */
export function worth(m: SoldierRecord, nation: Nation, d: Deed, sure: number): MedalId | null {
  // Whoever gave his life or his health for it is remembered more often.
  const luck = sure / (d.fell ? 1.4 : 1);
  const level = d.weight >= 3 ? 3 : d.weight >= 2 ? 2 : 1;
  if (nation === 'us') {
    if (level === 3) return luck < 0.12 ? 'distinguishedServiceCross' : luck < 0.75 ? 'silverStar' : 'bronzeStar';
    if (level === 2) return luck < 0.05 ? 'silverStar' : luck < 0.33 ? 'bronzeStar' : null;
    return luck < 0.03 ? 'bronzeStar' : null;
  }
  if (nation === 'de') {
    // The first class is only for a man who has the second.
    if (!has(m, 'ironCross2')) return luck < [0, 0.04, 0.35, 0.95][level]! ? 'ironCross2' : null;
    return !has(m, 'ironCross1') && luck < [0, 0, 0.1, 0.6][level]! ? 'ironCross1' : null;
  }
  // Glory is for privates and sergeants, and for the living.
  if (OFFICER.test(m.rank) || d.fell) return luck < [0, 0.02, 0.3, 0.9][level]! ? 'redStar' : null;
  if (level === 3) return luck < 0.6 && !has(m, 'glory3') ? 'glory3' : 'redStar';
  if (level === 2) return luck < 0.05 && !has(m, 'glory3') ? 'glory3' : luck < 0.36 ? 'courage' : null;
  return luck < 0.05 ? 'battleMerit' : null;
}

/** How long the papers take. A Soviet regimental commander could give a medal himself, an American one had to ask the division. */
const DELAY: Record<Nation, [number, number]> = { us: [3, 6], de: [2, 4], su: [2, 4] };
const last = (name: string): string => name.split(' ').at(-1)!;

/** Looks at what this man did in the battle that is over, and writes a recommendation if it was enough. Only his best deed counts. */
export function recommend(s: CampaignState, g: Battlegroup, nation: Nation, m: SoldierRecord, fresh: Deed[], date: string, rng: Rng): void {
  if (m.health === 'captured' || m.health === 'missing') return;
  const best = [...fresh].sort((a, b) => b.weight - a.weight)[0];
  if (!best) return;
  const send = (id: MedalId): void => {
    s.honours!.push({
      soldier: m.id, name: m.name, rank: m.rank, group: g.name, side: g.side, day: s.day + rng.int(...DELAY[nation]),
      medal: { id, day: '', place: best.place, text: citation(id, m, best, date, rng) }, ...(m.health === 'dead' ? { posthumous: true } : {}),
    });
  };
  const id = worth(m, nation, best, rng.next());
  if (id) send(id);
  // For a tank destroyed by one man with what he carries, not for the crews of guns.
  if (nation === 'de' && m.health !== 'dead') for (const d of fresh) if (d.kind === 'tank' && /knocked out|destroyed|put it out/.test(d.text)) send('tankDestruction');
}

// ---------------------------------------------------------------- words

const full = (text: string): string => `${text.replace(/\.$/, '')}.`;
/** "at the Dollée valley", not "at The Dollée valley". */
const small = (place: string): string => place.replace(/^The /, 'the ');
/** The deed is told without a subject: "carried Pvt. Harris out of the open". */
const he = (d: Deed): string => full(`he ${d.text[0]!.toLowerCase()}${d.text.slice(1)}`);
const upper = (t: string): string => t[0]!.toUpperCase() + t.slice(1);

function citation(id: MedalId, m: SoldierRecord, d: Deed, date: string, rng: Rng): string {
  const at = `at ${small(d.place)} on ${date}`;
  const who = `${m.rank} ${last(m.name)}`;
  const dead = m.health === 'dead';
  if (id === 'tankDestruction') return `For the destruction of an enemy tank by one man alone, ${at}.`;
  const nation = MEDALS[id].nation;
  if (nation === 'us') {
    const why = id === 'distinguishedServiceCross' ? `For extraordinary heroism in action against an armed enemy ${at}.` : id === 'silverStar' ? `For gallantry in action ${at}.` : `For heroic achievement in action ${at}.`;
    const end = dead ? rng.pick(['He gave his life doing it.', 'He was killed before it was over.'])
      : id === 'bronzeStar' ? rng.pick([`${who}'s calm under fire steadied the men around him.`, 'His conduct is in keeping with the traditions of the service.'])
        : rng.pick([`${who}'s courage and disregard for his own safety were an example to the whole company.`, `His conduct reflects great credit upon himself and the service.`]);
    return `${why} ${['rescue', 'stayed', 'alone', 'tank'].includes(d.kind) ? `When it mattered most, ${he(d)}` : upper(he(d))} ${end}`;
  }
  if (nation === 'de') {
    return `For bravery before the enemy ${at}. ${upper(he(d))}${dead ? ' He fell that day.' : id === 'ironCross1' ? ` ${who} has proved himself again and again.` : ''}`;
  }
  const end = id === 'battleMerit' ? 'He did what the battle asked of him, and did it well.' : dead ? 'He died as a brave man.' : rng.pick(['He showed courage and steadfastness, and is worthy of the award.', 'His example carried the others with him.']);
  return `In the fighting ${at} ${he(d)} ${end}`;
}

// ---------------------------------------------------------------- in the morning

interface Found { man: SoldierRecord; team?: TeamRecord; group?: Battlegroup; dead?: boolean }
function everybody(s: CampaignState): Map<string, Found> {
  const all = new Map<string, Found>();
  for (const f of s.fallen ?? []) if (f.man) all.set(f.man.id, { man: f.man, dead: f.how === 'dead' });
  for (const h of s.hospital ?? []) all.set(h.soldier.id, { man: h.soldier });
  for (const g of s.groups) for (const t of g.teams) for (const m of t.soldiers) all.set(m.id, { man: m, team: t, group: g });
  return all;
}
const wear = (m: SoldierRecord, medal: Medal): void => { (m.medals ??= []).push(medal); };

/** Medals and promotions whose day has come. When the campaign is over, everything that is still on its way arrives as well. */
export function morning(s: CampaignState, say: (text: string) => void, rng: Rng): void {
  s.honours ??= [];
  const all = everybody(s);
  const over = !!s.outcome;
  const news: Honour[] = [];
  for (const h of [...s.honours]) {
    if (h.given || (h.day > s.day && !over)) continue;
    const f = all.get(h.soldier);
    // Sent home for good, captured, or one of the enemy's dead: nobody is there to receive it.
    if (!f || (h.promoted && (over || f.dead || !f.team || f.man.role !== 'leader'))) {
      s.honours.splice(s.honours.indexOf(h), 1);
      continue;
    }
    if (h.medal) {
      const again = has(f.man, h.medal.id) > 0;
      if (again && MEDALS[h.medal.id].nation !== 'us' && !['tankDestruction', 'courage', 'redStar', 'battleMerit'].includes(h.medal.id)) {
        s.honours.splice(s.honours.indexOf(h), 1);
        continue;
      }
      h.medal.day = `${Math.max(h.day, over ? h.day : s.day)}`;
      if (f.dead) h.posthumous = true;
      wear(f.man, structuredClone(h.medal));
      // It makes nobody a better shot. But his team holds together a little better.
      if (f.team) f.team.cohesion = clamp(f.team.cohesion + 0.03, 0, 1);
      if (!f.dead) f.man.history.push({ day: h.medal.day, place: '', text: `Received the ${MEDALS[h.medal.id].name}${again && MEDALS[h.medal.id].nation === 'us' ? ' for the second time' : ''}` });
    } else if (h.promoted) {
      if (!ready(f.man, f.team!)) {
        h.day = s.day + 2;
        continue;
      }
      f.man.rank = h.promoted;
      f.man.history.push({ day: `${s.day}`, place: '', text: `Promoted to ${h.promoted}` });
      const next = step(f.man, f.team!);
      if (next) s.honours.push({ soldier: f.man.id, name: f.man.name, rank: f.man.rank, group: h.group, side: h.side, day: s.day + rng.int(4, 7), promoted: next });
    }
    h.given = true;
    if (h.side === s.player) news.push(h);
  }
  // Wounds need no recommendation, only a doctor and a list.
  for (const f of all.values()) if (rng.chance(over ? 1 : 0.5)) wounded(s, f);
  for (const h of news.filter((x) => x.medal).slice(0, 3)) say(`${h.rank} ${h.name}${h.posthumous ? ', who fell' : ''} at ${small(h.medal!.place)}: ${MEDALS[h.medal!.id].name}.`);
  // Those who have taken over a team in the last days. One line for all of them.
  const up = news.filter((h) => h.promoted).sort((a, b) => height(b.promoted!) - height(a.promoted!));
  const first = up[0];
  if (first && up.length === 1) say(`${first.name} of ${first.group} leads his team well, and is ${/^[AEIOU]/.test(first.promoted!) ? 'an' : 'a'} ${first.promoted} now.`);
  else if (first) say(`${up.length} men who have taken over a team have the rank for it now, among them ${first.promoted} ${first.name} of ${first.group}.`);
}

function wounded(s: CampaignState, f: Found): void {
  const m = f.man;
  const n = m.wounds ?? 0;
  if (n === 0) return;
  const where = small(m.history.findLast((e) => e.place)?.place ?? '');
  const nation = f.team ? nationOf(f.team) : nationById(m);
  if (nation === 'us' && has(m, 'purpleHeart') < n) wear(m, { id: 'purpleHeart', day: `${s.day}`, place: where, text: f.dead && has(m, 'purpleHeart') === n - 1 ? `For wounds received in action at ${where}, which cost him his life.` : `For wounds received in action at ${where}.` });
  if (nation !== 'de' || f.dead) return;
  // One badge, however often. The silver one was for the third wound, and in so few days nobody gets that far.
  if (!has(m, 'woundBadge')) wear(m, { id: 'woundBadge', day: `${s.day}`, place: where, text: `For a wound received before the enemy at ${where}.` });
}
/** A man without a team: his rank tells which army he belongs to. Only wounds need this. */
const nationById = (m: SoldierRecord): Nation => sim.weapons[m.weapon]?.nation ?? 'us';

// ---------------------------------------------------------------- who leads

/** The next rank on the way to what his new place calls for. A private first becomes a corporal. */
const STEPS: Record<Nation, Record<'squad' | 'platoon' | 'company', string[]>> = {
  us: { squad: ['Private', 'Private First Class', '>', 'Corporal', 'Sergeant'], platoon: ['Private', 'Private First Class', 'Corporal', '>', 'Sergeant', 'Technical Sergeant', 'Second Lieutenant'], company: ['Private', 'Private First Class', 'Corporal', 'Sergeant', 'Technical Sergeant', '>', 'Second Lieutenant', 'First Lieutenant', 'Captain'] },
  de: { squad: ['Grenadier', 'Gefreiter', '>', 'Obergefreiter', 'Unteroffizier'], platoon: ['Grenadier', 'Gefreiter', 'Obergefreiter', '>', 'Unteroffizier', 'Feldwebel'], company: ['Grenadier', 'Gefreiter', 'Obergefreiter', 'Unteroffizier', 'Feldwebel', '>', 'Leutnant', 'Oberleutnant', 'Hauptmann'] },
  su: { squad: ['Krasnoarmeyets', 'Yefreytor', '>', 'Corporal', 'Sergeant'], platoon: ['Krasnoarmeyets', 'Yefreytor', 'Corporal', '>', 'Sergeant', 'Senior Sergeant', 'Junior Lieutenant'], company: ['Krasnoarmeyets', 'Yefreytor', 'Corporal', 'Sergeant', 'Senior Sergeant', '>', 'Junior Lieutenant', 'Senior Lieutenant', 'Captain'] },
};
/** How high a rank is, counted from the bottom. */
const height = (rank: string): number => Math.max(...Object.values(STEPS).map((x) => x.company.filter((r) => r !== '>').indexOf(rank)), /^(Leutnant|Lieutenant)$/.test(rank) ? 5 : -1);
const PLAIN: Record<Nation, string> = { us: 'First Lieutenant', de: 'Oberleutnant', su: 'Senior Lieutenant' };
export function step(m: SoldierRecord, t: TeamRecord): string | null {
  const nation = nationOf(t);
  const kind = sim.templates[t.template]?.kind;
  const way = STEPS[nation][kind === 'companyHq' ? 'company' : kind === 'platoonHq' ? 'platoon' : 'squad'];
  // The lieutenants a company starts with.
  if (m.rank === 'Lieutenant' || m.rank === 'Leutnant') return kind === 'companyHq' ? PLAIN[nation] : null;
  const ranks = way.filter((r) => r !== '>');
  const i = ranks.indexOf(m.rank);
  const from = way.indexOf('>');
  if (i < 0) return null;
  return i < from ? ranks[from]! : ranks[i + 1] ?? null;
}

/** Has he shown that he can do it? Some are good soldiers and never learn to lead. They keep the team, but not the rank. */
export const ready = (m: SoldierRecord, t: TeamRecord): boolean =>
  0.45 * m.traits.leadership + 0.2 * m.traits.initiative + 0.25 * m.traits.nerve + 0.08 * (m.deeds?.length ?? 0) + 0.4 * (t.cohesion - 0.5) + 0.02 * m.battles > 0.36;

const LEVELS: SoldierRecord['experience'][] = ['green', 'trained', 'experienced', 'veteran', 'elite'];
/** Who takes over when nobody has time to ask: the one with the stripes, the one who has been there longest, the one the others look at. */
const claim = (m: SoldierRecord): number => {
  return 0.6 * m.traits.leadership + 0.12 * Math.max(0, height(m.rank)) + 0.12 * LEVELS.indexOf(m.experience) + 0.02 * Math.min(10, m.battles) + (m.deeds ?? []).filter((d) => d.kind === 'tookOver').length * 0.4;
};

/**
 * Teams that have lost their leader. In a squad the best of those who are left takes over. The command of a company or a platoon passes to an officer
 * or a sergeant from the company, and then his own team needs somebody as well.
 */
export function succession(s: CampaignState, g: Battlegroup, where: string, rng: Rng): void {
  const kind = (t: TeamRecord) => sim.templates[t.template]?.kind;
  const headless = (t: TeamRecord): boolean => t.soldiers.length > 0 && led(t) && !t.soldiers.some((m) => m.role === 'leader');
  for (const level of ['companyHq', 'platoonHq', 'rest'] as const) {
    for (const t of g.teams) {
      if (level === 'rest' ? kind(t) === 'companyHq' || kind(t) === 'platoonHq' : kind(t) !== level) continue;
      if (!headless(t)) continue;
      let next: SoldierRecord | undefined;
      if (level !== 'rest') {
        // Somebody who has led men already, and whose own team can spare him.
        const from = g.teams.filter((x) => x !== t && !isVehicle(x) && fitMen(x).length >= 3 && (level === 'companyHq' ? kind(x) === 'platoonHq' : ['rifle', 'machineGun', 'engineer', 'scout'].includes(kind(x) ?? '')));
        const men = from.map((x) => ({ x, m: x.soldiers.find((m) => m.role === 'leader')! })).filter((c) => c.m && (level !== 'companyHq' || OFFICER.test(c.m.rank))).sort((a, b) => claim(b.m) - claim(a.m));
        const best = men[0];
        if (best) {
          next = best.m;
          best.x.soldiers = best.x.soldiers.filter((m) => m !== next);
          t.soldiers.push(next);
        }
      }
      next ??= [...t.soldiers].sort((a, b) => claim(b) - claim(a))[0]!;
      const seat = sim.templates[t.template]!.crew[0]!;
      next.role = 'leader';
      next.weapon = seat.weapon;
      if (seat.sidearm) next.sidearm = seat.sidearm;
      else delete next.sidearm;
      next.history.push({ day: `${s.day}`, place: where, text: level === 'companyHq' ? 'Took over the company' : level === 'platoonHq' ? 'Took over the platoon' : 'Took over the team' });
      const rank = step(next, t);
      if (rank) {
        s.honours = s.honours!.filter((h) => !(h.promoted && !h.given && h.soldier === next!.id));
        s.honours.push({ soldier: next.id, name: next.name, rank: next.rank, group: g.name, side: g.side, day: s.day + rng.int(3, 5), promoted: rank });
      }
      leaderFirst(t);
    }
  }
}

// ---------------------------------------------------------------- before the campaign, and years of it

/** Old soldiers of the eastern front already wear something. The American divisions of July 1944 had only been in battle for a month. */
export function past(teams: TeamRecord[], rng: Rng): void {
  for (const t of teams) {
    const nation = nationOf(t);
    if (nation === 'us') continue;
    for (const m of t.soldiers) {
      const old = m.experience === 'elite' ? 2 : m.experience === 'veteran' ? 1 : 0;
      // Who is nineteen now was a schoolboy when it began.
      if (!old || m.battles < 3 || m.age < 20) continue;
      if (nation === 'de') {
        if (rng.chance(0.25 * old)) {
          m.wounds = 1;
          wear(m, { id: 'woundBadge', day: '0', place: 'Russia', text: `For a wound received in Russia, in the ${m.age > 20 ? 'winter of 1942' : 'summer of 1943'}.` });
        }
        if (rng.chance(0.3 * old)) wear(m, { id: 'ironCross2', day: '0', place: 'Russia', text: `For bravery before the enemy in Russia, in ${rng.pick(m.age > 21 ? ['the summer of 1942', 'the spring of 1943', 'the summer of 1943'] : ['the spring of 1943', 'the summer of 1943'])}.` });
      } else if (rng.chance(0.25 * old)) wear(m, { id: 'courage', day: '0', place: 'the Dnieper', text: 'For the crossing of the Dnieper, in the autumn of 1943.' });
    }
  }
}

/** The clasp counts days of close combat: 15 for bronze, 10 for a man who was badly wounded. About six battles in ten come that close. */
export function clasp(s: CampaignState, g: Battlegroup, m: SoldierRecord, place: string, rng: Rng): void {
  const days = Math.round(m.battles * 0.6);
  if (days < (m.wounds && m.wounds > 1 ? 10 : 15) || has(m, 'closeCombatClasp') || s.honours!.some((h) => h.soldier === m.id && h.medal?.id === 'closeCombatClasp')) return;
  s.honours!.push({ soldier: m.id, name: m.name, rank: m.rank, group: g.name, side: g.side, day: s.day + rng.int(2, 4), medal: { id: 'closeCombatClasp', day: '', place, text: `For ${days >= 15 ? 'fifteen' : 'ten'} days of close combat, man against man.` } });
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "12 July 1944". Campaigns are short, so only the end of one month has to be thought of. */
export function dateOf(start: string, day: number): string {
  const [y, m, d] = start.split('-').map(Number) as [number, number, number];
  const long = [31, y % 4 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]!;
  const n = d + day - 1;
  return n <= long ? `${n} ${MONTHS[m - 1]} ${y}` : `${n - long} ${MONTHS[m % 12]} ${m === 12 ? y + 1 : y}`;
}
