<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { api, clearApiCache } from '../api'
import { UI_ICONS } from '../constants/uiIcons'

const emit = defineEmits(['nav', 'publish', 'edit'])
const items = ref([])
const claims = ref([])
const claimsLoading = ref(false)
const sentClaims = ref([])
const noticeItems = ref([])
const lostClaims = computed(() => claims.value.filter((c) => c.itemType !== 'help'))
const helpClaims = computed(() => claims.value.filter((c) => c.itemType === 'help'))
const tab = ref('mine')
const loading = ref(true)
const phone = ref('')
const password = ref('')
const authMsg = ref('')
const codeFor = ref(null)
const codeInput = ref('')
const codeError = ref('')
const codeBusy = ref(false)
const successMsg = ref('')
const account = ref(localStorage.getItem('bcu:account:v1') || '')
const accountPhone = ref(localStorage.getItem('bcu:account:phone') || '')
const origin = location.origin
const myTag = ref(null)
const authMode = ref('login')
const authOk = ref(false)
const regCode = ref('')
const regPassword = ref('')
const regPassword2 = ref('')
const resetCode = ref('')
const resetPassword = ref('')
const resetPassword2 = ref('')
const smsBusy = ref(false)
const smsCountdown = ref(0)
let smsTimer = null
const captchaOpen = ref(false)
const captchaIntro = ref(false)
const captcha = ref(null)
const captchaPurpose = ref('register')
const captchaX = ref(0)
const captchaBusy = ref(false)
const captchaFetching = ref(false)
const captchaError = ref('')
let captchaCheckTimer = null
const captchaBgLoaded = ref(false)
const captchaPieceLoaded = ref(false)
const captchaReady = computed(() => Boolean(captcha.value) && captchaBgLoaded.value && captchaPieceLoaded.value && !captchaFetching.value)
const captchaPiecePct = computed(() => {
  if (!captcha.value || !captcha.value.width) return 0
  return Math.max(1, Math.min(45, Number(captcha.value.pieceSize) / Number(captcha.value.width) * 100))
})
const captchaLeftPct = computed(() => {
  const value = Number(captchaX.value)
  if (!Number.isFinite(value)) return 0
  const ratio = Math.max(0, Math.min(1, value / 1000))
  return ratio * Math.max(0, 100 - captchaPiecePct.value)
})
const captchaTopPct = computed(() => {
  if (!captcha.value || !captcha.value.height) return 0
  return Number(captcha.value.pieceY) / Number(captcha.value.height) * 100
})
const captchaPieceRatio = computed(() => {
  if (!captcha.value || !captcha.value.width || !captcha.value.pieceSize) return 0.15625
  return Math.max(0.05, Math.min(0.5, Number(captcha.value.pieceSize) / Number(captcha.value.width)))
})
const captchaFillPct = computed(() => {
  const value = Number(captchaX.value)
  if (!Number.isFinite(value)) return 0
  const ratio = Math.max(0, Math.min(1, value / 1000))
  const piecePct = captchaPieceRatio.value * 100
  return piecePct / 2 + ratio * (100 - piecePct)
})

function setAuthMode(mode) {
  closeCaptcha()
  authMode.value = mode
  authMsg.value = ''
  authOk.value = false
  regCode.value = ''
  resetCode.value = ''
  regPassword.value = ''
  regPassword2.value = ''
  resetPassword.value = ''
  resetPassword2.value = ''
}

function startSmsCountdown() {
  if (smsTimer) clearInterval(smsTimer)
  smsCountdown.value = 60
  smsTimer = setInterval(() => {
    smsCountdown.value = Math.max(0, smsCountdown.value - 1)
    if (smsCountdown.value <= 0) {
      clearInterval(smsTimer)
      smsTimer = null
    }
  }, 1000)
}

function saveSession(r) {
  if (!r.token) throw new Error('登录服务正在升级，请刷新页面后重试')
  localStorage.setItem('bcu:account:v1', r.accountId)
  localStorage.setItem('bcu:account:token:v1', r.token)
  localStorage.setItem('bcu:account:phone', r.phone || phone.value.trim())
  account.value = r.accountId
  accountPhone.value = r.phone || phone.value.trim()
  clearApiCache()
}

function resetCaptchaState() {
  captcha.value = null
  captchaX.value = 0
  captchaError.value = ''
  captchaBgLoaded.value = false
  captchaPieceLoaded.value = false
}

function clearCaptchaIntro() {
  captchaIntro.value = false
}

function startCaptchaIntro() {
  clearCaptchaIntro()
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  captchaIntro.value = true
  return true
}

function preloadCaptchaImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('验证图片加载失败，请点“换一张”重试'))
    img.src = src
  })
}

function closeCaptcha() {
  captchaOpen.value = false
  captchaBusy.value = false
  captchaFetching.value = false
  cancelCaptchaCheck()
  clearCaptchaIntro()
  resetCaptchaState()
}

function onCaptchaInput() {
  if (captchaError.value) captchaError.value = ''
}

function cancelCaptchaCheck() {
  if (captchaCheckTimer) clearTimeout(captchaCheckTimer)
  captchaCheckTimer = null
}

function onCaptchaChange() {
  cancelCaptchaCheck()
  captchaCheckTimer = setTimeout(() => {
    captchaCheckTimer = null
    submitCaptcha()
  }, 150)
}

function captchaSourceMatches(event) {
  if (!captcha.value || !event || !event.target) return false
  const src = event.target.getAttribute('src') || ''
  return src === captcha.value.background || src === captcha.value.piece
}

function captchaImageFailed(event) {
  if (!captchaSourceMatches(event)) return
  captchaError.value = '验证图片加载失败，请点“换一张”重试'
}

function onCaptchaBgLoad(event) {
  if (captcha.value && event && event.target && event.target.getAttribute('src') === captcha.value.background) {
    captchaBgLoaded.value = true
  }
}

function onCaptchaPieceLoad(event) {
  if (captcha.value && event && event.target && event.target.getAttribute('src') === captcha.value.piece) {
    captchaPieceLoaded.value = true
  }
}

async function sendCodeNow(purpose, extra = {}) {
  const p = phone.value.trim()
  const r = await api.accountSendCode({ phone: p, purpose, ...extra })
  authMsg.value = r.message || '验证码已发送'
  authOk.value = true
  startSmsCountdown()
  return r
}

