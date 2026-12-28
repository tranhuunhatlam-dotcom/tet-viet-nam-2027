// Web Audio API Synthesizer for Tết Sound Effects & Pentatonic Background Melody
// No external audio files required; strictly requires user interaction to start music.

class TetAudioEngine {
  constructor() {
    this.ctx = null;
    this.isMusicPlaying = false;
    this.musicTimer = null;
    this.noteIndex = 0;
  }

  getContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.15, type = 'sine', volume = 0.12, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(680, 0.06, 'triangle', 0.08);
  }

  playJump() {
    this.playTone(420, 0.09, 'sine', 0.09, 0);
    this.playTone(640, 0.11, 'sine', 0.08, 0.05);
  }

  playSlide() {
    this.playTone(360, 0.08, 'triangle', 0.08, 0);
    this.playTone(220, 0.1, 'triangle', 0.07, 0.05);
  }

  playCoin() {
    this.playTone(880, 0.08, 'sine', 0.1, 0);
    this.playTone(1174.66, 0.12, 'sine', 0.1, 0.06);
  }

  playCombo() {
    this.playTone(659.25, 0.08, 'triangle', 0.09, 0);
    this.playTone(987.77, 0.14, 'triangle', 0.1, 0.06);
  }

  playWin() {
    // Joyful Vietnamese pentatonic arpeggio (C5 - D5 - E5 - G5 - A5 - C6)
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.22, 'triangle', 0.14, idx * 0.075);
    });
  }

  playLose() {
    this.playTone(260, 0.22, 'sine', 0.12, 0);
    this.playTone(196, 0.35, 'sine', 0.12, 0.14);
  }

  playOpenEnvelope() {
    const notes = [659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.28, 'sine', 0.15, idx * 0.06);
    });
  }

  playDiceShake() {
    for (let i = 0; i < 6; i++) {
      const freq = 220 + Math.random() * 240;
      this.playTone(freq, 0.05, 'square', 0.04, i * 0.08);
    }
  }

  playFirework() {
    const ctx = this.getContext();
    if (!ctx) return;

    // Low boom
    this.playTone(110, 0.35, 'sawtooth', 0.1, 0);
    // Sparkle crackles
    const sparkles = [880, 1174, 1396, 1567, 1760];
    sparkles.forEach((freq, i) => {
      this.playTone(freq, 0.12, 'sine', 0.06, 0.1 + i * 0.045);
    });
  }

  toggleBgMusic() {
    if (this.isMusicPlaying) {
      this.stopBgMusic();
      return false;
    } else {
      this.startBgMusic();
      return true;
    }
  }

  startBgMusic() {
    if (this.isMusicPlaying) return;
    this.getContext();
    this.isMusicPlaying = true;

    // Gentle festive pentatonic spring melody (C-D-E-G-A)
    const melody = [
      523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0,
      440.0, 523.25, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99,
      659.25, 587.33, 523.25, 587.33, 523.25, 0, 523.25, 0,
    ];

    const playNext = () => {
      if (!this.isMusicPlaying) return;
      const freq = melody[this.noteIndex % melody.length];
      if (freq > 0) {
        this.playTone(freq, 0.42, 'sine', 0.055);
      }
      this.noteIndex += 1;
      this.musicTimer = window.setTimeout(playNext, 380);
    };

    playNext();
  }

  stopBgMusic() {
    this.isMusicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audioEngine = new TetAudioEngine();
