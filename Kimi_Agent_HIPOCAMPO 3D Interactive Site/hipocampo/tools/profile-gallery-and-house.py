"""Measure a cold Home and a direct approach to the house on a running build.

Set BASE_URL, OUTPUT and optionally CHROMIUM_PATH. The CDP trace is enabled
only with TRACE=1, so instrumentation overhead stays out of comparison runs.
"""
import json
import os
import statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.environ.get("BASE_URL", "http://127.0.0.1:4173")
output = Path(os.environ["OUTPUT"])
probe = """
window.sample = {frames: [], tasks: [], lcp: null, cls: 0};
for (const [type, accept] of [
  ['largest-contentful-paint', e => sample.lcp = e.startTime],
  ['layout-shift', e => { if (!e.hadRecentInput) sample.cls += e.value }],
  ['longtask', e => sample.tasks.push({at: e.startTime, ms: e.duration})],
]) new PerformanceObserver(l => l.getEntries().forEach(accept)).observe({type, buffered: true});
let last;
function frame(t) {
  if (last && t > last) sample.frames.push(t - last);
  last = t;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    mobile = os.getenv("MOBILE") == "1"
    page = browser.new_page(viewport={"width": 414 if mobile else 1366, "height": 896 if mobile else 768},
                            device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(probe)
    cdp = page.context.new_cdp_session(page)
    cdp.send("Performance.enable")
    cdp.send("Network.enable")
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": int(os.getenv("CPU", "4"))})
    received = []
    cdp.on("Network.loadingFinished", lambda e: received.append(e["encodedDataLength"]))
    tracing = os.getenv("TRACE") == "1"
    if tracing:
        events = []
        done = []
        cdp.on("Tracing.dataCollected", lambda e: events.extend(e["value"]))
        cdp.on("Tracing.tracingComplete", lambda _: done.append(True))
        cdp.send("Tracing.start", {"categories": "devtools.timeline,v8,blink.user_timing"})
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__hipocampoLenis && document.querySelector('.film-spread')")
    page.wait_for_timeout(2000)
    cold_bytes, requests = sum(received), len(received)
    page.evaluate("""async () => {
        const {t:st} = await import('/assets/index-BXEErpTi.js?v=perf-1');
        const pin = st.getById('hipocampo-house') || st.getById('hipocampo-house-preview');
        performance.mark('qa-house-approach');
        __hipocampoLenis.scrollTo(pin.start + .46 * (pin.end-pin.start), {immediate:true, force:true});
        st.update();
    }""")
    page.wait_for_function("document.querySelector('#casa')?.dataset.houseState === 'ready'", timeout=90000)
    wait = page.evaluate("performance.measure('house-wait','qa-house-approach').duration")
    for distance in [420, 620, -320, 690, -510]:
        page.mouse.wheel(0, distance)
        page.wait_for_timeout(150)
    page.wait_for_timeout(400)
    sample = page.evaluate("sample")
    frames = sorted(sample["frames"])
    tasks = [task["ms"] for task in sample["tasks"]]
    scene = page.locator("#casa").evaluate("s=>s.houseJourney.inspect()")
    metrics = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    result = {
        "bytes": cold_bytes, "requests": requests, "fps": 1000/statistics.mean(frames),
        "p95": frames[int((len(frames)-1)*.95)], "p99": frames[int((len(frames)-1)*.99)],
        "longTasks": len(tasks), "maxTaskMs": max(tasks, default=0),
        "blockingMs": sum(max(0, t-50) for t in tasks), "houseWaitMs": wait,
        "heapBytes": metrics["JSHeapUsedSize"], "jsSeconds": metrics["ScriptDuration"],
        "lcpMs": sample["lcp"], "cls": sample["cls"], "drawCalls": scene["drawCalls"],
        "triangles": scene["triangles"], "quality": scene["renderBudget"], "errors": errors,
    }
    if tracing:
        cdp.send("Tracing.end")
        while not done:
            page.wait_for_timeout(50)
        output.with_suffix(".trace.json").write_text(json.dumps(events))
    output.write_text(json.dumps(result, indent=2))
    browser.close()
    assert not errors, errors
