<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
import { compressImage } from '../utils/image'
import ImageViewer from '../components/ImageViewer.vue'
import { useChatScroll } from '../composables/useChatScroll'

const props = defineProps({
  code: { type: String, default: '' }
})
const emit = defineEmits(['nav'])
const tag = ref(null)
const loading = ref(true)
const error = ref('')
const message = ref('')
const contact = ref('')
const itemName = ref('')
const sent = ref(false)
const sending = ref(false)
const reportId = ref('')
const photo = ref('')
const photoMsg = ref('')
const viewerUrl = ref('')
const chat = ref([])
const chatText = ref('')
const { listEl, onScroll, scrollToBottom } = useChatScroll(chat)

onMounted(async () => {
  if (!props.code) { error.value = '拾光码链接不完整'; loading.value = false; return }
  try {
    tag.value = await api.tag(props.code)
    itemName.value = tag.value.itemName || ''
  } catch (e) {
    error.value = e.message || '拾光码不存在'
  } finally {
    loading.value = false
  }
})

async function onPhoto(e) {
  const file = e.target.files && e.target.files[0]
  if (!file) return
  if (!/^image\//.test(file.type)) { photoMsg.value = '请选择图片文件'; return }
  try {
    photoMsg.value = '正在压缩图片…'
    photo.value = await compressImage(file)
    photoMsg.value = ''
  } catch (err) {
    photoMsg.value = err.message || '图片读取失败'
  }
  e.target.value = ''
}
function openPhoto() {
  if (photo.value) viewerUrl.value = photo.value
}
async function send() {
  if (!contact.value.trim()) {
    error.value = '请先留下手机号，方便失主联系你'
    return
  }
  if (!message.value.trim()) {
    error.value = '留一句「我捡到了」，失主才能找到你'
    return
  }
  sending.value = true
  error.value = ''
  try {
    const r = await api.notifyTag(props.code, {
      message: message.value.trim(),
      contact: contact.value.trim(),
      itemName: itemName.value.trim(),
      photo: photo.value || ''
    })
    reportId.value = r.reportId || ''
    sent.value = true
    if (reportId.value) loadChat()
  } catch (e) {
    error.value = e.message || '通知发送失败'
  } finally {
    sending.value = false
  }
}

async function loadChat() {
  if (!reportId.value) return
  try {
    const r = await api.reportMessages(reportId.value)
    chat.value = r.messages || []
  } catch (_) {}
}

async function sendChat() {
  if (!chatText.value.trim() || !reportId.value) return
  try {
    await api.reportSend(reportId.value, chatText.value.trim())
    chatText.value = ''
    await loadChat()
  } catch (e) { error.value = e.message || '发送失败' }
}
</script>

<template>
  <section class="screen active tag-scan-screen">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'home')">‹</div>
      <div class="t">拾光码 · 联系失主</div>
    </div>

    <div class="scroll tag-scan-body">
      <div v-if="loading" class="empty">正在读取拾光码…</div>
      <template v-else-if="error && !tag">
        <div class="warn-box">{{ error }}</div>
        <button type="button" class="primary" @click="$emit('nav', 'home')">返回首页</button>
      </template>
      <template v-else>
        <div v-if="tag.deactivated" class="scan-deactivated">
          <div class="scan-icon off">🔖</div>
          <h2>{{ tag.inactiveReason === 'returned' ? '物品已找回' : '此码已注销' }}</h2>
          <p>感谢您愿意扫这一下，也感谢您的一份善意。</p>
          <p>{{ tag.inactiveReason === 'returned' ? '失主已经确认物品找回，这个拾光码已自动停用。' : '这个拾光码已经被失主主动注销，不能再发送消息了。' }}</p>
          <button type="button" class="primary" @click="$emit('nav', 'home')">了解北城校园拾光里</button>
        </div>
        <template v-else>
        <div class="scan-card">
          <div class="scan-icon">🔖</div>
          <div class="scan-kicker">北城校园拾光里</div>
          <h2>{{ tag.itemName || '这位同学丢了东西' }}</h2>
          <p v-if="tag.note">{{ tag.note }}</p>
          <p v-if="tag.mode === 'phone'" class="scan-phone">失主联系方式：{{ tag.phoneFull || tag.phoneMasked || '已隐藏' }}</p>
        <p v-else class="scan-phone">联系方式不公开，留言后由失主决定是否回复</p>
          <p class="scan-hint">你不需要注册，也不用曝光自己。留一句话，失主会收到通知。</p>
          <div class="scan-policy">此码长期有效 · 不随网站版本更新失效</div>
          <div class="scan-verified">✓ 官方校验通过 · 码有效</div>
          <div class="scan-trust">
            <b>官方站点：shiguangli.work</b>
            <span>只在本站内留言，不会要求转账、付款、下载 App 或填写银行卡。</span>
          </div>
        </div>

        <div v-if="sent" class="scan-done">
          <b>已通知失主</b>
          <span>失主会在「通知」里看到你的留言。谢谢你把东西还回去。</span>
          <div v-if="photo" style="margin-top:7px"><img :src="photo" alt="你上传的物品照片" title="双击查看大图" style="max-width:100%;max-height:180px;border-radius:9px;border:1px solid #e8ecf7;cursor:zoom-in" @dblclick="openPhoto"></div>
        </div>
        <div v-if="sent && reportId" class="scan-chat">
          <div class="sc-title">和失主匿名沟通</div>
          <div ref="listEl" class="sc-messages" @scroll="onScroll">
            <div v-for="(m, i) in chat" :key="i" class="sc-msg" :class="m.from === 'finder' ? 'mine' : 'other'">
              <span>{{ m.text }}</span>
            </div>
          </div>
          <div class="sc-input">
            <input v-model="chatText" maxlength="200" placeholder="回复失主，不需要暴露手机号">
            <button type="button" @click="sendChat">发送</button>
          </div>
        </div>
        <div v-else class="scan-form">
          <label>你捡到了什么</label>
          <input v-model="itemName" maxlength="40" placeholder="例如：一把黑色雨伞">
          <label>给失主留言</label>
          <textarea v-model="message" maxlength="160" placeholder="例如：我在图书馆一楼服务台捡到了，可以来这里拿"></textarea>
          <label>你的手机号（必填）</label>
          <input v-model="contact" maxlength="20" inputmode="tel" placeholder="手机号，只有失主能看到">
          <label>辛苦上传一张物品照片（可选）</label>
          <input type="file" accept="image/*" @change="onPhoto">
          <div class="tip-small">建议选择 2MB 以内的 JPG / PNG，系统会自动压缩。</div>
          <div v-if="photo" style="margin-top:6px"><img :src="photo" alt="物品照片" title="双击查看大图" style="max-width:100%;max-height:180px;border-radius:9px;border:1px solid #e8ecf7;cursor:zoom-in" @dblclick="openPhoto"></div>
          <div v-if="photoMsg" class="tip-small">{{ photoMsg }}</div>
          <div v-if="error" class="warn-box">{{ error }}</div>
          <button type="button" class="primary scan-submit" :disabled="sending" @click="send">{{ sending ? '发送中…' : '通知失主' }}</button>
        </div>
        </template>
      </template>
    </div>
  </section>
  <ImageViewer :src="viewerUrl" @close="viewerUrl = ''" />
