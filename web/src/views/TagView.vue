<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { api } from '../api'
import { takeReturn } from '../utils/navigation'

const emit = defineEmits(['nav'])
const brandLogo = `${import.meta.env.BASE_URL}assets/logo-shiguangli.png`
const item = ref('')
const phone = ref('')
const mode = ref('notify')
const note = ref('')
const result = ref(null)
const loading = ref(false)
const error = ref('')
const lookup = ref('')
const tagLoading = ref(true)
const tagError = ref('')
const myOpen = ref(false)
const myTags = ref([])
const myLoading = ref(false)
const myError = ref('')

async function generate() {
  error.value = ''
  if (phone.value.trim().length < 6) {
    error.value = '请先填写手机号，所有拾光码都必须留手机号'
    return
  }
  loading.value = true
  try {
    const created = await api.createTag({
      itemName: item.value.trim() || '我的物品',
      phone: phone.value.trim(),
      mode: mode.value,
      note: note.value.trim()
    })
    result.value = created
    myTags.value = [created].concat(myTags.value.filter((x) => x.code !== created.code))
    await nextTick()
    document.getElementById('tagResult')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } catch (e) {
    error.value = e.message || '生成失败'
  } finally {
    loading.value = false
  }
}

function copyLink() {
  const link = result.value && result.value.url
  if (!link) return
  if (navigator.clipboard) navigator.clipboard.writeText(link)
}
function resetTag() {
  result.value = null
}

async function cancelTag(tag) {
  const target = tag || result.value
  if (!target || !target.code) return
  if (!confirm('确定注销「' + (target.code || '') + '」这枚拾光码？注销后别人扫码会显示「此码已注销」，无法再给你发消息。')) return
  try {
    await api.deleteTag(target.code)
    const remain = myTags.value.filter((x) => x.code !== target.code)
    myTags.value = remain
    if (result.value && result.value.code === target.code) {
      result.value = remain[0] || null
      if (result.value) {
        item.value = result.value.itemName || ''
        mode.value = result.value.mode || 'notify'
      }
    }
    error.value = ''
  } catch (e) {
    error.value = e.message || '注销失败'
  }
}

async function openMyTags() {
  myOpen.value = true
  myLoading.value = true
  myError.value = ''
  try {
    const list = await api.myTags()
    myTags.value = Array.isArray(list) ? list : []
    if (result.value && !myTags.value.some((x) => x.code === result.value.code)) {
      result.value = myTags.value[0] || null
    }
  } catch (e) {
    myError.value = e.message || '读取我的拾光码失败'
  } finally {
    myLoading.value = false
  }
}

