/*!
 * Yutnori Classic — rules engine
 * ---------------------------------------------------------------------------
 * Pure game logic. No DOM, no timers, no globals: everything here can run in
 * Node, in a worker, or in a unit test. The render layer (render.js) and the
 * turn driver (game.js) only ever read the state produced here.
 *
 * The board (29 stations)
 * ---------------------------------------------------------------------------
 *   20 outer stations  o0 .. o19   (5 per side, corners included)
 *    8 diagonal nodes  e1 e2 | n1 n2 | w1 w2 | s1 s2
 *    1 centre          c
 *
 *   o0  cham-meogi  start & finish corner (pieces enter on o1, leave past o0)
 *   o5  mo          first corner  - shortcut through the centre
 *   o10 dwit-mo     second corner - shortcut through the centre
 *   o15 jji-mo      third corner  - shortcut through the centre
 *   c   bang        centre        - every diagonal route leaves for home
 *
 *   Travelling round the square goes o0 -> o1 -> ... -> o19 -> o0 -> home.
 *   A piece standing on a corner may take the diagonal instead of the square
 *   on its next move:  o5 -> e1 -> e2 -> c -> s1 -> s2 -> home  (6 steps).
 *   The same six steps leave o10 and o15, so a piece that stops exactly on a
 *   corner is six steps from home instead of sixteen (from mo).
 * ---------------------------------------------------------------------------
 * License: this file is original work written for this product.
 */

export const HOME = 'home';
export const YARD = 'yard';
export const EXIT = 'exit';
export const CENTER = 'c';
export const OUTER_COUNT = 20;
export const CORNERS = [0, 5, 10, 15];
export const START_CORNER = 0;
export const MO = 5;
export const DWIT_MO = 10;
export const JII_MO = 15;

/** Outer station id for an index 0..19. */
export function outer(i) {
  return 'o' + (i % OUTER_COUNT);
}

/** Is this node one of the 20 outer stations? */
export function isOuter(node) {
  return typeof node === 'string' && node.length > 1 && node[0] === 'o';
}

/** Outer index of an outer station (0..19). */
export function outerIndex(node) {
  return parseInt(node.slice(1), 10);
}

/** Corner index (0|5|10|15) or -1. */
export function cornerIndex(node) {
  if (!isOuter(node)) return -1;
  const i = outerIndex(node);
  return CORNERS.indexOf(i);
}

/**
 * Normalised board coordinates, y pointing down, 0..1 on both axes.
 * Renderers multiply these by the board size; keep them here so that a
 * theme can never move a station by accident.
 */
export const NODES = (function () {
  const nodes = {};
  const ring = [
    [1, 1], [1, 0.8], [1, 0.6], [1, 0.4], [1, 0.2], [1, 0],
    [0.8, 0], [0.6, 0], [0.4, 0], [0.2, 0], [0, 0],
    [0, 0.2], [0, 0.4], [0, 0.6], [0, 0.8], [0, 1],
    [0.2, 1], [0.4, 1], [0.6, 1], [0.8, 1]
  ];
  for (let i = 0; i < ring.length; i++) nodes[outer(i)] = ring[i];
  // Diagonal halves: two nodes on the third of each radius to the centre.
  nodes.e1 = [0.8333, 0.1667];
  nodes.e2 = [0.6667, 0.3333];
  nodes.n1 = [0.1667, 0.1667];
  nodes.n2 = [0.3333, 0.3333];
  nodes.w1 = [0.1667, 0.8333];
  nodes.w2 = [0.3333, 0.6667];
  nodes.s1 = [0.6667, 0.6667];
  nodes.s2 = [0.8333, 0.8333];
  nodes.c = [0.5, 0.5];
  return nodes;
})();

/** Corner -> first diagonal node of the shortcut that leaves it. */
export const SHORTCUT_ENTRY = { o5: 'e1', o10: 'n1', o15: 'w1' };

/** The four throw results of a turn. `bonus` earns one more throw. */
export const THROWS = {
  do: { steps: 1, bonus: false, key: 'throw.do' },
  gae: { steps: 2, bonus: false, key: 'throw.gae' },
  geol: { steps: 3, bonus: false, key: 'throw.geol' },
  yut: { steps: 4, bonus: true, key: 'throw.yut' },
  mo: { steps: 5, bonus: true, key: 'throw.mo' },
  back: { steps: -1, bonus: false, key: 'throw.back' }
};

