/* 고정비·구독 누수 진단소 — 자동 테스트 (의존성 없는 러너: python3 tests/run.py) */
'use strict';
var assert = require('assert');
var C = require('../assets/js/calc.js');
var pass = 0, fail = 0;

function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
function eq(a, b, msg) {
  assert.strictEqual(a, b, (msg || '') + ' 기대값 ' + b + ' / 실제 ' + a);
}
function near(a, b, tol, msg) {
  assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' 기대값 ' + b + '±' + tol + ' / 실제 ' + a);
}
function it(name, amount, cycle, usage, category) {
  return {
    id: name, name: name, amount: amount,
    cycle: cycle || 'month', usage: usage || 'use',
    category: category || 'ott'
  };
}

console.log('\n[1] 숫자·문자 도우미');
t('쉼표 문자열을 숫자로', function () { eq(C.num('13,500'), 13500); });
t('빈 값은 0', function () { eq(C.num(null), 0); eq(C.num(''), 0); });
t('숫자가 아닌 값은 0', function () { eq(C.num('abc'), 0); });
t('Infinity는 0', function () { eq(C.num(Infinity), 0); });
t('음수는 그대로 읽는다', function () { eq(C.num('-5000'), -5000); });
t('만원 표기 반올림', function () { eq(C.manwon(123456), '12.3만원'); });
t('퍼센트는 소수 1자리', function () { eq(C.pct(0.12345), 12.3); });
t('원 표기', function () { eq(C.won(1234567), '1,234,567원'); });
t('하루 환산', function () { eq(C.duration(365000), 1000); });

console.log('\n[2] 월 환산');
t('월 결제는 그대로', function () { eq(C.monthOf(13500, 'month'), 13500); });
t('연 결제는 12로 나눈다', function () { eq(C.monthOf(840000, 'year'), 70000); });
t('연 결제 나머지도 보존', function () { near(C.monthOf(100000, 'year'), 8333.33, 0.01); });
t('음수 금액은 0', function () { eq(C.monthOf(-5000, 'month'), 0); });

console.log('\n[3] 카테고리·사용 빈도');
t('OTT 카테고리 이름', function () { eq(C.catOf('ott').name, 'OTT·영상'); });
t('없는 카테고리는 기타', function () { eq(C.catOf('nope').id, 'other'); });
t('사용 빈도 4단계', function () { eq(C.USAGE.length, 4); });
t('사용 빈도 이름', function () { eq(C.usageOf('none').name, '안 씀'); });
t('없는 사용 빈도는 매주 씀', function () { eq(C.usageOf('x').id, 'use'); });

console.log('\n[4] 등급 경계');
t('지수 0은 안정', function () { eq(C.gradeOfIndex(0), 'ok'); });
t('지수 29는 안정', function () { eq(C.gradeOfIndex(29), 'ok'); });
t('지수 30은 주의', function () { eq(C.gradeOfIndex(30), 'watch'); });
t('지수 54는 주의', function () { eq(C.gradeOfIndex(54), 'watch'); });
t('지수 55는 위험', function () { eq(C.gradeOfIndex(55), 'risk'); });
t('지수 100은 위험', function () { eq(C.gradeOfIndex(100), 'risk'); });
t('비중 5%는 안정', function () { eq(C.gradeOfRatio(0.05), 'ok'); });
t('비중 5.1%는 주의', function () { eq(C.gradeOfRatio(0.051), 'watch'); });
t('비중 10%는 주의', function () { eq(C.gradeOfRatio(0.10), 'watch'); });
t('비중 10.1%는 위험', function () { eq(C.gradeOfRatio(0.101), 'risk'); });
t('소득 없으면 비중 등급 없음', function () { eq(C.gradeOfRatio(null), null); });
t('건수 점수 4건은 0', function () { eq(C.countScore(4), 0); });
t('건수 점수 5건은 0.33', function () { eq(C.countScore(5), 0.33); });
t('건수 점수 8건은 0.66', function () { eq(C.countScore(8), 0.66); });
t('건수 점수 12건은 1', function () { eq(C.countScore(12), 1); });
t('5년은 60개월', function () { eq(C.RULES.months5y, 60); });

