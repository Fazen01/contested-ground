import type { BattleEvent, BattleMap, BattleResult, Side, SoldierRecord, TeamRecord, Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { sim } from '../../sim/index.ts';
import type { Screen } from '../app.ts';
import { everyFrame, h, setText } from '../parts/dom.ts';
import { icon, teamSymbol } from '../parts/icons.ts';
import { SheetView } from '../parts/sheet.ts';
import type { BattlePlan, BattleRun } from '../game/run.ts';
import { afterwards } from '../game/afterwards.ts';
import { openSoldier, photoOf } from '../parts/soldier.ts';
import { hasCamera } from '../parts/photo.ts';
import { causeIn, countCauses } from '../game/causes.ts';
import { outline, staffArrow } from '../game/expected.ts';
import { EXPERIENCE, HOW, RECORD_HEALTH, ROLE_NAME, clock, count, listed, other, rankWord, shortName, shortRank, shortTeam, signOf, tellApart, verdict } from '../game/words.ts';
import type { Moment } from './replay.ts';
import './result.css';

/** Lines in a man's book that tell how he was hurt. The others tell what he did. */
const HURT = /^(badly |lightly |slightly )?(wounded|killed|hit by|hit, |captured|missing|taken prisoner|surrendered)/i;
const BLUE = '#29599c';
const RED = '#ae3526';

/** A battle that was settled without being played: the numbers and the men, but nothing to watch. */
export interface Report { plan: BattlePlan; player: Side; settled: BattleResult }
type Change = { lines: string[]; label: string; next: () => void } | null;

/** "PPSh-41" is one word on paper: no line may end inside it. */
const whole = (text: string): string => text.replace(/([A-Za-z])-(?=\d)/g, '$1-\u2060');
/** The rules name what hit one man. Where many fell it is told in the plural. */
const many = (text: string): string => text.replace(/(most of them by )(an? .+?)(\.?)$/, (all, start: string, cause: string, end: string) => { const g = causeIn(cause); return g ? `${start}${g.toLowerCase()}${end}` : all; });

/** After the battle: what happened, who lived, and the whole fight drawn again on the map. */
export function resultScreen(run: BattleRun | Report, change: Change, o: { menu: () => void; again: () => void; turn?: () => void; watch: (m: Moment) => void }): Screen {
  const r = 'settled' in run ? run.settled : run.battle.result()!;
  const { setup, title } = run.plan;
  const me = run.player;
  const foe = other(me);
  const own = r.teams[me];
  tellApart(own);
  const before = setup.forces[me].teams;
  const men = own.flatMap((t) => t.soldiers);
  const lost = men.filter((m) => m.health !== 'fit' && m.health !== 'lightWound').length;

  // ---- numbers
  /** Also those who came later. */
  const sent = (s: Side) => r.teams[s].reduce((n, t) => n + t.soldiers.length, 0);
  const row = (label: string, a: number, b: number | string) => h('tr', null, h('th', null, label), h('td', null, a), h('td', null, b));
  const book = new Map([...r.teams[me], ...r.teams[foe]].flatMap((t) => t.soldiers).map((m) => [m.id, m.history.findLast((e) => HURT.test(e.text) || / wounded by |killed by /.test(e.text))?.text ?? '']));
  const causes = 'settled' in run ? [] : countCauses(run.recorder.events, (id) => causeIn(book.get(id) ?? ''));
  const table = h('table.count', null,
    h('thead', null, h('tr', null, h('th'), h('th.own', null, 'Ours'), h('th.foe', null, 'Theirs'))),
    h('tbody', null, row('Men sent', sent(me), sent(foe)), row('Killed', r.losses[me].dead, r.losses[foe].dead), row('Wounded', r.losses[me].wounded, r.losses[foe].wounded),
      row('Captured', r.losses[me].captured, r.losses[foe].captured), r.losses[me].vehicles + r.losses[foe].vehicles ? row('Vehicles', r.losses[me].vehicles, r.losses[foe].vehicles) : null),
    causes.length ? h('tbody.by', null, h('tr', null, h('th', { colspan: 3 }, 'What hit them')), causes.map((c) => row(c.group, c.hit[me], c.hit[foe]))) : null);
  const held = r.places.filter((p) => !('settled' in run) || p.holder !== 'none').map((p) => ({ name: setup.map.places.find((x) => x.id === p.id)?.name ?? p.id, by: p.holder }));
  // Whoever leaves the field gives up what he still held.
  const left = (by: string) => by !== 'none' && by !== r.winner && r.winner !== 'none' && ['withdrawal', 'surrender', 'destroyed'].includes(r.how);
  const remarks = 'settled' in run ? [] : afterwards(run);
  /** Shows a moment on the map beside it. Set as soon as there is one. */
  let look: (x: { tick?: number | undefined; at?: Vec2 | undefined }) => void = () => undefined;
  const margin = h('div.margin.outcome', null,
    h('p.head', { style: 'font-style:italic' }, 'settled' in run ? `${title}, ${clock(setup.startHour)}` : `${title}, ${clock(setup.startHour)} to ${clock(setup.startHour + r.durationTicks / 36000)}`),
    h('h1.map-title', null, verdict(r.winner, me, setup.attacker)),
    h('p.lead', null, r.summary), h('p.quiet', null, `${HOW[r.how]}. ${lost === 0 ? 'Everyone came back.' : `${count(lost, 'man', 'men')} of ${men.length} did not come back to the line.`}`),
    h('div.told.scroll', null,
    remarks.length ? h('section.sergeant-says', null, h('p.hand', null, 'What the sergeant says'), h('ul', null, remarks.map((x) => h('li', { 'data-tone': x.tone }, x.tick === undefined ? h('span', null, x.text)
      : h('button', { type: 'button', tip: 'Look at it on the map.', onclick: () => { audio.ui('click'); look(x); } }, x.text))))) : null,
    table,
    held.length ? h('ul.held', null, held.map((p) => h('li', { 'data-by': left(p.by) ? 'none' : p.by === me ? 'own' : p.by === 'none' ? 'none' : 'foe' }, h('b', null, p.name), left(p.by) ? 'given up' : p.by === me ? 'ours' : p.by === 'none' ? 'nobody' : 'theirs'))) : null,
    change?.lines.length ? h('div.changed', null, h('h2.head', null, 'What it changed'), change.lines.map((l) => h('p', null, l))) : null,
    ),
    h('div.actions', null, change ? h('button.btn.big.main', { type: 'button', onclick: change.next }, change.label)
      : [h('button.btn.big', { type: 'button', onclick: o.again }, 'Fight it again'), o.turn ? h('button.btn.big', { type: 'button', tip: 'The same place at the same hour, from the other side: against the men you have just led.', onclick: o.turn }, 'Change sides') : null, h('button.btn.big.main', { type: 'button', onclick: o.menu }, 'Main menu')]));

  // ---- the men
  const today = (m: SoldierRecord) => m.history.slice(before.flatMap((t) => t.soldiers).find((x) => x.id === m.id)?.history.length ?? 0);
  /** What the rules call a deed comes first, the greatest at the top. Without any, the lines of the day that are not wounds. */
  const known = new Map(before.flatMap((t) => t.soldiers).map((m) => [m.id, m.deeds?.length ?? 0]));
  const great = own.flatMap((t) => t.soldiers.flatMap((m) => (m.deeds ?? []).slice(known.get(m.id) ?? 0).map((d) => ({ m, t, text: `${d.text.charAt(0).toUpperCase()}${d.text.slice(1)}`, weight: d.weight, tick: d.tick })))).sort((a, b) => b.weight - a.weight);
  const deeds = own.flatMap((t) => t.soldiers.flatMap((m) => today(m).map((e) => ({ m, t, text: e.text })))).filter((d) => !HURT.test(d.text));
  const fate = (m: SoldierRecord) => ({ fit: 'ok', lightWound: 'light', evacuated: 'hurt', dead: 'dead', captured: 'gone', missing: 'gone' })[m.health];
  const how = (m: SoldierRecord) => { const line = today(m).findLast((e) => HURT.test(e.text))?.text; return line ? line.charAt(0).toLowerCase() + line.slice(1).replace(/\.$/, '').replace(' with the company', '').replace('wounded and carried', 'carried') : RECORD_HEALTH[m.health].toLowerCase(); };
  const root = (): HTMLElement => people.closest('main') ?? document.body;
  const pageOf = (man: SoldierRecord, t: TeamRecord) => openSoldier(root(), { man, team: t, season: setup.map.season, when: run.plan.when });
  /** Where a man of ours was at that moment, from the recording. */
  const standing = (id: string, tick: number): Vec2 | undefined => ('settled' in run ? undefined : run.recorder.at(tick, run.view()).own.flatMap((x) => x.soldiers).find((x) => x.id === id)?.at);
  const team = (t: TeamRecord) => {
    const def = sim.templates[t.template];
    const up = t.soldiers.filter((m) => fate(m) === 'ok' || fate(m) === 'light').length;
    return h('section.fate', null, h('header', null, teamSymbol(signOf(t)), h('h3', null, h('b', null, shortTeam(def?.name ?? 'Team')), ' ', shortName(t.soldiers[0]?.name ?? '')), h('span.quiet', null, up === t.soldiers.length ? 'all back' : `${up} of ${t.soldiers.length} back`)),
      h('ul', null, t.soldiers.map((m) => h('li', { 'data-fate': fate(m), tip: () => [h('b', null, m.name), h('br'), `${rankWord(m.rank)}, ${ROLE_NAME[m.role].toLowerCase()}, ${m.age}, from ${m.home}. ${EXPERIENCE[m.experience]}.`, h('br'), RECORD_HEALTH[m.health], '.', today(m).map((e) => [h('br'), e.text])] },
        h('button.his-name', { type: 'button', onclick: () => pageOf(m, t) }, m.name), h('em', null, m.health === 'fit' ? '' : whole(how(m)))))));
  };
  /** The same deed of many men is one line, the names first. */
  const remembered = (all: { m: SoldierRecord; text: string }[]): { who: string; text: string }[] => {
    const by = new Map<string, string[]>();
    for (const d of all) by.set(d.text, [...(by.get(d.text) ?? []), `${shortRank(d.m.rank)} ${d.m.name}`]);
    return [...by].flatMap(([text, who]) => { const t = text.replace(/\.$/, ''); return who.length > 2 ? [{ who: who.join(', '), text: t === 'Took over the team' ? 'Took over their teams' : t }] : who.map((w) => ({ who: w, text: t })); });
  };
  /** Several men who did the same are told of in one sentence. */
  const sameDeeds = (l: typeof great): { all: typeof great; text: string; tick: number }[] => {
    const by = new Map<string, typeof great>();
    for (const d of l) by.set(d.text, [...(by.get(d.text) ?? []), d]);
    return [...by].map(([text, all]) => ({ text, all, tick: all[0]!.tick }));
  };
  const people = h('div.people.scroll', null,
    great.length ? h('section.deeds', null, h('h2.head', null, 'Remembered'), sameDeeds(great).slice(0, 8).map(({ all, text, tick }, i) => {
      const d = all[0]!;
      const who = all.flatMap((x, k) => [k ? (k === all.length - 1 ? ' and ' : ', ') : null, h('button.his-name', { type: 'button', onclick: () => pageOf(x.m, x.t) }, h('b', null, `${shortRank(x.m.rank)} ${x.m.name}${k === all.length - 1 ? '. ' : ''}`))]);
      const line = h('p', null, who, ' ', 'settled' in run ? h('span', null, whole(`${text}.`))
        : h('button.his-deed', { type: 'button', tip: 'Look at it on the map.', onclick: () => { audio.ui('click'); look({ tick, at: standing(d.m.id, tick) }); } }, whole(`${text}.`)));
      // One face for the day: the man who did the most.
      return i || !hasCamera() ? line : h('div.first-deed', null, h('button', { type: 'button', 'aria-label': `The page of ${d.m.name}`, onclick: () => pageOf(d.m, d.t) }, photoOf({ man: d.m, team: d.t, season: setup.map.season }, (p) => p.closest('.first-deed')?.replaceWith(line))), line);
    })) :
    deeds.length ? h('section.deeds', null, h('h2.head', null, 'Remembered'), remembered(deeds).slice(0, 8).map((d) => h('p', null, h('b', null, `${d.who}. `), whole(`${d.text}.`)))) : null,
    h('h2.head', null, 'The men'), own.map(team));

  if ('settled' in run) {
    const sheet = new SheetView(setup.map, { scars: r.scars });
    sheet.marks = (ctx, v) => paintReport(ctx, v, setup.map, setup.attacker === me, r.winner === 'none' ? null : r.winner === me);
    const el = h('main.screen.paper.result-screen', { style: `--shape:${setup.map.width / setup.map.height}` }, margin, people, h('div.review.report', null, h('figure.neat', null, sheet.el, h('figcaption', null, h('span', null, h('b', null, title)), h('span', null, 'Your officers led this battle.')))));
    return { el, dispose: () => sheet.dispose() };
  }
  // ---- what the enemy wanted, under the map: each line shows its moment
  const his = !run.enemy.notes.length ? null : h('section.his-plan.scroll', null, h('h2.head', null, 'What he had in mind'), h('p', null, run.enemy.who), h('ol', null, run.enemy.notes.map((n) => h('li', null,
    h('button', { type: 'button', tip: 'Look at it on the map.', onclick: () => { audio.ui('click'); look(n); } }, h('time', null, clock(setup.startHour + n.tick / 36000)),
      h('span', null, n.text, n.again.length ? h('i', null, ` Again at ${listed(n.again.map((t) => clock(setup.startHour + t / 36000)))}.`) : null))))));
  // ---- the battle drawn again
  const view = run.view();
  const rec = run.recorder;
  const moments: Moment[] = r.highlights.length ? r.highlights : findMoments(rec.events, me);
  const sheet = new SheetView(setup.map, { scars: r.scars });
  let at = 0;
  let playing = true;
  const last = Math.max(1, r.durationTicks);
  const time = h('b.num');
  const what = h('p.what');
  const play = h('button.play', { type: 'button', 'aria-label': 'Play', onclick: () => { playing = !playing; if (playing && at >= last) at = 0; audio.ui('click'); } });
  const graph = h<HTMLCanvasElement>('canvas.graph');
  const seek = (e: PointerEvent) => { if (e.buttons & 1) { at = clamp((e.offsetX / graph.clientWidth) * last, 0, last); playing = false; } };
  graph.addEventListener('pointerdown', seek);
  graph.addEventListener('pointermove', seek);
  const list = h('ol.moments.scroll', null, moments.map((m, i) => h('li', null, h('button', { type: 'button', onclick: () => { at = Math.max(0, m.tick - 60); playing = true; chosen = i; audio.ui('click'); } }, h('time', null, clock(setup.startHour + m.tick / 36000)), h('b', null, m.title), h('span', null, whole(many(m.text)))), h('button.link.small', { type: 'button', onclick: () => { audio.ui('page'); o.watch(m); } }, 'See it on the ground'))));
  let chosen = -1;
  /** A place somebody talked about, with a circle around it like a chosen moment. */
  let spot: { tick: number; at?: Vec2 | undefined } | null = null;
  look = (x) => { spot = { tick: x.tick!, at: x.at }; at = Math.max(0, spot.tick - 80); playing = true; chosen = -1; };
  const shots = rec.events.filter((e) => e.type === 'shot');
  const bangs = rec.events.filter((e) => e.type === 'explosion');
  const falls = rec.events.filter((e): e is Extract<BattleEvent, { type: 'casualty' }> => e.type === 'casualty' && e.health !== 'wounded');
  const sideOf = new Map<string, Side>();
  for (const s of [me, foe]) for (const t of setup.forces[s].teams) for (const m of t.soldiers) sideOf.set(m.id, s);
  const from = (list2: BattleEvent[], tick: number) => { let lo = 0; let hi = list2.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (list2[mid]!.tick < tick) lo = mid + 1; else hi = mid; } return lo; };

  sheet.marks = (ctx, v) => {
    const s = rec.at(at, view);
    ctx.lineCap = 'round';
    for (let i = from(shots, at - 14); i < shots.length && shots[i]!.tick <= at; i++) {
      const e = shots[i] as Extract<BattleEvent, { type: 'shot' }>;
      const [a, b] = [v.to(e.from), v.to(e.to)];
      ctx.strokeStyle = sideOf.get(e.shooter) === me ? BLUE : RED;
      ctx.globalAlpha = 0.5 * (1 - (at - e.tick) / 14);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let i = from(bangs, at - 40); i < bangs.length && bangs[i]!.tick <= at; i++) {
      const p = v.to(bangs[i]!.at);
      const k = (at - bangs[i]!.tick) / 40;
      ctx.globalAlpha = 0.8 * (1 - k);
      ctx.fillStyle = '#7a4a1e';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 + k * 11, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.6;
    for (const e of falls) {
      if (e.tick > at) break;
      const p = v.to(e.at);
      ctx.strokeStyle = e.side === me ? BLUE : RED;
      ctx.beginPath(); ctx.moveTo(p.x - 3.2, p.y - 3.2); ctx.lineTo(p.x + 3.2, p.y + 3.2); ctx.moveTo(p.x + 3.2, p.y - 3.2); ctx.lineTo(p.x - 3.2, p.y + 3.2); ctx.stroke();
    }
    for (const t of [...s.own, ...s.contacts.flatMap((c) => (c.team ? [c.team] : []))]) {
      ctx.fillStyle = t.side === me ? BLUE : RED;
      for (const m of t.soldiers) {
        if (m.health === 'dead' || m.health === 'down' || t.vehicle) continue;
        const p = v.to(m.at);
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, 7); ctx.fill();
      }
      if (t.vehicle) {
        const p = v.to(t.vehicle.at);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t.vehicle.heading); ctx.fillRect(-4, -7, 8, 14); ctx.restore();
      }
    }
    const m = chosen < 0 ? spot : moments[chosen];
    if (m?.at && Math.abs(m.tick - at) < 260) {
      const p = v.to(m.at);
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgb(233 232 218 / .7)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 27, 0, 7); ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = '#c98f00';
      ctx.beginPath(); ctx.arc(p.x, p.y, 27, 0, 7); ctx.stroke();
    }
  };
  const drawGraph = () => {
    const w = graph.clientWidth;
    const g = graph.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    if (!w) return;
    if (graph.width !== Math.round(w * dpr)) { graph.width = Math.round(w * dpr); graph.height = Math.round(g * dpr); }
    const ctx = graph.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, g);
    const n = Math.floor(w / 4);
    const up = new Float32Array(n);
    const down = new Float32Array(n);
    for (const e of shots) { const i = Math.min(n - 1, Math.floor((e.tick / last) * n)); if (sideOf.get((e as { shooter: string }).shooter) === me) up[i]!++; else down[i]!++; }
    const top = Math.max(4, ...up, ...down);
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = (i / n) * last <= at ? 1 : 0.35;
      ctx.fillStyle = BLUE;
      const a = Math.sqrt(up[i]! / top) * (g / 2 - 4);
      ctx.fillRect(i * 4, g / 2 - 1 - a, 3, a);
      ctx.fillStyle = RED;
      ctx.fillRect(i * 4, g / 2 + 1, 3, Math.sqrt(down[i]! / top) * (g / 2 - 4));
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#20261f';
    ctx.fillRect(0, g / 2 - 0.5, w, 1);
    for (const m of moments) { ctx.fillStyle = '#c98f00'; ctx.beginPath(); ctx.arc((m.tick / last) * w, 5, 4, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#20261f';
    ctx.fillRect(clamp((at / last) * w - 1, 0, w - 2), 0, 2, g);
  };
  let icons = '';
  const stop = everyFrame((dt) => {
    // The whole battle passes quickly, but a moment somebody has chosen is worth looking at.
    const m = chosen < 0 ? spot : moments[chosen];
    if (playing) at = Math.min(last, at + dt * 10 * (m && Math.abs(m.tick - at) < 100 ? 2.5 : 12));
    if (playing && at >= last) playing = false;
    if (icons !== String(playing)) { icons = String(playing); play.replaceChildren(icon(playing ? 'pause' : 'play')); }
    setText(time, clock(setup.startHour + at / 36000));
    const near = moments.findLast((m) => m.tick <= at + 10);
    setText(what, near && at - near.tick < 900 ? `${near.title}. ${whole(many(near.text))}` : '');
    sheet.draw();
    drawGraph();
  });
  const el = h('main.screen.paper.result-screen', { style: `--shape:${setup.map.width / setup.map.height}` }, margin, people,
    h('div.review', null, h('figure.neat', null, sheet.el, h('figcaption.controls', null, play, time, graph)), what, his, list));
  return { el, dispose: () => { stop(); sheet.dispose(); } };
}

