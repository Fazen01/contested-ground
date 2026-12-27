import type { Side } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { Man, State, Team } from './state.ts';
import { SIDES, able, fit } from './state.ts';

/**
 * Between two fights, when nobody shoots for a while, one of the men says or does something small. It decides nothing. It is there because these are people, and every line is about something that is
 * true: who fell, who is new, who comes from where, whose hands shake. Never more than one in a minute or two, never the same twice in a battle, and nobody is the hero of it twice.
 */

/** What it is about, and several ways to say it. */
type Line = [weight: number, about: string, texts: string[], who: Man];

const east = (t: Team): boolean => t.tpl.nation === 'su';
const roundsOf = (m: Man): boolean => m.weapon.kind === 'rifle' || m.weapon.kind === 'semiRifle';

/** Every ten seconds. */
export function quietWords(b: State): void {
  if (b.result) return;
  for (const side of SIDES) {
    if (b.tick < b.nextWords[side] || b.withdrawing[side]) continue;
    const found: { t: Team; line: Line }[] = [];
    for (const t of b.teams) {
      if (t.side !== side || !atRest(b, t)) continue;
      for (const line of t.dozes ? onWatch(b, t) : [...before(b, t), ...after(b, t)]) if (!b.told.has(`${side} ${line[1]}`) && !b.told.has(line[3].rec.id)) found.push({ t, line });
    }
    if (!found.length) continue;
    // First what it is about, then who. Otherwise the forty riflemen who count their clips are heard forty times as often as the one man with something to tell.
    const about = new Map<string, number>();
    for (const f of found) about.set(f.line[1], Math.max(about.get(f.line[1]) ?? 0, f.line[0]));
    let at = b.rngTalk.next() * [...about.values()].reduce((n, w) => n + w, 0);
    const what = [...about].find(([, w]) => (at -= w) <= 0)?.[0] ?? found[0]!.line[1];
    const of = found.filter((f) => f.line[1] === what);
    const one = of[b.rngTalk.int(0, of.length - 1)]!;
    b.told.add(`${side} ${one.line[1]}`);
    b.told.add(one.line[3].rec.id);
    // The long hours of the night are quieter still.
    b.nextWords[side] = b.tick + Math.round(b.rngTalk.int(700, 1600) * (one.t.dozes ? 2 : 1));
    b.tell({ type: 'shout', at: { x: one.line[3].x, y: one.line[3].y }, team: one.t.id, side, text: one.line[2][b.rngTalk.int(0, one.line[2].length - 1)]!, importance: 1, quiet: true }, side);
  }
}

function atRest(b: State, t: Team): boolean {
  if (t.gone || t.vehicle || t.riding || t.broken || t.holdFire || t.phase !== 'rest') return false;
  if (b.tick - t.lastFire < 400 || b.tick - t.lastFired < 400 || b.tick - t.phaseSince < 100) return false;
  return !b.known[t.side].some((k) => (k.level === 'seen' || k.level === 'identified') && dist(k, t.centre) < 120);
}

const calm = (t: Team): Man[] => t.men.filter((m) => able(m) && !m.way.length && !m.rests && !m.helps && !m.guards && m.pinned < 0.1);
const near = (a: Man, c: Man, d: number): boolean => Math.hypot(a.x - c.x, a.y - c.y) < d;

