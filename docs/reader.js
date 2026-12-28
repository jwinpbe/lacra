// The picture over the whole window. It's drawn at one place and one zoom, and only what's shown changes, so flipping between the original
// and the copy moves nothing but the damage.
const Reader = (() => {
  const MOST = 32, HOLD = 300
  const dialog = document.createElement('dialog')
  dialog.className = 'book'
  dialog.setAttribute('aria-label', 'Picture')
  dialog.innerHTML = `<div class="sheet"><canvas tabindex="0" role="img" autofocus></canvas>
<div class="switch"><button>Original</button><button>Copy</button><button>Damage</button><button class="zoom"></button></div><button class="shut" aria-label="Close"><svg viewBox="0 0 20 20"><path d="M3 3l14 14M17 3L3 17"/></svg></button></div><i class="reader"></i>`
  document.body.append(dialog)
  const sheet = dialog.firstChild, canvas = sheet.querySelector('canvas'), bar = sheet.querySelector('.switch'), line = dialog.lastChild
  const tabs = [...bar.children].slice(0, 3), zoom = bar.querySelector('.zoom'), shut = sheet.querySelector('.shut'), c = canvas.getContext('2d', {alpha:false})
  // k is how many of the screen's own pixels one of the picture's takes, and x, y the place in the picture that's in the middle of the window.
  // `goal` is the k it's on its way to, `pin` the place that stays put on the way there, and `push` how far the arrow keys still have to move it.
  let look = null, view = null, mode = 'copy', peek = false, k = 1, x = 0, y = 0, goal = 1, pin = null, push = [0, 0], W = 0, H = 0
  let id = 0, last = 0, stopPass = null, leaving = false, since = 0, tap = null, byHand = false
  const fingers = new Map(), sizes = new WeakMap()

  const wide = pic => pic.naturalWidth ?? pic.width, high = pic => pic.naturalHeight ?? pic.height
  /** The picture, then half of it, a quarter of it and so on. Shrinking a big one in a single step drops pixels and shimmers. */
  function halves(pic) {
    if (!sizes.has(pic)) {
      const all = [pic]
      for (let w = wide(pic), h = high(pic); Math.max(w, h) > 700;) {
        const half = document.createElement('canvas')
        half.width = w = Math.ceil(w / 2)
        half.height = h = Math.ceil(h / 2)
        half.getContext('2d').drawImage(all.at(-1), 0, 0, w, h)
        all.push(half)
      }
      sizes.set(pic, all)
    }
    return sizes.get(pic)
  }
  const fitted = () => Math.min(W / view.w, H / view.h)
  /** One step back from the whole picture. Any smaller, and there's nothing to see. */
  const least = () => fitted() * .8
  function settle() {
    const hold = (at, side, room) => side * k <= room ? side / 2 : clamp(at, room / 2 / k, side - room / 2 / k)
    x = hold(x, view.w, W)
    y = hold(y, view.h, H)
  }
  /** Zooms, and keeps what's at px, py of the canvas where it is. */
  function zoomTo(to, px = W / 2, py = H / 2) {
    goal = clamp(to, least(), Math.max(MOST, fitted()))
    pin = {px, py, x:x + (px - W / 2) / k, y:y + (py - H / 2) / k}
    if (calm) arrive(goal)
    wake()
  }
  /** Zooms a step, and stops at 100% on the way past. */
  const step = (by, px, py) => zoomTo((goal - 1) * (goal * by - 1) < 0 ? 1 : goal * by, px, py)
  // Toggles between whole picture and actual pixels (or the first whole zoom that's clearly closer).
  const swap = (px, py) => zoomTo(Math.abs(goal / fitted() - 1) < .01 ? Math.min(MOST, Math.ceil(fitted() * 1.5)) : fitted(), px, py)
  function arrive(to) {
    k = to
    x = pin.x - (pin.px - W / 2) / k
    y = pin.y - (pin.py - H / 2) / k
  }
  const wake = () => { if (view && !id) { last = performance.now(); id = requestAnimationFrame(frame) } }
  function frame(now) {
    const dt = Math.min(.05, Math.max(0, now - last) / 1000)
    id = 0
    last = now
    if (!view) return
    if (k !== goal) {
      const left = Math.log(goal / k) * Math.exp(-dt * 16)
      arrive(Math.abs(left) < .002 ? goal : goal / Math.exp(left))
    }
    const go = calm ? 1 : 1 - Math.exp(-dt * 14)
    push = push.map((left, i) => {
      const by = Math.abs(left) < 1 ? left : left * go
      i ? y += by / k : x += by / k
      return left - by
    })
    settle()
    draw()
    if (k !== goal || push[0] || push[1]) id = requestAnimationFrame(frame)
  }
  function draw() {
    const shown = peek ? 'original' : mode, pic = view[shown === 'copy' ? 'glass' : shown]
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', VIEWS[i] === shown))
    zoom.textContent = Math.round(k * 100) + '%'
    zoom.setAttribute('aria-label', `Zoom, ${zoom.textContent}`)
    canvas.setAttribute('aria-label', {original:'The original', copy:'The copy', damage:'The damage'}[shown])
    const faded = !!pic.classList?.contains('faded')
    canvas.classList.toggle('faded', faded)
    canvas.classList.toggle('loose', view.w * k > W + 1 || view.h * k > H + 1)
    // Faded to .45, this is the page's black again.
    c.fillStyle = faded ? '#1f1f1f' : TONE.ink
    c.fillRect(0, 0, W, H)
    if (pic.complete === false) return pic.addEventListener('load', wake, {once:true})
    const all = halves(pic), from = all[clamp(Math.floor(-Math.log2(k * view.w / wide(pic))), 0, all.length - 1)]
    const w = view.w * k, h = view.h * k, left = Math.round(W / 2 - x * k), top = Math.round(H / 2 - y * k), u = wide(from) / w, v = high(from) / h
    const x0 = Math.max(0, left), y0 = Math.max(0, top), x1 = Math.min(W, left + w), y1 = Math.min(H, top + h)
    c.imageSmoothingEnabled = k < 2
    c.drawImage(from, (x0 - left) * u, (y0 - top) * v, (x1 - x0) * u, (y1 - y0) * v, x0, y0, x1 - x0, y1 - y0)
  }
  function fit() {
    if (!view || !canvas.clientWidth) return
    const whole = !W || Math.abs(goal / fitted() - 1) < .01
    W = canvas.width = Math.round(canvas.clientWidth * devicePixelRatio)
    H = canvas.height = Math.round(canvas.clientHeight * devicePixelRatio)
    goal = k = whole ? fitted() : goal
    settle()
    draw()
  }
  new ResizeObserver(fit).observe(canvas)

  /** The line passes down the window and leaves the picture behind it, or up it and takes the picture away. */
  function pass(up, done) {
    stopPass?.()
    stopPass = sweep(line, 560, up, (u, s, y) => {
      sheet.style.clipPath = u === 1 && !up ? '' : `inset(0 0 ${100 - y * 100}%)`
      if (u === 1) done?.()
    })
  }
  function open(from, hand) {
    if (dialog.open) return
    look = from
    view = from.view
    mode = from.mode
    byHand = hand
    leaving = peek = false
    push = [0, 0]
    W = 0
    x = view.w / 2
    y = view.h / 2
    sheet.style.clipPath = 'inset(0 0 100%)'
    dialog.showModal()
    fit()
    Sound.sweep()
    pass(false)
  }
  function close() {
    if (!dialog.open || leaving) return
    leaving = true
    letGo()
    look.show(mode)
    Sound.sweep()
    pass(true, () => dialog.close())
  }
  function choose(to) {
    if (to !== mode) Sound.tick(.9)
    mode = to
    wake()
  }
  const hold = on => { if (peek !== on) { peek = on; Sound.tick(on ? 1.1 : .9, .6); wake() } }
  const letGo = () => { hold(false); fingers.clear(); canvas.classList.remove('held') }

  dialog.addEventListener('cancel', e => { e.preventDefault(); close() })
  dialog.addEventListener('close', () => {
    stopPass?.()
    if (!leaving) look.show(mode)
    // Left on the stage, the focus would keep the arrow keys from turning the page.
    if (byHand) document.activeElement?.blur()
    look = view = null
  })
  dialog.addEventListener('contextmenu', e => e.preventDefault())
  addEventListener('blur', letGo)

  // A click on the bar leaves the focus where it is, so the space bar goes on showing the original.
  bar.addEventListener('mousedown', e => e.preventDefault())
  tabs.forEach((b, i) => { b.onclick = e => { if (i || !e.detail) choose(VIEWS[i]) } })
  // A quick press on Original goes there, and a long one comes back when it's let go.
  tabs[0].addEventListener('pointerdown', e => { if (e.button) return; tabs[0].setPointerCapture(e.pointerId); since = performance.now(); hold(true) })
  tabs[0].addEventListener('pointerup', () => {
    if (!peek) return
    if (performance.now() - since < HOLD) mode = 'original'
    hold(false)
  })
  tabs[0].addEventListener('pointercancel', () => hold(false))
  zoom.onclick = () => swap()
  shut.onclick = close

  const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio] }
  /** The middle of the fingers, and how far apart they are. */
  function grasp() {
    const [a, b = a] = [...fingers.values()]
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) || 1]
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button || fingers.size > 1) return
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('held')
    fingers.set(e.pointerId, spot(e))
    goal = k
    push = [0, 0]
    // Only a press that stays in one place, with one finger, is half of a double click.
    tap = {at:spot(e), when:e.timeStamp, before:tap?.still ? tap : null, still:fingers.size === 1}
  })
  canvas.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return
    const [px, py, was] = grasp(), at = spot(e), slack = 6 * devicePixelRatio
    if (Math.hypot(at[0] - tap.at[0], at[1] - tap.at[1]) > slack) tap.still = false
    fingers.set(e.pointerId, at)
    const [qx, qy, now] = grasp(), u = x + (px - W / 2) / k, v = y + (py - H / 2) / k
    goal = k = clamp(k * now / was, least(), Math.max(MOST, fitted()))
    x = u - (qx - W / 2) / k
    y = v - (qy - H / 2) / k
    settle()
    wake()
  })
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return
    if (!fingers.size) canvas.classList.remove('held')
    if (e.type === 'pointercancel') tap.still = false
    const {at, when, before, still} = tap
    if (!still || !before || when - before.when > 400 || Math.hypot(at[0] - before.at[0], at[1] - before.at[1]) > 30 * devicePixelRatio) return
    tap.still = false
    swap(...at)
  }
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointercancel', lift)
  dialog.addEventListener('wheel', e => {
    e.preventDefault()
    // A pinch on a touchpad comes as a wheel with Ctrl held, in much smaller steps.
    const far = clamp(e.deltaY * (e.deltaMode ? 40 : 1) * (e.ctrlKey ? 6 : 1), -240, 240)
    if (far) step(Math.exp(-far * .0018), ...spot(e))
  }, {passive:false})

  dialog.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const pan = {ArrowRight:[1, 0], ArrowLeft:[-1, 0], ArrowDown:[0, 1], ArrowUp:[0, -1]}[e.key], to = VIEWS[e.key - 1]
    if (pan) push = push.map((left, i) => left + pan[i] * Math.min(W, H) * .16)
    else if (to) choose(to)
    else if (e.key === '+' || e.key === '=') step(1.4)
    else if (e.key === '-' || e.key === '_') step(1 / 1.4)
    else if (e.key === ' ') {
      if (e.target.closest('button')) return
      if (!e.repeat) hold(true)
    } else if (!/^(Page|Home|End)/.test(e.key)) return
    // The page underneath would scroll.
    e.preventDefault()
    wake()
  })
  dialog.addEventListener('keyup', e => { if (e.key === ' ') hold(false) })
  return {open, close, get look() { return look }}
})()
