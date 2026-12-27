/**
 * Every sound the game needs. This list is the truth: docs/SOUNDS.md is written from it (npm run sounds),
 * the loader looks for public/sounds/<name>-<number>.<ogg|mp3|wav|m4a>, and where no file exists a simple
 * temporary sound made with code (synth.ts) is used instead.
 */
export type Channel = 'battle' | 'voices' | 'ambient' | 'ui';
/** What the temporary sound is built from. */
export type Recipe =
  | { of: 'shot'; body: number; crack: number; length: number; low: number }
  | { of: 'boom'; low: number; length: number; debris: number; crack: number }
  | { of: 'whoosh'; from: number; to: number; length: number; tone?: number }
  | { of: 'tick'; freq: number; length: number; noise: number }
  | { of: 'metal'; freq: number; length: number }
  | { of: 'motor'; freq: number; rough: number }
  | { of: 'wind'; freq: number; gust: number }
  | { of: 'birds'; rate: number; low: number; high: number }
  | { of: 'crickets' }
  | { of: 'rain' }
  | { of: 'fire' }
  | { of: 'voice'; pitch: number; syllables: number; urgency: number }
  | { of: 'steps'; rate: number; soft: number }
  | { of: 'paper'; length: number }
  | { of: 'aircraft'; freq: number; seconds: number }
  | { of: 'whisper'; seconds: number }
  | { of: 'groan'; pitch: number; seconds: number };

export interface SoundDef {
  name: string;
  group: string;
  channel: Channel;
  /** What it should sound like. Written so that it can be handed to a recordist or a sound generator as it is. */
  like: string;
  heard: 'near' | 'far' | 'anywhere';
  seconds: string;
  loop?: true;
  variants: number;
  /** 1 = the game needs it first. */
  first: 1 | 2 | 3;
  /** Loudness against the other sounds in the game, 0 to 1. */
  level: number;
  /** Random change of pitch each time, as a share. */
  drift?: number;
  temp: Recipe;
}

const list: SoundDef[] = [];
const add = (d: SoundDef) => { list.push(d); };

/**
 * What makes a shot out of a click. A sound generator that only reads "dry" and "sharp" leaves the crack and nothing behind it (that
 * happened with the first Karabiner: 95% of it was over after 11 milliseconds).
 */
const body = (t: Extract<Recipe, { of: 'shot' }>): string =>
  t.length > 0.35 || t.crack < 0.35 ? '' : ` Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within ${t.length >= 0.14 ? '0.1 to 0.2' : '0.05 to 0.1'} seconds.`;

/** The same without that sentence, for a list in which it would stand twenty times. */
export const inShort = (d: SoundDef): string => d.like.replace(/ Close and without any room around it.*? seconds\./, '');

/** The far ones can wait: until they are recorded the game makes them from the near ones (far.ts). */
const later = (first: 1 | 2 | 3): 2 | 3 => (first === 3 ? 3 : 2);

/** A weapon has a near and a far sound. The game mixes them by distance and adds echo and air by itself. */
function gun(name: string, near: string, far: string, o: { first: 1 | 2 | 3; level: number; group?: string; variants?: number; temp: Extract<Recipe, { of: 'shot' }>; length?: string }): void {
  const group = o.group ?? 'Small arms';
  add({ name: `${name}-near`, group, channel: 'battle', like: near + body(o.temp), heard: 'near', seconds: o.length ?? '0.4 to 1', variants: o.variants ?? 4, first: o.first, level: o.level, drift: 0.03, temp: o.temp });
  add({ name: `${name}-far`, group, channel: 'battle', like: far, heard: 'far', seconds: '1 to 2.5', variants: Math.max(2, (o.variants ?? 4) - 1), first: later(o.first), level: o.level * 0.75, drift: 0.03,
    temp: { ...o.temp, crack: o.temp.crack * 0.15, length: o.temp.length * 2.2, body: o.temp.body * 0.6 } });
}
const one = 'One single shot. The game repeats it at the real rate, so it must start at once and end quickly. ';

gun('m1', 'M1 Garand rifle. A sharp crack with a solid punch, and a hint of the action cycling.', 'The same rifle from 300 m across fields. A flat pop, then a soft rolling echo between hedges.', { first: 1, level: 0.66, temp: { of: 'shot', body: 190, crack: 0.9, length: 0.22, low: 0.5 } });
gun('carbine', 'M1 carbine. Lighter and snappier than the Garand, almost a slap.', 'The carbine from far away. A thin pop.', { first: 2, level: 0.55, variants: 3, temp: { of: 'shot', body: 260, crack: 0.8, length: 0.15, low: 0.3 } });
gun('kar98k', 'Karabiner 98k rifle. One hard, heavy crack, a little deeper than the Garand. No action noise.', 'The Karabiner from 300 m. A deep flat crack with an echo.', { first: 1, level: 0.66, temp: { of: 'shot', body: 165, crack: 1, length: 0.25, low: 0.6 } });
gun('thompson', `Thompson submachine gun, .45. ${one}Dull and round, like a fist on a door.`, 'The Thompson from 200 m. Soft, low knocks.', { first: 1, level: 0.5, variants: 3, temp: { of: 'shot', body: 140, crack: 0.4, length: 0.12, low: 0.6 } });
gun('mp40', `MP 40 submachine gun, 9 mm. ${one}Hard and rattling, slower than most.`, 'The MP 40 from 200 m. Hollow taps.', { first: 1, level: 0.48, variants: 3, temp: { of: 'shot', body: 210, crack: 0.5, length: 0.11, low: 0.4 } });
gun('bar', `Browning Automatic Rifle. ${one}Like the Garand but heavier, with a mechanical clack.`, 'The BAR from 300 m. Steady heavy pops.', { first: 1, level: 0.64, variants: 3, temp: { of: 'shot', body: 170, crack: 0.9, length: 0.16, low: 0.6 } });
gun('browning', `Browning .30 machine gun. ${one}Solid, even, workmanlike. About 8 shots a second.`, 'The Browning from 400 m. A calm, slow tapping.', { first: 1, level: 0.72, temp: { of: 'shot', body: 175, crack: 0.85, length: 0.13, low: 0.6 } });
gun('mg42', `MG 42 machine gun. ${one}The game plays it 20 times a second, which must become the famous tearing sound, like ripping canvas. Very short, very sharp.`, 'The MG 42 from 400 m. One shot of the distant tearing sound, dull and dry.', { first: 1, level: 0.75, temp: { of: 'shot', body: 230, crack: 1, length: 0.07, low: 0.45 } });
gun('mg34', `MG 34 in a tank. ${one}Slower and rounder than the MG 42, 14 shots a second, muffled by the vehicle.`, 'The MG 34 from far away.', { first: 3, level: 0.68, variants: 3, temp: { of: 'shot', body: 200, crack: 0.8, length: 0.09, low: 0.5 } });
gun('fifty', `Browning .50 machine gun. ${one}Deep, slow and frightening, felt in the chest. 8 shots a second.`, 'The .50 from 500 m. Heavy slow thuds.', { first: 2, level: 0.9, variants: 3, temp: { of: 'shot', body: 95, crack: 0.9, length: 0.2, low: 1 } });
gun('pistol', 'Army pistol. A short, flat bang without much weight.', 'A pistol far away. A small pop.', { first: 3, level: 0.4, variants: 2, temp: { of: 'shot', body: 260, crack: 0.6, length: 0.12, low: 0.3 } });

