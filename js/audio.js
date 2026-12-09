(function (FR) {
  'use strict';

  let ctx = null;
  let enabled = true;

  function init() {
    const saved = FR.Storage.load();
    enabled = saved.soundEnabled !== false;
  }

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playClick() {
    tone(560, 0.06, 'triangle', 0.05);
  }

  function playSwitch() {
    tone(420, 0.07, 'sine', 0.06, 0);
    tone(620, 0.08, 'sine', 0.06, 0.05);
  }

  function playRescue() {
    tone(523.25, 0.11, 'triangle', 0.09, 0);
    tone(659.25, 0.12, 'triangle', 0.09, 0.08);
    tone(783.99, 0.16, 'triangle', 0.1, 0.16);
  }

  function playEvacuate() {
    tone(587.33, 0.1, 'sine', 0.1, 0);
    tone(880.0, 0.22, 'sine', 0.11, 0.09);
  }

  function playWater() {
    const audio = ensureContext();
    if (!audio) return;
    const bufferSize = Math.floor(audio.sampleRate * 0.18);
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    const gain = audio.createGain();
    gain.gain.value = 0.09;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    noise.start();
  }

  function playWarn() {
    tone(320, 0.14, 'sawtooth', 0.06, 0);
    tone(240, 0.16, 'sawtooth', 0.05, 0.13);
  }

  function playDamage() {
    tone(150, 0.16, 'sawtooth', 0.08, 0);
  }

  function playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => tone(n, 0.22, 'triangle', 0.1, idx * 0.1));
  }

  function playFail() {
    const notes = [392.0, 349.23, 293.66, 220.0];
    notes.forEach((n, idx) => tone(n, 0.24, 'sawtooth', 0.07, idx * 0.12));
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    FR.Storage.setSoundEnabled(enabled);
    if (enabled) playClick();
  }

  function toggle() {
    setEnabled(!enabled);
    return enabled;
  }

  FR.Audio = {
    init,
    isEnabled,
    setEnabled,
    toggle,
    playClick,
    playSwitch,
    playRescue,
    playEvacuate,
    playWater,
    playWarn,
    playDamage,
    playWin,
    playFail
  };
})(window.FR = window.FR || {});
