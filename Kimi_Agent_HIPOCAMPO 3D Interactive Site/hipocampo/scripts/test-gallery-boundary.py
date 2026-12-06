"""Cross the final sticky stop in both directions with real browser wheel input."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page.goto(os.getenv("BASE_URL", "http://127.0.0.1:4173") + "/#galeria-neuza")
    stop = page.locator("#galeria-neuza")
    page.wait_for_function("Math.abs(document.querySelector('#galeria-neuza')?.getBoundingClientRect().top) < 2")
    page.mouse.move(280, 380)
    for _ in range(2):
        page.evaluate("""() => {
          window.positions = [scrollY];
          window.onscroll = () => positions.push(scrollY);
        }""")
        page.mouse.wheel(0, 930)
        page.wait_for_function("document.querySelector('#relatos').getBoundingClientRect().top < 50")
        page.wait_for_function("!window.__hipocampoLenis.isScrolling")
        positions = page.evaluate("positions")
        assert all(b >= a - 1 for a, b in zip(positions, positions[1:])), positions
        delta = stop.bounding_box()["y"] / .92
        page.mouse.wheel(0, round(delta))
        page.wait_for_function("Math.abs(document.querySelector('#galeria-neuza').getBoundingClientRect().top) < 3")
        page.wait_for_function("!window.__hipocampoLenis.isScrolling")
    browser.close()
    print("Neuza ↔ Relatos: duas travessias sem rebote")
