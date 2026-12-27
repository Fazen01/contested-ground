import type { AudioModule, BattleEvent, BattleMap, Nation, OrderKind, Side, SideView, Vec2 } from '../shared/index.ts';
import { SURFACES, clamp } from '../shared/index.ts';
import { SOUNDS, WEAPON_SOUND, variantsOf } from './sounds.ts';
import type { Channel, SoundDef } from './sounds.ts';
import { lineFor } from './lines.ts';
import { countryEcho, synth, toBuffer } from './synth.ts';
import { makeScene } from './scenes.ts';
import { onlyClick } from './check.ts';
import { weigh } from './loud.ts';
import type { Ready } from './loudWorker.ts';

export { SOUNDS, VOICE_LINES, belongs, inShort, toMake } from './sounds.ts';
export { weigh } from './loud.ts';
export { fromNear } from './far.ts';
export { losesOnSmall, needsOvertones, withOvertones } from './small.ts';
export type { SoundDef } from './sounds.ts';
export { SCENE_LIST } from './scenes.ts';
export { cutOff, examine, lengthOf, split, tidy } from './check.ts';
export type { Remark, Take } from './check.ts';
export { pack } from './ogg.ts';
/** What the game uses as long as there is no file: every variant of it. */
export const temporary = (d: SoundDef): { parts: Float32Array[]; rate: number }[] => Array.from({ length: variantsOf(d) }, (_, i) => ({ parts: [synth(d.temp, Boolean(d.loop), i)], rate: 24000 }));

/**
 * Where a sound is, how far away, what lies between, and how many at once. The sounds themselves come from
 * public/sounds/ (see docs/SOUNDS.md). Quiet is treated as a sound too: birds stop when the shooting starts.
 */
const DEFS = new Map(SOUNDS.map((s) => [s.name, s]));
const MAX_VOICES = 44;
/** How much more room weapons and explosions get than everything else. */
export const BATTLE = 1.6;
const SPEED_OF_SOUND = 343;

/** `pace` = how much faster than real time the battle runs. */
interface Listener { at: Vec2; width: number; pace?: number }
export interface Mood { hour: number; weather: SideView['weather']; season: SideView['map']['season'] }
type Wanted = Map<string, { name: string; gain: number; at?: Vec2; rate?: number }>;
interface Loop { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode; low: BiquadFilterNode; name: string }

/** The page lists the files that exist (see vite.config.ts), so nothing is asked for in vain. */
const files = (): string[] => ((globalThis as { SOUND_FILES?: string[] }).SOUND_FILES ??= []);
export const filesFor = (name: string): string[] => files().filter((f) => new RegExp(`^${name}(-\\d+)?\\.(ogg|mp3|wav|m4a|webm|opus)$`).test(f));

class Sound implements AudioModule {
  private ctx: AudioContext | null = null;
  private out!: Record<Channel, GainNode>;
  private master!: GainNode;
  /** Close explosions press everything else down for a moment. */
  private shock!: BiquadFilterNode;
  private echo!: GainNode;
  private volume = { master: 0.8, battle: 0.9, voices: 0.8, ambient: 0.55, ui: 0.5 };
  /** What the player has set, and more room for weapons than for everything else: a shot is a hundred times stronger than a voice. */
  private level(channel: 'master' | Channel): number { return this.volume[channel] * (channel === 'battle' ? BATTLE : 1); }
  private buffers = new Map<string, AudioBuffer[]>();
  private loading = new Set<string>();
  private lastVariant = new Map<string, number>();
  private playing = 0;
  private recent = new Map<string, number>();
  private lastNoise = -1e9;
  /** The same, only for what goes off close to the one who listens. */
  private lastClose = -1e9;
  /** What the side of the player knew the last time it was asked. */
  private view: SideView | null = null;
  /** When each unseen enemy was heard last, by the number of the contact. */
  private known = new Map<string, number>();
  private loops = new Map<string, Loop>();
  private nextOnce = 0;
  private paused = false;