const east = 'Second campaign: Red Army weapons';
gun('mosin', 'Mosin-Nagant rifle. A long barrel and a hard, bright crack, sharper than the Karabiner. No action noise.', 'The Mosin from 300 m over snow. A clean crack and hardly any echo.', { group: east, first: 3, level: 0.66, variants: 3, temp: { of: 'shot', body: 180, crack: 1.1, length: 0.24, low: 0.5 } });
gun('ppsh', `PPSh-41 submachine gun. ${one}Light and very fast, 15 a second. Together a high purr.`, 'The PPSh from 200 m. A quick rattle, like a stick along a fence.', { group: east, first: 3, level: 0.48, variants: 3, temp: { of: 'shot', body: 280, crack: 0.7, length: 0.07, low: 0.25 } });
gun('dp', `DP light machine gun, also in tanks. ${one}Slow and even, 9 a second, a little hollow.`, 'The DP from 400 m. A calm tapping.', { group: east, first: 3, level: 0.7, variants: 3, temp: { of: 'shot', body: 160, crack: 0.85, length: 0.12, low: 0.6 } });
gun('sg43', `SG-43 machine gun on wheels. ${one}Heavier and steadier than the DP, 10 a second.`, 'The SG-43 from 500 m. Steady hammering behind a hill.', { group: east, first: 3, level: 0.74, variants: 3, temp: { of: 'shot', body: 150, crack: 0.95, length: 0.11, low: 0.7 } });
gun('ptrd', 'PTRD anti-tank rifle, 14.5 mm. One enormous crack, more like a small gun than a rifle. Snow jumps from the ground.', 'The anti-tank rifle from 400 m. A crack that stands out from everything else.', { group: east, first: 3, level: 0.92, variants: 2, temp: { of: 'shot', body: 100, crack: 1.2, length: 0.32, low: 1 } });
gun('gun-su', '76 mm gun of a T-34, an SU-76 or a ZiS-3. A flat, violent bang. At short range the shell strikes before one hears the gun.', 'The 76 mm gun from 600 m over open country. A hard bang, and little roll.', { group: east, first: 3, level: 1, variants: 3, length: '1.5 to 2.5', temp: { of: 'shot', body: 78, crack: 1.1, length: 0.65, low: 1.1 } });
gun('gun-88', '8.8 cm gun of a Tiger. The heaviest gun in the game: a tearing crack and a blow in the chest.', 'The 8.8 from a kilometre away. Everybody knows what it is.', { group: 'Second campaign: Tiger', first: 3, level: 1, variants: 3, length: '2 to 3', temp: { of: 'shot', body: 66, crack: 1.3, length: 0.95, low: 1.4 } });

add({ name: 'garand-ping', group: 'Small arms', channel: 'battle', like: 'The empty clip leaving an M1 Garand. A clear, small metal ping. Only heard very close.', heard: 'near', seconds: '0.4', variants: 2, first: 2, level: 0.16, temp: { of: 'metal', freq: 3400, length: 0.35 } });
add({ name: 'bolt', group: 'Small arms', channel: 'battle', like: 'A rifle bolt worked quickly: up, back, forward, down. Oiled steel.', heard: 'near', seconds: '0.6', variants: 3, first: 3, level: 0.12, temp: { of: 'tick', freq: 1500, length: 0.12, noise: 0.8 } });
add({ name: 'reload', group: 'Small arms', channel: 'battle', like: 'A magazine or belt changed in a hurry. Metal, canvas and a click.', heard: 'near', seconds: '1 to 1.5', variants: 3, first: 3, level: 0.14, temp: { of: 'tick', freq: 900, length: 0.2, noise: 1 } });