/** Two are awake, the others sleep, and nothing has happened for hours. */
function onWatch(b: State, t: Team): Line[] {
  if (b.tick < 150 || t.wakeAt) return [];
  const out: Line[] = [];
  const men = calm(t);
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    say(1.4, 'awake', `${n} pinches his own arm to stay awake`, `${n} listens with his mouth open. One hears better like that`, `${n} counts to a thousand, and then back`);
    const o = men.find((x) => x !== m && near(x, m, 25));
    if (o) say(1.6, 'watch', `${n} and ${o.rec.name} have the watch. They have not said a word for an hour`, `${n} looks to the left, ${o.rec.name} to the right. After a while they change`);
    const sleeper = t.men.find((x) => x.rests && near(x, m, 12));
    if (sleeper) say(2, 'sleeper', `${sleeper.rec.name} talks in his sleep. ${n} lays a hand on his shoulder until he stops`, `${n} pulls the blanket back over ${sleeper.rec.name}`, `${n} turns ${sleeper.rec.name} on his side, because he snores`);
    if (sleeper && sleeper.rec.traits.nerve < 0.45) say(1.4, 'pretends', `${sleeper.rec.name} lies there with his eyes shut and does not sleep. ${n} knows it`);
  }
  out.push(...around(b, t, men).filter((l) => ['night', 'frost', 'fog', 'rain', 'scar', 'room', 'barn', 'dug'].includes(l[1])));
  return out;
}

