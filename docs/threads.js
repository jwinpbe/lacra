// Eight threads work through the film: the recorded RUN, slowed down. A thread takes the next frame off the strip, reads it from
// the top, leaves its score on the print and goes back for another. A phone turns the lanes into columns, with time running down.
// A click on a print brings that frame up big, and the line goes down it and leaves the damage.
const Threads = (() => {
  const WHOSE = RUN[BAD][0], END = Math.max(...RUN.map(r => r[2])), RATE = END / 7, TAKE = .32, LEAD = .3 * RATE
  const all = RUN.map(([who, from, to], i) => ({i, who, from, to}))
  const jobs = Array.from({length:8}, (_, who) => all.filter(j => j.who === who))
  const narrow = matchMedia('(max-width: 600px)')
  const GROW = .45, SHUT = .28, LAP = 11
  // The code offers another run a couple of heartbeats after the last frame is in.
  const OFFER = END + 1.6 * RATE, DONE = END + 2.6 * RATE
  const {ink:INK, red:RED} = TONE, paper = a => `rgba(220,209,189,${a})`
  const canvas = $('lanes'), pen = canvas.getContext('2d'), sheet = new Image(), card = $('card'), rerun = $('rerun')
  const steps = [$('take'), $('compare'), $('record')]
  let print, W = 0, H = 0, tall = narrow.matches, T = calm ? DONE : -LEAD
  // `rest` is how many seconds the wall has been finished, and `flow` is where the red pour comes down.
  let hover = null, open = null, near = 0, rest = 0, busy = false, flow = 0, beat = -1, cue = null

  // Lane positions: `along` is the time axis, `across` picks the lane.
  const lead = () => tall ? 48 : Math.max(44, W * .023), edge = () => tall ? 6 : Math.max(20, W * .05)
  // Every lane has its thread's name in front of it.
  const label = () => Math.max(13, W * .0091), start = () => tall ? lead() : edge() + label() * 6.4
  const pitch = () => tall ? (W - edge() * 2) / 8 : (H - lead()) / 8
  const along = ms => start() + ms / END * (tall ? H - lead() - 14 : W - edge() - start())
  const across = who => tall ? edge() + pitch() * (who + .5) : lead() + pitch() * (who + .5)
  function box({who, from, to}) {
    const a = along(from) + 1.5, long = along(to) - 1.5 - a, thick = pitch() - (tall ? 4 : 8), c = across(who) - thick / 2
    return tall ? [c, a, thick, long] : [a, c, long, thick]
  }
  const landed = job => mix(job.from, job.to, TAKE)
  const readOf = job => clamp((T - landed(job)) / (job.to - landed(job)), 0, 1)
  const span = i => i === BAD ? 2.1 : 1
  const border = (x, y, w, h, a, lw = 1) => { pen.strokeStyle = paper(a); pen.lineWidth = lw; pen.strokeRect(x + .5, y + .5, w - 1, h - 1) }

  /** The part of a frame's picture that shows the moth, from its top down to `to`, filling x, y, w, h. */
  function picture(from, i, x, y, w, h, to = 1, k = from.width / 3072) {
    const sw = Math.min(241, 189 * w / h), sh = sw * h / w
    pen.drawImage(from, (i % 12 * 256 + 128 - sw / 2) * k, (Math.floor(i / 12) * 192 + 94 - sh / 2) * k, sw * k, sh * to * k, x, y, w, h * to)
  }
  function line(x, y, w, tick, a = 1) {
    pen.fillStyle = paper(a)
    pen.fillRect(x, y - 1, w, 2)
    pen.fillRect(x - 1, y - tick, 2, tick * 2)
    pen.fillRect(x + w - 1, y - tick, 2, tick * 2)
  }
  /** A block of red ink with the score left out of it. The edge is as rough as a hand-pulled print's. */
  function stamp(x, y, w, h, hit) {
    const g = 3 + hit * 7, rough = n => Math.sin(n * 12.9898) * 1.3
    x -= g; y -= g; w += g * 2; h += g * 2
    pen.fillStyle = RED
    pen.beginPath()
    for (let i = 0; i <= 9; i++) pen.lineTo(x + w * i / 9, y + rough(i + 1))
    for (let i = 1; i <= 6; i++) pen.lineTo(x + w + rough(i + 20), y + h * i / 6)
    for (let i = 8; i >= 0; i--) pen.lineTo(x + w * i / 9, y + h + rough(i + 40))
    for (let i = 5; i > 0; i--) pen.lineTo(x + rough(i + 60), y + h * i / 6)
    pen.fill()
    pen.fillStyle = paper(1)
    pen.font = `${Math.min(h * .52, w * .31)}px Ocellus,serif`
    pen.fillText(points(FRAMES[BAD]), x + w / 2, y + h / 2 + 1)
  }

  function frame(job) {
    if (T < job.from) return
    let [x, y, w, h] = box(job)
    const {i, from, to} = job, bad = i === BAD, down = clamp((T - from) / (landed(job) - from), 0, 1), read = readOf(job)
    const pointed = hover === job, age = (T - to) / RATE, mine = job.who === followed()
    // The laps roll over the wall from left to right.
    const u = !calm && rest > 1 && !pointed ? clamp(((rest - 1) % LAP - from / END * 1.7) / 3.6, 0, 1) : 0
    const alive = Math.sin(u * Math.PI) ** .7, shown = (i + Math.floor(smooth(u) * 120)) % 120
    if (down < 1) {
      // On its way down from its place in the film.
      const u = down * down, place = (i + .5) / 120 * W, sw = Math.min(w, W / 40), sh = tall ? h : 64
      x = mix(place - sw / 2, x, smooth(down))
      y = mix(-sh, y, u)
      w = mix(sw, w, u)
      h = mix(sh, h, u)
    }
    pen.fillStyle = INK
    pen.fillRect(x, y, w, h)
    if (read < 1) picture(sheet, i, x, y, w, h)
    if (read > 0) {
      // Below the line it's calm a picture. Above it the colour has gone and it's a print.
      pen.fillStyle = INK
      pen.fillRect(x, y, w, h * read)
      pen.globalAlpha = pointed ? 1 : age > 0 ? .58 + .3 * Math.exp(-age * 1.6) + (mine ? .14 : 0) : .88
      picture(print, shown, x, y, w, h, read)
      if (alive) {
        pen.globalAlpha = alive
        picture(sheet, shown, x, y, w, h)
      }
      pen.globalAlpha = 1
      // The broken frame comes by once in every lap.
      if (u && shown >= BAD && shown < BAD + 5) { pen.fillStyle = `rgba(192,18,28,${.9 - (shown - BAD) * .18})`; pen.fillRect(x, y, w, h) }
      if (bad) { pen.fillStyle = 'rgba(192,18,28,.6)'; pen.fillRect(x, y, w, h * read) }
    }
    if (read === 1 && bad) return stamp(x, y, w, h, calm ? 0 : Math.exp(-age * 9))
    // The code follows one thread, so the frame that thread is on stands out from the other seven.
    border(x, y, w, h, pointed || mine && read < 1 ? 1 : read === 1 ? .16 : .4, mine && read < 1 ? 2 : 1)
    if (down === 1 && read < 1) line(x, y + h * read, w, mine ? 6 : 4, mine ? 1 : .55)
    if (read === 1) {
      const text = points(FRAMES[i]), size = tall ? 10 : Math.max(12, W * .0063), room = text.length * size * .6 + 6
      pen.globalAlpha = 1 - alive
      pen.fillStyle = INK
      pen.fillRect(x + w - room, y + h - size - 5, room, size + 5)
      pen.fillStyle = paper(pointed || mine ? .95 : .55 + .4 * Math.exp(-age * 1.6))
      pen.font = size + 'px Plex,monospace'
      pen.fillText(text, x + w - room / 2 + .5, y + h - size / 2 - 1.5)
      pen.globalAlpha = 1
    }
  }

  // ---- One frame up close ----
  const film = document.createElement('video'), sharp = document.createElement('canvas')
  let have = -1
  // A file for each heat map, because one sheet of them all takes 70 ms to draw the first time.
  const heats = [], heat = i => {
    if (!heats[i]) {
      heats[i] = new Image()
      heats[i].onload = wake
      heats[i].src = `damage/${i}.webp`
    }
    return heats[i]
  }
  // The prints are too small to blow up, so the big picture comes out of the film itself.
  function seek() {
    if (film.seeking || film.readyState < 1 || !open || have === open.i) return
    film.currentTime = (open.i + .5) / FPS
  }
  film.onloadedmetadata = seek
  film.onseeked = () => {
    const i = Math.floor(film.currentTime * FPS)
    if (i !== open?.i) return seek()
    sharp.width = film.videoWidth; sharp.height = film.videoHeight
    sharp.getContext('2d').drawImage(film, 0, 0)
    have = i
    wake()
  }

  const figure = (w, n) => Math.min(w * .13, n * .56)
  /** Where the big picture goes, then the frames before and after it. */
  function places() {
    const m = tall ? 14 : edge(), wide = desktop.matches
    const w = wide ? Math.min(W * .5, (H - 28) * 4 / 3) : Math.min(W - m * 2, (H - 100) / .975), h = w * .75, x = (W - w) / 2
    if (wide) {
      // The number and the score each stand right over the frame beside them, level with the middle of the picture.
      const y = (H - h) / 2, n = Math.min((x - m) * .62, w * .36), low = (H - n * .75 + figure(w, n) * 1.2 + 24) / 2
      return [[x, y, w, h], [m, low, n, n * .75], [W - m - n, low, n, n * .75]]
    }
    const r = canvas.getBoundingClientRect(), n = w * .3, all = h + n * .75 + 84, seen = (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2 - r.top
    const y = clamp(seen - all / 2, 8, H - all - 8) + 70
    return [[x, y, w, h], [x, y + h + 14, n, n * .75], [x + w - n, y + h + 14, n, n * .75]]
  }
  const beside = way => { for (let i = open.i + way; all[i]; i += way) if (all[i].to <= T) return i; return -1 }
  const between = (a, b, u) => a.map((v, i) => mix(v, b[i], u))

  function show(i, from, way = 0) {
    open = {i, from, way, at:places(), age:calm ? 99 : 0, shut:0}
    hover = null
    if (!film.src) { film.muted = true; film.preload = 'auto'; film.src = 'flight.mp4' }
    seek()
    heat(i)
    way ? Sound.tick(.7 + Math.max(0, FRAMES[i]) / 140, .8, way * .5) : Sound.thunk(1.3, 0, .6)
    canvas.setAttribute('aria-label', `Frame ${i}, score ${points(FRAMES[i])}`)
    wake()
  }
  function move(way) {
    const i = beside(way)
    if (i >= 0) show(i, open.at[way < 0 ? 1 : 2], way)
  }
  function shut() {
    if (!open || open.shut) return
    if (calm) { open = null; wake() } else open.shut = .001
  }

  /** The frames before and after the open one. The one just left goes back to its place at the side. */
  function neighbours(spot, before, after, grown, out) {
    for (const side of [-1, 1]) {
      const j = beside(side)
      if (j < 0) continue
      const slot = side < 0 ? before : after, [x, y, w, h] = open.way === -side ? between(spot, slot, grown) : slot
      pen.globalAlpha = (open.way === -side ? 1 : grown) * (1 - out)
      pen.fillStyle = INK
      pen.fillRect(x, y, w, h)
      picture(j === BAD ? sheet : print, j, x, y, w, h)
      if (j === BAD) { pen.fillStyle = 'rgba(192,18,28,.72)'; pen.fillRect(x, y, w, h) }
      border(x, y, w, h, near === side ? 1 : .3)
      pen.fillStyle = near === side ? paper(1) : TONE.dim
      pen.textAlign = side < 0 ? 'left' : 'right'
      pen.textBaseline = 'alphabetic'
      pen.font = `${Math.max(15, W * .0085)}px Plex,monospace`
      pen.fillText(j, side < 0 ? x : x + w, y + h + Math.max(20, W * .0125))
      pen.globalAlpha = 1
    }
  }
  /** The number on the left, the score on the right once the line is through. Frame 58 has its own on the picture. */
  function headings(spot, before, after, grown, out, since) {
    const wide = desktop.matches, big = wide ? figure(spot[2], before[2]) : 46, small = wide ? Math.max(16, big * .22) : 16
    const top = wide ? before[1] - 24 - big * 1.2 : spot[1] - 68, left = before[0], right = after[0] + after[2]
    const put = (text, label, x, align) => {
      pen.textAlign = align
      pen.textBaseline = 'alphabetic'
      pen.fillStyle = paper(1)
      pen.font = `${big}px Ocellus,serif`
      pen.fillText(text, x, top + big * .8)
      pen.fillStyle = TONE.dim
      pen.font = `${small * .9}px Plex,monospace`
      pen.fillText(label, x, top + big * .8 + small * 1.35)
    }
    pen.globalAlpha = (open.way ? 1 : grown) * (1 - out)
    put(String(open.i), 'Frame', left, 'left')
    pen.globalAlpha = clamp(since * 8, 0, 1) * (1 - out)
    if (open.i !== BAD) put(points(FRAMES[open.i]), 'Score', right, 'right')
    pen.globalAlpha = 1
  }
  function close() {
    const {i, at, way} = open, bad = i === BAD, [spot, before, after] = at, dur = span(i)
    const out = smooth(clamp(open.shut / SHUT, 0, 1)), grown = 1 - (1 - clamp(open.age / GROW, 0, 1)) ** 3, here = grown * (1 - out)
    const read = clamp((open.age - GROW) / dur, 0, 1), since = open.age - GROW - dur
    pen.fillStyle = `rgba(14,14,14,${.88 * (way ? 1 - out : here)})`
    pen.fillRect(0, 0, W, H)
    neighbours(spot, before, after, grown, out)

    const [x, y, w, h] = between(out ? box(all[i]) : open.from, spot, out ? 1 - out : grown)
    const jolt = bad && since > 0 ? Math.exp(-since * 7) * Math.sin(since * 60) * 7 : 0
    pen.save()
    pen.translate(0, jolt)
    pen.fillStyle = INK
    pen.fillRect(x, y, w, h)
    have === i ? picture(sharp, 0, x, y, w, h, 1, sharp.width / 256) : picture(sheet, i, x, y, w, h)
    if (read) picture(heat(i), 0, x, y, w, h, read, heat(i).width / 256)
    // Frame 58 comes up out of its block of ink, and goes back into it.
    if (bad && here < 1) { pen.fillStyle = `rgba(192,18,28,${1 - here})`; pen.fillRect(x, y, w, h) }
    border(x, y, w, h, read === 1 ? .3 : .75)
    if (read > 0 && read < 1 && !out) line(x, y + h * read, w, 9)
    if (bad && since > 0 && !out) spill(x, y, w, h, since)
    pen.restore()
    headings(spot, before, after, grown, out, since)
  }
  /** The score in red on the part of frame 58 that is damage from edge to edge. It runs, down into the pour. */
  function spill(x, y, w, h, since) {
    const size = w * .2, cx = x + w * .493, cy = y + h * .71, foot = cy + size * .36
    // By the bottom of the lanes the ink is as dark as the pour it runs into.
    const dark = H / canvas.parentNode.clientHeight, ink = pen.createLinearGradient(0, foot, 0, H)
    ink.addColorStop(0, RED)
    ink.addColorStop(1, `rgb(${192 - 91 * dark},${18 - 8 * dark},${28 - 12 * dark})`)
    pen.fillStyle = ink
    const run = (at, thick, from, to) => {
      if (to <= from) return
      pen.beginPath()
      pen.moveTo(at - thick * 1.6, from)
      pen.quadraticCurveTo(at - thick / 2, from + thick, at - thick / 2, from + thick * 4)
      pen.lineTo(at - thick / 2, to)
      pen.arc(at, to, thick * .62, Math.PI, 0, true)
      pen.lineTo(at + thick / 2, from + thick * 4)
      pen.quadraticCurveTo(at + thick / 2, from + thick, at + thick * 1.6, from)
      pen.fill()
    }
    const wet = smooth(clamp((since - .25) / 1.1, 0, 1)), room = y + h - foot
    if (wet) {
      const top = foot - size * .06, k = w / 800
      if (flow) run(flow, 7, top, top + (H + 20 - top) * wet)
      run(cx - w * .13, 5 * k, top, top + room * .5 * wet)
      run(cx + w * .215, 6 * k, top, top + room * .72 * wet)
    }
    const k = 1 + .35 * Math.exp(-since * 14)
    pen.fillStyle = RED
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = `${size * k}px Ocellus,serif`
    pen.fillText(points(FRAMES[BAD]), cx, cy)
  }

  const followed = () => open ? all[open.i].who : hover ? hover.who : WHOSE
  function draw() {
    if (!W || !print) return
    pen.clearRect(0, 0, W, H)
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    // The threads are drawn out one after another, then the work starts.
    for (let who = 0; who < 8; who++) {
      pen.fillStyle = paper(tall && who === WHOSE ? 0 : who === followed() ? .5 : .2)
      const a = along(0), long = (along(END) - a) * smooth(clamp((T + LEAD) / LEAD * 1.5 - who * .07, 0, 1)), c = across(who)
      tall ? pen.fillRect(c - .5, a, 1, long) : pen.fillRect(a, c - .5, long, 1)
      pen.fillStyle = paper(who === followed() ? 1 : .6)
      pen.font = label() + 'px Plex,monospace'
      pen.textAlign = tall ? 'center' : 'left'
      pen.fillText(tall ? who + 1 : 'Thread ' + (who + 1), tall ? c : edge(), tall ? a - 12 : c)
    }
    if (tall) {
      pen.fillStyle = paper(.6)
      pen.textAlign = 'left'
      pen.fillText('Thread', across(0) - label() * .3, lead() - 32)
    }
    pen.textAlign = 'center'
    all.forEach(frame)
    // The broken frame's block stands a little proud of its neighbours.
    if (T >= RUN[BAD][2]) frame(all[BAD])
    if (open) close()
    words()
    code()
  }

  // ---- The words: the frame being pointed at, and the loop, lit where one thread is in it ----
  function words() {
    card.classList.toggle('on', !!hover)
    if (!hover) return
    const {i} = hover
    if (card.dataset.frame !== String(i)) {
      card.dataset.frame = i
      card.querySelector('canvas').getContext('2d').drawImage(sheet, i % 12 * 256, Math.floor(i / 12) * 192, 256, 192, 0, 0, 256, 192)
      card.querySelector('span').textContent = 'Frame ' + i
      card.querySelector('b').textContent = points(FRAMES[i])
      card.classList.toggle('bad', i === BAD)
    }
    const [x, y, w, h] = box(hover), cw = card.offsetWidth, ch = card.offsetHeight
    const cx = tall ? (x + w / 2 < W / 2 ? x + w + 14 : x - cw - 14) : x + w / 2 - cw / 2
    const cy = tall ? y + h / 2 - ch / 2 : y - ch - 12 > 0 ? y - ch - 12 : y + h + 12
    card.style.transform = `translate(${clamp(cx, 8, W - cw - 8)}px,${clamp(cy, 8, H - ch - 8)}px)`
  }
  function code() {
    const list = jobs[followed()], job = list.findLast(j => j.from <= T), last = list.findLast(j => j.to <= T), resting = T >= END
    const [take, compare, record] = steps
    // Writing the score down takes no time to speak of, so it stays lit for a moment, longer for the one that's broken.
    const gone = last ? (T - last.to) / RATE : 9
    // One step at a time: the next frame's take comes up as the last one's record goes down.
    const written = Math.exp(-((gone * (last?.i === BAD ? 1.5 : 6)) ** 2))
    const set = (el, name, v) => el.style.setProperty(name, v.toFixed(3))
    set(take, '--lit', resting ? .7 : job && T < landed(job) ? 1 - written : 0)
    set(compare, '--lit', resting ? .7 : job && T >= landed(job) && T < job.to ? 1 : 0)
    set(compare, '--at', resting || !job ? 0 : readOf(job))
    set(record, '--lit', resting ? .7 : written)
    set(record, '--red-ink', !resting && last?.i === BAD ? Math.min(1, written * 1.6) : 0)
  }

  function step(dt) {
    if (T === -LEAD && canvas.getBoundingClientRect().top > innerHeight * .62) return false
    const working = T < DONE
    if (working) {
      const prev = T, slow = smooth(clamp(1 - Math.abs(T - RUN[BAD][2] + 6) / 26, 0, 1))
      // It slows down around the broken frame.
      T += dt * RATE * (1 - .5 * slow)
      const focus = followed()
      for (const j of all) if (prev < j.to && T >= j.to) {
        if (j.i === BAD) Sound.boom(.55)
        else if (j.who === focus) cue = {who:j.who, focus:true}
        else if (!cue?.focus && slow < .35) cue = {who:j.who, focus:false}
      }
      const stepAt = Math.floor(T / 11.1)
      if (T >= 0 && prev <= END && stepAt > beat) {
        beat = stepAt
        if (cue) { Sound.lane(cue.who, cue.focus); cue = null }
      }
    } else rest += dt
    rerun.disabled = T < OFFER
    if (open) {
      const from = open.age, lands = GROW + span(open.i)
      // The line waits for the damage to load.
      if (from + dt < GROW || heat(open.i).complete) open.age += dt
      if (from < GROW && open.age >= GROW) Sound.sweep()
      if (from < lands && open.age >= lands) open.i === BAD ? Sound.boom() : Sound.thunk(1.5, 0, .5)
      if (open.shut && (open.shut += dt) > SHUT) open = null
    }
    return working || !!open || !!hover || card.classList.contains('on') || rest > 1 && (rest - 1) % LAP < 5.5
  }

  const inside = (x, y, [a, b, w, h]) => x >= a && x <= a + w && y >= b && y <= b + h
  function point(e) {
    const [x, y] = local(canvas, e.clientX, e.clientY)
    if (open) {
      const was = near
      near = inside(x, y, open.at[1]) && beside(-1) >= 0 ? -1 : inside(x, y, open.at[2]) && beside(1) >= 0 ? 1 : 0
      canvas.style.cursor = 'pointer'
      if (near !== was) wake()
      return
    }
    near = 0
    const a = tall ? y : x, c = tall ? x : y, who = Math.floor((c - (tall ? edge() : lead())) / pitch())
    const off = j => Math.max(along(j.from) - a, a - along(j.to), 0)
    const job = (jobs[who] ?? []).filter(j => j.to <= T).reduce((best, j) => !best || off(j) < off(best) ? j : best, null)
    if (!job || off(job) > 12) return leave()
    canvas.style.cursor = 'pointer'
    hover = job
    wake()
  }
  function leave() {
    canvas.style.cursor = ''
    if (!hover) return
    hover = null
    wake()
  }

  const wake = surface(canvas, (c, w, h, dt, t, {resized, dirty}) => {
    if (resized) {
      tall = narrow.matches; W = w; H = h
      if (open) { open.at = places(); open.from = box(all[open.i]) }
    }
    const moving = !calm && step(dt)
    if (dirty || moving || busy) draw()
    busy = moving
    return !calm
  })

  /** Clears the lanes. The threads start over when they're next in view. */
  function again() {
    if (calm) return
    T = -LEAD
    hover = open = null
    rest = 0; beat = -1; cue = null
    rerun.disabled = true
    wake()
  }
  rerun.onclick = again

  sheet.onload = () => {
    // The same frames without their colour, the way they look once they've been read.
    print = document.createElement('canvas')
    print.width = sheet.width / 2; print.height = sheet.height / 2
    const p = print.getContext('2d')
    p.drawImage(sheet, 0, 0, print.width, print.height)
    p.globalCompositeOperation = 'color'
    p.fillStyle = '#8f8d89'
    p.fillRect(0, 0, print.width, print.height)
    document.fonts.ready.then(wake)
  }
  sheet.src = 'wall.webp'
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') point(e) })
  canvas.addEventListener('click', e => {
    point(e)
    if (open) near ? move(near) : shut()
    else if (hover) show(hover.i, box(hover))
  })
  addEventListener('keydown', e => {
    if (e.target.closest('input,[role=radiogroup],[role=group]') || e.ctrlKey || e.metaKey || e.altKey) return
    const way = {ArrowLeft:-1, ArrowRight:1}[e.key]
    if (open && !open.shut && way) move(way)
    else if (open && e.key === 'Escape') shut()
    else if (e.target === canvas && (e.key === 'Enter' || e.key === ' ') && (open || T >= RUN[BAD][2])) open ? shut() : show(BAD, box(all[BAD]))
    else return
    e.preventDefault()
  })
  canvas.addEventListener('focus', () => {
    if (!canvas.matches(':focus-visible') || open || T < RUN[BAD][2]) return
    hover = all[BAD]
    wake()
  })
  canvas.addEventListener('blur', leave)
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') leave() })
  addEventListener('pointerdown', e => { if (e.target !== canvas) { leave(); shut() } })

  return {
    /**
     * The red pour runs `room` pixels down from `x`. Where the words sit under the lanes rather than either side of it,
     * returns its way round them: down the lanes, over to the right margin, and on into the next page.
     */
    pour(x, room, gap) {
      flow = x
      if (desktop.matches) return null
      const W = canvas.clientWidth, turn = gap + canvas.clientHeight, band = parseFloat(getComputedStyle(canvas.parentNode.querySelector('.mill')).paddingTop), down = turn + band, k = 3.2, rx = W - 13
      const sx = narrow.matches ? edge() + (W - edge() * 2) / 8 * (WHOSE + .5) : x
      flow = sx
      return `M${x - k} ${gap}C${x - k} ${gap + 10} ${sx - k} ${gap + 10} ${sx - k} ${gap + 30}V${turn + k}C${sx - k} ${turn + band * .58} ${rx - k} ${turn + band * .42} ${rx - k} ${down}` +
        `V${room + 20}H${rx + k}` +
        `V${down}C${rx + k} ${turn + band * .42} ${sx + k} ${turn + band * .58} ${sx + k} ${turn - k}V${gap + 30}C${sx + k} ${gap + 10} ${x + k} ${gap + 10} ${x + k} ${gap}Z`
    },
    again
  }
})()
