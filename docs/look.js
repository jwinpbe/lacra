// A picture on a stage. The reading line brings in the copy, or the damage done to it, and a magnifier sets the copy beside the
// original. The magnifier is an eye: it gets used to the dark, and the more damage it's over, the more bloodshot it gets. The
// button under it opens the picture in the Reader.
const {Look, VIEWS, squares, softness, light, burnt, digits, worst} = (() => {
  const VEINS = Veins.grow(5, 44, .74), GLASS = .84
  const SPECKLE = Array.from({length:1100}, () => [Math.random() * 6.283, GLASS + .03 + (.97 - GLASS) * Math.random() ** .55, .4 + Math.random()])

  /** Averages value(r, g, b), from 0 to 255, over 28 by 20 squares of some RGBA. */
  function squares(pixels, w, h, value) {
    const sum = new Float64Array(560), n = new Uint32Array(560), step = Math.max(1, Math.floor(Math.sqrt(w * h / 4e5)))
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const at = Math.floor(y * 20 / h) * 28 + Math.floor(x * 28 / w), p = (y * w + x) * 4
      sum[at] += value(pixels[p], pixels[p + 1], pixels[p + 2])
      n[at]++
    }
    return sum.map((s, i) => n[i] ? s / n[i] / 255 : 0)
  }
  /** From 0 for a picture whose detail is as fine as its pixels, to 1 for one that changes slowly, like a cloud. */
  function softness(pixels, w, h) {
    const FAR = 6, step = Math.max(1, Math.floor(Math.sqrt(w * h / 2e5))), grey = p => light(pixels[p], pixels[p + 1], pixels[p + 2])
    let near = 0, far = 0
    for (let y = 0; y < h; y += step) for (let x = 0; x < w - FAR; x += step) {
      const p = (y * w + x) * 4, here = grey(p)
      near += Math.abs(grey(p + 4) - here)
      far += Math.abs(grey(p + FAR * 4) - here)
    }
    return far ? clamp((.62 - near / far) / .3, 0, 1) : 1
  }
  const light = (r, g, b) => r * .3 + g * .59 + b * .11
  /** How far up the black, red, orange and white scale a pixel of a heat picture is. Grey is the picture underneath. */
  const burnt = (r, g, b) => Math.min(255, Math.max(0, r - b) + Math.max(0, b - 115) * 1.8)
  const digits = s => Float64Array.from(s, d => parseInt(d, 36) / 35)
  function sample(grid, x, y) {
    const u = clamp(x * 28 - .5, 0, 26.999), v = clamp(y * 20 - .5, 0, 18.999), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = j * 28 + i
    return (grid[at] * (1 - a) + grid[at + 1] * a) * (1 - b) + (grid[at + 28] * (1 - a) + grid[at + 29] * a) * b
  }
  /** The three worst places, well apart and not right at an edge. */
  function worst(grid) {
    const found = []
    for (const at of [...grid.keys()].sort((a, b) => grid[b] - grid[a])) {
      const x = (at % 28 + .5) / 28, y = (Math.floor(at / 28) + .5) / 20
      if (x > .17 && x < .83 && y > .2 && y < .8 && found.every(f => Math.hypot(f[0] - x, f[1] - y) > .3)) found.push([x, y])
      if (found.length === 3) return found
    }
  }
  /** Where along a side, from 0 to 1, the middle of something goes so that none of it hangs over the edge. It takes up `half` of the side
   *  either way. Around the middle it goes where it's told, and it slows down smoothly on the way out. */
  function within(u, half) {
    const room = .5 - half, out = u * 2 - 1
    return room <= 0 ? .5 : .5 + Math.sign(out) * room * (1 - (1 - Math.abs(out)) ** (.5 / room))
  }

  class Look {
    static all = []
    static away = false
    /** Puts the magnifier away on every stage, or brings it back. */
    static lay(away) {
      Look.away = away
      for (const look of Look.all) look.label()
    }
    /** Shows views, which are {w, h, copy, damage, original, name, light, heat, calm}: two elements to stack on the stage, the picture to set the copy beside, and two grids. */
    constructor(stage) {
      stage.insertAdjacentHTML('beforeend', `<i class="reader"></i>
  <div class="lens" aria-hidden="true"><canvas></canvas><canvas></canvas><p><span>Original</span><span>Copy</span></p></div>
  <div class="switch"><button aria-pressed="false">Original</button><button aria-pressed="true">Copy</button><button aria-pressed="false">Damage</button><button class="loupe" aria-label="Magnifier"><svg viewBox="0 0 20 20"><path d="M8 2.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zV13.5M12 12l5.5 5.5"/></svg><span>Magnifier</span></button><button class="more" aria-label="Full window"><svg viewBox="0 0 20 20"><path d="M12 2.5h5.5V8M8 17.5H2.5V12M17.5 2.5L11.5 8.5M2.5 17.5L8.5 11.5"/></svg><span>Full window</span></button></div>`)
      this.stage = stage
      this.layers = stage.querySelector('.layers')
      this.line = stage.querySelector('.reader')
      this.lens = stage.querySelector('.lens')
      this.glass = this.lens.children[0]
      this.rim = this.lens.children[1]
      this.tag = this.lens.querySelector('span + span')
      this.loupe = stage.querySelector('.loupe')
      this.tabs = [...stage.querySelectorAll('.switch button')].slice(0, 3)
      // x and y are what the magnifier looks at. `hand` is where someone wants it, and `grip` the seconds until they let go.
      Object.assign(this, {mode:'copy', view:null, seen:null, x:.29, y:.375, middle:.375, hand:[.29, .375], grip:0, gap:[0, 0], rush:[0, 0], finger:null, lift:0, moved:true, gain:1, shot:0, inked:-1, clock:2.4, stop:0, taken:false, turned:false})
      this.tabs.forEach((b, i) => b.onclick = () => { this.taken = this.turned = true; this.turn(VIEWS[i]) })
      this.loupe.onclick = () => { this.taken = this.turned = true; Sound.tick(Look.away ? 1.1 : .8); Look.lay(!Look.away) }
      stage.querySelector('.more').onclick = e => this.open(e.detail > 0)
      const steer = e => {
        if (!e.isPrimary) return
        const r = this.layers.getBoundingClientRect()
        // A finger covers what it points at, so the magnifier stays a while after it's lifted.
        this.take(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1), e.pointerType === 'mouse' ? Infinity : 5)
        if (e.type !== 'pointermove') this.moved = true
        if (e.pointerType !== 'mouse') this.finger = [r.top, e.clientY - r.top]
      }
      // A thumb moves the magnifier at once, with touch-action:none keeping the page still. Only a quick straight vertical flick turns the page.
      let flick = null
      this.layers.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') steer(e) })
      this.layers.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return steer(e)
        if (!e.isPrimary) { flick = null; return }
        if (Look.away || !this.seen) return
        // It keeps the glass even when it slides off the picture.
        this.layers.setPointerCapture(e.pointerId)
        flick = {
          id:e.pointerId, x0:e.clientX, y0:e.clientY, t0:e.timeStamp, moved:e.timeStamp, dir:0, peak:e.clientY, mono:true,
          pts:[[e.clientY, e.timeStamp]], was:{hand:[...this.hand], grip:this.grip, taken:this.taken}
        }
        steer(e)
      })
      this.layers.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse') return steer(e)
        if (!e.isPrimary || !this.finger) return
        steer(e)
        if (!flick || e.pointerId !== flick.id) return
        const y = e.clientY, t = e.timeStamp, last = flick.pts.at(-1)
        if (Math.abs(y - last[0]) >= 1) flick.moved = t
        flick.pts.push([y, t])
        if (!flick.dir && Math.abs(y - flick.y0) > 10) flick.dir = Math.sign(y - flick.y0)
        if (flick.dir) {
          if ((y - flick.peak) * flick.dir > 0) flick.peak = y
          else if ((y - flick.peak) * flick.dir < -12) flick.mono = false
        }
      })
      this.layers.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.grip = .4 })
      for (const type of ['pointerup', 'pointercancel']) this.layers.addEventListener(type, e => {
        if (!e.isPrimary) return
        const f = flick
        flick = this.finger = null
        if (type !== 'pointerup' || !f || e.pointerId !== f.id || !f.mono) return
        const dx = e.clientX - f.x0, dy = e.clientY - f.y0, dt = e.timeStamp - f.t0, r = this.layers.getBoundingClientRect()
        if (dt < 15 || e.timeStamp - f.moved > 75 || Math.abs(dy) < Math.max(150, r.height * .55) || Math.abs(dy) < Math.abs(dx) * 2.5) return
        const last = f.pts.at(-1), ref = f.pts.find(([, t]) => last[1] - t <= 110) ?? f.pts[0]
        const vy = (last[0] - ref[0]) / Math.max(15, last[1] - ref[1])
        const off = e.clientY < r.top - 24 || e.clientY > r.bottom + 24
        const quick = dt <= 360 && Math.abs(vy) >= .75
        const clear = off && Math.abs(dy) >= Math.abs(dx) * 3 && Math.abs(vy) >= .45
        if ((quick || clear) && Math.sign(vy) === Math.sign(dy) && Pages.step(-Math.sign(dy), this.stage)) {
          Object.assign(this, f.was)
          this.moved = true
        }
      })
      // Unless the picture answers to clicks, a browser gives a finger near its bottom edge to the buttons under it.
      this.layers.addEventListener('click', () => {})
      // Holding a finger on it moves the magnifier, and shouldn't bring up the browser's menu for images.
      this.layers.addEventListener('contextmenu', e => { if (e.pointerType === 'touch') e.preventDefault() })
      stage.addEventListener('blur', () => { this.grip = Math.min(this.grip, .4) })
      stage.addEventListener('keydown', e => {
        const d = {ArrowRight:[.03, 0], ArrowLeft:[-.03, 0], ArrowUp:[0, -.04], ArrowDown:[0, .04]}[e.key]
        if (e.target !== stage) return
        if (e.key === 'Enter') this.open(false)
        if (!d) return
        e.preventDefault()
        const [x, y] = this.grip > 0 ? this.hand : [this.x, this.y]
        this.take(clamp(x + d[0], 0, 1), clamp(y + d[1], 0, 1))
        this.moved = true
      })
      Look.all.push(this)
      this.label()
    }
    /** Says what's on the stage. Without the magnifier there's nothing for the arrow keys to move, so they go back to turning pages. */
    label() {
      const {stage} = this, {away} = Look
      stage.classList.toggle('away', away)
      stage.tabIndex = away ? -1 : 0
      stage.setAttribute('role', away ? 'figure' : 'group')
      stage.setAttribute('aria-label', away ? 'Picture' : 'Magnifier over the picture: original on the left, copy on the right. Arrow keys move it; Enter opens full window.')
      this.loupe.setAttribute('aria-pressed', !away)
    }
    open(byHand) {
      if (!this.view) return
      this.taken = this.turned = true
      Reader.open(this, byHand)
    }
    /** Shows one of VIEWS straight away. */
    show(mode) {
      if (mode === this.mode || !this.view) return
      this.face(mode)
      this.wipe(this.layer, {time:0})
    }
    get layer() { return this.mode === 'original' ? this.view.sheet ?? this.view.original : this.view[this.mode] }
    /** Forgets the view and shuts the magnifier. */
    blind() {
      if (Reader.look === this) Reader.close()
      this.view = this.seen = null
      this.stage.classList.add('blind')
      if (this.grip <= 0) this.hand = [this.x, this.y]
      this.moved = true
    }
    take(x, y, grip = Infinity) { this.taken = true; this.hand = [x, y]; this.grip = grip }
    /** Brings a view in, whichever way the last one was being looked at. */
    put(view, {mode = this.mode, ...how} = {}) {
      this.view = view
      // The original is the same in every view, so whoever picks a copy there gets to see it.
      if (mode === 'original') mode = 'copy'
      if (mode !== this.mode) this.face(mode)
      // The damage comes soon after the first pick, and not right on top of it.
      if (!this.turned && this.seen && this.mode === 'copy') { this.stop = view.calm.length - 1; this.clock = LEG - 1.9 }
      this.wipe(this.layer, how)
    }
    turn(mode, how = {}) {
      if (mode === this.mode || !this.view) return
      const up = VIEWS.indexOf(mode) < VIEWS.indexOf(this.mode)
      this.face(mode)
      Sound.sweep()
      this.wipe(this.layer, {up, ...how})
    }
    face(mode) {
      this.mode = mode
      this.clock = this.stop = 0
      this.moved = true
      this.tabs.forEach((b, i) => b.setAttribute('aria-pressed', VIEWS[i] === mode))
    }
    /** The line passes down the stage, or up it, and leaves `el` behind it. */
    wipe(el, {up = false, time = 620, step = () => {}} = {}) {
      this.stopWipe?.()
      // A score that was still counting goes straight to where it was going.
      this.counting?.(1)
      this.counting = step
      const top = this.layers.lastElementChild
      for (const old of [...this.layers.children]) if (old !== top) old.remove()
      if (top) top.style.clipPath = ''
      if (el !== top) this.layers.append(el)
      const view = this.view
      this.stopWipe = sweep(this.line, el === top ? 0 : time, up, (u, s, y) => {
        el.style.clipPath = u === 1 ? '' : up ? `inset(${y * 100}% 0 0)` : `inset(0 0 ${100 - y * 100}%)`
        // The magnifier changes over as the line passes it.
        if (view && this.seen !== view && (u === 1 || (up ? y < this.middle : y > this.middle))) {
          this.moved ||= !this.seen
          this.seen = view
          this.stage.classList.remove('blind')
          this.tag.textContent = view.name
        }
        step(s)
        if (u === 1) { this.counting = null; if (el !== top) top?.remove() }
      })
    }
    /** When nobody has it, it goes from place to place by itself. It turns to the damage and back too, until someone has both held it and seen the damage. */
    tour(dt) {
      if (calm || !this.seen || (this.clock += dt) < LEG) return
      this.clock = 0
      this.moved = true
      if (++this.stop < this.stops.length) return
      this.stop = 0
      if (this.taken && this.turned) return
      this.turned = true
      this.turn(this.mode === 'copy' ? 'damage' : 'copy', {time:1300})
    }
    get stops() { return this.mode === 'damage' ? this.view.worst : this.view.calm }
    /** Keeps up exactly with whoever has it. When it's sent somewhere else, the gap closes on a spring, so it never jumps. */
    follow(dt, t) {
      if (this.grip > 0 && (this.grip -= dt) <= 0) {
        this.clock = 0
        this.moved = true
      }
      const held = this.grip > 0 || calm || !this.seen, [x, y] = held ? this.hand : this.stops[this.stop % this.stops.length]
      const goal = held ? [x, y] : [x + .012 * Math.sin(t * 1.3), y + .012 * Math.cos(t * 1.7)]
      if (this.moved) this.gap = calm ? [0, 0] : [this.x - goal[0], this.y - goal[1]]
      this.moved = false
      const pull = held ? 15 : 3, fade = Math.exp(-pull * dt)
      for (const i of [0, 1]) {
        const change = (this.rush[i] + pull * this.gap[i]) * dt
        this.gap[i] = (this.gap[i] + change) * fade
        this.rush[i] = (this.rush[i] - pull * change) * fade
      }
      this.x = clamp(goal[0] + this.gap[0], 0, 1)
      this.y = clamp(goal[1] + this.gap[1], 0, 1)
    }
    frame(dt, t) {
      if (Look.away || Reader.look) return
      this.tour(dt)
      this.follow(dt, t)
      const {glass, rim, seen} = this
      const w = this.stage.clientWidth, h = this.stage.clientHeight, d = this.lens.clientWidth
      this.middle = within(this.y, (d / 2 + INSET) / h)
      // It rises clear of a finger, as far as there's window over it. `finger` is where the stage began in the window when it was touched,
      // and how far down the stage the finger is.
      const [top, down] = this.finger ?? [], over = this.finger ? Math.max(0, Math.min(this.middle * h - down + d * .72, top + this.middle * h - d / 2)) : 0
      this.lift = calm ? over : approach(this.lift, over, dt, 16)
      this.lens.style.translate = `${within(this.x, (d / 2 + INSET) / w) * w}px ${this.middle * h - this.lift}px`
      if (!seen || !d) return
      const dpr = Math.min(2, devicePixelRatio), size = Math.round(d * dpr)
      // A new canvas is 300 by 150, and 300 can be the right width.
      if (glass.height !== size) {
        glass.width = glass.height = rim.width = rim.height = size
        this.inked = -1
      }
      // Screen pixels to one of the picture's. Fine detail shows its single pixels, and a big or a soft picture some of what's around them.
      const c = glass.getContext('2d'), half = size / 2, k = Math.max(1, d / Math.max(105, Math.max(seen.w, seen.h) / 11) / (1 + 1.3 * (seen.soft ?? 0)), w / seen.w * 2) * dpr
      const r = half / k, x = within(this.x, r / seen.w), y = within(this.y, r / seen.h), X = x * seen.w, Y = y * seen.h
      // Eyes take a while to open up in the dark, and no time to close again.
      const wide = clamp(3.4 - sample(seen.light, x, y) * 11, 1, 2.8), hurt = seen.name === 'Original' ? 0 : clamp(.1 + sample(seen.heat, x, y) * 1.7, 0, 1)
      this.gain = approach(this.gain, wide, dt, wide > this.gain ? 2.2 : 9)
      this.shot = approach(this.shot, hurt, dt, 3)
      if (Math.abs(this.shot - this.inked) > .012) this.ink(size)

      c.fillStyle = TONE.ink
      c.fillRect(0, 0, size, size)
      c.imageSmoothingEnabled = k < 2
      for (let more = this.gain; more > .01; more--) {
        c.globalAlpha = Math.min(1, more)
        c.drawImage(seen.original, X - r, Y - r, r, r * 2, 0, 0, half, size)
        c.drawImage(seen.glass, X, Y - r, r, r * 2, half, 0, half, size)
        c.globalCompositeOperation = 'lighter'
      }
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 1
      c.fillStyle = TONE.paper
      c.fillRect(half - 3.5 * dpr, 0, 7 * dpr, size)
      c.fillStyle = TONE.ink
      c.fillRect(half - 2 * dpr, 0, 4 * dpr, size)
    }
    /** The white of the eye round the glass, as bloodshot as this.shot. */
    ink(size) {
      const c = this.rim.getContext('2d'), R = size / 2, ring = (at, wide, colour) => {
        c.beginPath(); c.arc(R, R, at * R, 0, 6.2832); c.lineWidth = wide * R; c.strokeStyle = colour; c.stroke()
      }
      this.inked = this.shot
      c.clearRect(0, 0, size, size)
      ring((GLASS + .975) / 2, .975 - GLASS, '#e0d6c3')
      c.fillStyle = TONE.ink
      for (const [a, r, s] of SPECKLE) c.fillRect(R + Math.cos(a) * r * R, R + Math.sin(a) * r * R, s * R * .011, s * R * .011)
      c.lineCap = 'round'
      c.strokeStyle = TONE.red
      if (this.shot > .01) Veins.draw(c, VEINS, R, R, R * .97, .1 + this.shot * .95, R * .027)
      ring(.985, .03, TONE.ink)
      ring(GLASS, .022, TONE.ink)
    }
  }
  const VIEWS = ['original', 'copy', 'damage']
  /** Seconds the magnifier spends in each place. */
  const LEG = 4.4
  /** Pixels between the magnifier and the edge of the picture. */
  const INSET = 6
  return {Look, VIEWS, squares, softness, light, burnt, digits, worst}
})()
