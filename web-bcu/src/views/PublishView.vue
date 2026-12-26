<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { api } from '../api'
import PublishKindSwitch from '../components/PublishKindSwitch.vue'

const props = defineProps({
  type: { type: String, default: 'lost' },
  helpCat: { type: String, default: 'help_borrow' },
  editItem: { type: Object, default: null }
})
const emit = defineEmits(['nav'])

// 列表页的 view 名与内容类型相反：寻物(lost) 对应「寻物启事」页(found)。
// 返回列表的去向由本页单独维护，不依赖列表页里的映射。
const LIST_PAGE_BY_KIND = { lost: 'found', found: 'lost' }

function listPageForKind(value) {
  return LIST_PAGE_BY_KIND[value] || 'found'
}

const kind = ref(props.type)
const helpCatLocal = ref(props.helpCat)
const isHelp = computed(() => kind.value === 'help')
const helpCats = [
  { id: 'help_borrow', name: '借用工具' },
  { id: 'help_errand', name: '代办跑腿' },
  { id: 'help_donate', name: '爱心捐赠' },
  { id: 'help_volunteer', name: '志愿帮忙' }
]
const form = reactive({
  title: '',
  category: '',
  desc: '',
  place: '',
  eventTime: '',
  phone: ''
})
const submitting = ref(false)
const result = ref(null)
const typeConfirm = ref(null)
const prechecking = ref(false)
const error = ref('')
const photo = ref('')
const photoOpen = ref(false)
const lastVision = ref(null)
const draftRestored = ref(false)
const visionState = ref('')
const needPhoneConfirm = ref(false)
const phoneConfirmed = ref(false)
const aiPanel = ref(false)
const aiData = ref(null)
const aiLoading = ref(false)
const descCount = computed(() => form.desc.length)
const fileInput = ref(null)
if (props.editItem) {
  const e = props.editItem
  kind.value = e.type === 'found' ? 'found' : 'lost'
  form.title = e.title || ''
  form.desc = e.desc || ''
  form.place = e.place || ''
  form.eventTime = e.eventTime || ''
  form.phone = (e.contact && e.contact.phone) || ''
  photo.value = e.photoUrl || e.photo || ''
  const reverse = { card: '证件', electronics: '电子设备', cloth: '衣物', bottle: '水杯', bag: '书包', other: '其他' }
  form.category = reverse[e.cat] || ''
}

const DRAFT_KEY = 'bcu:draft:publish'
function clearDraft() {
  localStorage.removeItem(DRAFT_KEY)
  draftRestored.value = false
  for (const k of ['title', 'category', 'desc', 'place', 'eventTime', 'phone']) form[k] = ''
}
onMounted(() => {
  if (props.editItem) return
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')
    for (const k of ['title', 'category', 'desc', 'place', 'eventTime', 'phone']) {
      if (d[k]) { form[k] = d[k]; draftRestored.value = true }
    }
  } catch (_) {}
  try {
    const ai = JSON.parse(sessionStorage.getItem('bcu:aiPhoto') || '{}')
    if (ai.photo) {
      photo.value = ai.photo
      if (!form.title && ai.category) form.title = String(ai.category).slice(0, 30)
      if (!form.desc) {
        form.desc = [ai.color, ai.brand, ai.features, ai.desc].filter(Boolean).join('，').slice(0, 300)
      }
      const bits = [ai.category, ai.color, ai.features].filter(Boolean)
      visionState.value = bits.length
        ? '智能识别完成，已自动填写：' + bits.slice(0, 3).join(' · ')
        : '智能识别没看清这张图片，请重新上传清晰的物品照片'
      sessionStorage.removeItem('bcu:aiPhoto')
    }
  } catch (_) {}
  try {
    const seed = JSON.parse(sessionStorage.getItem('bcu:publishSeed') || 'null')
    if (seed) {
      kind.value = 'lost'
      if (seed.title) form.title = String(seed.title).slice(0, 40)
      if (seed.desc) form.desc = String(seed.desc).slice(0, 300)
      if (seed.place) form.place = String(seed.place).slice(0, 30)
      if (seed.lastSeen) form.eventTime = String(seed.lastSeen).slice(0, 60)
      draftRestored.value = false
      sessionStorage.removeItem('bcu:publishSeed')
    }
  } catch (_) {}
})
watch(form, () => {
  if (props.editItem) return
  const d = {}
  for (const k of ['title', 'category', 'desc', 'place', 'eventTime', 'phone']) {
    d[k] = form[k]
  }
  localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
}, { deep: true })

