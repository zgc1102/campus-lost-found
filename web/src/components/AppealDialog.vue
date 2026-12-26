<script setup>
import { onUnmounted, ref } from 'vue'
import { api } from '../api'

const props = defineProps({
  reportId: { type: String, required: true },
  kind: { type: String, default: '' },
  targetId: { type: String, default: '' }
})
const emit = defineEmits(['close', 'submitted'])
const reason = ref('')
const busy = ref(false)
const error = ref('')
const done = ref(false)
const maxPolls = ref(10)
let pollTimer = null
const resultText = ref('')

async function pollResult() {
  if (maxPolls.value <= 0) return
  maxPolls.value -= 1
  try {
    const r = await api.myAppeals()
    const row = (r?.appeals || [])[0]
    if (!row) return
    if (row.status === 'approved') {
      resultText.value = 'AI 已通过申诉，聊天暂停已解除。'
      if (pollTimer) clearInterval(pollTimer)
    } else if (row.status === 'rejected') {
      resultText.value = 'AI 复核后维持原处理：' + (row.ai?.reason || '')
      if (pollTimer) clearInterval(pollTimer)
    }
  } catch (_) {}
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = setInterval(pollResult, 2500)
}
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })

async function submit() {
  if (busy.value) return
  if (reason.value.trim().length < 5) {
    error.value = '请至少写 5 个字说明申诉理由'
    return
  }
  busy.value = true
  error.value = ''
  try {
    await api.submitAppeal({
      reportId: props.reportId,
      alertId: props.reportId,
      reason: reason.value.trim(),
      kind: props.kind,
      targetId: props.targetId
    })
    done.value = true
    startPolling()
    emit('submitted')
  } catch (e) {
    error.value = e.message || '申诉提交失败'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="ap-overlay" @click.self="emit('close')">
    <div class="ap-card">
      <button type="button" class="ap-x" @click="emit('close')">✕</button>
      <div class="ap-kicker">申诉入口</div>
      <h3>{{ done ? '申诉已提交' : '对本次处理提出申诉' }}</h3>
      <template v-if="!done">
        <p class="ap-note">申诉会记录处理编号、你的说明和时间。审核期间原处理仍然有效。</p>
        <label>申诉理由</label>
        <textarea v-model="reason" maxlength="1000" placeholder="请说明你认为误判的原因，例如上下文被误解、对方先挑衅等"></textarea>
        <div v-if="error" class="ap-error">{{ error }}</div>
        <div class="ap-actions">
          <button type="button" class="ap-primary" :disabled="busy" @click="submit"><span v-if="busy" class="ap-spinner" aria-hidden="true"></span>{{ busy ? '提交中…' : '提交申诉' }}</button>
          <button type="button" class="ap-ghost" @click="emit('close')">取消</button>
        </div>
      </template>
      <template v-else>
        <p class="ap-note">申诉已提交，AI 正在自动复核。复核期间原处理仍然有效。</p>
        <p v-if="resultText" class="ap-result">{{ resultText }}</p>
        <div v-else class="ap-wait" role="status" aria-live="polite"><span class="ap-spinner" aria-hidden="true"></span><span>AI 正在自动复核，通常几秒内返回…</span></div>
        <button type="button" class="ap-primary" @click="emit('close')">知道了</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ap-overlay { position:fixed; inset:0; z-index:1600; background:rgba(41,26,44,.58); display:flex; align-items:center; justify-content:center; padding:20px; }
.ap-card { width:min(440px,94vw); background:#fff; border-radius:15px; padding:16px; box-shadow:0 16px 45px rgba(0,0,0,.25); position:relative; }
.ap-x { position:absolute; right:10px; top:9px; border:0; background:#f3eefa; color:#5b2a91; width:25px; height:25px; border-radius:50%; }
.ap-kicker { font-size:9px; letter-spacing:.12em; color:#8a8f99; }
.ap-card h3 { margin:3px 0 8px; font-size:15px; color:#5b2a91; }
.ap-note { margin:0 0 9px; font-size:9px; line-height:1.6; color:#7b7f89; }
.ap-card label { display:block; margin:8px 0 5px; font-size:9px; font-weight:600; color:#5b2a91; }
.ap-card textarea { width:100%; box-sizing:border-box; min-height:90px; background:#f8f8fc; border:1px solid #f1eaf9; border-radius:9px; padding:8px; font-family:inherit; font-size:10px; }
.ap-error { margin-top:6px; font-size:9px; color:#a23b2a; }
.ap-actions { display:flex; gap:7px; margin-top:11px; }
.ap-primary, .ap-ghost { flex:1; border-radius:8px; padding:8px; font-family:inherit; font-size:10px; }
.ap-primary { border:0; background:#5b2a91; color:#fff; }
.ap-primary:disabled { opacity:.55; }
.ap-ghost { border:1px solid #d9c8ee; background:#fff; color:#5b2a91; }
.ap-spinner { width:11px; height:11px; display:inline-block; vertical-align:-2px; margin-right:5px; border:1.5px solid rgba(255,255,255,.45); border-top-color:#fff; border-radius:50%; animation:apSpin .7s linear infinite; }
.ap-wait { display:flex; align-items:center; gap:2px; margin:0 0 9px; font-size:9px; line-height:1.6; color:#7b7f89; }
.ap-wait .ap-spinner { border-color:#d8c6ea; border-top-color:#5b2a91; }
@keyframes apSpin { to { transform:rotate(360deg); } }
</style>
<style scoped>
.ap-result { margin:0 0 9px; padding:7px 8px; border-radius:8px; background:#eef8f1; color:#2f7d46; font-size:10px; line-height:1.6; }
</style>
