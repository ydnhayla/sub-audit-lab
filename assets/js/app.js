/*!
 * 고정비·구독 누수 진단소 — 화면 동작
 * 서버 요청 없음 · 외부 라이브러리 없음 · 입력값은 브라우저 밖으로 나가지 않습니다.
 */
(function () {
  'use strict';
  var C = window.SubAudit;
  if (!C) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var won = C.won;
  var STORE = 'sal.audit.v1';
  var seq = 1;

  var state = { items: [], income: 0, cut: {} };

  var DEMO = [
    { name: '넷플릭스', category: 'ott', amount: 13500, cycle: 'month', usage: 'none' },
    { name: '티빙', category: 'ott', amount: 13500, cycle: 'month', usage: 'rare' },
    { name: '왓챠', category: 'ott', amount: 12900, cycle: 'month', usage: 'use' },
    { name: 'ChatGPT Plus', category: 'ai', amount: 29000, cycle: 'month', usage: 'use' },
    { name: 'Claude Pro', category: 'ai', amount: 29000, cycle: 'month', usage: 'sometimes' },
    { name: '휴대폰 요금', category: 'telco', amount: 55000, cycle: 'month', usage: 'use' },
    { name: '인터넷', category: 'telco', amount: 22000, cycle: 'month', usage: 'use' },
    { name: '쿠팡 와우', category: 'membership', amount: 7890, cycle: 'month', usage: 'use' },
    { name: '밀리의서재', category: 'book', amount: 9900, cycle: 'month', usage: 'rare' },
    { name: '자동차보험', category: 'insurance', amount: 840000, cycle: 'year', usage: 'use' }
  ];

  /* ---------- 도우미 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function uid() { return 'it-' + (seq++); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2400);
  }

  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok && done) done();
      else toast('복사가 막혔어요. 결과를 길게 눌러 직접 복사해 주세요.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (done) done();
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  /* ---------- 저장 ---------- */
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        var cutIds = Object.keys(state.cut).filter(function (id) { return state.cut[id]; });
        localStorage.setItem(STORE, JSON.stringify({
          v: 1, income: state.income, items: state.items, cut: cutIds
        }));
      } catch (e) { /* 저장이 막힌 브라우저는 그냥 계산만 합니다. */ }
    }, 350);
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORE); } catch (e) { raw = null; }
    if (!raw) return false;
    try {
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.items)) return false;
      state.items = data.items.map(function (it) {
        return {
          id: it.id ? String(it.id) : uid(),
          name: String(it.name || '').slice(0, 40),
          category: C.catOf(it.category).id,
          amount: Math.max(0, C.num(it.amount)),
          cycle: it.cycle === 'year' ? 'year' : 'month',
          usage: C.usageOf(it.usage).id
        };
      });
      state.income = Math.max(0, C.num(data.income));
      state.cut = {};
      if (Array.isArray(data.cut)) {
        data.cut.forEach(function (id) {
          for (var i = 0; i < state.items.length; i++) {
            if (state.items[i].id === String(id)) { state.cut[state.items[i].id] = true; break; }
          }
        });
      }
      /* id가 겹치지 않도록 카운터를 올려 둡니다. */
      state.items.forEach(function (it) {
        var m = /^it-(\d+)$/.exec(it.id);
        if (m) seq = Math.max(seq, Number(m[1]) + 1);
      });
      return state.items.length > 0 || state.income > 0;
    } catch (e) { return false; }
  }

  /* ---------- 항목 ---------- */
  function addItem(data, silent) {
    var it = {
      id: uid(),
      name: String(data.name || '').slice(0, 40),
      category: C.catOf(data.category).id,
      amount: Math.max(0, C.num(data.amount)),
      cycle: data.cycle === 'year' ? 'year' : 'month',
      usage: C.usageOf(data.usage).id
    };
    state.items.push(it);
    if (!silent) {
      renderItems();
      recalc();
    }
    return it;
  }

  function catOptions(selected) {
    return C.CATEGORIES.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + c.name + '</option>';
    }).join('');
  }
  function usageOptions(selected) {
    return C.USAGE.map(function (u) {
      return '<option value="' + u.id + '"' + (u.id === selected ? ' selected' : '') + '>' + u.name + '</option>';
    }).join('');
  }

  function renderItems() {
    var list = $('#item-list');
    var empty = $('#items-empty');
    if (!list) return;
    list.innerHTML = state.items.map(function (it) {
      var cut = !!state.cut[it.id];
      var monthly = C.monthOf(it.amount, it.cycle);
      var hint = it.cycle === 'year'
        ? '월 ' + won(monthly) + '으로 환산 · 연 ' + won(it.amount)
        : '월 ' + won(monthly) + ' · 연 ' + won(monthly * 12);
      return '<li class="item' + (cut ? ' is-cut' : '') + '" data-id="' + it.id + '">' +
        '<div class="item__head">' +
          '<input class="item__name" type="text" maxlength="40" value="' + esc(it.name) + '" aria-label="항목 이름" placeholder="예: 넷플릭스">' +
          '<label class="item__cut"><input type="checkbox"' + (cut ? ' checked' : '') + ' aria-label="해지 후보로 표시"> 해지</label>' +
          '<button class="item__del" type="button" data-act="del" aria-label="' + esc(it.name || '항목') + ' 삭제">✕</button>' +
        '</div>' +
        '<div class="item__row">' +
          '<div class="item__money">' +
            '<div class="unit-row"><input class="money" type="text" inputmode="numeric" value="' + (it.amount ? C.comma(it.amount) : '') + '" aria-label="금액"><span class="unit">원</span></div>' +
            '<select class="item__cycle" aria-label="결제 주기">' +
              '<option value="month"' + (it.cycle === 'month' ? ' selected' : '') + '>월</option>' +
              '<option value="year"' + (it.cycle === 'year' ? ' selected' : '') + '>연</option>' +
            '</select>' +
          '</div>' +
          '<select class="item__usage" aria-label="사용 빈도">' + usageOptions(it.usage) + '</select>' +
          '<select class="item__cat" aria-label="분류">' + catOptions(it.category) + '</select>' +
        '</div>' +
        '<span class="item__hint">' + hint + '</span>' +
      '</li>';
    }).join('');
    if (empty) empty.hidden = state.items.length > 0;
    updateSum();
  }

  function updateSum() {
    var el = $('#items-sum');
    if (!el) return;
    var n = state.items.length;
    var total = 0;
    for (var i = 0; i < n; i++) total += C.monthOf(state.items[i].amount, state.items[i].cycle);
    el.textContent = n ? n + '건 · 월 ' + won(total) : '아직 없음';
  }

  function updateHints(li, it) {
    var hint = li && li.querySelector('.item__hint');
    if (!hint) return;
    var monthly = C.monthOf(it.amount, it.cycle);
    hint.textContent = it.cycle === 'year'
      ? '월 ' + won(monthly) + '으로 환산 · 연 ' + won(it.amount)
      : '월 ' + won(monthly) + ' · 연 ' + won(monthly * 12);
  }

  function itemById(id) {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) return state.items[i];
    }
    return null;
  }

  /* ---------- 결과 ---------- */
  function gradePill(g) {
    return '<span class="pill ' + g + '">' + C.GRADE[g].label + '</span>';
  }

  function renderResult(r) {
    var box = $('#result');
    if (!box) return;
    if (!r.count) {
      box.innerHTML =
        '<div class="res-head"><p class="res-label">진단 결과</p><span class="res-tag">대기 중</span></div>' +
        '<p class="res-big" style="font-size:26px;color:var(--ink-2)">아직 입력한 항목이 없습니다</p>' +
        '<p class="res-sub">왼쪽에서 구독을 고르거나 직접 추가하면 월·연·5년 고정비와 새는 돈을 계산합니다.</p>' +
        '<div class="actions" style="border-top:0;padding-top:6px;margin-top:8px">' +
          '<button class="btn btn-primary" type="button" data-act="demo">예시로 채워 보기</button>' +
          '<a class="btn btn-ghost" href="guide.html">진단 기준 보기</a>' +
        '</div>' +
        '<p class="res-note">금액은 청구서의 실제 결제액으로 넣어야 정확합니다. 모든 계산은 이 브라우저 안에서만 이루어집니다.</p>';
      drawCard(null);
      return;
    }

    var idx = r.index;
    var html = '';
    html += '<div class="res-head"><p class="res-label">진단 결과</p><span class="res-tag ' +
      (r.grade === 'ok' ? 'green' : r.grade === 'risk' ? 'warn' : '') + '">누수 지수 ' + idx + ' · ' + r.gradeLabel + '</span></div>';

    html += '<div class="index-box is-' + r.grade + '">' +
      '<div class="index-num"><b>' + idx + '</b><span>/100</span></div>' +
      '<div class="index-meta">' +
        '<div class="index-meta__top"><strong>누수 지수</strong>' + gradePill(r.grade) + '</div>' +
        '<div class="index-track"><i class="index-track__pin" style="left:' + Math.max(1, Math.min(99, idx)) + '%"></i></div>' +
        '<div class="index-scale"><span>안정</span><span>주의 30</span><span>위험 55</span><span>100</span></div>' +
      '</div>' +
    '</div>';
    html += '<p class="res-sub" style="margin-top:8px">' + esc(C.GRADE[r.grade].desc) + '</p>';

    html += '<dl class="kpis">' +
      '<div class="kpi is-key"><dt>월 고정비</dt><dd>' + won(r.totalMonthly) + '<small>하루 ' + won(r.daily) + '꼴</small></dd></div>' +
      '<div class="kpi"><dt>1년</dt><dd>' + won(r.totalYearly) + '</dd></div>' +
      '<div class="kpi"><dt>5년</dt><dd>' + won(r.total5y) + '</dd></div>' +
    '</dl>';

    if (r.ratio !== null) {
      var g = r.ratioGrade;
      var pctv = C.pct(r.ratio);
      html += '<div class="ratio-box">' +
        '<div class="ratio-box__top"><b>월 소득 대비 ' + pctv + '%</b>' + gradePill(g) +
        '<span>기준 5%</span></div>' +
        '<div class="ratio-track"><i class="' + (g === 'ok' ? '' : 'is-' + g) + '" style="width:' +
          Math.max(1, Math.min(100, pctv)) + '%"></i><span class="ratio-mark" style="left:5%"><span>5%</span></span></div>' +
        '<p class="meter__hint">월 소득 ' + won(state.income) + ' 기준입니다. 5% 이하면 무리 없는 수준, 10%를 넘으면 정리가 필요한 수준으로 봅니다.</p>' +
      '</div>';
    } else {
      html += '<p class="res-sub" style="margin-top:12px">월 소득을 넣으면 소득 대비 비중까지 진단합니다. <button class="btn btn-ghost btn-sm" type="button" data-act="focus-income">소득 넣기</button></p>';
    }

    if (r.wasteMonthly > 0) {
      html += '<div class="leak-box">' +
        '<div class="leak-box__top"><b>안 쓰는 돈</b><span>연 ' + won(r.wasteYearly) + '</span></div>' +
        '<p class="leak-days">5년이면 ' + won(r.waste5y) + ' · 전체 고정비의 ' + C.pct(r.wasteShare) + '%입니다.</p>' +
        '<ul class="leak-list">' +
          r.topLeaks.slice(0, 3).map(function (it) {
            return '<li><b>' + esc(it.name) + '</b><span>' + C.usageOf(it.usage).name + ' · 연 ' + won(it.wastefulMonthly * 12) + '</span></li>';
          }).join('') +
        '</ul>' +
      '</div>';
    }

    if (r.categoryRows.length) {
      html += '<details class="bd"' + (r.categoryRows.length <= 6 ? ' open' : '') + '><summary>카테고리별 분포</summary>' +
        '<ul class="catbars">' +
        r.categoryRows.map(function (row) {
          return '<li class="catbar"><span class="catbar__name">' + esc(row.name) + '</span>' +
            '<span class="catbar__track"><i class="catbar__fill" style="width:' + Math.max(2, row.share * 100) + '%"></i></span>' +
            '<span class="catbar__val">' + won(row.monthly) + ' · ' + C.pct(row.share) + '%</span></li>';
        }).join('') +
        '</ul></details>';
    }

    if (r.overlaps.length) {
      html += '<details class="bd" open><summary>같은 목적 구독 ' + r.overlaps.length + '묶음</summary>' +
        '<table class="dl"><tbody>' +
        r.overlaps.map(function (o) {
          return '<tr><th>' + esc(o.name) + ' ' + o.count + '개<br><span style="font-weight:500;color:var(--ink-3)">' +
            esc(o.items.join(', ')) + '</span></th><td>월 ' + won(o.monthly) + '<br>연 ' + won(o.yearly) + '</td></tr>';
        }).join('') +
        '</tbody></table></details>';
    }

    /* 절약 시뮬레이터 */
    if (r.savings.count) {
      html += '<div class="savings">' +
        '<h3>해지 후보 ' + r.savings.count + '건을 정리하면</h3>' +
        '<p class="savings__big">' + won(r.savings.fiveYear) + '<small>5년</small></p>' +
        '<dl class="savings__rows">' +
          '<div><dt>월</dt><dd>' + won(r.savings.monthly) + '</dd></div>' +
          '<div><dt>1년</dt><dd>' + won(r.savings.yearly) + '</dd></div>' +
          '<div><dt>정리 후 월 고정비</dt><dd>' + won(r.after.totalMonthly) + '</dd></div>' +
        '</dl>' +
        '<p class="savings__note">누수 지수 ' + r.index + ' → ' + r.after.index + ' (' + C.GRADE[r.after.grade].label + ')' +
        (r.after.ratio !== null ? ' · 소득 대비 ' + C.pct(r.ratio) + '% → ' + C.pct(r.after.ratio) + '%' : '') +
        '. 실제 해지 방법은 <a href="https://ydnhayla.github.io/cancel-guide/" target="_blank" rel="noopener noreferrer">해지바로</a>에서 서비스별 공식 링크를 확인하세요.</p>' +
      '</div>';
    } else {
      html += '<div class="savings is-off">' +
        '<h3>해지 시뮬레이터</h3>' +
        '<p class="savings__note" style="margin-top:0">목록에서 <b>해지</b>를 체크하면 1년·5년에 남는 돈을 계산합니다.</p>' +
        (r.topLeaks.length ? '<div class="actions" style="border-top:0;padding-top:8px;margin-top:0"><button class="btn btn-ghost btn-sm" type="button" data-act="auto-cut">안 쓰는 항목 ' + r.topLeaks.filter(function (it) { return it.usage === 'none'; }).length + '건 자동 선택</button></div>' : '') +
      '</div>';
    }

    html += '<div class="res-divider"></div><ul class="advice">' +
      r.advice.map(function (a) {
        return '<li class="adv ' + a.level + '"><p class="adv__title">' + esc(a.title) + '</p>' +
          '<p class="adv__body">' + esc(a.body) + '</p></li>';
      }).join('') + '</ul>';

    html += '<div class="actions no-print">' +
      '<button class="btn btn-primary" type="button" data-act="copy">결과 복사</button>' +
      '<button class="btn btn-ghost" type="button" data-act="png">공유 카드 저장</button>' +
      '<button class="btn btn-ghost" type="button" data-act="print">인쇄·PDF</button>' +
    '</div>';
    html += '<p class="res-note">요금 프리셋은 <b>예시 금액</b>입니다. 청구서의 실제 결제액과 다를 수 있으니 목록에서 고쳐 주세요. 입력값은 이 브라우저에만 저장되고 서버로 전송되지 않습니다.</p>';

    box.innerHTML = html;
  }

  /* ---------- 공유 카드 ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(r) {
    var canvas = $('#card-canvas');
    if (!canvas) return;
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    /* 배경 */
    ctx.fillStyle = '#f7f1e3'; ctx.fillRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(193,145,58,0.12)');
    g.addColorStop(.55, 'rgba(247,241,227,0)');
    g.addColorStop(1, 'rgba(42,88,92,0.12)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    var ink = '#1e2434', ink2 = '#4d566c', ink3 = '#6f7789';
    var red = '#a83f2c', gold = '#c1913a', green = '#2a585c';
    var sans = "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";

    /* 브랜드 */
    ctx.fillStyle = red; roundRect(ctx, 72, 72, 62, 62, 16); ctx.fill();
    ctx.fillStyle = '#f6e7c8';
    ctx.font = '800 34px ' + sans;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('구', 72 + 31, 72 + 33);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = ink;
    ctx.font = '800 40px ' + sans;
    ctx.fillText('고정비·구독 누수 진단소', 156, 118);
    ctx.fillStyle = ink2;
    ctx.font = '500 24px ' + sans;
    ctx.fillText('Sub Audit Lab', 156, 152);

    ctx.strokeStyle = 'rgba(30,36,52,0.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(72, 186); ctx.lineTo(W - 72, 186); ctx.stroke();

    if (!r || !r.count) {
      ctx.fillStyle = ink2;
      ctx.font = '600 34px ' + sans;
      ctx.fillText('아직 진단한 항목이 없습니다', 72, 320);
      ctx.font = '500 24px ' + sans;
      ctx.fillText('sub-audit-lab에서 3분이면 끝납니다', 72, 370);
      ctx.fillStyle = red;
      ctx.font = '700 26px ' + sans;
      ctx.fillText('ydnhayla.github.io/sub-audit-lab/', 72, 1272);
      return;
    }

    /* 누수 지수 */
    ctx.fillStyle = gold;
    ctx.font = '700 24px ' + sans;
    ctx.fillText('누수 지수', 72, 254);
    var gradeColor = r.grade === 'ok' ? green : (r.grade === 'watch' ? '#9a5b1e' : red);
    ctx.fillStyle = gradeColor;
    ctx.font = '800 118px ' + sans;
    var bigW = ctx.measureText(String(r.index)).width;
    ctx.fillText(String(r.index), 72, 372);
    ctx.fillStyle = ink3;
    ctx.font = '700 30px ' + sans;
    ctx.fillText('/ 100', 72 + bigW + 16, 366);
    /* 등급 알약 */
    var pillW = 128, pillH = 46;
    ctx.fillStyle = gradeColor;
    roundRect(ctx, W - 72 - pillW, 300, pillW, pillH, 23); ctx.fill();
    ctx.fillStyle = '#fff8ee';
    ctx.font = '800 26px ' + sans;
    ctx.textAlign = 'center';
    ctx.fillText(C.GRADE[r.grade].label, W - 72 - pillW / 2, 300 + 31);
    ctx.textAlign = 'left';

    /* 월/연/5년 */
    var boxes = [
      { t: '월 고정비', v: won(r.totalMonthly) },
      { t: '1년', v: won(r.totalYearly) },
      { t: '5년', v: won(r.total5y) }
    ];
    var bx = 72, bw = (W - 144 - 24) / 3, by = 430, bh = 132;
    for (var i = 0; i < boxes.length; i++) {
      var x = bx + i * (bw + 12);
      ctx.fillStyle = '#fffdf8';
      roundRect(ctx, x, by, bw, bh, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(30,36,52,0.12)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ink3;
      ctx.font = '700 22px ' + sans;
      ctx.fillText(boxes[i].t, x + 22, by + 44);
      ctx.fillStyle = i === 0 ? red : ink;
      ctx.font = '800 34px ' + sans;
      ctx.fillText(boxes[i].v, x + 22, by + 94);
    }

    /* 비중·새는 돈 */
    var ly = 636;
    ctx.fillStyle = ink;
    ctx.font = '700 30px ' + sans;
    if (r.ratio !== null) {
      var ratioText = '월 소득의 ' + C.pct(r.ratio) + '%';
      ctx.fillText(ratioText, 72, ly);
      var ratioW = ctx.measureText(ratioText).width;
      ctx.fillStyle = ink3;
      ctx.font = '600 24px ' + sans;
      ctx.fillText('(' + C.GRADE[r.ratioGrade].label + ' · 기준 5%)', 72 + ratioW + 14, ly);
    } else {
      ctx.fillText('소득을 넣으면 비중까지 진단합니다', 72, ly);
    }
    ly += 52;
    if (r.wasteMonthly > 0) {
      ctx.fillStyle = '#9a5b1e';
      ctx.font = '700 30px ' + sans;
      ctx.fillText('안 쓰는 돈 연 ' + won(r.wasteYearly), 72, ly);
      ctx.fillStyle = ink2;
      ctx.font = '500 23px ' + sans;
      ctx.fillText('5년 ' + won(r.waste5y) + ' · 전체의 ' + C.pct(r.wasteShare) + '%', 72, ly + 34);
      ly += 82;
    }

    /* 새는 항목 */
    if (r.topLeaks.length) {
      ctx.strokeStyle = 'rgba(30,36,52,0.10)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(72, ly); ctx.lineTo(W - 72, ly); ctx.stroke();
      ly += 52;
      ctx.fillStyle = ink3;
      ctx.font = '700 22px ' + sans;
      ctx.fillText('새고 있는 항목', 72, ly);
      ly += 44;
      var leaks = r.topLeaks.slice(0, 3);
      for (var k = 0; k < leaks.length; k++) {
        var it = leaks[k];
        ctx.fillStyle = ink;
        ctx.font = '700 28px ' + sans;
        ctx.fillText(it.name.slice(0, 18), 72, ly);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#9a5b1e';
        ctx.font = '700 26px ' + sans;
        ctx.fillText('연 ' + won(it.wastefulMonthly * 12), W - 72, ly);
        ctx.textAlign = 'left';
        ly += 42;
      }
    }

    /* 절약 강조 */
    if (r.savings.count) {
      var sy = Math.max(ly + 40, 1040);
      if (sy > 1130) sy = 1130;
      ctx.fillStyle = '#eef5f1';
      roundRect(ctx, 72, sy, W - 144, 108, 20); ctx.fill();
      ctx.strokeStyle = 'rgba(47,107,79,0.35)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#2c5541';
      ctx.font = '700 26px ' + sans;
      ctx.fillText('해지 후보 ' + r.savings.count + '건 정리하면 5년', 104, sy + 45);
      ctx.font = '800 38px ' + sans;
      ctx.fillText(won(r.savings.fiveYear), 104, sy + 90);
    }

    /* 하단 */
    ctx.fillStyle = red;
    ctx.font = '700 26px ' + sans;
    ctx.fillText('ydnhayla.github.io/sub-audit-lab/', 72, 1272);
    ctx.fillStyle = ink3;
    ctx.font = '500 22px ' + sans;
    ctx.textAlign = 'right';
    ctx.fillText('입력값은 브라우저에서만 계산', W - 72, 1272);
    ctx.textAlign = 'left';
  }

  /* ---------- 계산 ---------- */
  var lastResult = null;
  function recalc() {
    var cutIds = Object.keys(state.cut).filter(function (id) { return state.cut[id]; });
    var r = C.analyze({ income: state.income, items: state.items, cutIds: cutIds });
    lastResult = r;
    renderResult(r);
    drawCard(r);
    updateSum();
    save();
  }

  /* ---------- 이벤트 ---------- */
  function bindStatic() {
    var income = $('#income');
    if (income) {
      income.addEventListener('input', function () {
        var raw = income.value.replace(/[^0-9]/g, '').slice(0, 12);
        income.value = raw ? C.comma(Number(raw)) : '';
        state.income = Number(raw) || 0;
        recalc();
      });
    }

    var list = $('#item-list');
    if (list) {
      list.addEventListener('input', function (e) {
        var li = e.target.closest('.item');
        if (!li) return;
        var it = itemById(li.getAttribute('data-id'));
        if (!it) return;
        if (e.target.classList.contains('item__name')) {
          it.name = e.target.value;
          save(); updateSum();
          return;
        }
        if (e.target.classList.contains('money')) {
          var raw = e.target.value.replace(/[^0-9]/g, '').slice(0, 12);
          e.target.value = raw ? C.comma(Number(raw)) : '';
          it.amount = Number(raw) || 0;
          updateHints(li, it);
          recalc();
        }
      });
      list.addEventListener('change', function (e) {
        var li = e.target.closest('.item');
        if (!li) return;
        var it = itemById(li.getAttribute('data-id'));
        if (!it) return;
        if (e.target.classList.contains('item__cycle')) {
          it.cycle = e.target.value === 'year' ? 'year' : 'month';
          updateHints(li, it); recalc(); return;
        }
        if (e.target.classList.contains('item__usage')) {
          it.usage = C.usageOf(e.target.value).id; recalc(); return;
        }
        if (e.target.classList.contains('item__cat')) {
          it.category = C.catOf(e.target.value).id; recalc(); return;
        }
        if (e.target.type === 'checkbox' && e.target.closest('.item__cut')) {
          if (e.target.checked) state.cut[it.id] = true;
          else delete state.cut[it.id];
          li.classList.toggle('is-cut', e.target.checked);
          recalc();
        }
      });
      list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-act="del"]');
        if (!btn) return;
        var li = btn.closest('.item');
        var id = li.getAttribute('data-id');
        state.items = state.items.filter(function (x) { return x.id !== id; });
        delete state.cut[id];
        renderItems(); recalc();
        toast('항목을 지웠습니다.');
      });
    }

    var addForm = $('#audit-form');
    if (addForm) {
      addForm.addEventListener('submit', function (e) {
        e.preventDefault();
        /* 목록 안에서 Enter를 눌러도 새 항목이 추가되지 않도록, 직접 추가 영역에서 낸 submit만 처리합니다. */
        if (e.submitter && !e.submitter.closest('#add-panel')) return;
        var nameEl = $('#new-name'), amountEl = $('#new-amount');
        var amount = C.num(amountEl.value);
        if (!nameEl.value.trim()) { nameEl.focus(); toast('항목 이름을 적어 주세요.'); return; }
        if (!amount) { amountEl.focus(); toast('월 또는 연 결제 금액을 넣어 주세요.'); return; }
        addItem({
          name: nameEl.value.trim(),
          category: $('#new-cat').value,
          amount: amount,
          cycle: $('#new-cycle').value,
          usage: $('#new-usage').value
        });
        nameEl.value = ''; amountEl.value = ''; nameEl.focus();
        toast('항목을 추가했습니다.');
      });
      var newAmount = $('#new-amount');
      if (newAmount) {
        newAmount.addEventListener('input', function () {
          var raw = newAmount.value.replace(/[^0-9]/g, '').slice(0, 12);
          newAmount.value = raw ? C.comma(Number(raw)) : '';
        });
      }
    }

    /* 빠른 추가 */
    var quick = $('#preset-groups');
    if (quick) {
      quick.addEventListener('click', function (e) {
        var chip = e.target.closest('.qchip');
        if (!chip) return;
        var p = C.PRESETS[Number(chip.getAttribute('data-preset'))];
        if (!p) return;
        addItem(p);
        toast(p.name + '을(를) 예시 금액 ' + won(p.amount) + (p.cycle === 'year' ? '/년' : '/월') + '으로 추가했습니다. 청구서 금액으로 고쳐 주세요.');
      });
    }

    /* 결과 패널 버튼 (동적) */
    var result = $('#result');
    if (result) {
      result.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-act]');
        if (!btn) return;
        var act = btn.getAttribute('data-act');
        if (act === 'demo') { fillDemo(); }
        else if (act === 'copy') {
          if (!lastResult) return;
          copyText(C.reportText(lastResult), function () { toast('진단 결과를 복사했어요. 메모·카톡에 붙여넣으세요.'); });
        }
        else if (act === 'png') { downloadCard(); }
        else if (act === 'print') { window.print(); }
        else if (act === 'focus-income') { var inc = $('#income'); if (inc) { inc.focus(); inc.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
        else if (act === 'auto-cut') {
          var n = 0;
          state.items.forEach(function (it) {
            if (it.usage === 'none' && it.amount > 0) { state.cut[it.id] = true; n++; }
          });
          renderItems(); recalc();
          toast(n ? '안 쓰는 항목 ' + n + '건을 해지 후보로 표시했습니다.' : '안 쓰는 항목이 없습니다.');
        }
      });
    }

    var demoBtn = $('#btn-demo');
    if (demoBtn) demoBtn.addEventListener('click', fillDemo);

    var clearBtn = $('#btn-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (!state.items.length && !state.income) { toast('이미 비어 있습니다.'); return; }
        if (!window.confirm('입력한 항목을 모두 지울까요? 이 브라우저에 저장된 내용도 함께 지워집니다.')) return;
        state.items = []; state.cut = {}; state.income = 0;
        var inc = $('#income'); if (inc) inc.value = '';
        try { localStorage.removeItem(STORE); } catch (e) {}
        renderItems(); recalc();
        toast('모두 지웠습니다.');
      });
    }

    var printBtn = $('#btn-print');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
  }

  function fillDemo() {
    state.items = [];
    state.cut = {};
    DEMO.forEach(function (d) { addItem(clone(d), true); });
    state.income = 3200000;
    var inc = $('#income'); if (inc) inc.value = C.comma(state.income);
    renderItems(); recalc();
    toast('예시 10건을 채웠습니다. 금액과 사용 빈도를 실제에 맞게 고쳐 보세요.');
  }

  function downloadCard() {
    var canvas = $('#card-canvas');
    if (!canvas) return;
    if (!lastResult || !lastResult.count) { toast('먼저 항목을 추가해 주세요.'); return; }
    try {
      var a = document.createElement('a');
      a.download = '구독누수진단_' + lastResult.index + '점.png';
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast('공유 카드를 PNG로 저장했어요.');
    } catch (err) {
      toast('이미지 저장이 막혔어요. 화면을 길게 눌러 저장해 주세요.');
    }
  }

  /* ---------- 시작 ---------- */
  function init() {
    /* 선택 목록 채우기 */
    var newCat = $('#new-cat');
    if (newCat) newCat.innerHTML = catOptions('ott');
    var newUsage = $('#new-usage');
    if (newUsage) newUsage.innerHTML = usageOptions('use');

    /* 빠른 추가 칩 */
    var wrap = $('#preset-groups');
    if (wrap) {
      wrap.innerHTML = C.CATEGORIES.map(function (cat) {
        var list = C.PRESETS.filter(function (p) { return p.category === cat.id; });
        if (!list.length) return '';
        return '<div class="quick__group"><h3>' + cat.name + '</h3><div class="qchips">' +
          list.map(function (p) {
            var idx = C.PRESETS.indexOf(p);
            return '<button class="qchip" type="button" data-preset="' + idx + '">' + esc(p.name) +
              '<em>' + C.comma(p.amount) + (p.cycle === 'year' ? '/년' : '') + '</em></button>';
          }).join('') + '</div></div>';
      }).join('');
    }

    bindStatic();
    var had = load();
    if (had) {
      var inc = $('#income');
      if (inc && state.income) inc.value = C.comma(state.income);
    }
    renderItems();
    recalc();
    if (had) toast('이 브라우저에 저장해 둔 항목을 불러왔습니다.');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
