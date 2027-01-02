import { BULLETINS } from './bulletins.js'

/** 트랙의 가로 스크롤 위치에서 가장 가까운 카드의 순번을 찾는다. */
function closestIndex(track, slides) {
  const center = track.scrollLeft + track.clientWidth / 2
  return slides.reduce((closest, slide, index) => {
    const distance = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center)
    const closestDistance = Math.abs(slides[closest].offsetLeft + slides[closest].offsetWidth / 2 - center)
    return distance < closestDistance ? index : closest
  }, 0)
}

function createCardSlide(folder, card, index) {
  const li = document.createElement('li')
  li.className = 'card-slide'

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'card-open'
  button.dataset.index = String(index)
  button.setAttribute('aria-label', `${index + 1}번째 카드, ${card.alt} 크게 보려면 누르세요.`)

  const img = document.createElement('img')
  img.src = folder + card.file
  img.width = 1080
  img.height = 1350
  img.alt = card.alt
  img.loading = index === 0 ? 'eager' : 'lazy'

  button.append(img)
  li.append(button)
  return li
}

function createFileButton(bulletin, file, text, className) {
  const link = document.createElement('a')
  link.className = className
  link.href = bulletin.folder + file
  link.textContent = text
  // 화면을 읽어 주는 기능에서는 어느 주의 주보인지도 들리게 한다.
  link.setAttribute('aria-label', `${bulletin.label} 주보, ${text}`)
  return link
}

/** 카드 아래 단추 줄을 만든다. 주보 항목에 적힌 파일의 단추만 넣고, 둘 다 없는 주에는 null을 돌려준다. */
function createActions(bulletin) {
  if (!bulletin.pdf && !bulletin.page) return null
  const actions = document.createElement('div')
  actions.className = 'bulletin-actions'
  if (bulletin.pdf) {
    const pdf = createFileButton(bulletin, bulletin.pdf, 'PDF로 보기', 'button')
    pdf.target = '_blank'
    pdf.rel = 'noopener'
    actions.append(pdf)
  }
  if (bulletin.page) actions.append(createFileButton(bulletin, bulletin.page, '큰 글씨로 보기', 'button button-quiet'))
  return actions
}

/** 주보 한 묶음(이번 주 또는 지난 주 한 건)의 캐러셀, 장수 표시, 단추 줄을 화면에 놓을 차례대로 만든다. */
function createCarousel(bulletin) {
  const wrap = document.createElement('div')
  wrap.className = 'card-carousel'
  wrap.dataset.cardCarousel = ''
  wrap.setAttribute('aria-roledescription', 'carousel')
  wrap.setAttribute('aria-label', `${bulletin.label} 주보 카드, ${bulletin.cards.length}장`)

  const track = document.createElement('ul')
  track.className = 'card-track'
  track.dataset.cardTrack = ''
  track.tabIndex = 0
  bulletin.cards.forEach((card, index) => track.append(createCardSlide(bulletin.folder, card, index)))

  const prev = document.createElement('button')
  prev.type = 'button'
  prev.className = 'card-nav card-prev'
  prev.dataset.cardPrev = ''
  prev.setAttribute('aria-label', '이전 카드')
  prev.textContent = '‹'

  const next = document.createElement('button')
  next.type = 'button'
  next.className = 'card-nav card-next'
  next.dataset.cardNext = ''
  next.setAttribute('aria-label', '다음 카드')
  next.textContent = '›'

  wrap.append(track, prev, next)

  const position = document.createElement('p')
  position.className = 'card-position'
  position.dataset.cardPosition = ''
  position.setAttribute('aria-live', 'polite')
  position.textContent = `1 / ${bulletin.cards.length}`

  return [wrap, position, createActions(bulletin)].filter(Boolean)
}

/** BULLETINS 목록에서 이번 주 묶음과 지난 주보 묶음을 만들어 각 자리에 넣는다. */
function renderBulletins() {
  const [current, ...past] = BULLETINS

  const currentCaption = document.querySelector('[data-bulletin-current]')
  const currentMount = document.querySelector('[data-bulletin-current-carousel]')
  currentCaption.textContent = `이번 주 주보 · ${current.label}`
  currentMount.append(...createCarousel(current))

  const pastSection = document.querySelector('[data-bulletin-past]')
  if (past.length === 0) {
    pastSection.hidden = true
    return
  }
  pastSection.hidden = false
  const pastList = document.querySelector('[data-bulletin-past-list]')
  past.forEach((bulletin) => {
    const item = document.createElement('div')
    item.className = 'bulletin-past-item'
    const caption = document.createElement('p')
    caption.className = 'bulletin-past-current'
    caption.textContent = bulletin.label
    item.append(caption, ...createCarousel(bulletin))
    pastList.append(item)
  })
}

