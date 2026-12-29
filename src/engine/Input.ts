export class Input {
  private keys: Record<string, boolean> = {};
  touchSteer = 0;
  touchThrottle = false;
  boostHeld = false;
  readonly isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;

  constructor(canvas: HTMLElement) {
    addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
      this.keys[e.code] = true;
    }, { passive: false });
    addEventListener("keyup", (e) => { this.keys[e.code] = false; });

    const handle = (ev: TouchEvent) => {
      this.touchSteer = 0; this.touchThrottle = false;
      const r = canvas.getBoundingClientRect();
      for (const t of Array.from(ev.touches)) {
        const x = t.clientX - r.left, y = t.clientY - r.top;
        if (x > r.width * 0.68 && y > r.height * 0.6) continue; // boost-button zone
        this.touchThrottle = true;
        if (x < r.width * 0.5) this.touchSteer = -1; else this.touchSteer = 1;
      }
    };
    ["touchstart", "touchmove", "touchend", "touchcancel"].forEach((e) =>
      canvas.addEventListener(e, (ev) => { ev.preventDefault(); handle(ev as TouchEvent); }, { passive: false }));
  }

  /** steer: -1..1, throttle: 0..1, boost: bool */
  sample() {
    let steer = 0;
    if (this.keys["ArrowLeft"] || this.keys["KeyA"]) steer -= 1;
    if (this.keys["ArrowRight"] || this.keys["KeyD"]) steer += 1;
    steer += this.touchSteer;
    steer = Math.max(-1, Math.min(1, steer));

    let throttle = this.isTouch ? 1 : 0.55;
    if (this.keys["ArrowUp"] || this.keys["KeyW"] || this.touchThrottle) throttle = 1;
    if (this.keys["ArrowDown"] || this.keys["KeyS"]) throttle = 0.1;

    const boost = !!this.keys["Space"] || this.boostHeld;
    return { steer, throttle, boost };
  }
}
