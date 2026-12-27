import { SCENE_LIST, SOUNDS, audio, belongs, cutOff, examine, filesFor, fromNear, inShort, lengthOf, needsOvertones, pack, split, temporary, tidy, toMake, weigh } from '../../audio/index.ts';
import type { Remark, SoundDef, Take } from '../../audio/index.ts';
import type { Screen } from '../app.ts';
import { h, setText } from '../parts/dom.ts';
import './sounds.css';

/** A recording that has just arrived and is not kept yet. */
interface Fresh { raw: Take; done: Take; plain: boolean; remarks: Remark[]; from: string; /** The file as it came, when nothing was cut out of it. */ file?: File; /** An older file that this one replaces. */ instead?: string }
type Show = 'all' | 'first' | 'missing' | 'mine';

const RATE = 48000;
const SHOWS: [Show, string][] = [['all', 'All'], ['first', 'To make next'], ['missing', 'Without a file'], ['mine', 'With a file']];
const listed = (): string[] => ((globalThis as { SOUND_FILES?: string[] }).SOUND_FILES ??= []);
/** The rate a WAV file was made with. Other kinds do not keep their peaks exactly anyway. */
const ownRate = (bytes: ArrayBuffer): number => {
  const v = new DataView(bytes);
  if (bytes.byteLength < 44 || v.getUint32(0) !== 0x52494646) return RATE;
  for (let at = 12; at + 16 < bytes.byteLength; at += 8 + v.getUint32(at + 4, true)) if (v.getUint32(at) === 0x666d7420) return v.getUint32(at + 12, true);
  return RATE;
};
const read = async (bytes: ArrayBuffer, rate: number): Promise<Take> => {
  const b = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes);
  return { parts: Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice()), rate: b.sampleRate };
};
const decode = async (bytes: ArrayBuffer): Promise<Take> => {
  const own = ownRate(bytes);
  const cuts = own !== RATE && own >= 8000 && own <= 192000 ? cutOff((await read(bytes.slice(0), own)).parts) : undefined;
  const t = await read(bytes, RATE);
  return cuts === undefined ? t : { ...t, cuts };
};
/** Real quotation marks around what they shout. */
const quoted = (text: string): string => text.replace(/"([^"]*)"/g, '“$1”');
/** What the game does so that a recording fits in among the others. */
const played = (t: Take, s: SoundDef): string => {
  const db = Math.round(20 * Math.log10(weigh({ name: s.name, parts: [t.parts[0]!], rate: t.rate })[0]!));
  const deep = s.channel === 'battle' && !s.loop && needsOvertones(t.parts[0]!, t.rate);
  return `${db ? `, ${db > 0 ? '+' : '−'}${Math.abs(db)} dB` : ''}${deep ? ', overtones' : ''}`;
};
const time = (t: Take): string => `${lengthOf(t).toFixed(lengthOf(t) < 10 ? 2 : 0)} s`;
function wave(take: Take, tone = ''): HTMLCanvasElement {
  const c = h<HTMLCanvasElement>('canvas.wave', { 'data-tone': tone });
  requestAnimationFrame(() => {
    const w = (c.width = Math.max(60, Math.round(c.clientWidth * devicePixelRatio)));
    const y = (c.height = Math.max(20, Math.round(c.clientHeight * devicePixelRatio)));
    const g = c.getContext('2d')!;
    g.fillStyle = getComputedStyle(c).color;
    const p = take.parts[0]!;
    const step = p.length / w;
    for (let x = 0; x < w; x++) {
      let top = 0;
      const to = Math.min(p.length, Math.ceil((x + 1) * step));
      for (let i = Math.floor(x * step); i < to; i++) { const a = Math.abs(p[i]!); if (a > top) top = a; }
      const high = Math.max(devicePixelRatio, top * y);
      g.fillRect(x, (y - high) / 2, 1, high);
    }
  });
  return c;
}

/**
 * ?sounds: the bench for whoever makes the real sounds. Hear each one, alone and in the middle of a small fight. Drop or record your own on it: they are checked and tidied, heard at once,
 * and kept under the right name.
 */
