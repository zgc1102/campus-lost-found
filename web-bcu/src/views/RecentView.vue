<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { takeReturn } from '../utils/navigation'

const emit = defineEmits(['nav'])
const items = ref([])
const loading = ref(true)
const loadError = ref('')

const sortedItems = computed(() => items.value
  .filter((x) => ['lost', 'found'].includes(x.type))
  .filter((x) => ['approved', 'claimed', 'closed'].includes(x.status))
  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))

const recent48 = computed(() => {
  const cutoff = Date.now() - 48 * 60 * 60 * 1000
  return sortedItems.value.filter((x) => (x.createdAt || 0) >= cutoff)
})

const visible = computed(() => recent48.value.length ? recent48.value : sortedItems.value.slice(0, 5))
const fallback = computed(() => !recent48.value.length && sortedItems.value.length > 0)

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const list = await api.items(true)
    if (Array.isArray(list)) items.value = list
  } catch (e) {
    loadError.value = e.message || '加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
onMounted(load)

function back() {
  emit('nav', takeReturn('home'))
}
function typeLabel(x) {
  return x.type === 'lost' ? '寻物' : '招领'
}
function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function openDetail(it) {
  sessionStorage.setItem('bcu:focusItem', it.id)
  emit('nav', it.type === 'lost' ? 'found' : 'lost')
}
</script>

<template>
  <section class="screen active rv-screen" id="screen-recent">
    <div class="topbar">
      <div class="back" @click="back">‹</div>
      <div class="t">最近动态</div>
      <span class="rv-top-space"></span>
    </div>

    <div class="scroll rv-body">
      <div class="rv-title">
        <h1>最近动态</h1>
        <p v-if="loading">正在读取最近发布的寻物 / 招领…</p>
        <p v-else-if="fallback">最近 48 小时没有新发布，先看最近发布的 {{ visible.length }} 条。</p>
        <p v-else>最近 48 小时内发布 · {{ recent48.length }} 条</p>
      </div>

      <div v-if="loading" class="rv-empty"><b>正在读取最近发布…</b></div>
      <div v-else-if="loadError" class="rv-empty"><b>{{ loadError }}</b><button type="button" @click="load">重试</button></div>
      <div v-else-if="!visible.length" class="rv-empty"><b>还没有发布</b><span>新的寻物、招领会出现在这里。</span></div>
      <div v-else class="rv-list">
        <article v-for="it in visible" :key="it.id" class="rv-card" @click="openDetail(it)">
          <div class="rv-photo" :class="{ empty: !it.photoUrl }">
            <img v-if="it.photoUrl" :src="it.photoUrl" alt="" loading="lazy">
            <span v-else>{{ it.type === 'lost' ? '🔎' : '📦' }}</span>
          </div>
          <div class="rv-copy">
            <div class="rv-card-title">
              <span class="rv-tag">{{ typeLabel(it) }}</span>
              <b>{{ it.title || '未命名物品' }}</b>
            </div>
            <p>{{ it.desc || '暂无描述' }}</p>
            <i>{{ it.place || '校园内' }} · {{ fmt(it.createdAt) }}</i>
          </div>
          <span class="rv-chev" aria-hidden="true">›</span>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rv-screen { background: #f7f8fa; }
.rv-top-space { width: 30px; }
.rv-body { padding-top: 10px !important; padding-bottom: 96px !important; }
.rv-title h1 { margin: 0; color: #1f2329; font-size: 26px; font-weight: 800; }
.rv-title p { margin: 5px 0 0; color: #646a73; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.rv-list { display: flex; flex-direction: column; gap: 9px; margin-top: 13px; }
.rv-card { display: flex; align-items: center; gap: 10px; padding: 10px; border: 1px solid #f7f8fa; border-radius: 14px; background: #fff; box-shadow: 0 6px 16px rgba(27,61,90,.03); cursor: pointer; }
.rv-photo { width: 66px; height: 66px; flex: 0 0 66px; display: grid; place-items: center; overflow: hidden; border-radius: 16px; background: #e8f1fa; color: #4d93f0; font-size: 24px; }
.rv-photo img { width: 100%; height: 100%; object-fit: contain; object-position: center; display: block; background: #f1f6fb; }
.rv-copy { flex: 1; min-width: 0; }
.rv-card-title { display: flex; align-items: center; gap: 6px; min-width: 0; }
.rv-tag { flex: 0 0 auto; color: #b1843e; font-size: 8px; font-weight: 700; }
.rv-card-title b { flex: 1; min-width: 0; color: #1f2329; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rv-copy p { margin: 4px 0 0; color: #6e7d8c; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rv-copy i { display: block; margin-top: 4px; color: #9aa0a8; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rv-chev { flex: 0 0 auto; color: #b0c2d4; font-size: 19px; }
.rv-empty { padding: 42px 10px; text-align: center; color: #646a73; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.rv-empty b { display: block; color: #1f2329; font-size: 12px; }
.rv-empty span { display: block; margin-top: 5px; line-height: 1.7; }
.rv-empty button { margin-top: 10px; height: 31px; border: 1px solid #e5e6eb; border-radius: 8px; background: #fff; color: #1f6fd8; font-family: inherit; font-size: 9px; padding: 0 14px; cursor: pointer; }
@media (max-width: 720px) {
  .rv-title h1 { font-size: 24px; }
  .rv-photo { width: 60px; height: 60px; flex-basis: 60px; border-radius: 14px; }
}
@media (min-width: 900px) { .rv-body { padding-bottom: 26px !important; } }
</style>
