import * as THREE from 'three';

/** A long lens with the aperture wide open: what stands in the focus is sharp, what lies behind it melts away. For the army screen. */
export class Lens {
  private target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private uniforms = {
    uPicture: { value: this.target.texture }, uDepth: { value: this.target.depthTexture }, uSize: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2() },
    /** Nearest and furthest metre that are quite sharp, largest blur as a share of the height of the picture. */
    uFocus: { value: new THREE.Vector3() },
  };
  constructor() {
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.uniforms,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
precision highp float;
uniform sampler2D uPicture, uDepth;
uniform vec2 uSize, uClip;
uniform vec3 uFocus;
layout(location = 0) out vec4 o;
float away(vec2 q) { float z = textureLod(uDepth, q, 0.0).r * 2.0 - 1.0; return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - z * (uClip.y - uClip.x)); }
/** Radius of the blur in pixels at a distance. */
float soft(float d) { return clamp(max((d - uFocus.y) / d, (uFocus.x - d) / uFocus.x * 0.7), 0.0, 1.0) * uFocus.z * uSize.y; }
void main() {
  vec2 q = gl_FragCoord.xy / uSize;
  float d = away(q), r = soft(d);
  // Four places in the pixel, because the picture has more points than the screen.
  vec2 half1 = 0.27 / uSize;
  vec3 c = (textureLod(uPicture, q + half1, 0.0).rgb + textureLod(uPicture, q - half1, 0.0).rgb + textureLod(uPicture, q + vec2(half1.x, -half1.y), 0.0).rgb + textureLod(uPicture, q + vec2(-half1.x, half1.y), 0.0).rgb) * 0.25;
  if (r > 0.6) {
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318;
    vec3 sum = c * c; float w = 1.0;
    for (int i = 0; i < 44; i++) {
      float k = sqrt((float(i) + 0.5) / 44.0), a = float(i) * 2.399963 + turn;
      vec2 p = q + vec2(cos(a), sin(a)) * k * r / uSize;
      // Sharp things in front must not bleed into the soft ground behind them.
      float s = soft(away(p)), v = smoothstep(k * r - 1.0, k * r + 0.5, s + 0.25);
      vec3 e = textureLod(uPicture, p, 0.0).rgb;
      sum += e * e * v; w += v;
    }
    c = sqrt(sum / w);
  }
  o = vec4(c, 1.0);
}`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }
  prepare(renderer: THREE.WebGLRenderer): Promise<unknown> { return renderer.compileAsync(this.scene, this.camera); }
  /** Points of the picture that is drawn first: half as large again as the screen, because straps, buttons and the rims of helmets are thinner than a pixel. */
  size(renderer: THREE.WebGLRenderer): THREE.Vector2 {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    return size.x * size.y < 1.9e6 ? size.multiplyScalar(1.5).round() : size;
  }
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sharp: [number, number], blur: number): void {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const { x: w, y: h } = this.size(renderer);
    if (w !== this.target.width || h !== this.target.height) this.target.setSize(w, h);
    this.uniforms.uSize.value.copy(size);
    this.uniforms.uClip.value.set(camera.near, camera.far);
    this.uniforms.uFocus.value.set(sharp[0], sharp[1], blur);
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
  dispose(): void {
    this.target.depthTexture?.dispose();
    this.target.dispose();
  }
}
