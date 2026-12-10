#!/usr/bin/env python3
"""데스크톱 화면 일부를 캡처해 눈으로 확인하는 도우미 (Playwright, 서버 불필요)."""
import mimetypes
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)
BASE = "https://local.test/"


def serve(route):
    path = route.request.url[len(BASE):].split("?")[0] or "index.html"
    if path.startswith("sub-audit-lab/"):
        path = path[len("sub-audit-lab/"):]
    target = ROOT / path
    if not target.exists():
        route.fulfill(status=404, body="not found", content_type="text/plain")
        return
    route.fulfill(status=200, body=target.read_bytes(),
                  content_type=mimetypes.guess_type(str(target))[0] or "application/octet-stream")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR")
        ctx.route(BASE + "**", serve)
        page = ctx.new_page()
        page.goto(BASE)
        page.click("#result [data-act='demo']")
        page.wait_for_timeout(350)
        page.locator("#audit-form").screenshot(path=str(SHOTS / "probe-form.png"))
        page.locator("#result").screenshot(path=str(SHOTS / "probe-result.png"))
        page.locator("#item-list .item").first.screenshot(path=str(SHOTS / "probe-item.png"))

        m = browser.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR", is_mobile=True,
                                has_touch=True, device_scale_factor=2)
        m.route(BASE + "**", serve)
        mp = m.new_page()
        mp.goto(BASE)
        mp.click("#result [data-act='demo']")
        mp.wait_for_timeout(350)
        mp.screenshot(path=str(SHOTS / "probe-mobile-top.png"))
        mp.evaluate("document.querySelector('#item-list .item').scrollIntoView({block:'center'})")
        mp.wait_for_timeout(200)
        mp.screenshot(path=str(SHOTS / "probe-mobile-items.png"))
        mp.evaluate("document.querySelector('#result').scrollIntoView({block:'start'})")
        mp.wait_for_timeout(200)
        mp.screenshot(path=str(SHOTS / "probe-mobile-result.png"))

        d = browser.new_context(viewport={"width": 1280, "height": 900}, locale="ko-KR", color_scheme="dark")
        d.route(BASE + "**", serve)
        dp = d.new_page()
        dp.goto(BASE)
        dp.click("#result [data-act='demo']")
        dp.wait_for_timeout(350)
        dp.locator("#result").screenshot(path=str(SHOTS / "probe-dark-result.png"))
        browser.close()
        print("saved probe screenshots")


if __name__ == "__main__":
    sys.exit(main())
