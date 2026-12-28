const MINUTE_MS = 60_000
const DAY_MS = 86_400_000
const KST_OFFSET_MS = 9 * 60 * MINUTE_MS
const SERVICE_HOUR = 11
const SERVICE_MINUTE = 45
const DAYS_IN_WEEK = 7

/**
 * 다음 주일 예배 시각. 방문자의 시간대와 무관하게 한국 시간으로 계산한다.
 * @param {Date} now
 * @returns {Date}
 */
export function nextService(now) {
  const kst = new Date(now.getTime() + KST_OFFSET_MS)
  const daysUntilSunday = (DAYS_IN_WEEK - kst.getUTCDay()) % DAYS_IN_WEEK
  const service = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + daysUntilSunday, SERVICE_HOUR, SERVICE_MINUTE) - KST_OFFSET_MS
  return new Date(service > now.getTime() ? service : service + DAYS_IN_WEEK * DAY_MS)
}

/**
 * @param {Date} target
 * @param {Date} now
 * @returns {string}
 */
export function formatRemaining(target, now) {
  const total = Math.max(1, Math.ceil((target.getTime() - now.getTime()) / MINUTE_MS))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const minutes = total % 60
  if (days > 0) return `${days}일 ${hours}시간`
  if (hours > 0) return `${hours}시간 ${minutes}분`
  return `${minutes}분`
}
