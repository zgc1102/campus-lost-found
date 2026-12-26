<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { adminApi as api } from './adminApi'
import AdminLoading from './AdminLoading.vue'

const TOKEN_KEY = 'sg:admin:token'
const token = ref(sessionStorage.getItem(TOKEN_KEY) || '')
// 旧版本曾经把 token 存在 localStorage，迁移时清掉，避免无密码直接进后台
localStorage.removeItem(TOKEN_KEY)
const password = ref('')
const loading = ref(false)
const tabLoading = ref(false)
const tabLoaded = ref({})
const error = ref('')
const reportMsg = ref('')
const unmuteBusy = ref('')
const tab = ref('all')
const search = ref('')
const page = ref(1)
const pageSize = 20

const stats = ref(null)
const statsAt = ref('')
const items = ref([])
const accounts = ref([])
const announcements = ref([])
const specials = ref([])
const config = ref(null)
const deployLog = ref([])
const reports = ref([])
const chatAlerts = ref([])
const riskProfiles = ref([])
const appeals = ref([])
const enforcements = ref([])
const deploying = ref(false)
const deployCountdown = ref(0)
const deployMsg = ref('')
let deployTimer = null

const annTitle = ref('')
const annBody = ref('')
const apiKey = ref('')
const actionTarget = ref(null)
const actionStatus = ref('')
const actionReason = ref('')
const specialInput = ref('')
const editingAnnId = ref('')
const aiTestMsg = ref('')
const aiTesting = ref(false)
const aiBusy = ref('')
const viewingImage = ref('')
const photoLoaded = ref({})
const photoFailed = ref({})
const loadingPhrases = [
  '正在把校园里的线索找出来…',
  '正在翻一翻拾光里的小抽屉…',
  '正在核对失物信息…',
  '马上就好，先别走开…'
]
const loadingPhrase = ref(loadingPhrases[0])
let loadingTimer = null

const tabs = [
  ['pending', '待审核'],
  ['approved', '已上架'],
  ['rejected', '已驳回'],
  ['all', '全部'],
  ['overview', '概览'],
  ['users', '注册用户'],
  ['phone', '号码白名单'],
  ['announce', '公告'],
  ['ai', '智能配置'],
  ['reports', '举报记录'],
  ['deploy', '部署日志']
]

const sideOpen = ref(false)
const navGroups = [
  { title: '工作台', ids: ['pending', 'all', 'overview'] },
  { title: '内容', ids: ['approved', 'rejected'] },
  { title: '用户', ids: ['users', 'phone'] },
  { title: '系统', ids: ['reports', 'announce', 'ai', 'deploy'] }
]
const tabLabel = (id) => {
  const row = tabs.find(([tid]) => tid === id)
  return row ? row[1] : '管理后台'
}
const currentTabLabel = computed(() => tabLabel(tab.value))
const ADMIN_ICONS = {
  overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
  pending: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h5"/></svg>',
  all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
  approved: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.6 2.6L16 9"/></svg>',
  rejected: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3"/><path d="M5 20c.8-4 3.2-6 7-6s6.2 2 7 6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M10 18h4"/></svg>',
  announce: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>',
  ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>',
  reports: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 5 7 9 7 9s7-4 7-9V6l-7-3Z"/><path d="M12 8v4M12 16v.5"/></svg>',
  deploy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/></svg>'
}
function sideCount(id) {
  if (id === 'pending') return stats.value?.byStatus?.pending ?? 0
  if (id === 'reports') return reportTotal.value
  return 0
}
function chooseTab(id) {
  selectTab(id)
  sideOpen.value = false
}

