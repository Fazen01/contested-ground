import type { OrderReply, WeaponDef } from '../shared/index.ts';
import type { ActiveOrder, Man, Shell, State, Team, Vehicle } from './state.ts';

/** Filled in later: vehicles. */
export function vehicleNearLine(_b: State, _ax: number, _ay: number, _az: number, _ux: number, _uy: number, _slope: number, _stop: number, _own: Vehicle | null):
{ v: Vehicle; s: number; high: number } | null {
  return null;
}
export function strikeVehicle(_b: State, _v: Vehicle, _by: Man | null, _w: WeaponDef | null, _heading: number, _d: number, _high: number, _shell?: Shell): void {}

export function vehicleOrder(_b: State, _t: Team, _o: ActiveOrder, _queue: boolean): OrderReply {
  return { ok: false, reason: 'Not possible yet' };
}
export function runVehicles(_b: State): void {}
