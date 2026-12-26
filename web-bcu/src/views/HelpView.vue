<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import LoadingState from '../components/LoadingState.vue'

const emit = defineEmits(['nav', 'publish'])
const props = defineProps({
  initialCat: { type: String, default: 'help_borrow' }
})

const items = ref([])
const loading = ref(true)
const query = ref('')
const active = ref(props.initialCat)
const selected = ref(null)
const goMsg = ref('')
const goPhone = ref('')
const goState = ref('')
const going = ref(false)
const photoOpen = ref(false)
const photoSrc = ref('')

const cats = [
  { id: 'help_borrow', title: '借用工具', sub: '借伞 / 充电宝', art: art('<path d="M4 12a8 8 0 0 1 16 0H4Z"/><path d="M12 12v7a2 2 0 0 0 4 0"/><path d="M9 12V9a3 3 0 0 1 6 0v3"/>') },
  { id: 'help_errand', title: '代办跑腿', sub: '帮取 / 帮带', art: art('<path d="M5 18c4 0 4-6 8-6s4-6 7-6"/><circle cx="5" cy="18" r="2"/><path d="M18 3l3 3-3 3"/>') },
  { id: 'help_donate', title: '爱心捐赠', sub: '闲置送人', art: art('<path d="M4 10h16v10H4z"/><path d="M12 10v10"/><path d="M4 10l2-4h12l2 4"/><path d="M12 6c-2-4-6-2-4 1M12 6c2-4 6-2 4 1"/>') },
  { id: 'help_volunteer', title: '志愿帮忙', sub: '找人搭把手', art: art('<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.7-7 9-7 9Z"/><path d="M8 20l-3 2M16 20l3 2"/>') }
]

function art(body) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'
}
function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function thumb(x) {
  if (x.photoUrl) return null
  return ({ help_borrow: '🛠️', help_errand: '🏃', help_donate: '🎁', help_volunteer: '🤝' })[x.cat] || '🤝'
}
function chips(x) {
  return x.fields ? Object.values(x.fields).filter(Boolean).slice(0, 3) : []
}

const activeCat = computed(() => cats.find((c) => c.id === active.value) || cats[0])
const searchPlaceholder = computed(() => '搜索' + activeCat.value.title)

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return items.value
    .filter((x) => x.type === 'help' && ['approved', 'claimed', 'closed'].includes(x.status))
    .filter((x) => !active.value || x.cat === active.value)
    .filter((x) => !q || ((x.title || '') + (x.desc || '') + (x.place || '')).toLowerCase().includes(q))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
})

onMounted(async () => {
  await load()
  const id = sessionStorage.getItem('bcu:focusItem')
  if (id) {
    const target = items.value.find((x) => x.id === id)
    if (target) selected.value = target
    sessionStorage.removeItem('bcu:focusItem')
  }
})
async function load() {
  loading.value = true
  try {
    const list = await api.items()
    if (Array.isArray(list)) items.value = list
  } finally {
    loading.value = false
  }
}
function openDetail(it) {
  selected.value = it
  goMsg.value = ''
  goPhone.value = ''
  goState.value = ''
}
function aiLabel(d) {
  return d === 'approve' ? '建议通过' : d === 'reject' ? '建议驳回' : '建议复核'
}
function isDonation(x) {
  return (x?.helpCat || x?.cat) === 'help_donate'
}
async function submitHelp() {
  if (!selected.value) return
  if (!goPhone.value.trim()) { goState.value = '请先留下手机号，方便对方联系你'; return }
  if (goMsg.value.trim().length < 2) { goState.value = isDonation(selected.value) ? '说一句你想要这个物品' : '说一句你能怎么帮'; return }
  going.value = true
  goState.value = ''
  try {
    await api.claim(selected.value.id, { message: goMsg.value.trim(), contact: goPhone.value.trim() })
    goState.value = isDonation(selected.value) ? '已提交赠与申请，等发布者确认' : '已告诉对方，等 TA 确认'
  } catch (e) {
    goState.value = e.message || '发送失败'
  } finally {
    going.value = false
  }
}
</script>

