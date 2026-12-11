/*!
 * Yutnori Classic — entry point
 * ---------------------------------------------------------------------------
 * Wires the five pieces together in this order:
 *   config -> language -> audio -> renderer -> game -> interface
 * Nothing is bundled and nothing is fetched: five ES modules and one CSS file.
 */

import { CONFIG } from './config.js';
import { pickLocale, makeTranslator } from './i18n.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createGame } from './game.js';
import { createUI } from './ui.js';

function boot() {
  const locale = pickLocale(CONFIG.locale);
  const t = makeTranslator(locale);

  const audio = createAudio(CONFIG.audio, 'yutnori-classic-audio');
  const canvas = document.getElementById('board');
  const renderer = createRenderer(canvas, { config: CONFIG, t: t });

  let ui = null;
  const game = createGame({
    config: CONFIG,
    renderer: renderer,
    audio: audio,
    t: t,
    locale: locale,
    onChange: function (state) {
      if (ui) ui.render(state);
    },
    onMessage: function (text, options) {
      if (ui) ui.showMessage(text, options);
    },
    onLog: function () {
      /* reserved for a future match-log panel */
    }
  });

  ui = createUI({
    config: CONFIG,
    game: game,
    renderer: renderer,
    audio: audio,
    locale: locale
  });

  renderer.start();
  game.start();

  // Resize handling: the canvas is fluid, so re-measure on container changes.
  const observer = new ResizeObserver(function () {
    renderer.resize();
  });
  observer.observe(canvas.parentElement || canvas);
  window.addEventListener('resize', function () { renderer.resize(); });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { renderer.resize(); }, 220);
  });

  // First gesture unlocks audio on mobile browsers.
  const unlock = function () {
    audio.unlock();
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);

  // Expose for the test page and for buyers who want to poke at the engine.
  window.YutnoriGame = {
    config: CONFIG,
    renderer: renderer,
    game: game,
    ui: ui,
    audio: audio,
    translate: t
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