gun('gun-light', '37 mm tank gun, or the Soviet 45 mm gun. A vicious, high crack.', 'The same gun from 500 m.', { group: 'Guns and rockets', first: 3, level: 0.9, variants: 2, length: '1 to 1.5', temp: { of: 'shot', body: 120, crack: 1, length: 0.4, low: 1 } });
gun('gun-us', '75 mm gun of a Sherman tank, or the 57 mm anti-tank gun. A hard bang with weight, dust shaken from the ground.', 'The American gun from 600 m. A deep bang and a long roll.', { group: 'Guns and rockets', first: 2, level: 1, variants: 3, length: '1.5 to 2.5', temp: { of: 'shot', body: 75, crack: 1, length: 0.7, low: 1.2 } });
gun('gun-de', 'Long German 75 mm gun, Panther or PaK 40. Harder and sharper than the American gun. The crack hurts.', 'The German gun from 600 m. A hard crack, then the roll.', { group: 'Guns and rockets', first: 2, level: 1, variants: 3, length: '1.5 to 2.5', temp: { of: 'shot', body: 82, crack: 1.2, length: 0.75, low: 1.2 } });
gun('rocket', 'Bazooka or Panzerschreck. A bang mixed with a rushing roar as the rocket leaves.', 'A rocket launched far away. A cough and a hiss.', { group: 'Guns and rockets', first: 2, level: 0.8, variants: 2, length: '1 to 2', temp: { of: 'shot', body: 110, crack: 0.5, length: 0.6, low: 0.9 } });
gun('mortar-launch', 'A mortar bomb dropped in the tube and thrown out. A hollow metallic thump.', 'A mortar firing somewhere out of sight. A soft, hollow plop. The player should learn to fear it.', { group: 'Guns and rockets', first: 1, level: 0.6, variants: 3, temp: { of: 'shot', body: 95, crack: 0.1, length: 0.25, low: 1 } });
add({ name: 'rifle-grenade', group: 'Guns and rockets', channel: 'battle', like: 'A grenade fired from a rifle. A dull bark, softer than a normal shot.', heard: 'near', seconds: '0.6', variants: 2, first: 3, level: 0.5, temp: { of: 'shot', body: 130, crack: 0.3, length: 0.2, low: 0.8 } });
add({ name: 'grenade-throw', group: 'Guns and rockets', channel: 'battle', like: 'A pin pulled and an arm swung. Metal click and cloth.', heard: 'near', seconds: '0.7', variants: 2, first: 3, level: 0.15, temp: { of: 'tick', freq: 2100, length: 0.09, noise: 0.7 } });
add({ name: 'smoke-pop', group: 'Guns and rockets', channel: 'battle', like: 'A smoke grenade or shell: a small pop, then a long hiss that fades.', heard: 'near', seconds: '4 to 6', variants: 2, first: 2, level: 0.35, temp: { of: 'whoosh', from: 2600, to: 1500, length: 3 } });
add({ name: 'flare', group: 'Guns and rockets', channel: 'battle', like: 'A flare: pop high in the air, then faint fizzing.', heard: 'far', seconds: '4', variants: 2, first: 3, level: 0.35, temp: { of: 'whoosh', from: 4200, to: 3000, length: 3 } });

function bang(name: string, near: string, far: string, first: 1 | 2 | 3, level: number, temp: Extract<Recipe, { of: 'boom' }>, seconds: string): void {
  add({ name: `${name}-near`, group: 'Explosions', channel: 'battle', like: near, heard: 'near', seconds, variants: 4, first, level, drift: 0.05, temp });
  add({ name: `${name}-far`, group: 'Explosions', channel: 'battle', like: far, heard: 'far', seconds, variants: 3, first: later(first), level: level * 0.8, drift: 0.05, temp: { ...temp, crack: 0, debris: 0, length: temp.length * 1.5, low: temp.low * 0.8 } });
}
bang('blast-grenade', 'Hand grenade in a field. A short hard thud, splinters singing, clods falling.', 'A grenade beyond the next hedge. A flat thud.', 1, 0.75, { of: 'boom', low: 90, length: 0.7, debris: 0.5, crack: 0.8 }, '1 to 2');
bang('blast-mortar', 'Mortar bomb landing. A sudden hard crash with fragments, no warning. Earth and stones rain down.', 'A mortar bomb 300 m away. A dull crump.', 1, 0.85, { of: 'boom', low: 70, length: 1, debris: 0.8, crack: 0.9 }, '1.5 to 3');
bang('blast-shell', 'Shell of 75 to 105 mm. A heavy crash that shakes the ground, long rain of earth.', 'An artillery shell half a kilometre away. A deep crump and a rolling echo.', 1, 1, { of: 'boom', low: 52, length: 1.6, debris: 1, crack: 1 }, '2 to 4');
bang('blast-heavy', 'Shell of 155 mm or a bomb. First a hard, tearing crash, as if the air itself broke, then a long, deep, terrible rumble. Not the rumble alone.', 'Heavy shells beyond the horizon. Felt more than heard.', 2, 1, { of: 'boom', low: 38, length: 2.6, debris: 1, crack: 1 }, '3 to 5');
bang('blast-charge', 'Explosives set against a wall or hedge bank. A thick thump, then falling stones and earth.', 'A demolition charge far away.', 2, 1, { of: 'boom', low: 45, length: 1.8, debris: 1, crack: 0.6 }, '2 to 4');
add({ name: 'debris', group: 'Explosions', channel: 'battle', like: 'Earth, gravel and twigs falling back down after an explosion.', heard: 'near', seconds: '1.5 to 3', variants: 3, first: 2, level: 0.35, temp: { of: 'steps', rate: 26, soft: 0.6 } });
add({ name: 'collapse', group: 'Explosions', channel: 'battle', like: 'Part of a stone house falling in: a crack, sliding rubble, roof slates, dust settling.', heard: 'anywhere', seconds: '3 to 5', variants: 2, first: 2, level: 0.8, temp: { of: 'boom', low: 60, length: 2.4, debris: 1, crack: 0.2 } });