const catMap = {
  '证件': 'card',
  '电子设备': 'electronics',
  '衣物': 'cloth',
  '水杯': 'bottle',
  '书包': 'bag',
  '其他': 'other'
}

async function aiFormat() {
  if (!form.title.trim() && !form.desc.trim()) return
  aiLoading.value = true
  try {
    aiData.value = await api.format(form.title.trim(), form.desc.trim(), form.place.trim())
    aiPanel.value = true
  } catch (e) {
    error.value = e.message || 'AI 整理失败'
  } finally { aiLoading.value = false }
}
function useAi() {
  if (!aiData.value) return
  if (aiData.value.summary) form.title = String(aiData.value.summary).slice(0, 30)
  if (aiData.value.desc) form.desc = String(aiData.value.desc).slice(0, 300)
  aiPanel.value = false
}
function fillDemo() {
  kind.value = 'lost'
  form.title = '白色有线耳机'
  form.category = '电子设备'
  form.desc = '白色有线耳机，带一个透明耳机盒，左耳外壳有一道浅划痕。'
  form.place = '1号教学楼 3 层'
  form.phone = '13800138000'
}

function onPhoto(e) {
  const file = e.target.files && e.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    const img = new Image()
    img.onload = () => {
      const max = 900
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      photo.value = canvas.toDataURL('image/jpeg', 0.78)
      analyzePhoto()
    }
    img.src = reader.result
  }
  reader.readAsDataURL(file)
}

function resetPhoto() {
  photo.value = ''
  photoOpen.value = false
  visionState.value = ''
  if (fileInput.value) fileInput.value.value = ''
}

function visionCategory(c) {
  const s = String(c || '')
  if (/校园卡|证件|身份证|学生证/.test(s)) return '证件'
  if (/耳机|电脑|手机|充电|键盘|电子/.test(s)) return '电子设备'
  if (/衣|裤|鞋|帽|围巾/.test(s)) return '衣物'
  if (/水杯|杯子|保温/.test(s)) return '水杯'
  if (/书包|背包|包/.test(s)) return '书包'
  return '其他'
}

function applyVision(v) {
  if (!v) return
  form.title = String(v.category || '未识别物品').slice(0, 30)
  form.desc = [v.color, v.brand, v.features, v.desc].filter(Boolean).join('，').slice(0, 300)
  form.category = visionCategory(v.category)
  visionState.value = '已用智能识别结果覆盖标题、描述和分类'
}

async function analyzePhoto() {
  if (!photo.value) return
  visionState.value = '正在识别中，请稍后…'
  try {
    const d = await Promise.race([
      api.vision(photo.value),
      new Promise((_, reject) => setTimeout(() => reject(new Error('识别超时')), 20000))
    ])
    if (d && d.ok !== false) {
      lastVision.value = d
      const bits = [d.category, d.color, d.features, d.desc].filter(Boolean)
      const hadTitle = !!form.title.trim()
      const hadDesc = !!form.desc.trim()
      if (!hadTitle && d.category) form.title = String(d.category).slice(0, 30)
      if (!hadDesc) {
        form.desc = [d.color, d.brand, d.features, d.desc].filter(Boolean).join('，').slice(0, 300)
      }
      if (!form.category) form.category = visionCategory(d.category)
      visionState.value = bits.length
        ? (hadTitle || hadDesc
          ? '智能识别完成，已保留你填写的内容；如需覆盖请点「重新拍照 / 上传」'
          : '智能识别完成，已自动填写：' + bits.slice(0, 3).join(' · '))
        : '智能识别没有提取到物品特征，请重新上传清晰的物品照片'
    } else {
      visionState.value = '智能识别没看清：' + (d?.reason || '请手动填写标题和描述')
    }
  } catch (e) {
    visionState.value = '智能识别失败，请重新上传清晰的物品照片，或手动填写标题和描述'
  }
}

