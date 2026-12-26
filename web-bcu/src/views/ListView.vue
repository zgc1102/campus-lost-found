<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../api'
import CountUp from '../components/CountUp.vue'
import LoadingState from '../components/LoadingState.vue'

const props = defineProps({
  type: { type: String, default: 'lost' }
})
const emit = defineEmits(['nav', 'publish'])

const items = ref([])
const loading = ref(true)
const cachedItems = api.itemsPeek ? api.itemsPeek(false) : null
if (Array.isArray(cachedItems)) {
  items.value = cachedItems
  loading.value = false
}
const loadError = ref('')
const query = ref('')
const selected = ref(null)
const claimMsg = ref('')
const claimPhone = ref('')
const claimState = ref('')
const claiming = ref(false)
const reportState = ref('')
const claimOpen = ref(false)
const claimCheck = ref(null)
const claimChecking = ref(false)
const claimCheckError = ref('')
const recommend = ref([])
const compareTarget = ref(null)
const compareScore = ref(0)
const myItems = ref([])
const myLoading = ref(true)
const ownTarget = ref(null)
const ownScore = ref(0)
const ownReasons = ref([])
const ownOpen = ref(false)
const ownAiSummary = ref('')
const ownAiModel = ref('')
const ownAiImage = ref('')
const ownAiLoading = ref(false)
const ownCached = ref(false)
const ownShowReasons = ref(false)
const compareReturn = ref(null)
const ownPhoto = ref('')
function viewPhoto(url) {
  if (url) ownPhoto.value = url
}
const ownSummary = computed(() => {
  if (!ownTarget.value || !selected.value) return ''
  const r = ownCompare(selected.value, ownTarget.value)
  if (r.total >= 70) return '颜色、类别、描述和地点有多项吻合，值得优先核对，但仍需当面确认。'
  if (r.colorConflict) return '最大差异是颜色对不上，单凭这一点就不像同一件物品，建议不要只凭描述认领。'
  if (!r.samePlace && r.text < 25) return '颜色没有明显冲突，但地点和描述重合都较少，目前只能算弱相关线索。'
  return '有一些词面上的重合，但关键特征还不够一致，建议补充更多细节后再判断。'
})
const ownHasPhoto = computed(() => !!(selected.value?.photoUrl && ownTarget.value?.photoUrl))
const photoOpen = ref(false)
const showClosed = ref(false)
const aiPhotoInput = ref(null)
const aiPhotoState = ref('')

function simpleScore(a, b) {
  const grams = (s) => {
    const x = String(s || '').replace(/\s+/g, '')
    const set = new Set()
    for (let i = 0; i < Math.max(0, x.length - 1); i++) set.add(x.slice(i, i + 2))
    return set
  }
  const ga = grams((a.title || '') + (a.desc || ''))
  const gb = grams((b.title || '') + (b.desc || ''))
  const union = new Set([...ga, ...gb])
  let pct = union.size ? Math.round(([...ga].filter((x) => gb.has(x)).length / union.size) * 100) : 0
  if (a.cat && a.cat === b.cat) pct += 10
  if (a.place && b.place && (String(a.place).includes(String(b.place)) || String(b.place).includes(String(a.place)))) pct += 10
  return Math.min(99, pct)
}
function buildRecommend(it) {
  // 系统推荐只出现在“我发布的”内容里；别人的内容不在这里打扰
  if (!it.isMine) {
    recommend.value = []
    return
  }
  const opposite = it.type === 'lost' ? 'found' : 'lost'
  recommend.value = items.value
    .filter((x) => x.type === opposite && ['approved', 'claimed'].includes(x.status) && x.id !== it.id)
    .map((x) => ({ ...x, matchPct: simpleScore(it, x) }))
    .filter((x) => x.matchPct >= 20)
    .sort((a, b) => b.matchPct - a.matchPct)
    .slice(0, 3)
}
function openRec(target) {
  compareTarget.value = target
  compareScore.value = simpleScore(selected.value, target)
}
function useRec() {
  if (!compareTarget.value) return
  const target = compareTarget.value
  compareTarget.value = null
  openDetail(target)
}

