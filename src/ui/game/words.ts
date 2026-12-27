import type { Sign } from '../parts/icons.ts';
import type {
  VehicleView, WeaponDef, BattleResult, Experience, Health, Nation, Nerve, OrderKind, Role, Side, SoldierRecord, SoldierView, TeamKind, TeamView, Weather,
} from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import type { IconName } from '../parts/icons.ts';

/** Every word the player reads for a game value lives here, so that the same thing always has the same name. */
/** An army by its people: "American side", "Lead the Americans". */
export const PEOPLE: Record<Nation, { side: string; many: string }> = { us: { side: 'American', many: 'Americans' }, de: { side: 'German', many: 'Germans' }, su: { side: 'Soviet', many: 'Red Army' } };
export const NATION_NAME: Record<Nation, string> = { us: 'United States', de: 'Germany', su: 'Soviet Union' };
export const other = (s: Side): Side => (s === 'allied' ? 'axis' : 'allied');

/** Morning fog may go during a battle, and it may stay. */
export const mayLift = (setup: { weather: string; startHour: number }): string => (setup.weather === 'fog' && setup.startHour > 5 && setup.startHour < 12 ? ' Nobody can say how long the fog will stay.' : '');
export const WEATHER: Record<Weather, { name: string; icon: IconName; note: string }> = {
  clear: { name: 'Clear', icon: 'sun', note: 'Long sight. Movement in the open is noticed.' },
  overcast: { name: 'Overcast', icon: 'cloud', note: 'Flat light, no shadows to hide in.' },
  rain: { name: 'Rain', icon: 'rain', note: 'Short sight, soft ground, and sounds are drowned.' },
  fog: { name: 'Fog', icon: 'fog', note: 'You see them when it is almost too late.' },
  snow: { name: 'Snow', icon: 'snow', note: 'Tracks show, and men tire quickly.' },
};

export const KIND_NAME: Record<TeamKind, string> = {
  companyHq: 'Company command', platoonHq: 'Platoon command', rifle: 'Rifle team', machineGun: 'Machine gun', mortar: 'Mortar',
  antiTank: 'Anti-tank team', gun: 'Gun', engineer: 'Engineers', scout: 'Scouts', sniper: 'Sniper', medic: 'Medics', vehicle: 'Vehicle',
};
export const ROLE_NAME: Record<Role, string> = {
  leader: 'Leader', assistant: 'Second', rifleman: 'Rifleman', gunner: 'Gunner', loader: 'Loader', ammoBearer: 'Ammo bearer', medic: 'Medic',
  engineer: 'Engineer', radioman: 'Radio', marksman: 'Marksman', driver: 'Driver', vehicleCommander: 'Commander', hullGunner: 'Hull gunner',
};
export const EXPERIENCE: Record<Experience, string> = { green: 'Green', trained: 'Trained', experienced: 'Experienced', veteran: 'Veteran', elite: 'Elite' };
export const HEALTH: Record<Health, string> = { fit: 'Fit', wounded: 'Wounded', down: 'Badly hurt', dead: 'Dead' };
export const NERVE: Record<Nerve, string> = { steady: 'Steady', shaken: 'Shaken', frozen: 'Frozen', fleeing: 'Running', surrendered: 'Surrendered' };
export const RECORD_HEALTH: Record<SoldierRecord['health'], string> = {
  fit: 'Unhurt', lightWound: 'Lightly wounded', evacuated: 'Wounded, evacuated', dead: 'Killed', captured: 'Taken prisoner', missing: 'Missing',
};