const typeLabel = computed(() => isHelp.value ? '爱心求助' : (kind.value === 'lost' ? '寻物启事' : '失物招领'))
const helpName = computed(() => ({
  help_borrow: '借用工具',
  help_errand: '代办跑腿',
  help_donate: '爱心捐赠',
  help_volunteer: '志愿帮忙'
}[helpCatLocal.value] || '爱心求助'))

async function submit() {
  error.value = ''
  if (form.title.trim().length < 2) { error.value = '标题至少写两个字'; return }
  if (form.desc.trim().length < 5) { error.value = '说明再具体一点，至少 5 个字'; return }
  if (isHelp.value && !form.phone.trim()) { error.value = '爱心求助请先留下手机号，方便对方确认后联系你'; return }
  submitting.value = true
  try {
    const item = {
      type: isHelp.value ? 'help' : kind.value,
      cat: isHelp.value ? helpCatLocal.value : (catMap[form.category] || 'other'),
      helpCat: isHelp.value ? helpCatLocal.value : '',
      title: form.title.trim(),
      desc: form.desc.trim(),
      place: form.place.trim() || '未填写地点',
      eventTime: form.eventTime || '',
      contact: { phone: form.phone.trim() },
      photo: photo.value || null,
      phoneConfirmed: phoneConfirmed.value
    }
    if (!isHelp.value) {
      prechecking.value = true
      try {
        const pre = await api.precheck(item)
        if (pre && pre.suggestion && pre.suggestion !== item.type) {
          typeConfirm.value = {
            item,
            from: item.type,
            to: pre.suggestion,
            checkId: pre.checkId,
            reason: pre.ai?.reason || '标题和描述更像另一种类型'
          }
          submitting.value = false
          prechecking.value = false
          return
        }
        if (pre && pre.checkId) item.checkId = pre.checkId
      } catch (_) {
        // AI 预检失败不阻塞发布，后面正式审核仍会兜底
      } finally {
        prechecking.value = false
      }
    }
    await doCreate(item)
  } catch (e) {
    if (e.body && e.body.needConfirm) {
      needPhoneConfirm.value = true
      error.value = '这个号码需要确认，请核对后勾选'
    } else {
      error.value = e.message || '提交失败，请稍后再试'
    }
    submitting.value = false
  }
}

async function doCreate(item) {
  submitting.value = true
  error.value = ''
  try {
    const saved = props.editItem
      ? await api.update(props.editItem.id, item)
      : await api.create(item)
    result.value = saved
    try { sessionStorage.setItem('bcu:lastResult', JSON.stringify(saved)) } catch (e) {}
    localStorage.removeItem(DRAFT_KEY)
    emit('nav', 'success')
  } catch (e) {
    if (e.body && e.body.needConfirm) {
      needPhoneConfirm.value = true
      error.value = '这个号码需要确认，请核对后勾选'
    } else {
      error.value = e.message || '提交失败，请稍后再试'
    }
  } finally {
    submitting.value = false
  }
}

