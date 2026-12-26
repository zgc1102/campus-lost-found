<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { api } from '../api'
import ReportDialog from './ReportDialog.vue'
import ModerationNotice from './ModerationNotice.vue'
import { useChatScroll } from '../composables/useChatScroll'

const props = defineProps({
  reportId: { type: String, default: '' },
  itemTitle: { type: String, default: '' },
  closed: { type: Boolean, default: false },
  placeholder: { type: String, default: '回复对方，不需要暴露手机号' }
})

const messages = ref([])
const outbox = ref([])
const text = ref('')
const loading = ref(false)
const error = ref('')
const side = ref('owner')
const blocked = ref(false)
const blockedBy = ref('')
const showReport = ref(false)
let refreshTimer = null
let pollTimer = null
let polling = false

function key(m) {
  return m.id || m.clientMsgId || `${m.from || ''}|${m.at || ''}|${m.text || ''}`
}
function timeOf(at) {
  const d = new Date(Number(at) || 0)
  if (!Number.isFinite(d.getTime())) return ''
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (target.getTime() === today.getTime()) return hm
  const yesterday = new Date(today.getTime() - 86400000)
  if (target.getTime() === yesterday.getTime()) return `昨天 ${hm}`
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${hm}`
}
const display = computed(() => {
  const rows = [
    ...messages.value.map((m) => ({ ...m, pending: false })),
    ...outbox.value.map((m) => ({ ...m, pending: true }))
  ]
  return rows.sort((a, b) => Number(a.at || 0) - Number(b.at || 0))
})
const { listEl, onScroll, scrollToBottom } = useChatScroll(display)

async function load(incremental = false) {
  if (!props.reportId) return
  if (!incremental && !messages.value.length) loading.value = true
  error.value = ''
  try {
    const last = incremental && messages.value.length ? messages.value[messages.value.length - 1] : null
    const r = await api.reportMessages(props.reportId, last?.id || '', last?.at || 0)
    side.value = r.side || side.value
    if (r.blocked) {
      blocked.value = true
      blockedBy.value = r.blockedBy || ''
      messages.value = []
      outbox.value = []
      return
    }
    blocked.value = false
    const merged = new Map()
    for (const m of messages.value) merged.set(key(m), m)
    for (const m of (r.messages || [])) merged.set(key(m), m)
    messages.value = [...merged.values()].sort((a, b) => Number(a.at || 0) - Number(b.at || 0))
    const ids = new Set(messages.value.map((m) => m.clientMsgId).filter(Boolean))
    outbox.value = outbox.value.filter((m) => !m.clientMsgId || !ids.has(m.clientMsgId))
    await scrollToBottom(!incremental)
  } catch (e) {
    error.value = e.message || '聊天记录加载失败'
  } finally {
    loading.value = false
  }
}

function scheduleLoad() {
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => load(true), 400)
}

function send() {
  const t = text.value.trim()
  if (!t || props.closed || blocked.value) return
  const item = {
    clientMsgId: 'rc_' + Date.now() + '_' + Math.random().toString(16).slice(2),
    text: t,
    at: Date.now(),
    from: side.value,
    status: 'queued'
  }
  outbox.value.push(item)
  text.value = ''
  deliver(item)
}

async function deliver(item) {
  if (!item || item.status === 'sending') return
  item.status = 'sending'
  item.error = ''
  try {
    const r = await api.reportSend(props.reportId, item.text, item.clientMsgId)
    if (r?.message) {
      const k = key(r.message)
      if (!messages.value.some((m) => key(m) === k)) messages.value.push(r.message)
      messages.value = [...messages.value].sort((a, b) => Number(a.at || 0) - Number(b.at || 0))
      outbox.value = outbox.value.filter((x) => x.clientMsgId !== item.clientMsgId)
    }
    scheduleLoad()
  } catch (e) {
    item.status = 'failed'
    item.error = e.message || '发送失败'
    if (e.body?.blocked) {
      blocked.value = true
      blockedBy.value = side.value === 'owner' ? 'finder' : 'owner'
    }
  }
}

function retry(item) {
  if (!item || item.status === 'sending') return
  deliver(item)
}

async function pollNewMessages() {
  if (document.hidden || polling || loading.value || props.closed || error.value) return
  if (blocked.value) return
  polling = true
  try {
    await load(true)
  } catch (_) {
    // Keep the last good messages; manual refresh remains available.
  } finally {
    polling = false
  }
}
onMounted(() => {
  load(false)
  pollTimer = setInterval(pollNewMessages, 2500)
})
onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
  if (refreshTimer) clearTimeout(refreshTimer)
})
watch(() => props.reportId, () => {
  messages.value = []
  outbox.value = []
  blocked.value = false
  load(false)
})
</script>

<template>
  <div class="cc-card">
    <div class="cc-head">
      <div class="cc-title">匿名沟通</div>
      <button type="button" class="cc-report" @click="showReport = true">举报</button>
    </div>
    <ModerationNotice kind="report" :target-id="reportId" />
    <div class="cc-safety">
      <b>安全提示</b>
      <span>平台不会索要验证码、支付密码，也不会要求转账、扫码付款或代付。对方若主动索要二维码、付款码、验证码，或让你先转账，请立即停止并举报。</span>
    </div>
    <div v-if="blocked" class="cc-blocked">
      <b>{{ blockedBy === side ? '你已屏蔽对方' : '对方已屏蔽你' }}</b>
      <span>双方都不能再看到对方的新消息，也不能再发送消息。</span>
    </div>
    <template v-else>
      <div v-if="error" class="cc-error">
        <span>聊天记录加载失败：{{ error }}</span>
        <button type="button" @click="load(false)">重试</button>
      </div>
      <div ref="listEl" class="cc-messages" @scroll="onScroll">
        <div v-if="loading && !display.length" class="cc-empty">正在加载聊天记录…</div>
        <div v-else-if="!display.length" class="cc-empty">还没有消息，可以先回复对方。</div>
        <div v-for="m in display" :key="key(m)" class="cc-row" :class="{ mine: (m.from || side) === side, pending: m.pending }">
          <span>
            <template v-if="m.status === 'failed'">! {{ m.text }}</template>
            <template v-else>{{ m.text }}</template>
            <em class="cc-time">{{ m.pending ? (m.status === 'failed' ? (m.error || '发送失败，点此重试') : '正在发布中…') : timeOf(m.at) }}</em>
          </span>
          <button v-if="m.status === 'failed'" type="button" class="cc-retry" @click="retry(m)">重试</button>
        </div>
      </div>
      <div v-if="!closed" class="cc-input">
        <input v-model="text" maxlength="200" :placeholder="placeholder" @keyup.enter="send">
        <button type="button" :disabled="!text.trim()" @click="send">发送</button>
      </div>
      <div v-if="!closed" class="cc-foot">
        <button type="button" class="cc-refresh" :disabled="loading" @click="load(false)">{{ loading ? '刷新中…' : '刷新消息' }}</button>
        <span class="cc-hint">系统会自动刷新新消息（约 2.5 秒）；也可以点“刷新消息”手动获取。</span>
      </div>
      <div v-else class="cc-closed">这次沟通已经结束，不能再发送新消息。</div>
    </template>
    <ReportDialog v-if="showReport" kind="report" :target-id="reportId" :item-title="itemTitle" :messages="messages" :side="side" @close="showReport = false" />
  </div>
</template>

<style scoped>
.cc-card { background:#fff; border:1px solid #e7eff7; border-radius:13px; padding:11px 12px; margin-top:10px; }
.cc-title { font-size:10px; font-weight:600; color:#2b3c81; margin-bottom:6px; }
.cc-safety { margin:7px 0 9px; padding:8px 9px; border-radius:9px; background:#fff8e8; border:1px solid #f0d9a8; display:flex; flex-direction:column; gap:3px; }
.cc-safety b { font-size:9px; color:#9a6414; }
.cc-safety span { font-size:8.5px; line-height:1.6; color:#806a45; }
.cc-blocked { margin:8px 0; padding:9px 10px; border-radius:9px; background:#f0f3f7; border:1px solid #d4dfea; display:flex; flex-direction:column; gap:3px; }
.cc-blocked b { font-size:10px; color:#2b3c81; }
.cc-blocked span { font-size:8.5px; line-height:1.6; color:#6e8092; }
.cc-messages { height: min(52vh, 380px); min-height: 220px; overflow-y: auto; overscroll-behavior: contain; margin: 6px -2px 0; padding: 2px 2px 4px; scrollbar-width: thin; scrollbar-color: #c6d9ec transparent; }
.cc-messages::-webkit-scrollbar { width: 5px; }
.cc-messages::-webkit-scrollbar-thumb { background: #c6d9ec; border-radius: 99px; }
.cc-messages .cc-empty { display: flex; align-items: center; justify-content: center; height: 100%; }
.cc-row { display:flex; margin:5px 0; }
.cc-row span { max-width:82%; font-size:11px; line-height:1.6; padding:7px 9px; border-radius:10px; background:#e8ecf7; color:#646a73; }
.cc-row.mine { justify-content:flex-end; }
.cc-row.mine span { background:#2b3c81; color:#fff; }
.cc-time { display:block; margin-top:3px; font-style:normal; font-size:7.5px; opacity:.62; text-align:right; }
.cc-row.pending span { opacity:.7; }
.cc-row .failed { background:#fff1ee !important; color:#a23b2a !important; border:1px solid #f0c4b8; }
.cc-retry { margin-left:5px; align-self:center; border:1px solid #e7b9ae; background:#fff; color:#a23b2a; border-radius:7px; padding:3px 7px; font-family:inherit; font-size:8px; }
.cc-input { display:flex; gap:6px; margin-top:8px; }
.cc-input input { flex:1; min-width:0; background:#f7f8fa; border:1px solid #e8ecf7; border-radius:9px; padding:8px; font-family:inherit; font-size:10.5px; }
.cc-input button { border:0; background:#2b3c81; color:#fff; border-radius:9px; padding:0 10px; font-family:inherit; font-size:10px; }
.cc-foot { display:flex; align-items:center; gap:8px; margin-top:7px; flex-wrap:wrap; }
.cc-refresh { border:1px solid #d6ddf0; background:#fff; color:#2b3c81; border-radius:7px; padding:4px 8px; font-family:inherit; font-size:8.5px; }
.cc-refresh:disabled { opacity:.5; }
.cc-hint { margin:0; flex:1; min-width:150px; font-size:8px; line-height:1.5; color:#646a73; }
.cc-error { display:flex; align-items:center; justify-content:space-between; gap:6px; padding:7px 0; font-size:9px; color:#a23b2a; }
.cc-error button { border:1px solid #e7b9ae; background:#fff; color:#a23b2a; border-radius:7px; padding:3px 8px; font-family:inherit; font-size:9px; }
.cc-empty { font-size:9.5px; line-height:1.7; color:#646a73; }
.cc-closed { margin-top:8px; padding:8px 9px; border-radius:8px; background:#f0f3f7; font-size:9px; color:#6e8092; }
</style>
<style scoped>
.cc-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; }
.cc-report { border:1px solid #d8e5f3; background:#fff; color:#6a89a8; border-radius:6px; padding:3px 7px; font-family:inherit; font-size:8.5px; }
</style>
