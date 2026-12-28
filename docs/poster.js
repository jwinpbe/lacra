// The poster's moth comes out of the night, lands on the wordmark and falls asleep there. It wakes when the page's sound starts, or when it is poked.
{
  const canvas = $('hero'), night = moths(canvas, true), h1 = document.querySelector('h1'), words = document.querySelector('.lede')
  const specks = Array.from({length:45}, () => ({u:Math.random(), v:Math.random(), size:.8 + Math.random() * 1.9, a:.25 + Math.random() * .75, deep:.3 + Math.random()}))
  let born = 0, landed = calm, startle = -9, seen = -9, woke = calm ? -9 : 0, awake = calm ? 1 : 0
  const look = [0, 0], now = () => performance.now() / 1000
  // Asleep, one eye at a time opens a crack: for a mouse that comes near, or by itself every few seconds.
  const lid = [0, 0, 0, 0], crack = [0, 0, 0, 0], aim = [0, 0]
  let eye = 3, near = false, mouse = false, peek = 5.5, until = 0
  const doze = curve([[.5, 0], [1.3, .6], [1.75, .4], [2.7, 1]], true), breath = t => (Math.exp(Math.sin(t * 1.25)) - .37) / 2.35
  const pose = () => {
    if (desktop.matches) return {x:night.w / 2, y:night.h * .7, size:Math.min(night.w * .52, night.h * .86) / 1032}
    // On a narrow screen the moth sits between the wordmark and the words.
    const foot = h1.offsetTop + h1.offsetHeight, room = words.offsetTop - foot
    return {x:night.w / 2, y:foot + room / 2, size:Math.min(night.w * .9, Math.max(room * 1.7, night.h * .48)) / 1032}
  }
  night.ready.then(() => whileSeen(canvas, (dt, t) => {
    born ||= t
    const p = pose(), age = calm ? 99 : t - born, u = clamp(age / 1.25, 0, 1), come = 1 - (1 - u) ** 2.4
    const gone = calm || !roomy.matches ? 0 : clamp(scrollY / night.h, 0, 1), since = age - 1.25, flap = Math.exp(-(t - startle) * 2.6)
    // It's past the top of the window by now, and the canvas stays there behind the eye.
    canvas.style.visibility = gone > .85 ? 'hidden' : ''
    if (gone > .85) return
    if (!landed && u === 1) {
      landed = true
      restart(h1, 'jolt')
      Sound.thunk(.8)
    }
    // When the page turns it flies up and past the window.
    const y = p.y - (1 - come) * night.h * .9 - gone ** 1.4 * night.h * 2.5
    const x = p.x + Math.sin(age * 5) * (1 - come) * 130
    const box = canvas.getBoundingClientRect()
    const dx = pointer.x - x, dy = pointer.y - box.top - y
    if (box.top + y > 0) seen = t
    awake = approach(awake, woke ? 1 : 0, dt, 40)
    const asleep = doze(since) * (1 - awake), jump = woke > 0 ? Math.exp(1 - (t - woke) / .09) * (t - woke) / .09 : 0
    if (!woke) drowse(age, dx / p.size, dy / p.size, dt)
    // When the page turns it flies off with its eyes open.
    for (const i of lid.keys()) lid[i] = Math.round(200 * doze(since - i * .09) * (1 - crack[i]) * (1 - awake) * (1 - ease(gone, 0, .08))) / 200
    turnTo(look, mouse || woke ? glance(dx, dy, 15, 160) : aim, dt * (woke && t - woke < .3 ? 6 : 1))
    const bounce = since > 0 ? .55 * Math.exp(-since * 5) * Math.cos(since * 19) : 0
    night.begin()
    night.specksAt(dt, specks.map(s => ({x:s.u * night.w - look[0] * s.deep, y:((s.v + (calm ? 0 : t * .006 * s.deep)) % 1) * night.h - gone * 90 * s.deep, size:s.size, a:s.a})))
    const moth = {
      size:p.size * (1 + (1 - come) * 1.5 + gone * 1.3 + jump * .07), look, lid, open:woke && !calm ? lids(t, 1) : 1,
      rest:(calm ? .06 : mix(.09 + .07 * Math.sin(t * 1.1), .3 * breath(t) - .08, asleep)) + bounce + flap * .35,
      beat:(1 - come) * 1.05 + (calm ? 0 : flap * .7 + Math.min(.95, gone * 9)), phase:t * 27,
      yaw:clamp(dx / night.w, -.5, .5) * .22 * (1 - asleep * .8), pitch:-clamp(dy / night.h, -.5, .5) * .18 * (1 - asleep * .8), roll:Math.sin(age * 4) * .16 * (1 - come)
    }
    night.moth({...moth, x:x + 12, y:y + 20 + (1 - come) * 200, shadow:1, alpha:.55 * come})
    night.moth({...moth, x, y})
  }))
  /** Opens and shuts the eyes of a sleeper, with the pointer at x, y from its middle, in its own units. */
  const drowse = (age, x, y, dt) => {
    const by = mouse && Math.hypot(x, y * 1.15) < 860
    // The eye on the side the pointer comes from.
    if (by && !near) eye = (y > 60 ? 0 : 2) + (x > 0)
    if (near && !by) peek = age + 2.5 + Math.random() * 3
    near = by
    if (!near && age > peek) {
      eye = (eye + 1 + Math.floor(Math.random() * 3)) % 4
      until = age + 1.1 + Math.random() * 1.3
      peek = until + 2.2 + Math.random() * 4
      aim[0] = Math.random() < .5 ? -13 : 13
      aim[1] = 3
    }
    // Then it looks straight at you.
    if (until - age < .8) aim[0] = 0
    for (const i of crack.keys()) {
      const wide = i !== eye ? 0 : near ? mix(.72, .5, ease(Math.hypot(x, y), 250, 860)) : age < until ? .52 : 0
      crack[i] = approach(crack[i], wide, dt, wide > crack[i] ? 7 : 4)
    }
  }
  const over = e => { const p = pose(); return !e.target.closest('a') && Math.hypot(e.clientX - p.x, e.clientY - canvas.getBoundingClientRect().top - p.y) <= p.size * 480 }
  const beat = () => {
    startle = now()
    Sound.flutter(0, 1.2, .9, 9)
  }
  const wake = () => {
    if (woke) return
    woke = now()
    // It may be on another screen by now.
    if (woke - seen > .2) return
    const p = pose()
    night.puff(p.x, p.y, 220, p.size * 1150)
    beat()
  }
  // A finger says where it is only when it touches.
  addEventListener('pointerdown', e => { if (!woke) { pointer.x = e.clientX; pointer.y = e.clientY } }, true)
  addEventListener('pointermove', e => mouse = e.pointerType === 'mouse', {passive:true})
  addEventListener('soundstart', wake, {once:true})
  const dive = $('dive')
  dive.addEventListener('pointermove', e => dive.style.cursor = over(e) ? 'pointer' : '')
  dive.addEventListener('click', e => {
    if (!over(e)) return
    if (!woke) wake()
    // The press that woke it has made it flutter already.
    else if (now() - woke > .4) beat()
  })
}
