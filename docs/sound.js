// Every sound here is synthesized. The browser keeps the page silent until the first click or key press.
// The moths and the room are the page's own sounds; blood_sfx.wasm (blood-lang.org, MIT, in synth.js) voices the rare reese sub under damage and machine moments.
const Sound = (() => {
  const GAP = {tick:16, thunk:24, boom:60, sweep:80, flutter:60, lane:40}, last = {}

  let ac, squeeze, meter, out, room, tail, hiss, clip, wasm, weave, weaveWatch
  const bufs = new Map(), wave = new Float32Array(1024)
  const NOTES = [.5, .5946, .6674, .7492, .8909, 1, 1.1225, 1.1892, 1.3348, 1.4983, 1.6818]
  let heat = 0, lastHit = -1e9, on = true
  try { on = localStorage.lacraSound !== 'off' } catch {}

  const bytes = Uint8Array.from(atob(SYNTH), c => c.charCodeAt(0))
  WebAssembly.instantiate(bytes, {}).then(({instance}) => wasm = instance.exports).catch(() => {})

  const gain = (value, to) => {
    const g = ac.createGain()
    g.gain.value = value
    if (to) g.connect(to)
    return g
  }
  function wire() {
    out = gain(.48, squeeze)
    room = ac.createConvolver()
    room.buffer = tail
    room.connect(gain(.5, out))
    dispatchEvent(new Event('soundstart'))
  }
  function wake() {
    // Pressing a mouse button counts as permission for sound, but a finger's only counts once it lifts.
    if (navigator.userActivation?.hasBeenActive === false) return
    if (ac) { ac.resume(); return }
    ac = new AudioContext()
    // Zero-latency soft ceiling: exact unity below 0.72 so nothing pumps or jumps on rapid presses, and stacks never clip.
    const ceil = new Float32Array(2049)
    for (let i = 0; i < ceil.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x)
      ceil[i] = a <= .72 ? x : Math.sign(x) * (.72 + .22 * Math.tanh((a - .72) / .22))
    }
    squeeze = ac.createWaveShaper()
    squeeze.curve = ceil
    meter = ac.createAnalyser()
    meter.fftSize = 1024
    squeeze.connect(meter).connect(ac.destination)
    hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
    const h = hiss.getChannelData(0)
    for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1
    // A short dark room: noise that fades and loses its top end.
    tail = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = tail.getChannelData(c)
      let low = 0
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length
        low += (Math.random() * 2 - 1 - low) * (.5 - .44 * t)
        d[i] = low * (1 - t) ** 4
      }
    }
    clip = new Float32Array(1025)
    for (let i = 0; i < clip.length; i++) clip[i] = Math.tanh((i / 512 - 1) * 1.65)
    if (on) wire()
  }
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, wake, {capture:true, passive:true})
  // A silent page still keeps the phone's sound hardware running, so it stops when nobody's looking.
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume() })
  // The first press asks for its own sound before the browser has finished starting, and hears it a moment later.
  const live = () => on && !!ac
  const ready = kind => {
    if (!live()) return false
    const now = performance.now()
    if (now - (last[kind] ?? -1e9) < GAP[kind]) return false
    last[kind] = now
    if (!out) wire()
    return true
  }
  function damp(step) {
    const now = performance.now()
    heat = Math.min(1, heat * Math.exp((lastHit - now) / 700) + step)
    lastHit = now
    return 1 - .45 * Math.max(0, heat - .4)
  }
  function voice(level, length, pan, wet, attack = .002) {
    const g = ac.createGain(), p = ac.createStereoPanner(), t = ac.currentTime
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t + attack)
    g.gain.exponentialRampToValueAtTime(.0005, t + length)
    p.pan.value = clamp(pan, -1, 1)
    g.connect(p).connect(out)
    if (wet) p.connect(gain(wet, room))
    return g
  }
  function tone(from, to, drop, length, level, pan = 0, wet = 0) {
    const o = ac.createOscillator(), t = ac.currentTime
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + drop)
    o.connect(voice(level, length, pan, wet))
    o.start(t); o.stop(t + length)
  }
  function air(type, hz, q, length, level, pan = 0, wet = 0, attack) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter()
    s.buffer = hiss
    f.type = type; f.frequency.value = hz; f.Q.value = q
    s.connect(f).connect(voice(level, length, pan, wet, attack))
    s.start(ac.currentTime, Math.random()); s.stop(ac.currentTime + length)
    return f
  }
  // Renders and caches a blood_sfx.wasm reese-sub cue (bank 4: 1=copy, 2=drop) by kind and pitch.
  function reeseHit(kind, pitch, peak, level, wet, rate = 1) {
    if (!wasm) return
    const key = kind + ':' + pitch
    let buf = bufs.get(key)
    if (!buf) {
      const sr = ac.sampleRate || 48000, frames = Math.round(sr * .142), bytes = frames * 4
      const ptr = wasm.blood_alloc(bytes, 4)
      wasm.blood_sfx_render(ptr, frames, sr, (4 << 3) | kind, pitch, .2917)
      const view = new Float32Array(wasm.memory.buffer, ptr, frames)
      let max = 0
      for (let i = 0; i < frames; i++) max = Math.max(max, Math.abs(view[i]))
      const scale = max > 1e-5 ? peak / max : 1, pcm = new Float32Array(frames)
      for (let i = 0; i < frames; i++) pcm[i] = view[i] * scale
      wasm.blood_free(ptr, bytes)
      buf = ac.createBuffer(1, frames, sr)
      buf.copyToChannel(pcm, 0)
      bufs.set(key, buf)
    }
    const src = ac.createBufferSource(), g = gain(level, out)
    src.buffer = buf
    src.playbackRate.value = rate
    src.connect(g)
    g.connect(gain(wet, room))
    src.start(ac.currentTime)
  }
  // One short reese-sub synth note: two detuned saws and a sub sine through a low-pass that snaps shut.
  function synth(hz, length, level, cut, cutEnd, pan = 0, wet = .18, sub = .3, q = 1.6) {
    const t = ac.currentTime, f = ac.createBiquadFilter(), shaper = ac.createWaveShaper()
    f.type = 'lowpass'; f.Q.value = q
    f.frequency.setValueAtTime(cut, t)
    f.frequency.exponentialRampToValueAtTime(cutEnd, t + Math.min(length * .7, .18))
    shaper.curve = clip
    f.connect(shaper).connect(voice(level, length, pan, wet, .004))
    for (const [type, freq, cents, amp] of [['sawtooth', hz, -12, .42], ['sawtooth', hz, 12, .42], ['sine', hz * .5, 0, sub]]) {
      if (!amp) continue
      const o = ac.createOscillator()
      o.type = type; o.frequency.value = freq; o.detune.value = cents
      o.connect(gain(amp, f))
      o.start(t); o.stop(t + length + .02)
    }
  }
  function stopLoom(cut = false) {
    clearTimeout(weaveWatch); weaveWatch = 0
    if (!weave || !ac) return
    const w = weave, t = ac.currentTime
    weave = null
    w.g.gain.cancelScheduledValues(t)
    w.g.gain.setTargetAtTime(0, t, cut ? .003 : .035)
    w.f.frequency.setTargetAtTime(100, t, cut ? .003 : .04)
    const end = t + (cut ? .02 : .24)
    for (const o of w.oscs) o.stop(end)
  }

  return {
    get on() { return on },
    get live() { return live() },
    /** How loud the page is right now, from 0 to 1. */
    get level() {
      if (!live()) return 0
      meter.getFloatTimeDomainData(wave)
      return Math.min(1, Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) * 5)
    },
    toggle() {
      on = !on
      if (!on) {
        stopLoom(true)
        if (out && ac) {
          const old = out, oldRoom = room, t = ac.currentTime
          out = room = null
          old.gain.cancelScheduledValues(t)
          old.gain.setValueAtTime(old.gain.value, t)
          old.gain.linearRampToValueAtTime(0, t + .004)
          setTimeout(() => { old.disconnect(); oldRoom.disconnect() }, 25)
        }
      } else if (ac && !out) wire()
      try { localStorage.lacraSound = on ? 'on' : 'off' } catch {}
    },
    /** A furry body hitting wood; `weight` adds a low reese-sub thump when a press judges damage. */
    thunk(pitch = 1, pan = 0, level = 1, weight = false) {
      if (!ready('thunk')) return
      const l = .38 * level * damp(.08), p = clamp(pitch || 1, .45, 2)
      tone(210 * pitch, 62 * pitch, .055, .26, .85 * l, pan, .35)
      const h = .22 * l
      tone(505 * pitch, 330 * pitch, .03, .07, .81 * h, pan, .3)
      tone(1515 * pitch, 990 * pitch, .03, .07, .09 * h, pan, .3)
      air('lowpass', 420, .7, .09, .8 * l, pan, .3)
      air('bandpass', 2600, 1.2, .014, .35 * l, pan)
      if (weight) reeseHit(2, NOTES.reduce((a, b) => Math.abs(Math.log(p / b)) < Math.abs(Math.log(p / a)) ? b : a), .34, 1.8 * l, .2)
    },
    /** The heavy one: dark room body, plus the reese sub under damage and C++'s landing. */
    boom(level = 1, dry = false) {
      if (!ready('boom')) return
      stopLoom()
      const l = clamp(level, 0, 1.2)
      tone(118, 31, .22, dry ? 1.5 : 1.05, (dry ? 1.1 : .85) * l, 0, dry ? .8 : .5)
      const h = (dry ? .55 : .35) * l
      tone(236, 58, .1, .35, .81 * h, 0, dry ? .8 : .4)
      tone(708, 174, .1, .35, .09 * h, 0, dry ? .8 : .4)
      air('lowpass', 240, .8, .42, (dry ? 1.3 : .95) * l, 0, dry ? 1 : .55)
      air('bandpass', 1500, .8, .03, .45 * l, 0, .6)
      if (!dry) reeseHit(1, .8909, .42, 1.65 * l, .25, .78)
    },
    /** Inside frame 58: two low saws (original and copy) humming in unison on the sky and pulling sour as the score falls. */
    loom(score, time) {
      if (!live() || time < 1.35 || time > 11.95) { stopLoom(); return }
      if (!out) wire()
      clearTimeout(weaveWatch)
      weaveWatch = setTimeout(() => stopLoom(), 140)
      const t = ac.currentTime
      if (!weave) {
        const f = ac.createBiquadFilter(), shaper = ac.createWaveShaper(), g = gain(0, out)
        f.type = 'lowpass'; f.frequency.value = 145; f.Q.value = 1.5
        shaper.curve = clip
        f.connect(shaper).connect(g)
        g.connect(gain(.14, room))
        const oscs = [['sawtooth', 73.42, .42], ['sawtooth', 73.86, .42], ['sine', 36.71, .55]].map(([type, hz, amp]) => {
          const o = ac.createOscillator()
          o.type = type; o.frequency.value = hz
          o.connect(gain(amp, f))
          o.start(t)
          return o
        })
        weave = {o1:oscs[0], o2:oscs[1], sub:oscs[2], f, g, oscs}
      }
      // How far the two pictures disagree: 0 on the sky (score ~95), 1 at -127.
      const bad = clamp((95 - score) / 222, 0, 1)
      const hold = ease(time, 9.6, 11.1), fold = ease(time, 11.15, 11.9)
      const root = 73.42 * (1 - .04 * bad)
      // Original holds D2; copy drifts up into a sour minor-second rub as the red seam widens.
      const copy = root * (1.006 + .068 * bad ** 1.15)
      const cut = mix(150 + 180 * bad, 130, hold * .7) * (1 - .35 * fold)
      const level = (.16 + .16 * bad) * ease(time, 1.35, 2.2) * (1 - .3 * hold) * (1 - .75 * fold)
      weave.o1.frequency.setTargetAtTime(root, t, .06)
      weave.o2.frequency.setTargetAtTime(copy, t, .06)
      weave.sub.frequency.setTargetAtTime(root * .5, t, .06)
      weave.f.frequency.setTargetAtTime(cut, t, .06)
      weave.g.gain.setTargetAtTime(level, t, .05)
    },
    /** One step of the eight-thread pulse: eight D-minor pentatonic notes, quiet behind the code and clearer on the followed lane. */
    lane(who, focus = false) {
      if (!ready('lane')) return
      const hz = [220, 196, 174.61, 146.83, 130.81, 110, 98, 73.42][who] ?? 146.83
      const pan = (who / 7 - .5) * .36
      if (focus) synth(hz, .18, .125, 980, 230, pan * .5, .22, .32, 1.6)
      else synth(hz, .11, .06, 660, 200, pan, .14, .14, 1.4)
    },
    /** Wings: air chopped at the rate they beat. */
    flutter(pan = 0, level = 1, length = .55, rate = 24) {
      if (!ready('flutter')) return
      const f = air('bandpass', 620, .8, length, .63 * level, pan, .3, length * .35), lfo = ac.createOscillator()
      lfo.frequency.value = rate
      lfo.connect(gain(420, f.frequency))
      lfo.start(); lfo.stop(ac.currentTime + length)
    },
    /** The scan line passing down a picture. */
    sweep() {
      if (!ready('sweep')) return
      const f = air('bandpass', 2600, 2.2, .62, .23, 0, .4, .12)
      f.frequency.exponentialRampToValueAtTime(420, ac.currentTime + .6)
    },
    tick(pitch = 1, level = 1, pan = 0) {
      if (!ready('tick')) return
      const l = .36 * level * damp(.08)
      air('bandpass', 3100 * pitch, 3, .018, .5 * l, pan)
      tone(1250 * pitch, 700 * pitch, .012, .025, .1 * l, pan)
    }
  }
})()
if ($('sound')) {
  // The button shows whether there's sound, not whether it's wanted. A press that started the sound doesn't also turn it off.
  const button = $('sound'), show = () => button.setAttribute('aria-pressed', Sound.live)
  let heard = false
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => heard = button.getAttribute('aria-pressed') === 'true', true)
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, show, true)
  button.onclick = () => {
    if (heard || !Sound.on) Sound.toggle()
    show()
    if (Sound.live) Sound.thunk()
  }
  // It lights up when the first sound reaches it, and from then on glows a little with whatever is playing.
  if (!calm) {
    let lit = 0, glow = 0, shown = 0
    addEventListener('soundstart', () => lit = performance.now() / 1000, {once:true})
    whileSeen(button, (dt, t) => {
      const level = Sound.level * .5
      glow = Sound.live ? Math.max(approach(glow, level, dt, level > glow ? 30 : 5), lit && ease(t - lit, .12, .3) * Math.exp(-Math.max(0, t - lit - .45) * 2.2)) : 0
      const now = Math.round(glow * 50) / 50
      if (now !== shown) button.style.setProperty('--glow', shown = now)
    })
  }
}