async function selectMyTag(tag) {
  result.value = tag
  item.value = tag.itemName || ''
  mode.value = tag.mode || 'notify'
  myOpen.value = false
  await nextTick()
  document.getElementById('tagResult')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function openLookup() {
  const code = lookup.value.trim().toUpperCase().replace(/^.*[?&]tag=/, '').replace(/[^A-Z0-9]/g, '')
  if (!code) { error.value = '请输入拾光码'; return }
  location.href = '/?tag=' + encodeURIComponent(code)
}

async function loadMyTag() {
  tagLoading.value = true
  tagError.value = ''
  try {
    const list = await api.myTags()
    myTags.value = Array.isArray(list) ? list : []
    if (myTags.value.length) {
      result.value = myTags.value[0]
      item.value = myTags.value[0].itemName || ''
      mode.value = myTags.value[0].mode || 'notify'
    }
  } catch (e) { tagError.value = e.message || '拾光码加载失败' } finally { tagLoading.value = false }
}
onMounted(loadMyTag)

const qrSrc = computed(() => {
  if (!result.value) return ''
  if (result.value.qrData && String(result.value.qrData).startsWith('data:image')) return result.value.qrData
  if (result.value.url) return 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(result.value.url)
  return ''
})
function qrError() {
  if (result.value && result.value.url) {
    result.value.qrData = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(result.value.url)
  }
}

function back() {
  const target = takeReturn('home')
  emit('nav', target === 'tag-scan' ? 'home' : target)
}
</script>

<template>
  <section class="screen active" id="screen-tag">
    <header class="tag-top">
      <button type="button" class="tag-back" aria-label="返回" @click="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <b class="tag-page-title">拾光码</b>
      <button type="button" class="tag-history" @click="openMyTags">我的拾光码</button>
    </header>

    <div class="scroll tag-body">
      <div class="tag-intro">
        一个拾光码可以贴在任何物品上：电脑、键盘、校园卡、充电器都行。捡到的人扫码后，可以只给你发通知，也可以直接看到你的电话。
      </div>
      <div v-if="tagLoading" class="tag-status">正在读取我的拾光码…</div>
      <div v-else-if="tagError" class="tag-status" @click="loadMyTag">拾光码加载失败，点此重试</div>
      <div v-else-if="!result" class="tag-status">当前没有有效拾光码，填完下面信息即可生成。</div>
      <div class="tag-lookup">
        <input v-model="lookup" maxlength="60" placeholder="扫不出来？输入拾光码，如 SGBEA45A">
        <button type="button" @click="openLookup">查询</button>
      </div>

      <div class="tag-sec">
        <label>这枚码主要贴在哪（选填）</label>
        <input v-model="item" maxlength="30" placeholder="例如：键盘 / 校园卡 / 充电器">
      </div>
      <div class="tag-sec">
        <label>手机号（必填）</label>
        <input v-model="phone" maxlength="20" inputmode="tel" placeholder="用于失主联系，所有拾光码都必须填写">
      </div>
      <div class="tag-sec">
        <label>扫码后</label>
        <label class="tag-mode"><input v-model="mode" type="radio" value="notify"> 只给我发通知 <i>推荐，号码不公开</i></label>
        <label class="tag-mode"><input v-model="mode" type="radio" value="phone"> 直接显示我的手机号 <i>方便对方立刻联系</i></label>
      </div>
      <div class="tag-sec">
        <label>备注（选填）</label>
        <input v-model="note" maxlength="80" placeholder="例如：捡到请联系我，谢谢">
      </div>

      <div v-if="error" class="warn-box" style="margin-bottom:10px">{{ error }}</div>
      <button type="button" class="btn" style="width:100%" :disabled="loading" @click="generate">{{ loading ? '生成中…' : '生成我的拾光码' }}</button>

      <div v-if="result" id="tagResult" class="tag-result" style="display:block">
        <img class="tag-qr-img" :src="qrSrc" alt="拾光码" @error="qrError">
        <div class="tr-item">{{ result.itemName || '我的物品' }}</div>
        <div class="tr-code">拾光码 {{ result.code }} · {{ result.mode === 'phone' ? '扫码后直接显示手机号' : '扫码后只给你发通知' }}</div>
        <div class="tr-policy">长期有效 · 网站版本更新后仍可扫码</div>
        <div class="tr-date" v-if="result.createdAt">注册于 {{ new Date(result.createdAt).toLocaleDateString('zh-CN') }}</div>
        <div class="tr-warn">此码不再使用时，建议及时注销，避免被他人反复扫码打扰。</div>
        <div class="tr-security">官方码只指向 shiguangli.work，不会跳转支付或下载页面。</div>
        <button type="button" class="tr-cancel" @click="cancelTag()">注销此码</button>
        <div class="tr-actions">
          <a class="primary" :download="'拾光码-' + result.code + '.png'" :href="qrSrc">保存到相册</a>
          <button type="button" @click="copyLink">复制链接</button>
        </div>
      </div>
    </div>

    <div v-if="myOpen" class="tag-mine-mask" @click.self="myOpen = false">
      <div class="tag-mine-sheet">
        <div class="tag-mine-head">
          <div><b>我的拾光码</b><span>共 {{ myTags.length }} 个</span></div>
          <button type="button" aria-label="关闭" @click="myOpen = false">✕</button>
        </div>
        <div v-if="myLoading" class="tag-mine-empty">正在读取我的拾光码…</div>
        <div v-else-if="myError" class="tag-mine-empty">{{ myError }}</div>
        <div v-else-if="!myTags.length" class="tag-mine-empty">
          <b>还没有拾光码</b>
          <span>关闭这个窗口，填写信息生成第一个。</span>
        </div>
        <div v-else class="tag-mine-list">
          <article v-for="tag in myTags" :key="tag.code" class="tag-mine-item" :class="{ on: result && result.code === tag.code }">
            <button type="button" class="tag-mine-main" @click="selectMyTag(tag)">
              <span class="tag-mine-qr"><img v-if="tag.qrData" :src="tag.qrData" alt=""></span>
              <span class="tag-mine-copy">
                <b>{{ tag.itemName || '我的物品' }}</b>
                <i>SG · {{ tag.code }} · {{ tag.createdAt ? new Date(tag.createdAt).toLocaleDateString('zh-CN') : '刚刚' }}</i>
              </span>
            </button>
            <button type="button" class="tag-mine-del" @click.stop="cancelTag(tag)">注销</button>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tag-intro { background:#F6F0FC; border:1px solid #E9DDF6; border-radius:14px; padding:11px; font-size:10px; line-height:1.7; color:#5E536F; margin-bottom:10px; }
.tag-sec { background:#fff; border:1px solid var(--line); border-radius:15px; padding:12px; margin-bottom:9px; }
.tag-sec > label { display:block; font-size:11px; font-weight:600; color:#4E445D; margin-bottom:6px; }
.tag-sec input { width:100%; box-sizing:border-box; background:#F8F4FD; border:1px solid #EDE3F8; border-radius:10px; padding:10px; font-family:inherit; font-size:12px; color:var(--ink); outline:none; }
.tag-mode { display:flex; align-items:center; gap:7px; font-size:10px!important; font-weight:400!important; color:var(--ink)!important; margin:7px 0 0!important; }
.tag-mode input { width:auto!important; margin:0; accent-color:var(--primary); }
.tag-mode i { font-style:normal; font-size:8.5px; color:var(--sub); }
.tag-result { margin-top:12px; background:#fff; border:1px solid var(--line); border-radius:16px; padding:14px; text-align:center; }
.tag-result img { width:180px; height:180px; display:block; margin:0 auto 8px; border-radius:12px; }
.tag-result .tr-code { font-size:10px; letter-spacing:.1em; color:var(--sub); }
.tag-result .tr-item { font-size:14px; font-weight:600; margin:4px 0 2px; }
.tag-result .tr-actions { display:flex; gap:8px; margin-top:10px; }
.tag-result .tr-actions a, .tag-result .tr-actions button { flex:1; border:1px solid var(--line); border-radius:10px; padding:9px; font-size:10px; background:#F7F2FD; color:var(--primary); text-decoration:none; font-family:inherit; }
.tag-result .tr-actions .primary { background:linear-gradient(135deg,#5B2A91,#7A3CB0); color:#fff; border:0; }
</style>

<style scoped>
#screen-tag .tag-body { padding-bottom: 104px !important; }
</style>


<style scoped>
.tr-policy { margin-top:6px; font-size:9.5px; color:#5B2A91; background:#F1E8FB; border-radius:99px; display:inline-block; padding:4px 8px; }
</style>


<style scoped>
.tr-date { margin-top:6px; font-size:10px; color:#8E7FA3; }
.tr-warn { margin:8px 8px 0; font-size:9.5px; line-height:1.6; color:#A97A00; background:#FFF8E8; border-radius:8px; padding:6px 8px; }
.tr-cancel { width:100%; margin-top:9px; border:1px solid #F3CFCF; background:#FDF2F2; color:#A12F2F; border-radius:9px; padding:8px; font-family:inherit; font-size:10px; }
</style>


<style scoped>
.tr-security { margin-top:6px; font-size:9px; line-height:1.6; color:#8E7FA3; }
</style>


<style scoped>
.tag-lookup { display:flex; gap:6px; margin:8px 0 4px; }
.tag-lookup input { flex:1; min-width:0; border:1px solid #EADFF5; background:#FBF8FF; border-radius:9px; padding:8px; font-family:inherit; font-size:10.5px; }
.tag-lookup button { border:1px solid #E4D4F7; background:#F1E8FB; color:#5B2A91; border-radius:9px; padding:0 10px; font-family:inherit; font-size:10.5px; }
</style>


<style scoped>
.tag-status { margin:7px 0; padding:7px 9px; border-radius:8px; background:#F7F2FD; color:#7A5AA8; font-size:10px; }
</style>


<style scoped>
.tag-top { display:flex; align-items:center; gap:10px; padding:14px 20px 8px; }
.tag-back { width:30px; height:30px; border-radius:50%; border:1px solid var(--sg-line,#eadfef); background:#fff; color:var(--sg-purple-700,#4b1f6f); display:flex; align-items:center; justify-content:center; padding:0; flex:0 0 30px; }
.tag-back svg { width:14px; height:14px; }
.tag-top :deep(.sg-brand) { flex:1; }
.tag-back + :deep(.sg-brand) b { white-space:nowrap; }
</style>
<style scoped>
.tag-result { background:#fff !important; border:1px solid var(--sg-line-soft,#f2eaf5) !important; border-radius:14px !important; padding:16px !important; text-align:center !important; box-shadow:var(--sg-shadow-soft,0 6px 18px rgba(46,29,66,.05)) !important; }
.tag-result img { width:190px !important; height:190px !important; object-fit:contain; display:block; margin:2px auto 8px; }
.tag-result .tr-item { color:var(--sg-ink,#2e1d42) !important; font-size:11px !important; font-weight:700 !important; }
.tag-result .tr-code { color:var(--sg-muted,#9b8aa9) !important; font-size:7.5px !important; margin-top:4px !important; }
.tag-result .tr-policy { color:var(--sg-green,#3b8a6b) !important; font-size:6.5px !important; margin-top:5px !important; }
.tag-result .tr-date { color:var(--sg-faint,#b3a0c4) !important; font-size:6.5px !important; }
.tag-result .tr-warn { color:#9a8158 !important; background:var(--sg-gold-bg,#fff9ed) !important; border:1px solid #f1e2c8 !important; border-radius:6px !important; padding:6px 7px !important; font-size:6.5px !important; margin-top:9px !important; }
.tag-result .tr-security { color:var(--sg-muted,#9b8aa9) !important; font-size:6.5px !important; margin-top:6px !important; }
.tag-result .tr-cancel { color:var(--sg-muted,#9b8aa9) !important; font-size:6.5px !important; }
.tag-result .tr-actions { margin-top:9px !important; }
.tag-result .tr-actions a.primary { background:var(--sg-purple-600,#5b2a82) !important; border-radius:8px !important; font-size:8px !important; }
.tag-result .tr-actions button { border-radius:8px !important; font-size:8px !important; }
.tag-sec { border-radius:10px !important; border-color:var(--sg-line-soft,#f2eaf5) !important; }
.tag-sec > label { color:var(--sg-body,#4d3a5b) !important; font-size:8px !important; }
.tag-sec input { background:#fbf7fc !important; border-color:var(--sg-line,#eadfef) !important; border-radius:8px !important; font-size:9px !important; }
.tag-lookup input { border-radius:8px !important; border-color:var(--sg-line,#eadfef) !important; }
.tag-lookup button { background:var(--sg-purple-600,#5b2a82) !important; border-radius:8px !important; }
</style>

<style scoped>
.tag-result { text-align:center; }
.tag-bind { width:100%; display:flex; align-items:center; gap:8px; padding:9px 0; border:0; border-top:1px solid #f0e6f6; border-bottom:1px solid #f0e6f6; background:transparent; font-family:inherit; text-align:left; margin-top:10px; }
.tag-bind span { color:var(--sg-purple-700,#4b1f6f); font-size:7.5px; }
.tag-bind b { flex:1; color:var(--sg-ink,#2e1d42); font-size:8px; text-align:right; }
.tag-bind em { color:#c4b5d0; font-size:13px; font-style:normal; }
.tag-info-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:1px; background:#f0e6f6; border:1px solid #f0e6f6; border-radius:8px; overflow:hidden; margin-top:9px; }
.tag-info-grid div { background:#fff; padding:7px 5px; text-align:center; }
.tag-info-grid span { display:block; color:var(--sg-muted,#9b8aa9); font-size:6px; }
.tag-info-grid b { display:block; margin-top:3px; color:var(--sg-body,#4d3a5b); font-size:6.5px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.tag-save { display:block; margin-top:11px; height:40px; line-height:40px; border-radius:8px; background:var(--sg-purple-600,#5b2a82); color:#fff; text-decoration:none; font-size:9px; font-weight:700; }
</style>

<style scoped>
.tag-top { display:flex; align-items:center; gap:10px; padding:12px 20px 5px; }
.tag-page-title { flex:1; text-align:center; color:var(--sg-ink,#2e1d42); font-size:13px; font-weight:800; }
.tag-history { border:0; background:transparent; color:var(--sg-purple-700,#4b1f6f); font-family:inherit; font-size:8px; }
.tag-back { width:30px; height:30px; border-radius:50%; border:1px solid var(--sg-line,#eadfef); background:#fff; color:var(--sg-purple-700,#4b1f6f); display:flex; align-items:center; justify-content:center; padding:0; flex:0 0 30px; }
.tag-back svg { width:14px; height:14px; }
.tag-body { padding-top:8px !important; }
.tag-intro { display:none !important; }
</style>

<style scoped>
.tag-top { background:var(--sg-bg,#f7f1f8) !important; color:var(--sg-ink,#2e1d42) !important; flex:0 0 auto !important; padding:12px 20px 5px !important; }
.tag-page-title { color:var(--sg-ink,#2e1d42) !important; }
.tag-history { color:var(--sg-purple-700,#4b1f6f) !important; }
.tag-body { background:var(--sg-bg,#f7f1f8) !important; padding:8px 20px 108px !important; }
.tag-sec { border-radius:10px !important; padding:10px !important; }
.tag-sec > label { font-size:10px !important; color:var(--sg-body,#4d3a5b) !important; }
.tag-sec input { font-size:11px !important; height:36px !important; }
.tag-mode { font-size:10px !important; }
.tag-mode i { font-size:8px !important; }
.tag-lookup input, .tag-lookup button { font-size:10px !important; height:34px !important; }
</style>

<style scoped>
#screen-tag .tag-body { padding: 0 20px 104px !important; background: var(--sg-bg,#f7f1f8) !important; }
.tag-result { margin-top: 10px !important; background: #fff !important; border: 1px solid var(--sg-line-soft,#f2eaf5) !important; border-radius: 16px !important; padding: 20px 18px 16px !important; text-align: center !important; }
.tr-mark { width: 22px; height: 22px; margin: 0 auto 3px; object-fit: contain; display:block; }
.tr-title { display: block; color: var(--sg-ink,#2e1d42); font-size: 15px; font-weight: 800; }
.tr-sub { margin: 3px 0 12px; color: var(--sg-muted,#9b8aa9); font-size: 8px; }
.qr-frame { width: 168px; height: 168px; margin: 0 auto; position: relative; padding: 6px; box-sizing: border-box; background: #fff; }
.qr-frame img { width: 100%; height: 100%; display: block; object-fit: contain; }
.qr-corner { position: absolute; width: 14px; height: 14px; border-color: #5b2a82; border-style: solid; }
.qr-corner.tl { left: 0; top: 0; border-width: 2px 0 0 2px; }
.qr-corner.tr { right: 0; top: 0; border-width: 2px 2px 0 0; }
.qr-corner.bl { left: 0; bottom: 0; border-width: 0 0 2px 2px; }
.qr-corner.br { right: 0; bottom: 0; border-width: 0 2px 2px 0; }
.tr-code-line { margin-top: 9px; color: #8e7fa3; font-size: 7px; letter-spacing: .16em; }
.tag-bind-row { display:flex; align-items:center; gap:9px; margin-top:10px; padding:10px; border:1px solid var(--sg-line-soft,#f2eaf5); border-radius:10px; text-align:left; }
.tr-lock { width:25px; height:25px; border-radius:7px; background:var(--sg-purple-100,#f1e9f8); display:flex; align-items:center; justify-content:center; font-size:12px; }
.tag-bind-row div { flex:1; min-width:0; }
.tag-bind-row b { display:block; color:var(--sg-ink,#2e1d42); font-size:10px; }
.tag-bind-row i { display:block; margin-top:2px; color:var(--sg-muted,#9b8aa9); font-size:7.5px; font-style:normal; }
.tag-bind-row em { color:#c9a96a; font-size:8px; font-style:normal; white-space:nowrap; }
.tag-steps { display:grid; grid-template-columns:repeat(3,1fr); gap:7px; margin-top:10px; text-align:left; }
.tag-steps div { min-height:46px; padding:7px 8px; border:1px solid var(--sg-line-soft,#f2eaf5); border-radius:8px; background:#fff; box-sizing:border-box; }
.tag-steps b { display:block; color:#b08c55; font-size:8px; }
.tag-steps span { display:block; margin-top:3px; color:var(--sg-body,#4d3a5b); font-size:8px; white-space:nowrap; }
.tag-save-btn { display:flex; align-items:center; justify-content:center; width:100%; height:44px; margin:14px 0 0; box-sizing:border-box; border-radius:10px; background:var(--sg-purple-600,#5b2a82); color:#fff; font-size:11px; font-weight:700; text-decoration:none; }
.tag-mine-mask { position:fixed; inset:0; z-index:300; display:flex; align-items:flex-end; justify-content:center; background:rgba(24,10,36,.42); }
.tag-mine-sheet { width:min(100%,430px); max-height:74vh; overflow-y:auto; background:#fff; border-radius:18px 18px 0 0; padding:14px 14px calc(18px + env(safe-area-inset-bottom)); box-sizing:border-box; box-shadow:0 -12px 40px rgba(25,10,38,.2); }
.tag-mine-head { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; }
.tag-mine-head b { display:block; color:#2e1d42; font-size:14px; }
.tag-mine-head span { display:block; margin-top:3px; color:#9b8aa9; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:8px; }
.tag-mine-head > button { width:28px; height:28px; flex:0 0 28px; border:0; border-radius:50%; background:#f4edf8; color:#806a91; font-size:14px; cursor:pointer; }
.tag-mine-empty { padding:30px 10px; text-align:center; color:#9b8aa9; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:9px; line-height:1.7; }
.tag-mine-empty b { display:block; color:#2e1d42; font-size:12px; }
.tag-mine-empty span { display:block; margin-top:4px; }
.tag-mine-list { display:flex; flex-direction:column; gap:7px; }
.tag-mine-item { display:flex; align-items:center; gap:6px; padding:7px; border:1px solid #f0e8f5; border-radius:11px; background:#fff; }
.tag-mine-item.on { border-color:#c7a5e4; background:#fbf7ff; }
.tag-mine-main { flex:1; min-width:0; display:flex; align-items:center; gap:9px; padding:0; border:0; background:transparent; color:inherit; text-align:left; font-family:inherit; cursor:pointer; }
.tag-mine-qr { width:46px; height:46px; flex:0 0 46px; overflow:hidden; border-radius:10px; background:#f6f1fb; display:block; }
.tag-mine-qr img { width:100%; height:100%; display:block; object-fit:contain; background:#f6f1fb; }
.tag-mine-copy { min-width:0; flex:1; }
.tag-mine-copy b { display:block; color:#2e1d42; font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-mine-copy i { display:block; margin-top:3px; color:#a092ab; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:8px; font-style:normal; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-mine-del { flex:0 0 auto; border:0; background:transparent; color:#b26a5f; font-family:inherit; font-size:8px; padding:5px 3px; cursor:pointer; }
.tag-cancel-btn { display:block; width:100%; margin:8px 0 12px; padding:8px 0; border:0; background:transparent; color:#a88eb9; font-family:inherit; font-size:9px; text-decoration:underline; cursor:pointer; }
#app #screen-tag button.tag-bind-card { width:100%; appearance:none; text-align:left; font-family:inherit; color:inherit; cursor:pointer; }
.tag-bind-mask { position:fixed; inset:0; z-index:300; display:flex; align-items:flex-end; justify-content:center; background:rgba(24,10,36,.42); padding:0; }
.tag-bind-sheet { width:min(100%,430px); max-height:72vh; overflow-y:auto; background:#fff; border-radius:18px 18px 0 0; padding:14px 14px calc(18px + env(safe-area-inset-bottom)); box-sizing:border-box; box-shadow:0 -12px 40px rgba(25,10,38,.2); }
.tag-bind-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; margin-bottom:10px; }
.tag-bind-head b { display:block; color:#2e1d42; font-size:14px; }
.tag-bind-head span { display:block; margin-top:3px; color:#9b8aa9; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:8px; line-height:1.5; }
.tag-bind-head > button { width:28px; height:28px; flex:0 0 28px; border:0; border-radius:50%; background:#f4edf8; color:#806a91; font-size:14px; cursor:pointer; }
.tag-bind-empty { padding:30px 10px; text-align:center; color:#9b8aa9; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:9px; line-height:1.7; }
.tag-bind-empty b { display:block; color:#2e1d42; font-size:12px; }
.tag-bind-empty span { display:block; margin-top:4px; }
.tag-bind-go { margin-top:10px; height:32px; padding:0 16px; border:0; border-radius:8px; background:#5b2a82; color:#fff; font-family:inherit; font-size:9px; cursor:pointer; }
.tag-bind-list { display:flex; flex-direction:column; gap:7px; }
.tag-bind-item { width:100%; display:flex; align-items:center; gap:9px; padding:8px; border:1px solid #f0e8f5; border-radius:11px; background:#fff; color:inherit; text-align:left; font-family:inherit; cursor:pointer; }
.tag-bind-item.on { border-color:#c7a5e4; background:#fbf7ff; }
.tag-bind-ico { width:42px; height:42px; flex:0 0 42px; display:grid; place-items:center; overflow:hidden; border-radius:11px; background:#f1e8fa; color:#5b2a82; font-size:17px; }
.tag-bind-ico.photo img { width:100%; height:100%; object-fit:contain; background:#f6f1fb; display:block; }
.tag-bind-copy { flex:1; min-width:0; }
.tag-bind-copy b { display:block; color:#2e1d42; font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.tag-bind-copy i { display:block; margin-top:3px; color:#a092ab; font-family:-apple-system,"Microsoft YaHei",sans-serif; font-size:8px; font-style:normal; }
.tag-bind-item em { flex:0 0 auto; color:#b08b52; font-size:8px; font-style:normal; }
</style>

<style scoped>
#app #screen-tag .tag-result { margin:10px 0 0 !important; padding:18px 18px 14px !important; min-height:0 !important; }
#app #screen-tag .qr-frame { width:166px !important; height:166px !important; padding:5px !important; }
#app #screen-tag .tag-result img { width:100% !important; height:100% !important; margin:0 !important; border-radius:0 !important; object-fit:contain !important; }
#app #screen-tag .tr-code-line { margin-top:7px !important; }
#app #screen-tag .tag-bind-card { display:flex; align-items:center; gap:9px; margin-top:10px; padding:10px; border:1px solid var(--sg-line-soft,#f2eaf5); border-radius:9px; background:#fff; }
#app #screen-tag .tag-bind-card div { flex:1; min-width:0; }
#app #screen-tag .tag-bind-card b { display:block; color:var(--sg-ink,#2e1d42); font-size:10px; }
#app #screen-tag .tag-bind-card i { display:block; margin-top:2px; color:var(--sg-muted,#9b8aa9); font-size:7.5px; font-style:normal; }
#app #screen-tag .tag-bind-card em { color:#c9a96a; font-size:8px; font-style:normal; white-space:nowrap; }
#app #screen-tag .tag-steps { margin-top:10px !important; }
#app #screen-tag .tr-lock { width:25px; height:25px; border-radius:7px; background:var(--sg-purple-100,#f1e9f8); display:flex; align-items:center; justify-content:center; font-size:12px; }
</style>

<style scoped>
#app #screen-tag .qr-frame { width:132px !important; height:132px !important; padding:6px !important; }
#app #screen-tag .tag-result img { width:100% !important; height:100% !important; margin:0 !important; border-radius:0 !important; object-fit:contain !important; }
.tag-feature { margin:8px 20px 0; padding:10px 12px; border:1px solid var(--sg-line-soft,#f2eaf5); border-radius:10px; background:#fff; }
.tag-feature b { display:block; color:var(--sg-ink,#2e1d42); font-size:10px; }
.tag-feature span { display:block; margin-top:3px; color:var(--sg-muted,#9b8aa9); font-size:8px; line-height:1.5; }
.tag-meta { display:grid; grid-template-columns:repeat(3,1fr); gap:7px; margin-top:10px; }
.tag-meta div { min-height:44px; padding:7px 8px; border:1px solid var(--sg-line-soft,#f2eaf5); border-radius:8px; background:#fff; }
.tag-meta span { display:block; color:var(--sg-muted,#9b8aa9); font-size:7px; }
.tag-meta b { display:block; margin-top:3px; color:var(--sg-ink,#2e1d42); font-size:8.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
</style>
<style scoped>
#app #screen-tag .tag-result img.tr-mark { width:22px !important; height:22px !important; margin:0 auto 3px !important; object-fit:contain !important; }
</style>

<style scoped>
#screen-tag > .tag-top { background:linear-gradient(135deg,#3B1D63,#5A2A8C 65%,#7A3CB0) !important; color:#fff !important; border-bottom:1px solid rgba(200,169,106,.35); }
#screen-tag .tag-page-title { color:#fff !important; }
#screen-tag .tag-back, #screen-tag .tag-history { color:#fff !important; background:rgba(255,255,255,.08) !important; border:1px solid rgba(255,255,255,.4) !important; }
.tag-qr-img { animation: qrReveal .78s cubic-bezier(.2,.8,.2,1) both; }
.qr-frame { animation: qrReveal .78s cubic-bezier(.2,.8,.2,1) both; }
@keyframes qrReveal {
  0% { clip-path: inset(49% 49% 49% 49% round 16px); opacity: 0; transform: scale(.92); }
  55% { opacity: 1; }
  100% { clip-path: inset(0 0 0 0 round 0); opacity: 1; transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) { .qr-frame { animation: none; } }
.tag-lookup button { color: #fff !important; }
.tag-sec > label.tag-mode { display: flex !important; align-items: center; gap: 7px; font-size: 10px !important; font-weight: 400 !important; color: var(--ink) !important; margin: 7px 0 0 !important; }
.tag-sec > label.tag-mode input { width: auto !important; margin: 0; }
</style>
