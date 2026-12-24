const BEAT_COUNT = 3
// 세 박자가 끝난 뒤 차례로 이어지는 장면.
export const TOGETHER = BEAT_COUNT
export const ORDINARY = BEAT_COUNT + 1
export const EPIC = BEAT_COUNT + 2
// 박자마다 대상과 동작 두 걸음, 그 뒤 장면마다 한 걸음.
export const BEAT_STEPS = BEAT_COUNT * 2 + 3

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