/** When the rules did not choose the highlights: first sight, first loss, ground taken, the worst minute. */
function findMoments(events: BattleEvent[], me: Side): Moment[] {
  const out: Moment[] = [];
  const first = <T extends BattleEvent['type']>(type: T, ok: (e: Extract<BattleEvent, { type: T }>) => boolean = () => true) => events.find((e): e is Extract<BattleEvent, { type: T }> => e.type === type && ok(e as Extract<BattleEvent, { type: T }>));
  const shot = first('shot');
  if (shot) out.push({ tick: shot.tick, at: shot.from, title: 'The first shot', text: 'After this nobody could pretend to be alone.' });
  const loss = first('casualty', (e) => e.side === me);
  if (loss) out.push({ tick: loss.tick, at: loss.at, title: 'Our first loss', text: 'A man goes down.' });
  for (const e of events) if (e.type === 'placeTaken' && e.tick > 100) out.push({ tick: e.tick, at: e.at, title: e.by === me ? 'Ground taken' : 'Ground lost', text: '' });
  const falls = events.filter((e) => e.type === 'casualty');
  let worst = { n: 0, i: 0 };
  falls.forEach((e, i) => { const n = falls.filter((f) => f.tick >= e.tick && f.tick < e.tick + 600).length; if (n > worst.n) worst = { n, i }; });
  if (worst.n > 2) out.push({ tick: falls[worst.i]!.tick, at: falls[worst.i]!.at, title: 'The worst minute', text: `${worst.n} men hit in sixty seconds.` });
  return out.sort((a, b) => a.tick - b.tick).slice(0, 7);
}

