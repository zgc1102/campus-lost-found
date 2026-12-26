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
const account = ref(localStorage.getItem('sg:account:v1') || '')
const accountPhone = ref(localStorage.getItem('sg:account:phone') || '')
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
const captcha = ref(null)
const captchaPurpose = ref('register')
const captchaX = ref(0)
const captchaBusy = ref(false)
const captchaFetching = ref(false)
const captchaError = ref('')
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
  localStorage.setItem('sg:account:v1', r.accountId)
  localStorage.setItem('sg:account:token:v1', r.token)
  localStorage.setItem('sg:account:phone', r.phone || phone.value.trim())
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

function closeCaptcha() {
  captchaOpen.value = false
  captchaBusy.value = false
  captchaFetching.value = false
  resetCaptchaState()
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

async function refreshCaptcha() {
  if (!captchaPurpose.value || captchaBusy.value || captchaFetching.value) return
  captchaFetching.value = true
  captchaError.value = ''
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
  if (!captcha.value || captchaBusy.value || !captchaReady.value) return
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
        await refreshCaptcha()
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
  window.addEventListener('sg:auth-expired', authExpired)
  load()
})
onUnmounted(() => {
  window.removeEventListener('sg:auth-expired', authExpired)
  if (smsTimer) clearInterval(smsTimer)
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
  localStorage.removeItem('sg:account:v1')
  localStorage.removeItem('sg:account:token:v1')
  localStorage.removeItem('sg:account:phone')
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
  if (n?.id) sessionStorage.setItem('sg:focusNotice', n.id)
  emit('nav', 'notices')
}
function openClaim(c) {
  if (c?.id) sessionStorage.setItem('sg:focusClaim', c.id)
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

      <div v-if="captchaOpen && captcha" class="mine-captcha-mask" @click.self="captchaBusy || captchaFetching ? null : closeCaptcha()">
        <div class="mine-captcha-card" role="dialog" aria-modal="true" aria-labelledby="mine-captcha-title">
          <button type="button" class="mine-captcha-close" :disabled="captchaBusy || captchaFetching" aria-label="关闭人机验证" @click="closeCaptcha">×</button>
          <div class="mine-captcha-eyebrow">拾光人机验证</div>
          <h3 id="mine-captcha-title">拼回一粒拾光</h3>
          <p class="mine-captcha-sub">拖动滑块，把拼图放回缺口，验证后发送验证码。</p>
          <div class="mine-captcha-stage" :style="{ aspectRatio: captcha.width + ' / ' + captcha.height }">
            <img class="mine-captcha-bg" :src="captcha.background" alt="" draggable="false" @load="onCaptchaBgLoad" @error="captchaImageFailed">
            <img class="mine-captcha-piece" :src="captcha.piece" alt="" draggable="false" :style="{ left: captchaLeftPct + '%', top: captchaTopPct + '%', width: captchaPiecePct + '%' }" @load="onCaptchaPieceLoad" @error="captchaImageFailed">
          </div>
          <input class="mine-captcha-range" type="range" min="0" max="1000" step="1" v-model.number="captchaX" :disabled="captchaBusy" aria-label="拖动拼图滑块">
          <div class="mine-captcha-row">
            <span>拖动滑块对齐缺口</span>
            <button type="button" class="mine-captcha-refresh" :disabled="captchaBusy || captchaFetching" @click="refreshCaptcha">换一张</button>
          </div>
          <div v-if="captchaError" class="mine-captcha-error">{{ captchaError }}</div>
          <div v-if="!captchaReady && !captchaError" class="mine-captcha-loading">正在加载验证图片…</div>
          <div class="mine-captcha-actions">
            <button type="button" class="mine-captcha-cancel" :disabled="captchaBusy || captchaFetching" @click="closeCaptcha">取消</button>
            <button type="button" class="mine-captcha-submit" :disabled="captchaBusy || captchaFetching || !captchaReady" @click="submitCaptcha">{{ captchaBusy ? '验证中…' : '验证并发送' }}</button>
          </div>
          <p class="mine-captcha-note">验证由拾光里服务器校验，图片只用于本次验证。</p>
        </div>
      </div>

      <template v-else>
        <div class="mine-profile">
          <div class="mine-profile-top">
            <div class="mine-avatar">我</div>
            <div class="mine-profile-copy"><b>拾光里同学</b><span>清华校园 · {{ maskPhone(accountPhone) }}</span></div>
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
    </div>
  </section>
</template>

<style scoped>
.form-item input {
  width: 100%;
  box-sizing: border-box;
  background: #F8F4FD;
  border: 1px solid #EDE3F8;
  border-radius: 10px;
  padding: 9px 10px;
  font-family: inherit;
  font-size: 11px;
  color: var(--ink);
}
</style>


<style scoped>
.tag-mine { background:#fff; border:1px solid #EADFF5; border-radius:12px; padding:10px 12px; margin-bottom:10px; }
.tm-head { display:flex; align-items:center; justify-content:space-between; }
.tm-head b { font-size:12px; color:#3B1D63; }
.tm-dot { font-size:9px; color:#2F7D46; background:#EAF7EE; border-radius:99px; padding:3px 6px; }
.tm-code { font-size:18px; font-weight:700; letter-spacing:.12em; color:#5B2A91; margin:5px 0 2px; }
.tm-meta { font-size:10.5px; color:#6E607F; line-height:1.6; }
.tm-warn { font-size:9.5px; color:#A97A00; background:#FFF8E8; border-radius:7px; padding:6px 7px; margin-top:7px; line-height:1.6; }
.tm-cancel { width:100%; margin-top:7px; border:1px solid #F3CFCF; background:#FDF2F2; color:#A12F2F; border-radius:8px; padding:7px; font-family:inherit; font-size:10px; }
.tm-create { margin-top:7px; border:0; background:linear-gradient(135deg,#5B2A91,#7A3CB0); color:#fff; border-radius:8px; padding:8px 12px; font-family:inherit; font-size:10.5px; }
.empty-tag .tm-meta { margin-bottom:2px; }
</style>



<style scoped>
.tm-qr { width:112px; height:112px; display:block; margin:8px auto 4px; border-radius:8px; }
</style>


<style scoped>
.code-box { margin-top:7px; padding:8px; background:#FBF8FF; border:1px solid #EADFF5; border-radius:9px; display:flex; flex-wrap:wrap; gap:6px; }
.code-box input { flex:1; min-width:140px; border:1px solid #E4D4F7; border-radius:8px; padding:8px; font-family:inherit; font-size:11px; }
.code-box .btn { width:auto; flex:0 0 auto; padding:8px 10px; }
</style>


<style scoped>
.claim-ai-line { margin-top:3px; font-size:9.5px; color:#5B2A91; background:#F7F0FF; border-radius:5px; padding:3px 5px; display:inline-block; }
</style>





<style scoped>
.success-line { margin:10px 0; padding:8px 10px; background:#EAF7EE; border:1px solid #CFE8D6; color:#2F7D46; border-radius:8px; font-size:11px; }
</style>


<style scoped>
.claim-hint { margin-top:5px; padding:6px 8px; border-radius:7px; font-size:9px; line-height:1.6; }
.claim-hint.hint-strong { background:#EEF8F1; border:1px solid #CFE8D7; color:#2F6B45; }
.claim-hint.hint-weak { background:#F8F6FB; border:1px solid #E5DEEC; color:#8B7A9B; }
</style>








<style scoped>
.claim-click { cursor:pointer; transition:background .15s; }
.claim-click:hover { background:#FBF8FF; }
.mtype { display:inline-block; margin-top:4px; font-size:8px; color:#5B2A91; background:#F1E8FB; border-radius:4px; padding:1px 5px; }
</style>

<style scoped>
.mine-body { padding-top: 8px !important; padding-bottom: 96px !important; }
.mine-title h1 { margin: 0; color: #2e1d42; font-size: 27px; font-weight: 800; letter-spacing: .2px; }
.mine-title p { margin: 4px 0 0; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }

.mine-login { margin-top: 13px; border-radius: 16px; background: #fff; border: 1px solid #f2eaf5; padding: 16px; box-shadow: 0 10px 24px rgba(58,31,86,.05); }
.mine-sms-warn { margin: -2px 0 13px; padding: 10px 11px; border-radius: 11px; background: #f8f2fe; border: 1px solid #e7d9f6; }
.mine-sms-warn b { display: block; color: #4c2470; font-size: 10px; }
.mine-sms-warn ul { margin: 5px 0 0; padding-left: 14px; }
.mine-sms-warn li { margin: 3px 0; color: #72598a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.55; }
.mine-login-head b { display: block; color: #2e1d42; font-size: 14px; }
.mine-login-head span { display: block; margin-top: 4px; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.mine-login-row { display: flex; gap: 7px; margin-top: 13px; }
.mine-login-row input { width: 50%; height: 38px; border-radius: 9px; border: 1px solid #eadfef; background: #fbf7fc; padding: 0 10px; font-family: inherit; font-size: 10px; color: #2e1d42; }
.mine-primary { width: 100%; height: 39px; border: 0; border-radius: 10px; background: #5b2a82; color: #fff; font-family: inherit; font-size: 11px; font-weight: 700; margin-top: 10px; cursor: pointer; }
.mine-error { margin: 7px 0 0; color: #c05c56; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-auth-ok { margin: 7px 0 0; color: #2F7D46; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-login-note { margin: 9px 0 0; color: #b3a0c4; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.5; }
.mine-login-row.single input { width: 100%; }
.mine-code-row { display: flex; gap: 7px; margin-top: 10px; }
.mine-code-row input { flex: 1; height: 38px; border-radius: 9px; border: 1px solid #eadfef; background: #fbf7fc; padding: 0 10px; font-family: inherit; font-size: 10px; color: #2e1d42; min-width: 0; }
.mine-code-btn { flex: 0 0 auto; height: 38px; padding: 0 12px; border: 1px solid #d9c8e9; border-radius: 9px; background: #f5eefb; color: #6e3a9a; font-family: inherit; font-size: 10px; font-weight: 700; cursor: pointer; }
.mine-code-btn:disabled { opacity: .55; cursor: default; }
.mine-auth-links { display: flex; justify-content: space-between; margin-top: 10px; }
.mine-auth-links.single { justify-content: center; }
.mine-auth-links button { border: 0; background: transparent; padding: 0; color: #7e4bb0; font-family: inherit; font-size: 10px; cursor: pointer; }
.mine-captcha-mask { position: fixed; inset: 0; z-index: 20000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(18, 8, 30, .66); }
.mine-captcha-card { position: relative; width: min(360px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; background: #fff; border: 1px solid #e7d9f5; border-radius: 18px; padding: 18px; box-shadow: 0 24px 70px rgba(14, 6, 26, .34); color: #2e1d42; }
.mine-captcha-close { position: absolute; right: 10px; top: 7px; width: 30px; height: 30px; border: 0; background: transparent; color: #9b8aa9; font-size: 21px; line-height: 1; cursor: pointer; }
.mine-captcha-eyebrow { color: #b08a4d; font-size: 9px; letter-spacing: .14em; text-align: center; }
.mine-captcha-card h3 { margin: 6px 0 0; text-align: center; color: #3b1d63; font-size: 18px; letter-spacing: .04em; }
.mine-captcha-sub { margin: 5px 0 12px; text-align: center; color: #8e7fa3; font-size: 10px; line-height: 1.6; }
.mine-captcha-stage { position: relative; width: 100%; max-width: 320px; margin: 0 auto; overflow: hidden; border: 1px solid #e2d2f2; border-radius: 12px; background: #f2eafb; }
.mine-captcha-bg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: fill; pointer-events: none; user-select: none; }
.mine-captcha-piece { position: absolute; display: block; height: auto; border-radius: 8px; pointer-events: none; user-select: none; filter: drop-shadow(0 2px 4px rgba(20, 8, 32, .24)); }
.mine-captcha-range { width: 100%; margin: 13px 0 2px; accent-color: #5b2a91; cursor: pointer; }
.mine-captcha-row { display: flex; align-items: center; justify-content: space-between; color: #9b8aa9; font-size: 9px; }
.mine-captcha-refresh { border: 0; background: transparent; padding: 3px 0; color: #7e4bb0; font-family: inherit; font-size: 9px; cursor: pointer; }
.mine-captcha-refresh:disabled { opacity: .5; cursor: default; }
.mine-captcha-error { margin-top: 8px; color: #c05c56; font-size: 9.5px; text-align: center; }
.mine-captcha-loading { margin-top: 8px; color: #9b8aa9; font-size: 9.5px; text-align: center; }
.mine-captcha-actions { display: flex; gap: 8px; margin-top: 12px; }
.mine-captcha-cancel, .mine-captcha-submit { height: 38px; border-radius: 10px; font-family: inherit; font-size: 11px; cursor: pointer; }
.mine-captcha-cancel { flex: 0 0 88px; border: 1px solid #e2d2f2; background: #fff; color: #765d8c; }
.mine-captcha-submit { flex: 1; border: 0; background: linear-gradient(135deg, #5B2A91, #7A3CB0); color: #fff; font-weight: 700; }
.mine-captcha-submit:disabled, .mine-captcha-cancel:disabled, .mine-captcha-close:disabled { opacity: .55; cursor: default; }
.mine-captcha-note { margin: 10px 0 0; color: #b3a0c4; font-size: 8px; text-align: center; }

.mine-profile { margin-top: 13px; border-radius: 16px; background: linear-gradient(135deg, #3b1d63, #5b2a82); padding: 16px; color: #fff; overflow: hidden; position: relative; box-shadow: 0 14px 30px rgba(50,24,83,.2); }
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

.mine-menu { margin-top: 11px; border-radius: 12px; background: #fff; border: 1px solid #f2eaf5; overflow: hidden; box-shadow: 0 8px 20px rgba(58,31,86,.04); }
.mine-menu button { width: 100%; min-height: 46px; display: flex; align-items: center; gap: 9px; padding: 0 13px; border: 0; border-bottom: 1px solid #f2eaf5; background: #fff; color: #4d3a5b; font-family: inherit; font-size: 10px; text-align: left; cursor: pointer; }
.mine-menu button:last-child { border-bottom: 0; }
.mine-menu button:hover { background: #fbf8ff; }
.mmi { width: 17px; flex: 0 0 17px; color: #5b2a82; display: grid; place-items: center; font-style: normal; }
.mmi :deep(svg) { width: 16px; height: 16px; }
.mine-menu button span { flex: 1; text-align: left; }
.mine-menu em { color: #9b8aa9; font-style: normal; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-foot { margin: 16px 0 0; color: #b3a0c4; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; text-align: center; }

.mine-tag { margin-top: 13px; border-radius: 15px; background: #fff; border: 1px solid #f2eaf5; padding: 13px; box-shadow: 0 8px 20px rgba(58,31,86,.04); }
.mine-tag-head { display: flex; align-items: baseline; justify-content: space-between; }
.mine-tag-head b { color: #2e1d42; font-size: 12px; }
.mine-tag-head span { color: #3b8a6b; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-tag-body { display: flex; gap: 10px; align-items: center; margin-top: 10px; }
.mine-tag-body img { width: 68px; height: 68px; border-radius: 9px; background: #fbf7fc; }
.mine-tag-code { color: #4b1f6f; font-size: 12px; font-weight: 700; letter-spacing: 1px; }
.mine-tag-body span { display: block; margin-top: 4px; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-tag p { margin: 9px 0 0; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.6; }
.mine-tag .mine-primary { margin-top: 10px; }
.mine-tag.empty p { margin-top: 6px; }
.mine-text-btn { border: 0; background: transparent; color: #9b8aa9; font-family: inherit; font-size: 8px; padding: 8px 0 0; text-decoration: underline; cursor: pointer; }

.mine-section-title { display: flex; justify-content: space-between; align-items: baseline; color: #2e1d42; font-size: 13px; font-weight: 800; padding: 18px 0 8px; }
.mine-section-title span { color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-weight: 400; }
.mine-list { display: flex; flex-direction: column; gap: 9px; }
.mine-card { background: #fff; border: 1px solid #f2eaf5; border-radius: 13px; padding: 11px; box-shadow: 0 6px 16px rgba(58,31,86,.03); }
.mine-card-line { display: flex; align-items: center; gap: 6px; min-width: 0; }
.mine-card-line i { flex: 0 0 auto; color: #b1843e; font-size: 8px; font-style: normal; font-weight: 700; }
.mine-card-line b { flex: 1; min-width: 0; color: #2e1d42; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mine-card-line span { flex: 0 0 auto; color: #4b1f6f; background: #f4ecfa; border-radius: 5px; padding: 2px 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-card-meta { margin-top: 4px; color: #b3a0c4; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-card-reason { margin-top: 6px; color: #c05c56; background: #fbedeb; border-radius: 6px; padding: 5px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-card-actions { display: flex; gap: 6px; margin-top: 9px; flex-wrap: wrap; }
.mine-card-actions button { height: 29px; padding: 0 9px; border-radius: 7px; font-family: inherit; font-size: 9px; font-weight: 700; border: 1px solid transparent; cursor: pointer; }
.mine-card-actions .primary { background: #5b2a82; color: #fff; }
.mine-card-actions .ghost { background: #fff; border-color: #eadfef; color: #4b1f6f; }
.mine-card-actions .danger { background: transparent; color: #9b8aa9; }
.mine-claim-msg { margin: 6px 0 0; color: #4d3a5b; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.55; }
.mine-ai { margin-top: 6px; color: #4b1f6f; background: #fbf7fc; border: 1px solid #f2eaf5; border-radius: 6px; padding: 4px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-hint { margin-top: 5px; color: #b1843e; background: #fff9ed; border-radius: 6px; padding: 4px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mine-success { margin-top: 10px; color: #3b8a6b; background: #edf6f2; border-radius: 7px; padding: 8px 9px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mine-loading { padding: 20px 0; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; text-align: center; }
.mine-empty { padding: 28px 10px; text-align: center; }
.mine-empty-icon { width: 48px; height: 48px; margin: 0 auto 8px; border-radius: 14px; background: #f1e9f8; color: #5b2a82; display: flex; align-items: center; justify-content: center; font-size: 22px; }
.mine-empty b { color: #2e1d42; font-size: 11px; }
.mine-empty p { margin: 5px 0 0; color: #9b8aa9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.6; }
.mine-empty-actions { display: flex; justify-content: center; gap: 7px; margin-top: 10px; }
.mine-empty-actions button { height: 30px; padding: 0 10px; border: 1px solid #eadfef; border-radius: 7px; background: #fff; color: #4b1f6f; font-family: inherit; font-size: 8px; font-weight: 700; cursor: pointer; }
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
