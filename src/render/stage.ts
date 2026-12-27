import * as THREE from 'three';
import type { BattleMap, SideView, SoldierView, TeamRecord, TeamStage, TeamView, Tree } from '../shared/index.ts';
import { SURFACES, clamp } from '../shared/index.ts';
import { Buildings } from './buildings/buildings.ts';
import { Lens } from './core/lens.ts';
import { createEnv, litMaterial, setLight } from './core/light.ts';
import { hash01, noise01 } from './core/noise.ts';
import { Shadows, depthMaterial } from './core/shadows.ts';
import { createGround } from './ground/ground.ts';
import { loadFaces } from './men/faces.ts';
import { loadLooks } from './ground/looks.ts';
import type { V3 } from './men/model.ts';
import { Crowd, MAN_FRAGMENT, MAN_VERTEX, Men, armyOf, loadMen, palette } from './men/men.ts';
import { SLOTS, SLOT_WEAPON } from './men/solve.ts';
import { grassBlades } from './plants/blades.ts';
import { loadLeaves } from './plants/leaves.ts';
import { Plants } from './plants/plants.ts';
import { Vehicles, loadVehicles } from './vehicles/vehicles.ts';

/** A corner of a Norman field: hedge behind, a worn gateway, late sun from the side. */
function corner(season: BattleMap['season']): BattleMap {
  const size = 64;
  const cell = 2;
  const cols = size / cell + 1;
  const h = new Float32Array(cols * cols);
  for (let r = 0; r < cols; r++) for (let c = 0; c < cols; c++) h[r * cols + c] = 2 + noise01(c / 5, r / 5, 4) * 0.35 + Math.max(0, r - 20) * 0.035;
  const code = (s: (typeof SURFACES)[number]) => SURFACES.indexOf(s);
  const winter = season === 'winter';
  const thaw = season === 'thaw';
  const surface = new Uint8Array(size * size).fill(code(winter ? 'snow' : 'grass'));
  if (thaw) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (noise01(x / 6, y / 6, 12) > 0.56) surface[y * size + x] = code('snow');
  for (let y = 41; y < size; y++) for (let x = 0; x < size; x++) surface[y * size + x] = code(winter ? 'snow' : 'tallGrass');
  const tree = (x: number, y: number, kind: Tree['kind'], crown: number, height: number): Tree => ({ at: { x, y }, kind, crown, height });
  return {
    id: 'stage', name: '', width: size, height: size, seed: 21, season, ground: { cell, cols, rows: cols, h }, surface,
    roads: [{ points: [{ x: 43, y: 0 }, { x: 42, y: 20 }, { x: 40, y: 32 }, { x: 37.5, y: 42 }, { x: 36, y: 64 }], width: 2.8, surface: 'track', traffic: 0.5 }],
    lines: [
      { id: 'a', kind: 'bocage', width: 3, height: 3.4, points: [{ x: 0, y: 40 }, { x: 18, y: 41 }, { x: 35, y: 41.5 }], gaps: [] },
      { id: 'b', kind: 'bocage', width: 3, height: 3.1, points: [{ x: 40, y: 42 }, { x: 52, y: 41 }, { x: 64, y: 40 }], gaps: [] },
      { id: 'c', kind: 'bocage', width: 3, height: 3.2, points: [{ x: 11, y: 39 }, { x: 10, y: 20 }, { x: 8, y: 0 }], gaps: [] },
      { id: 'd', kind: 'bocage', width: 3, height: 3.2, points: [{ x: 55, y: 39 }, { x: 56, y: 20 }, { x: 58, y: 0 }], gaps: [] },
      { id: 'f', kind: 'bocage', width: 3.4, height: 4, points: [{ x: 0, y: 61 }, { x: 30, y: 60 }, { x: 64, y: 61 }], gaps: [] },
      { id: 'e', kind: 'fence', width: 0.2, height: 1.25, points: [{ x: 24, y: 45 }, { x: 34, y: 58 }], gaps: [] },
    ],
    buildings: [], places: [], zones: [], views: [],
    trees: [
      tree(17, 41, 'oak', 3.6, 7.6), tree(27.5, 42.4, 'elm', 2.6, 6.2), tree(46, 42, 'oak', 3.4, 7.4), tree(9, 30, 'elm', 3.4, 8), tree(56, 28, 'oak', 3.8, 8),
      tree(24, 52, 'apple', 2.6, 5), tree(33, 55, 'apple', 2.8, 5), tree(43, 53, 'apple', 2.7, 5), tree(51, 55, 'apple', 2.6, 5), tree(38, 49, 'apple', 2.3, 4.6),
      ...Array.from({ length: 13 }, (_, i) => tree(2 + i * 5 + hash01(i, 3) * 2.5, 60 + hash01(i, 8) * 2, i % 4 === 1 ? 'poplar' : i % 3 ? 'elm' : 'oak', i % 4 === 1 ? 1.7 : 3 + hash01(i, 5) * 1.4, i % 4 === 1 ? 14 : 8 + hash01(i, 6) * 3)),
    ],
    props: [{ kind: 'crate', at: { x: 27.2, y: 34.2 }, heading: 0.4 }, { kind: 'crate', at: { x: 26.4, y: 35 }, heading: 1.2 }, { kind: 'cart', at: { x: 48, y: 37 }, heading: 1.0 }],
  };
}

