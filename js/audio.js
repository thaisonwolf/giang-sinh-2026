// ============================================================================
// QUẢN LÝ ÂM THANH & NHẠC HỘP GIÁNG SINH (WEB AUDIO + MP3 TÙY CHỌN)
// ============================================================================

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
};

// Giai điệu hộp nhạc nhẹ nhàng: We Wish You a Merry Christmas + Jingle Bells
const MELODY_SEQUENCE = [
  // We Wish You a Merry Christmas
  ["D4", 0.42], ["G4", 0.42], ["G4", 0.22], ["A4", 0.22], ["G4", 0.22], ["F4", 0.22],
  ["E4", 0.42], ["E4", 0.42], ["E4", 0.42], ["A4", 0.42], ["A4", 0.22], ["B4", 0.22],
  ["A4", 0.22], ["G4", 0.22], ["F4", 0.42], ["D4", 0.42], ["D4", 0.42], ["B4", 0.42],
  ["B4", 0.22], ["C5", 0.22], ["B4", 0.22], ["A4", 0.22], ["G4", 0.42], ["E4", 0.42],
  ["D4", 0.22], ["D4", 0.22], ["E4", 0.42], ["A4", 0.42], ["F4", 0.42], ["G4", 0.85],
  [null, 0.35],
  // Jingle Bells chorus
  ["E5", 0.32], ["E5", 0.32], ["E5", 0.64],
  ["E5", 0.32], ["E5", 0.32], ["E5", 0.64],
  ["E5", 0.32], ["G5", 0.32], ["C5", 0.45], ["D5", 0.22], ["E5", 0.85],
  ["F5", 0.32], ["F5", 0.32], ["F5", 0.45], ["F5", 0.22],
  ["F5", 0.32], ["E5", 0.32], ["E5", 0.32], ["E5", 0.18], ["E5", 0.18],
  ["E5", 0.32], ["D5", 0.32], ["D5", 0.32], ["E5", 0.32], ["D5", 0.6], ["G5", 0.72],
  [null, 0.5],
];

export class AudioManager {
  constructor(customMusicUrl, volume = 0.45) {
    this.customMusicUrl = customMusicUrl;
    this.volume = volume;
    this.ctx = null;
    this.masterGain = null;
    this.customAudio = null;
    this.usingCustom = false;
    this.muted = false;
    this.started = false;
    this.synthTimer = null;
    this.noteIndex = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async startMusic() {
    this.ensureContext();
    if (this.started) return;
    this.started = true;

    // Kiểm tra xem anh có thả file bgm.mp3 vào assets/music/ không
    if (this.customMusicUrl) {
      try {
        const res = await fetch(this.customMusicUrl, { method: "HEAD" });
        if (res.ok) {
          this.customAudio = new Audio(this.customMusicUrl);
          this.customAudio.loop = true;
          this.customAudio.volume = this.muted ? 0 : this.volume;
          await this.customAudio.play();
          this.usingCustom = true;
          return;
        }
      } catch {
        // Không có file nhạc tùy chỉnh -> dùng nhạc hộp tích hợp sẵn
      }
    }

    this.usingCustom = false;
    this.scheduleNextNote();
  }

  scheduleNextNote() {
    if (!this.started || this.usingCustom) return;
    const [note, dur] = MELODY_SEQUENCE[this.noteIndex];
    this.noteIndex = (this.noteIndex + 1) % MELODY_SEQUENCE.length;

    if (note && !this.muted) {
      this.playBellNote(NOTE_FREQ[note], dur * 1.15, 0.16);
    }
    this.synthTimer = setTimeout(() => this.scheduleNextNote(), dur * 1000);
  }

  playBellNote(freq, duration = 0.5, gainPeak = 0.16) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.18, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.03);
    harmonic.stop(now + duration + 0.03);
  }

  playKeyBeep(digit = 5) {
    const base = 520 + (Number(digit) || 0) * 32;
    this.playBellNote(base, 0.18, 0.22);
  }

  playError() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.22);
    env.gain.setValueAtTime(0.08, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playUnlock() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      setTimeout(() => this.playBellNote(freq, 0.65, 0.24), i * 85);
    });
  }

  playGiftOpen() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playBellNote(freq, 0.7, 0.26), i * 75);
    });
  }

  playSparkle() {
    this.playBellNote(1046.5, 0.3, 0.18);
    setTimeout(() => this.playBellNote(1318.5, 0.35, 0.15), 70);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
    if (this.customAudio) {
      this.customAudio.volume = this.muted ? 0 : this.volume;
    }
    return this.muted;
  }
}
