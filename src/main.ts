import * as THREE from "three";
import { Input } from "./engine/Input";
import { Water } from "./world/Water";
import { Scenery, CANAL_HALF } from "./world/Scenery";
import { Jetski } from "./entities/Jetski";
import { Rival, Buoy } from "./entities/Rival";
import { AudioBus } from "./engine/Audio";

const RACE_LEN = 1800; // metres to the finish

// ---------- renderer / scene ----------
const app = document.getElementById("app")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 1200);

// ---------- AI-generated textures (Session 2) ----------
const texLoader = new THREE.TextureLoader();
const wallTex = texLoader.load("tex/wall.png");
const waterTex = texLoader.load("tex/water.png");
const skyTex = texLoader.load("tex/sky.png");
const mallTex = texLoader.load("tex/mall_metropolitan.png");
const megaTex = texLoader.load("tex/mall_mega.png");
const mosqueTex = texLoader.load("tex/mosque.png");
const liveryTex = texLoader.load("tex/livery.png");
const waterNormalTex = texLoader.load("tex/water_normal.png");
const hullNormalTex = texLoader.load("tex/hull_normal.png");
waterTex.colorSpace = THREE.SRGBColorSpace;

const water = new Water();
water.setDetailTexture(waterTex);
water.setNormalTexture(waterNormalTex);
water.setHorizonColor(0xe8975a);
scene.add(water.mesh);
const scenery = new Scenery(scene, { wallTex, skyTex, mallTex, megaTex, mosqueTex });

// ---------- shadows (Session 4 polish) ----------
const SUN_OFFSET = new THREE.Vector3(14, 20, -40); // keeps the existing sunset light dir
const sun = scenery.sun;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 180;
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 55;
sun.shadow.camera.bottom = -55;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.7;
// transparent catcher on the water surface — only darkens where shadows land
const shadowCatcher = new THREE.Mesh(
  new THREE.PlaneGeometry(150, 150),
  new THREE.ShadowMaterial({ opacity: 0.44 })
);
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.position.y = 0.08;
shadowCatcher.receiveShadow = true;
shadowCatcher.renderOrder = 2;
scene.add(shadowCatcher);

function followSun() {
  const px = jetski.pos.x, pz = jetski.pos.z;
  sun.target.position.set(px, 0, pz);
  sun.position.set(px + SUN_OFFSET.x, SUN_OFFSET.y, pz + SUN_OFFSET.z);
  sun.target.updateMatrixWorld();
  shadowCatcher.position.x = px;
  shadowCatcher.position.z = pz;
}

const jetski = new Jetski(0xff7a1a);
jetski.setLiveryTexture(liveryTex);
jetski.setHullNormal(hullNormalTex);
scene.add(jetski.group);
jetski.attachCamera(camera);
// cast shadows from every solid jetski part (skip the transparent wake / spray)
jetski.group.traverse((o) => {
  const m = o as THREE.Mesh;
  if (m.isMesh && !(m.material as THREE.Material).transparent) m.castShadow = true;
});

// rivals
const rivals: Rival[] = [
  new Rival("Rizky", 0xff5a3c, -14, -4, 20.5),
  new Rival("Dewi", 0x8a5cff, -6, 3, 19.5),
  new Rival("Bang Jack", 0x2bd47a, -22, 0, 21),
];
rivals.forEach((r) => {
  scene.add(r.group);
  r.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) m.castShadow = true;
  });
});

// buoys pool
const buoys: Buoy[] = [];
for (let i = 0; i < 16; i++) {
  const b = new Buoy((Math.random() * 2 - 1) * (CANAL_HALF - 2), -40 - i * 26 - Math.random() * 14);
  buoys.push(b); scene.add(b.group);
}

// finish arch
const finish = buildFinish();
finish.position.z = -RACE_LEN;
scene.add(finish);

function buildFinish(): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
  for (const sx of [-CANAL_HALF, CANAL_HALF]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), postMat);
    post.position.set(sx, 4, 0); post.castShadow = true; g.add(post);
  }
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffd200, emissive: 0x332a00, emissiveIntensity: 0.5 });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(CANAL_HALF * 2, 1.6, 0.4), bannerMat);
  banner.position.set(0, 8, 0); g.add(banner);
  // checkered strip
  const sq = 0.8;
  for (let c = 0; c < Math.ceil((CANAL_HALF * 2) / sq); c++) {
    const col = c % 2 === 0 ? 0xffffff : 0x111111;
    const t = new THREE.Mesh(new THREE.BoxGeometry(sq, 0.6, 0.42), new THREE.MeshStandardMaterial({ color: col }));
    t.position.set(-CANAL_HALF + c * sq + sq / 2, 7, 0); g.add(t);
  }
  return g;
}

// ---------- audio (Session 4 — AI SFX) ----------
const audio = new AudioBus();
audio.preload();
addEventListener("keydown", (e) => { if (e.key === "m" || e.key === "M") audio.toggleMute(); });

