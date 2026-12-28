const EASE = 'cubic-bezier(0.65, 0, 0.2, 1)'
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
const LEAVE_MS = 280
const NONE = 'none'

// 같은 단어가 자리를 옮기고 뒤에 새 단어가 붙는 장면: OMNIBUS → OMNIBUS DRAMA
const GLIDE = { delay: 80, duration: 620 }
const LETTERS = { delay: 680, duration: 600, gap: 65 }
const LINES = { delay: 1080, duration: 650, gap: 160 }

// 문장 틀은 남고 달라지는 말만 차례로 바뀌는 장면: 드라마 → 성경
const TITLE_OUT = { delay: 160 }
const TITLE_IN = { delay: 430, duration: 700 }
const SWAP_OUT = { delay: 720, gap: 220 }
const SWAP_IN = { delay: 970, duration: 650, gap: 220 }
const TURN_IN = { delay: 1500, duration: 650 }

const all = (node, selector) => [...node.querySelectorAll(selector)]
const isShown = (node) => getComputedStyle(node).visibility === 'visible'

/** 이어 붙는 단어를 한 글자씩 움직일 수 있게 나눈다. */
export function splitLetters(node) {
  node.replaceChildren(...[...node.textContent].map((letter) => {
    const span = document.createElement('span')
    span.className = 'letter'
    span.textContent = letter
    return span
  }))
}

function stopMotion(text) {
  text.getAnimations({ subtree: true }).forEach((motion) => motion.cancel())
}

function leave(nodes, { delay = 0, gap = 0 } = {}, transform = NONE) {
  // 문장 상자는 이미 숨겨졌으므로 사라지는 동안만 보이게 한다.
  nodes.forEach((node, index) => node.animate(
    [{ visibility: 'visible', opacity: 1, transform: NONE }, { visibility: 'visible', opacity: 0, transform }],
    { duration: LEAVE_MS, delay: delay + index * gap, easing: 'ease-in', fill: 'backwards' },
  ))
}

function arrive(nodes, { delay, duration, gap = 0 }, transform) {
  nodes.forEach((node, index) => node.animate(
    [{ opacity: 0, transform }, { opacity: 1, transform: NONE }],
    { duration, delay: delay + index * gap, easing: EASE_OUT, fill: 'backwards' },
  ))
}

/** 같은 단어를 새 자리로 옮기고 나머지 글을 바꾼다. */
function prepareCarry(from, to) {
  const word = from.querySelector('.word')
  const start = word.getBoundingClientRect()
  const { color } = getComputedStyle(word)
  const leaving = all(from, '.letter, .line, .turn').filter(isShown)
  return () => {
    const next = to.querySelector('.word')
    const end = next.getBoundingClientRect()
    next.animate(
      [{ transform: `translate(${start.left - end.left}px, ${start.top - end.top}px)`, color }, { transform: NONE, color: getComputedStyle(next).color }],
      { ...GLIDE, easing: EASE, fill: 'backwards' },
    )
    leave(leaving)
    arrive(all(to, '.letter'), LETTERS, 'translateX(0.5em)')
    arrive(all(to, '.line'), LINES, 'translateY(0.35em)')
  }
}

/** 두 문장에 함께 있는 말은 그대로 두고 달라지는 말만 위로 넘긴다. */
function prepareSwap(from, to) {
  const turn = all(from, '.turn').filter(isShown)
  return () => {
    leave(turn)
    leave(all(from, '.title'), TITLE_OUT, 'translateY(-0.3em)')
    leave(all(from, '.swap'), SWAP_OUT, 'translateY(-0.3em)')
    arrive(all(to, '.title'), TITLE_IN, 'translateY(0.22em)')
    arrive(all(to, '.swap'), SWAP_IN, 'translateY(0.22em)')
    arrive(all(to, '.turn'), TURN_IN, 'translateY(0.35em)')
  }
}

/**
 * 이어지는 두 문장이면 연결 동작을 준비한다. 문장이 바뀌기 전에 불러 지금 모습을 기억하고,
 * 바뀐 뒤에 돌려받은 함수를 불러 시작한다.
 * @returns {(() => void) | null} 이어지는 말이 없으면 null
 */
export function prepareHandover(from, to) {
  const share = (selector) => Boolean(from?.querySelector(selector) && to.querySelector(selector))
  const prepare = share('.word') ? prepareCarry : share('.swap') ? prepareSwap : null
  if (!prepare) return null
  const play = prepare(from, to)
  return () => {
    stopMotion(from)
    stopMotion(to)
    play()
  }
}
