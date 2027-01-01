export const DOT_COUNT = 180
const BARS = 60
const SHORT_PX = 640
const GOLDEN = 0.618034
const TAU = Math.PI * 2

/** 점마다 늘 같은 값을 주는 흩뿌림. 0에서 1. */
const scatter = (index, salt) => {
  const value = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

const isWide = ({ width, height }) => width > height

/** 무대의 빛이 우리 쪽으로 넓게 번져 온다. */
function beam(index, size, seconds) {
  const along = (index * GOLDEN) % 1
  const spread = (scatter(index, 1) - 0.5) * (0.08 + along * 0.44)
  const sway = Math.sin(seconds * 0.5 + index) * 0.008
  return isWide(size)
    ? { x: size.width * (0.7 - along * 0.68), y: size.height * (0.42 + along * 0.3 + spread + sway) }
    : { x: size.width * (0.5 + spread * 1.5), y: size.height * (0.62 - along * 0.5 + sway) }
}

/** 말씀이 음파로 울린다. 점 세 개가 막대 하나를 이룬다. */
function voice(index, { width, height }, seconds) {
  const bar = index % BARS
  const side = Math.floor(index / BARS) - 1
  const along = bar / (BARS - 1)
  const envelope = Math.sin(along * Math.PI) ** 1.4
  const beat = Math.abs(Math.sin(bar * 0.55 + seconds * 1.6) * Math.cos(bar * 0.21 - seconds * 0.9))
  return { x: width * (0.05 + along * 0.9), y: height * 0.83 + side * height * 0.115 * envelope * (0.18 + 0.82 * beat) }
}

/** 집이 놓일 자리. 제목 줄 오른쪽의 빈 곳이고, 공과 칸 바로 위에 선다. */
function homeOf(size) {
  const { width, height } = size
  if (!isWide(size)) return { x: width * 0.84, top: height * 0.085, tall: height * 0.07 }
  const tall = height * 0.2
  return { x: width * 0.84, top: height * 0.34 - tall, tall }
}

// 지붕 두 면, 벽, 바닥, 벽. 가로는 집 높이에 견준 길이, 세로는 지붕 꼭대기 0에서 바닥 1까지.
const HOUSE = [[[-0.62, 0.48], [0, 0]], [[0, 0], [0.62, 0.48]], [[-0.45, 0.36], [-0.45, 1]], [[-0.45, 1], [0.45, 1]], [[0.45, 1], [0.45, 0.36]]]
// 선마다 한 몫, 집 안의 빛에 두 몫씩 점을 나눈다.
const HOUSE_PARTS = HOUSE.length + 2
const HOUSE_STEPS = Math.ceil(DOT_COUNT / HOUSE_PARTS) - 1

/** 울리던 말씀이 우리 집에 모여 집 안의 빛이 된다. */
function home(index, size, seconds) {
  const { x, top, tall } = homeOf(size)
  const place = (across, down) => ({ x: x + across * tall, y: top + down * tall })
  const part = index % HOUSE_PARTS
  const turn = Math.floor(index / HOUSE_PARTS)
  if (part >= HOUSE.length) {
    const order = (part - HOUSE.length) * HOUSE_STEPS + turn
    const radius = 0.17 * Math.sqrt(order / (HOUSE_STEPS * 2))
    const angle = order * GOLDEN * TAU + seconds * 0.15
    return place(Math.cos(angle) * radius, 0.66 + Math.sin(angle) * radius)
  }
  const [[fromX, fromY], [toX, toY]] = HOUSE[part]
  const along = turn / HOUSE_STEPS
  return place(fromX + (toX - fromX) * along, fromY + (toY - fromY) * along)
}

/** 책장 사이를 떠다니는 빛. */
function dust(index, { width, height }, seconds) {
  return {
    x: width * scatter(index, 2) + Math.cos(seconds * 0.3 + index) * 10,
    y: height * scatter(index, 3) + Math.sin(seconds * 0.24 + index * 2) * 10,
  }
}

/** 십자가가 놓일 자리. 가로 화면은 글 오른쪽, 세로 화면은 글 아래다. */
export function crossOf(size) {
  const { width, height } = size
  if (isWide(size)) return { x: width * 0.74, y: height * 0.4, top: 0, arm: Math.min(width * 0.15, height * 0.25), foot: height * 0.86 }
  return { x: width * 0.5, y: height * 0.57, top: height * 0.39, arm: width * 0.27, foot: height * 0.94 }
}

/** 위에서 아래로: 하나님께. */
function upright(index, size) {
  const { x, top, foot } = crossOf(size)
  return { x, y: top + (foot - top) * ((index * GOLDEN) % 1) }
}

/** 옆으로: 이웃에게. */
function cross(index, size) {
  if (index % 3 !== 0) return upright(index, size)
  const { x, y, arm } = crossOf(size)
  return { x: x + arm * (((index / 3) * GOLDEN) % 1 * 2 - 1), y }
}

/** 온 사방으로: 세상에서. */
function world(index, size, seconds) {
  if (index % 5 < 2) return cross(index - (index % 5 === 1 && index % 3 === 0 ? 1 : 0), size)
  const { x, y } = crossOf(size)
  const angle = index * GOLDEN * TAU
  const reach = Math.min(size.width * (isWide(size) ? 0.24 : 0.46), size.height * (isWide(size) ? 0.46 : 0.2)) * (0.3 + 0.7 * Math.sqrt(scatter(index, 4)))
  const breath = 1 + Math.sin(seconds * 0.7 + index) * 0.02
  return { x: x + Math.cos(angle) * reach * breath, y: y + Math.sin(angle) * reach * breath }
}

/** 빛이 놓일 자리. 낮은 화면에서는 제목을 피해 가장자리로 물러난다. */
export function lightOf(size) {
  const { width, height } = size
  const isShort = height < SHORT_PX
  if (isWide(size)) return { x: width * (isShort ? 0.88 : 0.76), y: height * (isShort ? 0.7 : 0.42) }
  return { x: width * 0.5, y: height * (isShort ? 0.86 : 0.15) }
}

/** 모든 점이 한 빛으로 모여 기다린다. */
function light(index, size, seconds) {
  const { x, y } = lightOf(size)
  const radius = Math.min(size.width, size.height) * 0.15 * Math.sqrt(scatter(index, 5))
  const angle = index * GOLDEN * TAU + seconds * 0.08
  return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius }
}

