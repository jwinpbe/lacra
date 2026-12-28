// Which looks right to you? Five copies of the moth and the original.
{
  const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1000) + ' KB'
  const picture = src => Object.assign(new Image(), {src, alt:'', draggable:false})
  const original = picture('moth.png'), faded = picture('moth.png'), light = digits(LIGHT)
  faded.className = 'faded'
  const same = {name:'Original', size:1148209, score:100, copy:original, damage:faded}
  const all = [...COPIES, same], look = new Look($('stage'))
  // Set up each copy's view and its button in the row of moths, each as big as its file.
  for (const c of all) {
    c.name ??= 'Copy'
    c.copy ??= c.file === '12.jpg' ? $('print') : picture(c.file)
    c.damage ??= picture('heat-' + c.file.replace('jpg', 'webp'))
    const heat = c.heat ? digits(c.heat) : new Float64Array(560)
    c.view = {w:1120, h:820, original, glass:c.copy, copy:c.copy, damage:c.damage, name:c.name, light, heat, calm:[[.29, .375], [.71, .375]], worst:worst(heat)}
    const b = document.createElement('button'), size = kb(c.size)
    b.setAttribute('role', 'radio')
    if (c === same) b.setAttribute('aria-label', 'Original, ' + size)
    b.innerHTML = `<svg class="mark"><use href="#mark"/></svg><span>${size}</span>`
    b.style.setProperty('--k', Math.sqrt(c.size / same.size))
    $('sizes').append(b)
  }
  let shown = COPIES[2].score
  const choose = radios($('sizes'), (_, i, quiet) => {
    const copy = all[i], needle = $('needle'), sank = needle.classList.contains('under'), start = shown
    // Below zero there's no rule left to stand on, so the moth tips off the end and hangs there.
    needle.style.setProperty('--at', clamp(copy.score, 0, 100))
    needle.classList.toggle('under', copy.score < 0)
    needle.classList.toggle('up', sank && copy.score >= 0)
    look.put(copy.view, {time:quiet ? 0 : 620, step:u => {
      shown = start + (copy.score - start) * u
      $('score').classList.toggle('whole', shown > 99.5)
      $('score').textContent = points(shown)
    }})
    if (quiet) return
    Sound.thunk(.75 + .9 * Math.sqrt(1 - copy.size / same.size), 0, .7, true)
    Sound.sweep()
  })
  // Behind the eye it's in the window already, and waits for the pupil to open.
  whileSeen($('copy'), (dt, t) => { if (!$('copy').classList.contains('behind')) look.frame(dt, t) })
  choose(2, true)
  // Until it's in view, the magnifier would wait half above its section and shade the poster.
  look.frame(0, 0)
}
