import { beforeAll, describe, expect, it } from 'vitest';
import { MEDALS, advanceBoth, campaign, loadCampaign } from '../../src/campaign/index.ts';
import { dateOf, worth } from '../../src/campaign/honours.ts';
import type { BattleResult, CampaignState, Deed, PendingBattle, Side, SoldierRecord } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';

const deed = (weight: number, more: Partial<Deed> = {}): Deed => ({ day: '', place: 'map', tick: 100, kind: 'rescue', weight, text: 'carried Pvt. Harris out of the open under machine-gun fire', ...more });

/** Plays until there is a battle, and lets the officers settle all but the first one. */
function untilBattle(id: string, side: Side, seed: number): { s: CampaignState; b: PendingBattle; r: BattleResult } {
  let s = campaign.start(id, side, seed);
  for (let i = 0; i < 20; i++) {
    const { state, battles } = advanceBoth(s);
    s = state;
    const [b, ...rest] = battles;
    for (const x of rest) s = campaign.finish(s, x, campaign.settle!(s, x));
    if (b) return { s, b, r: campaign.settle!(s, b) };
  }
  throw new Error('no battle');
}
/** Goes on without any fighting until so many nights are over. */
function nights(s: CampaignState, n: number): CampaignState {
  const day = s.day + n;
  let x = s;
  while (x.day < day && !x.outcome) {
    const { state, battles } = campaign.advance(x, []);
    x = state;
    for (const b of battles) x = campaign.finish(x, b, quiet(campaign.settle!(x, b)));
  }
  return x;
}
/** Nobody is hurt and nobody does anything worth telling. */
function quiet(r: BattleResult): BattleResult {
  for (const side of ['allied', 'axis'] as Side[]) for (const t of r.teams[side]) for (const m of t.soldiers) calm(m);
  return r;
}
function calm(m: SoldierRecord): void {
  m.health = 'fit';
  m.deeds = (m.deeds ?? []).filter((d) => d.day !== '');
}
const find = (s: CampaignState, id: string): SoldierRecord | undefined => [...s.groups.flatMap((g) => g.teams.flatMap((t) => t.soldiers)), ...(s.hospital ?? []).map((h) => h.soldier), ...(s.fallen ?? []).flatMap((f) => (f.man ? [f.man] : []))].find((m) => m.id === id);

beforeAll(async () => {
  for (const id of ['firstfive', 'korsun']) await loadCampaign(id);
}, 60000);

describe('medals', () => {
  it('are rare: a small deed is almost never enough, a great one nearly always', () => {
    const rng = createRng(5);
    const { r } = untilBattle('korsun', 'axis', 1);
    for (const nation of ['us', 'de', 'su'] as const) {
      const man = { ...structuredClone(r.teams.axis[0]!.soldiers[0]!), rank: 'Private', medals: [] };
      const share = (w: number) => Array.from({ length: 2000 }, () => worth(man, nation, deed(w), rng.next())).filter(Boolean).length / 2000;
      expect(share(1), nation).toBeLessThan(0.08);
      expect(share(2), nation).toBeGreaterThan(0.2);
      expect(share(2), nation).toBeLessThan(0.45);
      expect(share(3), nation).toBeGreaterThan(0.85);
    }
  });
  it('fit the man: no first class before the second, no Glory for officers, none for the dead', () => {
    const { r } = untilBattle('korsun', 'axis', 1);
    const plain: SoldierRecord = { ...structuredClone(r.teams.axis[0]!.soldiers[0]!), rank: 'Gefreiter', medals: [] };
    expect(worth(plain, 'de', deed(3), 0.1)).toBe('ironCross2');
    expect(worth({ ...plain, medals: [{ id: 'ironCross2', day: '0', place: '', text: '' }] }, 'de', deed(3), 0.1)).toBe('ironCross1');
    expect(worth({ ...plain, rank: 'Sergeant' }, 'su', deed(3), 0.1)).toBe('glory3');
    expect(worth({ ...plain, rank: 'Lieutenant' }, 'su', deed(3), 0.1)).toBe('redStar');
    expect(worth({ ...plain, rank: 'Sergeant' }, 'su', deed(3, { fell: true }), 0.1)).toBe('redStar');
  });
  it('come some days later, with a citation, also for a man who has died', () => {
    // Several men do something great, so that at least one of each kind is seen.
    const { s, b, r } = untilBattle('firstfive', 'allied', 3);
    quiet(r);
    const men = r.teams.allied.flatMap((t) => t.soldiers.slice(1));
    const [alive, dead] = [men.slice(0, 6), men.slice(6, 12)];
    for (const m of alive) m.deeds = [deed(3)];
    for (const m of dead) Object.assign(m, { health: 'dead', deeds: [deed(3, { fell: true })] });
    const after = campaign.finish(s, b, r);
    const place = campaign.campaigns['firstfive']!.regions.find((x) => x.id === b.region)!.name;
    expect(alive.flatMap((m) => find(after, m.id)!.medals ?? []), 'nothing on the same day').toEqual([]);
    expect(after.honours!.filter((h) => h.medal && [...alive, ...dead].some((m) => m.id === h.soldier)).length).toBe(12);
    const later = nights(after, 7);
    for (const m of [...alive, ...dead]) {
      const now = find(later, m.id)!;
      const brave = (now.medals ?? []).filter((x) => MEDALS[x.id].for === 'bravery');
      expect(brave.length, m.name).toBe(1);
      expect(brave[0]!.text).toMatch(/carried Pvt\. Harris out of the open under machine-gun fire\. /);
      expect(brave[0]!.text).toContain(`${place} on `);
      expect(brave[0]!.text).toMatch(/July 1944/);
      expect(brave[0]!.text, 'whole sentences').not.toMatch(/\.\.|undefined|\bhe He\b/);
      expect(Number(brave[0]!.day)).toBeGreaterThanOrEqual(after.day + 2);
      expect(now.deeds![0]!.place).toBe(place);
    }
    for (const m of dead) expect(later.honours!.find((h) => h.soldier === m.id && h.medal)!.posthumous).toBe(true);
    expect(later.diary.some((d) => /Star|Service Cross/.test(d.text))).toBe(true);
  });
  it('for wounds come to everybody who was hurt, one for each time', () => {
    const { s, b, r } = untilBattle('firstfive', 'allied', 4);
    quiet(r);
    const us = r.teams.allied[0]!.soldiers[1]!;
    const de = r.teams.axis[0]!.soldiers[1]!;
    us.health = de.health = 'lightWound';
    de.wounds = 0;
    const id = (m: SoldierRecord) => (find(later, m.id)!.medals ?? []).map((x) => x.id);
    const later = nights(campaign.finish(s, b, r), 5);
    expect(id(us)).toEqual(['purpleHeart']);
    expect(id(de)).toContain('woundBadge');
  });
});

