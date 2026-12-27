import { weapons } from './data/weapons.ts';
import { dangerAt, homeOf, leaveSlot, send, takeCover } from './men.ts';
import type { Man, State, Team } from './state.ts';
import { able, enemyOf, fit, manned } from './state.ts';

/** What happens around the fight: the wounded, the prisoners, and the last rounds of the dead. */

const near = (a: { x: number; y: number }, c: { x: number; y: number }): number => Math.hypot(a.x - c.x, a.y - c.y);
const free = (m: Man): boolean => able(m) && !m.rides && m.busy === 0 && !m.carries && !m.helps && !m.guards && !m.fetch && m.pinned < 0.25;
const quiet = (b: State, t: Team): boolean => b.tick - t.lastFire > 120;

/** Once a second. */
export function care(b: State): void {
  wounded(b);
  rally(b);
  if (b.tick % 20 === 7) prisoners(b);
  if (b.tick % 100 === 57) shareAmmunition(b);
}

// ---------------------------------------------------------------- the wounded

function wounded(b: State): void {
  for (const m of b.men) {
    if (m.helps) assist(b, m);
    if (m.carries && (!able(m) || m.mood === 'shaken' && m.pinned > 0.6)) putDown(m);
    if (m.carries && !m.way.length && m.busy === 0 && m.team.phase === 'rest') putDown(m);
  }
  for (const w of b.men) {
    if (w.health !== 'down' || w.gone || w.carriedBy || w.bleedOut === 0 || (w.id + Math.floor(b.tick / 10)) % 4 !== 0) continue;
    if (b.men.some((h) => h.helps === w)) continue;
    let best: Man | null = null;
    let top = 0;
    for (const h of b.men) {
      if (h.side !== w.side || !free(h) || h.way.length) continue;
      const medic = h.rec.role === 'medic';
      const d = near(h, w);
      if (d > (medic ? 80 : 14)) continue;
      // Friends help when it is quiet. The medic also goes when it is not, but not into the fire itself.
      if (!medic && (h.team !== w.team || !quiet(b, h.team) || h.weapon.kind === 'lmg' || h.weapon.kind === 'mmg' || h.team.order?.kind === 'assault' || h.team.phase === 'moving')) continue;
      if (dangerAt(b, w.side, w.x, w.y) > (medic ? 0.55 : 0.25) && b.tick - w.lastNearMiss < 300) continue;
      const v = (medic ? 3 : 1) - d / 60;
      if (v > top) {
        top = v;
        best = h;
      }
    }
    if (!best) continue;
    const a = Math.atan2(best.x - w.x, best.y - w.y);
    if (!send(b, best, w.x + Math.sin(a) * 0.7, w.y + Math.cos(a) * 0.7, w.floor, near(best, w) > 10 ? 'run' : 'sneak', 12000)) continue;
    leaveSlot(best);
    best.helps = w;
  }
}

function assist(b: State, m: Man): void {
  const w = m.helps!;
  if (fit(w)) {
    comfort(b, m, w);
    return;
  }
  if (!able(m) || w.health !== 'down' || w.carriedBy || m.pinned > 0.6) {
    m.helps = null;
    return;
  }
  if (m.way.length || m.busy > 0) return;
  if (near(m, w) > 2) {
    m.helps = null;
    return;
  }
  m.heading = Math.atan2(w.x - m.x, w.y - m.y);
  m.pose = 'crouch';
  m.act = 'help';
  const medic = m.rec.role === 'medic';
  m.busy = medic ? 140 : 220;
  m.then = () => {
    m.helps = null;
    m.helped++;
    if (medic || w.bleedOut < 0 || b.rngMen.chance(0.6)) w.bleedOut = 0;
    else w.bleedOut += 3000;
    for (const f of w.team.men) if (fit(f) && near(f, w) < 25) f.nerve = Math.min(1, f.nerve + 0.025);
    if (!takeCover(b, m, 14, null, 0.3)) m.pose = 'prone';
  };
}

