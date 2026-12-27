import type { Contact, SoldierView, TeamKind, TeamView, Vec2 } from '../shared/index.ts';

/** One own team, boiled down to what a commander needs to know. */
export interface Unit {
  id: string;
  kind: TeamKind;
  view: TeamView;
  at: Vec2;
  /** Men who can still fight. */
  men: number;
  /** Share of the team that can still fight, compared to the start of the battle. */
  strength: number;
  /** 0 to 1, average of the men who can fight. */
  pinned: number;
  /** True when the team no longer obeys: running, frozen or giving up. */
  broken: boolean;
  shaken: boolean;
  ammo: number;
  moving: boolean;
  /** 0 = rested, 1 = cannot run another step. */
  tired: number;
}

export const canFight = (s: SoldierView): boolean =>
  (s.health === 'fit' || s.health === 'wounded') && s.nerve !== 'surrendered' && s.nerve !== 'fleeing';

/** Used until the battle rules fill in TeamView.kind. */
export function kindOf(t: TeamView): TeamKind {
  if (t.kind) return t.kind;
  if (t.vehicle) return 'vehicle';
  const text = `${t.template} ${t.name}`.toLowerCase();
  const has = (r: RegExp) => r.test(text);
  if (has(/company|kompanie/)) return 'companyHq';
  if (has(/platoon|zugtrupp|zug hq|\bhq\b/)) return 'platoonHq';
  if (has(/mortar|werfer/)) return 'mortar';
  if (has(/bazooka|schreck|anti.?tank|panzerj/)) return 'antiTank';
  if (has(/pak|gun crew|field gun|infantry gun/)) return 'gun';
  if (has(/machine|hmg|mmg|lmg|\bmg/)) return 'machineGun';
  if (has(/engineer|pionier|sapper/)) return 'engineer';
  if (has(/scout|recon|aufkl/)) return 'scout';
  if (has(/sniper|scharf/)) return 'sniper';
  if (has(/medic|sani/)) return 'medic';
  return 'rifle';
}

export function readUnit(t: TeamView, full: number): Unit {
  const able = t.soldiers.filter(canFight);
  const n = Math.max(1, able.length);
  const dead = t.vehicle && (t.vehicle.state === 'knockedOut' || t.vehicle.state === 'burning' || t.vehicle.state === 'abandoned');
  const frozen = able.filter((s) => s.nerve === 'frozen').length;
  return {
    id: t.id, kind: kindOf(t), view: t, at: t.vehicle && !dead ? t.vehicle.at : t.at,
    men: dead ? 0 : able.length,
    strength: dead ? 0 : able.length / Math.max(1, full),
    pinned: able.reduce((a, s) => a + s.pinned, 0) / n,
    // The player reads on the same line that they have had enough. Nobody gives them the same order every three seconds, four hundred times in a battle.
    broken: able.length === 0 || frozen / n > 0.6 || (t.status?.tone === 'trouble' && /^(Broken|Running away)/.test(t.status.text)),
    shaken: able.filter((s) => s.nerve !== 'steady').length / n > 0.5,
    ammo: t.ammo, moving: t.path.length > 0,
    tired: able.reduce((a, s) => a + s.tired, 0) / n,
  };
}

/** How dangerous it is to be seen by such a team at this distance. 1 = a machine gun at close range. */
export function firepower(kind: TeamKind | Contact['guess'], d: number): number {
  switch (kind) {
    case 'machineGun': return d < 300 ? 1 : Math.max(0.15, 1 - (d - 300) / 450);
    case 'tank': return d < 500 ? 1.3 : 0.9;
    case 'vehicle': return d < 300 ? 0.9 : 0.5;
    case 'gun': return d < 600 ? 0.7 : 0.4;
    case 'mortar': case 'medic': case 'companyHq': return d < 80 ? 0.2 : 0.05;
    case 'sniper': return d < 400 ? 0.35 : 0.15;
    case 'antiTank': return d < 80 ? 0.35 : 0.12;
    case 'scout': case 'platoonHq': return d < 100 ? 0.35 : d < 250 ? 0.2 : 0.06;
    default: return d < 60 ? 0.7 : d < 150 ? 0.5 : d < 300 ? 0.3 : d < 450 ? 0.1 : 0.03;
  }
}

/** Rough worth of a team in a fight, 1 = a full rifle team. */
export const WORTH: Record<TeamKind, number> = {
  companyHq: 0.4, platoonHq: 0.6, rifle: 1, machineGun: 1.4, mortar: 0.7, antiTank: 0.5, gun: 1, engineer: 1, scout: 0.7,
  sniper: 0.4, medic: 0, vehicle: 2.5,
};
export const isInfantry = (k: TeamKind): boolean => k === 'rifle' || k === 'engineer' || k === 'scout';
/** Teams that should stay out of the front line. */
export const isRear = (k: TeamKind): boolean => k === 'mortar' || k === 'medic' || k === 'companyHq';
