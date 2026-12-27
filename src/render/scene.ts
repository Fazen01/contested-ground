import * as THREE from 'three';
import type { BattleMap, BattleScene, Quality, SideView } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { Buildings } from './buildings/buildings.ts';
import { mineSpots } from './buildings/mines.ts';
import { groundHeight } from './core/height.ts';
import type { Air } from './core/light.ts';
import { airOf, createEnv, setLight } from './core/light.ts';
import { Meter } from './core/perf.ts';
import { Shadows, depthMaterial } from './core/shadows.ts';
import { Aircraft } from './effects/aircraft.ts';
import { Crows } from './effects/crows.ts';
import { Effects } from './effects/effects.ts';
import { WeatherShow } from './effects/weather.ts';
import { createGround } from './ground/ground.ts';
import { loadLooks } from './ground/looks.ts';
import { Men, loadMen } from './men/men.ts';
import { Overlay } from './overlay.ts';
import { loadLeaves } from './plants/leaves.ts';
import { Plants } from './plants/plants.ts';
import { Vehicles, loadVehicles } from './vehicles/vehicles.ts';

export async function createBattleScene(canvas: HTMLCanvasElement, map: BattleMap, quality: Quality): Promise<BattleScene> {
  // Only for reviewing pictures: ?hour=9.5&weather=rain&tilt=25&at=120,80&width=60
  const review = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
  // Low draws a third fewer pixels than the screen has, each once instead of with smoothed edges, and lighter trees.
  const sharpest = Math.min(window.devicePixelRatio, { low: 1, medium: 1.25, high: 1.5 }[quality]) * (quality === 'low' ? 0.82 : 1);
  renderer.setPixelRatio(sharpest);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const meter = review.has('perf') ? new Meter(renderer) : null;
  meter?.note('scene begun');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14150f);
  const env = createEnv();
  env.uBounds.value.set(0, -map.height, map.width, 0);
  setLight(env, 6, 'clear', map.season);
  const shadows = new Shadows(env, quality);
  // Everything is built where it stands, and what moves is moved by its shader. Only aircraft have a place of their own, and they say so themselves.
  for (const s of [scene, shadows.still, shadows.moving]) s.matrixWorldAutoUpdate = false;
  const ground = createGround(map, env, await loadLooks(), review.has('rough') ? 2 : quality === 'low' ? 4 : 8, review.has('rough') ? 0 : 5);
  scene.add(ground.mesh);
  /** What belongs to what, only for measuring. */
  const parts = new Map<THREE.Object3D, string>();
  const named = (name: string) => { for (const o of scene.children) if (!parts.has(o)) parts.set(o, name); };
  named('ground');
  const groundShade = depthMaterial('void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }');
  for (const g of ground.geometries) shadows.still.add(new THREE.Mesh(g, groundShade));

  // Snow and thaw belong to the campaign in Ukraine.
  const eastern = map.season === 'winter' || map.season === 'thaw';
  const men = new Men(map, env, scene, shadows, await loadMen(eastern));
  named('men');
  const vehicles = new Vehicles(map, env, scene, shadows, await loadVehicles(eastern));
  named('vehicles');
  const leaves = await loadLeaves();
  const plants = new Plants(map, env, scene, shadows, leaves, 1.3, quality);
  named('leaves');
  const puffs = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}textures/puffs.png`);
  puffs.colorSpace = THREE.NoColorSpace;
  const effects = new Effects(map, env, scene, puffs);
  named('effects');
  const crows = new Crows(map, env, scene, shadows);
  named('crows');
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  const aircraft = new Aircraft(map, env, scene, shadows, camera);
  named('aircraft');
  const weatherShow = new WeatherShow(map, env, scene, quality);
  named('weather');
  const overlay = new Overlay(map, env, scene);
  named('marks');
  const wishes: BattleScene['overlay'] = { selected: [], paths: [], zones: [] };
  const buildings = new Buildings(map, env, scene, shadows, await loadLooks());
  named('houses');

  const partOf = (o: THREE.Object3D): string => {
    let top = o;
    while (top.parent && top.parent !== scene) top = top.parent;
    return o.name || (parts.get(top) ?? 'later things');
  };
  const cam: BattleScene['camera'] = { centre: { x: map.width / 2, y: map.height / 2 }, width: 140, tilt: 15, turn: 0 };
  const ray = new THREE.Raycaster();
  let fps = 60;
  let latest: SideView | null = null;
  let first = true;
  let light = '';
  let air: Air | undefined;
  let airTick = 0;
  let stills = 0;
  let pace = 4;
  /** The pace at which a picture came late the last time. */
  let most = 14;
  let lastDraw = 0;
  let busy = false;

  const placeCamera = () => {
    const distance = cam.width / camera.aspect / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tilt = THREE.MathUtils.degToRad(clamp(cam.tilt, 0, 35));
    const h = groundHeight(map, cam.centre.x, cam.centre.y);
    camera.position.set(
      cam.centre.x - Math.sin(cam.turn) * Math.sin(tilt) * distance, h + Math.cos(tilt) * distance,
      -(cam.centre.y - Math.cos(cam.turn) * Math.sin(tilt) * distance));
    camera.up.set(Math.sin(cam.turn), 0, -Math.cos(cam.turn));
    camera.near = Math.max(1, distance * 0.35);
    camera.far = distance * 2.2 + 100;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.centre.x, h, -cam.centre.y);
    camera.updateMatrixWorld();
  };
  /** Shell holes and burnt ground are painted into the ground, each only once. */
  const known = new Set<string>();
  const marks = (scars: SideView['scars']) => {
    if (scars.trenches.length > dug) {
      ground.bake.addTrenches(scars.trenches.slice(dug));
      dug = scars.trenches.length;
    }
    // Tracks from earlier battles. Those of this battle are painted while the vehicles drive.
    if (!old) {
      old = true;
      ground.bake.addMarks(scars.tracks.filter((t) => t.length > 1).map((points) => ({ kind: 'tracks' as const, points, width: 0.42, gauge: 2.2, strength: 0.42 })));
    }
    if (scars.craters.length === counted) return;
    counted = scars.craters.length;
    const fresh = scars.craters.filter((c) => !known.has(`${c.at.x},${c.at.y}`) && known.add(`${c.at.x},${c.at.y}`));
    ground.bake.addMarks(fresh.map((c) => ({ kind: 'crater' as const, at: c.at, radius: c.radius })));
  };
  /** Earth that was dug up to lay mines. It stays when the mines have been lifted. */
  const dugFor = new Set<string>();
  const mines = (list: NonNullable<SideView['mines']>) => {
    buildings.mines(list);
    const fresh = list.filter((m) => !dugFor.has(`${m.at.x},${m.at.y}`) && dugFor.add(`${m.at.x},${m.at.y}`));
    ground.bake.addMarks(fresh.flatMap((m) => mineSpots(m).map((at) => ({ kind: 'bare' as const, at, radius: 0.55 }))));
  };
  let counted = -1;
  let dug = 0;
  let old = false;
  /** The piece of flat ground on the screen. */
  const visible = () => {
    const h = groundHeight(map, cam.centre.x, cam.centre.y);
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const v = new THREE.Vector3();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      v.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      const t = (h - camera.position.y) / Math.min(v.y, -0.05);
      const px = camera.position.x + v.x * t;
      const py = -(camera.position.z + v.z * t);
      box.x0 = Math.min(box.x0, px);
      box.x1 = Math.max(box.x1, px);
      box.y0 = Math.min(box.y0, py);
      box.y1 = Math.max(box.y1, py);
    }
    return box;
  };
  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    env.uScreen.value.set(renderer.domElement.width, renderer.domElement.height);
  };
  resize();
  // Shaders are prepared before the first picture, side by side, so that the loading screen stays alive.
  meter?.note('built');
  // Windows works through them in this order.
  const things = [renderer.compileAsync(scene, camera), renderer.compileAsync(shadows.still, camera), renderer.compileAsync(shadows.moving, camera)];
  const earth = ground.bake.prepare(renderer);
  void earth.rest.then(() => meter?.note('all of the ground ready'));
  await Promise.all([...things, earth.must]);
  meter?.note('must-haves ready');
  // The programs of the single surfaces may come later: until then a field shows its average colour.
  await Promise.race([earth.rest, new Promise((r) => { setTimeout(r, 2500); })]);
  meter?.note('shaders ready');

  /** When the graphics card cannot follow, the picture gets a little softer instead of slower, and sharp again when there is time to spare. */
  let level = 0;
  let slow = 0;
  let quick = 0;
  let calm = 4;
  let sharpen: (() => void) | null = null;
  let drawn = performance.now();
  const keepUp = (step: number): void => {
    // Real time between two pictures. The time the battle gets is capped, so it cannot tell how slow a picture is.
    const dt = Math.min((performance.now() - drawn) / 1000, 0.5);
    drawn = performance.now();
    if (step <= 0 || review.has('still') || meter || document.hidden) return;
    calm = Math.max(0, calm - dt);
    slow = dt > 1 / 45 ? slow + dt : Math.max(0, slow - dt * 2);
    quick = dt < 1 / 57 ? quick + dt : Math.max(0, quick - dt * 4);
    const next = slow > 1.5 ? Math.min(3, level + (dt >= 1 / 22 ? 2 : 1)) : quick > 25 ? Math.max(0, level - 1) : level;
    if (calm > 0 || next === level) return;
    level = next;
    slow = quick = 0;
    calm = 3;
    // A new size empties the canvas, so it waits for the next picture, or there would be a black flash.
    sharpen = () => {
      renderer.setPixelRatio(sharpest * [1, 0.86, 0.74, 0.64][level]!);
      resize();
    };
  };

  return {
    get blood() { return men.blood.show; },
    set blood(v) { men.blood.show = v !== false; },
    camera: cam,
    overlay: wishes,
    draw(view, blend, dt) {
      // For pictures: the second one is as good as any later one, and here each takes seconds.
      if (review.has('still') && stills++ > 1) return;
      latest = view;
      sharpen?.();
      sharpen = null;
      renderer.info.reset();
      const hour = Number(review.get('hour') ?? view.hour);
      const asked = review.get('weather') as SideView['weather'] | null;
      const want = airOf(asked ?? view.weather, review.has('mist') ? Number(review.get('mist')) : asked ? undefined : view.mist);
      // The rules let a fog lift in steps of half a minute. For the eye it goes on all the time.
      const since = (view.tick - airTick) / 10;
      if (!air || since < 0 || since > 90) air = want;
      else if (since > 0) for (const k of Object.keys(air) as (keyof Air)[]) air[k] += (want[k] - air[k]) * (1 - Math.exp(-since / 16));
      airTick = view.tick;
      const key = `${Math.round(hour * 60)}${Object.values(air).map((v) => Math.round(v * 150))}`;
      // A flare changes the light for as long as it burns, so start from the plain night every time.
      if (key !== light || env.uLamp.value > 0) {
        light = key;
        setLight(env, hour, air, map.season);
      }
      if (review.has('tilt') || review.has('width') || review.has('at')) {
        if (review.has('tilt')) cam.tilt = Number(review.get('tilt'));
        if (review.has('width')) cam.width = Number(review.get('width'));
        const at = review.get('at')?.split(',').map(Number);
        if (at?.length === 2) cam.centre = { x: at[0]!, y: at[1]! };
      }
      meter?.cpu('camera');
      env.uTime.value += dt;
      placeCamera();
      const box = visible();
      const perPixel = cam.width / renderer.domElement.width;
      meter?.cpu('vehicles');
      vehicles.update(view, blend, perPixel, box, (at, speed) => effects.dust(at, speed));
      ground.bake.addMarks(vehicles.takeMarks());
      meter?.cpu('men');
      men.update(view, blend, perPixel, box, vehicles.posts, wishes.selected, renderer.domElement.width / Math.max(1, canvas.clientWidth));
      ground.bake.addMarks(men.takeTrails().map(({ points, snow, crawl }) => (snow ? { kind: 'steps' as const, points, width: 0.8, strength: 1, crawl } : { kind: 'trod' as const, points, width: 0.75, strength: 0.95 })));
      meter?.cpu('houses');
      const inside = new Map<string, number>();
      for (const t of view.own) for (const s of t.soldiers) if (s.inBuilding && s.health !== 'dead') inside.set(s.inBuilding, Math.max(inside.get(s.inBuilding) ?? 0, s.lift));
      buildings.update(inside, view.scars, first ? 0 : dt, effects.blazes.burnt, perPixel);
      meter?.cpu('effects');
      effects.update(view, blend, box, (id) => buildings.flue(id));
      ground.bake.addMarks(effects.takeMarks());
      crows.update(view, blend, box, perPixel);
      aircraft.update(view, blend);
      weatherShow.update(air, hour, box, perPixel);
      meter?.cpu('ground');
      meter?.gpu('painting the ground');
      marks(view.scars);
      mines(view.mines ?? []);
      // Painting the ground takes only as much time as is left over: more steps as long as the pictures come in time, fewer at once when one was late.
      const now = performance.now();
      // It remembers the pace that was too much and stays below it, and only tries more every few seconds. Otherwise a picture would be lost again and again.
      if (busy && now - lastDraw > 20) {
        most = Math.max(1.5, pace * 0.75);
        pace = Math.max(1, pace * 0.6);
      } else {
        most = Math.min(14, most + 0.02);
        if (busy) pace = Math.min(most, pace + 0.35);
      }
      lastDraw = now;
      // How fine the ground is painted follows the zoom alone. If it followed the sharpness of the picture, a slow computer would have to paint everything again.
      busy = ground.bake.update(renderer, box, cam.width / Math.max(1, canvas.clientWidth * sharpest), first ? 'all' : pace, dt || 0.016) > 0;
      const paintCalls = renderer.info.render.calls;
      meter?.gpu(null);
      meter?.cpu('plants');
      plants.hurt(view.scars);
      plants.update(box, perPixel, [...men.spots(), ...vehicles.seen.map((v) => ({ x: v.x, y: v.y, reach: v.length * 0.5 + 0.9 }))],
        [...men.casters(), ...vehicles.seen.map((v) => ({ x: v.x, y: v.y, up: 0, tall: 3.2, reach: v.length * 0.5 + 2.6 })), ...crows.casters(), ...aircraft.casters()], first ? 0 : dt);
      meter?.cpu('marks');
      overlay.update((x, y) => men.banks.at(x, y), wishes, men.seen, vehicles.seen, perPixel, dt);
      const painted = paintCalls;
      const h = groundHeight(map, cam.centre.x, cam.centre.y);
      const centre = new THREE.Vector3((box.x0 + box.x1) / 2, h, -(box.y0 + box.y1) / 2);
      meter?.cpu('shadows');
      meter?.gpu('shadows');
      shadows.update(renderer, centre, Math.hypot(box.x1 - box.x0, box.y1 - box.y0) / 2);
      meter?.cpu('drawing');
      meter?.gpu(null);
      meter?.watch(scene, partOf);
      meter?.watch(shadows.moving, () => 'moving shadows');
      meter?.watch(shadows.still, () => 'still shadows');
      renderer.render(scene, camera);
      meter?.done(`${renderer.domElement.width}x${renderer.domElement.height} ${quality} ${renderer.info.render.calls} calls ${Math.round(renderer.info.render.triangles / 1000)}k triangles`);
      if (first) meter?.note('first picture');
      first = false;
      if (review.has('still')) canvas.dataset['cost'] = `${renderer.info.render.calls - painted} draws, ${Math.round(renderer.info.render.triangles / 1000)}k triangles, painting ${painted}`;
      if (dt > 0) fps += (1 / dt - fps) * 0.05;
      keepUp(dt);
    },
    play(events) {
      effects.play(events, (id, weapon) => vehicles.shot(id, weapon) ?? men.shot(id));
      for (const e of events) {
        if (e.type === 'explosion') crows.scare(e.at, 150);
        else if (e.type === 'shot') crows.scare(e.from, 55);
        else if (e.type === 'aircraft') aircraft.come(e);
      }
    },
    pick(px, py) {
      const ndc = new THREE.Vector2((px / canvas.clientWidth) * 2 - 1, -(py / canvas.clientHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(ground.mesh, true)[0];
      if (!hit) return null;
      const at = { x: hit.point.x, y: -hit.point.z };
      // Men are small, so the nearest one within 14 pixels counts.
      let best = 14;
      let team: string | undefined;
      let own = true;
      for (const m of men.seen) {
        const v = new THREE.Vector3(m.x, m.h + 0.6, -m.y).project(camera);
        const d = Math.hypot(((v.x + 1) / 2) * canvas.clientWidth - px, ((1 - v.y) / 2) * canvas.clientHeight - py);
        if (d < best) [best, team, own] = [d, m.team, m.own];
      }
      const building = buildings.at(at);
      const place = building ? { at, building } : { at };
      for (const v of vehicles.seen) {
        if (!v.team || Math.hypot(v.x - at.x, v.y - at.y) > v.length * 0.5) continue;
        [team, own] = [v.team, v.own];
      }
      if (!team) return place;
      if (own) return { ...place, team };
      const contact = latest?.contacts.find((c) => c.team?.id === team)?.id;
      return contact ? { ...place, contact } : place;
    },
    toScreen(at, lift = 0) {
      const v = new THREE.Vector3(at.x, groundHeight(map, at.x, at.y) + lift, -at.y).project(camera);
      return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight };
    },
    resize,
    stats: () => ({ fps, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose: () => {
      meter?.dispose();
      shadows.dispose();
      ground.bake.dispose();
      renderer.dispose();
    },
  };
}
