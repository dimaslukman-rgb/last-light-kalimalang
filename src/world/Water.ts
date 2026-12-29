import * as THREE from "three";

/**
 * Gerstner-wave water. The same wave math exists in GLSL (for the surface mesh)
 * and in TypeScript (sampleHeight) so the jetski bobs exactly with the visible
 * surface. World-anchored: the plane follows the player but waves stay put.
 */

export interface WaveDef {
  dir: THREE.Vector2; // normalized direction
  steepness: number;  // 0..1 (sharpness of crest)
  wavelength: number; // metres
  amp: number;        // metres
  speed: number;      // phase speed
}

const WAVES: WaveDef[] = [
  { dir: new THREE.Vector2(1, 0.35), steepness: 0.5, wavelength: 26, amp: 0.42, speed: 0.9 },
  { dir: new THREE.Vector2(-0.4, 1), steepness: 0.35, wavelength: 14, amp: 0.24, speed: 1.15 },
  { dir: new THREE.Vector2(0.7, -0.7), steepness: 0.28, wavelength: 7.5, amp: 0.12, speed: 1.5 },
  { dir: new THREE.Vector2(-0.9, -0.2), steepness: 0.22, wavelength: 4.2, amp: 0.06, speed: 2.1 },
].map((w) => ({ ...w, dir: w.dir.clone().normalize() }));

