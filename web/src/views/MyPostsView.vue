<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'

const emit = defineEmits(['nav', 'publish', 'edit'])
const items = ref([])
const loading = ref(true)
const errorMsg = ref('')

async function load() {
  loading.value = true
  errorMsg.value = ''
  try {
    const list = await api.mine()
    items.value = Array.isArray(list) ? list : []
  } catch (e) {
    errorMsg.value = e.message || '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)

async function withdraw(it) {
  if (!confirm('确定撤回删除「' + it.title + '」？')) return
  try {
    await api.remove(it.id)
    await load()
  } catch (e) {
    errorMsg.value = e.message || '撤回失败'
  }
}
function status(x) {
  return ({ pending: '审核中', approved: '进行中', rejected: '未通过', closed: '已结束', claimed: '进行中', removed: '已下架' })[x.status] || x.status
}
function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<template>
  <section class="screen active mp-screen" id="screen-myposts">
    <div class="topbar">
      <div class="back" @click="emit('nav', 'mine')">‹</div>
      <div class="t">我的发布</div>
      <button type="button" class="btn" @click="emit('publish', 'lost')">发布</button>
    </div>

    <div class="scroll mp-body">
      <div class="mp-title"><h1>我的发布</h1><p>我发布的全部内容</p></div>
      <div class="mp-summary">共 {{ items.length }} 条 · 只有「进行中」的会出现在公共列表里。</div>

      <div v-if="loading" class="mp-empty"><b>正在读取我的发布…</b></div>
      <div v-else-if="errorMsg" class="mp-empty"><b>{{ errorMsg }}</b><button type="button" @click="load">重试</button></div>
      <div v-else-if="!items.length" class="mp-empty">
        <div class="mp-empty-icon">＋</div>
        <b>还没有发布</b>
        <span>丢了东西，或者捡到东西，都可以发第一条。</span>
        <div class="mp-empty-actions">
          <button type="button" @click="emit('publish', 'lost')">发布寻物</button>
          <button type="button" @click="emit('publish', 'found')">发布招领</button>
        </div>
      </div>
      <div v-else class="mp-list">
        <article v-for="it in items" :key="it.id" class="mp-card">
          <div class="mp-card-line">
            <i>{{ it.type === 'help' ? '互助' : (it.type === 'lost' ? '寻物' : '招领') }}</i>
            <b>{{ it.title || '未命名物品' }}</b>
            <span>{{ status(it) }}</span>
          </div>
          <div class="mp-card-meta">{{ it.place || '未填写地点' }} · {{ fmt(it.createdAt) }}</div>
          <div v-if="it.status === 'rejected' || it.status === 'removed'" class="mp-card-reason">{{ it.status === 'removed' ? '下架理由' : '驳回理由' }}：{{ it.rejectReason || '未填写' }}</div>
          <div class="mp-card-actions">
            <button type="button" class="ghost" @click="emit('edit', it)">查看</button>
            <button v-if="it.status === 'rejected'" type="button" class="primary" @click="emit('edit', it)">修改重提</button>
            <button v-else type="button" class="primary" @click="emit('publish', it.type === 'help' ? 'help' : it.type)">再发一次</button>
            <button type="button" class="danger" @click="withdraw(it)">撤回</button>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mp-screen { background: #f7f8fa; }
.mp-body { padding-top: 10px !important; padding-bottom: 96px !important; }
.mp-title h1 { margin: 0; color: #1f2329; font-size: 26px; font-weight: 800; }
.mp-title p { margin: 4px 0 0; color: #7b7f89; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mp-summary { margin-top: 10px; color: #7b7f89; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.mp-empty { padding: 42px 10px; text-align: center; color: #7b7f89; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.mp-empty b { display: block; color: #1f2329; font-size: 12px; }
.mp-empty span { display: block; margin-top: 5px; line-height: 1.7; }
.mp-empty button { margin: 10px 4px 0; height: 31px; border: 1px solid #eadfef; border-radius: 8px; background: #fff; color: #5b2a91; font-family: inherit; font-size: 9px; padding: 0 14px; cursor: pointer; }
.mp-empty-icon { width: 48px; height: 48px; margin: 0 auto 8px; border-radius: 14px; background: #f1e9f8; color: #5b2a91; display: flex; align-items: center; justify-content: center; font-size: 22px; }
.mp-empty-actions { display: flex; justify-content: center; gap: 7px; margin-top: 10px; }
.mp-empty-actions button { margin-top: 0; }
.mp-list { display: flex; flex-direction: column; gap: 9px; margin-top: 10px; }
.mp-card { background: #fff; border: 1px solid #f7f2fb; border-radius: 13px; padding: 11px; box-shadow: 0 6px 16px rgba(72,38,79,.03); }
.mp-card-line { display: flex; align-items: center; gap: 6px; min-width: 0; }
.mp-card-line i { flex: 0 0 auto; color: #b1843e; font-size: 8px; font-style: normal; font-weight: 700; }
.mp-card-line b { flex: 1; min-width: 0; color: #1f2329; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mp-card-line span { flex: 0 0 auto; color: #5b2a91; background: #f4ecfa; border-radius: 5px; padding: 2px 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mp-card-meta { margin-top: 4px; color: #b3a0c4; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mp-card-reason { margin-top: 6px; color: #c05c56; background: #fbedeb; border-radius: 6px; padding: 5px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mp-card-actions { display: flex; gap: 6px; margin-top: 9px; flex-wrap: wrap; }
.mp-card-actions button { height: 29px; padding: 0 9px; border-radius: 7px; font-family: inherit; font-size: 9px; font-weight: 700; border: 1px solid transparent; cursor: pointer; }
.mp-card-actions .primary { background: #5b2a91; color: #fff; }
.mp-card-actions .ghost { background: #fff; border-color: #eadfef; color: #5b2a91; }
.mp-card-actions .danger { background: transparent; color: #7b7f89; }
@media (min-width: 900px) { .mp-body { padding-bottom: 26px !important; } }
</style>
