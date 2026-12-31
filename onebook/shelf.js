import { createRecord, loadRecord, localDate, saveRecord, shuffled } from './state.js?v=b7e34d7c'
import { OPENS_AT, isOpen, timeLeft } from './opening.js?v=b7e34d7c'

const ROWS = 5
const LONG_NAME = 6
const COLORS = ['#3b1a78', '#2a1756', '#4c2a94', '#1f1833', '#33264f', '#5b36a8', '#262031']
const $ = selector => document.querySelector(selector)

const books = JSON.parse($('#books').textContent)
const existing = loadRecord(localStorageOrNull())

function localStorageOrNull() {
  try { return window.localStorage } catch { return null }
}

const pageOf = slug => new URL(`${slug}/`, document.baseURI).href

if (!isOpen(location.hostname)) {
  waitForOpening()
} else if (existing && books.some(b => b.slug === existing.slug)) {
  location.replace(pageOf(existing.slug)) // 이미 뽑은 사람은 자기 책으로 간다.
} else {
  document.body.hidden = false
  buildShelf()
}

function waitForOpening() {
  document.body.classList.add('waiting')
  $('#waiting').hidden = false
  document.body.hidden = false
  const tick = () => {
    if (Date.now() >= OPENS_AT) return location.reload() // 여는 시각이 되면 저절로 열린다.
    $('#time-left').textContent = timeLeft()
    setTimeout(tick, 1000)
  }
  tick()
}

function buildShelf() {
  const order = shuffled(books) // 책등마다 실제 책이 한 권씩 꽂힌다.
  const perRow = Math.ceil(order.length / ROWS)
  let selected = null

  const rows = Array.from({ length: ROWS }, (_, r) => {
    const row = document.createElement('div')
    row.className = 'shelf-row'
    row.append(...order.slice(r * perRow, (r + 1) * perRow).map((book, i) => {
      const n = r * perRow + i
      const spine = document.createElement('button')
      spine.type = 'button'
      spine.className = 'spine'
      spine.setAttribute('aria-pressed', 'false')
      spine.setAttribute('aria-label', `${n + 1}번째 책`)
      spine.style.setProperty('--w', 1 + ((n * 7) % 5) * 0.13)
      spine.style.setProperty('--h', `${72 + ((n * 11) % 7) * 4}%`)
      spine.style.setProperty('--c', COLORS[(n * 5 + r) % COLORS.length])
      spine.addEventListener('click', () => {
        selected?.spine.setAttribute('aria-pressed', 'false')
        spine.setAttribute('aria-pressed', 'true')
        selected = { spine, book }
        $('#draw').disabled = false
        $('#draw').textContent = '이 책 뽑기'
      })
      return spine
    }))
    return row
  })
  $('#shelf').append(...rows)
  $('#draw').addEventListener('click', () => selected && draw(selected.book))
}

function draw(book) {
  const already = loadRecord(localStorageOrNull()) // 다른 탭에서 먼저 뽑았을 수 있다.
  if (already) return location.replace(pageOf(already.slug))
  if (!saveRecord(localStorageOrNull(), createRecord(book.slug, localDate()))) {
    $('#hint').textContent = '이 브라우저에는 뽑은 책을 저장할 수 없습니다. 사생활 보호 모드를 끄고 다시 열어 주세요.'
    return
  }
  const name = $('#reveal-name')
  name.textContent = book.name.replace('·', '·\u200b') // 묶은 책은 가운뎃점 뒤에서 줄을 바꾼다.
  name.classList.toggle('long', book.name.length >= LONG_NAME)
  $('#reveal-group').textContent = book.group
  $('#open').href = `${pageOf(book.slug)}#new`
  $('#reveal').hidden = false
  $('main').inert = true
  $('#open').focus({ preventScroll: true })
}

// 뒤로 가기로 돌아와도 다시 뽑을 수 없다.
addEventListener('pageshow', event => { if (event.persisted) location.reload() })
