"""Check that the lazy installation preserves existing editorial timelines on a cold Home."""
import asyncio
import os
from playwright.async_api import async_playwright


async def check_gallery_anchor(browser, device, base):
    page = await browser.new_page(**device)
    release = asyncio.Event()

    async def delay(route):
        await release.wait()
        await route.continue_()

    await page.route("**/assets/installation-room-*.js", delay)
    await page.goto(base + "/#galeria-marta-clarisse", wait_until="commit")
    panel = page.locator('[data-slug="marta-clarisse"]')
    await page.wait_for_function("""() => {
        const v = document.querySelector('[data-slug="marta-clarisse"] video')
        if (!v || v.paused || !v.currentTime) return false
        const r = v.getBoundingClientRect()
        return Math.abs(r.top + (r.height-innerHeight)/2) < 3
    }""")
    await panel.get_by_role("button", name="Pausar", exact=True).tap()
    await panel.get_by_role("button", name="Reproduzir", exact=True).wait_for()
    box = await panel.get_by_role("slider").bounding_box()
    x, y = box["x"] + .62 * box["width"], box["y"] + box["height"] / 2
    await page.evaluate("""([x, y]) => {
        window.firstResizedFrame = new Promise(resolve => {
            const observer = new MutationObserver(() => {
                if (!document.querySelector('#installation-title')) return
                observer.disconnect()
                requestAnimationFrame(() => setTimeout(() => {
                    resolve(document.elementFromPoint(x, y)?.matches('.film-progress'))
                }, 0))
            })
            observer.observe(document.querySelector('main'), {subtree:true, childList:true})
        })
    }""", [x, y])
    release.set()
    await page.wait_for_selector("#installation-title", state="attached")
    assert await page.evaluate("firstResizedFrame"), "Slider moved away from the original touch point"
    await page.touchscreen.tap(x, y)
    await page.wait_for_function("""() => {
        const v = document.querySelector('[data-slug="marta-clarisse"] video')
        return v.paused && !v.seeking && Math.abs(v.currentTime/v.duration - .62) < .06
    }""")
    await page.close()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        base = os.getenv("BASE_URL", "http://127.0.0.1:4173").rstrip("/")
        page = await browser.new_page(viewport={"width": 1366, "height": 768})
        release = asyncio.Event()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        async def delay_installation(route):
            await release.wait()
            await route.continue_()

        await page.route("**/assets/installation-room-*.js", delay_installation)
        await page.goto(base, wait_until="commit")
        await page.wait_for_function("document.documentElement.dataset.editorialMotionReady === 'true'")
        await page.evaluate("""async () => {
            const {t: st} = await import('/assets/index-BXEErpTi.js?v=perf-1')
            if (document.querySelector('#instalacao')) throw Error('Expected delayed installation')
            window.editorialST = st
            window.existing = st.getAll().filter(t =>
                t.trigger?.closest('#oficina, #fotofilmes') && t.vars.toggleActions === 'play none none reverse')
            if (!existing.length) throw Error('Expected editorial animations')
        }""")
        release.set()
        await page.wait_for_function("""() => editorialST.getAll().some(t =>
            t.trigger === document.querySelector('#installation-title'))""")
        assert await page.evaluate("existing.every(t => editorialST.getAll().includes(t))")
        await page.emulate_media(reduced_motion="reduce")
        await page.wait_for_function("existing.every(t => !editorialST.getAll().includes(t))")
        await page.emulate_media(reduced_motion="no-preference")
        await page.wait_for_function("""() => editorialST.getAll().filter(t =>
            t.trigger === document.querySelector('#installation-title')).length === 1""")
        assert not errors, errors
        print("First mount, preserved timelines and reduced motion passed.")
        await page.close()
        await check_gallery_anchor(browser, pw.devices["Pixel 7"], base)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
