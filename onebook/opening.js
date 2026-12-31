/** 공개 시각. 미리 올려 두어도 이 시각 전에는 기다리는 화면만 보인다. */
export const OPENS_AT = Date.parse('2026-12-31T23:59:00+09:00')
const PREVIEW_HOSTS = ['127.0.0.1', 'localhost']

export const isOpen = (host, now = Date.now()) => now >= OPENS_AT || PREVIEW_HOSTS.includes(host)

export function timeLeft(now = Date.now()) {
  const total = Math.max(Math.ceil((OPENS_AT - now) / 1000), 0)
  const parts = [[Math.floor(total / 3600), '시간'], [Math.floor(total / 60) % 60, '분'], [total % 60, '초']]
  const first = parts.findIndex(([n]) => n > 0)
  return `${parts.slice(first).map(([n, unit]) => n + unit).join(' ')} 남았습니다`
}
