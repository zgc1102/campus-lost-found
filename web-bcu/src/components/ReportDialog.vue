<script setup>
import { computed, ref } from 'vue'
import { api } from '../api'

const props = defineProps({
  kind: { type: String, required: true },
  targetId: { type: String, required: true },
  itemTitle: { type: String, default: '' },
  messageId: { type: String, default: '' },
  messages: { type: Array, default: () => [] },
  side: { type: String, default: 'owner' }
})
const emit = defineEmits(['close', 'submitted'])
const reason = ref('言语骚扰')
const detail = ref('')
const scope = ref(props.messageId ? 'message' : 'chat')
const selectedIds = ref(props.messageId ? [props.messageId] : [])
const busy = ref(false)
const error = ref('')
const done = ref(false)

const reasons = [
  '言语骚扰',
  '辱骂威胁',
  '色情擦边',
  '诈骗/转账',
  '广告刷屏',
  '代考/作弊',
  '歧视',
  '侵权/隐私',
  '其他'
]

const available = computed(() => (props.messages || [])
  .filter((m) => m && m.id)
  .slice()
  .sort((a, b) => Number(a.at || 0) - Number(b.at || 0)))

function timeOf(at) {
  const d = new Date(Number(at) || 0)
  if (!Number.isFinite(d.getTime())) return ''
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function isSelected(id) {
  return selectedIds.value.includes(id)
}
function toggle(id) {
  if (isSelected(id)) selectedIds.value = selectedIds.value.filter((x) => x !== id)
  else selectedIds.value = [...selectedIds.value, id]
}
function selectAll() {
  selectedIds.value = available.value.map((m) => m.id)
}
function clearAll() {
  selectedIds.value = []
}

async function submit() {
  if (busy.value) return
  if (!reason.value) {
    error.value = '请选择举报分类'
    return
  }
  if (scope.value === 'message' && !selectedIds.value.length) {
    error.value = '请至少选择一条要举报的消息'
    return
  }
  busy.value = true
  error.value = ''
  try {
    await api.submitReport({
      kind: props.kind,
      targetId: props.targetId,
      reason: reason.value,
      detail: detail.value.trim(),
      scope: scope.value,
      messageId: scope.value === 'message' ? (selectedIds.value[0] || '') : '',
      messageIds: scope.value === 'message' ? selectedIds.value.slice() : []
    })
    done.value = true
    emit('submitted')
  } catch (e) {
    error.value = e.message || '举报提交失败'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="rp-overlay" @click.self="emit('close')">
    <div class="rp-card">
      <button type="button" class="rp-x" @click="emit('close')">✕</button>
      <div class="rp-kicker">安全举报</div>
      <h3>{{ done ? '举报已提交' : '举报这次沟通' }}</h3>
      <p class="rp-lead">请 AI 审核介入，处理不文明发言。</p>
      <p v-if="itemTitle" class="rp-item">《{{ itemTitle }}》</p>

      <template v-if="!done">
        <label class="rp-label">举报分类</label>
        <div class="rp-tags">
          <button v-for="r in reasons" :key="r" type="button" :class="{ on: reason === r }" @click="reason = r">{{ r }}</button>
        </div>

        <label class="rp-label">举报范围</label>
        <div class="rp-tags">
          <button type="button" :class="{ on: scope === 'message' }" @click="scope = 'message'">选择消息（可单选或多选）</button>
          <button type="button" :class="{ on: scope === 'chat' }" @click="scope = 'chat'">整段聊天</button>
        </div>

        <div v-if="scope === 'message'" class="rp-messages">
          <div v-if="!available.length" class="rp-no-msg">当前没有可选择的已发送消息。</div>
          <template v-else>
            <div class="rp-msg-tools">
              <span>已选 {{ selectedIds.length }} 条</span>
              <button type="button" @click="selectAll">全选</button>
              <button type="button" @click="clearAll">清空</button>
            </div>
            <label v-for="m in available" :key="m.id" class="rp-msg-row" :class="{ on: isSelected(m.id) }">
              <input type="checkbox" :checked="isSelected(m.id)" @change="toggle(m.id)">
              <span class="rp-msg-who">{{ m.from === side ? '我' : '对方' }}</span>
              <span class="rp-msg-text">{{ m.text }}</span>
              <time>{{ timeOf(m.at) }}</time>
            </label>
          </template>
        </div>

        <label class="rp-label">补充说明（可选）</label>
        <textarea v-model="detail" maxlength="500" placeholder="请简单描述发生了什么，方便安全审核判断"></textarea>

        <p class="rp-note">举报后 AI 会审核{{ scope === 'message' ? '所选消息' : '整段聊天内容' }}。审核期间请继续使用平台沟通。举报人身份不会展示给对方。</p>
        <div v-if="error" class="rp-error">{{ error }}</div>

        <div class="rp-actions">
          <button type="button" class="rp-primary" :disabled="busy" @click="submit"><span v-if="busy" class="rp-spinner" aria-hidden="true"></span>{{ busy ? '提交中…' : '提交举报' }}</button>
          <button type="button" class="rp-ghost" @click="emit('close')">取消</button>
        </div>
      </template>

      <template v-else>
        <p class="rp-done">AI 安全审核已介入。本次聊天内容仅用于安全判断，不会公开展示。</p>
        <p class="rp-done-sub">审核结果会记录在管理端。请你继续正常沟通，不要继续发送不当内容。</p>
        <div class="rp-actions">
          <button type="button" class="rp-primary" @click="emit('close')">知道了</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.rp-overlay { position:fixed; inset:0; z-index:1400; background:rgba(22,26,49,.55); display:flex; align-items:center; justify-content:center; padding:20px; }
.rp-card { width:min(460px,94vw); max-height:90vh; overflow:auto; background:#fff; border-radius:16px; padding:16px; box-shadow:0 18px 50px rgba(0,0,0,.25); position:relative; }
.rp-x { position:absolute; right:10px; top:9px; border:0; background:#eef4fa; color:#2b3c81; width:25px; height:25px; border-radius:50%; }
.rp-kicker { font-size:9px; letter-spacing:.12em; color:#7b8290; }
.rp-card h3 { margin:3px 0 3px; font-size:16px; color:#2b3c81; }
.rp-lead { margin:0 0 8px; font-size:10px; line-height:1.6; color:#6e8092; }
.rp-item { margin:0 0 10px; font-size:10px; color:#6e8092; }
.rp-label { display:block; margin:9px 0 5px; font-size:9px; font-weight:600; color:#2b3c81; }
.rp-tags { display:flex; flex-wrap:wrap; gap:5px; }
.rp-tags button { border:1px solid #d8e5f3; background:#fff; color:#646a73; border-radius:7px; padding:4px 7px; font-family:inherit; font-size:9px; }
.rp-tags button.on { background:#e8ecf7; border-color:#a9c8e8; color:#2b3c81; }
.rp-messages { max-height:190px; overflow-y:auto; overscroll-behavior:contain; margin-top:6px; border:1px solid #e8ecf7; border-radius:9px; background:#f9fcff; padding:6px; scrollbar-width:thin; }
.rp-msg-tools { display:flex; align-items:center; gap:5px; margin-bottom:4px; color:#8c9cab; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:8px; }
.rp-msg-tools span { margin-right:auto; }
.rp-msg-tools button { border:0; background:transparent; color:#2b3c81; font-family:inherit; font-size:8px; padding:2px 3px; }
.rp-msg-row { display:flex; align-items:flex-start; gap:6px; padding:5px 3px; border-radius:6px; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:9px; line-height:1.5; color:#505e6c; cursor:pointer; }
.rp-msg-row.on { background:#e8f2fc; }
.rp-msg-row input { margin-top:2px; accent-color:#2b3c81; flex:0 0 auto; }
.rp-msg-who { flex:0 0 auto; color:#9b6a3f; }
.rp-msg-text { flex:1; min-width:0; overflow-wrap:anywhere; }
.rp-msg-row time { flex:0 0 auto; color:#9aa0a8; font-size:7px; }
.rp-no-msg { padding:10px 2px; color:#646a73; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:9px; }
.rp-card textarea { width:100%; box-sizing:border-box; min-height:62px; background:#f7f8fa; border:1px solid #e8ecf7; border-radius:9px; padding:8px; font-family:inherit; font-size:10px; }
.rp-note { margin:9px 0 0; font-size:8.5px; line-height:1.6; color:#646a73; }
.rp-error { margin-top:7px; color:#a23b2a; font-size:9px; }
.rp-actions { display:flex; gap:7px; margin-top:12px; }
.rp-primary, .rp-ghost { flex:1; border-radius:8px; padding:8px; font-family:inherit; font-size:10px; }
.rp-primary { border:0; background:#2b3c81; color:#fff; }
.rp-primary:disabled { opacity:.55; }
.rp-spinner { width:11px; height:11px; display:inline-block; vertical-align:-2px; margin-right:5px; border:1.5px solid rgba(255,255,255,.45); border-top-color:#fff; border-radius:50%; animation:rpSpin .7s linear infinite; }
@keyframes rpSpin { to { transform:rotate(360deg); } }
.rp-ghost { border:1px solid #d6ddf0; background:#fff; color:#2b3c81; }
.rp-done { margin:5px 0 0; font-size:10.5px; line-height:1.7; color:#2b3c81; }
.rp-done-sub { margin:5px 0 0; font-size:9px; line-height:1.6; color:#6e8092; }
</style>
