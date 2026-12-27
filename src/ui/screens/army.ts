import type { BattleMap, MapScars, Nation, Side, SoldierRecord, TeamRecord, TeamStage, TeamTemplate, WeaponDef } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { sim } from '../../sim/index.ts';
import type { Screen } from '../app.ts';
import { everyFrame, h, hideTip, letGo, setText } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { icon, teamSymbol } from '../parts/icons.ts';
import { plate } from '../parts/plates.ts';
import { render } from '../../render/index.ts';
import { settings, saveSettings } from '../game/settings.ts';
import { choice } from '../parts/dom.ts';
import { armourPlan, hasVehiclePlate, throughArmour, vehiclePlate } from '../parts/vehicles.ts';
import { SheetView } from '../parts/sheet.ts';
import { openSoldier, ribbons } from '../parts/soldier.ts';
import { MAX_TEAMS, templatesAt } from '../game/forces.ts';
import { goneAt } from '../game/places.ts';
import { EXPERIENCE, ROLE_NAME, count, rankWord, shortName, shortRank, shortTeam, signOf, tellApart } from '../game/words.ts';
import { character, leaderKind } from '../game/people.ts';
import { paintZones } from './quick.ts';
import './army.css';

export interface ArmyChoice { team: TeamRecord; platoon: number }
export interface ArmyOptions {
  title: string;
  nation: Nation;
  side: Side;
  map: BattleMap;
  scars?: MapScars | undefined;
  attack: boolean;
  budget: number;
  /** Quick battle: anything can be raised. Campaign: only these real teams. */
  pool: 'free' | TeamRecord[];
  start: ArmyChoice[];
  /** Whole forces to begin with. */
  sets?: { label: string; make: () => ArmyChoice[] }[];
  seed: number;
  /** Days of a campaign in words, for a man's page. */
  when?: (day: string, place: string) => string;
  /** What a point is called: points in a quick battle, supply in the campaign. */
  money: string;
  /** With the company as it stands, so that nothing is lost by a look back. */
  back: (company: ArmyChoice[]) => void;
  next: (company: ArmyChoice[]) => void;
}
const PLATOONS = ['1st platoon', '2nd platoon', '3rd platoon', 'Support'];
const GROUPS: { name: string; kinds: TeamTemplate['kind'][] }[] = [
  { name: 'Command', kinds: ['companyHq', 'platoonHq'] }, { name: 'Infantry', kinds: ['rifle', 'scout', 'sniper', 'medic'] },
  { name: 'Machine guns and mortars', kinds: ['machineGun', 'mortar'] }, { name: 'Against tanks and walls', kinds: ['antiTank', 'gun', 'engineer'] }, { name: 'Vehicles', kinds: ['vehicle'] },
];
const def = (t: { template: string }): TeamTemplate => sim.templates[t.template]!;
/** Places where a long word may be parted on a narrow card. */
const narrow = (name: string): string => name.replace('Panzerschreck', 'Panzer\u00ADschreck').replace('Paratroop', 'Para\u00ADtroop');
/** What a kind of team is for, as one small drawing: its tank, its heavy weapon, or what most of its men carry. */
function emblem(d: TeamTemplate): SVGSVGElement {
  if (d.vehicle) return vehiclePlate(d.vehicle, 0);
  if (d.kind === 'engineer') { const bag = plate('satchel'); bag.style.height = '80%'; return bag; }
  const all = d.crew.map((c) => c.weapon);
  const heavy = all.find((id) => !['rifle', 'semiRifle', 'smg', 'pistol'].includes(sim.weapons[id]?.kind ?? 'rifle'));
  const most = [...new Set(all)].sort((a, b) => all.filter((x) => x === b).length - all.filter((x) => x === a).length)[0]!;
  return plate(d.kind === 'companyHq' || d.kind === 'platoonHq' ? all[0]! : heavy ?? most);
}
const LEVEL = { green: 1, trained: 2, experienced: 3, veteran: 4, elite: 5 } as const;

/** Splits a list of teams over the platoons the way a company would: riflemen evenly, heavy things in support. */
export function arrange(teams: TeamRecord[]): ArmyChoice[] {
  let n = 0;
  const line = teams.filter((t) => ['rifle', 'platoonHq', 'scout', 'engineer'].includes(def(t).kind)).length;
  const platoons = line > 8 ? 3 : line > 4 ? 2 : 1;
  const hq = { n: 0 };
  return teams.map((team) => {
    const { kind } = def(team);
    if (kind === 'platoonHq') return { team, platoon: Math.min(hq.n++, 2) };
    if (['rifle', 'scout', 'engineer'].includes(kind)) return { team, platoon: n++ % platoons };
    return { team, platoon: 3 };
  });
}