  async start(): Promise<void> {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      // A bomb must stay much louder than a rifle, and a rifle much louder than the wind. So only the loudest moments are held back, and gently. A hard
      // limiter makes everything equally loud, and lifts what is quiet. What still goes over the top is rounded off.
      const limit = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 9, ratio: 3, attack: 0.003, release: 0.18 });
      const round = new WaveShaperNode(ctx, { curve: Float32Array.from({ length: 2049 }, (_, i) => { const v = ((i - 1024) / 1024) * 2; const a = Math.abs(v); return a < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }) });
      const half = new GainNode(ctx, { gain: 0.5 });
      this.master = new GainNode(ctx, { gain: this.volume.master });
      this.master.connect(limit).connect(half).connect(round).connect(ctx.destination);
      this.shock = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.4 });
      this.shock.connect(this.master);
      const bus = (v: number, to: AudioNode) => { const g = new GainNode(ctx, { gain: v }); g.connect(to); return g; };
      this.out = { battle: bus(this.level('battle'), this.shock), voices: bus(this.volume.voices, this.shock), ambient: bus(this.volume.ambient, this.shock), ui: bus(this.volume.ui, this.master) };
      const room = new ConvolverNode(ctx, { buffer: countryEcho(ctx) });
      this.echo = new GainNode(ctx, { gain: 1 });
      this.echo.connect(room).connect(new GainNode(ctx, { gain: 1.7 })).connect(this.out.battle);
      // Nobody wants to hear a battle from behind another page.
      document.addEventListener('visibilitychange', () => {
        this.master.gain.setTargetAtTime(document.hidden ? 0 : this.volume.master, ctx.currentTime, 0.08);
        if (document.hidden) setTimeout(() => { if (document.hidden) void ctx.suspend(); }, 500);
        else void ctx.resume();
      });
      this.prepare();
    }
    const silent = this.ctx.state !== 'running';
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined);
    if ((silent || !this.loops.size) && this.moodNow) this.mood(this.moodNow);
  }

  /** Makes every sound ready in another thread, the most important first. On the page it would stop everything for seconds at the first click. */
  private prepare(): void {
    const names = [...SOUNDS].sort((a, b) => a.first - b.first).filter((d) => !this.fetch(d)).map((d) => d.name);
    if (typeof Worker === 'undefined') return;
    const w = new Worker(new URL('./synthWorker.ts', import.meta.url), { type: 'module' });
    let left = names.length;
    w.onmessage = (e: MessageEvent<{ name: string; parts: Float32Array<ArrayBuffer>[] }>) => {
      if (!this.buffers.has(e.data.name) && !this.borrowed.has(e.data.name)) this.buffers.set(e.data.name, e.data.parts.map((p) => toBuffer(this.ctx!, p)));
      if (--left === 0) w.terminate();
    };
    // Without the thread every sound is made when it is first heard.
    w.onerror = () => w.terminate();
    w.postMessage(names);
  }
  /** Loads the recordings of a sound, when there are any. */
  private fetch(d: SoundDef): boolean {
    const found = filesFor(d.name);
    if (!found.length || this.loading.has(d.name)) return found.length > 0;
    this.loading.add(d.name);
    const ctx = this.ctx!;
    void Promise.allSettled(found.map(async (f) => ctx.decodeAudioData(await (await fetch(`./sounds/${f}`)).arrayBuffer()))).then((all) => {
      const good = all.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      for (const b of good) if (onlyClick([b.getChannelData(0)], b.sampleRate, d) !== null) this.clicks.add(b);
      if (good.length && !this.borrowed.has(d.name)) { this.buffers.set(d.name, good); this.balance(d.name, good); }
    });
    return true;
  }
  /** What each finished recording is multiplied with to fit in among the others (loud.ts). Known a moment after it is there. */
  private trims = new WeakMap<AudioBuffer, number>();
  /** Recordings that are over before one has heard them (check.ts). They stay in the list, so that the numbers of the files are right, but as long as there is another one they are not played. */
  private clicks = new WeakSet<AudioBuffer>();
  private scales: Worker | null = null;
  private onScales = new Map<string, AudioBuffer[]>();
  private balance(name: string, takes: AudioBuffer[]): void {
    const what = { name, parts: takes.map((t) => t.getChannelData(0).slice()), rate: takes[0]!.sampleRate, bang: DEFS.get(name)!.channel === 'battle' && !DEFS.get(name)!.loop, far: this.farOf(name) };
    const note = (list: AudioBuffer[], trims: number[]) => list.forEach((t, i) => { this.trims.set(t, trims[i] ?? 1); });
    if (typeof Worker === 'undefined') { note(takes, weigh(what)); return; }
    if (!this.scales) {
      this.scales = new Worker(new URL('./loudWorker.ts', import.meta.url), { type: 'module' });
      this.scales.onmessage = (e: MessageEvent<Ready>) => {
        const { name: of, trims, made, rate } = e.data;
        const sent = this.onScales.get(of);
        this.onScales.delete(of);
        // On the bench something else may have taken its place meanwhile.
        if (sent && sent !== this.buffers.get(of)) return;
        const list = made ? made.map((m) => asBuffer(this.ctx!, [m], rate)) : sent ?? [];
        // Overtones do not make a shot out of a click.
        list.forEach((b, i) => { if (sent?.[i] && this.clicks.has(sent[i])) this.clicks.add(b); });
        if (made) this.buffers.set(of, list);
        note(list, trims);
      };
    }
    this.onScales.set(name, takes);
    this.scales.postMessage(what, what.parts.map((p) => p.buffer));
  }
  /** The far sound that is made from this near one, because it has no recording of its own. */
  private farOf(name: string): string | undefined {
    const far = name.endsWith('-near') ? name.replace(/near$/, 'far') : '';
    return DEFS.has(far) && !filesFor(far).length && !this.borrowed.has(far) ? far : undefined;
  }
  /** How much louder or quieter than the file the game plays it, in decibels. null = not weighed, because it is a temporary sound. */
  trim(name: string, i: number): number | null {
    const b = this.buffers.get(name)?.[i];
    const t = b && this.trims.get(b);
    return t === undefined ? null : 20 * Math.log10(t);
  }
  /** The variants of a sound that are ready now. One that is needed before it is ready is made on the spot. */
  private get(d: SoundDef): AudioBuffer[] {
    const ready = this.buffers.get(d.name);
    if (ready) return ready;
    const lent = this.borrowed.get(d.name)?.map((t) => asBuffer(this.ctx!, t.parts, t.rate));
    if (lent) { this.buffers.set(d.name, lent); this.balance(d.name, lent); return lent; }
    const made = Array.from({ length: variantsOf(d) }, (_, i) => toBuffer(this.ctx!, synth(d.temp, Boolean(d.loop), i)));
    this.buffers.set(d.name, made);
    this.fetch(d);
    return made;
  }

  private armies: Record<Side, Nation> = { allied: 'us', axis: 'de' };
  /** Who fights: which language they shout in, and how their tanks sound. */
  between(allied: Nation, axis: Nation): void {
    this.armies = { allied, axis };
  }
  /** Plays one sound now. Returns false when it was left out because too much is going on. */
  private emit(name: string, o: { at?: Vec2; listener?: Listener; gain?: number; delay?: number; rate?: number; keep?: boolean; until?: number; dull?: number } = {}): boolean {
    const ctx = this.ctx;
    const d = DEFS.get(name);
    if (!ctx || !d || ctx.state !== 'running') return false;
    let gain = d.level * (o.gain ?? 1);
    let delay = o.delay ?? 0;
    let pan = 0;
    let cut = 20000;
    let echo = 0;
    if (o.at && o.listener) {
      const dx = o.at.x - o.listener.at.x;
      const dy = o.at.y - o.listener.at.y;
      const ground = Math.hypot(dx, dy);
      const far = Math.hypot(ground, o.listener.width * 0.3);
      gain *= 1 / (1 + (far / 70) ** 1.25);
      delay += Math.min(ground / SPEED_OF_SOUND, 2.5);
      pan = clamp(dx / Math.max(60, o.listener.width * 0.62), -0.85, 0.85);
      cut = clamp(19000 * Math.exp(-far / 330), 900, 20000);
      echo = clamp(0.1 + far / 700, 0, 0.75);
    }
    if (o.dull) { cut = Math.min(cut, o.dull); echo += 0.25; }
    if (gain < 0.002) return false;
    if (this.playing > MAX_VOICES && !o.keep) return false;
    const all = this.get(d);
    const shots = all.filter((b) => !this.clicks.has(b));
    const variants = shots.length ? shots : all;
    let i = Math.floor(Math.random() * variants.length);
    if (variants.length > 1 && i === this.lastVariant.get(name)) i = (i + 1) % variants.length;
    this.lastVariant.set(name, i);
    gain *= this.trims.get(variants[i]!) ?? 1;
    const when = ctx.currentTime + delay;
    const source = new AudioBufferSourceNode(ctx, { buffer: variants[i]!, playbackRate: (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (d.drift ?? 0)) });
    const g = new GainNode(ctx, { gain: gain * (0.88 + Math.random() * 0.24) });
    let last: AudioNode = source.connect(g);
    if (cut < 15000) last = last.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut, Q: 0.2 }));
    if (pan) last = last.connect(new StereoPannerNode(ctx, { pan }));
    last.connect(this.out[d.channel]);
    if (echo) last.connect(new GainNode(ctx, { gain: echo })).connect(this.echo);
    this.playing++;
    this.heard?.(name);
    source.onended = () => { this.playing--; g.disconnect(); last.disconnect(); };
    // What must end at a certain moment starts so much earlier, or in the middle when it is too late for that.
    const early = o.until === undefined ? 0 : o.until - source.buffer!.duration / source.playbackRate.value;
    source.start(when + Math.max(0, early), Math.max(0, -early));
    return true;
  }
  /** Near and far recordings of the same thing, mixed by distance. */
  private spatial(name: string, at: Vec2, listener: Listener, delay = 0, gain = 1): void {
    const far = Math.hypot(at.x - listener.at.x, at.y - listener.at.y, listener.width * 0.3);
    const f = clamp((far - 80) / 170, 0, 1);
    if (f < 0.98) this.emit(`${name}-near`, { at, listener, delay, gain: gain * Math.cos((f * Math.PI) / 2) });
    if (f > 0.02) this.emit(`${name}-far`, { at, listener, delay, gain: gain * Math.sin((f * Math.PI) / 2) * 1.5 });
  }
  /** At most once per so many seconds. Keeps shouting and small noises rare. */
  private seldom(key: string, wait: number): boolean {
    const now = this.ctx?.currentTime ?? 0;
    if (now - (this.recent.get(key) ?? -1e9) < wait) return false;
    this.recent.set(key, now);
    return true;
  }
  private voice(side: Side, line: string, at: Vec2, listener: Listener, wait: number, delay = 0): void {
    const from = (this.ctx?.currentTime ?? 0) + delay;
    // One after the other on each side: a man cries out, and then somebody calls for the medic.
    if (listener.width > 420 || from < (this.speaking.get(side) ?? -1e9) || !this.seldom(`v-${side}-${line}`, wait)) return;
    this.speaking.set(side, from + 1.1);
    const name = `voice-${this.armies[side]}-${line}`;
    // A voice made with code beside real guns: from further away nobody minds that it has no words. A recorded one is heard as it is.
    this.emit(name, { at, listener, delay, keep: true, ...(filesFor(name).length || this.borrowed.has(name) ? {} : { gain: 0.6, dull: 1900 }) });
  }

  /** Until when somebody on that side shouts. */
  private speaking = new Map<Side, number>();
  private side: Side = 'allied';
  /** In the dark, and nothing has happened for a while: men who are not found yet do not shout. */
  private hushed(): boolean {
    const v = this.view;
    return Boolean(v) && isDark(v!) && this.ctx!.currentTime - this.lastNoise > 40;
  }
  /** What the men say to an order. Not every time, and never when they are creeping. */
  answer(ok: boolean, order: OrderKind | undefined, at: Vec2, listener: Listener): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.hushed()) return;
    if (!ok) this.voice(this.side, 'no', at, listener, 4, 0.3);
    else if (order && /^(move|fast|advance|assault|fallBack|smoke)$/.test(order)) this.voice(this.side, 'yes', at, listener, 8, 0.3);
  }

  play(events: BattleEvent[], listener: Listener): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    for (const e of events) {
      if (e.type === 'shot') {
        const w = WEAPON_SOUND[e.weapon] ?? { sound: 'kar98k' };
        const base = Math.random() * 0.045;
        const soft = w.sound === 'grenade-throw' || w.sound === 'rifle-grenade';
        // One event is one burst. No finger lets go after exactly the same number of rounds.
        const rounds = w.burst ? Math.max(2, Math.round(w.burst * (0.7 + Math.random() * 0.6))) : 1;
        for (let n = 0; n < rounds; n++) {
          const delay = base + (w.perSecond ? (n / w.perSecond) * (1 + (Math.random() - 0.5) * 0.06) : 0);
          if (soft) this.emit(w.sound, { at: e.from, listener, delay });
          else this.spatial(w.sound, e.from, listener, delay);
        }
        const delay = base;
        if (w.sound === 'grenade-throw' && !/smoke|nebel|rdg|wp/i.test(e.weapon) && Math.random() < 0.6 && !this.hushed()) this.voice(this.sideOf(e.shooter), 'grenade', e.from, listener, 14);
        const beside = listener.width < 170 && Math.hypot(e.from.x - listener.at.x, e.from.y - listener.at.y) < 55;
        if (beside && /^(kar98k|mosin)$/.test(w.sound) && Math.random() < 0.5) this.emit('bolt', { at: e.from, listener, delay: base + 0.5 + Math.random() * 0.5 });
        if (w.sound === 'm1' && Math.random() < 0.12) this.emit('garand-ping', { at: e.from, listener, delay: delay + 0.12 });
        this.lastNoise = this.ctx.currentTime;
        if (Math.hypot(e.from.x - listener.at.x, e.from.y - listener.at.y) < 230) this.lastClose = this.ctx.currentTime;
        if (!soft && Math.hypot(e.to.x - listener.at.x, e.to.y - listener.at.y) < listener.width * 0.55 && Math.random() < 0.5) {
          const flight = Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y) / 760;
          const r = Math.random();
          const pass = r < 0.45 ? 'crack' : r < 0.62 ? 'whiz' : this.hits(e.to, r);
          for (let n = 0; n < Math.min(3, rounds); n++) this.emit(pass, { at: e.to, listener, delay: base + flight + (w.perSecond ? n / w.perSecond : 0) });
        }
      } else if (e.type === 'explosion') {
        // Louder than its recording says: nothing on a battlefield may cover it.
        this.spatial(`blast-${e.size}`, e.at, listener, 0, e.size === 'grenade' ? 1.2 : 1.5);
        if (e.size !== 'grenade') this.emit('debris', { at: e.at, listener, delay: 0.5 });
        this.lastNoise = this.ctx.currentTime;
        if (Math.hypot(e.at.x - listener.at.x, e.at.y - listener.at.y) < 400) this.lastClose = this.ctx.currentTime;
        const far = Math.hypot(e.at.x - listener.at.x, e.at.y - listener.at.y);
        if (far < 45 && listener.width < 220 && e.size !== 'grenade') this.stun(far);
      } else if (e.type === 'contact') {
        // Whoever stands closest says it.
        const v = this.view;
        if (!v || e.side !== v.side || (e.level !== 'seen' && e.level !== 'identified') || this.hushed()) continue;
        const who = v.own.filter((t) => t.soldiers.some((s) => s.health === 'fit')).sort((a, b) => Math.hypot(a.at.x - e.at.x, a.at.y - e.at.y) - Math.hypot(b.at.x - e.at.x, b.at.y - e.at.y))[0];
        if (who) this.voice(e.side, 'contact', who.at, listener, 25, 0.4);
      } else if (e.type === 'aircraft') {
        // They are over the place a second before the bombs land, and that is after six of the ten seconds of the sound.
        const lands = e.ticks / 10 / Math.max(1, listener.pace ?? 1);
        const far = Math.hypot(e.at.x - listener.at.x, e.at.y - listener.at.y);
        this.emit('aircraft', { gain: 1 / (1 + (far / 450) ** 1.4), until: lands + 2.8, keep: true });
      } else if (e.type === 'incoming') {
        // It is heard until the very moment it lands. Time may run faster than the sound does.
        const until = e.ticks / 10 / Math.max(1, listener.pace ?? 1);
        const far = Math.hypot(e.at.x - listener.at.x, e.at.y - listener.at.y);
        if (e.size === 'heavy' && far > 200) { if (this.seldom('overhead', 7)) this.emit('overhead', { gain: 0.6 }); }
        else this.emit(e.size === 'heavy' ? 'incoming' : 'mortar-incoming', { at: e.at, listener, until, keep: true });
      } else if (e.type === 'lineBroken') {
        // What explosives have opened is heard as an explosion already.
        if (events.some((x) => x.type === 'explosion' && Math.hypot(x.at.x - e.at.x, x.at.y - e.at.y) < 20)) continue;
        const kind = this.view?.map.lines.find((l) => l.id === e.line)?.kind;
        this.emit(kind === 'stoneWall' ? 'collapse' : 'hedge-break', { at: e.at, listener, gain: kind === 'stoneWall' ? 0.45 : kind === 'fence' || kind === 'wire' ? 0.5 : 1 });
      } else if (e.type === 'casualty') {
        this.voice(e.side, 'pain', e.at, listener, 0.8, 0.05 + Math.random() * 0.2);
        if (Math.random() < 0.6) this.voice(e.side, 'hit', e.at, listener, 9, 1.4 + Math.random() * 0.8);
      } else if (e.type === 'nerve') {
        const line = { steady: null, shaken: 'pinned', frozen: 'pinned', fleeing: 'panic', surrendered: 'surrender' }[e.to];
        if (line) this.voice(e.side, line, e.at, listener, 12);
      } else if (e.type === 'shout') {
        // Small moments between two fights are only written, never heard.
        if (e.quiet) continue;
        const line = lineFor(e.text);
        const [, there, metres] = WHISPER.exec(e.text) ?? [];
        if (there) {
          const [a, d] = [COMPASS.indexOf(there) * (Math.PI / 4), { Ten: 10, Fifteen: 15, Twenty: 20 }[metres as 'Ten' | 'Fifteen' | 'Twenty']];
          this.emit('whisper', { at: { x: e.at.x + Math.sin(a) * d, y: e.at.y + Math.cos(a) * d }, listener, keep: true });
          continue;
        }
        // Not our man: a voice from over there, as far off as such cries are heard.
        const way = CRY.exec(e.text)?.[1];
        if (way) {
          const a = COMPASS.indexOf(way) * (Math.PI / 4);
          this.voice(e.side === 'allied' ? 'axis' : 'allied', 'hit', { x: e.at.x + Math.sin(a) * 55, y: e.at.y + Math.cos(a) * 55 }, listener, 5, 0.3);
        } else if (line) this.voice(e.side, line, e.at, listener, 7);
      } else if (e.type === 'vehicleHit') {
        this.emit({ bounce: 'armour-bounce', penetrate: 'armour-hit', track: 'track-break', burn: 'armour-hit' }[e.result], { at: e.at, listener, keep: true });
      } else if (e.type === 'buildingDamaged') {
        this.emit('collapse', { at: e.at, listener, gain: clamp(e.damage + 0.3, 0.3, 1) });
      } else if (e.type === 'smoke') this.emit('smoke-pop', { at: e.at, listener });
      else if (e.type === 'flare') this.emit('flare', { at: e.at, listener });
      else if (e.type === 'withdrawal') this.voice(e.side === 'allied' ? 'axis' : 'allied', 'won', e.at, listener, 30, 1.5);
    }
  }
  private sideOf(soldier: string): Side {
    const mine = this.view?.own.some((t) => t.soldiers.some((s) => s.id === soldier)) ?? true;
    return mine ? this.side : this.side === 'allied' ? 'axis' : 'allied';
  }
  private stun(far: number): void {
    const t = this.ctx!.currentTime;
    const f = this.shock.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(500 + far * 60, t + 0.05);
    f.exponentialRampToValueAtTime(19000, t + 2.6 - far * 0.03);
  }

  /** Everything that lasts: the place itself, engines, fires, footsteps. Called a few times a second. */
  follow(view: SideView, listener: Listener, paused: boolean): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (this.view?.map !== view.map) this.known.clear();
    this.view = view;
    this.side = view.side;
    if (paused !== this.paused) {
      this.paused = paused;
      this.out.battle.gain.setTargetAtTime(this.level('battle') * (paused ? 0.25 : 1), now, 0.12);
    }
    // Ears that have just heard shots do not hear the wind. It comes back slowly, and that is how one notices that it is quiet.
    const loud = now - this.lastClose < 2.5 && !paused;
    this.out.ambient.gain.setTargetAtTime(this.volume.ambient * (loud ? 0.4 : 1), now, loud ? 0.5 : 3.5);
    // How long it has been quiet. Birds come back slowly.
    const quiet = clamp((now - this.lastNoise - 14) / 40, 0, 1);
    const cold = isCold(view.map.season, view.weather);
    const want: Wanted = air({ hour: view.hour, weather: view.weather, season: view.map.season }, quiet, clamp(1.25 - listener.width / 900, 0.35, 1));

    const reach = Math.max(180, listener.width);
    const near = (at: Vec2) => Math.hypot(at.x - listener.at.x, at.y - listener.at.y);
    const seen = view.contacts.flatMap((c) => (c.team ? [c.team] : []));
    for (const t of [...view.own, ...seen]) {
      if (t.vehicle && near(t.vehicle.at) < reach * 1.5) {
        const v = t.vehicle;
        if (v.state === 'burning') want.set(`fire-${t.id}`, { name: 'burning', gain: 1, at: v.at });
        else if (v.state === 'ok' || v.state === 'gunDisabled' || v.state === 'immobilised') {
          const light = /half|sdkfz|stuart/i.test(v.type);
          const base = light ? 'engine-light' : `engine-${this.armies[t.side]}`;
          const drives = Math.abs(v.speed) > 0.4;
          want.set(`engine-${t.id}`, { name: drives || light ? base : `${base}-idle`, gain: light && !drives ? 0.4 : 1, at: v.at, rate: drives ? 0.9 + clamp(Math.abs(v.speed) / 12, 0, 0.35) : 1 });
        }
      }
    }
    // Engines our men hear and nobody sees: from where they believe it is.
    for (const c of view.contacts) {
      if (c.team || !/tank|vehicle/.test(c.guess) || view.tick - c.lastSeenTick > 70 || near(c.at) > 480) continue;
      want.set(`heard-${c.id}`, { name: `engine-${this.armies[view.side === 'allied' ? 'axis' : 'allied']}`, gain: 1.8, at: c.at });
    }
    if (!paused) { this.listenForMen(view, listener); this.wounded(view, listener); }
    for (const w of view.scars.wrecks) if (w.burnt && near(w.at) < reach) want.set(`wreck-${Math.round(w.at.x)}-${Math.round(w.at.y)}`, { name: 'burning', gain: 0.7, at: w.at });
    // Burning fields and houses: the few closest ones, as one voice each. Their number and size changes, so they are named by place.
    const fires = [...(view.fires ?? [])].sort((a, b) => near(a.at) - near(b.at)).slice(0, 4);
    for (const f of fires) if (near(f.at) < reach) want.set(`blaze-${Math.round(f.at.x / 15)}-${Math.round(f.at.y / 15)}`, { name: 'burning', gain: 0.6 + Math.min(0.8, f.radius / 14), at: f.at });
    const river = nearWater(view.map, listener.at);
    if (river && near(river.at) < reach) want.set('river', { name: 'amb-river', gain: river.deep ? 1 : 0.4, at: river.at });
    if (!paused && listener.width < 200) {
      const moving = view.own.filter((t) => !t.vehicle && near(t.at) < 90).map((t) => {
        const act = t.soldiers.filter((s) => s.health === 'fit').map((s) => s.action);
        const kind = act.includes('run') ? 'steps-run' : act.includes('crawl') ? 'crawl' : act.includes('walk') ? (cold ? 'steps-snow' : 'steps-walk') : null;
        if (kind && wet(view.map, t.at)) return { t, kind: 'steps-water' };
        // Reeds rustle, whether one walks through them, runs or crawls.
        if (kind && surfaceAt(view.map, t.at) === REEDS) return { t, kind: 'steps-reeds' };
        return kind ? { t, kind } : null;
      }).filter((x) => x !== null).sort((a, b) => near(a.t.at) - near(b.t.at)).slice(0, 3);
      for (const m of moving) want.set(`steps-${m.t.id}`, { name: m.kind, gain: 1, at: m.t.at });
      for (const t of view.own.filter((q) => !q.vehicle && near(q.at) < 90 && q.status.text.startsWith('Digging in')).slice(0, 2)) want.set(`dig-${t.id}`, { name: 'digging', gain: 1, at: t.at });
      for (const t of view.own) if (near(t.at) < 55) for (const s of t.soldiers) if (s.action === 'reload' && this.seldom(`reload-${s.id}`, 6)) this.emit('reload', { at: s.at, listener });
    }
    if (paused) for (const [k, w] of want) if (w.at && !/^(fire|wreck|blaze|river)/.test(k)) want.delete(k);

    for (const [key, w] of want) this.loop(key, w, listener);
    for (const [key, l] of this.loops) if (want.get(key)?.name !== l.name) this.endLoop(key);
    if (!paused && now > this.nextOnce) {
      const dark = isDark(view);
      const some = dark ? ['once-owl', 'once-dog'] : cold ? ['once-crow', 'once-crow', 'once-dog'] : ['once-cow', 'once-dog', 'once-bell'];
      if (this.nextOnce && quiet > 0.8) {
        const pick = some[Math.floor(Math.random() * some.length)]!;
        const a = Math.random() * Math.PI * 2;
        this.emit(pick, { at: { x: listener.at.x + Math.cos(a) * 260, y: listener.at.y + Math.sin(a) * 260 }, listener, gain: 2 });
      }
      this.nextOnce = now + 35 + Math.random() * 70;
    }
  }
  /** Men who bleed and to whom nobody has come yet. Heard only between the shots and from close by, and it stops when somebody is with them. */
  private wounded(view: SideView, listener: Listener): void {
    const now = this.ctx!.currentTime;
    // One after the other.
    if (listener.width > 260 || now - this.lastNoise < 3 || now - (this.recent.get('groan') ?? -1e9) < 5) return;
    for (const t of [...view.own, ...view.contacts.flatMap((c) => (c.team ? [c.team] : []))]) {
      for (const s of t.soldiers) {
        if (s.health !== 'down' || !s.bleeding || Math.hypot(s.at.x - listener.at.x, s.at.y - listener.at.y) > 90) continue;
        if (!this.seldom(`groan-${s.id}`, s.bleeding === 'bad' ? 13 : 21)) continue;
        this.recent.set('groan', now);
        this.emit('groan', { at: s.at, listener, keep: true, delay: Math.random() * 1.5 });
        return;
      }
    }
  }
  /** Somebody is over there. Each noise our men notice is one small sound, and then it is quiet again. Shots speak for themselves. */
  private listenForMen(view: SideView, listener: Listener): void {
    const quiet = this.ctx!.currentTime - this.lastNoise > 2.5;
    for (const c of view.contacts) {
      if (c.level !== 'sound' || c.team || !/infantry|unknown/.test(c.guess) || this.known.get(c.id) === c.lastSeenTick) continue;
      const fresh = view.tick - c.lastSeenTick < 30;
      this.known.set(c.id, c.lastSeenTick);
      if (fresh && quiet && this.seldom(`men-${c.id}`, 6) && this.seldom('men', 1.5)) this.emit('noise-men', { at: c.at, listener, gain: 1.5 });
    }
  }
  /** What a bullet hits there: iron, stone, leaves or earth. */
  private hits(at: Vec2, luck: number): string {
    const v = this.view;
    if (!v) return luck < 0.85 ? 'hit-earth' : 'hit-leaves';
    const by = (p: Vec2, reach: number) => Math.hypot(p.x - at.x, p.y - at.y) < reach;
    if (v.own.some((t) => t.vehicle && by(t.vehicle.at, 4)) || v.contacts.some((c) => c.team?.vehicle && by(c.team.vehicle.at, 4))) return 'hit-armour';
    const stone = v.map.buildings.some((b) => /stone|brick|concrete/.test(b.walls) && beside(b.outline, at, true)) || v.map.lines.some((l) => l.kind === 'stoneWall' && beside(l.points, at, false));
    if (stone) return luck > 0.93 ? 'ricochet' : 'hit-stone';
    return luck < 0.82 ? 'hit-earth' : luck < 0.96 ? 'hit-leaves' : 'ricochet';
  }
  private loop(key: string, w: { name: string; gain: number; at?: Vec2; rate?: number }, listener: Listener): void {
    const ctx = this.ctx!;
    const d = DEFS.get(w.name)!;
    let l = this.loops.get(key);
    if (l && l.name !== w.name) { this.endLoop(key); l = undefined; }
    const buffer = this.get(d)[0]!;
    if (l && l.source.buffer !== buffer) { this.endLoop(key); l = undefined; }
    if (!l) {
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      const gain = new GainNode(ctx, { gain: 0 });
      const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: 0.2 });
      const pan = new StereoPannerNode(ctx);
      source.connect(gain).connect(low).connect(pan).connect(this.out[d.channel]);
      source.start(0, Math.random() * buffer.duration);
      l = { source, gain, low, pan, name: w.name };
      this.loops.set(key, l);
    }
    let gain = d.level * w.gain * (this.trims.get(buffer) ?? 1);
    if (w.at) {
      const dx = w.at.x - listener.at.x;
      const far = Math.hypot(dx, w.at.y - listener.at.y, listener.width * 0.3);
      gain *= 1 / (1 + (far / 60) ** 1.4);
      l.pan.pan.setTargetAtTime(clamp(dx / Math.max(60, listener.width * 0.62), -0.85, 0.85), ctx.currentTime, 0.15);
      l.low.frequency.setTargetAtTime(clamp(16000 * Math.exp(-far / 260), 500, 18000), ctx.currentTime, 0.2);
    }
    l.gain.gain.setTargetAtTime(gain, ctx.currentTime, key === 'birds' ? 0.9 : 0.35);
    l.source.playbackRate.setTargetAtTime(w.rate ?? 1, ctx.currentTime, 0.4);
  }
  private endLoop(key: string): void {
    const l = this.loops.get(key);
    if (!l) return;
    this.loops.delete(key);
    const t = this.ctx!.currentTime;
    l.gain.gain.setTargetAtTime(0, t, 0.3);
    l.source.stop(t + 1.8);
    l.source.onended = () => l.pan.disconnect();
  }
  private moodNow: Mood | null = null;
  /** The quiet sound of a place behind the screens without a battle. null = the battle takes over. */
  mood(m: Mood | null): void {
    this.moodNow = m;
    if (!this.ctx || this.ctx.state !== 'running') return;
    const want: Wanted = m ? air(m, 0.6, 0.7) : new Map();
    for (const [key, w] of want) this.loop(key, { ...w, gain: w.gain * 0.7 }, { at: { x: 0, y: 0 }, width: 100 });
    for (const [key, l] of this.loops) if (want.get(key)?.name !== l.name) this.endLoop(key);
  }
  /** The last shot has been fired. The place itself comes back, faster than in a pause between two fights, and before long something is alive again: a dog, a bell, a crow. */
  over(): void {
    const now = this.ctx?.currentTime ?? 0;
    this.lastNoise = Math.min(this.lastNoise, now - 9);
    this.lastClose = -1e9;
    this.nextOnce = now + 39;
  }
  /** Leaves the battlefield: everything that lasts fades out. */
  leave(): void {
    for (const key of [...this.loops.keys()]) this.endLoop(key);
    if (this.ctx) this.out.battle.gain.setTargetAtTime(this.level('battle'), this.ctx.currentTime, 0.1);
    this.paused = false;
    this.lastNoise = this.lastClose = -1e9;
    if (this.ctx) this.out.ambient.gain.setTargetAtTime(this.volume.ambient, this.ctx.currentTime, 0.6);
    this.speaking.clear();
    this.view = null;
    this.known.clear();
  }

  ui(sound: 'click' | 'confirm' | 'refuse' | 'page' | 'stamp'): void {
    this.emit(`ui-${sound}`, { keep: true });
  }
  /** Men and weapons that are looked at before the battle. */
  kit(sound: 'rifle' | 'gun' | 'tube' | 'small' | 'hatch' | 'fall-in' | 'leave', delay = 0): void {
    this.emit(`kit-${sound}`, { keep: true, delay });
  }

  // ---- For the sound bench (`src/ui/screens/sounds.ts`)

  /** Told about every sound that is played. */
  heard?: ((name: string) => void) | undefined;
  private script: ReturnType<typeof setTimeout>[] = [];
  /** One sound, as if it came from so many metres to the north, or as it is. */
  test(name: string, metres?: number): void {
    void this.start().then(() => {
      const d = DEFS.get(name);
      if (!d) return;
      const o = metres === undefined ? {} : { at: { x: 0, y: metres }, listener: { at: { x: 0, y: 0 }, width: 120 } };
      if (!d.loop) { this.emit(name, { keep: true, ...o }); return; }
      // What goes on and on is heard for a few seconds.
      this.hush();
      this.loop('bench', { name, gain: 1, ...(metres === undefined ? {} : { at: { x: 0, y: metres } }) }, { at: { x: 0, y: 0 }, width: 120 });
      this.heard?.(name);
      this.script.push(setTimeout(() => this.endLoop('bench'), 7000));
    });
  }
  /** Exactly this recording, without any of the game's distance. */
  hear(parts: Float32Array[], rate: number, d: SoundDef): void {
    void this.start().then(() => {
      const ctx = this.ctx;
      if (!ctx) return;
      this.hush();
      const source = new AudioBufferSourceNode(ctx, { buffer: asBuffer(ctx, parts, rate), loop: Boolean(d.loop) });
      const gain = new GainNode(ctx, { gain: d.level * weigh({ name: d.name, parts, rate })[0]! });
      source.connect(gain).connect(this.out[d.channel]);
      source.start();
      this.solo = source;
      if (d.loop) this.script.push(setTimeout(() => source.stop(), 8000));
    });
  }
  private solo: AudioBufferSourceNode | null = null;
  /** Ends what the bench is playing. */
  hush(): void {
    for (const t of this.script.splice(0)) clearTimeout(t);
    this.solo?.stop();
    this.solo = null;
    this.endLoop('bench');
  }
  /** Plays a small fight. The number of seconds it takes. */
  scene(i: number): number {
    const { armies, moments } = makeScene(i);
    void this.start().then(() => {
      this.hush();
      this.view = null;
      this.side = 'allied';
      this.recent.clear();
      this.between(...armies);
      const listener = { at: { x: 0, y: 0 }, width: 120 };
      for (const { after, e } of moments) this.script.push(setTimeout(() => this.play([e], listener), after * 1000));
    });
    return (moments.at(-1)?.after ?? 0) + 2.5;
  }
  /** Puts recordings in the place of a sound, for as long as the page is open. null = what the game would use by itself. */
  use(name: string, takes: { parts: Float32Array[]; rate: number }[] | null): void {
    const d = DEFS.get(name);
    if (!d) return;
    this.loading.delete(name);
    this.buffers.delete(name);
    const far = this.farOf(name);
    if (far) this.buffers.delete(far);
    if (takes?.length) this.borrowed.set(name, takes);
    else this.borrowed.delete(name);
    if (this.ctx && !takes?.length) this.fetch(d);
  }
  private borrowed = new Map<string, { parts: Float32Array[]; rate: number }[]>();
  setVolume(channel: 'master' | Channel, value: number): void {
    this.volume[channel] = value;
    if (!this.ctx) return;
    (channel === 'master' ? this.master : this.out[channel]).gain.setTargetAtTime(this.level(channel), this.ctx.currentTime, 0.05);
  }
}

