/*!
 * Yutnori Classic — turn driver
 * ---------------------------------------------------------------------------
 * Glue between the rules engine, the canvas renderer, the sound and the UI.
 * It owns the timing: throw the sticks, wait for the animation, apply the move,
 * fly the captured pieces home, then hand over to the computer or the player.
 *
 * The UI talks to this object only through the methods at the bottom.
 */

import * as R from './rules.js';
import { chooseMove } from './ai.js';

const sleep = function (ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
};

export function createGame(options) {
  const config = options.config;
  const renderer = options.renderer;
  const audio = options.audio;
  const t = options.t;
  const onChange = options.onChange || function () {};
  const onMessage = options.onMessage || function () {};
  const onLog = options.onLog || function () {};

  const rng = Math.random;
  let state = null;
  let busy = false;
  let selectedResult = 0;
  let selectedUnit = null;
  let pathChoice = null;      // { outer: move, inner: move } while the player picks
  let hint = null;
  let settings = {
    players: config.players || 2,
    humans: 1,
    difficulty: (config.ai && config.ai.difficulty) || 'normal',
    theme: config.theme,
    locale: (options.locale) || 'en'
  };

  /* ------------------------------------------------------------------ *
   * Setup
   * ------------------------------------------------------------------ */

  function seatAI(count, humans) {
    const seats = [];
    for (let i = 0; i < count; i++) seats.push(i >= humans);
    return seats;
  }

  function startMatch() {
    const count = settings.players;
    const humans = Math.min(settings.humans, count);
    state = R.createState({
      players: count,
      ai: seatAI(count, humans),
      names: seatNames(count),
      rules: Object.assign({}, config.rules),
      seed: Math.floor(Math.random() * 1e9)
    });
    selectedResult = 0;
    selectedUnit = null;
    pathChoice = null;
    hint = null;
    renderer.setState(state);
    renderer.setView({ selected: null, movable: {}, hint: null, hover: null });
    renderer.setSticks([false, false, false, false], 1);
    onChange(state);
    onMessage(t(needsThrowMessageKey()), { tone: 'calm' });
    scheduleAI();
  }

  function seatNames(count) {
    const names = [];
    for (let i = 0; i < count; i++) {
      const seat = (config.seats && config.seats[i]) || null;
      const base = seat ? (settings.locale === 'ko' ? seat.korean : seat.name) : 'Team ' + (i + 1);
      names.push(i === 0 ? t('ui.you') + ' · ' + base : base);
    }
    return names;
  }

  function needsThrowMessageKey() {
    return 'msg.throwFirst';
  }

  /* ------------------------------------------------------------------ *
   * Throwing
   * ------------------------------------------------------------------ */

  function animateSticks(flat) {
    return new Promise(function (resolve) {
      const duration = (config.timing && config.timing.stickThrow) || 760;
      const start = performance.now();
      renderer.setSticks(flat, 0);
      function step(now) {
        const p = Math.min(1, (now - start) / duration);
        renderer.setSticks(flat, p);
        if (p < 1) requestAnimationFrame(step);
        else {
          renderer.setSticks(flat, 1);
          resolve();
        }
      }
      requestAnimationFrame(step);
    });
  }

  async function throwNow() {
    if (!state || state.phase !== 'throw') return;
    const seat = R.currentPlayer(state);
    if (seat.isAI) return;
    if (busy) return;
    busy = true;
    try {
      const rolled = R.rollSticksDetailed(state.rules, rng);
      audio.sticks();
      if (config.board && config.board.animateSticks === false) {
        renderer.setSticks(rolled.flat, 1);
      } else {
        await animateSticks(rolled.flat);
      }
      const applied = R.doThrowKey(state, rolled.key);
      state = applied.state;
      renderer.setState(state);
      selectedResult = state.pending.length - 1;
      onChange(state);
      announceThrow(applied.result);
      busy = false;
      if (applied.result.bonus) audio.bonus();
      afterChange();
    } finally {
      busy = false;
    }
  }

  function announceThrow(result) {
    const key = result.key;
    onLog(t(key) + ' · ' + t(key + '.sub'), 'throw');
    if (state.phase === 'move') {
      onMessage(t('msg.chooseResult'), { tone: 'calm' });
    }
  }

  /* ------------------------------------------------------------------ *
   * Selecting and moving
   * ------------------------------------------------------------------ */

  function resultList() {
    return state ? state.pending : [];
  }

  function selectResult(index) {
    // A player may spend a throw before taking the extra throw it earned, so
    // selection is allowed whenever a result is waiting, not only in 'move'.
    if (busy || !state || !state.pending.length) return;
    if (index < 0 || index >= state.pending.length) return;
    selectedResult = index;
    selectedUnit = null;
    pathChoice = null;
    hint = null;
    audio.click();
    refreshMovable();
    onMessage(t('msg.choosePiece'), { tone: 'calm' });
  }

  /** Which stations hold a piece the current throw can move? */
  function refreshMovable() {
    if (!state || !state.pending.length) {
      renderer.setView({ movable: {} });
      return;
    }
    const player = R.currentPlayer(state);
    const result = state.pending[selectedResult];
    if (!result) {
      renderer.setView({ movable: {} });
      return;
    }
    const moves = R.legalMoves(state, player.id, result);
    const movable = {};
    moves.forEach(function (move) {
      move.pieceIds.forEach(function (id) { movable[id] = true; });
    });
    renderer.setView({ movable: movable, selected: selectedUnit, hint: hint });
  }

  /** A click on the board: pick the unit standing on that station. */
  function clickNode(node) {
    if (busy || !state || !state.pending.length || !node) return;
    const player = R.currentPlayer(state);
    if (player.isAI) return;
    const result = state.pending[selectedResult];
    if (!result) return;

    const moves = R.legalMoves(state, player.id, result).filter(function (move) {
      if (move.from === R.YARD) return false;
      return move.from === node;
    });
    if (!moves.length) return;

    hint = null;
    if (moves.length > 1) {
      // Two routes from a shortcut corner: ask the player which one.
      pathChoice = { outer: null, inner: null };
      moves.forEach(function (move) {
        pathChoice[move.choice === 'inner' ? 'inner' : 'outer'] = move;
      });
      selectedUnit = { pieceIds: moves[0].pieceIds, place: node };
      renderer.setView({ selected: selectedUnit, pathChoice: true });
      onMessage(t('status.path'), { tone: 'calm', choices: pathChoice });
      onChange(state);
      return;
    }
    commitMove(moves[0]);
  }

  /** Bring a new piece in from the yard (the "enter" button). */
  function enterFromYard() {
    if (busy || !state || !state.pending.length) return;
    const player = R.currentPlayer(state);
    if (player.isAI) return;
    const result = state.pending[selectedResult];
    if (!result) return;
    const move = R.legalMoves(state, player.id, result).filter(function (item) {
      return item.from === R.YARD;
    })[0];
    if (!move) {
      onMessage(t('msg.lost'), { tone: 'warn' });
      return;
    }
    commitMove(move);
  }

  function choosePath(which) {
    if (!pathChoice) return;
    const move = pathChoice[which];
    pathChoice = null;
    if (!move) return;
    commitMove(move);
  }

  async function commitMove(move) {
    if (!state || busy) return;
    busy = true;
    pathChoice = null;
    hint = null;
    renderer.setView({ hint: null, selected: null });
    try {
      const resultIndex = selectedResult;
      const applied = R.applyMove(state, move, resultIndex);
      state = applied.state;
      renderer.setState(state);
      renderer.setView({ movable: {}, selected: null, pathChoice: false });
      onChange(state);

      await animateMove(move);
      if (move.captures.length) await animateCaptures(move, applied.events);

      playMoveSounds(move);
      reportEvents(applied.events);

      const cleaned = R.discardUselessResults(state);
      if (cleaned.events.length) {
        state = cleaned.state;
        renderer.setState(state);
        reportEvents(cleaned.events);
        onChange(state);
      }
      selectedResult = 0;
      selectedUnit = null;
      refreshMovable();
      onChange(state);
    } finally {
      busy = false;
    }
    afterChange();
  }

  function animateMove(move) {
    return new Promise(function (resolve) {
      renderer.animateMove(move, resolve);
    });
  }

  function animateCaptures(move, events) {
    const items = [];
    move.captures.forEach(function (id) {
      const owner = id.split('-')[0].slice(1);
      const playerId = parseInt(owner, 10);
      items.push({ playerId: playerId, ids: [id], from: renderer.nodePoint(move.final) });
    });
    return new Promise(function (resolve) {
      renderer.animateCapture(items, resolve);
    });
  }

  function playMoveSounds(move) {
    if (move.captures.length) audio.capture();
    else if (move.final === R.HOME) audio.finish();
    else audio.step(1);
  }

  function reportEvents(events) {
    events.forEach(function (event) {
      if (event.type === 'capture') {
        onMessage(t('msg.captured', { n: event.pieces.length }), { tone: 'good' });
        onLog(t('msg.captured', { n: event.pieces.length }), 'capture');
      } else if (event.type === 'stack') {
        onMessage(t('msg.stacked'), { tone: 'calm' });
      } else if (event.type === 'finish') {
        onMessage(t('msg.finished'), { tone: 'good' });
      } else if (event.type === 'lost') {
        onMessage(t('msg.lost'), { tone: 'warn' });
        onLog(t('msg.lost'), 'warn');
      } else if (event.type === 'win') {
        const winner = state.players[event.playerId];
        const youWin = !winner.isAI;
        onMessage(youWin ? t('msg.youWin') : t('msg.aiWin'), { tone: 'win' });
        audio.win();
        onLog(t('msg.win', { player: winner.name }), 'win');
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * After a change: continue the computer, or wait for the player
   * ------------------------------------------------------------------ */

  function afterChange() {
    if (!state) return;
    if (state.phase === 'over') {
      onChange(state);
      return;
    }
    const player = R.currentPlayer(state);
    if (player.isAI) {
      scheduleAI();
      return;
    }
    if (state.phase === 'throw') {
      onMessage(t(state.pending.length ? 'msg.chooseResult' : 'msg.throwFirst'), { tone: 'calm' });
    }
    onChange(state);
  }

  async function scheduleAI() {
    if (busy || !state || state.phase === 'over') return;
    const player = R.currentPlayer(state);
    if (!player.isAI) return;
    busy = true;
    try {
      await sleep((config.timing && config.timing.aiThink) || 620);
      while (state && state.phase !== 'over' && R.currentPlayer(state).isAI) {
        if (state.phase === 'throw') {
          const rolled = R.rollSticksDetailed(state.rules, rng);
          audio.sticks();
          if (config.board && config.board.animateSticks === false) {
            renderer.setSticks(rolled.flat, 1);
          } else {
            await animateSticks(rolled.flat);
          }
          const applied = R.doThrowKey(state, rolled.key);
          state = applied.state;
          renderer.setState(state);
          announceThrow(applied.result);
          if (applied.result.bonus) audio.bonus();
          onChange(state);
          if (state.phase === 'move') selectedResult = state.pending.length - 1;
          await sleep(90);
          continue;
        }
        if (state.phase === 'move') {
          const cleaned = R.discardUselessResults(state);
          if (cleaned.events.length) {
            state = cleaned.state;
            renderer.setState(state);
            reportEvents(cleaned.events);
            onChange(state);
            if (state.phase === 'throw') continue;
          }
          const pick = chooseMove(state, settings.difficulty, rng);
          if (!pick) {
            const dropped = R.discardResult(state, 0);
            state = dropped.state;
            renderer.setState(state);
            reportEvents(dropped.events);
            onChange(state);
            continue;
          }
          await applyMoveAsAI(pick.move, pick.resultIndex);
          continue;
        }
        break;
      }
    } finally {
      busy = false;
    }
    if (state && state.phase !== 'over' && !R.currentPlayer(state).isAI) {
      selectedResult = 0;
      refreshMovable();
      onChange(state);
    } else if (state && state.phase === 'over') {
      onChange(state);
    }
  }

  async function applyMoveAsAI(move, resultIndex) {
    const applied = R.applyMove(state, move, resultIndex);
    state = applied.state;
    renderer.setState(state);
    onChange(state);
    await animateMove(move);
    if (move.captures.length) await animateCaptures(move, applied.events);
    playMoveSounds(move);
    reportEvents(applied.events);
  }

  /* ------------------------------------------------------------------ *
   * Hint
   * ------------------------------------------------------------------ */

  function showHint() {
    if (!state || !state.pending.length || busy) return;
    const pick = chooseMove(state, 'hard', rng);
    if (!pick) return;
    selectedResult = pick.resultIndex;
    hint = { from: pick.move.from, path: pick.move.path };
    renderer.setView({ hint: hint, movable: viewMovable() });
    onMessage(t('msg.hint'), { tone: 'calm' });
    audio.click();
    onChange(state);
  }

  function viewMovable() {
    const player = R.currentPlayer(state);
    const result = state.pending[selectedResult];
    if (!result) return {};
    const movable = {};
    R.legalMoves(state, player.id, result).forEach(function (move) {
      move.pieceIds.forEach(function (id) { movable[id] = true; });
    });
    return movable;
  }

  /* ------------------------------------------------------------------ *
   * Settings and new games
   * ------------------------------------------------------------------ */

  function updateSettings(patch) {
    settings = Object.assign({}, settings, patch);
    if (patch.players !== undefined) settings.humans = Math.min(settings.humans, settings.players);
  }

  function getSettings() {
    return Object.assign({}, settings);
  }

  function getState() {
    return state;
  }

  return {
    start: startMatch,
    throwNow: throwNow,
    selectResult: selectResult,
    clickNode: clickNode,
    enterFromYard: enterFromYard,
    choosePath: choosePath,
    hint: showHint,
    updateSettings: updateSettings,
    getSettings: getSettings,
    getState: getState,
    resultList: resultList,
    isBusy: function () { return busy; },
    selectedResult: function () { return selectedResult; },
    pathChoice: function () { return pathChoice; },
    refreshMovable: refreshMovable
  };
}