</template>

<style scoped>
.tag-scan-screen { min-height: 100vh; background: #f7f8fa; }
.tag-scan-body { padding: 16px 14px 40px; }
.scan-card { background: #fff; border: 1px solid #e4eef7; border-radius: 18px; padding: 20px 16px; text-align: center; }
.scan-icon { width: 54px; height: 54px; margin: 0 auto 10px; border-radius: 16px; background: linear-gradient(145deg, #3b70a6, #2b3c81); display: flex; align-items: center; justify-content: center; font-size: 25px; }
.scan-kicker { font-size: 10px; letter-spacing: .12em; color: #646a73; }
.scan-card h2 { margin: 7px 0 8px; font-size: 19px; color: #1d2d3d; }
.scan-card p { margin: 5px 0; font-size: 12px; line-height: 1.7; color: #646a73; }
.scan-card .scan-phone { color: #2b3c81; font-weight: 600; }
.scan-card .scan-hint { margin-top: 12px; color: #8d9cab; font-size: 10.5px; }
.scan-form { background: #fff; border: 1px solid #e4eef7; border-radius: 16px; padding: 14px; margin-top: 12px; }
.scan-form label { display: block; font-size: 11px; color: #2b3c81; margin: 10px 0 5px; }
.scan-form label:first-child { margin-top: 0; }
.scan-form input, .scan-form textarea { width: 100%; box-sizing: border-box; border: 1px solid #e8ecf7; border-radius: 10px; background: #f7f8fa; padding: 10px; font-family: inherit; font-size: 12px; color: #1d2d3d; outline: none; }
.scan-form textarea { min-height: 86px; resize: vertical; }
.scan-submit { width: 100%; margin-top: 12px; }
.scan-done { background: #eaf7ee; border: 1px solid #cfe8d6; border-radius: 14px; padding: 16px; margin-top: 12px; text-align: center; }
.scan-done b { display: block; color: #2f7d46; font-size: 15px; margin-bottom: 6px; }
.scan-done span { display: block; color: #4f6b57; font-size: 11px; line-height: 1.7; }
</style>

<style scoped>
.scan-policy { margin-top:12px; display:inline-block; font-size:9.5px; color:#2b3c81; background:#e8ecf7; border:1px solid #d4e5f7; border-radius:99px; padding:5px 9px; }
</style>


<style scoped>
.scan-deactivated { background:#fff; border:1px solid #e4eef7; border-radius:18px; padding:26px 18px; text-align:center; }
.scan-deactivated .scan-icon.off { background:#e8eef5; filter:grayscale(1); }
.scan-deactivated h2 { margin:12px 0 8px; font-size:19px; color:#1d2d3d; }
.scan-deactivated p { margin:6px 0; font-size:11.5px; line-height:1.8; color:#646a73; }
.scan-deactivated .primary { margin-top:16px; width:100%; }
</style>


<style scoped>
.scan-trust { margin-top:10px; padding:9px 10px; border:1px dashed #d6ddf0; border-radius:10px; text-align:left; background:#f9fafe; }
.scan-trust b { display:block; font-size:10px; color:#2b3c81; margin-bottom:3px; }
.scan-trust span { display:block; font-size:9px; line-height:1.6; color:#646a73; }
</style>


<style scoped>
.scan-verified { margin-top:7px; display:inline-block; font-size:9px; color:#2f7d46; background:#eaf7ee; border:1px solid #cfe8d6; border-radius:99px; padding:4px 8px; }
</style>


<style scoped>
.scan-chat { background:#fff; border:1px solid #e8ecf7; border-radius:14px; padding:12px; margin-top:10px; }
.sc-title { font-size:11px; font-weight:600; color:#2b3c81; margin-bottom:8px; }
.sc-messages { height: min(42vh, 320px); min-height: 160px; overflow-y: auto; overscroll-behavior: contain; margin: 0 -2px; padding: 0 2px; scrollbar-width: thin; scrollbar-color: #c6d9ec transparent; }
.sc-messages::-webkit-scrollbar { width: 5px; }
.sc-messages::-webkit-scrollbar-thumb { background: #c6d9ec; border-radius: 99px; }
.sc-msg { display:flex; margin:5px 0; }
.sc-msg span { max-width:82%; font-size:11px; line-height:1.6; padding:7px 9px; border-radius:10px; }
.sc-msg.other span { background:#e8ecf7; color:#646a73; }
.sc-msg.mine { justify-content:flex-end; }
.sc-msg.mine span { background:#2b3c81; color:#fff; }
.sc-input { display:flex; gap:6px; margin-top:8px; }
.sc-input input { flex:1; min-width:0; background:#f7f8fa; border:1px solid #e8ecf7; border-radius:9px; padding:8px; font-family:inherit; font-size:10.5px; }
.sc-input button { border:0; background:#2b3c81; color:#fff; border-radius:9px; padding:0 10px; font-family:inherit; font-size:10px; }
</style>

