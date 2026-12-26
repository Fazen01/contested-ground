import type {
  Battle, BattleEvent, BattleMap, BattleResult, BattleSetup, Contact, ForceSetup, Order, OrderReply, Role, Rng, Side,
  SideView, SimModule, SoldierRecord, TeamRecord, TeamTemplate, TeamView, Vec2, WeaponDef,
} from '../shared/index.ts';
import { TICKS_PER_SECOND, createRng, dist, headingTo } from '../shared/index.ts';

/**
 * PLACEHOLDER so that the game runs from day one. Area A replaces everything behind these exports
 * with the real battle described in docs/REALISM.md. Keep the exports.
 */
const weapons: Record<string, WeaponDef> = {
  m1: { id: 'm1', name: 'M1 rifle', nation: 'us', kind: 'semiRifle', range: { min: 0, effective: 300, max: 900 },
    practicalRate: 20, roundsPerBurst: 1, magazine: 8, reloadSeconds: 4, setupSeconds: 0, suppression: 1, penetration: [], weightKg: 4.3 },
  kar98k: { id: 'kar98k', name: 'Karabiner 98k', nation: 'de', kind: 'rifle', range: { min: 0, effective: 300, max: 900 },
    practicalRate: 10, roundsPerBurst: 1, magazine: 5, reloadSeconds: 5, setupSeconds: 0, suppression: 1, penetration: [], weightKg: 4 },
};
const rifleTeam = (id: string, name: string, nation: 'us' | 'de', weapon: string): TeamTemplate => ({
  id, name, nation, kind: 'rifle', cost: 10, carried: {},
  crew: (['leader', 'rifleman', 'rifleman', 'rifleman', 'rifleman'] as Role[]).map((role) => ({ role, weapon })),
  strength: 'Holds ground and moves well', weakness: 'Helpless against tanks',
});
const templates: Record<string, TeamTemplate> = {
  usRifle: rifleTeam('usRifle', 'Rifle team', 'us', 'm1'),
  deRifle: rifleTeam('deRifle', 'Grenadier team', 'de', 'kar98k'),
};

function raiseTeam(template: string, id: string, rng: Rng): TeamRecord {
  const t = templates[template];
  if (!t) throw new Error(`Unknown team type: ${template}`);
  const soldiers: SoldierRecord[] = t.crew.map((c, i) => ({
    id: `${id}-${i}`, name: `Soldier ${i + 1}`, age: rng.int(18, 32), home: 'Unknown', rank: i === 0 ? 'Sergeant' : 'Private',
    role: c.role, weapon: c.weapon, experience: 'trained',
    traits: { nerve: rng.range(0.3, 0.8), aim: rng.range(0.3, 0.8), fitness: rng.range(0.4, 0.9), leadership: rng.next(), initiative: rng.next() },
    health: 'fit', battles: 0, history: [],
  }));
  return { id, template, soldiers, ammo: Object.fromEntries(t.crew.map((c) => [c.weapon, 80])), fatigue: 0, cohesion: 0.7 };
}

interface Man { rec: SoldierRecord; at: Vec2; heading: number; hp: number; rounds: number; cooldown: number; moving: boolean }
interface Team { rec: TeamRecord; side: Side; men: Man[]; path: Vec2[]; order: TeamView['order'] }

class PlaceholderBattle implements Battle {
  tick = 0;
  private rng: Rng;
  private teams: Team[] = [];
  private log: BattleEvent[] = [];
  private read: Record<string, number> = {};
  private done: BattleResult | null = null;
  private setup: BattleSetup;

  constructor(setup: BattleSetup) {
    this.setup = setup;
    this.rng = createRng(setup.seed);
    for (const side of ['allied', 'axis'] as Side[]) {
      const zone = setup.map.zones.find((z) => z.role === (setup.attacker === side ? 'attacker' : 'defender'))!;
      const xs = zone.outline.map((p) => p.x);
      const ys = zone.outline.map((p) => p.y);
      const force: ForceSetup = setup.forces[side];
      force.teams.forEach((rec, i) => {
        const cx = Math.min(...xs) + ((i + 1) / (force.teams.length + 1)) * (Math.max(...xs) - Math.min(...xs));
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        this.teams.push({
          rec, side, path: [], order: 'none',
          men: rec.soldiers.map((s, k) => ({
            rec: s, at: { x: cx + (k % 3) * 2, y: cy + Math.floor(k / 3) * 2 }, heading: 0, hp: 1, rounds: 80,
            cooldown: this.rng.int(0, 30), moving: false,
          })),
        });
      });
    }
  }

