/*!
 * Yutnori Classic — canvas renderer
 * ---------------------------------------------------------------------------
 * Draws the board, the pieces and the four sticks. All geometry comes from
 * rules.js (NODES), so the picture can never drift from the game logic.
 *
 * The renderer is self-contained: give it a state, a small view object (hover,
 * selection, hint, running animation) and it paints a frame. game.js decides
 * what to animate; this file only knows how to draw it.
 */

import {
  NODES, CORNERS, START_CORNER, MO, DWIT_MO, JII_MO, CENTER, HOME, YARD,
  boardUnits, homeCount, outer, distanceToHome
} from './rules.js';

const TAU = Math.PI * 2;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createRenderer(canvas, options) {
  const opts = options || {};
  const ctx = canvas.getContext('2d');
  let config = opts.config || {};
  let theme = (config.themes && config.themes[config.theme]) || (config.themes && config.themes.hanji) || {};
  let t = opts.t || function (key) { return key; };
  let state = null;
  let view = { hover: null, selected: null, hint: null, movable: {}, message: null };
  let anim = null;
  let sticks = { flat: [true, false, true, false], progress: 1, marked: 0 };
  let layout = { w: 0, h: 0, size: 0, ox: 0, oy: 0, pad: 0, matY: 0, matH: 0 };
  let texture = null;
  let running = false;
  let lastTime = 0;

  /* ------------------------------------------------------------------ *
   * Layout
   * ------------------------------------------------------------------ */

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(280, Math.round(rect.width));
    const h = Math.max(320, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Two compositions: the mat sits beside the board on wide screens and
    // under it on portrait ones. Both keep the board as large as possible.
    const margin = Math.max(8, Math.min(w, h) * 0.015);
    const avail = w - margin * 2;
    const wide = avail / (h - margin * 2) > 1.15;
    let size, ox, oy, mat;

    if (wide) {
      // board + a vertical mat beside it: 1 board + 0.035gap + 0.46 mat
      size = Math.min(h - margin * 2, avail / 1.5);
      const matW = Math.min(avail * 0.3, size * 0.46);
      const gap = size * 0.035;
      const total = size + gap + matW;
      ox = margin + (avail - total) / 2;
      oy = (h - size) / 2;
      mat = { x: ox + size + gap, y: oy + size * 0.08, w: matW, h: size * 0.84 };
    } else {
      size = Math.min(w - margin * 2, (h - margin * 2) * 0.78);
      const matH = Math.max(78, h - size - margin * 3);
      ox = (w - size) / 2;
      oy = margin;
      mat = { x: ox + size * 0.03, y: oy + size + margin * 1.4, w: size * 0.94, h: matH };
    }

    layout = {
      w: w,
      h: h,
      size: size,
      pad: size * 0.075,
      ox: ox,
      oy: oy,
      mat: mat,
      wide: wide
    };
    texture = buildTexture(size);
    dirty = true;
  }

  /** Hanji-like paper grain, drawn once per size into an offscreen canvas. */
  function buildTexture(size) {
    if (size <= 0) return null;
    const off = document.createElement('canvas');
    const scale = 1;
    off.width = Math.round(size * scale);
    off.height = Math.round(size * scale);
    const g = off.getContext('2d');
    g.fillStyle = theme.paper || '#f6efe1';
    g.fillRect(0, 0, off.width, off.height);

    // Soft mottling.
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * off.width;
      const y = Math.random() * off.height;
      const r = Math.random() * size * 0.06 + size * 0.01;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      const alpha = 0.02 + Math.random() * 0.03;
      grad.addColorStop(0, 'rgba(120, 96, 60, ' + alpha + ')');
      grad.addColorStop(1, 'rgba(120, 96, 60, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    // Paper fibres.
    g.strokeStyle = 'rgba(120, 96, 60, 0.05)';
    g.lineWidth = 1;
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * off.width;
      const y = Math.random() * off.height;
      const len = Math.random() * size * 0.05 + 4;
      const angle = Math.random() * TAU;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      g.stroke();
    }
    return off;
  }

  /** Board coordinates (0..1) -> canvas pixels. */
  function nodePoint(node) {
    const coords = NODES[node] || [0.5, 0.5];
    return {
      x: layout.ox + layout.pad + coords[0] * (layout.size - layout.pad * 2),
      y: layout.oy + layout.pad + coords[1] * (layout.size - layout.pad * 2)
    };
  }

  function unitRadius() {
    return Math.max(7, layout.size * 0.026);
  }

  /* ------------------------------------------------------------------ *
   * Drawing primitives
   * ------------------------------------------------------------------ */

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawBoard() {
    const x = layout.ox;
    const y = layout.oy;
    const size = layout.size;

    // Paper with a soft drop shadow.
    ctx.save();
    ctx.shadowColor = theme.shadow || 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = size * 0.03;
    ctx.shadowOffsetY = size * 0.012;
    roundRect(x, y, size, size, size * 0.022);
    ctx.fillStyle = theme.paperEdge || '#e4d6bd';
    ctx.fill();
    ctx.restore();

    if (texture) ctx.drawImage(texture, x, y, size, size);
    else {
      ctx.fillStyle = theme.paper || '#f6efe1';
      roundRect(x, y, size, size, size * 0.022);
      ctx.fill();
    }

    const p = function (node) { return nodePoint(node); };
    const tl = p('o10');
    const tr = p('o5');
    const br = p('o0');
    const bl = p('o15');
    const c = p(CENTER);

    // The square route.
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = Math.max(2, size * 0.011);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(br.x, br.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(tl.x, tl.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.stroke();

    // The four half diagonals.
    const halfPairs = [
      [tr, p('e1'), p('e2')],
      [tl, p('n1'), p('n2')],
      [bl, p('w1'), p('w2')],
      [br, p('s1'), p('s2')]
    ];
    ctx.lineWidth = Math.max(1.4, size * 0.007);
    halfPairs.forEach(function (pair) {
      ctx.beginPath();
      ctx.moveTo(pair[0].x, pair[0].y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    });

    // Shortcut arrows from each shortcut corner towards the centre.
    if (config.board && config.board.showRoutes) {
      ctx.save();
      ctx.strokeStyle = theme.hint;
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = Math.max(1.2, size * 0.005);
      ctx.setLineDash([size * 0.012, size * 0.016]);
      [[tr, MO], [tl, DWIT_MO], [bl, JII_MO]].forEach(function (entry) {
        const from = entry[0];
        const toward = { x: from.x + (c.x - from.x) * 0.62, y: from.y + (c.y - from.y) * 0.62 };
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(toward.x, toward.y);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Stations.
    const smallR = unitRadius() * 0.82;
    for (let i = 0; i < 20; i++) drawStation(outer(i), i, smallR);
    ['e1', 'e2', 'n1', 'n2', 'w1', 'w2', 's1', 's2'].forEach(function (node) {
      drawStation(node, -1, smallR * 0.82);
    });
    drawCenter(c, size);
  }

  function drawStation(node, index, radius) {
    const point = nodePoint(node);
    const isCorner = CORNERS.indexOf(index) >= 0;
    const r = isCorner ? radius * 1.45 : radius;
    const start = index === START_CORNER;

    ctx.beginPath();
    ctx.arc(point.x, point.y, r, 0, TAU);
    ctx.fillStyle = start ? (theme.center || '#c8a165') : (theme.station || '#fffaf0');
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.18);
    ctx.strokeStyle = theme.stationStroke || '#b6a184';
    ctx.stroke();

    if (isCorner && !start) {
      // A small star for the shortcut corners.
      drawStar(point.x, point.y, r * 0.5, r * 0.22, 5);
      ctx.fillStyle = theme.line;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (start) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, r * 0.38, 0, TAU);
      ctx.fillStyle = theme.paper || '#fff';
      ctx.globalAlpha = 0.7;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawStar(cx, cy, outerR, innerR, points) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawCenter(point, size) {
    const r = unitRadius() * 1.1;
    ctx.beginPath();
    ctx.arc(point.x, point.y, r, 0, TAU);
    ctx.fillStyle = theme.center || '#c8a165';
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.strokeStyle = theme.stationStroke;
    ctx.stroke();

    // A tiny taegeuk-ish swirl in the centre.
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = theme.paper;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.26, 0, r * 0.26, 0, TAU);
    ctx.fillStyle = theme.center;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 0.26, 0, r * 0.26, 0, TAU);
    ctx.fillStyle = theme.paper;
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawLabels() {
    if (!config.board || !config.board.showLabels) return;
    const size = layout.size;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(size * 0.023) + 'px "Segoe UI", system-ui, sans-serif';

    // Corner names sit inside the square, next to their station, with a paper
    // coloured halo so they stay readable over the route lines.
    const placements = [
      { node: 'o0', text: t('board.chamMeogi'), dx: -0.06, dy: -0.075, align: 'right' },
      { node: 'o5', text: t('board.mo'), dx: -0.06, dy: 0.075, align: 'right' },
      { node: 'o10', text: t('board.dwitMo'), dx: 0.06, dy: 0.075, align: 'left' },
      { node: 'o15', text: t('board.jjiMo'), dx: 0.06, dy: -0.075, align: 'left' }
    ];
    placements.forEach(function (placement) {
      const point = nodePoint(placement.node);
      const x = point.x + placement.dx * size;
      const y = point.y + placement.dy * size;
      ctx.textAlign = placement.align;
      ctx.lineWidth = Math.max(2, size * 0.008);
      ctx.strokeStyle = theme.paper;
      ctx.strokeText(placement.text, x, y);
      ctx.fillStyle = theme.label;
      ctx.fillText(placement.text, x, y);
    });

    const center = nodePoint(CENTER);
    ctx.textAlign = 'center';
    ctx.font = '700 ' + Math.round(size * 0.021) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = Math.max(2, size * 0.007);
    ctx.strokeStyle = theme.paper;
    ctx.strokeText(t('board.bang'), center.x, center.y - unitRadius() * 2.3);
    ctx.fillStyle = theme.label;
    ctx.fillText(t('board.bang'), center.x, center.y - unitRadius() * 2.3);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * Pieces
   * ------------------------------------------------------------------ */

  function seatColor(playerId) {
    const seat = (config.seats && config.seats[playerId]) || { color: '#2f6fdb', dark: '#1b4ba3', light: '#a9c8ff' };
    return seat;
  }

  function drawToken(x, y, radius, playerId, options) {
    const seat = seatColor(playerId);
    const opt = options || {};
    const r = radius;

    // Contact shadow.
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.5, r * 0.92, r * 0.4, 0, 0, TAU);
    ctx.fillStyle = '#2b1d0e';
    ctx.fill();
    ctx.restore();

    // Wooden disc: dark rim, lighter top face, one gloss.
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = seat.dark || seat.color;
    ctx.fill();

    const face = ctx.createLinearGradient(x - r * 0.8, y - r * 0.9, x + r * 0.8, y + r * 0.9);
    face.addColorStop(0, seat.light || seat.color);
    face.addColorStop(0.45, seat.color);
    face.addColorStop(1, seat.dark || seat.color);
    ctx.beginPath();
    ctx.arc(x, y - r * 0.04, r * 0.84, 0, TAU);
    ctx.fillStyle = face;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(x - r * 0.28, y - r * 0.4, r * 0.32, r * 0.18, -0.5, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fill();

    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.99, 0, TAU);
    ctx.stroke();

    if (opt.highlight) {
      const pulse = 1.32 + Math.sin(performance.now() / 320) * 0.07;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, TAU);
      ctx.strokeStyle = opt.highlight;
      ctx.lineWidth = Math.max(1.5, r * 0.18);
      ctx.globalAlpha = 0.85;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (opt.selected) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.5, 0, TAU);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, r * 0.2);
      ctx.stroke();
    }
  }

  /** Where a stack of n tokens is drawn around a station. */
  function stackOffset(index, count, radius) {
    if (count <= 1) return { x: 0, y: 0 };
    const spread = radius * 0.55;
    const positions = [
      { x: -spread, y: -spread * 0.5 },
      { x: spread, y: -spread * 0.5 },
      { x: -spread, y: spread * 0.6 },
      { x: spread, y: spread * 0.6 }
    ];
    return positions[index] || { x: 0, y: 0 };
  }

  function drawPieces(hidden) {
    if (!state) return;
    const radius = unitRadius();
    const hide = hidden || {};

    state.players.forEach(function (player) {
      const units = boardUnits(state, player.id);
      units.forEach(function (unit) {
        const point = nodePoint(unit.place);
        const visible = unit.pieceIds.filter(function (id) { return !hide[id]; });
        if (!visible.length) return;
        const count = visible.length;
        const stacked = count > 1;
        const rBase = stacked ? radius * 0.9 : radius;

        if (stacked) {
          // A small pile: at most three discs plus a count badge.
          const shown = Math.min(3, count);
          for (let i = shown - 1; i >= 0; i--) {
            drawToken(point.x, point.y - i * rBase * 0.34, rBase, player.id, {});
          }
        } else {
          const id = visible[0];
          const isSelected = view.selected && view.selected.pieceIds && view.selected.pieceIds.indexOf(id) >= 0;
          const isMovable = view.movable && view.movable[id];
          drawToken(point.x, point.y, rBase, player.id, {
            selected: isSelected,
            highlight: isMovable ? (isSelected ? '#ffffff' : seatColor(player.id).color) : null
          });
        }

        if (stacked) {
          const badgeR = radius * 0.48;
          const bx = point.x + radius * 1.0;
          const by = point.y + radius * 0.75;
          ctx.beginPath();
          ctx.arc(bx, by, badgeR, 0, TAU);
          ctx.fillStyle = '#fffdf8';
          ctx.fill();
          ctx.lineWidth = Math.max(1, badgeR * 0.16);
          ctx.strokeStyle = seatColor(player.id).dark || seatColor(player.id).color;
          ctx.stroke();
          ctx.fillStyle = seatColor(player.id).dark || seatColor(player.id).color;
          ctx.font = '700 ' + Math.round(badgeR * 1.25) + 'px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(count), bx, by + badgeR * 0.06);

          // Movable stacks glow as a group.
          const anyMovable = visible.some(function (id) { return view.movable && view.movable[id]; });
          if (anyMovable) {
            const pulse = 1.3 + Math.sin(performance.now() / 320) * 0.06;
            ctx.beginPath();
            ctx.arc(point.x, point.y, radius * pulse, 0, TAU);
            ctx.strokeStyle = seatColor(player.id).color;
            ctx.globalAlpha = 0.75;
            ctx.lineWidth = Math.max(1.5, radius * 0.16);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * Overlays: hover, selection, hint, move animation
   * ------------------------------------------------------------------ */

  function drawOverlay() {
    if (!state) return;
    const radius = unitRadius();

    if (view.hover && NODES[view.hover]) {
      const point = nodePoint(view.hover);
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius * 2.1, 0, TAU);
      ctx.strokeStyle = theme.hint;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (view.hint && view.hint.path && view.hint.path.length) {
      ctx.save();
      ctx.strokeStyle = theme.hint;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = Math.max(2, layout.size * 0.006);
      ctx.setLineDash([layout.size * 0.014, layout.size * 0.012]);
      ctx.beginPath();
      const startPoint = view.hint.from && NODES[view.hint.from] ? nodePoint(view.hint.from) : null;
      if (startPoint) ctx.moveTo(startPoint.x, startPoint.y);
      view.hint.path.forEach(function (node) {
        if (node === HOME) return;
        const point = nodePoint(node);
        ctx.lineTo(point.x, point.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    if (anim && anim.kind === 'move') drawMoveAnimation();
    if (anim && anim.kind === 'capture') drawCaptureAnimation();
  }

  function drawMoveAnimation() {
    const elapsed = performance.now() - anim.start;
    const path = anim.path.filter(function (node) { return node !== HOME; });
    const total = Math.max(1, path.length) * (anim.stepMs || 150);
    const travelled = clamp(elapsed / (anim.stepMs || 150), 0, path.length);
    const index = Math.min(path.length - 1, Math.floor(travelled));
    const local = clamp(travelled - index, 0, 1);

    const fromPoint = anim.startPoint;
    const toPoint = nodePoint(path[index]);
    const eased = easeInOutCubic(local);
    const x = fromPoint.x + (toPoint.x - fromPoint.x) * eased;
    const y = fromPoint.y + (toPoint.y - fromPoint.y) * eased - Math.sin(local * Math.PI) * unitRadius() * 0.9;

    anim.pieceIds.forEach(function (id, i) {
      const offset = stackOffset(i, anim.pieceIds.length, unitRadius() * 0.82);
      drawToken(x + offset.x, y + offset.y, unitRadius() * (anim.pieceIds.length > 1 ? 0.82 : 1), anim.playerId, {
        highlight: '#ffffff'
      });
    });

    if (elapsed > total + 90) {
      anim = null;
      if (animDone) {
        const callback = animDone;
        animDone = null;
        callback();
      }
    }
  }

  function drawCaptureAnimation() {
    const elapsed = performance.now() - anim.start;
    const duration = anim.duration || 420;
    const progress = clamp(elapsed / duration, 0, 1);
    const eased = easeOutCubic(progress);
    const target = nodePoint('o0');
    anim.items.forEach(function (item) {
      const x = item.from.x + (target.x + unitRadius() * 3 - item.from.x) * eased;
      const y = item.from.y + (target.y + unitRadius() * 3 - item.from.y) * eased;
      ctx.globalAlpha = 1 - eased * 0.75;
      drawToken(x, y, unitRadius() * 0.8, item.playerId, {});
      ctx.globalAlpha = 1;
    });
    if (progress >= 1) {
      anim = null;
      if (animDone) {
        const callback = animDone;
        animDone = null;
        callback();
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * The sticks
   * ------------------------------------------------------------------ */

  function drawMat() {
    const mat = layout.mat;
    const x = mat.x;
    const y = mat.y;
    const w = mat.w;
    const h = mat.h;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.16)';
    ctx.shadowBlur = layout.size * 0.02;
    ctx.shadowOffsetY = layout.size * 0.008;
    roundRect(x, y, w, h, Math.min(18, Math.min(w, h) * 0.14));
    ctx.fillStyle = theme.mat || '#e8dcc4';
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(x, y, w, h, Math.min(18, Math.min(w, h) * 0.14));
    ctx.clip();
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.10)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const ly = y + (h / 26) * i;
      ctx.beginPath();
      ctx.moveTo(x, ly);
      ctx.lineTo(x + w, ly);
      ctx.stroke();
    }
    ctx.restore();

    drawSticks(x, y, w, h);
  }

  function drawSticks(matX, matY, matW, matH) {
    const progress = clamp(sticks.progress === undefined ? 1 : sticks.progress, 0, 1);
    const vertical = matH > matW * 0.85;
    const columns = vertical ? 2 : 4;
    const rows = vertical ? 2 : 1;
    const cellW = matW / (columns + 0.4);
    const cellH = matH / (rows + 0.5);
    const stickW = Math.min(cellW * 0.5, cellH * 0.26);
    const stickH = Math.min(cellH * 0.82, stickW * 3.7);
    const gridW = columns * stickW * 1.42;
    const gridH = rows * stickH * 1.36;
    const originX = matX + (matW - gridW) / 2 + stickW * 0.42;
    const originY = matY + (matH - gridH) / 2 + stickH * 0.5;

    for (let i = 0; i < 4; i++) {
      const flat = sticks.flat[i];
      const col = i % columns;
      const row = Math.floor(i / columns);
      const cx = originX + col * stickW * 1.42;
      const baseY = originY + row * stickH * 1.36;
      const lift = Math.sin(progress * Math.PI) * cellH * 0.42;
      const spin = (1 - progress) * Math.PI * 2.2 * (i % 2 === 0 ? 1 : -1);
      const y = baseY - lift;

      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(spin * 0.22 + (i - 1.5) * 0.045);
      ctx.scale(1, Math.abs(Math.cos(spin)) * 0.82 + 0.18);

      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.ellipse(0, stickH * 0.56, stickW * 0.52, stickW * 0.15, 0, 0, TAU);
      ctx.fillStyle = '#2b1d0e';
      ctx.fill();
      ctx.globalAlpha = 1;

      const gradient = ctx.createLinearGradient(-stickW / 2, 0, stickW / 2, 0);
      if (flat) {
        gradient.addColorStop(0, '#efdcb2');
        gradient.addColorStop(0.45, '#fdf4dc');
        gradient.addColorStop(1, '#e2cda0');
      } else {
        gradient.addColorStop(0, '#a9752f');
        gradient.addColorStop(0.45, '#c9984f');
        gradient.addColorStop(1, '#8a5c20');
      }
      roundRect(-stickW / 2, -stickH / 2, stickW, stickH, stickW * 0.44);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.lineWidth = Math.max(1, stickW * 0.045);
      ctx.strokeStyle = flat ? 'rgba(150, 120, 70, 0.5)' : 'rgba(90, 60, 20, 0.55)';
      ctx.stroke();

      if (!flat) {
        ctx.beginPath();
        ctx.moveTo(0, -stickH * 0.4);
        ctx.lineTo(0, stickH * 0.4);
        ctx.strokeStyle = 'rgba(90, 60, 20, 0.32)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -stickH * 0.22, stickW * 0.16, stickW * 0.24, 0, 0, TAU);
        ctx.strokeStyle = 'rgba(90, 60, 20, 0.18)';
        ctx.stroke();
      } else if (i === 0) {
        ctx.strokeStyle = 'rgba(178, 58, 47, 0.8)';
        ctx.lineWidth = Math.max(1.4, stickW * 0.1);
        const d = stickW * 0.2;
        ctx.beginPath();
        ctx.moveTo(-d, -d);
        ctx.lineTo(d, d);
        ctx.moveTo(d, -d);
        ctx.lineTo(-d, d);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------ *
   * Frame loop
   * ------------------------------------------------------------------ */

  let dirty = true;
  let animDone = null;

  function frame(time) {
    if (!running) return;
    lastTime = time;
    const moving = !!anim;
    const spinning = sticks.progress < 1;
    if (dirty || moving || spinning) {
      draw();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }

  function draw() {
    ctx.clearRect(0, 0, layout.w, layout.h);
    drawBoard();
    drawLabels();
    const hidden = {};
    if (anim && anim.kind === 'move') {
      anim.pieceIds.forEach(function (id) { hidden[id] = true; });
    }
    if (anim && anim.kind === 'capture' && anim.items) {
      anim.items.forEach(function (item) {
        (item.ids || []).forEach(function (id) { hidden[id] = true; });
      });
    }
    drawPieces(hidden);
    drawOverlay();
    drawMat();
  }

  const renderer = {
    start: function () {
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    },
    stop: function () {
      running = false;
    },
    resize: function () {
      resize();
    },
    invalidate: function () {
      dirty = true;
    },
    configure: function (next) {
      if (next.config) config = next.config;
      if (next.t) t = next.t;
      theme = (config.themes && config.themes[config.theme]) || theme;
      texture = buildTexture(layout.size);
      dirty = true;
    },
    setState: function (next) {
      state = next;
      dirty = true;
    },
    setView: function (patch) {
      view = Object.assign({}, view, patch);
      dirty = true;
    },
    setSticks: function (flat, progress) {
      sticks = { flat: flat.slice(), progress: progress === undefined ? 1 : progress, marked: 0 };
      dirty = true;
    },
    getSticks: function () {
      return sticks;
    },
    setTheme: function (name) {
      config.theme = name;
      theme = (config.themes && config.themes[name]) || theme;
      texture = buildTexture(layout.size);
      dirty = true;
    },

    /**
     * Animate a move: the pieces slide from station to station along `path`.
     * Calls back when the last step has landed.
     */
    animateMove: function (move, done) {
      const path = move.path.filter(function (node) { return node !== HOME; });
      const startNode = move.type === 'enter' ? 'o0' : move.from;
      anim = {
        kind: 'move',
        start: performance.now(),
        stepMs: (config.timing && config.timing.step) || 150,
        path: path,
        startPoint: nodePoint(START_CORNER === 0 && move.type === 'enter' ? 'o0' : startNode),
        pieceIds: move.pieceIds,
        playerId: move.playerId
      };
      animDone = done || null;
      dirty = true;
    },

    animateCapture: function (items, done) {
      anim = {
        kind: 'capture',
        start: performance.now(),
        duration: (config.timing && config.timing.capture) || 420,
        items: items
      };
      animDone = done || null;
      dirty = true;
    },

    isAnimating: function () {
      return !!anim;
    },

    /** Which station is under a canvas point, if any. */
    hitTest: function (x, y) {
      let best = null;
      let bestDistance = Infinity;
      const limit = unitRadius() * 2.6;
      Object.keys(NODES).forEach(function (node) {
        const point = nodePoint(node);
        const distance = Math.hypot(point.x - x, point.y - y);
        if (distance < limit && distance < bestDistance) {
          best = node;
          bestDistance = distance;
        }
      });
      return best;
    },

    nodePoint: nodePoint,
    unitRadius: unitRadius,
    pointFromEvent: function (event) {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    },
    distanceToHome: distanceToHome,
    homeCount: homeCount
  };

  resize();
  return renderer;
}