add({ name: 'incoming', group: 'Passing and hitting', channel: 'battle', like: 'An artillery shell coming down near you. A rushing, falling whistle that gets louder and then stops, just before the explosion.', heard: 'anywhere', seconds: '1.2 to 2', variants: 3, first: 1, level: 0.6, temp: { of: 'whoosh', from: 1900, to: 700, length: 1.3, tone: 0.4 } });
add({ name: 'mortar-incoming', group: 'Passing and hitting', channel: 'battle', like: 'A mortar bomb in the last half second: a short fluttering whisper.', heard: 'near', seconds: '0.5', variants: 3, first: 2, level: 0.35, temp: { of: 'whoosh', from: 2400, to: 1500, length: 0.45 } });
add({ name: 'aircraft', group: 'Guns and rockets', channel: 'battle', like: 'A fighter-bomber comes in low. Far away at first, then an engine that swells to a roar, tears over your head after about six of the ten seconds, drops in pitch and is gone. No bombs and no guns in it.', heard: 'anywhere', seconds: '9 to 11', variants: 2, first: 2, level: 0.8, drift: 0.04, temp: { of: 'aircraft', freq: 118, seconds: 10 } });
add({ name: 'overhead', group: 'Passing and hitting', channel: 'battle', like: 'Shells passing high above on their way to somebody else. Like a slow train or torn silk.', heard: 'anywhere', seconds: '3 to 5', variants: 3, first: 2, level: 0.4, temp: { of: 'whoosh', from: 500, to: 260, length: 3.4 } });
add({ name: 'crack', group: 'Passing and hitting', channel: 'battle', like: 'A bullet passing close: a sharp dry snap in the air, like a whip. No whistle.', heard: 'near', seconds: '0.15', variants: 6, first: 1, level: 0.42, drift: 0.12, temp: { of: 'tick', freq: 3800, length: 0.025, noise: 1 } });
add({ name: 'whiz', group: 'Passing and hitting', channel: 'battle', like: 'A slower or tumbling bullet passing: a short buzz or zip.', heard: 'near', seconds: '0.4', variants: 5, first: 1, level: 0.25, drift: 0.15, temp: { of: 'whoosh', from: 4200, to: 1800, length: 0.22, tone: 0.3 } });
add({ name: 'ricochet', group: 'Passing and hitting', channel: 'battle', like: 'A bullet glancing off stone and singing away. Not the cowboy film sound: short and ugly.', heard: 'near', seconds: '0.7', variants: 4, first: 2, level: 0.22, drift: 0.15, temp: { of: 'whoosh', from: 3000, to: 1400, length: 0.5, tone: 0.8 } });
add({ name: 'hit-earth', group: 'Passing and hitting', channel: 'battle', like: 'A bullet hitting earth or a hedge bank. A dead slap.', heard: 'near', seconds: '0.3', variants: 5, first: 1, level: 0.48, drift: 0.12, temp: { of: 'tick', freq: 260, length: 0.05, noise: 1 } });
add({ name: 'hit-stone', group: 'Passing and hitting', channel: 'battle', like: 'A bullet hitting a stone wall. A crack and a spray of chips.', heard: 'near', seconds: '0.4', variants: 4, first: 2, level: 0.34, drift: 0.12, temp: { of: 'tick', freq: 1700, length: 0.05, noise: 1 } });
add({ name: 'hit-leaves', group: 'Passing and hitting', channel: 'battle', like: 'Bullets tearing through leaves and twigs.', heard: 'near', seconds: '0.4', variants: 4, first: 2, level: 0.24, drift: 0.12, temp: { of: 'tick', freq: 3000, length: 0.09, noise: 1 } });
add({ name: 'hit-armour', group: 'Passing and hitting', channel: 'battle', like: 'Rifle bullets on a tank. Dull rings, like hail on an iron stove.', heard: 'near', seconds: '0.4', variants: 4, first: 3, level: 0.3, temp: { of: 'metal', freq: 1300, length: 0.2 } });
add({ name: 'armour-bounce', group: 'Passing and hitting', channel: 'battle', like: 'A shell bouncing off armour. A huge ringing clang, and the shell howling away.', heard: 'anywhere', seconds: '1.5', variants: 3, first: 2, level: 0.5, temp: { of: 'metal', freq: 420, length: 1.1 } });
add({ name: 'armour-hit', group: 'Passing and hitting', channel: 'battle', like: 'A shell going through armour. A flat, hard slam with a dull explosion inside.', heard: 'anywhere', seconds: '1.5', variants: 3, first: 2, level: 0.7, temp: { of: 'metal', freq: 210, length: 0.8 } });
add({ name: 'hedge-break', group: 'Vehicles', channel: 'battle', like: 'A tank pushes through a hedge bank. Branches crack, roots tear, a small tree goes over, earth slides after it.', heard: 'anywhere', seconds: '2 to 3', variants: 3, first: 2, level: 0.36, temp: { of: 'steps', rate: 30, soft: 0.35 } });
add({ name: 'track-break', group: 'Passing and hitting', channel: 'battle', like: 'A tank track breaking and running off its wheels. Grinding and clattering steel.', heard: 'near', seconds: '2', variants: 2, first: 3, level: 0.42, temp: { of: 'metal', freq: 640, length: 0.9 } });