/** A man who cannot move any more hears no orders. His leader, or an officer close by, goes over to him. An officer also stops men who run past him. */
function rally(b: State): void {
  for (const w of b.men) {
    if ((w.mood !== 'frozen' && w.mood !== 'fleeing') || !fit(w) || w.inside || b.tick - w.moodSince < 80) continue;
    const runs = w.mood === 'fleeing';
    if (!runs && (w.id + Math.floor(b.tick / 10)) % 3 !== 0) continue;
    if (b.men.some((h) => h.helps === w)) continue;
    for (const t of b.teams) {
      if (t.side !== w.side || t.gone || t.vehicle || (t !== w.team && t.tpl.kind !== 'platoonHq' && t.tpl.kind !== 'companyHq')) continue;
      const h = t.men.find((x) => x.leads);
      if (!h || h === w || !free(h) || h.rec.traits.leadership < 0.3) continue;
      const d = near(h, w);
      if (runs) {
        if (d > 13 || h.pinned > 0.2 || !b.rngMen.chance(0.25 + 0.4 * h.rec.traits.leadership)) continue;
        Object.assign(w, { mood: 'shaken', moodSince: b.tick, nerve: Math.max(w.nerve, 0.3), way: [], pinned: Math.min(w.pinned, 0.2) });
        b.shout(w.team, `${h.rec.name} stops ${w.rec.name}, who was running away`, 1, 30);
        note(h, 'stopped a man who ran');
        break;
      }
      if (d > (t === w.team ? 28 : 45) || t.phase === 'rush' || t.phase === 'assault' || t.holdFire || t.order?.kind === 'fallBack' || t.order?.kind === 'fast') continue;
      // Not into the fire himself.
      if (dangerAt(b, w.side, w.x, w.y) > 0.45 && b.tick - w.lastNearMiss < 60) continue;
      const a = Math.atan2(h.x - w.x, h.y - w.y);
      if (!send(b, h, w.x + Math.sin(a) * 0.8, w.y + Math.cos(a) * 0.8, w.floor, b.tick - h.team.lastFire < 80 ? 'crawl' : 'sneak', 8000)) continue;
      leaveSlot(h);
      h.helps = w;
      break;
    }
  }
}

function comfort(b: State, m: Man, w: Man): void {
  if (!able(m) || w.mood !== 'frozen' || m.pinned > 0.7) {
    m.helps = null;
    return;
  }
  if (m.way.length || m.busy > 0) return;
  if (near(m, w) > 2) {
    m.helps = null;
    return;
  }
  m.heading = Math.atan2(w.x - m.x, w.y - m.y);
  m.pose = b.tick - m.team.lastFire < 80 ? 'prone' : 'crouch';
  m.act = 'help';
  m.busy = 70;
  m.then = () => {
    m.helps = null;
    if (fit(w) && w.mood === 'frozen') {
      Object.assign(w, { mood: 'shaken', moodSince: b.tick, nerve: Math.max(w.nerve, 0.24 + 0.2 * m.rec.traits.leadership), pinned: Math.min(w.pinned, 0.2), duckUntil: 0 });
      b.shout(m.team, `${m.rec.name} gets ${w.rec.name} going again`, 1, 20);
      note(m, 'got a man going who could not move any more');
    }
    if (!takeCover(b, m, 14, null, 0.3)) m.pose = 'prone';
  };
}

const note = (m: Man, text: string): void => {
  if (!m.notes.includes(text)) m.notes.push(text);
};

/** A team that falls back takes its wounded along, one man for each. */
export function takeWounded(b: State, t: Team): number {
  let n = 0;
  for (const w of t.men) {
    if (w.health !== 'down' || w.gone || w.carriedBy) continue;
    const h = t.men.filter((m) => able(m) && !m.carries && m.pinned < 0.5 && near(m, w) < 16 && m.weapon.kind !== 'lmg' && m.weapon.kind !== 'mmg').sort((p, q) => near(p, w) - near(q, w))[0];
    if (!h) continue;
    leaveSlot(h);
    h.carries = w;
    w.carriedBy = h;
    h.x = w.x;
    h.y = w.y;
    h.busy = 20;
    h.act = 'help';
    n++;
  }
  if (n) b.shout(t, n === 1 ? 'We take our wounded man along' : `We take our ${n} wounded along`, 1, 30);
  return n;
}

