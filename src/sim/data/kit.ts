import type { Nation } from '../../shared/index.ts';

/** What every army hands out, so that the rules need not ask which army a man belongs to. */
interface Kit {
  grenade: string;
  smoke: string[];
  /** What a man picks up who leaves a gun or a tank. The commander gets the better one. */
  gunner: string;
  crewLeader: string;
  crew: string;
  /** Against a tank a few steps away. Nothing for the Americans: they have their bazooka teams. */
  closeTank: string | null;
}

export const kits: Record<Nation, Kit> = {
  us: { grenade: 'mk2', smoke: ['m8smoke', 'm15wp'], gunner: 'm1Carbine', crewLeader: 'thompson', crew: 'colt45', closeTank: null },
  de: { grenade: 'stielhandgranate', smoke: ['nebelhandgranate'], gunner: 'p38', crewLeader: 'mp40', crew: 'p38', closeTank: 'panzerfaust' },
  su: { grenade: 'f1', smoke: ['rdg1'], gunner: 'mosin', crewLeader: 'ppsh', crew: 'tt33', closeTank: 'rpg43' },
};