const VEHICLES: Record<string, string> = { usSherman: 'sherman', usShermanDozer: 'shermanDozer', usStuart: 'stuart', usM10: 'm10', usHalftrack: 'halftrack', dePanther: 'panther', dePanzer4: 'panzer4', deStug3: 'stug3', deSdkfz251: 'sdkfz251', deTiger: 'tiger', suT34: 't34', suSu76: 'su76' };
const SKY_VERTEX = 'out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }';
const SKY_FRAGMENT = `in vec3 vW; layout(location = 0) out vec4 o;
void main() {
  vec3 d = normalize(vW);
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHazeCol * 1.5, uSkyCol * vec3(0.8, 0.9, 1.05), pow(up, 0.5));
  float cloud = fbm(d.xz / (up + 0.12) * 1.3, 4);
  c = mix(c, uHazeCol * 1.9, smoothstep(0.0, 0.5, cloud) * 0.55 * smoothstep(0.02, 0.25, up));
  c += uSunCol * 0.05 * pow(max(dot(d, uSunDir), 0.0), 24.0);
  o = vec4(develop(c, cameraPosition + d * 90.0), 1.0);
}`;

/** The team on the army screen. Drag to walk around them, turn the wheel to come closer. */
export async function createTeamStage(canvas: HTMLCanvasElement): Promise<TeamStage> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const [menAssets, vehicleModels, leaves, looks, faces] = await Promise.all([loadMen(), loadVehicles(), loadLeaves(), loadLooks(), loadFaces()]);
  const lens = new Lens();
  const camera = new THREE.PerspectiveCamera(27, 1, 0.2, 400);
  const middle = { x: 32, y: 31 };
  const look = { turn: 0.06, rise: 0.10, far: 6.4, height: 0.95, x: 0, y: 0 };
  const goal = { ...look };
  let world: ReturnType<typeof build> | null = null;
  let team: TeamRecord | null = null;
  let weapon: string | null = null;
  let marked: string | null = null;
  let alive = true;
  let time = 0;
  let last = performance.now();
  let settled = 0;

  function build(season: BattleMap['season']) {
    const map = corner(season);
    const env = createEnv();
    setLight(env, season === 'winter' || season === 'thaw' ? 14.5 : 19.4, 'clear', season);
    // A photographer waits for the light: low, warm, from the front left.
    const [a, e] = [(238 * Math.PI) / 180, (27 * Math.PI) / 180];
    env.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    env.uClouds.value = 0;
    env.uHaze.value *= 2.2;
    const scene = new THREE.Scene();
    const shadows = new Shadows(env, 'medium');
    const ground = createGround(map, env, looks, 2, 5);
    ground.bake.slant();
    scene.add(ground.mesh);
    const dark = depthMaterial('void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }');
    for (const g of ground.geometries) shadows.still.add(new THREE.Mesh(g, dark));
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), litMaterial(env, { vertex: SKY_VERTEX, fragment: SKY_FRAGMENT, side: THREE.BackSide, depthWrite: false }));
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    scene.add(sky);
    const men = new Men(map, env, scene, shadows, menAssets, true, faces);
    const vehicles = new Vehicles(map, env, scene, shadows, vehicleModels);
    const plants = new Plants(map, env, scene, shadows, leaves, 2.4);
    scene.add(grassBlades(map, env, { x: middle.x, y: middle.y - 1.5 }, 15, season === 'winter' ? 2500 : season === 'thaw' ? 7000 : 26000, season === 'winter' ? 1 : season === 'thaw' ? 0.85 : 0));
    const buildings = new Buildings(map, env, scene, shadows, looks);
    buildings.update(new Map(), { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] }, 0);
    // One weapon by itself, turned slowly in the hand of nobody.
    const bones = new Float32Array(SLOTS * 12);
    const picture = new THREE.DataTexture(bones, SLOTS * 3, 1, THREE.RGBAFormat, THREE.FloatType);
    const alone = new Map<string, Crowd>();
    const single = (id: string): Crowd | null => {
      const m = menAssets.weapons[id];
      if (!m) return null;
      let c = alone.get(id);
      if (!c) {
        const uniforms = { uBones: { value: picture }, uBoost: { value: 1.05 }, uDetail: { value: 1 }, uPalette: palette(armyOf(id)), uSlot: { value: SLOT_WEAPON }, uQuilt: { value: 0 } };
        c = new Crowd(m.levels[0]!, 1, litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms, defines: { CLOSE: 1 }, side: THREE.DoubleSide }), scene, depthMaterial(MAN_VERTEX, uniforms), shadows.moving);
        alone.set(id, c);
      }
      return c;
    };
    const place = { season, map, env, scene, shadows, ground, men, vehicles, plants, bones, picture, alone, single, first: true, ready: false };
    // Windows needs long to prepare the shaders for the first time. Nothing is drawn until they are ready, so the page stays alive meanwhile.
    const { must, rest } = ground.bake.prepare(renderer);
    void Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(shadows.still, camera), renderer.compileAsync(shadows.moving, camera), lens.prepare(renderer), must, rest])
      .then(() => { place.ready = true; });
    return place;
  }

  /** Men stand as they would for a photograph: leader in front, big weapons at the sides, nobody in a straight line. */
  function pose(t: TeamRecord): SideView {
    const german = t.template.startsWith('de');
    const vehicle = VEHICLES[t.template];
    const n = t.soldiers.length;
    const wide = Math.min(0.98, 4.9 / Math.max(1, n - 1));
    const order = t.soldiers.map((s, i) => ({ s, i, rank: s.role === 'leader' || s.role === 'vehicleCommander' ? 0 : 1 + i })).sort((a, b) => a.rank - b.rank);
    const soldiers = order.map(({ s }, k): SoldierView => {
      const side = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      const luck = hash01(k * 7 + n, s.id.length * 13 + s.name.length, 3);
      const heavy = !vehicle && /m1919a4|m1917a1|mg42heavy|mortar|grw|sg43|ptrd|rm41|bm82/.test(s.weapon);
      // In a large team one or two kneel in front, as in every group photograph.
      const plain = /^(m1|kar98k|k98|mosin|carbine|m1903|g43|svt40)$/i.test(s.weapon);
      const low = heavy || plain && n > 5 && k > 2 && k >= n - 2;
      // A crew stands beside its tank, so that both are seen whole.
      const x = vehicle ? middle.x + 2.35 + side * Math.min(0.62, 2.6 / n) + (luck - 0.5) * 0.2 : middle.x + side * wide + (luck - 0.5) * 0.22;
      const y = middle.y + (k === 0 ? -0.35 : 0.15 + Math.abs(side) * 0.16 + (k % 3) * 0.24) - (low ? 0.55 : 0);
      return {
        id: s.id, name: s.name, role: s.role, weapon: s.weapon, at: { x, y }, lift: 0, heading: Math.PI + side * -0.09 + (luck - 0.5) * 0.5, posture: low ? 'crouch' : 'stand', action: 'idle',
        health: s.health === 'dead' || s.health === 'captured' || s.health === 'missing' ? 'dead' : 'fit', nerve: 'steady', pinned: 0, tired: t.fatigue * 0.6, rounds: 1,
      };
    }).filter((s) => s.health !== 'dead');
    // Whoever has a special weapon shows it. The others stand in turn, so that no two neighbours stand alike.
    const ways = new Map<string, number>();
    const row = soldiers.filter((s) => s.posture === 'stand').sort((a, b) => a.at.x - b.at.x);
    const turns = [1, 4, 2, 6, 3, 5];
    let next = Math.floor(hash01(t.id.length * 31 + n, t.id.charCodeAt(t.id.length - 1), 9) * turns.length);
    row.forEach((s) => {
      const gun = menAssets.weapons[s.weapon]?.hold;
      const long = gun ? Math.abs(gun.muzzle[2] - gun.butt[2]) : 0;
      const special = !/^(m1|kar98k|k98|mosin|carbine|m1903|g43|svt40)$/i.test(s.weapon);
      let way = special ? (ways.get(row[row.indexOf(s) - 1]?.id ?? '') === 0 ? 7 : 0) : turns[next++ % turns.length]!;
      // Only a long rifle can be rested on the ground.
      if (long < 1.02 && (way === 1 || way === 3)) way = 5;
      ways.set(s.id, way);
    });
    world!.men.portraits = ways;
    const view: TeamView = {
      id: t.id, template: t.template, name: '', side: german ? 'axis' : 'allied', at: middle, soldiers, order: 'none', path: [], status: { text: '', tone: 'calm' }, ammo: 1, inCommand: true,
      ...(/At57|Pak40|Gun45|Zis3/.test(t.template) ? { kind: 'gun' as const } : {}),
    };
    const parked: TeamView[] = vehicle ? [{ ...view, id: 'parked', soldiers: [], vehicle: { type: vehicle, at: { x: middle.x - 1.7, y: middle.y + 2.9 }, heading: Math.PI + 0.72, turretHeading: Math.PI + 0.5, speed: 0, state: 'ok' } }] : [];
    return {
      side: view.side, tick: 0, hour: 19, weather: 'clear', map: world!.map, own: [view, ...parked], contacts: [], places: [], support: [], ownMorale: 1, enemyMood: 'unknown', truceOffered: false,
      scars: { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] }, smoke: [],
    };
  }

  let view: SideView | null = null;
  const frame = (now: number) => {
    if (!alive) return;
    requestAnimationFrame(frame);
    const w = world;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!w?.ready || !view || !width || !height) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    time += dt;
    if (canvas.width !== Math.round(width * renderer.getPixelRatio()) || canvas.height !== Math.round(height * renderer.getPixelRatio())) renderer.setSize(width, height, false);
    w.env.uScreen.value.copy(lens.size(renderer));
    w.env.uTime.value = time;
    const k = 1 - Math.exp(-dt * 7);
    for (const q of ['turn', 'rise', 'far', 'height', 'x', 'y'] as const) look[q] += (goal[q] - look[q]) * k;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const h = 2.35;
    const target = new THREE.Vector3(middle.x + look.x, h + look.height, -middle.y - look.y);
    camera.position.set(target.x + Math.sin(look.turn) * Math.cos(look.rise) * look.far, target.y + Math.sin(look.rise) * look.far + 0.25, target.z + Math.cos(look.turn) * Math.cos(look.rise) * look.far);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const box = { x0: 2, y0: 2, x1: 62, y1: 62 };
    if (w.first) w.ground.bake.update(renderer, { x0: middle.x - 13, x1: middle.x + 13, y0: middle.y - 13, y1: middle.y + 13 }, 0.02, 'all', 1);
    w.ground.bake.update(renderer, { x0: middle.x - 13, x1: middle.x + 13, y0: middle.y - 13, y1: middle.y + 13 }, 0.02, 4, dt);
    const tick = Math.floor(time * 10);
    const shown: SideView = weapon && w.single(weapon) ? { ...view, tick, own: [] } : { ...view, tick };
    w.vehicles.update(shown, time * 10 - tick, 0.01, box, () => {});
    w.men.update(shown, time * 10 - tick, 0.004, box, w.vehicles.hatches);
    for (const [id, c] of w.alone) {
      c.count = 0;
      if (id === weapon) {
        const info = menAssets.weapons[id]!.hold!;
        const mid = (info.muzzle[2] + info.butt[2]) / 2;
        const a = time * 0.35 + 1.2;
        const [s, q] = [Math.sin(a), Math.cos(a)];
        const base = h + look.height;
        const tip: V3 = [middle.x - s * mid, base, -middle.y - q * mid];
        w.bones.set([q, 0, s, tip[0], 0, 1, 0, tip[1], -s, 0, q, tip[2]], SLOT_WEAPON * 12);
        w.picture.needsUpdate = true;
        c.add(0, 0, 0, -99, middle.x, 0, -middle.y, 0);
      }
      c.done();
    }
    w.plants.update({ x0: 0, y0: 0, x1: 64, y1: 64 }, 0.02, [], [{ x: 32, y: 32, up: 0, tall: 1, reach: 60 }], 0);
    w.shadows.update(renderer, new THREE.Vector3(middle.x, h, -middle.y - 4), 13);
    // Men (and their tank) are sharp, the hedge behind them is not. A weapon by itself stands before a soft background.
    const deep = weapon ? 0.6 : 1.5;
    lens.render(renderer, w.scene, camera, [look.far - deep, look.far + deep + (!weapon && team && VEHICLES[team.template] ? 4.5 : 0)], weapon ? 0.026 : 0.021);
    w.first = false;
    if (settled++ === 2) canvas.dataset['ready'] = 'yes';
  };
  requestAnimationFrame(frame);

  // Walk around the team.
  const fingers = new Map<number, { x: number; y: number }>();
  const down = (e: PointerEvent) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    goal.turn = clamp(goal.turn - (e.clientX - f.x) * 0.006, -1.15, 1.15);
    goal.rise = clamp(goal.rise + (e.clientY - f.y) * 0.004, -0.02, 0.75);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent) => void fingers.delete(e.pointerId);
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    goal.far = clamp(goal.far * (1 + Math.sign(e.deltaY) * 0.1), weapon ? 0.7 : 2.2, 13);
    if (!weapon) goal.height = clamp(0.72 + (6.4 - goal.far) * 0.17, 0.85, 1.42);
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });

  const frameTeam = () => {
    const n = team?.soldiers.length ?? 1;
    goal.far = clamp(2.9 + n * 0.7, 4.3, 9.2) + (team && VEHICLES[team.template] ? 2.6 : 0);
    goal.height = 0.95;
    // Beside a tank the picture needs its middle a little further to the crew.
    goal.x = team && VEHICLES[team.template] ? 0.45 : 0;
    goal.y = 0;
    marked = null;
  };
  /** A spot on a man, in pixels of the canvas. */
  const spot = (m: { x: number; y: number; h: number }, up: number) => {
    const v = new THREE.Vector3(m.x, m.h + up, -m.y).project(camera);
    return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight, z: v.z };
  };
  return {
    show(t, season) {
      if (!world || world.season !== season) world = build(season);
      const same = team?.id === t.id;
      team = t;
      view = pose(t);
      if (!same) { weapon = null; frameTeam(); }
    },
    showWeapon(id) {
      weapon = id && menAssets.weapons[id] ? id : null;
      if (weapon) {
        const info = menAssets.weapons[weapon]!.hold!;
        // As large as the picture allows: the length fits the width, the height of tripods and magazines fits the height.
        const long = Math.abs(info.muzzle[2] - info.butt[2]);
        const wide = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(0.5, canvas.clientWidth / Math.max(1, canvas.clientHeight));
        const box = menAssets.weapons[weapon]!.levels[0]!.boundingBox ?? (menAssets.weapons[weapon]!.levels[0]!.computeBoundingBox(), menAssets.weapons[weapon]!.levels[0]!.boundingBox!);
        const tall = box.max.y - box.min.y;
        goal.far = Math.max(long / (0.7 * wide), tall / (0.62 * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) + long * 0.3;
        goal.height = 1.05;
        goal.x = goal.y = 0;
        marked = null;
      } else frameTeam();
    },
    pick(px, py) {
      if (!world || weapon) return null;
      let best: string | null = null;
      let near = Infinity;
      for (const m of world.men.seen) {
        const top = spot(m, 1.85);
        const foot = spot(m, 0);
        const wide = Math.abs(foot.y - top.y) * 0.22;
        if (py > top.y && py < foot.y && Math.abs(px - (top.x + foot.x) / 2) < wide && top.z < near) [near, best] = [top.z, m.id];
      }
      return best;
    },
    mark(id) {
      if (!world || weapon || id === marked) return;
      const man = id ? world.men.seen.find((m) => m.id === id) : undefined;
      if (!man) return frameTeam();
      const from = marked ? 1 : 0.62;
      marked = id;
      // Not all the way: his comrades stay in the picture.
      goal.x = (man.x - middle.x) * 0.8;
      goal.y = (man.y - middle.y) * 0.8;
      goal.far = Math.max(3.2, goal.far * from);
      goal.height = 1.12;
    },
    toScreen(id) {
      const man = weapon ? undefined : world?.men.seen.find((m) => m.id === id);
      if (!man) return null;
      const p = spot(man, 1.98);
      return p.z > 1 || p.x < 0 || p.y < 0 || p.x > canvas.clientWidth || p.y > canvas.clientHeight ? null : { x: p.x, y: p.y };
    },
    dispose() {
      alive = false;
      for (const [k, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel]] as const) canvas.removeEventListener(k, f as EventListener);
      lens.dispose();
      world?.shadows.dispose();
      world?.ground.bake.dispose();
      renderer.dispose();
    },
  };
}
