import * as THREE from 'three';

/**
 * ?perf in the address: where the time of a picture goes, measured on the graphics card itself and in the program.
 * Averages over the last second or two stand in the corner and as JSON in `canvas.dataset.perf`. Costs nothing when it is not asked for.
 */
export class Meter {
  private gl: WebGL2RenderingContext;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private open: { label: string; query: WebGLQuery } | null = null;
  private waiting: { label: string; query: WebGLQuery }[] = [];
  private spare: WebGLQuery[] = [];
  private card = new Map<string, number>();
  private work = new Map<string, number>();
  private shapes = new Map<string, number>();
  private last = 0;
  private task = '';
  private pictures = 0;
  private since = performance.now();
  private slowest = 0;
  private before = performance.now();
  private board = document.createElement('pre');
  private canvas: HTMLCanvasElement;
  readonly notes: string[] = [];
  constructor(renderer: THREE.WebGLRenderer) {
    this.canvas = renderer.domElement;
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext;
    this.board.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:6px 9px;font:11px/1.35 monospace;color:#dfe6d2;background:#0009;pointer-events:none';
    document.body.append(this.board);
  }
  /** Seconds since the page was opened. */
  note(what: string): void {
    this.notes.push(`${what} ${(performance.now() / 1000).toFixed(1)} s`);
  }
  /** From here on the graphics card works for this part. */
  gpu(label: string | null): void {
    if (!this.ext || this.open?.label === label) return;
    if (this.open) {
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.waiting.push(this.open);
      this.open = null;
    }
    if (label === null || this.waiting.length > 400) return;
    const query = this.spare.pop() ?? this.gl.createQuery();
    if (!query) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, query);
    this.open = { label, query };
  }
  /** From here on the program works on this. */
  cpu(label: string): void {
    const now = performance.now();
    if (this.task) this.work.set(this.task, (this.work.get(this.task) ?? 0) + now - this.last);
    this.last = now;
    this.task = label;
  }
  /** Every thing in the scene reports before it is drawn. */
  watch(scene: THREE.Scene, part: (o: THREE.Object3D) => string): void {
    scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || o.userData['watched']) return;
      o.userData['watched'] = true;
      const label = part(o);
      const then = o.onBeforeRender;
      o.onBeforeRender = (...a) => {
        this.gpu(label);
        const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry;
        const many = g.isInstancedBufferGeometry ? Math.min(g.instanceCount, 1e6) : 1;
        this.shapes.set(label, (this.shapes.get(label) ?? 0) + (Math.min(g.index?.count ?? g.getAttribute('position').count, g.drawRange.count) / 3) * many);
        then.apply(o, a);
      };
    });
  }
  /** A picture is finished. */
  done(size: string): void {
    this.gpu(null);
    this.cpu('');
    const now = performance.now();
    this.slowest = Math.max(this.slowest, now - this.before);
    this.before = now;
    this.pictures++;
    if (this.ext && this.gl.getParameter(this.ext.GPU_DISJOINT_EXT)) this.waiting.splice(0).forEach((q) => this.spare.push(q.query));
    while (this.waiting.length && this.gl.getQueryParameter(this.waiting[0]!.query, this.gl.QUERY_RESULT_AVAILABLE)) {
      const { label, query } = this.waiting.shift()!;
      this.card.set(label, (this.card.get(label) ?? 0) + (this.gl.getQueryParameter(query, this.gl.QUERY_RESULT) as number) / 1e6);
      this.spare.push(query);
    }
    if (now - this.since < 1500) return;
    const n = this.pictures;
    const list = (m: Map<string, number>) => [...m].map(([k, v]) => [k, +(v / n).toFixed(2)] as const).filter(([, v]) => v >= 0.02).sort((a, b) => b[1] - a[1]);
    const sum = (l: (readonly [string, number])[]) => l.reduce((a, [, v]) => a + v, 0).toFixed(1);
    const [card, work] = [list(this.card), list(this.work)];
    const shapes = [...this.shapes].map(([k, v]) => [k, Math.round(v / n / 1000)] as const).sort((a, b) => b[1] - a[1]);
    const picture = (now - this.since) / n;
    const result = { fps: +(1000 / picture).toFixed(1), picture: +picture.toFixed(1), slowest: +this.slowest.toFixed(1), size, card: Object.fromEntries(card), program: Object.fromEntries(work), triangles: Object.fromEntries(shapes), start: this.notes };
    this.canvas.dataset['perf'] = JSON.stringify(result);
    this.board.textContent = `${result.fps} pictures/s  ${size}  slowest ${result.slowest} ms\n${this.notes.join('  ')}\ncard ${this.ext ? `${sum(card)} ms` : 'cannot be measured here'}\n`
      + `${card.map(([k, v]) => `  ${v.toFixed(2).padStart(6)} ${k}`).join('\n')}\nprogram ${sum(work)} ms\n${work.map(([k, v]) => `  ${v.toFixed(2).padStart(6)} ${k}`).join('\n')}\nthousand triangles\n  ${shapes.map(([k, v]) => `${v} ${k}`).join(', ')}`;
    this.card.clear();
    this.work.clear();
    this.shapes.clear();
    this.pictures = 0;
    this.slowest = 0;
    this.since = now;
  }
  dispose(): void { this.board.remove(); }
}
