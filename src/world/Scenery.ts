import * as THREE from "three";

export const CANAL_HALF = 11;     // half-width of navigable water (metres)
const WALL_H = 3.2;
const SEG_LEN = 44;               // length of one wall segment
const SEG_COUNT = 10;             // pooled segments each side
const VIEW_AHEAD = SEG_LEN * SEG_COUNT;

/** Sunset sky dome — uses an equirectangular photo when supplied, else a gradient shader. */
function makeSky(tex?: THREE.Texture): THREE.Mesh {
  if (tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const geo = new THREE.SphereGeometry(900, 48, 32);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    return m;
  }
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x1b3a6b) },
      uMid: { value: new THREE.Color(0xff9d5c) },
      uBot: { value: new THREE.Color(0xffd9a0) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.42, -1).normalize() },
      uSun: { value: new THREE.Color(0xfff2d0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uTop,uMid,uBot,uSun,uSunDir;
      void main(){
        float h = clamp(vDir.y*0.5+0.5, 0.0, 1.0);
        vec3 col = h > 0.5 ? mix(uMid,uTop,(h-0.5)*2.0) : mix(uBot,uMid,h*2.0);
        float sun = pow(max(dot(normalize(vDir), uSunDir),0.0), 60.0);
        float halo = pow(max(dot(normalize(vDir), uSunDir),0.0), 6.0);
        col += uSun*sun*1.4 + uSun*halo*0.25;
        gl_FragColor = vec4(col,1.0);
      }
    `,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

function concrete(c: number) {
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0.0 });
}

/** One wall + walkway + railing segment, reused as the player advances. */
function makeWallSegment(side: number, wallMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const x = side * (CANAL_HALF + 0.4);

  // main concrete wall (AI concrete texture when available)
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, WALL_H, SEG_LEN), wallMat);
  wall.position.set(x, WALL_H / 2 - 1.1, 0);
  wall.castShadow = true;
  g.add(wall);

  // waterline stain strip
  const stain = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.4, SEG_LEN), concrete(0x4a5a50));
  stain.position.set(x, -0.9, 0);
  g.add(stain);

  // top walkway
  const walk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, SEG_LEN), concrete(0x9aa0a4));
  walk.position.set(x + side * 1.9, WALL_H - 1.25, 0);
  g.add(walk);

  // railing posts + rail
  const railMat = concrete(0xb9c0c4);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, SEG_LEN), railMat);
  rail.position.set(x + side * 0.1, WALL_H - 0.2, 0);
  g.add(rail);
  for (let i = -2; i <= 2; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), railMat);
    post.position.set(x + side * 0.1, WALL_H - 0.6, i * (SEG_LEN / 5));
    g.add(post);
  }

  // a couple of palm-ish trees + a lamp on the walkway
  for (let i = 0; i < 2; i++) {
    const z = (i - 0.5) * (SEG_LEN / 2);
    const tree = makeTree();
    tree.position.set(x + side * 3.2, WALL_H - 1.2, z + (side * 7));
    g.add(tree);
  }
  const lamp = makeLamp();
  lamp.position.set(x + side * 0.4, WALL_H - 1.1, SEG_LEN * 0.25 * side);
  g.add(lamp);

  return g;
}

function makeTree(): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 }));
  trunk.position.y = 1.1;
  g.add(trunk);
  const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0),
    new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 1, flatShading: true }));
  leaf.position.y = 2.4; leaf.scale.y = 0.8;
  g.add(leaf);
  return g;
}

function makeLamp(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3, 6),
    new THREE.MeshStandardMaterial({ color: 0x33383c, roughness: 0.8 }));
  pole.position.y = 1.5; g.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffcf6a, emissiveIntensity: 1.4 }));
  head.position.y = 3; g.add(head);
  return g;
}

/** Tol Becakayu — elevated toll road: box girder on single-column piers with
 *  hammerhead caps, jersey crash barriers, asphalt + lane marking, green gantry. */
function makeFlyover(): THREE.Group {
  const g = new THREE.Group();
  const span = (CANAL_HALF + 10) * 2;
  const DW = 10; // deck width (along the river / z)

  // --- box girder: top slab + tapered box underneath ---
  const slab = new THREE.Mesh(new THREE.BoxGeometry(span, 0.7, DW), concrete(0x9aa0a4));
  slab.position.y = 8.5; slab.castShadow = true; slab.receiveShadow = true; g.add(slab);
  const box = new THREE.Mesh(new THREE.BoxGeometry(span, 1.5, DW - 3.2), concrete(0x727981));
  box.position.y = 7.55; box.castShadow = true; g.add(box);
  const boxBot = new THREE.Mesh(new THREE.BoxGeometry(span, 0.5, DW - 5.6), concrete(0x5b626a));
  boxBot.position.y = 6.65; g.add(boxBot);

  // --- asphalt deck surface + dashed centre line (along x) ---
  const asphalt = new THREE.Mesh(new THREE.BoxGeometry(span, 0.08, DW - 1.4),
    new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.95 }));
  asphalt.position.y = 8.9; g.add(asphalt);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd9c23a, emissive: 0x3a3310, emissiveIntensity: 0.3, roughness: 0.6 });
  for (let x = -span / 2 + 3; x < span / 2 - 3; x += 6) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.22), lineMat);
    dash.position.set(x, 8.95, 0); g.add(dash);
  }

  // --- jersey (crash) barriers both edges ---
  const jMat = concrete(0xb7bdc1);
  for (const dz of [1, -1]) {
    const jersey = new THREE.Mesh(new THREE.BoxGeometry(span, 0.95, 0.55), jMat);
    jersey.position.set(0, 9.35, dz * (DW / 2 - 0.5)); jersey.castShadow = true; g.add(jersey);
  }

  // --- single-column piers with hammerhead caps ---
  const colMat = concrete(0x7c838a);
  const capMat = concrete(0x6a7177);
  for (const px of [-span * 0.3, 0, span * 0.3]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.5, 6.4, 14), colMat);
    col.position.set(px, 3.2, 0); col.castShadow = true; g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.9, DW - 2.2), capMat);
    cap.position.set(px, 6.25, 0); cap.castShadow = true; g.add(cap);
  }

  // --- green directional gantry sign facing oncoming traffic (+z toward player) ---
  const signGrp = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x1f7a3d, emissive: 0x0e3f20, emissiveIntensity: 0.35, roughness: 0.5 }));
  signGrp.add(panel);
  const border = new THREE.Mesh(new THREE.BoxGeometry(7.3, 2.5, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xeef3f0, roughness: 0.5 }));
  border.position.z = -0.05; signGrp.add(border);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f6f3, roughness: 0.6 });
  for (let i = 0; i < 3; i++) { // text-like bars
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4 + i * 0.4, 0.3, 0.08), whiteMat);
    bar.position.set(-1.6 + i * 0.1, 0.5 - i * 0.55, 0.1); signGrp.add(bar);
  }
  const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.08), whiteMat);
  arrow.position.set(2.1, 0.5, 0.1); signGrp.add(arrow);
  signGrp.position.set(-span * 0.12, 11.6, DW / 2 + 0.3);
  g.add(signGrp);
  // gantry posts
  const postMat = concrete(0x565c61);
  for (const dx of [-3.3, 3.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.28), postMat);
    post.position.set(-span * 0.12 + dx, 10.0, DW / 2 + 0.3); post.castShadow = true; g.add(post);
  }

  // --- deck lamp posts ---
  const lampPole = new THREE.MeshStandardMaterial({ color: 0x3a3f43, roughness: 0.8 });
  const lampHead = new THREE.MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffcf6a, emissiveIntensity: 1.3 });
  for (const lx of [-span * 0.34, -span * 0.08, span * 0.18, span * 0.4]) {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 6), lampPole);
    lp.position.set(lx, 10.7, DW / 2 - 0.6); lp.castShadow = true; g.add(lp);
    const lh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), lampHead);
    lh.position.set(lx, 12.0, DW / 2 - 0.6); g.add(lh);
  }
  return g;
}

/** Metropolitan Mall-style block set back on the bank. */
function makeMall(side: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3a4a63, roughness: 0.7 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffdd88, emissive: 0xffbb55, emissiveIntensity: 0.6, roughness: 0.4 });
  const W = 26, Hgt = 20, D = 20;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, Hgt, D), bodyMat);
  body.position.y = Hgt / 2; g.add(body);
  // window grid on the canal-facing side
  const rows = 7, cols = 8;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(W / cols * 0.7, Hgt / rows * 0.55, 0.3), winMat);
    w.position.set(-W / 2 + (c + 0.5) * (W / cols), 2 + (r + 0.5) * (Hgt / rows), side < 0 ? D / 2 + 0.05 : -D / 2 - 0.05);
    g.add(w);
  }
  // red sign block on the roof
  const sign = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 2.6, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xe8352c, emissive: 0xb01810, emissiveIntensity: 0.5 }));
  sign.position.set(0, Hgt + 1.6, side < 0 ? D / 2 : -D / 2); g.add(sign);
  return g;
}

/** A photo-facade panel (mall elevation or transparent mosque cut-out) facing +Z. */
function makeFacadePanel(
  tex: THREE.Texture,
  w: number,
  h: number,
  opts: { transparent?: boolean; body?: boolean; depth?: number } = {}
): THREE.Group {
  const g = new THREE.Group();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = opts.transparent
    ? new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  plane.position.set(0, h / 2, 0);
  g.add(plane);
  if (opts.body) {
    const d = opts.depth ?? 18;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.98, h, d),
      new THREE.MeshStandardMaterial({ color: 0x4e545c, roughness: 0.85 })
    );
    body.position.set(0, h / 2, -d / 2 - 0.3);
    g.add(body);
  }
  return g;
}

/** Generic skyline block behind the walls for depth. */
function makeBuilding(h: number, c: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(8 + Math.random() * 10, h, 8 + Math.random() * 8),
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  m.position.y = h / 2;
  return m;
}

export class Scenery {
  group = new THREE.Group();
  sky: THREE.Mesh;
  sun: THREE.DirectionalLight;
  private wallsL: THREE.Group[] = [];
  private wallsR: THREE.Group[] = [];
  private flyovers: { g: THREE.Group; z: number }[] = [];
  private malls: { g: THREE.Group; z: number }[] = [];
  private mosques: { g: THREE.Group; z: number }[] = [];
  private skyline: THREE.Group;

  constructor(
    scene: THREE.Scene,
    opts: {
      wallTex?: THREE.Texture;
      skyTex?: THREE.Texture;
      mallTex?: THREE.Texture;
      megaTex?: THREE.Texture;
      mosqueTex?: THREE.Texture;
    } = {}
  ) {
    this.sky = makeSky(opts.skyTex);
    scene.add(this.sky);

    scene.fog = new THREE.Fog(0xe8975a, 80, 360);

    // canal wall material — AI concrete texture tiled along the length
    let wallMat: THREE.Material;
    if (opts.wallTex) {
      const t = opts.wallTex;
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.repeat.set(SEG_LEN / 6, 1); // ~one tile every 6 m along the bank
      t.anisotropy = 8;
      wallMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0 });
    } else {
      wallMat = concrete(0x7d868c);
    }

    const amb = new THREE.AmbientLight(0xffe6c8, 0.75);
    scene.add(amb);
    const hemi = new THREE.HemisphereLight(0xffd9a0, 0x183048, 0.6);
    scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xffdcae, 1.5);
    this.sun.position.set(14, 20, -40);
    scene.add(this.sun);
    scene.add(this.sun.target);

    // wall segment pools
    for (let i = 0; i < SEG_COUNT; i++) {
      const l = makeWallSegment(-1, wallMat); l.position.z = -i * SEG_LEN; this.group.add(l); this.wallsL.push(l);
      const r = makeWallSegment(1, wallMat); r.position.z = -i * SEG_LEN; this.group.add(r); this.wallsR.push(r);
    }

    // flyovers every ~180m
    for (let i = 0; i < 4; i++) {
      const f = makeFlyover(); const z = -120 - i * 180; f.position.z = z;
      this.group.add(f); this.flyovers.push({ g: f, z });
    }

    // real mall facades (Metropolitan Mall + Mega Bekasi) alternating banks every ~260m
    const mallTexs = [opts.mallTex, opts.megaTex].filter(Boolean) as THREE.Texture[];
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const tex = mallTexs.length ? mallTexs[i % mallTexs.length] : undefined;
      const m = tex ? makeFacadePanel(tex, 46, 24, { body: true, depth: 20 }) : makeMall(side);
      const z = -200 - i * 260;
      m.position.set(side * (CANAL_HALF + 14), 0, z);
      if (tex) m.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; // face the canal
      this.group.add(m); this.malls.push({ g: m, z });
    }

    // Bekasi Islamic Centre mosque — transparent cut-outs set back in the skyline
    if (opts.mosqueTex) {
      for (let i = 0; i < 2; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const m = makeFacadePanel(opts.mosqueTex, 66, 37, { transparent: true });
        const z = -340 - i * 520;
        m.position.set(side * (CANAL_HALF + 34), 0, z);
        m.rotation.y = side > 0 ? -0.5 : 0.5; // angle slightly toward the canal
        this.group.add(m); this.mosques.push({ g: m, z });
      }
    }

    // distant skyline strips behind both walls
    this.skyline = new THREE.Group();
    const cols = [0x2c3a52, 0x344660, 0x283449, 0x3b4e6b];
    for (let i = 0; i < 46; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const b = makeBuilding(10 + Math.random() * 26, cols[(Math.random() * cols.length) | 0]);
      b.position.set(side * (CANAL_HALF + 22 + Math.random() * 20), 0, -i * 26 - Math.random() * 20);
      this.skyline.add(b);
    }
    this.group.add(this.skyline);

    scene.add(this.group);
  }

  /** Recycle pooled scenery so the canal feels endless. playerZ decreases over time. */
  update(playerZ: number, playerX: number) {
    const recycle = (arr: THREE.Group[]) => {
      for (const seg of arr) {
        // if a segment is well behind the player, push it to the far end
        if (seg.position.z > playerZ + SEG_LEN * 1.5) {
          seg.position.z -= VIEW_AHEAD;
        }
      }
    };
    recycle(this.wallsL);
    recycle(this.wallsR);

    for (const f of this.flyovers) {
      if (f.g.position.z > playerZ + 80) f.g.position.z -= 180 * this.flyovers.length;
    }
    for (const m of this.malls) {
      if (m.g.position.z > playerZ + 120) m.g.position.z -= 260 * this.malls.length;
    }
    for (const m of this.mosques) {
      if (m.g.position.z > playerZ + 160) m.g.position.z -= 520 * this.mosques.length;
    }
    for (const b of this.skyline.children) {
      if (b.position.z > playerZ + 60) b.position.z -= 26 * this.skyline.children.length;
    }

    // keep sun/sky anchored to player
    this.sky.position.set(playerX, 0, playerZ);
    this.sun.position.set(playerX + 14, 20, playerZ - 40);
    this.sun.target.position.set(playerX, 0, playerZ - 10);
  }
}
