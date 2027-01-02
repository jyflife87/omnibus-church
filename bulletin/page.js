/** 주보 큰 글씨 화면의 "이 주보 보내기": 휴대폰은 공유 창을 열고, 공유 창이 없는 곳에서는 주소를 복사한다. */
const button = document.querySelector('[data-share]')
const status = document.querySelector('[data-share-status]')
const page = { title: document.title, url: document.querySelector('link[rel="canonical"]').href }

async function send() {
  if (navigator.share) {
    await navigator.share(page)
    return ''
  }
  await navigator.clipboard.writeText(page.url)
  return '주소를 복사했습니다. 보내실 곳에 붙여 넣으세요.'
}

button.addEventListener('click', async () => {
  try {
    status.textContent = await send()
  } catch (error) {
    // 공유 창을 그냥 닫았거나(AbortError) 창이 뜨는 동안 한 번 더 누른(InvalidStateError) 경우에는 아무 말도 하지 않는다.
    const isQuiet = ['AbortError', 'InvalidStateError'].includes(error.name)
    status.textContent = isQuiet ? '' : `이 주소를 복사해 보내 주세요. ${page.url}`
  }
})
button.hidden = false