/** What is true for the whole of this place and hour, and who notices it. */
function around(b: State, t: Team, men: Man[]): Line[] {
  const out: Line[] = [];
  const hour = (b.setup.startHour + b.tick / 36000) % 24;
  const summer = b.map.season === 'summer';
  const cold = b.map.season === 'winter' || b.map.season === 'thaw';
  const dark = b.light < 0.3;
  const clear = b.setup.weather === 'clear';
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    const ground = b.world.surfaceAt(m.x, m.y);
    const house = m.house >= 0 ? b.world.houses[m.house]!.src.kind : null;
    if (house === 'farmhouse' || house === 'house' || house === 'manor' || house === 'shop') {
      say(1.6, 'room', `A clock still ticks in the next room. ${n} listens to it`, `There is soup on the table, cold for days. ${n} does not touch it`, `${n} has found a child's shoe under the table. He puts it on the shelf`, `${n} straightens a picture on the wall, and then goes back to his window`,
        `Somebody has marked on the door frame how tall the children were. ${n} looks for the last one`, `A cat sits on the stove and looks at ${n}. It has decided to stay`,
        `${n} finds a pot of jam in the cupboard, takes one spoon of it and puts the lid back on`, `${n} has put the chairs back around the table`, summer ? `The calendar on the wall stands at the fifth of June. ${n} tears off a page, and then another one` : `${n} looks into the stove. There is still a little warmth in the ashes`);
    }
    if (house === 'barn') say(1.4, 'barn', `${n} lies in the hay and holds his nose so as not to sneeze`, `It smells of cows in here. ${n} says that he could sleep for a week`, `A hen has laid an egg in the straw beside ${n}. He does not know what to do with it`, ...(summer ? [`Swallows fly in and out over ${n}'s head. They have young ones up there`] : [`${n} has crept into the straw up to his chin. Only his rifle looks out`]));
    if (house === 'church') say(1.8, 'church', `${n} has taken his helmet off for a moment. It is a church, after all`, `${n} walks around the pieces of coloured glass on the floor`, `Somebody has lit a candle here before ${n} came. It has burnt down`, ...(summer ? [`${n} reads the names on the wall. They are from the other war`] : []));
    if (ground === 'orchardFloor' && summer) say(0.9, 'apples', `${n} bites into a green apple, makes a face and eats it to the end`, `${n} has green apples in all his pockets`, `${n} lies under the tree and counts the apples he could reach`);
    if (ground === 'wheat') say(1.2, 'wheat', `${n} rubs an ear of wheat between his hands and blows the husks away. It is ripe, he says`, `${n} is a farmer's son. He looks at the wheat they have trodden down`, `Poppies grow in the wheat beside ${n}. He bends one towards himself and lets it go again`);
    if (m.inSlot && (m.slot!.kind === 'bank' || m.slot!.kind === 'hedge')) say(0.6, 'hedge', `${n} has cut a window into the hedge, no larger than his hand`, `${n} has found out who lives in this hedge. A wren, he says`, `${n} picks the thorns out of his hands`, `The roots of this hedge are older than his grandfather, says ${n}`, ...(summer ? [`A snail climbs the bank. ${n} builds a wall of earth in front of it, and it climbs over that as well`] : []));
    if (t.dig > 0.3 && m.house < 0) say(0.8, 'dug', `${n} lays the turf back over the earth he has dug out`, `${n} has cut a little shelf into the side of his hole, for his bread`, `${n} digs until he comes to a root, swears, and digs around it`, `${n} measures his hole with the spade. Another hand deeper, he decides`, `${n} has found an old coin in the earth. He asks the others what it is worth`);
    if (dark) say(1, 'night', `Far away a dog barks, and then it does not bark any more. ${n} has heard it too`, `${n} looks a little to one side of what he wants to see. That is how one does it at night`, `${n} says the password over to himself`, `${n} feels for his weapon, finds it, and feels for it again`, `An owl calls. ${n} is not sure that it was an owl`, ...(clear ? [`The stars are out. ${n} knows three of them by name`] : []));
    if (b.mist > 0.4) say(1.2, 'fog', `${n} takes every post in the fog for a man`, `The fog drips from the rim of ${n}'s helmet`, `Somewhere in the fog a bucket clanks. ${n} cannot say how far away`, `In the fog ${n} speaks more quietly than he has to`);
    if (b.setup.weather === 'rain') say(1.2, 'rain', `The rain runs down ${n}'s neck. He does not move`, `${n} has pulled a sock over the lock of his weapon, against the rain`, `${n} has stopped trying to keep anything dry`, `The rain drums on ${n}'s helmet. He takes it off to hear better, and puts it on again`, ...(t.dig > 0.1 ? [`Water stands in ${n}'s hole. He bails it out with his mess tin`] : []));
    if (b.setup.weather === 'rain' && (m.rec.wounds ?? 0) > 0) say(2, 'scar', `${n} has been hit before. When it rains he feels it`);
    if (cold) say(0.9, 'frost', `${n} warms the bolt of his weapon under his coat`, `${n} stamps his feet until somebody tells him to stop`, `${n} breathes into his gloves, first the left one, then the right one`, `${n} carries his bread under his shirt, so that he can bite into it`, `${n} has put straw into his boots`, `There is ice on ${n}'s scarf where he breathes`, `${n} wipes the sight with his thumb before it freezes over again`);
    if (summer && clear && hour > 11 && hour < 18) say(0.8, 'heat', `${n} takes one mouthful of water and passes the bottle on`, `${n} has a wet handkerchief under his helmet`, `Flies sit on ${n}'s hands. He has given up`, `${n} looks for the shade of the hedge, and it moves away from him`);
    if (summer && !dark && b.mist < 0.2 && b.setup.weather !== 'rain' && b.tick > 2400) say(0.7, 'lark', `A lark goes up over the field. ${n} looks after it until he has lost it`, `Two cows stand in the next field and chew as on any other day. ${n} points at them`, `Bees come and go in the hedge. ${n} keeps quite still for them`, `A butterfly sits on ${n}'s sleeve. He waits until it has gone`);
    if (/snow|Snow/.test(ground)) say(0.8, 'snow', `There is the track of a hare in the snow. ${n} follows it with his eyes as far as he can`, `${n} eats a handful of snow. It only makes one thirstier, somebody says`, `${n} sweeps the snow in front of him smooth with his sleeve`);
    if (ground === 'reeds' || ground === 'marsh') say(1.2, 'reeds', `Something splashes in the reeds. A duck, says ${n}`, `${n} pulls one boot out of the mud, and then the other one, and then the first one again`);
    if (ground === 'mud' || (ground === 'ploughed' && b.map.season === 'thaw')) say(1, 'mud', `The mud has kept one of ${n}'s boots. He goes back for it`, `${n} scrapes the mud off his spade with his knife. It is as much as he has dug`);
    if (b.tick > 5400 && b.tick - b.lastShotTick > 3000) say(1.4, 'waits', `${n} says he would almost like it better if something happened`, `${n} has given a name to every post in front of him`, `It is so quiet that ${n} hears his own watch`, `${n} has built a little wall of pebbles in front of himself`, `${n} looks at the minute hand until it moves`);
  }
  return out;
}

