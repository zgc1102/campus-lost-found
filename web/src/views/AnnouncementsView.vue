<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { DEMO_ANNOUNCEMENTS } from '../data/announcements'
import { takeReturn } from '../utils/navigation'

const emit = defineEmits(['nav'])
const items = ref([])
const loading = ref(true)
const error = ref('')
const usingDemo = ref(false)
const expanded = ref('')

const sorted = computed(() => [...items.value].sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0)))

function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const list = await api.announcements()
    const real = (Array.isArray(list) ? list : []).filter((x) => x && x.title)
    if (real.length) {
      items.value = real
      usingDemo.value = false
    } else {
      items.value = DEMO_ANNOUNCEMENTS.map((x) => ({ ...x }))
      usingDemo.value = true
    }
  } catch (e) {
    items.value = DEMO_ANNOUNCEMENTS.map((x) => ({ ...x }))
    usingDemo.value = true
    error.value = e.message || ''
  } finally {
    loading.value = false
  }
}
onMounted(load)

function goHome() {
  const target = takeReturn('home')
  emit('nav', target === 'tag-scan' ? 'home' : target)
}
</script>

<template>
  <section class="screen active an-screen" id="screen-announcements">
    <header class="an-top">
      <button type="button" class="an-back" aria-label="返回首页" @click="goHome">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <b>公告通知</b>
      <span class="an-space"></span>
    </header>

    <div class="an-body">
      <h1>公告通知</h1>
      <p>最近发布的全部公告</p>
      <div v-if="usingDemo" class="an-demo-note">当前本地公告库为空，以下为示例公告；管理端发布后会显示真实公告。</div>

      <div v-if="loading" class="an-empty">正在读取公告…</div>
      <div v-else-if="!sorted.length" class="an-empty">
        <b>暂无公告</b>
        <span>校内失物招领的最新安排会发布在这里。</span>
      </div>
      <div v-else class="an-list">
        <article v-for="x in sorted" :key="x.id" class="an-card" :class="{ open: expanded === x.id }">
          <button type="button" class="an-card-head" @click="expanded = expanded === x.id ? '' : x.id">
            <span class="an-icon">📣</span>
            <span class="an-copy">
              <b>{{ x.title }}</b>
              <i>{{ fmt(x.publishedAt || x.createdAt) }}<span v-if="x.demo" class="an-demo-tag">示例</span></i>
            </span>
            <span class="an-chevron">{{ expanded === x.id ? '⌃' : '⌄' }}</span>
          </button>
          <p v-if="expanded === x.id" class="an-content">{{ x.body || '校园失物招领公告' }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.an-screen { background: #F7F4FB; }
.an-top { display: flex; align-items: center; gap: 10px; padding: 12px 20px 8px; background: linear-gradient(135deg,#3B1D63,#5A2A8C 65%,#7A3CB0); color: #fff; }
.an-back { width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(255,255,255,.35); background: rgba(255,255,255,.08); color: #fff; display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; }
.an-back svg { width: 14px; height: 14px; }
.an-top b { flex: 1; text-align: center; font-size: 14px; }
.an-space { width: 30px; }
.an-body { padding: 18px 20px 90px; }
.an-body h1 { margin: 0; color: #2e1d42; font-size: 26px; font-weight: 800; }
.an-body > p { margin: 5px 0 0; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.an-demo-note { margin-top: 12px; padding: 8px 10px; border-radius: 10px; background: #F8F1E8; color: #9B7B55; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.an-empty { padding: 42px 10px; text-align: center; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.an-empty b { display: block; color: #2e1d42; font-size: 13px; }
.an-empty span { display: block; margin-top: 5px; }
.an-list { margin-top: 16px; display: flex; flex-direction: column; gap: 9px; }
.an-card { border: 1px solid #EEE6F6; border-radius: 14px; background: #fff; box-shadow: 0 8px 20px rgba(58,31,86,.05); overflow: hidden; }
.an-card-head { display: flex; align-items: center; gap: 10px; width: 100%; padding: 12px; border: 0; background: transparent; text-align: left; cursor: pointer; font-family: inherit; }
.an-icon { width: 37px; height: 37px; flex: 0 0 37px; border-radius: 10px; background: #F3ECFA; display: grid; place-items: center; font-size: 18px; }
.an-copy { flex: 1; min-width: 0; }
.an-copy b { display: block; color: #33204C; font-size: 13px; }
.an-copy i { display: block; margin-top: 4px; color: #A294AC; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-style: normal; }
.an-demo-tag { margin-left: 5px; padding: 1px 4px; border-radius: 4px; background: #F7F0E6; color: #AD9166; font-size: 7px; }
.an-chevron { color: #B6A3C5; font-size: 16px; }
.an-content { margin: 0; padding: 0 12px 14px 59px; white-space: pre-line; color: #675873; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 11px; line-height: 1.8; }
@media (max-width: 720px) {
  .an-top { padding: 10px 12px 8px; }
  .an-body { padding: 16px 14px 100px; }
  .an-body h1 { font-size: 23px; }
  .an-content { padding-left: 59px; font-size: 10px; }
}
</style>
