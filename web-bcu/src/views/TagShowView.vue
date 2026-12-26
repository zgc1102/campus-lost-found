<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'

const emit = defineEmits(['nav'])
const brandLogo = `${import.meta.env.BASE_URL}assets/logo-shiguangli.png`
const code = (sessionStorage.getItem('bcu:tagShowCode') || '').trim().toUpperCase()
const tag = ref(null)
const loading = ref(true)
const error = ref('')

function qrFallback() {
  if (!tag.value || !tag.value.url) return ''
  return 'https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=' + encodeURIComponent(tag.value.url)
}

const qrSrc = computed(() => {
  if (!tag.value) return ''
  if (tag.value.qrData && String(tag.value.qrData).startsWith('data:image')) return tag.value.qrData
  return qrFallback()
})

function qrError() {
  if (tag.value && !tag.value.qrData) tag.value.qrData = qrFallback()
}

function fmt(ts) {
  if (!ts) return '刚刚'
  return new Date(ts).toLocaleDateString('zh-CN')
}

function short(ts) {
  if (!ts) return ''
  const d = new Date(Number(ts) || 0)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function openNotify() {
  if (!tag.value) return
  sessionStorage.setItem('bcu:tagNotifyCode', tag.value.code)
  emit('nav', 'tagnotify')
}

function copyLink() {
  if (tag.value && tag.value.url && navigator.clipboard) navigator.clipboard.writeText(tag.value.url)
}

function back() {
  emit('nav', 'mytags')
}

onMounted(async () => {
  if (!code) {
    error.value = '没有找到要查看的拾光码'
    loading.value = false
    return
  }
  try {
    const list = await api.myTags()
    const hit = Array.isArray(list) ? list.find((x) => x.code === code) : null
    if (!hit) error.value = '这个拾光码不存在或已注销'
    else tag.value = hit
  } catch (e) {
    error.value = e.message || '读取拾光码失败'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="screen active tagshow-screen" id="screen-tagshow">
    <header class="ts-top">
      <button type="button" class="ts-back" aria-label="返回我的拾光码" @click="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <b class="ts-title">拾光码</b>
      <button type="button" class="ts-mine" @click="back">我的拾光码</button>
    </header>

    <div class="scroll ts-body">
      <div v-if="loading" class="ts-status">正在打开拾光码…</div>
      <div v-else-if="error" class="ts-error">
        <b>{{ error }}</b>
        <button type="button" @click="back">返回我的拾光码</button>
      </div>

      <div v-else-if="tag" class="ts-wrap">
        <div class="ts-card">
          <img class="ts-logo" :src="brandLogo" alt="">
          <b class="ts-card-title">拾光码</b>
          <p class="ts-card-sub">贴在校园卡、钥匙、电脑上</p>

          <div class="ts-qr-stage">
            <div class="ts-frame" aria-hidden="true">
              <i class="ts-edge top"></i>
              <i class="ts-edge right"></i>
              <i class="ts-edge bottom"></i>
              <i class="ts-edge left"></i>
            </div>
            <div class="ts-qr">
              <img :src="qrSrc" alt="拾光码" @error="qrError">
              <span class="ts-scan" aria-hidden="true"></span>
              <i class="ts-corner tl"></i><i class="ts-corner tr"></i>
              <i class="ts-corner bl"></i><i class="ts-corner br"></i>
            </div>
          </div>

          <div class="ts-code">{{ tag.code }}</div>
          <div class="ts-item">{{ tag.itemName || '我的物品' }}</div>
          <div class="ts-meta">注册于 {{ fmt(tag.createdAt) }} · 已收到扫码通知 {{ tag.notifyCount || 0 }} 次<span v-if="tag.lastNotifyAt"> · 最近 {{ short(tag.lastNotifyAt) }}</span></div>
          <button type="button" class="ts-record" @click="openNotify">查看扫码记录<span v-if="tag.newNotifyCount"> · 新 {{ tag.newNotifyCount }}</span></button>
        </div>

        <div class="ts-actions">
          <a class="ts-save" :download="'拾光码-' + tag.code + '.png'" :href="qrSrc">保存到相册</a>
          <button type="button" class="ts-copy" @click="copyLink">复制链接</button>
        </div>
        <div class="ts-hint">打开就能扫，保存后可以打印或贴在物品上。</div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tagshow-screen { background: radial-gradient(circle at 50% 0%, #e3eefa 0%, #f3f7fb 48%, #f1f4f8 100%); }
.ts-top { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; padding: 14px 20px 10px; background: linear-gradient(135deg, #1f6fd8, #2f80ed 65%, #4d93f0); color: #fff; border-bottom: 1px solid rgba(200,169,106,.35); box-sizing: border-box; }
.ts-back { width: 30px; height: 30px; flex: 0 0 30px; display: flex; align-items: center; justify-content: center; padding: 0; border: 1px solid rgba(255,255,255,.4); border-radius: 50%; background: rgba(255,255,255,.08); color: #fff; }
.ts-back svg { width: 14px; height: 14px; }
.ts-title { flex: 1; text-align: center; font-size: 16px; font-weight: 600; letter-spacing: .08em; }
.ts-mine { border: 1px solid rgba(255,255,255,.36); border-radius: 6px; background: rgba(255,255,255,.08); color: #fff; padding: 5px 6px; font-family: inherit; font-size: 8px; }
.ts-body { padding: 22px 20px 104px !important; }
.ts-status { padding: 80px 10px; text-align: center; color: #7a8c9f; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.ts-error { margin-top: 50px; padding: 24px 14px; text-align: center; color: #a15445; background: #fff; border: 1px solid #f0d0c7; border-radius: 14px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.ts-error b { display: block; }
.ts-error button { margin-top: 12px; height: 32px; padding: 0 16px; border: 0; border-radius: 8px; background: #4d93f0; color: #fff; font-family: inherit; font-size: 9px; }
.ts-wrap { width: 100%; }
.ts-card { position: relative; width: min(100%, 342px); margin: 0 auto; padding: 22px 20px 18px; box-sizing: border-box; overflow: hidden; text-align: center; background: #fff; border: 1px solid #eaf3fb; border-radius: 22px; box-shadow: 0 18px 48px rgba(20,53,82,.14); }
.ts-logo { width: 30px; height: 30px; margin: 0 auto 4px; object-fit: contain; display: block; }
.ts-card-title { display: block; color: #1f2329; font-size: 20px; font-weight: 800; letter-spacing: .08em; }
.ts-card-sub { margin: 5px 0 15px; color: #646a73; font-size: 9px; }
.ts-qr-stage { position: relative; width: 206px; height: 206px; margin: 0 auto; }
.ts-frame { position: absolute; inset: 0; }
.ts-edge { position: absolute; display: block; background: linear-gradient(90deg, transparent, #c9a96a, transparent); }
.ts-edge.top, .ts-edge.bottom { left: 0; width: 100%; height: 2px; transform-origin: center; animation: tsEdgeX .58s cubic-bezier(.2,.8,.2,1) both; }
.ts-edge.top { top: 0; }
.ts-edge.bottom { bottom: 0; }
.ts-edge.left, .ts-edge.right { top: 0; width: 2px; height: 100%; background: linear-gradient(180deg, transparent, #c9a96a, transparent); transform-origin: center; animation: tsEdgeY .58s cubic-bezier(.2,.8,.2,1) both; }
.ts-edge.left { left: 0; }
.ts-edge.right { right: 0; }
.ts-qr { position: absolute; inset: 21px; padding: 7px; box-sizing: border-box; background: #fff; animation: tsQrIn .52s .22s cubic-bezier(.2,.8,.2,1) both; }
.ts-qr > img { width: 100%; height: 100%; display: block; object-fit: contain; }
.ts-corner { position: absolute; width: 18px; height: 18px; border-color: #c9a96a; border-style: solid; opacity: 0; animation: tsCorner .35s .72s ease-out both; }
.ts-corner.tl { left: 0; top: 0; border-width: 2px 0 0 2px; }
.ts-corner.tr { right: 0; top: 0; border-width: 2px 2px 0 0; }
.ts-corner.bl { left: 0; bottom: 0; border-width: 0 0 2px 2px; }
.ts-corner.br { right: 0; bottom: 0; border-width: 0 2px 2px 0; }
.ts-scan { position: absolute; left: 7px; right: 7px; top: 7px; height: 2px; opacity: 0; background: linear-gradient(90deg, transparent, #c9a96a 24%, #f3e0ae 50%, #c9a96a 76%, transparent); box-shadow: 0 0 10px rgba(201,169,106,.75); animation: tsScan .74s .32s ease-in-out both; }
.ts-code { margin-top: 10px; color: #4d93f0; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; letter-spacing: .16em; }
.ts-item { margin-top: 4px; color: #1f2329; font-size: 13px; font-weight: 700; }
.ts-meta { margin-top: 5px; color: #9aa0a8; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.6; }
.ts-record { margin-top: 8px; border: 1px solid #d8e5f3; border-radius: 7px; background: #f7f8fa; color: #4d93f0; font-family: inherit; font-size: 8.5px; padding: 5px 9px; cursor: pointer; }
.ts-actions { display: flex; gap: 8px; width: min(100%, 342px); margin: 14px auto 0; }
.ts-actions a, .ts-actions button { flex: 1; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 10px; font-family: inherit; font-size: 10px; font-weight: 700; text-decoration: none; cursor: pointer; }
.ts-save { border: 0; background: #4d93f0; color: #fff; }
.ts-copy { border: 1px solid #d7e4f2; background: #fff; color: #1f6fd8; }
.ts-hint { margin: 10px auto 0; text-align: center; color: #95a6b7; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
@keyframes tsEdgeX { 0% { transform: scaleX(0); opacity: 0; } 35% { opacity: 1; } 100% { transform: scaleX(1); opacity: 1; } }
@keyframes tsEdgeY { 0% { transform: scaleY(0); opacity: 0; } 35% { opacity: 1; } 100% { transform: scaleY(1); opacity: 1; } }
@keyframes tsQrIn {
  0% { opacity: 0; transform: scale(.96); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes tsScan { 0% { top: 7px; opacity: 0; } 14% { opacity: 1; } 86% { opacity: 1; } 100% { top: 197px; opacity: 0; } }
@keyframes tsCorner { 0% { opacity: 0; transform: scale(.7); } 100% { opacity: 1; transform: scale(1); } }
@media (max-width: 420px) {
  .ts-body { padding-left: 16px !important; padding-right: 16px !important; }
  .ts-card { padding-left: 16px; padding-right: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .ts-edge, .ts-qr, .ts-scan, .ts-corner { animation: none; }
  .ts-corner { opacity: 1; }
  .ts-scan { display: none; }
}
</style>