/** What belongs to a man's work, his country and his years. */
function himself(b: State, t: Team, men: Man[]): Line[] {
  const out: Line[] = [];
  const nation = t.tpl.nation;
  const hour = (b.setup.startHour + b.tick / 36000) % 24;
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    const w = m.weapon.kind;
    if (w === 'lmg' || w === 'mmg') say(0.8, 'belt', `${n} wipes the first metre of the belt with his sleeve`, `${n} has laid a cloth over the breech of his gun`, `${n} lets the belt run through his fingers and feels for a crooked round`, `${n} has given his gun a name. He does not tell anybody what it is`);
    if (w === 'autoRifle' && nation === 'us') say(1, 'bar', `${n} has thrown the legs of his BAR away, like everybody else. It is heavy enough`);
    if (w === 'mortar') say(1.2, 'tube', `${n} wets a finger and holds it into the wind`, `The shells stand in a row beside ${n}, like bottles`, `${n} writes a number on every shell with chalk`, `${n} looks for something flat to put under the base plate, and finds a door`);
    if (w === 'atGun') say(1.2, 'gun', `${n} sticks one more branch into the net over the gun`, `${n} looks through the barrel at a piece of sky`, `${n} has scratched all the distances into the back of the shield`);
    if (w === 'sniper') say(1.4, 'sniper', `${n} looks at one fence post through his sight until it stops moving`);
    if (w === 'rocket') say(1, 'rocket', `${n} works out how close a tank has to be. He does not tell the others the number`, `${n} lies with his head on the tube, as on a pillow`);
    if (m.rec.role === 'medic') say(1.6, 'medic', `${n} puts his scissors where he can find them in the dark`, `${n} counts his bandages`, `${n} sharpens his pencil. Every label has to have a name on it`);
    if (m.rec.role === 'radioman') say(1.3, 'radio', `${n} listens into the set and shakes his head. Only crackling`);
    if (m.trade === 'engineer' && !m.leads) say(1, 'charges', `${n} sits a little apart with the explosives. The others prefer it like that`, `${n} holds his fuses up against the light, one after the other`);
    if (m.trade === 'scout') say(0.9, 'scouts', `${n} has taken off everything that rattles`, `${n} has rubbed earth on his face and on the backs of his hands`, `${n} has left his helmet with the others and wears a cap. One hears better`);
    if (m.leads) say(0.9, 'leader', `${n} looks at his watch, and then at the sky`, `${n} points, and each man knows which gate is his`, `${n} goes along the line once more and pulls a strap tight here and there`, `${n} has drawn the next hedges into the earth with a stick, and everybody looks at them`, `${n} puts his map away. He knows it by heart`, `${n} says that they will be relieved tonight. He has said that before`);
    if (m.rec.battles >= 5) say(1.1, 'old hand', `${n} has been in this ${m.rec.battles} times. He lies where he always lies, a little to one side of the others`, `${n} has chosen a second place for himself, further back, and says so to the others`, `${n} looks at the ground, at the hedge, at the ground again, and then he lies down somewhere else`);
    if ((m.rec.medals?.length ?? 0) > 0) say(1.6, 'medal', `${n} carries his medal in his pocket, wrapped in a handkerchief`);
    const deed = m.rec.deeds?.find((d) => d.weight >= 2 && d.place && d.place !== b.map.name);
    if (deed) say(3, 'fame', `The new ones have heard about ${n} at ${deed.place}. He says it was somebody else`);
    if (m.rec.traits.fitness < 0.42 && !m.leads) say(0.7, 'boots', `${n} has a blister on each heel. He does not mention it`, `${n} has taken his boots off and looks at his feet as if they belonged to somebody else`);
    if (m.rec.traits.aim > 0.82) say(0.7, 'shot', `${n} has worked out the distance to every gate in sight`);
    if (nation === 'us') {
      if (hour >= 8 && hour < 11) say(0.8, 'asleep', `In ${m.rec.home} they are asleep now, says ${n}`);
      say(0.4, 'ration', `${n} trades his lemon powder for two cigarettes and thinks he has done well`, `${n} eats his ham and eggs cold, with the spoon from his boot`, `${n} chews gum, and forgets to chew when he listens`, `${n} has a can of peaches. He is keeping it for a bad day`);
      if (m.rec.traits.nerve < 0.6) say(0.8, 'post', `${n} has a letter from ${m.rec.home} that he has not opened yet. Afterwards, he says`);
    } else if (nation === 'de') {
      say(0.4, 'ration', `${n} cuts the last of the bread into slices one can see through`, `${n} smokes half a cigarette and puts the other half behind his ear`, `${n} scrapes the last of the tinned meat out with his knife`, `${n} has traded his cigarettes for bread and smokes with the others now, one pull each`);
      if (m.rec.age >= 30) say(1, 'field post', `${n} reads a letter from ${m.rec.home}. It has been on its way for three weeks`, `${n} counts the days since the last letter from ${m.rec.home}. At twenty he stops counting`);
    } else {
      say(0.4, 'ration', `${n} rolls a cigarette from a corner of the army newspaper`, `${n} has kept a lump of sugar. He looks at it and puts it back`, `${n} sharpens the edge of his spade on a stone`, `${n} sings without opening his mouth`);
      if (m.rec.age >= 30) say(1, 'field post', `${n} never learned to read well. A friend reads him the letter from ${m.rec.home}, for the third time`, `${n} has a prayer from ${m.rec.home} sewn into his coat. It is a button, he says when somebody asks`);
    }
  }
  return out;
}

