import * as THREE from 'three';
import type { Env } from './light.ts';

/**
 * Two shadow pictures seen from the sun. Things that stand still are drawn once into a large one that is kept until the camera has moved
 * far enough. Men, vehicles and other moving things go into a small one every frame.
 */
class SunPicture {
  target: THREE.WebGLRenderTarget;
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 700);
  /** For a flare: the picture is taken from where it burns, so that shadows spread out from it. */
  private lamp = new THREE.PerspectiveCamera(60, 1, 5, 300);
  eye: THREE.Camera = this.camera;
  size: number;
  centre = new THREE.Vector3(1e9, 0, 0);
  radius = 0;
  constructor(size: number) {
    this.size = size;
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    depth.format = THREE.DepthFormat;
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.target = new THREE.WebGLRenderTarget(size, size, {
      depthTexture: depth, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false,
    });
  }
  aim(sun: THREE.Vector3, centre: THREE.Vector3, radius: number, matrix: THREE.Matrix4, params: THREE.Vector4): void {
    const cam = this.camera;
    this.eye = cam;
    const sin = Math.max(sun.y, 0.2);
    const tall = radius * sin + 14;
    Object.assign(cam, { left: -radius, right: radius, top: tall, bottom: -tall, near: 1, far: 640 });
    cam.up.set(0, 1, 0);
    cam.position.copy(centre).addScaledVector(sun, 320);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    // Move in whole dots, otherwise shadow edges crawl while the camera moves.
    const dotX = (radius * 2) / this.size;
    const dotY = (tall * 2) / this.size;
    const inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const origin = new THREE.Vector3(0, 0, 0).applyMatrix4(inv);
    cam.translateX(-((origin.x / dotX - Math.round(origin.x / dotX)) * -dotX));
    cam.translateY(-((origin.y / dotY - Math.round(origin.y / dotY)) * -dotY));
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    params.set(1.2 / this.size, 0.00035 + dotX * 0.0012, 1, Math.max(dotX, dotY));
    this.centre.copy(centre);
    this.radius = radius;
  }
  aimLamp(at: THREE.Vector3, centre: THREE.Vector3, radius: number, matrix: THREE.Matrix4, params: THREE.Vector4): void {
    const cam = this.lamp;
    const far = at.distanceTo(centre);
    cam.fov = Math.min(140, 2 * THREE.MathUtils.radToDeg(Math.atan((radius * 1.05) / Math.max(far * 0.86, 8))));
    cam.near = Math.max(2, far * 0.2);
    cam.far = Math.hypot(far, radius) * 1.7 + 30;
    cam.up.set(0, 0, -1);
    cam.position.copy(at);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const dot = (radius * 2.4) / this.size;
    params.set(1.4 / this.size, 0.0012, 1, dot * 1.6);
    this.eye = cam;
    this.centre.copy(centre);
    this.radius = radius;
  }
}

export class Shadows {
  /** Put shadow versions of still things in the first, of moving things in the second. */
  readonly still = new THREE.Scene();
  readonly moving = new THREE.Scene();
  private a: SunPicture;
  private b: SunPicture;
  private env: Env;
  private lastSun = new THREE.Vector3();
  private byLamp = false;
  dirty = true;
  private spot = new THREE.Vector3();
  /**
   * A thing that stands still has changed here (map metres; reach: its size with its height). What lies outside the kept picture does not matter:
   * the next picture will have it. Each new one costs as much as a third of everything else on the screen.
   */
  touch(x: number, y: number, reach = 14): void {
    if (this.dirty) return;
    if (this.a.eye !== this.a.camera) { this.dirty = true; return; }
    const cam = this.a.camera, p = this.spot.set(x, this.a.centre.y, -y).applyMatrix4(cam.matrixWorldInverse);
    if (Math.abs(p.x) < cam.right + reach && Math.abs(p.y) < cam.top + reach + 10) this.dirty = true;
  }
  /** Called before the still picture is drawn, with the ground it will cover. */
  readonly onStill: ((box: { x0: number; y0: number; x1: number; y1: number }) => void)[] = [];
  constructor(env: Env, quality: 'low' | 'medium' | 'high') {
    this.env = env;
    this.a = new SunPicture(quality === 'low' ? 2048 : 4096);
    this.b = new SunPicture(quality === 'low' ? 1024 : 2048);
    env.uShadeA.value = this.a.target.depthTexture;
    env.uShadeB.value = this.b.target.depthTexture;
    this.still.matrixWorldAutoUpdate = this.moving.matrixWorldAutoUpdate = true;
  }
  /** Radius = half of what the screen shows, in metres. */
  update(renderer: THREE.WebGLRenderer, centre: THREE.Vector3, radius: number): void {
    const sun = this.env.uSunDir.value;
    const lamp = this.env.uLamp.value > 0 ? this.env.uFlarePos.value[0]! : null;
    const from = lamp ? new THREE.Vector3(lamp.x, lamp.y, lamp.z) : null;
    if (!!from !== this.byLamp) {
      this.byLamp = !!from;
      this.dirty = true;
    }
    const old = renderer.getRenderTarget();
    const wanted = radius * 1.35 + 12;
    const moved = this.a.centre.distanceTo(centre);
    if (this.dirty || moved + radius > this.a.radius - 2 || this.a.radius > wanted * 1.7 || sun.angleTo(this.lastSun) > 0.012) {
      if (from) this.a.aimLamp(from, centre, wanted, this.env.uShadeAM.value, this.env.uShadeAP.value);
      else this.a.aim(sun, centre, wanted, this.env.uShadeAM.value, this.env.uShadeAP.value);
      const far = wanted * 1.25;
      for (const f of this.onStill) f({ x0: centre.x - far, x1: centre.x + far, y0: -centre.z - far, y1: -centre.z + far });
      renderer.setRenderTarget(this.a.target);
      renderer.clear();
      renderer.render(this.still, this.a.eye);
      this.lastSun.copy(sun);
      this.dirty = false;
    }
    if (from) this.b.aimLamp(from, centre, radius * 1.04 + 4, this.env.uShadeBM.value, this.env.uShadeBP.value);
    else this.b.aim(sun, centre, radius * 1.04 + 4, this.env.uShadeBM.value, this.env.uShadeBP.value);
    renderer.setRenderTarget(this.b.target);
    renderer.clear();
    renderer.render(this.moving, this.b.eye);
    renderer.setRenderTarget(old);
  }
  dispose(): void {
    this.a.target.dispose();
    this.b.target.dispose();
  }
}

/** For the shadow picture only depth counts. */
export function depthMaterial(vertex: string, uniforms: Record<string, THREE.IUniform> = {}, fragment = 'void main() {}', side: THREE.Side = THREE.DoubleSide,
  defines: Record<string, string | number> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, defines, side, colorWrite: false,
    vertexShader: `precision highp float;\nuniform float uTime;\nuniform vec2 uWind;\n${vertex}`,
    fragmentShader: `precision highp float;\n${fragment}`,
  });
}
