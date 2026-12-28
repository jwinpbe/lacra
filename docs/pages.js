// A wheel or a key turns one page. A finger, a phone and a small window scroll as they always do.
const Pages = (() => {
  const pages = [...document.querySelectorAll('.page')]
  const [poster, copy] = pages
  // The pictures wait behind the eye until the foot of their box.
  const at = el => {
    if (el === poster) return 0
    const box = el === copy ? el.parentNode : el
    let y = box.offsetHeight - el.offsetHeight
    for (let e = box; e; e = e.offsetParent) y += e.offsetTop
    return y
  }
  const nearest = () => pages.reduce((best, el) => Math.abs(at(el) - scrollY) < Math.abs(at(best) - scrollY) ? el : best)
  const covered = () => !!document.querySelector('dialog[open]')
  let here = poster, id = 0, last = 0, before = 0, idle = 0

  function go(el, cut = false) {
    cancelAnimationFrame(id)
    clearTimeout(idle)
    here = el
    const from = scrollY, to = at(el), way = to - from, deep = Math.min(from, to) < at(copy) - 1
    if (calm || !way || cut) {
      id = 0
      scrollTo(0, to)
      if (deep) paintEye()
      if (!calm && way && cut) el.animate({opacity:[0, 1]}, {duration:240, easing:'ease-out'})
      return
    }
    const t0 = performance.now(), time = deep ? 1700 * Math.sqrt(Math.abs(way) / at(copy)) : 710
    const step = now => {
      const u = clamp((now - t0) / time, 0, 1)
      const s = deep ? smooth(u) : u < .5 ? 8 * u ** 4 : 1 - (2 - 2 * u) ** 4 / 2
      scrollTo(0, from + way * s)
      id = u < 1 ? requestAnimationFrame(step) : 0
    }
    id = requestAnimationFrame(step)
  }

  // On the way in through the eye, another key finishes the turn and the rest of a wheel's roll does nothing.
  const entering = way => id && here === copy && way > 0 && scrollY < at(copy) - 1
  function turn(way) {
    if (entering(way)) return go(copy, true)
    const next = pages[pages.indexOf(id ? here : nearest()) + way]
    if (next) go(next, id && Math.abs(at(next) - scrollY) > innerHeight)
  }
  addEventListener('wheel', e => {
    if (!roomy.matches || e.ctrlKey || covered() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    const now = performance.now(), size = Math.abs(e.deltaY) * (e.deltaMode ? 40 : 1)
    // Let the tail of a flick die away. A change of direction always takes effect.
    if (size <= 1) return
    const fresh = now - last > 160 || e.deltaY * before < 0 || !id && size >= 50 && size === Math.abs(before)
    last = now; before = Math.sign(e.deltaY) * size
    if (fresh && !entering(e.deltaY)) turn(Math.sign(e.deltaY))
  }, {passive:false})
  addEventListener('keydown', e => {
    if (!roomy.matches || covered() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,[role=radiogroup],[role=group]')) return
    if (e.key === ' ' && e.target.closest('button')) return
    const way = {ArrowDown:1, PageDown:1, ' ':e.shiftKey ? -1 : 1, ArrowUp:-1, PageUp:-1}[e.key], end = {Home:poster, End:pages.at(-1)}[e.key]
    if (!way && !end) return
    e.preventDefault()
    if (end) go(end, true)
    else if (!id || !e.repeat) turn(way)
  })
  addEventListener('click', e => {
    const to = e.target.closest('a[href^="#"]'), el = to && $(to.hash.slice(1))
    if (!el || !roomy.matches || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (at(el) !== scrollY) {
      history.replaceState({page:nearest().id, link:[...document.links].indexOf(to)}, '')
      history.pushState({page:el.id}, '', to.hash)
    }
    go(el, true)
    el.tabIndex = -1
    el.focus({preventScroll:true})
  })
  // The pictures are already in the window behind the eye when Tab reaches their first control.
  addEventListener('focusin', e => {
    if (!roomy.matches || !e.target.matches(':focus-visible')) return
    if (copy.contains(e.target) && scrollY !== at(copy)) go(copy, true)
  })
  // A fragment names the destination. On reload the browser may leave us halfway through a turn.
  function restore(e) {
    cancelAnimationFrame(id)
    id = 0
    const reload = e.type === 'pageshow' && performance.getEntriesByType('navigation')[0].type === 'reload'
    requestAnimationFrame(() => {
      if (!roomy.matches) return
      const target = $(e.state?.page || location.hash.slice(1))
      go(!reload && pages.includes(target) ? target : nearest(), true)
      if (e.state?.link != null) document.links[e.state.link].focus({preventScroll:true})
    })
  }
  addEventListener('pageshow', restore)
  addEventListener('popstate', restore)
  // The scrollbar, a finger or the Tab key can leave it between two pages.
  addEventListener('scroll', () => {
    clearTimeout(idle)
    if (id || !roomy.matches) return
    idle = setTimeout(() => { if (Math.abs(at(nearest()) - scrollY) > 1 && !covered()) go(nearest()) }, 220)
  }, {passive:true})
  addEventListener('resize', () => { if (roomy.matches) go(here, true) })
  addEventListener('scrollend', () => { if (!id) here = nearest() })
  return {
    go:el => roomy.matches ? go(el.closest('.page'), true) : el.scrollIntoView({block:'nearest'}),
    step(way, el) {
      const next = pages[pages.indexOf(el.closest('.page')) + way]
      if (!next) return false
      roomy.matches ? go(next) : next.scrollIntoView({behavior:calm ? 'instant' : 'smooth', block:'start'})
      return true
    }
  }
})()
