// Lacra as WebAssembly, in workers, and the search for the JPEG worth keeping.
const Lacra = (() => {
  /** Runs in a worker. It answers each message with one of its own. */
  function workshop() {
    let lib, handle, size
    const at = (p, n) => new Uint8Array(lib.memory.buffer, p, n)
    const room = n => {
      const p = lib.blood_alloc(n, 16) >>> 0
      if (!p) throw Error('Out of memory')
      return p
    }
    const put = (data, spare = 0) => {
      const view = data instanceof Uint8Array ? data : new Uint8Array(data), p = room(view.byteLength + spare)
      at(p, view.byteLength).set(view)
      return p
    }
    const jobs = {
      /** Decodes a file to upright sRGB pixels. */
      read({file, bytes}) {
        const source = put(file), pixels = room(bytes)
        const width = lib.lacra_read(source, file.byteLength, pixels, bytes)
        return {pixels:at(pixels, bytes).slice().buffer, width}
      },
      open({pixels, width, height}) {
        // A decoded copy is about a hundred bytes longer than the picture, and goes where this was.
        const n = pixels.byteLength, spare = 256, source = put(pixels, spare)
        handle = lib.lacra_open(source, n, width, height)
        if (!handle) throw Error("Lacra can't read it")
        lib.blood_free(source, n + spare)
        size = room(4)
        return {}
      },
      /** One JPEG. The score is null when the file is no smaller than `under`, because then there's no point. */
      attempt({quality, subsampled, under}) {
        const score = lib.lacra_try(handle, quality, subsampled, under, size)
        const n = new DataView(lib.memory.buffer).getUint32(size, true), file = room(n)
        lib.lacra_take(handle, file, n)
        const jpeg = at(file, n).slice()
        lib.blood_free(file, n)
        if (score !== score && jpeg.length < under >>> 0) throw Error("Lacra couldn't score it")
        return {jpeg, score:score === score ? score : null}
      },
      damage({pixels, width, height, jpeg}) {
        const n = pixels.byteLength, source = put(pixels), copy = put(jpeg), heat = room(n)
        const score = lib.lacra_heat(source, n, width, height, copy, jpeg.length, heat, n)
        return {pixels:at(heat, n).slice().buffer, score}
      },
      compare({original, copy, width, height}) {
        const n = original.byteLength, a = put(original), b = put(copy), heat = room(n)
        const score = lib.lacra_compare(a, n, b, n, width, height, heat, n)
        if (score !== score) throw Error("Lacra couldn't score them")
        return {pixels:at(heat, n).slice().buffer, score}
      }
    }
    navigator.locks?.request(name, () => new Promise(() => {})).catch(() => {})
    onmessage = async ({data}) => {
      try {
        if (data.module) { lib = (await WebAssembly.instantiate(data.module)).exports; lib.__wasm_call_ctors() }
        const answer = jobs[data.job](data)
        postMessage(answer, Object.values(answer).map(v => v?.buffer ?? v).filter(v => v instanceof ArrayBuffer))
      } catch (e) { postMessage({error:String(e)}) }
    }
  }

  let built
  const leaving = new Set()
  // A one-line module with a relaxed SIMD instruction in it.
  const relaxed = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11]))
  const code = URL.createObjectURL(new Blob([`(${workshop})()`], {type:'text/javascript'}))
  /** The compiled module. It's a megabyte, so nothing loads it until there's a picture to come. */
  const load = () => built ??= wasm(relaxed() ? 'module-relaxed.js' : 'module.js').catch(() => { built = null; throw Error("Lacra didn't load. Try again.") })
  /** A worker to ask one thing at a time. */
  function hire() {
    const name = 'lacra ' + Math.random(), worker = new Worker(code, {name})
    let drop = () => {}
    return {
      ask: message => new Promise((done, fail) => {
        drop = fail
        worker.onmessage = ({data}) => data.error ? fail(Error(data.error)) : done(data)
        worker.onerror = e => fail(Error(e.message))
        worker.postMessage(message)
      }),
      /** Whoever is still waiting for an answer hears that there won't be one. */
      quit: () => {
        worker.terminate()
        drop(Error('Stopped'))
        const gone = navigator.locks?.request(name, () => {}).catch(() => {}).then(() => leaving.delete(gone))
        leaving.add(gone)
      }
    }
  }
  /** Waits until those who quit have given back their memory. Each holds a lock for as long as it lives, because nothing else says when it's gone. */
  const room = () => Promise.all(leaving)

  const coarseness = q => Math.log((q < 50 ? Math.floor(5000 / q) : 200 - q * 2) + 8)

  /** Sixteen tiles from all over a big picture, side by side: one megapixel that scores within a point or so of the whole. */
  function mosaic(pixels, w, h) {
    const TILE = 256, ACROSS = 4, side = TILE * ACROSS, out = new Uint8Array(side * side * 4)
    for (let i = 0; i < ACROSS * ACROSS; i++) {
      const across = i % ACROSS, down = Math.floor(i / ACROSS)
      // JPEG works in blocks of 16, so a tile starts where one does.
      const x = Math.floor((w - TILE) * across / (ACROSS - 1) / 16) * 16, y = Math.floor((h - TILE) * down / (ACROSS - 1) / 16) * 16
      for (let r = 0; r < TILE; r++) out.set(pixels.subarray(((y + r) * w + x) * 4, ((y + r) * w + x + TILE) * 4), ((down * TILE + r) * side + across * TILE) * 4)
    }
    return {pixels:out, width:side, height:side}
  }
  const SAMPLED = [5, 12, 20, 30, 40, 50, 60, 70, 80, 90, 97, 100]
  /** What copies of a sample, one for each of SAMPLED and both ways, say about the whole picture: hint(quality, subsampled) is a score and a size. */
  function foretell(copies, scale) {
    const at = (q, subsampled) => {
      const list = copies.filter(c => c.subsampled === subsampled), i = Math.max(1, SAMPLED.findIndex(s => s >= q)), a = list[i - 1], b = list[i]
      const u = (coarseness(q) - coarseness(a.quality)) / (coarseness(b.quality) - coarseness(a.quality))
      return {score:a.score + (b.score - a.score) * u, size:scale * a.size * (b.size / a.size) ** u}
    }
    const table = [false, true].map(way => Array.from({length:101}, (_, q) => at(Math.max(1, q), way)))
    return (q, subsampled) => table[+subsampled][q]
  }
  /** A size or a score at quality `q`, on the line by coarseness through the closest copies that have one, on both sides or two on one side. */
  function estimate(copies, key, q) {
    const under = [], over = []
    for (let p = q; p >= 1 && under.length < 2; p--) if (copies[p]?.[key] != null) under.push(p)
    for (let p = q + 1; p <= 100 && over.length < 2; p++) if (copies[p]?.[key] != null) over.push(p)
    if (under[0] === q) return copies[q][key]
    const [a, b = a] = under.length && over.length ? [under[0], over[0]] : under.length ? under : over
    if (a === undefined) return
    const u = a === b ? 0 : (coarseness(q) - coarseness(a)) / (coarseness(b) - coarseness(a))
    return copies[a][key] + u * (copies[b][key] - copies[a][key])
  }

  /**
   * Goes through a search one quality at a time, as a single worker would, so the answer is the same however many there are. The rest
   * encode ahead. next(seen) is the quality the search wants after the copies it has seen, judge(copy) is what it makes of a new one, and
   * imagine(q, ahead) guesses one, or gives nothing when there's nothing to go by. Gives every copy encoded, by quality.
   */
  async function walk(threads, next, judge, imagine, passes, encode) {
    const seen = [], ahead = []
    for (let q; q = next(seen);) {
      if (!ahead[q]) {
        const batch = [q]
        if (!imagine(q, ahead)) {
          const some = Math.min(threads - 1, 100)
          for (let i = 0; i < some; i++) batch.push(Math.floor((i + 1) * 101 / (some + 1)))
        } else {
          // The search as it would go if the guesses were right, and then the neighbours of where that ends (nearest first, under before over).
          const dream = seen.slice()
          let edge = q
          for (let p = q; p && batch.length < threads; p = next(dream)) {
            if (p !== q && !ahead[p]) batch.push(p)
            dream[p] = imagine(p, ahead)
            if (passes(dream[p])) edge = p
          }
          for (const d of [0, -1, 1, -2, 2, -3, 3]) {
            const p = edge + d
            if (p >= 1 && p <= 100 && !ahead[p]) batch.push(p)
          }
        }
        for (const copy of await encode([...new Set(batch)].slice(0, threads))) ahead[copy.quality] = copy
      }
      seen[q] = judge(ahead[q])
    }
    return ahead
  }

  /**
   * The search in lib/fit.blood. probe(qualities, subsampled, limit) encodes and scores several copies at once, and gives a score of
   * null to one that is no smaller than the limit. Gives {best, closest}: the smallest that scores `goal`, and the best score of all.
   * Without a hint the answer is `lacra fit`'s. With one it starts where the answer should be, and leaves out a way of storing colour
   * that would come out clearly bigger.
   */
  async function smallest(goal, threads, probe, better, hint) {
    // The seams in a sample hide a little damage, so before the first try the whole picture is taken to score this much off the hint.
    const WINDOW = 3, SEAMS = -.6
    let best = null, closest = null
    let ways = [false, true]
    if (hint) {
      const sizes = ways.map(way => { for (let q = 1; q <= 100; q++) if (hint(q, way).score >= goal) return hint(q, way).size; return Infinity })
      const least = Math.min(...sizes)
      ways = ways.filter((_, i) => sizes[i] <= least * 1.15).sort((a, b) => sizes[+a] - sizes[+b])
    }
    const passes = copy => copy?.score != null && copy.score >= goal
    const fails = copy => copy?.score != null && copy.score < goal
    let earlier = []
    for (const subsampled of ways) {
      // It starts where the other way ended.
      const found = best, first = best ? best.quality : 75
      // How far the whole picture has scored from what the hint said.
      let off = SEAMS
      // Where the score should cross the goal, going by the scores on both sides.
      const guess = (low, high, seen) => {
        if (!fails(seen[low]) || !passes(seen[high])) return low + high >> 1
        const from = coarseness(low), want = from + (goal - seen[low].score) / (seen[high].score - seen[low].score) * (coarseness(high) - from)
        for (let q = low + 1; q < high; q++) if (coarseness(q) <= want) return q
        return high - 1
      }
      const next = seen => {
        let low = 0, high = 101, same = 0, climbed = false, steps = 0, off = SEAMS, limit = found ? found.size : Infinity
        while (high - low > 1) {
          let q
          if (hint && steps++ < 5) {
            q = low + 1
            while (q < high - 1 && hint(q, subsampled).score + off < goal && !(hint(q, subsampled).size >= limit)) q++
          } else q = first > low && first < high ? first : same < 2 ? guess(low, high, seen) : low + high >> 1
          const copy = seen[q]
          if (!copy) return q
          if (hint && copy.score !== null) off = copy.score - hint(q, subsampled).score
          const up = fails(copy)
          if (up) low = q
          else high = q
          if (passes(copy)) limit = copy.size
          same = up === climbed ? same + 1 : 0
          climbed = up
        }
        // A higher quality can score lower, so look a little way under the edge too.
        const passed = passes(seen[high])
        if (!passed && found) return
        for (let edge = passed ? high : 101;;) {
          const under = Array.from({length:edge - Math.max(1, edge - WINDOW)}, (_, i) => edge - 1 - i)
          const lower = under.filter(q => passes(seen[q])).pop()
          if (!lower) return under.find(q => !seen[q])
          edge = lower
        }
      }
      // A copy no smaller than the best counts as too big, whatever it scores.
      const weigh = copy => best && copy.size >= best.size ? {...copy, score:null} : copy
      const judge = encoded => {
        const copy = weigh(encoded)
        if (copy.score === null) return copy
        if (hint) off = copy.score - hint(copy.quality, subsampled).score
        if (!closest || copy.score > closest.score) closest = copy
        if (copy.score >= goal) { best = copy; better(copy) }
        return copy
      }
      const imagine = (q, ahead) => {
        if (ahead[q]) return weigh(ahead[q])
        if (hint) return weigh({score:hint(q, subsampled).score + off, size:hint(q, subsampled).size})
        // A way not tried yet is taken to behave like the other one.
        const guide = ahead.length ? ahead : earlier, size = estimate(guide, 'size', q)
        if (size !== undefined) return weigh({score:estimate(guide, 'score', q) ?? 0, size})
      }
      earlier = await walk(threads, next, judge, imagine, passes, batch => probe(batch, subsampled, best ? best.size : 0xffffffff))
    }
    return {best, closest}
  }

  /**
   * The other way round: the best score that fits in `most` bytes. A file grows with its quality, so this closes in on the last quality
   * that fits by size alone, which is quick, and scores only that one and a few under it. Gives {best, least}: the best score that fits,
   * and when nothing does, the smallest copy there is. With a hint it starts near the answer, and leaves out a way of storing colour that
   * would come out clearly worse.
   */
  async function finest(most, threads, probe, hint) {
    const UNDER = 3
    let best = null, least = null
    const smaller = copy => { if (!least || copy.size < least.size) least = copy }
    const last = way => { let q = 1; while (q < 100 && hint(q + 1, way).size <= most) q++; return q }
    let ways = [false, true]
    if (hint) {
      const scores = ways.map(way => hint(last(way), way).score)
      ways = ways.filter((_, i) => scores[i] > Math.max(...scores) - 3)
    }
    const fits = copy => copy.size <= most
    let earlier = []
    for (const subsampled of ways) {
      // Quality 1 can be bigger than 2, so it's left for the end.
      let low = 1
      // How far the whole picture's size has come out from what the hint said.
      let share = 1
      const next = seen => {
        let low = 1, high = 101, steps = 0
        while (high - low > 1) {
          const q = hint && steps++ < 5 ? clamp(last(subsampled), low + 1, high - 1) : low + high >> 1
          if (!seen[q]) return q
          if (fits(seen[q])) low = q
          else high = q
        }
      }
      const judge = copy => {
        smaller(copy)
        if (fits(copy)) low = Math.max(low, copy.quality)
        if (hint) share = copy.size / hint(copy.quality, subsampled).size
        return copy
      }
      const imagine = (q, ahead) => {
        if (ahead[q]) return ahead[q]
        const size = hint ? share * hint(q, subsampled).size : estimate(ahead.length ? ahead : earlier, 'size', q)
        if (size !== undefined) return {size}
      }
      // A limit of nothing gives sizes and no scores.
      earlier = await walk(threads, next, judge, imagine, fits, batch => probe(batch, subsampled, 0))
      // A higher quality can score lower, so the last one that fits isn't always the best.
      const edge = Array.from({length:Math.min(low, UNDER + 1)}, (_, i) => low - i)
      while (edge.length) for (const copy of await probe(edge.splice(0, threads), subsampled, most + 1)) {
        smaller(copy)
        if (copy.score !== null && (!best || copy.score > best.score || copy.score === best.score && copy.size < best.size)) best = copy
      }
    }
    if (!best) [least] = await probe([least.quality], least.subsampled, 0xffffffff)
    return {best, least}
  }

  /** Encodes a 16-tile sample of a big picture to predict its full-size scores and file sizes. */
  async function sample(pixels, w, h, open) {
    const part = mosaic(new Uint8Array(pixels), w, h), workers = await open(part), copies = []
    const todo = [false, true].flatMap(subsampled => SAMPLED.map(quality => ({quality, subsampled})))
    await Promise.all(workers.map(async worker => {
      for (let one; one = todo.pop();) {
        const {jpeg, score} = await worker.ask({job:'attempt', ...one, under:0xffffffff})
        copies.push({...one, score, size:jpeg.length})
      }
      worker.quit()
    }))
    const scale = w * h / (part.width * part.height)
    return {
      hint:foretell(copies.sort((a, b) => a.quality - b.quality), scale),
      guide:copies.map(({score, size}) => ({score, size:size * scale}))
    }
  }
  return {load, hire, room, sample, smallest, finest}
})()
