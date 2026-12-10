#!/usr/bin/env python3
"""가이드 예시 계산을 엔진으로 다시 뽑아 확인하는 스크립트 (quickjs 필요)."""
import json
import pathlib

import quickjs

ROOT = pathlib.Path(__file__).resolve().parent.parent
ctx = quickjs.Context()
ctx.eval("var module={exports:{}};var console={log:function(){}};")
ctx.eval((ROOT / "assets/js/calc.js").read_text(encoding="utf-8"))
ctx.eval("var C=module.exports;")

JS = """
var items=[
 {id:'a',name:'넷플릭스',amount:13500,cycle:'month',usage:'none',category:'ott'},
 {id:'b',name:'티빙',amount:13500,cycle:'month',usage:'rare',category:'ott'},
 {id:'c',name:'왓챠',amount:12900,cycle:'month',usage:'use',category:'ott'},
 {id:'d',name:'ChatGPT Plus',amount:29000,cycle:'month',usage:'use',category:'ai'},
 {id:'e',name:'Claude Pro',amount:29000,cycle:'month',usage:'sometimes',category:'ai'},
 {id:'f',name:'휴대폰 요금',amount:55000,cycle:'month',usage:'use',category:'telco'},
 {id:'g',name:'인터넷',amount:22000,cycle:'month',usage:'use',category:'telco'},
 {id:'h',name:'쿠팡 와우',amount:7890,cycle:'month',usage:'use',category:'membership'},
 {id:'i',name:'밀리의서재',amount:9900,cycle:'month',usage:'rare',category:'book'},
 {id:'j',name:'자동차보험',amount:840000,cycle:'year',usage:'use',category:'insurance'}
];
var r=C.analyze({income:3200000, items:items, cutIds:['a','i']});
JSON.stringify({
  totalMonthly:r.totalMonthly, totalYearly:r.totalYearly, total5y:r.total5y,
  ratio:C.pct(r.ratio), ratioGrade:r.ratioGrade, index:r.index, indexGrade:r.indexGrade,
  grade:r.grade, wasteMonthly:r.wasteMonthly, wasteYearly:r.wasteYearly, waste5y:r.waste5y,
  wasteShare:C.pct(r.wasteShare), components:r.components,
  savings:{count:r.savings.count, monthly:r.savings.monthly, yearly:r.savings.yearly, fiveYear:r.savings.fiveYear},
  after:{totalMonthly:r.after.totalMonthly, ratio:C.pct(r.after.ratio), index:r.after.index, grade:r.after.grade},
  overlaps:r.overlaps.map(function(o){return o.name+' '+o.count+'개 월 '+o.monthly;}),
  summary:r.summary
}, null, 1)
"""
print(ctx.eval(JS))