function colorsOf(x) {
  const s = String((x?.title || '') + (x?.desc || ''))
  return ['黑色', '白色', '蓝色', '红色', '紫色', '绿色', '灰色', '银色', '粉色', '黄色'].filter((c) => s.includes(c))
}
function ownCompare(a, b) {
  const text = simpleScore(a, b)
  const ca = colorsOf(a)
  const cb = colorsOf(b)
  const colorConflict = ca.length && cb.length && !ca.some((x) => cb.includes(x))
  const sameCat = a.cat && a.cat === b.cat
  const samePlace = a.place && b.place && (String(a.place).includes(String(b.place)) || String(b.place).includes(String(a.place)))
  let score = text * 0.45
  if (sameCat) score += 20
  if (samePlace) score += 15
  if (colorConflict) score -= 35
  if (ca.length && cb.length && ca.some((x) => cb.includes(x))) score += 12
  const total = Math.max(0, Math.min(99, Math.round(score)))
  const reasons = []
  if (colorConflict) reasons.push(`颜色冲突：${ca.join('/')} vs ${cb.join('/')}`)
  else if (ca.some((x) => cb.includes(x))) reasons.push(`颜色一致：${ca.filter((x) => cb.includes(x)).join('/')}`)
  if (sameCat) reasons.push('类别一致')
  else reasons.push('类别不同')
  if (samePlace) reasons.push('地点接近')
  else reasons.push('地点不同')
  if (text >= 25) reasons.push(`描述有 ${text}% 重合`)
  else reasons.push('描述重合较少')
  return { total, reasons, text, sameCat, samePlace, colorConflict }
}
function compareCacheKey(a, b) {
  return [String(a), String(b)].sort().join('|')
}
function readCompareCache(key) {
  try {
    const all = JSON.parse(localStorage.getItem('bcu:aiCompareCache') || '{}')
    return all[key] || null
  } catch (_) { return null }
}
function writeCompareCache(key, value) {
  try {
    const all = JSON.parse(localStorage.getItem('bcu:aiCompareCache') || '{}')
    all[key] = value
    const keys = Object.keys(all)
    if (keys.length > 300) {
      keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0)).slice(0, keys.length - 300).forEach((k) => delete all[k])
    }
    localStorage.setItem('bcu:aiCompareCache', JSON.stringify(all))
  } catch (_) {}
}
function openOwnCompare(target) {
  if (!selected.value || !target) return
  const r = ownCompare(selected.value, target)
  ownTarget.value = target
  ownScore.value = null
  ownReasons.value = r.reasons
  ownAiSummary.value = ownSummary.value
  ownAiModel.value = '本地规则'
  ownAiImage.value = ''
  ownCached.value = false
  ownShowReasons.value = false
  ownAiLoading.value = true
  ownOpen.value = true
  const key = compareCacheKey(selected.value.id, target.id)
  const cached = readCompareCache(key)
  if (cached) {
    ownScore.value = cached.score
    ownAiSummary.value = cached.summary
    ownAiModel.value = cached.textModel
    ownAiImage.value = cached.imageUsed ? cached.imageModel : ''
    if (Array.isArray(cached.points) && cached.points.length) ownReasons.value = cached.points
    ownCached.value = true
    ownAiLoading.value = false
    return
  }
  api.compareAI(selected.value.id, target.id).then((res) => {
    if (!res || !res.ok) return
    if (Number.isFinite(Number(res.score))) ownScore.value = Number(res.score)
    ownAiSummary.value = res.summary || ownAiSummary.value
    ownCached.value = !!res.cached
    ownAiModel.value = '文本语义比对'
    ownAiImage.value = res.imageUsed ? '图片特征描述' : ''
    if (Array.isArray(res.points) && res.points.length) ownReasons.value = res.points
    writeCompareCache(key, {
      score: ownScore.value, summary: ownAiSummary.value, points: ownReasons.value,
      textModel: ownAiModel.value, imageUsed: !!res.imageUsed, imageModel: ownAiImage.value, at: Date.now()
    })
  }).catch(() => {}).finally(() => { ownAiLoading.value = false })
}
function useOwnTarget() {
  if (!ownTarget.value) return
  const target = ownTarget.value
  compareReturn.value = {
    source: selected.value,
    target,
    score: ownScore.value,
    summary: ownAiSummary.value,
    reasons: [...ownReasons.value],
    model: ownAiModel.value,
    image: ownAiImage.value,
    cached: ownCached.value,
    showReasons: ownShowReasons.value
  }
  ownOpen.value = false
  openDetail(target, true)
}
function closeDetail() {
  if (sessionStorage.getItem('bcu:radarReturn')) {
    sessionStorage.removeItem('bcu:radarReturn')
    const state = sessionStorage.getItem('bcu:radarState')
    if (state) sessionStorage.setItem('bcu:radarRestore', state)
    sessionStorage.removeItem('bcu:radarState')
    selected.value = null
    emit('nav', 'radar')
    return
  }
  if (compareReturn.value) {
    const s = compareReturn.value
    selected.value = s.source
    ownTarget.value = s.target
    ownScore.value = s.score
    ownAiSummary.value = s.summary
    ownReasons.value = s.reasons
    ownAiModel.value = s.model
    ownAiImage.value = s.image
    ownCached.value = s.cached
    ownShowReasons.value = s.showReasons
    ownOpen.value = true
    compareReturn.value = null
    return
  }
  selected.value = null
}
async function loadMine() {
  myLoading.value = true
  try {
    const list = await api.mine()
    if (Array.isArray(list)) myItems.value = list
  } catch (_) { myItems.value = [] } finally { myLoading.value = false }
}
const ownCandidates = computed(() => {
  if (!selected.value) return []
  const want = selected.value.type === 'lost' ? 'found' : 'lost'
  const fromList = items.value.filter((x) => x.type === want && x.isMine && x.id !== selected.value.id)
  if (fromList.length) return fromList
  return myItems.value.filter((x) => x.type === want && x.id !== selected.value.id)
})
function openDetail(it, keepReturn = false) {
  if (!keepReturn) compareReturn.value = null
  selected.value = it
  claimMsg.value = ''
  claimPhone.value = ''
  claimState.value = ''
  claimOpen.value = false
  photoOpen.value = false
  claimCheck.value = null
  claimCheckError.value = ''
  buildRecommend(it)
  loadMine()
}

function openAiPhoto() {
  aiPhotoInput.value?.click()
}

function onAiPhoto(e) {
  const file = e.target.files && e.target.files[0]
  if (!file) return
  aiPhotoState.value = '智能识别照片中…'
  const reader = new FileReader()
  reader.onload = () => {
    const img = new Image()
    img.onload = async () => {
      const max = 720
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      const photo = canvas.toDataURL('image/jpeg', 0.75)
      let info = { photo }
      try {
        const d = await api.vision(photo)
        if (d && d.ok !== false) {
          info = { ...info, category: d.category, color: d.color, brand: d.brand, features: d.features, desc: d.desc }
        }
      } catch (_) {}
      sessionStorage.setItem('bcu:aiPhoto', JSON.stringify(info))
      aiPhotoState.value = ''
      emit('nav', 'publish')
    }
    img.src = reader.result
  }
  reader.readAsDataURL(file)
  e.target.value = ''
}
async function submitClaim() {
  if (!selected.value) return
  if (!claimPhone.value.trim()) {
    claimState.value = '请先留下手机号，方便发布者确认后联系你'
    return
  }
  if (selected.value.type !== 'help' && claimMsg.value.trim().length < 2) {
    claimState.value = '请补充一句物品特征或来源，不能只留手机号'
    return
  }
  claiming.value = true
  claimState.value = ''
  try {
    if (selected.value.myClaim === 'need_more' && selected.value.myClaimId) {
      await api.supplement(selected.value.myClaimId, { message: claimMsg.value.trim(), contact: claimPhone.value.trim() })
      claimState.value = '已补充，等对方再看'
    } else {
      await api.claim(selected.value.id, { message: claimMsg.value.trim(), contact: claimPhone.value.trim() })
      claimState.value = '已发送，等对方确认'
    }
  } catch (e) {
    claimState.value = e.message || '发送失败'
  } finally {
    claiming.value = false
  }
}

async function runClaimCheck() {
  if (!selected.value) return
  if (!claimMsg.value.trim()) {
    claimCheck.value = null
    claimCheckError.value = '没有填写线索，可直接提交，让发布者当面核对'
    return
  }
  claimChecking.value = true
  claimCheckError.value = ''
  claimCheck.value = null
  try {
    const r = await api.claimCheck(selected.value.id, claimMsg.value.trim())
    if (r && r.ok && r.check) claimCheck.value = r.check
    else claimCheckError.value = r?.error || 'AI 核验暂时不可用，可以直接提交'
  } catch (e) {
    claimCheckError.value = e.message || 'AI 核验暂时不可用，可以直接提交'
  } finally {
    claimChecking.value = false
  }
}

function aiVerdict(v) {
  return v === 'match' ? '较高可信度' : v === 'mismatch' ? '低可信度' : '一般可信度'
}

async function reportItem() {
  if (!selected.value || !confirm('确认举报这条信息？')) return
  try {
    await api.report(selected.value.id)
    reportState.value = '已举报，管理员会核实'
  } catch (e) {
    reportState.value = e.message || '举报失败'
  }
}

