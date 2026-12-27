import type { BattleEvent, BattleResult, BattleSetup, Battle, Commander, Order, OrderReply, Placement, Side, SideView } from '../../shared/index.ts';
import { TICKS_PER_SECOND, createRng } from '../../shared/index.ts';
import { ai } from '../../ai/index.ts';
import { sim } from '../../sim/index.ts';
import { EnemyDiary } from './enemyplan.ts';
import { Recorder } from './recorder.ts';
import type { SaveData, SavedBattle } from './saves.ts';
import { playerOrders } from './saves.ts';
import { other } from './words.ts';

/** A battle the player is about to fight, wherever it came from: quick battle, campaign or the first lesson. */
export interface BattlePlan {
  setup: BattleSetup;
  player: Side;
  title: string;
  /** Short sentences for the briefing. */
  briefing: { ground: string; goal: string; enemy: string };
  style?: string | undefined;
  /** The first battle: notes that teach, and no enemy commander, only the orders in firstOrders. */
  lesson?: boolean;
  firstOrders?: { side: Side; order: Order }[];
  /** Team id to platoon (0 to 2, 3 = support), from the army screen. */
  platoons?: Record<string, number>;
  /** How the days of a campaign are written on a man's page. */
  when?: (day: string, place: string) => string;
  /** What a saved game needs to start this battle again. Without it the battle cannot be saved. */
  keep?: (battle: SavedBattle) => SaveData;
  /** The same battle again with new chances: the enemy lies somewhere else. Without it the battle is repeated as it is. */
  again?: () => Promise<BattlePlan>;
  /** The same place and hour from the other side, against the men one has just led. */
  turn?: () => Promise<BattlePlan>;
  /** Hears how it ended, before the result is shown. */
  ended?: (result: BattleResult) => void;
  /** Ends the battle without fighting it: the officers judge how it went. Only in a campaign. */
  judge?: () => void;
  /** What the result changed, shown last on the result screen. Runs once. */
  finish?: (result: BattleResult) => { lines: string[]; label: string; next: () => void } | null;
}

/** One battle with its enemy commander, a log of all orders and a recording for the review afterwards. */
export class BattleRun {
  readonly plan: BattlePlan;
  readonly player: Side;
  battle!: Battle;
  readonly log: { tick: number; side: Side; order: Order }[] = [];
  recorder!: Recorder;
  /** What the enemy commander had in mind. For the review, never during the battle. */
  enemy!: EnemyDiary;
  /** Set when officers fight for the player: screenshots, tests, and "let them fight it". */
  auto: boolean;
  private commanders: { side: Side; mind: Commander }[] = [];
  private cached: { tick: number; side: Side; view: SideView } | null = null;

  constructor(plan: BattlePlan, auto = false) {
    this.plan = plan;
    this.player = plan.player;
    this.auto = auto;
    const { setup } = plan;
    const enemy = other(plan.player);
    // The player's teams also get a first place from a staff officer who thinks, a steady one. The player changes what they like.
    for (const side of [enemy, plan.player]) {
      const force = setup.forces[side];
      if (!force.placement && ai.deploy) {
        force.placement = ai.deploy(side, setup, force.teams, sim.templates, createRng(setup.seed + (side === enemy ? 11 : 12)), side === enemy ? plan.style : auto ? undefined : 'steady');
      }
    }
    this.rebuild();
  }
  /** Starts again from the setup. Used while placing teams, before the first step. */
  rebuild(): void {
    const { setup } = this.plan;
    this.battle = sim.createBattle(setup);
    this.cached = null;
    const enemy = other(this.player);
    this.commanders = this.plan.lesson ? [] : (this.auto ? [enemy, this.player] : [enemy]).map((side) => ({
      side, mind: ai.createCommander(side, setup, createRng(setup.seed + (side === enemy ? 1 : 2)), side === enemy ? this.plan.style : undefined),
    }));
    for (const o of [...(this.plan.firstOrders ?? []), ...this.log]) this.battle.order(o.side, o.order);
    this.recorder = new Recorder(this.battle);
    this.enemy = new EnemyDiary(setup.map.places);
  }
  /** Puts a team somewhere before the battle. The rules may move it a little, or refuse, and say why. */
  place(team: string, at: Placement): { ok: boolean; note?: string | undefined } {
    const reply = this.order({ type: 'place', team, at: at.at, facing: at.facing });
    return reply.ok ? { ok: true, note: reply.warnings[0] } : { ok: false, note: reply.reason };
  }
  view(): SideView {
    if (!this.cached || this.cached.tick !== this.battle.tick) this.cached = { tick: this.battle.tick, side: this.player, view: this.battle.view(this.player) };
    return this.cached.view;
  }
  order(order: Order): OrderReply {
    const reply = this.battle.order(this.player, order);
    if (reply.ok) this.log.push({ tick: this.battle.tick, side: this.player, order });
    this.cached = null;
    return reply;
  }
  step(): void {
    if (this.battle.result()) return;
    if (this.battle.tick % TICKS_PER_SECOND === 0) {
      for (const { side, mind } of this.commanders) {
        for (const order of mind.think(this.battle.view(side))) {
          if (this.battle.order(side, order).ok) this.log.push({ tick: this.battle.tick, side, order });
        }
      }
    }
    this.battle.step();
    this.recorder.note(this.battle);
    const mind = this.commanders[0]?.mind;
    if (mind && this.battle.tick % 50 === 0) this.enemy.listen(this.battle.tick, mind.explain());
  }
  /** One tick of the quiet minutes after the battle, as long as somebody still looks at the field. The result and the recording stay as they are. */
  after(): void {
    if (this.battle.result()) this.battle.after?.();
  }
  /** New events the player's men could notice. */
  events(): BattleEvent[] {
    return this.battle.events(this.player);
  }
  snapshot(): SavedBattle {
    return { orders: playerOrders(this.log, this.player), placement: this.plan.setup.forces[this.player].placement, tick: this.battle.tick, checksum: this.battle.checksum() };
  }
  /** The battle as it was some time ago, to go on from there. For the moment when the rules fail. */
  earlier(seconds: number): SavedBattle {
    const now = this.snapshot();
    const tick = Math.max(0, now.tick - seconds * TICKS_PER_SECOND);
    return { ...now, tick, checksum: null, orders: now.orders.filter((o) => o.tick <= tick) };
  }
  /** Fights the battle again up to where it was saved. Returns false when the rules have changed since and it went differently. */
  async resume(saved: SavedBattle, progress: (share: number) => void): Promise<boolean> {
    this.plan.setup.forces[this.player].placement = saved.placement ?? {};
    this.log.length = 0;
    this.rebuild();
    let next = 0;
    const give = () => { while (next < saved.orders.length && saved.orders[next]!.tick <= this.battle.tick) this.order(saved.orders[next++]!.order); };
    let until = performance.now() + 40;
    while (this.battle.tick < saved.tick && !this.battle.result()) {
      give();
      this.step();
      if (performance.now() > until) {
        progress(this.battle.tick / saved.tick);
        await new Promise((r) => setTimeout(r, 0));
        until = performance.now() + 40;
      }
    }
    give();
    this.battle.events(this.player);
    return saved.checksum === null || this.battle.checksum() === saved.checksum;
  }
}