/** Default rule switches. Anything here can be overridden from config.js. */
export const DEFAULT_RULES = {
  piecesPerPlayer: 4,
  backDo: true,          // one marked stick: only it flat = one step backwards
  captureBonus: 1,       // extra throws for a capture
  exactFinish: false,    // false: going past the last station finishes a piece
  stickBias: 0.5,        // chance that one stick lands flat side up
  maxExtraThrows: 5      // safety net against an endless chain of bonuses
};

/* ------------------------------------------------------------------ *
 * Route walking
 * ------------------------------------------------------------------ */

/**
 * One step forward from `node`.
 * `choice` is only read on the first step of a move and only on a corner:
 * 'inner' takes the diagonal, anything else keeps to the square.
 */
export function advance(node, choice) {
  if (node === CENTER) return 's1';
  if (node === 's1') return 's2';
  if (node === 's2') return EXIT;
  if (node === 'e1') return 'e2';
  if (node === 'e2') return CENTER;
  if (node === 'n1') return 'n2';
  if (node === 'n2') return CENTER;
  if (node === 'w1') return 'w2';
  if (node === 'w2') return CENTER;

  const i = outerIndex(node);
  if (i === START_CORNER) return EXIT;      // on cham-meogi, one step leaves
  if (i === 19) return outer(0);
  if (choice === 'inner' && SHORTCUT_ENTRY[node]) return SHORTCUT_ENTRY[node];
  return outer(i + 1);
}

/**
 * One step backwards (back-do). Returns a node id, YARD (off the board) or
 * HOME (never happens, kept for completeness).
 * `half` is the diagonal a piece came through, used when it stands on the
 * centre: it steps back the way it arrived.
 */
export function retreat(node, half) {
  if (node === 'e1') return outer(MO);
  if (node === 'e2') return 'e1';
  if (node === 'n1') return outer(DWIT_MO);
  if (node === 'n2') return 'n1';
  if (node === 'w1') return outer(JII_MO);
  if (node === 'w2') return 'w1';
  if (node === 's1') return CENTER;
  if (node === 's2') return 's1';
  if (node === CENTER) {
    if (half === 'E') return 'e2';
    if (half === 'N') return 'n2';
    if (half === 'W') return 'w2';
    return 's2';
  }
  const i = outerIndex(node);
  if (i === START_CORNER) return outer(19);
  if (i === 1) return YARD;                 // first station: back off the board
  return outer(i - 1);
}

/** Which diagonal half a node belongs to, for arrival bookkeeping. */
function halfOf(node) {
  if (node === 'e1' || node === 'e2') return 'E';
  if (node === 'n1' || node === 'n2') return 'N';
  if (node === 'w1' || node === 'w2') return 'W';
  if (node === 's1' || node === 's2') return 'S';
  return null;
}

/**
 * Walk `steps` forward from `start`. Returns the full node path and where the
 * piece ends up (a node id or HOME). `finishedAt` tells which step finished
 * the piece, which is what exact-finish rules need.
 */
export function walk(start, steps, choice) {
  const path = [];
  let cur = start;
  for (let s = 1; s <= steps; s++) {
    const next = advance(cur, s === 1 ? choice : null);
    if (next === EXIT) {
      path.push(HOME);
      return { path, final: HOME, finishedAt: s };
    }
    cur = next;
    path.push(cur);
  }
  return { path, final: cur, finishedAt: 0 };
}

/* ------------------------------------------------------------------ *
 * State
 * ------------------------------------------------------------------ */

/**
 * Create a fresh game.
 *   options.players  number of players, 2..4 (default 2)
 *   options.ai       array of booleans, one per player
 *   options.names    array of display names (optional)
 *   options.rules    overrides for DEFAULT_RULES
 *   options.seed     number for a reproducible stick sequence (tests, replays)
 */
