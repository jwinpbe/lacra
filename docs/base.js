// What every part of the page uses.
const $ = id => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const desktop = matchMedia('(min-width: 861px)')
const roomy = matchMedia('(min-width: 861px) and (min-height: 560px)')
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const mix = (a, b, u) => a + (b - a) * u
/** Eases `from` towards `to` at `rate` per second, or jumps straight there under calm. */
const approach = (from, to, dt, rate) => calm ? to : mix(from, to, 1 - Math.exp(-dt * rate))
/** Slow at both ends: of 0 to 1, or of whatever `v` does between `from` and `to`. */
const smooth = u => u * u * (3 - 2 * u)
const ease = (v, from, to) => smooth(clamp((v - from) / (to - from), 0, 1))
/** A smooth line through points that rise from left to right. It never dips between two of them, and it's level outside them. With `flat`, it leaves and arrives level too. */
function curve(points, flat = false) {
  const steep = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]))
  const lean = points.map((_, i) => i && i < steep.length ? steep[i - 1] * steep[i] > 0 ? 2 * steep[i - 1] * steep[i] / (steep[i - 1] + steep[i]) : 0 : flat ? 0 : steep[i ? i - 1 : 0] ?? 0)
  return x => {
    const i = points.findIndex(p => p[0] >= x)
    if (i < 1) return points.at(i)[1]
    const [a, y] = points[i - 1], [b, z] = points[i], w = b - a, u = (x - a) / w, v = 1 - u
    return y * v * v * (1 + 2 * u) + z * u * u * (1 + 2 * v) + w * u * v * (v * lean[i - 1] - u * lean[i])
  }
}
/** Plays an element's CSS animation from the start. */
const restart = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name) }
/** A score as people read it: a whole number with a real minus. Adding 0 drops the sign of -0. */
const points = n => String(Math.round(n) + 0).replace('-', '−')

/** The page's colours, from the top of style.css, for what is drawn on a canvas. */
const TONE = Object.fromEntries(['ink', 'paper', 'dim', 'rest', 'red', 'fresh', 'blood', 'pool'].map(name => [name, getComputedStyle(document.documentElement).getPropertyValue('--' + name)]))

/** The WebAssembly module in a script. A page opened from disk can't fetch a file, so web/build.sh puts each one in a string. */
let MODULE
const wasm = src => new Promise((done, fail) => {
  const script = document.createElement('script')
  script.src = src
  script.onload = () => {
    const text = atob(MODULE)
    MODULE = null
    done(WebAssembly.compile(Uint8Array.from(text, c => c.charCodeAt(0))))
  }
  script.onerror = fail
  document.head.append(script)
})

const pointer = {x:innerWidth / 2, y:innerHeight * .4}
addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY }, {passive:true})

