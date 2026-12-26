import type { Order, OrderReply, Side, Vec2 } from '../shared/index.ts';
import type { ActiveOrder, State, Team } from './state.ts';
export type SupportOrder = Extract<Order, { type: 'support' }>;

export function mortarOrder(_b: State, _t: Team, _o: ActiveOrder): OrderReply {
  return { ok: false, reason: 'Not possible yet' };
}
export function blowGap(_b: State, _t: Team, _goal: Vec2): boolean {
  return false;
}

export function callSupport(_b: State, _side: Side, _o: SupportOrder): OrderReply {
  return { ok: false, reason: 'Not possible yet' };
}
export function runSupport(_b: State): void {}