export function createState(options) {
  const opts = options || {};
  const count = Math.max(2, Math.min(4, opts.players || 2));
  const rules = Object.assign({}, DEFAULT_RULES, opts.rules || {});
  const players = [];
  for (let p = 0; p < count; p++) {
    const pieces = [];
    for (let k = 0; k < rules.piecesPerPlayer; k++) {
      pieces.push({ id: 'p' + p + '-' + k, owner: p, place: YARD, half: null });
    }
    players.push({
      id: p,
      name: (opts.names && opts.names[p]) || 'Player ' + (p + 1),
      isAI: !!(opts.ai && opts.ai[p]),
      pieces: pieces
    });
  }
  return {
    rules: rules,
    players: players,
    current: 0,
    phase: 'throw',          // 'throw' | 'move' | 'over'
    pending: [],             // throw results waiting to be spent
    bonusThrows: 0,          // extra throws owed (capture)
    turn: 1,
    winner: null,
    seed: typeof opts.seed === 'number' ? opts.seed : Math.floor(Math.random() * 1e9),
    history: []              // ring buffer of the last events, for the log panel
  };
}

/** Deep copy. States are plain data, so JSON is enough and keeps this readable. */
export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function currentPlayer(state) {
  return state.players[state.current];
}

/** Pieces of a player that are still in the yard. */
export function yardPieces(state, playerId) {
  return state.players[playerId].pieces.filter(function (piece) {
    return piece.place === YARD;
  });
}

/** Pieces of a player already home. */
export function homeCount(state, playerId) {
  return state.players[playerId].pieces.filter(function (piece) {
    return piece.place === HOME;
  }).length;
}

/** Pieces of a player standing on the board, grouped by station. */
export function boardUnits(state, playerId) {
  const groups = {};
  state.players[playerId].pieces.forEach(function (piece) {
    if (piece.place === YARD || piece.place === HOME) return;
    (groups[piece.place] = groups[piece.place] || []).push(piece);
  });
  return Object.keys(groups).map(function (node) {
    const pieces = groups[node];
    return {
      place: node,
      pieceIds: pieces.map(function (piece) { return piece.id; }),
      half: pieces[0].half || null
    };
  });
}

export function hasWon(state, playerId) {
  return homeCount(state, playerId) === state.players[playerId].pieces.length;
}

/* ------------------------------------------------------------------ *
 * Throwing the sticks
 * ------------------------------------------------------------------ */

/** Deterministic PRNG so tests and replays can reproduce a game. */
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Throw four sticks. Stick 0 carries the back-do mark.
 * Returns { flat: [bool x4], key } so the renderer can show the real sticks.
 */
export function rollSticksDetailed(rules, rng) {
  const bias = typeof rules.stickBias === 'number' ? rules.stickBias : 0.5;
  const flat = [];
  for (let i = 0; i < 4; i++) flat.push(rng() < bias);
  const flats = flat.filter(Boolean).length;
  let key;
  if (rules.backDo && flats === 1 && flat[0]) key = 'back';
  else if (flats === 1) key = 'do';
  else if (flats === 2) key = 'gae';
  else if (flats === 3) key = 'geol';
  else if (flats === 4) key = 'yut';
  else key = 'mo';
  return { flat: flat, key: key };
}

/** Throw key only — the shorthand used by tests and replays. */
export function rollSticks(rules, rng) {
  return rollSticksDetailed(rules, rng).key;
}

/** Turn a throw key into the pending entry used by the state machine. */
export function throwResult(key) {
  const spec = THROWS[key];
  return {
    type: key,
    steps: spec.steps,
    bonus: spec.bonus,
    key: spec.key
  };
}

/* ------------------------------------------------------------------ *
 * Legal moves
 * ------------------------------------------------------------------ */

function capacityRules(rules) {
  return rules || DEFAULT_RULES;
}

/**
 * Simulate one move and describe it. Never mutates the state.
 *   unit    { place, pieceIds, half }  place === YARD for an entry
 *   result  a pending throw entry
 *   choice  'inner' | 'outer' | null
 */
export function simulateMove(state, playerId, unit, result, choice) {
  const rules = capacityRules(state.rules);
  const isEntry = unit.place === YARD;

  if (result.steps < 0 && !isEntry) {
    const target = retreat(unit.place, unit.half);
    if (target === YARD) return finishMove(state, playerId, unit, {
      type: 'ride-off', path: [YARD], final: YARD, half: null, choice: null
    }, result);
    return finishMove(state, playerId, unit, {
      type: 'back', path: [target], final: target, half: halfOf(target), choice: null
    }, result);
  }

  let steps = result.steps;
  if (result.steps < 0) steps = 1;           // back-do with an empty board = do

  if (isEntry) {
    const landing = outer(steps);
    return finishMove(state, playerId, unit, {
      type: 'enter',
      path: [landing],
      final: landing,
      half: null,
      choice: null
    }, result);
  }

  const travelled = walk(unit.place, steps, choice);
  return finishMove(state, playerId, unit, {
    type: travelled.final === HOME ? 'finish' : 'step',
    path: travelled.path,
    final: travelled.final,
    half: travelled.final === HOME ? null : halfOf(travelled.final),
    choice: choice || null,
    finishedAt: travelled.finishedAt,
    overshoot: rules.exactFinish && travelled.finishedAt > 0 && travelled.finishedAt < steps
  }, result);
}