// ---------- camera toggle (first / third person) ----------
const camBtn = document.createElement("button");
camBtn.id = "camBtn";
camBtn.style.cssText =
  "position:fixed;top:96px;left:16px;z-index:40;display:none;padding:9px 15px;border:none;" +
  "border-radius:999px;cursor:pointer;font:700 13px system-ui,-apple-system,sans-serif;color:#fff;" +
  "background:rgba(18,26,38,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);" +
  "box-shadow:0 4px 16px rgba(0,0,0,.32);letter-spacing:.02em;";
document.body.appendChild(camBtn);
function setCamLabel(mode: "first" | "third") {
  camBtn.textContent = mode === "third" ? "👁 Kamera: 3rd" : "👁 Kamera: 1st";
}
setCamLabel(jetski.camMode);
camBtn.addEventListener("click", () => setCamLabel(jetski.toggleCamera()));
addEventListener("keydown", (e) => { if (e.key === "c" || e.key === "C") setCamLabel(jetski.toggleCamera()); });

// ---------- input / HUD ----------
const input = new Input(renderer.domElement);
const hud = document.getElementById("hud")!;
const elPos = document.getElementById("pos")!;
const elDist = document.getElementById("dist")!;
const elSpd = document.getElementById("spd")!;
const elSpdFill = document.getElementById("spdfill")!;
const elBoostFill = document.getElementById("boostfill")!;
const boostBtn = document.getElementById("boostBtn")!;
const startScreen = document.getElementById("startScreen")!;
const endScreen = document.getElementById("endScreen")!;
const loading = document.getElementById("loading")!;
document.getElementById("hint")!.innerHTML = input.isTouch
  ? "Sentuh <b>kiri/kanan</b> buat belok · <b>BOOST</b> ngebut · 👁 ganti kamera · 🔊 on"
  : "<b>←/→</b> belok · <b>↑</b> gas · <b>Spasi</b> boost · <b>C</b> kamera · <b>M</b> mute";

["touchstart", "mousedown"].forEach((e) => boostBtn.addEventListener(e, (ev) => { ev.preventDefault(); input.boostHeld = true; }));
["touchend", "touchcancel", "mouseup", "mouseleave"].forEach((e) => boostBtn.addEventListener(e, (ev) => { ev.preventDefault(); input.boostHeld = false; }));

let state: "start" | "count" | "play" | "end" = "start";
let shake = 0;
let hitCd = 0;
let countT = 0; // countdown seconds remaining (3..2..1..GAS)

// countdown overlay (created in JS so index.html stays untouched)
const countEl = document.createElement("div");
countEl.id = "countdown";
countEl.style.cssText =
  "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;" +
  "pointer-events:none;z-index:50;font-family:system-ui,-apple-system,sans-serif;" +
  "font-weight:900;letter-spacing:-.03em;will-change:transform,opacity;";
countEl.classList.add("hidden");
document.body.appendChild(countEl);

function updateCountdown() {
  if (state !== "count" && state !== "play") {
    if (!countEl.classList.contains("hidden")) countEl.classList.add("hidden");
    return;
  }
  if (countT > 0) {
    const n = Math.ceil(countT);
    const frac = n - countT; // 0 → 1 across each second
    countEl.textContent = String(n);
    countEl.style.fontSize = "min(40vh,180px)";
    const s = 1.5 - 0.55 * Math.min(1, frac * 2.2);
    countEl.style.transform = `scale(${s.toFixed(3)})`;
    countEl.style.opacity = Math.max(0.1, 1 - Math.max(0, frac - 0.72) * 3.4).toFixed(2);
    countEl.style.color = n === 1 ? "#ffd200" : "#ffffff";
    countEl.style.textShadow = "0 8px 34px rgba(0,0,0,.55), 0 0 70px rgba(255,150,50,.7)";
    if (countEl.classList.contains("hidden")) countEl.classList.remove("hidden");
  } else if (countT > -0.75) {
    const f = -countT / 0.75;
    countEl.textContent = "GAS! 🚀";
    countEl.style.fontSize = "min(26vh,132px)";
    countEl.style.color = "#39d98a";
    countEl.style.transform = `scale(${(1 + f * 0.35).toFixed(3)})`;
    countEl.style.opacity = Math.max(0, 1 - f).toFixed(2);
    countEl.style.textShadow = "0 8px 34px rgba(0,0,0,.55), 0 0 70px rgba(60,230,140,.75)";
    if (countEl.classList.contains("hidden")) countEl.classList.remove("hidden");
  } else if (!countEl.classList.contains("hidden")) {
    countEl.classList.add("hidden");
  }
}

function startGame() {
  jetski.reset();
  rivals[0].z = -14; rivals[0].x = -4; rivals[0].speed = rivals[0].base;
  rivals[1].z = -6; rivals[1].x = 3; rivals[1].speed = rivals[1].base;
  rivals[2].z = -22; rivals[2].x = 0; rivals[2].speed = rivals[2].base;
  buoys.forEach((b, i) => { b.z = -40 - i * 26 - Math.random() * 14; b.x = (Math.random() * 2 - 1) * (CANAL_HALF - 2); });
  state = "count";
  countT = 3.0;
  audio.start();
  startScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  camBtn.style.display = "block";
  if (input.isTouch) boostBtn.classList.add("show");
}
document.getElementById("playBtn")!.addEventListener("click", startGame);
document.getElementById("againBtn")!.addEventListener("click", startGame);