const copy = computed(() => props.type === 'lost'
  ? {
      title: '失物招领', kicker: '失物招领', hint: '捡到的东西在这里等主人', other: '寻物启事', publish: '发布启事',
      warning: '⚠️ 认领提示：认领物品前，请务必核对物品独有特征，请勿仅凭照片认领，谨防冒领。<br>交接请选择公共场所，不要前往偏僻地点，谨慎公开手机号、微信等私人联系方式。'
    }
  : {
      title: '寻物启事', kicker: '失物招领', hint: '看到的同学可以帮一把', other: '失物招领', publish: '发布启事',
      warning: '⚠️ 防骗提示：主动联系你并提供“验证码 / 转账 / 付费解锁”的，基本都是骗子。<br>真实认领请当面核对物品细节，平台不会收取任何费用。'
    })

const recentAll = computed(() => items.value
  .filter((x) => ['approved', 'claimed', 'closed'].includes(x.status))
  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  .slice(0, 3))

const visible = computed(() => {
  const target = props.type === 'lost' ? 'found' : 'lost'
  const q = query.value.trim().toLowerCase()
  return items.value
    .filter((x) => x.type === target && ['approved', 'claimed', 'closed'].includes(x.status))
    .filter((x) => showClosed.value || x.status !== 'closed')
    .filter((x) => !q || ((x.title || '') + (x.desc || '') + (x.place || '')).toLowerCase().includes(q))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
})

onMounted(load)
watch(() => props.type, () => { query.value = '' })
watch(showClosed, () => load())

async function load() {
  if (!items.value.length) loading.value = true
  loadError.value = ''
  try {
    const list = await api.items(showClosed.value)
    if (Array.isArray(list)) items.value = list
    const focus = sessionStorage.getItem('bcu:focusItem')
    if (focus) {
      sessionStorage.removeItem('bcu:focusItem')
      const hit = items.value.find((x) => x.id === focus)
      if (hit) openDetail(hit)
    }
  } catch (e) {
    loadError.value = e.message || '加载失败，请稍后重试'
  } finally {
    loading.value = false
    window.dispatchEvent(new Event('bcu:home-ready'))
  }
}

function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function label(x) {
  return x.type === 'found' ? '招领' : '寻物'
}
function thumbText(x) {
  return ({
    bag: '🎒', card: '🪪', watch: '⌚', electronics: '🎧', umbrella: '☂️',
    key: '🔑', keys: '🔑', book: '📚', sports: '🏀', cup: '🥤', bottle: '🥤',
    charger: '🔋', repair: '🛠️', life: '🏠', office: '🖨️', outdoor: '⛺',
    cloth: '🧥', other: '📦'
  })[x.cat] || '📦'
}
function chipText(x) {
  if (!x.fields) return []
  return Object.values(x.fields).filter(Boolean).slice(0, 3)
}
function actionLabel(x) {
  if (x.isMine) return '你发布的'
  if (x.status === 'closed') return '已结束'
  if (x.status === 'claimed') return '进行中'
  if (x.status !== 'approved') return '暂不可操作'
  if (x.type === 'lost') return '提供线索'
  if (x.myClaim === 'pending') return '已申请'
  if (x.myClaim === 'accepted' || x.myClaim === 'completed') return '已通过'
  if (x.myClaim === 'need_more') return '补充信息'
  if (x.myClaim === 'rejected') return '重新申请'
  if (x.act) return x.act
  return x.type === 'lost' ? '提供线索' : '认领'
}
function statusChip(x) {
  const map = { claimed: '进行中', closed: '已结束', pending: '审核中', rejected: '未通过', removed: '已下架' }
  return map[x.status] || ''
}
function canClaim(x) {
  return !x.isMine && x.status === 'approved' && !['pending', 'accepted', 'completed'].includes(x.myClaim)
}
// 本页的 view 名与展示的内容类型相反：'lost' 页展示 'found' 内容。
// 去发布页时传的是内容类型，因此在本页内单独维护这份对应关系。
const PUBLISH_KIND_BY_PAGE = { lost: 'found', found: 'lost' }

function publishKindForThisPage() {
  return PUBLISH_KIND_BY_PAGE[props.type] || 'lost'
}

function openOldPublish() {
  emit('publish', publishKindForThisPage())
}
function openOldRadar() {
  emit('nav', 'radar')
}
function openOldHelp() {
  emit('nav', 'help')
}
</script>

<style>
.vue-sheet {
  max-height: 88vh;
  overflow-y: auto;
  z-index: 210;
}
.vue-sheet .big-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 52px;
  color: #2b3c81;
  overflow: hidden;
}
.scroll > .tip-box {
  margin-top: 10px;
  margin-bottom: 14px;
}
.item .sum {
  font-size: 12.5px;
  line-height: 1.55;
}
.item .dd {
  font-size: 12px;
  line-height: 1.6;
}
.item .meta {
  font-size: 10.5px;
}
.item .chips .chip {
  font-size: 10px;
}
</style>