async function loadCaptcha(purpose) {
  const p = phone.value.trim()
  const r = await api.accountCaptcha({ phone: p, purpose })
  if (r && r.disabled) {
    await sendCodeNow(purpose)
    return
  }
  if (!r || !r.id) throw new Error('人机验证加载失败，请重新获取')
  captchaPurpose.value = purpose
  captcha.value = r
  captchaX.value = 0
  captchaError.value = ''
  captchaBgLoaded.value = false
  captchaPieceLoaded.value = false
  captchaOpen.value = true
  const showIntro = startCaptchaIntro()
  if (showIntro) {
    const startedAt = Date.now()
    let loaded = true
    try {
      await Promise.all([
        preloadCaptchaImage(r.background),
        preloadCaptchaImage(r.piece)
      ])
    } catch (e) {
      loaded = false
      captchaError.value = e.message || '验证图片加载失败，请点“换一张”重试'
    }
    const remaining = Math.max(0, 1300 - (Date.now() - startedAt))
    if (remaining) await new Promise(resolve => setTimeout(resolve, remaining))
    if (!captchaOpen.value || !captcha.value || captcha.value.id !== r.id) return
    if (loaded) {
      captchaBgLoaded.value = true
      captchaPieceLoaded.value = true
    }
    captchaIntro.value = false
  }
}

async function sendSmsCode(purpose) {
  authMsg.value = ''
  authOk.value = false
  const p = phone.value.trim()
  if (!/^\d{11}$/.test(p)) {
    authMsg.value = '请输入 11 位手机号'
    return
  }
  if (smsBusy.value || smsCountdown.value > 0) return
  smsBusy.value = true
  try {
    await loadCaptcha(purpose)
  } catch (e) {
    if (e && e.body && e.body.captcha) {
      authMsg.value = e.message || '人机验证未通过'
    } else {
      authMsg.value = e.message || '验证码发送失败'
    }
  } finally {
    smsBusy.value = false
  }
}

async function refreshCaptcha(notice = '') {
  if (!captchaPurpose.value || captchaBusy.value || captchaFetching.value) return
  captchaFetching.value = true
  cancelCaptchaCheck()
  clearCaptchaIntro()
  captchaError.value = typeof notice === 'string' ? notice : ''
  try {
    const r = await api.accountCaptcha({ phone: phone.value.trim(), purpose: captchaPurpose.value })
    if (r && r.disabled) {
      closeCaptcha()
      try {
        await sendCodeNow(captchaPurpose.value)
      } catch (e) {
        authMsg.value = e.message || '验证码发送失败'
        authOk.value = false
      }
      return
    }
    if (!r || !r.id) throw new Error('人机验证加载失败，请换一张')
    captcha.value = r
    captchaX.value = 0
    captchaBgLoaded.value = false
    captchaPieceLoaded.value = false
  } catch (e) {
    closeCaptcha()
    authMsg.value = e.message || '人机验证加载失败，请重新获取'
    authOk.value = false
  } finally {
    captchaFetching.value = false
  }
}

async function submitCaptcha() {
  if (!captcha.value || captchaBusy.value || !captchaReady.value || captchaIntro.value) return
  cancelCaptchaCheck()
  captchaBusy.value = true
  captchaError.value = ''
  try {
    await sendCodeNow(captchaPurpose.value, {
      captchaId: captcha.value.id,
      captchaX: Number(captchaX.value) / 1000
    })
    closeCaptcha()
  } catch (e) {
    if (e && e.body && e.body.captcha) {
      if (e.body.refresh) {
        captchaBusy.value = false
        await refreshCaptcha('没对齐，已自动换一张，再试一次')
        return
      }
      captchaError.value = e.message || '拼图位置不对，请再试一次'
    } else {
      closeCaptcha()
      authMsg.value = e.message || '验证码发送失败'
      authOk.value = false
    }
  } finally {
    captchaBusy.value = false
  }
}

async function registerAccount() {
  authMsg.value = ''
  authOk.value = false
  if (!/^\d{11}$/.test(phone.value.trim())) {
    authMsg.value = '请输入 11 位手机号'
    return
  }
  if (!/^\d{6}$/.test(regCode.value.trim())) {
    authMsg.value = '请输入 6 位短信验证码'
    return
  }
  if (regPassword.value.length < 8) {
    authMsg.value = '密码至少 8 位'
    return
  }
  if (regPassword.value !== regPassword2.value) {
    authMsg.value = '两次输入的密码不一致'
    return
  }
  try {
    const r = await api.accountRegister({
      phone: phone.value.trim(),
      code: regCode.value.trim(),
      password: regPassword.value
    })
    saveSession(r)
    regPassword.value = ''
    regPassword2.value = ''
    regCode.value = ''
    password.value = ''
    authMode.value = 'login'
    authMsg.value = ''
    await load(true)
  } catch (e) {
    authMsg.value = e.message || '注册失败'
  }
}

async function resetAccountPassword() {
  authMsg.value = ''
  authOk.value = false
  if (!/^\d{11}$/.test(phone.value.trim())) {
    authMsg.value = '请输入 11 位手机号'
    return
  }
  if (!/^\d{6}$/.test(resetCode.value.trim())) {
    authMsg.value = '请输入 6 位短信验证码'
    return
  }
  if (resetPassword.value.length < 8) {
    authMsg.value = '新密码至少 8 位'
    return
  }
  if (resetPassword.value !== resetPassword2.value) {
    authMsg.value = '两次输入的密码不一致'
    return
  }
  try {
    await api.accountResetPassword({
      phone: phone.value.trim(),
      code: resetCode.value.trim(),
      password: resetPassword.value
    })
    resetPassword.value = ''
    resetPassword2.value = ''
    resetCode.value = ''
    password.value = ''
    authMode.value = 'login'
    authMsg.value = '密码已重置，请用新密码登录'
    authOk.value = true
  } catch (e) {
    authMsg.value = e.message || '重置密码失败'
  }
}

