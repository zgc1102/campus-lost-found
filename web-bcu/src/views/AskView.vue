<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'

const emit = defineEmits(['nav'])
const question = ref('')
const asked = ref('')
const answer = ref('')
const sources = ref([])
const loading = ref(false)

const chips = ['访客怎么预约进北城', '校园卡丢了怎么办', '捡到东西应该交到哪里', '怎么认领丢的东西', '北城有哪些食堂']

const cleanAnswer = computed(() => {
  const text = String(answer.value || '')
    .replace(/\*\*/g, '')
    .replace(/\r/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim()
  if (!text) return ''
  return text.startsWith('根据资料') || !sources.value.length ? text : '根据资料：\n' + text
})

async function ask(q) {
  const text = (q || question.value).trim()
  if (text.length < 2) return
  question.value = text
  asked.value = text
  loading.value = true
  answer.value = ''
  sources.value = []
  try {
    const data = await api.askStream(text, (chunk) => { answer.value += chunk })
    if (data.answer && !answer.value) answer.value = data.answer
    sources.value = (data.sources || []).slice(0, 8)
  } catch (e) {
    answer.value = e.message || '问答服务暂时不可用'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  const q = new URLSearchParams(location.search).get('q') || sessionStorage.getItem('bcu:ask:q')
  if (q) {
    sessionStorage.removeItem('bcu:ask:q')
    ask(q)
  }
})
</script>

<template>
  <section class="screen active" id="screen-ask">
    <div class="topbar">
      <div class="back" @click="$emit('nav', '__back__')">‹</div>
      <div class="t">校园问答</div>
    </div>
    <div class="scroll">
      <div class="ask-hint">优先基于校园知识库（入校、校园卡、食堂、失物招领和平台使用）回答，答案会标注来源；知识库没有命中时会进入受限的通用校园向导，并提醒以学校最新公告为准。</div>

      <div class="ask-row">
        <input v-model="question" maxlength="200" placeholder="输入问题，例如：访客怎么预约进北城" @keyup.enter="ask()">
        <button type="button" class="btn" :disabled="loading" @click="ask()">问</button>
      </div>

      <div class="ask-chips">
        <span v-for="c in chips" :key="c" @click="ask(c)">{{ c }}</span>
      </div>

      <div v-if="asked" class="ask-card">
        <div class="ask-q">你问：{{ asked }}</div>
        <div v-if="loading" class="ask-thinking" role="status" aria-live="polite"><span class="ask-dots"><i></i><i></i><i></i></span><span>正在思考输出中…</span></div>
        <div v-if="answer" class="ask-a" style="white-space:pre-line">{{ cleanAnswer }}</div>
      </div>

      <div v-if="sources.length" class="ask-card" style="margin-top:10px">
        <div class="ask-src-title">参考资料</div>
        <div v-for="(s, i) in sources" :key="i" class="ask-src-item">
          <b>{{ s.title }}</b>
          <span>{{ String(s.text || '').replace(/\*\*/g, '').slice(0, 180) }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ask-hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--sub);
  margin: 2px 0 10px;
  max-width: 330px;
}
.ask-row {
  display: flex;
  gap: 7px;
  margin-bottom: 9px;
}
.ask-row input {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 11px;
  font-family: inherit;
  font-size: 12px;
  color: var(--ink);
}
.ask-row .btn {
  border-radius: 12px;
  padding: 0 18px;
  font-size: 13px;
}
.ask-thinking { display:flex; align-items:center; gap:6px; padding:8px 0 2px; color:var(--sub); font-size:10.5px; }
.ask-dots { display:inline-flex; gap:3px; }
.ask-dots i { width:5px; height:5px; border-radius:50%; background:var(--primary); display:inline-block; animation:askDot 1.1s infinite ease-in-out; }
.ask-dots i:nth-child(2) { animation-delay:.15s; }
.ask-dots i:nth-child(3) { animation-delay:.3s; }
@keyframes askDot { 0%, 70%, 100% { transform:translateY(0); opacity:.35; } 35% { transform:translateY(-3px); opacity:1; } }
.ask-chips {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-bottom: 12px;
}
.ask-chips span {
  font-size: 10px;
  color: var(--primary);
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 99px;
  padding: 5px 9px;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ask-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 12px 13px;
}
.ask-q {
  font-size: 12px;
  color: var(--sub);
  margin-bottom: 8px;
}
.ask-a {
  font-size: 13.5px;
  line-height: 1.8;
  color: #333;
  word-break: break-word;
}
.ask-src-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--sub);
  margin-bottom: 5px;
}
.ask-src-item {
  padding: 6px 0;
  border-top: 1px solid #ecf2f9;
}
.ask-src-item b {
  display: block;
  font-size: 11px;
  color: var(--primary);
  margin-bottom: 2px;
}
.ask-src-item span {
  display: block;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--sub);
}
</style>
