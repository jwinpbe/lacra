// A small WebGL2 moth: two pairs of hinged wings, a body, and the dust it sheds.
const {WEBGL, moths, wingsReady, DRIFT, PAPER, RED, COPPER, DUST, EYES, lids, glance, turnTo} = (() => {
  // The moth's sheets, hindmost first: the left edge and width of each in moth units, how far it is from there to its place in the
  // 1024-unit drawing, and its eye. Its mesh follows the outline of the drawing: `top` and `foot` are where it starts and ends on
  // lines as far apart as each other.
  const SHEETS = [
    {x:-14, w:346, by:[550, 84], eye:[153, 186],
      top:[134, -2, -5, -7, -11, -14, -17, -20, -24, -27, -32, -36, -41, -47, -53, -60, -69, -73, -73, -73, -58, -51, -44, -37, -32, -26, -20, 34, 95],
      foot:[134, 308, 317, 322, 330, 342, 352, 352, 352, 347, 346, 347, 334, 323, 321, 317, 311, 301, 299, 298, 290, 267, 263, 252, 229, 222, 218, 143, 95]},
    {x:-4, w:536, by:[4, 312], eye:[233, -75],
      top:[-41, -95, -129, -144, -161, -177, -190, -198, -205, -213, -222, -231, -239, -245, -252, -256, -261, -267, -274, -280, -286, -289, -293, -299, -305, -312, -312, -312, -310],
      foot:[-37, -15, 10, 63, 141, 144, 147, 151, 155, 164, 164, 164, 145, 141, 136, 112, 100, 88, 63, 50, 32, -7, -34, -78, -121, -149, -193, -234, -290]},
    {x:-212, w:424, by:[212, 752],
      top:[-271, -271, -271, -258, -228, -184, -124, -184, -228, -258, -271, -271, -271],
      foot:[-252, -241, -224, -196, 17, 250, 251, 251, 21, -196, -224, -243, -252]}
  ]
  const EYES = [SHEETS[1].eye, SHEETS[0].eye]
  // What Night.moth() says about a moth, for every program alike.
  const SAYS = new Float32Array(28), SAID = `
  uniform vec4 m[7];
  #define pos m[0].xy
  #define view m[0].zw
  #define rest m[1].x
  #define beat m[1].y
  #define phase m[1].z
  #define size m[1].w
  #define spin m[2].xyz
  #define alpha m[2].w
  #define tint m[3].rgb
  #define grey m[3].w
  #define lids m[4]
  #define look m[5].xyz
  #define shot m[5].w
  #define reveal m[6].x
  #define was m[6].y
  #define now m[6].z`
  const mothVert = `#version 300 es
  layout(location = 0) in vec2 p; layout(location = 1) in vec2 uv; layout(location = 2) in float side; layout(location = 3) in float layer;${SAID}
  out vec2 q; out vec2 t; out float fold; flat out vec2 eye; flat out float lid; flat out float way;
  void main() {
    vec3 v = vec3(p, 0.);
    fold = 0.;
    if (layer < 1.5) {
      // Each strip of wing lags the strip nearer the body, so the wing bends as it beats.
      float d = max(0., abs(p.x) - 8.);
      float a = rest + beat * sin(phase - d * .0021 - layer * .45 - p.y * .0006);
      v = vec3(side * (8. + d * cos(a)), p.y, d * sin(a));
      fold = sin(a);
    }
    float cy = cos(spin.y), sy = sin(spin.y), cx = cos(spin.x), sx = sin(spin.x), cz = cos(spin.z), sz = sin(spin.z);
    v = vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy);
    v = vec3(v.x, v.y * cx - v.z * sx, v.y * sx + v.z * cx);
    v = vec3(v.x * cz - v.y * sz, v.x * sz + v.y * cz, v.z);
    float w = 1500. / max(300., 1500. - v.z);
    vec2 s = (pos + v.xy * w * size) / view * 2. - 1.;
    gl_Position = vec4(s.x, -s.y, 0., 1.);
    q = vec2(abs(p.x), p.y); t = uv;
    // Both wings share one sheet, so the gaze is mirrored on the left.
    way = side; eye = layer < .5 ? vec2(${EYES[0]}) : vec2(${EYES[1]});
    lid = lids[(layer < .5 ? 2 : 0) + (side > 0. ? 1 : 0)];
  }`
  // Most of a moth is only its drawing, so the eyes have a program of their own, for the piece of each wing they are on.
  const printFrag = `#version 300 es
  precision highp float;
  in vec2 q; in vec2 t; in float fold; uniform sampler2D art;${SAID}
  out vec4 o;
  vec4 print(vec4 c) {
    c.rgb *= 1. - .63 * abs(fold);
    c.rgb = mix(c.rgb, tint * dot(c.rgb, vec3(.45, .42, .13)), grey);
    // A line passes down the moth. Below it the print is as bright as it was, above it as it is now.
    return c * mix(now, was, smoothstep(reveal, reveal + 1.5, q.y)) * alpha;
  }`
  const wingFrag = printFrag + `
  void main() { o = print(texture(art, t, -.6)); }`
  const eyeFrag = printFrag + `
  uniform sampler2D veins; flat in vec2 eye; flat in float lid; flat in float way;
  void main() {
    vec2 off = vec2(0.); float vein = 0., white = 0., skin = 0.; vec3 hide = vec3(0.);
    // The iris slides inside its black ring. Closing the eye flattens it.
    vec2 e = q - eye; float r = length(e * vec2(1., 1.13));
    if (r < 60.) {
      vec2 s = e - look.xy * vec2(way, 1.) * smoothstep(60., 38., r);
      if (look.z < 1.) {
        s.y /= max(.04, look.z);
        if (length(s * vec2(1., 1.13)) > 57.) s = vec2(0., -45.);
      }
      off = (s - e) / 1024.;
      // The white of the eye, specked like the wings, and the vessels that creep in over it from the rim, shot saying how far.
      white = smoothstep(37.5, 39., length(s * vec2(1., 1.13))) * smoothstep(58.5, 57.5, r) * look.z;
      vec2 cell = floor(e / 1.7), v = texture(veins, e * vec2(1., 1.13) / 118. + .5).rg;
      vein = v.r * smoothstep(shot + .02, shot - .1, v.g / max(v.r, .01)) * step(.01, v.r) * white;
      white *= 1. - step(.93 - .3 * smoothstep(50., 58., r), fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5)) * .9;
      // The lids of a sleeper turn over the ball and meet below its middle, in a line of ink with lashes.
      if (lid > 0.) {
        float ball = sqrt(max(0., 3364. - e.x * e.x)), y = e.y * 1.13, upper = y - ball * mix(-1.05, .45, lid), gap = min(upper, ball * mix(1.05, .41, lid) - y);
        float thin = upper / (15. * smoothstep(.6, 1., lid) + .01), lash = smoothstep(.5, -.5, abs(fract((e.x - upper * e.x * .012) / 13.) - .5) * 13. - 2.6 * (1. - thin)) * step(0., upper) * step(thin, 1.);
        float speck = step(.9 - .5 * smoothstep(44., 58., r), fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5));
        hide = mix(vec3(.69, .07, .1), vec3(.055), max(lash, max(speck, smoothstep(-6., -5., gap))));
        skin = max(lash, smoothstep(.5, -.5, gap)) * smoothstep(58.5, 57.5, r);
      }
    }
    vec4 c = texture(art, t + off, -.6);
    c.rgb = mix(c.rgb, vec3(.95, .93, .87) * c.a, white);
    c.rgb = mix(c.rgb, vec3(.75, .05, .08) * c.a, vein);
    o = print(vec4(mix(c.rgb, hide * c.a, skin), c.a));
  }`
  const shadeFrag = `#version 300 es
  precision highp float;
  in vec2 t; uniform sampler2D art;${SAID}
  out vec4 o;
  void main() { o = vec4(vec3(.03), 1.) * texture(art, t, -.6).a * alpha; }`
  const dustVert = `#version 300 es
  in vec2 p; in float size; in vec4 tint; uniform vec2 view; uniform float dpr; out vec4 c; out float wide;
  void main() { vec2 s = p / view * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.); wide = size * dpr; gl_PointSize = wide + 2.; c = tint; }`
  const dustFrag = `#version 300 es
  precision mediump float; in vec4 c; in float wide; out vec4 o;
  void main() { float a = c.a * clamp(wide * .5 - length(gl_PointCoord - .5) * (wide + 2.) + .5, 0., 1.); o = vec4(c.rgb * a, a); }`

  const PAPER = [.953, .929, .875], RED = [1, .19, .18], COPPER = [.8, .47, .29]
  // What each moth sheds. Blood throws bright scales, C++ drops pale ash that hangs in the air, and Rust flakes.
  const DUST = {
    blood:{tints:[RED, PAPER], size:[.8, 3], fall:60, fade:[.5, 1.4], speed:1},
    cpp:{tints:[[.62, .6, .57], [.36, .35, .33], [.8, .78, .74]], size:[1.4, 4.2], fall:26, fade:[.25, .6], speed:.6},
    rust:{tints:[COPPER, [.58, .29, .15], [.93, .62, .38]], size:[1, 3.4], fall:190, fade:[.6, 1.3], speed:.9}
  }
  const DARK = .11
  let vessels
  const wingsReady = new Promise(done => { const i = new Image(); i.onload = () => done(i); i.src = WINGS })
  // Half the print each way, for moths under 700 pixels across: the graphics card would shrink it that far anyway, from four times the memory.
  let half
  const halved = img => {
    if (!half) {
      half = document.createElement('canvas')
      half.width = half.height = 1024
      const pen = half.getContext('2d')
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(img, 0, 0, 1024, 1024)
    }
    return half
  }

  class Night {
    /** `large` is for a canvas whose moth fills a big window. */
    constructor(canvas, large) {
      this.canvas = canvas
      this.large = large && Math.min(screen.width, screen.height) > 500
      this.dust = []
      this.ready = this.start(canvas)
      this.fit()
      this.stale = true
      new ResizeObserver(() => this.fit()).observe(canvas, {box:'border-box'})
    }
    start(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', {premultipliedAlpha:true, antialias:false})
      this.wing = program(gl, mothVert, wingFrag)
      this.eye = program(gl, mothVert, eyeFrag)
      this.shade = program(gl, mothVert, shadeFrag)
      this.specks = program(gl, dustVert, dustFrag)

      // Every line goes down in the same steps, with the eye between two of them.
      const verts = [], order = [], quads = {wing:[], eye:[]}
      this.parts = []
      SHEETS.forEach(({x, w, by, eye, top, foot}, i) => {
        const layer = [1, 0, 2][i], wide = w / (top.length - 1), rows = 8
        for (const side of eye ? [-1, 1] : [1]) top.forEach((from, n) => {
          const X = x + n * wide, to = foot[n], a = verts.length / 6
          const [upper, lower] = [-54, 54].map(d => clamp((eye ? eye[1] : 0) + d, from, to))
          for (const [y, end, steps] of [[from, upper, 3], [upper, lower, 2], [lower, to, 3], [to, to, 1]]) for (let j = 0; j < steps; j++) {
            const Y = mix(y, end, j / steps)
            verts.push(side * X, Y, (X + by[0]) / 1024, (Y + by[1]) / 1024, side, layer)
          }
          if (n) for (let j = a; j < a + rows; j++) {
            const b = j - rows - 1, seen = eye && (j === a + 3 || j === a + 4) && X > eye[0] - 60 && X - wide < eye[0] + 60
            quads[seen ? 'eye' : 'wing'].push(b, j, b + 1, b + 1, j, j + 1)
          }
        })
        for (const kind of ['wing', 'eye']) if (quads[kind].length) {
          this.parts.push([this[kind], order.length, quads[kind].length])
          order.push(...quads[kind].splice(0))
        }
      })
      this.mesh = gl.createVertexArray()
      gl.bindVertexArray(this.mesh)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW)
      const attr = ({prog}, name, n, stride, at) => {
        const loc = gl.getAttribLocation(prog, name)
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, at)
      }
      attr(this.wing, 'p', 2, 24, 0); attr(this.wing, 'uv', 2, 24, 8)
      attr(this.wing, 'side', 1, 24, 16); attr(this.wing, 'layer', 1, 24, 20)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW)

      this.all = order.length

      this.points = gl.createVertexArray()
      gl.bindVertexArray(this.points)
      this.pointData = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pointData)
      attr(this.specks, 'p', 2, 28, 0); attr(this.specks, 'size', 1, 28, 8); attr(this.specks, 'tint', 4, 28, 12)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      return wingsReady.then(img => {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
        glTex(gl, this.large ? img : halved(img))
        const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
        if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4)
        gl.activeTexture(gl.TEXTURE1)
        vessels ??= Veins.sheet(Veins.grow(7, 17, .3), 512, 15)
        glTex(gl, vessels)
        gl.activeTexture(gl.TEXTURE0)
        gl.useProgram(this.eye.prog)
        gl.uniform1i(this.eye.u.veins, 1)
      })
    }
    fit() {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight
      if (!w || !h) return
      this.w = w
      this.h = h
      // The layout follows the window at once. The canvas only reallocates its pixels when the resizing stops.
      clearTimeout(this.settling)
      this.settling = setTimeout(() => this.stale = true, 150)
    }
    begin() {
      if (!this.w || !this.h) return
      const sharp = Math.min(2, devicePixelRatio), {gl} = this
      if (sharp !== this.sharp) { this.sharp = sharp; this.stale = true }
      // Resizing clears a canvas, so it waits for the frame that will redraw it.
      if (this.stale) {
        fitCanvas(this.canvas, this.w, this.h, sharp)
        // A browser short of memory gives a canvas fewer pixels than it asks for.
        this.dpr = gl.drawingBufferWidth / this.w
        this.stale = false
      }
      if (!gl.drawingBufferWidth || !gl.drawingBufferHeight) return
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    /** Draws one moth. Angles are radians; size 1 is 1032 pixels across. `lid` is how far each eye sleeps: hind left, hind right, fore left, fore right. */
    moth({x, y, size, rest = 0, beat = 0, phase = 0, pitch = 0, yaw = 0, roll = 0, look = [0, 0], open = 1, lid = [0, 0, 0, 0], shot = .8, grey = 0, tint = PAPER, shadow = 0, reveal = 999, was = DARK, now = 1, alpha = 1}) {
      const {gl} = this
      if (!gl.drawingBufferWidth || !gl.drawingBufferHeight) return
      SAYS.set([x, y, this.w, this.h, rest, beat, phase, size, pitch, yaw, roll, alpha, tint[0], tint[1], tint[2], grey, lid[0], lid[1], lid[2], lid[3], look[0], look[1], open, shot, reveal, was, now])
      gl.bindVertexArray(this.mesh)
      for (const {prog, u} of shadow ? [this.shade] : [this.eye, this.wing]) {
        gl.useProgram(prog)
        gl.uniform4fv(u['m[0]'], SAYS)
      }
      if (shadow) return gl.drawElements(gl.TRIANGLES, this.all, gl.UNSIGNED_SHORT, 0)
      for (const [{prog}, from, n] of this.parts) {
        gl.useProgram(prog)
        gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2)
      }
    }
    puff(x, y, n, reach, {tints, size, fall, fade, speed} = DUST.blood) {
      const from = ([a, b]) => a + Math.random() * (b - a)
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, v = (.25 + Math.random() ** 2) * reach * 2.4 * speed
        this.dust.push({x:x + Math.cos(a) * reach * .12, y:y + Math.sin(a) * reach * .1, vx:Math.cos(a) * v, vy:Math.sin(a) * v, size:from(size), tint:tints[Math.floor(Math.random() * tints.length)], fall, life:1, fade:from(fade)})
      }
    }
    /** Moves the dust on by dt seconds and draws it with any fixed specks. */
    specksAt(dt, fixed = []) {
      const out = []
      for (const s of fixed) out.push(s.x, s.y, s.size, ...(s.tint ?? PAPER), s.a)
      for (const d of this.dust) {
        const drag = Math.exp(-3.2 * dt)
        d.vx *= drag; d.vy = d.vy * drag + d.fall * dt
        d.x += d.vx * dt; d.y += d.vy * dt
        d.life -= d.fade * dt
        out.push(d.x, d.y, d.size, ...d.tint, Math.min(1, Math.max(0, d.life) * 2))
      }
      this.dust = this.dust.filter(d => d.life > 0)
      if (out.length) this.scatter(out)
    }
    /** Draws specks, each seven numbers: x, y, size, red, green, blue and alpha. */
    scatter(out) {
      const {gl} = this
      if (!gl.drawingBufferWidth || !gl.drawingBufferHeight) return
      gl.useProgram(this.specks.prog)
      gl.bindVertexArray(this.points)
      gl.uniform2f(this.specks.u.view, this.w, this.h)
      gl.uniform1f(this.specks.u.dpr, this.dpr)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pointData)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STREAM_DRAW)
      gl.drawArrays(gl.POINTS, 0, out.length / 7)
    }
  }

  // ---- Without WebGL ----
  // Some browsers have none, and some people block it. There the processor paints the same moths, with a program in Blood.
  const WEBGL = !!document.createElement('canvas').getContext('webgl2')

  /** The painter: moth/ as WebAssembly, with the print and the vessels in it. It's a megabyte, so only a browser that needs it loads it. */
  const Painter = {
    load: () => Painter.ready ??= wasm('painter.js').then(WebAssembly.instantiate).then(({exports:lib}) => {
      lib.__wasm_call_ctors()
      Painter.lib = lib
      const print = Uint8Array.from(atob(WINGS.split(',')[1]), c => c.charCodeAt(0))
      const vessels = new Float32Array(Veins.grow(7, 17, .3).flatMap(p => [p.x, p.y, p.nx, p.ny, p.width, p.age]))
      const file = Painter.room(print.length), lines = Painter.room(vessels.byteLength)
      new Uint8Array(lib.memory.buffer, file, print.length).set(print)
      new Float32Array(lib.memory.buffer, lines, vessels.length).set(vessels)
      Painter.handle = lib.moth_open(file, print.length, lines, vessels.length)
      lib.blood_free(file, print.length)
      lib.blood_free(lines, vessels.byteLength)
      Painter.words = Painter.room(4 * 65536)
    }),
    room: n => Painter.lib.blood_alloc(n, 16) >>> 0,
    /** Writes numbers where the painter can read them. */
    say(list, at) { new Float32Array(Painter.lib.memory.buffer, Painter.words + at * 4, list.length).set(list) },
    /** Pixels to paint on, `n` of them. */
    pixels(n) {
      if (n > Painter.most) {
        if (Painter.most) Painter.lib.blood_free(Painter.page, Painter.most * 4 + 16)
        Painter.most = n
        Painter.page = Painter.room(n * 4 + 16)
      }
      return Painter.page
    },
    most:0
  }
  // Specks for the night to draw in this frame: left, top, size and alpha.
  const DRIFT = []
  class Painted extends Night {
    start(canvas) {
      this.pen = canvas.getContext('2d')
      this.list = []
      this.dots = []
      // The part of the canvas that has pixels of its own. A browser copies all of them on every change, so there are no more than
      // the moths take up, and padding puts them in their place.
      this.part = {x:0, y:0, w:0, h:0}
      return Painter.load()
    }
    fit() {
      this.w = this.canvas.clientWidth
      this.h = this.canvas.clientHeight
    }
    begin() {
      this.dpr = Math.min(1.5, devicePixelRatio, 4096 / this.w, 4096 / this.h)
      this.list.length = this.dots.length = this.under = 0
      if (!this.waiting) queueMicrotask(() => this.waiting && this.show())
      this.waiting = true
    }
    moth({x, y, size, rest = 0, beat = 0, phase = 0, pitch = 0, yaw = 0, roll = 0, look = [0, 0], open = 1, lid = [0, 0, 0, 0], shot = .8, grey = 0, tint = PAPER, shadow = 0, reveal = 999, was = DARK, now = 1, alpha = 1}) {
      this.list.push(x, y, size, rest, beat, phase, pitch, yaw, roll, look[0], look[1], open, shot, grey, ...tint, shadow, reveal, was, now, alpha, ...lid)
    }
    specksAt(dt, fixed = []) {
      // Specks all over the window would need a canvas as big, and the night behind the page has one.
      if (fixed.length) {
        DRIFT.length = 0
        const top = this.canvas.getBoundingClientRect().top
        for (const {x, y, size, a} of fixed) DRIFT.push([x - size / 2, y + top - size / 2, size, a])
      }
      super.specksAt(dt)
    }
    scatter(out) {
      if (!this.list.length) this.under = out.length / 7
      this.dots.push(...out)
    }
    /** Paints what this frame asked for. */
    show() {
      this.waiting = false
      if (!this.w || !this.h) return
      const {lib, handle, words} = Painter, {list, dots, canvas, part} = this
      // A large moth that beats its wings is a blur anyway, so a sharp screen gets a pixel for every one of the page's.
      let beating = 0
      for (let i = 0; i < list.length; i += 26) if (Math.abs(list[i + 4]) > .15) beating += (list[i + 2] * 1032) ** 2
      const dpr = beating > 4e5 ? Math.min(1, this.dpr) : this.dpr
      for (let i = 0; i < list.length; i++) if (i % 26 < 3) list[i] *= dpr
      for (let i = 0; i < dots.length; i++) if (i % 7 < 3) dots[i] *= dpr
      const W = Math.floor(this.w * dpr), H = Math.floor(this.h * dpr)
      let left = 1e9, top = 1e9, right = -1e9, bottom = -1e9
      Painter.say(list, 4)
      if (lib.moth_pose(handle, words + 16, list.length, words, 4)) [left, top, right, bottom] = new Float32Array(lib.memory.buffer, words, 4)
      for (let i = 0; i < dots.length; i += 7) {
        const r = dots[i + 2] / 2 + 1
        left = Math.min(left, dots[i] - r); right = Math.max(right, dots[i] + r); top = Math.min(top, dots[i + 1] - r); bottom = Math.max(bottom, dots[i + 1] + r)
      }
      // A canvas that only reaches into the window with its edge needs no more than that.
      const from = -canvas.getBoundingClientRect().top, seen = Math.min(this.h, from + innerHeight) - Math.max(0, from)
      const [low, high] = seen < this.h / 4 ? [(from - 50) * dpr, (from + innerHeight + 50) * dpr] : [0, H]
      left = clamp(Math.floor(left), 0, W); right = clamp(Math.ceil(right), left, W)
      top = clamp(Math.floor(Math.max(top, low)), 0, H); bottom = clamp(Math.ceil(Math.min(bottom, high)), top, H)
      const w = right - left, h = bottom - top
      if (!w || !h) { if (this.shown) this.pen.clearRect(0, 0, part.w, part.h); this.shown = false; return }
      const loose = w > part.w || h > part.h || w * h < part.w * part.h * .5 || part.W !== W || part.H !== H
      if (loose || left < part.x || top < part.y || right > part.x + part.w || bottom > part.y + part.h) {
        if (loose) {
          part.w = Math.min(W, w + 32)
          part.h = Math.min(H, h + 32)
          canvas.width = part.w
          canvas.height = part.h
          Object.assign(part, {W, H})
        }
        part.x = clamp(left - (part.w - w >> 1), 0, W - part.w)
        part.y = clamp(top - (part.h - h >> 1), 0, H - part.h)
        canvas.style.boxSizing = 'border-box'
        canvas.style.padding = `${part.y / dpr}px ${this.w - (part.x + part.w) / dpr}px ${this.h - (part.y + part.h) / dpr}px ${part.x / dpr}px`
      }
      const n = part.w * part.h, page = Painter.pixels(n)
      Painter.say(dots, 0)
      lib.moth_paint(handle, words, dots.length, this.under, part.x, part.y, part.w, part.h, page, n * 4 + 16)
      this.pen.putImageData(new ImageData(new Uint8ClampedArray(lib.memory.buffer, page, n * 4), part.w, part.h), 0, 0)
      this.shown = true
    }
  }
  const moths = (canvas, large) => new (WEBGL ? Night : Painted)(canvas, large)

  // ---- What moths do ----
  /** Eyes open, with a quick blink every few seconds. */
  const lids = (t, seed) => {
    const at = (t + seed * 2.7) % (4.2 + seed % 3)
    return at < .17 ? Math.abs(1 - at / .085) : 1
  }
  /** How far an iris slides towards something dx, dy away: `most`, or less for what's nearer than `near`. */
  const glance = (dx, dy, most, near) => { const d = Math.hypot(dx, dy) || 1, k = most * Math.min(1, d / near) / d; return [dx * k, dy * k] }
  const turnTo = (look, to, dt) => { for (const i of [0, 1]) look[i] += (to[i] - look[i]) * Math.min(1, dt * 9) }
  return {WEBGL, moths, wingsReady, DRIFT, PAPER, RED, COPPER, DUST, EYES, lids, glance, turnTo}
})()
