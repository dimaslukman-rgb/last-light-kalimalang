import * as THREE from "three";
import { sampleHeight } from "../world/Water";
import { CANAL_HALF } from "../world/Scenery";
import { SpraySystem } from "./Spray";

export class Jetski {
  group = new THREE.Group();
  camRig = new THREE.Group();   // holds the first-person camera
  pos = new THREE.Vector3(0, 0, 0);
  yaw = 0;                      // 0 = facing -Z (downstream)
  speed = 0;                    // m/s forward
  maxSpeed = 24;
  boost = 0;                    // 0..1
  boostFuel = 100;
  camMode: "first" | "third" = "third";
  private cam?: THREE.PerspectiveCamera;
  private roll = 0;
  private spray!: SpraySystem;
  private wake!: THREE.Mesh;
  private hoodMat!: THREE.MeshStandardMaterial;
  private hullMat!: THREE.MeshStandardMaterial;

  constructor(color = 0xffd200) {
    this.buildModel(color);
    this.group.add(this.camRig);
    this.camRig.position.set(0, 1.5, 0.55); // rider eye, just behind handlebars
  }

  attachCamera(cam: THREE.PerspectiveCamera) {
    this.camRig.add(cam);
    this.cam = cam;
    cam.position.set(0, 0, 0);
    this.setCameraMode(this.camMode);
  }

  /** aim the camera along a direction (group-local space); camRig has no rotation */
  private aimCam(dir: THREE.Vector3) {
    if (!this.cam) return;
    const m = new THREE.Matrix4();
    m.lookAt(new THREE.Vector3(0, 0, 0), dir, new THREE.Vector3(0, 1, 0));
    this.cam.quaternion.setFromRotationMatrix(m);
  }

  setCameraMode(mode: "first" | "third") {
    this.camMode = mode;
    if (mode === "third") {
      // chase cam: close behind + above, looking down-forward at the jetski
      this.camRig.position.set(0, 2.5, 5.5);
      this.aimCam(new THREE.Vector3(0, 1.1 - 2.5, -1.0 - 5.5));
    } else {
      // rider eye, just behind the handlebars
      this.camRig.position.set(0, 1.5, 0.55);
      this.aimCam(new THREE.Vector3(0, 1.1, -8));
    }
  }

  toggleCamera(): "first" | "third" {
    this.setCameraMode(this.camMode === "third" ? "first" : "third");
    return this.camMode;
  }