const pagedItems = computed(() => filteredItems.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const pageCount = computed(() => Math.max(1, Math.ceil(filteredItems.value.length / pageSize)))
const reportTotal = computed(() => Number(stats.value?.reportCount ?? reports.value.length ?? 0))
watch([tab, search], () => { page.value = 1 })

const filteredItems = computed(() => {
  const q = search.value.trim().toLowerCase()
  return items.value
    .filter((x) => tab.value === 'all' || (tab.value !== 'overview' && tab.value !== 'users' && tab.value !== 'announce' && tab.value !== 'ai' && tab.value !== 'deploy' && tab.value !== 'phone' ? x.status === tab.value : true))
    .filter((x) => !q || ((x.title || '') + (x.desc || '') + (x.place || '')).toLowerCase().includes(q))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
})

function startLoadingVoice() {
  if (loadingTimer) return
  loadingTimer = setInterval(() => {
    const i = loadingPhrases.indexOf(loadingPhrase.value)
    loadingPhrase.value = loadingPhrases[(i + 1) % loadingPhrases.length]
  }, 2600)
}

function stopLoadingVoice() {
  if (loadingTimer) clearInterval(loadingTimer)
  loadingTimer = null
}

watch([loading, tabLoading], ([a, b]) => { if (a || b) startLoadingVoice(); else stopLoadingVoice() })

onMounted(() => { if (token.value) loadAll() })
onUnmounted(() => { if (deployTimer) clearInterval(deployTimer); stopLoadingVoice() })

async function loadCore(silent = false) {
  if (!token.value) return
  if (!silent) loading.value = true
  error.value = ''
  try {
    const [s, list, cfg] = await Promise.all([
      api.adminStats(token.value),
      api.adminItems(token.value),
      api.adminConfig(token.value)
    ])
    stats.value = s
    statsAt.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    items.value = Array.isArray(list) ? list : []
    config.value = cfg
  } catch (e) {
    error.value = e.message || '读取失败'
    if (e.status === 401 || /unauthorized|登录/i.test(String(e.message))) logout()
  } finally {
    if (!silent) loading.value = false
  }
}

async function loadTab(id, force = false, retry = true) {
  if (!token.value) return
  if (!force && tabLoaded.value[id]) return
  if (!['users', 'phone', 'announce', 'reports', 'deploy'].includes(id)) {
    tabLoaded.value[id] = true
    return
  }
  tabLoading.value = true
  try {
    if (id === 'users') {
      const data = await api.adminAccounts(token.value)
      accounts.value = Array.isArray(data) ? data : []
    } else if (id === 'phone') {
      const data = await api.adminSpecialNumbers(token.value)
      specials.value = Array.isArray(data) ? data : []
    } else if (id === 'announce') {
      const data = await api.adminAnnouncements(token.value)
      announcements.value = Array.isArray(data) ? data : []
    } else if (id === 'deploy') {
      const dep = await api.adminDeployLog(token.value)
      deployLog.value = Array.isArray(dep) ? dep : (dep.log ? String(dep.log).split('\n').filter(Boolean).map((x) => ({ text: x })) : (dep.items || dep.logs || []))
    } else if (id === 'reports') {
      const [reps, aps] = await Promise.all([api.adminReports(token.value), api.adminAppeals(token.value)])
      reports.value = Array.isArray(reps?.reports) ? reps.reports : []
      chatAlerts.value = Array.isArray(reps?.chatAlerts) ? reps.chatAlerts : []
      riskProfiles.value = Array.isArray(reps?.riskProfiles) ? reps.riskProfiles : []
      enforcements.value = Array.isArray(reps?.enforcement) ? reps.enforcement : []
      appeals.value = Array.isArray(aps?.appeals) ? aps.appeals : []
    }
    tabLoaded.value[id] = true
  } catch (e) {
    if (e.status === 401 || /unauthorized|登录/i.test(String(e.message))) {
      logout()
    } else if (retry) {
      await new Promise((resolve) => setTimeout(resolve, 800))
      return loadTab(id, true, false)
    } else {
      error.value = e.message || '读取失败，请点击当前标签重试'
    }
  } finally {
    tabLoading.value = false
  }
}

async function loadAll(silent = false) {
  await loadCore(silent)
  await loadTab(tab.value, true)
}

function selectTab(id) {
  tab.value = id
  loadTab(id)
}

function retryCurrent() {
  error.value = ''
  loadAll(false)
}

async function login() {
  error.value = ''
  loading.value = true
  try {
    const r = await api.adminLogin(password.value)
    token.value = r.token
    sessionStorage.setItem(TOKEN_KEY, r.token)
    password.value = ''
    tabLoaded.value = {}
    sideOpen.value = false
    await loadAll(true)
  } catch (e) {
    error.value = e.message || '登录失败'
  } finally {
    loading.value = false
  }
}

function logout() {
  tabLoaded.value = {}
  token.value = ''
  sideOpen.value = false
  sessionStorage.removeItem(TOKEN_KEY)
}
function scopeLabel(scope) {
  return ({ 'module:claim': '失物招领', 'module:report': '拾光码', 'module:help': '爱心求助', platform: '全平台', legacy: '旧版全平台', '*': '全平台' })[scope] || scope || '聊天'
}
function riskLevelLabel(level) {
  return ({ normal: '正常', watch: '关注', high: '高风险', restricted: '高风险（限制中）' })[String(level || '')] || '未分级'
}
function verdictLabel(verdict) {
  return ({ safe: '安全', suspicious: '存疑', violation: '违规' })[String(verdict || '')] || '未知'
}
function appealKindLabel(kind) {
  return ({ claim: '失物认领', report: '拾光码', help: '爱心捐赠', platform: '全平台',
    'module:claim': '失物招领', 'module:report': '拾光码', 'module:help': '爱心求助' })[String(kind || '')] || '其他'
}
async function adminUnmute(owner, scope = '') {
  const fullClear = !scope || scope === 'platform' || scope === 'legacy'
  const label = scopeLabel(scope)
  const tip = fullClear
    ? '确定解除全平台暂停吗？该用户所有板块的暂停都会一并解除。'
    : '确定只解除「' + label + '」暂停吗？其他板块和全平台暂停仍会保留。'
  if (!window.confirm(tip)) return
  reportMsg.value = ''
  unmuteBusy.value = owner
  try {
    // 全平台/旧版全局暂停走空 scope，后端清除全部板块；
    // 板块暂停只传当前 scope，其他板块和全平台保留。
    await api.adminUnmute(token.value, owner, fullClear ? '' : scope)
    enforcements.value = enforcements.value.map((x) => {
      if (x.owner !== owner) return x
      if (fullClear || x.scope === scope) return { ...x, mutedUntil: 0 }
      return x
    })
    reportMsg.value = fullClear
      ? '已解除该用户的全平台暂停，所有板块已解锁'
      : '已解除「' + label + '」暂停，其他板块保持原状态'
    await loadAll(true)
  } catch (e) { error.value = e.message || '解除失败' } finally { unmuteBusy.value = '' }
}
function exportEnforcements() {
  const lines = ['用户,暂停到,原因']
  for (const x of enforcements.value) {
    const until = x.mutedUntil ? new Date(x.mutedUntil).toLocaleString('zh-CN') : ''
    lines.push([x.owner, until, String(x.reason || '').replaceAll(',', '，')].join(','))
  }
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '暂停聊天用户.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

async function review(it, status) {
  if (status === 'rejected' || status === 'removed') {
    actionTarget.value = it
    actionStatus.value = status
    actionReason.value = ''
    return
  }
  try {
    await api.adminPatch(it.id, { status, rejectReason: '' }, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '操作失败' }
}

async function confirmAction() {
  if (!actionTarget.value) return
  if (actionReason.value.trim().length < 2) {
    error.value = actionStatus.value === 'removed' ? '请写下架理由' : '请写驳回理由'
    return
  }
  try {
    await api.adminPatch(actionTarget.value.id, {
      status: actionStatus.value,
      rejectReason: actionReason.value.trim()
    }, token.value)
    actionTarget.value = null
    actionReason.value = ''
    actionStatus.value = ''
    await loadAll(true)
  } catch (e) { error.value = e.message || '操作失败' }
}

async function approvePhone(it) {
  try {
    await api.adminPhoneApprove(it.id, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '操作失败' }
}

async function toggleBan(a) {
  try {
    await api.adminBanAccount(a.id, !a.banned, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '操作失败' }
}

function aiLabel(d) {
  return d === 'approve' ? '建议通过' : d === 'reject' ? '建议驳回' : '建议重点复核'
}
function aiSource(a) {
  if (!a) return ''
  if (a.source === 'llm') return '大模型 · ' + (a.model || '')
  if (a.source === 'rule-fallback') return '规则引擎（大模型调用失败）'
  return '本地规则引擎'
}

async function runAi(it) {
  aiBusy.value = it.id
  try {
    await api.adminAiReview(it.id, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '智能审核失败' }
  finally { aiBusy.value = '' }
}

async function applyAi(it) {
  if (!it.ai) return
  if (it.ai.decision === 'reject') {
    actionTarget.value = it
    actionStatus.value = 'rejected'
    actionReason.value = '智能建议驳回：' + (it.ai.reason || '疑似违规内容')
    return
  }
  if (it.ai.decision === 'approve') {
    await review(it, 'approved')
    return
  }
  error.value = '智能建议重点复核：' + (it.ai.reason || '请自行判断')
}

async function preReviewAll() {
  try {
    error.value = '正在提交智能预审…'
    await api.adminAiReviewAll(token.value)
    error.value = '智能预审已提交，正在后台处理'
    setTimeout(loadAll, 2500)
  } catch (e) { error.value = e.message || '智能预审失败' }
}

async function deployCode() {
  if (deploying.value) return
  deploying.value = true
  deployMsg.value = '正在检查更新…'
  deployCountdown.value = 10
  if (deployTimer) clearInterval(deployTimer)
  deployTimer = setInterval(() => {
    if (deployCountdown.value > 0) {
      deployCountdown.value -= 1
      if (deployCountdown.value === 0) {
        deployMsg.value = '更新完成，正在刷新…'
        clearInterval(deployTimer)
        deployTimer = null
        setTimeout(() => window.location.reload(), 800)
      }
    }
  }, 1000)
  try {
    const r = await api.adminDeploy(token.value)
    if (!r.hasUpdate) {
      clearInterval(deployTimer)
      deployTimer = null
      deployCountdown.value = 0
      deploying.value = false
      deployMsg.value = r.msg || '暂无可更新的代码'
      return
    }
    deployMsg.value = '发现新版本，正在更新…'
  } catch (e) {
    if (deployTimer) clearInterval(deployTimer)
    deployTimer = null
    deployCountdown.value = 0
    deploying.value = false
    deployMsg.value = e.message || '更新失败'
  }
}

async function saveConfig() {
  if (!config.value) return
  try {
    const body = {
      enabled: !!config.value.enabled,
      base_url: config.value.base_url || '',
      model: config.value.model || '',
      auto_approve: !!config.value.auto_approve,
      approve_threshold: Number(config.value.approve_threshold || 0),
      auto_reject: !!config.value.auto_reject,
      reject_threshold: Number(config.value.reject_threshold || 0)
    }
    if (apiKey.value) body.api_key = apiKey.value
    await api.adminSaveConfig(body, token.value)
    apiKey.value = ''
    await loadAll(true)
  } catch (e) { error.value = e.message || '保存失败' }
}

async function createAnnouncement() {
  if (annTitle.value.trim().length < 2 || annBody.value.trim().length < 5) {
    error.value = '标题或正文太短'
    return
  }
  try {
    if (editingAnnId.value) {
      await api.adminPatchAnnouncement(editingAnnId.value, {
        title: annTitle.value.trim(),
        body: annBody.value.trim()
      }, token.value)
    } else {
      await api.adminCreateAnnouncement({ title: annTitle.value.trim(), body: annBody.value.trim(), publish: true }, token.value)
    }
    annTitle.value = ''
    annBody.value = ''
    editingAnnId.value = ''
    await loadAll(true)
  } catch (e) { error.value = e.message || '发布失败' }
}

function editAnnouncement(a) {
  editingAnnId.value = a.id
  annTitle.value = a.title || ''
  annBody.value = a.body || ''
}

async function addSpecial() {
  if (!/^1[3-9]\d{9}$/.test(specialInput.value.trim())) {
    error.value = '请输入 11 位手机号'
    return
  }
  try {
    await api.adminSpecialSave(specialInput.value.trim(), false, token.value)
    specialInput.value = ''
    await loadAll(true)
  } catch (e) { error.value = e.message || '添加失败' }
}

async function removeSpecial(s) {
  try {
    await api.adminSpecialSave(specialName(s), true, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '移除失败' }
}

async function resetDemo() {
  if (!confirm('确定重置演示数据？会清空当前内容，恢复演示数据。')) return
  try {
    await api.adminReset(token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '重置失败' }
}

async function testAi() {
  aiTesting.value = true
  aiTestMsg.value = ''
  try {
    const r = await api.adminAiTest({
      base_url: config.value?.base_url,
      model: config.value?.model,
      api_key: apiKey.value
    }, token.value)
    aiTestMsg.value = r.ok ? ('连接成功 · ' + (r.model || config.value?.model || '')) : ('连接失败：' + (r.error || r.msg || '未知错误'))
  } catch (e) { aiTestMsg.value = '连接失败：' + (e.message || '') } finally { aiTesting.value = false }
}

async function setAnnouncement(a, status) {
  try {
    await api.adminPatchAnnouncement(a.id, { status }, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '操作失败' }
}

async function removeAnnouncement(a) {
  if (!confirm('确定删除公告「' + a.title + '」？')) return
  try {
    await api.adminDeleteAnnouncement(a.id, token.value)
    await loadAll(true)
  } catch (e) { error.value = e.message || '删除失败' }
}

function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
function specialName(s) {
  if (typeof s === 'string') return s
  return s.phone || s.number || s.id || JSON.stringify(s)
}
function photoSrc(url) {
  if (!url) return ''
  if (!token.value) return url
  return url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token.value)
}
function statusText(s) {
  return ({ pending: '待审核', approved: '已上架', rejected: '已驳回', claimed: '已认领', closed: '已闭环', removed: '已下架' })[s] || s
}
function statusClass(s) {
  return 'st-' + s
}
</script>

<template>
  <div class="admin-shell" :class="{ guest: !token }">
    <aside v-if="token" class="admin-side" :class="{ open: sideOpen }">
      <div class="side-brand">
        <div class="side-brand-mark">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="78" fill="none" stroke="#d8b56a" stroke-width="2"/>
            <path d="M34 116 C52 178 148 178 166 116" fill="none" stroke="#d8b56a" stroke-width="3" stroke-linecap="round"/>
            <path d="M47 106 C60 158 140 158 153 106" fill="none" stroke="#d8b56a" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M60 96 C70 138 130 138 140 96" fill="none" stroke="#d8b56a" stroke-width="1.9" stroke-linecap="round"/>
            <path d="M100 30 L108 70 L148 78 L108 86 L100 126 L92 86 L52 78 L92 70 Z" fill="#f4deaa"/>
            <circle cx="160" cy="56" r="4" fill="#d8b56a"/>
          </svg>
        </div>
        <div><b>拾光里</b><span>管理控制台</span></div>
      </div>
      <nav class="side-nav" aria-label="管理后台导航">
        <template v-for="group in navGroups" :key="group.title">
          <div class="side-title">{{ group.title }}</div>
          <button v-for="id in group.ids" :key="id" type="button" :class="{ on: tab === id }" @click="chooseTab(id)">
            <i class="side-icon" v-html="ADMIN_ICONS[id]"></i>
            <span>{{ tabLabel(id) }}</span>
            <em v-if="sideCount(id) > 0" class="side-count">{{ sideCount(id) }}</em>
          </button>
        </template>
      </nav>
      <div class="side-foot">
        <span>THU 清华校园拾光里 · 校园公益</span>
        <span>仅管理员可见</span>
      </div>
    </aside>
    <div v-if="token && sideOpen" class="side-mask" @click="sideOpen = false"></div>

    <header v-if="token" class="admin-header">
      <div class="admin-topbar">
        <button type="button" class="side-toggle" aria-label="打开管理导航" @click="sideOpen = !sideOpen">☰</button>
        <div class="admin-crumb">管理后台 / <b>{{ currentTabLabel }}</b></div>
        <div class="header-actions">
          <button type="button" @click="loadAll">刷新</button>
          <button type="button" @click="preReviewAll">智能预审全部</button>
          <button type="button" @click="resetDemo">重置演示数据</button>
          <button type="button" :disabled="deploying" @click="deployCode">{{ deploying ? '更新中…' : '更新代码' }}</button>
          <button type="button" @click="logout">退出登录</button>
        </div>
      </div>
    </header>
    <div v-if="deployMsg && token" class="deploy-status">
      {{ deployMsg }}
      <b v-if="deployCountdown > 0">{{ deployCountdown }}秒</b>
    </div>

    <main class="admin-main">
      <div class="admin-wrap">
        <div v-if="!token" class="login-card">
          <div class="login-brand">
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <circle cx="100" cy="100" r="78" fill="none" stroke="#d8b56a" stroke-width="2"/>
              <path d="M34 116 C52 178 148 178 166 116" fill="none" stroke="#d8b56a" stroke-width="3" stroke-linecap="round"/>
              <path d="M47 106 C60 158 140 158 153 106" fill="none" stroke="#d8b56a" stroke-width="2.4" stroke-linecap="round"/>
              <path d="M60 96 C70 138 130 138 140 96" fill="none" stroke="#d8b56a" stroke-width="1.9" stroke-linecap="round"/>
              <path d="M100 30 L108 70 L148 78 L108 86 L100 126 L92 86 L52 78 L92 70 Z" fill="#f4deaa"/>
              <circle cx="160" cy="56" r="4" fill="#d8b56a"/>
            </svg>
            <b>拾光里管理后台</b>
            <span>管理控制台</span>
          </div>
          <h2>管理员登录</h2>
          <p>如忘记密码，请联系项目负责人重置。</p>
          <input v-model="password" type="password" placeholder="输入管理员密码" @keyup.enter="login">
          <button type="button" class="primary" :disabled="loading" @click="login">{{ loading ? '登录中…' : '登录' }}</button>
          <div v-if="error" class="error">{{ error }}</div>
          <div class="login-foot">登录后可审核待发布内容、下架违规信息。</div>
        </div>

        <template v-else>
          <div v-if="error" class="error top-error">{{ error }} <button type="button" class="ghost" @click="retryCurrent">重试</button></div>

          <div class="overview-strip">
            <div class="ov-item"><b>{{ stats?.items ?? '—' }}</b><span>全部内容</span></div>
            <div class="ov-item"><b>{{ stats ? (stats.byStatus?.pending ?? 0) : '—' }}</b><span>待审核</span></div>
            <div class="ov-item"><b>{{ stats?.byStatus?.approved ?? '—' }}</b><span>已上架</span></div>
            <div class="ov-item"><b>{{ stats?.byStatus?.rejected ?? 0 }}</b><span>已驳回</span></div>
            <div class="ov-item"><b>{{ (stats?.byStatus?.removed ?? 0) + (stats?.byStatus?.closed ?? 0) }}</b><span>已下架/结束</span></div>
            <div class="ov-item"><b>{{ stats?.accounts ?? '—' }}</b><span>注册用户</span></div>
            <div class="ov-item"><b>{{ stats?.claims ?? '—' }}</b><span>认领申请</span></div>
            <div class="ov-item"><b>{{ stats?.announcements ?? '—' }}</b><span>已发布公告</span></div>
          </div>
          <div v-if="statsAt" class="ov-time">统计更新于 {{ statsAt }}</div>
          <div class="ai-status">
            <span :class="['dot', config?.enabled ? 'on' : 'off']"></span>
            <template v-if="config?.enabled">
              智能审核已启用 · 模型：<b>{{ config.model || '未填写模型' }}</b> · {{ config.has_key ? '密钥已配置' : '密钥未配置' }} · 自动审核中
            </template>
            <template v-else>暂未启用智能审核</template>
          </div>

          <AdminLoading v-if="tabLoading" :text="loadingPhrase" />

          <details v-if="tab === 'reports'" class="panel">
    <summary class="panel-summary"><h3>举报记录 <span class="panel-count">{{ reports.length }}</span></h3></summary>
    <div class="report-meta" style="margin-bottom:8px">举报由 AI 自动判定和处理；管理员只保留暂停解除权限。</div>
    <div v-if="!reports.length" class="reports-empty">还没有举报记录</div>
    <div v-for="r in reports" :key="r.id" class="report-row">
      <div class="report-head">
        <b>{{ r.itemTitle || '匿名沟通' }}</b>
        <span class="report-status">{{ ({pending:'AI排队中',reviewing:'AI审核中',reviewed:'AI已复核',auto_safe:'AI判定安全',auto_warned:'AI已警告',auto_limited:'AI已暂停聊天',resolved:'已处理',dismissed:'已驳回'})[r.status] || r.status }}</span>
      </div>
      <div class="report-meta">{{ r.reason }} · {{ r.kind === 'help' ? '爱心捐赠' : r.kind === 'claim' ? '失物认领' : '拾光码' }} · {{ new Date(r.createdAt).toLocaleString('zh-CN') }}</div>
      <div v-if="r.detail" class="report-detail">举报说明：{{ r.detail }}</div>
      <div v-if="r.ai" class="report-ai">
        AI 判定：{{ verdictLabel(r.ai.verdict) }} / 风险 {{ r.ai.risk }} · {{ r.ai.reason }}
      </div>
      <div class="report-msgs">
        <div v-for="m in (r.messages || []).slice(-8)" :key="m.id || m.at">{{ m.from === 'owner' ? '发布者' : '申请人' }}：{{ m.text }}</div>
      </div>
      <div v-if="r.adminNote" class="report-detail">处理说明：{{ r.adminNote }}</div>
    </div>
  </details>

  <details v-if="tab === 'reports'" class="panel" style="margin-top:14px">
    <summary class="panel-summary"><h3>实时聊天告警 <span class="panel-count">{{ chatAlerts.length }}</span></h3></summary>
    <div v-if="!chatAlerts.length" class="reports-empty">还没有实时告警</div>
    <div v-for="a in chatAlerts" :key="a.id" class="report-row">
      <div class="report-head">
        <b>{{ a.kind === 'help' ? '爱心捐赠' : a.kind === 'claim' ? '失物认领' : '拾光码' }}</b>
        <span class="report-status">{{ ({reviewing:'AI审核中',reviewed:'AI已复核',auto_safe:'AI判定安全',auto_warned:'AI已警告',auto_limited:'AI已暂停聊天'})[a.status] || a.status }}</span>
      </div>
      <div class="report-meta">{{ new Date(a.createdAt).toLocaleString('zh-CN') }} · 命中：{{ (a.localHits || []).join('、') }}</div>
      <div class="report-detail">消息：{{ a.text }}</div>
      <div v-if="a.ai" class="report-ai">AI 判定：{{ verdictLabel(a.ai.verdict) }} / 风险 {{ a.ai.risk }} · {{ a.ai.reason }}</div>
    </div>
  </details>

  <details v-if="tab === 'reports'" class="panel" style="margin-top:14px">
    <summary class="panel-summary"><h3>高风险用户 <span class="panel-count">{{ riskProfiles.length }}</span></h3></summary>
    <div v-if="!riskProfiles.length" class="reports-empty">还没有风险记录</div>
    <div v-for="u in riskProfiles" :key="u.owner" class="report-row">
      <div class="report-head"><b>{{ u.owner }}</b><span class="report-status">{{ riskLevelLabel(u.level) }}</span></div>
      <div class="report-meta">近 30 天违规 {{ u.count }} 次 · 高危 {{ u.highCount }} 次</div>
    </div>
    <div class="report-meta">等级说明：正常 / 关注 / 高风险 / 高风险（限制中）</div>
  </details>

  <details v-if="tab === 'reports'" class="panel" style="margin-top:14px">
    <summary class="panel-summary"><h3>申诉 <span class="panel-count">{{ appeals.length }}</span></h3></summary>
    <div v-if="!appeals.length" class="reports-empty">还没有申诉</div>
    <div v-for="a in appeals" :key="a.id" class="report-row">
      <div class="report-head"><b>{{ a.owner }}</b><span class="report-status">{{ ({pending:'AI复核中',reviewing:'AI复核中',approved:'AI已通过',rejected:'AI已驳回'})[a.status] || a.status }}</span></div>
      <div class="report-meta">{{ appealKindLabel(a.kind) }} · {{ new Date(a.createdAt).toLocaleString('zh-CN') }}</div>
      <div class="report-detail">{{ a.reason }}</div>
      <div v-if="a.ai" class="report-ai">AI 复核：{{ a.ai.decision === 'approved' ? '通过' : '维持原处理' }} · {{ a.ai.reason }}</div>
      <div v-if="a.status === 'reviewing'" class="report-meta">AI 复核中</div>
    </div>
  </details>

  <details v-if="tab === 'reports'" class="panel" style="margin-top:14px">
    <summary class="panel-summary"><h3>暂停聊天用户 <span class="panel-count">{{ enforcements.length }}</span> <button type="button" class="report-export" @click.prevent.stop="exportEnforcements">导出表格</button></h3></summary>
    <div v-if="reportMsg" class="report-meta" style="color:#2f7d4a">{{ reportMsg }}</div>
    <div v-if="!enforcements.length" class="reports-empty">还没有暂停记录</div>
    <div v-for="u in enforcements" :key="u.owner + ':' + u.scope" class="report-row">
      <div class="report-head"><b>{{ u.owner }}</b><span class="report-status">{{ u.mutedUntil > Date.now() ? '暂停中' : '已到期' }}</span></div>
      <div class="report-meta">{{ scopeLabel(u.scope) }} · {{ u.reason }}</div>
      <div v-if="u.mutedUntil > Date.now()" class="report-actions">
        <button type="button" :disabled="unmuteBusy === u.owner" @click="adminUnmute(u.owner, u.scope)">{{ unmuteBusy === u.owner ? '解除中…' : '管理员主动解除' }}</button>
      </div>
    </div>
  </details>

  <div v-if="tab === 'overview'" class="panel-grid">
            <div class="panel">
              <h3>内容分布</h3>
              <div class="bar-row" v-for="(n, k) in (stats?.byStatus || {})" :key="k">
                <span>{{ statusText(k) }}</span><i><b :style="{ width: Math.max(3, (n / (stats.items || 1)) * 100) + '%' }" /></i><em>{{ n }}</em>
              </div>
            </div>
            <div class="panel">
              <h3>类型统计</h3>
              <div class="type-stats">
                <div><b>{{ stats?.lost ?? 0 }}</b><span>寻物</span></div>
                <div><b>{{ stats?.found ?? 0 }}</b><span>招领</span></div>
                <div><b>{{ stats?.help ?? 0 }}</b><span>求助</span></div>
              </div>
              <h3 style="margin-top:18px">近 7 天发布</h3>
              <div class="days"><span v-for="d in (stats?.days || [])" :key="d.day"><i :style="{ height: Math.max(4, d.count * 2) + 'px' }" /><em>{{ d.day }}</em></span></div>
              <div class="overview-extra">注册用户 {{ stats?.accounts ?? 0 }}（停用 {{ stats?.banned ?? 0 }}） · 公告 {{ stats?.announcements ?? 0 }} · 认领申请 {{ stats?.claims ?? 0 }}</div>
            </div>
          </div>

          <template v-else-if="tab === 'users'">
            <div class="panel">
              <h3>注册用户 · {{ accounts.length }}</h3>
              <div class="user-row" v-for="a in accounts" :key="a.id">
                <div><b>{{ a.phone }}</b><span>{{ fmt(a.createdAt) }} 注册 · {{ a.banned ? '已停用' : '正常' }}</span></div>
                <button type="button" class="ghost" @click="toggleBan(a)">{{ a.banned ? '解封' : '封禁' }}</button>
              </div>
            </div>
          </template>

          <template v-else-if="tab === 'phone'">
            <div class="panel">
              <h3>号码白名单 · {{ specials.length }}</h3>
              <div class="inline-add">
                <input v-model="specialInput" class="field" maxlength="11" placeholder="11 位手机号，如 13311111111">
                <button type="button" class="primary" @click="addSpecial">添加</button>
              </div>
              <div class="user-row" v-for="s in specials" :key="specialName(s)">
                <div><b>{{ specialName(s) }}</b><span>{{ s.reason || s.note || '特殊号码' }}</span></div>
                <button type="button" class="danger" @click="removeSpecial(s)">移出白名单</button>
              </div>
            </div>
          </template>

          <template v-else-if="tab === 'announce'">
            <div class="panel">
              <h3>{{ editingAnnId ? '编辑公告' : '发布公告' }}</h3>
              <input v-model="annTitle" class="field" maxlength="60" placeholder="公告标题">
              <textarea v-model="annBody" class="field" maxlength="2000" placeholder="公告正文"></textarea>
              <button type="button" class="primary" @click="createAnnouncement">{{ editingAnnId ? '保存修改' : '发布公告' }}</button>
              <button v-if="editingAnnId" type="button" class="ghost" @click="editingAnnId = ''; annTitle = ''; annBody = ''">取消编辑</button>
              <h3 style="margin-top:22px">公告列表 · {{ announcements.length }}</h3>
              <div class="ann-row" v-for="a in announcements" :key="a.id">
                <div><b>{{ a.title }}</b><span>{{ a.body }}</span><em>{{ a.status === 'published' ? '已发布' : '草稿' }}</em></div>
                <div class="row-actions">
                  <button type="button" class="ghost" @click="editAnnouncement(a)">编辑</button>
                  <button type="button" class="ghost" @click="setAnnouncement(a, a.status === 'published' ? 'draft' : 'published')">{{ a.status === 'published' ? '下架' : '发布' }}</button>
                  <button type="button" class="danger" @click="removeAnnouncement(a)">删除</button>
                </div>
              </div>
            </div>
          </template>

          <template v-else-if="tab === 'ai'">
            <div class="panel" v-if="config">
              <h3>智能配置</h3>
              <label class="check"><input v-model="config.enabled" type="checkbox"> 启用 智能审核</label>
              <div class="form-grid">
                <label><span>接口地址</span><input v-model="config.base_url" class="field"></label>
                <label><span>模型</span><input v-model="config.model" class="field"></label>
                <label><span>接口密钥（留空不修改）</span><input v-model="apiKey" type="password" class="field"></label>
                <label><span>自动通过阈值</span><input v-model.number="config.approve_threshold" type="number" class="field"></label>
                <label><span>自动驳回阈值</span><input v-model.number="config.reject_threshold" type="number" class="field"></label>
              </div>
              <label class="check"><input v-model="config.auto_approve" type="checkbox"> 自动通过</label>
              <label class="check"><input v-model="config.auto_reject" type="checkbox"> 自动驳回</label>
              <button type="button" class="primary" @click="saveConfig">保存 智能配置</button>
              <button type="button" class="ghost" :disabled="aiTesting" @click="testAi">{{ aiTesting ? '测试中…' : '测试连接' }}</button>
              <div v-if="aiTestMsg" class="test-msg">{{ aiTestMsg }}</div>
            </div>
          </template>

          <template v-else-if="tab === 'deploy'">
            <div class="panel">
              <h3>部署日志</h3>
              <div class="log-row" v-for="(l, i) in deployLog" :key="i">{{ l.time || l.at || '' }} {{ l.text || l.msg || JSON.stringify(l) }}</div>
              <div v-if="!deployLog.length" class="empty">暂无日志</div>
            </div>
          </template>

          <template v-else-if="['pending', 'approved', 'rejected', 'all'].includes(tab)">
            <div class="toolbar">
              <input v-model="search" placeholder="搜索标题 / 地点 / 描述">
              <span>{{ filteredItems.length }} 条</span>
            </div>
            <AdminLoading v-if="loading" :text="loadingPhrase" />
            <div v-else-if="!filteredItems.length" class="empty">暂无内容</div>
            <div v-else class="item-list">
              <article v-for="it in pagedItems" :key="it.id" class="admin-item">
                <div class="ai-head">
                  <span class="tag" :class="it.type === 'lost' ? 'tag-lost' : 'tag-found'">{{ it.type === 'lost' ? '寻物' : '招领' }}</span>
                  <span class="status" :class="statusClass(it.status)">{{ statusText(it.status) }}</span>
                  <span v-if="it.autoApproved" class="status ai-ok">智能自动通过</span>
                  <span v-if="it.autoRejected" class="status ai-no">智能自动拦截</span>
                  <span v-if="it.phoneStatus === 'yellow' && !it.phoneVerified" class="status phone-warn">📞 号码待确认</span>
                  <span v-if="it.phoneStatus === 'yellow' && it.phoneVerified" class="status ai-ok">号码已确认</span>
                  <span v-if="it.phoneStatus === 'red'" class="status ai-no">📵 号码无效</span>
                  <b class="ai-title">{{ it.title }}</b>
                </div>
                <div class="ai-meta">{{ it.place || '未填写地点' }} · {{ fmt(it.createdAt) }}</div>
                <div class="ai-desc">{{ it.desc }}</div>
                <div v-if="it.visionDesc" class="ai-vision">🖼 智能看图：{{ it.visionDesc }}</div>
                <div v-if="it.ai" class="ai-review" :class="'ai-' + (it.ai.decision || 'review')">
                  <div class="ai-review-head">
                    <b>🤖 智能{{ aiLabel(it.ai.decision) }}</b>
                    <span>风险 {{ it.ai.score ?? '—' }}/100</span>
                  </div>
                  <div class="ai-review-reason">{{ it.ai.reason || '无说明' }}</div>
                  <div class="ai-review-src">{{ aiSource(it.ai) }}</div>
                  <div class="ai-review-actions">
                    <button type="button" class="ghost" @click="applyAi(it)">采纳建议</button>
                    <button type="button" class="ghost" @click="runAi(it)">{{ aiBusy === it.id ? '审核中…' : '重新审核' }}</button>
                  </div>
                </div>
                <div v-else class="ai-review-actions">
                  <button type="button" class="ghost" @click="runAi(it)">🤖 {{ aiBusy === it.id ? '审核中…' : '智能审核这条' }}</button>
                </div>
                <div v-if="it.secret" class="ai-secret">🔒 核验特征：{{ it.secret }}</div>
                <div v-if="it.rejectReason" class="ai-secret" style="border-color:#f3cfcf;color:#a12f2f;background:#fdf2f2">{{ it.status === 'removed' ? '下架理由' : '驳回理由' }}：{{ it.rejectReason }}</div>
                <div v-if="it.photoUrl" class="photo-frame">
                  <span v-if="!photoLoaded[it.id] && !photoFailed[it.id]" class="photo-loading">正在加载图片…</span>
                  <span v-else-if="photoFailed[it.id]" class="photo-loading">图片暂时无法显示</span>
                  <img v-if="!photoFailed[it.id]" :src="photoSrc(it.photoUrl)" class="ai-photo" :class="{ 'photo-ready': photoLoaded[it.id] }" alt="" loading="lazy" decoding="async" @load="photoLoaded[it.id] = true" @error="photoFailed[it.id] = true" @click="viewingImage = photoSrc(it.photoUrl)">
                </div>
                <div v-if="it.contact && it.contact.phone" class="ai-phone">📞 联系电话：{{ it.contact.phone }}</div>
                <div class="ai-actions">
                  <button v-if="it.status === 'pending'" type="button" class="primary" @click="review(it, 'approved')">通过并上架</button>
                  <button v-if="it.status === 'pending'" type="button" class="danger" @click="review(it, 'rejected')">驳回</button>
                  <button v-if="it.status === 'approved' || it.status === 'claimed'" type="button" class="ghost" @click="review(it, 'approved')">保持上架</button>
                  <button v-if="it.status === 'approved' || it.status === 'claimed'" type="button" class="danger" @click="review(it, 'removed')">下架并填写理由</button>
                  <button v-if="it.status === 'rejected'" type="button" class="primary" @click="review(it, 'approved')">改为通过</button>
                  <button v-if="it.status === 'removed'" type="button" class="primary" @click="review(it, 'approved')">恢复上架</button>
                  <button v-if="it.phoneStatus === 'yellow' && !it.phoneVerified" type="button" class="ghost" @click="approvePhone(it)">通过号码</button>
                </div>
              </article>
            </div>
            <div v-if="pageCount > 1" class="pager">
              <button type="button" class="ghost" :disabled="page <= 1" @click="page--">上一页</button>
              <span>第 {{ page }} / {{ pageCount }} 页</span>
              <button type="button" class="ghost" :disabled="page >= pageCount" @click="page++">下一页</button>
            </div>
          </template>
        </template>
      </div>
      <div v-if="viewingImage" class="image-viewer" @click="viewingImage = ''">
        <img :src="viewingImage" alt="查看大图">
        <button type="button" class="image-close" @click.stop="viewingImage = ''">✕</button>
      </div>
      <div v-if="actionTarget" class="admin-modal">
        <div class="modal-card">
          <h3>{{ actionStatus === 'removed' ? '下架' : '驳回' }}「{{ actionTarget.title }}」</h3>
          <p>请填写{{ actionStatus === 'removed' ? '下架' : '驳回' }}理由，发布者会在「我的发布」里看到。</p>
          <textarea v-model="actionReason" maxlength="200" :placeholder="actionStatus === 'removed' ? '例如：信息已过期/已线下找回，申请下架' : '例如：描述过于模糊，请补充物品颜色/划痕等独有特征'"></textarea>
          <div class="modal-actions">
            <button type="button" class="ghost" @click="actionTarget = null">取消</button>
            <button type="button" class="danger" @click="confirmAction">确认{{ actionStatus === 'removed' ? '下架' : '驳回' }}</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.admin-shell { width: 100%; min-width: 0; min-height: 100vh; padding-left: 232px; background: #f3eefa; color: #1f2329; font-family: inherit; transition: padding-left .2s ease; }
.admin-shell.guest { padding-left: 0; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 50% 32%, rgba(200,169,106,.13), transparent 32%), linear-gradient(155deg,#140a22,#2b1645 58%,#5b2a91); }
.admin-side { position: fixed; left: 0; top: 0; bottom: 0; z-index: 120; width: 232px; padding: 20px 13px 16px; display: flex; flex-direction: column; background: #1b0d2a; color: #fff; box-shadow: 10px 0 30px rgba(26,11,29,.12); overflow: hidden; }
.side-brand { display: flex; align-items: center; gap: 10px; padding: 3px 7px 18px; border-bottom: 1px solid rgba(255,255,255,.08); }
.side-brand-mark { width: 34px; height: 34px; flex: none; }
.side-brand-mark svg { width: 34px; height: 34px; display: block; filter: drop-shadow(0 0 7px rgba(216,181,106,.22)); }
.side-brand b { display: block; font-size: 16px; letter-spacing: .08em; line-height: 1.1; }
.side-brand span { display: block; margin-top: 4px; color: #9f8caf; font-size: 7px; letter-spacing: .13em; }
.side-nav { flex: 1; min-height: 0; overflow-y: auto; padding: 2px 0 12px; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.16) transparent; }
.side-title { margin: 17px 9px 6px; color: #8f7b9f; font-size: 9px; letter-spacing: .15em; }
.side-nav button { width: 100%; min-height: 38px; display: flex; align-items: center; gap: 9px; padding: 0 10px; margin: 1px 0; border: 0; border-radius: 9px; background: transparent; color: #b9a8c9; font-family: inherit; font-size: 12px; text-align: left; cursor: pointer; }
.side-nav button:hover { background: rgba(255,255,255,.06); color: #fff; }
.side-nav button.on { background: #5b2a91; color: #fff; font-weight: 600; box-shadow: inset 3px 0 0 #c8a96a; }
.side-icon { width: 16px; height: 16px; flex: none; display: inline-flex; align-items: center; justify-content: center; opacity: .9; }
.side-icon svg { width: 16px; height: 16px; display: block; }
.side-count { margin-left: auto; min-width: 20px; height: 18px; padding: 0 5px; border-radius: 9px; background: #c8a96a; color: #1f2329; font-style: normal; font-size: 9px; font-weight: 700; line-height: 18px; text-align: center; }
.side-foot { display: flex; flex-direction: column; gap: 3px; padding: 13px 8px 0; border-top: 1px solid rgba(255,255,255,.07); color: #705d82; font-size: 8px; line-height: 1.4; }
.side-mask { position: fixed; inset: 0; z-index: 110; background: rgba(19,10,21,.48); }
.admin-header { position: sticky; top: 0; z-index: 90; background: linear-gradient(135deg, #24102f, #5b2a91 58%, #5b2a91); color: #fff; padding: 0; box-shadow: 0 8px 24px rgba(39,18,43,.16); }
.admin-topbar { min-height: 64px; display: flex; align-items: center; gap: 12px; padding: 9px 24px; flex-wrap: wrap; }
.admin-crumb { font-size: 11px; color: #d9ccec; white-space: nowrap; }
.admin-crumb b { color: #fff; font-weight: 600; }
.side-toggle { display: none; width: 34px; height: 34px; border: 1px solid rgba(255,255,255,.24); border-radius: 9px; background: rgba(255,255,255,.1); color: #fff; font-size: 17px; cursor: pointer; }
.admin-wrap { width: min(1280px, calc(100% - 48px)); margin: 0 auto; }
.header-actions { margin-left: auto; display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.header-actions button { background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.22); color: #fff; border-radius: 8px; padding: 7px 11px; font-family: inherit; font-size: 11px; cursor: pointer; }
.header-actions button:hover { background: rgba(255,255,255,.17); }
.header-actions button:disabled { opacity: .55; cursor: default; }
.admin-main { padding: 22px 24px 50px; }
.login-card { width: min(420px, 100%); margin: 70px auto; background: #fff; border: 1px solid #e7ddf4; border-radius: 18px; padding: 28px; box-shadow: 0 16px 44px rgba(81,39,89,.1); text-align: center; }
.login-card h2 { margin: 0 0 8px; font-size: 20px; }
.login-card p { margin: 0 0 18px; font-size: 11px; color: #7b7f89; }
.login-card input { width: 100%; box-sizing: border-box; background: #f7f8fa; border: 1px solid #f5effa; border-radius: 10px; padding: 11px; font-family: inherit; font-size: 13px; margin-bottom: 10px; }
.primary { background: linear-gradient(135deg,#5b2a91,#7a3cb0); color: #fff; border: 0; border-radius: 9px; padding: 9px 15px; font-family: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.login-card .primary { width: 100%; padding: 11px; }
.login-brand { display: flex; flex-direction: column; align-items: center; margin-bottom: 18px; }
.login-brand svg { width: 54px; height: 54px; display: block; filter: drop-shadow(0 0 12px rgba(216,181,106,.2)); }
.login-brand b { margin-top: 10px; color: #1f2329; font-size: 18px; letter-spacing: .08em; }
.login-brand span { margin-top: 4px; color: #7b7f89; font-size: 8px; letter-spacing: .14em; }
.login-foot { margin-top: 13px; color: #8a8f99; font-size: 10px; line-height: 1.5; }
.admin-shell.guest .admin-main { width: 100%; min-height: 100vh; padding: 40px 20px; display: flex; align-items: center; justify-content: center; }
.admin-shell.guest .admin-wrap { width: 100%; max-width: none; margin: 0; }
.admin-shell.guest .login-card { margin: 0 auto; background: #fff; box-shadow: 0 24px 70px rgba(15,6,16,.35); }
.ghost { background: #fff; border: 1px solid #e4d8f1; color: #5b2a91; border-radius: 9px; padding: 8px 12px; font-family: inherit; font-size: 11px; cursor: pointer; }
.danger { background: #fff; border: 1px solid #f3cfcf; color: #c0392b; border-radius: 9px; padding: 8px 12px; font-family: inherit; font-size: 11px; cursor: pointer; }
.error { color: #c0392b; font-size: 11px; margin-top: 10px; }
.top-error { background: #fdeaea; border: 1px solid #f3cfcf; border-radius: 9px; padding: 9px 12px; margin-bottom: 12px; }
.overview-strip { display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px; margin-bottom: 14px; }
.ov-item { background: #fff; border: 1px solid #e9dff5; border-radius: 13px; padding: 12px 14px; }
.ov-item b { display: block; font-size: 22px; color: #5b2a91; line-height: 1.1; }
.ov-item span { display: block; font-size: 10px; color: #7b7f89; margin-top: 4px; }
.panel { background: #fff; border: 1px solid #e9dff5; border-radius: 15px; padding: 18px; }
.panel-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.panel h3 { margin: 0 0 12px; font-size: 14px; }
.bar-row { display: flex; align-items: center; gap: 10px; margin: 9px 0; font-size: 11px; color: #646a73; }
.bar-row span { width: 66px; }
.bar-row i { flex: 1; height: 6px; background: #f0e8fa; border-radius: 99px; overflow: hidden; }
.bar-row i b { display: block; height: 100%; background: linear-gradient(90deg,#7a3cb0,#c9a7f0); }
.bar-row em { font-style: normal; width: 28px; text-align: right; color: #5b2a91; }
.type-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.type-stats div { background: #f7f8fa; border-radius: 11px; padding: 12px; text-align: center; }
.type-stats b { display: block; font-size: 22px; color: #5b2a91; }
.type-stats span { font-size: 10px; color: #7b7f89; }
.days { display: flex; align-items: flex-end; gap: 8px; height: 80px; padding-top: 6px; }
.days span { flex: 1; text-align: center; font-size: 8px; color: #8a8f99; }
.days i { display: block; width: 100%; background: linear-gradient(180deg,#c9a7f0,#7a3cb0); border-radius: 4px 4px 0 0; }
.days em { font-style: normal; display: block; margin-top: 4px; }
.toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.toolbar input { flex: 1; background: #fff; border: 1px solid #e9dff5; border-radius: 10px; padding: 10px 12px; font-family: inherit; font-size: 12px; }
.toolbar span { font-size: 11px; color: #7b7f89; }
.item-list { display: grid; gap: 10px; }
.admin-item { background: #fff; border: 1px solid #e9dff5; border-radius: 13px; padding: 14px; }
.ai-head { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.tag { font-size: 10px; padding: 2px 7px; border-radius: 5px; background: #f7f2fb; color: #5b2a91; }
.tag-lost { background: #e8f0fe; color: #2f5fa8; }
.status { font-size: 9.5px; padding: 2px 7px; border-radius: 5px; background: #f7f2fb; color: #6d3ab0; }
.st-pending { background: #fff4d6; color: #a97a00; }
.st-approved { background: #e6f4ea; color: #2f7d46; }
.st-rejected { background: #fdeaea; color: #a12f2f; }
.ai-ok { background: #e6f4ea; color: #2f7d46; }
.ai-no { background: #fdeaea; color: #a12f2f; }
.ai-title { font-size: 14px; margin-left: 2px; }
.ai-meta { font-size: 10.5px; color: #7b7f89; margin-top: 6px; }
.ai-desc { font-size: 12px; line-height: 1.7; color: #646a73; margin-top: 5px; }
.ai-secret { font-size: 11px; color: #5b2a91; background: #f1eaf9; border-radius: 8px; padding: 7px 9px; margin-top: 7px; }
.ai-photo { display: block; max-width: 220px; max-height: 220px; border-radius: 12px; margin-top: 9px; border: 1px solid #f5effa; object-fit: contain; object-position: center; background: #f7f2fc; }
.ai-phone { display: inline-block; font-size: 11px; color: #2f7d46; background: #e6f4ea; border-radius: 7px; padding: 6px 9px; margin-top: 8px; }
.ai-actions { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 10px; }
.user-row, .ann-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 0; border-bottom: 1px solid #f0eaf7; }
.user-row b, .ann-row b { display: block; font-size: 12px; }
.user-row span, .ann-row span { display: block; font-size: 10px; color: #7b7f89; margin-top: 3px; }
.ann-row em { font-style: normal; font-size: 9px; color: #a97a00; }
.row-actions { display: flex; gap: 6px; }
.field { width: 100%; box-sizing: border-box; background: #f7f8fa; border: 1px solid #f5effa; border-radius: 9px; padding: 9px 10px; font-family: inherit; font-size: 12px; margin-bottom: 8px; }
textarea.field { min-height: 78px; resize: vertical; }
.check { display: flex; align-items: center; gap: 7px; font-size: 11px; margin: 6px 0 12px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.form-grid span { display: block; font-size: 10px; color: #7b7f89; margin-bottom: 4px; }
.log-row { font-size: 10.5px; color: #646a73; padding: 7px 0; border-bottom: 1px solid #f0eaf7; word-break: break-all; }
.empty { text-align: center; color: #8a8f99; font-size: 11px; padding: 26px 0; }
@media (min-width: 1101px) {
  .side-mask { display: none; }
}
@media (max-width: 1100px) {
  .admin-shell { padding-left: 0; }
  .admin-side { transform: translateX(-100%); transition: transform .2s ease; }
  .admin-side.open { transform: translateX(0); }
  .side-toggle { display: inline-flex; align-items: center; justify-content: center; flex: none; }
  .admin-topbar { padding: 9px 14px; flex-wrap: wrap; }
  .admin-crumb { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .header-actions { flex-wrap: nowrap; overflow-x: auto; max-width: 100%; justify-content: flex-start; }
  .header-actions button { white-space: nowrap; }
  .admin-main { padding: 18px 0 44px; }
  .admin-wrap { width: calc(100% - 24px); }
  .overview-strip { grid-template-columns: repeat(4, 1fr); }
}
@media (max-width: 760px) {
  .admin-topbar { align-items: flex-start; }
  .header-actions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%; min-width: 0; gap: 6px; padding-bottom: 2px; overflow: visible; }
  .header-actions button { width: 100%; padding: 7px 4px; }
  .overview-strip { grid-template-columns: repeat(3, 1fr); }
  .panel-grid { grid-template-columns: 1fr; }
  .form-grid { grid-template-columns: 1fr; }
  .admin-main { padding: 14px 0 40px; }
}
</style>

<style scoped>
.admin-modal { position: fixed; inset: 0; background: rgba(26,11,29,.42); z-index: 500; display: flex; align-items: center; justify-content: center; padding: 20px; }
.modal-card { width: min(440px, 100%); background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 20px 60px rgba(26,11,29,.25); }
.modal-card h3 { margin: 0 0 6px; font-size: 15px; }
.modal-card p { margin: 0 0 10px; font-size: 11px; color: #7b7f89; }
.modal-card textarea { width: 100%; box-sizing: border-box; min-height: 84px; background: #f7f8fa; border: 1px solid #f5effa; border-radius: 10px; padding: 10px; font-family: inherit; font-size: 12px; resize: vertical; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
</style>


<style scoped>
.ai-status { display:flex; align-items:center; gap:7px; background:#fff; border:1px solid #e9dff5; border-radius:11px; padding:9px 12px; margin:-4px 0 12px; font-size:11px; color:#646a73; }
.ai-status b { color:#2f7d46; }
.ai-status .dot { width:7px; height:7px; border-radius:50%; background:#8a8f99; }
.ai-status .dot.on { background:#2f7d46; box-shadow:0 0 0 3px rgba(47,125,70,.12); }
</style>



<style scoped>
.ai-vision { font-size:11px; line-height:1.6; color:#7a5aa8; background:#f1eaf9; border-radius:8px; padding:7px 9px; margin-top:7px; }
.ai-review { margin-top:8px; border-radius:10px; padding:9px 10px; font-size:11px; line-height:1.6; background:#f8f5fc; border:1px solid #eaddf7; }
.ai-review.ai-approve { background:#f1faf4; border-color:#cfe8d6; }
.ai-review.ai-reject { background:#fdf2f2; border-color:#f3cfcf; }
.ai-review-head { display:flex; justify-content:space-between; gap:8px; color:#5b2a91; }
.ai-review-head span { color:#7b7f89; font-size:10px; }
.ai-review-reason { margin-top:4px; color:#646a73; }
.ai-review-src { margin-top:3px; color:#8a8f99; font-size:9.5px; }
.ai-review-actions { display:flex; gap:6px; margin-top:7px; }
.phone-warn { background:#fff4d6; color:#a97a00; }
</style>


<style scoped>
.inline-add { display:flex; gap:8px; margin-bottom:10px; }
.inline-add .field { flex:1; }
.test-msg { margin-top:8px; font-size:11px; color:#5b2a91; background:#f1eaf9; border-radius:8px; padding:8px 10px; }
.image-viewer { position:fixed; inset:0; z-index:700; background:rgba(16,8,17,.86); display:flex; align-items:center; justify-content:center; padding:28px; }
.image-viewer img { max-width:min(92vw,900px); max-height:88vh; border-radius:12px; box-shadow:0 20px 70px rgba(0,0,0,.45); }
.image-close { position:absolute; top:18px; right:22px; width:36px; height:36px; border:0; border-radius:50%; background:rgba(255,255,255,.16); color:#fff; font-size:16px; cursor:pointer; }
</style>



<style scoped>
.overview-extra { margin-top:12px; font-size:11px; color:#7b7f89; line-height:1.7; }
</style>


<style scoped>
.deploy-status { width:min(1280px,calc(100% - 48px)); margin:12px auto 0; background:#fff8e8; border:1px solid #f2dfc0; color:#8a5a16; border-radius:10px; padding:9px 12px; font-size:11px; display:flex; align-items:center; justify-content:space-between; }
.deploy-status b { color:#5b2a91; font-size:13px; }
</style>








<style scoped>
.ov-time { font-size: 9px; color: #8a8f99; margin: -8px 0 12px; }
</style>
<style scoped>
.reports-empty { font-size:11px; color:#7b7f89; padding:12px 0; }
.report-row { border-top:1px solid #f0e8fa; padding:11px 0; font-size:11px; }
.report-head { display:flex; justify-content:space-between; gap:8px; align-items:center; }
.report-head b { color:#5b2a91; font-size:12px; }
.report-status { font-size:9px; color:#5b2a91; background:#f5effa; border-radius:5px; padding:2px 6px; }
.report-meta { margin-top:3px; font-size:9px; color:#7b7f89; }
.report-detail { margin-top:4px; font-size:10px; color:#5c4b70; line-height:1.5; }
.report-ai { margin-top:4px; font-size:9px; color:#7a4a12; background:#fff8e8; border-radius:6px; padding:4px 6px; }
.report-msgs { margin-top:5px; background:#f8f8fc; border-radius:7px; padding:6px; font-size:9px; line-height:1.6; color:#6f607f; }
.report-actions { display:flex; gap:6px; margin-top:7px; }
.report-actions button { border:0; background:#5b2a91; color:#fff; border-radius:6px; padding:4px 8px; font-family:inherit; font-size:9px; }
.report-actions button.ghost { background:#fff; color:#5b2a91; border:1px solid #d9c8ee; }
</style>
<style scoped>
.report-export { float:right; border:1px solid #d9c8ee; background:#fff; color:#5b2a91; border-radius:6px; padding:4px 8px; font-family:inherit; font-size:9px; font-weight:400; }
</style>
<style scoped>
.panel-summary { list-style:none; cursor:pointer; display:flex; align-items:center; gap:8px; margin:0 0 12px; }
.panel-summary::-webkit-details-marker { display:none; }
.panel-summary::before { content:'▸'; color:#8b6bb0; font-size:13px; transition:transform .15s; }
details[open] > .panel-summary::before { content:'▾'; }
.panel-summary h3 { margin:0; flex:1; }
</style>
<style scoped>
.admin-loading { display:flex; align-items:center; justify-content:center; gap:10px; padding:30px 16px; color:#7a6a8d; font-size:12px; }
.spinner { width:24px; height:24px; border:3px solid #e6d9f4; border-top-color:#5b2a91; border-radius:50%; animation:adminSpin .8s linear infinite; flex:none; }
@keyframes adminSpin { to { transform: rotate(360deg); } }
</style>
<style scoped>
.panel-count { display:inline-block; min-width:18px; margin-left:2px; padding:0 5px; border-radius:9px; background:#f5effa; color:#5b2a91; font-size:10px; font-weight:500; line-height:17px; text-align:center; }
.photo-frame { position:relative; width:220px; min-height:120px; max-height:220px; margin-top:9px; border:1px solid #f5effa; border-radius:10px; background:#f7f2fc; display:flex; align-items:center; justify-content:center; overflow:hidden; }
.photo-frame .ai-photo { margin-top:0; max-width:100%; max-height:220px; border:0; border-radius:0; opacity:0; transition:opacity .2s; }
.photo-frame .ai-photo.photo-ready { opacity:1; }
.photo-loading { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:11px; color:#7b7f89; background:#f7f2fc; }
.pager { display:flex; align-items:center; justify-content:center; gap:12px; padding:14px 0 4px; color:#7a6a8d; font-size:11px; }
.pager button { min-width:70px; }
</style>
