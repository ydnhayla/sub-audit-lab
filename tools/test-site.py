#!/usr/bin/env python3
"""고정비·구독 누수 진단소 로컬 QA (Playwright).

정적 파일을 가상 오리진(http://local.test/)으로 서빙해 서버 없이 검사합니다.
- 콘솔 오류·실패 요청 0건 확인
- 예시 채우기, 사용 빈도 변경, 해지 체크, 직접 추가, 삭제
- 결과 복사·PNG 저장·인쇄 버튼
- 새로고침 후 localStorage 복원
- 체크리스트 저장·복원
- 외부 도메인 요청 0건
- 데스크톱·모바일 스크린샷
"""
import json
import mimetypes
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)
BASE = "https://local.test/"
OUT = ROOT / "screenshots" / "qa-report.json"

report = {"checks": [], "errors": [], "console": [], "requests": []}


def check(name, ok, detail=""):
    report["checks"].append({"name": name, "ok": bool(ok), "detail": str(detail)})
    if not ok:
        report["errors"].append(f"{name}: {detail}")
    print(("  ok   " if ok else "  FAIL ") + name + ((" :: " + str(detail)) if detail and not ok else ""))


def serve(route):
    url = route.request.url
    path = url[len(BASE):].split("?")[0].split("#")[0]
    if path.startswith("sub-audit-lab/"):
        path = path[len("sub-audit-lab/"):]
    if path == "":
        path = "index.html"
    target = (ROOT / path).resolve()
    if not str(target).startswith(str(ROOT)) or not target.exists() or target.is_dir():
        route.fulfill(status=404, body="not found", content_type="text/plain")
        return
    ctype = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
    route.fulfill(status=200, body=target.read_bytes(), content_type=ctype, headers={"cache-control": "no-store"})


def click_center(locator):
    locator.evaluate("el => el.scrollIntoView({ block: 'center', inline: 'center' })")
    locator.click()


