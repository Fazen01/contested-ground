/** Small helpers for building the screens by hand. No framework: the interface is a handful of screens. */
export type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { style?: string };

const SVG_NS = 'http://www.w3.org/2000/svg';

function append(parent: Element, child: Child): void {
  if (child === null || child === undefined || child === false) return;
  if (Array.isArray(child)) child.forEach((c) => append(parent, c));
  else parent.append(child instanceof Node ? child : String(child));
}

/** h('button.btn.main', { onclick }, 'Start'). Props starting with "on" are listeners, the rest attributes. */
export function h<T extends HTMLElement = HTMLElement>(tag: string, props?: Props | null, ...children: Child[]): T {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div') as unknown as T;
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener);
    else if (key === 'tip') tip(el, value as string | (() => Child));
    else if (key in el && key !== 'style' && key !== 'list') (el as unknown as Record<string, unknown>)[key] = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  append(el, children);
  return el;
}

export function svg(markup: string, viewBox: string, cls = ''): SVGSVGElement {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  if (cls) el.setAttribute('class', cls);
  el.innerHTML = markup;
  return el;
}

/** Change text only when it differs, so that updating ten times a second costs nothing. */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
export function setClass(el: Element, name: string, on: boolean): void {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
}
export function setAttr(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
export function setVar(el: HTMLElement, name: string, value: string): void {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}

// ---------------------------------------------------------------- hover notes

let tipBox: HTMLElement | null = null;
let tipTimer = 0;
export function hideTip(): void {
  clearTimeout(tipTimer);
  tipBox?.remove();
  tipBox = null;
}
export function tip(el: Element, content: string | (() => Child)): void {
  el.addEventListener('pointerenter', () => {
    hideTip();
    tipTimer = window.setTimeout(() => {
      if (!el.isConnected) return;
      const body = typeof content === 'string' ? content : content();
      if (!body) return;
      tipBox = h('div.tip.paper', null, body);
      document.body.append(tipBox);
      const a = el.getBoundingClientRect();
      const b = tipBox.getBoundingClientRect();
      const gap = 10;
      let y = a.top - b.height - gap;
      if (y < 8) y = a.bottom + gap;
      if (y + b.height > innerHeight - 8) y = Math.max(8, innerHeight - b.height - 8);
      let x = a.left + a.width / 2 - b.width / 2;
      // Beside large things, and beside lists: there it would cover what one wants to choose next.
      const list = el instanceof HTMLElement && el.dataset['tip'] === 'beside' ? el.parentElement!.getBoundingClientRect() : null;
      if (list) { x = list.right + gap * 2; y = Math.max(8, Math.min(a.top - gap, innerHeight - b.height - 8)); }
      else if (a.height > innerHeight * 0.4) { x = a.right + gap; y = a.top; }
      tipBox.style.left = `${Math.max(8, Math.min(x, innerWidth - b.width - 8))}px`;
      tipBox.style.top = `${y}px`;
    }, 380);
  });
  el.addEventListener('pointerleave', hideTip);
  el.addEventListener('pointerdown', hideTip);
}

/** A row of choices. */
export function choice<T extends string | number>(options: { id: T; label: Child; tip?: string }[], value: T, pick: (id: T) => void): HTMLElement {
  const buttons = options.map((o) => h('button', {
    type: 'button', 'aria-pressed': String(o.id === value), tip: o.tip,
    onclick: () => {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i]!.id === o.id)));
      pick(o.id);
    },
  }, o.label));
  return h('div.choice', { role: 'group' }, buttons);
}

export function slider(value: number, change: (v: number) => void, min = 0, max = 1, step = 0.01, label = ''): HTMLInputElement {
  const el = h<HTMLInputElement>('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
  const fill = () => el.style.setProperty('--fill', `${((Number(el.value) - min) / (max - min)) * 100}%`);
  el.value = String(value);
  fill();
  el.addEventListener('input', () => { fill(); change(Number(el.value)); });
  return el;
}

/** Calls back once per frame until stopped. */
export function everyFrame(run: (dt: number, now: number) => void): () => void {
  let last = performance.now();
  let id = requestAnimationFrame(function loop(now) {
    id = requestAnimationFrame(loop);
    run(Math.max(0, Math.min((now - last) / 1000, 0.1)), now);
    last = now;
  });
  return () => cancelAnimationFrame(id);
}

/** How far a wheel was turned, the same for a mouse, a touchpad (two fingers pinching come as tiny steps with Ctrl) and Firefox, which counts in lines. */
export function wheelTurn(e: WheelEvent): number {
  const steps = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey && Math.abs(e.deltaY) < 50 ? 7 : 1);
  return Math.max(-240, Math.min(240, steps));
}

/** Gives back at once what a picture holds on the graphics card. Otherwise it stays until the browser tidies up, and the pictures of several battles lie there together. */
export const letGo = (canvas: HTMLCanvasElement): void => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
