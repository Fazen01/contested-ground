export type Side = 'allied' | 'axis';
export type Nation = 'us' | 'de' | 'su';

export type WeaponKind =
  | 'rifle' | 'semiRifle' | 'smg' | 'autoRifle' | 'lmg' | 'mmg' | 'pistol' | 'sniper' | 'mortar' | 'rocket'
  | 'atGun' | 'infantryGun' | 'tankGun' | 'grenade' | 'smokeGrenade' | 'rifleGrenade' | 'demolition' | 'flamethrower';

/** One weapon type. All data files live in src/sim/data. Every number needs a source or a reason beside it. */
export interface WeaponDef {
  id: string;
  name: string;
  nation: Nation;
  kind: WeaponKind;
  /** Metres. Effective is where a trained man hits reliably. Minimum matters for mortars. */
  range: { min: number; effective: number; max: number };
  /** Aimed shots or short bursts per minute that a crew keeps up, not the mechanical rate. */
  practicalRate: number;
  roundsPerBurst: number;
  magazine: number;
  reloadSeconds: number;
  setupSeconds: number;
  /** How strongly a near miss pins men, 1 = one rifle bullet. */
  suppression: number;
  /** Millimetres of armour at 0 degrees, by distance in metres. Empty if none. */
  penetration: { at: number; mm: number }[];
  blast?: { radius: number; fragments: number };
  weightKg: number;
}

export type Role =
  | 'leader' | 'assistant' | 'rifleman' | 'gunner' | 'loader' | 'ammoBearer' | 'medic' | 'engineer' | 'radioman'
  | 'marksman' | 'driver' | 'vehicleCommander' | 'hullGunner';

export type Experience = 'green' | 'trained' | 'experienced' | 'veteran' | 'elite';

/** A person. Lives through the whole campaign. */
export interface SoldierRecord {
  id: string;
  name: string;
  age: number;
  home: string;
  rank: string;
  role: Role;
  weapon: string;
  sidearm?: string;
  experience: Experience;
  /** Lasting traits, 0 to 1. */
  traits: { nerve: number; aim: number; fitness: number; leadership: number; initiative: number };
  health: 'fit' | 'lightWound' | 'evacuated' | 'dead' | 'captured' | 'missing';
  battles: number;
  history: { day: string; place: string; text: string }[];
}

export type TeamKind =
  | 'companyHq' | 'platoonHq' | 'rifle' | 'machineGun' | 'mortar' | 'antiTank' | 'gun' | 'engineer' | 'scout'
  | 'sniper' | 'medic' | 'vehicle';

/** What a team of this type normally has. */
export interface TeamTemplate {
  id: string;
  name: string;
  nation: Nation;
  kind: TeamKind;
  crew: { role: Role; weapon: string; sidearm?: string }[];
  carried: Record<string, number>;
  vehicle?: string;
  /** For quick battles, and as supply cost in the campaign. */
  cost: number;
  /** One sentence on what it is good at, one on where it fails. Shown on the army screen. */
  strength: string;
  weakness: string;
}

/** A real team with real men. */
export interface TeamRecord {
  id: string;
  template: string;
  nickname?: string;
  soldiers: SoldierRecord[];
  /** Weapon or ammo id to number of rounds. */
  ammo: Record<string, number>;
  /** 0 = rested, 1 = worn out. Carried over between battles. */
  fatigue: number;
  /** How well the men know each other, 0 to 1. Drops with replacements. */
  cohesion: number;
  /** The tank or the gun was lost. The crew cannot fight again until it gets a new one. */
  vehicleLost?: boolean;
}

export interface VehicleDef {
  id: string;
  name: string;
  nation: Nation;
  kind: 'tank' | 'tankDestroyer' | 'assaultGun' | 'halftrack' | 'armouredCar' | 'truck' | 'carrier';
  size: { length: number; width: number; height: number };
  /** Kilometres per hour. */
  speed: { road: number; field: number; reverse: number };
  turnRadius: number;
  canPivot: boolean;
  /** Thickness in mm and slope in degrees from vertical. */
  armour: Record<'hullFront' | 'hullSide' | 'hullRear' | 'turretFront' | 'turretSide' | 'turretRear' | 'top',
    { mm: number; slope: number }>;
  turret: { degreesPerSecond: number } | null;
  guns: string[];
  carries: number;
  /** Can break through a Norman hedge bank (for example with hedge cutters). */
  hedgeCutter: boolean;
}
