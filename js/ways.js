import { addStops } from './stepper.js'
import { stepAt } from './steps.js'

// 대상이 먼저 나오고, 잠시 뒤 동작이 따라 나온다.
const ACT_DELAY_MS = 650
// 화면이 이만큼 들어온 뒤에 첫 박자를 시작한다.
const ARRIVED = -0.1

/** 하나님께 청종, 이웃에게 경청, 세상에서 증언, 그리고 셋이 모이는 장면. */
export function startWays(ways) {
  const stage = ways.querySelector('.ways-stage')
  const beats = [...ways.querySelectorAll('.beat')]
  const together = beats.length
  let current = null
  let timer = 0

  const show = (beat) => {
    clearTimeout(timer)
    current = beat
    beats.forEach((node, index) => {
      node.classList.toggle('is-on', index === beat)
      node.classList.remove('is-acted')
    })
    ways.classList.toggle('is-together', beat === together)
    if (beats[beat]) timer = setTimeout(() => beats[beat].classList.add('is-acted'), ACT_DELAY_MS)
  }
  const update = () => {
    const height = stage.offsetHeight
    const distance = -ways.getBoundingClientRect().top
    const beat = distance < height * ARRIVED ? null : stepAt(distance, height, together + 1)
    if (beat !== current) show(beat)
  }
  // 화면에는 한 박자씩 보이지만 스크린 리더는 전체 문구를 한 번에 읽게 한다.
  ways.setAttribute('role', 'img')
  ways.setAttribute('aria-label', beats.map((node) => node.textContent.trim()).join(' '))
  ways.classList.add('is-pinned')
  addStops(ways, together + 1)
  update()
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', update)
}
