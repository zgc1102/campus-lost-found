<script setup>
import { onMounted, ref } from 'vue'
import { api, clearApiCache } from '../api'
import ImageHistory from '../components/ImageHistory.vue'

const emit = defineEmits(['nav'])
const code = (sessionStorage.getItem('sg:tagNotifyCode') || '').trim().toUpperCase()
const items = ref([])
const tag = ref(null)
const loading = ref(true)
const error = ref('')
const focusId = ref(sessionStorage.getItem('sg:tagNotifyFocus') || '')
sessionStorage.removeItem('sg:tagNotifyFocus')

const statusLabel = {
  pending: '待处理',
  contacted: '已联系',
  published: '已发布',
  closed: '已关闭',
  expired: '已过期'
}

function fmt(ts) {
  const d = new Date(Number(ts) || 0)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function openNotice(row) {
  if (!row) return
  clearApiCache()
  sessionStorage.removeItem('sg:focusNotice')
  sessionStorage.removeItem('sg:focusReport')
  if (row.noticeId) sessionStorage.setItem('sg:focusNotice', row.noticeId)
  if (row.id) sessionStorage.setItem('sg:focusReport', row.id)
  emit('nav', 'notices')
}

async function load() {
  if (!code) {
    error.value = '没有找到要查看的拾光码'
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  try {
    const r = await api.tagNotifications(code)
    clearApiCache()
    let noticeItems = []
    try {
      const nr = await api.notices()
      noticeItems = Array.isArray(nr?.items) ? nr.items : []
    } catch (_) {}
    const noticeMap = new Map()
    for (const n of noticeItems) {
      const rid = n.reportId || n.report?.id
      if (rid && !noticeMap.has(rid)) noticeMap.set(rid, n)
    }
    items.value = (Array.isArray(r?.items) ? r.items : []).map((row) => {
      const n = noticeMap.get(row.id)
      return n ? { ...row, noticeId: n.id || '', noticeRead: !!n.read } : row
    })
    tag.value = r?.tag || null
  } catch (e) {
    error.value = e.message || '读取扫码通知失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <section class="screen active tn-screen" id="screen-tagnotify">
    <header class="tn-top">
      <button type="button" class="tn-back" aria-label="返回我的拾光码" @click="emit('nav', 'mytags')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <b class="tn-title">扫码通知记录</b>
      <button type="button" class="tn-mine" @click="emit('nav', 'mytags')">我的拾光码</button>
    </header>

    <div class="scroll tn-body">
      <div class="tn-head">
        <h1>扫码通知记录</h1>
        <p v-if="tag">{{ tag.itemName || '我的物品' }} · {{ code }} · 共 {{ items.length }} 条</p>
        <p v-else>正在读取…</p>
      </div>

      <div v-if="loading" class="tn-empty">正在读取扫码通知…</div>
      <div v-else-if="error" class="tn-error">{{ error }}</div>
      <div v-else-if="!items.length" class="tn-empty">
        <b>还没有收到扫码通知</b>
        <span>有人扫描这枚拾光码并留下物品信息后，会出现在这里。</span>
      </div>
      <div v-else class="tn-list">
        <article v-for="(row, index) in items" :key="row.id" class="tn-card" :class="{ focus: focusId && row.id === focusId }">
          <div class="tn-card-head">
            <span class="tn-index">{{ items.length - index }}</span>
            <time>{{ fmt(row.at) }}</time>
            <em>{{ statusLabel[row.status] || '已记录' }}</em>
            <i v-if="row.noticeId" class="tn-read" :class="{ on: !row.noticeRead }">{{ row.noticeRead ? '通知已读' : '通知未读' }}</i>
          </div>
          <div class="tn-item">捡到：{{ row.itemName || '未填写物品名' }}</div>
          <div class="tn-message">{{ row.message || '对方没有留言' }}</div>
          <ImageHistory v-if="row.photos && row.photos.length" :images="row.photos" original />
          <button v-if="row.id" type="button" class="tn-open" @click="openNotice(row)">查看对应通知 →</button>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tn-screen { background: #f7f8fa; }
.tn-top { display:flex; align-items:center; gap:10px; flex:0 0 auto; padding:14px 20px 10px; background:linear-gradient(135deg,#5b2a91,#5b2a91 65%,#7a3cb0); color:#fff; border-bottom:1px solid rgba(200,169,106,.35); box-sizing:border-box; }
.tn-back { width:30px; height:30px; flex:0 0 30px; display:flex; align-items:center; justify-content:center; padding:0; border:1px solid rgba(255,255,255,.4); border-radius:50%; background:rgba(255,255,255,.08); color:#fff; }
.tn-back svg { width:14px; height:14px; }
.tn-title { flex:1; text-align:center; font-size:16px; font-weight:600; letter-spacing:.08em; }
.tn-mine { border:1px solid rgba(255,255,255,.36); border-radius:6px; background:rgba(255,255,255,.08); color:#fff; padding:5px 6px; font-family:inherit; font-size:8px; }
.tn-body { padding:16px 20px 104px !important; }
.tn-head h1 { margin:0; color:#1f2329; font-size:25px; font-weight:800; }
.tn-head p { margin:5px 0 0; color:#7b7f89; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:9px; line-height:1.6; }
.tn-list { display:flex; flex-direction:column; gap:10px; margin-top:14px; }
.tn-card.focus { border-color:#b58bda; box-shadow:0 0 0 3px rgba(91,42,145,.10),0 6px 16px rgba(72,38,79,.04); }
.tn-card { background:#fff; border:1px solid #f0e7f7; border-radius:15px; padding:12px; box-shadow:0 6px 16px rgba(72,38,79,.04); }
.tn-card-head { display:flex; align-items:center; gap:7px; margin-bottom:8px; font-family:-apple-system,"Microsoft YaHei",sans-serif; }
.tn-index { width:20px; height:20px; flex:0 0 20px; display:flex; align-items:center; justify-content:center; border-radius:50%; background:#f5effa; color:#5b2a91; font-size:8px; font-weight:700; }
.tn-card-head time { color:#b3a0c4; font-size:8px; }
.tn-card-head em { margin-left:auto; color:#7b7f89; font-size:8px; font-style:normal; background:#f7f2fd; border-radius:5px; padding:2px 6px; }
.tn-read { margin-left:4px; color:#7b7f89; font-size:8px; font-style:normal; background:#f3f0f7; border-radius:5px; padding:2px 6px; white-space:nowrap; }
.tn-read.on { color:#a15445; background:#fff4f0; }
.tn-open { display:block; width:100%; margin-top:10px; padding:8px 10px; border:1px solid #e2d3f1; border-radius:9px; background:#fbf7ff; color:#5b2a91; font-family:inherit; font-size:10px; text-align:left; }
.tn-open:active { background:#f3e9fb; }
.tn-item { color:#1f2329; font-size:11px; font-weight:700; }
.tn-message { margin-top:4px; color:#5e506c; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:10px; line-height:1.7; white-space:pre-wrap; overflow-wrap:anywhere; }
.tn-empty { margin-top:30px; padding:30px 10px; text-align:center; color:#7b7f89; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:10px; line-height:1.7; }
.tn-empty b { display:block; color:#1f2329; font-size:12px; }
.tn-empty span { display:block; margin-top:5px; }
.tn-error { margin-top:20px; padding:16px; background:#fff4f0; border:1px solid #f0c9bc; border-radius:10px; color:#a15445; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:10px; text-align:center; }
@media (max-width:420px) { .tn-body { padding-left:16px !important; padding-right:16px !important; } .tn-head h1 { font-size:23px; } }
</style>