def text(page, sel):
    el = page.locator(sel).first
    return el.inner_text().strip() if el.count() else ""


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR",
                              accept_downloads=True, permissions=["clipboard-read", "clipboard-write"])
    ctx.route(BASE + "**", serve)
    page = ctx.new_page()

    page.on("console", lambda m: (report["console"].append({"type": m.type, "text": m.text}),
                                  report["errors"].append("console:" + m.text) if m.type == "error" else None))
    page.on("pageerror", lambda e: (report["errors"].append("pageerror:" + str(e))))
    page.on("request", lambda r: report["requests"].append(r.url))
    page.on("requestfailed", lambda r: report["errors"].append("requestfailed:" + r.url + " " + str(r.failure)))

    print("\n[1] 첫 화면")
    page.goto(BASE, wait_until="load")
    check("제목", "고정비·구독 누수 진단소" in page.title(), page.title())
    check("h1 표시", "구독료" in text(page, "h1"), text(page, "h1"))
    check("빈 상태 안내", "입력한 항목이 없습니다" in page.inner_text("#result"))
    check("빈 목록 안내", page.locator("#items-empty").is_visible())
    check("자원 4개 로드", len(report["requests"]) == 4, report["requests"])
    check("외부 도메인 요청 0건", all(u.startswith(BASE) for u in report["requests"]),
          [u for u in report["requests"] if not u.startswith(BASE)])
    check("JS 오류 0건", not [e for e in report["errors"] if e.startswith(("pageerror", "console:"))], report["errors"])
    page.screenshot(path=str(SHOTS / "01-empty-desktop.png"), full_page=True)

    print("\n[2] 예시 채우기")
    page.click("#result [data-act='demo']")
    page.wait_for_timeout(250)
    check("항목 10건", page.locator("#item-list .item").count() == 10, page.locator("#item-list .item").count())
    check("월 합계 262,690원", "262,690원" in page.inner_text("#result"))
    check("5년 합계 15,761,400원", "15,761,400원" in page.inner_text("#result"))
    check("누수 지수 63", text(page, ".index-num b") == "63", text(page, ".index-num b"))
    check("소득 대비 8.2%", "8.2%" in page.inner_text("#result"))
    check("새는 돈 표시", "372,000원" in page.inner_text("#result"))
    check("겹치는 구독 표시", "OTT·영상 3개" in page.inner_text("#result"))
    check("진단 문구 5개 이상", page.locator(".adv").count() >= 5, page.locator(".adv").count())
    page.screenshot(path=str(SHOTS / "02-demo-result.png"), full_page=True)

    print("\n[3] 사용 빈도 변경 → 새는 돈")
    before = text(page, ".index-num b")
    item = page.locator("#item-list .item").filter(has=page.locator("input[value='왓챠']")).first
    item.locator(".item__usage").select_option("none")
    page.wait_for_timeout(200)
    check("안 씀 추가 후 지수 상승", int(text(page, ".index-num b")) > int(before), before + " → " + text(page, ".index-num b"))
    check("새는 돈 금액 갱신", "526,800원" in page.inner_text("#result"), page.inner_text(".leak-box__top"))

    print("\n[4] 해지 시뮬레이터")
    check("해지 전 안내", page.locator(".savings.is-off").count() == 1)
    page.click("#result [data-act='auto-cut']")
    page.wait_for_timeout(250)
    check("해지 후보 2건", page.locator(".item.is-cut").count() == 2, page.locator(".item.is-cut").count())
    sav = page.inner_text(".savings")
    check("5년 절약액 표시", "1,584,000원" in sav, sav[:120])
    check("정리 후 지수", "→ 50" in sav, sav[:200])
    page.screenshot(path=str(SHOTS / "03-savings.png"), full_page=True)

    print("\n[5] 직접 추가·삭제")
    page.click("#add-panel > summary")
    page.fill("#new-name", "테스트 구독")
    page.fill("#new-amount", "9900")
    page.select_option("#new-cat", "music")
    page.select_option("#new-usage", "rare")
    page.click("#add-panel button[type='submit']")
    page.wait_for_timeout(250)
    check("항목 11건", page.locator("#item-list .item").count() == 11, page.locator("#item-list .item").count())
    row = page.locator("#item-list .item").filter(has=page.locator("input[value='테스트 구독']")).first
    check("추가한 항목 힌트", "월 9,900원" in row.inner_text(), row.inner_text())
    click_center(row.locator("[data-act='del']"))
    page.wait_for_timeout(200)
    check("삭제 후 10건", page.locator("#item-list .item").count() == 10, page.locator("#item-list .item").count())

    print("\n[6] 새로고침 복원")
    page.wait_for_timeout(600)
    page.reload(wait_until="load")
    page.wait_for_timeout(300)
    check("항목 10건 유지", page.locator("#item-list .item").count() == 10, page.locator("#item-list .item").count())
    check("소득 유지", page.input_value("#income") == "3,200,000", page.input_value("#income"))
    check("해지 체크 유지", page.locator(".item.is-cut").count() == 2, page.locator(".item.is-cut").count())

    print("\n[7] 복사·이미지·인쇄")
    page.click("#result [data-act='copy']")
    page.wait_for_timeout(300)
    clip = page.evaluate("navigator.clipboard.readText()")
    check("클립보드에 리포트", clip.startswith("[고정비·구독 누수 진단]"), clip[:60])
    check("리포트에 사이트 주소", "sub-audit-lab" in clip)
    with page.expect_download() as dl:
        page.click("#result [data-act='png']")
    d = dl.value
    png = SHOTS / "04-share-card.png"
    d.save_as(str(png))
    check("PNG 저장", png.exists() and png.stat().st_size > 20000, png.stat().st_size if png.exists() else 0)

    print("\n[8] 공유 카드 캔버스")
    dims = page.evaluate("(function(){var c=document.getElementById('card-canvas');return [c.width,c.height];})()")
    check("캔버스 1080×1350", dims == [1080, 1350], dims)
    page.locator("#card-canvas").screenshot(path=str(SHOTS / "05-card-canvas.png"))

    print("\n[9] 접근성 기본")
    check("본문 건너뛰기", page.locator("a.skip").count() == 1)
    check("결과 영역 aria-live", page.get_attribute("#result", "aria-live") == "polite")
    check("입력 라벨", page.locator("label[for='income']").count() == 1)
    check("목록 입력 aria-label", page.locator("#item-list input[aria-label]").count() >= 30,
          page.locator("#item-list input[aria-label]").count())
    check("버튼 이름 있음", page.locator("button[aria-label='']").count() == 0)

    print("\n[10] 기준·가이드 페이지")
    page.goto(BASE + "guide.html", wait_until="load")
    check("가이드 제목", "계산 기준과 산식" in text(page, "h1"), text(page, "h1"))
    check("예시 합계 문구", "262,690원" in page.inner_text("main"))
    check("가이드 JS 오류 없음", not [e for e in report["errors"] if e.startswith("pageerror")])
    page.screenshot(path=str(SHOTS / "06-guide.png"), full_page=False)

    print("\n[11] 체크리스트 저장")
    page.goto(BASE + "checklist.html", wait_until="load")
    check("체크박스 13개", page.locator("#cl-list input[type='checkbox']").count() == 13,
          page.locator("#cl-list input[type='checkbox']").count())
    page.check("#c1")
    page.check("#c5")
    page.wait_for_timeout(150)
    check("진행 표시 2 / 13", text(page, "#cl-count") == "2 / 13", text(page, "#cl-count"))
    page.reload(wait_until="load")
    page.wait_for_timeout(200)
    check("새로고침 후 2개 유지", page.locator("#cl-list input:checked").count() == 2,
          page.locator("#cl-list input:checked").count())
    page.click("#cl-reset")
    page.wait_for_timeout(150)
    check("지우기 후 0개", page.locator("#cl-list input:checked").count() == 0)
    page.screenshot(path=str(SHOTS / "07-checklist.png"), full_page=False)

    print("\n[12] 소개·개인정보·404")
    for path, needle in [("about.html", "아홉 번째"), ("privacy.html", "sal.audit.v1")]:
        page.goto(BASE + path, wait_until="load")
        check(path + " 내용", needle in page.inner_text("main"), needle)
    page.goto(BASE + "404.html", wait_until="load")
    check("404 페이지", page.title().startswith("페이지를 찾을 수 없습니다"), page.title())
    check("404 안내 문구", "이 주소에는 페이지가 없습니다" in page.inner_text("h1"), page.inner_text("h1"))

    print("\n[13] 모바일")
    m = browser.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR", is_mobile=True,
                            has_touch=True, device_scale_factor=3)
    m.route(BASE + "**", serve)
    mp = m.new_page()
    mp.on("pageerror", lambda e: report["errors"].append("mobile-pageerror:" + str(e)))
    mp.goto(BASE, wait_until="load")
    mp.click("#result [data-act='demo']")
    mp.wait_for_timeout(300)
    mp.screenshot(path=str(SHOTS / "08-mobile-result.png"), full_page=True)
    overflow = mp.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check("가로 스크롤 없음", overflow <= 1, overflow)
    check("모바일 항목 10건", mp.locator("#item-list .item").count() == 10, mp.locator("#item-list .item").count())
    box = mp.locator("#item-list .item").first.locator(".item__name").bounding_box()
    check("모바일 이름칸 폭", box and box["width"] > 150, box)
    m.close()

    print("\n[14] 다크 모드")
    dk = browser.new_context(viewport={"width": 1280, "height": 900}, locale="ko-KR", color_scheme="dark")
    dk.route(BASE + "**", serve)
    dp = dk.new_page()
    dp.goto(BASE, wait_until="load")
    dp.click("#result [data-act='demo']")
    dp.wait_for_timeout(300)
    bg = dp.evaluate("getComputedStyle(document.body).backgroundColor")
    check("다크 배경", bg in ("rgb(23, 26, 31)",), bg)
    dp.screenshot(path=str(SHOTS / "09-dark.png"), full_page=False)
    dk.close()

    print("\n[15] 정리")
    check("최종 JS 오류 0건", not [e for e in report["errors"] if "pageerror" in e or e.startswith("console:")],
          [e for e in report["errors"] if "pageerror" in e or e.startswith("console:")][:3])
    ctx.close()
    browser.close()

ok = sum(1 for c in report["checks"] if c["ok"])
total = len(report["checks"])
report["summary"] = {"ok": ok, "total": total}
OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"\n{ok}/{total} checks passed")
print("errors:", len(report["errors"]))
sys.exit(0 if ok == total else 1)