/** Calls turn(whether an element is in view) when that changes. It's out of view once its page is only a sliver at the edge of the window, whatever hangs over from it. Returns stop(). */
function inView(el, turn) {
  const page = el.closest('.page'), sees = [false, !page]
  let was = false
  // An element that only touches the edge of the window counts as in it for the browser.
  const eyes = [[el, '-1px 0px'], [page, '-12% 0px']].map(([target, rootMargin], i) => {
    const eye = new IntersectionObserver(([e]) => {
      sees[i] = e.isIntersecting
      if (was !== (was = sees[0] && sees[1])) turn(was)
    }, {rootMargin})
    if (target) eye.observe(target)
    return eye
  })
  return () => eyes.forEach(eye => eye.disconnect())
}
/** Calls draw(seconds since the last frame, seconds on the page) while the element is in view. Returning false stops it. */
function whileSeen(el, draw) {
  let id = 0, last = 0
  const stop = inView(el, seen => {
    cancelAnimationFrame(id)
    if (seen) { last = performance.now(); id = requestAnimationFrame(tick) }
  })
  const tick = now => {
    const go = draw(Math.min(.05, (now - last) / 1000), now / 1000)
    last = now
    if (go === false) stop()
    else id = requestAnimationFrame(tick)
  }
}
/** A 2D canvas kept crisp for its box: calls draw(c, w, h, dt, t, {resized, dirty}) while in view and returning true. Returns wake() to redraw on demand. */
function surface(canvas, draw, cap = 2) {
  const c = canvas.getContext('2d')
  let w = 0, h = 0, dpr = 0, seen = false, resized = true, dirty = true, id = 0, last = 0
  const fit = () => {
    const nw = canvas.clientWidth, nh = canvas.clientHeight, k = Math.max(devicePixelRatio, 1)
    if (!nw || !nh) return false
    if (nw !== w || nh !== h || k !== dpr) { w = nw; h = nh; dpr = k; resized = dirty = true }
    fitCanvas(canvas, w, h, cap, c)
    return true
  }
  const tick = now => {
    id = 0
    if (!seen || !fit()) return
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0, state = {resized, dirty}
    resized = dirty = false
    last = now
    if (draw(c, w, h, dt, now / 1000, state)) id = requestAnimationFrame(tick)
    else last = 0
  }
  const wake = () => {
    dirty = true
    if (seen && !id) { last ||= performance.now(); id = requestAnimationFrame(tick) }
  }
  new ResizeObserver(() => {
    if (!seen) { resized = dirty = true; return }
    if (fit() && resized) { cancelAnimationFrame(id); id = 0; last = 0; tick(performance.now()) }
  }).observe(canvas)
  inView(canvas, now => {
    seen = now
    if (!seen) { cancelAnimationFrame(id); id = 0; last = 0 }
    else if (!id) { last = performance.now(); id = requestAnimationFrame(tick) }
  })
  return wake
}
/** The line that passes down whatever is being read. Returns a function that puts it at x, y, that wide. */
function reader(parent) {
  const el = parent.appendChild(document.createElement('i'))
  el.className = 'reader'
  return (x, y, width, alpha) => {
    el.style.opacity = alpha
    el.style.width = width + 'px'
    el.style.transform = `translate(${x - width / 2}px,${y}px)`
  }
}
/** Sweeps a reading line for `time` ms (or at once under calm), calling step(u, s, y) each frame. Returns a stop function. */
function sweep(line, time, up, step) {
  let id = 0
  const t0 = performance.now(), dur = calm ? 0 : time, tall = line?.parentNode.clientHeight
  const tick = now => {
    const u = dur ? clamp((now - t0) / dur, 0, 1) : 1, s = smooth(u), y = up ? 1 - s : s
    if (line) { line.style.transform = `translateY(${y * tall}px)`; line.style.opacity = u < 1 ? 1 : 0 }
    step(u, s, y)
    if (u < 1) id = requestAnimationFrame(tick)
  }
  tick(t0)
  return () => cancelAnimationFrame(id)
}
/** Page pixels to a canvas's own, even if the browser has scaled it. */
function local(canvas, x, y) {
  const r = canvas.getBoundingClientRect()
  return [(x - r.left) * canvas.clientWidth / r.width, (y - r.top) * canvas.clientHeight / r.height]
}
/** Sizes a canvas for sharp screens without crossing 4096 pixels, and scales a 2D context to match. Returns the scale. */
function fitCanvas(canvas, w, h, cap = 2, ctx) {
  if (!w || !h) return 0
  const k = Math.min(cap, Math.max(devicePixelRatio, 1), 4096 / w, 4096 / h)
  const pw = Math.round(w * k), ph = Math.round(h * k)
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph }
  if (ctx && w && h) ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0)
  return k
}
/** A WebGL program and where its uniforms are. */
function program(gl, vertex, fragment) {
  const prog = gl.createProgram(), u = {}
  for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
    const {name} = gl.getActiveUniform(prog, i)
    u[name] = gl.getUniformLocation(prog, name)
  }
  return {prog, u}
}
/** Uploads an image or canvas as a mipmapped WebGL2 texture. */
function glTex(gl, src, clampEdge = false) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  if (clampEdge) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
}
/** An exclusive row of buttons. A radiogroup gets arrow/Home/End keys, aria-checked and one Tab stop; other rows get aria-pressed. With `onPick(button, index, quiet)`, clicks choose too. Returns choose(buttonOrIndex, quiet). */
function radios(row, onPick) {
  const group = row.getAttribute('role') === 'radiogroup'
  const items = () => [...row.children].filter(el => el.tagName === 'BUTTON')
  const choose = (target, quiet = false) => {
    const all = items(), chosen = typeof target === 'number' ? all[target] : target
    if (!chosen) return
    for (const b of all) {
      b.setAttribute(group ? 'aria-checked' : 'aria-pressed', b === chosen)
      if (group) b.tabIndex = b === chosen ? 0 : -1
    }
    onPick?.(chosen, all.indexOf(chosen), quiet)
  }
  if (group) row.onkeydown = e => {
    const all = items(), step = {ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1}[e.key]
    const next = step ? all.at((all.findIndex(b => b.tabIndex === 0) + step) % all.length) : e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : null
    if (!next) return
    e.preventDefault()
    next.focus()
    next.click()
  }
  if (onPick) row.onclick = e => {
    const b = e.target.closest('button')
    if (b && b.parentNode === row) choose(b, false)
  }
  return choose
}
// For whoever opens the console.
console.log(`%c
▀██▄▄                              ▄▄██▀
 ▀█████▄▄                      ▄▄█████▀
  ██████████▄▄            ▄▄██████████
   █████████████▄      ▄█████████████
   ▀██████▄▀▀█████    █████▀▀▄██████▀
    ███████▄  ▀████  ████▀  ▄███████
     ▀█████████████▄▄█████████████▀
        ▀▀▀██████████████████▀▀▀
        ▄▄▄▄█████████████████▄▄▄
       ██████████████████████████
        ████████████████████████
         ██████████████████████
          ▀████▀  ▀██▀  ▀████▀
           ▀▀      ██      ▀▀
                   ▀▀

%cLacra, the eyes of Blood
https://github.com/jwinpbe/lacra`, 'color:#c0121c;line-height:1', '')
