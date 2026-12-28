// The last screen: four real sessions with the command, played back. The moth does to itself what each line does to a picture.
{
  // What Neovim opens, and what is typed into it under line `from`. The for loop stops an eye short, and what `blood test` printed below is about that.
  const COVER = {name:'cover.blood', from:8, file:`namespace moth

/// The wings, then all four eyes.
pub fn cover() -> image.Image {
    let pic = wings()
    for i in 1..4 { eye(mut pic, i) }
    pic
}`, more:`
test "the cover still looks right" {
    provide { std.sys.Host, std.tasks.PoolTasks } {
        lacra.snapshot.check(cover(), "cover.png")?
    }
}`}
  const PUBLISH = {name:'publish.sh', from:2, file:`#!/bin/sh -e

cp flight.mp4 public/
git commit -am "New flight"
git push`, more:`./lacra video flight.mov flight.mp4 \\
    --min-score 50 --heat worst.png \\
    --json > scores.json`}
  // BNVim's start page, which bnvim/plugin/bnvim.lua draws in Neovim. A drop of blood falls, and the blot it leaves is a moth. This is its left half and the middle, two squares to the height of a letter,
  // as a terminal has them in half blocks: blood, dark blood, and the paper, red and ink of its eyes. A terminal with under 14 lines gets the small one.
  const BLOTS = [`b.........bb...
bbbb........b..
bdbbbbb......b.
.bddbbbbbb...b.
.bbdbppppbbb..b
..bbprkkrpbbbbd
..bdprkkrpbbbdd
..bbbppppbbdbdd
b..bddbbddbbbdd
....bbbbbbbbbdd
....bbppppbbbdd
..b.bprkkrpdb.d
.....prkkrpdb.d
.....bppppbbb..
b.....bbbbbb...
...b....bbb....`, `b....bb..
bbb....b.
bdbbbb.b.
.bbpppb.b
..bpkpbbd
..bpppbdd
b..bbbbdd
...bpkpbd
...bpppb.
.b..bbb..`].map(blot => blot.split('\n')), INKS = {b:'blood', d:'pool', p:'paper', r:'fresh', k:'ink'}
  // When the drop lands, when the eyes open, and when Enter is pressed.
  const LANDS = .3, WAKES = .95, OPENS = 2.6
  // What a terminal showed for moth.png, for a JPEG (12.jpg), a WebP and an AVIF of it, for three Kodak photos and for the 120 frames of the film.
  // `verb` is where the command's name ends, and `takes` is how long it runs here. A line of the answer can have a comment beside it.
  // `map` is the picture it leaves, and `embers` are the squares of data.js's grid that sparks rise from.
  const damage = digits(COPIES[2].heat), hot = [...damage.keys()].filter(i => damage[i] > .45)
  // In worst.png they rise from the top of the torn strip. The film stands on that frame for LOOK, and then the picture is drawn over it.
  const torn = [...damage.keys()].slice(114, 138), LOOK = .9, DRAWS = 1.1
  const RUNS = {
    score:{verb:7, all:[
      {line:'./lacra moth.png out/moth.jpg', takes:.9, out:[['47.30530861', '# SSIMULACRA 2']]},
      {line:'./lacra moth.png out/* | sort -n', takes:.9, rest:3, out:['47.30530861  out/moth.jpg', '63.15806822  out/moth.webp', ['74.02792732  out/moth.avif', '# 168 KB each']]},
      {line:'./lacra moth.png out/moth.avif --min-score 70 && cp out/moth.avif public/', takes:.6, out:[['74.02792732', '# exits 2 under 70']]}
    ]},
    heat:{verb:12, hold:8.5, all:[
      {line:'./lacra heat moth.png moth.jpg', map:0, embers:hot, takes:1.3, rest:2.4, out:['Score: 47.30530861', ['Heat written to heat.png', '# gray is fine, red worse, white worst']]},
      {line:'./lacra heat moth.png moth.avif -o avif.png', map:1, takes:1.1, rest:2, out:['Score: 74.02792732', 'Heat written to avif.png']},
      {line:'./lacra butteraugli moth.png moth.avif -o spots.png', map:2, takes:1.1, rest:1.8, out:[['Distance: 3.68383145', '# matches libjxl'], '3-norm: 1.17635975']},
      {line:'nvim', edits:COVER, rest:.5, out:[]},
      {line:'blood test cover.blood', map:3, embers:[353, 354], takes:1.6, out:['failed  moth.the cover still looks right', 'scored -1.94 against cover.png (need 90.00); wrote cover.new.png and cover.heat.png', '1 failed']}
    ]},
    fit:{verb:11, all:[
      {line:'./lacra fit moth.png', takes:1.8, rest:1.8, out:[['379K -66% 80.62 moth.fit.jpg', '# target: 80']]},
      {line:'./lacra fit photos/*.png --score 70', takes:2.7, each:true, out:[
        ' 80K -89% 70.29 photos/bikes.fit.jpg',
        ' 56K -91% 70.16 photos/lighthouse.fit.jpg',
        ' 32K -94% 70.05 photos/parrots.fit.jpg'
      ]}
    ]},
    // The first line counts the frames as they're done, until the answer takes its place. `count` is every state it was in. A `reel` runs the film, and its `map` comes after it.
    video:{verb:13, all:[
      {line:'./lacra video flight.mov flight.mp4', reel:true, takes:2.6, rest:1.8,
        count:['18 frames  171.0 fps  mean 61.40', '44 frames  214.2 fps  mean 60.72', '70 frames  228.9 fps  mean 58.33', '98 frames  240.6 fps  mean 59.12'],
        out:['120 frames', '', 'Mean        59.47', 'Worst     -127.10  frame 58']},
      {line:"./lacra video flight.mov flight.mp4 --json | jq -c '.frames[]|select(.score<50)'", takes:.9,
        count:['17 frames  163.8 fps  mean 61.25', '46 frames  225.0 fps  mean 60.77', '72 frames  231.9 fps  mean 58.44', '102 frames  248.4 fps  mean 59.22'],
        out:['{"frame":58,"score":-127.0983971048866}']},
      {line:'nvim', edits:PUBLISH, rest:.5, out:[]},
      {line:'./publish.sh', reel:true, map:4, embers:torn, takes:2.6, rest:LOOK + DRAWS + .6,
        count:['15 frames  148.5 fps  mean 61.16', '44 frames  212.6 fps  mean 60.76', '70 frames  226.3 fps  mean 58.33', '95 frames  230.3 fps  mean 59.04'],
        out:['lacra: frame 58 scored -127.10, under 50']},
      {line:'echo $?', takes:.05, out:['2']}
    ]}
  }
  // The files fit writes for 90 and 80, in KiB. There a moth is as big as its file.
  const WHOLE = 1121.3, TRIES = [WHOLE, 620.7, 379.2]
  // On the ruler a scored moth is small enough to stay in the frame.
  const PERCHED = .6
  const LEAD = .7, KEYS = 26, REST = 1.1, HOP = .8, HOLD = 5.5
  const get = $('get'), canvas = $('last'), night = moths(canvas, true), room = $('room'), box = room.parentNode, maps = [...room.children], film = $('gate'), tape = film.querySelector('i'), video = film.querySelector('video'), ruler = $('rule')
  const code = $('session'), vim = $('nvim'), caret = document.createElement('i'), line = reader(get), names = Object.keys(RUNS)
  const choose = radios($('picks'), (_, i, quiet) => {
    if (quiet) return
    chosen = true
    $('said').setAttribute('aria-live', 'polite')
    start(names[i])
  })
  let run, name, steps, shot, foot, clock = 0, typing = 0, act = -1, done = false, landed = 0, chosen = false, stopped = false, drawn = false, hidden = false, drains = false, thud = -9, spin = 0
  const pose = {x:0, y:0, k:0}, look = [0, 0]

  const hear = (what, ...how) => { if (chosen && !calm) Sound[what](...how) }

  function start(next) {
    const last = name
    name = next
    run = RUNS[name]
    clock = calm ? 999 : 0
    act = -1
    done = stopped = drawn = false
    typing = landed = 0
    // Each command is typed `from` a time, `runs`, and has answered at `ends`. An empty prompt comes last.
    let from = LEAD
    steps = [...run.all, {line:'', out:[]}].map(({line:whole, out, takes = 0, rest = REST, each, count, edits, map, reel, embers}, i) => {
      const keys = edits && !calm && press(edits)
      if (keys) takes = keys.at(-1).at
      // Without motion the file is printed instead, so what was added is still there to read.
      if (edits && calm) { whole = 'cat ' + edits.name; out = edited(edits) }
      const line = cut(whole), ask = document.createElement('span'), began = from, runs = from + line.length / KEYS + .35, ends = runs + takes
      ask.className = i ? 'ask told' : 'ask'
      ask.innerHTML = '<b></b><i></i><u></u>'
      const told = out.map((words, j) => {
        const [text, note] = [words].flat(), el = Object.assign(document.createElement('span'), {className:/failed|Worst|"frame"|, under/.test(text) ? 'told bad' : 'told', textContent:text || ' '})
        // In a row of fit's, the name steps back behind the figures.
        const [, saved, kept] = text.match(/-(\d+)% ([\d.]+)/) ?? []
        if (saved) el.replaceChildren(text.slice(0, 16), Object.assign(document.createElement('em'), {textContent:text.slice(16)}))
        if (note) el.append('  ', Object.assign(document.createElement('em'), {textContent:note}))
        // Where the answer puts the moth: at its score, and for fit as big as the file.
        const spot = name === 'score' ? {score:parseFloat(text), k:PERCHED} : saved ? {score:+kept, k:Math.sqrt(1 - saved / 100)} : null
        const at = each ? runs + takes * (j + 1) / out.length : ends + j * .07
        // Several scores come at once, and the moth goes to one after another.
        return {el, text, spot, at, lands:name === 'score' ? ends + j * HOP : at}
      })
      from = ends + rest
      return {line, ask, told, count, keys, map, reel, embers, takes, runs, ends, from:began, typed:-1}
    })
    code.replaceChildren(...steps.flatMap(({ask, told}) => [ask, ...told.map(({el}) => el)]))
    choose(names.indexOf(name), true)
    $('theme').hidden = !run.all.some(({edits}) => edits)
    $('said').textContent = run.all.flatMap(({line, out, edits}) => [line, ...edits ? [edits.name, ...edited(edits, true)] : [], ...out.map(words => [words].flat().join(' '))]).join('\n')
    // A heat map fades into the moth that lies in the same place.
    drains = hidden && last === 'heat' && !calm
    for (const el of [...maps, film]) {
      if (drains) el.animate({opacity:[el.style.opacity, 0]}, 500)
      el.style.opacity = 0
    }
    show(null)
    ruler.classList.remove('in')
    video.pause()
    video.currentTime = name === 'video' && calm ? (BAD + .5) / FPS : 0
    // After the film the moth flies back in, from below. On a phone the terminal is there, so it comes from above, as it does the first time.
    if (hidden && last === 'video') {
      if (desktop.matches) {
        pose.y = room.parentNode.offsetTop + room.offsetTop + room.offsetHeight + room.offsetWidth * .5
        pose.k = 1.5
      } else pose.k = 0
    }
    hidden = false
    steps.forEach(step => type(step, calm ? step.line.length : 0))
  }
  /** A command that's too long for the terminal goes on under itself, the way people write one: before `&&`, a pipe, an option or a file. */
  function cut(line, room = columns(), lead = '') {
    if (lead.length + line.length <= room) return line
    // Nothing in quotes can be cut.
    const bare = line.replace(/'[^']*'/g, q => '_'.repeat(q.length))
    for (const mark of [' && ', ' | ', ' -', ' ']) {
      const at = bare.lastIndexOf(mark, room - lead.length - 2)
      if (at > 0) return line.slice(0, at) + ' \\\n    ' + cut(line.slice(at + 1), lead ? room : room + 2, '    ')
    }
    return line
  }
  /** How many letters fit after the prompt. A letter of Plex Mono is .6 of its size. */
  function columns() {
    const style = getComputedStyle(code.parentNode), wide = parseFloat(style.width) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    return Math.floor(wide / parseFloat(style.fontSize) / .6 + .01) - 2
  }
  /** How many lines the terminal has: 14 over the row of buttons, or on a phone what its height holds. */
  function lines() {
    const pre = code.parentNode, style = getComputedStyle(pre)
    return desktop.matches ? 14 : Math.floor((pre.offsetHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / parseFloat(style.lineHeight) + .05)
  }
  /** The lines that are typed. In a narrow terminal the test's two long ones are broken up. */
  const added = ({more}, wide = columns() > 48) => (wide ? more : more.replace('{ std', '{\n        std').replace('Tasks }', 'Tasks\n    }').replace('check(', 'check(\n            ')).split('\n')
  const edited = (edits, wide) => edits.file.split('\n').toSpliced(edits.from, 0, ...added(edits, wide))
  const HUES = ['note', 'text', 'word', 'type', 'call'], ENTITY = {'<':'&lt;', '>':'&gt;', '&':'&amp;'}
  /** BNVim's colours for a line of Blood or of a shell script. */
  const tint = text => text.replace(/[<>&]/g, c => ENTITY[c]).replace(/(^\/\/\/.*|^#.*)|("[^"]*"?)|(\b(?:namespace|pub|fn|let|for|in|mut|test|provide)\b|^(?:\.\/lacra|cp|git)\b)|((?<= )--?[a-z-]+|\b\d+\b|\b[A-Z]\w*)|(\w+(?=\())/g, (all, ...found) => `<b class="${HUES[found.findIndex(part => part)]}">${all}</b>`)
  /** Every state Neovim is in, from its start page, where `pick` is the file under the cursor, to :wq, and when. Its first line on screen is `top`, and the cursor is at `row` and `col`. */
  function press(edits) {
    const tall = lines() - 2, text = edits.file.split('\n'), keys = [{at:0, pick:0}]
    if (edits === PUBLISH) keys.push({at:OPENS - .6, pick:1})
    let at = OPENS, top = 0, row = 0, col = 0, mode = 'normal', says = '', dirty = false
    const key = wait => {
      at += wait
      top = clamp(top, row - tall + 1, row)
      keys.push({at, top, row, col, mode, says, dirty, name:edits.name, text:[...text], tall})
    }
    key(0)
    row = edits.from - 1
    key(2.3)
    dirty = true
    added(edits).forEach((line, n) => {
      // `o` opens a line, and Enter the ones after it. They come indented, and a closing bracket steps back out.
      const lead = line.match(/^ */)[0].length
      mode = 'insert'
      text.splice(++row, 0, ' '.repeat(col = lead + (line[lead] === '}' ? 4 : 0)))
      key(n ? .16 : .4)
      for (col = lead + 1; col <= line.length; col++) { text[row] = line.slice(0, col); key(1 / 34) }
      col = line.length
    })
    mode = 'normal'
    col--
    key(.45)
    for (const typed of [':', ':w', ':wq']) { mode = 'command'; says = typed; key(typed === ':' ? 1.8 : .13) }
    key(.4)
    return keys
  }
  /** Shows a state of Neovim, or the terminal again. */
  function show(now) {
    if (now === shot) return
    if (now && shot) hear('tick', .8 + (now.col ?? 0) * 7 % 5 / 12, .35, -.4)
    if (!now || shot?.pick >= 0 && !(now.pick >= 0)) vim.replaceChildren()
    shot = now
    code.style.visibility = now ? 'hidden' : ''
    if (!now) return
    if (now.pick >= 0) return greet(now.pick)
    const {top, row, col, mode, says, dirty, name, text, tall} = now
    while (vim.children.length < tall + 2) vim.append(document.createElement('span'))
    const at = text[row] || mode === 'insert' ? col + 1 : 0, status = `<b class="mode ${mode}"> ${mode.toUpperCase()} </b><b class="name"> BNVim </b>${name}${dirty ? ' [+]' : ''}<b class="at">${row + 1}:${at} </b>`
    ;[...vim.children].forEach((el, n) => {
      const has = top + n < text.length, html = n > tall ? says : n === tall ? status : has ? `<b class="line">${String(top + n + 1).padStart(2)} </b>` + tint(text[top + n]) : '~'
      if (el.said !== html) el.innerHTML = el.said = html
      if (n < tall) el.className = !has ? 'none' : top + n === row ? 'here' : ''
    })
    const [y, x] = mode === 'command' ? [tall + 1, says.length] : [row - top, col + 3]
    caret.className = mode
    caret.textContent = mode === 'normal' ? text[row][col] ?? ' ' : ' '
    caret.style.left = x + .5 + 'ch'
    vim.children[y].append(caret)
    vim.children[y].said = null
  }
  /** Neovim's start page, with the cursor on file `pick`. */
  function greet(pick) {
    if (!vim.firstChild) {
      const tall = lines(), blot = BLOTS[+(tall < 14)], wide = blot[0].length * 2 - 1
      vim.innerHTML = `<div style="height:${tall}lh"><canvas width="${wide}" height="${blot.length}" style="width:${wide}ch;height:${blot.length / 2}lh"></canvas>${tall < 14 ? '' : '<b class="name">BNVim</b>'}${[[COVER.name, 1], [PUBLISH.name, 2], ['quit', 'q']].map(([what, key]) => `<span>${what}<b class="text">${key}</b></span>`).join('')}</div>`
    }
    const rows = [...vim.querySelectorAll('span')]
    rows.forEach((row, n) => { row.className = n === pick ? 'here' : '' })
    caret.className = 'normal'
    caret.textContent = rows[pick].textContent[0]
    caret.style.left = '1ch'
    rows[pick].append(caret)
  }
  /** The start page's moth, `t` seconds in. */
  function bleed(t) {
    const canvas = vim.querySelector('canvas'), {width, height} = canvas, blot = BLOTS.find(({length}) => length === height), mid = width >> 1, g = canvas.getContext('2d')
    g.clearRect(0, 0, width, height)
    g.fillStyle = TONE.blood
    if (t < LANDS) return g.fillRect(mid, Math.floor((t / LANDS) ** 2 * height / 2) - 1, 1, 2)
    blot.forEach((row, y) => [...row].forEach((ink, x) => {
      // It spreads fast and then slower, with a ragged edge.
      const far = Math.hypot(x - mid, y - height / 2) / mid
      if (ink === '.' || t < LANDS + far * far * .35 + (x * 7 + y * 3) % 5 * .03 * far) return
      // The upper eyes open before the lower ones, each from its middle.
      const shut = /[prk]/.test(ink) && t < WAKES + y / height * .3 + (ink === 'p' ? .08 : 0)
      g.fillStyle = TONE[INKS[shut ? 'b' : ink]]
      g.fillRect(x, y, 1, 1)
      g.fillRect(width - 1 - x, y, 1, 1)
    }))
  }
  function type(step, n) {
    if (n === step.typed) return
    step.typed = n
    const [so, , rest] = step.ask.children
    so.textContent = step.line.slice(0, n)
    rest.textContent = step.line.slice(n)
    if (step === steps[0]) $('verb').textContent = step.line.slice(7, Math.min(n, run.verb))
    if (n) hear('tick', .8 + n * 7 % 5 / 12, .35, -.4)
  }
  $('picks').addEventListener('focusin', () => { chosen = true })

  /** Advances the typing, the sounds, the answers and the tour of the four sessions. Returns null when it goes on to the next one. */
  function advance(dt, t) {
    clock += dt
    if (!calm) for (const step of steps) type(step, clamp(Math.floor((clock - step.from) * KEYS), 0, step.line.length))
    const now = steps.findLastIndex(step => step.line && clock >= step.runs)
    if (now !== act) {
      act = now
      done = false
      if (!steps[act]?.keys && (name !== 'video' || steps[act]?.reel)) hear('sweep')
      if (steps[act]?.reel && !calm) { stopped = false; video.currentTime = 0 }
    }
    const running = steps[act], age = running ? clock - running.runs : 0, u = running ? clamp(age / running.takes, 0, 1) : 0
    if (u === 1 && !done) {
      done = true
      if (name === 'heat' && !running.keys) hear('flutter', .5, 1, .9, 12)
      if (running.map === 3) hear('thunk', .5, .4, .8)
    }
    show(u < 1 && running?.keys?.findLast(({at}) => age >= at) || null)
    if (shot?.pick >= 0) bleed(age)
    // The answer comes a line at a time, and then the next prompt.
    steps.forEach((step, n) => {
      const next = steps[n + 1], after = (step.told.at(-1)?.at ?? step.ends) + .07
      for (const {el, at} of step.told) el.classList.toggle('in', clock >= at)
      if (step.count) {
        const {el, text} = step.told[0], so = (clock - step.runs) / step.takes, says = so < 1 ? step.count[Math.max(0, Math.floor(so * step.count.length))] : text
        if (el.textContent !== says) el.textContent = says
        el.classList.toggle('counting', so < 1)
        el.classList.toggle('in', so >= 0)
      }
      if (next) next.ask.classList.toggle('in', clock >= after)
      if (next && clock >= after) typing = n + 1
    })
    const spots = steps.flatMap(({told}) => told).filter(({spot, lands}) => spot && clock >= lands), {spot, el:score} = spots.at(-1) ?? {}
    if (spots.length > landed) {
      landed = spots.length
      thud = t
      hear('thunk', name === 'fit' ? 1.4 : .45 + spot.score / 130, .5)
    }
    const step = steps[typing], busy = step.line && clock > step.runs
    steps.forEach((s, n) => s.ask.classList.toggle('now', n === typing && !busy))
    // Once the terminal is full, its first lines go out at the top.
    const last = step.told.findLast(({el}) => el.classList.contains('in'))?.el ?? step.ask
    if (last !== foot) {
      foot = last
      const over = Math.max(0, Math.round((last.offsetTop + last.offsetHeight) / parseFloat(getComputedStyle(code).lineHeight)) - lines())
      code.style.transform = `translateY(-${over}lh)`
      code.style.clipPath = over ? `inset(${over}lh 0 0)` : ''
    }
    if (step === steps.at(-1) && !chosen && !calm && clock - steps.at(-2).ends > (run.hold ?? HOLD)) {
      start(names[(names.indexOf(name) + 1) % 4])
      return null
    }
    return {age, u, step, spot, score}
  }

  function draw(dt, t) {
    const now = advance(dt, t)
    if (!now) return
    const {age, u, step, spot, score} = now, ran = act >= 0, editing = steps[act]?.keys && u < 1
    // The room is the picture's own size, so the moth in the pictures and this one are the same moth.
    const w = room.offsetWidth, h = room.offsetHeight, left = box.offsetLeft + room.offsetLeft, high = box.offsetTop + room.offsetTop, X = left + w / 2, Y = high + h * .4659, size = w / 1120
    const floor = box.offsetTop + ruler.offsetTop + ruler.offsetHeight, at = score => box.offsetLeft + ruler.offsetLeft + ruler.offsetWidth * score / 100
    const target = {x:X, y:Y, k:1}
    // The film stays up until its worst frame is drawn, `since` seconds ago.
    const worst = steps.find(step => step.reel && step.map), since = worst ? clock - worst.ends - LOOK : 0
    // Neovim has no picture of its own, so the last one stays.
    const view = n => name === 'video' ? steps[n] && film : maps[steps.slice(0, n + 1).findLast(step => step.map >= 0)?.map], screen = since > 0 ? maps[worst.map] : view(act), before = since > 0 ? film : view(act - 1)
    let lineU = u, seen = ran && u < 1 && !editing ? 1 : 0, wide = 1070 * size, top = -325, tall = 690, middle = X, base = Y, scale = size
    // It stands on the ruler at its score.
    if (spot) Object.assign(target, {x:at(spot.score), y:floor - 372 * size * spot.k, k:spot.k})
    if (name === 'score') {
      middle = pose.x
      base = pose.y
      scale = size * pose.k
      wide *= pose.k
    }
    if (name === 'fit' && ran) {
      // One pass for every file it tries, and then one for every photo.
      const passes = act ? steps[1].told.length : TRIES.length - 1
      if (!spot) target.k = Math.sqrt(TRIES[Math.floor(u * passes)] / WHOLE)
      lineU = u * passes % 1
    }
    if (screen && screen === before) lineU = 1
    if (name === 'heat' || since > 0) { top = -382; tall = 820; wide = w }
    if (since > 0) {
      lineU = clamp(since / DRAWS, 0, 1)
      seen = lineU < 1 ? 1 : 0
      if (!drawn) hear('sweep')
      drawn = true
    } else if (name === 'video') {
      // The line brings the film in, or passes over it again, and then the film runs up to the broken frame and stops dead on it.
      top = (box.offsetTop + film.offsetTop - Y) / size; tall = film.offsetHeight / size; wide = film.offsetWidth; middle = box.offsetLeft + film.offsetLeft + wide / 2
      lineU = steps[act]?.reel ? clamp(age / .7, 0, 1) : 1
      if (lineU === 1) seen = 0
      if (screen && !calm && !stopped && lineU >= 1) {
        if (!done) {
          if (video.paused) { video.playbackRate = BAD / FPS / (steps[act].takes - .7); video.play().catch(() => {}) }
          spin = (spin + dt * 7.3) % 1
          tape.style.transform = `translateY(${spin * 100 / 16}%)`
        } else {
          stopped = true
          video.pause()
          video.currentTime = (BAD + .5) / FPS
          restart(film, 'halt')
          hear('boom', .8)
        }
      }
    }
    const reveal = top + tall * lineU
    ruler.classList.toggle('in', !!spot)
    if (screen) {
      screen.style.opacity = 1
      screen.style.clipPath = lineU < 1 && screen !== before ? `inset(0 -10% ${100 - lineU * 100}%)` : ''
      // The next map takes the last one's place as the line goes down.
      if (before && before !== screen) before.style.clipPath = `inset(${lineU * 100}% 0 0)`
      if (lineU === 1) hidden = true
    } else if (before) before.style.opacity = clamp(1 - age * 2.5, 0, 1)

    // It goes wherever it's wanted, and beats its wings on the way.
    const ease = calm ? 1 : 1 - Math.exp(-dt * (spot ? 11 : 6))
    if (!pose.k) Object.assign(pose, calm ? target : {x:X, y:-w * .5, k:1.5})
    for (const key of ['x', 'y', 'k']) pose[key] += (target[key] - pose[key]) * ease
    const away = clamp(Math.hypot(target.x - pose.x, target.y - pose.y) / w * 3, 0, 1), s = size * pose.k

    // It reads along with the typing, watches the line, reads the answer, and then watches the pointer.
    let gx, gy
    const writing = typing && step.line && clock > step.from
    if (done && !writing && age - steps[act].takes > 1.8 || calm) [gx, gy] = local(canvas, pointer.x, pointer.y)
    else if (seen) [gx, gy] = [pose.x, base + reveal * scale]
    else {
      const from = editing ? caret : writing || !done ? step.ask.children[1] : score ?? steps[act].told[0]?.el ?? step.ask, r = from.getBoundingClientRect()
      ;[gx, gy] = local(canvas, r.left, r.top)
    }
    turnTo(look, glance(gx - pose.x, gy - pose.y, 15, 160), dt)
    line(middle, base + reveal * scale, wide, seen * Math.min(1, lineU * 14, (1 - lineU) * 14))

    night.begin()
    // The original stays behind its copies.
    if (name === 'fit' && ran || name === 'score' && spot) night.moth({x:X, y:Y, size, grey:1, alpha:.16 * (act ? 1 : Math.min(1, (name === 'fit' ? age : t - thud) * 3)), rest:.08})
    if (!hidden) {
      const since = t - thud, bounce = spot && !calm ? .5 * Math.exp(-since * 6) * Math.cos(since * 24) : 0
      const reading = seen && name !== 'fit'
      night.moth({
        x:pose.x, y:pose.y, size:s, look, alpha:drains ? Math.min(1, clock * 2) : 1, open:calm ? 1 : lids(t, 1),
        rest:.09 + (calm ? 0 : .05 * Math.sin(t * 1.1)) + bounce, beat:away * .8, phase:t * 27,
        reveal:reading ? reveal : 999, was:reading && !screen ? .28 : 1, now:screen ? 0 : 1
      })
    }
    const embers = since > 0 ? since > DRAWS && worst.embers : !steps[act]?.reel && steps[act]?.embers
    if (embers && done && !calm && Math.random() < dt * Math.min(50, embers.length * 4)) {
      const i = embers[Math.floor(Math.random() * embers.length)]
      night.dust.push({x:left + (i % 28 + Math.random()) / 28 * w, y:high + (Math.floor(i / 28) + Math.random()) / 20 * h, vx:0, vy:0, size:1 + Math.random() * 2.4, tint:RED, fall:-70, life:1, fade:.5})
    }
    night.specksAt(dt)
  }

  start('score')
  // It stops with the drawing when the screen goes out of view, and the drawing starts it again.
  inView(canvas, seen => { if (!seen) video.pause() })
  night.ready.then(() => whileSeen(canvas, draw))

  // There's a download for each kind of computer. It starts on the visitor's own.
  const mine = /Mac/.test(navigator.platform) ? 2 : /aarch64|arm/i.test(navigator.platform) && !/Android/.test(navigator.userAgent) ? 1 : 0
  radios($('boxes'), (b, _, quiet) => {
    $('which').textContent = b.value
    if (!quiet) Sound.tick(.9)
  })(mine, true)

  $('grab').onclick = async () => {
    const lines = get.querySelector('.fetch code')
    try {
      await navigator.clipboard.writeText(lines.textContent)
      $('grab').textContent = 'Copied'
      Sound.thunk(1.6, 0, .5)
      setTimeout(() => { $('grab').textContent = 'Copy' }, 1600)
    } catch { getSelection().selectAllChildren(lines) }
  }
}