/** CPU sample of surface height at world (x,z) and time — matches the shader. */
export function sampleHeight(x: number, z: number, time: number): number {
  let y = 0;
  for (const w of WAVES) {
    const k = (2 * Math.PI) / w.wavelength;
    const f = k * (w.dir.x * x + w.dir.y * z) + time * w.speed * Math.sqrt(9.8 / k);
    y += w.amp * Math.sin(f);
  }
  return y;
}

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2  uCenter;      // world XZ the plane is centred on
  uniform vec4  uWaveA;       // dirx,diry,steepness,wavelength
  uniform vec4  uWaveB;
  uniform vec4  uWaveC;
  uniform vec4  uWaveD;
  uniform float uAmp[4];
  uniform float uSpeed[4];
  varying vec3  vWorld;
  varying vec3  vNormal;
  varying float vCrest;

  vec3 gerstner(vec4 wv, float amp, float speed, vec3 p, inout vec3 tangent, inout vec3 binormal){
    vec2 dir = normalize(wv.xy);
    float steep = wv.z;
    float wl = wv.w;
    float k = 6.28318530718 / wl;
    float c = sqrt(9.8 / k);
    float f = k * dot(dir, p.xz) + uTime * speed * c;
    float a = amp;
    float q = steep / (k * a * 4.0 + 0.0001);
    float cosf = cos(f); float sinf = sin(f);
    tangent  += vec3(-q*dir.x*dir.x*(a*k)*sinf, dir.x*(a*k)*cosf, -q*dir.x*dir.y*(a*k)*sinf);
    binormal += vec3(-q*dir.x*dir.y*(a*k)*sinf, dir.y*(a*k)*cosf, -q*dir.y*dir.y*(a*k)*sinf);
    return vec3(q*a*dir.x*cosf, a*sinf, q*a*dir.y*cosf);
  }

  void main(){
    vec3 p = position;
    vec3 world = vec3(p.x + uCenter.x, 0.0, p.z + uCenter.y);
    vec3 disp = vec3(0.0);
    vec3 tangent = vec3(1.0,0.0,0.0);
    vec3 binormal = vec3(0.0,0.0,1.0);
    disp += gerstner(uWaveA, uAmp[0], uSpeed[0], world, tangent, binormal);
    disp += gerstner(uWaveB, uAmp[1], uSpeed[1], world, tangent, binormal);
    disp += gerstner(uWaveC, uAmp[2], uSpeed[2], world, tangent, binormal);
    disp += gerstner(uWaveD, uAmp[3], uSpeed[3], world, tangent, binormal);

    vec3 pos = p + disp;
    vWorld = vec3(pos.x + uCenter.x, pos.y, pos.z + uCenter.y);
    vNormal = normalize(cross(binormal, tangent));
    vCrest = clamp(disp.y * 1.1 + 0.4, 0.0, 1.0);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform vec3  uDeep;
  uniform vec3  uShallow;
  uniform vec3  uSky;
  uniform vec3  uSunDir;
  uniform vec3  uSunColor;
  uniform vec3  uCameraPos;
  uniform float uTime;
  uniform sampler2D uWaterTex;
  uniform float uHasTex;
  uniform sampler2D uNormalTex;
  uniform float uHasNorm;
  varying vec3  vWorld;
  varying vec3  vNormal;
  varying float vCrest;

  // cheap value noise for foam flecks
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }

  void main(){
    vec3 N = normalize(vNormal);

    // fine ripple normal from the tiling normal map (two scrolling octaves)
    if (uHasNorm > 0.5) {
      vec2 nuvA = vWorld.xz * 0.11 + vec2(uTime * 0.030, uTime * 0.021);
      vec2 nuvB = vWorld.xz * 0.27 - vec2(uTime * 0.019, uTime * 0.034);
      vec3 n1 = texture2D(uNormalTex, nuvA).xyz * 2.0 - 1.0;
      vec3 n2 = texture2D(uNormalTex, nuvB).xyz * 2.0 - 1.0;
      vec3 np = n1 + n2 * 0.6;
      // the map's x/y tilt the near-up surface normal (world X / Z)
      N = normalize(N + vec3(np.x, 0.0, np.y) * 0.6);
    }

    vec3 V = normalize(uCameraPos - vWorld);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    // base water colour: deep->shallow by facing
    float facing = clamp(dot(N, vec3(0.0,1.0,0.0)), 0.0, 1.0);
    vec3 base = mix(uDeep, uShallow, facing*0.6);

    // sky reflection via fresnel
    vec3 col = mix(base, uSky, clamp(fres*1.2, 0.0, 0.85));

    // AI photo detail: two scrolling octaves of the real canal-water texture
    if (uHasTex > 0.5) {
      vec2 uvA = vWorld.xz * 0.045 + vec2(uTime * 0.010, uTime * 0.013);
      vec2 uvB = vWorld.xz * 0.090 - vec2(uTime * 0.015, uTime * 0.007);
      vec3 tA = texture2D(uWaterTex, uvA).rgb;
      vec3 tB = texture2D(uWaterTex, uvB).rgb;
      vec3 detail = tA * 0.6 + tB * 0.4;
      // keep the shader's lighting, inject the texture's colour & micro-ripple
      col = mix(col, detail * vec3(1.12, 1.02, 0.86), 0.5);
    }

    // sun specular (Blinn-Phong)
    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0), 220.0);
    col += uSunColor * spec * 1.6;

    // warm sunset glitter streak toward the sun on the water
    float glint = pow(max(dot(reflect(-V, N), uSunDir), 0.0), 40.0);
    col += uSunColor * glint * 0.25;

    // foam on crests + sparkle noise
    float foam = smoothstep(0.75, 1.0, vCrest);
    float sparkle = step(0.93, hash(floor(vWorld.xz*3.0 + uTime)));
    col = mix(col, vec3(0.92,0.97,1.0), foam*0.5 + sparkle*foam*0.4);

    // distance fade toward horizon haze
    float dist = length(uCameraPos - vWorld);
    float haze = smoothstep(60.0, 320.0, dist);
    col = mix(col, uSky*0.9, haze*0.8);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class Water {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  private size: number;

  constructor(size = 600, segments = 200) {
    this.size = size;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    this.mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new THREE.Vector2(0, 0) },
        uWaveA: { value: new THREE.Vector4(WAVES[0].dir.x, WAVES[0].dir.y, WAVES[0].steepness, WAVES[0].wavelength) },
        uWaveB: { value: new THREE.Vector4(WAVES[1].dir.x, WAVES[1].dir.y, WAVES[1].steepness, WAVES[1].wavelength) },
        uWaveC: { value: new THREE.Vector4(WAVES[2].dir.x, WAVES[2].dir.y, WAVES[2].steepness, WAVES[2].wavelength) },
        uWaveD: { value: new THREE.Vector4(WAVES[3].dir.x, WAVES[3].dir.y, WAVES[3].steepness, WAVES[3].wavelength) },
        uAmp: { value: WAVES.map((w) => w.amp) },
        uSpeed: { value: WAVES.map((w) => w.speed) },
        uDeep: { value: new THREE.Color(0x0b3a52) },
        uShallow: { value: new THREE.Color(0x1c6f86) },
        uSky: { value: new THREE.Color(0xf2b07a) },
        uSunDir: { value: new THREE.Vector3(0.3, 0.45, -1).normalize() },
        uSunColor: { value: new THREE.Color(0xffe4b0) },
        uCameraPos: { value: new THREE.Vector3() },
        uWaterTex: { value: null as THREE.Texture | null },
        uHasTex: { value: 0 },
        uNormalTex: { value: null as THREE.Texture | null },
        uHasNorm: { value: 0 },
      },
    });

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
  }

  setDetailTexture(tex: THREE.Texture) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.mat.uniforms.uWaterTex.value = tex;
    this.mat.uniforms.uHasTex.value = 1;
  }

  /** Tiling ripple normal map — adds fine surface relief that breaks the sun glints. */
  setNormalTexture(tex: THREE.Texture) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.mat.uniforms.uNormalTex.value = tex;
    this.mat.uniforms.uHasNorm.value = 1;
  }

  /** Tune the colour used for sky reflection + distance haze to match the skybox. */
  setHorizonColor(hex: number) {
    (this.mat.uniforms.uSky.value as THREE.Color).setHex(hex);
  }

  update(time: number, center: THREE.Vector3, cameraPos: THREE.Vector3) {
    this.mat.uniforms.uTime.value = time;
    // snap plane centre to player; waves stay world-anchored via uCenter
    this.mesh.position.x = center.x;
    this.mesh.position.z = center.z;
    (this.mat.uniforms.uCenter.value as THREE.Vector2).set(center.x, center.z);
    (this.mat.uniforms.uCameraPos.value as THREE.Vector3).copy(cameraPos);
  }
}