/** Fill in captures, stacking and bonuses for a simulated move. */
function finishMove(state, playerId, unit, move, result) {
  const rules = capacityRules(state.rules);
  move.playerId = playerId;
  move.pieceIds = unit.pieceIds.slice();
  move.from = unit.place;
  move.result = { type: result.type, steps: result.steps, bonus: result.bonus };
  move.captures = [];
  move.merges = [];

  if (move.final !== HOME && move.final !== YARD) {
    state.players.forEach(function (player) {
      if (player.id === playerId) return;
      player.pieces.forEach(function (piece) {
        if (piece.place === move.final) move.captures.push(piece.id);
      });
    });
    state.players[playerId].pieces.forEach(function (piece) {
      if (piece.place === move.final && move.pieceIds.indexOf(piece.id) === -1) {
        move.merges.push(piece.id);
      }
    });
  }

  // Bonus throws from yut/mo are already owed from the moment the sticks land,
  // so a move only adds the capture bonus here.
  move.extraThrows = move.captures.length ? rules.captureBonus : 0;
  move.illegal = !!move.overshoot;
  return move;
}

/**
 * Every legal move for one pending result.
 * Returns [] when the result cannot be spent, which the caller turns into a
 * "this throw is lost" message.
 */
export function legalMoves(state, playerId, result) {
  const rules = capacityRules(state.rules);
  const moves = [];
  const yard = yardPieces(state, playerId);
  const units = boardUnits(state, playerId);

  if (result.steps >= 0) {
    if (yard.length) {
      moves.push(simulateMove(state, playerId, { place: YARD, pieceIds: [yard[0].id], half: null }, result, null));
    }
    units.forEach(function (unit) {
      // Only the three shortcut corners offer a route choice; cham-meogi is a
      // corner too, but every step from it already leaves the board.
      const choices = SHORTCUT_ENTRY[unit.place] ? ['outer', 'inner'] : [null];
      choices.forEach(function (choice) {
        const move = simulateMove(state, playerId, unit, result, choice);
        if (!move.illegal) moves.push(move);
      });
    });
  } else {
    // Back-do: with nothing on the board it brings a piece in like Do.
    if (!units.length) {
      if (yard.length) {
        moves.push(simulateMove(state, playerId, { place: YARD, pieceIds: [yard[0].id], half: null }, result, null));
      }
    } else {
      units.forEach(function (unit) {
        const move = simulateMove(state, playerId, unit, result, null);
        if (!move.illegal) moves.push(move);
      });
    }
  }

  // Remove duplicates that come from a corner where both routes are identical
  // (never the case today, but a rule override could create one).
  const seen = {};
  return moves.filter(function (move) {
    const key = move.pieceIds.join(',') + '>' + move.final + ':' + (move.choice || '');
    if (seen[key]) return false;
    seen[key] = true;
    return true;
  });
}

/** All moves available for the whole hand of pending results. */
export function allLegalMoves(state, playerId) {
  const out = [];
  state.pending.forEach(function (result, index) {
    legalMoves(state, playerId, result).forEach(function (move) {
      out.push({ resultIndex: index, move: move });
    });
  });
  return out;
}

/* ------------------------------------------------------------------ *
 * Applying
 * ------------------------------------------------------------------ */

/**
 * Apply a move and return { state, events }. The pending result at
 * `resultIndex` is spent; the turn advances when nothing is left to spend.
 */