<template>
  <section class="screen active" :id="'screen-' + type">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'home')">‹</div>
      <div class="t">{{ copy.title }}</div>
      <button class="btn" type="button" @click="openOldPublish">{{ copy.publish }}</button>
    </div>

    <div class="lf-tabs">
      <button type="button" :class="{ on: type === 'lost' }" @click="$emit('nav', 'lost')">失物招领</button>
      <button type="button" :class="{ on: type === 'found' }" @click="$emit('nav', 'found')">寻物启事</button>
    </div>

    <div class="scroll">
      <section v-if="recentAll.length" class="lv-recent" aria-label="最近动态">
        <div class="lv-recent-head">
          <button type="button" class="lv-recent-head-btn" @click="$emit('nav', 'recent')">
            <b>最近动态</b>
            <span>最近发布的寻物 / 招领</span>
          </button>
          <button type="button" class="lv-recent-more" @click="$emit('nav', 'recent')">最近48小时 →</button>
        </div>
        <div class="lv-recent-rail">
          <button v-for="it in recentAll" :key="'recent-' + it.id" type="button" class="lv-recent-item" @click="openDetail(it)">
            <span v-if="it.photoUrl" class="lv-recent-photo"><img :src="it.photoUrl" alt="" loading="lazy"></span>
            <span v-else class="lv-recent-icon">{{ it.type === 'lost' ? '🔎' : '📦' }}</span>
            <span class="lv-recent-copy">
              <b>{{ it.title || '未命名物品' }}</b>
              <i>{{ label(it) }} · {{ it.place || '校园内' }}</i>
            </span>
          </button>
        </div>
      </section>

      <div class="tip-box" v-html="copy.warning"></div>

      <button type="button" class="ai-photo-entry" @click="openAiPhoto">
        <span class="ape-ico">📷</span>
        <span class="ape-copy"><b>智能拍照识别</b><i>拍一张，自动识别物品、颜色和特征</i></span>
        <span class="ape-go">→</span>
      </button>
      <input ref="aiPhotoInput" type="file" accept="image/*" capture="environment" style="display:none" @change="onAiPhoto">
      <div v-if="aiPhotoState" class="ai-photo-state">{{ aiPhotoState }}</div>

      <div class="list-meta">
        <b>{{ loading ? '—' : visible.length }}</b> 条{{ type === 'lost' ? '招领' : '寻物' }} · {{ copy.hint }}
        <button type="button" class="closed-toggle" @click="showClosed = !showClosed">{{ showClosed ? '隐藏已结束' : '显示已结束' }}</button>
      </div>

      <button type="button" class="radar-entry" @click="openOldRadar">
        <span class="re-badge">智能</span>
        <span class="re-copy"><b>{{ type === 'lost' ? '寻物雷达' : '招领雷达' }}</b><i>自动比对全站{{ type === 'lost' ? '招领' : '寻物' }}</i></span>
        <span class="re-go">扫描 →</span>
      </button>

      <div class="page-bar">
        <div class="pb-search">
          <svg class="pb-mag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg>
          <input v-model="query" :placeholder="'搜索' + copy.title">
        </div>
        <button type="button" class="pb-ico primary" title="发布" @click="openOldPublish">＋</button>
        <button type="button" class="pb-ico" title="拍照发布" @click="openOldPublish">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h4l1.6-2h6.8L17 7h4v12H3z"/><circle cx="12" cy="13" r="3.4"/></svg>
        </button>
        <button type="button" class="pb-ico" title="问一问" @click="openOldHelp">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-6a8 8 0 1 1 18-5z"/></svg>
        </button>
      </div>

      <LoadingState v-if="loading" />
      <div v-else-if="loadError" class="load-error">
        <b>校园数据没有加载成功</b>
        <span>{{ loadError }}</span>
        <button type="button" @click="load">重试</button>
      </div>
      <div v-else-if="!visible.length" class="empty">暂时没有{{ type === 'lost' ? '招领' : '寻物' }}，换个关键词试试</div>
      <div v-else class="vue-list">
        <article v-for="it in visible" :key="it.id" class="item" @click="openDetail(it)">
          <div class="thumb" :style="it.photoUrl ? 'padding:0;overflow:hidden' : ''" @click.stop="it.photoUrl && (selected = it, photoOpen = true)">
            <img v-if="it.photoUrl" :src="it.photoUrl" alt="" loading="lazy">
            <span v-else>{{ thumbText(it) }}</span>
          </div>
          <div class="body">
            <div class="tt">
              <span class="src-tag">{{ label(it) }}</span>{{ it.title || '未命名物品' }}<span v-if="statusChip(it)" class="st" :class="'st-' + it.status">{{ statusChip(it) }}</span>
            </div>
            <div class="dd">{{ it.desc || '暂无描述' }}</div>
            <div v-if="it.fields && chipText(it)" class="chips">
              <span v-for="c in chipText(it)" :key="c" class="chip">{{ c }}</span>
            </div>
            <div class="row">
              <span class="meta">📍 {{ it.place || '未填写地点' }} · {{ fmt(it.createdAt) }}</span>
              <button class="btn" type="button" :disabled="!canClaim(it)" @click.stop="openDetail(it)">{{ actionLabel(it) }}</button>
            </div>
          </div>
        </article>
      </div>
    </div>

    <div v-if="selected" class="modal-backdrop" @click="closeDetail"></div>
    <div v-if="selected" class="sheet vue-sheet show item-detail-modal">
      <button type="button" class="sheet-x" aria-label="关闭" @click="closeDetail">✕</button>
      <div class="detail-modal-grid">
      <div class="dm-left">
      <div class="big-thumb" :class="{ 'no-photo': !selected.photoUrl }" @click="selected.photoUrl && (photoOpen = true)">
        <img v-if="selected.photoUrl" :src="selected.photoUrl" alt="" style="width:100%;height:100%;object-fit:contain;object-position:center;border-radius:18px;background:#f1f6fb">
        <span v-else>{{ thumbText(selected) }}</span>
      </div>
      </div>
      <div class="dm-right">
      <div class="sh">{{ selected.title || '未命名物品' }}</div>
      <div v-if="selected.typeSuggestion" class="type-suggest">
        AI 认为这条更像「{{ selected.typeSuggestion === 'found' ? '招领' : '寻物' }}」；如类型不对，请发布者修改后再发。
      </div>
      <div v-if="selected.isMine" class="sa" style="margin-top:6px;color:var(--purple)">这是你自己发布的内容，不能认领自己的发布。</div>
      <div class="sa">{{ selected.desc || '暂无描述' }}</div>
      <div v-if="selected.ai" class="pub-ai" :class="'pub-ai-' + (selected.ai.decision || 'review')">
        <b>🤖 智能审核 {{ ({approve:'建议通过', reject:'建议驳回', review:'建议复核'})[selected.ai.decision] || '已分析' }}</b>
        <span>风险 {{ selected.ai.score ?? '—' }}/100</span>
        <p>{{ selected.ai.reason || '智能审核已完成内容分析' }}</p>
      </div>
      <div v-if="recommend.length" class="rec-box">
        <div class="rec-title">系统推荐相似 {{ selected.type === 'lost' ? '招领' : '寻物' }}</div>
        <button v-for="r in recommend" :key="r.id" type="button" class="rec-row" @click.stop="openRec(r)">
          <span class="rec-name">{{ r.title || '未命名' }}</span>
          <span class="rec-meta">{{ r.place || '未填写地点' }} · {{ fmt(r.createdAt) }}</span>
          <b>{{ r.matchPct }}%</b>
        </button>
      </div>
      <div class="own-box">
        <div class="own-title">与我发布的进行 AI 对比</div>
        <LoadingState v-if="myLoading" compact />
        <div v-else-if="ownCandidates.length" class="own-list">
          <button v-for="o in ownCandidates" :key="o.id" type="button" class="own-row" @click.stop="openOwnCompare(o)">
            <span>{{ o.title }}</span><i>{{ o.place || '未填写地点' }} · {{ fmt(o.createdAt) }}</i><b>对比 →</b>
          </button>
        </div>
        <div v-else class="own-empty">你还没有发布过{{ selected.type === 'lost' ? '招领' : '寻物' }}，登录并发布后可以在这里对比。</div>
      </div>
      <div class="sa" style="margin-top:8px">📍 {{ selected.place || '未填写地点' }} · {{ fmt(selected.createdAt) }}</div>
      <div class="sa" style="margin-top:8px">联系方式：{{ (selected.contact && selected.contact.phone) || '认领时由发布者确认' }}</div>
      <template v-if="selected.status === 'approved'">
        <button v-if="!claimOpen" type="button" class="btn" style="width:100%;margin-top:14px" :disabled="!canClaim(selected)" @click="canClaim(selected) && (claimOpen = true)">{{ actionLabel(selected) }}</button>
        <div v-if="claimOpen" class="claimbox">
        <div class="tip-small" style="margin:0 0 8px">补充一句你知道的信息，不能只留手机号。</div>
        <textarea v-model="claimMsg" maxlength="200" :placeholder="selected.type === 'lost' ? '例如：我昨天在图书馆一层捡到，伞柄有白色划痕。' : '例如：我昨天在图书馆一层丢了，伞柄有白色划痕。'" style="width:100%;box-sizing:border-box;background:#f7f8fa;border:1px solid #e8ecf7;border-radius:11px;padding:10px;font-family:inherit;font-size:11px;min-height:70px"></textarea>
        <input v-model="claimPhone" maxlength="30" placeholder="你的手机号（必填，方便对方联系你）" style="width:100%;box-sizing:border-box;margin-top:7px;background:#f7f8fa;border:1px solid #e8ecf7;border-radius:11px;padding:10px;font-family:inherit;font-size:11px">
        <div v-if="claimState" class="sa" style="margin-top:6px">{{ claimState }}</div>
        <button type="button" class="btn" style="width:100%;margin-top:10px" :disabled="claiming" @click="submitClaim">{{ claiming ? '发送中…' : (selected.type === 'lost' ? '发送线索' : '发送认领申请') }}</button>
        <div class="close" @click="claimOpen = false">取消</div>
        </div>
      </template>
      <div v-else class="sa" style="margin-top:12px;color:#646a73">
        {{ selected.status === 'closed' ? '这条信息已经结束，不能再认领。' : '当前状态暂不可认领。' }}
      </div>
      <div v-if="reportState" class="sa" style="margin-top:6px">{{ reportState }}</div>
      <div class="close" @click="reportItem">🚩 举报这条信息</div>
      </div>
      </div>

    </div>
    <div v-if="ownOpen && ownTarget" class="rec-overlay own-overlay" @click.self="ownOpen = false">
      <div class="own-modal">
        <button type="button" class="rec-close" aria-label="关闭对比" @click.stop="ownOpen = false" @mousedown.stop>✕</button>
        <div class="rec-kicker">AI 对比 · 只和我的发布比</div>
        <div class="own-modal-head">
          <div>
            <h2>{{ selected.type === 'lost' ? '与你丢失物品的 AI 信息对比度' : '与你捡到物品的 AI 信息对比度' }}</h2>
            <div class="own-sub">A = 当前查看的物品 · B = 我发布的物品</div>
            <div class="own-ai-summary"><b>AI 参考总结</b><span v-if="ownCached" class="own-cached">已保留上次分析</span><span v-if="ownAiLoading" class="own-loading"><i class="own-spin"></i> AI 正在对比中，请稍后…</span><template v-else>{{ ownAiSummary }}</template></div>
          </div>
          <div v-if="!ownAiLoading && ownScore !== null" class="own-ring" :class="ownScore >= 70 ? 'high' : ownScore >= 40 ? 'mid' : 'low'">
            <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" class="own-track" /><circle cx="60" cy="60" r="44" class="own-fill" :style="{ '--off': (276.5 * (1 - ownScore / 100)).toFixed(1) + 'px' }" /></svg>
            <CountUp :value="ownScore" suffix="%" />
          </div>
          <div v-else class="own-ring own-ring-loading"><i class="own-spin"></i><span>分析中</span></div>
        </div>
        <div class="own-cols">
          <div class="own-card left">
            <div class="own-card-head"><b class="own-ab">A</b><span>当前查看</span><em>发布时间</em></div>
            <div class="own-card-body">
              <button type="button" class="own-photo" aria-label="查看 A 的图片" @click="selected.photoUrl ? viewPhoto(selected.photoUrl) : null">
                <img v-if="selected.photoUrl" :src="selected.photoUrl" alt="A 的物品图片">
                <template v-else><b>暂无</b><span>图片</span></template>
              </button>
              <div class="own-card-copy">
                <b>{{ selected.title }}</b>
                <p>{{ selected.desc }}</p>
                <i>{{ selected.place || '未填写地点' }} · {{ fmt(selected.createdAt) }}</i>
              </div>
            </div>
          </div>
          <div class="own-card right">
            <div class="own-card-head"><b class="own-ab">B</b><span>我的发布</span><em>发布时间</em></div>
            <div class="own-card-body">
              <button type="button" class="own-photo" aria-label="查看 B 的图片" @click="ownTarget.photoUrl ? viewPhoto(ownTarget.photoUrl) : null">
                <img v-if="ownTarget.photoUrl" :src="ownTarget.photoUrl" alt="B 的物品图片">
                <template v-else><b>暂无</b><span>图片</span></template>
              </button>
              <div class="own-card-copy">
                <b>{{ ownTarget.title }}</b>
                <p>{{ ownTarget.desc }}</p>
                <i>{{ ownTarget.place || '未填写地点' }} · {{ fmt(ownTarget.createdAt) }}</i>
              </div>
            </div>
          </div>
        </div>
        <button v-if="ownReasons.length" type="button" class="own-conflict-toggle" @click="ownShowReasons = !ownShowReasons">
          {{ ownReasons.length }} 处特征差异，{{ ownShowReasons ? '收起' : '点开查看' }}
        </button>
        <div v-if="ownShowReasons" class="own-reasons"><span v-for="r in ownReasons" :key="r">{{ r }}</span></div>
        <div class="own-model">
          <b>分析方式</b>
          <span>文字：{{ ownAiModel || '本地规则' }} + 本地颜色/类别/地点规则</span>
          <span v-if="ownAiImage">图片：{{ ownAiImage }}</span>
        </div>
        <div class="rec-note">相似度不是证据；颜色冲突会明显降分，最终请自行认真核对。</div>
        <div class="rec-actions">
          <button type="button" class="btn ghost" @click="useOwnTarget">查看我的这条</button>
        </div>
      </div>
    </div>
    <div v-if="compareTarget" class="rec-overlay" @click.self="compareTarget = null">
      <div class="rec-modal">
        <button type="button" class="rec-close" aria-label="关闭匹配" @click.stop="compareTarget = null" @mousedown.stop>✕</button>
        <div class="rec-kicker">系统匹配报告</div>
        <h2>{{ compareScore }}% 相似</h2>
        <div class="rec-cols">
          <div class="rec-col">
            <span>{{ selected.type === 'lost' ? '你的寻物' : '你的招领' }}</span>
            <b>{{ selected.title }}</b>
            <p>{{ selected.desc }}</p>
            <i>{{ selected.place || '未填写地点' }} · {{ fmt(selected.createdAt) }}</i>
          </div>
          <div class="rec-col">
            <span>{{ compareTarget.type === 'lost' ? '寻物启事' : '招领启事' }}</span>
            <b>{{ compareTarget.title }}</b>
            <p>{{ compareTarget.desc }}</p>
            <i>{{ compareTarget.place || '未填写地点' }}</i>
          </div>
        </div>
        <div class="rec-note">系统根据标题、描述、类别和地点计算，仅供参考，最终请自行认真核对。</div>
        <div class="rec-actions">
          <button type="button" class="btn ghost" @click="useRec">{{ compareTarget.type === 'lost' ? '查看这条寻物' : '查看这条招领' }}</button>
        </div>
      </div>
    </div>
    <div v-if="photoOpen && selected && selected.photoUrl" class="img-viewer" style="display:flex" @click="photoOpen = false">
      <img :src="selected.photoUrl" alt="">
      <div class="img-viewer-close">✕</div>
    </div>
    <div v-if="ownPhoto" class="img-viewer" style="display:flex" @click="ownPhoto = ''">
      <img :src="ownPhoto" alt="对比图片大图">
      <div class="img-viewer-close">✕</div>
    </div>
  </section>
