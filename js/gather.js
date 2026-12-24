import { linkNearest } from './graph.js'

const WORD = 'OMNIBUS'
const COUNT_WIDE = 5200
const COUNT_NARROW = 1900
const NODES_WIDE = 130
const NODES_NARROW = 52
const LINK_ALPHA = 0.5
// 화면 긴 변의 이 비율보다 먼 점끼리는 잇지 않는다.
const LINK_REACH = 0.24
const COLOR_LIGHT = '#e9e4f5'
const COLOR_VIOLET = '#a78bfa'
const COLOR_LINK = '#8b7bb8'
const NARROW_PX = 700
const MAX_PIXEL_RATIO = 2
const STAGGER = 0.45

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const clamp01 = (n) => Math.min(1, Math.max(0, n))

function samplePoints(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const probe = 100
  ctx.font = `800 ${probe}px "Pretendard Variable", Pretendard, sans-serif`
  const fontSize = (probe * width * 0.86) / ctx.measureText(WORD).width
  ctx.font = ctx.font.replace(`${probe}px`, `${fontSize}px`)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(WORD, width / 2, height * 0.42)
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const step = Math.max(2, Math.round(fontSize / 90))
  const points = []
  for (let y = 0; y < canvas.height; y += step) {
    for (let x = 0; x < canvas.width; x += step) {
      if (data[(y * canvas.width + x) * 4 + 3] > 128) points.push({ x, y })
    }
  }
  return points
}

function createLights(width, height) {
  const targets = samplePoints(width, height)
  if (targets.length === 0) return []
  const count = width < NARROW_PX ? COUNT_NARROW : COUNT_WIDE
  return Array.from({ length: count }, () => {
    const target = targets[Math.floor(Math.random() * targets.length)]
    const depth = Math.random() ** 3
    return {
      fromX: Math.random() * width,
      fromY: Math.random() * height,
      toX: target.x + Math.random() * 2 - 1,
      toY: target.y + Math.random() * 2 - 1,
      // 모이는 길을 휘게 해서 한 점으로 빨려드는 느낌을 피한다.
      bend: (Math.random() - 0.5) * height * 0.5,
      delay: Math.random() * STAGGER,
      phase: Math.random() * Math.PI * 2,
      size: 0.5 + depth * 1.9,
      endSize: width < NARROW_PX ? 0.85 : 1.6,
      alpha: 0.12 + depth * 0.88,
      color: Math.random() < 0.45 ? COLOR_VIOLET : COLOR_LIGHT,
    }
  })
}

/** 빛 가운데 일부를 옵시디언 그래프처럼 선으로 잇는다. 많이 이어진 점일수록 크다. */
function createGraph(lights, { width, height }) {
  const nodes = lights.slice(0, width < NARROW_PX ? NODES_NARROW : NODES_WIDE)
  const reach = Math.max(width, height) * LINK_REACH
  const links = linkNearest(nodes.map(({ fromX, fromY }) => ({ x: fromX, y: fromY })))
    .filter(([a, b]) => Math.hypot(nodes[a].fromX - nodes[b].fromX, nodes[a].fromY - nodes[b].fromY) < reach)
  const ends = links.flat()
  const degrees = nodes.map((_, index) => ends.filter((end) => end === index).length)
  const sized = nodes.map((node, index) => ({ ...node, size: 1.6 + degrees[index] * 0.9, alpha: 0.95 }))
  return { lights: [...sized, ...lights.slice(nodes.length)], links }
}

function placeLight(light, progress, seconds) {
  const t = easeInOut(clamp01((progress - light.delay) / (1 - STAGGER)))
  const arc = Math.sin(t * Math.PI) * light.bend
  const drift = (1 - t) * 9
  return {
    t,
    x: light.fromX + (light.toX - light.fromX) * t + Math.cos(seconds * 0.22 + light.phase) * drift + arc * 0.35,
    y: light.fromY + (light.toY - light.fromY) * t + Math.sin(seconds * 0.18 + light.phase) * drift + arc,
  }
}

function drawLinks(ctx, links, places) {
  ctx.strokeStyle = COLOR_LINK
  ctx.lineWidth = 1
  links.forEach(([from, to]) => {
    const a = places[from]
    const b = places[to]
    const alpha = LINK_ALPHA * (1 - Math.max(a.t, b.t)) ** 2
    if (alpha < 0.01) return
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  })
}

function drawLight(ctx, light, { t, x, y }, seconds) {
  const twinkle = 0.78 + 0.22 * Math.sin(seconds * 1.3 + light.phase)
  ctx.globalAlpha = (light.alpha + (0.92 - light.alpha) * t) * twinkle
  ctx.fillStyle = light.color
  ctx.beginPath()
  ctx.arc(x, y, light.size + (light.endSize - light.size) * t, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * 선으로 이어진 이야기들이 교회 이름으로 모이는 장면.
 * @param {HTMLCanvasElement} canvas
 * @param {() => number} getProgress 0(흩어짐)에서 1(모임)
 * @param {boolean} still 움직임 줄이기 설정이면 모인 장면만 한 번 그린다
 */
export function startGather(canvas, getProgress, still) {
  const ctx = canvas.getContext('2d')
  let graph = { lights: [], links: [] }
  let size = { width: 0, height: 0 }
  let frame = 0

  const draw = (now) => {
    ctx.clearRect(0, 0, size.width, size.height)
    const progress = still ? 1 : getProgress()
    const seconds = still ? 0 : now / 1000
    const places = graph.lights.map((light) => placeLight(light, progress, seconds))
    drawLinks(ctx, graph.links, places)
    graph.lights.forEach((light, index) => drawLight(ctx, light, places[index], seconds))
    ctx.globalAlpha = 1
  }
  const loop = (now) => {
    draw(now)
    frame = requestAnimationFrame(loop)
  }
  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect()
    if (width === 0 || height === 0) return
    // 휴대폰 주소창이 접힐 때마다 빛이 다시 흩어지지 않게 한다.
    if (width === size.width && Math.abs(height - size.height) < 120) return
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    size = { width, height }
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    graph = createGraph(createLights(width, height), size)
    draw(performance.now())
  }

  resize()
  new ResizeObserver(resize).observe(canvas)
  if (still) return
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame)
    if (entry.isIntersecting) frame = requestAnimationFrame(loop)
  }).observe(canvas)
}