add({ name: 'engine-us', group: 'Vehicles', channel: 'battle', like: 'Sherman tank engine under load. A deep, even aircraft-engine roar with track squeal underneath.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 2, level: 0.6, temp: { of: 'motor', freq: 52, rough: 0.5 } });
add({ name: 'engine-us-idle', group: 'Vehicles', channel: 'battle', like: 'The same engine idling. Uneven and slow.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 2, level: 0.35, temp: { of: 'motor', freq: 26, rough: 0.6 } });
add({ name: 'engine-de', group: 'Vehicles', channel: 'battle', like: 'German tank engine under load. Higher and smoother than the American one, with a growl and squeaking tracks.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 2, level: 0.6, temp: { of: 'motor', freq: 68, rough: 0.35 } });
add({ name: 'engine-de-idle', group: 'Vehicles', channel: 'battle', like: 'The same engine idling.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 2, level: 0.35, temp: { of: 'motor', freq: 34, rough: 0.4 } });
add({ name: 'engine-su', group: 'Second campaign: Red Army weapons', channel: 'battle', like: 'T-34 under load. A hard, clattering diesel, and tracks that rattle and shriek. Heard long before it is seen.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 3, level: 0.66, temp: { of: 'motor', freq: 60, rough: 0.8 } });
add({ name: 'engine-su-idle', group: 'Second campaign: Red Army weapons', channel: 'battle', like: 'The same diesel idling. Uneven knocking.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 3, level: 0.38, temp: { of: 'motor', freq: 30, rough: 0.85 } });
add({ name: 'engine-light', group: 'Vehicles', channel: 'battle', like: 'Half-track or light tank driving. Lighter engine, rattling body.', heard: 'anywhere', seconds: '6 or more', loop: true, variants: 1, first: 3, level: 0.5, temp: { of: 'motor', freq: 82, rough: 0.5 } });
add({ name: 'burning', group: 'Vehicles', channel: 'battle', like: 'A burning vehicle or house. Crackling, a low roar, now and then a snap.', heard: 'near', seconds: '10 or more', loop: true, variants: 1, first: 2, level: 0.4, temp: { of: 'fire' } });

add({ name: 'steps-run', group: 'Men moving', channel: 'battle', like: 'Several men running over grass with full gear. Boots, canvas, a canteen. Only heard close.', heard: 'near', seconds: '4 or more', loop: true, variants: 1, first: 2, level: 0.16, temp: { of: 'steps', rate: 9, soft: 0.8 } });
add({ name: 'steps-walk', group: 'Men moving', channel: 'battle', like: 'Several men walking carefully through grass.', heard: 'near', seconds: '4 or more', loop: true, variants: 1, first: 3, level: 0.09, temp: { of: 'steps', rate: 5, soft: 0.95 } });
add({ name: 'steps-snow', group: 'Men moving', channel: 'battle', like: 'Several men walking through frozen snow. Every step breaks the crust. On a quiet night this gives them away.', heard: 'near', seconds: '4 or more', loop: true, variants: 1, first: 3, level: 0.15, temp: { of: 'steps', rate: 4, soft: 0.15 } });
add({ name: 'steps-reeds', group: 'Men moving', channel: 'battle', like: 'Several men pushing through dry reeds taller than they are. Stalks scrape on canvas and snap, one after the other. There is no way to do it quietly.', heard: 'near', seconds: '4 or more', loop: true, variants: 1, first: 3, level: 0.2, temp: { of: 'steps', rate: 13, soft: 0.1 } });
add({ name: 'steps-water', group: 'Men moving', channel: 'battle', like: 'Several men wading through a ford, up to the knees. Slow, heavy, and far too loud.', heard: 'near', seconds: '4 or more', loop: true, variants: 1, first: 3, level: 0.2, temp: { of: 'steps', rate: 3, soft: 0.55 } });
add({ name: 'crawl', group: 'Men moving', channel: 'battle', like: 'Men crawling. Cloth dragged through grass, slow breathing.', heard: 'near', seconds: '4 or more', loop: true, variants: 1, first: 3, level: 0.08, temp: { of: 'steps', rate: 2.4, soft: 1 } });
add({ name: 'noise-men', group: 'Men moving', channel: 'battle', like: 'Somebody close by who does not want to be heard. One single small noise: a twig, cloth against leaves, a mess tin that knocks once, a word cut short. Nobody sees him. This is the sound that makes a whole company hold its breath.', heard: 'near', seconds: '0.4 to 1.2', variants: 6, first: 1, level: 0.34, drift: 0.08, temp: { of: 'steps', rate: 5, soft: 0.75 } });
add({ name: 'digging', group: 'Men moving', channel: 'battle', like: 'Small shovels in hard earth, stones scraping.', heard: 'near', seconds: '6 or more', loop: true, variants: 1, first: 3, level: 0.12, temp: { of: 'steps', rate: 1.6, soft: 0.3 } });

/** What men shout, with the words. American in English, German in German, Soviet in Russian. */
/** Two to four words each. A sound generator stumbles over longer ones, and in the noise nobody understands them either. */
export const VOICE_LINES: Record<string, { when: string; us: string[]; de: string[]; su: string[] }> = {
  yes: { when: 'They got an order and accept it. Short and flat.', us: ['Yes, sir!', 'On it.', 'Moving!'], de: ['Jawohl!', 'Verstanden!', 'Los!'], su: ['Есть!', 'Понял!', 'Пошли!'] },
  no: { when: 'They refuse. Tense, not disrespectful.', us: ["We can't do it!", 'Not without smoke!', 'No way across!'], de: ['Unmöglich!', 'Nicht ohne Nebel!', 'Das geht nicht!'], su: ['Не пройдём!', 'Без дыма никак!', 'Там верная смерть!'] },
  contact: { when: 'They see the enemy.', us: ['Contact!', 'I see them!', 'Over there!'], de: ['Feind voraus!', 'Da drüben!', 'Amis!'], su: ['Немцы!', 'Вон они!', 'Противник впереди!'] },
  mg: { when: 'A machine gun opens fire at them.', us: ['Machine gun!', 'MG! Get down!'], de: ['MG-Feuer!', 'Deckung! MG!'], su: ['Пулемёт!', 'Пулемёт! Ложись!'] },
  tank: { when: 'They see a tank.', us: ['Tank!', 'Tank! Take cover!'], de: ['Panzer!', 'Panzer von vorn!'], su: ['Танк!', 'Танки на дороге!'] },
  pinned: { when: 'Pinned down. Shouted over fire.', us: ["We're pinned!", "We can't move!", 'Heads down!'], de: ['Wir liegen fest!', 'Feuerschutz!', 'Köpfe runter!'], su: ['Прижали нас!', 'Головы не поднять!', 'Прикройте огнём!'] },
  cover: { when: 'The leader wants fire.', us: ['Covering fire!', 'Pour it on!', 'Keep firing!'], de: ['Feuerschutz geben!', 'Feuer frei!', 'Weiterfeuern!'], su: ['Прикрывай!', 'Огонь!', 'Не прекращать огонь!'] },
  hit: { when: 'A friend is hit.', us: ["He's hit!", 'Man down!', 'Medic!'], de: ['Er ist getroffen!', 'Sanitäter!', 'Mann verwundet!'], su: ['Ранен!', 'Санитар!', 'Его задело!'] },
  pain: { when: 'A man is hit. No words. Short. Never comic, never long.', us: ['(a short cry)', '(a grunt, then breath)', '(a stifled groan)'], de: ['(a short cry)', '(a grunt, then breath)', '(a stifled groan)'], su: ['(a short cry)', '(a grunt, then breath)', '(a stifled groan)'] },
  ammo: { when: 'Nearly out of ammunition.', us: ["I'm low!", 'Need ammo here!'], de: ['Munition!', 'Kaum noch Munition!'], su: ['Патроны!', 'Патроны кончаются!'] },
  grenade: { when: 'A grenade is thrown.', us: ['Grenade!', 'Fire in the hole!'], de: ['Handgranate!', 'Achtung, Handgranate!'], su: ['Граната!', 'Гранатой его!'] },
  assault: { when: 'They go in. Angry and afraid at once.', us: ['Go, go, go!', 'Come on!'], de: ['Auf! Vorwärts!', 'Drauf!'], su: ['Вперёд!', 'Ура!'] },
  back: { when: 'They leave.', us: ['Fall back!', 'Get out of here!'], de: ['Zurück!', 'Absetzen!'], su: ['Отходим!', 'Назад!'] },
  panic: { when: 'Nerve is gone.', us: ["I can't, I can't!", 'Get me out!'], de: ['Ich kann nicht mehr!', 'Weg hier!'], su: ['Не могу больше!', 'Уходим отсюда!'] },
  surrender: { when: 'They give up.', us: ["Don't shoot!", 'We give up!'], de: ['Nicht schießen!', 'Kamerad!'], su: ['Не стреляйте!', 'Сдаюсь!'] },
  halt: { when: 'A sentry at night has heard something. Loud, sharp, afraid to be right.', us: ['Halt! Who goes there?', 'Halt! Password!'], de: ['Halt! Wer da?', 'Halt! Parole!'], su: ['Стой! Кто идёт?', 'Стой! Пароль!'] },
  alarm: { when: 'He wakes the others.', us: ["Everybody up! They're here!", 'On your feet!'], de: ['Alarm! Alles raus!', 'Aufstehen! Sie sind da!'], su: ['Тревога! Подъём!', 'Вставай! Немцы!'] },
  ownfire: { when: 'Their own side shoots at them, or past their ears.', us: ["Cease fire! That's us!", 'Those are ours!'], de: ['Feuer einstellen!', 'Das sind unsere!'], su: ['Не стреляй! Свои!', 'Это наши бьют!'] },
  mines: { when: 'Somebody has found one, or trodden on one. Everybody stands still.', us: ['Mines! Nobody move!', 'Hold it! Mines!'], de: ['Minen! Stehen bleiben!', 'Halt! Minen!'], su: ['Мины! Стоять!', 'Осторожно, мины!'] },
  burning: { when: 'The house or the field around them burns.', us: ['Fire! Get out!', 'Out, out, out!'], de: ['Es brennt! Raus hier!', 'Alles raus!'], su: ['Горим! Выходи!', 'Огонь! Все наружу!'] },
  steady: { when: 'A leader brings a frightened man back. Firm and close, not a parade ground.', us: ['Stay with me!', "You're all right."], de: ['Ruhig, Junge!', 'Bleib bei mir!'], su: ['Держись!', 'Спокойно, я рядом.'] },
  flank: { when: 'The enemy is no longer in front of them but beside them. Urgent, and with a direction in it.', us: ["They're going around us!", 'Watch the flank!'], de: ['Die umgehen uns!', 'Achtung, Flanke!'], su: ['Обходят!', 'Обходят нас сбоку!'] },
  hatches: { when: 'Inside a tank: bullets strike the armour, and the commander pulls his head in. Close and hollow, with the engine around it.', us: ['Button up!', 'Hatches! Hatches!'], de: ['Luken dicht!', 'Köpfe rein!'], su: ['Закрыть люки!', 'Люк закрой!'] },
  lead: { when: 'The officer is gone, and a sergeant takes the platoon. Loud enough for thirty men, and calm enough to be believed.', us: ['I have the platoon!', 'On me! On me!'], de: ['Auf mein Kommando!', 'Ich übernehme den Zug!'], su: ['Слушай мою команду!', 'Взвод, слушай меня!'] },
  won: { when: 'The enemy runs. Relief, not triumph.', us: ["They're pulling out!", 'We got it.'], de: ['Sie gehen zurück!', 'Geschafft.'], su: ['Отходят!', 'Взяли.'] },
};
for (const [id, v] of Object.entries(VOICE_LINES)) {
  for (const n of ['us', 'de', 'su'] as const) {
    const first = n === 'su' ? 3 : ['yes', 'contact', 'pinned', 'hit', 'pain'].includes(id) ? 1 : ['mg', 'tank', 'no', 'back', 'cover', 'halt', 'alarm'].includes(id) ? 2 : 3;
    add({ name: `voice-${n}-${id}`, group: n === 'su' ? 'Second campaign: Red Army voices' : 'Voices', channel: 'voices', like: `${v.when} ${v[n].map((t) => (t.startsWith('(') ? t : `"${t}"`)).join(' / ')}`, heard: 'near', seconds: '0.5 to 1.5', variants: v[n].length, first, level: id === 'pain' ? 0.36 : 0.4, drift: 0.05,
      temp: { of: 'voice', pitch: { us: 128, de: 112, su: 120 }[n], syllables: id === 'pain' ? 1 : 3, urgency: ['yes', 'won', 'no', 'steady'].includes(id) ? 0.4 : 1 } });
  }
}

add({ name: 'amb-day', group: 'The place itself', channel: 'ambient', like: 'Normandy fields in July, morning. Larks high up, a blackbird, insects in the grass. Stops when the shooting starts.', heard: 'anywhere', seconds: '60 or more', loop: true, variants: 1, first: 1, level: 0.17, temp: { of: 'birds', rate: 1.5, low: 2600, high: 5200 } });
add({ name: 'amb-dawn', group: 'The place itself', channel: 'ambient', like: 'First light. A few birds waking, far apart, damp and still.', heard: 'anywhere', seconds: '60 or more', loop: true, variants: 1, first: 2, level: 0.16, temp: { of: 'birds', rate: 0.7, low: 2200, high: 4200 } });
add({ name: 'amb-night', group: 'The place itself', channel: 'ambient', like: 'Summer night in the country. Crickets, an owl far away, nothing else.', heard: 'anywhere', seconds: '60 or more', loop: true, variants: 1, first: 2, level: 0.14, temp: { of: 'crickets' } });
add({ name: 'amb-wind', group: 'The place itself', channel: 'ambient', like: 'Light wind in hedges and high grass. Always there, very quiet. This is what silence sounds like.', heard: 'anywhere', seconds: '60 or more', loop: true, variants: 1, first: 1, level: 0.18, temp: { of: 'wind', freq: 520, gust: 0.5 } });
add({ name: 'amb-wind-hard', group: 'The place itself', channel: 'ambient', like: 'Strong wind over open ground. For the bare ridge, and for winter.', heard: 'anywhere', seconds: '60 or more', loop: true, variants: 1, first: 3, level: 0.4, temp: { of: 'wind', freq: 340, gust: 0.9 } });
add({ name: 'amb-rain', group: 'The place itself', channel: 'ambient', like: 'Steady rain on leaves and helmets.', heard: 'anywhere', seconds: '60 or more', loop: true, variants: 1, first: 2, level: 0.4, temp: { of: 'rain' } });
add({ name: 'amb-front', group: 'The place itself', channel: 'ambient', like: 'The war beyond the hills: guns so far away that they are only a slow, uneven rumble.', heard: 'far', seconds: '60 or more', loop: true, variants: 1, first: 2, level: 0.26, temp: { of: 'wind', freq: 70, gust: 1 } });
add({ name: 'amb-river', group: 'The place itself', channel: 'ambient', like: 'A cold river in flood, fifteen metres wide, no waterfall and no rapids: a broad, calm rushing with small gurgles at the bank. The game places it where the water is, so record it close.', heard: 'near', seconds: '30 or more', loop: true, variants: 1, first: 2, level: 0.3, temp: { of: 'wind', freq: 1100, gust: 0.12 } });
add({ name: 'once-crow', group: 'The place itself', channel: 'ambient', like: 'Crows over a snowy field. Two or three hoarse calls, far apart, and nothing after them.', heard: 'far', seconds: '3', variants: 3, first: 3, level: 0.16, drift: 0.05, temp: { of: 'voice', pitch: 390, syllables: 2, urgency: 1 } });
add({ name: 'once-owl', group: 'The place itself', channel: 'ambient', like: 'An owl, once, from a wood that nobody can see.', heard: 'far', seconds: '3', variants: 1, first: 3, level: 0.12, temp: { of: 'voice', pitch: 400, syllables: 1, urgency: 0.05 } });
add({ name: 'once-cow', group: 'The place itself', channel: 'ambient', like: 'A cow somewhere, calling because nobody has milked her.', heard: 'far', seconds: '2', variants: 2, first: 3, level: 0.16, temp: { of: 'voice', pitch: 85, syllables: 1, urgency: 0.1 } });
add({ name: 'groan', group: 'Voices', channel: 'voices', like: 'A badly wounded man lies in the grass and nobody has come yet. One long, low breath with a voice in it, through closed teeth. No word, no scream, never comic. Heard between two shots, when it is quiet.', heard: 'near', seconds: '1.5', variants: 4, first: 2, level: 0.12, drift: 0.06, temp: { of: 'groan', pitch: 104, seconds: 1.5 } });
add({ name: 'whisper', group: 'The place itself', channel: 'battle', like: 'Two men whispering on the other side of a thick hedge, a few steps away. Only breath and consonants, no word can be understood, in no language. A pause in the middle, as if they listened themselves.', heard: 'near', seconds: '3', variants: 3, first: 2, level: 0.075, temp: { of: 'whisper', seconds: 3 } });
add({ name: 'once-dog', group: 'The place itself', channel: 'ambient', like: 'A farm dog barking two or three times, far off.', heard: 'far', seconds: '2', variants: 2, first: 3, level: 0.14, temp: { of: 'voice', pitch: 320, syllables: 3, urgency: 1 } });
add({ name: 'once-bell', group: 'The place itself', channel: 'ambient', like: 'One stroke of a village church bell, far away.', heard: 'far', seconds: '4', variants: 1, first: 3, level: 0.16, temp: { of: 'metal', freq: 330, length: 3 } });

add({ name: 'ui-click', group: 'Interface', channel: 'ui', like: 'A pencil tapped on a map board. Tiny and dry.', heard: 'anywhere', seconds: '0.05', variants: 3, first: 1, level: 0.5, drift: 0.06, temp: { of: 'tick', freq: 1900, length: 0.018, noise: 0.5 } });
add({ name: 'ui-confirm', group: 'Interface', channel: 'ui', like: 'A quick pencil stroke on paper. An order has been written down.', heard: 'anywhere', seconds: '0.2', variants: 3, first: 1, level: 0.35, drift: 0.06, temp: { of: 'paper', length: 0.14 } });
add({ name: 'ui-refuse', group: 'Interface', channel: 'ui', like: 'Two dull knocks on wood. Not possible.', heard: 'anywhere', seconds: '0.25', variants: 2, first: 1, level: 0.35, temp: { of: 'tick', freq: 210, length: 0.07, noise: 0.2 } });
add({ name: 'ui-page', group: 'Interface', channel: 'ui', like: 'A stiff sheet of paper turned over.', heard: 'anywhere', seconds: '0.5', variants: 3, first: 1, level: 0.35, temp: { of: 'paper', length: 0.42 } });
add({ name: 'ui-stamp', group: 'Interface', channel: 'ui', like: 'A rubber stamp set down on a document.', heard: 'anywhere', seconds: '0.3', variants: 1, first: 3, level: 0.4, temp: { of: 'tick', freq: 130, length: 0.09, noise: 0.5 } });

const kit = (name: string, like: string, seconds: string, variants: number, level: number, temp: Recipe): void => add({ name: `kit-${name}`, group: 'Your men, before the battle', channel: 'ui', like, heard: 'near', seconds, variants, first: 2, level, drift: 0.05, temp });
kit('rifle', 'A rifle taken up: a hand on wood, the sling, a small click of metal.', '0.4', 3, 0.3, { of: 'metal', freq: 1250, length: 0.1 });
kit('gun', 'A machine gun set down on its legs with the belt hanging. Heavier than a rifle, loose links.', '0.6', 2, 0.36, { of: 'metal', freq: 640, length: 0.2 });
kit('tube', 'A steel tube or a base plate set on hard ground. Hollow and heavy.', '0.6', 2, 0.36, { of: 'metal', freq: 290, length: 0.32 });
kit('small', 'A pistol or a grenade weighed in the hand. Short.', '0.2', 2, 0.24, { of: 'metal', freq: 2100, length: 0.06 });
kit('hatch', 'A steel hatch on a tank closed by hand. Thick metal, no ring.', '0.5', 2, 0.42, { of: 'metal', freq: 150, length: 0.26 });
kit('fall-in', 'Four or five men with full kit take their places on a gravel road, then stand still.', '1.5', 3, 0.34, { of: 'steps', rate: 7, soft: 0.45 });
kit('leave', 'The same men walk off, out of hearing.', '1.5', 2, 0.24, { of: 'steps', rate: 4, soft: 0.8 });

/**
 * What a battle sounds of, in the order in which a recording is worth most. Counted on 27 December in sixty minutes of battle on Hill 192, at
 * Cavigny and Villiers: how often each one is asked for, and how loud it is then. Voices stand higher than they were counted, because one listens to them.
 * The far shots and explosions are missing here: the game makes them from the near ones (far.ts).
 */
export const FIRST: readonly string[] = [
  'mg42-near', 'm1-near', 'browning-near', 'bar-near', 'steps-run', 'crack', 'amb-wind', 'steps-walk', 'kar98k-near', 'carbine-near', 'blast-mortar-near', 'voice-us-pain', 'voice-de-pain', 'amb-front',
  'engine-us-idle', 'engine-us', 'voice-us-contact', 'voice-us-hit', 'voice-de-hit', 'mp40-near', 'thompson-near', 'hit-earth', 'whiz', 'blast-grenade-near', 'mortar-launch-near', 'incoming', 'mortar-incoming',
  'voice-de-contact', 'voice-us-pinned', 'voice-de-pinned', 'voice-us-yes', 'voice-de-yes', 'amb-day', 'digging', 'crawl', 'debris', 'blast-shell-near', 'blast-heavy-near', 'gun-us-near', 'noise-men', 'burning', 'reload',
];
for (const d of list) { if (FIRST.includes(d.name)) d.first = 1; else if (d.first === 1) d.first = 2; }
export const SOUNDS: readonly SoundDef[] = list;
/** What to make next, the most useful first. Without the voices: the player has decided on 27 December that they wait, because the generator speaks unclearly, above all in German. */
export const toMake = (): SoundDef[] => FIRST.map((n) => SOUNDS.find((s) => s.name === n)!).filter((s) => s.channel !== 'voices');
/** How many temporary variants are made. More would only cost time. */
export const variantsOf = (d: SoundDef): number => (d.loop ? 1 : Math.min(3, d.variants));

/** Which sound a weapon has, how fast it really fires, and how many shots belong to one event of the battle. */
export const WEAPON_SOUND: Record<string, { sound: string; perSecond?: number; burst?: number }> = {
  m1: { sound: 'm1' }, m1903a4: { sound: 'kar98k' }, m1Carbine: { sound: 'carbine' }, thompson: { sound: 'thompson', perSecond: 11.5, burst: 4 }, bar: { sound: 'bar', perSecond: 8, burst: 3 },
  m1919a4: { sound: 'browning', perSecond: 7.5, burst: 6 }, m1917a1: { sound: 'browning', perSecond: 8, burst: 8 }, m1919tank: { sound: 'browning', perSecond: 7.5, burst: 8 }, m2hb: { sound: 'fifty', perSecond: 8, burst: 5 },
  colt45: { sound: 'pistol' }, p38: { sound: 'pistol' }, kar98k: { sound: 'kar98k' }, k98sniper: { sound: 'kar98k' }, g43: { sound: 'm1' }, mp40: { sound: 'mp40', perSecond: 8.5, burst: 4 },
  fg42: { sound: 'bar', perSecond: 13, burst: 3 }, mg42: { sound: 'mg42', perSecond: 20, burst: 7 }, mg42heavy: { sound: 'mg42', perSecond: 20, burst: 9 }, mg34tank: { sound: 'mg34', perSecond: 14, burst: 7 },
  mk2: { sound: 'grenade-throw' }, stielhandgranate: { sound: 'grenade-throw' }, m15wp: { sound: 'grenade-throw' }, m8smoke: { sound: 'grenade-throw' }, nebelhandgranate: { sound: 'grenade-throw' },
  satchel: { sound: 'grenade-throw' }, geballte: { sound: 'grenade-throw' }, m9a1: { sound: 'rifle-grenade' }, gewehrgranate: { sound: 'rifle-grenade' },
  mosin: { sound: 'mosin' }, mosinPu: { sound: 'mosin' }, svt40: { sound: 'mosin' }, ppsh: { sound: 'ppsh', perSecond: 15, burst: 5 }, dp27: { sound: 'dp', perSecond: 9.5, burst: 5 }, dtTank: { sound: 'dp', perSecond: 10, burst: 6 },
  sg43: { sound: 'sg43', perSecond: 10.5, burst: 9 }, tt33: { sound: 'pistol' }, ptrd: { sound: 'ptrd' }, f1: { sound: 'grenade-throw' }, rdg1: { sound: 'grenade-throw' }, rpg43: { sound: 'grenade-throw' }, charge: { sound: 'grenade-throw' },
  rm41: { sound: 'mortar-launch' }, bm82: { sound: 'mortar-launch' }, m42: { sound: 'gun-light' }, zis3: { sound: 'gun-su' }, zis3su: { sound: 'gun-su' }, f34: { sound: 'gun-su' }, kwk36: { sound: 'gun-88' },
  bazooka: { sound: 'rocket' }, panzerfaust: { sound: 'rocket' }, panzerschreck: { sound: 'rocket' }, m2mortar: { sound: 'mortar-launch' }, m1mortar: { sound: 'mortar-launch' }, grw34: { sound: 'mortar-launch' },
  m1at57: { sound: 'gun-us' }, m3_75: { sound: 'gun-us' }, m7_76: { sound: 'gun-us' }, m6_37: { sound: 'gun-light' }, pak40: { sound: 'gun-de' }, kwk40: { sound: 'gun-de' }, kwk42: { sound: 'gun-de' },
};

/** Which sound the name of a file speaks of: "M1_near 03.wav" is `m1-near`. The longest name wins. */
export function belongs(file: string): SoundDef | undefined {
  const plain = file.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-');
  return SOUNDS.filter((s) => plain === s.name || plain.startsWith(`${s.name}-`)).sort((a, b) => b.name.length - a.name.length)[0];
}
