import type { Weather } from '../shared/index.ts';

/**
 * How far an officer can make out a man at this hour, in metres. He only has to look out of the window. Normandy in July on
 * double summer time: first light at five, dark at eleven in the evening.
 */
export function visibility(hour: number, weather: Weather): number {
  const h = ((hour % 24) + 24) % 24;
  const sun = Math.min(1, Math.max(0, h < 12 ? (h - 4.9) / 1.4 : (22.9 - h) / 1.4));
  const grey = weather === 'clear' ? 1 : weather === 'overcast' ? 0.9 : weather === 'rain' ? 0.75 : weather === 'fog' ? 0.7 : 0.8;
  const light = Math.max(0.09, sun * grey);
  const air = weather === 'fog' ? 90 : weather === 'rain' ? 450 : weather === 'snow' ? 350 : 1200;
  return Math.min(air, 60 + 1200 * light * light);
}
