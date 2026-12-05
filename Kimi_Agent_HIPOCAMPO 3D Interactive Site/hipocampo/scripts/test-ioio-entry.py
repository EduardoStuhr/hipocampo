"""Regression check against a running preview. Set BASE_URL and CHROMIUM_PATH as needed."""
import os

from playwright.sync_api import sync_playwright


def assert_aligned(page):
    page.wait_for_function("Math.abs(document.querySelector('.stage').getBoundingClientRect().top) < 2")


def check_entry(browser, width, fast):
    page = browser.new_page(viewport={"width": width, "height": 844})
    try:
        page.goto(os.getenv("BASE_URL", "http://localhost:4173") + "/fotofilmes/ioio")
        page.wait_for_selector(".curtain-ready", state="attached")
        assert page.get_by_role("link", name="Voltar à galeria").count() == 1
        if fast:
            initial = page.locator(".slide").first.evaluate("el => el.style.transform")
            page.mouse.wheel(0, 3200)
            # A single stroke must both dock the page and start the ring.
            page.wait_for_function("old => document.querySelector('.slide').style.transform !== old", arg=initial)
            page.mouse.wheel(0, -50)
            page.wait_for_function("scrollY === 0")
            page.mouse.wheel(0, 3200)
        else:
            for _ in range(24):
                page.mouse.wheel(0, 35)
                page.wait_for_timeout(28)
        assert_aligned(page)
        page.wait_for_timeout(400)
        if fast:
            # Even a small wheel delta must move the sheet off its centre.
            transform = page.locator(".slide").first.evaluate("el => el.style.transform")
            page.mouse.wheel(0, 16)
            page.wait_for_function("old => document.querySelector('.slide').style.transform !== old", arg=transform)
        active = page.locator(".slide:not([inert])").inner_html()
        page.keyboard.press("PageDown")
        page.wait_for_function("original => document.querySelector('.slide:not([inert])').innerHTML !== original", arg=active)
        page.keyboard.press("Escape")
        page.wait_for_function("scrollY === 0")
        page.mouse.wheel(0, 3200)
        assert_aligned(page)
        for _ in range(20):
            page.mouse.wheel(0, -24)
        page.wait_for_function("scrollY === 0")
    finally:
        page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox", "--no-zygote"])
        check_entry(browser, 1366, fast=False)
        check_entry(browser, 390, fast=True)
        browser.close()