export function applyMove(state, move, resultIndex) {
  const rules = capacityRules(state.rules);
  const next = cloneState(state);
  const player = next.players[move.playerId];
  const events = [];

  // Lift the moving pieces off wherever they were.
  move.pieceIds.forEach(function (id) {
    const piece = findPiece(next, id);
    piece.place = YARD;
    piece.half = null;
  });

  // Captures go back to their yard.
  move.captures.forEach(function (id) {
    const piece = findPiece(next, id);
    piece.place = YARD;
    piece.half = null;
  });
  if (move.captures.length) {
    events.push({ type: 'capture', pieces: move.captures.slice(), at: move.final });
  }

  // Put the moving pieces down again.
  move.pieceIds.forEach(function (id) {
    const piece = findPiece(next, id);
    piece.place = move.final;
    piece.half = move.half || null;
  });
  events.push({
    type: move.type,
    path: move.path.slice(),
    final: move.final,
    pieces: move.pieceIds.slice(),
    playerId: move.playerId
  });
  if (move.merges.length) {
    events.push({ type: 'stack', pieces: move.merges.concat(move.pieceIds), at: move.final });
  }

  // Spend the throw.
  const spent = next.pending.splice(resultIndex, 1)[0] || null;
  next.bonusThrows = Math.min(
    rules.maxExtraThrows,
    next.bonusThrows + (move.extraThrows || 0)
  );
  events.push({
    type: 'spend',
    result: spent,
    extraThrows: move.extraThrows || 0
  });

  if (hasWon(next, move.playerId)) {
    next.phase = 'over';
    next.winner = move.playerId;
    events.push({ type: 'win', playerId: move.playerId });
    next.history = pushHistory(next.history, events);
    return { state: next, events: events };
  }

  advancePhase(next);
  next.history = pushHistory(next.history, events);
  return { state: next, events: events };
}

function findPiece(state, pieceId) {
  for (let p = 0; p < state.players.length; p++) {
    const pieces = state.players[p].pieces;
    for (let k = 0; k < pieces.length; k++) {
      if (pieces[k].id === pieceId) return pieces[k];
    }
  }
  return null;
}

/** Move to the next phase: more results, an owed throw, or the next player. */
export function advancePhase(state) {
  if (state.phase === 'over') return state;
  if (state.pending.length > 0) {
    state.phase = 'move';
    return state;
  }
  if (state.bonusThrows > 0) {
    state.phase = 'throw';
    return state;
  }
  state.current = (state.current + 1) % state.players.length;
  state.phase = 'throw';
  state.turn += 1;
  return state;
}

/** Store an already-thrown result (the renderer animates the sticks first). */
export function doThrowKey(state, key) {
  const next = cloneState(state);
  const rules = capacityRules(next.rules);
  const result = throwResult(key);
  if (next.pending.length === 0 && next.bonusThrows > 0) {
    next.bonusThrows -= 1;
  }
  next.pending.push(result);
  next.phase = result.bonus ? 'throw' : 'move';
  if (result.bonus) next.bonusThrows = Math.min(rules.maxExtraThrows, next.bonusThrows + 1);
  return { state: next, result: result };
}

/** Throw for the player whose turn it is. */
export function doThrow(state, rng) {
  const rules = capacityRules(state.rules);
  return doThrowKey(state, rollSticks(rules, rng));
}

/**
 * Drop one pending result (used when it cannot be spent) and continue.
 * Returns { state, events }.
 */
export function discardResult(state, index) {
  const next = cloneState(state);
  const result = next.pending.splice(index, 1)[0];
  const events = [{ type: 'lost', result: result }];
  advancePhase(next);
  next.history = pushHistory(next.history, events);
  return { state: next, events: events };
}

/** Drop every result that no piece can use. */
export function discardUselessResults(state) {
  let current = cloneState(state);
  const events = [];
  let guard = 0;
  while (current.phase === 'move' && current.pending.length && guard++ < 8) {
    const player = currentPlayer(current);
    const usable = current.pending.some(function (result) {
      return legalMoves(current, player.id, result).length > 0;
    });
    if (usable) break;
    const step = discardResult(current, 0);
    current = step.state;
    events.push.apply(events, step.events);
  }
  return { state: current, events: events };
}

function pushHistory(history, events) {
  const out = history.concat(events.filter(function (event) {
    return event.type !== 'step';
  }));
  return out.slice(-40);
}

/** Distance still to travel, used by the AI and by the UI hints. */
export function distanceToHome(node) {
  if (node === HOME) return 0;
  if (node === YARD) return 21;
  const straight = walk(node, 40, 'outer');
  const short = walk(node, 40, 'inner');
  const a = straight.finishedAt || 99;
  const b = short.finishedAt || 99;
  return Math.min(a, b);
}
