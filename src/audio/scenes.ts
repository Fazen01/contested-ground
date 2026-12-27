import type { BattleEvent, Nation, Side, Vec2 } from '../shared/index.ts';

/**
 * Small fights for the sound bench, about ten seconds each. A shot alone says little: how a sound stands beside the others, near and far, is only heard in the middle of something.
 * The listener lies at 0, 0 and hears about what the player hears in the usual view.
 */
export interface Scene { name: string; text: string; armies: [Nation, Nation]; moments: { after: number; e: BattleEvent }[] }

/** Compass direction in degrees and distance in metres. */
const at = (way: number, far: number): Vec2 => ({ x: Math.sin((way * Math.PI) / 180) * far, y: Math.cos((way * Math.PI) / 180) * far });
const r = (from: number, to: number): number => from + Math.random() * (to - from);

class Script {
  moments: Scene['moments'] = [];
  shot(after: number, weapon: string, from: Vec2, to: Vec2): this {
    this.moments.push({ after, e: { type: 'shot', tick: 0, at: from, weapon, from, to: { x: to.x + r(-5, 5), y: to.y + r(-5, 5) }, fromLift: 0, toLift: 0, hit: false, shooter: '' } });
    return this;
  }
  /** Somebody who goes on firing, never evenly. */
  fires(weapon: string, from: Vec2, to: Vec2, start: number, end: number, every: number): this {
    for (let t = start + r(0, every * 0.6); t < end; t += every * r(0.6, 1.5)) this.shot(t, weapon, from, to);
    return this;
  }
  bang(after: number, size: Extract<BattleEvent, { type: 'explosion' }>['size'], where: Vec2, warned = false): this {
    if (warned && (size === 'mortar' || size === 'heavy')) this.moments.push({ after: Math.max(0, after - 2), e: { type: 'incoming', tick: 0, at: where, size, ticks: Math.min(20, after * 10) } });
    this.moments.push({ after, e: { type: 'explosion', tick: 0, at: where, size } });
    return this;
  }
  says(after: number, side: Side, text: string, where: Vec2): this {
    this.moments.push({ after, e: { type: 'shout', tick: 0, at: where, team: '', side, text, importance: 1 } });
    return this;
  }
  hit(after: number, side: Side, where: Vec2): this {
    this.moments.push({ after, e: { type: 'casualty', tick: 0, at: where, soldier: '', team: '', side, health: 'down' } });
    return this;
  }
  armour(after: number, where: Vec2, result: 'bounce' | 'penetrate' | 'burn'): this {
    this.moments.push({ after, e: { type: 'vehicleHit', tick: 0, at: where, vehicle: '', result } });
    return this;
  }
}

const SCENES: { name: string; text: string; armies: [Nation, Nation]; write: (s: Script) => void }[] = [
  { name: 'Rifles across a field', text: 'Your own rifles beside you, Karabiners from the hedge 160 metres away.', armies: ['us', 'de'], write: (s) => {
    s.shot(0.6, 'kar98k', at(20, 160), at(0, 6)).says(1.4, 'allied', 'Taking cover', at(200, 12));
    for (const way of [230, 250, 200]) s.fires('m1', at(way, r(12, 26)), at(20, 160), 2, 10, 1.4);
    s.fires('bar', at(260, 24), at(20, 160), 3, 10, 2.6).fires('kar98k', at(10, 165), at(0, 5), 2.5, 9, 2.2).fires('kar98k', at(30, 158), at(210, 14), 3, 9, 2.6);
  } },
  { name: 'The machine gun', text: 'An MG 42 finds you from 220 metres. Then somebody is hit.', armies: ['us', 'de'], write: (s) => {
    s.shot(0.8, 'mg42', at(330, 220), at(0, 5)).shot(2.1, 'mg42', at(330, 220), at(90, 10)).hit(2.4, 'allied', at(100, 14)).says(3.6, 'allied', 'Taking cover', at(180, 10));
    s.shot(4.3, 'mg42', at(330, 220), at(200, 9)).fires('mg42', at(330, 220), at(180, 12), 6, 10.5, 1.5).fires('m1919a4', at(210, 30), at(330, 220), 6.4, 11, 1.6);
  } },
  { name: 'Mortars', text: 'You hear them leave, then nothing, then they are there.', armies: ['us', 'de'], write: (s) => {
    for (let i = 0; i < 4; i++) s.shot(0.4 + i * 0.7, 'grw34', at(15, 420), at(0, 0));
    s.bang(5.2, 'mortar', at(60, 70), true).bang(6.1, 'mortar', at(300, 45), true).says(6.6, 'allied', 'Everybody out of here', at(200, 12)).bang(7.3, 'mortar', at(180, 28), true).hit(7.6, 'allied', at(190, 20)).bang(8.4, 'mortar', at(120, 90), true);
  } },
  { name: 'Over the hedge', text: 'Grenades and submachine guns at thirty metres.', armies: ['us', 'de'], write: (s) => {
    s.shot(0.5, 'mk2', at(200, 8), at(0, 30)).bang(3.2, 'grenade', at(0, 32)).says(3.9, 'allied', 'We go in!', at(200, 9)).fires('thompson', at(340, 14), at(0, 32), 4, 8, 0.9).fires('mp40', at(10, 38), at(200, 5), 3.6, 7, 1.1);
    s.shot(5, 'stielhandgranate', at(10, 38), at(120, 12)).bang(7.4, 'grenade', at(110, 16)).hit(7.7, 'allied', at(120, 13)).fires('m1', at(220, 12), at(0, 30), 4.4, 10, 0.8);
  } },
  { name: 'Tank against tank', text: 'A Sherman fires beside you. The Panzer IV answers from 350 metres.', armies: ['us', 'de'], write: (s) => {
    const [ours, theirs] = [at(240, 30), at(40, 350)];
    s.shot(0.8, 'm3_75', ours, theirs).armour(1.4, theirs, 'bounce').shot(4, 'kwk40', theirs, at(230, 40)).bang(4.5, 'shell', at(230, 48)).shot(7.2, 'm3_75', ours, theirs).armour(7.8, theirs, 'penetrate').armour(8.2, theirs, 'burn').fires('m1919tank', ours, theirs, 8.6, 11.5, 1.2);
  } },
  { name: 'Red Army in the snow', text: 'PPSh, DP and a Maxim against Karabiners. A Tiger joins in from far away.', armies: ['su', 'de'], write: (s) => {
    s.fires('mosin', at(220, 18), at(10, 140), 0.5, 10, 1.7).fires('dp27', at(250, 25), at(10, 140), 1.2, 10, 2).fires('ppsh', at(160, 14), at(20, 60), 3, 8, 1.3).fires('sg43', at(200, 60), at(10, 140), 4, 10, 2.4);
    s.fires('kar98k', at(12, 145), at(0, 5), 0.8, 10, 1.6).fires('mg42', at(350, 180), at(200, 10), 2, 10, 2.2).says(2.4, 'allied', 'Taking cover', at(200, 10)).shot(5.5, 'kwk36', at(60, 600), at(200, 40)).bang(6.4, 'shell', at(200, 60));
  } },
];
export const SCENE_LIST = SCENES.map(({ name, text }) => ({ name, text }));
/** The same fight, a little different each time. */
export function makeScene(i: number): Scene {
  const s = new Script();
  const { name, text, armies, write } = SCENES[i]!;
  write(s);
  return { name, text, armies, moments: s.moments.sort((a, b) => a.after - b.after) };
}