function setupTrack(carousel, reducedMotion) {
  const track = carousel.querySelector('[data-card-track]')
  const slides = [...track.querySelectorAll('.card-slide')]
  const prevButton = carousel.querySelector('[data-card-prev]')
  const nextButton = carousel.querySelector('[data-card-next]')
  const position = carousel.nextElementSibling
  const behavior = reducedMotion ? 'auto' : 'smooth'
  let current = 0

  const render = () => {
    position.textContent = `${current + 1} / ${slides.length}`
    slides.forEach((slide, index) => slide.classList.toggle('is-active', index === current))
  }
  const goTo = (index) => {
    current = Math.min(slides.length - 1, Math.max(0, index))
    track.scrollTo({ left: slides[current].offsetLeft, behavior })
    render()
  }

  prevButton.addEventListener('click', () => goTo(current - 1))
  nextButton.addEventListener('click', () => goTo(current + 1))
  track.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(current + 1) }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(current - 1) }
  })
  // 손가락으로 직접 민 경우에는 스크롤이 멈춘 뒤 가장 가까운 카드로 순번을 맞춘다.
  track.addEventListener('scrollend', () => {
    current = closestIndex(track, slides)
    render()
  })
  addEventListener('resize', () => track.scrollTo({ left: slides[current].offsetLeft, behavior: 'instant' }))
  render()
}

/** 모든 캐러셀이 공유하는 하나의 크게 보기(라이트박스). 클릭된 카드가 속한 캐러셀의 카드 목록을 그때그때 읽는다. */
function setupLightbox() {
  const lightbox = document.querySelector('[data-card-lightbox]')
  if (!lightbox) return
  const image = lightbox.querySelector('[data-lightbox-image]')
  const closeButton = lightbox.querySelector('[data-lightbox-close]')
  const prevButton = lightbox.querySelector('[data-lightbox-prev]')
  const nextButton = lightbox.querySelector('[data-lightbox-next]')
  const position = lightbox.querySelector('[data-lightbox-position]')
  let slides = []
  let index = 0
  let trigger = null
  let lockedOverflow = ''

  const render = () => {
    const img = slides[index].querySelector('img')
    image.src = img.src
    image.alt = img.alt
    position.textContent = `${index + 1} / ${slides.length}`
  }

  const open = (newSlides, startIndex, triggerButton) => {
    slides = newSlides
    index = startIndex
    trigger = triggerButton
    render()
    lightbox.hidden = false
    lockedOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    closeButton.focus()
  }

  const close = () => {
    lightbox.hidden = true
    document.documentElement.style.overflow = lockedOverflow
    trigger?.focus()
  }

  const step = (delta) => {
    index = Math.min(slides.length - 1, Math.max(0, index + delta))
    render()
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest('.card-open')
    if (!button) return
    const track = button.closest('[data-card-track]')
    const trackSlides = [...track.querySelectorAll('.card-slide')]
    const slideIndex = trackSlides.indexOf(button.closest('.card-slide'))
    open(trackSlides, slideIndex, button)
  })
  closeButton.addEventListener('click', close)
  prevButton.addEventListener('click', () => step(-1))
  nextButton.addEventListener('click', () => step(1))
  lightbox.addEventListener('click', (event) => { if (event.target === lightbox) close() })
  addEventListener('keydown', (event) => {
    if (lightbox.hidden) return
    if (event.key === 'Escape') close()
    else if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
  })
}

/**
 * 주보 카드뉴스 캐러셀(들)과 크게 보기(라이트박스)를 초기화한다.
 * @param {boolean} reducedMotion 시스템이 동작 줄이기를 요청했는지 여부
 */
export function startCardCarousels(reducedMotion) {
  if (!document.querySelector('[data-bulletin-current-carousel]')) return
  renderBulletins()
  document.querySelectorAll('[data-card-carousel]').forEach((carousel) => setupTrack(carousel, reducedMotion))
  setupLightbox()
}
