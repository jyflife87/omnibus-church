const LOAD_TIMEOUT_MS = 8000
let requestCount = 0

/**
 * Blogger 라벨별 글 목록 주소를 만든다.
 * @param {string} blogUrl
 * @param {string} label
 * @param {number} limit
 * @returns {string}
 */
export function feedUrl(blogUrl, label, limit) {
  const base = new URL(blogUrl)
  if (base.protocol !== 'https:') throw new Error('블로그 주소는 https로 시작해야 합니다.')
  const url = new URL(`/feeds/posts/summary/-/${encodeURIComponent(label)}`, base)
  url.search = new URLSearchParams({ alt: 'json-in-script', 'max-results': String(limit) }).toString()
  return url.href
}

const toPlainText = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

function toPost(entry) {
  const url = entry.link?.find((link) => link.rel === 'alternate')?.href ?? ''
  return {
    title: entry.title?.$t?.trim() || '제목 없는 글',
    date: (entry.published?.$t ?? '').slice(0, 10).replaceAll('-', '.'),
    excerpt: toPlainText(entry.summary?.$t ?? ''),
    url,
    ...(entry.category && { labels: entry.category.map(({ term }) => term) }),
  }
}

function isFromBlog(url, blogUrl) {
  try {
    return new URL(url).origin === new URL(blogUrl).origin
  } catch {
    return false
  }
}

/**
 * Blogger 응답을 화면에 쓸 글 목록으로 바꾼다.
 * @param {any} data
 * @param {string} blogUrl 이 블로그로 가는 링크만 받아들인다
 * @returns {{title: string, date: string, excerpt: string, url: string, labels?: string[]}[]} labels는 라벨이 있는 글에만 있다
 */
export function parseFeed(data, blogUrl) {
  if (!data?.feed) throw new Error('블로그 응답 형식이 예상과 다릅니다.')
  return (data.feed.entry ?? []).map(toPost).filter((post) => isFromBlog(post.url, blogUrl))
}

/**
 * Blogger는 CORS를 허용하지 않으므로 공식 script 콜백 방식으로 읽는다.
 * @param {string} blogUrl
 * @param {string} label
 * @param {number} limit
 */
export function loadPosts(blogUrl, label, limit) {
  return new Promise((resolve, reject) => {
    requestCount += 1
    const callback = `omnibusFeed${requestCount}`
    const script = document.createElement('script')
    const finish = (settle, value) => {
      clearTimeout(timer)
      script.remove()
      // 시간 초과 뒤 늦게 도착한 응답이 오류를 내지 않도록 빈 함수로 남긴다.
      window[callback] = () => {}
      settle(value)
    }
    const timer = setTimeout(() => finish(reject, new Error('블로그 응답이 늦습니다.')), LOAD_TIMEOUT_MS)
    window[callback] = (data) => {
      try {
        finish(resolve, parseFeed(data, blogUrl))
      } catch (error) {
        finish(reject, error)
      }
    }
    script.onerror = () => finish(reject, new Error('블로그에 연결하지 못했습니다.'))
    script.src = `${feedUrl(blogUrl, label, limit)}&callback=${callback}`
    document.head.append(script)
  })
}
