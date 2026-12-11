/*!
 * Yutnori Classic — computer player
 * ---------------------------------------------------------------------------
 * The AI never touches the DOM. It takes a state, looks at every legal move
 * for every pending throw and returns the one it likes most:
 *
 *   easy    mostly random, but takes a free capture or finish when it sees one
 *   normal  weighs finishing, capturing, stacking and progress
 *   hard    normal plus a look at how exposed the landing station would be
 *
 * The threat model uses the real stick probabilities (a fair set of four
 * sticks gives do 3/16, back-do 1/16, gae 6/16, geol 4/16, yut 1/16, mo 1/16),
 * so a "hard" player naturally parks pieces where a gae cannot reach them.
 */

import {
  HOME, YARD, boardUnits, distanceToHome, walk, allLegalMoves
} from './rules.js';

const THROW_ODDS = { 1: 4 / 16, 2: 6 / 16, 3: 4 / 16, 4: 1 / 16, 5: 1 / 16 };

/** How much a captured piece costs its owner, in points. */
function pieceValue(piece) {
  return piece.place === HOME ? 0 : piece.place === YARD ? 2 : 14 + (21 - distanceToHome(piece.place)) * 2;
}

/**
 * Chance-weighted count of enemy throws that would end exactly on `node`.
 * Only called for the AI's landing station, so the cost stays small.
 */
function captureRisk(state, node, playerId) {
  if (node === HOME || node === YARD) return 0;
  let risk = 0;
  for (let p = 0; p < state.players.length; p++) {
    const player = state.players[p];
    if (player.id === playerId) continue;
    const units = boardUnits(state, player.id);
    const yardFree = player.pieces.some(function (piece) { return piece.place === YARD; });
    units.forEach(function (unit) {
      for (let steps = 1; steps <= 5; steps++) {
        const outer = walk(unit.place, steps, 'outer');
        const inner = walk(unit.place, steps, 'inner');
        if (outer.final === node || inner.final === node) {
          risk += THROW_ODDS[steps];
        }
      }
    });
    // A piece still in the yard can strike the first five stations directly.
    if (yardFree) {
      for (let steps = 1; steps <= 5; steps++) {
        if ('o' + steps === node) risk += THROW_ODDS[steps];
      }
    }
  }
  return Math.min(1, risk);
}

/** Points for a single move, before difficulty noise. */
export function scoreMove(state, move, playerId) {
  const rules = state.rules;
  let score = 0;

  if (move.final === HOME) {
    score += 120 * move.pieceIds.length;
  } else if (move.final === YARD) {
    score -= 40;
  } else {
    const before = move.from === YARD ? 21 : distanceToHome(move.from);
    const after = distanceToHome(move.final);
    score += (before - after) * 2.4;
  }

  move.captures.forEach(function (id) {
    const victim = findPiece(state, id);
    if (victim) score += 55 + pieceValue(victim) * 0.5;
  });

  if (move.merges.length) {
    score += 12 * move.merges.length;
    // Stacking two pieces that are both close to home is worth a lot.
    if (move.final !== HOME && distanceToHome(move.final) < 8) score += 14;
  }

  score += (move.extraThrows || 0) * 9;

  if (move.final !== HOME && move.final !== YARD) {
    const risk = captureRisk(state, move.final, playerId);
    const weight = 26 + 16 * move.pieceIds.length + Math.max(0, 10 - distanceToHome(move.final)) * 2;
    score -= risk * weight;
  }

  if (rules.exactFinish && move.type === 'finish') score += 4;
  return score;
}

function findPiece(state, id) {
  for (let p = 0; p < state.players.length; p++) {
    const pieces = state.players[p].pieces;
    for (let k = 0; k < pieces.length; k++) if (pieces[k].id === id) return pieces[k];
  }
  return null;
}

/**
 * Pick a move for the player whose turn it is.
 * Returns { resultIndex, move, score } or null when nothing can be played.
 */
export function chooseMove(state, difficulty, rng) {
  const level = difficulty || 'normal';
  const player = state.players[state.current];
  const options = allLegalMoves(state, player.id);
  if (!options.length) return null;

  const random = rng || Math.random;
  const scored = options.map(function (option) {
    return {
      resultIndex: option.resultIndex,
      move: option.move,
      score: scoreMove(state, option.move, player.id)
    };
  });

  if (level === 'easy') {
    // Take a capture or a finish most of the time; otherwise wander.
    const good = scored.filter(function (option) {
      return option.move.final === HOME || option.move.captures.length > 0;
    });
    if (good.length && random() < 0.75) {
      return good[Math.floor(random() * good.length)];
    }
    return scored[Math.floor(random() * scored.length)];
  }

  scored.sort(function (a, b) { return b.score - a.score; });

  if (level === 'hard') {
    // A little unpredictability keeps a long game from looping.
    const top = scored.slice(0, Math.min(3, scored.length));
    return top[Math.floor(random() * top.length)];
  }

  const noise = 3;
  const jittered = scored.map(function (option) {
    return { option: option, weight: option.score + (random() - 0.5) * noise * 2 };
  });
  jittered.sort(function (a, b) { return b.weight - a.weight; });
  return jittered[0].option;
}
