// Inside one frame. Both pictures are read from the top at the same pace. Their rows cross to the middle, where ten of the
// original's are held right above the same ten of the copy's, and what comes out is a print: paper where the two agree,
// red where they don't.
const Loom = (() => {
  // Its score after each 1/42 of its height, from: lacra video on the frame with only its top rows broken.
  const FALL = [100, 94.2, 93.5, 93.4, 92.6, 91.6, 70.9, 46.7, 36.1, 36.1, 27.4, -21.8, -49, -57.2, -60.5, -60.9, -60.9, -61, -61, -61, -61, -61, -61.4, -62.6, -63.6, -64.1, -64.2, -64.2, -64.3, -64.7, -65.5, -67, -69.2, -72.4, -76.4, -81.5, -87.4, -95.5, -102.8, -111.7, -120.1, -125.9, -127.1]
  const ROWS = 128, HELD = 10, FLIGHT = 22, AHEAD = HELD + FLIGHT, POINTS = 120

  // Seconds against rows printed. The sky goes by, the tear takes its time, the upper eyes line up, then the rest is lost.
  const KNOTS = [[1.5, -AHEAD], [2.5, 6], [3.3, 27], [5.1, 45], [6.4, 65], [8.5, 101], [9.5, ROWS]], HOLD = 11.2, LENGTH = 12.1
  const printed = curve(KNOTS, true)

  const HEAD = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D art; uniform vec2 view; uniform vec4 box, part; uniform int copy;
  const vec3 PAPER = vec3(.953, .929, .875), RED = vec3(.753, .071, .11), INK = vec3(.055);
  float ink(vec3 c) { return dot(c, vec3(.5, .4, .1)); }
  `
  // A flat piece: one of the pictures, the rows being held, or the print.
  const flatVert = HEAD + `layout(location = 0) in vec2 at; out vec2 p; out vec2 q;
  void main() {
    p = at * .5 + .5; q = mix(part.xy, part.zw, p);
    vec2 s = (box.xy + p * box.zw) / view * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.);
  }`
  const flatFrag = HEAD + `in vec2 p; in vec2 q; uniform int kind; uniform float drain, read, shade; out vec4 o;
  vec3 look(vec2 at, float side) { return texture(art, vec2((clamp(at.x, .003, .997) + side) * .5, at.y)).rgb; }
  float apart(vec2 at) { return length(look(at, 0.) - look(at, 1.)); }
  void main() {
    vec3 c = PAPER;
    if (kind == 1) {
      // A source. Its colour drains away, and only what has been read stays lit.
      c = look(q, float(copy));
      c = mix(c, PAPER * ink(c) * 1.12, drain);
      c = mix(c, INK, .7 * drain * (1. - step(q.y, read)));
    } else if (kind == 2) {
      // Ten rows being held. Where the two disagree they bleed, from the edge where they meet.
      float near = copy == 0 ? p.y : 1. - p.y;
      c = PAPER * (.05 + 1.25 * ink(look(q, float(copy))));
      c = mix(c, RED * 1.15, smoothstep(.2, .4, apart(q)) * smoothstep(.35, 1., near));
    } else if (kind == 3) {
      vec3 a = look(q, 0.), b = look(q, 1.);
      c = mix(PAPER * ink(b), RED * (.3 + .95 * max(ink(a), ink(b))), smoothstep(.2, .36, apart(q)));
    } else if (kind == 4) {
      // The seam: red wherever any of the ten rows above and below it disagree.
      float worst = 0.;
      for (int i = 0; i < 5; i++) worst = max(worst, apart(vec2(q.x, mix(part.y, part.w, (float(i) + .5) / 5.))));
      c = mix(INK, RED * 1.15, smoothstep(.2, .4, worst));
    }
    o = vec4(max(c, INK), 1.) * shade;
  }`
  // A row on its way across. The end nearer the middle leaves first, so for a moment it spans the gap.
  const rowVert = HEAD + `layout(location = 0) in vec2 at; uniform vec4 from, to; uniform float keep, edge, sag, dpr, drop; out vec4 tone; out float across;
  float r, u;
  vec2 path(float t) {
    float side = copy == 0 ? t : 1. - t, g = clamp(u * 1.75 - (1. - side) * .75, 0., 1.);
    g = g * g * (3. - 2. * g);
    float y = (r + .5) / ${ROWS}.;
    vec2 at = mix(from.xy + vec2(t, y) * from.zw, to.xy + vec2(t, y) * to.zw + vec2(0., drop), g) + vec2(0., sin(g * 3.1416) * sag);
    // It never hangs lower than the top of the score.
    float k = clamp(.5 + (keep - at.y) / 40., 0., 1.);
    at.y = mix(keep, at.y, k) - 20. * k * (1. - k);
    return at;
  }
  void main() {
    r = floor(edge) + ${HELD + 1}. + float(gl_InstanceID);
    float t = at.x; u = (edge + ${AHEAD}. - r) / ${FLIGHT}.;
    vec2 here = path(t), way = normalize(path(t + .004) - path(t - .004) + vec2(1e-4, 0.));
    vec3 c = textureLod(art, vec2((clamp(t, .004, .996) + float(copy)) * .5, (r + .5) / ${ROWS}.), 2.).rgb;
    float light = ink(c), thick = mix(from.w, to.w, u) / ${ROWS}. * .36 + .35 / dpr;
    vec2 s = (here + vec2(-way.y, way.x) * thick * at.y) / view * 2. - 1.;
    gl_Position = vec4(s.x, -s.y, 0., 1.); across = at.y;
    float there = step(0., u) * step(r, ${ROWS - 1}.) * step(0., r);
    tone = vec4(PAPER * (.16 + 1.3 * light), 1.) * there * (.16 + .84 * smoothstep(.04, .3, light));
  }`
  const rowFrag = `#version 300 es
  precision highp float; in vec4 tone; in float across; out vec4 o;
  void main() { o = tone * smoothstep(1., .5, abs(across)); }`

  class Loom {
    constructor(canvas) {
      this.canvas = canvas
      // The rows are drawn with soft edges, so on a phone's fine pixels the rest can do without. It costs a third of every frame.
      const gl = this.gl = canvas.getContext('webgl2', {premultipliedAlpha:true, antialias:desktop.matches})
      this.flat = program(gl, flatVert, flatFrag)
      this.rows = program(gl, rowVert, rowFrag)
      const buffer = data => {
        const vao = gl.createVertexArray()
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
        return vao
      }
      this.line = buffer(Array.from({length:POINTS * 2}, (_, i) => [Math.floor(i / 2) / (POINTS - 1), i % 2 * 2 - 1]).flat())
      this.quad = buffer([-1, -1, 1, -1, -1, 1, 1, 1])
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      const img = new Image()
      img.onload = () => glTex(gl, img, true)
      img.src = PAIR
    }
    /** Lays the scene out in the canvas, between `top` and `floor`. `name` and `toll` are how tall a caption and the score are, and `cell` is the frame's place in the film. */
    fit(top, floor, name, toll, cell) {
      const {canvas} = this, w = canvas.clientWidth, h = canvas.clientHeight
      fitCanvas(canvas, w, h)
      const dpr = this.gl.drawingBufferWidth / w, wide = desktop.matches
      const box = (x, y, across) => [x - across / 2, y, across, across * .75]
      // The held rows reach a tenth below the print, so there's always more than that under it. The top of the picture is sky, and
      // its caption stands in it.
      const REACH = .125, SKY = .08, near = Math.max(8, w * .006), lid = name + near, edge = Math.max(18, floor * .035), block = toll + lid
      let print, still, first, rise, keep = 1e4
      if (wide) {
        // Three on one line, as tall as the window lets them be with the score under the print. In a narrow window the print is the big one.
        const free = floor - edge * 2 - 8 - lid - block, side = w * .02
        const pw = Math.min(free / (1 - SKY + REACH) / .75, (w - side * 4) * .44), sw = Math.min(pw, (w - side * 4 - pw) / 2), ph = pw * .75
        const spare = (free - ph * (1 - SKY + REACH)) / 2, y = edge + spare + lid - ph * SKY, apart = pw / 2 + sw / 2 + (w - pw - sw * 2) / 4
        const lw = Math.min(w * .47, (floor - edge * 2 - lid) / .75 / (1 - SKY))
        rise = y + ph * (1 + REACH)
        print = box(w / 2, y, pw)
        still = [-1, 1].map(way => box(w / 2 + way * apart, y + (ph - sw * .75) / 2, sw))
        first = [-1, 1].map(way => box(w / 2 + way * w * .245, edge + lid - lw * .75 * SKY, lw))
        keep = rise - near
      } else {
        // On a phone the score and the print are on top, and the rows climb up to them. The captions of the two below are level with
        // Skip, 60 pixels over the film.
        const low = floor - 60 - name / 2 - near, high = top + edge + block + edge + lid
        const pw = Math.min(w * .96, (low - high) / (1 - SKY + .3 + .47) / .75), ph = pw * .75, sw = pw * .47, y = high - ph * SKY
        rise = top + edge
        print = box(w / 2, y, pw)
        still = [-1, 1].map(way => box(w / 2 + way * w * .25, low - sw * .75, sw))
        // At first there's one over the other, and Skip under both.
        const foot = low - lid * 2 - 10, tall = Math.min(w * .705, (foot - top - edge - lid) / (2 - SKY))
        first = [top + edge - tall * SKY, foot - tall].map(y => box(w / 2, y, tall / .75))
      }
      /** Where the caption of a picture goes: in its sky, or under the two at the foot of a phone. */
      this.title = ([, y, , h], over) => wide || over ? y + h * SKY - lid : y + h + near
      Object.assign(this, {w, h, dpr, wide, cell, print, still, first, foot:rise, near, keep})
    }
    /** Draws the scene at `t` seconds. Returns the score so far, how much of it, of its words and of each name shows, and where everything is. */
    draw(t) {
      const {gl, canvas, w, h, dpr, wide, print, cell, flat, rows} = this, edge = printed(t)
      const shade = ease(t, .3, .7), leave = 1 - ease(t, HOLD - .3, HOLD), part = ease(t, 1, 1.9), fold = ease(t, HOLD, LENGTH) ** 1.5
      const from = this.still.map((to, i) => to.map((v, k) => mix(this.first[i][k], v, part)))
      // On a phone the two pass each other on their way down, so they go out and come back.
      const pair = shade * leave * (wide ? 1 : Math.abs(part * 2 - 1))
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const plate = (kind, box, art = [0, 0, 1, 1], set = {}) => {
        const {u} = flat, {copy = 0, drain = 1, read = 0, alpha = 1} = set
        if (box[3] <= 0 || alpha <= 0) return
        gl.uniform4fv(u.box, box)
        gl.uniform4fv(u.part, art)
        gl.uniform1i(u.kind, kind)
        gl.uniform1i(u.copy, copy)
        gl.uniform1f(u.drain, drain)
        gl.uniform1f(u.read, read)
        gl.uniform1f(u.shade, alpha)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      const flats = () => { gl.useProgram(flat.prog); gl.bindVertexArray(this.quad); gl.uniform2f(flat.u.view, w, h) }
      const line = (x, y, wide, tall, alpha) => plate(0, [x, y, wide, tall], undefined, {alpha})
      flats()
      const read = clamp((edge + AHEAD) / ROWS, 0, 1), reading = ease(t, 1.45, 1.8) * (1 - ease(edge, ROWS - AHEAD, ROWS - AHEAD + 5))
      from.forEach((box, copy) => plate(1, box, undefined, {copy, read, drain:part, alpha:pair}))
      const [px, py, pw, ph] = print, row = ph / ROWS, seam = Math.max(5, row * 2), held = HELD * row, gap = 4
      // They close up as the last rows come in.
      const top = clamp(edge, 0, ROWS), low = clamp(edge + HELD, 0, ROWS), tall = (low - top) * row, live = ease(t, 2, 2.3)
      const drops = [gap, gap + (edge < 0 ? held : tall) + seam]
      gl.useProgram(rows.prog)
      gl.bindVertexArray(this.line)
      gl.uniform2f(rows.u.view, w, h)
      gl.uniform1f(rows.u.dpr, dpr)
      gl.uniform1f(rows.u.edge, edge)
      gl.uniform4fv(rows.u.to, print)
      gl.uniform1f(rows.u.keep, this.keep)
      for (const copy of [1, 0]) {
        gl.uniform1i(rows.u.copy, copy)
        gl.uniform4fv(rows.u.from, from[copy])
        gl.uniform1f(rows.u.drop, drops[copy])
        gl.uniform1f(rows.u.sag, wide ? ph * .34 * (1 - clamp(edge / ROWS, 0, 1)) : 0)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, POINTS * 2, FLIGHT + 1)
      }
      flats()
      const thin = 2, tick = 9
      for (const [x, y, wide, tall] of from) {
        const at = y + tall * read
        line(x, at - thin / 2, wide, thin, reading)
        for (const end of [x, x + wide - thin]) line(end, at - tick / 2, thin, tick, reading)
      }
      // The ten rows of each being held, the seam between them, and the print above.
      if (tall > 0) {
        const art = [0, top / ROWS, 1, low / ROWS]
        const y = py + top * row
        plate(4, [px, y + gap + tall, pw, seam], art, {alpha:live})
        drops.forEach((drop, copy) => {
          plate(2, [px, y + drop, pw, tall], art, {copy, alpha:live})
          line(px, y + drop, pw, 1, .5 * live)
          line(px, y + drop + tall - 1, pw, 1, .5 * live)
          line(copy ? px + pw : px - 4, y + drop, 4, tall, live)
        })
      }
      let sheet = print
      if (edge > 0) {
        // Finished, it goes back into the film, trimmed to the width of a frame there.
        const trim = (1 - cell[2] / cell[3] * .75) / 2 * fold
        sheet = print.map((v, k) => mix(v, cell[k], fold))
        plate(3, [sheet[0], sheet[1], sheet[2], sheet[3] * top / ROWS], [trim, 0, 1 - trim, top / ROWS])
      }
      const k = top / ROWS * (FALL.length - 1), i = Math.min(FALL.length - 2, Math.floor(k))
      const shown = ease(t, 2, 2.4)
      return {score:mix(FALL[i], FALL[i + 1], k - i), shown:shown * (wide ? 1 - ease(fold, .02, .28) : leave), told:shown * leave, named:[pair, ease(t, 1.6, 2.1) * leave, pair], from, print:sheet}
    }
  }
  Loom.LENGTH = LENGTH
  return Loom
})()