describe('a leader who falls', () => {
  it('is followed by one of his men, who gets the rank some days later when he does well', () => {
    const { s, b, r } = untilBattle('firstfive', 'allied', 5);
    quiet(r);
    const team = r.teams.allied.find((t) => t.template === 'usRifle')!;
    team.soldiers[0]!.health = 'dead';
    for (const m of team.soldiers) m.traits = { ...m.traits, leadership: 0.8, initiative: 0.8, nerve: 0.8 };
    const after = campaign.finish(s, b, r);
    const now = after.groups.flatMap((g) => g.teams).find((t) => t.id === team.id)!;
    const leader = now.soldiers[0]!;
    expect(leader.role).toBe('leader');
    expect(leader.id).not.toBe(team.soldiers[0]!.id);
    expect(leader.rank, 'the rank comes later').not.toBe('Sergeant');
    const was = leader.rank;
    const later = nights(after, 5);
    const same = later.groups.flatMap((g) => g.teams).find((t) => t.id === team.id)!.soldiers.find((m) => m.id === leader.id)!;
    expect(same.role).toBe('leader');
    expect(same.rank).not.toBe(was);
    expect(same.history.some((e) => /Promoted to/.test(e.text))).toBe(true);
  });
  it('is followed by a sergeant from a squad when he led the platoon, and by a lieutenant when he led the company', () => {
    let seen = 0;
    for (let seed = 1; seed < 12 && seen < 2; seed++) {
      const { s, b, r } = untilBattle('firstfive', 'allied', seed);
      quiet(r);
      for (const kind of ['usPlatoonHq', 'usCompanyHq']) {
        const hq = r.teams.allied.find((t) => t.template === kind);
        const group = hq && s.groups.find((g) => g.teams.some((t) => t.id === hq.id))!;
        if (!hq || hq.soldiers[0]!.health === 'dead' || (kind === 'usCompanyHq' && !group!.teams.some((t) => t.template === 'usPlatoonHq'))) continue;
        const result = structuredClone(r);
        result.teams.allied.find((t) => t.id === hq.id)!.soldiers[0]!.health = 'dead';
        const after = campaign.finish(s, b, result);
        const next = after.groups.flatMap((g) => g.teams).find((t) => t.id === hq.id)!.soldiers[0]!;
        expect(next.rank).toBe(kind === 'usPlatoonHq' ? 'Sergeant' : 'Lieutenant');
        const ids = after.groups.flatMap((g) => g.teams.flatMap((t) => t.soldiers.map((m) => m.id)));
        expect(new Set(ids).size, 'nobody is in two teams').toBe(ids.length);
        for (const t of after.groups.flatMap((g) => g.teams)) if (/Rifle|Hq/.test(t.template) && t.soldiers.length) expect(t.soldiers.filter((m) => m.role === 'leader').length, t.id).toBe(1);
        seen++;
      }
    }
    expect(seen).toBeGreaterThanOrEqual(2);
  });
});

it('a game saved before there were medals goes on', () => {
  const { s, b, r } = untilBattle('firstfive', 'allied', 6);
  delete s.honours;
  for (const f of s.fallen ?? []) delete f.man;
  const after = nights(campaign.finish(s, b, r), 2);
  expect(after.day).toBeGreaterThan(s.day);
  expect(after.honours).toBeDefined();
});
it('knows the date', () => {
  expect(dateOf('1944-07-07', 1)).toBe('7 July 1944');
  expect(dateOf('1944-07-25', 9)).toBe('2 August 1944');
  expect(dateOf('1944-02-25', 6)).toBe('1 March 1944');
});
