const local = JSON.parse(document.getElementById('hipocampo-build').textContent)
const panel = document.createElement('details')
panel.open = true
panel.style.cssText = 'position:fixed;inset:auto 1rem 1rem;z-index:2147483647;max-width:36rem;max-height:60vh;overflow:auto;padding:1rem;background:white;color:black;border:1px solid;font:14px/1.4 system-ui'
const summary = document.createElement('summary')
summary.textContent = 'Diagnóstico do HIPOCAMPO'
const report = document.createElement('pre')
report.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere'
const refresh = document.createElement('button')
refresh.textContent = 'Atualizar diagnóstico'
panel.append(summary, report, refresh)
document.body.append(panel)

function webglAvailable() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false })
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

const webgl2 = webglAvailable()
async function inspect() {
  refresh.disabled = true
  try {
    const remote = fetch('/versao.json', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : null).catch(() => null)
    const controller = navigator.serviceWorker?.controller
    const published = await remote
    report.textContent = JSON.stringify({
      url: location.origin + location.pathname,
      browser: navigator.userAgent,
      loaded: local,
      published,
      sameBuild: published ? local.build === published.build : null,
      webgl2,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      relatos: document.querySelector('.stories-correspondence')?.dataset.envelopeState ?? null,
      casa: document.getElementById('casa')?.dataset.houseState ?? null,
      instalacaoFallback: Boolean(document.querySelector('.installation-fallback')),
      serviceWorker: controller ? new URL(controller.scriptURL).pathname : null,
    }, null, 2)
  } finally {
    refresh.disabled = false
  }
}
refresh.addEventListener('click', inspect)
inspect()