  private buildModel(color: number) {
    const hullMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 });
    this.hullMat = hullMat;
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0x0d1822, roughness: 0.5, metalness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 0.6 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.9 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.18, metalness: 0.95 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

    // ---- HULL: lower belly (dark) + upper deck (livery color), nose toward -Z ----
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -1.9);
    hullShape.quadraticCurveTo(0.6, -0.7, 0.56, 1.0);
    hullShape.quadraticCurveTo(0.5, 1.6, 0, 1.7);
    hullShape.quadraticCurveTo(-0.5, 1.6, -0.56, 1.0);
    hullShape.quadraticCurveTo(-0.6, -0.7, 0, -1.9);

    const belly = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hullShape, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 3 }),
      bellyMat
    );
    belly.rotation.x = -Math.PI / 2; belly.position.y = 0.2; belly.castShadow = true;
    this.group.add(belly);

    const deck = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hullShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2 }),
      hullMat
    );
    deck.rotation.x = -Math.PI / 2; deck.position.y = 0.6; deck.scale.set(0.96, 0.96, 1); deck.castShadow = true;
    this.group.add(deck);

    // rub-rail around the deck edge
    const rail = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hullShape, { depth: 0.08, bevelEnabled: false }),
      rubberMat
    );
    rail.rotation.x = -Math.PI / 2; rail.position.y = 0.6; rail.scale.set(1.02, 1.02, 1);
    this.group.add(rail);

    // ---- HOOD: raised front deck that carries the AI livery texture ----
    this.hoodMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.2 });
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 1.5), this.hoodMat);
    hood.position.set(0, 0.86, -0.85); hood.rotation.x = -0.08; hood.castShadow = true;
    this.group.add(hood);
    // livery decal laid over the hood top, tilted up to face the rider camera
    const liveryGeo = new THREE.PlaneGeometry(0.98, 1.7);
    const livery = new THREE.Mesh(liveryGeo, this.hoodMat);
    livery.rotation.set(-Math.PI / 2 + 0.5, 0, 0);
    livery.position.set(0, 1.04, -0.78);
    this.group.add(livery);
    // centre spine ridge
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.5), chrome);
    spine.position.set(0, 1.0, -0.85); spine.rotation.x = -0.08;
    this.group.add(spine);
    // intake vents on the hood shoulders
    for (const sx of [-0.33, 0.33]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.5), rubberMat);
      vent.position.set(sx, 0.98, -0.6); vent.rotation.x = -0.08;
      this.group.add(vent);
    }

    // ---- DASH console with glowing speedo ----
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.26, 0.22), darkMat);
    dash.position.set(0, 1.02, 0.02); dash.rotation.x = 0.5;
    this.group.add(dash);
    const gauge = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 20),
      new THREE.MeshStandardMaterial({ color: 0x06202a, emissive: 0x22e0ff, emissiveIntensity: 0.8, roughness: 0.3 })
    );
    gauge.position.set(0, 1.08, 0.13); gauge.rotation.x = -0.9;
    this.group.add(gauge);

    // ---- CHROME handlebars + grips ----
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.42, 10), chrome);
    col.position.set(0, 1.02, -0.1); col.rotation.x = 0.35;
    this.group.add(col);
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.78, 10), chrome);
    bars.rotation.z = Math.PI / 2; bars.position.set(0, 1.2, -0.02);
    this.group.add(bars);
    for (const sx of [-0.34, 0.34]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.17, 10), new THREE.MeshStandardMaterial({ color: 0xff5a3c, roughness: 0.7 }));
      grip.rotation.z = Math.PI / 2; grip.position.set(sx, 1.2, -0.02);
      this.group.add(grip);
      // mirror stalks
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6), darkMat);
      stalk.position.set(sx * 1.25, 1.33, -0.02); stalk.rotation.z = sx * 0.4;
      this.group.add(stalk);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.03), chrome);
      mirror.position.set(sx * 1.4, 1.42, -0.02); mirror.rotation.y = sx * 0.5;
      this.group.add(mirror);
    }

    // ---- SPONSONS / side rails along the hull ----
    for (const sx of [-0.58, 0.58]) {
      const sponson = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.0), rubberMat);
      sponson.position.set(sx, 0.52, 1.1); sponson.rotation.z = sx * 0.3;
      this.group.add(sponson);
    }

    // ---- SEAT ----
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 1.05), darkMat);
    seat.position.set(0, 0.9, 0.6);
    this.group.add(seat);
    const seatTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 1.0), rubberMat);
    seatTop.position.set(0, 1.06, 0.6);
    this.group.add(seatTop);

    // ---- RIDER (below/behind camera) + arms to bars ----
    const suit = new THREE.MeshStandardMaterial({ color: 0x0b2a46, roughness: 0.7 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8), suit);
    torso.position.set(0, 1.15, 0.5); torso.rotation.x = 0.35;
    this.group.add(torso);
    const vest = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.3, 4, 8), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6 }));
    vest.position.set(0, 1.2, 0.5); vest.rotation.x = 0.35; vest.scale.z = 0.7;
    this.group.add(vest);
    for (const sx of [-0.25, 0.25]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.5, 4, 6), suit);
      arm.position.set(sx, 1.12, 0.2); arm.rotation.x = 0.9;
      this.group.add(arm);
    }

    // ---- jet nozzle + spray particles ----
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.3, 10), chrome);
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0.45, 1.7);
    this.group.add(nozzle);

    this.spray = new SpraySystem(); this.group.add(this.spray.points);

    // flat wake quad trailing behind
    const wakeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
    this.wake = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 7), wakeMat);
    this.wake.rotation.x = -Math.PI / 2;
    this.wake.position.set(0, 0.05, 4.2);
    this.group.add(this.wake);
  }

  /** Carbon-weave normal map on the hull + hood, so the sunset catches real relief. */
  setHullNormal(tex: THREE.Texture) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 4);
    this.hoodMat.normalMap = tex;
    this.hoodMat.normalScale = new THREE.Vector2(0.4, 0.4);
    this.hoodMat.needsUpdate = true;
    this.hullMat.normalMap = tex;
    this.hullMat.normalScale = new THREE.Vector2(0.6, 0.6);
    this.hullMat.needsUpdate = true;
  }

  /** Apply the AI-generated livery texture onto the hood / front deck. */
  setLiveryTexture(tex: THREE.Texture) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.hoodMat.map = tex;
    this.hoodMat.color.set(0xffffff);
    this.hoodMat.needsUpdate = true;
  }

  reset() {
    this.pos.set(0, 0, 0);
    this.yaw = 0; this.speed = 0; this.boost = 0; this.boostFuel = 100; this.roll = 0;
  }

  update(dt: number, steer: number, throttle: number, wantBoost: boolean, time: number) {
    // boost fuel
    if (wantBoost && this.boostFuel > 0) {
      this.boost = Math.min(1, this.boost + dt * 4);
      this.boostFuel = Math.max(0, this.boostFuel - dt * 30);
    } else {
      this.boost = Math.max(0, this.boost - dt * 2);
      this.boostFuel = Math.min(100, this.boostFuel + dt * 8);
    }

    // speed
    const target = this.maxSpeed * (0.45 + 0.55 * throttle) + this.boost * 11;
    this.speed += (target - this.speed) * Math.min(1, dt * 1.8);

    // steering: yaw rate scales a bit with speed
    const turn = steer * (0.9 + this.speed * 0.03);
    this.yaw += turn * dt;
    this.yaw = Math.max(-0.6, Math.min(0.6, this.yaw * 0.9 + (this.yaw) * 0.1)); // soft clamp heading
    this.roll += (-steer * 0.28 - this.roll) * Math.min(1, dt * 6);

    // move along heading
    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.pos.addScaledVector(fwd, this.speed * dt);

    // keep inside canal walls
    const limit = CANAL_HALF - 1.2;
    if (this.pos.x < -limit) { this.pos.x = -limit; this.yaw = Math.max(this.yaw, 0) * 0.5; }
    if (this.pos.x > limit) { this.pos.x = limit; this.yaw = Math.min(this.yaw, 0) * 0.5; }

    // buoyancy: sample surface at nose & tail for pitch, centre for height
    const nose = new THREE.Vector3(Math.sin(this.yaw) * -1.6, 0, -Math.cos(this.yaw) * 1.6).add(this.pos);
    const tail = new THREE.Vector3(Math.sin(this.yaw) * 1.4, 0, Math.cos(this.yaw) * 1.4).add(this.pos);
    const hNose = sampleHeight(nose.x, nose.z, time);
    const hTail = sampleHeight(tail.x, tail.z, time);
    const hMid = sampleHeight(this.pos.x, this.pos.z, time);
    const pitch = Math.atan2(hTail - hNose, 3.0) + 0.04; // slight nose-up plane

    // apply transform
    this.group.position.set(this.pos.x, hMid + 0.1, this.pos.z);
    this.group.rotation.set(pitch, this.yaw, this.roll * 0.6, "YXZ");

    // spray particles + wake intensity
    const inten = THREE.MathUtils.clamp(this.speed / this.maxSpeed, 0, 1);
    this.spray.update(dt, inten, this.boost);
    (this.wake.material as THREE.MeshBasicMaterial).opacity = 0.15 + inten * 0.3;
    this.wake.scale.y = 0.6 + inten;
  }

  /** screen-forward heading for minimap / AI reference */
  get forward() {
    return new THREE.Vector3(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }
}