export const ORDERS: Record<OrderKind, { name: string; key: string; does: string }> = {
  move: { name: 'Move', key: 'M', does: 'Walks carefully and uses cover.' },
  fast: { name: 'Fast', key: 'R', does: 'Runs. Tiring, and easy to hit.' },
  sneak: { name: 'Sneak', key: 'C', does: 'Crawls. Slow, and hard to spot.' },
  advance: { name: 'Advance', key: 'V', does: 'Half the team fires while the other half moves, then they switch.' },
  fire: { name: 'Fire', key: 'F', does: 'Shoots at an enemy or at a place, to kill or to pin.' },
  smoke: { name: 'Smoke', key: 'T', does: 'Hides a move or blinds an enemy.' },
  hold: { name: 'Hold', key: 'H', does: 'Defends towards the side you choose.' },
  ambush: { name: 'Ambush', key: 'B', does: 'Holds fire until the enemy is as close as you decide.' },
  assault: { name: 'Assault', key: 'G', does: 'Grenades and close combat into a building, trench or hedge.' },
  fallBack: { name: 'Fall back', key: 'X', does: 'Leaves in order, using smoke and cover.' },
  cancel: { name: 'Stop', key: 'Z', does: 'Forgets the current order and stays here.' },
};
export const ORDER_ROW: OrderKind[] = ['move', 'fast', 'sneak', 'advance', 'fire', 'smoke', 'assault', 'hold', 'ambush', 'fallBack', 'cancel'];

export const clock = (hour: number): string => {
  const minutes = Math.floor((((hour % 24) + 24) % 24) * 60 + 1e-6);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};
export const stopwatch = (ticks: number): string => `${Math.floor(ticks / 600)}:${String(Math.floor(ticks / 10) % 60).padStart(2, '0')}`;
export const seconds = (s: number): string => {
  if (s < 55) return `${Math.max(5, Math.round(s / 5) * 5)} s`;
  if (s >= 570) return `${Math.round(s / 60)} min`;
  const whole = Math.round(s / 10) * 10;
  return `${Math.floor(whole / 60)} min${whole % 60 ? ` ${whole % 60} s` : ''}`;
};
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export const kindOf = (t: Pick<TeamView, 'template' | 'kind'> | { template: string }): TeamKind => ('kind' in t && t.kind) || sim.templates[t.template]?.kind || 'rifle';
/** The sign a team is drawn with. */
export const signOf = (t: Pick<TeamView, 'template' | 'kind'> | { template: string }): Sign => { const k = kindOf(t); return k === 'rifle' && /Bar$|Smg$/.test(t.template) ? 'autoRifle' : k; };
export const weaponName = (id: string): string => sim.weapons[id]?.name.replace('Mosin-Nagant rifle', 'Mosin rifle').replace('Mosin-Nagant with PU scope', 'Mosin, scoped').replace('DP light machine gun', 'DP machine gun') ?? id;
const family = (name: string): string => name.split(' ').at(-1) ?? name;
let twins = new Set<string>();
/** Who led each team when the battle began. */
let leaders = new Map<string, string>();
/** Teams are known by their leader's family name. Where two leaders share one, both get their initial as well. Said once for every screen that shows teams. */
export function tellApart(teams: { id: string; soldiers: { name: string }[] }[]): void {
  leaders = new Map(teams.flatMap((t) => (t.soldiers[0] ? [[t.id, t.soldiers[0].name]] : [])));
  const names = teams.flatMap((t) => (t.soldiers[0] ? [family(t.soldiers[0].name)] : []));
  twins = new Set(names.filter((n, i) => names.indexOf(n) !== i));
}
export const shortName = (name: string): string => (twins.has(family(name)) ? `${name.charAt(0)}. ${family(name)}` : family(name));
export const standing = (s: Pick<SoldierView, 'health' | 'nerve'>): boolean => (s.health === 'fit' || s.health === 'wounded') && s.nerve !== 'surrendered';

/** Who of a team must be helped first: those who bleed badly. In a word for the strip, and in sentences for the page of the team. */
export function needsHelp(soldiers: SoldierView[]): { word: string; says: string; how: string } | null {
  const bad = soldiers.filter((s) => s.bleeding === 'bad' && s.health !== 'dead').map((s) => shortName(s.name));
  if (!bad.length) return null;
  const how = (to: string) => `Friends go to ${to} when it is quiet and the team stays where it is. A medic goes sooner, and smoke covers him.`;
  if (bad.length === 1) return { word: `${bad[0]!} is bleeding`, says: `${bad[0]!} will not last without help.`, how: how('him') };
  return { word: `${bad.length} men are bleeding`, says: `${bad.slice(0, -1).join(', ')} and ${bad.at(-1)!} will not last without help.`, how: how('them') };
}

