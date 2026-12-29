import * as THREE from "three";
import { sampleHeight } from "../world/Water";
import { CANAL_HALF } from "../world/Scenery";

function makeRivalModel(color: number): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 0.6 });

  const shape = new THREE.Shape();
  shape.moveTo(0, -1.6);
  shape.quadraticCurveTo(0.5, -0.5, 0.46, 1.0);
  shape.quadraticCurveTo(0.42, 1.45, 0, 1.5);
  shape.quadraticCurveTo(-0.42, 1.45, -0.46, 1.0);
  shape.quadraticCurveTo(-0.5, -0.5, 0, -1.6);
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 }),
    hullMat
  );
  hull.rotation.x = -Math.PI / 2; hull.position.y = 0.3; hull.castShadow = true;
  g.add(hull);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.9), darkMat);
  seat.position.set(0, 0.82, 0.5); g.add(seat);

  // rider
  const suit = new THREE.MeshStandardMaterial({ color: 0x10344f, roughness: 0.7 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), suit);
  torso.position.set(0, 1.2, 0.45); torso.rotation.x = 0.3; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 }));
  head.position.set(0, 1.55, 0.3); g.add(head);

  const bars = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), darkMat);
  bars.position.set(0, 1.12, -0.05); g.add(bars);

  return g;
}

export class Rival {
  group: THREE.Group;
  z: number;        // world Z (decreases downstream)
  x: number;
  speed: number;
  base: number;
  name: string;
  private targetX: number;
  private swerveCd = 0;
  private yaw = 0;

  constructor(name: string, color: number, startZ: number, x: number, base: number) {
    this.group = makeRivalModel(color);
    this.name = name; this.z = startZ; this.x = x; this.base = base; this.speed = base;
    this.targetX = x;
  }

  update(dt: number, time: number, playerZ: number) {
    // rubber-band a touch toward the player's progress
    const gap = this.z - playerZ;
    let s = this.base + Math.sin(time * 0.8 + this.x) * 1.5;
    if (gap > 22) s *= 0.97;     // too far ahead -> ease
    if (gap < -22) s *= 1.04;    // behind -> catch up
    this.speed += (s - this.speed) * Math.min(1, dt * 2);
    this.z -= this.speed * dt;

    // lazy lane swerve
    this.swerveCd -= dt;
    if (this.swerveCd <= 0) { this.targetX = (Math.random() * 2 - 1) * (CANAL_HALF - 2); this.swerveCd = 1 + Math.random() * 1.5; }
    const nx = this.x + (this.targetX - this.x) * Math.min(1, dt * 1.2);
    this.yaw = THREE.MathUtils.clamp((nx - this.x) * 3, -0.4, 0.4);
    this.x = nx;

    const h = sampleHeight(this.x, this.z, time);
    const hNose = sampleHeight(this.x, this.z - 1.5, time);
    const hTail = sampleHeight(this.x, this.z + 1.3, time);
    this.group.position.set(this.x, h + 0.1, this.z);
    this.group.rotation.set(Math.atan2(hTail - hNose, 3) + 0.03, this.yaw, -this.yaw * 0.5, "YXZ");
  }
}

/** Floating buoy obstacle. */
export class Buoy {
  group = new THREE.Group();
  z: number; x: number;
  constructor(x: number, z: number) {
    this.x = x; this.z = z;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.0, 10),
      new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5, emissive: 0x662200, emissiveIntensity: 0.3 }));
    body.position.y = 0.3; this.group.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    band.position.y = 0.45; this.group.add(band);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xaa1111, emissiveIntensity: 0.6 }));
    top.position.y = 0.95; this.group.add(top);
  }
  update(time: number) {
    const h = sampleHeight(this.x, this.z, time);
    this.group.position.set(this.x, h, this.z);
    this.group.rotation.z = Math.sin(time * 1.5 + this.x) * 0.15;
    this.group.rotation.x = Math.cos(time * 1.3 + this.z) * 0.12;
  }
}
