import { createGestureGate, nextStop, stopIndexAt, wheelPixels } from './steps.js'

const SLIDE_MS = 750
const CUT_MS = 550
const EDGE_MS = 300
const KEYS = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight

/** 고정 장면 안에 한 화면 간격으로 멈출 자리를 놓는다. */
export function addStops(scroll, count) {
  scroll.append(...Array.from({ length: count }, (_, index) => {
    const stop = document.createElement('i')
    stop.className = 'stop'
    stop.setAttribute('aria-hidden', 'true')
    stop.style.top = `${index * 100}svh`
    return stop
  }))
}

function measure(nodes) {
  const limit = maxScroll()
  return nodes.map((node, index) => {
    const box = node.getBoundingClientRect()
    const top = Math.min(limit, Math.round(box.top + window.scrollY))
    const isLast = index === nodes.length - 1
    return { top, bottom: isLast ? limit : Math.min(limit, Math.max(top, Math.round(top + box.height - window.innerHeight))) }
  })
}

const keyDirection = (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return 0
  if (event.key !== ' ') return event.shiftKey ? 0 : KEYS[event.key] ?? 0
  if (event.target.closest('a, button')) return 0
  return event.shiftKey ? -1 : 1
}

/**
 * 한 번 굴리거나 누를 때마다 한 장면씩 넘긴다. 손가락으로 넘기는 것은 CSS 스크롤 스냅이 맡는다.
 */
export function startStepper() {
  const nodes = [...document.querySelectorAll('.stop')]
  const gate = createGestureGate()
  let slide = { y: 0, until: 0 }
  let held = 0

  // 미끄러지는 동안에는 도착할 자리를 지금 위치로 본다.
  const position = () => (performance.now() < slide.until ? slide.y : window.scrollY)
  const go = (from, target) => {
    const isSameScene = nodes[from].parentElement === nodes[target.index].parentElement && nodes[from].localName === 'i'
    const wait = isSameScene ? CUT_MS : SLIDE_MS
    const now = performance.now()
    slide = { y: target.y, until: now + wait }
    gate.hold(now + wait)
    window.scrollTo({ top: target.y, behavior: isSameScene ? 'instant' : 'smooth' })
  }

  addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.deltaY === 0 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
    if (event.target.closest?.('#site-nav.is-open')) return
    const delta = wheelPixels(event, window.innerHeight)
    const direction = gate.push(delta, performance.now())
    const stops = measure(nodes)
    const y = position()
    const target = nextStop(stops, y, Math.sign(delta))
    if (direction !== 0 && target.room > Math.abs(delta)) return
    event.preventDefault()
    if (direction === 0) return
    if (target.room > 0) {
      gate.hold(performance.now() + EDGE_MS)
      window.scrollTo({ top: target.y, behavior: 'instant' })
      return
    }
    go(stopIndexAt(stops, y), target)
  }, { passive: false })

  addEventListener('keydown', (event) => {
    const direction = keyDirection(event)
    if (direction === 0 || event.defaultPrevented || document.querySelector('#site-nav.is-open')) return
    const stops = measure(nodes)
    const y = position()
    const target = nextStop(stops, y, direction)
    if (target.room > 0) return
    event.preventDefault()
    // 누르고 있을 때 장면이 한꺼번에 지나가지 않게 한다.
    if (event.repeat && performance.now() < slide.until) return
    go(stopIndexAt(stops, y), target)
  })

  // 스크롤 막대나 스페이스 키로 두 장면 사이에 멈추면 가까운 장면에 맞춘다.
  addEventListener('scrollend', () => {
    if (matchMedia('(pointer: coarse)').matches || performance.now() < slide.until) return
    const stops = measure(nodes)
    const index = stopIndexAt(stops, window.scrollY)
    const { bottom } = stops[index]
    const next = stops[index + 1]
    if (!next || window.scrollY <= bottom + 2) return
    window.scrollTo({ top: window.scrollY - bottom < next.top - window.scrollY ? bottom : next.top, behavior: 'smooth' })
  })

  // 창 크기가 바뀌어도 보던 장면에 머문다.
  addEventListener('scroll', () => { held = stopIndexAt(measure(nodes), window.scrollY) }, { passive: true })
  let width = window.innerWidth
  addEventListener('resize', () => {
    const isAddressBar = window.innerWidth === width && matchMedia('(pointer: coarse)').matches
    width = window.innerWidth
    if (isAddressBar) return
    const { top, bottom } = measure(nodes)[held]
    if (bottom === top) window.scrollTo({ top, behavior: 'instant' })
  })
}