<template>
  <section class="screen active" id="screen-help">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'home')">‹</div>
      <div class="t">爱心求助</div>
      <button class="btn" type="button" @click="$emit('publish', 'help', active)">发布</button>
    </div>

    <div class="scroll">
      <div class="hintline">同学之间互相搭把手：借个东西、帮取快递、闲置送人、找人帮忙。</div>

      <div class="help-cats">
        <button
          v-for="c in cats"
          :key="c.id"
          type="button"
          :class="{ on: active === c.id }"
          @click="active = c.id"
        >
          <span class="hc-ic" v-html="c.art" />
          <div><b>{{ c.title }}</b><span>{{ c.sub }}</span></div>
        </button>
      </div>

      <div class="page-bar">
        <div class="pb-search">
          <svg class="pb-mag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg>
          <input v-model="query" :placeholder="searchPlaceholder">
        </div>
        <button type="button" class="pb-ico primary" title="发布求助" @click="$emit('publish', 'help', active)">＋</button>
        <button type="button" class="pb-ico" title="问一问" @click="$emit('nav', 'ask')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-6a8 8 0 1 1 18-5z"/></svg>
        </button>
      </div>

      <LoadingState v-if="loading" />
      <div v-else-if="!visible.length" class="empty">这个方向暂时没有求助</div>
      <div v-else class="vue-list">
        <article v-for="it in visible" :key="it.id" class="item" @click="openDetail(it)">
          <div class="thumb" :style="it.photoUrl ? 'padding:0;overflow:hidden' : ''" @click.stop="it.photoUrl && (photoSrc = it.photoUrl, photoOpen = true)">
            <img v-if="it.photoUrl" :src="it.photoUrl" alt="" loading="lazy">
            <span v-else>{{ thumb(it) }}</span>
          </div>
          <div class="body">
            <div class="tt"><span class="src-tag">求助</span>{{ it.title }}<span v-if="it.status === 'closed'" class="help-done">已结束</span></div>
            <div class="dd">{{ it.desc }}</div>
            <div v-if="it.ai" class="help-ai-line">🤖 智能审核 {{ aiLabel(it.ai.decision) }} · 风险 {{ it.ai.score ?? '—' }}/100</div>
            <div v-if="chips(it).length" class="chips"><span v-for="c in chips(it)" :key="c" class="chip">{{ c }}</span></div>
            <div class="row">
              <span class="meta">📍 {{ it.place || '未填写地点' }} · {{ fmt(it.createdAt) }}</span>
              <button v-if="it.status === 'approved'" type="button" class="btn" @click.stop="openDetail(it)">{{ isDonation(it) ? '我想要' : '我来帮忙' }}</button>
              <span v-else class="help-state">{{ it.status === 'closed' ? '已结束' : '进行中' }}</span>
            </div>
          </div>
        </article>
      </div>
    </div>

    <div v-if="selected" class="modal-backdrop" @click="selected = null"></div>
    <div v-if="selected" class="sheet vue-sheet show help-detail-modal">
      <button type="button" class="sheet-x" aria-label="关闭" @click="selected = null">✕</button>
      <div class="big-thumb" @click="selected.photoUrl && (photoSrc = selected.photoUrl, photoOpen = true)">
        <img v-if="selected.photoUrl" :src="selected.photoUrl" alt="" style="width:100%;height:100%;object-fit:contain;object-position:center;border-radius:18px;background:#f8f7f4">
        <span v-else>{{ thumb(selected) }}</span>
      </div>
      <div class="sh">{{ selected.title }}</div>
      <div class="sa">{{ selected.desc }}</div>
      <div v-if="selected.ai" class="help-ai-box">
        <b>🤖 智能审核 {{ aiLabel(selected.ai.decision) }} · 风险 {{ selected.ai.score ?? '—' }}/100</b>
        <p>{{ selected.ai.reason || '智能审核已完成内容分析' }}</p>
      </div>
      <div class="sa" style="margin-top:8px">📍 {{ selected.place || '未填写地点' }}</div>
      <div class="sa" style="margin-top:8px">联系方式：{{ (selected.contact && selected.contact.phone) || '对方确认后可见' }}</div>
      <div v-if="selected.status !== 'approved'" class="sa" style="margin-top:10px;color:var(--sub)">
        {{ isDonation(selected) ? (selected.status === 'closed' ? '这次捐赠已经结束。' : '已经有同学申请，等待发布者确认。') : ('这条求助' + (selected.status === 'closed' ? '已经结束' : '已经有人帮忙，正在进行中') + '。') }}
      </div>
      <div v-if="selected.askPrompt" class="sa" style="margin-top:8px;background:#faf9f7;border:1px solid #efebe5;border-radius:9px;padding:8px">
        <b>发布者希望你说明：</b>{{ selected.askPrompt }}
      </div>
      <template v-else>
        <textarea v-model="goMsg" maxlength="120" :placeholder="isDonation(selected) ? '说一句你想要这个物品，例如：我正需要这个台灯，今天可以来取' : '说一句你能怎么帮，例如：我明天上午可以带过去'" style="width:100%;box-sizing:border-box;margin-top:10px;background:#faf9f7;border:1px solid #f1efea;border-radius:11px;padding:10px;font-family:inherit;font-size:11px;min-height:64px"></textarea>
        <input v-model="goPhone" maxlength="20" placeholder="你的手机号（必填，对方确认后可见）" style="width:100%;box-sizing:border-box;margin-top:7px;background:#faf9f7;border:1px solid #f1efea;border-radius:11px;padding:10px;font-family:inherit;font-size:11px">
        <div v-if="goState" class="sa" style="margin-top:6px">{{ goState }}</div>
        <button type="button" class="btn" style="width:100%;margin-top:12px" :disabled="going" @click="submitHelp">{{ going ? '发送中…' : '发送' }}</button>
      </template>

    </div>
    <div v-if="photoOpen" class="help-photo-viewer" @click="photoOpen = false">
      <img :src="photoSrc" alt="查看大图">
      <button type="button" @click.stop="photoOpen = false">✕</button>
    </div>
  </section>