  private alive(t: Team): Man[] {
    return t.men.filter((m) => m.hp > 0);
  }

  step(): void {
    if (this.done) return;
    this.tick++;
    for (const t of this.teams) {
      const men = this.alive(t);
      const goal = t.path[0];
      const lead = men[0];
      if (lead && goal && dist(lead.at, goal) < 1.5) {
        t.path.shift();
        if (t.path.length === 0) t.order = 'none';
      }
      const enemies = this.teams.filter((o) => o.side !== t.side).flatMap((o) => this.alive(o));
      men.forEach((m, k) => {
        const g = t.path[0];
        m.moving = false;
        if (g) {
          const to = { x: g.x + (k % 3) * 2, y: g.y + Math.floor(k / 3) * 2 };
          const d = dist(m.at, to);
          const speed = (t.order === 'fast' ? 3.5 : 1.3) / TICKS_PER_SECOND;
          if (d > 0.3) {
            m.heading = headingTo(m.at, to);
            m.at = { x: m.at.x + ((to.x - m.at.x) / d) * Math.min(speed, d), y: m.at.y + ((to.y - m.at.y) / d) * Math.min(speed, d) };
            m.moving = true;
          }
        }
        if (m.cooldown-- > 0 || m.moving || m.rounds <= 0) return;
        const target = enemies.find((e) => dist(e.at, m.at) < 90);
        if (!target) return;
        m.heading = headingTo(m.at, target.at);
        m.cooldown = this.rng.int(30, 70);
        m.rounds--;
        const hit = this.rng.chance(0.06);
        this.log.push({ tick: this.tick, at: m.at, type: 'shot', weapon: m.rec.weapon, from: { ...m.at }, to: { ...target.at },
          fromLift: 1.2, toLift: 1, hit, shooter: m.rec.id });
        if (hit) {
          target.hp = 0;
          const team = this.teams.find((o) => o.men.includes(target))!;
          this.log.push({ tick: this.tick, at: target.at, type: 'casualty', soldier: target.rec.id, team: team.rec.id, side: team.side, health: 'down' });
        }
      });
    }
    const left = (s: Side) => this.teams.filter((t) => t.side === s).reduce((n, t) => n + this.alive(t).length, 0);
    const total = (s: Side) => this.teams.filter((t) => t.side === s).reduce((n, t) => n + t.men.length, 0);
    const broken = (['allied', 'axis'] as Side[]).find((s) => left(s) <= total(s) * 0.4);
    if (broken || this.tick >= this.setup.minutes * 60 * TICKS_PER_SECOND) this.finish(broken);
  }

