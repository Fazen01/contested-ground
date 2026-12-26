import * as THREE from 'three';
import type { BattleMap, BattleScene, LineFeature, RenderModule, SideView, SoldierView, Vec2 } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';

/**
 * PLACEHOLDER so that the game runs from day one. Area B replaces the look completely (docs/PLAN.md section 7).
 * Keep the exports. World to Three.js: (x, h, -y).
 */
function groundHeight(map: BattleMap, x: number, y: number): number {
  const g = map.ground;
  const cx = clamp(x / g.cell, 0, g.cols - 1.001);
  const cy = clamp(y / g.cell, 0, g.rows - 1.001);
  const c = Math.floor(cx);
  const r = Math.floor(cy);
  const fx = cx - c;
  const fy = cy - r;
  const at = (cc: number, rr: number) => g.h[rr * g.cols + cc] ?? 0;
  return (at(c, r) * (1 - fx) + at(c + 1, r) * fx) * (1 - fy) + (at(c, r + 1) * (1 - fx) + at(c + 1, r + 1) * fx) * fy;
}

const SURFACE_COLOURS = [
  0x5d7038, 0x667a3a, 0x8f7a56, 0x77736b, 0x846f4c, 0x6e5638, 0xb79a4c, 0x587036, 0x474f2b, 0x5a4934, 0x4c6b6a, 0x2f4f58,
  0x7d766b, 0x8b8372, 0xb7a477, 0xdfe5ea, 0xe9eef2, 0xb5cad3, 0x5c6f3a, 0x56663a, 0xa58d52, 0x6f7d3a,
];

function buildGround(map: BattleMap): THREE.Mesh {
  const pixels = new Uint8Array(map.width * map.height * 4);
  const colour = new THREE.Color();
  for (let i = 0; i < map.surface.length; i++) {
    colour.setHex(SURFACE_COLOURS[map.surface[i]!] ?? 0xff00ff, THREE.NoColorSpace);
    pixels.set([colour.r * 255, colour.g * 255, colour.b * 255, 255], i * 4);
  }
  const texture = new THREE.DataTexture(pixels, map.width, map.height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const g = map.ground;
  const geometry = new THREE.BufferGeometry();
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      pos.push(c * g.cell, g.h[r * g.cols + c]!, -r * g.cell);
      uv.push((c * g.cell) / map.width, (r * g.cell) / map.height);
      if (c < g.cols - 1 && r < g.rows - 1) {
        const a = r * g.cols + c;
        index.push(a, a + 1, a + g.cols, a + 1, a + g.cols + 1, a + g.cols);
      }
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture }));
  mesh.receiveShadow = true;
  return mesh;
}

function buildLine(map: BattleMap, line: LineFeature, material: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  let along = 0;
  for (let i = 0; i + 1 < line.points.length; i++) {
    const a = line.points[i]!;
    const b = line.points[i + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    for (let s = 0; s < length; s += 2) {
      const mid = along + s + 1;
      if (line.gaps.some((g) => mid > g.from && mid < g.to)) continue;
      const x = a.x + ((b.x - a.x) * (s + 1)) / length;
      const y = a.y + ((b.y - a.y) * (s + 1)) / length;
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.05, line.height, line.width), material);
      box.position.set(x, groundHeight(map, x, y) + line.height / 2, -y);
      box.rotation.y = Math.atan2(b.y - a.y, b.x - a.x);
      box.castShadow = box.receiveShadow = true;
      group.add(box);
    }
    along += length;
  }
  return group;
}

