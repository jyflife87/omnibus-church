import { DAYS, dayNumber, loadRecord, localDate, saveRecord, startDate, toggleDay } from './state.js?v=b7e34d7c'
import { isOpen } from './opening.js?v=b7e34d7c'

if (!isOpen(location.hostname)) location.replace('../') // 공개 전에는 기다리는 화면으로 보낸다.
else document.body.hidden = false

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const DAY_MS = 86_400_000
const $ = selector => document.querySelector(selector)
const { slug, name, hook, url, days } = JSON.parse($('#book').textContent)

const storage = (() => { try { return window.localStorage } catch { return null } })()
let record = loadRecord(storage)

function dateLabel(start, index) {
  const d = new Date(Date.parse(start) + index * DAY_MS) // UTC 자정 기준으로만 계산한다.
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${WEEKDAYS[d.getUTCDay()]}`
}

function headline(day, allDone) {
  if (allDone) return '일주일을 완주했습니다'
  if (day < 1) return '내일, 새해 첫날부터 시작합니다'
  if (day > DAYS) return '남은 곳부터 이어서 읽습니다'
  return `오늘은 ${day}일째입니다`
}

function render() {
  const start = startDate(record.drawnOn)
  const day = dayNumber(start, localDate())
  const allDone = record.done.every(Boolean)
  const firstLeft = record.done.indexOf(false)
  const index = day > DAYS ? Math.max(firstLeft, 0) : Math.max(day, 1) - 1
  const current = days[index]

  $('#today-title').textContent = headline(day, allDone)
  $('#today-ref').textContent = current.full
  $('#today-topic').textContent = current.title
  $('#today-question').textContent = current.question
  const button = $('#today-done')
  button.textContent = record.done[index] ? '읽었습니다 ✓' : '다 읽었어요'
  button.classList.toggle('quiet', record.done[index])
  button.setAttribute('aria-pressed', record.done[index])
  button.dataset.index = index

  document.querySelectorAll('.plan li').forEach((li, i) => {
    li.classList.toggle('now', i === index && !allDone)
    li.querySelector('small').textContent = dateLabel(start, i)
    const check = li.querySelector('.check')
    check.hidden = false
    check.setAttribute('aria-pressed', record.done[i])
  })
}

function toggle(index) {
  record = toggleDay(record, index)
  if (!saveRecord(storage, record)) $('#status').textContent = '읽음 표시를 저장하지 못했습니다.'
  render()
}

if (record?.slug === slug) {
  if (location.hash === '#new') history.replaceState(null, '', location.pathname)
  else document.body.classList.add('returning')
  $('#today').hidden = false
  $('#today-done').addEventListener('click', e => toggle(Number(e.currentTarget.dataset.index)))
  document.querySelectorAll('.check').forEach((b, i) => b.addEventListener('click', () => toggle(i)))
  render()
  // 자정을 넘겨 다시 열면 오늘 분량도 바뀐다.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render() })
} else {
  $('#visitor').hidden = false
  $('#visitor-link').textContent = record ? '내 책으로 가기' : '나도 한 권 뽑기'
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(url)
    $('#status').textContent = '링크를 복사했습니다. 카카오톡 대화방에 붙여 넣어 주세요.'
  } catch {
    $('#status').textContent = `아래 주소를 길게 눌러 복사해 주세요. ${url}`
  }
}

$('#copy').addEventListener('click', copyLink)
if (navigator.share) {
  $('#send').hidden = false
  $('#send').addEventListener('click', async () => {
    try {
      await navigator.share({ title: `올해의 한 권, ${name}`, text: hook, url })
    } catch (error) {
      if (error.name !== 'AbortError') await copyLink()
    }
  })
}