async function confirmTypeChange(change) {
  const c = typeConfirm.value
  if (!c) return
  typeConfirm.value = null
  const item = { ...c.item }
  if (change) {
    kind.value = c.to
    item.type = c.to
    item.checkId = c.checkId
  } else {
    item.checkId = c.checkId
  }
  await doCreate(item)
}
function askDetective() {
  if (!result.value) return
  try {
    sessionStorage.setItem('bcu:radarSeed', JSON.stringify({
      title: result.value.title || '',
      place: result.value.place || '',
      cat: result.value.cat || 'other',
      lastSeen: result.value.lastSeen || '',
      published: true
    }))
  } catch (_) {}
  emit('nav', 'radar')
}
</script>

<template>
  <section class="screen active" id="screen-publish">
    <div class="topbar">
      <div class="back" @click="$emit('nav', isHelp ? 'help' : listPageForKind(kind))">‹</div>
      <div class="t">{{ isHelp ? '发布爱心求助' : '发布启事' }}</div>
    </div>

    <div class="scroll">
      <div class="pub-head">
        <div class="ph-t">{{ isHelp ? '发布一条爱心求助' : '发布一条启事' }}</div>
        <div class="ph-s">发布前先审文字和图片，违规内容发不出去</div>
        <div class="ph-steps"><span>1 填写</span><i></i><span>2 智能审核</span><i></i><span>3 上架</span></div>
        <div v-if="draftRestored" class="draft-note">
          <span>已恢复上次草稿，可继续填写或清空。</span>
          <button type="button" @click="clearDraft">清空草稿</button>
        </div>
      </div>
      <div class="warn-box">❗禁止发布现金、贵重物品、危险品、药品；虚假信息会被下架并限制发布权限。</div>

      <PublishKindSwitch v-model="kind" />

      <div v-if="isHelp" class="help-picker">
        <button v-for="c in helpCats" :key="c.id" type="button" :class="{ on: helpCatLocal === c.id }" @click="helpCatLocal = c.id">{{ c.name }}</button>
      </div>

      <div v-if="typeConfirm" class="tc-overlay">
        <div class="type-confirm">
          <div class="tc-kicker">发布前确认</div>
          <h3>你发的这条，更像「{{ typeConfirm.to === 'found' ? '失物招领' : '寻物启事' }}」</h3>
          <p>你选的是「{{ typeConfirm.from === 'found' ? '失物招领' : '寻物启事' }}」。AI 判断依据：{{ typeConfirm.reason }}</p>
          <div class="tc-actions">
            <button type="button" class="btn" @click="confirmTypeChange(true)">改为{{ typeConfirm.to === 'found' ? '失物招领' : '寻物启事' }}发布</button>
            <button type="button" class="btn ghost" @click="confirmTypeChange(false)">仍然按原类型发布</button>
            <button type="button" class="btn ghost" @click="typeConfirm = null">返回修改</button>
          </div>
          <div class="tc-note">最终由你决定；选“仍然按原类型发布”不会被阻止。</div>
        </div>
      </div>

      <div v-if="result" class="okpanel" style="margin-top:14px">
        <div class="big">✓</div>
        <h2>{{ result.status === 'approved' ? '已发布成功' : result.status === 'rejected' ? '内容被拦截' : '已提交，等待审核' }}</h2>
        <p>{{ result.rejectReason || '智能审核会先看文字和图片，通过后其他同学才能看到。' }}</p>
        <button type="button" class="btn" style="width:100%" @click="$emit('nav', isHelp ? 'help' : listPageForKind(kind))">返回列表</button>
        <button v-if="!isHelp && kind === 'lost' && result.status === 'approved'" type="button" class="btn ghost" style="width:100%;margin-top:8px" @click="askDetective">让 AI 侦探帮我找下一步</button>
      </div>

      <template v-else>
        <div v-if="isHelp" class="form-card">
          <div class="fc-title">求助方向</div>
          <div class="sa" style="padding:10px 0">{{ helpName }} · 写清时间、地点、用途，越具体越容易有人帮。</div>
        </div>

        <div class="form-card">
          <div class="fc-title"><span>01</span>基本信息</div>
          <div class="form-item">
            <label>物品名称 <span class="req">*</span></label>
            <input v-model="form.title" maxlength="30" :placeholder="isHelp ? '例如：想借一把雨伞' : '例如：白色有线耳机'">
          </div>
          <div class="form-item">
            <label>物品分类</label>
            <select v-model="form.category">
              <option value="">不选则归入「其他」</option>
              <option>证件</option>
              <option>电子设备</option>
              <option>衣物</option>
              <option>水杯</option>
              <option>书包</option>
              <option>其他</option>
            </select>
          </div>
          <div class="form-item">
            <label>{{ kind === 'lost' ? '丢失地点' : '捡到地点' }}</label>
            <input v-model="form.place" maxlength="40" placeholder="不填也可以，例如：1号教学楼 3 层">
          </div>
          <div v-if="!isHelp" class="form-item">
            <label>{{ kind === 'lost' ? '丢失时间' : '捡到时间' }}</label>
            <input v-model="form.eventTime" type="datetime-local">
            <div class="tip-small">不填就记为提交时间</div>
          </div>
        </div>

        <div class="form-card">
          <div class="fc-title"><span>02</span>描述</div>
          <div class="form-item">
            <label>物品描述 <span class="req">*</span></label>
            <textarea v-model="form.desc" maxlength="300" :placeholder="isHelp ? '说明需求、时间和地点' : '颜色、划痕、标记……越具体越容易核对'"></textarea>
            <div class="tip-small">{{ descCount }}/300 · 超过 60 字建议让智能助手精简</div>
            <button type="button" class="btn ghost" style="width:100%;margin-top:8px" :disabled="aiLoading" @click="aiFormat">{{ aiLoading ? 'AI 整理中…' : '✨ AI 帮我整理成模板' }}</button>
          </div>
          <div v-if="aiPanel && aiData" class="ai-format" style="display:block">
            <div class="af-head">AI 整理建议</div>
            <div class="af-row"><span class="af-k">摘要</span><span>{{ aiData.summary }}</span></div>
            <div class="af-row"><span class="af-k">描述</span><span>{{ aiData.desc }}</span></div>
            <div class="af-tags"><span v-for="t in (aiData.fields ? Object.values(aiData.fields) : [])" :key="t">{{ t }}</span></div>
            <div class="af-acts">
              <button type="button" class="btn ok" @click="useAi">用这个</button>
              <button type="button" class="btn ghost" @click="aiFormat">重新生成</button>
              <button type="button" class="btn ghost" @click="aiPanel = false">不用了</button>
            </div>
          </div>
        </div>

        <div class="form-card">
          <div class="fc-title"><span>03</span>图片与联系方式</div>
          <div class="form-item">
            <label>物品图片（选填，1 张）</label>
            <div v-if="!photo" class="upload-box" @click="fileInput && fileInput.click()">
              <div class="ub-ico">📷</div>
              <div class="ub-t">点击上传 / 拍照</div>
              <div class="ub-s">智能识别物品、颜色和特征，自动帮写描述</div>
            </div>
            <div v-else class="photo-picked">
              <img :src="photo" alt="预览" @click="photoOpen = true">
              <div v-if="visionState" class="vision-pill" :class="{ busy: visionState.includes('正在'), ok: visionState.includes('完成'), bad: visionState.includes('没看清') || visionState.includes('失败') }">
                <i v-if="visionState.includes('正在')" class="vision-spin"></i>
                <i v-else-if="visionState.includes('完成')">✓</i>
                <i v-else>!</i>
                <span>{{ visionState }}</span>
              </div>
              <button v-if="lastVision" type="button" class="vision-apply" @click="applyVision(lastVision)">用识别结果覆盖标题、描述和分类</button>
              <button type="button" class="photo-change" @click="resetPhoto">重新拍照 / 上传</button>
            </div>
            <div v-if="photoOpen" class="photo-viewer" @click="photoOpen = false">
              <img :src="photo" alt="查看大图">
              <button type="button" @click.stop="photoOpen = false">✕</button>
            </div>
            <input ref="fileInput" type="file" accept="image/*" capture="environment" style="display:none" @change="onPhoto">
          </div>
          <div class="form-item">
            <label>联系电话（选填）</label>
            <input v-model="form.phone" maxlength="20" placeholder="会在列表里脱敏显示">
            <div class="tip-small">会在列表里脱敏显示</div>
          </div>
        </div>

        <div v-if="form.title || form.desc" class="ai-pub-preview">
          <div class="app-head">智能发布预览 <span>提交前先看一眼</span></div>
          <b>{{ form.title || '还没写标题' }}</b>
          <p>{{ form.desc || '还没写描述' }}</p>
          <div class="app-meta">{{ form.category || '未分类' }} · {{ form.place || '未填写地点' }}</div>
          <div v-if="visionState" class="app-meta">{{ visionState }}</div>
        </div>

        <div v-if="error" class="warn-box" style="margin-bottom:10px">{{ error }}</div>
        <label v-if="needPhoneConfirm" style="display:flex;align-items:center;gap:6px;font-size:10px;color:var(--sub);margin-bottom:10px">
          <input v-model="phoneConfirmed" type="checkbox" style="width:auto;margin:0;accent-color:var(--primary)">
          我确认这个号码正确，可以联系到我
        </label>

        <button type="button" class="submit-btn" :disabled="submitting || prechecking" @click="submit">
          {{ prechecking ? 'AI 正在审核（含联网复核）…' : (submitting ? '正在提交…' : '提交发布 · 先核对类型再审核') }}
        </button>
        <div class="pub-note">提交前先核对类型；提交后 AI 审核文字和图片，必要时联网复核网络用语，通过后上架。智能匹配仅供参考，实际以现场和校方失物招领点为准</div>
        <button type="button" class="btn ghost" style="width:100%;margin:10px 0 20px;padding:11px" @click="fillDemo">一键填入示例，快速体验</button>
      </template>
    </div>
  </section>
