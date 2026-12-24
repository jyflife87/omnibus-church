import { beatAt, EPIC, ORDINARY, TOGETHER } from './beats.js'
import { loadPosts } from './feed.js'
import { startGather } from './gather.js'
import { createScatter } from './scatter.js'
import { formatRemaining, nextService } from './schedule.js'

const BLOG_URL = 'https://omnibuschurch.blogspot.com'
const POST_LIMIT = 6
const COUNTDOWN_REFRESH_MS = 30_000

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]

function setupHero() {
  const hero = $('.hero')
  const progress = () => {
    const travel = hero.offsetHeight - window.innerHeight
    return travel > 0 ? Math.min(1, Math.max(0, window.scrollY / travel)) : 1
  }
  const gathered = () => Math.min(1, progress() / 0.72)
  const update = () => {
    const p = progress()
    hero.dataset.scene = still || p > 0.5 ? 'one' : 'many'
    $('.site-header').classList.toggle('is-past-hero', window.scrollY > hero.offsetHeight - 80)
  }
  update()
  addEventListener('scroll', update, { passive: true })
  document.fonts.load('800 100px "Pretendard Variable"', 'OMNIBUS')
    .catch(() => [])
    .then(() => startGather($('.hero-canvas'), gathered, still))
}

function setupMenu() {
  const button = $('.menu-button')
  const nav = $('#site-nav')
  const setOpen = (open) => {
    button.setAttribute('aria-expanded', String(open))
    button.textContent = open ? '닫기' : '메뉴'
    nav.classList.toggle('is-open', open)
  }
  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'))
  nav.addEventListener('click', (event) => event.target.closest('a') && setOpen(false))
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || button.getAttribute('aria-expanded') !== 'true') return
    setOpen(false)
    button.focus()
  })
}

function setupCountdown() {
  const update = () => {
    const now = new Date()
    const text = formatRemaining(nextService(now), now)
    $$('[data-countdown]').forEach((node) => { node.textContent = text })
  }
  update()
  setInterval(update, COUNTDOWN_REFRESH_MS)
}

function setupReveal() {
  if (still) return
  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
      entry.target.classList.add('is-visible')
      observer.unobserve(entry.target)
    })
  }, { rootMargin: '0px 0px -12% 0px' })
  $$('[data-reveal]').forEach((node) => observer.observe(node))
  document.documentElement.classList.add('has-motion')
}

function setupWays() {
  if (still) return
  const ways = $('.ways')
  const beats = $$('.beat')
  const scatter = createScatter($('.ways-canvas'), $$('.beat strong, .beat span'), $('.ordinary'))
  let current = -1
  let stageWidth = window.innerWidth
  const resize = () => {
    update()
    // 휴대폰 주소창이 접힐 때는 폭이 그대로이므로 다시 흩뜨리지 않는다.
    if (window.innerWidth !== stageWidth && current === ORDINARY) scatter.play()
    stageWidth = window.innerWidth
  }
  const update = () => {
    const travel = ways.offsetHeight - window.innerHeight
    const { beat, acted } = beatAt(-ways.getBoundingClientRect().top / travel)
    beats.forEach((node, index) => {
      node.classList.toggle('is-on', index === beat)
      node.classList.toggle('is-acted', index === beat && acted)
    })
    if (beat === current) return
    current = beat
    ways.classList.toggle('is-together', beat === TOGETHER)
    ways.classList.toggle('is-ordinary', beat === ORDINARY)
    ways.classList.toggle('is-epic', beat === EPIC)
    if (beat === ORDINARY) scatter.play()
    else scatter.stop()
  }
  // 화면에는 한 박자씩 보이지만 스크린 리더는 전체 문구를 한 번에 읽게 한다.
  ways.setAttribute('role', 'img')
  ways.setAttribute('aria-label', [...beats, $('.finale')].map((node) => node.textContent.trim()).join(' '))
  ways.classList.add('is-pinned')
  update()
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', resize)
}

function createPost(post) {
  const item = document.createElement('li')
  const body = document.createElement(post.url ? 'a' : 'div')
  body.className = 'post'
  if (post.url) body.href = post.url
  const parts = [['time', 'post-date', post.date], ['h3', 'post-title', post.title], ['p', 'post-excerpt', post.excerpt]]
  body.append(...parts.map(([tag, className, text]) => {
    const node = document.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }))
  item.append(body)
  return item
}

function setupPosts() {
  const list = $('.post-list')
  const status = $('.post-status')
  const tabs = $$('[data-label]')
  let current = ''

  const render = (posts, message) => {
    list.replaceChildren(...posts.map(createPost))
    status.textContent = message
  }
  const show = async (label) => {
    current = label
    tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.label === label)))
    render([], '불러오는 중입니다.')
    try {
      const posts = await loadPosts(BLOG_URL, label, POST_LIMIT)
      if (current !== label) return
      render(posts, posts.length > 0 ? '' : `아직 올라온 ${label} 글이 없습니다.`)
    } catch {
      if (current === label) render([], '목록을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.')
    }
  }
  tabs.forEach((tab) => tab.addEventListener('click', () => show(tab.dataset.label)))
  show('설교')
}

setupMenu()
setupCountdown()
setupPosts()
setupReveal()
setupWays()
setupHero()
