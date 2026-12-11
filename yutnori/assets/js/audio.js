/*!
 * Yutnori Classic — sound
 * ---------------------------------------------------------------------------
 * Every sound is synthesised with the Web Audio API at runtime: the item ships
 * no audio files, so there is nothing to license and nothing extra to download.
 * Browsers keep audio locked until the first tap or click — `unlock()` is called
 * from the first user gesture and is safe to call repeatedly.
 */

export function createAudio(config, storageKey) {
  const configRef = config || { enabled: true, volume: 0.55 };
  let ctx = null;
  let master = null;
  let enabled = configRef.enabled !== false;
  let volume = typeof configRef.volume === 'number' ? configRef.volume : 0.55;

  const saved = readSetting();
  if (saved && typeof saved.enabled === 'boolean') enabled = saved.enabled;
  if (saved && typeof saved.volume === 'number') volume = saved.volume;

  function readSetting() {
    try {
      const raw = window.localStorage.getItem(storageKey || 'yut-audio');
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function persist() {
    try {
      window.localStorage.setItem(storageKey || 'yut-audio', JSON.stringify({ enabled: enabled, volume: volume }));
    } catch (error) {
      /* private mode: sound still works for this visit */
    }
  }

  function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = enabled ? volume : 0;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const context = ensure();
    if (!context) return;
    if (context.state === 'suspended') context.resume();
  }

  function now() {
    return ctx ? ctx.currentTime : 0;
  }

  /** A short percussive knock: filtered noise burst plus a low thump. */
  function knock(when, strength, tone) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.9 * strength, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    gain.connect(master);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(tone, when);
    osc.frequency.exponentialRampToValueAtTime(tone * 0.55, when + 0.12);
    osc.connect(gain);
    osc.start(when);
    osc.stop(when + 0.2);

    const noiseLength = Math.floor(ctx.sampleRate * 0.05);
    const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / noiseLength);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.35 * strength;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start(when);
  }

  function tone(when, freq, duration, type, level) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level === undefined ? 0.25 : level, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  const api = {
    unlock: unlock,
    isEnabled: function () { return enabled; },
    getVolume: function () { return volume; },
    setEnabled: function (next) {
      enabled = !!next;
      persist();
      if (master) master.gain.value = enabled ? volume : 0;
    },
    setVolume: function (next) {
      volume = Math.max(0, Math.min(1, next));
      persist();
      if (master) master.gain.value = enabled ? volume : 0;
    },

    /** Four sticks hitting the mat. */
    sticks: function () {
      if (!enabled || !ensure()) return;
      for (let i = 0; i < 4; i++) {
        knock(now() + i * 0.045 + Math.random() * 0.02, 0.8 - i * 0.08, 240 + Math.random() * 120);
      }
    },

    /** One station of travel. */
    step: function (index) {
      if (!enabled || !ensure()) return;
      knock(now(), 0.28, 620 + (index || 0) * 40);
    },

    /** Capturing an opponent. */
    capture: function () {
      if (!enabled || !ensure()) return;
      const when = now();
      knock(when, 1, 180);
      tone(when + 0.03, 320, 0.22, 'sawtooth', 0.16);
      tone(when + 0.12, 180, 0.3, 'sine', 0.2);
    },

    /** A piece reaches home. */
    finish: function () {
      if (!enabled || !ensure()) return;
      const when = now();
      [523.25, 659.25, 783.99].forEach(function (freq, i) {
        tone(when + i * 0.07, freq, 0.24, 'sine', 0.18);
      });
    },

    /** Yut or Mo: an extra throw. */
    bonus: function () {
      if (!enabled || !ensure()) return;
      const when = now();
      tone(when, 880, 0.12, 'triangle', 0.16);
      tone(when + 0.09, 1174, 0.16, 'triangle', 0.14);
    },

    /** Winning fanfare. */
    win: function () {
      if (!enabled || !ensure()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach(function (freq, i) {
        tone(now() + i * 0.12, freq, 0.36, 'triangle', 0.2);
      });
    },

    /** Interface click. */
    click: function () {
      if (!enabled || !ensure()) return;
      knock(now(), 0.18, 900);
    }
  };

  return api;
}