/** Nothing has happened to them yet. */
function before(b: State, t: Team): Line[] {
  if (t.lastFire > 0 || t.lastFired > 0 || b.tick < 150) return [];
  const out: Line[] = [];
  const men = calm(t);
  const lead = men.find((m) => m.leads);
  const oldest = [...men].sort((p, q) => q.rec.age - p.rec.age)[0];
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    if (roundsOf(m) && m.level <= 1) say(1, 'checks', `${n} looks into the chamber of his rifle for the third time`, `${n} counts the clips on his belt, and starts again from the left`, `${n} asks if his helmet sits straight. It does`, `${n} ties his boots, unties them, and ties them again`, `${n} asks what time it is. He asked five minutes ago`);
    if (m.rec.traits.nerve < 0.45) say(1.1, 'letter', `${n} writes two lines on a card and puts it back into his pocket`, `${n} has a photograph in his helmet. He looks at it and puts the helmet on again`, `${n} gives an envelope to the man beside him, in case`, `${n} moves his lips. Perhaps he is praying, perhaps he is counting`, `${n} has told two people who is to have his watch`);
    if (m.rec.battles === 0 && m.level === 0 && lead && lead !== m && lead.level >= 2) {
      say(1.6, 'new', `${n} is new. ${lead.rec.name} keeps him close`, `${n} asks how one knows where they shoot from. ${lead.rec.name} says that he will know`, `${lead.rec.name} shows ${n} how to lie so that his heels are down as well`, `${lead.rec.name} takes half of what ${n} carries out of his pack and leaves it behind the hedge`, `${n} laughs too loudly. ${lead.rec.name} does not say anything`);
    }
    if (m.rec.traits.nerve > 0.75) say(0.9, 'sleeps', `${n} has pulled his helmet over his eyes, as if it were Sunday`, `${n} eats, and does not look up`, `${n} hums something, always the same four notes`, `${n} is asleep. Nobody knows how he does it`, `${n} whittles at a piece of wood. It could become a horse`);
    if (m.rec.age <= 18 && !m.leads) say(1.2, 'young', `${n} is ${m.rec.age}. He has tightened his chin strap as far as it goes`, `${n} is ${m.rec.age}. The others leave the lighter load to him, and he knows it`, `${n} says he is twenty. In his papers it says ${m.rec.age}`, `${n} is ${m.rec.age} and has shaved, for the second time in his life`);
    if (m === oldest && m.rec.age >= 34) say(1.2, 'old', `${n} is ${m.rec.age}, the oldest of them. He sits with his back to the bank and saves his strength`, b.map.season === 'winter' ? `${n}, ${m.rec.age} years old, has wrapped newspaper around his feet and shows the others how it is done` : `${n}, ${m.rec.age} years old, takes his boots off, shakes them out and puts them on again`);
  }
  out.push(...together(b, men), ...around(b, t, men), ...himself(b, t, men));
  return out;
}

