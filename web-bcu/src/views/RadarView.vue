<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { takeReturn } from '../utils/navigation'

const emit = defineEmits(['nav'])
const title = ref('')
const place = ref('')
const cat = ref('other')
const route = ref('')
const carry = ref('')
const lastSeen = ref('')
const loading = ref(false)
const error = ref('')
const matches = ref([])
const hotspots = ref([])
const radarSummary = ref('')
const detective = ref(null)
const scanned = ref(0)
const steps = ref([])
const detectiveSteps = ref([])
const selectedMatch = ref(null)
const fromPublished = ref(false)
const visibleActions = computed(() => (detective.value?.actions || []).filter((a) => a && String(a.title || '').trim()))
const detectiveLoading = ref(false)
const detectiveStage = ref(0)
const detectiveElapsed = ref(0)
let detectiveTimer = null
const detectiveStageText = computed(() => ([
  '正在整理你给出的线索…',
  '正在匹配站内相似招领…',
  '正在统计高频区域…',
  '正在整理路线线索…'
][detectiveStage.value] || '正在推理…'))
function radarSnapshot() {
  return {
    title: title.value, place: place.value, cat: cat.value,
    route: route.value, carry: carry.value, lastSeen: lastSeen.value,
    matches: matches.value, hotspots: hotspots.value, radarSummary: radarSummary.value,
    detective: detective.value, detectiveSteps: detectiveSteps.value,
    scanned: scanned.value, steps: steps.value
  }
}
function restoreRadar(s) {
  if (!s) return
  title.value = s.title || ''
  place.value = s.place || ''
  cat.value = s.cat || 'other'
  route.value = s.route || ''
  carry.value = s.carry || ''
  lastSeen.value = s.lastSeen || ''
  matches.value = s.matches || []
  hotspots.value = s.hotspots || []
  radarSummary.value = s.radarSummary || ''
  detective.value = s.detective || null
  detectiveSteps.value = s.detectiveSteps || []
  scanned.value = s.scanned || 0
  steps.value = s.steps || []
}

async function scan() {
  error.value = ''
  if (title.value.trim().length < 2) { error.value = '先写一下丢了什么'; return }
  loading.value = true
  detective.value = null
  try {
    const data = await api.radar({ title: title.value.trim(), place: place.value.trim(), cat: cat.value, type: 'lost' })
    matches.value = data.matches || []
    hotspots.value = data.hotspots || []
    radarSummary.value = data.summary || ''
    scanned.value = data.scanned || 0
    steps.value = data.steps || []
  } catch (e) {
    error.value = e.message || '扫描失败'
  } finally {
    loading.value = false
  }
}

async function runDetective() {
  error.value = ''
  loading.value = true
  detectiveLoading.value = true
  detectiveStage.value = 0
  detectiveElapsed.value = 0
  clearInterval(detectiveTimer)
  detectiveTimer = setInterval(() => {
    detectiveElapsed.value += 1
    if (detectiveElapsed.value >= 4) detectiveStage.value = 1
    if (detectiveElapsed.value >= 10) detectiveStage.value = 2
    if (detectiveElapsed.value >= 18) detectiveStage.value = 3
  }, 1000)
  try {
    const data = await api.detective({
      title: title.value.trim(),
      place: place.value.trim(),
      cat: cat.value,
      type: 'lost',
      route: route.value.trim(),
      carry: carry.value,
      lastSeen: lastSeen.value.trim()
    })
    detective.value = data
    detectiveSteps.value = data.steps || []
    setTimeout(() => document.querySelector('.dt-summary')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120)
  } catch (e) {
    error.value = e.message || '推理失败'
  } finally {
    clearInterval(detectiveTimer)
    detectiveLoading.value = false
    loading.value = false
  }
}