</template>

<style>
.vue-list .item .thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}
.help-cats button.on {
  border-color: #244d3a;
  background: #244d3a;
}
.help-cats button.on b,
.help-cats button.on span {
  color: #fff;
}
.help-cats button.on .hc-ic {
  background: rgba(255,255,255,.16) !important;
  border-color: transparent !important;
  color: #fff !important;
}
</style>


<style>
.help-photo-viewer { position:fixed; inset:0; z-index:800; background:rgba(22,49,37,.88); display:flex; align-items:center; justify-content:center; padding:24px; }
.help-photo-viewer img { max-width:94vw; max-height:88vh; border-radius:12px; }
.help-photo-viewer button { position:absolute; top:18px; right:20px; width:38px; height:38px; border:0; border-radius:50%; background:rgba(255,255,255,.16); color:#fff; font-size:16px; }
</style>


<style scoped>
.help-done { margin-left:5px; font-size:9px; color:#869c92; background:#f3f1ef; border-radius:99px; padding:2px 5px; vertical-align:middle; }
.help-state { font-size:10px; color:#869c92; white-space:nowrap; }
</style>


<style scoped>
.help-ai-line { margin-top:5px; font-size:9px; color:#699983; background:#f9f8f6; border-radius:5px; padding:3px 5px; display:inline-block; }
.help-ai-box { margin-top:9px; padding:8px 9px; border-radius:9px; background:#f9f8f6; border:1px solid #efebe5; }
.help-ai-box b { font-size:10px; color:#244d3a; }
.help-ai-box p { margin:3px 0 0; font-size:10px; line-height:1.6; color:#667970; }
</style>




<style scoped>
.modal-backdrop { position:fixed; inset:0; z-index:150; background:rgba(22,49,37,.62); }
.sheet.help-detail-modal { z-index:160; box-shadow:0 26px 70px rgba(22,50,37,.38) !important; clip-path:none !important; }
</style>






