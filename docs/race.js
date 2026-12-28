// C++ lands one, Rust lands two, Blood lands ten.
{
  // One C++ run on the 168 KB copy, slowed down, with every Rust and Lacra run that finishes inside it.
  const BLOOD = 16.2, RUST = 67, CPP = 173, SLOW = 28, LEAD = 1, runs = 10
  const at = ms => LEAD + ms * SLOW / 1000
  const canvas = $('swarm'), night = moths(canvas)
  const others = [
    {id:'cpp', nth:1, from:at(0), to:at(CPP), tint:PAPER},
    {id:'rust', nth:1, from:at(0), to:at(RUST), tint:COPPER},
    {id:'rust', nth:2, from:at(RUST), to:at(RUST * 2), tint:COPPER}
  ].map(o => ({...o, line:reader(canvas.parentNode), kick:-9}))
  const lands = i => at((i + 1) * BLOOD)
  const seats = [5, 1, 7, 3, 9, 6, 2, 8, 4, 0], blood = seats.map((_, i) => ({id:'blood', i, kick:-9}))
  const all = [...blood, ...others]
  // The canvas runs past the arena so moths don't fly in from a hard edge.
  const PAD = 140, tall = () => night.h - PAD * 2, middle = () => PAD + tall() * (desktop.matches ? .457 : .49)
  let start = null, count = 0, done = false, fled = 0, drawn = 0
  // When it's over, the button at the foot sends them all off, and then the race starts again.
  const AWAY = .8, again = $('again'), race = $('race')

  // Angles equally spaced along an ellipse from its foot, cached by radii.
  let ring = {}
  function seat(i) {
    const wide = desktop.matches, s = seats[i]
    const rx = wide ? Math.min(night.w * .285, tall() * .59) : Math.min(night.w * .37, tall() * .41), ry = tall() * (wide ? .343 : .375)
    if (ring.rx !== rx || ring.ry !== ry) {
      const STEPS = 1440, far = [0]
      for (let k = 0; k < STEPS; k++) { const a = (k + .5) / STEPS * 2 * Math.PI + Math.PI / 2; far.push(far[k] + Math.hypot(Math.sin(a) * rx, Math.cos(a) * ry) * 2 * Math.PI / STEPS) }
      const gap = far[STEPS] / runs
      ring = {rx, ry, gap, angles:Array.from({length:runs}, (_, n) => far.findIndex(d => d >= n * gap) / STEPS * 2 * Math.PI + Math.PI / 2)}
    }
    const x = Math.cos(ring.angles[s]) * rx, y = Math.sin(ring.angles[s]) * ry
    // Each one faces straight in from the line of the ring, and has a wing's breadth of its own.
    return {x:night.w / 2 + x, y:middle() + y, a:Math.atan2(y, x), roll:Math.atan2(-x / rx ** 2, y / ry ** 2) + Math.sin(s * 7.3) * .12, size:ring.gap * .87 / 1032 * (1 + .05 * Math.sin(s * 4.1))}
  }
  // C++ sits in the middle over the two Rust moths, all stacked on a phone.
  function post(i) {
    const wide = desktop.matches, size = (wide ? Math.min(night.w * .175, tall() * .29) : Math.min(night.w * .31, tall() * .265)) / 1032
    return {x:night.w / 2 + (wide ? [0, -1, 1][i] * size * 530 : 0), y:middle() + (wide ? [-1, 1, 1][i] * size * 330 : (i - 1) * size * 680), size}
  }
  function begin() {
    start = performance.now() / 1000
    count = fled = 0; done = false
    for (const m of all) m.kick = -9
    $('many').textContent = 0
    for (const o of others) { o.done = false; $(o.id).textContent = 0 }
    again.disabled = true
  }
  $('many').textContent = calm ? runs : 0
  for (const o of others) { o.done = calm; $(o.id).textContent = calm ? o.nth : 0 }
  again.disabled = !calm
  if (calm) { done = true; count = runs; start = -99 }
  again.onclick = () => {
    if (calm) return begin()
    again.disabled = true
    race.style.cursor = ''
    fled = performance.now() / 1000
    Sound.flutter(0, 1.4, .9, 24)
  }
  // The canvas lies over the figures so moths fly in above them; a pointer over a moth makes it flutter.
  const FLUTTER = {blood:[.7, .4, 22], cpp:[1, .6, 13], rust:[.7, .28, 36]}
  for (const what of ['pointermove', 'click']) race.addEventListener(what, e => {
    if (!done || fled) return
    const [x, y] = local(canvas, e.clientX, e.clientY), now = performance.now() / 1000
    const list = [...blood.map(m => [m, seat(m.i), 10, 50]), ...others.map((o, i) => [o, post(i), 40, 190])]
    race.style.cursor = ''
    for (const [m, p, n, reach] of list) {
      const dx = x - p.x, dy = y - p.y, roll = p.roll || 0
      const u = Math.abs(dx * Math.cos(roll) + dy * Math.sin(roll)) / p.size
      const v = (dy * Math.cos(roll) - dx * Math.sin(roll)) / p.size
      if (!(u < 516 && v > -300 && v < 340 - Math.max(0, u - 260) * 1.4)) continue
      race.style.cursor = 'pointer'
      if (now - m.kick > .8 || what === 'click') {
        m.kick = now
        night.puff(p.x, p.y, n, reach, DUST[m.id])
        Sound.flutter((p.x / night.w - .5) * 1.4, ...FLUTTER[m.id])
      }
    }
  })
  night.ready.then(() => {
    if (!calm) new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); begin() } }, {threshold:.55}).observe(canvas)
    whileSeen(canvas, (dt, t) => {
      // Out of sight the race waits, or everything it missed would land at once.
      const missed = t - Math.max(drawn, start)
      if (start !== null && missed > .25) start += missed
      drawn = t
      const age = start === null ? 0 : t - start
      const cx = night.w / 2, cy = middle()
      while (count < runs && age >= lands(count)) {
        const s = seat(count), pan = (s.x / night.w - .5) * 1.5
        Sound.thunk([.84, 1, .84, 1.12, .84, 1, .94, 1.12, .84, 1.26][count], pan)
        night.puff(s.x, s.y, 55, s.size * 620)
        $('many').textContent = ++count
        restart($('many'), 'pop')
      }
      if (start !== null) others.forEach((o, i) => {
        if (o.done || age < o.to) return
        const p = post(i)
        o.done = true
        Sound.boom(i ? 1 : .8, !!i)
        Sound.flutter([0, -.3, .3][i], 1.3, .9, 17)
        night.puff(p.x, p.y, 170, p.size * 1500, DUST[o.id])
        $(o.id).textContent = o.nth
        restart($(o.id), 'pop')
        // Only the heavy one shakes the others.
        if (!i) for (let k = 0; k < count; k++) blood[k].kick = t
        if (others.every(o => o.done)) { done = true; again.disabled = false }
      })
      if (fled && t - fled > AWAY) return begin()
      const flight = fled ? clamp((t - fled) / AWAY, 0, 1) : 0, out = flight ** 2 * night.w * .9
      const [px, py] = local(canvas, pointer.x, pointer.y)
      const gaze = (x, y, roll) => {
        const [dx, dy] = glance((done ? px : cx) - x, (done ? py : cy) - y, 14, 90)
        return [dx * Math.cos(roll) + dy * Math.sin(roll), dy * Math.cos(roll) - dx * Math.sin(roll)]
      }
      night.begin()
      others.forEach((o, i) => {
        const p = post(i), over = o.done ? age - o.to : -1, hit = over >= 0 ? Math.exp(-over * 5) : 0, kick = Math.exp(-(t - o.kick) * (i ? 4.2 : 2.4))
        const swept = start === null ? -330 : o.done ? 999 : -320 + 670 * clamp((age - o.from) / (o.to - o.from), 0, 1)
        o.line(canvas.offsetLeft + p.x, canvas.offsetTop + p.y + swept * p.size, p.size * 1070, start !== null && age > o.from && !o.done ? 1 : 0)
        night.moth({x:p.x + [0, -1, 1][i] * out, y:p.y + [-1, .3, .3][i] * out, size:p.size * (1 + hit * .1), grey:1, tint:o.tint, reveal:swept, rest:.07 + (o.done && !calm ? .05 * Math.sin(t + i) : 0) + hit * .5 * Math.cos(over * 20) + kick * .4, beat:Math.max(kick * .75, flight && .9), phase:t * (i ? 40 : 22), look:o.done && done ? gaze(p.x, p.y, 0) : [0, 0], open:o.done ? lids(t, 2 + i) : 1})
      })
      if (start !== null) for (let i = 0; i < runs; i++) {
        const s = seat(i), u = clamp((age - lands(i) + 1.15) / 1.15, 0, 1)
        if (!u) continue
        const near = 1 - (1 - u) ** 2, away = 1 - near, since = age - lands(i), kick = Math.exp(-(t - blood[i].kick) * 3.4)
        const swing = Math.sin(u * 8 + i) * 90 * away
        const x = s.x + Math.cos(s.a) * (away * night.w * .62 + out) - Math.sin(s.a) * swing
        const y = s.y + Math.sin(s.a) * (away * night.w * .62 + out) + Math.cos(s.a) * swing
        const thud = since > 0 ? Math.exp(-since * 9) * Math.cos(since * 30) : 0
        const m = {
          size:s.size * (1 + 1.5 * away + thud * .2), roll:s.roll + swing * .006, look:gaze(x, y, s.roll), open:calm ? 1 : lids(t, i),
          rest:.1 + (calm ? 0 : .06 * Math.sin(t * 1.3 + i)) + thud * .5 + kick * .4, beat:(u < 1 || flight ? .95 : 0) + kick * .75, phase:t * 34 + i
        }
        night.moth({...m, x:x + 6 + away * 60, y:y + 10 + away * 110, shadow:1, alpha:.6})
        night.moth({...m, x, y})
      }
      night.specksAt(dt)
    })
  })
}