function asBuffer(ctx: AudioContext, parts: Float32Array[], rate: number): AudioBuffer {
  const b = ctx.createBuffer(parts.length, parts[0]!.length, rate);
  parts.forEach((p, i) => b.getChannelData(i).set(p));
  return b;
}
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Our men hear somebody of the others who is hit (`hearCry` in the rules). */
const CRY = /Somebody to the ([a-z-]+) calls for help/;
/** Whispering behind the hedge (src/sim/whisper.ts): where, and how many steps away. */
const WHISPER = /is whispering .+, to the ([a-z-]+)\. (Ten|Fifteen|Twenty) metres/;
/** Is a point within a step of this line, or of the edge of this house? */
function beside(line: Vec2[], p: Vec2, closed: boolean): boolean {
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const [a, b] = [line[(i + line.length - 1) % line.length]!, line[i]!];
    const [x, y] = [b.x - a.x, b.y - a.y];
    const k = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
    if (Math.hypot(p.x - a.x - x * k, p.y - a.y - y * k) < 1.6) return true;
  }
  return false;
}

/** Where water lies on a map, every six metres. Rivers do not move, so once is enough. */
const waters = new WeakMap<BattleMap, { x: number; y: number; deep: boolean }[]>();
const DEEP = SURFACES.indexOf('deepWater');
const SHALLOW = SURFACES.indexOf('shallowWater');
const REEDS = SURFACES.indexOf('reeds');
const surfaceAt = (map: BattleMap, at: Vec2): number | undefined => map.surface[Math.floor(at.y) * map.width + Math.floor(at.x)];
const wet = (map: BattleMap, at: Vec2): boolean => { const s = surfaceAt(map, at); return s === DEEP || s === SHALLOW; };
export function nearWater(map: BattleMap, to: Vec2): { at: Vec2; deep: boolean } | null {
  let list = waters.get(map);
  if (!list) {
    list = [];
    for (let y = 3; y < map.height; y += 6) for (let x = 3; x < map.width; x += 6) if (wet(map, { x, y })) list.push({ x, y, deep: map.surface[y * map.width + x] === DEEP });
    waters.set(map, list);
  }
  let best: { x: number; y: number; deep: boolean } | null = null;
  let top = Infinity;
  // A brook must be three times closer than a river to be the one that is heard.
  for (const w of list) { const d = Math.hypot(w.x - to.x, w.y - to.y) * (w.deep ? 1 : 3); if (d < top) { top = d; best = w; } }
  return best && { at: { x: best.x, y: best.y }, deep: best.deep };
}

const isDark = (v: SideView): boolean => v.hour < 4.6 || v.hour > (isCold(v.map.season, v.weather) ? 17.5 : 22);
const isCold = (season: string, weather: string): boolean => season === 'winter' || season === 'thaw' || weather === 'snow';
/** What the air sounds like: birds or crickets, wind, rain, and the front far away. `high` = how close to the ground one listens. */
function air(m: Mood, quiet: number, high: number): Wanted {
  const want: Wanted = new Map();
  const h = ((m.hour % 24) + 24) % 24;
  const night = h < 4.6 || h > 22;
  const dawn = h >= 4.6 && h < 6;
  const cold = isCold(m.season, m.weather);
  const wet = m.weather === 'rain';
  if (!wet && !cold) want.set('birds', { name: night ? 'amb-night' : dawn ? 'amb-dawn' : 'amb-day', gain: (0.06 + 0.94 * quiet) * high });
  want.set('wind', { name: cold ? 'amb-wind-hard' : 'amb-wind', gain: 0.55 + 0.45 * (1 - high) });
  if (wet) want.set('rain', { name: 'amb-rain', gain: 1 });
  want.set('front', { name: 'amb-front', gain: 0.7 });
  return want;
}

export const audio: Sound = new Sound();
