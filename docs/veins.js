// The vessels of a bloodshot eye. They start at its rim and creep in, branching. Each piece knows how far along it is, from 0
// to 1, so an eye can be a little bloodshot or very.
const Veins = (() => {
  function grow(seed, trunks, inner) {
    const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
    const pieces = [], STEP = .022
    const walk = (x, y, way, width, age, pace) => {
      while (width > .16) {
        const r = Math.hypot(x, y), home = Math.atan2(-y, -x)
        if (r < inner || age > 1) return
        // It wanders, but keeps being pulled towards the middle.
        way += Math.atan2(Math.sin(home - way), Math.cos(home - way)) * .2 + (random() - .5) * 1.25
        const nx = x + Math.cos(way) * STEP, ny = y + Math.sin(way) * STEP
        pieces.push({x, y, nx, ny, width, age})
        if (random() < .17) walk(nx, ny, way + (random() < .5 ? -1 : 1) * (.55 + random() * .6), width * .66, age + pace, pace * 1.25)
        x = nx; y = ny; age += pace; width *= .972
      }
    }
    for (let i = 0; i < trunks; i++) {
      const a = (i + random() * .8) / trunks * 6.283
      walk(Math.cos(a), Math.sin(a), a + 3.1416 + (random() - .5) * .8, .5 + random() * .5, random() * .45, .026 + random() * .02)
    }
    return pieces
  }
  return {
    grow,
    /** Strokes the pieces that have grown by `level`, around x, y. `thick` is the widest one's width. */
    draw(c, pieces, x, y, radius, level, thick) {
      for (const p of pieces) {
        const on = Math.min(1, (level - p.age) * 7)
        if (on <= 0) continue
        c.lineWidth = p.width * thick * on
        c.beginPath()
        c.moveTo(x + p.x * radius, y + p.y * radius)
        c.lineTo(x + p.nx * radius, y + p.ny * radius)
        c.stroke()
      }
    },
    /** The same as a picture for WebGL: red is the vessel, and green its age. */
    sheet(pieces, size, thick) {
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d')
      canvas.width = canvas.height = size
      c.fillRect(0, 0, size, size)
      c.lineCap = 'round'
      for (const p of pieces) {
        c.strokeStyle = `rgb(255 ${p.age * 255} 0)`
        c.lineWidth = p.width * thick
        c.beginPath()
        c.moveTo((p.x + 1) * size / 2, (p.y + 1) * size / 2)
        c.lineTo((p.nx + 1) * size / 2, (p.ny + 1) * size / 2)
        c.stroke()
      }
      return canvas
    }
  }
})()