console.log('\n[5] 빈 입력');
t('null 입력도 안전', function () { var r = C.analyze(null); eq(r.count, 0); });
t('항목이 배열이 아니어도 안전', function () { var r = C.analyze({ items: 'x' }); eq(r.count, 0); });
t('빈 입력 합계 0', function () {
  var r = C.analyze({});
  eq(r.totalMonthly, 0); eq(r.totalYearly, 0); eq(r.total5y, 0);
});
t('빈 입력 지수 0·안정', function () {
  var r = C.analyze({});
  eq(r.index, 0); eq(r.grade, 'ok');
});
t('빈 입력 안내 문구', function () {
  var r = C.analyze({});
  eq(r.advice.length, 1); eq(r.advice[0].id, 'empty');
});
t('빈 입력 요약 문구', function () {
  eq(C.analyze({}).summary, '항목을 추가하면 진단이 시작됩니다.');
});

console.log('\n[6] 합계');
var one = C.analyze({ items: [it('넷플릭스', 13500)] });
t('월 합계', function () { eq(one.totalMonthly, 13500); });
t('연 합계', function () { eq(one.totalYearly, 162000); });
t('5년 합계', function () { eq(one.total5y, 810000); });
t('하루 환산', function () { eq(one.daily, 444); });
t('건수', function () { eq(one.count, 1); });

var yearly = C.analyze({ items: [it('자동차보험', 840000, 'year')] });
t('연 결제 월 환산', function () { eq(yearly.totalMonthly, 70000); });
t('연 결제 연 합계는 원금', function () { eq(yearly.totalYearly, 840000); });
t('연 결제 5년 합계', function () { eq(yearly.total5y, 4200000); });

var many = C.analyze({ ignore: true, items: [
  it('a', 10000), it('b', 20000, 'month'), it('c', 60000, 'year')
] });
t('여러 항목 합계', function () { eq(many.totalMonthly, 35000); });
t('이름 공백 정리', function () {
  var r = C.analyze({ items: [{ name: '  넷플릭스   광고형 ', amount: 7000 }] });
  eq(r.items[0].name, '넷플릭스 광고형');
});
t('이름이 없으면 대체 문구', function () {
  var r = C.analyze({ items: [{ amount: 7000 }] });
  eq(r.items[0].name, '이름 없는 항목');
});
t('음수 금액은 0으로', function () {
  var r = C.analyze({ items: [it('x', -9900)] });
  eq(r.totalMonthly, 0);
});
t('문자열 금액도 읽는다', function () {
  var r = C.analyze({ items: [{ name: 'x', amount: '13,500' }] });
  eq(r.totalMonthly, 13500);
});

console.log('\n[7] 아까운 돈(미사용) 계산');
t('안 씀은 전액', function () {
  var r = C.analyze({ items: [it('x', 10000, 'month', 'none')] });
  eq(r.wasteMonthly, 10000);
});
t('거의 안 씀은 절반', function () {
  var r = C.analyze({ items: [it('x', 10000, 'month', 'rare')] });
  eq(r.wasteMonthly, 5000);
});
t('가끔 씀은 20%', function () {
  var r = C.analyze({ items: [it('x', 10000, 'month', 'sometimes')] });
  eq(r.wasteMonthly, 2000);
});
t('매주 씀은 0', function () {
  var r = C.analyze({ items: [it('x', 10000, 'month', 'use')] });
  eq(r.wasteMonthly, 0);
});
t('미사용 연·5년 합계', function () {
  var r = C.analyze({ items: [it('x', 10000, 'month', 'none')] });
  eq(r.wasteYearly, 120000); eq(r.waste5y, 600000);
});
t('아까운 돈 비중', function () {
  var r = C.analyze({ items: [it('a', 10000, 'month', 'none'), it('b', 30000)] });
  near(r.wasteShare, 0.25, 0.0001);
});
t('연 결제 + 안 씀도 월 환산 기준', function () {
  var r = C.analyze({ items: [it('x', 120000, 'year', 'none')] });
  eq(r.wasteMonthly, 10000);
});

