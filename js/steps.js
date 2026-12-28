// 이보다 작은 움직임은 넘기려는 뜻으로 보지 않는다.
const MIN_TRAVEL = 24
const PAUSE_MS = 180
const LINE_PX = 33
const EDGE = 2

/**
 * 고정 장면 안에서 몇 번째 걸음에 있는지 센다. 한 걸음은 한 화면 높이다.
 * @param {number} distance 장면 시작부터 스크롤한 길이
 * @param {number} height 한 화면 높이
 * @param {number} count 걸음 수
 */
export function stepAt(distance, height, count) {
  if (!(height > 0)) return 0
  return Math.min(count - 1, Math.max(0, Math.round(distance / height)))
}

/** 스크롤 위치가 놓인 자리의 번호. */
export function stopIndexAt(stops, y) {
  return Math.max(0, stops.findLastIndex(({ top }) => top <= y + EDGE))
}

/**
 * 한 번 넘길 때 갈 자리. 한 화면보다 긴 자리는 끝까지 읽은 뒤에 넘어간다.
 * @param {{top: number, bottom: number}[]} stops 자리마다 머물 수 있는 스크롤 범위
 * @param {number} y 지금 위치
 * @param {1 | -1} direction
 * @returns {{index: number, y: number, room: number}} room이 0보다 크면 이 자리 안에 더 읽을 것이 있다
 */
export function nextStop(stops, y, direction) {
  const index = stopIndexAt(stops, y)
  const { top, bottom } = stops[index]
  const isLong = bottom > top + EDGE
  if (direction > 0) {
    if (isLong && y < bottom - EDGE) return { index, y: bottom, room: bottom - y }
    const next = Math.min(stops.length - 1, index + 1)
    return { index: next, y: next === index ? bottom : stops[next].top, room: 0 }
  }
  if (isLong && y > top + EDGE && y <= bottom + EDGE) return { index, y: top, room: y - top }
  if (y > bottom + EDGE) return { index, y: bottom, room: 0 }
  const before = Math.max(0, index - 1)
  return { index: before, y: before === index ? top : stops[before].bottom, room: 0 }
}

/**
 * 휠과 트랙패드의 연속 신호를 한 번의 넘김으로 묶는다. 손을 뗀 뒤의 관성은 버린다.
 * @returns {{push: (delta: number, now: number) => 0 | 1 | -1, hold: (until: number) => void}}
 */
export function createGestureGate() {
  let lockedUntil = 0
  let isCoasting = false
  let lastTime = -Infinity
  let lastSize = 0
  let travel = 0

  const push = (delta, now) => {
    const size = Math.abs(delta)
    const isPaused = now - lastTime > PAUSE_MS
    // 관성은 줄어들기만 한다. 다시 커지거나 일정하게 이어지면 새로 굴린 것이다.
    const isFresh = isPaused || size > lastSize + MIN_TRAVEL || (size >= 100 && size === lastSize)
    lastTime = now
    lastSize = size
    if (now < lockedUntil) return 0
    if (isCoasting && !isFresh) return 0
    isCoasting = false
    travel = isPaused || Math.sign(travel) !== Math.sign(delta) ? delta : travel + delta
    if (Math.abs(travel) < MIN_TRAVEL) return 0
    return travel > 0 ? 1 : -1
  }
  const hold = (until) => {
    lockedUntil = until
    isCoasting = true
    travel = 0
  }
  return { push, hold }
}

/** 휠 신호를 픽셀로 맞춘다. */
export const wheelPixels = ({ deltaY, deltaMode }, page) => deltaY * [1, LINE_PX, page][deltaMode]