export const render: RenderModule = {
  async createBattleScene(canvas, map, quality): Promise<BattleScene> {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    renderer.setPixelRatio(quality === 'low' ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b1d17);
    scene.add(new THREE.HemisphereLight(0xcfdcf0, 0x4a4632, 1.1));
    const sun = new THREE.DirectionalLight(0xffe2b0, 3.2);
    sun.position.set(map.width / 2 - 160, 130, -map.height / 2 + 90);
    sun.target.position.set(map.width / 2, 0, -map.height / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const half = Math.max(map.width, map.height) * 0.72;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 700 });
    scene.add(sun, sun.target, buildGround(map));
    const leaf = new THREE.MeshLambertMaterial({ color: 0x3f5425 });
    const stone = new THREE.MeshLambertMaterial({ color: 0x8d8674 });
    for (const line of map.lines) scene.add(buildLine(map, line, leaf));
    for (const t of map.trees) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(t.crown, 1), leaf);
      crown.position.set(t.at.x, groundHeight(map, t.at.x, t.at.y) + t.height - t.crown, -t.at.y);
      crown.castShadow = true;
      scene.add(crown);
    }
    for (const b of map.buildings) {
      const shape = new THREE.Shape(b.outline.map((p) => new THREE.Vector2(p.x, p.y)));
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: b.storeys * b.storeyHeight, bevelEnabled: false }), stone);
      body.rotation.x = -Math.PI / 2;
      body.position.y = groundHeight(map, b.outline[0]!.x, b.outline[0]!.y);
      body.castShadow = body.receiveShadow = true;
      scene.add(body);
    }
    const men = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 1.1, 3, 8), new THREE.MeshLambertMaterial(), 1024);
    men.castShadow = true;
    men.frustumCulled = false;
    scene.add(men);

    const camera = new THREE.PerspectiveCamera(30, 1, 1, 3000);
    const cam: BattleScene['camera'] = { centre: { x: map.width / 2, y: map.height / 2 }, width: 140, tilt: 15, turn: 0 };
    const previous = new Map<string, { from: Vec2; to: Vec2; tick: number }>();
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const colour = new THREE.Color();
    const ray = new THREE.Raycaster();
    let fps = 60;
    let latest: SideView | null = null;

    const placeCamera = () => {
      const distance = cam.width / camera.aspect / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const tilt = THREE.MathUtils.degToRad(clamp(cam.tilt, 0, 35));
      const h = groundHeight(map, cam.centre.x, cam.centre.y);
      camera.position.set(
        cam.centre.x - Math.sin(cam.turn) * Math.sin(tilt) * distance, h + Math.cos(tilt) * distance,
        -(cam.centre.y - Math.cos(cam.turn) * Math.sin(tilt) * distance));
      camera.up.set(Math.sin(cam.turn), 0, -Math.cos(cam.turn));
      camera.lookAt(cam.centre.x, h, -cam.centre.y);
      camera.updateMatrixWorld();
    };
    const resize = () => {
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    const drawMan = (i: number, s: SoldierView, tint: number, tick: number, blend: number) => {
      const p = previous.get(s.id);
      if (!p) previous.set(s.id, { from: s.at, to: s.at, tick });
      else if (p.tick !== tick) Object.assign(p, { from: p.to, to: s.at, tick });
      const q = previous.get(s.id)!;
      const x = q.from.x + (q.to.x - q.from.x) * blend;
      const y = q.from.y + (q.to.y - q.from.y) * blend;
      const lying = s.posture === 'prone' || s.health === 'down' || s.health === 'dead';
      euler.set(lying ? Math.PI / 2 : 0, -s.heading, 0, 'YXZ');
      quaternion.setFromEuler(euler);
      matrix.compose(new THREE.Vector3(x, groundHeight(map, x, y) + s.lift + (lying ? 0.28 : s.posture === 'crouch' ? 0.6 : 0.85), -y),
        quaternion, new THREE.Vector3(1, s.posture === 'crouch' && !lying ? 0.7 : 1, 1));
      men.setMatrixAt(i, matrix);
      men.setColorAt(i, colour.setHex(s.health === 'fit' ? tint : 0x5a3a30));
    };

    return {
      camera: cam,
      overlay: { selected: [], paths: [], zones: [] },
      draw(view, blend, dt) {
        latest = view;
        let i = 0;
        for (const t of view.own) for (const s of t.soldiers) drawMan(i++, s, t.side === 'allied' ? 0x6d7347 : 0x66706b, view.tick, blend);
        for (const c of view.contacts) if (c.team) for (const s of c.team.soldiers) drawMan(i++, s, c.team.side === 'allied' ? 0x6d7347 : 0x66706b, view.tick, blend);
        men.count = i;
        men.instanceMatrix.needsUpdate = true;
        if (men.instanceColor) men.instanceColor.needsUpdate = true;
        placeCamera();
        renderer.render(scene, camera);
        if (dt > 0) fps += (1 / dt - fps) * 0.05;
      },
      play() {},
      pick(px, py) {
        const ndc = new THREE.Vector2((px / canvas.clientWidth) * 2 - 1, -(py / canvas.clientHeight) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(scene.children, true).find((h) => h.object !== men);
        if (!hit) return null;
        const at = { x: hit.point.x, y: -hit.point.z };
        const near = latest?.own.find((t) => t.soldiers.some((s) => Math.hypot(s.at.x - at.x, s.at.y - at.y) < 2.5));
        return near ? { at, team: near.id } : { at };
      },
      toScreen(at, lift = 0) {
        const v = new THREE.Vector3(at.x, groundHeight(map, at.x, at.y) + lift, -at.y).project(camera);
        return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight };
      },
      resize,
      stats: () => ({ fps, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
      dispose: () => renderer.dispose(),
    };
  },
  async createTeamStage() {
    return { show() {}, showWeapon() {}, pick: () => null, dispose() {} };
  },
};
