const STORY_COUNT = 6
const NODES_PER_STORY = 16
const GOLDEN_ANGLE = 2.39996
const GRID_COLUMNS = 3

export const NODE_COUNT = STORY_COUNT * NODES_PER_STORY

// text: 보여줄 문구, form: 점의 배치, joined: 이야기들이 한 줄로 이어졌는지
export const SCENES = [
  { text: 'name', form: 'spread', joined: false },
  { text: 'drama', form: 'stories', joined: false },
  { text: 'drama', form: 'stories', joined: true },
  { text: 'bible', form: 'ages', joined: false },
  { text: 'bible', form: 'ages', joined: true },
  { text: 'christ', form: 'light', joined: true },
  { text: 'invite', form: 'light', joined: true },
  { text: 'ordinary', form: 'around', joined: false },
  { text: 'epic', form: 'around', joined: false },
]

/**
 * 고정 장면의 진행도를 장면 번호로 바꾼다.
 * @param {number} progress 0에서 1
 * @returns {number}
 */
export function sceneAt(progress) {
  return Math.min(SCENES.length - 1, Math.max(0, Math.floor(progress * SCENES.length)))
}

/** 점이 놓일 자리. 가로 화면은 글 오른쪽, 세로 화면은 글 아래다. */
function fieldOf({ width, height }) {
  return width > height
    ? { left: width * 0.55, top: height * 0.18, width: width * 0.39, height: height * 0.66 }
    : { left: width * 0.08, top: height * 0.57, width: width * 0.84, height: height * 0.36 }
}

/** 한 이야기 안에서 점이 놓이는 자리. 반지름 1인 원 안에 고르게 퍼진다. */
function offsetOf(index) {
  const order = Math.floor(index / STORY_COUNT)
  const angle = order * GOLDEN_ANGLE + (index % STORY_COUNT) * 1.1
  const radius = Math.sqrt((order + 0.5) / NODES_PER_STORY)
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
}

const storyCenters = (place) => Array.from({ length: STORY_COUNT }, (_, story) => place(story))

function cluster(centers, radius) {
  const points = Array.from({ length: NODE_COUNT }, (_, index) => {
    const center = centers[index % STORY_COUNT]
    const offset = offsetOf(index)
    return { x: center.x + offset.x * radius, y: center.y + offset.y * radius }
  })
  return { centers, points }
}

/** 서로 떨어진 여섯 이야기. 한 줄로 이을 수 있게 둘째 줄은 거꾸로 놓는다. */
function arrangeStories(size) {
  const field = fieldOf(size)
  const cell = { width: field.width / GRID_COLUMNS, height: field.height / 2 }
  const centers = storyCenters((story) => {
    const row = Math.floor(story / GRID_COLUMNS)
    const column = row === 0 ? story : STORY_COUNT - 1 - story
    const sway = (column % 2 === 0 ? -0.1 : 0.1) * cell.height
    return { x: field.left + cell.width * (column + 0.5), y: field.top + cell.height * (row + 0.5) + sway }
  })
  return cluster(centers, Math.min(cell.width, cell.height) * 0.36)
}

/** 시대를 따라 차례로 올라가는 이야기들. */
function arrangeAges(size) {
  const field = fieldOf(size)
  const step = field.width / STORY_COUNT
  const centers = storyCenters((story) => ({
    x: field.left + step * (story + 0.5),
    y: field.top + field.height * (0.8 - 0.12 * story + (story % 2 === 0 ? 0.05 : -0.05)),
  }))
  return cluster(centers, Math.min(step * 0.58, field.height * 0.14))
}

/** 모든 이야기가 한 빛으로 모인다. */
function arrangeLight({ width, height }) {
  const center = { x: width / 2, y: height * 0.32 }
  return cluster(storyCenters(() => center), Math.min(width, height) * 0.075)
}

function arrangeRandom(size, random, pick) {
  const { centers } = arrangeStories(size)
  return { centers, points: Array.from({ length: NODE_COUNT }, () => pick(random(), random())) }
}

/**
 * 장면에 맞는 점의 자리를 정한다.
 * @param {string} form
 * @param {{width: number, height: number}} size
 * @param {() => number} random
 * @returns {{centers: {x: number, y: number}[], points: {x: number, y: number}[]}}
 */
export function arrange(form, size, random = Math.random) {
  if (form === 'stories') return arrangeStories(size)
  if (form === 'ages') return arrangeAges(size)
  if (form === 'light') return arrangeLight(size)
  if (form === 'around') {
    // 가운데 문구를 비우고 위아래로 흩는다.
    return arrangeRandom(size, random, (a, b) => ({ x: a * size.width, y: size.height * (b < 0.5 ? 0.08 + b * 0.36 : 0.28 + b * 0.64) }))
  }
  const field = fieldOf(size)
  return arrangeRandom(size, random, (a, b) => ({ x: field.left + a * field.width, y: field.top + b * field.height }))
}
