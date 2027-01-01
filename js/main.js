import { startCardCarousels } from './bulletin-cards.js'
import { startFamily } from './family.js'
import { loadPosts } from './feed.js'
import { startGather } from './gather.js'
import { startJourney } from './journey.js'
import { formatRemaining, nextService } from './schedule.js'
import { addStops, startStepper } from './stepper.js'
import { stepAt } from './steps.js'
import { startStory } from './story.js'

const BLOG_URL = 'https://omnibuschurch.blogspot.com'
const POST_LIMIT = 6
const COUNTDOWN_REFRESH_MS = 30_000
const HERO_STEPS = 2
const GATHER_MS = 1900
const MAX_FRAME_MS = 50

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]

/** 목표가 바뀌면 스크롤 속도와 상관없이 같은 빠르기로 따라간다. */
function createFollower(getGoal) {
  let value = getGoal()
  let last = performance.now()
  return () => {
    const now = performance.now()
    const reach = Math.min(MAX_FRAME_MS, now - last) / GATHER_MS
    last = now
    value += Math.min(reach, Math.max(-reach, getGoal() - value))
    return value
  }
}

function setupHero() {
  const hero = $('.hero')
  const stage = $('.hero-stage')
  if (!still) addStops(hero, HERO_STEPS)
  const step = () => (still ? 1 : stepAt(window.scrollY, stage.offsetHeight, HERO_STEPS))
  const update = () => {
    hero.dataset.scene = step() === 1 ? 'one' : 'many'
    $('.site-header').classList.toggle('is-past-hero', window.scrollY > hero.offsetHeight - 80)
  }
  update()
  addEventListener('scroll', update, { passive: true })
  document.fonts.load('800 100px "Pretendard Variable"', 'OMNIBUS')
    .catch(() => [])
    .then(() => startGather($('.hero-canvas'), createFollower(step), still))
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
  })
  $$('[data-reveal]').forEach((node) => observer.observe(node))
  document.documentElement.classList.add('has-motion')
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
  const tabs = $$('[data-label]')
  const panels = $$('.tabpanel')
  const sermonPanel = $('.tabpanel[data-panel="설교"]')
  const list = sermonPanel.querySelector('.post-list')
  const status = sermonPanel.querySelector('.post-status')
  let current = ''

  const render = (posts, message) => {
    list.replaceChildren(...posts.map(createPost))
    status.textContent = message
  }
  const loadSermons = async () => {
    current = '설교'
    render([], '불러오는 중입니다.')
    try {
      const posts = await loadPosts(BLOG_URL, '설교', POST_LIMIT)
      if (current !== '설교') return
      render(posts, posts.length > 0 ? '' : '아직 올라온 설교 글이 없습니다.')
    } catch {
      if (current === '설교') render([], '목록을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.')
    }
  }
  const show = (label) => {
    tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.label === label)))
    panels.forEach((panel) => { panel.hidden = panel.dataset.panel !== label })
    if (label === '설교') loadSermons()
    else current = '주보'
  }
  tabs.forEach((tab) => tab.addEventListener('click', () => show(tab.dataset.label)))
  show('주보')
}

setupMenu()
setupCountdown()
setupPosts()
startCardCarousels(still)
startFamily($('#family'), BLOG_URL)
setupReveal()
setupHero()
if (!still) {
  document.documentElement.classList.add('is-stepped')
  startStory($('.story-scroll'))
  startJourney($$('section.stop'))
  startStepper()
}
