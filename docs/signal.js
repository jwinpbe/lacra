// We interrupt this film.
const Signal = (() => {
  // Seconds. A silence, the tear, dead air, the card, and then nobody says anything for too long.
  const TEAR = .4, DEAD = 1.3, CARD = 1.7, HUSH = 3.7, TURN = 3.95, FACE = 5.3, BLINK = 7.05, GO = 7.9, OVER = 8.3
  const reel = Object.assign(new Image(), {src:'reel.webp'})
  // How far each strip of the picture slips when it lets go. The same every time.
  const slips = Array.from({length:30}, (_, i) => Math.sin(i * 12.9898 + 4) * 43758.5 % 1)
  let dialog, card, words, snow, button, night, id = 0, since = 0, stop = null, awake = false

  function build() {
    dialog = document.createElement('dialog')
    dialog.id = 'signal'
    dialog.setAttribute('aria-label', 'You saw it too')
    dialog.innerHTML = '<div class="card"><p>You saw<br>it too</p><canvas aria-hidden="true"></canvas></div><canvas class="snow" aria-hidden="true"></canvas><button>Skip</button>'
    document.body.append(dialog)
    card = dialog.querySelector('.card')
    words = card.querySelector('p')
    snow = dialog.querySelector('.snow')
    button = dialog.querySelector('button')
    dialog.showModal()
    night = moths(card.querySelector('canvas'))
    night.ready.then(() => { awake = true })
    dialog.addEventListener('cancel', e => { e.preventDefault(); stop?.() })
    // The click that stopped the film may have a second one right behind it.
    dialog.addEventListener('click', () => { if (performance.now() - since > 600) stop?.() })
    // It closes before the page hears the wheel or the key, so the page turns as it always does.
    dialog.addEventListener('wheel', () => stop?.(), {passive:true})
    dialog.addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End)/.test(e.key)) stop?.() })
  }

  /** The window as it stands, drawn again, so that it can be torn. */
  function copy(film, video) {
    const page = document.createElement('canvas'), c = page.getContext('2d'), k = fitCanvas(page, innerWidth, innerHeight, 2, c)
    c.fillStyle = TONE.ink
    c.fillRect(0, 0, innerWidth, innerHeight)
    const v = video.getBoundingClientRect()
    c.drawImage(video, v.left, v.top, v.width, v.height)
    const stop = $('stop').getBoundingClientRect()
    const disc = y => { c.beginPath(); c.arc(stop.left + stop.width / 2, stop.top + stop.height / 2 + y, stop.width / 2, 0, 6.2832); c.fill() }
    c.fillStyle = '#4c070c'; disc(10)
    c.fillStyle = TONE.blood; disc(0)
    const text = document.createTreeWalker(film.querySelector('.catch'), NodeFilter.SHOW_TEXT), range = document.createRange()
    for (let node; node = text.nextNode();) {
      const style = getComputedStyle(node.parentNode)
      if (!node.parentNode.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) continue
      c.font = `${style.fontSize} ${style.fontFamily}`
      c.fillStyle = style.color
      const {fontBoundingBoxAscent:up, fontBoundingBoxDescent:down} = c.measureText('A')
      for (const {0:word, index} of node.data.matchAll(/\S+/g)) {
        range.setStart(node, index); range.setEnd(node, index + word.length)
        const r = range.getBoundingClientRect()
        c.fillText(style.textTransform === 'uppercase' ? word.toUpperCase() : word, r.left, r.top + (r.height + up - down) / 2)
      }
    }
    for (const cell of $('strip').children) {
      const r = cell.getBoundingClientRect(), k = Math.max(r.width / 82, r.height / 160), w = r.width / k, h = r.height / k
      c.globalAlpha = getComputedStyle(cell.firstChild).opacity
      if (reel.complete) c.drawImage(reel, cell.shown * 82 + 41 - w / 2, 80 - h / 2, w, h, r.left, r.top, r.width, r.height)
    }
    // The rule over the strip, the gate on it and the sound button.
    const rule = $('strip').getBoundingClientRect(), gate = $('head').getBoundingClientRect(), side = $('head').clientLeft
    c.globalAlpha = 1
    c.fillStyle = c.strokeStyle = TONE.paper
    c.fillRect(rule.left, rule.top, rule.width, 3)
    c.lineWidth = side
    c.strokeRect(gate.left + side / 2, gate.top + side / 2, gate.width - side, gate.height - side)
    const sound = $('sound').getBoundingClientRect(), icon = $('sound').querySelector('svg').getBoundingClientRect()
    c.lineWidth = 2
    c.beginPath(); c.arc(sound.left + sound.width / 2, sound.top + sound.height / 2, sound.width / 2 - 1, 0, 6.2832)
    c.fillStyle = TONE.ink; c.fill(); c.stroke()
    c.save()
    c.translate(icon.left, icon.top)
    c.scale(icon.width / 24, icon.height / 24)
    c.fillStyle = TONE.paper
    for (const part of $('sound').querySelectorAll('path')) {
      if (!part.checkVisibility()) continue
      const shape = new Path2D(part.getAttribute('d'))
      if (part.hasAttribute('fill')) c.fill(shape)
      c.stroke(shape)
    }
    c.restore()
    return {page, k, v}
  }

  /** Frame 58 is torn across the top and its lower half runs down in streaks. Now the window is too. */
  function tear({page, k, v}, u) {
    const c = snow.getContext('2d'), w = page.width, h = page.height, spill = ease(u, 0, .4), climb = ease(u, .4, .95)
    const row = clamp(Math.round((v.top + v.height * .53) * k), 1, h - 1), left = Math.max(0, v.left * k) * (1 - spill), right = v.right * k + (w - v.right * k) * spill
    c.drawImage(page, 0, 0)
    // Strips slip sideways, further the nearer they are to the tear.
    const heart = v.top * k + v.height * k * .29, pull = ease(u, .05, .8)
    for (let i = 0, y = 0; y < row; i++) {
      const tall = h * (.012 + .03 * Math.abs(slips[(i * 7 + 3) % 30])), near = Math.exp(-(((y + tall / 2 - heart) / h * (7 - 5 * pull)) ** 2))
      const dx = Math.round(slips[i % 30] * near * pull * w * .5)
      for (const x of [dx, dx - Math.sign(dx) * w]) c.drawImage(page, 0, y, w, tall, x, y, w, tall)
      y += tall
    }
    // The torn rows themselves, pulled out across the whole width.
    const band = v.height * k * .1 * (1 + climb), wide = Math.max(1, right - left)
    c.drawImage(page, Math.max(0, v.left * k), v.top * k + v.height * k * .245, Math.min(w, v.width * k), v.height * k * .1, left, heart - band / 2, wide, band)
    // The streaks reach the window's edges, then climb until there's nothing else.
    const top = row * (1 - climb), from = (v.left + v.width * .2) * k, across = v.width * .56 * k, foot = v.bottom * k + (h - v.bottom * k) * spill
    c.fillStyle = TONE.ink
    c.fillRect(left, top, wide, foot - top)
    c.drawImage(page, from, row, across, 1, from * (1 - spill * climb), top, across + (wide - across) * climb, foot - top)
  }

  /** The moth on the card: a printed emblem that turns out to be somebody. */
  function sit(t) {
    const wake = ease(t, TURN, FACE), shut = t < BLINK ? 0 : t < BLINK + .1 ? (t - BLINK) / .1 : t < BLINK + .24 ? 1 : 1 - (t - BLINK - .24) / .16
    const away = 1 - wake, near = ease(t, TURN, BLINK - .6), size = night.w / 1032 * (.5 + .3 * near)
    const yaw = -.92 * away
    night.begin()
    night.moth({
      x:night.w / 2, y:night.h * (.34 + .155 * near), size, yaw, rest:.08,
      grey:away, open:ease(t, TURN, TURN + .7) * (1 - clamp(shut, 0, 1)), look:[13 * (1 - ease(t, TURN + .5, FACE + .25)), 3 * away], shot:.15 + .85 * ease(t, FACE, BLINK)
    })
  }

  return {
    /** Takes the window for eight seconds. `back` puts the page in order underneath before it's seen again. Returns a way to end it early. */
    take(film, video, back) {
      dialog ? dialog.showModal() : build()
      let t0 = since = performance.now(), drawn = t0
      const top = film.getBoundingClientRect().top
      let torn = null, returned = false
      card.style.visibility = words.style.visibility = 'hidden'
      dialog.style.background = dialog.style.clipPath = card.style.transform = ''
      snow.width = snow.height = button.style.opacity = 0
      const home = () => { if (!returned) { returned = true; back() } }
      const cues = [
        [TEAR, () => {
          if (calm) return
          torn = copy(film, video)
          snow.width = torn.page.width; snow.height = torn.page.height
          Sound.sweep()
        }],
        [calm ? TEAR : DEAD, () => { torn = null; snow.width = 0; dialog.style.background = '#000'; button.style.opacity = 1 }],
        [CARD, () => { card.style.visibility = words.style.visibility = 'visible'; Sound.thunk(.5, 0, 1, true) }],
        [HUSH, () => { words.style.visibility = 'hidden'; Sound.tick(.6) }],
        [BLINK, () => Sound.tick(.5)],
        [BLINK + .24, () => Sound.tick(.7)],
        [GO, () => { home(); Sound.boom() }]
      ]
      const moved = () => { if (Math.abs(film.getBoundingClientRect().top - top) > innerHeight * .15) stop() }
      stop = () => {
        stop = null
        cancelAnimationFrame(id)
        removeEventListener('scroll', moved)
        dialog.close()
        home()
      }
      const end = stop
      const step = now => {
        // In another tab it waits, or every sound it missed would play at once.
        if (now - drawn > 250) t0 += now - drawn
        drawn = now
        const t = (now - t0) / 1000
        while (cues.length && t >= cues[0][0]) cues.shift()[1]()
        if (t >= (calm ? GO : OVER)) return end()
        if (torn) tear(torn, (t - TEAR) / (DEAD - TEAR - .08))
        if (t >= CARD && awake) sit(t)
        // Letting go, it slides off in strips.
        if (t > GO) {
          const u = ease(t, GO, OVER), n = slips.length, edge = slips.flatMap((s, i) => {
            const x = clamp(u * 1.7 - .35 + s * .35, 0, 1) * 100
            return [`${x}% ${i / n * 100}%`, `${x}% ${(i + 1) / n * 100}%`]
          })
          dialog.style.clipPath = `polygon(${edge},100% 100%,100% 0)`
          card.style.transform = `translateX(${u * 12}%)`
        }
        id = requestAnimationFrame(step)
      }
      addEventListener('scroll', moved, {passive:true})
      id = requestAnimationFrame(step)
      return () => { if (stop === end) end() }
    }
  }
})()