/** The one word that matters most about a man right now. */
export function manState(s: SoldierView): { text: string; tone: 'calm' | 'busy' | 'trouble' | 'help' | 'hurt' | 'lost' } {
  if (s.health === 'dead') return { text: 'Dead', tone: 'lost' };
  if (s.health === 'down') return { text: s.bleeding === 'bad' ? 'Bleeds badly' : s.bleeding ? 'Bleeding' : 'Badly hurt', tone: s.bleeding === 'bad' ? 'help' : 'hurt' };
  if (s.nerve === 'surrendered') return { text: 'Surrendered', tone: 'lost' };
  if (s.nerve === 'fleeing') return { text: 'Running', tone: 'trouble' };
  if (s.nerve === 'frozen') return { text: 'Frozen', tone: 'trouble' };
  if (s.pinned > 0.65) return { text: 'Pinned', tone: 'trouble' };
  if (s.health === 'wounded') return { text: 'Wounded', tone: 'trouble' };
  if (s.nerve === 'shaken') return { text: 'Shaken', tone: 'trouble' };
  const doing: Partial<Record<SoldierView['action'], string>> = {
    fire: 'Firing', aim: 'Aiming', reload: 'Reloading', throw: 'Throwing', setup: 'Setting up', help: 'Helping', walk: 'Moving', run: 'Running', crawl: 'Crawling', hide: 'Taking cover',
  };
  if (s.burden === 'shells') return { text: 'Brings shells', tone: 'busy' };
  if (s.tired > 0.75) return { text: 'Exhausted', tone: 'busy' };
  return { text: doing[s.action] ?? 'Ready', tone: s.action === 'idle' || s.action === 'aim' ? 'calm' : 'busy' };
}

export function moraleWord(v: number): string {
  return v > 0.75 ? 'Confident' : v > 0.55 ? 'Steady' : v > 0.38 ? 'Uneasy' : v > 0.22 ? 'Wavering' : 'Breaking';
}
export const ENEMY_MOOD = { unknown: 'Unknown', firm: 'Firm', wavering: 'Wavering', breaking: 'Breaking' } as const;

