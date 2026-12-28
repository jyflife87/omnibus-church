import { linkNearest } from './graph.js'
import { prepareHandover, splitLetters } from './carry.js'
import { addStops } from './stepper.js'
import { stepAt } from './steps.js'
import { arrange, SCENES } from './story-scenes.js'

const MAX_PIXEL_RATIO = 2
const FOLLOW_SPEED = 4.5
const NEWCOMER_SPEED = 1.4
const MAX_FRAME_SECONDS = 0.05
const COLOR_APART = [213, 208, 226]
const COLOR_ONE = [167, 139, 250]
const VIOLET = '167 139 250'

const mix = (from, to, amount) => from + (to - from) * amount
const mixPoint = (from, to, amount) => ({ x: mix(from.x, to.x, amount), y: mix(from.y, to.y, amount) })
const colorAt = (amount) => `rgb(${COLOR_APART.map((value, i) => Math.round(mix(value, COLOR_ONE[i], amount))).join(' ')})`

/** 장면마다 다른 빛의 세기. 장면이 바뀌면 이 값으로 서서히 옮겨 간다. */
function levelsOf({ text, form, joined }) {
  const isGrouped = form === 'stories' || form === 'ages'
  return {
    dots: text === 'epic' ? 0 : 1,
    links: isGrouped ? 0.6 : 0,
    joined: joined ? 1 : 0,
    glow: form === 'light' ? 1 : 0,
  }
}

function linkStories(size) {
  const { points, centers } = arrange('stories', size)
  return centers.flatMap((_, story) => {
    const members = points.map((_point, index) => index).filter((index) => index % centers.length === story)
    return linkNearest(members.map((index) => points[index])).map(([a, b]) => [members[a], members[b]])
  })
}

function drawGlow(ctx, center, radius, strength) {
  if (strength < 0.01) return
  const gradient = ctx.createRadialGradient(center.x, center.y, 0, center.x, center.y, radius)
  gradient.addColorStop(0, `rgb(241 238 248 / ${0.95 * strength})`)
  gradient.addColorStop(0.12, `rgb(${VIOLET} / ${0.75 * strength})`)
  gradient.addColorStop(0.45, `rgb(${VIOLET} / ${0.16 * strength})`)
  gradient.addColorStop(1, `rgb(${VIOLET} / 0)`)
  ctx.globalAlpha = 1
  ctx.fillStyle = gradient
  ctx.fillRect(center.x - radius, center.y - radius, radius * 2, radius * 2)
}

function drawLine(ctx, points) {
  ctx.beginPath()
  points.forEach(({ x, y }) => ctx.lineTo(x, y))
  ctx.stroke()
}

/** 이야기들을 차례로 꿰는 한 줄. */
function drawThread(ctx, centers, amount) {
  if (amount < 0.01) return
  const length = centers.slice(1).reduce((sum, { x, y }, i) => sum + Math.hypot(x - centers[i].x, y - centers[i].y), 0)
  if (length < 1) return
  ctx.setLineDash([length * amount, length])
  ctx.strokeStyle = `rgb(${VIOLET})`
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 0.2
  ctx.lineWidth = 12
  drawLine(ctx, centers)
  ctx.globalAlpha = 1
  ctx.lineWidth = 3
  drawLine(ctx, centers)
  ctx.setLineDash([])
}

/** 빛을 향해 들어오는 한 점: 당신의 이야기. */
function drawNewcomer(ctx, { width, height }, center, amount) {
  if (amount <= 0) return
  const t = 1 - (1 - Math.min(1, amount)) ** 3
  const start = { x: width * 0.06, y: height * 0.42 }
  const spot = mixPoint(start, center, t)
  ctx.strokeStyle = `rgb(${VIOLET})`
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.7
  drawLine(ctx, [start, spot])
  ctx.globalAlpha = 1
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(spot.x, spot.y, 6, 0, Math.PI * 2)
  ctx.fill()
}

function drawDots(ctx, { points, levels }, degrees, seconds) {
  ctx.fillStyle = colorAt(levels.joined)
  points.forEach(({ x, y }, index) => {
    ctx.globalAlpha = levels.dots * (0.8 + 0.2 * Math.sin(seconds * 1.3 + index))
    ctx.beginPath()
    ctx.arc(x + Math.cos(seconds * 0.5 + index) * 2, y + Math.sin(seconds * 0.4 + index) * 2, 1.6 + degrees[index] * 0.8, 0, Math.PI * 2)
    ctx.fill()
  })
}

