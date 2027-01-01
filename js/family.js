import { loadPosts } from './feed.js'

const LESSON_LABEL = '가정예배'
const GUIDE_LABEL = '가정예배 길잡이'
const EDITIONS = ['장년', '청소년', '초등학생']
// 세 편씩 열 주 치. 한참 지난 공과에 빠진 편을 채워도 새 공과로 잘못 보지 않을 만큼 읽는다.
const LESSON_LIMIT = 30
const LOADING = '불러오는 중입니다.'
const EMPTY = '아직 올라온 공과가 없습니다.'
const FAILED = '공과를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.'
const MISSING = '준비 중'

/** 글 제목 "말씀 제목 | 본문 | 편 이름"을 나눈다. 편은 라벨로 알 수 있으므로 편 이름은 버린다. */
function splitTitle(text) {
  const [title = text, passage = ''] = text.split(/[|｜]/).map((part) => part.trim()).filter((part) => part && !EDITIONS.includes(part))
  return { title, passage }
}

// 띄어쓰기나 문장 부호가 조금 달라도 같은 말씀 제목으로 본다.
const keyOf = (post) => splitTitle(post.title).title.replace(/[^\p{L}\p{N}]/gu, '')

/**
 * 가장 최근 공과의 세 편을 한 묶음으로 모은다.
 * 말씀 제목이 같은 글끼리 묶고, 같은 편이 또 나오면 제목이 같아도 다음 공과로 본다.
 * 공과의 차례는 첫 글이 올라온 차례다. 지난 공과에 빠진 편을 나중에 채워도 이번 공과가 바뀌지 않는다.
 * @param {{title: string, url: string, labels?: string[]}[]} posts 최근 글이 앞에 오는 목록
 * @returns {{title: string, passage: string, links: Record<string, string>} | null} links에는 올라온 편만 들어 있다
 */
export function latestLesson(posts) {
  const lessons = [...posts].reverse().reduce((found, post) => {
    const edition = EDITIONS.find((name) => post.labels?.includes(name))
    if (!edition) return found
    const key = keyOf(post)
    const open = found.findLast((lesson) => lesson.key === key)
    if (!open || open.posts[edition]) return [...found, { key, posts: { [edition]: post } }]
    return found.map((lesson) => (lesson === open ? { key, posts: { ...open.posts, [edition]: post } } : lesson))
  }, [])
  const latest = lessons.at(-1)?.posts
  if (!latest) return null
  const uploaded = EDITIONS.filter((name) => latest[name])
  return { ...splitTitle(latest[uploaded[0]].title), links: Object.fromEntries(uploaded.map((name) => [name, latest[name].url])) }
}

function showLesson(section, lesson, message) {
  const write = (selector, text) => { section.querySelector(selector).textContent = text }
  write('.lesson-title', lesson?.title ?? '')
  write('.lesson-passage', lesson?.passage ?? '')
  write('.lesson-status', message)
  section.querySelectorAll('.edition').forEach((card) => {
    const url = lesson?.links[card.dataset.edition]
    if (url) card.href = url
    card.querySelector('.edition-note').textContent = lesson && !url ? MISSING : ''
  })
}

async function fillLesson(section, blogUrl) {
  showLesson(section, null, LOADING)
  try {
    const lesson = latestLesson(await loadPosts(blogUrl, LESSON_LABEL, LESSON_LIMIT))
    showLesson(section, lesson, lesson ? '' : EMPTY)
    section.querySelector('.family-past').hidden = !lesson
  } catch {
    showLesson(section, null, FAILED)
  }
}

async function linkGuide(link, blogUrl) {
  try {
    const [guide] = await loadPosts(blogUrl, GUIDE_LABEL, 1)
    link.hidden = !guide
    if (guide) link.href = guide.url
  } catch {
    // 길잡이 글을 찾지 못하면 index.html에 적어 둔 라벨 목록 주소로 가게 둔다.
  }
}

/**
 * 블로그에 올린 공과와 길잡이를 가정예배 화면에 잇는다.
 * @param {HTMLElement | null} section 올린 직후 예전 index.html과 함께 열리면 없을 수 있다
 * @param {string} blogUrl
 */
export function startFamily(section, blogUrl) {
  if (!section) return
  fillLesson(section, blogUrl)
  linkGuide(section.querySelector('.family-guide'), blogUrl)
}