export function armyScreen(o: ArmyOptions): Screen {
  tellApart(o.pool === 'free' ? o.start.map((c) => c.team) : o.pool);
  let company: ArmyChoice[] = [...o.start];
  let shown: TeamRecord | null = company[0]?.team ?? null;
  let man = 0;
  let gun: string | null = null;
  let raised = o.seed;
  let next = 1000;

  const spent = () => company.reduce((n, c) => n + def(c.team).cost, 0);
  const has = (t: TeamRecord | null) => Boolean(t && company.some((c) => c.team.id === t.id));
  const waiting = () => (o.pool === 'free' ? [] : o.pool.filter((t) => !has(t)));

  const raise = (template: string): TeamRecord => {
    const taken = new Set(company.map((c) => shortName(c.team.soldiers[0]!.name)));
    let team: TeamRecord;
    do team = sim.raiseTeam(template, `o${++next}`, createRng(++raised)); while (taken.has(shortName(team.soldiers[0]!.name)) && raised < o.seed + 5000);
    return team;
  };
  /** A reason when the team cannot join, otherwise null. */
  const obstacle = (t: { template: string }): string | null =>
    company.length >= MAX_TEAMS ? `${MAX_TEAMS} teams is all one man can lead.` : spent() + def(t).cost > o.budget ? `Costs ${def(t).cost}, and only ${o.budget - spent()} ${o.money} are left.` : null;
  const join = (t: TeamRecord, platoon?: number, from?: DOMRect) => {
    const no = obstacle(t);
    if (no) { audio.ui('refuse'); say(no); return; }
    const p = platoon ?? arrange([t])[0]!.platoon;
    // Riflemen go to the platoon with the fewest teams.
    const best = platoon ?? (p === 3 ? 3 : [0, 1, 2].filter((i) => i < 2 || company.some((c) => c.platoon === 2)).sort((a, b) => company.filter((c) => c.platoon === a).length - company.filter((c) => c.platoon === b).length)[0]!);
    company.push({ team: t, platoon: best });
    audio.ui('confirm');
    audio.kit(def(t).kind === 'vehicle' ? 'hatch' : 'fall-in', 0.12);
    draw();
    arrive(t, from);
  };
  /** The team's slip travels to its platoon, so that the eye sees where it went. */
  const arrive = (t: TeamRecord, from?: DOMRect) => {
    const goal = list.querySelector<HTMLElement>(`[data-team="${CSS.escape(t.id)}"]`);
    if (!goal) return;
    goal.scrollIntoView({ block: 'nearest' });
    goal.classList.add('arrived');
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = goal.getBoundingClientRect();
    const slip = h('div.ghost.paper', null, teamSymbol(signOf(t)), h('b', null, shortTeam(def(t).name)));
    document.body.append(slip);
    goal.style.visibility = 'hidden';
    const at = (b: DOMRect, x: number) => `translate(${b.left + x}px, ${b.top + b.height / 2 - slip.offsetHeight / 2}px)`;
    const way = slip.animate([{ transform: at(from, from.width / 2 - slip.offsetWidth / 2), opacity: 0.4 }, { opacity: 1, offset: 0.2 }, { transform: at(to, 10) }], { duration: 340, easing: 'cubic-bezier(.3,.7,.25,1)' });
    way.onfinish = way.oncancel = () => { slip.remove(); goal.style.visibility = ''; };
  };
  const leave = (id: string) => {
    company = company.filter((c) => c.team.id !== id);
    audio.ui('page');
    audio.kit('leave', 0.1);
    draw();
  };
  const look = (t: TeamRecord) => { shown = t; man = 0; gun = null; audio.ui('click'); handle(def(t).vehicle ? 'hatch' : null); draw(); };
  /** The sound of what is taken up: a hatch, or a weapon by its weight. */
  const handle = (id: string | null) => { if (id === 'hatch') audio.kit('hatch', 0.05); else if (id && sim.weapons[id]) audio.kit(feel(sim.weapons[id]!)); };

  // ---------------------------------------------------------------- parts of the screen
  const sheet = new SheetView(o.map, { scars: o.scars ?? o.map.before, names: false });
  sheet.marks = (ctx, v) => paintZones(ctx, v, o.map, { attack: o.attack });
  const list = h('div.company-list.scroll');
  const gaps = h('ul.gaps');
  const money = h('div.money');
  const spare = h('b.num');
  const center = h('section.shown');
  /** The team as they stand in the field. Built once and kept, because building takes a moment. */
  const canvas = h<HTMLCanvasElement>('canvas.stage');
  let stage: TeamStage | null = null;
  let onStage = '';
  let gone = false;
  const wantStage = () => settings.stage && settings.quality !== 'low';
  const raiseStage = () => {
    if (stage || canvas.dataset['asked'] || !wantStage()) return;
    canvas.dataset['asked'] = '1';
    // One picture of the page first, so that nothing seems to hang.
    setTimeout(() => void render.createTeamStage(canvas).then((s) => {
      if (gone) { s.dispose(); letGo(canvas); return; }
      stage = s;
      // Nothing is drawn until the graphics card has its programs. Until then one reads the line behind the canvas.
      const look = setInterval(() => { if (canvas.dataset['ready']) canvas.classList.add('ready'); if (gone || canvas.dataset['ready']) clearInterval(look); }, 60);
      showTeam();
    }, (e: unknown) => { console.error(e); settings.stage = false; drawTeam(); }), 60);
  };
  const showTeam = () => {
    if (!stage || !shown) return;
    if (onStage !== shown.id) { if (onStage) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' }); onStage = shown.id; closeUp = null; near = null; stage.show(shown, o.map.season); }
  };
  let pressAt = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', (e) => { pressAt = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!shown || !stage || Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 5) return;
    const id = stage.pick(e.offsetX, e.offsetY);
    const i = shown.soldiers.findIndex((s) => s.id === id);
    if (i >= 0) { man = i; gun = shown.soldiers[i]!.weapon; handle(gun); drawTeam(); drawWeapon(); stage.mark?.(id); } else stage.mark?.(null);
  });
  /** Who that is, beside the pointer, and his card below. */
  const nameTag = h('p.stage-name.paper', { hidden: true });
  const closer = h('p.stage-hint', null, 'Drag to walk around them. Wheel to come closer.');
  let near: string | null = null;
  const point = (id: string | null) => {
    const i = shown?.soldiers.findIndex((s) => s.id === id) ?? -1;
    if (id !== near) { near = id; center.querySelectorAll('.man-card').forEach((c, n) => c.classList.toggle('near', n === i)); }
  };
  canvas.addEventListener('pointermove', (e) => {
    if (!stage) return;
    const id = e.buttons ? null : stage.pick(e.offsetX, e.offsetY);
    canvas.style.cursor = id ? 'pointer' : e.buttons ? 'grabbing' : 'grab';
    point(id);
  });
  /** The name stays over his head while the camera moves. */
  const stopTag = everyFrame(() => {
    const at = near && stage && !closeUp ? stage.toScreen?.(near) : null;
    if (nameTag.hidden === Boolean(at)) nameTag.hidden = !at;
    if (!at) return;
    const s = shown?.soldiers.find((x) => x.id === near);
    if (s) setText(nameTag, `${shortRank(s.rank)} ${s.name}`);
    nameTag.style.transform = `translate(calc(${at.x.toFixed(1)}px - 50%), calc(${at.y.toFixed(1)}px - 135%))`;
  });
  canvas.addEventListener('pointerleave', () => point(null));
  /** The weapon that is shown alone instead of the team. */
  let closeUp: string | null = null;
  const lookClose = (id: string | null) => {
    closeUp = id;
    stage?.showWeapon(id);
    closer.textContent = id ? 'Drag to turn it.' : 'Drag to walk around them. Wheel to come closer.';
    drawWeapon();
  };
  const side = h('aside.weapon.paper.scroll');
  const pool = h('div.pool.scroll');
  const go = h<HTMLButtonElement>('button.btn.main.big', { type: 'button', onclick: () => { audio.ui('page'); o.next(company); } }, 'To the ground');
  const word = h('p.word', { hidden: true, role: 'status' });
  let wordTimer = 0;
  const say = (text: string) => { word.textContent = text; word.hidden = false; clearTimeout(wordTimer); wordTimer = window.setTimeout(() => { word.hidden = true; }, 3500); };

  const el = h('main.screen.table.army', null,
    h('header.army-head', null, h('button.icon-btn', { type: 'button', 'aria-label': 'Back', 'data-back': '', tip: 'Back. Esc', onclick: () => { audio.ui('page'); o.back(company); } }, icon('back')), h('h1.map-title', null, 'Your men'), h('p.quiet', null, `for ${o.title}`), word, h('div.budget', null, h('span', null, spare, ` of ${o.budget} ${o.money} left`), money), go),
    h('section.company.paper', null, h('header', null, h('h2.head', null, 'The company'), h('span.quiet.teams')),
      o.sets ? h('div.sets', { role: 'group', 'aria-label': 'Begin with' }, o.sets.map((s) => h('button.link', { type: 'button', onclick: () => { company = s.make(); tellApart(company.map((c) => c.team)); shown = company[0]?.team ?? null; man = 0; gun = null; audio.ui('page'); draw(); } }, s.label))) : null, list, gaps),
    center, side, pool);

  // ---------------------------------------------------------------- drawing
  /** Bold or careful: a word behind his name, because that is what one chooses by. */
  const kindOfLeader = (t: TeamRecord) => { const k = leaderKind(t.soldiers.find((s) => s.role === 'leader' || s.role === 'vehicleCommander')); return k && h('em', { tip: `${k.word === 'bold' ? 'Bold' : 'Careful'}. ${k.says}` }, k.word); };
  const row = (c: ArmyChoice) => {
    const d = def(c.team);
    const r = h('button.row', { type: 'button', 'data-team': c.team.id, 'aria-pressed': String(shown?.id === c.team.id), onclick: () => look(c.team), ondblclick: () => leave(c.team.id) },
      teamSymbol(signOf(c.team)), h('span', null, h('span', null, h('b', null, shortTeam(d.name)), ' ', shortName(c.team.soldiers[0]!.name)), kindOfLeader(c.team)), h('i.num', null, d.cost));
    drag(r, () => c.team, true);
    return r;
  };
  function draw(): void {
    hideTip();
    list.replaceChildren(...PLATOONS.map((name, p) => {
      const own = company.filter((c) => c.platoon === p);
      const box = h('section.platoon', { 'data-platoon': p }, h('h3', null, name, h('span', null, own.length ? count(own.reduce((n, c) => n + c.team.soldiers.length, 0), 'man', 'men') : '')), own.length ? own.map(row) : h('p.empty', null, 'Drag teams here'));
      return box;
    }));
    setText(el.querySelector('.teams')!, `${company.length} of ${MAX_TEAMS} teams`);
    const left = o.budget - spent();
    setText(spare, String(left));
    money.style.setProperty('--v', String(Math.min(1, spent() / o.budget)));
    gaps.replaceChildren(...findGaps(company.map((c) => c.team), o).map((g) => h('li', { 'data-tone': g.tone }, icon(g.tone === 'good' ? 'star' : 'warning'), g.text)));
    go.disabled = company.length === 0;
    drawPool();
    drawTeam();
    drawWeapon();
  }
  function drawPool(): void {
    const at = pool.scrollLeft;
    const card = (d: TeamTemplate, team?: TeamRecord) => {
      const no = obstacle({ template: d.id });
      const n = company.filter((c) => c.team.template === d.id).length;
      const make = () => team ?? raise(d.id);
      const b = h('button.card', { type: 'button', 'data-off': no ? '' : undefined, 'aria-pressed': String(shown?.template === d.id && !has(shown)), onclick: () => look(make()),
        ondblclick: (e: Event) => { if (shown && !has(shown)) join(shown, undefined, (e.target as HTMLElement).closest('.card')?.getBoundingClientRect() ?? undefined); }, tip: () => (shown?.template === d.id && !has(shown) ? null : [h('b', null, team ? `${d.name} ${shortName(team.soldiers[0]!.name)}` : d.name), h('br'), `${d.strength}. ${d.weakness}.`, no ? [h('br'), h('em', null, no)] : null]) },
      h('span.top', null, teamSymbol(signOf({ template: d.id })), h('i.num', null, d.cost)), h('span.what', null, emblem(d)), h('b', null, narrow(shortTeam(d.name))), h('small', null, team ? shortName(team.soldiers[0]!.name) : count(d.crew.length, 'man', 'men')), n && !team ? h('em.have', null, `${n}`) : null);
      drag(b, make, false);
      return b;
    };
    const types = templatesAt(o.map.id, o.side);
    pool.replaceChildren(...GROUPS.map((g) => {
      const cards = o.pool === 'free' ? types.filter((t) => g.kinds.includes(t.kind)).map((t) => card(t)) : waiting().filter((t) => g.kinds.includes(def(t).kind)).map((t) => card(def(t), t));
      return cards.length ? h('section', { style: `--n:${cards.length}` }, h('h3', null, g.name), h('div', null, cards)) : h('section', { hidden: true });
    }));
    const why = o.pool === 'free' && goneAt(o.map.id, o.side)?.why;
    if (why) pool.append(h('p.hand.stayed', null, why));
    if (o.pool !== 'free' && !waiting().length) pool.replaceChildren(h('p.pool-empty', null, 'Everybody goes. Whoever you leave behind waits here, and is there for the next fight.'));
    pool.scrollLeft = at;
  }
  function drawTeam(): void {
    if (!shown) { center.replaceChildren(h('div.nobody', null, h('h2.map-title', null, 'Nobody yet'), h('p.quiet', null, 'Choose a team from the row below, look at the men, and take them with you.'))); return; }
    const t = shown;
    const d = def(t);
    const inside = has(t);
    const no = inside ? null : obstacle(t);
    center.replaceChildren(
      h('header.paper', null, teamSymbol(signOf(t)), h('div', null, h('h2.map-title', null, d.name, ' ', h('em', null, shortName(t.soldiers[0]!.name))), h('p', null, h('b', null, `${d.strength}.`), ` ${d.weakness}.`)),
        settings.quality === 'low' ? null : viewSwitch(),
        h('div.act', null,
          !inside && o.pool === 'free' ? h('button.btn', { type: 'button', tip: 'The same kind of team with other men.', onclick: () => look(raise(t.template)) }, 'Other men') : null,
          inside ? h('button.btn', { type: 'button', onclick: () => leave(t.id) }, 'Leave them behind') : h('button.btn.main', { type: 'button', disabled: Boolean(no), onclick: (e: Event) => join(t, undefined, (e.currentTarget as HTMLElement).getBoundingClientRect()) }, 'Take them with you'),
          no ? h('p.small.no', null, no) : null)),
      wantStage() ? stagePage(t) : d.vehicle && hasVehiclePlate(d.vehicle) ? vehiclePage(d.vehicle, t) : h('div.lineup', { style: `--n:${t.soldiers.length}` }, t.soldiers.map((s, i) => manCard(s, i))),
      record(t, t.soldiers[man]!));
  }
  const viewSwitch = (): HTMLElement => h('div.view-switch', null, choice([{ id: 'field', label: 'In the field' }, { id: 'paper', label: d3Label() }], wantStage() ? 'field' : 'paper', (v) => { settings.stage = v === 'field'; saveSettings(); audio.ui('page'); drawTeam(); }));
  const d3Label = (): string => (shown && def(shown).vehicle ? 'Armour' : 'Weapons');
  /** The team on a piece of ground, with a card for every man below. */
  function stagePage(t: TeamRecord): HTMLElement {
    raiseStage();
    const page = h('div.stage-page', null, h('div.stage-frame', null, h('p.stage-wait', null, 'They are falling in', h('small', null, 'The first time the graphics card has to learn how to draw them. Choose your men meanwhile.')), canvas, closer, nameTag), h('div.crew', { style: `--n:${t.soldiers.length}` }, t.soldiers.map((s, i) => manCard(s, i, true))));
    showTeam();
    return page;
  }
  /** A vehicle is shown as itself: from the side at true scale, its armour from above, and the crew below. */
  function vehiclePage(id: string, t: TeamRecord): HTMLElement {
    const v = sim.vehicles[id]!;
    const a = v.armour;
    const facts: [string, string][] = [['On a road', `${v.speed.road} km/h`], ['In a field', `${v.speed.field} km/h`], ['Backwards', `${v.speed.reverse} km/h`],
      ['Turns its turret round in', v.turret ? `${Math.round(360 / v.turret.degreesPerSecond)} s` : 'no turret'], ['Through a hedge bank', v.hedgeCutter ? 'yes' : 'only by a gap']];
    return h('div.vehicle-page', null,
      h('div.portrait.paper', null, vehiclePlate(id), h('p.head', null, v.name), h('dl', null, facts.map(([k, w]) => h('div', null, h('dt', null, k), h('dd', null, w))))),
      h('div.armour-sheet.paper', { tip: 'Millimetres of steel a shell must go through, with the slope counted in.' }, h('h3', null, 'Armour, seen from above'), armourPlan(v),
        h('p.small.quiet', null, `${v.turret ? `The turret: ${throughArmour(a.turretFront)} in front, ${throughArmour(a.turretSide)} at the side. ` : ''}Thin lines are where it can be hurt.`)),
      h('div.crew', { style: `--n:${t.soldiers.length}` }, t.soldiers.map((s, i) => manCard(s, i, true))));
  }
  function manCard(s: SoldierRecord, i: number, small = false): HTMLElement {
    return h('button.man-card.paper', { type: 'button', 'aria-pressed': String(i === man), 'data-health': s.health, onclick: () => { man = i; gun = s.weapon; handle(gun); drawTeam(); drawWeapon(); if (small) stage?.mark?.(s.id); }, onpointerenter: () => { if (small) point(s.id); }, onpointerleave: () => { if (small) point(null); } },
      h('span.role', null, ROLE_NAME[s.role]), small ? null : h('span.gun-plate', null, standing(s.weapon)), h('b', null, s.name), h('small', null, (shown?.soldiers.length ?? 0) > 7 ? shortRank(s.rank) : rankWord(s.rank)),
      h('span.level', { title: EXPERIENCE[s.experience] }, [1, 2, 3, 4, 5].map((n) => h(LEVEL[s.experience] >= n ? 'i.full' : 'i'))));
  }
  /** What is known about one man, written as in a notebook. */
  function record(t: TeamRecord, s: SoldierRecord): HTMLElement {
    return h('section.record.paper', null,
      h('div', null, h('h3.head', null, s.name), h('p.quiet', null, `${rankWord(s.rank)}, ${s.age} years, from ${s.home}`), ribbons(s.medals),
        h('button.link.small', { type: 'button', onclick: () => openSoldier(el, { man: s, team: t, season: o.map.season, when: o.when }) }, 'His page')),
      h('p.hand', null, character(s)),
      h('dl', null, h('dt', null, 'Role'), h('dd', null, ROLE_NAME[s.role]), h('dt', null, 'Experience'), h('dd', null, `${EXPERIENCE[s.experience]}, ${s.battles ? count(s.battles, 'battle') : 'first battle'}`),
        h('dt', null, 'The team'), h('dd', null, t.fatigue > 0.6 ? 'Worn out' : t.fatigue > 0.3 ? 'Tired' : 'Rested', t.cohesion > 0.65 ? ', knows each other well' : t.cohesion > 0.4 ? ', knows each other' : ', new to each other')),
      s.history.length ? h('ul.scroll', null, s.history.slice(-4).map((e) => h('li', null, h('b', null, `${/^\d+$/.test(e.day) ? `Day ${e.day}` : e.day}${e.place ? `, ${e.place}` : ''}. `), e.text))) : null);
  }
  function drawWeapon(): void {
    if (!shown) { side.replaceChildren(ground()); return; }
    const t = shown;
    const d = def(t);
    const arms = [...new Set([...t.soldiers.map((s) => s.weapon), ...t.soldiers.flatMap((s) => (s.sidearm ? [s.sidearm] : [])), ...Object.keys(d.carried), ...(d.vehicle ? sim.vehicles[d.vehicle]?.guns ?? [] : [])])].filter((id) => sim.weapons[id]);
    // What the team is built around: a weapon somebody has in his hands, or the gun of the vehicle.
    const inHand = new Set([...t.soldiers.map((s) => s.weapon), ...(d.vehicle ? sim.vehicles[d.vehicle]?.guns ?? [] : [])]);
    const strongest = [...arms.filter((a) => inHand.has(a))].sort((a, b) => weight(sim.weapons[b]!) - weight(sim.weapons[a]!))[0];
    const id = gun && arms.includes(gun) ? gun : strongest;
    const w = id ? sim.weapons[id] : undefined;
    side.replaceChildren(
      ...(w ? [weaponPage(w, t.ammo[w.id] ?? d.carried[w.id] ?? 0, stage && wantStage() && inHand.has(w.id) && !single(w) ? { on: closeUp === w.id, press: () => { handle(w.id); lookClose(closeUp === w.id ? null : w.id); } } : null)] : []),
      h('div.arms', null, h('h3', null, 'They carry'), arms.map((a) => h('button', { type: 'button', 'aria-pressed': String(a === id), onclick: () => { gun = a; handle(a); if (closeUp) lookClose(inHand.has(a) ? a : null); else drawWeapon(); } },
        h('span', null, sim.weapons[a]!.name), h('i.num', null, amount(sim.weapons[a]!, t.ammo[a] ?? d.carried[a] ?? 0))))),
      ground());
  }
  const ground = (): HTMLElement => h('div.beside', null, h('h3', null, o.title), sheet.el);

  // ---------------------------------------------------------------- dragging
  let ghost: HTMLElement | null = null;
  const off: (() => void)[] = [];
  function drag(source: HTMLElement, make: () => TeamRecord, inside: boolean): void {
    source.addEventListener('pointerdown', (down) => {
      if (down.button !== 0) return;
      let team: TeamRecord | null = null;
      const over = (e: PointerEvent) => (document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.platoon') ?? null);
      const move = (e: PointerEvent) => {
        if (!team) {
          if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 7) return;
          team = make();
          hideTip();
          ghost = h('div.ghost.paper', null, teamSymbol(signOf(team)), h('b', null, shortTeam(def(team).name)));
          document.body.append(ghost);
          el.classList.add('dragging');
        }
        ghost!.style.transform = `translate(${e.clientX + 10}px, ${e.clientY + 8}px)`;
        const p = over(e);
        el.querySelectorAll('.platoon').forEach((x) => x.classList.toggle('over', x === p));
      };
      const up = (e: PointerEvent) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        ghost?.remove();
        ghost = null;
        el.classList.remove('dragging');
        if (!team) return;
        // The click that follows a drag must not choose something.
        source.addEventListener('click', (c) => { c.stopImmediatePropagation(); }, { capture: true, once: true });
        const p = over(e);
        const t = team;
        if (p) {
          const platoon = Number(p.dataset['platoon']);
          shown = t;
          if (inside) { company = company.map((c) => (c.team.id === t.id ? { ...c, platoon } : c)); audio.ui('confirm'); draw(); } else join(t, platoon);
        } else if (inside && !document.elementFromPoint(e.clientX, e.clientY)?.closest('.company')) leave(t.id);
        else draw();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      off.push(() => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); });
    });
  }
  // The row scrolls sideways with an ordinary wheel.
  pool.addEventListener('wheel', (e) => { if (!e.deltaX) { pool.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  draw();
  return { el, dispose: () => { gone = true; stopTag(); if (stage) { stage.dispose(); letGo(canvas); } sheet.dispose(); off.forEach((f) => f()); ghost?.remove(); } };
}

/** Long weapons stand upright beside each other at their true size. */
function standing(id: string): SVGSVGElement {
  const p = plate(id);
  const [, , w, hgt] = p.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number];
  // A gun on wheels stays on its wheels.
  if (w > hgt * 2.05 && sim.weapons[id]?.kind !== 'atGun') { p.classList.add('long'); p.style.setProperty('--len', String(w)); }
  return p;
}
const weight = (w: WeaponDef): number => ({ tankGun: 90, atGun: 90, mortar: 80, rocket: 70, mmg: 60, lmg: 58, flamethrower: 55, autoRifle: 50, sniper: 45, smg: 30, semiRifle: 28, rifle: 27 } as Partial<Record<WeaponDef['kind'], number>>)[w.kind] ?? 5;
const feel = (w: WeaponDef): 'rifle' | 'gun' | 'tube' | 'small' => (['lmg', 'mmg', 'flamethrower', 'autoRifle'].includes(w.kind) ? 'gun' : ['mortar', 'rocket', 'atGun', 'tankGun', 'infantryGun'].includes(w.kind) ? 'tube' : ['rifle', 'semiRifle', 'sniper', 'smg'].includes(w.kind) ? 'rifle' : 'small');
const single = (w: WeaponDef): boolean => ['grenade', 'smokeGrenade', 'rifleGrenade', 'demolition', 'rocket', 'mortar', 'atGun', 'tankGun', 'infantryGun'].includes(w.kind);
const amount = (w: WeaponDef, n: number): string => (n ? (single(w) ? `${n}` : `${n} rounds`) : '');

/** One weapon as a page in a manual: drawing, reach, what it can stop. */
function weaponPage(w: WeaponDef, rounds: number, close: { on: boolean; press: () => void } | null): HTMLElement {
  const top = [40, 80, 160, 200, 400, 800, 1000, 1200, 2000, 3000, 4000].find((m) => w.range.max * 1.05 <= m) ?? 4000;
  const pc = (m: number) => `${Math.min(100, (m / top) * 100)}%`;
  const reach = h('div.reach', { style: `--min:${pc(w.range.min)};--good:${pc(w.range.effective)};--max:${pc(w.range.max)}` }, h('i.possible'), h('i.good'), [0, 0.25, 0.5, 0.75, 1].map((f) => h('span', { style: `left:${f * 100}%` }, `${Math.round(top * f)}${f === 1 ? ' m' : ''}`)));
  const what: Child[] = [
    [h('dt', null, 'Good to'), h('dd', null, `${w.range.effective} m`)],
    w.range.min ? [h('dt', null, 'Not closer than'), h('dd', null, `${w.range.min} m`)] : null,
    [h('dt', null, single(w) ? 'Shots a minute' : w.roundsPerBurst > 1 ? 'Bursts a minute' : 'Aimed shots a minute'), h('dd', null, w.practicalRate)],
    w.setupSeconds > 1 ? [h('dt', null, 'Ready after'), h('dd', null, `${w.setupSeconds} s`)] : null,
    w.blast ? [h('dt', null, 'Dangerous within'), h('dd', null, `${w.blast.radius} m`)] : null,
    rounds ? [h('dt', null, 'The team has'), h('dd', null, amount(w, rounds))] : null,
  ];
  const best = Math.max(0, ...w.penetration.map((p) => p.mm));
  return h('div.weapon-page', null, h('h2.head', null, w.name), h('div.drawing', null, plate(w.id)), close ? h('button.link.closer', { type: 'button', 'data-back': close.on ? '' : undefined, onclick: close.press }, close.on ? 'Back to the men' : 'Take it in your hand') : null,
    h('h3', null, 'Reach'), reach, h('p.legend', null, h('span.k1', null, 'good'), h('span.k2', null, 'possible'), h('span.k3', null, 'wasted')),
    h('dl', null, what),
    best ? h('div.armour', null, h('h3', null, 'Goes through armour'), w.penetration.slice(0, 4).map((p) => h('p', null, h('span', null, `${p.at} m`), h('i', { style: `width:${Math.min(100, p.mm / 1.9)}%` }), h('b.num', null, `${p.mm} mm`))),
      h('p.quiet.small', null, stops(best))) : h('p.quiet.small', null, ['lmg', 'mmg', 'autoRifle', 'smg'].includes(w.kind) ? 'Pins men. Useless against tanks.' : ['mortar'].includes(w.kind) ? 'Reaches behind hedges. Cannot stop a tank.' : ['smokeGrenade'].includes(w.kind) ? 'Hides a move for a minute or two.' : 'Useless against tanks.'));
}
/** In words, against the tanks of July 1944. */
function stops(mm: number): string {
  if (mm > 160) return 'Goes through the front of every tank here at normal distance.';
  if (mm > 110) return 'Stops a Sherman or Panzer IV from the front. A Panther only from the side.';
  if (mm > 80) return 'Stops most tanks from the side, and lighter ones from the front.';
  if (mm > 40) return 'Only from the side or the rear, and close.';
  return 'Half-tracks and armoured cars, nothing heavier.';
}

/** What this force cannot do, in plain words. Never more than three at a time. */
function findGaps(teams: TeamRecord[], o: { attack: boolean; map: BattleMap; side: Side }): { text: string; tone: 'bad' | 'good' }[] {
  if (!teams.length) return [];
  const kinds = teams.map((t) => def(t).kind);
  const n = (...k: string[]) => kinds.filter((x) => k.includes(x)).length;
  const arms = teams.flatMap((t) => { const d = def(t); return [...d.crew.map((c) => c.weapon), ...(d.vehicle ? sim.vehicles[d.vehicle]?.guns ?? [] : [])]; }).map((id) => sim.weapons[id]).filter((w): w is WeaponDef => Boolean(w));
  const out: string[] = [];
  if (!arms.some((w) => ['rocket', 'atGun', 'tankGun'].includes(w.kind) && w.penetration.some((p) => p.mm > 70))) out.push('Nothing here can stop a tank.');
  if (!n('companyHq', 'platoonHq')) out.push('No command team. Shaken men recover slowly, and nobody can call for shells.');
  if (!arms.some((w) => ['lmg', 'mmg'].includes(w.kind))) out.push('No machine gun to keep their heads down while you move.');
  if (n('rifle') < 3) out.push('Too few riflemen to take ground and keep it.');
  if (n('vehicle') && !n('engineer') && !teams.some((t) => { const v = def(t).vehicle; return v && sim.vehicles[v]?.hedgeCutter; }) && o.map.lines.filter((l) => l.kind === 'bocage').length > 20) out.push('The tanks have nobody to blow a way through the hedges.');
  // Only worth saying where there are hedges, and where such weapons can be had.
  if (o.attack && !n('mortar') && !n('vehicle') && !goneAt(o.map.id, o.side) && o.map.lines.filter((l) => l.kind === 'bocage').length > 20) out.push('Nothing that reaches behind a hedge.');
  if (!out.length) return [{ text: 'A force that can handle most things.', tone: 'good' }];
  return out.slice(0, 3).map((text) => ({ text, tone: 'bad' }));
}
