// Web Audio bus for Last Light: Kalimalang.
// Three AI-generated loops (ElevenLabs): engine drone (pitch/vol follow speed+boost),
// water rush (vol follows speed), riverside ambience (constant bed).

type Loop = { src: AudioBufferSourceNode; gain: GainNode; rate: AudioParam };

export class AudioBus {
  private ctx: AudioContext;
  private master: GainNode;
  private buffers: Record<string, AudioBuffer> = {};
  private engine?: Loop;
  private water?: Loop;
  private ambience?: Loop;
  private started = false;
  private racing = false;
  muted = false;

  constructor() {
    const AC: typeof AudioContext =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
  }

  /** Fetch + decode the three loops. Safe to call before any user gesture. */
  async preload() {
    const files: Record<string, string> = {
      engine: "sfx/engine.mp3",
      water: "sfx/water.mp3",
      ambience: "sfx/ambience.mp3",
    };
    await Promise.all(
      Object.entries(files).map(async ([key, url]) => {
        try {
          const buf = await fetch(url).then((r) => r.arrayBuffer());
          this.buffers[key] = await this.ctx.decodeAudioData(buf);
        } catch {
          /* a missing clip just stays silent */
        }
      })
    );
  }

  private makeLoop(key: string, gain: number): Loop | undefined {
    const buf = this.buffers[key];
    if (!buf) return undefined;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start(0);
    return { src, gain: g, rate: src.playbackRate };
  }

  /** Call from the race-start click (a user gesture) so audio is allowed to play. */
  start() {
    if (this.ctx.state === "suspended") this.ctx.resume();
    this.racing = true;
    if (this.started) return;
    this.started = true;
    this.ambience = this.makeLoop("ambience", 0.4);
    this.water = this.makeLoop("water", 0.08);
    this.engine = this.makeLoop("engine", 0.0);
  }

  /** Lower the engine/water bed when a race ends but keep the ambience. */
  setRacing(on: boolean) {
    this.racing = on;
  }

  /** Per-frame modulation from the jetski state. */
  update(speed: number, maxSpeed: number, boost: number, throttle: number) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const r = Math.max(0, Math.min(1, speed / maxSpeed));
    const race = this.racing ? 1 : 0;

    if (this.engine) {
      this.engine.rate.setTargetAtTime(0.72 + 0.55 * r + 0.4 * boost, t, 0.08);
      this.engine.gain.gain.setTargetAtTime((0.26 + 0.3 * throttle + 0.25 * boost) * race, t, 0.1);
    }
    if (this.water) {
      this.water.gain.gain.setTargetAtTime((0.06 + 0.45 * r) * race, t, 0.1);
    }
    if (this.ambience) {
      this.ambience.gain.gain.setTargetAtTime(0.4 - 0.16 * r * race, t, 0.2);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    return this.muted;
  }
}