const FORMS = { beam, voice, home, dust, upright, cross, world, light }

// dots, bars, vertical, horizontal, rays, glow: 장면마다 보이는 것의 세기
const DARK = { dots: 0, bars: 0, vertical: 0, horizontal: 0, rays: 0, glow: 0 }
export const LEVELS = {
  none: DARK,
  beam: { ...DARK, dots: 0.75 },
  voice: { ...DARK, dots: 0.9, bars: 0.5 },
  home: { ...DARK, dots: 0.95 },
  dust: { ...DARK, dots: 0.45 },
  upright: { ...DARK, dots: 0.9, vertical: 1 },
  cross: { ...DARK, dots: 0.9, vertical: 1, horizontal: 1 },
  world: { ...DARK, dots: 1, vertical: 1, horizontal: 1, rays: 0.32 },
  light: { ...DARK, dots: 0.95, glow: 1 },
}

// 화면마다 이어지는 모양. at은 그 화면에 들어온 뒤의 시간(ms)이다.
export const TIMELINES = {
  about: [{ form: 'beam', at: 0 }],
  messages: [{ form: 'voice', at: 0 }],
  family: [{ form: 'home', at: 0 }],
  study: [{ form: 'dust', at: 0 }],
  answer: [{ form: 'upright', at: 0 }, { form: 'cross', at: 1300 }, { form: 'world', at: 2600 }],
  visit: [{ form: 'light', at: 0 }],
}

/**
 * 한 점이 놓일 자리.
 * @param {string} form
 * @param {number} index
 * @param {{width: number, height: number}} size
 * @param {number} seconds
 */
export const placeOf = (form, index, size, seconds = 0) => FORMS[form](index, size, seconds)

/** 화면에 들어온 지 elapsed(ms)만큼 지났을 때의 모양. */
export function formAt(name, elapsed) {
  const timeline = TIMELINES[name]
  if (!timeline) return 'none'
  return timeline.findLast(({ at }) => at <= elapsed)?.form ?? timeline[0].form
}

/** 음파 막대의 위 점과 아래 점. */
export const BAR_LINKS = Array.from({ length: BARS }, (_, bar) => [bar, bar + BARS * 2])
/** 세상으로 뻗는 점들. */
export const RAY_DOTS = Array.from({ length: DOT_COUNT }, (_, index) => index).filter((index) => index % 5 >= 2)
