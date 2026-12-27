import type { BattleMap, Commander, Vec2 } from '../../shared/index.ts';

/** What the enemy commander did and why, in plain words. Only shown when the battle is over. `again` = the later times he did the same, `at` = where. */
export interface EnemyNote { tick: number; text: string; again: number[]; at?: Vec2 | undefined }

type Say = string | null | ((m: RegExpMatchArray, near: (x: string, y: string) => string) => string);
const SHELLS: Record<string, string> = { howitzerBattery: 'Calls howitzers down', mortarBattery: 'Calls mortars down', smokeBarrage: 'Has smoke fired', airStrike: 'Calls aircraft down', flares: 'Has a flare fired' };
/** His own short notes (`notes.push` in src/ai) as sentences about him. What is not here is shown as he wrote it. */
const SAY: [RegExp, Say][] = [
  [/^First plan$|^Trying another way$/, null],
  [/^The scouts found something$/, 'Changes his plan after what his scouts have seen.'],
  [/^New enemy on the way$/, 'Meets us where he did not expect us.'],
  [/^Next: (.+)$/, (m) => `Has what he came for, and turns to ${m[1]!.replace(/^The /, 'the ')}.`],
  [/^Attack stopped/, 'Stops his attack. It cost too much.'],
  [/^Without a sound, straight at them$/, 'Sends men towards us without a sound.'],
  [/^They are awake now$/, 'Knows that we have noticed him. No more creeping.'],
  [/^Close enough to rush them$/, 'Rushes one of our posts from close by.'],
  [/^Pin the (machine gun|post) at (-?\d+), (-?\d+) and go around it$/, (m, near) => `Keeps our ${m[1]}${near(m[2]!, m[3]!)} down and goes around it.`],
  [/^The post is taken$/, 'Takes one of our posts.'],
  [/^One team goes to see whether anybody is there$/, 'Sends a few men ahead, to see whether anybody waits for them.'],
  [/^The pinning group attacks as well$/, 'Lets the other group attack as well.'],
  [/^The reserve joins the last push$/, 'Puts his reserve into the last push.'],
  [/^The reserve goes in$/, 'Sends in his reserve.'],
  [/^They have cleared out/, 'Finds our post empty, and does not run after us.'],
  [/^At the nearest ones, before they have their boots on$/, 'Goes for our nearest men before they have their boots on.'],
  [/^All together now$/, 'Stops feeling his way, and sends everybody at the same time.'],
  [/^Mount up$/, 'Lets men climb on his tanks.'],
  [/^The riders go in$/, 'Has the men ride in on the tanks.'],
  [/^Too quiet\. A patrol goes to (-?\d+), (-?\d+)$/, (m, near) => `Finds it too quiet, and sends a patrol out${near(m[1]!, m[2]!)}.`],
  [/^The patrol has met somebody/, 'His patrol has met our men and comes back.'],
  [/^The patrol comes back, nothing seen$/, 'His patrol comes back. It has seen nothing.'],
  [/^(?:Shells|Preparatory fire) on (-?\d+), (-?\d+)(?: before the attack)?$/, (m, near) => `Has the ground${near(m[1]!, m[2]!)} shelled before he attacks.`],
  [/^The shells lift$/, 'His shells lift, and his men get up.'],
  [/^Called (\w+) on (-?\d+), (-?\d+)$/, (m, near) => `${SHELLS[m[1]!] ?? 'Calls shells down'}${near(m[2]!, m[3]!)}.`],
  [/^Smoke in front of the pinning group/, 'Lays smoke in the wrong place, to draw our eyes.'],
  [/^Light over the field$/, 'Has a flare fired, to see us.'],
  [/^Engineers open the bank for the tanks$/, 'Lets his engineers open a bank for the tanks.'],
  [/^Rockets against a tank$/, 'Sends a few men after our tank.'],
  [/^One team moves to the threatened side$/, 'Sends a team to the side we threaten.'],
  [/^The outpost has done its work$/, 'Pulls his outpost back. It has warned him.'],
  [/^Counter-attack with (\d+) teams?/, (m) => `Hits back with ${m[1]} ${m[1] === '1' ? 'team' : 'teams'}.`],
  [/^Counter-attack stopped$/, 'Gives up his counter-attack.'],
  [/^Ground taken back$/, 'Takes back what he had lost.'],
  [/^Reserve closes the hole$/, 'Closes a hole in his line with his reserve.'],
  [/^The trap is sprung, the tank changes position$/, 'Has sprung his trap, and moves the tank away.'],
  [/^Machine gun changes position$/, 'Moves a machine gun before we can silence it.'],
  [/^A mortar changes position$/, 'Moves a mortar before our shells find it.'],
  [/^A team changes position$|^A team ducks away/, null],
  [/^Turned, falling back$/, 'Is taken from the side, and gives up a position.'],
  [/^Worn down, falling back$/, 'Gives up a position that has lost too much.'],
  [/^Asking for a truce$/, 'Asks for a truce.'],
  [/^Enough\. We pull out$/, 'Has had enough, and pulls out.'],
];

