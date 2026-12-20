/**
 * A tiny chiptune player made with Web Audio, so a game ships no audio files and no licensing questions: a looping tune
 * (square or triangle lead, triangle bass, optional kick and hi-hat) and a few sound effects. Browsers only let audio
 * start after a tap: call `unlock()` from a click handler. Everything is a no-op where Web Audio does not exist
 * (tests, old browsers).
 */
export interface Tune {
  bpm: number;
  /** MIDI notes, 8 eighth notes per bar; 0 is a rest. */
  melody: number[][];
  /** MIDI root of the bass, one per bar. */
  bass: number[];
  lead?: OscillatorType;
  /** Soft kick and hi-hat under the tune (default true). */
  drums?: boolean;
}
export const loopSteps = (t: Tune) => t.melody.length * 8;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

type Ctx = AudioContext;
export type Sfx = 'jump' | 'correct' | 'trip' | 'finish' | 'reward' | 'pop' | 'home' | 'squish' | 'star' | 'bump' | 'door';

export class ChiptunePlayer {
  private volume = 0.17;
  constructor(private tune: Tune) {}
  private get eighth() { return 60 / this.tune.bpm / 2; }

  private ctx: Ctx | null = null;
  private music: GainNode | null = null;
  private fx: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private step = 0;

  private get available() {
    return typeof window !== 'undefined' && 'AudioContext' in window;
  }

  /** Creates (or wakes) the audio context. Call it from a tap. */
  unlock(): Ctx | null {
    if (!this.available) return null;
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.music = ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(ctx.destination);
      this.fx = ctx.createGain();
      this.fx.gain.value = 0.5;
      this.fx.connect(ctx.destination);
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  get playing() {
    return this.timer !== null;
  }

  startMusic(volume = 0.17) {
    const ctx = this.unlock();
    if (!ctx || !this.music || this.timer) return;
    this.volume = volume;
    this.music.gain.cancelScheduledValues(ctx.currentTime);
    this.music.gain.setTargetAtTime(volume, ctx.currentTime, 0.3);
    this.next = ctx.currentTime + 0.08;
    this.step = 0;
    this.timer = setInterval(() => this.schedule(), 60);
    this.schedule();
  }

  /** Switches to another tune. While the music plays, the old tune fades out at once and the new one fades in from its first bar. */
  setTune(tune: Tune) {
    if (this.tune === tune) return;
    this.tune = tune;
    if (!this.timer || !this.ctx || !this.music) return;
    const t = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(t);
    this.music.gain.setValueAtTime(0.0001, t);
    this.music.gain.setTargetAtTime(this.volume, t + 0.12, 0.25);
    this.next = t + 0.14;
    this.step = 0;
  }

  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.music) this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
  }

  /** The music a little quieter (or back) while something else, such as a voice, is more important. */
  duck(on: boolean) {
    if (this.ctx && this.music && this.timer) this.music.gain.setTargetAtTime(on ? 0.08 : 0.17, this.ctx.currentTime, 0.2);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.next < ctx.currentTime + 0.3) {
      this.playStep(this.step % loopSteps(this.tune), this.next);
      this.next += this.eighth;
      this.step++;
    }
  }

  private tone(type: OscillatorType, midi: number, t: number, len: number, peak: number, dest: AudioNode, lowpass = 0) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      g.connect(f);
      f.connect(dest);
    } else g.connect(dest);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private playStep(i: number, t: number) {
    const bar = Math.floor(i / 8);
    const beat = i % 8;
    const { melody, bass, lead: wave = 'square', drums = true } = this.tune;
    const note = melody[bar][beat];
    if (note) this.tone(wave, note, t, this.eighth * 0.85, 0.32, this.music!, 2600);
    // bass: the root, then the octave
    if (beat % 2 === 0) this.tone('triangle', bass[bar] + (beat % 4 === 2 ? 12 : 0), t, this.eighth * 1.6, 0.55, this.music!);
    if (drums && beat % 4 === 0) this.kick(t);
    if (drums && beat % 2 === 1) this.hat(t);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g);
    g.connect(this.music!);
    o.start(t);
    o.stop(t + 0.18);
  }

  private hat(t: number) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    const hp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = this.noise;
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(hp);
    hp.connect(g);
    g.connect(this.music!);
    s.start(t);
  }

  /** Short effects on top of the music. */
  sfx(name: Sfx, pitch = 0) {
    const ctx = this.unlock();
    if (!ctx || !this.fx) return;
    const t = ctx.currentTime + 0.01;
    const fx = this.fx;
    const sweep = (type: OscillatorType, from: number, to: number, len: number, peak: number, at = t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, at);
      o.frequency.exponentialRampToValueAtTime(to, at + len);
      g.gain.setValueAtTime(peak, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g);
      g.connect(fx);
      o.start(at);
      o.stop(at + len + 0.02);
    };
    if (name === 'jump') sweep('square', 330, 900, 0.22, 0.25);
    else if (name === 'trip') {
      sweep('sawtooth', 420, 110, 0.5, 0.22);
      sweep('square', 200, 70, 0.35, 0.18, t + 0.15);
    } else if (name === 'correct') [72, 76, 79, 84].forEach((m, k) => this.tone('square', m, t + k * 0.07, 0.22, 0.28, fx, 3000));
    else if (name === 'finish') [72, 76, 79, 84, 79, 84].forEach((m, k) => this.tone('square', m, t + k * 0.13, k > 3 ? 0.5 : 0.2, 0.3, fx, 3200));
    else if (name === 'pop') sweep('square', 520, 780, 0.08, 0.2);
    // a jelly step: a soft sine that bends up, and a lower one that wobbles back (`pitch` in semitones, so steps can climb)
    else if (name === 'squish') {
      const k = 2 ** (pitch / 12);
      sweep('sine', 240 * k, 420 * k, 0.09, 0.4);
      sweep('sine', 380 * k, 250 * k, 0.1, 0.25, t + 0.07);
    }
    // a star: a quick sparkle that climbs with `pitch` (collect them one after another and it goes higher)
    else if (name === 'star') [84, 88, 91, 96].forEach((m, k) => this.tone('triangle', m + pitch, t + k * 0.055, 0.2, 0.4, fx));
    // the mascot bumps a wall: a soft low thud and a small sad blip
    else if (name === 'bump') {
      sweep('triangle', 190, 80, 0.14, 0.5);
      sweep('sine', 520, 330, 0.12, 0.2, t + 0.05);
    }
    // the door of the house: a creak that rises into a chime
    else if (name === 'door') {
      sweep('sawtooth', 140, 260, 0.35, 0.12);
      [79, 84, 88, 91, 96].forEach((m, k) => this.tone('triangle', m, t + 0.25 + k * 0.1, 0.5, 0.4, fx));
    }
    else if (name === 'home') [67, 72, 76, 79, 84].forEach((m, k) => this.tone('triangle', m, t + k * 0.1, 0.4, 0.45, fx));
    else [84, 88, 91, 96].forEach((m, k) => this.tone('triangle', m, t + k * 0.09, 0.35, 0.4, fx));
  }
}
