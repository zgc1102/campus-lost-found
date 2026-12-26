<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'

const emit = defineEmits(['nav'])
const tags = ref([])
const loading = ref(true)
const error = ref('')
const busy = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const list = await api.myTags()
    tags.value = Array.isArray(list) ? list : []
  } catch (e) {
    error.value = e.message || '读取我的拾光码失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)

function openTag(tag) {
  sessionStorage.setItem('bcu:tagShowCode', tag.code)
  emit('nav', 'tagshow')
}

function openNotify(tag) {
  sessionStorage.setItem('bcu:tagNotifyCode', tag.code)
  emit('nav', 'tagnotify')
}

async function removeTag(tag) {
  if (busy.value) return
  if (!confirm('确定注销「' + tag.code + '」？注销后别人扫码会显示此码已注销。')) return
  busy.value = tag.code
  error.value = ''
  try {
    await api.deleteTag(tag.code)
    tags.value = tags.value.filter((x) => x.code !== tag.code)
  } catch (e) {
    error.value = e.message || '注销失败'
  } finally {
    busy.value = ''
  }
}

function fmt(ts) {
  if (!ts) return '刚刚'
  const d = new Date(ts)
  return d.toLocaleDateString('zh-CN')
}

function short(ts) {
  if (!ts) return ''
  const d = new Date(Number(ts) || 0)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<template>
  <section class="screen active mt-screen" id="screen-mytags">
    <div class="topbar">
      <div class="back" @click="emit('nav', 'tag')">‹</div>
      <div class="t">我的拾光码</div>
      <button type="button" class="btn" @click="emit('nav', 'tag')">生成</button>
    </div>

    <div class="scroll mt-body">
      <div class="mt-title">
        <h1>我的拾光码</h1>
        <p v-if="!loading">共 {{ tags.length }} 个 · 不限制数量，可分别查看和注销。</p>
        <p v-else>正在读取已生成的拾光码…</p>
      </div>

      <div v-if="error" class="mt-error">{{ error }}</div>
      <div v-if="loading" class="mt-empty"><b>正在读取…</b></div>
      <div v-else-if="!tags.length" class="mt-empty">
        <div class="mt-empty-icon">＋</div>
        <b>还没有生成拾光码</b>
        <span>填写一次信息，生成的码会保存在这里。</span>
        <button type="button" @click="emit('nav', 'tag')">去生成</button>
      </div>
      <div v-else class="mt-list">
        <article v-for="tag in tags" :key="tag.code" class="mt-card">
          <div class="mt-qr" role="button" tabindex="0" @click="openTag(tag)" @keyup.enter="openTag(tag)"><img v-if="tag.qrData" :src="tag.qrData" alt="拾光码"></div>
          <div class="mt-info">
            <div class="mt-card-head">
              <b>{{ tag.itemName || '我的物品' }}</b>
              <span class="mt-valid">有效</span>
              <span v-if="tag.newNotifyCount" class="mt-new">新通知 {{ tag.newNotifyCount }}</span>
            </div>
            <div class="mt-code">{{ tag.code }}</div>
            <div class="mt-meta">注册于 {{ fmt(tag.createdAt) }}</div>
            <div class="mt-meta">已收到扫码通知 {{ tag.notifyCount || 0 }} 次<span v-if="tag.lastNotifyAt"> · 最近 {{ short(tag.lastNotifyAt) }}</span></div>
            <div class="mt-actions">
              <button type="button" class="ghost" @click="openTag(tag)">查看二维码</button>
              <button type="button" class="ghost" @click="openNotify(tag)">扫码记录</button>
              <button type="button" class="danger" :disabled="busy === tag.code" @click="removeTag(tag)">{{ busy === tag.code ? '注销中…' : '注销' }}</button>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mt-screen { background: #f7f8fa; }
.mt-body { padding-top: 10px !important; padding-bottom: 96px !important; }
.mt-title h1 { margin: 0; color: #1f2329; font-size: 25px; font-weight: 800; }
.mt-title p { margin: 5px 0 0; color: #646a73; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.mt-error { margin-top: 10px; padding: 8px 10px; color: #a15445; background: #fff4f0; border: 1px solid #f0c9bc; border-radius: 8px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mt-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
.mt-card { display: flex; gap: 11px; padding: 11px; border: 1px solid #f7f8fa; border-radius: 15px; background: #fff; box-shadow: 0 6px 16px rgba(27,61,90,.04); }
.mt-qr { width: 88px; height: 88px; flex: 0 0 88px; overflow: hidden; border-radius: 13px; background: #f1f6fb; cursor: pointer; }
.mt-qr img { width: 100%; height: 100%; display: block; object-fit: contain; background: #fff; }
.mt-info { flex: 1; min-width: 0; }
.mt-card-head { display: flex; align-items: center; gap: 6px; }
.mt-card-head b { flex: 1; min-width: 0; color: #1f2329; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mt-card-head span { flex: 0 0 auto; border-radius: 5px; padding: 2px 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 7px; }
.mt-card-head .mt-valid { color: #3b8a6b; background: #edf6f2; }
.mt-card-head .mt-new { color: #a15f1d; background: #fff0d8; }
.mt-code { margin-top: 4px; color: #4d93f0; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; letter-spacing: .08em; }
.mt-meta { margin-top: 4px; color: #9aa0a8; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.5; }
.mt-actions { display: flex; gap: 6px; margin-top: 8px; }
.mt-actions button { height: 28px; padding: 0 9px; border-radius: 7px; font-family: inherit; font-size: 8px; font-weight: 700; cursor: pointer; }
.mt-actions .ghost { border: 1px solid #e5e6eb; background: #fff; color: #1f6fd8; }
.mt-actions .danger { border: 1px solid transparent; background: transparent; color: #b26a5f; }
.mt-actions button:disabled { opacity: .5; }
.mt-empty { padding: 40px 10px; text-align: center; color: #646a73; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.mt-empty b { display: block; color: #1f2329; font-size: 12px; }
.mt-empty span { display: block; margin-top: 5px; line-height: 1.7; }
.mt-empty button { margin-top: 10px; height: 31px; padding: 0 16px; border: 0; border-radius: 8px; background: #4d93f0; color: #fff; font-family: inherit; font-size: 9px; cursor: pointer; }
.mt-empty-icon { width: 48px; height: 48px; margin: 0 auto 8px; border-radius: 14px; background: #e9f0f8; color: #4d93f0; display: flex; align-items: center; justify-content: center; font-size: 22px; }
@media (max-width: 720px) {
  .mt-title h1 { font-size: 23px; }
  .mt-qr { width: 80px; height: 80px; flex-basis: 80px; }
}
@media (min-width: 900px) { .mt-body { padding-bottom: 26px !important; } }
</style>