function drawLinks(ctx, { points, levels }, links) {
  if (levels.links < 0.01) return
  ctx.strokeStyle = colorAt(levels.joined)
  ctx.lineWidth = 1
  ctx.globalAlpha = levels.links * levels.dots
  links.forEach(([a, b]) => drawLine(ctx, [points[a], points[b]]))
}

function createPainter(canvas) {
  const ctx = canvas.getContext('2d')
  let size = { width: 0, height: 0 }
  let links = []
  let degrees = []
  let scene = SCENES[0]
  let target = null
  let state = null
  let frame = 0
  let last = 0

  const step = (seconds) => {
    const amount = 1 - Math.exp(-FOLLOW_SPEED * seconds)
    const goal = levelsOf(scene)
    state = {
      points: state.points.map((point, i) => mixPoint(point, target.points[i], amount)),
      centers: state.centers.map((center, i) => mixPoint(center, target.centers[i], amount)),
      levels: Object.fromEntries(Object.entries(goal).map(([key, value]) => [key, mix(state.levels[key], value, amount)])),
      newcomer: scene.text === 'invite' ? state.newcomer + seconds / NEWCOMER_SPEED : 0,
    }
  }
  const draw = (seconds) => {
    ctx.clearRect(0, 0, size.width, size.height)
    drawGlow(ctx, state.centers[0], Math.min(size.width, size.height) * 0.3, state.levels.glow)
    drawLinks(ctx, state, links)
    drawThread(ctx, state.centers, state.levels.joined)
    drawDots(ctx, state, degrees, seconds)
    drawNewcomer(ctx, size, state.centers[0], state.newcomer)
  }
  const loop = (now) => {
    step(Math.min(MAX_FRAME_SECONDS, Math.max(0, now - last) / 1000))
    last = now
    draw(now / 1000)
    frame = requestAnimationFrame(loop)
  }
  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect()
    if (width === 0 || height === 0) return
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    size = { width, height }
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    links = linkStories(size)
    const ends = links.flat()
    target = arrange(scene.form, size)
    degrees = target.points.map((_, index) => ends.filter((end) => end === index).length)
    state = { ...target, levels: levelsOf(scene), newcomer: state?.newcomer ?? 0 }
    draw(performance.now() / 1000)
  }
  const show = (next) => {
    const isSameForm = next.form === scene.form
    scene = next
    if (!isSameForm && state) target = arrange(scene.form, size)
  }

  resize()
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame)
    if (entry.isIntersecting) frame = requestAnimationFrame(loop)
  }).observe(canvas)
  return { show }
}

/**
 * 교회 이름에서 One Epic까지 이어지는 고정 장면을 시작한다.
 * @param {HTMLElement} scroll 스크롤 길이를 가진 바깥 상자
 */
export function startStory(scroll) {
  const texts = [...scroll.querySelectorAll('.story-text')]
  // 화면에는 한 장면씩 보이지만 스크린 리더는 전체 문구를 한 번에 읽게 한다.
  scroll.setAttribute('role', 'img')
  scroll.setAttribute('aria-label', texts.map((node) => node.innerText.trim().replace(/\s+/g, ' ')).join(' '))
  scroll.querySelectorAll('.joined-word').forEach(splitLetters)
  scroll.classList.add('is-pinned')
  addStops(scroll, SCENES.length)
  const stage = scroll.querySelector('.story-stage')
  const painter = createPainter(scroll.querySelector('.story-canvas'))
  let current = -1
  let shown = null

  const showText = (name) => {
    const next = texts.find((node) => node.dataset.text === name)
    if (next === shown) return
    const play = prepareHandover(shown, next)
    texts.forEach((node) => {
      node.classList.toggle('is-on', node === next)
      node.classList.toggle('is-carried', node === next && play !== null)
    })
    play?.()
    shown = next
  }

  const update = () => {
    const index = stepAt(-scroll.getBoundingClientRect().top, stage.offsetHeight, SCENES.length)
    if (index === current) return
    current = index
    const scene = SCENES[index]
    showText(scene.text)
    scroll.classList.toggle('is-joined', scene.joined)
    painter.show(scene)
  }
  update()
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', update)
}
