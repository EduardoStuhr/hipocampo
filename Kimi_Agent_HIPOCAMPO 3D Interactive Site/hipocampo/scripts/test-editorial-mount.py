"""Check that the lazy installation preserves existing editorial timelines on a cold Home."""
import asyncio
import os
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = await browser.new_page(viewport={"width": 1366, "height": 768})
        release = asyncio.Event()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        async def delay_installation(route):
            await release.wait()
            await route.continue_()

        await page.route("**/assets/installation-room-*.js", delay_installation)
        await page.goto(os.getenv("BASE_URL", "http://127.0.0.1:4173"), wait_until="commit")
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
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
