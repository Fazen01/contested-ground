import type { BattleMap, Weather } from '../shared/index.ts';

/**
 * How far an officer can make out a man at this hour, in metres. He only has to look out of the window. Normandy in July on
 * double summer time: first light at five, dark at eleven in the evening. Ukraine in February: light at half past six, dark at six.
 * mist: how much of the morning fog is left, 1 to 0.
 */
export function visibility(hour: number, weather: Weather, season: BattleMap['season'] = 'summer', mist = weather === 'fog' ? 1 : 0): number {
  const h = ((hour % 24) + 24) % 24;
  const cold = season === 'winter' || season === 'thaw';
  const sun = Math.min(1, Math.max(0, h < 12 ? (h - (cold ? 6.5 : 4.9)) / 1.4 : ((cold ? 17.7 : 22.9) - h) / 1.4));
  const grey = weather === 'clear' ? 1 : weather === 'overcast' ? 0.9 : weather === 'rain' ? 0.75 : weather === 'fog' ? 0.7 : 0.8;
  const light = Math.max(season === 'winter' ? 0.12 : 0.09, sun * grey);
  const air = mist > 0 ? 90 * (1200 / 90) ** (1 - mist) : weather === 'rain' ? 450 : weather === 'snow' ? 350 : 1200;
  return Math.min(air, 60 + 1200 * light * light);
}