function putDown(m: Man): void {
  const w = m.carries!;
  m.carries = null;
  w.carriedBy = null;
}

// ---------------------------------------------------------------- prisoners

function prisoners(b: State): void {
  for (const p of b.men) {
    if (p.mood !== 'surrendered' || p.gone || p.health === 'dead' || p.health === 'down') continue;
    if (p.guard) {
      const g = p.guard;
      if (!fit(g) || g.mood === 'fleeing') {
        // Nobody watches him any more. He slips away.
        if (g.guards === p) g.guards = null;
        p.guard = null;
        p.mood = 'shaken';
        p.nerve = 0.22;
        p.moodSince = b.tick;
        continue;
      }
      if (b.tick - p.moodSince > 450) {
        p.gone = true;
        p.captured = true;
        g.guards = null;
        p.guard = null;
      }
      continue;
    }
    let best: Man | null = null;
    let d = 32;
    for (const e of b.men) {
      if (e.side === p.side || !free(e)) continue;
      const q = near(e, p) + (e.weapon.kind === 'lmg' || e.weapon.kind === 'mmg' || e.leads ? 15 : 0);
      if (q < d) {
        d = q;
        best = e;
      }
    }
    if (best) {
      p.guard = best;
      best.guards = p;
      p.moodSince = b.tick;
      best.notes.push('brought in a prisoner');
      send(b, best, p.x + 1.2, p.y, p.floor, 'walk', 8000);
      best.then = null;
      p.way = [];
      p.pose = 'stand';
      b.shout(best.team, `${best.rec.name} takes a prisoner`, 2, 15);
      b.highlight(2, p, 'A prisoner', `${best.rec.name} brings in ${p.rec.name}`);
      const home = homeOf(b, enemyOf(p.side));
      p.heading = Math.atan2(home.x - p.x, home.y - p.y);
    } else if (b.tick - p.moodSince > 600 && !b.men.some((e) => e.side !== p.side && fit(e) && near(e, p) < 60)) {
      // The enemy never came to fetch him.
      p.mood = 'shaken';
      p.nerve = 0.25;
      p.moodSince = b.tick;
    }
  }
}

// ---------------------------------------------------------------- ammunition

/** Teams that run dry take from neighbours who have plenty, and from those who do not need it any more. */
function shareAmmunition(b: State): void {
  for (const t of b.teams) {
    if (t.gone || manned(t) || !quiet(b, t) || !t.men.some(able)) continue;
    for (const id of new Set(t.men.filter(fit).map((m) => m.weapon.id))) {
      const full = t.start[id] ?? weapons[id]!.magazine * 4;
      const have = t.ammo[id] ?? 0;
      if (have > full * 0.35) continue;
      let taken = 0;
      for (const o of b.teams) {
        if (o === t || o.side !== t.side || !(o.ammo[id]! > 0)) continue;
        const dead = !o.men.some((m) => fit(m));
        const at = dead ? o.men.find((m) => m.health === 'dead' || m.health === 'down') : o.centre;
        if (!at || near(at, t.centre) > 30) continue;
        if (!dead && o.ammo[id]! < (o.start[id] ?? 1) * 0.55) continue;
        const n = Math.floor(o.ammo[id]! * (dead ? 0.6 : 0.3));
        o.ammo[id]! -= n;
        taken += n;
        if (taken > full * 0.4) break;
      }
      if (taken > weapons[id]!.magazine) {
        t.ammo[id] = have + taken;
        b.shout(t, 'Found more ammunition', 1, 300);
      }
    }
  }
}