console.log('\n[8] 소득 대비 비중');
var withIncome = C.analyze({ income: 3000000, items: [it('a', 150000)] });
t('비중 5%', function () { near(withIncome.ratio, 0.05, 0.0001); });
t('5%는 안정 등급', function () { eq(withIncome.ratioGrade, 'ok'); });
t('비중 표시', function () { eq(C.reportText(withIncome).indexOf('5%') > -1, true); });
t('소득 없으면 비중 null', function () {
  var r = C.analyze({ income: 0, items: [it('a', 150000)] });
  eq(r.ratio, null); eq(r.ratioGrade, null);
});
t('소득이 음수면 null', function () {
  var r = C.analyze({ income: -100, items: [it('a', 10000)] });
  eq(r.ratio, null);
});
t('지수 구성에 비중이 들어간다', function () {
  var r = C.analyze({ income: 3000000, items: [it('a', 150000)] });
  eq(r.components.some(function (c) { return c.key === 'ratio'; }), true);
});
t('소득 없으면 비중 항목 제외', function () {
  var r = C.analyze({ items: [it('a', 150000)] });
  eq(r.components.some(function (c) { return c.key === 'ratio'; }), false);
});

console.log('\n[9] 누수 지수');
t('지수는 0~100', function () {
  var r = C.analyze({ income: 2500000, items: [
    it('a', 30000, 'month', 'none'), it('b', 30000, 'month', 'none'),
    it('c', 30000, 'month', 'none'), it('d', 30000, 'month', 'none'),
    it('e', 30000), it('f', 30000), it('g', 30000), it('h', 30000),
    it('i', 30000), it('j', 30000)
  ] });
  assert.ok(r.index >= 0 && r.index <= 100, 'index ' + r.index);
});
t('아까운 돈이 늘면 지수가 오른다', function () {
  var low = C.analyze({ income: 3000000, items: [it('a', 50000), it('b', 50000, 'month', 'use', 'music')] });
  var high = C.analyze({ income: 3000000, items: [it('a', 50000, 'month', 'none'), it('b', 50000, 'month', 'none', 'music')] });
  assert.ok(high.index > low.index, low.index + ' → ' + high.index);
});
t('가벼운 구성은 안정', function () {
  var r = C.analyze({ income: 4000000, items: [it('a', 13500)] });
  eq(r.grade, 'ok');
});
t('무거운 구성은 위험', function () {
  var items = [];
  for (var i = 0; i < 10; i++) items.push(it('s' + i, 30000, 'month', i < 4 ? 'none' : 'use', i < 3 ? 'ott' : (i < 6 ? 'ai' : 'book')));
  var r = C.analyze({ income: 2500000, items: items });
  eq(r.grade, 'risk');
  assert.ok(r.index >= 55, 'index ' + r.index);
});
t('중복이 많으면 지수가 오른다', function () {
  var flat = C.analyze({ items: [it('a', 10000, 'month', 'use', 'ott'), it('b', 10000, 'month', 'use', 'music'), it('c', 10000, 'month', 'use', 'book')] });
  var dup = C.analyze({ items: [it('a', 10000, 'month', 'use', 'ott'), it('b', 10000, 'month', 'use', 'ott'), it('c', 10000, 'month', 'use', 'ott')] });
  assert.ok(dup.index > flat.index, flat.index + ' → ' + dup.index);
});
t('비중이 위험이면 지수가 낮아도 대표 등급은 위험', function () {
  var r = C.analyze({ income: 1000000, items: [it('a', 150000)] });
  eq(r.ratioGrade, 'risk');
  eq(r.indexGrade, 'watch');
  eq(r.grade, 'risk');
});
t('지수가 위험이면 비중이 낮아도 대표 등급은 위험', function () {
  var items = [];
  for (var i = 0; i < 12; i++) items.push(it('s' + i, 20000, 'month', 'none', 'other'));
  var r = C.analyze({ income: 20000000, items: items });
  eq(r.ratioGrade, 'ok');
  eq(r.indexGrade, 'risk');
  eq(r.grade, 'risk');
});
t('건수가 많으면 지수가 오른다', function () {
  var few = C.analyze({ items: [it('a', 10000)] });
  var lots = [];
  for (var i = 0; i < 12; i++) lots.push(it('s' + i, 10000, 'month', 'use', 'other'));
  var r = C.analyze({ items: lots });
  assert.ok(r.index > few.index, few.index + ' → ' + r.index);
});

