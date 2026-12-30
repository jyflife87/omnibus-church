import { BAR_LINKS, crossOf, DOT_COUNT, formAt, LEVELS, lightOf, placeOf, RAY_DOTS } from './journey-scenes.js'

const MAX_PIXEL_RATIO = 2
const MAX_FRAME_SECONDS = 0.05
// 나타날 때는 천천히, 사라질 때는 점들이 흩어지기 전에 빨리.
const RISE_SPEED = 2
const FALL_SPEED = 11
// 화면을 이만큼 채우면 그 화면에 들어온 것으로 본다.
const ARRIVED = 0.45
const VIOLET = '167 139 250'
const COLORS = ['#a78bfa', '#e9e4f5', '#c4b5fd']

const mix = (from, to, amount) => from + (to - from) * amount

function line(ctx, from, to) {
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

function drawBars(ctx, points, strength) {
  if (strength < 0.01) return
  ctx.strokeStyle = `rgb(${VIOLET})`
  ctx.lineWidth = 2
  // 점들이 제자리에 모인 뒤에야 막대가 또렷해진다.
  ctx.globalAlpha = strength ** 3 * 4
  BAR_LINKS.forEach(([top, bottom]) => line(ctx, points[top], points[bottom]))
}

/** 위에서 내려오는 선과 옆으로 잇는 선이 십자가를 이룬다. */
function drawCross(ctx, size, { vertical, horizontal, rays }, points) {
  if (vertical < 0.01) return
  const { x, y, top, arm, foot } = crossOf(size)
  ctx.strokeStyle = `rgb(${VIOLET})`
  ctx.lineWidth = 1
  ctx.globalAlpha = rays
  if (rays > 0.01) RAY_DOTS.forEach((index) => line(ctx, { x, y }, points[index]))
  const strokes = [[{ x, y: top }, { x, y: mix(top, foot, vertical) }, vertical], [{ x: x - arm * horizontal, y }, { x: x + arm * horizontal, y }, horizontal]]
  strokes.forEach(([from, to, strength]) => {
    if (strength < 0.01) return
    ctx.globalAlpha = 0.2 * strength
    ctx.lineWidth = 14
    line(ctx, from, to)
    ctx.globalAlpha = strength
    ctx.lineWidth = 3
    line(ctx, from, to)
  })
}

function drawGlow(ctx, size, strength) {
  if (strength < 0.01) return
  const { x, y } = lightOf(size)
  const radius = Math.min(size.width, size.height) * 0.42
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, `rgb(241 238 248 / ${0.85 * strength})`)
  gradient.addColorStop(0.14, `rgb(${VIOLET} / ${0.6 * strength})`)
  gradient.addColorStop(0.5, `rgb(${VIOLET} / ${0.14 * strength})`)
  gradient.addColorStop(1, `rgb(${VIOLET} / 0)`)
  ctx.globalAlpha = 1
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function drawDots(ctx, points, strength, seconds) {
  points.forEach(({ x, y }, index) => {
    ctx.globalAlpha = strength * (0.72 + 0.28 * Math.sin(seconds * 1.4 + index))
    ctx.fillStyle = COLORS[index % COLORS.length]
    ctx.beginPath()
    ctx.arc(x, y, 1.3 + (index % 4) * 0.5, 0, Math.PI * 2)
    ctx.fill()
  })
}

function createPainter(canvas, getForm) {
  const ctx = canvas.getContext('2d')
  let size = { width: 0, height: 0 }
  let points = null
  let levels = LEVELS.none
  let lastForm = 'none'
  let last = 0
  let frame = 0

  const allPlaces = (form, seconds) => Array.from({ length: DOT_COUNT }, (_, index) => placeOf(form, index, size, seconds))
  const loop = (now) => {
    const seconds = now / 1000
    const passed = Math.min(MAX_FRAME_SECONDS, Math.max(0, now - last) / 1000)
    last = now
    const form = getForm(now)
    if (form !== 'none') lastForm = form
    if (lastForm !== 'none') {
      const goals = allPlaces(lastForm, seconds)
      // 점마다 따라가는 빠르기가 달라 한꺼번에 끌려가지 않고 흐르듯 옮겨 간다.
      points = points
        ? points.map((point, i) => {
          const amount = 1 - Math.exp(-(2.6 + (i % 7) * 0.45) * passed)
          return { x: mix(point.x, goals[i].x, amount), y: mix(point.y, goals[i].y, amount) }
        })
        : goals
    }
    const ease = (from, to) => 1 - Math.exp(-(to > from ? RISE_SPEED : FALL_SPEED) * passed)
    levels = Object.fromEntries(Object.entries(LEVELS[form]).map(([key, value]) => [key, mix(levels[key], value, ease(levels[key], value))]))
    ctx.clearRect(0, 0, size.width, size.height)
    if (points) {
      drawGlow(ctx, size, levels.glow)
      drawBars(ctx, points, levels.bars)
      drawCross(ctx, size, levels, points)
      drawDots(ctx, points, levels.dots, seconds)
      ctx.globalAlpha = 1
    }
    frame = requestAnimationFrame(loop)
  }
  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect()
    if (width === 0 || height === 0) return
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    size = { width, height }
    points = null
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  return {
    setRunning: (isRunning) => {
      cancelAnimationFrame(frame)
      frame = isRunning ? requestAnimationFrame(loop) : 0
    },
  }
}

/**
 * 이야기 장면 뒤의 화면들을 하나로 잇는다. 같은 점들이 화면을 떠나지 않고 모양만 바꾼다.
 * @param {HTMLElement[]} sections id가 있는 화면들. 들어온 화면에는 is-here가 붙는다.
 */
export function startJourney(sections) {
  const canvas = document.createElement('canvas')
  canvas.className = 'journey-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  document.querySelector('main').prepend(canvas)
  let current = { id: '', since: 0 }
  let isRunning = false
  const painter = createPainter(canvas, (now) => formAt(current.id, now - current.since))

  const update = () => {
    const page = window.innerHeight
    const views = sections.map((node) => {
      const { top, bottom } = node.getBoundingClientRect()
      return { node, shown: (Math.min(bottom, page) - Math.max(top, 0)) / page }
    })
    views.forEach(({ node, shown }) => {
      if (shown > ARRIVED) node.classList.add('is-here')
      if (shown <= 0) node.classList.remove('is-here')
    })
    const id = views.find(({ shown }) => shown > ARRIVED)?.node.id ?? ''
    if (id !== current.id) current = { id, since: performance.now() }
    const shouldRun = views.some(({ shown }) => shown > 0)
    if (shouldRun === isRunning) return
    isRunning = shouldRun
    canvas.classList.toggle('is-shown', isRunning)
    painter.setRunning(isRunning)
  }
  update()
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', update)
}
