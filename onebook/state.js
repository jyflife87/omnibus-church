/** 뽑은 책과 읽음 표시는 이 기기에만 저장한다. 서버로 보내지 않는다. */
const KEY = 'onebook-2027'
const SEASON_START = '2027-01-01'
const DAY_MS = 86_400_000
export const DAYS = 7

export function localDate(now = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 송구영신예배에서 자정 전에 뽑아도 새해 첫날이 1일째가 된다. */
export const startDate = drawnOn => (drawnOn < SEASON_START ? SEASON_START : drawnOn)

export const dayNumber = (start, today) => Math.round((Date.parse(today) - Date.parse(start)) / DAY_MS) + 1

export const createRecord = (slug, drawnOn) => ({ slug, drawnOn, done: Array(DAYS).fill(false) })

export const toggleDay = (record, index) => ({ ...record, done: record.done.map((v, i) => (i === index ? !v : v)) })

export function loadRecord(storage) {
  try {
    const r = JSON.parse(storage.getItem(KEY))
    const valid = typeof r?.slug === 'string' && typeof r.drawnOn === 'string' && Array.isArray(r.done) && r.done.length === DAYS
    return valid ? r : null
  } catch {
    return null // 저장이 막혔거나 기록이 깨진 경우: 뽑기 전 상태로 본다.
  }
}

export function saveRecord(storage, record) {
  try {
    storage.setItem(KEY, JSON.stringify(record))
    return true
  } catch {
    return false // 부르는 쪽에서 안내 문구를 보여 준다.
  }
}

function randomBelow(n) {
  const limit = Math.floor(2 ** 32 / n) * n
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf); while (buf[0] >= limit)
  return buf[0] % n
}

export function shuffled(items) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