/** Two who share something: a town, or a day. */
function together(b: State, men: Man[]): Line[] {
  const out: Line[] = [];
  men.forEach((m, i) => {
    for (const o of men.slice(i + 1)) {
      if (!near(m, o, 14)) continue;
      const day = m.rec.history.find((e) => e.place && e.place !== b.map.name && o.rec.history.some((x) => x.place === e.place && x.day === e.day));
      if (day) out.push([3, `day ${day.place}`, [`${m.rec.name} and ${o.rec.name} were both at ${day.place}. They do not talk about it`, `Since ${day.place}, ${m.rec.name} and ${o.rec.name} always lie side by side`, `${m.rec.name} says only ${day.place}, and ${o.rec.name} nods`], m]);
      if (m.rec.home === o.rec.home) out.push([2.5, 'home', [`${m.rec.name} and ${o.rec.name} are both from ${m.rec.home}. They have only just found out`, `${m.rec.name} and ${o.rec.name} talk about ${m.rec.home}, very quietly`, `${m.rec.name} and ${o.rec.name} argue about the name of a street in ${m.rec.home}`], m]);
    }
  });
  return out;
}

/** They have been in it, and it is quiet now. */
function after(b: State, t: Team): Line[] {
  if (t.lastFire < 0 || b.tick - t.lastFire > 4000) return [];
  const out: Line[] = [];
  const men = calm(t);
  const fallen = t.men.filter((m) => m.health === 'dead');
  const smoke = east(t) ? 'roll his cigarette' : 'light his cigarette';
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    if (m.nerve < 0.42) say(1.5, 'hands', `${n} tries to ${smoke}. His hands shake too much`, `${n} looks at the same blade of grass all the time`, `${n} talks and talks. The others let him`, `${n} tries to get a clip into his pouch. In the end somebody does it for him`, `${n} asks three times if it is over`);
    if (m.book.led && m.leads) say(2.2, 'counts', `${n} counts his men. Then he counts them again`, `${n} goes from one to the next and says each man's name`, `${n} writes something into his book, and crosses something out`);
    const dead = fallen.find((f) => near(f, m, 9));
    if (dead) say(2, 'letters', `${n} takes the letters out of ${dead.rec.name}'s breast pocket. He will send them home`, `${n} has laid a coat over ${dead.rec.name}`, `${dead.rec.name}'s pack still lies open. ${n} closes it and turns it the right way up`, `${n} sits beside ${dead.rec.name} and does not know what to do with his hands`);
    if (m.rec.battles === 0 && m.kills > 0 && m.level <= 1) say(1.8, 'first', `${n} has hit somebody, for the first time. He does not say a word`, `${n} has hit somebody, for the first time. He asks if one can be sure`, `${n} has hit somebody, for the first time. He cleans his rifle, although it is clean`);
    const old = fallen.find((f) => f.rec.role === 'leader');
    if (old && !m.leads) say(2.8, 'leaderless', `${n} still looks around for ${old.rec.name} when he wants to ask something`);
    const left = t.men.filter((x) => fit(x)).length;
    if (t.men.length - left >= 3 && left >= 2 && m.leads) say(2.4, 'bread', `${n} divides the bread by ${t.men.length}, as always, and then once more by ${left}`);
    if (m.fetch || (m.weapon.id !== m.rec.weapon && (m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle'))) say(2.2, 'his gun', `${n} holds the gun as if it still belonged to somebody else`);
    if (m.helped > 0) say(1.8, 'sleeves', `There is blood on ${n}'s sleeves. It is not his`, `${n} pours the last of his water over his hands and rubs them for a long time`);
    if (m.brave >= 2) say(2, 'respect', `They do not talk about what ${n} has just done. They only make room for him`, `Somebody hands ${n} a lit cigarette without a word`);
    if ((m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg') && m.shots > 250) say(1.6, 'burnt', `${n} has burnt his hand on the barrel and only notices it now`);
    if (m.weapon.kind === 'mortar' && m.shots > 6) say(1.6, 'hiss', `${n} spits on the tube and listens to it hiss`, `${n} counts the empty cases and does the sum in the earth with his finger`);
    if (m.house >= 0) say(0.9, 'plaster', `Plaster still comes down from the ceiling. ${n} blows it off his weapon`, `${n} lies between the broken plates and does not dare to move, because they clink`, `Dust hangs in the light from outside. ${n} watches it until it has settled`);
    const foe = b.men.find((e) => e.side !== m.side && e.health === 'dead' && !e.gone && near(e, m, 8));
    if (foe) say(2.2, 'the other', `${n} looks at the dead man on the other side. Somebody has darned his socks, very neatly`, `${n} turns the dead man's face away and covers it with a sack`, `${n} has picked up a cap from the other side. He turns it around in his hands and puts it back`);
    if (m.tired > 0.62) say(1, 'nods', `${n} nods off with his chin on his rifle`, `${n} lies on his back and breathes with his mouth open`, `${n} has fallen asleep with the spoon in his hand`);
    if (b.tick - t.lastBurst < 3000 && t.lastBurst > 0 && m.lastCause === '') say(0.7, 'ear', `${n} hears only a whistling in his left ear, and laughs about it`, `${n} picks the earth out of his collar`, `${n} digs without being told`, `${n} speaks much too loudly and does not know it`, `${n} feels along his arms and legs until he is sure`, `${n} laughs for a while, all by himself`);
    if (roundsOf(m) && (t.ammo[m.weapon.id] ?? 0) < (t.start[m.weapon.id] ?? 0) * 0.35) say(1.6, 'rounds', `${n} lays out his last cartridges in front of him and wipes each of them`);
    if (m.hurt && m.health === 'wounded') say(1.6, 'bandage', `${n} looks at his bandage and says that it does not hurt`, `${n} moves the fingers of his bandaged hand, one after the other`, `${n} says that it went straight through. He says it to everybody`);
    const saved = m.book.deeds.find((d) => d.kind === 'rescue' && !d.fell);
    if (saved) say(4, 'thanks', `They clap ${n} on the shoulder. He looks the other way`, `Somebody asks ${n} why he went out there. He does not know`, `${n} sits down with his back to the others. After a while somebody sits down beside him`);
    const lies = b.men.find((w) => w.side === m.side && w.health === 'down' && !w.gone && near(w, m, 5));
    if (lies) say(2.6, 'awake', `${n} asks ${lies.rec.name} about ${lies.rec.home}, to keep him awake`, `${n} holds ${lies.rec.name}'s hand. Neither of them says anything`, `${lies.rec.name} wants to know if it is bad. ${n} says no`, `${n} tells ${lies.rec.name} that the stretcher is on its way. He does not know if that is true`);
  }
  for (const m of t.men) {
    if (!m.guards || !able(m) || m.way.length || !fit(m.guards)) continue;
    const n = m.rec.name;
    out.push([3, 'prisoner', east(t) ? [`${n} breaks his bread and gives the prisoner half of it`, `The prisoner shows ${n} a photograph of two children`, `The prisoner asks for the time with his finger on his wrist. ${n} shows him his watch`] : [`${n} gives the prisoner a cigarette. Both of them look at the ground`, `The prisoner shows ${n} a photograph of two children`, `The prisoner has begun to shake. ${n} gives him his blanket and does not look at the others`], m]);
  }
  out.push(...around(b, t, men).filter((l) => !['waits', 'lark'].includes(l[1])));
  return out;
}

export const firstWords = (): Record<Side, number> => ({ allied: 250, axis: 250 });