export function soundsScreen(): Screen {
  const fresh = new Map<string, Fresh[]>();
  const known = new Map<string, { take: Take; remarks: Remark[]; played?: string }>();
  const rows = new Map<string, HTMLElement>();
  let chosen = SOUNDS.find((s) => s.first === 1)!;
  let show: Show = 'all';
  let words = '';
  let recorder: MediaRecorder | null = null;
  let gone = false;

  const list = h('div.sound-list.scroll');
  const panel = h('section.paper.sound-card');
  const count = h('p.sound-count');
  const news = h('p.sound-news', { role: 'status' });
  const all = h('button.btn.main', { type: 'button', onclick: () => void keepAll() });
  const tell = (text: string, bad = false) => { news.textContent = text; news.classList.toggle('bad', bad); };

  // ---- the list
  const bars = (s: SoundDef) => {
    const have = filesFor(s.name).length;
    return h('span.sound-bars', { 'aria-label': `${have} of ${s.variants} files` }, Array.from({ length: Math.max(have, s.variants) }, (_, i) => h('i', { class: i < have ? 'have' : '' })), fresh.get(s.name)?.length ? h('em', null, `${fresh.get(s.name)!.length} new`) : null);
  };
  const row = (s: SoundDef) => {
    const el = h('button.sound', { type: 'button', 'data-name': s.name, onclick: () => { choose(s); audio.test(s.name); } }, h('b', null, s.name, s.first === 1 ? h('i.first', { tip: 'One of those that carry most of a battle' }, '1') : null), h('span', null, quoted(inShort(s))), bars(s));
    if (filesFor(s.name).some((f) => known.get(f)?.remarks.length)) el.classList.add('odd');
    if (s === chosen) el.setAttribute('aria-current', 'true');
    rows.set(s.name, el);
    return el;
  };
  const next = toMake();
  const visible = () => SOUNDS.filter((s) => (show === 'all' || (show === 'first' ? next.includes(s) && !filesFor(s.name).length : show === 'missing' ? !filesFor(s.name).length : filesFor(s.name).length > 0 || fresh.has(s.name)))
    && words.split(/\s+/).every((w) => `${s.name} ${s.like} ${s.group}`.toLowerCase().includes(w)));
  const drawList = () => {
    rows.clear();
    const some = visible();
    if (show === 'first') {
      // In the order in which they are worth most, whatever they belong to.
      some.sort((a, b) => next.indexOf(a) - next.indexOf(b));
      list.replaceChildren(h('section.paper', null, h('h2.head', null, 'What is heard most in a battle and has no file yet', h('span', null, String(some.length))), some.map(row)));
      drawCount();
      return;
    }
    const groups = [...new Set(some.map((s) => s.group))];
    list.replaceChildren(...groups.map((g) => {
      const its = SOUNDS.filter((s) => s.group === g);
      return h('section.paper', null, h('h2.head', null, g, h('span', null, `${its.filter((s) => filesFor(s.name).length).length} of ${its.length}`)), some.filter((s) => s.group === g).map(row));
    }), ...(some.length ? [] : [h('p.quiet', null, 'No sound like that.')]));
    drawCount();
  };
  const drawRow = (name: string) => { const s = SOUNDS.find((x) => x.name === name)!; const old = rows.get(name); if (old) old.replaceWith(row(s)); drawCount(); };
  const drawCount = () => {
    const first = SOUNDS.filter((s) => s.first === 1);
    const have = (l: readonly SoundDef[]) => l.filter((s) => filesFor(s.name).length).length;
    count.replaceChildren('Files for ', h('b', null, String(have(SOUNDS))), ` of ${SOUNDS.length} sounds, and `, h('b', null, String(have(first))), ` of the ${first.length} that come first`);
    const waiting = [...fresh.values()].flat().length;
    all.hidden = waiting < 2;
    setText(all, `Keep all ${waiting}`);
  };

  // ---- what lies on the bench
  const choose = (s: SoundDef) => {
    rows.get(chosen.name)?.removeAttribute('aria-current');
    chosen = s;
    rows.get(s.name)?.setAttribute('aria-current', 'true');
    drawPanel();
  };
  const nextName = (s: SoundDef, taken: string[] = []) => {
    const used = new Set([...filesFor(s.name), ...taken].map((f) => Number(/-(\d+)\.\w+$/.exec(f)?.[1] ?? 0)));
    let n = 1;
    while (used.has(n)) n++;
    return `${s.name}-${n}`;
  };
  const play = (t: Take) => h('button.sound-play', { type: 'button', 'aria-label': 'Listen', onclick: () => audio.hear(t.parts, t.rate, chosen) });
  const remarks = (l: Remark[]) => l.length ? h('ul', null, l.map((r) => h('li', { 'data-mended': r.mended ? 'yes' : 'no' }, r.text, r.mended ? h('span', null, ' (mended)') : null))) : null;
  const drawPanel = () => {
    const s = chosen;
    const files = filesFor(s.name);
    const mine = fresh.get(s.name) ?? [];
    const far = s.channel === 'battle' || s.channel === 'voices';
    panel.replaceChildren(...h('div', null,
      h('header', null, h('h2.map-title', null, s.name), h('button.link', { type: 'button', tip: 'For a sound generator or a recordist', onclick: () => void navigator.clipboard.writeText(`${s.like} ${s.seconds} seconds${s.loop ? ', a loop without a seam' : ''}, without echo, music or any other sound.`).then(() => tell('The words are copied.'), () => tell('The browser does not let me copy.', true)) }, 'Copy the words')),
      h('p.lead', null, quoted(s.like)),
      h('p.small.quiet', null, [s.heard === 'anywhere' ? null : `heard ${s.heard}`, `${s.seconds} seconds`, s.loop ? 'goes round without a seam' : `${s.variants} ${s.variants === 1 ? 'file is' : 'different ones are'} enough`, s.first === 1 ? 'one of the first' : null].filter(Boolean).join(', ')),
      mine.map((f) => freshCard(s, f, mine)),
      files.map((f) => {
        const k = known.get(f);
        return h('div.sound-file', null, k ? play(k.take) : h('span'), k ? wave(k.take) : h('span.quiet', null, 'Loading'), h('span.small', null, f, h('i', { tip: k?.played ? 'The game weighs every file and plays it as loud as its place among the others asks for. Overtones: it is so deep that a laptop could not play it, so the game adds them' : undefined }, k ? `${time(k.take)}${k.played ?? ''}` : '')),
          import.meta.env.DEV ? h('button.link', { type: 'button', tip: 'Moves it to sounds-aside/. Nothing is deleted.', onclick: () => void aside(f).then(() => refresh(s.name)) }, 'Put aside') : null,
          k?.remarks.length ? h('div.sound-says', null, remarks(k.remarks.map((r) => ({ ...r, mended: false }))), k.remarks.some((r) => r.mended) ? h('button.btn', { type: 'button', onclick: () => { add(s, { raw: k.take, done: tidy(k.take, s), plain: false, remarks: k.remarks, from: f, instead: f }); } }, 'Tidy it up') : null) : null);
      }),
      !files.length && !mine.length ? (() => { const near = fromItsNear(s); const t = near ?? temporary(s)[0]!; return h('div.sound-file', null, play(t), wave(t, 'temporary'), h('span.small', null, 'Temporary', h('i', null, near ? 'made from the near one' : 'made with code'))); })() : null,
      h('div.sound-drop', null, h('p', null, h('b', null, 'Drop recordings here'), ' or on a line of the list. Files with the right name find their line by themselves, and several shots in one recording become several files.'),
        h('div', null, h('button.btn', { type: 'button', onclick: () => pick.click() }, 'Choose files'), recordButton()), origin),
      far ? h('div.sound-far', null, h('span', null, 'As the game plays it'), ([['beside you', 5], ['80 m', 80], ['200 m', 200], ['400 m', 400]] as const).map(([label, m]) => h('button.btn', { type: 'button', onclick: () => audio.test(s.name, m) }, label))) : null).childNodes);
  };
  const freshCard = (s: SoundDef, f: Fresh, mine: Fresh[]) => {
    const t = f.plain ? f.raw : f.done;
    const name = nextName(s, mine.slice(0, mine.indexOf(f)).map((_, i) => `${nextNameAt(s, i)}.ogg`));
    const canMend = f.remarks.some((r) => r.mended);
    return h('div.sound-file.fresh', null, play(t), wave(t), h('span.small', null, f.from, h('i', null, time(t))), h('button.link', { type: 'button', onclick: () => { drop(s, f); refresh(s.name); } }, 'Throw away'),
      h('div.sound-says', null, f.remarks.length ? remarks(f.plain ? f.remarks.map((r) => ({ ...r, mended: false })) : f.remarks) : h('p.good', null, 'Nothing to say against it'),
        h('div', null, h('button.btn.main', { type: 'button', onclick: () => void keep(s, f).then(() => refresh(s.name)) }, import.meta.env.DEV ? `Keep as ${name}` : `Save as ${name}`),
          canMend ? h('button.link', { type: 'button', onclick: () => { f.plain = !f.plain; lend(s); drawPanel(); audio.hear((f.plain ? f.raw : f.done).parts, RATE, s); } }, f.plain ? 'Tidy it up again' : 'Hear it as it came') : null)));
  };
  /** The n-th free name. */
  const nextNameAt = (s: SoundDef, n: number): string => { const taken: string[] = []; for (let i = 0; i < n; i++) taken.push(`${nextName(s, taken)}.ogg`); return nextName(s, taken); };

  // ---- recordings come and go
  /** The game uses what lies on the bench at once, also in the small fights. */
  const lend = (s: SoundDef) => audio.use(s.name, (fresh.get(s.name) ?? []).map((f) => (f.plain ? f.raw : f.done)));
  const add = (s: SoundDef, f: Fresh) => { fresh.set(s.name, [...(fresh.get(s.name) ?? []), f]); lend(s); refresh(s.name); };
  const drop = (s: SoundDef, f: Fresh) => {
    const left = (fresh.get(s.name) ?? []).filter((x) => x !== f);
    if (left.length) fresh.set(s.name, left); else fresh.delete(s.name);
    lend(s);
  };
  /** A far sound without a recording is made from the near one, when that has been recorded. */
  const fromItsNear = (s: SoundDef): Take | null => {
    if (!s.name.endsWith('-far')) return null;
    const name = s.name.replace(/far$/, 'near');
    const t = fresh.get(name)?.[0]?.done ?? filesFor(name).map((f) => known.get(f)?.take).find(Boolean);
    return t ? { parts: [fromNear(t.parts[0]!, t.rate)], rate: t.rate } : null;
  };
  const refresh = (name: string) => { drawRow(name); if (chosen.name === name) drawPanel(); };
  const take = async (file: File | Blob, name: string, s: SoundDef): Promise<number> => {
    const raw = await decode(await file.arrayBuffer());
    const pieces = split(raw, s);
    pieces.forEach((p, i) => {
      // The quiet around a piece that was cut out here is nobody's mistake.
      const f: Fresh = { raw: p, done: tidy(p, s), plain: false, remarks: examine(p, s).filter((r) => pieces.length === 1 || !r.about), from: pieces.length > 1 ? `${name}, ${i + 1}` : name };
      if (pieces.length === 1 && file instanceof File) f.file = file;
      fresh.set(s.name, [...(fresh.get(s.name) ?? []), f]);
    });
    lend(s);
    return pieces.length;
  };
  /** `on` = dropped on this sound. Otherwise the names of the files have to tell. */
  const arrive = async (files: File[], on?: SoundDef) => {
    const lost: string[] = [];
    const unread: string[] = [];
    const to = new Set<SoundDef>();
    let n = 0;
    for (const file of files) {
      const s = (files.length > 1 || !on ? belongs(file.name) : undefined) ?? on;
      if (!s) { lost.push(file.name); continue; }
      try { n += await take(file, file.name, s); to.add(s); } catch { unread.push(file.name); }
    }
    const one = [...to][0];
    if (one) { if (!to.has(chosen)) choose(one); for (const s of to) refresh(s.name); rows.get(chosen.name)?.scrollIntoView({ block: 'nearest' }); }
    const few = (l: string[]) => l.slice(0, 3).join(', ') + (l.length > 3 ? ` and ${l.length - 3} more` : '');
    tell([n ? `${n} ${n === 1 ? 'recording lies' : 'recordings lie'} on the bench${to.size > 1 ? `, for ${to.size} sounds` : ''}.` : '', lost.length ? `${few(lost)}: the name does not say which sound this is. Drop it on its line.` : '', unread.length ? `${few(unread)}: the browser cannot read this.` : ''].filter(Boolean).join(' '), Boolean(lost.length || unread.length));
    if (n && to.size === 1) { const f = fresh.get(one!.name)!.at(-n)!; audio.hear(f.done.parts, f.done.rate, one!); }
  };
  const server = (file: string, method: 'PUT' | 'DELETE', body?: BodyInit) => fetch(`./sound-bench/${file}`, { method, headers: { 'x-sound-bench': '1', 'x-source': encodeURIComponent(source.value), 'x-licence': encodeURIComponent(licence.value) }, body: body ?? null });
  const aside = async (file: string): Promise<boolean> => {
    const r = await server(file, 'DELETE').catch(() => null);
    if (!r?.ok) { tell(`${file} could not be put aside.`, true); return false; }
    listed().splice(listed().indexOf(file), 1);
    known.delete(file);
    audio.use(belongs(file)!.name, null);
    tell(`${file} lies in ${await r.text()}/ now.`);
    return true;
  };
  const keep = async (s: SoundDef, f: Fresh): Promise<boolean> => {
    const as = f.plain && f.file && /\.(ogg|mp3|wav|m4a|opus)$/i.exec(f.file.name);
    const made = as ? { bytes: f.file!, ending: as[1]!.toLowerCase() } : await pack(f.plain ? f.raw : f.done);
    const file = `${nextName(s)}.${made.ending}`;
    const body = made.bytes instanceof File ? made.bytes : new Blob([made.bytes]);
    const r = import.meta.env.DEV ? await server(file, 'PUT', body).catch(() => null) : null;
    if (r?.ok) {
      listed().push(file);
      drop(s, f);
      audio.use(s.name, fresh.has(s.name) ? fresh.get(s.name)!.map((x) => (x.plain ? x.raw : x.done)) : null);
      if (f.instead) await aside(f.instead);
      await look(file);
      tell(`${file} is in public/sounds now, and docs/CREDITS.md says where it comes from.`);
      return true;
    }
    if (import.meta.env.DEV) { tell(`${file} could not be kept${r ? `: ${await r.text()}` : ''}.`, true); return false; }
    const a = h<HTMLAnchorElement>('a', { href: URL.createObjectURL(body), download: file });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    drop(s, f);
    tell(`${file} is among your downloads. Put it in public/sounds/.`);
    return true;
  };
  const keepAll = async () => {
    let n = 0;
    for (const [name, l] of [...fresh]) for (const f of [...l]) if (await keep(SOUNDS.find((s) => s.name === name)!, f)) n++;
    drawList();
    drawPanel();
    tell(`${n} files kept${import.meta.env.DEV ? ', and docs/CREDITS.md says where they come from' : ''}.`);
  };
  /** Reads a file that is kept already, and checks it. */
  const look = async (file: string) => {
    const s = belongs(file);
    if (!s || known.has(file)) return;
    const t = await fetch(`./sounds/${file}`).then((r) => r.arrayBuffer()).then(decode).catch(() => null);
    known.set(file, t ? { take: t, remarks: examine(t, s), played: played(t, s) } : { take: { parts: [new Float32Array(48)], rate: RATE }, remarks: [{ text: 'The browser cannot read this file', mended: false }] });
    refresh(s.name);
    if (chosen.name === s.name.replace(/near$/, 'far')) drawPanel();
  };

  /** Where the recordings come from. The same for many in a row, so it is asked once and remembered. */
  const KEY = 'contested-ground.bench';
  const before = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as { source?: string; licence?: string }; } catch { return {}; } })();
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify({ source: source.value, licence: licence.value })); } catch { /* Then it is asked again. */ } };
  const source = h<HTMLInputElement>('input', { type: 'text', value: before.source ?? 'Recorded for this game', 'aria-label': 'Source', oninput: remember });
  const licence = h<HTMLInputElement>('input', { type: 'text', value: before.licence ?? 'Our own work', 'aria-label': 'Licence', oninput: remember });
  const origin = import.meta.env.DEV ? h('div.sound-origin', null, h('label', null, h('span', null, 'Where they come from'), source), h('label', null, h('span', null, 'Licence'), licence)) : null;

  // ---- the microphone
  const recordButton = () => h('button.btn', { type: 'button', 'data-on': recorder ? 'yes' : undefined, onclick: () => void record() }, recorder ? 'Stop recording' : 'Record');
  const record = async () => {
    if (recorder) { recorder.stop(); return; }
    const s = chosen;
    try {
      // Everything that makes a voice on the telephone clearer ruins a sound.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const parts: Blob[] = [];
      const r = recorder = new MediaRecorder(stream);
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        for (const t of stream.getTracks()) t.stop();
        recorder = null;
        if (gone) return;
        void take(new Blob(parts, { type: r.mimeType }), 'Recorded', s).then((n) => { if (chosen !== s) choose(s); refresh(s.name); tell(`${n} ${n === 1 ? 'recording lies' : 'recordings lie'} on the bench.`); }, () => { drawPanel(); tell('Nothing was recorded.', true); });
      };
      r.start();
      audio.hush();
      tell(`Recording ${s.name}. Several in one go are cut apart afterwards, with half a second of quiet between them.`);
    } catch { tell('The browser gives me no microphone.', true); }
    drawPanel();
  };

  // ---- in the middle of a fight
  const chips = h('p.sound-chips');
  let heard: string[] = [];
  let over: ReturnType<typeof setTimeout>;
  const scenes = h('section.paper.sound-scenes', null, h('h2.head', null, 'In the middle of a fight'), h('div', null, SCENE_LIST.map((c, i) => h('button.sound-scene', { type: 'button', onclick: (e: Event) => {
    const b = e.currentTarget as HTMLElement;
    const on = b.classList.contains('on');
    for (const x of scenes.querySelectorAll('.on')) x.classList.remove('on');
    clearTimeout(over);
    heard = [];
    chips.replaceChildren();
    if (on) { audio.hush(); return; }
    const long = audio.scene(i);
    b.classList.add('on');
    b.style.setProperty('--long', `${long}s`);
    over = setTimeout(() => b.classList.remove('on'), long * 1000);
  } }, h('b', null, c.name), h('span', null, c.text)))), chips);
  audio.heard = (name) => {
    const r = rows.get(name);
    if (r) { r.classList.remove('now'); void r.offsetWidth; r.classList.add('now'); }
    if (!scenes.querySelector('.on') || heard.includes(name)) return;
    heard.push(name);
    chips.append(h('button.link', { type: 'button', 'data-real': filesFor(name).length || fresh.has(name) ? 'yes' : 'no', onclick: () => { const s = SOUNDS.find((x) => x.name === name)!; if (!rows.has(name)) { show = 'all'; words = ''; search.value = ''; pressShow(); drawList(); } choose(s); rows.get(name)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); audio.test(name); } }, name));
  };

  const pick = h<HTMLInputElement>('input', { type: 'file', multiple: true, accept: 'audio/*,.ogg,.opus,.wav,.mp3,.m4a,.flac', hidden: true, onchange: () => { void arrive([...(pick.files ?? [])], chosen); pick.value = ''; } });
  const search = h<HTMLInputElement>('input', { type: 'text', placeholder: 'Search', 'aria-label': 'Search', oninput: () => { words = search.value.toLowerCase().trim(); drawList(); } });
  const shows = h('div.sound-shows', { role: 'group' }, SHOWS.map(([k, label]) => h('button', { type: 'button', 'data-show': k, onclick: () => { show = k; pressShow(); drawList(); } }, label)));
  const pressShow = () => { for (const b of shows.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset['show'] === show)); };
  const el = h('main.screen.table.sound-page', {
    ondragover: (e: DragEvent) => { e.preventDefault(); const on = (e.target as Element).closest?.('.sound, .sound-card') ?? null; for (const x of el.querySelectorAll('.over')) if (x !== on) x.classList.remove('over'); on?.classList.add('over'); },
    ondragleave: (e: DragEvent) => { if (!e.relatedTarget) for (const x of el.querySelectorAll('.over')) x.classList.remove('over'); },
    ondrop: (e: DragEvent) => {
      e.preventDefault();
      for (const x of el.querySelectorAll('.over')) x.classList.remove('over');
      const line = (e.target as Element).closest?.<HTMLElement>('.sound')?.dataset['name'];
      const on = line ? SOUNDS.find((s) => s.name === line) : (e.target as Element).closest?.('.sound-card') ? chosen : undefined;
      void arrive([...(e.dataTransfer?.files ?? [])], on);
    },
    onkeydown: (e: KeyboardEvent) => {
      if (e.target === search || !/^Arrow(Up|Down)$/.test(e.key)) return;
      e.preventDefault();
      const order = [...rows.values()];
      const next = order[Math.max(0, Math.min(order.length - 1, order.findIndex((x) => x.dataset['name'] === chosen.name) + (e.key === 'ArrowDown' ? 1 : -1)))];
      next?.click();
      next?.focus();
      next?.scrollIntoView({ block: 'nearest' });
    },
  }, h('header', null, h('h1.map-title', null, 'The sound bench'), count, h('div.sound-tools', null, shows, search, all, h('button.btn', { type: 'button', onclick: () => location.assign('./') }, 'Main menu')), news), list, h('div.sound-side.scroll', null, panel, scenes), pick);
  pressShow();
  drawList();
  drawPanel();
  void (async () => { for (const f of [...listed()]) { if (gone) return; await look(f); } })();
  const ask = (e: BeforeUnloadEvent) => { if (fresh.size) e.preventDefault(); };
  addEventListener('beforeunload', ask);
  return { el, mood: null, dispose: () => { gone = true; recorder?.stop(); clearTimeout(over); audio.heard = undefined; audio.hush(); for (const n of fresh.keys()) audio.use(n, null); removeEventListener('beforeunload', ask); } };
}
