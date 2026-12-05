const controlIcons = {
  play: 'M8 5l12 7-12 7z',
  pause: 'M9 5v14M15 5v14',
  back: 'M4 9v-5m0 5h5m-5 0a8 8 0 1 1 1 8',
  forward: 'M20 9v-5m0 5h-5m5 0a8 8 0 1 0-1 8',
  sound: 'M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10',
  mute: 'M4 9h4l5-4v14l-5-4H4z M16 10l5 5m0-5l-5 5',
  fullscreen: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  minimize: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
}

function clock(seconds) {
  if (!Number.isFinite(seconds)) return '–:––'
  const whole = Math.floor(seconds)
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}

export function mountFilmControls(video, title) {
  const layer = video.parentElement
  const source = video.currentSrc || video.src
  const controller = new AbortController()
  const listen = (el, type, handler) => el.addEventListener(type, handler, { signal: controller.signal })
  const bar = document.createElement('div')
  bar.className = 'film-controls'
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Controles de ' + title)
  bar.setAttribute('data-lenis-prevent', '')
  const input = document.createElement('input')
  input.type = 'range'
  input.className = 'film-progress'
  input.min = 0
  input.step = '.1'
  input.setAttribute('aria-label', 'Posição de reprodução de ' + title)
  const time = document.createElement('span')
  time.className = 'film-time'
  let seekSource = null
  function updateProgress(target) {
    const duration = video.duration
    const position = typeof target === 'number' ? target : seekSource?.pending ? seekSource.target : video.currentTime
    input.disabled = !(duration > 0 && Number.isFinite(duration))
    input.max = input.disabled ? 1 : duration
    input.value = position
    const label = clock(position) + ' / ' + clock(duration)
    if (time.textContent !== label) {
      time.textContent = label
      input.setAttribute('aria-valuetext', label)
    }
  }
  async function seek(target) {
    if (!Number.isFinite(video.duration)) return
    target = Math.min(video.duration, Math.max(0, target))
    if (seekSource?.pending) {
      seekSource.target = target
      updateProgress(target)
      return
    }
    if (Array.from({ length: video.seekable.length }, (_, i) => i)
      .some(i => target >= video.seekable.start(i) && target <= video.seekable.end(i))) {
      video.currentTime = target
      updateProgress()
      return
    }

    // Some hosts return a full response for byte-range requests. Fetch the
    // selected film only when the visitor needs to seek beyond its buffer.
    if (seekSource) {
      seekSource.target = target
      if (seekSource.url && video.readyState >= 1) {
        video.currentTime = target
        updateProgress()
      }
      return
    }
    const request = { controller: new AbortController(), target, pending: true }
    seekSource = request
    input.setAttribute('aria-busy', 'true')
    updateProgress(target)
    try {
      const response = await fetch(source, { signal: request.controller.signal })
      if (!response.ok) throw new Error('Falha ao carregar o vídeo')
      // The deployed films fit within this budget. A proxy with no range
      // support must not turn an unknown or oversized response into a Blob.
      const size = Number(response.headers.get('Content-Length'))
      if (!(size > 0 && size <= 25 * 1024 * 1024)) {
        await response.body?.cancel()
        throw new Error('Busca indisponível nesta conexão')
      }
      const bytes = await response.blob()
      if (request.controller.signal.aborted) return
      request.resume = !video.paused
      request.url = URL.createObjectURL(bytes)
      video.addEventListener('loadedmetadata', () => {
        request.pending = false
        video.currentTime = request.target
        if (request.resume) video.play().catch(() => {})
        updateProgress()
      }, { once: true, signal: request.controller.signal })
      video.src = request.url
    } catch {
      if (!request.controller.signal.aborted) {
        seekSource = null
        video.parentElement.classList.add('film-failed')
        updateProgress()
      }
    } finally {
      if (!seekSource || seekSource === request) input.removeAttribute('aria-busy')
    }
  }
  function movePlayback(seconds) {
    const time = seekSource?.pending ? seekSource.target : video.currentTime
    seek(time + seconds)
  }
  function button(label, icon, action, seconds = false) {
    const el = document.createElement('button')
    el.type = 'button'
    el.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path/></svg>'
    if (seconds) el.append('10')
    function update(label, icon) {
      el.setAttribute('aria-label', label)
      el.title = label
      el.querySelector('path').setAttribute('d', controlIcons[icon])
    }
    update(label, icon)
    listen(el, 'click', action)
    bar.append(el)
    return update
  }
  const play = button('Reproduzir', 'play', () => {
    if (video.paused) {
      delete video.dataset.manualPause
      video.dispatchEvent(new Event('hipocampo:select-film', { bubbles: true }))
      video.play().catch(() => {})
    } else {
      video.dataset.manualPause = 'true'
      video.pause()
    }
  })
  const syncPlay = () => play(video.paused ? 'Reproduzir' : 'Pausar', video.paused ? 'play' : 'pause')
  button('Voltar 10 segundos', 'back', () => movePlayback(-10), true)
  button('Avançar 10 segundos', 'forward', () => movePlayback(10), true)
  const sound = button('Ativar som', 'mute', () => { video.muted = !video.muted })
  const syncSound = () => sound(video.muted ? 'Ativar som' : 'Silenciar', video.muted ? 'mute' : 'sound')
  bar.append(time)
  let placeholder
  function closeExpanded() {
    if (!layer.hasAttribute('data-film-expanded')) return
    if (layer.hasAttribute('popover')) {
      layer.hidePopover()
      layer.removeAttribute('popover')
    }
    layer.removeAttribute('data-film-expanded')
    placeholder?.remove()
    placeholder = null
    syncScreen()
  }
  function expandInViewport() {
    // Some mobile WebKit ports expose webkitEnterFullscreen even when the
    // platform cannot present video. Keep the same player and its position.
    if (getComputedStyle(layer).position !== 'absolute') {
      placeholder = document.createElement('div')
      placeholder.style.height = layer.offsetHeight + 'px'
      placeholder.setAttribute('aria-hidden', 'true')
      layer.before(placeholder)
    }
    layer.setAttribute('data-film-expanded', '')
    if (layer.showPopover) {
      layer.setAttribute('popover', 'manual')
      layer.showPopover()
    }
    syncScreen()
  }
  const screen = button('Tela cheia', 'fullscreen', async () => {
    if (layer.hasAttribute('data-film-expanded')) { closeExpanded(); return }
    if (document.fullscreenElement === layer) { await document.exitFullscreen(); return }
    try {
      if (layer.requestFullscreen && document.fullscreenEnabled) { await layer.requestFullscreen(); return }
      if (video.webkitEnterFullscreen && video.webkitSupportsFullscreen !== false) {
        video.controls = true
        video.webkitEnterFullscreen()
        return
      }
    } catch { video.controls = false }
    expandInViewport()
  })
  const syncScreen = () => {
    const full = document.fullscreenElement === layer || video.webkitDisplayingFullscreen || layer.hasAttribute('data-film-expanded')
    screen(full ? 'Sair da tela cheia' : 'Tela cheia', full ? 'minimize' : 'fullscreen')
  }
  listen(document, 'keydown', event => {
    if (event.key !== 'Escape' || !layer.hasAttribute('data-film-expanded')) return
    event.preventDefault()
    event.stopPropagation()
    closeExpanded()
  })
  listen(window, 'pagehide', () => {
    closeExpanded()
    if (seekSource?.pending && !seekSource.url) {
      seekSource.controller.abort()
      seekSource = null
      input.removeAttribute('aria-busy')
      updateProgress()
    }
  })
  listen(document, 'fullscreenchange', syncScreen)
  listen(video, 'webkitbeginfullscreen', syncScreen)
  listen(video, 'webkitendfullscreen', () => { video.controls = false; syncScreen() })
  for (const type of ['play', 'pause', 'ended']) listen(video, type, syncPlay)
  for (const type of ['timeupdate', 'durationchange', 'loadedmetadata', 'seeked']) listen(video, type, updateProgress)
  listen(video, 'volumechange', syncSound)
  listen(video, 'hipocampo:film-reset', () => {
    if (seekSource) {
      seekSource.target = 0
      seekSource.resume = false
      if (!seekSource.url) {
        seekSource.controller.abort()
        seekSource = null
        input.removeAttribute('aria-busy')
      }
    }
    if (video.readyState >= 1) video.currentTime = 0
  })
  listen(input, 'input', () => seek(input.valueAsNumber))
  for (const type of ['click', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'keydown']) {
    listen(bar, type, event => { if (event.key !== 'Escape') event.stopPropagation() })
  }
  listen(bar, 'pointerdown', () => layer.closest('.film-track')?.dispatchEvent(new Event('hipocampo:align-film')))
  bar.append(input)
  layer.append(bar)
  video.controls = false
  updateProgress()
  syncPlay()
  syncSound()
  return () => {
    closeExpanded()
    controller.abort()
    seekSource?.controller.abort()
    if (seekSource?.url) URL.revokeObjectURL(seekSource.url)
    bar.remove()
    video.controls = true
  }
}
