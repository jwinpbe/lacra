// The night behind every page. Near stars pass faster than far ones, and stretch when the page moves quickly.
{
  const canvas = $('sky'), stars = []
  let was = scrollY, rush = 0, wish = null
  const fill = (w, h) => {
    const n = Math.min(900, Math.round(w * h / 3600))
    while (stars.length < n) {
      const deep = Math.random() ** 1.6
      stars.push({x:Math.random(), y:Math.random(), deep:.25 + .75 * deep, size:.8 + deep * 1.9 * Math.random(), a:.3 + .7 * Math.random() ** 1.3, beat:Math.random() * 6.283, pace:.3 + Math.random() * 1.1})
    }
    stars.length = n
  }
  fill(canvas.clientWidth, canvas.clientHeight)
  const paint = surface(canvas, (c, w, h, dt, t, {resized}) => {
    if (resized) fill(w, h)
    const v = scrollY - was
    was = scrollY
    rush = calm || Math.abs(v) > h * .2 ? 0 : (v + rush) * .5
    c.clearRect(0, 0, w, h)
    c.fillStyle = '#f3eddf'
    for (const s of stars) {
      const long = s.size + Math.min(60, Math.abs(rush) * s.deep * .45), y = ((s.y * h - scrollY * s.deep * .6) % h + h) % h
      c.globalAlpha = s.a * (calm ? 1 : .72 + .28 * Math.sin(t * s.pace + s.beat)) * s.size / (s.size + (long - s.size) * .12)
      c.fillRect(s.x * w, y - long / 2, s.size, long)
    }
    for (const [x, y, size, a] of DRIFT.splice(0)) { c.globalAlpha = a; c.fillRect(x, y, size, size) }
    if (calm) return false
    // Now and then one falls.
    if (!wish && Math.random() < dt / 14) wish = {x:Math.random() * w, y:Math.random() * h * .5, way:Math.random() < .5 ? -1 : 1, u:0}
    if (wish) {
      const far = 260 * wish.u, x = wish.x + wish.way * far, y = wish.y + far * .42, tail = 90 * Math.sin(wish.u * 3.1416)
      const g = c.createLinearGradient(x, y, x - wish.way * tail, y - tail * .42)
      g.addColorStop(0, '#f3eddf'); g.addColorStop(1, '#f3eddf00')
      c.globalAlpha = Math.sin(wish.u * 3.1416)
      c.strokeStyle = g
      c.lineWidth = 1.4
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - wish.way * tail, y - tail * .42); c.stroke()
      if ((wish.u += dt / .7) > 1) wish = null
    }
    return true
  }, WEBGL ? 2 : 1)
  if (calm) addEventListener('scroll', paint, {passive:true})
}
