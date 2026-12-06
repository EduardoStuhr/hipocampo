(() => {
  const pending = new Set()
  const queue = new Set()
  let scheduled = 0
  let observer = null

  const stopObserving = () => {
    observer?.disconnect()
    observer = null
    clearTimeout(scheduled)
    scheduled = 0
    queue.clear()
  }

  const flush = () => {
    scheduled = 0
    const start = performance.now()
    for (const initialize of queue) {
      queue.delete(initialize)
      if (!pending.has(initialize)) continue
      try {
        if (initialize()) pending.delete(initialize)
      } catch (error) {
        pending.delete(initialize)
        window.setTimeout(() => { throw error }, 0)
      }
      if (performance.now() - start >= 8) break
    }
    if (!pending.size) stopObserving()
    else if (queue.size) scheduled = window.setTimeout(flush, 0)
  }

  const schedule = () => {
    pending.forEach(initialize => queue.add(initialize))
    if (!scheduled) scheduled = window.setTimeout(flush, 0)
  }

  window.__hipocampoWhenReady = (initialize) => {
    if (typeof initialize !== 'function') return () => {}
    pending.add(initialize)
    if (!observer) {
      observer = new MutationObserver(schedule)
      observer.observe(document.documentElement, { childList: true, subtree: true })
    }
    return () => {
      pending.delete(initialize)
      if (pending.size === 0) stopObserving()
    }
  }

  const cleanup = event => {
    if (event.persisted) return
    window.removeEventListener('pagehide', cleanup)
    pending.clear()
    stopObserving()
  }
  window.addEventListener('pagehide', cleanup)
})()
