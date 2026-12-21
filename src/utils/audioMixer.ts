export type MusicPresetId =
  | "none"
  | "cinematic"
  | "cyber"
  | "lofi"
  | "suspense"
  | "upbeat";

export type SfxId = "whoosh" | "pop" | "boom" | "glitch" | "ding";

export interface MusicPresetMeta {
  id: MusicPresetId;
  label: string;
  labelHi: string;
}

export const MUSIC_PRESETS: MusicPresetMeta[] = [
  { id: "cinematic", label: "Cinematic Ambient", labelHi: "सिनेमैटिक एंबिएंट" },
  { id: "cyber", label: "Cyber Synth", labelHi: "साइबर सिंथ" },
  { id: "lofi", label: "Lo-Fi Chill", labelHi: "लो-फ़ाई चिल" },
  { id: "suspense", label: "Dramatic Suspense", labelHi: "ड्रामैटिक सस्पेंस" },
  { id: "upbeat", label: "Upbeat Tech", labelHi: "अपबीट टेक" },
  { id: "none", label: "None", labelHi: "म्यूज़िक बंद" },
];

export const SFX_OPTIONS: Array<{ id: SfxId; label: string }> = [
  { id: "whoosh", label: "Whoosh" },
  { id: "pop", label: "Pop" },
  { id: "boom", label: "Boom" },
  { id: "glitch", label: "Glitch" },
  { id: "ding", label: "Ding" },
];

/**
 * Lightweight, 100% offline Web Audio API Music & SFX Synthesizer.
 * Routes both playback and optional MediaRecorder captureStream() output
 * so exported 3D/4D videos include live background music and sound effects.
 */
class StudioAudioMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private loopTimer: number | null = null;
  private activePreset: MusicPresetId = "none";
  private isMusicPlaying = false;
  private step = 0;
  private musicVolume = 0.45;
  private sfxVolume = 0.7;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;

      this.streamDest = this.ctx.createMediaStreamDestination();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.streamDest);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  public getCaptureAudioTracks(): MediaStreamTrack[] {
    const ctx = this.ensureContext();
    if (!ctx || !this.streamDest) return [];
    return this.streamDest.stream.getAudioTracks();
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    destination: AudioNode,
    attack = 0.04,
    slideTo?: number
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  private playNoiseBurst(durationSec: number, filterFreq: number, volume: number, dest: AudioNode) {
    const ctx = this.ctx;
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(now);
    noise.stop(now + durationSec + 0.03);
  }

  private triggerMusicBeat() {
    if (!this.ctx || !this.musicGain || !this.isMusicPlaying) return;
    const s = this.step++;
    const dest = this.musicGain;

    switch (this.activePreset) {
      case "cinematic": {
        const chords = [
          [130.81, 196.0, 261.63],
          [146.83, 220.0, 293.66],
          [110.0, 164.81, 220.0],
          [164.81, 246.94, 329.63],
        ];
        if (s % 4 === 0) {
          const chord = chords[Math.floor(s / 4) % chords.length];
          chord.forEach((f) => this.playTone(f, 3.4, "sine", 0.14, dest, 0.45));
        }
        if (s % 2 === 0) {
          this.playTone(65.41, 1.4, "triangle", 0.12, dest, 0.18);
        }
        break;
      }
      case "cyber": {
        const bass = [55, 55, 65.41, 73.42, 55, 55, 82.41, 65.41];
        this.playTone(bass[s % bass.length], 0.36, "sawtooth", 0.09, dest, 0.02, bass[s % bass.length] * 0.98);
        if (s % 2 === 0) {
          const arp = [220, 261.63, 329.63, 392.0];
          this.playTone(arp[(s / 2) % arp.length], 0.25, "square", 0.04, dest, 0.01);
        }
        break;
      }
      case "lofi": {
        const keys = [
          [261.63, 329.63, 392.0, 493.88],
          [220.0, 261.63, 329.63, 392.0],
          [174.61, 220.0, 261.63, 329.63],
          [196.0, 246.94, 293.66, 349.23],
        ];
        if (s % 2 === 0) {
          const k = keys[Math.floor(s / 2) % keys.length];
          k.forEach((f) => this.playTone(f, 1.35, "sine", 0.07, dest, 0.15));
        }
        break;
      }
      case "suspense": {
        const drones = [55, 58.27, 55, 61.74];
        if (s % 2 === 0) {
          this.playTone(drones[(s / 2) % drones.length], 1.6, "sawtooth", 0.08, dest, 0.25);
        }
        this.playTone(110, 0.18, "triangle", 0.14, dest, 0.01, 46);
        break;
      }
      case "upbeat": {
        const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
        this.playTone(notes[s % notes.length], 0.22, "triangle", 0.12, dest, 0.015);
        if (s % 2 === 0) {
          this.playTone(130.81, 0.16, "sine", 0.2, dest, 0.01, 55);
        }
        break;
      }
      default:
        break;
    }
  }

  public startMusic(preset: MusicPresetId) {
    this.activePreset = preset;
    this.stopMusic();
    if (preset === "none") return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isMusicPlaying = true;
    this.step = 0;
    const tempoMs =
      preset === "cyber" ? 320 : preset === "upbeat" ? 280 : preset === "lofi" ? 650 : 750;
    this.triggerMusicBeat();
    this.loopTimer = window.setInterval(() => {
      this.triggerMusicBeat();
    }, tempoMs);
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  public playSfx(id: SfxId) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const dest = this.sfxGain;

    switch (id) {
      case "whoosh":
        this.playNoiseBurst(0.45, 700, 0.35, dest);
        this.playTone(220, 0.42, "sine", 0.14, dest, 0.05, 880);
        break;
      case "pop":
        this.playTone(540, 0.12, "sine", 0.35, dest, 0.008, 180);
        break;
      case "boom":
        this.playTone(120, 0.65, "sine", 0.5, dest, 0.01, 32);
        this.playNoiseBurst(0.4, 240, 0.28, dest);
        break;
      case "glitch":
        for (let i = 0; i < 4; i++) {
          window.setTimeout(() => {
            if (!this.sfxGain) return;
            this.playTone(300 + Math.random() * 1400, 0.06, "sawtooth", 0.18, this.sfxGain, 0.005);
          }, i * 48);
        }
        break;
      case "ding":
        this.playTone(1046.5, 0.55, "sine", 0.28, dest, 0.01);
        this.playTone(1567.98, 0.45, "triangle", 0.14, dest, 0.02);
        break;
    }
  }
}

export const studioAudioMixer = new StudioAudioMixer();