</template>

<style>
.form-card .form-item {
  margin: 12px 0;
}
.form-card .form-item label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #646a73;
  margin-bottom: 6px;
}
.form-card .form-item input,
.form-card .form-item textarea,
.form-card .form-item select {
  width: 100%;
  box-sizing: border-box;
  background: #f7f8fa;
  border: 1px solid #e8ecf7;
  border-radius: 11px;
  padding: 10px 11px;
  font-family: inherit;
  font-size: 12px;
  color: #1c252e;
  outline: none;
}
.form-card .form-item textarea {
  min-height: 92px;
  resize: vertical;
  line-height: 1.65;
}
.form-card .form-item input:focus,
.form-card .form-item textarea:focus {
  background: #fff;
  border-color: #4b5fa8;
}
.pub-note {
  font-size: 9px;
  line-height: 1.6;
  color: #7b8290;
  text-align: center;
  padding: 4px 8px 20px;
}
</style>

<style>
.type-tab { display: flex; gap: 4px; background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 4px; }
.type-tab button { flex: 1; border: 0; background: transparent; border-radius: 10px; padding: 9px 4px; font-family: inherit; font-size: 11px; color: var(--sub); }
.type-tab button.active { background: linear-gradient(135deg, #2b3c81, #4b5fa8); color: #fff; font-weight: 600; }
.help-picker { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; }
.help-picker button { border: 1px solid var(--line); border-radius: 11px; background: #fff; padding: 9px; font-family: inherit; font-size: 10.5px; color: var(--sub); }
.help-picker button.on { background: #e8ecf7; border-color: #2b3c81; color: #2b3c81; font-weight: 600; }
</style>

<style>
.pub-head { margin-top: 8px; }
</style>



<style scoped>
.ai-pub-preview { background:#f9fafe; border:1px solid #d4e5f7; border-radius:13px; padding:11px 12px; margin:0 0 10px; }
.app-head { display:flex; justify-content:space-between; font-size:10px; color:#2b3c81; font-weight:600; margin-bottom:7px; }
.app-head span { color:#7b8290; font-weight:400; }
.ai-pub-preview b { display:block; font-size:13px; color:#2b3c81; }
.ai-pub-preview p { margin:4px 0; font-size:10.5px; line-height:1.7; color:#646a73; }
.app-meta { font-size:9px; color:#7b8290; margin-top:3px; }
</style>




<style scoped>
.photo-picked { position:relative; }
.photo-picked img { width:100%; height:210px; object-fit:contain; object-position:center; background:#f9fafe; border-radius:14px; display:block; }
.vision-pill { display:flex; align-items:center; gap:6px; margin-top:7px; padding:7px 9px; border-radius:9px; font-size:10px; line-height:1.5; background:#e8ecf7; color:#2b3c81; }
.vision-pill i { width:15px; height:15px; flex:0 0 15px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-style:normal; font-size:10px; }
.vision-pill.busy i { border:2px solid #d6ddf0; border-top-color:#2b3c81; animation:spin 1s linear infinite; }
.vision-pill.ok { background:#eaf7ee; color:#2f7d46; }
.vision-pill.ok i { background:#2f7d46; color:#fff; }
.vision-pill.bad { background:#fdf2f2; color:#a94a4a; }
.vision-pill.bad i { background:#f3cfcf; color:#a94a4a; }
.vision-spin { display:block !important; }
.photo-change { width:100%; margin-top:6px; border:1px dashed #d6ddf0; background:#f9fafe; color:#2b3c81; border-radius:9px; padding:7px; font-family:inherit; font-size:10px; }
@keyframes spin { to { transform:rotate(360deg); } }
</style>


<style scoped>
.photo-viewer { position:fixed; inset:0; z-index:999; background:rgba(7,11,31,.94); display:flex; align-items:center; justify-content:center; padding:18px; }
.photo-viewer img { max-width:100%; max-height:86vh; border-radius:10px; object-fit:contain; }
.photo-viewer button { position:fixed; top:18px; right:18px; width:34px; height:34px; border-radius:50%; border:0; background:rgba(255,255,255,.16); color:#fff; font-size:17px; }
</style>



<style scoped>
.vision-apply { width:100%; margin-top:6px; border:1px solid #d6ddf0; background:#e8ecf7; color:#2b3c81; border-radius:9px; padding:7px; font-family:inherit; font-size:10.5px; }
</style>


<style scoped>
.draft-note { display:flex; align-items:center; justify-content:space-between; gap:8px; background:#e8ecf7; color:#2b3c81; border-radius:9px; padding:8px 10px; margin:0 0 10px; font-size:10.5px; }
.draft-note button { border:0; background:transparent; color:#2b3c81; text-decoration:underline; font-family:inherit; font-size:10.5px; white-space:nowrap; }
</style>





<style scoped>
.tc-overlay { position:fixed; inset:0; z-index:9999; background:rgba(17,22,43,.62); display:flex; align-items:center; justify-content:center; padding:18px; }
.type-confirm { width:min(420px,100%); max-height:86vh; overflow:auto; padding:16px; border:1px solid #e7c98f; border-radius:14px; background:#fff9ec; box-shadow:0 18px 50px rgba(9,14,36,.28); }
.tc-kicker { font-size:9px; letter-spacing:.12em; color:#a56a16; }
.type-confirm h3 { margin:5px 0 6px; font-size:14px; color:#5b3a10; }
.type-confirm p { margin:0; font-size:10px; line-height:1.7; color:#7c6648; }
.tc-actions { display:flex; flex-direction:column; gap:6px; margin-top:10px; }
.tc-actions .btn { width:100%; }
.tc-note { margin-top:7px; font-size:8.5px; color:#9b8768; }
</style>