export class EnemyDiary {
  readonly notes: EnemyNote[] = [];
  /** What he wanted when it began. Later he may only want to get away. */
  intent = '';
  private seen = new Set<string>();
  private way = '';
  private places: BattleMap['places'];
  constructor(places: BattleMap['places']) {
    this.places = places;
  }

  listen(tick: number, mind: ReturnType<Commander['explain']>): void {
    if (!this.intent && mind.intent !== 'Waiting') this.intent = mind.intent;
    for (const line of mind.plan) {
      const way = line.match(/Main body (left|right|centre)(?:.*?pin (left|right|centre))?/);
      if (way) {
        const now = `${way[1]}/${way[2]}`;
        if (now !== this.way) this.add(tick, `${this.way ? 'Tries another way: main' : 'Main'} body ${side(way[1]!)}${way[2] && way[2] !== way[1] ? `, while others keep us busy ${side(way[2])}` : ''}.`);
        this.way = now;
        continue;
      }
      const dated = line.match(/^(\d+):(\d\d) (.+)$/);
      if (!dated || this.seen.has(line)) continue;
      this.seen.add(line);
      const text = this.words(dated[3]!);
      const at = dated[3]!.match(/(-?\d+), (-?\d+)/);
      if (text) this.add((Number(dated[1]) * 60 + Number(dated[2])) * 10, text, at ? { x: Number(at[1]), y: Number(at[2]) } : undefined);
    }
  }
  /** One of his notes as a sentence, or null when it is not worth telling. */
  words(note: string): string | null {
    const known = this.known(note);
    if (known !== undefined) return known;
    // Numbers of the map are for the commander's own table, not for the player.
    const at = note.match(/^(.*) (?:at|to|on) (-?\d+), (-?\d+)(.*)$/);
    return at ? `${at[1]}${this.near(Number(at[2]), Number(at[3]))}${at[4]}.` : `${note}.`;
  }
  /** undefined = nobody has thought about this note yet. A test looks for those. */
  known(note: string): string | null | undefined {
    for (const [re, say] of SAY) {
      const m = note.match(re);
      if (m) return typeof say === 'function' ? say(m, (x, y) => this.near(Number(x), Number(y))) : say;
    }
    return undefined;
  }
  private near(x: number, y: number): string {
    const d = (p: BattleMap['places'][number]) => Math.hypot(p.at.x - x, p.at.y - y);
    const best = [...this.places].sort((a, b) => d(a) - d(b))[0];
    return best && d(best) < 110 ? ` near ${best.name.replace(/^The /, 'the ')}` : '';
  }
  /** What he does again and again is told once, with the times. The same thing twice in a short time is one thing. */
  private add(tick: number, text: string, at?: Vec2): void {
    const old = this.notes.find((n) => n.text === text);
    if (!old) this.notes.push({ tick, text, again: [], at });
    else if (tick - (old.again.at(-1) ?? old.tick) >= 1800) old.again.push(tick);
  }
  /** "Hold The top (bold commander)" in two sentences. */
  get who(): string {
    const m = this.intent.match(/^(.*?) \((\w+) commander\)$/);
    if (!m) return this.intent;
    const aim = (m[1]!.charAt(0).toLowerCase() + m[1]!.slice(1)).replace(/ The /g, ' the ');
    return `${/^[aeiou]/.test(m[2]!) ? 'An' : 'A'} ${m[2]} commander. His aim was to ${aim}.`;
  }
}
const side = (s: string): string => (s === 'centre' ? 'in the centre' : `on his ${s}`);
