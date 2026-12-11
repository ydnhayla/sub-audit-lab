/*!
 * Yutnori Classic — interface wiring
 * ---------------------------------------------------------------------------
 * Builds the team cards and the throw chips from the game state, opens the
 * rules and settings dialogs, and forwards clicks and key presses to game.js.
 * Nothing in here knows the rules; it only draws the current state as HTML.
 */

import { makeTranslator, LANGS } from './i18n.js';
import { currentPlayer, HOME } from './rules.js';

const STORAGE_KEY = 'yutnori-classic-settings';

export function createUI(options) {
  const config = options.config;
  const game = options.game;
  const renderer = options.renderer;
  const audio = options.audio;
  let locale = options.locale || 'en';
  let t = makeTranslator(locale);
  let toastTimer = null;

  const el = {
    teams: document.getElementById('teams'),
    hand: document.getElementById('hand'),
    status: document.getElementById('status-line'),
    turnBadge: document.getElementById('turn-badge'),
    throwButton: document.getElementById('throw-button'),
    enterButton: document.getElementById('enter-button'),
    hintButton: document.getElementById('hint-button'),
    newButton: document.getElementById('new-button'),
    pathChoice: document.getElementById('path-choice'),
    toast: document.getElementById('toast'),
    winOverlay: document.getElementById('win-overlay'),
    winTitle: document.getElementById('win-title'),
    rulesModal: document.getElementById('rules-modal'),
    settingsModal: document.getElementById('settings-modal'),
    canvas: document.getElementById('board'),
    soundIcon: document.querySelector('[data-sound-icon]'),
    authorLink: document.getElementById('author-link')
  };

  /* ------------------------------------------------------------------ *
   * Translation
   * ------------------------------------------------------------------ */

  function translateStatic() {
    document.documentElement.lang = locale;
    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      const key = node.getAttribute('data-i18n');
      node.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (node) {
      node.setAttribute('title', t(node.getAttribute('data-i18n-title')));
    });
    const langButton = document.querySelector('[data-act="lang"]');
    if (langButton) {
      langButton.textContent = t('ui.language');
      langButton.setAttribute('aria-label', t('ui.language'));
    }
    document.title = t('app.title') + ' — ' + t('app.subtitle');
    if (el.authorLink && config.links && config.links.author) {
      el.authorLink.href = config.links.author;
      el.authorLink.hidden = false;
      el.authorLink.textContent = t('footer.credit');
    }
  }

  function setLocale(next) {
    locale = next;
    t = makeTranslator(locale);
    game.updateSettings({ locale: locale });
    renderer.configure({ config: config, t: t });
    translateStatic();
    translateDynamicLabels();
    render(game.getState());
  }

  /** Labels that are not in the static markup. */
  function translateDynamicLabels() {
    if (el.throwButton) {
      const label = el.throwButton.querySelector('[data-i18n]');
      if (label) label.textContent = t('ui.throw');
    }
    updateSoundIcon();
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */

  function render(state) {
    if (!state) return;
    renderTeams(state);
    renderHand(state);
    updateButtons(state);
    updateWin(state);
  }

  function renderTeams(state) {
    const active = currentPlayer(state);
    el.teams.innerHTML = '';
    state.players.forEach(function (player) {
      const seat = config.seats[player.id] || { color: '#888' };
      const card = document.createElement('div');
      card.className = 'team';
      card.style.setProperty('--team-color', seat.color);
      card.dataset.active = String(player.id === active.id && state.phase !== 'over');

      const swatch = document.createElement('span');
      swatch.className = 'team-swatch';
      card.appendChild(swatch);

      const nameWrap = document.createElement('div');
      nameWrap.style.flex = '1';
      nameWrap.style.minWidth = '0';
      const name = document.createElement('div');
      name.className = 'team-name';
      const seatName = locale === 'ko' && seat.korean ? seat.korean : (seat.name || player.name);
      name.textContent = player.id === 0 ? t('ui.you') + ' · ' + seatName : seatName;
      const role = document.createElement('div');
      role.className = 'team-role';
      role.textContent = player.isAI ? t('ui.computer') : t('ui.you');
      nameWrap.appendChild(name);
      nameWrap.appendChild(role);
      card.appendChild(nameWrap);

      const pips = document.createElement('div');
      pips.className = 'team-pips';
      const total = player.pieces.length;
      const home = player.pieces.filter(function (piece) { return piece.place === HOME; }).length;
      for (let i = 0; i < total; i++) {
        const pip = document.createElement('span');
        pip.className = 'pip';
        pip.dataset.filled = String(i < home);
        pips.appendChild(pip);
      }
      card.appendChild(pips);

      const scoreWrap = document.createElement('div');
      scoreWrap.style.textAlign = 'right';
      const score = document.createElement('div');
      score.className = 'team-score';
      score.textContent = home + '/' + total;
      const yard = document.createElement('div');
      yard.className = 'team-yard';
      const waiting = player.pieces.filter(function (piece) { return piece.place === 'yard'; }).length;
      yard.textContent = t('ui.yard') + ' ' + waiting;
      scoreWrap.appendChild(score);
      scoreWrap.appendChild(yard);
      card.appendChild(scoreWrap);

      el.teams.appendChild(card);
    });
  }

  function renderHand(state) {
    el.hand.innerHTML = '';
    const player = currentPlayer(state);
    if (!state.pending.length) {
      // The status line already explains what to do; keep the hand area quiet.
      return;
    }
    state.pending.forEach(function (result, index) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.selected = String(index === game.selectedResult());
      chip.dataset.bonus = String(result.bonus);
      if (result.bonus) {
        const bonus = document.createElement('span');
        bonus.className = 'bonus';
        bonus.textContent = '+1';
        chip.appendChild(bonus);
      }
      const strong = document.createElement('strong');
      strong.textContent = t(result.key);
      const small = document.createElement('small');
      small.textContent = t(result.key + '.sub');
      chip.appendChild(strong);
      chip.appendChild(small);
      chip.disabled = player.isAI;
      chip.addEventListener('click', function () { game.selectResult(index); });
      el.hand.appendChild(chip);
    });
  }

  function updateButtons(state) {
    const player = currentPlayer(state);
    const human = !player.isAI;
    const over = state.phase === 'over';
    const busy = game.isBusy();

    el.throwButton.disabled = over || busy || !human || state.phase !== 'throw';
    el.throwButton.querySelector('[data-i18n]').textContent =
      state.pending.length && state.phase === 'throw' ? t('ui.throwAgain') : t('ui.throw');

    const canEnter = !over && !busy && human && state.pending.length > 0 && hasEntry(state);
    el.enterButton.disabled = !canEnter;
    el.hintButton.disabled = over || busy || !human || !state.pending.length;
    el.newButton.disabled = false;

    el.pathChoice.hidden = !game.pathChoice();

    el.turnBadge.textContent = player.isAI ? t('status.aiTurn') : t('status.yourTurn');
    el.turnBadge.style.color = player.isAI ? 'var(--muted)' : 'var(--accent)';

    if (state.phase === 'over') {
      el.status.textContent = t('msg.win', { player: state.players[state.winner].name });
    } else if (player.isAI) {
      el.status.textContent = t('status.thinking');
    } else if (state.pending.length) {
      el.status.textContent = t('msg.chooseResult');
    } else {
      el.status.textContent = t('msg.throwFirst');
    }
  }

  function hasEntry(state) {
    const player = currentPlayer(state);
    if (player.isAI) return false;
    const result = state.pending[game.selectedResult()];
    if (!result) return false;
    return player.pieces.some(function (piece) { return piece.place === 'yard'; });
  }

  function updateWin(state) {
    const over = state.phase === 'over';
    el.winOverlay.hidden = !over;
    if (over) {
      const seat = state.players[state.winner];
      el.winTitle.textContent = seat.isAI ? t('msg.win', { player: seat.name }) : t('msg.youWin');
    }
  }

  /* ------------------------------------------------------------------ *
   * Messages
   * ------------------------------------------------------------------ */

  function showMessage(text, options) {
    const opts = options || {};
    el.status.textContent = text;
    // Guidance messages stay in the status line; events also pop the toast so
    // a capture or a finish is noticed even when the eye is on the board.
    if (!opts.tone || opts.tone === 'calm') return;
    el.toast.textContent = text;
    el.toast.dataset.tone = opts.tone;
    el.toast.classList.add('is-visible');
    if (opts.tone === 'win') return;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('is-visible');
    }, opts.duration || 2000);
  }

  /* ------------------------------------------------------------------ *
   * Sound
   * ------------------------------------------------------------------ */

  function updateSoundIcon() {
    if (!el.soundIcon) return;
    el.soundIcon.textContent = audio.isEnabled() ? '♪' : '×';
    const button = el.soundIcon.closest('button');
    if (button) button.setAttribute('aria-pressed', String(audio.isEnabled()));
  }

  /* ------------------------------------------------------------------ *
   * Modals
   * ------------------------------------------------------------------ */

  function openModal(modal) {
    modal.hidden = false;
    const focusable = modal.querySelector('button, [href], input');
    if (focusable) focusable.focus();
  }
  function closeModals() {
    el.rulesModal.hidden = true;
    el.settingsModal.hidden = true;
  }

  /* ------------------------------------------------------------------ *
   * Settings
   * ------------------------------------------------------------------ */

  function readForm() {
    const players = parseInt((document.querySelector('input[name="players"]:checked') || {}).value || '2', 10);
    const difficulty = (document.querySelector('input[name="difficulty"]:checked') || {}).value || 'normal';
    const theme = (document.querySelector('input[name="theme"]:checked') || {}).value || 'hanji';
    return {
      players: players,
      hotseat: document.getElementById('opt-hotseat').checked,
      difficulty: difficulty,
      theme: theme,
      backDo: document.getElementById('opt-backdo').checked,
      exactFinish: document.getElementById('opt-exact').checked,
      names: document.getElementById('opt-names').checked,
      routes: document.getElementById('opt-routes').checked,
      animation: document.getElementById('opt-anim').checked,
      sound: document.getElementById('opt-sound').checked,
      volume: parseFloat(document.getElementById('opt-volume').value)
    };
  }

  function writeForm(settings) {
    const setRadio = function (name, value) {
      const input = document.querySelector('input[name="' + name + '"][value="' + value + '"]');
      if (input) input.checked = true;
    };
    setRadio('players', String(settings.players || 2));
    setRadio('difficulty', settings.difficulty || 'normal');
    setRadio('theme', settings.theme || 'hanji');
    document.getElementById('opt-hotseat').checked = !!settings.hotseat;
    document.getElementById('opt-backdo').checked = settings.backDo !== false;
    document.getElementById('opt-exact').checked = !!settings.exactFinish;
    document.getElementById('opt-names').checked = settings.names !== false;
    document.getElementById('opt-routes').checked = settings.routes !== false;
    document.getElementById('opt-anim').checked = settings.animation !== false;
    document.getElementById('opt-sound').checked = settings.sound !== false;
    document.getElementById('opt-volume').value = String(settings.volume === undefined ? 0.55 : settings.volume);
  }

  function applyLive(settings) {
    document.body.dataset.theme = settings.theme;
    document.documentElement.dataset.theme = settings.theme;
    config.theme = settings.theme;
    config.board.showStationNames = settings.names;
    config.board.showLabels = settings.names;
    config.board.showRoutes = settings.routes;
    config.board.animateSticks = settings.animation;
    config.rules.backDo = settings.backDo;
    config.rules.exactFinish = settings.exactFinish;
    renderer.configure({ config: config, t: t });
    renderer.setTheme(settings.theme);
    audio.setEnabled(settings.sound);
    audio.setVolume(settings.volume);
    updateSoundIcon();
    game.updateSettings({ difficulty: settings.difficulty, theme: settings.theme });
    persist(settings);
  }

  function persist(settings) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign({ locale: locale }, settings)));
    } catch (error) {
      /* storage can be blocked; the game still runs */
    }
  }

  function loadSaved() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function startFromForm() {
    const settings = readForm();
    applyLive(settings);
    game.updateSettings({
      players: settings.players,
      humans: settings.hotseat ? settings.players : 1,
      difficulty: settings.difficulty,
      theme: settings.theme,
      locale: locale
    });
    closeModals();
    game.start();
    showMessage(t('msg.newGame'), { tone: 'calm' });
  }

  /* ------------------------------------------------------------------ *
   * Events
   * ------------------------------------------------------------------ */

  document.addEventListener('click', function (event) {
    const action = event.target.closest('[data-act]');
    if (!action) return;
    const name = action.getAttribute('data-act');
    audio.unlock();
    if (name === 'rules') { audio.click(); openModal(el.rulesModal); }
    else if (name === 'settings') {
      audio.click();
      writeForm(Object.assign({
        players: game.getSettings().players,
        difficulty: game.getSettings().difficulty,
        theme: config.theme,
        sound: audio.isEnabled(),
        volume: audio.getVolume(),
        backDo: config.rules.backDo,
        exactFinish: config.rules.exactFinish,
        names: config.board.showLabels,
        routes: config.board.showRoutes,
        animation: config.board.animateSticks
      }, loadSaved() || {}));
      openModal(el.settingsModal);
    }
    else if (name === 'close') { closeModals(); }
    else if (name === 'sound') {
      audio.setEnabled(!audio.isEnabled());
      updateSoundIcon();
      const saved = readForm();
      persist(saved);
    }
    else if (name === 'lang') {
      const next = locale === 'ko' ? 'en' : 'ko';
      setLocale(next);
      const saved = readForm();
      persist(saved);
    }
    else if (name === 'throw') { game.throwNow(); }
    else if (name === 'enter') { game.enterFromYard(); }
    else if (name === 'hint') { game.hint(); }
    else if (name === 'new-game') {
      if (window.confirm(t('ui.confirmNew'))) game.start();
    }
    else if (name === 'rematch') { game.start(); }
    else if (name === 'restart') { startFromForm(); }
    else if (name === 'path-outer') { game.choosePath('outer'); }
    else if (name === 'path-inner') { game.choosePath('inner'); }
  });

  ['opt-backdo', 'opt-exact', 'opt-names', 'opt-routes', 'opt-anim', 'opt-sound'].forEach(function (id) {
    const node = document.getElementById(id);
    if (node) node.addEventListener('change', function () { applyLive(readForm()); });
  });
  const volume = document.getElementById('opt-volume');
  if (volume) volume.addEventListener('input', function () { applyLive(readForm()); });
  document.querySelectorAll('input[name="theme"]').forEach(function (input) {
    input.addEventListener('change', function () { applyLive(readForm()); });
  });

  el.canvas.addEventListener('click', function (event) {
    audio.unlock();
    const point = renderer.pointFromEvent(event);
    const node = renderer.hitTest(point.x, point.y);
    if (node) game.clickNode(node);
  });

  el.canvas.addEventListener('pointermove', function (event) {
    const point = renderer.pointFromEvent(event);
    const node = renderer.hitTest(point.x, point.y);
    renderer.setView({ hover: node });
  });
  el.canvas.addEventListener('pointerleave', function () {
    renderer.setView({ hover: null });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { closeModals(); return; }
    if (event.target && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (event.key === ' ' || event.code === 'Space') {
      event.preventDefault();
      game.throwNow();
    } else if (/^[1-4]$/.test(event.key)) {
      const index = parseInt(event.key, 10) - 1;
      if (game.pathChoice()) game.choosePath(index === 0 ? 'outer' : 'inner');
      else game.selectResult(index);
    } else if (event.key === 'Enter') {
      game.enterFromYard();
    } else if (event.key === 'h' || event.key === 'H') {
      game.hint();
    } else if (event.key === 'n' || event.key === 'N') {
      game.start();
    }
  });

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  const saved = loadSaved();
  if (saved) {
    if (saved.locale && LANGS[saved.locale]) locale = saved.locale;
    t = makeTranslator(locale);
    Object.assign(config.rules, {
      backDo: saved.backDo !== false,
      exactFinish: !!saved.exactFinish
    });
    config.theme = saved.theme || config.theme;
    config.board.showLabels = saved.names !== false;
    config.board.showStationNames = saved.names !== false;
    config.board.showRoutes = saved.routes !== false;
    config.board.animateSticks = saved.animation !== false;
    document.body.dataset.theme = config.theme;
    document.documentElement.dataset.theme = config.theme;
  }

  translateStatic();
  translateDynamicLabels();
  updateSoundIcon();

  const initial = Object.assign({
    players: saved && saved.players ? saved.players : (config.players || 2),
    hotseat: saved ? !!saved.hotseat : false,
    difficulty: (saved && saved.difficulty) || (config.ai && config.ai.difficulty) || 'normal',
    theme: config.theme
  });
  game.updateSettings({
    players: initial.players,
    humans: initial.hotseat ? initial.players : 1,
    difficulty: initial.difficulty,
    theme: initial.theme,
    locale: locale
  });

  return {
    render: render,
    showMessage: showMessage,
    setLocale: setLocale,
    translateStatic: translateStatic,
    getLocale: function () { return locale; },
    readForm: readForm
  };
}