/** "06:20", "06:20 and 06:24", "06:20, 06:24 and 06:32". */
export const listed = (all: string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
export const HOW: Record<BattleResult['how'], string> = {
  withdrawal: 'Withdrawal', surrender: 'Surrender', groundTaken: 'Ground taken', truce: 'Truce', exhausted: 'Both sides exhausted', destroyed: 'Destroyed',
};

/** Teams of one type share a name, so the leader they started with tells them apart, also after he has fallen. */
export const leaderOf = (t: Pick<TeamView, 'id' | 'soldiers'>): string => shortName(leaders.get(t.id) ?? t.soldiers[0]?.name ?? '');
const RANKS: Record<string, string> = {
  'Private First Class': 'Pfc.', Private: 'Pvt.', Corporal: 'Cpl.', Sergeant: 'Sgt.', 'Staff Sergeant': 'S/Sgt.', 'Technical Sergeant': 'T/Sgt.', 'Second Lieutenant': '2nd Lt.', 'First Lieutenant': '1st Lt.', Lieutenant: 'Lt.', Captain: 'Capt.',
  Obergefreiter: 'Ogefr.', Gefreiter: 'Gefr.', Grenadier: 'Gren.', Unteroffizier: 'Uffz.', Feldwebel: 'Fw.', Oberfeldwebel: 'Ofw.', Leutnant: 'Lt.', Oberleutnant: 'Olt.', Hauptmann: 'Hptm.', Stabsgefreiter: 'Stgefr.', Krasnoarmeyets: 'Pvt.', Yefreytor: 'L/Cpl.',
};
/** The Red Army said "Red Army man" and "Yefreytor". The ranks a reader knows say more. */
export const rankWord = (rank: string): string => ({ Krasnoarmeyets: 'Private', Yefreytor: 'Lance Corporal' })[rank] ?? rank;
export const shortRank = (rank: string): string => RANKS[rank] ?? rank;
/** The same in a sentence of the diary. */
export const plainRanks = (text: string): string => text.replace(/Krasnoarmeyets|Yefreytor/g, rankWord);
/** How long ago, in the words one would use. */
export const ago = (s: number): string => (s < 55 ? `${Math.max(10, Math.round(s / 10) * 10)} s ago` : `${Math.round(s / 60)} min ago`);
/** Fits in a narrow column and on the map. The full name stands on the team's own page. */
export const shortTeam = (name: string): string => name.replace(/ (team|squad|tank|light tank|assault gun|tank destroyer)$/, '').replace('Company command', 'Company HQ').replace('Platoon command', 'Platoon HQ')
  .replace(/ machine gun/i, ' MG').replace('anti-tank gun', 'AT gun').replace('Sherman with dozer blade', 'Sherman dozer').replace('251 half-track', '251').replace('SU-76 self-propelled gun', 'SU-76').replace('Armoured infantry', 'Pz. Grenadiers').replace(/^Rifle$/, 'Rifles').replace(/^(Grenadier|Paratroop|Engineer|Pioneer|Scout|Sapper)$/, '$1s').replace('Submachine-gun', 'SMG squad').replace('Grenadier rifle', 'Grenadier rifles');
export const teamLabel = (t: TeamView): string => `${shortTeam(t.name)} ${leaderOf(t)}`.trim();

/** The headline of a battle that is over, from the player's side. */
export function verdict(winner: Side | 'none', player: Side, attacker: Side): string {
  if (winner === 'none') return attacker === player ? 'The attack has stopped' : 'The line still stands';
  if (winner === player) return attacker === player ? 'The ground is ours' : 'We have held';
  return attacker === player ? 'The attack has failed' : 'The ground is lost';
}

/** The narrow column of the team list needs shorter words. The team's own page has the full sentence. */
const SHORT: [RegExp, string][] = [
  [/^Stopped by fire, shooting back$/, 'Stopped, shooting back'], [/^Advancing in bounds.*/, 'Advancing in bounds'], [/^In ambush, waiting until (\d+) m$/, 'Ambush, until $1 m'],
  [/^Ready, waiting for signal (\d)$/, 'Waits for signal $1'], [/^Shaken\..*/, 'Shaken'], [/^Broken\..*/, 'Broken, will not move'], [/^They will not move.*/, 'Will not move'],
  [/^Has left the field.*/, 'Left in good order'], [/^The last man is on his way.*/, 'Last man, joins others'], [/^Our own men are in the line of fire$/, 'Own men in the way'], [/^Covering our men, firing fast$/, 'Covering, firing fast'],
  [/^(\d+) m[ea]n on watch, the others sleep$/, 'Asleep, $1 on watch'], [/^One man on watch, the others sleep$/, 'Asleep, one on watch'],
  [/^Stopping to look and shoot$/, 'Stops to shoot'], [/^Looking for a clear shot$/, 'No clear shot yet'], [/^Letting another vehicle pass$/, 'Lets another pass'], [/^(\S+) .*is out there alone$/, 'One man goes alone'],
  [/^Moving up for the assault$/, 'Moving up to assault'], [/^The last man is slipping away$/, 'Last man slips away'], [/^Asleep, and nobody on watch$/, 'All of them asleep'], [/^Track broken\..*/, 'Track broken'], [/^No shells left.*/, 'No shells left'],
  [/^Riding on the .*(half-track|251).*/i, 'In the half-track'], [/^Riding on the .*/, 'On the tank'],
];
/** For the list of teams, where a line has room for some 22 letters. */
export const shortStatus = (text: string): string => SHORT.reduce((t, [long, short]) => t.replace(long, short), text)
  .replace(/, facing (north|south|east|west)(-(east|west))?$/, (_m, a: string, _b, c?: string) => ` ${a.charAt(0).toUpperCase()}${c ? c.charAt(0).toUpperCase() : ''}`);

/** One man's nerve is gone, and why. The reasons are the ones in src/sim/nerve.ts. */
const WHY_NERVE: Record<string, string> = { 'heavy fire': ' under heavy fire', alone: ', he was all alone', 'too many friends lost': ', too many friends lost', 'too much': ', it was too much for him' };
/** Why a man broke, to be put after what he did. */
export const whyNerve = (because: string): string => WHY_NERVE[because] ?? `: ${because}`;
export function nerveLine(to: Exclude<Nerve, 'steady'>, because: string): string {
  const what = { shaken: 'The men are shaken', frozen: 'One man has frozen', fleeing: 'One man is running', surrendered: 'One man has given up' }[to];
  return what + (to === 'shaken' && because === 'too much' ? '' : whyNerve(because));
}
/** What still works on a vehicle. */
export const VEHICLE_STATE: Record<VehicleView['state'], { text: string; bad: boolean }> = {
  ok: { text: 'Drives, and the gun works', bad: false }, immobilised: { text: 'Cannot drive. The gun still works', bad: true }, gunDisabled: { text: 'The gun is out. It can still drive', bad: true },
  abandoned: { text: 'The crew has left it', bad: true }, knockedOut: { text: 'Knocked out', bad: true }, burning: { text: 'Burning', bad: true },
};
/** What its crew can see. Bullets on the armour make them pull their heads in, and then they are nearly blind to the sides. null = nobody is left to look. */
export function eyesOf(v: VehicleView): { word: string; says: string; theirs: string } | null {
  if (v.state === 'abandoned' || v.state === 'knockedOut' || v.state === 'burning') return null;
  const roof = (sim.vehicles[v.type]?.armour.top.mm ?? 0) > 0;
  if (v.open) return { word: '', says: roof ? 'The commander looks out' : 'They look over the edge', theirs: '' };
  return roof
    ? { word: 'Hatches shut', says: 'Hatches shut, they see little', theirs: 'Its hatches are shut: it sees ahead, and little else.' }
    : { word: 'Heads down', says: 'Heads down, they see little', theirs: 'Their heads are down: they see ahead, and little else.' };
}
/** Help from outside. */
export const SUPPORT_NAME = { mortarBattery: 'Mortars', howitzerBattery: 'Howitzers', airStrike: 'Aircraft', smokeBarrage: 'Smoke shells', flares: 'Flares' } as const;
export const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const STOCK_WORD: Partial<Record<WeaponDef['kind'], string>> = { tankGun: 'Shells', atGun: 'Shells', infantryGun: 'Shells', mortar: 'Shells', rocket: 'Rockets', smokeGrenade: 'Smoke', grenade: 'Grenades', rifleGrenade: 'Rifle grenades', demolition: 'Charges', lmg: 'Machine gun', mmg: 'Machine gun' };
const STOCK_ORDER = ['Shells', 'Rockets', 'Panzerfaust', 'Machine gun', 'Rounds', 'Grenades', 'Smoke', 'Rifle grenades', 'AT grenades', 'Charges'];
/** What a team has left, by what one decides with: is there smoke, are there grenades, how long can the machine gun go on. */
export function stockOf(stock: Record<string, number>): { word: string; n: number }[] {
  const sum = new Map<string, number>();
  for (const [id, n] of Object.entries(stock)) {
    const kind = sim.weapons[id]?.kind;
    if (!kind) continue;
    // The rules count both with the rockets. One is thrown by hand, and the other has a name everybody knows.
    const word = id === 'rpg43' ? 'AT grenades' : /faust/i.test(id) ? 'Panzerfaust' : STOCK_WORD[kind] ?? 'Rounds';
    sum.set(word, (sum.get(word) ?? 0) + n);
  }
  return [...sum].map(([word, n]) => ({ word, n })).sort((a, b) => STOCK_ORDER.indexOf(a.word) - STOCK_ORDER.indexOf(b.word));
}
/** Smoke the chosen teams can throw. null = nobody knows, or a mortar can do it. */
export function smokeLeft(teams: TeamView[]): number | null {
  if (!teams.length || teams.some((t) => !t.stock || kindOf(t) === 'mortar')) return null;
  return teams.reduce((n, t) => n + (stockOf(t.stock!).find((x) => x.word === 'Smoke')?.n ?? 0), 0);
}