</template>

<style scoped>
.pub-ai { margin-top:9px; border-radius:9px; padding:8px 9px; background:#e8ecf7; border:1px solid #ddeaf7; font-size:10px; line-height:1.6; }
.pub-ai b { color:#2b3c81; margin-right:6px; }
.pub-ai span { color:#646a73; font-size:9px; }
.pub-ai p { margin:3px 0 0; color:#646a73; }
.pub-ai-reject { background:#fdf2f2; border-color:#f3cfcf; }
.similar-box { margin-top:10px; border-top:1px dashed #ddeaf7; padding-top:9px; }
.similar-title { font-size:10px; color:#646a73; margin-bottom:5px; }
.similar-row { display:flex; flex-direction:column; gap:2px; background:#f7f8fa; border-radius:8px; padding:7px 8px; margin-bottom:5px; }
.similar-row b { font-size:10.5px; color:#2b3c81; }
.similar-row span { font-size:9px; color:#646a73; }
</style>


<style scoped>
.similar-pct { margin-left:6px; font-style:normal; color:#2b3c81; background:#e8ecf7; border-radius:99px; padding:2px 5px; }
</style>


<style scoped>
.similar-why { display:flex; flex-wrap:wrap; gap:4px; margin-top:3px; }
.similar-why i { font-style:normal; font-size:8.5px; color:#5a81a8; background:#e8ecf7; border-radius:4px; padding:2px 4px; }
</style>


<style scoped>
.closed-toggle { float:right; border:0; background:transparent; color:#646a73; font-family:inherit; font-size:9.5px; text-decoration:underline; padding:0; }
</style>


<style scoped>
.similar-verdict { font-size:9px; color:#a97a00; margin-top:2px; }
</style>


<style scoped>
.ai-photo-entry { width:100%; display:flex; align-items:center; gap:9px; border:1px solid #d4e5f7; background:linear-gradient(135deg,#f9fafe,#ecf4fc); border-radius:13px; padding:10px 12px; margin-top:9px; font-family:inherit; text-align:left; }
.ape-ico { width:32px; height:32px; flex:0 0 32px; border-radius:10px; background:linear-gradient(145deg,#3b70a6,#2b3c81); display:flex; align-items:center; justify-content:center; font-size:15px; }
.ape-copy { flex:1; display:flex; flex-direction:column; gap:2px; }
.ape-copy b { font-size:12px; color:#2b3c81; }
.ape-copy i { font-style:normal; font-size:9.5px; color:#646a73; }
.ape-go { color:#4b5fa8; font-size:18px; }
.ai-photo-state { margin-top:6px; font-size:10px; color:#4b5fa8; }
</style>






<style scoped>
.ai-check-btn { width:100%; border:1px solid #d6ddf0; background:#e8ecf7; color:#2b3c81; border-radius:9px; padding:8px; font-family:inherit; font-size:11px; margin-bottom:7px; }
.claim-ai { background:#f9fafe; border:1px solid #dfebf7; border-radius:10px; padding:9px; margin-bottom:8px; }
.ca-head { display:flex; justify-content:space-between; align-items:center; font-size:11px; color:#2b3c81; }
.ca-head b { color:#2b3c81; }
.ca-head span { font-size:10px; color:#5a81a8; }
.ca-bar { height:5px; background:#e4eef8; border-radius:99px; overflow:hidden; margin:6px 0; }
.ca-bar i { display:block; height:100%; background:linear-gradient(90deg,#5a6fb5,#2b3c81); border-radius:99px; }
.claim-ai p { margin:4px 0; font-size:10px; line-height:1.6; color:#646a73; }
.ca-points { display:flex; flex-wrap:wrap; gap:4px; }
.ca-points span { font-size:9px; background:#e8ecf7; color:#2b3c81; border-radius:5px; padding:2px 5px; }
</style>



<style scoped>
.match-entry { display:flex;align-items:center;gap:9px;width:100%;border:1px solid #d6ddf0;background:linear-gradient(135deg,#f2f8ff,#eef5ff);border-radius:12px;padding:9px 10px;margin-bottom:8px;font-family:inherit;text-align:left; }
.me-badge { flex:0 0 auto;font-size:9px;color:#fff;background:#2b3c81;border-radius:5px;padding:3px 5px; }
.me-copy { flex:1;min-width:0;display:flex;flex-direction:column;gap:2px; }
.me-copy b { font-size:11px;color:#2b3c81; }
.me-copy i { font-style:normal;font-size:9px;color:#646a73;line-height:1.5; }
</style>



<style scoped>
.item-detail-modal { width:min(820px,94vw) !important; max-width:94vw !important; max-height:88vh; overflow-y:auto; }
.detail-modal-grid { display:grid; grid-template-columns:0.9fr 1.1fr; gap:14px; align-items:start; }
.dm-left .big-thumb { height:100%; min-height:260px; margin:0; }
.dm-right { min-width:0; }
.dm-right .sh { margin-top:0; }
@media (max-width:640px) { .detail-modal-grid { grid-template-columns:1fr; } .dm-left .big-thumb { min-height:180px; height:180px; } }
</style>


<style scoped>
.modal-backdrop { position:fixed; inset:0; z-index:150; background:rgba(5,7,20,.62); }
.sheet.item-detail-modal { z-index:160; width:min(820px,94vw) !important; max-width:94vw !important; }
.dm-right .sh { padding-right:26px; overflow-wrap:anywhere; line-height:1.35; }
</style>


<style scoped>
.sheet.item-detail-modal { box-shadow:0 26px 70px rgba(6,11,32,.38) !important; clip-path:none !important; }
</style>


<style scoped>
.ai-check-help { background:#f2f8fd; border:1px solid #e8ecf7; border-radius:9px; padding:8px 9px; margin-bottom:7px; }
.ai-check-help b { display:block; font-size:10.5px; color:#2b3c81; margin-bottom:2px; }
.ai-check-help span { display:block; font-size:10px; line-height:1.65; color:#6b7c8e; }
.ca-advice { margin-top:6px; font-size:9.5px; line-height:1.6; color:#8e6a00; }
.sheet.item-detail-modal { width:min(960px,94vw) !important; max-width:94vw !important; padding:22px !important; }
.detail-modal-grid { gap:20px; }
.dm-left .big-thumb { min-height:360px; }
.dm-right .sh { font-size:20px; }
.dm-right .sa { font-size:13px; line-height:1.75; }
.dm-right .claimbox { padding:12px; }
.dm-right .claimbox textarea, .dm-right .claimbox input { font-size:13px !important; padding:12px !important; }
@media (max-width:640px) { .sheet.item-detail-modal { width:94vw !important; padding:16px !important; } .dm-left .big-thumb { min-height:200px; } }
</style>




<style scoped>
.ca-disclaimer { margin-top:5px; font-size:9px; line-height:1.55; color:#7b8290; }
</style>



<style scoped>
.rec-box { margin-top:9px; border-top:1px dashed #e8ecf7; padding-top:7px; }
.rec-title { font-size:10px; color:#646a73; margin-bottom:4px; }
.rec-row { width:100%; display:flex; align-items:center; gap:5px; border:0; background:#f9fafe; border-radius:7px; padding:6px 7px; margin-bottom:4px; font-family:inherit; text-align:left; cursor:pointer; }
.rec-name { flex:1; min-width:0; font-size:10px; color:#2b3c81; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.rec-meta { font-size:8px; color:#646a73; white-space:nowrap; }
.rec-row b { font-size:10px; color:#2b3c81; }
.rec-overlay { position:fixed; inset:0; z-index:400; background:rgba(5,7,20,.72); display:flex; align-items:center; justify-content:center; padding:14px; }
.rec-modal { position:relative; width:min(680px,94vw); max-height:88vh; overflow-y:auto; background:#fff; border-radius:18px; padding:16px; }
.rec-close { position:absolute; right:10px; top:10px; border:0; background:#eef4fa; color:#2b3c81; width:26px; height:26px; border-radius:50%; }
.rec-kicker { font-size:9px; color:#7b8290; letter-spacing:.1em; }
.rec-modal h2 { margin:3px 0 10px; font-size:19px; color:#2b3c81; }
.rec-cols { display:grid; grid-template-columns:1fr 1fr; gap:9px; }
.rec-col { border:1px solid #e8ecf7; border-radius:10px; padding:9px; background:#fafcff; }
.rec-col span { font-size:8px; color:#2b3c81; background:#e8ecf7; padding:1px 4px; border-radius:4px; }
.rec-col b { display:block; font-size:12px; color:#2b3c81; margin-top:5px; }
.rec-col p { font-size:9.5px; line-height:1.6; color:#646a73; }
.rec-col i { font-style:normal; font-size:8px; color:#646a73; }
.rec-note { margin-top:8px; font-size:9px; color:#a97a00; }
.rec-actions { display:flex; gap:8px; margin-top:10px; }
.rec-actions .btn { flex:1; }
@media (max-width:600px) { .rec-cols { grid-template-columns:1fr; } }
</style>


<style scoped>
.own-box { margin-top:9px; border-top:1px dashed #e8ecf7; padding-top:7px; }
.own-title { font-size:10px; color:#2b3c81; font-weight:600; margin-bottom:4px; }
.own-list { display:flex; flex-direction:column; gap:4px; }
.own-row { display:flex; gap:5px; align-items:center; border:1px solid #e8ecf7; background:#f9fafe; border-radius:7px; padding:6px 7px; font-family:inherit; text-align:left; cursor:pointer; }
.own-row span { flex:1; min-width:0; font-size:10px; color:#2b3c81; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.own-row i { font-style:normal; font-size:8px; color:#646a73; }
.own-row b { font-size:9px; color:#2b3c81; white-space:nowrap; }
.own-empty { font-size:9px; line-height:1.6; color:#7b8290; }
.own-modal { position:relative; width:min(780px,94vw); max-height:90vh; overflow-y:auto; background:#fff; border-radius:18px; padding:16px; }
.own-modal-head { display:flex; justify-content:space-between; align-items:center; gap:10px; }
.own-modal-head h2 { margin:2px 0; font-size:17px; color:#2b3c81; }
.own-sub { font-size:9px; color:#646a73; }
.own-ring { position:relative; width:72px; height:72px; flex:0 0 72px; }
.own-ring svg { width:72px; height:72px; transform:rotate(-90deg); }
.own-track { fill:none; stroke:#e8f0f8; stroke-width:7; }
.own-fill { fill:none; stroke:#c0392b; stroke-width:7; stroke-linecap:round; stroke-dasharray:276.5; stroke-dashoffset:276.5; animation:ownRing 1.15s ease forwards; }
.own-ring.high .own-fill { stroke:#2f7d46; }
.own-ring.mid .own-fill { stroke:#c58a00; }
@keyframes ownRing { to { stroke-dashoffset: var(--off); } }
.own-ring .count-up { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:26px; font-weight:700; color:#2b3c81; line-height:1; letter-spacing:-1px; font-variant-numeric:tabular-nums; }
.own-cols { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:10px; }
.own-card { border:1px solid #e8ecf7; border-radius:11px; padding:10px; background:#fafcff; animation:ownCard .55s cubic-bezier(.2,.7,.3,1) both; }
.own-card.left { animation: ownLeft .55s cubic-bezier(.2,.7,.3,1) both; }
.own-card.right { animation: ownRight .55s cubic-bezier(.2,.7,.3,1) both; }
@keyframes ownLeft { from { opacity:0; transform:translateX(18px); } to { opacity:1; transform:none; } }
@keyframes ownRight { from { opacity:0; transform:translateX(-18px); } to { opacity:1; transform:none; } }
.own-card-head { display:flex; align-items:center; gap:6px; min-height:30px; }
.own-card-head span { font-size:11px; color:#2b4e72; background:none; padding:0; font-weight:600; }
.own-card-head em { margin-left:auto; font-style:normal; font-size:8px; color:#8ca1b6; }
.own-card-body { display:flex; align-items:flex-start; gap:9px; margin-top:7px; }
.own-photo { flex:0 0 78px; width:78px; height:78px; padding:0; overflow:hidden; border:1px solid #dce7f2; border-radius:9px; background:#f1f6fb; color:#899eb3; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:1px; font-family:inherit; cursor:pointer; }
.own-photo img { width:100%; height:100%; object-fit:contain; object-position:center; background:#f1f6fb; display:block; }
.own-photo b { font-size:11px; font-weight:500; color:#899eb3; }
.own-photo span { font-size:8px; color:#a4b4c5; }
.own-card-copy { min-width:0; flex:1; }
.own-card-copy b { display:block; margin:1px 0 0; font-size:12px; line-height:1.45; color:#2b3c81; }
.own-card-copy p { margin:2px 0 3px; font-size:9px; line-height:1.55; color:#646a73; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
.own-card-copy i { font-style:normal; font-size:8px; color:#646a73; }
.own-reasons { display:flex; flex-wrap:wrap; gap:4px; margin-top:8px; }
.own-reasons span { font-size:8.5px; color:#2b3c81; background:#e8ecf7; border-radius:4px; padding:2px 5px; }
@media (max-width:600px) { .own-cols { grid-template-columns:1fr; } .own-modal-head h2 { font-size:15px; } }
</style>


<style scoped>
.own-ai-summary { margin-top:6px; font-size:10px; line-height:1.6; color:#646a73; background:#f9fafe; border-radius:6px; padding:6px 7px; }
.own-ai-summary b { color:#2b3c81; margin-right:4px; }
.own-model { margin-top:7px; padding-top:6px; border-top:1px dashed #e8ecf7; display:flex; flex-direction:column; gap:2px; }
.own-model b { font-size:9px; color:#2b3c81; }
.own-model span { font-size:8.5px; line-height:1.55; color:#646a73; }
.own-ring { width:112px; height:112px; flex:0 0 112px; }
.own-ring svg { width:112px; height:112px; }
.own-ring .count-up { font-size:22px; }
.own-modal-head h2 { font-size:18px; line-height:1.35; }
</style>



<style scoped>
.own-loading { color:#a97a00; font-weight:400; }
.own-spin { display:inline-block; width:10px; height:10px; border:2px solid #e8d8b0; border-top-color:#a97a00; border-radius:50%; animation:spin .8s linear infinite; vertical-align:-1px; margin-right:4px; }
@keyframes spin { to { transform:rotate(360deg); } }
</style>


<style scoped>
.own-cached { margin-left:5px; font-size:8px; color:#2f7d46; background:#eaf7ee; border-radius:4px; padding:1px 4px; }
</style>


<style scoped>
.own-conflict-toggle { margin-top:7px; border:1px solid #e8ecf7; background:#f9fafe; color:#2b3c81; border-radius:6px; padding:5px 7px; font-family:inherit; font-size:9px; }
</style>




<style scoped>
.rec-close { width:48px !important; height:48px !important; right:6px !important; top:6px !important; z-index:30 !important; cursor:pointer; }
.own-ab { display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; flex:0 0 28px; border-radius:50%; background:#2b3c81; color:#fff; font-size:13px; font-weight:700; margin:0; }
.own-card.right .own-ab { background:#a66b21; }
.own-card .own-ab { vertical-align:1px; }
</style>

<style scoped>
.own-ring-loading { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:5px; border:1px solid #e8ecf7; border-radius:50%; background:#f9fafe; color:#646a73; font-size:9px; }
</style>



<style scoped>
.big-thumb.no-photo { min-height:120px !important; height:120px !important; font-size:34px; }
@media (max-width:640px) { .big-thumb.no-photo { min-height:110px !important; height:110px !important; } }
</style>

<style scoped>
.type-suggest { margin-top:6px; padding:7px 8px; border-radius:7px; background:#fff8e8; border:1px solid #f0d6a8; color:#8a5a16; font-size:10px; line-height:1.6; }
</style>





<style scoped>
.load-error { margin:14px 0; padding:14px; border:1px solid #f0cfc8; border-radius:10px; background:#fff7f5; display:flex; flex-direction:column; gap:5px; align-items:flex-start; }
.load-error b { color:#a33b2e; font-size:12px; }
.load-error span { color:#9a6b62; font-size:10px; line-height:1.6; }
.load-error button { margin-top:4px; border:0; border-radius:7px; background:#2b3c81; color:#fff; padding:7px 12px; font-family:inherit; font-size:10px; }
</style>

<style scoped>
.lv-recent { margin-bottom: 10px; padding: 9px 10px 8px; border: 1px solid #e5eef6; border-radius: 12px; background: #fff; }
.lv-recent-head { display: flex; align-items: center; justify-content: space-between; gap: 7px; margin-bottom: 7px; }
.lv-recent-head-btn { display: flex; align-items: baseline; gap: 7px; min-width: 0; padding: 0; border: 0; background: transparent; text-align: left; cursor: pointer; font-family: inherit; }
.lv-recent-head b { color: #2b3c81; font-size: 11px; }
.lv-recent-head span { color: #94a0ad; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.lv-recent-more { flex: 0 0 auto; border: 0; background: transparent; padding: 0; color: #4c7aa8; font-family: inherit; font-size: 8px; cursor: pointer; }
.lv-recent-rail { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: none; }
.lv-recent-rail::-webkit-scrollbar { display: none; }
.lv-recent-item { flex: 0 0 auto; min-width: 156px; display: flex; align-items: center; gap: 7px; padding: 6px 7px; border: 1px solid #e8eff6; border-radius: 10px; background: #f9fafe; text-align: left; cursor: pointer; font-family: inherit; }
.lv-recent-item:hover { border-color: #c8daec; }
.lv-recent-photo { width: 40px; height: 40px; flex: 0 0 40px; overflow: hidden; border-radius: 12px; background: #e8f1fa; display: block; }
.lv-recent-photo img { width: 100%; height: 100%; object-fit: contain; object-position: center; display: block; background: #f1f6fb; }
.lv-recent-icon { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; border-radius: 12px; background: #e8f1fa; font-size: 17px; }
.lv-recent-copy { min-width: 0; display: block; }
.lv-recent-copy b { display: block; color: #283c50; font-size: 9.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lv-recent-copy i { display: block; margin-top: 3px; color: #929eab; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 7.5px; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>