function authExpired() {
  closeCaptcha()
  account.value = ''
  accountPhone.value = ''
  phone.value = ''
  password.value = ''
  authMode.value = 'login'
  authOk.value = false
  authMsg.value = '登录状态已过期，请重新登录'
  load(true)
}
onMounted(() => {
  window.addEventListener('bcu:auth-expired', authExpired)
  load()
})
onUnmounted(() => {
  window.removeEventListener('bcu:auth-expired', authExpired)
  if (smsTimer) clearInterval(smsTimer)
  if (captchaCheckTimer) clearTimeout(captchaCheckTimer)
})
async function load(silent = false) {
  if (!silent) loading.value = true
  claimsLoading.value = true
  const itemTask = api.mine().then((list) => {
    if (Array.isArray(list)) items.value = list
  }).catch(() => {}).finally(() => { if (!silent) loading.value = false })
  const claimTask = api.claims().then((cs) => {
    claims.value = cs.received || []
    sentClaims.value = cs.sent || []
  }).catch(() => {}).finally(() => { claimsLoading.value = false })
  const tagTask = api.myTags().then((tags) => {
    myTag.value = Array.isArray(tags) && tags.length ? tags[0] : null
  }).catch(() => {})
  const noticeTask = api.notices().then((data) => {
    noticeItems.value = (data.items || []).slice(0, 20)
  }).catch(() => {})
  await Promise.allSettled([itemTask, claimTask, tagTask, noticeTask])
}
async function login() {
  authMsg.value = ''
  authOk.value = false
  try {
    const r = await api.accountLogin({ phone: phone.value.trim(), password: password.value })
    saveSession(r)
    password.value = ''
    authMode.value = 'login'
    authMsg.value = ''
    await load(true)
  } catch (e) {
    authMsg.value = e.message || '登录失败'
  }
}
async function logout() {
  try { await api.accountLogout() } catch (_) {}
  closeCaptcha()
  localStorage.removeItem('bcu:account:v1')
  localStorage.removeItem('bcu:account:token:v1')
  localStorage.removeItem('bcu:account:phone')
  clearApiCache()
  account.value = ''
  accountPhone.value = ''
  phone.value = ''
  password.value = ''
  authMode.value = 'login'
  authOk.value = false
  authMsg.value = ''
  load(true)
}
function maskPhone(p) {
  const s = String(p || '')
  if (s.length < 7) return s
  return s.slice(0, 3) + '****' + s.slice(-4)
}
async function withdraw(it) {
  if (!confirm('确定撤回删除「' + it.title + '」？')) return
  try {
    await api.remove(it.id)
    await load(true)
  } catch (e) {
    authMsg.value = e.message || '撤回失败'
  }
}
async function cancelMyTag() {
  if (!confirm('确定注销拾光码？注销后别人扫码会显示此码已注销，不能再给你发消息。')) return
  try {
    await api.deleteTag()
    myTag.value = null
  } catch (e) {
    authMsg.value = e.message || '注销失败'
  }
}

async function actClaim(c, status) {
  if (status === 'rejected' && !window.confirm('确定拒绝这条申请吗？')) return
  try {
    if (c.itemType === 'help') await api.helpClaimAction(c.id, { status })
    else await api.claimAction(c.id, { status })
    await load(true)
  } catch (e) {
    authMsg.value = e.message || '操作失败'
  }
}

async function completeClaim(c) {
  successMsg.value = ''
  if (c.itemType === 'help') {
    try {
      await api.helpClaimComplete(c.id)
      successMsg.value = isDonation(c) ? '已完成捐赠' : '已完成帮助'
      await load(true)
    } catch (e) {
      authMsg.value = e.message || '确认失败'
    }
    return
  }
  try {
    await api.claimComplete(c.id, { code: '' })
    c.status = 'completed'
    if (c.itemId) {
      const item = items.value.find((x) => x.id === c.itemId)
      if (item) item.status = 'closed'
    }
    successMsg.value = '已确认归还，该招领已结束'
    await load(true)
  } catch (e) {
    authMsg.value = e.message || '确认失败'
  }
}

async function submitCode() {
  if (!codeFor.value) return
  if (!/^\d{4,6}$/.test(codeInput.value.trim())) {
    codeError.value = '请输入 4~6 位取件码'
    return
  }
  codeBusy.value = true
  codeError.value = ''
  try {
    const done = codeFor.value
    await api.claimComplete(done.id, { code: codeInput.value.trim() })
    done.status = 'completed'
    if (done.itemId) {
      const item = items.value.find((x) => x.id === done.itemId)
      if (item) item.status = 'closed'
    }
    successMsg.value = '已确认归还，该招领已结束'
    codeFor.value = null
    codeInput.value = ''
    codeError.value = ''
    await load(true)
  } catch (e) {
    codeError.value = e.message || '取件码不正确'
  } finally {
    codeBusy.value = false
  }
}