/** The battle as a sketch in pencil: who went where, and how far they came. */
function paintReport(ctx: CanvasRenderingContext2D, v: SheetView, map: BattleMap, ours: boolean, weWon: boolean | null): void {
  const won = weWon !== null && ours === weWon;
  const o = outline(map, won);
  const size = Math.max(1, Math.min(1.7, v.scale * 0.8));
  const [us, them] = ours ? [BLUE, RED] : [RED, BLUE];
  ctx.lineJoin = ctx.lineCap = 'round';
  const name = o.goal ? v.nameAt(o.goal) : null;
  for (const a of o.attack) {
    const from = v.to(a.from);
    let to = v.to(a.to);
    // An attack that was stopped ends in front of the circle around the name, with room for the line across its way.
    if (a.stopped && name) {
      const back = { x: (from.x - to.x) * 0.04, y: (from.y - to.y) * 0.04 };
      const inside = (p: Vec2) => ((p.x - name.x) / (name.w * 0.56 + 26 * size)) ** 2 + ((p.y - name.y) / (name.h * 1.05 + 34 * size)) ** 2 < 1;
      for (let i = 0; i < 15 && inside(to); i++) to = { x: to.x + back.x, y: to.y + back.y };
    }
    ctx.strokeStyle = ctx.fillStyle = us;
    ctx.beginPath();
    staffArrow(from, to, 12 * size).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.4 * size;
    ctx.stroke();
    if (!a.stopped) continue;
    // A short line across the way: this far and no further.
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const [ux, uy] = [(to.x - from.x) / d, (to.y - from.y) / d];
    const at = { x: to.x + ux * 11 * size, y: to.y + uy * 11 * size };
    ctx.strokeStyle = them;
    ctx.lineWidth = 5 * size;
    ctx.beginPath();
    ctx.moveTo(at.x - uy * 34 * size - ux * 7 * size, at.y + ux * 34 * size - uy * 7 * size);
    ctx.quadraticCurveTo(at.x + ux * 7 * size, at.y + uy * 7 * size, at.x + uy * 34 * size - ux * 7 * size, at.y - ux * 34 * size - uy * 7 * size);
    ctx.stroke();
  }
  if (o.leaves) {
    const [from, to] = [v.to(o.leaves.from), v.to(o.leaves.to)];
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const [ux, uy] = [(to.x - from.x) / d, (to.y - from.y) / d];
    const k = 11 * size;
    ctx.strokeStyle = them;
    ctx.lineWidth = 3 * size;
    ctx.setLineDash([9 * size, 8 * size]);
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(to.x - ux * k - uy * k * 0.7, to.y - uy * k + ux * k * 0.7); ctx.lineTo(to.x, to.y); ctx.lineTo(to.x - ux * k + uy * k * 0.7, to.y - uy * k - ux * k * 0.7); ctx.stroke();
  }
  if (o.goal) {
    ctx.strokeStyle = won ? us : them;
    ctx.lineWidth = 2.6 * size;
    ctx.beginPath();
    // Around the name, as one marks a place on a map, and not through it. The end of the line runs past its beginning.
    const n = name;
    if (n) ctx.ellipse(n.x, n.y - n.h * 0.06, n.w * 0.56, n.h * 1.05, -0.035, -0.5, Math.PI * 2 - 0.2);
    else { const p = v.to(o.goal); ctx.ellipse(p.x, p.y, 24 * size, 20 * size, -0.3, 0.2, 6.6); }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
