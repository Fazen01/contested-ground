import type { Battle, BattleEvent, Side, SideView, SoldierView, TeamView, VehicleView } from '../../shared/index.ts';

/**
 * Remembers where every man was twice a second, packed small, so that the battle can be watched again afterwards
 * with both sides visible. About 5 MB for 200 men in 30 minutes.
 */
const EVERY = 5;
const POSTURES = ['stand', 'crouch', 'prone'] as const;
const HEALTHS = ['fit', 'wounded', 'down', 'dead'] as const;
const NERVES = ['steady', 'shaken', 'frozen', 'fleeing', 'surrendered'] as const;
const ACTIONS = ['idle', 'walk', 'run', 'crawl', 'aim', 'fire', 'reload', 'throw', 'setup', 'help', 'hide', 'fall'] as const;

interface Man { team: string; side: Side; fixed: SoldierView }
interface Frame { tick: number; men: Uint16Array; vehicles: { team: string; v: VehicleView }[]; holders: SideView['places'] }

export class Recorder {
  readonly frames: Frame[] = [];
  readonly events: BattleEvent[] = [];
  private men: Man[] = [];
  private index = new Map<string, number>();
  private teams = new Map<string, TeamView>();

  constructor(battle: Battle) {
    this.note(battle);
  }
  note(battle: Battle): void {
    if (battle.tick % EVERY !== 0) return;
    this.events.push(...battle.events());
    const views = [battle.view('allied'), battle.view('axis')];
    const vehicles: Frame['vehicles'] = [];
    for (const view of views) {
      for (const t of view.own) {
        this.teams.set(t.id, t);
        if (t.vehicle) vehicles.push({ team: t.id, v: { ...t.vehicle } });
        for (const s of t.soldiers) {
          if (this.index.has(s.id)) continue;
          this.index.set(s.id, this.men.length);
          this.men.push({ team: t.id, side: view.side, fixed: s });
        }
      }
    }
    const data = new Uint16Array(this.men.length * 5);
    for (const view of views) {
      for (const t of view.own) {
        for (const s of t.soldiers) {
          const i = this.index.get(s.id)! * 5;
          data[i] = Math.round((s.at.x + 50) * 50);
          data[i + 1] = Math.round((s.at.y + 50) * 50);
          data[i + 2] = Math.round((((s.heading / (Math.PI * 2)) % 1) + 1) * 256) & 255;
          data[i + 3] = 1 | (POSTURES.indexOf(s.posture) << 1) | (HEALTHS.indexOf(s.health) << 3) | (NERVES.indexOf(s.nerve) << 5) | (ACTIONS.indexOf(s.action) << 8);
          data[i + 4] = Math.round(Math.min(s.lift, 60) * 100);
        }
      }
    }
    this.frames.push({ tick: battle.tick, men: data, vehicles, holders: views[0]!.places });
  }
  get length(): number {
    return this.frames.at(-1)?.tick ?? 0;
  }
  /** Both sides at one moment, as if the player knew everything. Works with the ordinary battle scene. */
  at(tick: number, base: SideView): SideView {
    const f = Math.min(tick / EVERY, this.frames.length - 1);
    const a = this.frames[Math.floor(f)]!;
    const b = this.frames[Math.min(Math.floor(f) + 1, this.frames.length - 1)]!;
    const k = f - Math.floor(f);
    const teams = new Map<string, TeamView>();
    this.men.forEach((m, n) => {
      const i = n * 5;
      const code = a.men[i + 3];
      if (!code) return;
      const next = b.men[i + 3] ? b : a;
      const x = a.men[i]! + (next.men[i]! - a.men[i]!) * k;
      const y = a.men[i + 1]! + (next.men[i + 1]! - a.men[i + 1]!) * k;
      let team = teams.get(m.team);
      if (!team) {
        const t = this.teams.get(m.team)!;
        const vehicle = a.vehicles.find((v) => v.team === m.team)?.v;
        team = { ...t, soldiers: [], path: [], order: 'none', at: { x: 0, y: 0 } };
        if (vehicle) team.vehicle = vehicle;
        teams.set(m.team, team);
      }
      team.soldiers.push({
        ...m.fixed, at: { x: x / 50 - 50, y: y / 50 - 50 }, heading: (a.men[i + 2]! / 256) * Math.PI * 2, lift: a.men[i + 4]! / 100,
        posture: POSTURES[(code >> 1) & 3]!, health: HEALTHS[(code >> 3) & 3]!, nerve: NERVES[(code >> 5) & 7]!, action: ACTIONS[(code >> 8) & 15]!,
      });
    });
    const own: TeamView[] = [];
    const contacts: SideView['contacts'] = [];
    for (const t of teams.values()) {
      const up = t.soldiers.filter((s) => s.health === 'fit' || s.health === 'wounded');
      const from = up.length ? up : t.soldiers;
      t.at = { x: from.reduce((s, m) => s + m.at.x, 0) / from.length, y: from.reduce((s, m) => s + m.at.y, 0) / from.length };
      if (t.side === base.side) own.push(t);
      else contacts.push({ id: `r-${t.id}`, at: t.at, uncertainty: 0, level: 'identified', guess: t.vehicle ? 'tank' : 'infantry', lastSeenTick: a.tick, team: t });
    }
    return { ...base, tick: a.tick, hour: base.hour + (a.tick - base.tick) / 36000, own, contacts, places: a.holders, smoke: [] };
  }
}
