import * as THREE from "three";

// Soft round water droplet — a radial-gradient sprite baked once to a texture.
function dropletTexture(): THREE.Texture {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(235,248,255,0.9)");
  g.addColorStop(0.7, "rgba(200,230,245,0.35)");
  g.addColorStop(1.0, "rgba(200,230,245,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const vert = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  varying float vAlpha;
  void main(){
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (70.0 / -mv.z), 1.0, 26.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const frag = /* glsl */ `
  precision mediump float;
  uniform sampler2D uTex;
  varying float vAlpha;
  void main(){
    vec4 t = texture2D(uTex, gl_PointCoord);
    if (t.a < 0.02) discard;
    gl_FragColor = vec4(vec3(0.93, 0.97, 1.0), t.a * vAlpha);
  }
`;

/** CPU particle spray: droplets fired back + up from the jet nozzles. */
export class SpraySystem {
  points: THREE.Points;
  private n: number;
  private pos: Float32Array;
  private alpha: Float32Array;
  private size: Float32Array;
  private vel: Float32Array;
  private life: Float32Array; // remaining seconds; <=0 = dead
  private maxLife: Float32Array;
  private cursor = 0;
  private acc = 0;
  // emitter mouths (local space). Side-front ones throw visible rooster-tails
  // into the first-person view; stern ones are the jet wash behind.
  private emitters = [
    new THREE.Vector3(-0.85, 0.3, -1.4), // left hull spray — ahead of the lens, rises into view
    new THREE.Vector3(0.85, 0.3, -1.4),  // right hull spray
    new THREE.Vector3(-0.85, 0.3, -1.4),
    new THREE.Vector3(0.85, 0.3, -1.4),
    new THREE.Vector3(0.0, 0.5, 1.6),     // central rooster tail behind
  ];

  constructor(n = 260) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.alpha = new Float32Array(n);
    this.size = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999; // park offscreen

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); // never cull

    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: dropletTexture() } },
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
  }

  private spawn(intensity: number, boost: number) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.n;
    const e = this.emitters[(Math.random() * this.emitters.length) | 0];
    // gentle speed factor — keeps droplets lingering beside the lens instead of
    // rocketing out of view when boosting
    const sf = 0.8 + intensity * 0.4 + boost * 0.3;
    this.pos[i * 3] = e.x + (Math.random() - 0.5) * 0.3;
    this.pos[i * 3 + 1] = e.y + Math.random() * 0.15;
    this.pos[i * 3 + 2] = e.z + (Math.random() - 0.5) * 0.3;
    const isSide = e.z < 0.5; // hull mouths (ahead/beside the rider) vs. stern jet
    if (isSide) {
      const out = Math.sign(e.x || Math.random() - 0.5);
      this.vel[i * 3] = out * (0.3 + Math.random() * 0.8) * sf;           // gentle outward
      this.vel[i * 3 + 1] = (2.2 + Math.random() * 1.8) * (0.7 + boost * 0.4); // rise into view
      this.vel[i * 3 + 2] = (0.8 + Math.random() * 1.3) * sf;             // drift back past lens
    } else {
      this.vel[i * 3] = (Math.random() - 0.5) * 1.6 * sf;
      this.vel[i * 3 + 1] = (1.8 + Math.random() * 2.0) * (0.7 + boost * 0.4);
      this.vel[i * 3 + 2] = (2.0 + Math.random() * 2.5) * sf;             // rooster tail back
    }
    this.maxLife[i] = 0.4 + Math.random() * 0.4;
    this.life[i] = this.maxLife[i];
    this.size[i] = 1.4 + Math.random() * 2.6 + boost * 1.4;
  }

  /** intensity 0..1 (speed ratio); boost 0..1. */
  update(dt: number, intensity: number, boost: number) {
    // emit — more droplets the faster you go
    const rate = (8 + intensity * 100 + boost * 80);
    this.acc += rate * dt;
    let budget = Math.min(this.acc | 0, 30);
    this.acc -= budget;
    while (budget-- > 0) this.spawn(intensity, boost);

    // integrate
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 11.0 * dt; // gravity
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < -0.25) { this.life[i] = 0; this.alpha[i] = 0; continue; }
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.alpha[i] = t * t; // fade out
    }

    const g = this.points.geometry;
    (g.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("aAlpha") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("aSize") as THREE.BufferAttribute).needsUpdate = true;
  }
}
