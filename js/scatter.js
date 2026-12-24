const COUNT_WIDE = 2600
const COUNT_NARROW = 1000
const NARROW_PX = 700
const MAX_PIXEL_RATIO = 2
const BURST_MS = 900
const SAMPLE_STEP = 3
const CLEARANCE_PX = 28

const easeOut = (t) => 1 - (1 - t) ** 4

/** 화면에 보이던 글자를 같은 자리에 그려, 글자를 이루는 점들을 얻는다. */
function samplePoints(words, stageBox) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(stageBox.width)
  canvas.height = Math.round(stageBox.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.textBaseline = 'middle'
  return words.flatMap((word) => {
    const box = word.getBoundingClientRect()
    const style = getComputedStyle(word)
    const left = Math.max(0, Math.floor(box.left - stageBox.left))
    const top = Math.max(0, Math.floor(box.top - stageBox.top))
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.fillText(word.textContent, left, top + box.height / 2, box.width)
    const width = Math.ceil(box.width)
    const height = Math.ceil(box.height)
    const { data } = ctx.getImageData(left, top, width, height)
    const points = []
    for (let y = 0; y < height; y += SAMPLE_STEP) {
      for (let x = 0; x < width; x += SAMPLE_STEP) {
        if (data[(y * width + x) * 4 + 3] > 128) points.push({ x: left + x, y: top + y, color: style.color })
      }
    }
    return points
  })
}

/** 문구가 놓일 자리를 비워 두고 화면 전체에서 도착점을 고른다. */
function pickLanding(stageBox, quietBox) {
  const point = { x: Math.random() * stageBox.width, y: Math.random() * stageBox.height }
  const x = point.x + stageBox.left
  const y = point.y + stageBox.top
  const isQuiet = x > quietBox.left - CLEARANCE_PX && x < quietBox.right + CLEARANCE_PX
    && y > quietBox.top - CLEARANCE_PX && y < quietBox.bottom + CLEARANCE_PX
  return isQuiet ? pickLanding(stageBox, quietBox) : point
}

function createDots(words, stageBox, quietBox) {
  const points = samplePoints(words, stageBox)
  if (points.length === 0) return []
  const count = stageBox.width < NARROW_PX ? COUNT_NARROW : COUNT_WIDE
  return Array.from({ length: count }, () => {
    const from = points[Math.floor(Math.random() * points.length)]
    const depth = Math.random() ** 3
    return { from, to: pickLanding(stageBox, quietBox), phase: Math.random() * Math.PI * 2, size: 0.7 + depth * 1.9, alpha: 0.25 + depth * 0.7 }
  })
}

function drawDot(ctx, dot, elapsed) {
  const t = easeOut(Math.min(1, elapsed / BURST_MS))
  const seconds = elapsed / 1000
  const x = dot.from.x + (dot.to.x - dot.from.x) * t + Math.cos(seconds * 0.22 + dot.phase) * 9 * t
  const y = dot.from.y + (dot.to.y - dot.from.y) * t + Math.sin(seconds * 0.18 + dot.phase) * 9 * t
  ctx.globalAlpha = 1 + (dot.alpha - 1) * t
  ctx.fillStyle = dot.from.color
  ctx.beginPath()
  ctx.arc(x, y, dot.size, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * 화면의 글자를 점으로 흩뜨리는 장면을 만든다.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement[]} words 흩어질 글자
 * @param {HTMLElement} quiet 점이 가리지 않아야 할 문구
 * @returns {{play: () => void, stop: () => void}}
 */
export function createScatter(canvas, words, quiet) {
  const ctx = canvas.getContext('2d')
  let frame = 0

  const stop = () => {
    cancelAnimationFrame(frame)
    // 확대 배율과 상관없이 전체를 지운다.
    ctx.resetTransform()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }
  const play = () => {
    stop()
    const stageBox = canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    canvas.width = Math.round(stageBox.width * ratio)
    canvas.height = Math.round(stageBox.height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const dots = createDots(words, stageBox, quiet.getBoundingClientRect())
    const startedAt = performance.now()
    const loop = (now) => {
      ctx.clearRect(0, 0, stageBox.width, stageBox.height)
      dots.forEach((dot) => drawDot(ctx, dot, Math.max(0, now - startedAt)))
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
  }
  return { play, stop }
}
