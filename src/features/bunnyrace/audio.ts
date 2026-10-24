/**
 * Music and sound effects for the race, synthesized with Web Audio, so the game ships no audio files and no licensing
 * questions. A bouncy 8-bar loop in C major (C – Am – F – G, twice) with a square-wave tune, a triangle bass, a soft
 * kick and hi-hat. Browsers only let audio start after a tap: call `unlock()` from a click handler.
 * Everything is a no-op where Web Audio does not exist (tests, old browsers).
 */
export const BPM = 132;
const EIGHTH = 60 / BPM / 2;
/** MIDI notes, 8 eighth notes per bar; 0 is a rest. */
export const MELODY: number[][] = [
  [76, 76, 79, 76, 72, 76, 79, 0],
  [81, 81, 79, 76, 72, 76, 81, 0],
  [77, 77, 81, 77, 72, 77, 81, 0],
  [74, 79, 71, 74, 79, 74, 71, 0],
  [76, 79, 84, 79, 76, 79, 72, 0],
  [81, 79, 76, 79, 81, 84, 81, 0],
  [77, 81, 84, 81, 77, 72, 77, 0],
  [79, 79, 83, 79, 74, 71, 74, 79],
];
export const BASS_ROOTS = [48, 45, 41, 43, 48, 45, 41, 43];
export const LOOP_STEPS = MELODY.length * 8;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

type Ctx = AudioContext;
export type Sfx = 'jump' | 'correct' | 'trip' | 'finish' | 'reward';

class RaceAudio {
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
    this.music.gain.cancelScheduledValues(ctx.currentTime);
    this.music.gain.setTargetAtTime(volume, ctx.currentTime, 0.3);
    this.next = ctx.currentTime + 0.08;
    this.step = 0;
    this.timer = setInterval(() => this.schedule(), 60);
    this.schedule();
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
      this.playStep(this.step % LOOP_STEPS, this.next);
      this.next += EIGHTH;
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
    const lead = MELODY[bar][beat];
    if (lead) this.tone('square', lead, t, EIGHTH * 0.85, 0.32, this.music!, 2600);
    // bouncy bass: root, then the octave
    if (beat % 2 === 0) this.tone('triangle', BASS_ROOTS[bar] + (beat % 4 === 2 ? 12 : 0), t, EIGHTH * 1.6, 0.55, this.music!);
    if (beat % 4 === 0) this.kick(t);
    if (beat % 2 === 1) this.hat(t);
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
  sfx(name: Sfx) {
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
    else [84, 88, 91, 96].forEach((m, k) => this.tone('triangle', m, t + k * 0.09, 0.35, 0.4, fx));
  }
}

export const raceAudio = new RaceAudio();
