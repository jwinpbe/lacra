// One of these 120 frames is broken. The film plays until someone stops it, and then Lacra finds the frame.
{
  const COUNT = FRAMES.length
  const film = $('film'), strip = $('strip'), drips = $('drips'), pour = drips.querySelector('path'), head = $('head'), mine = $('mine')
  const stop = $('stop'), frame = $('frame'), lacra = $('lacra'), you = $('you')
  const challenge = $('challenge'), instruction = challenge.textContent, [live, whose] = lacra.children, [youNum, youLabel] = you.children
  const inside = $('inside')
  const loom = calm || !WEBGL ? null : new Loom(inside.querySelector('canvas'))
  let ran = 0, now = 0, playing = false, found = false, scan = 0, miss = '', want = 0, alone = 0, moved = true, skip = () => {}
  // Browsers hitch when a video loops. The file runs half a second into its next lap, and the
  // spare copy joins in there and takes over.
  const LAP = COUNT / FPS, JOIN = .2
  let unit = 10, gap = 100, clock = 0
  let front = $('screen'), back = $('spare'), lead = .04, turning = false, moving = false
  // And a line hangs from it for each of the 120, as long as its damage. The broken one's is the blood.
  const marks = FRAMES.map((score, i) => {
    const mark = document.createElement('i')
    mark.style.left = (i + .5) / COUNT * 100 + '%'
    mark.style.setProperty('--damage', (100 - score) / 100)
    if (i !== BAD) $('marks').append(mark)
    return mark
  })

  // The strip has a cell for every four frames, or eight on a phone.
  let CELLS, EACH, badCell, cells
  const whole = c => marks.slice(c * EACH, (c + 1) * EACH).every(mark => mark.classList.contains('lit'))
  function cut() {
    CELLS = desktop.matches ? 30 : 15
    EACH = COUNT / CELLS
    badCell = Math.floor(BAD / EACH)
    film.style.setProperty('--cells', CELLS)
    cells = Array.from({length:CELLS}, (_, c) => {
      const cell = document.createElement('div')
      cell.append(document.createElement('i'))
      cell.classList.toggle('lit', c === badCell ? found : whole(c))
      return cell
    })
    strip.replaceChildren(...cells)
  }
  // The playhead is a gate: it stands around a whole cell of the strip.
  const gate = (el, i) => { el.style.left = `clamp(var(--half), ${(Math.floor(i / EACH) + .5) / CELLS * 100}%, 100% - var(--half))` }
  cut()

  function label(i) {
    marks[now].classList.remove('on')
    cells[Math.floor(now / EACH)].classList.remove('up')
    now = i
    const at = Math.floor(i / EACH)
    gate(head, i)
    frame.value = i
    marks[i].classList.add('on')
    // The light on the strip stays with the frame that's up.
    if (found) {
      const score = points(FRAMES[i])
      challenge.textContent = i === BAD ? `Lacra found frame ${i}. It scored ${score}.` : `Frame ${i} scored ${score}.`
      frame.setAttribute('aria-valuetext', `${i}, score ${score}`)
      cells.forEach((cell, n) => { cell.firstChild.style.opacity = 1 - clamp((Math.abs(n - at) - 1) * .12, 0, .5) })
    } else {
      cells[at].classList.add('up')
      // Inside the frame the number leaves as it was stopped. Beside the film it counts along with the search.
      if (playing || !loom) live.textContent = i
    }
  }
  // One seek at a time. If the pointer has moved on by the time it lands, go again.
  function seek(i) {
    want = i
    if (!front.seeking) front.currentTime = (i + .5) / FPS
  }
  // A slow screen skips frames, and the broken one can be among them. The spare gets a copy of it while it waits, and when the
  // film has gone past without showing it, the copy is up for as long as a frame is.
  const copy = $('missed')
  let copied = false, copyUp = 0, late = 0
  // Every frame counted in this round, and when.
  let counted = []
  const rest = () => { turning = moving = false; front.style.opacity = back.style.opacity = ''; back.pause(); back.currentTime = copied ? JOIN : (BAD + .5) / FPS }
  function watch(v, was, seen) {
    v.requestVideoFrameCallback((t, {mediaTime, presentedFrames}) => {
      const i = Math.floor(mediaTime * FPS + .01)
      if (v === back && !copied && i === BAD) {
        copy.getContext('2d').drawImage(v, 0, 0, copy.width, copy.height)
        copied = true
        rest()
      }
      if (i < was) late = 0
      // The browser counts the frames it has shown, but on a slow screen some of those never got there.
      if (v === front && playing && copied && was < BAD && i >= BAD && (late > 5 || i > BAD && presentedFrames - seen < i - was)) {
        copyUp = t
        copy.style.visibility = 'visible'
      }
      watch(v, i, presentedFrames)
    })
  }
  for (const v of [front, back]) {
    v.addEventListener('seeked', () => { if (v === front && !playing && Math.floor(v.currentTime * FPS) !== want) seek(want) })
    watch(v, 0, 0)
  }
  function lap() {
    const t = front.currentTime
    // The old one is still on screen for a moment after they change places. Sent back right away, it would show frame 12 again.
    if (turning && t > .3 && t < 1) rest()
    // A video that's fully covered isn't drawn, and would come out a frame behind.
    if (!turning && t > LAP) front.style.opacity = .999
    if (!turning && t >= LAP + JOIN - lead) {
      turning = true
      back.requestVideoFrameCallback(() => { moving = turning })
      back.play().catch(() => {})
    }
    if (!moving) return
    // Learn how long this browser takes to start, so the next lap lines up.
    lead = clamp(lead + (t - LAP - back.currentTime) * .7, 0, .2)
    ;[front, back] = [back, front]
    front.style.zIndex = 1; back.style.zIndex = 0
    moving = false
  }
  const show = i => { label(i); seek(i) }

  // The broken frame bleeds all the way down to the next page, `ran` of the way so far. It pours off the whole foot of the frame,
  // draws in to a thin line through the air, and stays that thin where it passes behind the lanes.
  function bleed() {
    const w = strip.clientWidth / CELLS, room = drips.clientHeight, x = w * (badCell + .5), y = strip.clientWidth * (BAD + .5) / COUNT, len = ran * (room + 20)
    if (len < 1) return pour.setAttribute('d', '')
    const out = Math.min(1, len / gap)
    const thin = 3.5, neck = gap * .5 * out, base = thin * (ran === 1 ? 1 : 1.7), low = Math.max(neck, len - 10), way = Threads.pour(y, room, gap)
    let d = `M${x - w * .46} 0C${x - w * .42} ${neck * .45} ${y - thin} ${neck * .42} ${y - thin} ${neck}V${way ? gap + 2 : low}` +
      (way ? 'H' + (y + thin) : `Q${y - thin} ${len - 4} ${y - base} ${len}H${y + base}Q${y + thin} ${len - 4} ${y + thin} ${low}`) + `V${neck}C${y + thin} ${neck * .42} ${x + w * .42} ${neck * .45} ${x + w * .46} 0Z`
    // Two slower runs beside it. Every so often one lets go of a drop.
    for (const [side, far, thick, beat] of [[-.35, .34, .05, 3.7], [.33, .56, .062, 5.3]]) {
      const at = x + side * w, k = thick * Math.max(w, 26), full = clamp(ran * 5 - .3, 0, 1) * far * gap, u = calm ? .3 : clock / beat % 1
      // On a phone one of them would be inside the pour.
      if (full < 4 || Math.abs(at - y) < thin + k) continue
      const swell = u < .55 ? u / .55 : Math.max(0, 1 - (u - .55) * 9), tip = full * (.9 + .1 * swell), bulb = k * (1.25 + .5 * swell)
      d += `M${at - k * 1.7} 0Q${at - k} 0 ${at - k} ${k * 2}L${at - k * .8} ${tip}A${bulb} ${bulb} 0 1 0 ${at + k * .8} ${tip}L${at + k} ${k * 2}Q${at + k} 0 ${at + k * 1.7} 0Z`
      const fall = tip + bulb + (((u - .55) * beat) ** 2) * 50 * unit, drop = k * 1.5
      if (u > .55 && fall < gap + drop * 2) d += `M${at} ${fall - drop * 2.4}Q${at - drop} ${fall - drop} ${at - drop} ${fall}A${drop} ${drop} 0 0 0 ${at + drop} ${fall}Q${at + drop} ${fall - drop} ${at} ${fall - drop * 2.4}Z`
    }
    pour.style.clipPath = way ? `inset(-200px -100% ${100 - ran * 100}% -100%)` : ''
    pour.setAttribute('d', d + (way ?? ''))
  }
  function place() {
    const view = cells[0].firstChild, w = view.clientWidth, wide = Math.max(w, view.clientHeight * 82 / 160)
    cells.forEach((cell, i) => {
      // Until it's found, the broken frame's place shows its neighbour, so the film doesn't give it away.
      // The reel has a picture for every three frames.
      const at = Math.floor((i * EACH + (EACH - 1) / 2) / 3), shown = i === badCell && !found ? at - 1 : at, c = cell.firstChild
      cell.shown = shown
      c.style.backgroundSize = `${wide * 40}px auto`
      c.style.backgroundPosition = `${-shown * wide - (wide - w) / 2}px 50%`
    })
    moved = true
    gap = parseFloat(getComputedStyle(strip).marginBottom)
    unit = Math.min(gap / 9, strip.clientWidth / 45)
    bleed()
    $('pour').setAttribute('y2', drips.clientHeight)
  }
  new ResizeObserver(place).observe(strip.parentNode)
  // Made narrower than a phone's 860 pixels or wider again, the strip is cut anew.
  desktop.addEventListener('change', () => { cut(); label(now); gate(mine, +youNum.textContent) })

  // Inside the broken frame while it is being checked. The stage runs from the top of the section down over the strip.
  const START = RUN[BAD][1], END = RUN[BAD][2], names = inside.querySelectorAll('span'), toll = inside.querySelector('b'), word = inside.querySelector('small')
  function look(t) {
    if (moved) {
      moved = false
      const floor = strip.parentNode.offsetTop, cell = cells[badCell], view = cell.firstChild
      inside.style.height = floor + strip.offsetHeight + 'px'
      loom.fit(clamp(-film.getBoundingClientRect().top, 0, floor * .3), floor, names[0].offsetHeight, toll.offsetHeight, [cell.offsetLeft, floor + view.offsetTop, cell.offsetWidth, view.offsetHeight])
    }
    const {score, shown, told, named, from, print} = loom.draw(t)
    Sound.loom(score, t)
    names.forEach((el, i) => {
      const box = i === 1 ? loom.print : from[i >> 1], [x, , w] = box
      el.style.transform = `translate(${x}px,${loom.title(box, i === 1)}px)`
      el.style.width = w + 'px'
      el.style.opacity = named[i]
    })
    toll.textContent = points(score)
    toll.style.color = score < 0 ? 'var(--red)' : ''
    toll.style.opacity = shown
    // Under the print it hangs from it, and shrinks with it into the film. Its caption is gone by then.
    const [x, y, w, h] = print, k = w / loom.print[2], hang = loom.foot - loom.print[1] - loom.print[3]
    toll.style.transform = loom.wide ? `translate(${x + w / 2 - loom.w / 2}px,${y + h + hang * k}px) scale(${k})` : `translateY(${loom.foot}px)`
    word.style.transform = `translateY(${loom.foot + toll.offsetHeight + loom.near}px)`
    word.style.opacity = told
  }

  // Where there's no WebGL 2 the line goes down the film itself.
  const twin = film.querySelector('.twin'), line = reader(twin)

  function reveal() {
    found = true
    place()
    film.classList.remove('searching', 'looking')
    film.classList.add('found')
    line(0, 0, 0, 0)
    live.textContent = BAD
    whose.textContent = 'Lacra'
    stop.textContent = 'Again'
    stop.disabled = false
    lacra.classList.add('in')
    if (mine.className) you.classList.add('in')
    youLabel.textContent = 'You' + miss
    frame.disabled = false
    show(BAD)
  }
  function finish() {
    if (calm) ran = 1
    reveal()
    cells.forEach(c => c.classList.add('lit'))
    if (calm) return marks.forEach(m => m.classList.add('lit'))
    const t0 = performance.now() + 300
    const run = t => {
      marks.forEach((m, i) => { if (t > t0 + i * 5) m.classList.add('lit') })
      ran = clamp((t - t0) / 900, 0, 1) ** 2
      bleed()
      if (ran < 1) scan = requestAnimationFrame(run)
    }
    scan = requestAnimationFrame(run)
  }
  function play() {
    cancelAnimationFrame(scan)
    playing = true
    found = false
    ran = 0
    place()
    Threads.again()
    marks.forEach(m => m.classList.remove('lit'))
    cells.forEach(c => { c.classList.remove('lit'); c.firstChild.style.opacity = '' })
    mine.className = ''
    alone = 0
    counted = []
    film.classList.remove('searching', 'looking', 'found', 'won')
    line(0, 0, 0, 0)
    label(0)
    whose.textContent = 'Frame'
    you.classList.remove('in'); lacra.classList.remove('in')
    challenge.textContent = instruction
    frame.removeAttribute('aria-valuetext')
    frame.disabled = true
    stop.textContent = 'Stop'
    stop.disabled = false
    rest()
    front.currentTime = 0
    // Some browsers wait for a click before any video plays.
    front.play().catch(e => { if (e.name === 'NotAllowedError') { playing = false; stop.textContent = 'Play' } })
  }
  function halt(e) {
    // A busy page hears the press late, and a finger's always is. What counts is the frame that was up when it came.
    label(counted.findLast(([since]) => since <= e.timeStamp)?.[1] ?? now)
    // Eyes come in pairs.
    const caught = now >> 1 === BAD >> 1
    if (caught) label(BAD)
    miss = caught ? '' : `, ${Math.round(Math.abs(now - BAD) * 1000 / FPS)} ms ${now < BAD ? 'early' : 'late'}`
    youLabel.textContent = 'You'
    // The pick stays where it was made while Lacra looks for the real one.
    gate(mine, now)
    mine.className = 'set'
    youNum.textContent = now
    if (caught) you.classList.add('in')
    Sound.thunk(1.3)
    if (!caught) return search()
    playing = false
    front.pause()
    rest()
    show(BAD)
    skip = Signal.take(film, front, () => {
      film.classList.add('won')
      finish()
    })
  }
  // Replay the recorded run. It goes by quickly up to the broken frame, spends a while inside it, then finishes.
  function search() {
    playing = false
    front.pause()
    rest()
    if (calm) return finish()
    show(now)
    film.classList.add('searching')
    moved = true
    if (!loom) {
      live.textContent = 0
      whose.textContent = 'Lacra'
      stop.textContent = 'Again'
      if (mine.className) you.classList.add('in')
    }
    stop.disabled = true
    const FAST = 8, WAIT = .5, LOOK = START * FAST / 1000, FOUND = loom ? Loom.LENGTH : LOOK + 1
    let t0 = performance.now() + WAIT * 1000, at = -1
    const waiting = new Set(RUN.keys())
    skip = () => { if (!found) t0 = Math.min(t0, performance.now() - FOUND * 1000) }
    const sweep = t => {
      const age = (t - t0) / 1000
      const ms = age < LOOK ? age * 1000 / FAST : age < FOUND ? START + (END - START) * (age - LOOK) / (FOUND - LOOK) : END + (age - FOUND) * 1000 / FAST
      if (!found && age > 0) {
        stop.disabled = false
        // The playhead goes along with the frames being taken, and stays on the broken one while it's read.
        const was = at
        while (at < BAD && RUN[at + 1][1] <= ms) at++
        if (loom) {
          film.classList.add('looking')
          look(Math.min(age, FOUND))
          if (at !== was) label(at)
          // The film is out of sight by now, so it can move to the broken frame.
          if (age > 1 && want !== BAD) seek(BAD)
        } else {
          if (at !== was) show(at)
          if (at === BAD) {
            const u = clamp((age - LOOK) / (FOUND - LOOK), 0, 1), {clientWidth:w, clientHeight:h} = twin
            line(w / 2, u * h, w, 1)
          }
        }
      }
      if (!found && age >= FOUND) {
        reveal()
        cells[badCell].classList.add('lit')
        Sound.boom()
      }
      for (const i of waiting) if (ms > RUN[i][2]) {
        const c = Math.floor(i / EACH)
        waiting.delete(i)
        marks[i].classList.add('lit')
        if (c === badCell || !whole(c)) continue
        cells[c].classList.add('lit')
        Sound.tick(.7 + Math.min(...FRAMES.slice(c * EACH, (c + 1) * EACH)) / 140, .8, c / CELLS * 2 - 1)
      }
      if (found && ran < 1) {
        ran = clamp((age - FOUND) / .9, 0, 1) ** 2
        bleed()
      }
      if ((waiting.size || ran < 1) && !playing) scan = requestAnimationFrame(sweep)
    }
    scan = requestAnimationFrame(sweep)
  }
  stop.onclick = e => { playing ? halt(e) : (Sound.tick(), play()) }
  $('pass').onclick = () => { Sound.tick(); skip() }
  frame.oninput = () => {
    const i = +frame.value
    if (i === now) return
    show(i)
    i === BAD ? Sound.thunk(.6, 0, .8, true) : Sound.tick(.7 + FRAMES[i] / 140, .7, i / COUNT * 2 - 1)
  }

  if (!calm) whileSeen(strip, dt => { clock += dt; if (ran) bleed() })
  label(0)
  if (calm) { finish(); stop.textContent = 'Play' }
  {
    let begun = calm
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) {
        front.pause()
        if (turning) rest()
        // Whoever scrolls on past it finds the frame found and the lanes below in order. Going back up only pauses the film, but ends a search.
        if (begun && (!playing || e.boundingClientRect.bottom < 0)) { if (playing) search(); skip() }
        return
      }
      if (!begun) { begun = true; play() } else if (playing) front.play().catch(() => {})
    }).observe(twin)
    whileSeen(twin, (dt, t) => {
      if (copyUp && t * 1000 - copyUp > 12 && !front.seeking) {
        copyUp = 0
        copy.style.visibility = ''
      }
      if (!playing) return
      if (dt > .025) late++
      lap()
      // If nobody stops the film, Lacra goes ahead.
      if ((alone += front.paused ? 0 : dt) > 14) return search()
      const i = copyUp ? BAD : Math.floor(front.currentTime * FPS + .01) % COUNT
      if (i === now) return
      label(i)
      counted.push([performance.now(), i])
    })
  }
}