function claimStatus(s) {
  return ({ pending: '待确认', accepted: '已通过', completed: '已完成', rejected: '已拒绝', need_more: '待补充', closed: '已结束' })[s] || s
}
function isDonation(c) {
  return c && (c.helpCat === 'help_donate' || c.helpIsDonation)
}
function claimLabel(c) {
  if (c.itemType === 'help') return isDonation(c) ? '爱心捐赠 · 赠与申请' : ('爱心求助 · ' + (c.kind === 'help' ? '帮忙申请' : '求助'))
  if (c.kind === 'found') return '失物招领 · 捡到线索'
  if (c.itemType === 'lost') return '失物招领 · 寻物启事'
  return '失物招领 · 认领申请'
}
function noticeLabel(n) {
  if (n.itemType === 'help') return '爱心求助 · 申请'
  if (n.type === 'pickup' || n.reportId || n.report) return '拾光码 · 扫码上报'
  if (n.type === 'match') return '失物招领 · 匹配提醒'
  if (n.type === 'claim' || n.type === 'accepted' || n.type === 'rejected' || n.type === 'done' || n.type === 'need_more') {
    return n.itemType === 'lost' ? '失物招领 · 寻物启事' : '失物招领 · 认领申请'
  }
  return '系统提醒'
}
function openNotice(n) {
  if (n?.id) sessionStorage.setItem('bcu:focusNotice', n.id)
  emit('nav', 'notices')
}
function openClaim(c) {
  if (c?.id) sessionStorage.setItem('bcu:focusClaim', c.id)
  emit('nav', 'notices')
}
function claimVerdict(c) {
  if (!c) return '暂无参考'
  if (c.verdict === 'mismatch') return '差异较大'
  if (c.verdict === 'unclear') return '建议核对'
  const n = Number(c.confidence)
  if (!Number.isFinite(n) || n <= 0) return '暂无参考'
  if (n >= 80) return '相似度较高'
  if (n >= 60) return '建议核对'
  return '相似度较低'
}
function claimConfidence(c) {
  const n = Number(c?.confidence) || 0
  if (c?.verdict === 'mismatch') return Math.min(n, 20)
  if (c?.verdict === 'unclear') return Math.min(n, 55)
  if (/无关|不一致|不符|对不上|不属于/.test(String(c?.reason || ''))) return Math.min(n, 20)
  return n
}
function status(x) {
  return ({ pending: '审核中', approved: '进行中', rejected: '未通过', closed: '已结束', claimed: '进行中', removed: '已下架' })[x.status] || x.status
}
function fmt(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function scrollToSection(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

function openAnnouncements() {
  window.location.href = location.pathname + '?view=announcements'
}
</script>

<template>
  <section class="screen active" id="screen-mine">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'home')">‹</div>
      <div class="t">我的发布</div>
      <button type="button" class="btn" @click="$emit('publish', 'lost')">发布</button>
    </div>

    <div class="scroll mine-body">
      <div class="mine-title"><h1>我的</h1><p>我的发布 / 认领 / 通知</p></div>

      <div v-if="!account" class="mine-login">
        <div class="mine-sms-warn">
          <b>短信显示“恒创联众”是正常的</b>
          <ul>
            <li>验证码短信由阿里云号码认证服务发送；个人站点无法自定义短信签名，所以显示平台签名，不是“拾光里”。</li>
            <li>这不是诈骗，也不是账号被盗。短信只包含验证码、5 分钟有效期和保密提示，不含密码、物品信息或账号资料。</li>
            <li>我们只用手机号做账号验证，不会用于营销，也不会提供给无关第三方。</li>
            <li>没收到请先检查垃圾短信/拦截短信，60 秒后可重发；没操作却收到验证码，说明可能有人误填了你的手机号，请不要把验证码告诉任何人，没有验证码无法完成注册。</li>
          </ul>
        </div>
        <template v-if="authMode === 'login'">
          <div class="mine-login-head"><b>登录后管理你的发布</b><span>使用手机号和密码登录</span></div>
          <div class="mine-login-row">
            <input v-model="phone" inputmode="numeric" maxlength="20" placeholder="手机号" autocomplete="off">
            <input v-model="password" type="password" maxlength="64" placeholder="密码" autocomplete="current-password">
          </div>
          <button type="button" class="mine-primary" @click="login">登录</button>
          <div class="mine-auth-links">
            <button type="button" @click="setAuthMode('register')">注册新账号</button>
            <button type="button" @click="setAuthMode('reset')">忘记密码</button>
          </div>
        </template>

        <template v-else-if="authMode === 'register'">
          <div class="mine-login-head"><b>注册新账号</b><span>需要短信验证，密码至少 8 位</span></div>
          <div class="mine-login-row single">
            <input v-model="phone" inputmode="numeric" maxlength="20" placeholder="手机号" autocomplete="off">
          </div>
          <div class="mine-code-row">
            <input v-model="regCode" inputmode="numeric" maxlength="6" placeholder="6 位短信验证码" autocomplete="one-time-code">
            <button type="button" class="mine-code-btn" :disabled="smsBusy || smsCountdown > 0" @click="sendSmsCode('register')">
              {{ smsCountdown > 0 ? smsCountdown + 's' : (smsBusy ? '加载中…' : '获取验证码') }}
            </button>
          </div>
          <div class="mine-login-row">
            <input v-model="regPassword" type="password" maxlength="64" placeholder="设置密码（至少 8 位）" autocomplete="new-password">
            <input v-model="regPassword2" type="password" maxlength="64" placeholder="确认密码" autocomplete="new-password">
          </div>
          <button type="button" class="mine-primary" @click="registerAccount">注册</button>
          <div class="mine-auth-links single">
            <button type="button" @click="setAuthMode('login')">返回登录</button>
          </div>
        </template>

        <template v-else>
          <div class="mine-login-head"><b>找回密码</b><span>通过短信验证码重置密码</span></div>
          <div class="mine-login-row single">
            <input v-model="phone" inputmode="numeric" maxlength="20" placeholder="注册手机号" autocomplete="off">
          </div>
          <div class="mine-code-row">
            <input v-model="resetCode" inputmode="numeric" maxlength="6" placeholder="6 位短信验证码" autocomplete="one-time-code">
            <button type="button" class="mine-code-btn" :disabled="smsBusy || smsCountdown > 0" @click="sendSmsCode('reset')">
              {{ smsCountdown > 0 ? smsCountdown + 's' : (smsBusy ? '加载中…' : '获取验证码') }}
            </button>
          </div>
          <div class="mine-login-row">
            <input v-model="resetPassword" type="password" maxlength="64" placeholder="新密码（至少 8 位）" autocomplete="new-password">
            <input v-model="resetPassword2" type="password" maxlength="64" placeholder="确认新密码" autocomplete="new-password">
          </div>
          <button type="button" class="mine-primary" @click="resetAccountPassword">重置密码</button>
          <div class="mine-auth-links single">
            <button type="button" @click="setAuthMode('login')">返回登录</button>
          </div>
        </template>

        <div v-if="authMsg" :class="authOk ? 'mine-auth-ok' : 'mine-error'">{{ authMsg }}</div>
        <p class="mine-login-note">浏览不需要登录；发布、认领和拾光码需要登录。</p>
      </div>

      <template v-else>
        <div class="mine-profile">
          <div class="mine-profile-top">
            <div class="mine-avatar">我</div>
            <div class="mine-profile-copy"><b>拾光里同学</b><span>北城校园 · {{ maskPhone(accountPhone) }}</span></div>
            <button type="button" class="mine-logout" @click="logout">退出</button>
          </div>
          <div class="mine-stats">
            <div><b>{{ items.length }}</b><span>我的发布</span></div>
            <div><b>{{ lostClaims.length + helpClaims.length }}</b><span>我的认领</span></div>
            <div><b>{{ sentClaims.length }}</b><span>我发出的</span></div>
          </div>
        </div>

        <div class="mine-menu">
          <button type="button" @click="$emit('nav', 'myposts')"><i class="mmi" v-html="UI_ICONS.doc"></i><span>我的发布</span><em>{{ items.length }} ›</em></button>
          <button type="button" @click="$emit('nav', 'myclaims')"><i class="mmi" v-html="UI_ICONS.heart"></i><span>我的认领</span><em>{{ lostClaims.length + helpClaims.length }} ›</em></button>
          <button type="button" @click="$emit('nav', 'notices')"><i class="mmi" v-html="UI_ICONS.bell"></i><span>公告通知</span><em>{{ noticeItems.length }} ›</em></button>
          <button type="button" @click="$emit('nav', 'guide')"><i class="mmi" v-html="UI_ICONS.book"></i><span>校园指南</span><em>›</em></button>
        </div>

        <div class="mine-menu">
          <button type="button" @click="$emit('nav', 'tag')"><i class="mmi" v-html="UI_ICONS.grid"></i><span>拾光码</span><em>›</em></button>
          <button type="button" @click="$emit('nav', 'detective')"><i class="mmi" v-html="UI_ICONS.search"></i><span>寻物侦探</span><em>›</em></button>
          <button type="button" @click="$emit('nav', 'legacy', 'about')"><i class="mmi" v-html="UI_ICONS.settings"></i><span>设置</span><em>›</em></button>
        </div>

        <p class="mine-foot">拾光里 · 公益 / 不收费 / 不交易</p>
      </template>

      <div v-if="captchaOpen && captcha" class="mine-captcha-mask" @click.self="captchaBusy || captchaFetching ? null : closeCaptcha()">
        <div class="mine-captcha-card" :style="{ '--captcha-piece-ratio': captchaPieceRatio }" role="dialog" aria-modal="true" aria-label="拾光里人机验证">
          <button type="button" class="mine-captcha-close" :disabled="captchaBusy || captchaFetching" aria-label="关闭人机验证" @click="closeCaptcha">×</button>
          <div class="mine-captcha-intro-orbit" :class="{ 'is-corner': !captchaIntro }" aria-hidden="true">
            <svg class="mine-captcha-intro-logo" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="78" fill="none" stroke="#e8cd8e" stroke-width="3"></circle>
              <path d="M34 116 C52 178 148 178 166 116" fill="none" stroke="#e8cd8e" stroke-width="4.5" stroke-linecap="round"></path>
              <path d="M47 106 C60 158 140 158 153 106" fill="none" stroke="#e8cd8e" stroke-width="3.8" stroke-linecap="round"></path>
              <path d="M60 96 C70 138 130 138 140 96" fill="none" stroke="#e8cd8e" stroke-width="3" stroke-linecap="round"></path>
              <path d="M100 30 L108 70 L148 78 L108 86 L100 126 L92 86 L52 78 L92 70 Z" fill="#f4deaa"></path>
              <circle cx="160" cy="56" r="4" fill="#e8cd8e"></circle>
            </svg>
            <i class="mine-captcha-intro-particle p1"></i>
            <i class="mine-captcha-intro-particle p2"></i>
            <i class="mine-captcha-intro-particle p3"></i>
          </div>
          <div v-if="captchaIntro" class="mine-captcha-intro" aria-live="polite">
            <div class="mine-captcha-intro-brand">拾光里</div>
            <div class="mine-captcha-intro-title">欢迎来到人机验证</div>
            <div class="mine-captcha-intro-sub">正在准备拼图</div>
            <div class="mine-captcha-intro-dots" aria-hidden="true"><i></i><i></i><i></i></div>
          </div>
          <template v-else>
            <div class="mine-captcha-puzzle-content">
            <div class="mine-captcha-eyebrow">拾光人机验证</div>
            <h3>拼回一粒拾光</h3>
            <p class="mine-captcha-sub">拖到缺口位置后松开，松手即自动验证并发送验证码。</p>
            <div class="mine-captcha-stage" :style="{ aspectRatio: captcha.width + ' / ' + captcha.height }">
              <img class="mine-captcha-bg" :src="captcha.background" alt="" draggable="false" @load="onCaptchaBgLoad" @error="captchaImageFailed">
              <img class="mine-captcha-piece" :src="captcha.piece" alt="" draggable="false" :style="{ left: captchaLeftPct + '%', top: captchaTopPct + '%', width: captchaPiecePct + '%' }" @load="onCaptchaPieceLoad" @error="captchaImageFailed">
            </div>
            <input class="mine-captcha-range" type="range" min="0" max="1000" step="1" v-model.number="captchaX" :style="{ '--captcha-fill': captchaFillPct + '%' }" :disabled="captchaBusy || !captchaReady" aria-label="拖动拼图滑块" @input="onCaptchaInput" @change="onCaptchaChange">
            <div class="mine-captcha-row">
              <span>拖到缺口，松开即验证</span>
              <button type="button" class="mine-captcha-refresh" :disabled="captchaBusy || captchaFetching" @click="refreshCaptcha">换一张</button>
            </div>
            <div v-if="captchaError" class="mine-captcha-error">{{ captchaError }}</div>
            <div v-if="!captchaReady && !captchaError && !captchaFetching" class="mine-captcha-loading">正在加载验证图片…</div>
            <div class="mine-captcha-status-row">
              <span class="mine-captcha-status" aria-live="polite">
                <i v-if="captchaBusy" class="mine-captcha-spinner" aria-hidden="true"></i>
                {{ captchaBusy ? '正在验证并发送…' : (captchaFetching ? '正在换一张…' : '松开后自动验证') }}
              </span>
              <button type="button" class="mine-captcha-cancel" :disabled="captchaBusy || captchaFetching" @click="closeCaptcha">取消</button>
            </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.form-item input {
  width: 100%;
  box-sizing: border-box;
  background: #faf9f7;
  border: 1px solid #f1efea;
  border-radius: 10px;
  padding: 9px 10px;
  font-family: inherit;
  font-size: 11px;
  color: var(--ink);
}
</style>


<style scoped>
.tag-mine { background:#fff; border:1px solid #efebe5; border-radius:12px; padding:10px 12px; margin-bottom:10px; }
.tm-head { display:flex; align-items:center; justify-content:space-between; }
.tm-head b { font-size:12px; color:#2a5641; }
.tm-dot { font-size:9px; color:#2F7D46; background:#EAF7EE; border-radius:99px; padding:3px 6px; }
.tm-code { font-size:18px; font-weight:700; letter-spacing:.12em; color:#244d3a; margin:5px 0 2px; }
.tm-meta { font-size:10.5px; color:#667970; line-height:1.6; }
.tm-warn { font-size:9.5px; color:#A97A00; background:#FFF8E8; border-radius:7px; padding:6px 7px; margin-top:7px; line-height:1.6; }
.tm-cancel { width:100%; margin-top:7px; border:1px solid #F3CFCF; background:#FDF2F2; color:#A12F2F; border-radius:8px; padding:7px; font-family:inherit; font-size:10px; }
.tm-create { margin-top:7px; border:0; background:linear-gradient(135deg,#244d3a,#3c7359); color:#fff; border-radius:8px; padding:8px 12px; font-family:inherit; font-size:10.5px; }
.empty-tag .tm-meta { margin-bottom:2px; }
</style>



<style scoped>
.tm-qr { width:112px; height:112px; display:block; margin:8px auto 4px; border-radius:8px; }
</style>


<style scoped>
.code-box { margin-top:7px; padding:8px; background:#fcfcfb; border:1px solid #efebe5; border-radius:9px; display:flex; flex-wrap:wrap; gap:6px; }
.code-box input { flex:1; min-width:140px; border:1px solid #ebe7e0; border-radius:8px; padding:8px; font-family:inherit; font-size:11px; }
.code-box .btn { width:auto; flex:0 0 auto; padding:8px 10px; }
</style>


<style scoped>
.claim-ai-line { margin-top:3px; font-size:9.5px; color:#244d3a; background:#f9f8f6; border-radius:5px; padding:3px 5px; display:inline-block; }
</style>





<style scoped>
.success-line { margin:10px 0; padding:8px 10px; background:#EAF7EE; border:1px solid #CFE8D6; color:#2F7D46; border-radius:8px; font-size:11px; }
</style>


<style scoped>
.claim-hint { margin-top:5px; padding:6px 8px; border-radius:7px; font-size:9px; line-height:1.6; }
.claim-hint.hint-strong { background:#EEF8F1; border:1px solid #CFE8D7; color:#2F6B45; }
.claim-hint.hint-weak { background:#faf9f7; border:1px solid #e8e6e2; color:#80958b; }
</style>








<style scoped>
.claim-click { cursor:pointer; transition:background .15s; }
.claim-click:hover { background:#fcfcfb; }
.mtype { display:inline-block; margin-top:4px; font-size:8px; color:#244d3a; background:#f4f2ef; border-radius:4px; padding:1px 5px; }
</style>

<style scoped>
.mine-body { padding-top: 8px !important; padding-bottom: 96px !important; }
.mine-title h1 { margin: 0; color: #243b30; font-size: 27px; font-weight: 800; letter-spacing: .2px; }
.mine-title p { margin: 4px 0 0; color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }

.mine-login { margin-top: 13px; border-radius: 16px; background: #fff; border: 1px solid #f2f0ed; padding: 16px; box-shadow: 0 10px 24px rgba(41,76,60,.05); }
.mine-sms-warn { margin: -2px 0 13px; padding: 10px 11px; border-radius: 11px; background: #faf8f6; border: 1px solid #ede9e2; }
.mine-sms-warn b { display: block; color: #32624c; font-size: 10px; }
.mine-sms-warn ul { margin: 5px 0 0; padding-left: 14px; }
.mine-sms-warn li { margin: 3px 0; color: #628173; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.55; }
.mine-login-head b { display: block; color: #243b30; font-size: 14px; }
.mine-login-head span { display: block; margin-top: 4px; color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.mine-login-row { display: flex; gap: 7px; margin-top: 13px; }
.mine-login-row input { width: 50%; height: 38px; border-radius: 9px; border: 1px solid #ebe8e3; background: #fbfaf8; padding: 0 10px; font-family: inherit; font-size: 10px; color: #243b30; }
.mine-primary { width: 100%; height: 39px; border: 0; border-radius: 10px; background: #3b7158; color: #fff; font-family: inherit; font-size: 11px; font-weight: 700; margin-top: 10px; cursor: pointer; }
.mine-error { margin: 7px 0 0; color: #c05c56; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-auth-ok { margin: 7px 0 0; color: #2F7D46; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-login-note { margin: 9px 0 0; color: #a7bdb3; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.5; }
.mine-login-row.single input { width: 100%; }
.mine-code-row { display: flex; gap: 7px; margin-top: 10px; }
.mine-code-row input { flex: 1; height: 38px; border-radius: 9px; border: 1px solid #ebe8e3; background: #fbfaf8; padding: 0 10px; font-family: inherit; font-size: 10px; color: #243b30; min-width: 0; }
.mine-code-btn { flex: 0 0 auto; height: 38px; padding: 0 12px; border: 1px solid #cee3d9; border-radius: 9px; background: #f7f5f2; color: #4c886c; font-family: inherit; font-size: 10px; font-weight: 700; cursor: pointer; }
.mine-code-btn:disabled { opacity: .55; cursor: default; }
.mine-auth-links { display: flex; justify-content: space-between; margin-top: 10px; }
.mine-auth-links.single { justify-content: center; }
.mine-auth-links button { border: 0; background: transparent; padding: 0; color: #5e9d80; font-family: inherit; font-size: 10px; cursor: pointer; }
.mine-captcha-mask { position: fixed; inset: 0; z-index: 20000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(23,49,37, .66); animation: captchaMaskIn .22s ease-out both; }
.mine-captcha-card { position: relative; --stage-w: min(320px, calc(100vw - 70px)); --captcha-thumb-size: calc(var(--stage-w) * var(--captcha-piece-ratio, .15625)); width: min(360px, 100%); min-height: min(420px, calc(100vh - 32px)); max-height: calc(100vh - 32px); overflow-y: auto; background: #fff; border: 1px solid #ece8e2; border-radius: 18px; padding: 18px; box-shadow: 0 24px 70px rgba(22,50,37, .34); color: #243b30; animation: captchaCardIn .28s cubic-bezier(.2, .8, .2, 1) both; }
.mine-captcha-close { position: absolute; right: 10px; top: 7px; z-index: 3; width: 30px; height: 30px; border: 0; background: transparent; color: #90a39a; font-size: 21px; line-height: 1; cursor: pointer; }
.mine-captcha-puzzle-content { animation: captchaPuzzleReveal .35s .78s both; }
.mine-captcha-eyebrow { color: #b08a4d; font-size: 9px; letter-spacing: .14em; text-align: center; }
.mine-captcha-card h3 { margin: 6px 0 0; text-align: center; color: #2a5641; font-size: 18px; letter-spacing: .04em; }
.mine-captcha-sub { margin: 5px 0 12px; text-align: center; color: #869c92; font-size: 10px; line-height: 1.6; }
.mine-captcha-stage { position: relative; width: var(--stage-w); max-width: none; margin: 0 auto; overflow: hidden; border: 1px solid #e8e4dc; border-radius: 12px; background: #f5f3f0; animation: captchaStageIn .42s cubic-bezier(.2, .8, .2, 1) both; }
.mine-captcha-bg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: fill; pointer-events: none; user-select: none; }
.mine-captcha-piece { position: absolute; display: block; height: auto; pointer-events: none; user-select: none; filter: drop-shadow(0 2px 4px rgba(22,49,37, .24)); }
.mine-captcha-range { -webkit-appearance: none; appearance: none; display: block; width: var(--stage-w); height: var(--captcha-thumb-size); margin: 10px auto 0; padding: 0; background: transparent; cursor: pointer; }
.mine-captcha-range:focus { outline: none; }
.mine-captcha-range:focus-visible { outline: 2px solid rgba(82,154,120, .45); outline-offset: 2px; border-radius: 10px; }
.mine-captcha-range::-webkit-slider-runnable-track { width: 100%; height: 10px; border-radius: 999px; background: linear-gradient(90deg, #4c8f70 0, #4d866b var(--captcha-fill, 0%), #efebe5 var(--captcha-fill, 0%), #efebe5 100%); }
.mine-captcha-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; box-sizing: border-box; width: var(--captcha-thumb-size); height: var(--captcha-thumb-size); margin-top: calc((10px - var(--captcha-thumb-size)) / 2); border: 0; border-radius: 0; background: url('../assets/captcha-handle.png') center / contain no-repeat; filter: drop-shadow(0 3px 6px rgba(24,51,38, .26)); cursor: grab; }
.mine-captcha-range:active::-webkit-slider-thumb { cursor: grabbing; }
.mine-captcha-range::-moz-range-track { height: 10px; border-radius: 999px; background: #efebe5; }
.mine-captcha-range::-moz-range-progress { height: 10px; border-radius: 999px; background: linear-gradient(90deg, #4c8f70, #4d866b); }
.mine-captcha-range::-moz-range-thumb { box-sizing: border-box; width: var(--captcha-thumb-size); height: var(--captcha-thumb-size); border: 0; border-radius: 0; background: url('../assets/captcha-handle.png') center / contain no-repeat; filter: drop-shadow(0 3px 6px rgba(24,51,38, .26)); cursor: grab; }
.mine-captcha-range:disabled { opacity: .58; cursor: default; }
.mine-captcha-row { display: flex; align-items: center; justify-content: space-between; width: var(--stage-w); margin: 4px auto 0; color: #90a39a; font-size: 9px; }
.mine-captcha-refresh { border: 0; background: transparent; padding: 3px 0; color: #5e9d80; font-family: inherit; font-size: 9px; cursor: pointer; }
.mine-captcha-refresh:disabled { opacity: .5; cursor: default; }
.mine-captcha-error { width: var(--stage-w); margin: 8px auto 0; color: #c05c56; font-size: 9.5px; text-align: center; }
.mine-captcha-loading { width: var(--stage-w); margin: 8px auto 0; color: #90a39a; font-size: 9.5px; text-align: center; }
.mine-captcha-status-row { display: flex; align-items: center; justify-content: space-between; width: var(--stage-w); margin: 9px auto 0; }
.mine-captcha-status { display: inline-flex; align-items: center; gap: 6px; color: #869c92; font-size: 9.5px; line-height: 1.4; }
.mine-captcha-spinner { width: 11px; height: 11px; border: 2px solid #cfe4da; border-top-color: #4c8f70; border-radius: 50%; animation: captchaSpin .7s linear infinite; }
.mine-captcha-cancel { border: 0; background: transparent; padding: 4px 0; color: #5e9d80; font-family: inherit; font-size: 9px; cursor: pointer; }
.mine-captcha-cancel:disabled, .mine-captcha-close:disabled { opacity: .55; cursor: default; }
.mine-captcha-intro { min-height: 384px; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 248px 0 0; text-align: center; animation: captchaIntroIn .3s ease-out both; }
.mine-captcha-intro-orbit { position: absolute; left: 50%; top: 50%; z-index: 2; width: 116px; height: 116px; transform: translate(-50%, -50%); pointer-events: none; transition: left .85s cubic-bezier(.2, .8, .2, 1), top .85s cubic-bezier(.2, .8, .2, 1), width .85s cubic-bezier(.2, .8, .2, 1), height .85s cubic-bezier(.2, .8, .2, 1); }
.mine-captcha-intro-orbit.is-corner { left: 34px; top: 30px; width: 46px; height: 46px; }
.mine-captcha-intro-logo { position: absolute; left: 50%; top: 50%; width: 92px; height: 92px; transform: translate(-50%, -50%); filter: drop-shadow(0 0 14px rgba(231, 204, 143, .42)); animation: captchaStarPulse 1.7s ease-in-out infinite; transition: width .85s cubic-bezier(.2, .8, .2, 1), height .85s cubic-bezier(.2, .8, .2, 1), opacity .35s ease; }
.mine-captcha-intro-orbit.is-corner .mine-captcha-intro-logo { width: 38px; height: 38px; animation: none; opacity: .95; }
.mine-captcha-intro-particle { position: absolute; width: 5px; height: 5px; border-radius: 50%; background: #e6c98f; box-shadow: 0 0 10px rgba(230, 201, 143, .65); animation: captchaParticle 1.9s ease-in-out infinite; transition: opacity .25s ease; }
.mine-captcha-intro-particle.p1 { left: 12px; top: 26px; animation-delay: .1s; }
.mine-captcha-intro-particle.p2 { right: 15px; top: 34px; width: 4px; height: 4px; animation-delay: .5s; }
.mine-captcha-intro-particle.p3 { left: 55px; bottom: 3px; width: 3px; height: 3px; animation-delay: .8s; }
.mine-captcha-intro-orbit.is-corner .mine-captcha-intro-particle { opacity: 0; animation: none; }
.mine-captcha-intro-brand { margin-top: 2px; color: #2a5641; font-size: 13px; font-weight: 700; letter-spacing: .28em; text-indent: .28em; animation: captchaIntroText .5s .1s both; }
.mine-captcha-intro-title { margin-top: 8px; color: #2a5641; font-size: 19px; font-weight: 800; letter-spacing: .06em; animation: captchaIntroText .5s .16s both; }
.mine-captcha-intro-sub { margin-top: 8px; color: #90a39a; font-size: 10px; letter-spacing: .05em; animation: captchaIntroText .5s .24s both; }
.mine-captcha-intro-dots { display: flex; gap: 6px; margin-top: 18px; }
.mine-captcha-intro-dots i { width: 5px; height: 5px; border-radius: 50%; background: #c6a15b; animation: captchaDotPulse 1.1s ease-in-out infinite; }
.mine-captcha-intro-dots i:nth-child(2) { animation-delay: .15s; }
.mine-captcha-intro-dots i:nth-child(3) { animation-delay: .3s; }
@keyframes captchaMaskIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes captchaCardIn { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes captchaIntroIn { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: none; } }
@keyframes captchaOrbitSpin { to { transform: rotate(360deg); } }
@keyframes captchaStarPulse { 0%, 100% { transform: translate(-50%, -50%) scale(.93); opacity: .82; } 50% { transform: translate(-50%, -50%) scale(1.06); opacity: 1; } }
@keyframes captchaParticle { 0%, 100% { transform: translateY(0); opacity: .35; } 50% { transform: translateY(-6px); opacity: 1; } }
@keyframes captchaIntroText { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: none; } }
@keyframes captchaDotPulse { 0%, 100% { transform: translateY(0); opacity: .35; } 50% { transform: translateY(-3px); opacity: 1; } }
@keyframes captchaStageIn { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes captchaPuzzleReveal { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes captchaSpin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .mine-captcha-mask, .mine-captcha-card, .mine-captcha-stage, .mine-captcha-intro, .mine-captcha-intro-logo, .mine-captcha-intro-brand, .mine-captcha-intro-particle, .mine-captcha-intro-title, .mine-captcha-intro-sub, .mine-captcha-intro-dots i, .mine-captcha-puzzle-content, .mine-captcha-spinner { animation-duration: .01ms !important; animation-iteration-count: 1 !important; animation-delay: 0s !important; }
}

.mine-profile { margin-top: 13px; border-radius: 16px; background: linear-gradient(135deg, #2a5641, #3b7158); padding: 16px; color: #fff; overflow: hidden; position: relative; box-shadow: 0 14px 30px rgba(35,72,55,.2); }
.mine-profile::after { content: ''; position: absolute; right: -28px; top: -30px; width: 120px; height: 120px; border: 1px solid rgba(246,219,155,.18); border-radius: 50%; }
.mine-profile-top { display: flex; align-items: center; gap: 10px; position: relative; z-index: 1; }
.mine-avatar { width: 42px; height: 42px; border-radius: 50%; background: rgba(255,255,255,.14); border: 1px solid rgba(246,219,155,.45); color: #f6db9b; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; }
.mine-profile-copy { flex: 1; min-width: 0; }
.mine-profile-copy b { display: block; font-size: 15px; }
.mine-profile-copy span { display: block; margin-top: 3px; color: rgba(255,255,255,.62); font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-logout { border: 1px solid rgba(255,255,255,.22); background: transparent; color: #fff; border-radius: 7px; padding: 5px 8px; font-family: inherit; font-size: 8px; cursor: pointer; }
.mine-stats { display: grid; grid-template-columns: repeat(3,1fr); gap: 0; margin-top: 18px; padding-top: 11px; border-top: 1px solid rgba(255,255,255,.14); position: relative; z-index: 1; }
.mine-stats b { display: block; color: #f6db9b; font-size: 18px; }
.mine-stats span { display: block; margin-top: 2px; color: rgba(255,255,255,.68); font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }

.mine-menu { margin-top: 11px; border-radius: 12px; background: #fff; border: 1px solid #f2f0ed; overflow: hidden; box-shadow: 0 8px 20px rgba(41,76,60,.04); }
.mine-menu button { width: 100%; min-height: 46px; display: flex; align-items: center; gap: 9px; padding: 0 13px; border: 0; border-bottom: 1px solid #f2f0ed; background: #fff; color: #40554b; font-family: inherit; font-size: 10px; text-align: left; cursor: pointer; }
.mine-menu button:last-child { border-bottom: 0; }
.mine-menu button:hover { background: #fcfcfb; }
.mmi { width: 17px; flex: 0 0 17px; color: #3b7158; display: grid; place-items: center; font-style: normal; }
.mmi :deep(svg) { width: 16px; height: 16px; }
.mine-menu button span { flex: 1; text-align: left; }
.mine-menu em { color: #90a39a; font-style: normal; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-foot { margin: 16px 0 0; color: #a7bdb3; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; text-align: center; }

.mine-tag { margin-top: 13px; border-radius: 15px; background: #fff; border: 1px solid #f2f0ed; padding: 13px; box-shadow: 0 8px 20px rgba(41,76,60,.04); }
.mine-tag-head { display: flex; align-items: baseline; justify-content: space-between; }
.mine-tag-head b { color: #243b30; font-size: 12px; }
.mine-tag-head span { color: #3b8a6b; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-tag-body { display: flex; gap: 10px; align-items: center; margin-top: 10px; }
.mine-tag-body img { width: 68px; height: 68px; border-radius: 9px; background: #fbfaf8; }
.mine-tag-code { color: #2e6049; font-size: 12px; font-weight: 700; letter-spacing: 1px; }
.mine-tag-body span { display: block; margin-top: 4px; color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-tag p { margin: 9px 0 0; color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.6; }
.mine-tag .mine-primary { margin-top: 10px; }
.mine-tag.empty p { margin-top: 6px; }
.mine-text-btn { border: 0; background: transparent; color: #90a39a; font-family: inherit; font-size: 8px; padding: 8px 0 0; text-decoration: underline; cursor: pointer; }

.mine-section-title { display: flex; justify-content: space-between; align-items: baseline; color: #243b30; font-size: 13px; font-weight: 800; padding: 18px 0 8px; }
.mine-section-title span { color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-weight: 400; }
.mine-list { display: flex; flex-direction: column; gap: 9px; }
.mine-card { background: #fff; border: 1px solid #f2f0ed; border-radius: 13px; padding: 11px; box-shadow: 0 6px 16px rgba(41,76,60,.03); }
.mine-card-line { display: flex; align-items: center; gap: 6px; min-width: 0; }
.mine-card-line i { flex: 0 0 auto; color: #b1843e; font-size: 8px; font-style: normal; font-weight: 700; }
.mine-card-line b { flex: 1; min-width: 0; color: #243b30; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mine-card-line span { flex: 0 0 auto; color: #2e6049; background: #f6f4f0; border-radius: 5px; padding: 2px 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-card-meta { margin-top: 4px; color: #a7bdb3; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-card-reason { margin-top: 6px; color: #c05c56; background: #fbedeb; border-radius: 6px; padding: 5px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-card-actions { display: flex; gap: 6px; margin-top: 9px; flex-wrap: wrap; }
.mine-card-actions button { height: 29px; padding: 0 9px; border-radius: 7px; font-family: inherit; font-size: 9px; font-weight: 700; border: 1px solid transparent; cursor: pointer; }
.mine-card-actions .primary { background: #3b7158; color: #fff; }
.mine-card-actions .ghost { background: #fff; border-color: #ebe8e3; color: #2e6049; }
.mine-card-actions .danger { background: transparent; color: #90a39a; }
.mine-claim-msg { margin: 6px 0 0; color: #40554b; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.55; }
.mine-ai { margin-top: 6px; color: #2e6049; background: #fbfaf8; border: 1px solid #f2f0ed; border-radius: 6px; padding: 4px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-hint { margin-top: 5px; color: #b1843e; background: #fff9ed; border-radius: 6px; padding: 4px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-success { margin-top: 10px; color: #3b8a6b; background: #edf6f2; border-radius: 7px; padding: 8px 9px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mine-loading { padding: 20px 0; color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; text-align: center; }
.mine-empty { padding: 28px 10px; text-align: center; }
.mine-empty-icon { width: 48px; height: 48px; margin: 0 auto 8px; border-radius: 14px; background: #f4f1ed; color: #3b7158; display: flex; align-items: center; justify-content: center; font-size: 22px; }
.mine-empty b { color: #243b30; font-size: 11px; }
.mine-empty p { margin: 5px 0 0; color: #90a39a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.mine-empty-actions { display: flex; justify-content: center; gap: 7px; margin-top: 10px; }
.mine-empty-actions button { height: 30px; padding: 0 10px; border: 1px solid #ebe8e3; border-radius: 7px; background: #fff; color: #2e6049; font-family: inherit; font-size: 8px; font-weight: 700; cursor: pointer; }
.mine-claim-group { margin-top: 0; }
.mine-notice .mine-card-line span { background: #fff9ed; color: #b1843e; }

@media (max-width: 720px) {
  .mine-body { padding-top: 6px !important; }
  .mine-title h1 { font-size: 24px; }
  .mine-profile { padding: 14px; }
  .mine-stats b { font-size: 17px; }
  .mine-menu button { font-size: 9.5px; }
  .mine-card-line b { font-size: 10px; }
}
@media (min-width: 900px) {
  .mine-body { padding-bottom: 26px !important; }
}
</style>