console.log('\n[10] 카테고리 분포');
t('카테고리 행 합계', function () {
  var r = C.analyze({ items: [it('a', 10000, 'month', 'use', 'ott'), it('b', 30000, 'month', 'use', 'music')] });
  eq(r.categoryRows.length, 2);
  eq(r.categoryRows[0].name, '음악');
  eq(r.categoryRows[0].monthly, 30000);
});
t('비중 합은 1', function () {
  var r = C.analyze({ items: [it('a', 10000), it('b', 30000, 'month', 'use', 'music'), it('c', 60000, 'month', 'use', 'ai')] });
  var s = 0;
  for (var i = 0; i < r.categoryRows.length; i++) s += r.categoryRows[i].share;
  near(s, 1, 0.0001);
});
t('같은 카테고리는 한 행으로', function () {
  var r = C.analyze({ items: [it('a', 10000), it('b', 20000)] });
  eq(r.categoryRows.length, 1);
  eq(r.categoryRows[0].count, 2);
  eq(r.categoryRows[0].monthly, 30000);
});

console.log('\n[11] 겹치는 구독');
t('OTT 3개는 겹침', function () {
  var r = C.analyze({ items: [it('넷플릭스', 13500), it('티빙', 13500), it('왓챠', 12900)] });
  eq(r.overlaps.length, 1);
  eq(r.overlaps[0].name, 'OTT·영상');
  eq(r.overlaps[0].count, 3);
});
t('보험 2개는 겹침 아님', function () {
  var r = C.analyze({ items: [it('실손', 30000, 'month', 'use', 'insurance'), it('자동차', 840000, 'year', 'use', 'insurance')] });
  eq(r.overlaps.length, 0);
});
t('통신 3개는 겹침 아님', function () {
  var r = C.analyze({ items: [
    it('휴대폰', 55000, 'month', 'use', 'telco'),
    it('인터넷', 22000, 'month', 'use', 'telco'),
    it('IPTV', 15000, 'month', 'use', 'telco')
  ] });
  eq(r.overlaps.length, 0);
});
t('AI 2개는 겹침', function () {
  var r = C.analyze({ items: [it('ChatGPT', 29000, 'month', 'use', 'ai'), it('Claude', 29000, 'month', 'use', 'ai')] });
  eq(r.overlaps.length, 1);
});
t('겹침 항목 이름 목록', function () {
  var r = C.analyze({ items: [it('넷플릭스', 10000), it('티빙', 10000)] });
  eq(r.overlaps[0].items.join(','), '넷플릭스,티빙');
});
t('겹침 월 합계', function () {
  var r = C.analyze({ items: [it('넷플릭스', 10000), it('티빙', 20000)] });
  eq(r.overlaps[0].monthly, 30000);
});

console.log('\n[12] 해지 시뮬레이션');
var sim = C.analyze({
  income: 3000000,
  items: [it('넷플릭스', 13500), it('티빙', 13500), it('ChatGPT', 29000, 'month', 'use', 'ai')],
  cutIds: ['넷플릭스', '티빙']
});
t('해지 후보 건수', function () { eq(sim.savings.count, 2); });
t('해지 후보 월 합계', function () { eq(sim.savings.monthly, 27000); });
t('해지 후보 연 합계', function () { eq(sim.savings.yearly, 324000); });
t('해지 후보 5년 합계', function () { eq(sim.savings.fiveYear, 1620000); });
t('해지 후 월 합계', function () { eq(sim.after.totalMonthly, 29000); });
t('해지 후 비중', function () { near(sim.after.ratio, 29000 / 3000000, 0.000001); });
t('해지하면 지수가 내려간다', function () { assert.ok(sim.after.index < sim.index, sim.index + ' → ' + sim.after.index); });
t('없는 id는 무시', function () {
  var r = C.analyze({ items: [it('a', 10000)], cutIds: ['zzz'] });
  eq(r.savings.count, 0); eq(r.savings.monthly, 0);
});
t('0원 항목은 해지 후보로 세지 않는다', function () {
  var r = C.analyze({ items: [it('a', 0)], cutIds: ['a'] });
  eq(r.savings.count, 0);
});
t('해지 후보가 없으면 절약 0', function () {
  eq(one.savings.monthly, 0); eq(one.after.totalMonthly, one.totalMonthly);
});

