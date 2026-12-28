const BEAT_COUNT = 3
// 세 박자가 끝난 뒤 한 화면에 모이는 장면.
export const TOGETHER = BEAT_COUNT
// 박자마다 대상과 동작 두 걸음, 마지막에 모이는 한 걸음.
export const BEAT_STEPS = BEAT_COUNT * 2 + 1

/**
 * 고정 장면의 진행도를 박자로 바꾼다.
 * @param {number} progress 0에서 1
 * @returns {{beat: number, acted: boolean}}
 */
export function beatAt(progress) {
  const step = Math.min(BEAT_STEPS - 1, Math.max(0, Math.floor(progress * BEAT_STEPS)))
  if (step >= BEAT_COUNT * 2) return { beat: step - BEAT_COUNT, acted: false }
  return { beat: Math.floor(step / 2), acted: step % 2 === 1 }
}
