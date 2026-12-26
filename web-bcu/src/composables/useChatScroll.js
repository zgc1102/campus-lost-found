import { nextTick, ref, watch } from 'vue'

/**
 * Keeps a chat viewport at the newest message unless the reader scrolled up.
 * The viewport itself is fixed-height; this only decides when to move it.
 */
export function useChatScroll(display, threshold = 56) {
  const listEl = ref(null)
  const atBottom = ref(true)

  function onScroll() {
    const el = listEl.value
    if (!el) return
    atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
  }

  async function scrollToBottom(force = false) {
    await nextTick()
    const el = listEl.value
    if (!el) return
    if (force || atBottom.value) {
      el.scrollTop = el.scrollHeight
      atBottom.value = true
    }
  }

  watch(display, () => { scrollToBottom(false) }, { flush: 'post' })

  return { listEl, atBottom, onScroll, scrollToBottom }
}