console.log('\n[13] 진단 문구');
t('안 쓰는 구독 1건은 주의', function () {
  var r = C.analyze({ items: [it('a', 10000, 'month', 'none'), it('b', 10000)] });
  var a = r.advice.filter(function (x) { return x.id === 'waste'; })[0];
  eq(a.level, 'watch');
});
t('안 쓰는 구독 2건은 위험', function () {
  var r = C.analyze({ items: [it('a', 10000, 'month', 'none'), it('b', 10000, 'month', 'none')] });
  var a = r.advice.filter(function (x) { return x.id === 'waste'; })[0];
  eq(a.level, 'risk');
});
t('비중 위험 문구', function () {
  var r = C.analyze({ income: 1000000, items: [it('a', 150000)] });
  var a = r.advice.filter(function (x) { return x.id === 'ratio-risk'; })[0];
  eq(!!a, true);
});
t('비중 주의 문구', function () {
  var r = C.analyze({ income: 2000000, items: [it('a', 150000)] });
  var a = r.advice.filter(function (x) { return x.id === 'ratio-watch'; })[0];
  eq(!!a, true);
});
t('겹침 문구', function () {
  var r = C.analyze({ items: [it('넷플릭스', 10000), it('티빙', 10000)] });
  eq(r.advice.some(function (x) { return x.id === 'overlap'; }), true);
});
t('건수 문구는 8건부터', function () {
  var seven = [], eight = [];
  for (var i = 0; i < 7; i++) seven.push(it('s' + i, 1000, 'month', 'use', 'other'));
  for (i = 0; i < 8; i++) eight.push(it('s' + i, 1000, 'month', 'use', 'other'));
  eq(C.analyze({ items: seven }).advice.some(function (x) { return x.id === 'many'; }), false);
  eq(C.analyze({ items: eight }).advice.some(function (x) { return x.id === 'many'; }), true);
});
t('연 결제 안내 문구', function () {
  var r = C.analyze({ items: [it('자동차보험', 840000, 'year')] });
  eq(r.advice.some(function (x) { return x.id === 'yearly'; }), true);
});
t('정리하면 남는 돈 문구', function () {
  var r = C.analyze({ items: [it('a', 10000), it('b', 10000)], cutIds: ['a'] });
  var a = r.advice.filter(function (x) { return x.id === 'cut'; })[0];
  eq(a.title.indexOf('5년') > -1, true);
});
t('문제가 없으면 안정 문구', function () {
  var r = C.analyze({ income: 5000000, items: [it('a', 10000)] });
  eq(r.advice.some(function (x) { return x.id === 'ok'; }), true);
});
t('위험이 있으면 안정 문구는 없다', function () {
  var r = C.analyze({ income: 1000000, items: [it('a', 200000, 'month', 'none')] });
  eq(r.advice.some(function (x) { return x.id === 'ok'; }), false);
});
t('위험 문구가 먼저 나온다', function () {
  var r = C.analyze({ income: 1000000, items: [it('a', 200000, 'month', 'none')] });
  eq(r.advice[0].level, 'risk');
});

