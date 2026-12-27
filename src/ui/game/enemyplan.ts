import type { Commander } from '../../shared/index.ts';

/** What the enemy commander did and why, in plain words. Only shown when the battle is over. */
export interface EnemyNote { tick: number; text: string }

const SAY: [RegExp, string | ((m: RegExpMatchArray) => string) | null][] = [
  [/^First plan$|^Trying another way$/, null],
  [/^Attack stopped/, 'Stops his attack. It cost too much.'],
  [/^New enemy on the way$/, 'Meets us where he did not expect us.'],
  [/^One team moves to the threatened side$/, 'Sends a team to the side we threaten.'],
  [/^The outpost has done its work$/, 'Pulls his outpost back. It has warned him.'],
  [/^Counter-attack with (\d+) teams?$/, (m) => `Hits back with ${m[1]} ${m[1] === '1' ? 'team' : 'teams'}.`],
  [/^Counter-attack stopped$/, 'Gives up his counter-attack.'],
  [/^Machine gun changes position$/, 'Moves a machine gun before we can silence it.'],
  [/^A team changes position$/, null],
  [/^Worn down, falling back$/, 'Has lost too much and begins to fall back.'],
];

export class EnemyDiary {
  readonly notes: EnemyNote[] = [];
  intent = '';
  private seen = new Set<string>();
  private way = '';

  listen(tick: number, mind: ReturnType<Commander['explain']>): void {
    this.intent = mind.intent;
    for (const line of mind.plan) {
      const way = line.match(/Main body (left|right|centre).*?pin (left|right|centre)/);
      if (way) {
        const now = `${way[1]}/${way[2]}`;
        if (now !== this.way) this.add(tick, `${this.way ? 'Tries another way: main' : 'Main'} body ${side(way[1]!)}, while others keep us busy ${side(way[2]!)}.`);
        this.way = now;
        continue;
      }
      const dated = line.match(/^(\d+):(\d\d) (.+)$/);
      if (!dated || this.seen.has(line)) continue;
      this.seen.add(line);
      const rule = SAY.find(([re]) => re.test(dated[3]!));
      const text = rule ? (typeof rule[1] === 'function' ? rule[1](dated[3]!.match(rule[0])!) : rule[1]) : `${dated[3]}.`;
      if (text) this.add((Number(dated[1]) * 60 + Number(dated[2])) * 10, text);
    }
  }
  /** The same thing twice in a short time is one thing. */
  private add(tick: number, text: string): void {
    if (this.notes.some((n) => n.text === text && Math.abs(n.tick - tick) < 1800)) return;
    this.notes.push({ tick, text });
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
