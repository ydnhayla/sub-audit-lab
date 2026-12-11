/*!
 * Yutnori Classic — rules test suite
 * Runs in the browser (tests/rules-tests.html) and from the command line
 * (tests/run-rules.py, quickjs). Every assertion is written against the state
 * objects only, so the same suite proves the engine on both.
 */
(function (global) {
  'use strict';

  function suite(R) {
    var results = [];

    function eq(actual, expected, message) {
      if (actual !== expected) {
        throw new Error((message || '') + ' expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual));
      }
    }
    function ok(value, message) {
      if (!value) throw new Error(message || 'expected a truthy value');
    }
    function deepEq(actual, expected, message) {
      var a = JSON.stringify(actual);
      var b = JSON.stringify(expected);
      if (a !== b) throw new Error((message || '') + ' expected ' + b + ' got ' + a);
    }
    function t(name, fn) {
      try {
        fn();
        results.push({ name: name, ok: true });
      } catch (error) {
        results.push({ name: name, ok: false, message: error.message });
      }
    }

    /* ---------------- board geometry ---------------- */

    t('29 stations exist', function () {
      eq(Object.keys(R.NODES).length, 29);
    });

    t('outer ring wraps from 19 to 0', function () {
      eq(R.advance('o19', null), 'o0');
    });

    t('cham-meogi is one step from home', function () {
      eq(R.advance('o0', null), R.EXIT);
    });

    t('corner keeps to the square by default', function () {
      eq(R.advance('o5', 'outer'), 'o6');
      eq(R.advance('o10', 'outer'), 'o11');
      eq(R.advance('o15', 'outer'), 'o16');
    });

    t('corner takes the diagonal on request', function () {
      eq(R.advance('o5', 'inner'), 'e1');
      eq(R.advance('o10', 'inner'), 'n1');
      eq(R.advance('o15', 'inner'), 'w1');
    });

    t('every diagonal reaches the centre then the exit half', function () {
      eq(R.advance('e2', null), R.CENTER);
      eq(R.advance('n2', null), R.CENTER);
      eq(R.advance('w2', null), R.CENTER);
      eq(R.advance(R.CENTER, null), 's1');
      eq(R.advance('s1', null), 's2');
      eq(R.advance('s2', null), R.EXIT);
    });

    t('a piece stopping on mo is six steps from home', function () {
      var walked = R.walk('o5', 40, 'inner');
      eq(walked.finishedAt, 6);
      eq(R.distanceToHome('o5'), 6);
    });

    t('six steps also leave dwit-mo and jji-mo through the centre', function () {
      eq(R.walk('o10', 40, 'inner').finishedAt, 6);
      eq(R.walk('o15', 40, 'inner').finishedAt, 6);
    });

    t('going round is the long way from mo', function () {
      eq(R.walk('o5', 40, 'outer').finishedAt, 16);
    });

    t('passing over a corner does not change the route', function () {
      var walked = R.walk('o3', 3, 'inner');
      deepEq(walked.path, ['o4', 'o5', 'o6']);
      eq(walked.final, 'o6');
    });

    /* ---------------- moving and entering ---------------- */

    function fresh(rules) {
      var state = R.createState({ players: 2, rules: rules || {}, seed: 7 });
      return state;
    }

    t('entering places the piece on the station of the throw', function () {
      var state = fresh();
      var moves = R.legalMoves(state, 0, R.throwResult('do'));
      eq(moves.filter(function (m) { return m.type === 'enter'; })[0].final, 'o1');
      var mo = R.legalMoves(state, 0, R.throwResult('mo'));
      eq(mo.filter(function (m) { return m.type === 'enter'; })[0].final, 'o5');
    });

    t('a piece on cham-meogi needs one more step to leave', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o0';
      var moves = R.legalMoves(state, 0, R.throwResult('do'));
      var ride = moves.filter(function (m) { return m.type === 'finish'; });
      eq(ride.length, 1, 'exactly one route leaves the corner');
      eq(ride[0].final, R.HOME);
    });

    t('going past the last station finishes a piece', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o19';
      var moves = R.legalMoves(state, 0, R.throwResult('geol'));
      var fromCorner = moves.filter(function (m) { return m.from === 'o19'; });
      eq(fromCorner.length, 1);
      eq(fromCorner[0].final, R.HOME);
    });

    t('exact finish refuses a throw that overshoots', function () {
      var state = fresh({ exactFinish: true });
      state.players[0].pieces[0].place = 'o19';
      var moves = R.legalMoves(state, 0, R.throwResult('geol'));
      eq(moves.filter(function (m) { return m.from === 'o19'; }).length, 0);
    });

    /* ---------------- capture and stacking ---------------- */

    t('landing on an opponent captures every piece there', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o1';
      state.players[1].pieces[0].place = 'o2';
      state.players[1].pieces[1].place = 'o2';
      var moves = R.legalMoves(state, 0, R.throwResult('do'));
      var hit = moves.filter(function (m) { return m.captures.length === 2; });
      eq(hit.length, 1);
      var applied = R.applyMove(state, hit[0], 0);
      eq(applied.state.players[1].pieces[0].place, R.YARD);
      eq(applied.state.players[0].pieces[0].place, 'o2');
    });

    t('a capture earns one more throw', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o1';
      state.players[1].pieces[0].place = 'o2';
      var move = R.legalMoves(state, 0, R.throwResult('do')).filter(function (m) { return m.captures.length; })[0];
      var applied = R.applyMove(state, move, 0);
      eq(move.extraThrows, 1);
      eq(applied.state.bonusThrows, 1);
      eq(applied.state.phase, 'throw');
      eq(applied.state.current, 0, 'the same player throws again');
    });

    t('yut earns another throw and keeps the phase open', function () {
      var state = fresh();
      var thrown = R.doThrow(state, R.makeRandom(4));
      if (thrown.result.bonus) {
        eq(thrown.state.phase, 'throw');
        eq(thrown.state.bonusThrows, 1);
      } else {
        eq(thrown.state.phase, 'move');
      }
    });

    t('landing on your own piece stacks without capturing', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o1';
      state.players[0].pieces[1].place = 'o2';
      var moves = R.legalMoves(state, 0, R.throwResult('do'));
      var stack = moves.filter(function (m) { return m.merges.length === 1 && m.from === 'o1'; });
      eq(stack.length, 1, 'one move stacks onto the piece ahead');
      var applied = R.applyMove(state, stack[0], 0);
      eq(applied.state.players[0].pieces[0].place, 'o2');
      eq(applied.state.players[0].pieces[1].place, 'o2');
    });

    t('a stack moves as one unit', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o4';
      state.players[0].pieces[1].place = 'o4';
      var moves = R.legalMoves(state, 0, R.throwResult('do')).filter(function (m) { return m.from === 'o4'; });
      eq(moves.length, 1);
      eq(moves[0].pieceIds.length, 2);
      var applied = R.applyMove(state, moves[0], 0);
      eq(applied.state.players[0].pieces[0].place, 'o5');
      eq(applied.state.players[0].pieces[1].place, 'o5');
    });

    t('a captured stack goes home in pieces', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o3';
      state.players[0].pieces[1].place = 'o3';
      state.players[1].pieces[0].place = 'o2';
      var moves = R.legalMoves(state, 1, R.throwResult('do')).filter(function (m) { return m.from === 'o2'; });
      eq(moves.length, 1);
      var applied = R.applyMove(state, moves[0], 0);
      eq(applied.state.players[0].pieces[0].place, R.YARD);
      eq(applied.state.players[0].pieces[1].place, R.YARD);
    });

    /* ---------------- back-do ---------------- */

    t('back-do on the first station rides off the board', function () {
      var state = fresh({ backDo: true });
      state.players[0].pieces[0].place = 'o1';
      var moves = R.legalMoves(state, 0, R.throwResult('back'));
      eq(moves.length, 1);
      eq(moves[0].final, R.YARD);
    });

    t('back-do steps one station backwards', function () {
      var state = fresh({ backDo: true });
      state.players[0].pieces[0].place = 'o4';
      var moves = R.legalMoves(state, 0, R.throwResult('back'));
      eq(moves[0].final, 'o3');
    });

    t('back-do from the centre steps back along the arrival diagonal', function () {
      var state = fresh({ backDo: true });
      state.players[0].pieces[0].place = R.CENTER;
      state.players[0].pieces[0].half = 'N';
      var moves = R.legalMoves(state, 0, R.throwResult('back'));
      eq(moves[0].final, 'n2');
    });

    t('back-do with an empty board enters like do', function () {
      var state = fresh({ backDo: true });
      var moves = R.legalMoves(state, 0, R.throwResult('back'));
      eq(moves.length, 1);
      eq(moves[0].final, 'o1');
    });

    t('the marked stick alone gives back-do', function () {
      var rules = R.DEFAULT_RULES;
      var keys = {};
      var rng = R.makeRandom(99);
      for (var i = 0; i < 4000; i++) {
        var key = R.rollSticks(rules, rng);
        keys[key] = (keys[key] || 0) + 1;
      }
      ok(keys.back > 150 && keys.back < 400, 'back-do should be about 1 in 16, saw ' + keys.back);
      ok(keys.do > 500 && keys.do < 900, 'do should be about 3 in 16, saw ' + keys.do);
      ok(keys.yut > 150 && keys.yut < 400, 'yut should be about 1 in 16');
      ok(keys.mo > 150 && keys.mo < 400, 'mo should be about 1 in 16');
    });

    /* ---------------- turn flow ---------------- */

    t('a result no piece can use is dropped and play moves on', function () {
      var state = fresh({ exactFinish: true });
      state.players[0].pieces[0].place = 'o19';
      for (var k = 1; k < 4; k++) state.players[0].pieces[k].place = R.HOME;
      state.pending = [R.throwResult('geol')];
      state.phase = 'move';
      var cleaned = R.discardUselessResults(state);
      eq(cleaned.state.pending.length, 0);
      eq(cleaned.state.current, 1, 'turn passes to the next player');
    });

    t('the turn advances only when the hand is empty', function () {
      var state = fresh();
      state.pending = [R.throwResult('do'), R.throwResult('gae')];
      state.phase = 'move';
      var first = R.applyMove(state, R.legalMoves(state, 0, state.pending[0])[0], 0);
      eq(first.state.current, 0);
      eq(first.state.pending.length, 1);
      var second = R.applyMove(first.state, R.legalMoves(first.state, 0, first.state.pending[0])[0], 0);
      eq(second.state.current, 1);
      eq(second.state.pending.length, 0);
    });

    t('four pieces home wins the game', function () {
      var state = fresh();
      state.players[0].pieces[0].place = 'o19';
      state.players[0].pieces[1].place = R.HOME;
      state.players[0].pieces[2].place = R.HOME;
      state.players[0].pieces[3].place = 'o0';
      var move = R.legalMoves(state, 0, R.throwResult('do'))[0];
      var applied = R.applyMove(state, move, 0);
      eq(applied.state.winner, null);
      var last = R.legalMoves(applied.state, 0, R.throwResult('do'));
      var finish = R.applyMove(applied.state, last[0], 0);
      eq(finish.state.winner, 0);
      eq(finish.state.phase, 'over');
    });

    t('a whole random game finishes with a winner', function () {
      var state = R.createState({ players: 2, seed: 12345 });
      var rng = R.makeRandom(12345);
      var guard = 0;
      while (state.phase !== 'over' && guard++ < 4000) {
        if (state.phase === 'throw') {
          state = R.doThrow(state, rng).state;
        } else {
          var cleaned = R.discardUselessResults(state);
          state = cleaned.state;
          if (state.phase !== 'move') continue;
          var options = R.allLegalMoves(state, R.currentPlayer(state).id);
          if (!options.length) {
            state = R.discardResult(state, 0).state;
            continue;
          }
          var pick = options[Math.floor(rng() * options.length)];
          state = R.applyMove(state, pick.move, pick.resultIndex).state;
        }
      }
      ok(state.winner === 0 || state.winner === 1, 'the game should end with a winner');
      ok(R.homeCount(state, state.winner) === 4, 'the winner has all four pieces home');
    });

    t('a four player game also runs to the end', function () {
      var state = R.createState({ players: 4, seed: 777 });
      var rng = R.makeRandom(777);
      var guard = 0;
      while (state.phase !== 'over' && guard++ < 8000) {
        if (state.phase === 'throw') {
          state = R.doThrow(state, rng).state;
        } else {
          var cleaned = R.discardUselessResults(state);
          state = cleaned.state;
          if (state.phase !== 'move') continue;
          var options = R.allLegalMoves(state, R.currentPlayer(state).id);
          if (!options.length) {
            state = R.discardResult(state, 0).state;
            continue;
          }
          var pick = options[Math.floor(rng() * options.length)];
          state = R.applyMove(state, pick.move, pick.resultIndex).state;
        }
      }
      ok(state.phase === 'over', 'four player game should end');
      ok(state.winner !== null, 'four player game should have a winner');
    });

    t('the pending hand never leaks between players', function () {
      var state = R.createState({ players: 2, seed: 33 });
      var rng = R.makeRandom(33);
      var guard = 0;
      while (state.phase !== 'over' && guard++ < 2000) {
        if (state.phase === 'throw') {
          var before = state.current;
          state = R.doThrow(state, rng).state;
          eq(state.current, before, 'throwing never changes the player');
        } else {
          var cleaned = R.discardUselessResults(state);
          state = cleaned.state;
          if (state.phase !== 'move') continue;
          var options = R.allLegalMoves(state, R.currentPlayer(state).id);
          if (!options.length) {
            state = R.discardResult(state, 0).state;
            continue;
          }
          var pick = options[0];
          var applied = R.applyMove(state, pick.move, pick.resultIndex);
          if (applied.state.phase === 'move') {
            ok(applied.state.pending.length > 0, 'move phase always has a result to spend');
          }
          state = applied.state;
        }
      }
    });

    return results;
  }

  global.YutTests = { run: suite };
})(typeof window !== 'undefined' ? window : this);
