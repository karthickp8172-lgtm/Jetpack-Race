import { AUDIO_CONFIG } from './config.js';

/**
 * Web Audio API sound synthesizer for JETPACK RACE.
 * Handles browser autoplay restrictions safely, provides a master mute toggle,
 * and synthesizes all sound effects without external audio assets.
 */
export class SoundManager {
  constructor() {
    this.enabled = AUDIO_CONFIG.defaultEnabled;
    this.masterVolume = AUDIO_CONFIG.masterVolume;

    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;

    this.thrustNodes = null;
    this.isThrustSoundActive = false;
  }

  /**
   * Lazily initialize or resume AudioContext only on user interaction.
   * @returns {boolean} True if audio context is ready for playback
   */
  unlock() {
    if (typeof window === 'undefined') {
      return false;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return false;
    }

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? this.masterVolume : 0;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return true;
    } catch {
      return false;
    }
  }

  createNoiseBuffer(ctx) {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  isEnabled() {
    return this.enabled;
  }

  /**
   * Toggle master sound state and mute/unmute output cleanly.
   * @param {boolean} nextEnabled
   */
  setEnabled(nextEnabled) {
    this.enabled = Boolean(nextEnabled);

    if (!this.enabled) {
      this.setThrustActive(false);
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.masterVolume : 0,
        this.ctx.currentTime,
        0.02
      );
    }

    return this.enabled;
  }

  toggle() {
    this.unlock();
    return this.setEnabled(!this.enabled);
  }

  /**
   * Control continuous jetpack thruster sound loop.
   * @param {boolean} active
   */
  setThrustActive(active) {
    const shouldPlay = Boolean(active) && this.enabled;

    if (shouldPlay && this.thrustNodes) {
      return;
    }
    if (!shouldPlay && !this.thrustNodes && !this.isThrustSoundActive) {
      return;
    }

    if (!shouldPlay) {
      this.isThrustSoundActive = false;
      this.stopThrustLoop();
      return;
    }

    if (!this.ctx || !this.masterGain) {
      this.unlock();
      if (!this.ctx || !this.masterGain) {
        this.isThrustSoundActive = false;
        return;
      }
    }

    this.startThrustLoop();
    this.isThrustSoundActive = Boolean(this.thrustNodes);
  }

  startThrustLoop() {
    if (this.thrustNodes || !this.ctx || !this.masterGain || !this.noiseBuffer) {
      return;
    }

    try {
      const now = this.ctx.currentTime;

      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.Q.setValueAtTime(1.1, now);

      const humOsc = this.ctx.createOscillator();
      humOsc.type = 'sawtooth';
      humOsc.frequency.setValueAtTime(86, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.06);

      const humGain = this.ctx.createGain();
      humGain.gain.setValueAtTime(0.18, now);

      source.connect(filter);
      filter.connect(gain);
      humOsc.connect(humGain);
      humGain.connect(gain);
      gain.connect(this.masterGain);

      source.onended = () => {
        try {
          source.disconnect();
          filter.disconnect();
          humOsc.disconnect();
          humGain.disconnect();
          gain.disconnect();
        } catch {
          // Ignore cleanup errors on already-disconnected nodes
        }
      };

      source.start(now);
      humOsc.start(now);

      this.thrustNodes = { source, humOsc, gain };
    } catch {
      this.thrustNodes = null;
    }
  }

  stopThrustLoop() {
    if (!this.thrustNodes || !this.ctx) {
      return;
    }

    const { source, humOsc, gain } = this.thrustNodes;
    this.thrustNodes = null;

    try {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

      source.stop(now + 0.08);
      humOsc.stop(now + 0.08);
    } catch {
      // Ignore already-stopped audio nodes
    }
  }

  playTone({
    type = 'sine',
    startFreq = 440,
    endFreq = 440,
    duration = 0.12,
    volume = 0.25,
    delay = 0,
  }) {
    if (!this.enabled || !this.unlock() || !this.ctx || !this.masterGain) {
      return;
    }

    try {
      const startTime = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, startTime);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          startTime + duration
        );
      }

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore cleanup errors on already-disconnected nodes
        }
      };

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // Safe fallback when Web Audio is restricted
    }
  }

  playButtonClick() {
    this.playTone({
      type: 'triangle',
      startFreq: 620,
      endFreq: 920,
      duration: 0.055,
      volume: 0.22,
    });
  }

  playCheckpoint() {
    this.playTone({
      type: 'sine',
      startFreq: 523.25,
      endFreq: 659.25,
      duration: 0.11,
      volume: 0.28,
      delay: 0,
    });
    this.playTone({
      type: 'triangle',
      startFreq: 783.99,
      endFreq: 1046.5,
      duration: 0.16,
      volume: 0.26,
      delay: 0.06,
    });
  }

  playHazardHit() {
    this.playTone({
      type: 'sawtooth',
      startFreq: 210,
      endFreq: 58,
      duration: 0.24,
      volume: 0.36,
      delay: 0,
    });
    this.playTone({
      type: 'square',
      startFreq: 130,
      endFreq: 45,
      duration: 0.2,
      volume: 0.22,
      delay: 0.03,
    });
  }

  playLevelComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.01,
        duration: idx === notes.length - 1 ? 0.34 : 0.14,
        volume: 0.28,
        delay: idx * 0.085,
      });
    });
  }

  playGameOver() {
    const notes = [340, 250, 175];
    notes.forEach((freq, idx) => {
      this.playTone({
        type: 'sawtooth',
        startFreq: freq,
        endFreq: freq * 0.78,
        duration: 0.22,
        volume: 0.26,
        delay: idx * 0.14,
      });
    });
  }

  destroy() {
    this.stopThrustLoop();
    if (this.ctx && typeof this.ctx.close === 'function') {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