console.log('\n[14] 요약·리포트');
t('요약에 월·연·5년', function () {
  var s = one.summary;
  eq(s.indexOf('월 13,500원') > -1, true);
  eq(s.indexOf('연 162,000원') > -1, true);
  eq(s.indexOf('5년 810,000원') > -1, true);
});
t('리포트 첫 줄', function () {
  var txt = C.reportText(one);
  eq(txt.split('\n')[0], '[고정비·구독 누수 진단]');
});
t('리포트에 누수 지수', function () {
  eq(C.reportText(one).indexOf('누수 지수') > -1, true);
});
t('리포트에 사이트 주소', function () {
  eq(C.reportText(one).indexOf('sub-audit-lab') > -1, true);
});
t('리포트에 해지 절약액', function () {
  eq(C.reportText(sim).indexOf('5년 1,620,000원') > -1, true);
});
t('항목 없으면 리포트 안내', function () {
  eq(C.reportText(C.analyze({})).indexOf('아직 입력한 항목이 없습니다') > -1, true);
});

console.log('\n[15] 큰 항목·새는 항목');
t('큰 항목 3개까지', function () {
  var r = C.analyze({ items: [it('a', 1000), it('b', 3000, 'month', 'use', 'music'), it('c', 2000, 'month', 'use', 'ai'), it('d', 500, 'month', 'use', 'book')] });
  eq(r.biggest.length, 3);
  eq(r.biggest[0].name, 'b');
  eq(r.biggest[1].name, 'c');
});
t('새는 항목은 아까운 돈 순', function () {
  var r = C.analyze({ items: [
    it('a', 10000, 'month', 'rare'),
    it('b', 10000, 'month', 'none'),
    it('c', 10000, 'month', 'use')
  ] });
  eq(r.topLeaks.length, 2);
  eq(r.topLeaks[0].name, 'b');
});
t('새는 항목 최대 5개', function () {
  var items = [];
  for (var i = 0; i < 8; i++) items.push(it('s' + i, 10000, 'month', 'none', 'other'));
  eq(C.analyze({ items: items }).topLeaks.length, 5);
});

console.log('\n[16] 불변식 (무작위 2,000 시나리오)');
t('값이 망가지지 않는다', function () {
  var usage = ['use', 'sometimes', 'rare', 'none'];
  var cats = ['ott', 'music', 'ai', 'telco', 'membership', 'software', 'book', 'insurance', 'fitness', 'other'];
  var seed = 20261211;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  for (var n = 0; n < 2000; n++) {
    var count = Math.floor(rnd() * 14);
    var items = [], cutIds = [];
    for (var i = 0; i < count; i++) {
      var amount = Math.floor(rnd() * 300000);
      var cycle = rnd() < 0.2 ? 'year' : 'month';
      var u = usage[Math.floor(rnd() * usage.length)];
      var c = cats[Math.floor(rnd() * cats.length)];
      var id = 'i' + i;
      items.push({ id: id, name: '항목' + i, amount: amount, cycle: cycle, usage: u, category: c });
      if (rnd() < 0.3) cutIds.push(id);
    }
    var income = Math.floor(rnd() * 8000000);
    var r = C.analyze({ income: income, items: items, cutIds: cutIds });
    assert.ok(isFinite(r.index) && r.index >= 0 && r.index <= 100, 'index ' + r.index);
    assert.ok(r.totalMonthly >= 0 && r.totalYearly >= 0 && r.total5y >= 0, 'totals');
    assert.ok(r.after.totalMonthly <= r.totalMonthly + 0.001, 'after > before');
    assert.ok(isFinite(r.wasteMonthly) && r.wasteMonthly <= r.totalMonthly + 0.001, 'waste > total');
    var s = 0;
    for (var k = 0; k < r.categoryRows.length; k++) s += r.categoryRows[k].share;
    if (r.totalMonthly > 0) assert.ok(Math.abs(s - 1) < 0.0001, 'share sum ' + s);
    assert.ok(['ok', 'watch', 'risk'].indexOf(r.grade) > -1, 'grade ' + r.grade);
    var txt = C.reportText(r);
    assert.ok(txt.indexOf('NaN') === -1, 'NaN in report');
    assert.ok(txt.indexOf('Infinity') === -1, 'Infinity in report');
  }
});

console.log('');
console.log('통과 ' + pass + ' / 실패 ' + fail);
if (fail > 0) process.exit(1);
