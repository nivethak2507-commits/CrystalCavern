/**
 * Procedural Web Audio synthesizer for G0432: Crystal Cavern.
 * Produces crystal chimes, jumps, switch activations, impacts, and fanfares
 * without requiring external audio assets.
 */
(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      try {
        this.muted = localStorage.getItem('cc_muted') === '1';
      } catch (_) {
        this.muted = false;
      }
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      try {
        localStorage.setItem('cc_muted', this.muted ? '1' : '0');
      } catch (_) {}
      return this.muted;
    }

    playTone(freq, duration, type = 'sine', gainPeak = 0.14, delay = 0, endFreq = null) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playJump() {
      this.playTone(230, 0.14, 'triangle', 0.12, 0, 520);
    }

    playCrystal(index = 0) {
      // Ascending harmonic chime depending on crystal pitch variety
      const baseNotes = [587.33, 659.25, 783.99, 880, 987.77, 1046.5];
      const root = baseNotes[index % baseNotes.length];
      this.playTone(root, 0.22, 'sine', 0.14, 0, root * 1.03);
      this.playTone(root * 1.5, 0.26, 'triangle', 0.09, 0.04, root * 2);
    }

    playEnergy() {
      this.playTone(440, 0.16, 'sine', 0.11, 0, 660);
      this.playTone(660, 0.2, 'sine', 0.09, 0.07, 880);
    }

    playSwitch() {
      this.playTone(330, 0.15, 'triangle', 0.14, 0);
      this.playTone(495, 0.22, 'sine', 0.13, 0.08);
      this.playTone(660, 0.26, 'sine', 0.1, 0.15);
    }

    playPortalOpen() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone(n, 0.35, 'triangle', 0.12, i * 0.08);
      });
    }

    playHit() {
      this.playTone(170, 0.22, 'sawtooth', 0.14, 0, 55);
      this.playTone(110, 0.25, 'square', 0.08, 0.02, 42);
    }

    playRockFall() {
      this.playTone(125, 0.18, 'sawtooth', 0.07, 0, 60);
    }

    playLevelClear() {
      const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      melody.forEach((n, i) => {
        this.playTone(n, 0.3, 'triangle', 0.13, i * 0.09);
      });
    }

    playVictory() {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
      fanfare.forEach((n, i) => {
        this.playTone(n, 0.38, 'triangle', 0.14, i * 0.1);
      });
    }

    playGameOver() {
      const notes = [349.23, 311.13, 277.18, 207.65];
      notes.forEach((n, i) => {
        this.playTone(n, 0.34, 'sawtooth', 0.09, i * 0.14, n * 0.92);
      });
    }

    playUiClick() {
      this.playTone(540, 0.06, 'sine', 0.08, 0, 720);
    }
  }

  global.CrystalAudio = new SoundEngine();
})(window);

// Ensure audio context starts only after user interaction.
function resumeAudioContext(context) {
    if (context && context.state === 'suspended') {
        return context.resume();
    }
    return Promise.resolve();
}
// Keep audio volume within the supported range.
function clampAudioVolume(volume) {
    return Math.max(0, Math.min(1, Number(volume) || 0));
}
// Check whether an audio volume value is valid.
function isValidAudioVolume(value) {
    return typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 1;
}