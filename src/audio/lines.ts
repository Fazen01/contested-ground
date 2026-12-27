/** Which of the recorded shouts (VOICE_LINES in sounds.ts) fits what the rules let a team say. The first rule that fits wins. null = said quietly, or by nobody. */
const RULES: [RegExp, string | null][] = [
  [/^nobody is left of the command/i, 'lead'], [/going around us/i, 'flank'], [/gone quiet over there/i, 'assault'],
  // Rifles against a tank: its crew shuts the hatches. What the riflemen say about it is for the man beside them.
  [/^bullets on the armour/i, 'hatches'], [/ is hit\S*( in the hatch)?!$/i, 'hit'], [/^they have (shut the hatches|their heads down)|^we have hit the one/i, null],
  // A tank shoots into the house, and they go out at the back until it looks elsewhere.
  [/through our windows!|in its sights!/i, 'back'], [/^riflemen! /i, 'contact'], [/^careful! that one is ours|^cease fire!/i, 'ownfire'], [/is still standing there\. we stay|^we are not all in position|^our riders are off|^there they are, a long way off|say the word$|^somebody over there, a long way off/i, null], [/^they are running too!/i, 'steady'],
  // What somebody offers is said to the captain, not shouted over the field. When aircraft come, the engines are louder than any man.
  [/could get at the tank|of us are left\. we could|^we can reach |could reach |directs the fire now$|join us(\. he leads now)?$|heads down!$|^aircraft!/i, null], [/^we are out of it\./i, 'back'],
  // Two squads on both sides of a hedge. First nobody makes a sound, then everybody shouts at once.
  [/is whispering in /i, null], [/pins? out\. one, two|^grenades! they are/i, 'grenade'],
  // Men who may go back, and those who could not come along.
  [/^understood\. we stay/i, 'yes'], [/still lying over there|^the last ones have come in/i, null],
  [/ still stands .+\. (we go back for it|shall we go and get it\?)$|no shell gets there$/i, null],
  // Two men fetch shells for a mortar or a gun.
  [/ back for more shells$/i, 'ammo'], [/ is back with .+ shells$/i, null], [/ is hit on his way for/i, 'hit'],
  // People who live here tell our men something, across a kitchen table.
  [/^(an old (man|woman)|a farmer|a girl|a boy|a woman|two women)\b|in the cellar/i, null],
  [/^halt!/i, 'halt'], [/^alarm!/i, 'alarm'], [/our own (fire|shells|grenade|who|men are)/i, 'ownfire'], [/they have found us/i, 'cover'], [/burning/i, 'burning'], [/^mines/i, 'mines'],
  // Things a leader says to the man beside him, or that are plain to see.
  [/the fog |^it is clearing|holding fire|saving|mission done|smoke is down|smoke on the way|asleep|on watch|not a sound|laying|first light|it is (now )?(dark|getting)|it is getting|joins us|fired at a|walk from here|found more|stays behind|stay on foot|flare up/i, null],
  // What one man does for the others. Those beside him shout the first three. The rest is seen, not said.
  [/up, up!$|up, and run!$|^the gun has stopped!|up and across!$/i, 'assault'], [/^new barrel!|cover us!$/i, 'cover'], [/going out to get/i, 'cover'], [/stays at the gun until/i, 'back'], [/ moving again$/i, 'assault'], [/is coming after them now|has brought .+ in$|^listen\.|the only one left/i, null],
  [/prisoner (to watch|talks)|^they have (left|gone)/i, null],
  [/called(, by the map)?$|blind\. nobody|where they land|too many of us in one place|less than half our shells|could not get|cannot get at them|coming back|may be mined|track broken/i, null],
  [/who was running away|going again|back in position|back to our places/i, 'steady'],
  [/ runs$/i, 'panic'], [/gives up|surrender/i, 'surrender'], [/takes a prisoner|^we are in\b|the way is open|has got /i, 'won'],
  [/ is hit\. |along$/i, 'hit'], [/the range!|out of here|everybody (out|off)|off the tank|bails out|backs away|seen us! run|changing place/i, 'back'],
  [/ammunition|no shells/i, 'ammo'], [/go(es)? in!|going in|goes (forward|after)|we go in/i, 'assault'], [/^a tank/i, 'tank'], [/^a machine gun/i, 'mg'],
  [/pinned|taking cover|cannot cross/i, 'pinned'], [/for effect|open fire|in front of us/i, 'cover'], [/takes over the|have arrived|^all on/i, 'yes'],
  [/cannot|can't|need|exposed|no way|will not|blocked|too (few|far|close|heavy)|without us|nobody|no smoke|nothing|not (there|enough)|already|have had enough|stop short/i, 'no'],
];
/** undefined = nobody has thought about this text yet. It stays silent, because a wrong word is worse than none. */
export const ruleFor = (text: string): string | null | undefined => RULES.find(([re]) => re.test(text))?.[1];
export const lineFor = (text: string): string | null => ruleFor(text) ?? null;