function endRace() {
  state = "end";
  audio.setRacing(false);
  const dist = Math.floor(-jetski.pos.z);
  const ahead = rivals.filter((r) => r.z < jetski.pos.z).length;
  const pos = ahead + 1;
  document.getElementById("endTag")!.textContent = pos === 1 ? "JUARA!" : "FINISH";
  document.getElementById("endTitle")!.textContent = pos === 1 ? "JUARA 1! 🏆" : `FINISH — P${pos}`;
  document.getElementById("endSub")!.textContent = `Jarak ${dist} m · Posisi ${pos} dari ${rivals.length + 1}`;
  endScreen.classList.remove("hidden");
  hud.classList.add("hidden");
  camBtn.style.display = "none";
  boostBtn.classList.remove("show");
}

// ---------- loop ----------
const clock = new THREE.Clock();
let time = 0;

function frame() {
  const dt = Math.min(0.033, clock.getDelta());
  time += dt;
  followSun();

  // countdown ticking + GO transition
  if (countT > -1 && (state === "count" || state === "play")) countT -= dt;
  if (state === "count" && countT <= 0) state = "play";
  updateCountdown();

  if (state === "play") {
    const { steer, throttle, boost } = input.sample();
    jetski.update(dt, steer, throttle, boost, time);
    audio.update(jetski.speed, jetski.maxSpeed, jetski.boost, throttle);

    const playerZ = jetski.pos.z;
    for (const r of rivals) r.update(dt, time, playerZ);

    // buoys update + recycle + collision
    if (hitCd > 0) hitCd -= dt;
    for (const b of buoys) {
      b.update(time);
      if (b.z > playerZ + 16) {
        // recycle ahead
        let far = Math.min(...buoys.map((x) => x.z));
        b.z = far - 20 - Math.random() * 24;
        b.x = (Math.random() * 2 - 1) * (CANAL_HALF - 2);
      }
      const dz = b.z - playerZ, dx = b.x - jetski.pos.x;
      if (hitCd <= 0 && Math.abs(dz) < 1.7 && Math.abs(dx) < 1.3) {
        hitCd = 0.6; jetski.speed *= 0.5; shake = 0.5;
        jetski.pos.x += Math.sign(dx || 1) * -0.6;
      }
    }

    // rival bump
    for (const r of rivals) {
      const dz = r.z - playerZ, dx = r.x - jetski.pos.x;
      if (Math.abs(dz) < 2 && Math.abs(dx) < 1.4) {
        jetski.pos.x += Math.sign(dx || 1) * -0.25;
        jetski.speed *= 0.985;
      }
    }

    scenery.update(playerZ, jetski.pos.x);
    water.update(time, jetski.pos, camera.getWorldPosition(new THREE.Vector3()));

    updateHUD();
    if (-jetski.pos.z >= RACE_LEN) endRace();
  } else if (state === "count") {
    // held at the start line — bobs on the water but does not advance
    jetski.pos.set(0, 0, 0); jetski.speed = 0;
    jetski.update(dt, 0, 0, false, time);
    jetski.pos.x = 0; jetski.pos.z = 0; jetski.speed = 0;
    water.update(time, jetski.pos, camera.getWorldPosition(new THREE.Vector3()));
    scenery.update(0, 0);
    for (const b of buoys) b.update(time);
    updateHUD();
  } else {
    // idle camera drift on the start/end screens
    water.update(time, jetski.pos, camera.getWorldPosition(new THREE.Vector3()));
    scenery.update(jetski.pos.z, jetski.pos.x);
    jetski.update(dt, 0, 0, false, time);
    for (const r of rivals) r.update(dt, time, jetski.pos.z);
    for (const b of buoys) b.update(time);
  }

  // camera shake
  if (shake > 0) {
    camera.position.x = (Math.random() - 0.5) * shake;
    camera.position.y = (Math.random() - 0.5) * shake;
    shake *= 0.86; if (shake < 0.01) { shake = 0; camera.position.set(0, 0, 0); }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function updateHUD() {
  const ahead = rivals.filter((r) => r.z < jetski.pos.z).length;
  elPos.textContent = `${ahead + 1}/${rivals.length + 1}`;
  const d = Math.floor(-jetski.pos.z);
  elDist.textContent = `${d} / ${RACE_LEN} m`;
  elSpd.textContent = `${Math.round(jetski.speed * 3.6)}`;
  (elSpdFill as HTMLElement).style.width = `${Math.min(100, (jetski.speed / (jetski.maxSpeed + 11)) * 100)}%`;
  (elBoostFill as HTMLElement).style.width = `${jetski.boostFuel}%`;
}

addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// kick off
loading.classList.add("hidden");
frame();
