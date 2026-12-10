/*!
 * 고정비·구독 누수 진단소 (Sub Audit Lab) — 진단 엔진
 * 구독·고정비를 월 단위로 환산해 소득 대비 비중, 안 쓰는 돈, 같은 목적 중복을 진단합니다.
 * 모든 계산은 브라우저 안에서만 실행됩니다. 서버 전송·저장 없음.
 * 직접 작성한 코드이며 외부 라이브러리를 사용하지 않습니다.
 * 요금 프리셋은 '예시 금액'이며 실제 청구 금액과 다를 수 있습니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.SubAudit = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ============================================================
    1. 기준값
    ============================================================ */
  var RULES = {
    version: '2026-12',
    /* 소득 대비 고정비 비중 구간 */
    ratioWatch: 0.05,
    ratioRisk: 0.10,
    /* 전체 고정비 중 '아까운 돈' 비중 구간 */
    wasteShareWatch: 0.15,
    wasteShareRisk: 0.30,
    /* 누수 지수(0~100) 등급 구간 */
    indexWatch: 30,
    indexRisk: 55,
    /* 구독 건수가 많다고 보는 기준 */
    manyCount: 8,
    /* 중복 점수 상한(겹치는 카테고리 수) */
    overlapCap: 3,
    /* 사용 빈도별 '아까운 돈' 계수 */
    wasteFactor: { use: 0, sometimes: 0.2, rare: 0.5, none: 1 },
    months5y: 60
  };

  var GRADE = {
    ok: { id: 'ok', label: '안정', tag: '안정', desc: '지금 구조는 크게 새는 곳이 없습니다.' },
    watch: { id: 'watch', label: '주의', desc: '조금만 정리해도 1년에 목돈이 남습니다.' },
    risk: { id: 'risk', label: '위험', desc: '고정비가 소득을 잠식하고 있습니다. 정리가 필요합니다.' }
  };

  var CATEGORIES = [
    { id: 'ott', name: 'OTT·영상', short: 'OTT' },
    { id: 'music', name: '음악', short: '음악' },
    { id: 'ai', name: 'AI·생산성', short: 'AI' },
    { id: 'telco', name: '통신·인터넷', short: '통신' },
    { id: 'membership', name: '멤버십', short: '멤버십' },
    { id: 'software', name: '소프트웨어', short: 'SW' },
    { id: 'book', name: '책·오디오', short: '책' },
    { id: 'insurance', name: '보험', short: '보험' },
    { id: 'fitness', name: '운동·건강', short: '운동' },
    { id: 'other', name: '기타', short: '기타' }
  ];

  /* 같은 목적의 구독이 겹치는지 보는 카테고리.
     통신(휴대폰+인터넷+IPTV)과 보험(실손+자동차)은 여러 개가 정상이라 뺍니다. */
  var OVERLAP_CATEGORIES = ['ott', 'music', 'ai', 'book', 'membership', 'software', 'fitness', 'other'];

  var USAGE = [
    { id: 'use', name: '매주 씀' },
    { id: 'sometimes', name: '가끔 씀' },
    { id: 'rare', name: '거의 안 씀' },
    { id: 'none', name: '안 씀' }
  ];

  /* 빠른 추가용 예시. 금액은 예시이며 청구서 금액으로 고쳐 쓰는 전제입니다. */
  var PRESETS = [
    { name: '넷플릭스', category: 'ott', amount: 13500, cycle: 'month' },
    { name: '티빙', category: 'ott', amount: 13500, cycle: 'month' },
    { name: '웨이브', category: 'ott', amount: 13900, cycle: 'month' },
    { name: '디즈니+', category: 'ott', amount: 9900, cycle: 'month' },
    { name: '왓챠', category: 'ott', amount: 12900, cycle: 'month' },
    { name: '애플 TV+', category: 'ott', amount: 8900, cycle: 'month' },
    { name: '유튜브 프리미엄', category: 'ott', amount: 14900, cycle: 'month' },
    { name: '스포티파이', category: 'music', amount: 10900, cycle: 'month' },
    { name: '멜론', category: 'music', amount: 10900, cycle: 'month' },
    { name: '지니뮤직', category: 'music', amount: 8000, cycle: 'month' },
    { name: 'ChatGPT Plus', category: 'ai', amount: 29000, cycle: 'month' },
    { name: 'Claude Pro', category: 'ai', amount: 29000, cycle: 'month' },
    { name: 'Gemini·Google AI Pro', category: 'ai', amount: 29000, cycle: 'month' },
    { name: '퍼플렉시티 프로', category: 'ai', amount: 29000, cycle: 'month' },
    { name: '미드저니', category: 'ai', amount: 14000, cycle: 'month' },
    { name: '휴대폰 요금', category: 'telco', amount: 55000, cycle: 'month' },
    { name: '인터넷', category: 'telco', amount: 22000, cycle: 'month' },
    { name: 'IPTV·케이블', category: 'telco', amount: 15000, cycle: 'month' },
    { name: '쿠팡 와우', category: 'membership', amount: 7890, cycle: 'month' },
    { name: '네이버플러스', category: 'membership', amount: 4900, cycle: 'month' },
    { name: '배민클럽', category: 'membership', amount: 3900, cycle: 'month' },
    { name: '어도비 CC', category: 'software', amount: 24000, cycle: 'month' },
    { name: 'MS 365', category: 'software', amount: 12000, cycle: 'month' },
    { name: '노션', category: 'software', amount: 15000, cycle: 'month' },
    { name: '캔바 프로', category: 'software', amount: 15000, cycle: 'month' },
    { name: '밀리의서재', category: 'book', amount: 9900, cycle: 'month' },
    { name: '리디셀렉트', category: 'book', amount: 4900, cycle: 'month' },
    { name: '윌라', category: 'book', amount: 9900, cycle: 'month' },
    { name: '실손보험', category: 'insurance', amount: 30000, cycle: 'month' },
    { name: '자동차보험', category: 'insurance', amount: 840000, cycle: 'year' },
    { name: '운전자보험', category: 'insurance', amount: 10000, cycle: 'month' },
    { name: '헬스장', category: 'fitness', amount: 60000, cycle: 'month' },
    { name: '요가·필라테스', category: 'fitness', amount: 120000, cycle: 'month' },
    { name: '골프 연습장', category: 'fitness', amount: 150000, cycle: 'month' },
    { name: '정기후원', category: 'other', amount: 10000, cycle: 'month' },
    { name: '신문 구독', category: 'other', amount: 15000, cycle: 'month' }
  ];

  /* ============================================================
    2. 숫자·문자 도우미
    ============================================================ */
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    var n = Number(String(v).replace(/[^0-9.-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function comma(n) {
    var s = String(Math.round(num(n)));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(n, withUnit) {
    var s = comma(n);
    return withUnit === false ? s : s + '원';
  }
  function manwon(n) {
    var v = num(n) / 10000;
    var s = Math.round(v * 10) / 10;
    return String(s) + '만원';
  }
  function pct(n) { return Math.round(num(n) * 1000) / 10; }
  function duration(n) { /* 원 단위를 '하루 얼마'로 */
    return Math.round(num(n) / 365);
  }

  function catOf(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return CATEGORIES[CATEGORIES.length - 1];
  }
  function usageOf(id) {
    for (var i = 0; i < USAGE.length; i++) {
      if (USAGE[i].id === id) return USAGE[i];
    }
    return USAGE[0];
  }
  function gradeOfIndex(index) {
    if (index >= RULES.indexRisk) return GRADE.risk.id;
    if (index >= RULES.indexWatch) return GRADE.watch.id;
    return GRADE.ok.id;
  }
  function gradeOfRatio(ratio) {
    if (ratio === null || ratio === undefined) return null;
    if (ratio > RULES.ratioRisk) return GRADE.risk.id;
    if (ratio > RULES.ratioWatch) return GRADE.watch.id;
    return GRADE.ok.id;
  }
  function worseGrade(a, b) {
    var order = { ok: 0, watch: 1, risk: 2 };
    if (!a) return b;
    if (!b) return a;
    return order[a] >= order[b] ? a : b;
  }
  function countScore(n) {
    if (n >= 12) return 1;
    if (n >= RULES.manyCount) return 0.66;
    if (n >= 5) return 0.33;
    return 0;
  }
  function monthOf(amount, cycle) {
    var a = Math.max(0, num(amount));
    return cycle === 'year' ? a / 12 : a;
  }

  /* ============================================================
    3. 항목 정리
    ============================================================ */
  function normalizeItems(list) {
    var items = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var amount = Math.max(0, num(it.amount));
      var cycle = it.cycle === 'year' ? 'year' : 'month';
      var usage = RULES.wasteFactor.hasOwnProperty(it.usage) ? it.usage : 'use';
      var cat = catOf(it.category);
      var monthly = monthOf(amount, cycle);
      var name = String(it.name == null ? '' : it.name).replace(/\s+/g, ' ').trim().slice(0, 40);
      items.push({
        id: it.id ? String(it.id) : 'auto-' + (i + 1),
        name: name || '이름 없는 항목',
        category: cat.id,
        categoryName: cat.name,
        categoryShort: cat.short,
        amount: amount,
        cycle: cycle,
        usage: usage,
        monthly: monthly,
        yearly: monthly * 12,
        wastefulMonthly: monthly * RULES.wasteFactor[usage]
      });
    }
    return items;
  }

  /* ============================================================
    4. 집계 (핵심 지표)
    ============================================================ */
  function core(items, income) {
    var totalMonthly = 0, wasteMonthly = 0, i;
    for (i = 0; i < items.length; i++) {
      totalMonthly += items[i].monthly;
      wasteMonthly += items[i].wastefulMonthly;
    }

    /* 카테고리별 분포 */
    var map = {}, rows = [];
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (!map[it.category]) {
        map[it.category] = { id: it.category, name: it.categoryName, short: it.categoryShort, monthly: 0, count: 0 };
        rows.push(map[it.category]);
      }
      map[it.category].monthly += it.monthly;
      map[it.category].count += 1;
    }
    rows.sort(function (a, b) {
      if (b.monthly !== a.monthly) return b.monthly - a.monthly;
      return a.name < b.name ? -1 : 1;
    });
    for (i = 0; i < rows.length; i++) {
      rows[i].share = totalMonthly > 0 ? rows[i].monthly / totalMonthly : 0;
      rows[i].yearly = rows[i].monthly * 12;
    }

    /* 같은 목적 중복 */
    var overlaps = [];
    for (i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.count < 2) continue;
      if (OVERLAP_CATEGORIES.indexOf(row.id) === -1) continue;
      var names = [];
      for (var k = 0; k < items.length; k++) {
        if (items[k].category === row.id) names.push(items[k].name);
      }
      overlaps.push({
        id: row.id, name: row.name, count: row.count,
        monthly: row.monthly, yearly: row.yearly, items: names
      });
    }
    overlaps.sort(function (a, b) { return b.count - a.count || b.monthly - a.monthly; });

    var ratio = income > 0 ? totalMonthly / income : null;
    var wasteShare = totalMonthly > 0 ? wasteMonthly / totalMonthly : 0;

    /* 누수 지수: 있는 항목만 가중치를 정규화한다. */
    var comps = [];
    if (ratio !== null && totalMonthly > 0) {
      comps.push({ key: 'ratio', w: 40, s: clamp(ratio / RULES.ratioRisk, 0, 1) });
    }
    if (totalMonthly > 0) {
      comps.push({ key: 'waste', w: 35, s: clamp(wasteShare / RULES.wasteShareRisk, 0, 1) });
    }
    comps.push({ key: 'overlap', w: 15, s: Math.min(RULES.overlapCap, overlaps.length) / RULES.overlapCap });
    comps.push({ key: 'count', w: 10, s: countScore(items.length) });

    var wsum = 0, ssum = 0;
    for (i = 0; i < comps.length; i++) { wsum += comps[i].w; ssum += comps[i].w * comps[i].s; }
    var index = wsum > 0 ? Math.round((ssum / wsum) * 100) : 0;

    var indexGrade = gradeOfIndex(index);

    return {
      count: items.length,
      totalMonthly: totalMonthly,
      totalYearly: totalMonthly * 12,
      total5y: totalMonthly * RULES.months5y,
      wasteMonthly: wasteMonthly,
      wasteYearly: wasteMonthly * 12,
      waste5y: wasteMonthly * RULES.months5y,
      wasteShare: wasteShare,
      ratio: ratio,
      ratioGrade: gradeOfRatio(ratio),
      categoryRows: rows,
      overlaps: overlaps,
      components: comps,
      index: index,
      indexGrade: indexGrade,
      /* 비중 등급과 지수 등급 중 나쁜 쪽을 대표 등급으로 씁니다. */
      grade: worseGrade(indexGrade, gradeOfRatio(ratio))
    };
  }

  /* ============================================================
    5. 진단
    ============================================================ */
  function analyze(input) {
    input = input || {};
    var income = Math.max(0, num(input.income));
    var raw = Array.isArray(input.items) ? input.items : [];
    var items = normalizeItems(raw);

    var cutSet = {};
    var cutIds = Array.isArray(input.cutIds) ? input.cutIds : [];
    for (var i = 0; i < cutIds.length; i++) cutSet[String(cutIds[i])] = true;
    for (i = 0; i < items.length; i++) items[i].cut = !!cutSet[items[i].id];

    var base = core(items, income);

    /* 항목별 비중 */
    for (i = 0; i < items.length; i++) {
      items[i].share = base.totalMonthly > 0 ? items[i].monthly / base.totalMonthly : 0;
    }

    var cutItems = [], remainItems = [];
    for (i = 0; i < items.length; i++) {
      if (items[i].cut && items[i].monthly > 0) cutItems.push(items[i]);
      else remainItems.push(items[i]);
    }
    var cutMonthly = 0;
    for (i = 0; i < cutItems.length; i++) cutMonthly += cutItems[i].monthly;
    var after = core(remainItems, income);

    var result = {
      items: items,
      count: base.count,
      totalMonthly: base.totalMonthly,
      totalYearly: base.totalYearly,
      total5y: base.total5y,
      wasteMonthly: base.wasteMonthly,
      wasteYearly: base.wasteYearly,
      waste5y: base.waste5y,
      wasteShare: base.wasteShare,
      ratio: base.ratio,
      ratioGrade: base.ratioGrade,
      categoryRows: base.categoryRows,
      overlaps: base.overlaps,
      components: base.components,
      index: base.index,
      indexGrade: base.indexGrade,
      grade: base.grade,
      gradeLabel: GRADE[base.grade].label,
      daily: duration(base.totalMonthly * 12),
      savings: {
        count: cutItems.length,
        monthly: cutMonthly,
        yearly: cutMonthly * 12,
        fiveYear: cutMonthly * RULES.months5y,
        items: cutItems
      },
      after: {
        totalMonthly: after.totalMonthly,
        totalYearly: after.totalYearly,
        total5y: after.total5y,
        ratio: after.ratio,
        index: after.index,
        indexGrade: after.indexGrade,
        grade: after.grade,
        wasteMonthly: after.wasteMonthly
      }
    };

    result.biggest = items.slice().sort(function (a, b) {
      return b.monthly - a.monthly;
    }).slice(0, 3);

    result.topLeaks = items.filter(function (it) { return it.wastefulMonthly > 0; })
      .sort(function (a, b) { return b.wastefulMonthly - a.wastefulMonthly; })
      .slice(0, 5);

    result.advice = buildAdvice(result);
    result.summary = buildSummary(result);
    return result;
  }

  function buildSummary(r) {
    if (!r.count) return '항목을 추가하면 진단이 시작됩니다.';
    var s = '월 ' + won(r.totalMonthly) + ' · 연 ' + won(r.totalYearly) + ' · 5년 ' + won(r.total5y);
    if (r.ratio !== null) s += ' (소득의 ' + pct(r.ratio) + '%)';
    return s;
  }

  function buildAdvice(r) {
    var out = [];
    if (!r.count) {
      return [{
        id: 'empty', level: 'info',
        title: '아직 입력한 항목이 없습니다',
        body: '빠른 추가에서 자주 쓰는 구독을 고르거나 직접 추가해 보세요. 금액은 청구서의 실제 결제액으로 넣어야 정확합니다.'
      }];
    }

    if (r.ratioGrade === 'risk') {
      out.push({
        id: 'ratio-risk', level: 'risk',
        title: '월 소득의 ' + pct(r.ratio) + '%를 고정비로 먼저 내고 있습니다',
        body: '이 도구는 구독·고정비가 월 소득의 5% 이내면 안정 구간으로 봅니다. 지금은 월 ' +
          won(r.totalMonthly) + '이고, 5%까지 줄이려면 월 ' +
          won(Math.max(0, r.totalMonthly * (1 - RULES.ratioWatch / r.ratio))) + '을 덜어내야 합니다.'
      });
    } else if (r.ratioGrade === 'watch') {
      out.push({
        id: 'ratio-watch', level: 'watch',
        title: '월 소득의 ' + pct(r.ratio) + '%가 고정비입니다',
        body: '아직 감당할 만하지만, 하나씩 늘면 10%를 넘기 쉽습니다. 지금 한 번 정리해 두면 1년 뒤가 가벼워집니다.'
      });
    }

    if (r.topLeaks.length) {
      var noneCount = 0, rareCount = 0;
      for (var i = 0; i < r.items.length; i++) {
        if (r.items[i].usage === 'none') noneCount++;
        else if (r.items[i].usage === 'rare') rareCount++;
      }
      var names = r.topLeaks.map(function (it) { return it.name; }).slice(0, 3).join(', ');
      out.push({
        id: 'waste', level: (noneCount >= 2 ? 'risk' : 'watch'),
        title: '안 쓰는 돈 연 ' + won(r.wasteYearly) + '이 새고 있습니다',
        body: '안 씀 ' + noneCount + '건, 거의 안 씀 ' + rareCount + '건입니다(' + names +
          (r.topLeaks.length > 3 ? ' 등' : '') + '). 해지 후보로 표시하면 5년 기준 ' + won(r.waste5y) + '이 남습니다.'
      });
    }

    if (r.overlaps.length) {
      var desc = r.overlaps.map(function (o) {
        return o.name + ' ' + o.count + '개(월 ' + won(o.monthly) + ')';
      }).join(', ');
      out.push({
        id: 'overlap', level: 'watch',
        title: '같은 목적의 구독이 겹칩니다',
        body: desc + '. 하나만 남기고 나머지를 쉬어도 대부분의 콘텐츠는 이어서 볼 수 있습니다. 실제 해지 링크는 해지바로에서 확인하세요.'
      });
    }

    if (r.count >= RULES.manyCount) {
      out.push({
        id: 'many', level: 'info',
        title: '구독이 ' + r.count + '건입니다',
        body: '건수가 많아지면 결제일이 흩어져 중복 결제를 놓치기 쉽습니다. 카드 명세서에서 같은 이름이 두 번 찍히지 않는지 한 번만 훑어보세요.'
      });
    }

    var yearlyCount = 0, yearlyMonthly = 0;
    for (var k = 0; k < r.items.length; k++) {
      if (r.items[k].cycle === 'year') { yearlyCount++; yearlyMonthly += r.items[k].monthly; }
    }
    if (yearlyCount) {
      out.push({
        id: 'yearly', level: 'info',
        title: '연 결제 ' + yearlyCount + '건은 월 ' + won(yearlyMonthly) + '으로 환산했습니다',
        body: '연 결제는 한 번에 나가서 체감이 적습니다. 갱신월을 달력에 적어 두면 인상된 요금을 그냥 지나치지 않습니다.'
      });
    }

    if (r.savings.count) {
      out.push({
        id: 'cut', level: 'info',
        title: '해지 후보 ' + r.savings.count + '건을 정리하면 5년 ' + won(r.savings.fiveYear),
        body: '월 ' + won(r.savings.monthly) + ' · 연 ' + won(r.savings.yearly) + '이 줄고, 고정비는 월 ' +
          won(r.after.totalMonthly) + '이 됩니다' +
          (r.after.ratio !== null ? ' (소득의 ' + pct(r.after.ratio) + '%)' : '') + '.'
      });
    }

    var hasConcern = out.some(function (a) { return a.level === 'risk' || a.level === 'watch'; });
    if (!hasConcern) {
      out.push({
        id: 'ok', level: 'ok',
        title: '지금 구조는 안정적입니다',
        body: '고정비 비중과 안 쓰는 돈이 모두 낮습니다. 새 구독을 시작할 때 무료 체험 종료일만 챙기면 충분합니다.'
      });
    }
    return out;
  }

  /* ============================================================
    6. 리포트 문구
    ============================================================ */
  function reportText(r) {
    var lines = [];
    lines.push('[고정비·구독 누수 진단]');
    if (!r.count) {
      lines.push('아직 입력한 항목이 없습니다.');
      return lines.join('\n');
    }
    lines.push('월 ' + won(r.totalMonthly) + ' · 연 ' + won(r.totalYearly) + ' · 5년 ' + won(r.total5y));
    if (r.ratio !== null) {
      lines.push('월 소득 대비 ' + pct(r.ratio) + '% (' + GRADE[r.ratioGrade].label + ')');
    }
    lines.push('누수 지수 ' + r.index + '/100 (' + r.gradeLabel + ')');
    if (r.wasteMonthly > 0) {
      lines.push('안 쓰는 돈: 월 ' + won(r.wasteMonthly) + ' · 연 ' + won(r.wasteYearly));
    }
    if (r.overlaps.length) {
      lines.push('겹치는 구독: ' + r.overlaps.map(function (o) { return o.name + ' ' + o.count + '개'; }).join(', '));
    }
    if (r.savings.count) {
      lines.push('해지 후보 ' + r.savings.count + '건 정리 시: 월 ' + won(r.savings.monthly) +
        ' · 연 ' + won(r.savings.yearly) + ' · 5년 ' + won(r.savings.fiveYear));
    }
    lines.push('— 고정비·구독 누수 진단소 https://ydnhayla.github.io/sub-audit-lab/');
    return lines.join('\n');
  }

  return {
    RULES: RULES,
    GRADE: GRADE,
    CATEGORIES: CATEGORIES,
    USAGE: USAGE,
    PRESETS: PRESETS,
    OVERLAP_CATEGORIES: OVERLAP_CATEGORIES,
    num: num,
    comma: comma,
    won: won,
    manwon: manwon,
    pct: pct,
    duration: duration,
    catOf: catOf,
    usageOf: usageOf,
    countScore: countScore,
    monthOf: monthOf,
    gradeOfIndex: gradeOfIndex,
    gradeOfRatio: gradeOfRatio,
    analyze: analyze,
    reportText: reportText
  };
});