function scrollToScan() {
  document.querySelector('.rd-match')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
function askCampus() {  emit('nav', 'ask')
}
function toolLabel(t) {
  return ({ scan_items: '扫描公开信息', match: '匹配线索', hotspot: '统计高频区域', read_item: '读取丢失地点', plan: '生成行动建议' })[t] || '智能处理'
}
function openMatch(m) {
  selectedMatch.value = m
}
function openFullMatch() {
  if (!selectedMatch.value) return
  try {
    sessionStorage.setItem('bcu:radarState', JSON.stringify(radarSnapshot()))
    sessionStorage.setItem('bcu:radarReturn', '1')
  } catch (_) {}
  sessionStorage.setItem('bcu:focusItem', selectedMatch.value.item.id)
  emit('nav', selectedMatch.value.item.type === 'lost' ? 'found' : 'lost')
}

onMounted(async () => {
  let restore = null
  try { restore = JSON.parse(sessionStorage.getItem('bcu:radarRestore') || 'null') } catch (_) {}
  if (restore) {
    sessionStorage.removeItem('bcu:radarRestore')
    restoreRadar(restore)
    return
  }
  let seed = null
  try { seed = JSON.parse(sessionStorage.getItem('bcu:radarSeed') || 'null') } catch (_) {}
  if (!seed) return
  sessionStorage.removeItem('bcu:radarSeed')
  fromPublished.value = !!seed.published
  title.value = seed.title || ''
  place.value = seed.place || ''
  cat.value = seed.cat || 'other'
  lastSeen.value = seed.lastSeen || ''
  if (!title.value.trim()) return
  await scan()
  await runDetective()
})

function organizePublish() {
  const name = title.value.trim() || '丢失的物品'
  const where = place.value.trim()
  const seen = lastSeen.value.trim()
  const routeText = route.value.trim()
  let desc = name
  if (where) desc += '，在' + where + '附近丢失'
  if (seen) desc += '，最后见到：' + seen
  if (routeText) desc += '。当天路线：' + routeText
  desc += '。如果你捡到或看到，请提供线索，谢谢。'
  try {
    sessionStorage.setItem('bcu:radarPrevious', JSON.stringify(radarSnapshot()))
    sessionStorage.setItem('bcu:publishSeed', JSON.stringify({
      title: name + (where && !name.includes(where) ? '（' + where + '）' : ''),
      desc: desc.slice(0, 300),
      place: where,
      lastSeen: seen
    }))
  } catch (_) {}
  emit('nav', 'publish')
}

function back() {
  const target = takeReturn('home')
  emit('nav', target === 'tag-scan' ? 'home' : target)
}
</script>

<template>
  <section class="screen active" id="screen-radar">
    <div class="topbar">
      <div class="back" @click="back">‹</div>
      <div class="t">智能寻物雷达</div>
    </div>

    <div class="scroll">
      <div class="radar-query">
        <input v-model="title" maxlength="40" placeholder="丢了什么？例如：黑色机械键盘">
        <div class="rq-row">
          <input v-model="place" maxlength="30" placeholder="在哪丢的（选填）">
          <select v-model="cat">
            <option value="other">自动判断</option>
            <option value="card">校园卡</option>
            <option value="keys">钥匙</option>
            <option value="electronics">手机/电脑</option>
            <option value="umbrella">雨伞</option>
            <option value="bottle">水杯</option>
          </select>
          <button type="button" :disabled="loading" @click="scan">{{ loading ? '扫描中…' : '扫描' }}</button>
        </div>
        <div class="rq-tip">不用先发布，也可以直接查任意物品</div>
      </div>

      <div v-if="error" class="warn-box" style="margin-bottom:10px">{{ error }}</div>
      <div v-if="loading" class="ag-loading">雷达扫描中…</div>
      <div v-else-if="!matches.length && !scanned" class="ag-loading">填好线索，点「扫描」开始</div>

      <div v-if="steps.length" class="agent-trace">
        <div class="at-head">
          <b>智能执行过程</b>
          <span class="at-badge">智能体</span><span class="at-badge">知识库</span><span class="at-badge">多模态</span>
        </div>
        <div class="at-sub">本次扫描的可解释执行链路</div>
        <div v-for="(s, i) in steps" :key="i" class="at-step">
          <span class="at-index">{{ i + 1 }}</span>
          <span class="at-tool">{{ toolLabel(s.tool) }}</span>
          <span class="at-finding">{{ s.finding }}</span>
        </div>
      </div>

      <template v-if="matches.length">
        <div v-if="radarSummary" class="rd-summary">{{ radarSummary }}</div>
        <article v-for="(m, i) in matches" :key="m.item.id" class="rd-match" :style="{ animationDelay: (i * 0.12) + 's' }" @click="openMatch(m)">
          <div class="rd-score">{{ m.score }}%</div>
          <div class="rd-main">
            <div class="rd-title">{{ m.item.title }}</div>
            <div class="rd-meta">{{ m.item.place || '未填写地点' }}<span class="rd-conf">{{ m.confidence }}置信</span></div>
            <div class="rd-reasons"><span v-for="r in m.reasons" :key="r">{{ r }}</span></div>
            <div class="rd-tech"><span>多模态特征</span><span>智能体检索</span><span>语义重排</span></div>
          </div>
        </article>
      </template>
      <div v-else-if="scanned && !loading" class="rd-summary" style="padding:18px 0;text-align:center">暂时没有高置信度匹配，可以继续用下面的寻物侦探推理。</div>

      <div v-if="matches.length || scanned" class="detective-form">
        <div class="rf-kicker">寻物侦探</div>
        <div class="rf-title">让侦探推理下一步去哪找</div>
        <label>今天走过 <i>可以直接叙述，智能助手帮你整理</i></label>
        <textarea v-model="route" maxlength="160" placeholder="例如：今天 9 点从图书馆出来，去学生食堂吃饭，再回7号学生公寓，最后去快递驿站"></textarea>
        <div class="carry-row">
          <span>平时放在</span>
          <button v-for="c in ['口袋','背包','手持','其他']" :key="c" type="button" :class="{ on: carry === c }" @click="carry = c">{{ c }}</button>
        </div>
        <label>最后一次见到它 <i>时间 / 地点</i></label>
        <input v-model="lastSeen" maxlength="60" placeholder="例如：今天 15:00 在图书馆三楼还用过">
        <button type="button" class="rf-run" :disabled="detectiveLoading" @click="runDetective">{{ detectiveLoading ? '推理中…' : '开始推理' }}</button>
        <div v-if="detectiveLoading" class="dt-wait">
          <div class="dt-wait-top"><b>{{ detectiveStageText }}</b><span>已用 {{ detectiveElapsed }} 秒</span></div>
          <div class="dt-wait-bar"><i :style="{ width: Math.min(92, 10 + detectiveElapsed * 3) + '%' }"></i></div>
          <div class="dt-wait-bottom">通常需要 15–30 秒，不要刷新页面<button type="button" @click="scrollToScan">先看扫描结果</button></div>
        </div>
      </div>

      <template v-if="detective">
        <div class="dt-summary" style="margin-top:12px">{{ detective.summary }}</div>
        <div class="dt-tech"><span>智能体路线推理</span><span>校园地点知识库</span><span>工具调用</span></div>
        <div v-for="(s, i) in detectiveSteps" :key="'ds'+i" class="dt-step"><b>{{ toolLabel(s.tool) }}</b><span>{{ s.finding }}</span></div>
        <div class="dt-title">建议按这个顺序找（{{ visibleActions.length }} 条）</div>
        <div v-for="(a, i) in visibleActions" :key="i" class="dt-action" :style="{ animationDelay: (i * 0.12) + 's' }">
          <span class="dt-num">{{ i + 1 }}</span>
          <span class="dt-act-main"><b>{{ a.title }}</b><span>{{ a.detail }}</span></span>
        </div>
        <template v-if="detective.hotspots && detective.hotspots.length">
          <div class="dt-title">高频区域 · 近7天与累计</div>
          <div class="rd-hot">
            <div v-for="h in detective.hotspots" :key="h.place" class="rd-hot-row">
              <span class="rd-hot-name">{{ h.place }}</span>
              <span class="rd-bar"><i :style="{ width: Math.max(6, h.share || 0) + '%' }" /></span>
              <span class="rd-hot-n"><b>近7天 {{ h.recent7 || 0 }}</b><i>累计 {{ h.count || 0 }}</i></span>
            </div>
          </div>
        </template>
        <template v-if="detective.timeline && detective.timeline.length">
          <div class="dt-title">时间线</div>
          <div v-for="(t, i) in (detective.timeline || [])" :key="i" class="dt-time"><b>{{ t.time }}</b><span>{{ t.label }}</span></div>
        </template>
        <div class="dt-note">{{ detective.disclaimer }}</div>
        <div v-if="!fromPublished" class="dt-publish">
          <b>要不要帮你整理成寻物启事？</b>
          <span>已经根据上面的描述整理好标题、地点和时间，你确认后再发布。</span>
          <button type="button" class="dt-ask" style="margin-top:8px" @click="organizePublish">帮我整理并发布寻物启事</button>
        </div>
        <div v-else class="dt-note">这条寻物已经发布，可以直接回列表查看，也可以把侦探建议发给同学。</div>
        <button type="button" class="dt-ask" @click="askCampus">还拿不准？问校园 AI</button>
      </template>
    </div>
      <div v-if="selectedMatch" class="sheet vue-sheet show radar-detail">
        <button type="button" class="sheet-x" @click="selectedMatch = null">收起</button>
        <div class="rd-detail-score">{{ selectedMatch.score }}%</div>
        <h2>{{ selectedMatch.item.title }}</h2>
        <div class="rd-detail-meta">{{ selectedMatch.item.place || '未填写地点' }} · {{ selectedMatch.confidence }}置信</div>
        <p>{{ selectedMatch.item.desc }}</p>
        <div v-if="selectedMatch.reasons?.length" class="rd-tech" style="margin-top:8px">
          <span v-for="r in selectedMatch.reasons" :key="r">{{ r }}</span>
        </div>
        <div class="rd-detail-actions">
          <button type="button" class="btn" @click="openFullMatch">打开完整详情</button>
          <button type="button" class="btn ghost" @click="selectedMatch = null">继续看匹配</button>
        </div>
      </div>
  </section>
</template>

<style scoped>
.radar-form,
.detective-form {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 14px;
  margin-bottom: 12px;
}
.rf-kicker { font-size: 7.5px; letter-spacing: .18em; color: #7b8290; }
.rf-title { font-size: 16px; font-weight: 600; color: var(--ink); margin: 4px 0 10px; }
.radar-form label,
.detective-form label { display: block; font-size: 10.5px; font-weight: 600; color: #646a73; margin: 9px 0 5px; }
.radar-form label b { color: var(--accent); font-weight: 400; }
.radar-form label i,
.detective-form label i { font-style: normal; font-weight: 400; font-size: 8.5px; color: #7b8290; margin-left: 3px; }
.radar-form input,
.radar-form select,
.detective-form input,
.detective-form textarea {
  width: 100%;
  box-sizing: border-box;
  background: #f7f8fa;
  border: 1px solid #eaf3fb;
  border-radius: 10px;
  padding: 9px 10px;
  font-family: inherit;
  font-size: 11px;
  color: var(--ink);
  outline: none;
}
.detective-form textarea { min-height: 62px; resize: vertical; }
.rf-run {
  width: 100%;
  margin-top: 12px;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, #2f80ed, #4d93f0);
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  padding: 12px;
}
.carry-row { display: flex; align-items: center; gap: 5px; margin: 8px 0; font-size: 9.5px; color: var(--sub); }
.carry-row button { border: 1px solid var(--line); border-radius: 99px; background: #f7f8fa; color: var(--sub); font-family: inherit; font-size: 9px; padding: 5px 9px; }
.carry-row button.on { background: #2f80ed; color: #fff; border-color: #2f80ed; }
.rd-section-title { font-size: 11px; font-weight: 600; color: var(--ink); margin: 14px 2px 8px; }
.radar-match { display: flex; gap: 10px; background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 11px; margin-bottom: 8px; animation: rise .45s ease both; }
.rm-score { flex: 0 0 46px; width: 46px; height: 46px; border-radius: 50%; background: linear-gradient(145deg,#e7f3ff,#d0e3f6); color: #2f80ed; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; }
.rm-main { flex: 1; min-width: 0; }
.rm-title { font-size: 12.5px; font-weight: 600; }
.rm-meta { font-size: 9px; color: var(--sub); margin-top: 2px; }
.rm-reasons { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px; }
.rm-reasons span { font-size: 8px; padding: 2px 6px; border-radius: 99px; background: #eaf3fb; color: #3a75b0; }
.radar-hot { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; }
.rh-row { display: flex; align-items: center; gap: 8px; margin: 7px 0; font-size: 9.5px; color: var(--sub); }
.rh-name { flex: 0 0 62px; color: var(--ink); }
.rh-bar { flex: 1; height: 5px; border-radius: 99px; background: #e9f0f8; overflow: hidden; }
.rh-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg,#66a9f5,#a7cbf0); }
.rh-n { flex: 0 0 34px; text-align: right; color: #3a75b0; }
.radar-action { display: flex; gap: 9px; background: #fff; border: 1px solid var(--line); border-radius: 13px; padding: 10px; margin-bottom: 7px; animation: rise .45s ease both; }
.ra-num { flex: 0 0 22px; height: 22px; border-radius: 50%; background: #e7f3ff; color: #2f80ed; font-size: 9px; font-weight: 600; display: flex; align-items: center; justify-content: center; }
.radar-action b { display: block; font-size: 11.5px; color: var(--ink); }
.radar-action i { display: block; font-style: normal; font-size: 9px; line-height: 1.5; color: var(--sub); margin-top: 2px; }
.detective-form { margin-top: 14px; }
</style>

<style scoped>
.agent-trace { background:#fff; border:1px solid var(--line); border-radius:14px; padding:11px 12px; margin:10px 0 12px; }
.at-head { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.at-head b { font-size:12px; color:var(--primary); margin-right:3px; }
.at-badge { font-size:9px; line-height:1; padding:4px 6px; border-radius:99px; color:#3f6fa0; background:#eaf3fb; }
.at-sub { font-size:10px; color:var(--sub); margin:4px 0 8px; }
.at-step { display:flex; align-items:flex-start; gap:6px; font-size:10.5px; line-height:1.55; padding:5px 0; border-top:1px dashed #e8f0f7; }
.at-index { flex:0 0 16px; height:16px; border-radius:50%; background:#eaf3fb; color:#3f6fa0; display:flex; align-items:center; justify-content:center; font-size:9px; }
.at-tool { flex:0 0 auto; color:#1f6fd8; font-weight:600; }
.at-finding { color:#646a73; }
.rd-tech { display:flex; gap:4px; flex-wrap:wrap; margin-top:5px; }
.rd-tech span { font-size:8.5px; color:#5a81a8; background:#eaf3fb; border-radius:4px; padding:2px 4px; }
</style>


<style scoped>
.dt-tech { display:flex; gap:4px; flex-wrap:wrap; margin:0 0 8px; }
.dt-tech span { font-size:8.5px; color:#5a81a8; background:#eaf3fb; border-radius:4px; padding:3px 5px; }
.dt-step { font-size:10px; line-height:1.55; color:#646a73; border-top:1px dashed #e8f0f7; padding:5px 0; }
.dt-step b { color:#1f6fd8; margin-right:5px; }
</style>


<style scoped>
.radar-detail h2 { margin:8px 0 4px; font-size:18px; }
.rd-detail-score { display:inline-block; font-size:12px; color:#fff; background:linear-gradient(135deg,#2f80ed,#4d93f0); border-radius:99px; padding:4px 8px; }
.rd-detail-meta { font-size:10px; color:#646a73; }
.radar-detail p { font-size:12px; line-height:1.8; color:#646a73; }
.rd-detail-actions { display:flex; gap:8px; margin-top:14px; }
.rd-detail-actions .btn { flex:1; }
</style>



<style scoped>
.dt-publish { margin-top:10px; padding:11px 12px; background:#f7fbff; border:1px solid #d9e6f4; border-radius:10px; display:flex; flex-direction:column; gap:4px; }
.dt-publish b { font-size:12px; color:#2b4e72; }
.dt-publish span { font-size:9.5px; line-height:1.6; color:#7a8c9e; }
</style>



<style scoped>
.rd-hot-n { min-width:92px; text-align:right; display:flex; flex-direction:column; gap:1px; font-size:9px; line-height:1.35; }
.rd-hot-n b { color:#2f80ed; font-weight:600; }
.rd-hot-n i { color:#646a73; font-style:normal; }
</style>

<style scoped>
.dt-wait { margin-top:8px; padding:9px 10px; border:1px solid #d9e6f4; border-radius:9px; background:#f8fbff; }
.dt-wait-top { display:flex; justify-content:space-between; gap:8px; font-size:10px; color:#2f80ed; }
.dt-wait-top span { color:#8b9cad; white-space:nowrap; }
.dt-wait-bar { height:4px; background:#e7eff7; border-radius:99px; margin:7px 0 6px; overflow:hidden; }
.dt-wait-bar i { display:block; height:100%; background:#66a9f5; border-radius:99px; transition:width .4s; }
.dt-wait-bottom { display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:8.5px; color:#8b9cad; }
.dt-wait-bottom button { border:0; background:transparent; color:#2f80ed; font-family:inherit; font-size:9px; padding:2px 0; }
</style>