  private finish(broken: Side | undefined): void {
    const loss = (s: Side) => ({
      dead: this.teams.filter((t) => t.side === s).reduce((n, t) => n + t.men.filter((m) => m.hp <= 0).length, 0),
      wounded: 0, captured: 0, vehicles: 0,
    });
    this.done = {
      winner: broken === 'allied' ? 'axis' : broken === 'axis' ? 'allied' : 'none',
      how: broken ? 'withdrawal' : 'exhausted',
      summary: broken ? 'The losing side had too few men left and pulled out.' : 'Neither side could decide the battle.',
      durationTicks: this.tick,
      teams: { allied: this.teams.filter((t) => t.side === 'allied').map((t) => t.rec), axis: this.teams.filter((t) => t.side === 'axis').map((t) => t.rec) },
      losses: { allied: loss('allied'), axis: loss('axis') },
      places: this.setup.map.places.map((p) => ({ id: p.id, holder: 'none' })),
      scars: { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] },
      highlights: [],
    };
  }

  order(side: Side, order: Order): OrderReply {
    if (order.type !== 'team') return { ok: false, reason: 'Not possible yet' };
    for (const id of order.teams) {
      const t = this.teams.find((x) => x.rec.id === id && x.side === side);
      if (!t) return { ok: false, reason: 'No such team' };
      t.order = order.order === 'cancel' ? 'none' : order.order;
      t.path = (order.path ?? []).map((p) => ({ ...p }));
    }
    return { ok: true, warnings: [] };
  }

  private teamView(t: Team): TeamView {
    const men = this.alive(t);
    const n = Math.max(1, men.length);
    return {
      id: t.rec.id, template: t.rec.template, name: templates[t.rec.template]!.name, side: t.side,
      at: men.length ? { x: men.reduce((a, m) => a + m.at.x, 0) / n, y: men.reduce((a, m) => a + m.at.y, 0) / n } : { ...t.men[0]!.at },
      soldiers: t.men.map((m) => ({
        id: m.rec.id, name: m.rec.name, role: m.rec.role, weapon: m.rec.weapon, at: { ...m.at }, lift: 0, heading: m.heading,
        posture: m.hp <= 0 ? 'prone' : m.moving ? 'stand' : 'crouch',
        action: m.hp <= 0 ? 'fall' : m.moving ? (t.order === 'fast' ? 'run' : 'walk') : m.cooldown > 25 ? 'fire' : 'aim',
        health: m.hp > 0 ? 'fit' : 'down', nerve: 'steady', pinned: 0, tired: 0, rounds: m.rounds,
      })),
      order: t.order, path: t.path,
      status: men.length ? { text: t.path.length ? 'Moving' : 'Watching', tone: 'calm' } : { text: 'Lost', tone: 'lost' },
      ammo: men.reduce((a, m) => a + m.rounds, 0) / (t.men.length * 80), inCommand: true,
    };
  }

  view(side: Side): SideView {
    const own = this.teams.filter((t) => t.side === side);
    const contacts: Contact[] = this.teams
      .filter((t) => t.side !== side && this.alive(t).length > 0)
      .map((t) => ({ v: this.teamView(t), t }))
      .filter(({ v }) => own.some((o) => this.alive(o).some((m) => dist(m.at, v.at) < 100)))
      .map(({ v }) => ({ id: `c-${v.id}`, at: v.at, uncertainty: 0, level: 'identified', guess: 'infantry', lastSeenTick: this.tick, team: v }));
    return {
      side, tick: this.tick, hour: this.setup.startHour + this.tick / TICKS_PER_SECOND / 3600, weather: this.setup.weather,
      map: this.setup.map, own: own.map((t) => this.teamView(t)), contacts,
      places: this.setup.map.places.map((p) => ({ id: p.id, holder: 'none' })), support: [], ownMorale: 1, enemyMood: 'unknown',
      truceOffered: false, scars: { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] }, smoke: [],
    };
  }

  events(side?: Side): BattleEvent[] {
    const key = side ?? 'all';
    const fresh = this.log.slice(this.read[key] ?? 0);
    this.read[key] = this.log.length;
    return fresh;
  }

  sight(): { clear: number } {
    return { clear: 1 };
  }

  danger(_side: Side, path: Vec2[]): number[] {
    return path.map(() => 0);
  }

  result(): BattleResult | null {
    return this.done;
  }

  checksum(): number {
    let c = this.rng.getState();
    for (const t of this.teams) for (const m of t.men) c = (Math.imul(c, 31) + Math.round(m.at.x * 1000) + Math.round(m.at.y * 1000) * 7 + m.rounds + m.hp) | 0;
    return c;
  }
}

export const sim: SimModule = {
  createBattle: (setup) => new PlaceholderBattle(setup),
  weapons, vehicles: {}, templates, raiseTeam,
};

/** Quick battle for tests, self-play and the first screen. */
export function quickSetup(map: BattleMap, seed: number, teamsPerSide = 4): BattleSetup {
  const rng = createRng(seed);
  const force = (t: string, p: string): ForceSetup => ({
    teams: Array.from({ length: teamsPerSide }, (_, i) => raiseTeam(t, `${p}${i + 1}`, rng.fork(`${p}${i}`))), reserves: [], support: [], morale: 0.8,
  });
  return { seed, map, startHour: 6, weather: 'clear', minutes: 30, attacker: 'allied', forces: { allied: force('usRifle', 'us'), axis: force('deRifle', 'de') } };
}
