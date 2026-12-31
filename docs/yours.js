// The visitor's own picture: what it has to score or fit in, the search for the copy that does, and the ruler they all stand on.
{
  const slab = $('slab'), stage = $('yours'), target = $('target'), number = $('goal'), save = $('save'), look = new Look(stage)
  const lines = Array.from({length:4}, () => reader(stage))
  const STALE = Symbol()
  // Everything about the open picture, and which of the files, searches and picks asked for is the latest.
  let picture = null, other = null, paired = null, opened = 0, asked = 0, picked = 0, painter = null, queue = Promise.resolve()
  // The question that's up, what each of them asks for, and the copy on show, if there is one.
  let ask = 'pair', shown = null, showing = 100, span = null
  const goal = {score:70, size:5e5}
  const moth = {drag:false, shy:-9, left:Infinity}
  const touch = matchMedia('(pointer: coarse)').matches

  const weigh = n => n >= 999500 ? (n / 1e6).toFixed(2) + ' MB' : (n < 9950 ? (n / 1000).toFixed(1) : Math.round(n / 1000)) + ' KB'
  // Rounded down, so a copy that just misses 70 doesn't say 70.
  const mark = copy => points(Math.floor(copy.score))
  const isScore = () => ask === 'score' || ask === 'pair'
  const current = () => ask === 'pair' ? (shown ? shown.score : 100) : (shown ? shown[ask] : goal[ask])
  const keepGoal = copy => { goal[ask] = ask === 'score' ? clamp(Math.floor(copy.score), 0, 100) : copy.size }
  const nudge = u => { target.value = clamp(u, 0, 1) * target.max; target.dispatchEvent(new Event('input')) }
  const emptyHint = () => ask === 'pair'
    ? (touch ? 'Tap the moth to pick two pictures to compare.\nIt stays on this device.' : 'Drop or paste two pictures to compare them.\nIt stays on this device.')
    : (touch ? 'Tap the moth and pick a picture to make smaller.\nIt stays on this device.' : 'Drop or paste a picture to make a smaller JPEG.\nIt stays on this device.')
  const openLabel = () => !picture ? (ask === 'pair' ? 'Open pictures' : 'Open a picture') : ask === 'pair' ? (other ? 'Open pictures' : 'Open copy') : 'Open another'
  const setTab = to => {
    ask = to
    slab.classList.toggle('pair', to === 'pair')
    for (const b of document.querySelectorAll('.asks button')) b.setAttribute('aria-pressed', String((b.id === 'pair' ? 'pair' : b.id === 'good' ? 'score' : 'size') === to))
  }
  /** Round n down to a 1, 2 or 5 step so the ruler's low end lands on a clean mark. */
  const floor125 = n => { const u = 10 ** Math.floor(Math.log10(n)), m = n / u; return u * (m < 2 ? 1 : m < 5 ? 2 : 5) }
  /** Fit the size ruler around the original and every scored or sampled copy, frozen until the next search settles. */
  function fit() {
    if (!picture) { span = null; return }
    const sizes = [...picture.tries.values()].filter(c => c.score !== null).map(c => c.size)
    if (shown) sizes.push(shown.size)
    const guided = picture.guide.map(c => c.size)
    const lo = Math.min(picture.bytes, ...sizes, ...guided)
    const hi = Math.max(picture.bytes, ...sizes)
    const least = Math.max(100, Math.min(floor125(lo * .7), floor125(hi / 2)))
    span = [least, Math.max(hi, least * 1.5)]
  }
  /** Files from the fitted low end up to the largest of the original and its scored copies. Before there's a picture, from 10 KB to 10 MB. */
  const range = () => picture ? (span ??= (fit(), span)) : [1e4, 1e7]
  const across = value => {
    const [least, most] = range()
    return clamp(isScore() ? value / 100 : Math.log(value / least) / Math.log(most / least), 0, 1)
  }

  /** News goes under the moth until there's a picture, and by the figures after that. */
  const say = text => { $(picture ? 'word' : 'hint').textContent = text; $('word').classList.remove('unseen') }
  function refuse(why) {
    moth.shy = performance.now() / 1000
    Sound.flutter(0, 1.2, .5, 15)
    say(why)
  }

  // ---- Opening ----
  /** What a canvas holds. Some browsers give pages noise instead, so that nobody can tell them apart by how they draw. */
  const canvasPixels = (w, h, draw) => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d', {willReadFrequently:true})
    canvas.width = w; canvas.height = h
    draw(c)
    return c.getImageData(0, 0, w, h).data
  }
  async function read(file) {
    const bitmap = await createImageBitmap(file).catch(() => { throw Error("Your browser can't read that as a picture.") })
    const {width:w, height:h} = bitmap, size = w * h / 1e6
    let pixels
    try {
      if (size > 51) throw Error(`That's ${Math.round(size)} megapixels, too big for this page. Try 50 or fewer. The command has no such limit.`)
      if (w < 8 || h < 8) throw Error('Pictures must be at least 8x8 pixels.')
      const honest = canvasPixels(8, 8, c => { c.fillStyle = TONE.red; c.fillRect(0, 0, 8, 8) }).every((v, i) => v === [192, 18, 28, 255][i % 4])
      if (honest) pixels = canvasPixels(w, h, c => c.drawImage(bitmap, 0, 0))
      else {
        const hand = Lacra.hire()
        const {pixels:raw, width} = await hand.ask({job:'read', module:await Lacra.load(), file:await file.arrayBuffer(), bytes:w * h * 4}).finally(hand.quit)
        if (width !== w) throw Error('Your browser hides pixels from pages, so only a PNG, JPEG or WebP works here.')
        pixels = new Uint8ClampedArray(raw)
      }
    } finally { bitmap.close() }
    const clear = new Uint32Array(pixels.buffer).some(p => p >>> 24 !== 255)
    // A JPEG has no transparency, so the original gets white behind it.
    if (clear) for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3] / 255
      for (let c = i; c < i + 3; c++) pixels[c] = pixels[c] * a + 255 * (1 - a)
      pixels[i + 3] = 255
    }
    const original = await createImageBitmap(new ImageData(pixels, w, h))
    const sheet = await shrink(original, w, h), faded = await shrink(sheet, sheet.width, sheet.height)
    faded.className = 'faded'
    const pic = {
      name:file.name?.replace(/\.[^.]*$/, '') || 'picture', bytes:file.size, w, h, megapixels:size, clear, pixels:pixels.buffer, original, sheet,
      light:squares(pixels, w, h, light), soft:softness(pixels, w, h), tries:new Map(), sampled:null, hint:null, guide:[], crew:null, hired:[]
    }
    const none = new Float64Array(560), middle = [[.5, .5]]
    pic.same = {size:file.size, score:100, charted:true, view:{w, h, name:'Original', original, sheet, glass:original, copy:sheet, damage:faded, light:pic.light, soft:pic.soft, heat:none, calm:middle, worst:middle}}
    return pic
  }
  /** A canvas for the stage. Browsers do a better job of shrinking a big picture once than of doing it every frame. */
  async function shrink(source, w, h) {
    const canvas = document.createElement('canvas'), k = Math.min(1, 2000 / Math.max(w, h))
    canvas.width = Math.max(1, Math.round(w * k))
    canvas.height = Math.max(1, Math.round(h * k))
    const drawn = k < 1 ? await createImageBitmap(source, {resizeWidth:canvas.width, resizeHeight:canvas.height, resizeQuality:'high'}) : source
    canvas.getContext('2d').drawImage(drawn, 0, 0)
    if (drawn !== source) drawn.close()
    return canvas
  }
  async function reveal(pic, first) {
    if (first && !calm) {
      moth.left = performance.now() / 1000
      // The whole canvas goes, so the moth never meets its edge.
      const {top, height} = $('sleeper').getBoundingClientRect()
      $('sleeper').animate({transform:['none', `translateY(${-top - height * .8}px)`]}, {duration:520, easing:'cubic-bezier(.5,0,.85,.6)', fill:'forwards'})
      Sound.flutter(0, 1.3, .8, 16)
      await new Promise(done => setTimeout(done, 520))
      if (picture !== pic) return false
    }
    slab.classList.add('full')
    stage.hidden = false
    slab.style.setProperty('--shape', pic.w / pic.h)
    return true
  }
  async function take(list) {
    const items = (list && typeof list.length === 'number' ? [...list] : list ? [list] : []).filter(Boolean)
    if (!items.length) return
    Lacra.load()
    Pages.go(slab)
    const mine = ++opened
    if (items.length >= 2) {
      let a, b
      try { [a, b] = await Promise.all([read(items[0]), read(items[1])]) } catch (e) { return refuse(e.message) }
      if (mine !== opened) return
      if (a.w !== b.w || a.h !== b.h) return refuse(`Both pictures need the same size (${a.w}×${a.h} vs ${b.w}×${b.h}).`)
      stop()
      dismiss()
      const first = !picture
      setTab('pair')
      picture = a; other = b; paired = null; shown = null; span = null
      slab.classList.remove('found')
      $('swap').hidden = true
      $('open').textContent = openLabel()
      gauge.lay()
      aim()
      if (!await reveal(a, first)) return
      look.blind()
      look.taken = look.turned = false
      look.wipe(a.sheet, {time:460})
      comparePair()
      return
    }
    if (ask === 'pair' && picture && !other) {
      let b
      try { b = await read(items[0]) } catch (e) { return refuse(e.message) }
      if (mine !== opened) return
      if (b.w !== picture.w || b.h !== picture.h) return refuse(`Both pictures need the same size (${picture.w}×${picture.h} vs ${b.w}×${b.h}).`)
      stop()
      other = b; paired = null; shown = null
      $('open').textContent = openLabel()
      comparePair()
      return
    }
    let pic
    try { pic = await read(items[0]) } catch (e) { return refuse(e.message) }
    if (mine !== opened) return
    stop()
    dismiss()
    const first = !picture
    picture = pic; other = null; paired = null; shown = null; span = null
    fit()
    if (goal.size >= pic.bytes) goal.size = near(pic.bytes / 2)
    slab.classList.remove('found')
    $('swap').hidden = true
    $('open').textContent = openLabel()
    gauge.lay()
    aim()
    // Nobody should wait for the moth to leave.
    if (ask !== 'pair' && big(pic)) sample(pic).catch(() => {})
    if (!await reveal(pic, first)) return
    look.blind()
    look.taken = look.turned = false
    look.wipe(pic.sheet, {time:460})
    if (ask === 'pair') {
      say('Now drop or open a copy to compare.')
      return
    }
    find()
  }
  function comparePair() {
    stop()
    const mine = asked, a = picture, b = other
    if (!a || !b) return
    if (paired) return showPair(paired, false)
    queue = queue.then(() => mine === asked && scorePair(mine, a, b)).catch(e => {
      if (e === STALE || mine !== asked) return
      slab.classList.remove('looking')
      refuse(e.message)
    })
  }
  async function scorePair(mine, a, b) {
    slab.classList.add('looking')
    slab.classList.remove('found')
    say('Comparing…')
    $('word').classList.add('unseen')
    if (look.view) { look.blind(); look.wipe(a.sheet, {up:true, time:300}) }
    const hand = painter = Lacra.hire()
    let res
    try {
      const module = await Lacra.load()
      await Lacra.room()
      if (mine !== asked) throw STALE
      res = await under(lines.slice(0, 2), hand.ask({job:'compare', module, original:a.pixels, copy:b.pixels, width:a.w, height:a.h}), 700, () => mine === asked, true)
    } finally { hand.quit() }
    if (mine !== asked) throw STALE
    const rgba = new Uint8ClampedArray(res.pixels), heat = squares(rgba, a.w, a.h, burnt), places = worst(heat)
    const raw = await createImageBitmap(new ImageData(rgba, a.w, a.h)), damage = await shrink(raw, a.w, a.h)
    raw.close()
    if (mine !== asked) throw STALE
    const view = {w:a.w, h:a.h, name:'Copy', original:a.original, sheet:a.sheet, glass:b.original, copy:b.sheet, damage, light:a.light, soft:a.soft, heat, calm:places.slice(0, 2), worst:places}
    paired = {score:res.score, size:b.bytes, view, charted:true}
    showPair(paired, true)
  }
  function showPair(res, fresh) {
    const mine = ++picked, from = shown ? showing : 100, to = res.score
    shown = res
    slab.classList.remove('looking')
    slab.classList.add('found')
    $('swap').hidden = false
    $('open').textContent = openLabel()
    figures()
    gauge.lay()
    gauge.wake()
    if (fresh) Sound.boom(.5)
    look.put(res.view, {time:fresh ? 800 : 420, mode:fresh ? 'copy' : look.mode, step:u => {
      if (mine !== picked) return
      if (u === 1) return aim()
      count(mix(from, to, u))
    }})
    say(res.score >= 99.995 ? `100.00 — identical pixels (${picture.name} vs ${other.name})` : `${res.score.toFixed(2)} — ${picture.name} vs ${other.name}`)
  }

  // ---- Looking ----
  /**
   * How many workers a picture gets. Each needs about 40 MB a megapixel, so big pictures get fewer. Most phones can spare 700 MB. One that
   * says it has 8 GB can spare more, but only two of its cores are fast, so at 12 megapixels it stops at two workers.
   */
  const memory = !matchMedia('(pointer: coarse)').matches ? 1500 : navigator.deviceMemory >= 8 ? 1350 : 700
  const hands = megapixels => clamp(Math.floor(memory / (40 * megapixels)), 1, clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4))
  /** Workers with these pixels open, or as many of them as there's memory for. */
  async function hire(pic, module, {pixels, width, height}) {
    const all = pic.hired = Array.from({length:hands(width * height / 1e6)}, Lacra.hire)
    const opened = await Promise.allSettled(all.map(w => w.ask({job:'open', module, pixels, width, height})))
    const ready = all.filter((w, i) => opened[i].status === 'fulfilled' || w.quit())
    if (!ready.length) throw Error('Your browser ran out of memory for it.')
    return ready
  }
  const crew = (pic, module) => pic.crew ??= hire(pic, module, {pixels:pic.pixels, width:pic.w, height:pic.h})
  /** The sample's answers, asked for once. If its workers are sent away first, the next search asks again. */
  const sample = pic => pic.sampled ??= Lacra.load().then(module =>
    Lacra.sample(pic.pixels, pic.w, pic.h, part => hire(pic, module, part))
  ).then(res => { Object.assign(pic, res); gauge.wake() }).catch(e => { pic.sampled = null; throw e })
  const big = pic => pic.megapixels > 3 && Math.min(pic.w, pic.h) > 256
  function dismiss() {
    if (!picture) return
    picture.hired.forEach(w => w.quit())
    picture.hired = []
    picture.crew = null
  }
  /** Ends whatever is running, so that nothing works behind someone's hand. */
  function stop() {
    asked++; picked++
    clearTimeout(quiet)
    painter?.quit()
    if (!slab.classList.contains('looking')) return
    dismiss()
    slab.classList.remove('looking')
    say('')
  }
  /** Passes lines down the picture until `work` is done. One pass waits near the bottom for slow work, and with `again` they start over. */
  async function under(some, work, pace, wanted, again = false) {
    let done = false
    const passed = calm ? 0 : new Promise(end => {
      let u = 0, last = performance.now()
      const tick = now => {
        u += (now - last) / (done ? 380 : pace)
        last = now
        if (!wanted()) u = 1
        else if (!done && u > .985) u = again ? 0 : .985
        some.forEach((line, i) => {
          const v = (u + i / some.length) % 1
          line(stage.clientWidth / 2, v * stage.clientHeight, stage.clientWidth, u < 1 ? 1 : 0)
        })
        u < 1 ? requestAnimationFrame(tick) : end()
      }
      requestAnimationFrame(tick)
    })
    try { return await work } finally { done = true; await passed }
  }
  function find() {
    stop()
    const mine = asked, pic = picture, by = ask, want = goal[by]
    if (!pic) return
    queue = queue.then(() => mine === asked && seek(mine, pic, by, want)).catch(e => {
      if (e === STALE || mine !== asked) return
      slab.classList.remove('looking')
      dismiss()
      refuse(e.message)
    })
  }
  async function seek(mine, pic, by, want) {
    const news = by === 'score' ? `Looking for the smallest JPEG that scores ${want}.` : `Looking for the best JPEG under ${weigh(want)}.`
    let begun = null, finish
    const begin = () => {
      if (begun) return
      slab.classList.add('looking')
      slab.classList.remove('found')
      say(news)
      // Everyone else can see it looking.
      $('word').classList.add('unseen')
      if (look.view) { look.blind(); look.wipe(pic.sheet, {up:true, time:300}) }
      begun = under(lines.slice(0, hands(pic.megapixels)), new Promise(done => finish = done), 900, () => mine === asked, true)
    }
    const probe = async (batch, subsampled, limit) => {
      const copies = await Promise.all(batch.map(async (quality, i) => {
        const key = quality + (subsampled ? ' 4:2:0' : ''), known = pic.tries.get(key)
        if (known?.size >= limit) return {...known, score:null}
        if (known && known.score !== null) return known
        begin()
        if (mine !== asked) throw STALE
        const {jpeg, score} = await (await crew(pic, module))[i].ask({job:'attempt', quality, subsampled, under:limit})
        const copy = {quality, subsampled, score, size:jpeg.length, file:new Blob([jpeg], {type:'image/jpeg'})}
        pic.tries.set(key, copy)
        if (pic === picture) gauge.wake()
        if (score !== null && pic === picture) Sound.tick(.6 + clamp(score, 0, 100) / 110, .8, clamp(score, 0, 100) / 60 - .8)
        return copy
      }))
      if (mine !== asked) throw STALE
      return copies
    }
    if (!pic.tries.size) begin()
    const module = await Lacra.load()
    // The last search's workers, or the one that paints the damage, can hold gigabytes. Two lots of them, and a phone closes the page.
    await Lacra.room()
    let found
    try {
      if (mine !== asked) throw STALE
      if (big(pic)) await sample(pic)
      if (mine !== asked) throw STALE
      const threads = (await crew(pic, module)).length
      if (mine !== asked) throw STALE
      found = by === 'score'
        ? await Lacra.smallest(want, threads, probe, copy => { if (begun) Sound.thunk(1.1 + .5 * Math.sqrt(copy.size / pic.bytes), 0, .5) }, pic.hint)
        : await Lacra.finest(want, threads, probe, pic.hint)
    } finally { finish?.() }
    await begun
    const {best, closest, least} = found
    // A big picture's workers hold gigabytes, and painting the damage needs some.
    if (pic.megapixels > 8) dismiss()
    await pick(best ?? closest ?? least, true)
    // A file that was refused in the meantime has the last word.
    if (mine !== asked || begun && $('word').textContent !== news) return
    // One line fits under the ruler, so only the more useful one is said.
    say((!best ? by === 'score' ? `No JPEG reached ${want}. This one comes closest.` : "This is the smallest JPEG. It's still too big."
      : by === 'score' && best.size >= pic.bytes ? `Even the smallest copy that scores ${want} saves no space. Keep yours.` : '')
      || (pic.clear ? "The see-through parts are on white, because a JPEG can't keep them." : ''))
  }

  // ---- Showing ----
  /** A copy for the stage. Its damage takes far longer than the rest, so it comes later and is the dimmed picture until then. */
  async function develop(pic, copy) {
    if (copy.view) return
    const glass = await createImageBitmap(copy.file), damage = await shrink(pic.sheet, pic.w, pic.h), c = damage.getContext('2d'), middle = [[.5, .5]]
    c.fillStyle = '#0009'
    c.fillRect(0, 0, damage.width, damage.height)
    copy.view = {
      w:pic.w, h:pic.h, name:'Copy', original:pic.original, sheet:pic.sheet, glass, light:pic.light, soft:pic.soft, copy:await shrink(glass, pic.w, pic.h), damage,
      heat:new Float64Array(560), calm:middle, worst:middle
    }
  }
  /** Paints the damage onto a copy that's on the stage already. */
  async function chart(pic, copy) {
    if (copy.charted) return
    const hand = painter = Lacra.hire(), {view} = copy
    try {
      const module = await Lacra.load(), jpeg = new Uint8Array(await copy.file.arrayBuffer())
      const {pixels} = await hand.ask({job:'damage', module, pixels:pic.pixels, width:pic.w, height:pic.h, jpeg})
      const rgba = new Uint8ClampedArray(pixels), heat = squares(rgba, pic.w, pic.h, burnt), places = worst(heat)
      const raw = await createImageBitmap(new ImageData(rgba, pic.w, pic.h)), damage = await shrink(raw, pic.w, pic.h)
      raw.close()
      Object.assign(view, {damage, heat, calm:places.slice(0, 2), worst:places})
      copy.charted = look.moved = true
      if (look.view === view && look.mode === 'damage') look.wipe(damage)
    } finally { hand.quit() }
  }
  async function pick(copy, found = false) {
    if (!found) {
      stop()
      say('')
      keepGoal(copy)
      Sound.thunk(.75 + .9 * Math.sqrt(1 - Math.min(1, copy.size / picture.bytes)), 0, .7, true)
    }
    const mine = ++picked, pic = picture
    await develop(pic, copy)
    if (mine !== picked) return
    const charted = Lacra.room().then(() => mine === picked && chart(pic, copy)).catch(e => { if (mine === picked) say(e.message) })
    // Whoever is looking at the damage waits for it.
    if (!found && look.mode === 'damage') await under([lines[0]], charted, Math.max(380, pic.megapixels * 190), () => mine === picked)
    const {view} = copy
    if (mine !== picked) return
    if (pic.megapixels > 8) for (const other of pic.tries.values()) if (other !== copy) other.view = other.charted = null
    const from = showing, to = copy[ask]
    shown = copy
    if (found) { fit(); gauge.lay() }
    gauge.wake()
    slab.classList.remove('looking')
    slab.classList.add('found')
    figures()
    if (found) Sound.boom(.5)
    look.put(view, {time:found ? 800 : 620, mode:found ? 'copy' : look.mode, step:u => {
      if (mine !== picked) return
      if (u === 1) return aim()
      count(mix(from, to, u))
    }})
    if (copy === pic.same) return
    URL.revokeObjectURL(save.href)
    save.href = URL.createObjectURL(copy.file)
    save.download = `${pic.name}-${Math.round(copy.score)}.jpg`
  }
  /** What the big number isn't saying. */
  function figures() {
    if (ask === 'pair') {
      $('change').textContent = 'Original'
      $('saved').textContent = weigh(picture.bytes)
      $('other').textContent = 'Copy'
      $('now').textContent = weigh(other.bytes)
      $('gains').classList.remove('worth')
      return
    }
    const less = 100 - shown.size / picture.bytes * 100
    $('change').textContent = less < 0 ? 'Bigger by' : 'Smaller by'
    $('saved').textContent = Math.round(Math.abs(less)) + '%'
    $('other').textContent = ask === 'score' ? 'Size' : 'Score'
    $('now').textContent = ask === 'score' ? weigh(shown.size) : mark(shown)
    $('gains').classList.toggle('worth', shown.size < picture.bytes)
  }
  const count = v => {
    number.textContent = isScore() ? points(Math.floor(v)) : weigh(v)
    showing = v
  }
  /** The big number and the moth: the answer when there is one, and otherwise what's being asked for. */
  function aim() {
    if (ask === 'pair') {
      if (shown) count(shown.score)
      else { number.textContent = '—'; showing = 100 }
      number.classList.toggle('wish', !shown || shown.score >= 99.995)
      slab.classList.toggle('told', !!shown)
      target.max = 100
      target.step = 1
      target.value = clamp(Math.floor(current()), 0, 100)
      target.disabled = true
      target.setAttribute('aria-label', 'SSIMULACRA 2 score')
      target.setAttribute('aria-valuetext', shown ? points(Math.floor(shown.score)) : 'none')
      gauge.wake()
      return
    }
    target.disabled = false
    count(current())
    number.classList.toggle('wish', !shown || shown === picture.same)
    slab.classList.toggle('told', !!shown)
    target.max = ask === 'score' ? 100 : 1000
    target.step = ask === 'score' ? 1 : 'any'
    target.value = across(goal[ask]) * target.max
    target.setAttribute('aria-label', ask === 'score' ? 'Minimum score' : 'Maximum file size')
    target.setAttribute('aria-valuetext', ask === 'score' ? goal.score : weigh(goal.size))
    gauge.wake()
  }

  // ---- The ruler ----
  /** The next round size after n bytes: steps of one or two hundredths, and never less than shows. */
  const step = n => { const unit = 10 ** Math.floor(Math.log10(n) + 1e-9), m = n / unit; return Math.max(n < 9950 ? 100 : 1000, unit * (m < 2 ? .02 : m < 5 ? .05 : .1)) }
  const near = n => { const [least, most] = range(), s = step(n); return clamp(Math.round(n / s) * s, Math.min(Math.ceil(least / 100) * 100, most), most) }
  /**
   * Every copy that has a score stands on the ruler. When the ruler carries scores it's as tall as its file is big, by the square root so
   * that small files can be told apart, and when the ruler carries sizes it's as tall as its score, and the line over them joins the ones that nothing beats. The moth sits on that line.
   */
  const gauge = (() => {
    const box = $('gauge'), canvas = box.querySelector('canvas'), sitter = $('aim'), OVER = 30, GAP = 4
    // Everything is drawn in units of z pixels, which grow with the lettering on a big screen.
    let z = 1, w = 0, h = 0, marks = [], cols = new Float64Array(0), grown = new Map(), sit = null, over = null, line = null, wide = 0
    const foot = () => h - 36, room = () => foot() - wide * .84 - 10
    const put = copy => [across(copy[ask]), ask === 'score' ? Math.min(1, Math.sqrt(copy.size / range()[1])) : clamp(copy.score / 100, 0, 1)]
    const standing = () => !picture || ask === 'pair' ? [] : [...picture.tries.values()].filter(copy => copy.score !== null).concat(picture.same)
    /** Marks for this question: where, how long, and what's written under it. */
    function lay() {
      if (isScore()) {
        const words = {10:'Bad', 30:'Poor', 50:'Fair', 70:'Good', 100:'Same'}
        marks = Array.from({length:101}, (_, i) => ({at:i / 100, long:i % 10 ? i % 5 ? 0 : 1 : 2, text:words[i]}))
      } else {
        const [least, most] = range(), label = n => weigh(n).replace(/\.0+ /, ' ')
        const far = Math.log10(most / least) >= 1.5
        const steps = far ? [1, 2, 5] : [1, 1.5, 2, 3, 5, 7]
        const major = far ? [1] : [1, 2, 5]
        marks = [{at:0, long:1, text:label(least)}, {at:1, long:1, text:label(most)}]
        for (let unit = 10 ** Math.floor(Math.log10(least)); unit < most; unit *= 10) for (const m of steps) {
          const n = m * unit
          if (n <= least * 1.001 || n >= most * .999) continue
          marks.push({at:across(n), long:0, text:major.includes(m) ? label(n) : ''})
        }
      }
      cols.fill(0)
      grown = new Map()
      sit = null
      wake()
    }
    /** Places end labels flush with the ruler and interior labels centred, dropping any that would crowd. */
    function place(c) {
      c.font = isScore() ? '17px Alegreya, serif' : '14px Plex, monospace'
      const gap = c.measureText('0').width * (isScore() ? 2 : 4), taken = [], shown = new Set(), placed = []
      const order = marks.filter(m => m.text).sort((a, b) => (b.at === 0 || b.at === 1) - (a.at === 0 || a.at === 1) || a.at - b.at)
      for (const m of order) {
        const long = c.measureText(m.text).width
        const x = m.at === 0 ? 0 : m.at === 1 ? w - long : m.at * w - long / 2
        if (x < 0 || x + long > w) continue
        if (taken.some(([a, b]) => x < b + gap && x + long > a - gap)) continue
        taken.push([x, x + long])
        shown.add(m)
        placed.push({text:m.text, x})
      }
      return {shown, placed}
    }
    /** Writes the placed labels under the ruler in one even tone. */
    function write(c, placed) {
      c.textBaseline = 'alphabetic'
      c.fillStyle = TONE.dim
      for (const {text, x} of placed) c.fillText(text, x, foot() + 33)
    }
    function tag(c, copy, x, y) {
      const text = weigh(copy.size), score = mark(copy)
      c.font = '15px Plex, monospace'
      const a = c.measureText(text).width, b = c.measureText(score).width, long = a + b + 34, left = clamp(x - long / 2, -OVER + 2, w + OVER - long - 2), top = Math.max(1, y - 42)
      c.fillStyle = TONE.paper
      c.fillRect(left, top, long, 30)
      c.fillStyle = TONE.ink
      c.fillText(text, left + 11, top + 21)
      c.fillStyle = TONE.red
      c.fillText(score, left + a + 23, top + 21)
    }
    /** The Pareto frontier: copies smaller than anything that scores as much, filled in by the sample away from them. */
    function frontier(all) {
      const best = [], tried = all.filter(copy => copy !== picture?.same), scores = tried.map(copy => copy.score)
      const guide = tried.length ? picture.guide.filter(({score}) => score < Math.min(...scores) - 1 || score > Math.max(...scores) + 1) : []
      for (const copy of tried.concat(guide).sort((a, b) => a.size - b.size || b.score - a.score)) {
        if (best.length && copy.score <= best.at(-1).score) continue
        if (best.length && put(copy)[0] <= put(best.at(-1))[0]) best.pop()
        best.push(copy)
      }
      const pts = best.map(put)
      return best.length ? {best, height:curve(pts), from:pts[0][0], to:pts.at(-1)[0]} : null
    }
    const wake = surface(canvas, (c, cw, ch, dt, t, {resized, dirty}) => {
      if (resized) {
        z = parseFloat(getComputedStyle(box).fontSize) / 17
        w = box.clientWidth / z; h = box.clientHeight / z
        wide = sitter.clientWidth / z
        cols = new Float64Array(Math.floor(w / GAP) + 1)
      }
      const all = standing(), at = across(current())
      if (dirty) line = frontier(all)
      let busy = false
      const toward = (v, goal) => { if (calm || Math.abs(goal - v) < .0008) return goal; busy = true; return approach(v, goal, dt, 11) }
      for (let i = 0; i < cols.length; i++) {
        const u = i * GAP / w
        cols[i] = toward(cols[i], line && u >= line.from && u <= line.to ? line.height(u) : 0)
      }
      for (const copy of all) grown.set(copy, toward(grown.get(copy) ?? 0, 1))
      const perch = ask === 'pair' ? 0 : shown ? put(shown)[1] : picture && at === 1 ? put(picture.same)[1] : line ? line.height(at) : 0
      sit ??= [at, perch]
      sit = [toward(sit[0], at), toward(sit[1], perch)]
      paint(c, all)
      return busy
    })
    document.fonts.ready.then(wake)
    function paint(c, all) {
      const y0 = foot(), tall = room(), up = u => y0 - 2 - u * tall
      const dense = canvas.width / (w + OVER * 2)
      c.setTransform(dense, 0, 0, dense, OVER * dense, 0)
      c.clearRect(-OVER, 0, w + OVER * 2, h)
      const stem = (x, y, thick, colour) => { c.fillStyle = colour; c.fillRect(x - thick / 2, y, thick, y0 - y) }
      cols.forEach((v, i) => { if (v > .002) stem(i * GAP, up(v), 1, i * GAP <= sit[0] * w ? TONE.pool : '#38322e') })
      for (const copy of all) {
        const [u, v] = put(copy)
        stem(u * w, up(v * grown.get(copy)), 1.5, copy === picture.same ? TONE.dim : '#6e665e')
      }
      if (line) {
        c.beginPath()
        c.moveTo(line.from * w, up(line.height(line.from) * (grown.get(line.best[0]) ?? 1)))
        cols.forEach((v, i) => { const u = i * GAP / w; if (u > line.from && u < line.to) c.lineTo(u * w, up(v)) })
        c.lineTo(line.to * w, up(line.height(line.to) * (grown.get(line.best.at(-1)) ?? 1)))
        c.strokeStyle = TONE.dim
        c.lineWidth = 1.5
        c.stroke()
      }
      for (const copy of all) {
        const [u, v] = put(copy)
        c.beginPath()
        c.arc(u * w, up(v * grown.get(copy)), copy === over ? 5 : 2.5, 0, 6.2832)
        c.fillStyle = copy === picture.same || copy === over || line.best.includes(copy) ? TONE.paper : '#6e665e'
        c.fill()
      }
      // What the moth stands on, down to the exact place on the ruler.
      if (ask !== 'pair' || shown) stem(sit[0] * w, up(sit[1]), 2.5, shown ? TONE.red : TONE.paper)
      c.fillStyle = TONE.paper
      c.fillRect(-1, y0, w + 2, 3)
      const {shown:labelled, placed} = place(c)
      if (isScore()) {
        for (const {at, long} of marks) {
          c.fillStyle = long === 2 ? TONE.paper : long ? TONE.dim : '#5a5450'
          c.fillRect(at * w - (long === 2 ? 1 : .5), y0 + 3, long === 2 ? 2 : 1, [4, 7, 11][long])
        }
      } else {
        const majors = [...labelled]
        for (const m of marks) {
          if (labelled.has(m)) continue
          if (majors.some(s => Math.abs(m.at - s.at) * w < 12)) continue
          c.fillStyle = '#5a5450'
          c.fillRect(m.at * w - .5, y0 + 3, 1, 7)
        }
        c.fillStyle = TONE.paper
        for (const m of majors) c.fillRect(m.at * w - 1, y0 + 3, 2, 11)
      }
      write(c, placed)
      if (over && over !== shown) { const [u, v] = put(over); tag(c, over, u * w, up(v)) }
      sitter.style.transform = `translate(${(sit[0] * w - wide / 2) * z}px,${(up(sit[1]) - wide * .84 + 1) * z}px)`
    }

    /** The copy whose top is under the pointer, unless the moth is in the way. */
    const under = p => {
      const x = p.x / z, y = p.y / z, reach = p.touch ? 22 : 13
      if (sit && Math.abs(x - sit[0] * w) < wide / 2 && y > foot() - sit[1] * room() - wide * .84 && y < foot() - sit[1] * room() - 6) return null
      const far = copy => { const [u, v] = put(copy); return Math.hypot(u * w - x, foot() - v * room() - y) }
      const near = standing().sort((a, b) => far(a) - far(b))[0]
      return near && far(near) < reach ? near : null
    }
    let grip = null
    // Pressing a copy picks it. Pressing anywhere else takes the moth there, and it can be taken by the moth itself without a jump.
    function press(p) {
      grip.fresh = false
      if (grip.copy) return
      stop()
      if (Math.abs(p.u - grip.u) * w > wide / 2) nudge(grip.u = p.u)
    }
    const at = e => {
      const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      return {x, y, u:r.width ? x / r.width : 0, touch:e.pointerType !== 'mouse'}
    }
    const hover = e => {
      const next = under(at(e))
      if (next !== over) { over = next; wake() }
      box.style.cursor = over ? 'pointer' : ''
    }
    box.addEventListener('pointerenter', e => { if (!grip && ask !== 'pair' && e.pointerType === 'mouse') hover(e) })
    box.addEventListener('pointerleave', e => { if (!grip && e.pointerType === 'mouse' && over) { over = null; wake() } })
    box.addEventListener('contextmenu', e => { if (e.pointerType === 'touch') e.preventDefault() })
    box.addEventListener('pointerdown', e => {
      if (e.button || ask === 'pair') return
      try { box.setPointerCapture(e.pointerId) } catch {}
      e.preventDefault()
      // A hand on the ruler needs no outline. The keys bring it back.
      box.classList.add('held')
      target.focus({preventScroll:true})
      const p = at(e)
      grip = {id:e.pointerId, x0:e.clientX, y0:e.clientY, x:e.clientX, t:e.timeStamp, dragged:false, copy:under(p), u:across(current()), fresh:true}
      // A finger may be on its way to the next screen, so nothing happens until it goes sideways or lifts.
      if (!p.touch) press(p)
    })
    box.addEventListener('pointermove', e => {
      if (!grip) { if (ask !== 'pair' && e.pointerType === 'mouse') hover(e); return }
      if (e.pointerId !== grip.id) return
      if (!grip.dragged && Math.hypot(e.clientX - grip.x0, e.clientY - grip.y0) >= 6) grip.dragged = true
      const dx = e.clientX - grip.x, dt = Math.max(1, e.timeStamp - grip.t), p = at(e)
      grip.x = e.clientX; grip.t = e.timeStamp
      if (grip.fresh) {
        if (Math.abs(e.clientX - grip.x0) < 6) return
        press(p)
      }
      if (grip.copy) {
        if (!grip.dragged) return
        grip.copy = null
      }
      if (!dx) return
      // A slow finger moves it a third as far, so it can be put on any point and stays there when the finger lifts.
      grip.u += dx / box.clientWidth * (p.touch ? clamp(Math.abs(dx) / dt * 2.2, .33, 1) : 1)
      if (p.touch) grip.u = clamp(grip.u, 0, 1)
      over = null
      nudge(grip.u)
    })
    for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, e => {
      if (!grip || e.pointerId !== grip.id) return
      const cancel = type === 'pointercancel'
      if (grip.fresh && !cancel) press(at(e))
      const held = grip
      grip = null
      if (held.fresh) return
      if (!held.copy) target.dispatchEvent(new Event('change'))
      else if (!cancel) pick(held.copy).catch(e => refuse(e.message))
    })
    return {lay, wake}
  })()

  // ---- What people do ----
  let quiet = 0
  target.oninput = () => {
    stop()
    const [least, most] = range(), was = goal[ask]
    goal[ask] = ask === 'score' ? +target.value : near(least * (most / least) ** (target.value / 1000))
    if (shown) say('')
    shown = null
    if (goal[ask] !== was) Sound.tick(.6 + target.value / target.max / 1.1, .5, target.value / target.max * 1.6 - .8)
    aim()
  }
  target.onblur = () => $('gauge').classList.remove('held')
  target.onchange = () => find()
  target.onkeydown = e => {
    $('gauge').classList.remove('held')
    const way = {ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1, PageUp:10, PageDown:-10}[e.key], [least, most] = range()
    if (!way && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    let to = e.key === 'Home' ? ask === 'score' ? 0 : least : e.key === 'End' ? ask === 'score' ? 100 : most : goal[ask]
    if (ask === 'score') to = clamp(to + (way ?? 0), 0, 100)
    else for (let i = Math.abs(way ?? 0); i--;) { const s = step(way > 0 ? to : to * .9999); to = clamp(way > 0 ? Math.floor(to / s + 1.0001) * s : Math.ceil(to / s - 1.0001) * s, least, most) }
    nudge(across(to))
    quiet = setTimeout(find, 700)
  }
  // The reading line passes down the figures and leaves the other question's behind it. On the way back to the first question it passes up.
  const reading = $('reading'), pass = reader($('panel'))
  let ghost = null, stopTurn = null
  radios(document.querySelector('.asks'), b => {
    const to = b.id === 'pair' ? 'pair' : b.id === 'good' ? 'score' : 'size'
    if (to === ask) return
    const was = ask, order = {pair:0, size:1, score:2}, up = order[to] < order[was]
    stop()
    ghost?.remove()
    stopTurn?.()
    if (!calm) {
      ghost = reading.cloneNode(true)
      ghost.removeAttribute('id')
      ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
      ghost.className = 'ghost'
      ghost.inert = true
      ghost.style.height = reading.clientHeight + 'px'
      const from = reading.querySelector('canvas')
      if (from.width) ghost.querySelector('canvas').getContext('2d').drawImage(from, 0, 0)
      reading.after(ghost)
      stopTurn = sweep(null, 460, up, (u, s, y) => {
        const above = `inset(-9px -60px ${100 - y * 100}%)`, below = `inset(${y * 100}% -60px -9px)`
        reading.style.clipPath = u === 1 ? '' : up ? below : above
        ghost.style.clipPath = up ? above : below
        pass(reading.clientWidth / 2, reading.offsetTop + y * reading.clientHeight, reading.clientWidth, u < 1 ? 1 : 0)
        if (u === 1) ghost.remove()
      })
    }
    Sound.sweep()
    ask = to
    slab.classList.toggle('pair', ask === 'pair')
    $('swap').hidden = !(ask === 'pair' && picture && other)
    $('open').textContent = openLabel()
    if (!picture) {
      shown = null
      say(emptyHint())
      gauge.lay()
      aim()
      return
    }
    if (ask === 'pair') {
      if (other) comparePair()
      else {
        shown = null
        slab.classList.remove('found')
        look.blind()
        look.wipe(picture.sheet, {time:300})
        say('Now drop or open a copy to compare.')
        gauge.lay()
        aim()
      }
      return
    }
    if (was === 'pair') {
      shown = null
      span = null
      fit()
      if (goal.size >= picture.bytes) goal.size = near(picture.bytes / 2)
      if (big(picture)) sample(picture).catch(() => {})
      gauge.lay()
      aim()
      find()
      return
    }
    if (shown) {
      say('')
      keepGoal(shown)
      figures()
    }
    gauge.lay()
    aim()
    if (!shown) find()
  })
  $('open').onclick = $('sleeper').onclick = () => { Lacra.load(); $('file').click() }
  $('swap').onclick = () => {
    if (!picture || !other) return
    Sound.sweep()
    ;[picture, other] = [other, picture]
    paired = null
    comparePair()
  }
  $('file').onchange = e => { take(e.target.files); e.target.value = '' }
  const files = e => e.dataTransfer?.types.includes('Files')
  addEventListener('dragover', e => {
    if (!files(e)) return
    e.preventDefault()
    if (!moth.drag) { moth.drag = true; Lacra.load(); Sound.flutter(0, .8) }
  })
  addEventListener('dragleave', e => { if (!e.relatedTarget) moth.drag = false })
  addEventListener('drop', e => {
    if (!files(e)) return
    e.preventDefault()
    moth.drag = false
    take(e.dataTransfer.files)
  })
  addEventListener('paste', e => take(e.clipboardData.files))
  save.onclick = () => Sound.thunk(1.6, 0, .6)
  gauge.lay()
  aim()
  say(emptyHint())
  whileSeen(stage, (dt, t) => look.frame(dt, t))

  // Until there's a picture, a moth sleeps where it will go. It wakes up when a file comes near.
  const night = moths($('sleeper')), irises = [0, 0]
  let awake = 0
  night.ready.then(() => whileSeen($('sleeper'), (dt, t) => {
    if (slab.classList.contains('full')) return
    const box = $('sleeper').getBoundingClientRect(), x = night.w / 2, y = night.h * .5, size = Math.min(night.w * .9, night.h * 1.15) / 1032
    const gone = Math.max(0, t - moth.left), shy = Math.exp(-(t - moth.shy) * 3.2)
    const waking = moth.drag || gone || shy > .2 || $('open').matches(':hover, :focus-visible') || $('sleeper').matches(':hover')
    awake = approach(awake, waking ? 1 : 0, dt, 7)
    turnTo(irises, glance(pointer.x - box.left - x, pointer.y - box.top - y, 14, 120), dt)
    night.begin()
    night.moth({
      x:x + shy * 26 * Math.sin(t * 46), y, size, look:irises, grey:1 - awake, open:awake * (awake > .9 ? lids(t, 3) : 1), shot:.4 + awake * .6,
      rest:.62 - .5 * awake + (calm ? 0 : .035 * Math.sin(t * 1.1)), beat:shy * .5 + Math.min(1, gone * 6) * .9, phase:t * 32, roll:shy * .1 * Math.sin(t * 38) + Math.min(.09, gone * .3) * Math.sin(gone * 13)
    })
    night.specksAt(dt)
  }))
}
