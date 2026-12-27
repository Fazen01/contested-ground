import type { BattleMap, BattleScene, Quality, RenderModule, SoldierRecord, TeamRecord, TeamStage, Vec2 } from '../src/shared/index.ts';

/**
 * Takes the place of src/render in `npm run clicks`: the same ground seen from straight above, as one flat colour. The screens cannot tell the difference, and without a graphics card everything is a hundred
 * times faster. Never part of the game.
 */
function flatScene(canvas: HTMLCanvasElement, map: BattleMap): BattleScene {
  const ctx = canvas.getContext('2d')!;
  const camera = { centre: { x: map.width / 2, y: map.height / 2 }, width: 200, tilt: 0, turn: 0 };
  const per = () => camera.width / (canvas.clientWidth || 1);
  const at = (x: number, y: number): Vec2 => ({ x: camera.centre.x + (x - canvas.clientWidth / 2) * per(), y: camera.centre.y - (y - canvas.clientHeight / 2) * per() });
  const toScreen = (p: Vec2) => ({ x: canvas.clientWidth / 2 + (p.x - camera.centre.x) / per(), y: canvas.clientHeight / 2 - (p.y - camera.centre.y) / per() });
  let near: { at: Vec2; team?: string; contact?: string }[] = [];
  return {
    camera, toScreen, overlay: { selected: [], paths: [], zones: [] },
    draw(view) {
      near = [...view.own.flatMap((t) => [{ at: t.at, team: t.id }, ...t.soldiers.map((s) => ({ at: s.at, team: t.id }))]), ...view.contacts.map((c) => ({ at: c.at, contact: c.id }))];
      ctx.fillStyle = '#6f7a52';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#dfe6cc';
      for (const n of near) { const p = toScreen(n.at); ctx.fillRect(p.x - 1, p.y - 1, 3, 3); }
    },
    play() { /* Nothing to see. */ },
    pick(x, y) {
      const g = at(x, y);
      if (g.x < 0 || g.y < 0 || g.x > map.width || g.y > map.height) return null;
      const n = near.find((q) => Math.hypot(q.at.x - g.x, q.at.y - g.y) < 3);
      return { at: g, ...(n?.team ? { team: n.team } : {}), ...(n?.contact ? { contact: n.contact } : {}) };
    },
    resize() { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; },
    stats: () => ({ fps: 60, drawCalls: 1, triangles: 2 }),
    dispose() { near = []; },
  };
}

function flatStage(canvas: HTMLCanvasElement): TeamStage {
  let men: SoldierRecord[] = [];
  const spot = (i: number) => ({ x: ((i + 0.5) / Math.max(1, men.length)) * canvas.clientWidth, y: canvas.clientHeight * 0.4 });
  return {
    show(team: TeamRecord) { men = team.soldiers; setTimeout(() => { canvas.dataset['ready'] = 'yes'; }, 30); },
    showWeapon() { /* Nothing to see. */ },
    pick(x) { return men.find((_, i) => Math.abs(spot(i).x - x) < 30)?.id ?? null; },
    toScreen(id) { const i = men.findIndex((m) => m.id === id); return i < 0 ? null : spot(i); },
    dispose() { men = []; },
  };
}

export const render: RenderModule = {
  createBattleScene: async (canvas: HTMLCanvasElement, map: BattleMap, _quality: Quality) => { const s = flatScene(canvas, map); s.resize(); return s; },
  createTeamStage: async (canvas: HTMLCanvasElement) => flatStage(canvas),
};
