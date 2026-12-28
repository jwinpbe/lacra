// The A's in LACRA are eyes. Turning the first page opens one of them until it fills the window and goes in through its pupil,
// and the rest of the site is what's on the other side.
const paintEye = (() => {
  const {ink:INK, red:RED} = TONE, LID = '#b01018', PAPER = '#ddd2be'
  // Cut from lacra.svg. Lids, the vessels between them and the middle of the iris, in the lettering's own units.
  const A = [
    {at:[668, 303], lid:[[146, 121], [297, 139], [379, 249], [344, 430], [185, 407], [97, 292]], from:[417, 16], veins:'M158 122C194 157 228 156 225 184C222 206 234 211 252 232C226 226 215 200 216 191Q202 183 183 185Q191 181 208 181Q199 169 177 161Z M130 250Q156 258 168 249Q148 267 130 262Z M195 365Q197 338 213 331Q206 343 205 376Z M334 423Q326 374 306 374Q276 373 261 354Q277 365 298 365Q313 363 307 340Q317 350 317 364Q335 365 339 385Z M315 195C313 217 321 233 296 246C312 226 300 217 295 175Z M289 384Q280 371 281 353Q278 377 301 398Z M168 177L180 169Q168 187 162 203Q162 189 168 177Z M155 296Q180 306 186 341Q175 321 155 315Z M292 184Q282 205 266 215Q280 212 295 198Z M137 273Q147 275 165 267Q156 274 137 278Z'},
    {at:[2207, 302], lid:[[327, 122], [369, 307], [272, 402], [132, 431], [97, 253], [153, 168]], from:[1988, 16], veins:'M294 127Q302 163 251 171Q234 175 219 204Q244 183 256 181Q260 189 259 210Q264 201 264 181Q300 175 306 163Z M296 317C290 274 268 295 267 281Q297 277 309 297Z M120 278Q145 289 174 274Q152 295 135 293Q148 298 156 324Q139 302 115 301Z M125 439Q147 399 183 386Q201 379 201 342Q215 355 203 384Q216 381 223 373Q220 384 199 394Q153 416 148 442Z M177 186Q192 214 214 222Q197 222 158 196Z M326 186Q301 208 268 208Q296 211 308 206Q295 217 294 239Q304 214 337 202Z M165 232Q142 241 140 267Q130 236 165 232Z M209 159Q207 174 223 196Q218 166 228 155Z M206 399Q233 374 259 359Q240 378 234 400Z M317 272L287 255L324 265Z'}
  ].map(a => ({...a, lid:a.lid.map(([x, y]) => [x + a.from[0] - a.at[0], y + a.from[1] - a.at[1]]), veins:new Path2D(a.veins)}))
  const RING = new Path2D('M-73 16C-85 -24 -49 -77 -1 -77C46 -77 76 -44 76 -2C77 51 31 79 -4 77C-46 75 -69 49 -73 16Z')
  const CUTS = new Path2D('M-59 -52L-34 -22L-64 -42Z M-73 -22L-39 -5L-75 -17Z M-72 15L-34 9L-71 22Z M-56 52L-26 24L-50 56Z M-16 72L-5 46L-12 74Z M20 74L21 30L28 71Z M70 20L40 12L68 29Z M66 -35L34 -15L69 -30Z M29 -71L16 -44L19 -73Z')
  const PUPIL = new Path2D('M-49 -8C-43 -34 -26 -49 6 -48Q49 -43 49 3C48 27 21 46 -6 46Q-55 39 -49 -8Z')
  const NICKS = new Path2D('M-47 -28L-22 -9L-48 -22Z M-48 20L-25 20L-43 24Z M12 7L57 -19L34 2Z M15 24L48 16L47 22Z M-23 31L1 39L-6 39Z M30 -47L24 -29L39 -43Z')
  const GLINT = new Path2D('M-29 -22Q-23 -33 -2 -28L-7 -25L-3 -25Q-8 -14 -21 -14L-19 -18L-25 -16Z M-27 -12L-21 -9L-28 -7Z')
  // Up close there is more to see in it: strokes cut in from the rim, and out from the pupil.
  let seed = 9
  const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647, FINE = new Path2D()
  for (let i = 0; i < 132; i++) {
    const a = (i + chance() * .7) / 132 * 6.283, rim = i % 3, from = rim ? 75 : 47, to = rim ? 75 - 5 - chance() * 17 : 50 + chance() * 13, wide = (.006 + chance() * .013) * (rim ? 1 : 1.4), p = (r, b) => [Math.cos(b) * r, Math.sin(b) * r]
    FINE.moveTo(...p(from, a - wide)); FINE.lineTo(...p(to, a + (chance() - .5) * .05)); FINE.lineTo(...p(from, a + wide)); FINE.closePath()
  }
  // Once the vessels reach the iris they stay put.
  const VESSELS = Veins.grow(21, 38, .52), veins = document.createElement('canvas')
  veins.width = 2048; veins.height = 1024
  const ink = veins.getContext('2d')
  ink.strokeStyle = RED; ink.lineCap = 'round'
  ink.scale(1, .5)
  Veins.draw(ink, VESSELS, 1024, 1024, 1024, .92, 2048 * .012)

  const h1 = document.querySelector('h1'), img = h1.querySelector('img'), top = $('top'), poster = $('gaze'), dive = $('eye'), copy = $('copy'), head = document.querySelector('header'), lede = top.querySelector('.lede')
  const gaze = [0, 0]
  let w = 0, h = 0, k = 1, left = 0, sealed = false, drawn = false

  function almond(c, points) {
    const [a, b, d, e, f, g] = points
    c.beginPath(); c.moveTo(...a); c.bezierCurveTo(...b, ...d, ...e); c.bezierCurveTo(...f, ...g, ...a); c.closePath()
  }
  /** The iris at 0, 0, its rim 77 across from the middle. `close` is how near it is, and a `pupil` past 1 swallows it. */
  function iris(c, close, pupil) {
    const alpha = c.globalAlpha
    c.fillStyle = LID; c.strokeStyle = INK; c.lineWidth = 6
    c.fill(RING)
    c.fillStyle = INK
    c.globalAlpha = alpha * close
    c.fill(FINE)
    c.globalAlpha = alpha
    c.fill(CUTS)
    c.stroke(RING)
    c.save()
    c.scale(pupil, pupil)
    c.fill(PUPIL)
    c.restore()
    c.fillStyle = LID
    c.globalAlpha = alpha * (1 - close)
    c.fill(NICKS)
    c.globalAlpha = alpha
  }
  const glint = c => { c.fillStyle = PAPER; c.fill(GLINT) }
  function size(canvas, W, H, cap = 2) {
    const c = canvas.getContext('2d')
    fitCanvas(canvas, W, H, cap, c)
    c.clearRect(0, 0, W, H)
    return c
  }
  function fit() {
    w = document.documentElement.clientWidth; h = top.clientHeight
    k = Math.min(img.clientWidth / 2505, img.clientHeight / 832)
    left = (img.clientWidth - 2505 * k) / 2
    drawn = false
  }

  /** On the poster both eyes follow the pointer. */
  function rest(t, open) {
    const c = size(poster, img.clientWidth, img.clientHeight), box = h1.getBoundingClientRect()
    for (const a of A) {
      const x = left + a.at[0] * k, y = a.at[1] * k, look = calm ? [0, 0] : glance(pointer.x - box.left - x, pointer.y - box.top - y, 17, 260)
      c.save()
      c.translate(x, y)
      c.scale(k, k)
      almond(c, a.lid)
      c.fillStyle = PAPER
      c.fill()
      c.save()
      c.clip()
      c.save()
      c.translate(a.from[0] - a.at[0], a.from[1] - a.at[1])
      c.fillStyle = INK
      c.fill(a.veins)
      c.restore()
      c.translate(...look)
      iris(c, 0, 1)
      glint(c)
      c.restore()
      if (open < 1) shut(c, a.lid, open)
      almond(c, a.lid)
      c.strokeStyle = INK; c.lineWidth = 14
      c.stroke()
      c.restore()
    }
  }
  /** The eye that opens is drawn over the page, so the letter it came out of closes up behind it. */
  function seal() {
    const c = poster.getContext('2d'), {at, lid} = A[1]
    sealed = true
    c.save()
    c.translate(left + at[0] * k, at[1] * k)
    c.scale(k, k)
    almond(c, lid)
    c.fillStyle = c.strokeStyle = LID; c.lineWidth = 18
    c.fill(); c.stroke()
    c.restore()
  }
  /** Two lids that meet along the line between the corners. */
  function shut(c, points, open) {
    const [a, b, d, e, f, g] = points, mid = (p, u) => [mix(mix(a[0], e[0], u), p[0], open), mix(mix(a[1], e[1], u), p[1], open)]
    c.save()
    almond(c, points)
    c.clip()
    c.beginPath()
    c.rect(-4000, -4000, 8000, 8000)
    const s = [a, mid(b, .33), mid(d, .67), e, mid(f, .67), mid(g, .33)]
    c.moveTo(...s[0]); c.bezierCurveTo(...s[1], ...s[2], ...s[3]); c.bezierCurveTo(...s[4], ...s[5], ...s[0])
    c.fillStyle = LID
    c.fill('evenodd')
    almond(c, s)
    c.strokeStyle = INK; c.lineWidth = 14
    c.stroke()
    c.restore()
  }
  /** Letters round the iris, upright over the top and under the bottom. */
  function words(c, text, r, px, under, alpha) {
    c.font = `${px}px Ocellus,serif`
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    const cap = c.measureText('E').actualBoundingBoxAscent, base = under ? r + cap : r, wide = [...text].map(ch => c.measureText(ch).width + px * .035), all = wide.reduce((a, b) => a + b)
    let at = -all / 2
    ;[...text].forEach((ch, i) => {
      const a = (at + wide[i] / 2) / (r * 2 + cap * .5) * (under ? -1 : 1)
      at += wide[i]
      c.save()
      c.translate(0, under ? -r : r)
      c.rotate(a)
      c.fillStyle = under && i > 2 ? RED : PAPER
      c.globalAlpha = alpha
      const y = under ? base + r : -base - r
      if (under && (i === 0 || i === text.length - 1)) {
        c.strokeStyle = INK; c.lineWidth = px * .095
        c.strokeText(ch, 0, y)
      }
      c.fillText(ch, 0, y)
      c.restore()
    })
  }

  // The moth's four eyes flank the one in the letter, and look wherever it looks.
  let wings
  wingsReady.then(img => {
    const raw = document.createElement('canvas'), r = raw.getContext('2d')
    const red = document.createElement('canvas'), c = red.getContext('2d')
    raw.width = red.width = 1092
    raw.height = red.height = 1328
    r.scale(2, 2)
    r.drawImage(img, 1072, 0, 692, 872, 0, 228, 346, 436)
    r.drawImage(img, 0, 0, 1072, 952, 10, 0, 536, 476)
    r.fillStyle = INK
    for (const [x, y] of EYES) { r.beginPath(); r.ellipse(x + 14, y + 312, 58, 58 / 1.13, 0, 0, 6.2832); r.fill() }
    c.filter = 'grayscale(1)'
    c.drawImage(raw, 0, 0)
    c.filter = 'none'
    c.globalCompositeOperation = 'multiply'
    c.fillStyle = RED
    c.fillRect(0, 0, 1092, 1328)
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(raw, 0, 0)
    wings = red
  })
  function spread(c, U, reach) {
    if (!wings || !reach) return
    for (const side of [-1, 1]) {
      c.save()
      c.globalAlpha = reach
      c.scale(side * U / 1000, U / 1000)
      c.translate(304, -8)
      c.rotate((1 - reach) * -.44)
      c.scale(.5 + .5 * reach, 1)
      c.drawImage(wings, -22, -312, 546, 664)
      for (const [x, y] of EYES) {
        c.save()
        c.translate(x - 8 + side * gaze[0] / U * 420, y + gaze[1] / U * 420)
        c.scale(side * .43, .43)
        iris(c, 1, 1)
        glint(c)
        c.restore()
      }
      c.restore()
    }
  }

  // Without WebGL the big eye is painted by hand, so it uses fewer pixels while the page moves.
  let lastY = scrollY, movedAt = -1e9

  // The eye keeps the letter's outline on the way in. On the way through, its pupil opens onto the pictures.
  function open(t, into, through) {
    const now = performance.now()
    if (!WEBGL && scrollY !== lastY) { lastY = scrollY; movedAt = now }
    const c = size(dive, w, h, WEBGL ? 2 : now - movedAt < 90 ? .6 : 1.5), a = A[1], U = Math.min(h, w / 1.76), whole = U * .19 / 77
    const s = k * (whole / k) ** into, ox = h1.offsetLeft + left + a.at[0] * k, oy = h1.offsetTop + a.at[1] * k
    const x = mix(ox, w / 2, into), y = mix(oy, h / 2, into), wide = ease(into, .23, .96)
    const near = 4 ** through, lettered = ease(into, .76, .99)
    // At the far end even the narrow side of the pupil reaches the corners.
    const zoom = (Math.hypot(w, h) / (2 * 40 * whole * 4)) ** through
    h1.style.transformOrigin = `${ox - h1.offsetLeft}px ${oy - h1.offsetTop}px`
    h1.style.transform = `translate(${x - ox}px,${y - oy}px) scale(${s / k})`
    top.style.opacity = 1 - ease(into, .2, .7)
    lede.style.opacity = 1 - ease(into, 0, .28)
    if (through) {
      c.fillStyle = INK
      c.globalAlpha = ease(through, 0, .18)
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
    c.save()
    c.translate(x, y)
    c.scale(near, near)
    spread(c, U, ease(into, .42, .98))
    const far = [[.49, 0], [.225, .292], [-.225, .292], [-.49, 0], [-.225, -.292], [.225, -.292]]
    const lid = a.lid.map(([px, py], i) => [mix(px * s, far[i][0] * U, wide), mix(py * s, far[i][1] * U, wide)])
    almond(c, lid)
    c.lineWidth = (14 + wide * 16) * s
    c.lineJoin = 'round'
    c.strokeStyle = INK; c.stroke()
    c.lineWidth = 19 * s * wide
    c.strokeStyle = RED
    if (wide) c.stroke()
    c.fillStyle = PAPER; c.fill()
    c.save()
    c.clip()
    if (wide < 1) {
      c.save()
      c.globalAlpha = 1 - ease(into, .26, .72)
      c.scale(s, s)
      c.translate(a.from[0] - a.at[0], a.from[1] - a.at[1])
      c.fillStyle = INK
      c.fill(a.veins)
      c.restore()
    }
    if (wide === 1) c.drawImage(veins, -U * .5, -U * .24, U, U * .48)
    else if (wide) {
      c.save()
      c.strokeStyle = RED; c.lineCap = 'round'
      c.scale(1, .48)
      Veins.draw(c, VESSELS, 0, 0, U * .5, wide * .92, U * .012)
      c.restore()
    }
    const dx = pointer.x - x, dy = pointer.y - y, d = Math.hypot(dx, dy) || 1
    const pull = mix(k * 17, U * .036, into) / Math.max(d, mix(260, h * .5, into)) * (1 - through)
    gaze[0] += (dx * pull - gaze[0]) * .16; gaze[1] += (dy * pull - gaze[1]) * .16
    c.translate(...gaze)
    c.scale(s * zoom, s * zoom)
    const dilated = mix(1, 1.04 + .13 * ease(d, 0, h * .5) + .025 * Math.sin(t * .9), lettered)
    iris(c, wide, dilated)
    c.globalAlpha = 1 - ease(through, 0, .35)
    glint(c)
    c.restore()
    almond(c, lid)
    c.strokeStyle = INK; c.lineWidth = (14 - 5 * wide) * s; c.stroke()
    if (lettered && near * U * .19 < h / 2) {
      const r = U * .295
      words(c, 'THE EYES', r, U * .173, false, lettered)
      words(c, 'OF BLOOD', r, U * .173, true, lettered)
    }
    if (through) {
      c.fillStyle = INK
      c.globalAlpha = ease(through, .1, .8)
      c.fillRect(-w, -h, w * 2, h * 2)
      c.translate(...gaze)
      const radius = s * dilated * zoom
      c.scale(radius, radius)
      c.globalCompositeOperation = 'destination-out'
      c.globalAlpha = ease(through, .18, .41)
      c.fill(PUPIL)
    }
    c.restore()
  }

  function frame(t) {
    if (calm && drawn) return
    const fly = roomy.matches && !calm
    const into = fly ? clamp(scrollY / h, 0, 1) : 0, through = clamp((scrollY - h) / h, 0, 1) * into
    const inside = into > 0 && through < 1
    if (dive.hidden === inside) dive.hidden = !inside
    if (inside) open(t, into, through)
    if (!into) {
      const at = t % 5.3
      rest(t, calm ? 1 : at < .2 ? Math.abs(1 - at / .1) : 1)
      sealed = false
      h1.style.transform = top.style.opacity = lede.style.opacity = ''
    }
    else if (!sealed) seal()
    copy.classList.toggle('behind', fly && through < .18)
    head.style.visibility = through >= .18 ? 'hidden' : ''
    head.style.opacity = 1 - ease(through, 0, .18)
    drawn = true
  }
  new ResizeObserver(fit).observe(img)
  addEventListener('resize', fit)
  document.fonts.load('20px Ocellus')
  fit()
  whileSeen($('dive'), (dt, t) => frame(t))
  const paint = () => frame(performance.now() / 1000)
  addEventListener('scrollend', paint)
  return paint
})()
