<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { api } from '../api'
import { DEMO_ANNOUNCEMENTS, demoToSlide } from '../data/announcements'

const emit = defineEmits(['nav', 'publish'])

const items = ref([])
const unread = ref(0)
const slides = ref([])
const slideIndex = ref(0)
let slideTimer = null
const defaultSlides = DEMO_ANNOUNCEMENTS.map(demoToSlide)

const stats = computed(() => {
  const pub = items.value.filter((x) => ['approved', 'claimed', 'closed'].includes(x.status))
  const closed = items.value.filter((x) => x.status === 'closed')
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return {
    total: pub.length,
    closed: closed.length,
    today: pub.filter((x) => (x.createdAt || 0) >= start.getTime()).length
  }
})

const shown = reactive({ total: 0, closed: 0, today: 0 })
const STATS_ANIM_KEY = 'bcu:home:stats-animated:v1'
let countFrame = null
let statsAnimatedThisMount = false
let statsAlreadyAnimated = false
try { statsAlreadyAnimated = sessionStorage.getItem(STATS_ANIM_KEY) === '1' } catch (_) {}
watch(stats, (val) => {
  cancelAnimationFrame(countFrame)
  if (statsAlreadyAnimated || statsAnimatedThisMount || (!val.total && !val.closed)) {
    shown.total = val.total
    shown.closed = val.closed
    shown.today = val.today
    return
  }
  const from = { ...shown }
  const start = performance.now()
  const step = (now) => {
    const p = Math.min(1, (now - start) / 650)
    const ease = 1 - Math.pow(1 - p, 3)
    shown.total = Math.round(from.total + (val.total - from.total) * ease)
    shown.closed = Math.round(from.closed + (val.closed - from.closed) * ease)
    shown.today = Math.round(from.today + (val.today - from.today) * ease)
    if (p < 1) {
      countFrame = requestAnimationFrame(step)
    } else {
      statsAnimatedThisMount = true
      try { sessionStorage.setItem(STATS_ANIM_KEY, '1') } catch (_) {}
    }
  }
  countFrame = requestAnimationFrame(step)
}, { immediate: true })

const helpEntries = [
  { cat: 'help_borrow', title: '借用工具', sub: '借伞 · 充电宝', icon: '☂️', tone: 'lilac' },
  { cat: 'help_errand', title: '代办跑腿', sub: '帮取 · 帮带', icon: '🏃', tone: 'peach' },
  { cat: 'help_donate', title: '爱心捐赠', sub: '闲置送人', icon: '🎁', tone: 'gold' },
  { cat: 'help_volunteer', title: '志愿帮忙', sub: '找人搭把手', icon: '🤝', tone: 'blue' }
]

const announcement = computed(() => slides.value[slideIndex.value] || slides.value[0] || defaultSlides[0])

function restartTimer() {
  clearTimeout(slideTimer)
  slideTimer = setTimeout(() => {
    if (document.hidden) return restartTimer()
    slideIndex.value = (slideIndex.value + 1) % Math.max(1, slides.value.length)
    restartTimer()
  }, 5500)
}

function goSlide(step) {
  const total = Math.max(1, slides.value.length)
  slideIndex.value = (slideIndex.value + step + total) % total
  restartTimer()
}

async function load() {
  const itemTask = api.items(true).then((list) => {
    if (Array.isArray(list)) items.value = list
  }).catch(() => {})
  const annTask = api.announcements().then((allAnns) => {
    const anns = (Array.isArray(allAnns) ? allAnns : []).filter((a) => !/测试|刷新测试|验收测试/.test(String(a.title || '') + String(a.body || '')))
    if (anns.length) {
      slides.value = anns.slice(0, 2).map((a) => ({
        star: a.pinned ? '📌' : '📢',
        name: a.title,
        sub: '校园公告 · ' + new Date(a.publishedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
        body: a.body || ''
      })).concat(defaultSlides).slice(0, 5)
      slideIndex.value = 0
    } else {
      slides.value = defaultSlides.slice()
    }
  }).catch(() => { slides.value = defaultSlides.slice() })
  const noticeTask = api.notices().then((noticeRes) => {
    unread.value = Number(noticeRes?.unread || 0)
  }).catch(() => {})
  await Promise.allSettled([itemTask, annTask, noticeTask])
  window.dispatchEvent(new Event('bcu:home-ready'))
}

onMounted(async () => {
  await load()
  restartTimer()
})
onUnmounted(() => {
  if (countFrame) cancelAnimationFrame(countFrame)
  clearTimeout(slideTimer)
})

function replayTour() {
  window.dispatchEvent(new Event('bcu:tour'))
}

function openAnnouncements() {
  emit('nav', 'announcements')
}
</script>

<template>
  <section class="screen active sg-home" id="screen-home">
    <header class="topbar sg-topbar">
      <button type="button" class="sg-icon-btn" title="搜索" aria-label="搜索" @click="$emit('nav', 'search')">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/></svg>
      </button>
      <div class="sg-brand">
        <b>拾光里</b>
        <i>BCU · 校园失物招领</i>
      </div>
      <div class="sg-top-actions">
        <button type="button" class="sg-icon-btn" title="通知" aria-label="通知" @click="$emit('nav', 'notices')">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
            <path d="M10 21h4"/>
          </svg>
          <span v-if="unread" class="sg-bell-dot">{{ unread > 99 ? '99+' : unread }}</span>
        </button>
        <button type="button" class="sg-icon-btn" title="我的" aria-label="我的" @click="$emit('nav', 'mine')">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>
        </button>
      </div>
    </header>

    <div class="scroll sg-scroll">
      <section class="sg-hero">
        <span class="sg-eyebrow">北京城市学院 · 公益失物招领</span>
        <h1>在北城丢了东西？<br>先别急，拾光里帮你找。</h1>
        <p class="sg-hero-sub">发布寻物或招领，AI 自动审核、自动匹配相似线索。找到后会通知你。</p>

        <div class="sg-hero-actions">
          <button type="button" class="sg-main-btn sg-main-lost" @click="$emit('publish', 'lost')">
            <span class="sg-btn-icon" aria-hidden="true">丢</span>
            <span><b>我丢了东西</b><i>发布寻物启事</i></span>
            <span class="sg-btn-arrow" aria-hidden="true">→</span>
          </button>
          <button type="button" class="sg-main-btn sg-main-found" @click="$emit('publish', 'found')">
            <span class="sg-btn-icon" aria-hidden="true">捡</span>
            <span><b>我捡到东西</b><i>发布失物招领</i></span>
            <span class="sg-btn-arrow" aria-hidden="true">→</span>
          </button>
        </div>

        <div class="sg-trust" aria-label="平台能力">
          <span>AI 自动审核</span>
          <span>相似线索匹配</span>
          <span>隐私保护</span>
          <span>公益免费</span>
        </div>

        <div class="sg-hero-meta">
          <span>已发布 <b>{{ shown.total }}</b></span>
          <span>已找回 <b>{{ shown.closed }}</b></span>
          <button type="button" @click="replayTour">第一次用？看导览 →</button>
        </div>
        <button type="button" class="sg-hero-all" @click="$emit('nav', 'lost')">
          <span>查看全部失物 / 寻物</span>
          <span aria-hidden="true">→</span>
        </button>
      </section>

      <section class="sg-notice sg-announcement" role="region" aria-label="校园公告">
        <div class="sg-ann-head">
          <span class="sg-notice-label">公告通知</span>
          <button type="button" @click="openAnnouncements">全部公告 →</button>
        </div>
        <button type="button" class="sg-ann-main" @click="openAnnouncements">
          <span class="sg-ann-icon">{{ announcement.star }}</span>
          <span class="sg-ann-copy">
            <b>{{ announcement.name }}</b>
            <i>{{ announcement.sub }}<span v-if="announcement.demo" class="sg-demo-badge">示例</span></i>
            <p>{{ announcement.body }}</p>
          </span>
          <span class="sg-ann-arrow" aria-hidden="true">→</span>
        </button>
        <div class="sg-ann-dots" aria-label="切换公告">
          <button
            v-for="(item, i) in slides"
            :key="'ann-dot-' + i"
            type="button"
            :class="{ on: i === slideIndex }"
            :aria-label="`第 ${i + 1} 条公告`"
            @click="goSlide(i - slideIndex)"
          />
        </div>
      </section>



      <section class="sg-section sg-secondary">
        <div class="sg-section-head">
          <div>
            <span class="sg-kicker">MORE THAN LOST &amp; FOUND</span>
            <h2>校园里的其他帮忙</h2>
          </div>
        </div>

        <div class="sg-tools-grid">
          <button type="button" class="sg-tool sg-tool-tag sg-feature-tag" @click="$emit('nav', 'tag')">
            <span class="sg-tool-head">
              <span class="sg-tool-mark sg-tool-qr">
                <svg viewBox="0 0 32 32" aria-hidden="true">
                  <rect x="3" y="3" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="2"/>
                  <rect x="20" y="3" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="2"/>
                  <rect x="3" y="20" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="2"/>
                  <rect x="6" y="6" width="3" height="3" fill="currentColor"/>
                  <rect x="23" y="6" width="3" height="3" fill="currentColor"/>
                  <rect x="6" y="23" width="3" height="3" fill="currentColor"/>
                  <path d="M15 3h2v2h-2zM19 3h2v2h-2zM15 7h2v3h-2zM19 8h2v2h-2zM14 13h3v3h-3zM19 13h2v2h-2zM25 13h3v2h-3zM14 18h2v2h-2zM18 17h3v3h-3zM25 18h3v2h-3zM14 23h2v4h-2zM18 23h3v2h-3zM23 22h4v3h-4zM19 27h3v2h-3zM26 26h3v3h-3z" fill="currentColor"/>
                </svg>
              </span>
              <span class="sg-tool-arrow">↗</span>
            </span>
            <b>拾光码</b>
            <i>贴一张码，捡到的人扫码就能联系你</i>
          </button>
          <button type="button" class="sg-tool sg-tool-detective sg-feature-detective" @click="$emit('nav', 'detective')">
            <span class="sg-tool-head">
              <span class="sg-tool-mark">
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="14" cy="14" r="7.5"/>
                  <path d="m19.5 19.5 7 7"/>
                  <path d="M10.5 15.2c2-4.5 5-4.5 7 0" stroke-width="1.4"/>
                  <circle cx="12" cy="11" r="1.1" fill="currentColor" stroke="none"/>
                </svg>
              </span>
              <span class="sg-tool-arrow">↗</span>
            </span>
            <b>寻物侦探</b>
            <i>按路线推一推，下一步去哪找</i>
          </button>
        </div>

        <div class="sg-help-strip">
          <div class="sg-help-head">
            <div>
              <span class="sg-kicker">CAMPUS HELPER</span>
              <b>爱心互助</b>
            </div>
            <button type="button" @click="$emit('nav', 'help')">全部 →</button>
          </div>
          <div class="sg-help-grid">
            <button v-for="item in helpEntries" :key="item.cat" :class="'tone-' + item.tone" type="button" @click="$emit('nav', 'help', item.cat)">
              <span class="sg-help-icon">{{ item.icon }}</span>
              <b>{{ item.title }}</b><i>{{ item.sub }}</i>
            </button>
          </div>
        </div>

        <button type="button" class="sg-guide-link" @click="$emit('nav', 'guide')">
          <span><b>初来北城，想先问一句？</b><i>访客进校、校园卡丢了、食堂在哪。</i></span>
          <span aria-hidden="true">→</span>
        </button>
      </section>

      <section class="sg-ai-card" aria-label="AI 智能审核系统">
        <div class="sg-ai-top">
          <span class="sg-ai-orb">AI</span>
          <div class="sg-ai-title-wrap">
            <span class="sg-kicker">AI 具体帮你做什么</span>
            <h2>AI 智能审核系统</h2>
            <p>从发布到认领，AI 全程把关。</p>
          </div>
          <span class="sg-ai-live">自动运行</span>
        </div>
        <div class="sg-ai-steps">
          <div><span>01</span><b>内容审核</b><i>文字 + 图片</i></div>
          <div><span>02</span><b>线索匹配</b><i>寻物 ↔ 招领</i></div>
          <div><span>03</span><b>认领核验</b><i>物品特征</i></div>
        </div>
      </section>

      <footer class="sg-footer">
        <div class="sg-footer-links">
          <button type="button" @click="$emit('nav', 'mine')">我的发布</button>
          <button type="button" @click="$emit('nav', 'legacy', 'about')">平台简介</button>
          <button type="button" @click="$emit('nav', 'legacy', 'contact')">联系方式</button>
          <button type="button" @click="$emit('nav', 'legacy', 'privacy')">隐私保护</button>
        </div>
        <div class="sg-footer-copy">BCU 北城校园拾光里 · 公益失物招领平台 · 不要求转账付款</div>
        <div class="sg-footer-beian">
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">京ICP备2026086408号-1</a>
        </div>
      </footer>
    </div>
  </section>
</template>

<style scoped>
.sg-home {
  background: #f7f8f8;
}

.sg-topbar {
  height: 62px;
  padding: 0 18px;
  gap: 10px;
  background: linear-gradient(120deg, #253443 0%, #26384b 55%, #43607d 100%);
  border-bottom: 0;
  box-shadow: 0 10px 26px rgba(29,40,51, .18);
}

.sg-brand { flex: 1; text-align: center; line-height: 1.05; }
.sg-brand b { display: block; font-size: 19px; letter-spacing: .12em; color: #fff; font-weight: 700; }
.sg-brand i { display: block; margin-top: 3px; color: rgba(255,255,255,.66); font-size: 9px; letter-spacing: .2em; font-style: normal; }

.sg-top-actions { display: flex; align-items: center; gap: 6px; }
.sg-icon-btn {
  position: relative;
  width: 34px; height: 34px;
  display: grid; place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,.28);
  background: rgba(255,255,255,.08);
  color: #fff;
  cursor: pointer;
  font-family: inherit;
  font-size: 16px;
}
.sg-icon-btn:hover { background: rgba(255,255,255,.18); }
.sg-help { font-size: 14px; font-weight: 700; }
.sg-bell-dot {
  position: absolute; right: -3px; top: -4px;
  min-width: 14px; height: 14px; padding: 0 3px;
  border-radius: 99px; background: #E05A5A; color: #fff;
  font-size: 8px; line-height: 14px; text-align: center;
}

.sg-scroll { padding-top: 16px !important; padding-bottom: 94px !important; }

.sg-hero {
  position: relative;
  overflow: hidden;
  padding: 26px 24px 22px;
  border-radius: 22px;
  color: #fff;
  background:
    radial-gradient(420px 220px at 100% 0%, rgba(200,169,106,.22), transparent 70%),
    linear-gradient(135deg, #233241 0%, #26384b 58%, #4d6b8a 100%);
  box-shadow: 0 18px 38px rgba(35,50,65, .24);
}
.sg-hero::after {
  content: "";
  position: absolute; right: -70px; top: -90px;
  width: 240px; height: 240px;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 50%;
  pointer-events: none;
}
.sg-eyebrow {
  display: block; color: #E8D3A7;
  font-family: -apple-system, "Microsoft YaHei", sans-serif;
  font-size: 9px; letter-spacing: .18em;
}
.sg-hero h1 {
  position: relative; z-index: 1;
  margin: 10px 0 10px;
  font-size: clamp(28px, 3.4vw, 42px);
  line-height: 1.25;
  font-weight: 650;
  letter-spacing: .01em;
}
.sg-hero-sub {
  position: relative; z-index: 1;
  margin: 0;
  max-width: 560px;
  color: rgba(255,255,255,.76);
  font-family: -apple-system, "Microsoft YaHei", sans-serif;
  font-size: 12px;
  line-height: 1.8;
}
.sg-hero-actions {
  position: relative; z-index: 1;
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
  margin-top: 20px;
}
.sg-main-btn {
  display: flex; align-items: center; gap: 10px;
  min-height: 62px; padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,.28);
  text-align: left; cursor: pointer;
  color: #fff;
  font-family: inherit;
  transition: transform .16s ease, box-shadow .16s ease, background .16s ease;
}
.sg-main-btn:hover { transform: translateY(-1px); box-shadow: 0 10px 24px rgba(22,35,49, .24); }
.sg-main-lost { background: #fff; color: #2c4054; border-color: #fff; }
.sg-main-found { background: rgba(255,255,255,.09); }
.sg-btn-icon {
  flex: 0 0 28px; width: 28px; height: 28px;
  display: grid; place-items: center;
  border-radius: 50%;
  background: #F0E4D0; color: #26384b;
  font-weight: 800; font-size: 14px;
}
.sg-main-found .sg-btn-icon { background: rgba(255,255,255,.15); color: #fff; }
.sg-main-btn b { display: block; font-size: 15px; line-height: 1.2; }
.sg-main-btn i { display: block; margin-top: 3px; font-style: normal; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; opacity: .64; }
.sg-btn-arrow { margin-left: auto; font-size: 16px; opacity: .55; }

.sg-trust {
  position: relative; z-index: 1;
  display: flex; flex-wrap: wrap; gap: 6px 14px;
  margin-top: 18px; padding-top: 14px;
  border-top: 1px solid rgba(255,255,255,.14);
  color: rgba(255,255,255,.68);
  font-family: -apple-system, "Microsoft YaHei", sans-serif;
  font-size: 10px;
}
.sg-trust span { display: flex; align-items: center; gap: 5px; }
.sg-trust span::before { content: ""; width: 4px; height: 4px; border-radius: 50%; background: #D9B875; }

.sg-hero-meta {
  position: relative; z-index: 1;
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px 15px;
  margin-top: 14px;
  color: rgba(255,255,255,.62);
  font-family: -apple-system, "Microsoft YaHei", sans-serif;
  font-size: 10px;
}
.sg-hero-meta b { color: #fff; }
.sg-hero-meta button {
  margin-left: auto;
  border: 0; background: transparent; padding: 0;
  color: #F0D8A6; font-family: inherit; font-size: 10px; cursor: pointer;
}
.sg-hero-all {
  position: relative; z-index: 1;
  display: inline-flex; align-items: center; gap: 5px;
  margin-top: 9px; padding: 0; border: 0; background: transparent;
  color: #F0D8A6; font-family: inherit; font-size: 10px; cursor: pointer;
}
.sg-hero-all span:last-child { font-size: 14px; line-height: 1; }

.sg-notice {
  display: block;
  width: 100%; margin-top: 14px; padding: 12px 14px 13px;
  border: 1px solid #e6e9eb; border-radius: 16px;
  background: #fff; color: #444e58;
  font-family: inherit;
  box-shadow: 0 10px 24px rgba(43,58,74, .07);
}
.sg-notice-label {
  flex: 0 0 auto; padding: 3px 6px; border-radius: 5px;
  background: #f0f2f3; color: #637b94;
  font-family: -apple-system, "Microsoft YaHei", sans-serif;
  font-size: 8px; font-weight: 600; white-space: nowrap;
}
.sg-ann-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 9px; }
.sg-ann-head button { border: 0; background: transparent; padding: 0; color: #7b8896; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; cursor: pointer; }
.sg-ann-main { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 104px; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; font-family: inherit; }
.sg-ann-icon { flex: 0 0 44px; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 12px; background: #f4f5f6; font-size: 21px; }
.sg-ann-copy { flex: 1; min-width: 0; height: 86px; display: flex; flex-direction: column; justify-content: center; overflow: hidden; }
.sg-ann-copy b { display: block; color: #293643; font-size: 15px; line-height: 1.45; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sg-ann-copy i { display: block; margin-top: 3px; color: #989ea5; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.3; font-style: normal; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sg-ann-copy p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; height: 33px; max-height: 33px; overflow: hidden; margin: 6px 0 0; color: #697076; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; line-height: 1.65; }
.sg-demo-badge { margin-left: 6px; padding: 1px 4px; border-radius: 4px; background: #F7F0E6; color: #AD9166; font-size: 7px; font-style: normal; }
.sg-ann-arrow { flex: 0 0 auto; color: #a7b2bd; font-size: 19px; }
.sg-ann-dots { display: flex; gap: 4px; margin: 9px 0 0 55px; }
.sg-ann-dots button { width: 5px; height: 5px; padding: 0; border: 0; border-radius: 99px; background: #e4e6e9; cursor: pointer; transition: width .18s ease, background .18s ease; }
.sg-ann-dots button.on { width: 16px; background: #607a94; }

.sg-notice.sg-notice-line {
  display: flex; align-items: center; gap: 6px;
  margin-top: 10px; padding: 8px 10px;
  border: 1px solid #eceef0; border-radius: 12px;
  background: #fff; box-shadow: 0 6px 18px rgba(43,58,74,.04);
}
.sg-notice-line-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; font-family: inherit; }
.sg-notice-line-emoji { flex: 0 0 auto; font-size: 14px; }
.sg-notice-line-text { flex: 0 1 auto; min-width: 0; color: #444e58; font-size: 10px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sg-notice-line-sub { flex: 1; min-width: 0; color: #9aa0a6; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sg-notice-line-count { flex: 0 0 auto; color: #a8aeb4; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.sg-notice-line-arrow { flex: 0 0 auto; color: #a3aeb8; font-size: 18px; line-height: 1; }

.sg-section { margin-top: 24px; }
.sg-section-head { display: flex; align-items: end; justify-content: space-between; gap: 10px; margin-bottom: 11px; }
.sg-section-head h2 { margin: 4px 0 0; font-size: 17px; font-weight: 650; color: #293643; }
.sg-section-head button { border: 0; background: transparent; padding: 0; color: #697c90; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; cursor: pointer; }
.sg-kicker { display: block; color: #A58B62; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; letter-spacing: .16em; font-weight: 700; }

.sg-ai-card {
  position: relative;
  overflow: hidden;
  margin-top: 9px; padding: 14px 15px 13px;
  border: 1px solid #e0e4e8;
  border-radius: 17px;
  background:
    radial-gradient(240px 150px at 100% 0%, rgba(200,169,106,.18), transparent 70%),
    linear-gradient(135deg, #f7f8f9 0%, #eceef0 100%);
  box-shadow: 0 12px 28px rgba(49,66,83, .09);
}
.sg-ai-card::after {
  content: "AI";
  position: absolute; right: -8px; bottom: -22px;
  color: rgba(65,93,122, .05);
  font-family: Georgia, serif; font-size: 92px; font-weight: 800;
  line-height: 1; pointer-events: none;
}
.sg-ai-top { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; }
.sg-ai-orb {
  flex: 0 0 45px; width: 45px; height: 45px;
  display: grid; place-items: center;
  border-radius: 14px;
  color: #fff;
  background: linear-gradient(145deg, #3f5770, #2c4054);
  box-shadow: 0 8px 18px rgba(55,77,100, .28);
  font-family: Georgia, serif; font-size: 17px; font-weight: 800; letter-spacing: .03em;
}
.sg-ai-title-wrap { flex: 1; min-width: 0; }
.sg-ai-title-wrap h2 { margin: 2px 0 0; color: #2c4054; font-size: 15px; font-weight: 650; }
.sg-ai-title-wrap p { margin: 3px 0 0; color: #76808a; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.5; }
.sg-ai-live { flex: 0 0 auto; padding: 3px 7px; border-radius: 999px; border: 1px solid #ced9e4; background: rgba(255,255,255,.58); color: #637b94; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; white-space: nowrap; }
.sg-ai-steps { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-top: 11px; }
.sg-ai-steps div { padding: 8px 9px; border: 1px solid rgba(255,255,255,.9); border-radius: 11px; background: rgba(255,255,255,.62); }
.sg-ai-steps span { display: block; color: #B09362; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.sg-ai-steps b { display: block; margin-top: 2px; color: #26384b; font-size: 10px; }
.sg-ai-steps i { display: block; margin-top: 2px; color: #858e97; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-style: normal; }

.sg-latest-rail { display: flex; gap: 8px; overflow-x: auto; padding: 1px 0 3px; scrollbar-width: none; }
.sg-latest-rail::-webkit-scrollbar { display: none; }
.sg-mini-item {
  flex: 1 1 0; min-width: 168px;
  display: flex; align-items: center; gap: 8px;
  padding: 9px 10px;
  border: 1px solid #ebedef; border-radius: 12px;
  background: #fff; text-align: left; cursor: pointer; font-family: inherit;
}
.sg-mini-item:hover { border-color: #ced9e4; }
.sg-mini-icon { flex: 0 0 31px; width: 31px; height: 31px; display: grid; place-items: center; border-radius: 9px; background: #f4f5f6; font-size: 16px; }
.sg-mini-copy { min-width: 0; display: block; }
.sg-mini-copy b { display: block; color: #2e3944; font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sg-mini-copy i { display: block; margin-top: 2px; color: #989ea5; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.sg-ai {
  padding: 18px 18px 16px;
  border: 1px solid #ebedef;
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 10px 26px rgba(43,58,74, .06);
}
.sg-ai h2 { margin: 4px 0 14px; font-size: 17px; font-weight: 650; color: #293643; }
.sg-ai-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.sg-ai-grid > div { padding-top: 12px; border-top: 1px solid #eef0f2; }
.sg-ai-grid span { display: block; color: #B69B6D; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.sg-ai-grid b { display: block; margin: 5px 0 4px; color: #2c4054; font-size: 12px; }
.sg-ai-grid p { margin: 0; color: #7a8087; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; line-height: 1.7; }

.sg-latest-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11px; }
.sg-item {
  display: flex; align-items: center; gap: 11px;
  padding: 12px;
  border: 1px solid #ebedef; border-radius: 15px;
  background: #fff; text-align: left; cursor: pointer;
  box-shadow: 0 8px 20px rgba(43,58,74, .05);
  font-family: inherit;
}
.sg-item:hover { border-color: #ced9e4; transform: translateY(-1px); }
.sg-item-icon {
  flex: 0 0 42px; width: 42px; height: 42px;
  display: grid; place-items: center;
  border-radius: 12px; background: #f4f5f6; font-size: 21px;
}
.sg-item-main { min-width: 0; display: block; }
.sg-item-type { display: inline-block; margin-bottom: 3px; padding: 2px 6px; border-radius: 5px; background: #f0f2f3; color: #637b94; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.sg-item-type.found { background: #FBF0EB; color: #A9674B; }
.sg-item-main b { display: block; color: #2e3944; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sg-item-main i { display: block; margin-top: 4px; color: #989ea5; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sg-empty { padding: 18px; border: 1px dashed #e0e3e6; border-radius: 14px; color: #9199a1; text-align: center; font-size: 11px; font-family: -apple-system, "Microsoft YaHei", sans-serif; }

.sg-tools-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.sg-tool {
  position: relative; overflow: hidden;
  min-height: 116px; padding: 12px;
  border: 1px solid #e4e8eb; border-radius: 16px;
  text-align: left; cursor: pointer; font-family: inherit;
}
.sg-tool:hover { filter: brightness(.99); transform: translateY(-1px); }
.sg-tool-tag { background: linear-gradient(145deg, #f7f8f9 0%, #e6e9ec 100%); }
.sg-tool-detective { background: linear-gradient(145deg, #f6f6f7 0%, #e9ecee 100%); }
.sg-tool-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 9px; }
.sg-tool-mark {
  width: 34px; height: 34px; display: grid; place-items: center;
  border-radius: 10px; background: rgba(255,255,255,.72);
  color: #26384b; font-size: 17px; font-weight: 700;
}
.sg-tool-detective .sg-tool-mark { color: #435e7a; }
.sg-tool-mark svg { width: 22px; height: 22px; display: block; }
.sg-tool-qr svg { width: 23px; height: 23px; }
.sg-tool-arrow { color: rgba(58,74,91,.45); font-size: 16px; }
.sg-tool b { display: block; color: #2c4054; font-size: 14px; }
.sg-tool i { display: block; margin-top: 3px; color: #757d85; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.55; font-style: normal; }

.sg-help-strip { margin-top: 14px; padding: 14px; border: 1px solid #EFE5E1; border-radius: 16px; background: #FFFCF8; }
.sg-help-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.sg-help-head b { display: block; margin-top: 2px; color: #5E4637; font-size: 13px; }
.sg-help-head button { border: 0; background: transparent; color: #AD8C7B; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; cursor: pointer; }
.sg-help-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.sg-help-grid button { min-height: 83px; padding: 9px 8px; border: 1px solid transparent; border-radius: 13px; text-align: left; cursor: pointer; font-family: inherit; }
.sg-help-grid button.tone-lilac { background: #f5f6f7; }
.sg-help-grid button.tone-peach { background: #FFF2EA; }
.sg-help-grid button.tone-gold { background: #FFF7E4; }
.sg-help-grid button.tone-blue { background: #f6f6f7; }
.sg-help-icon { width: 29px; height: 29px; display: grid; place-items: center; margin-bottom: 5px; border-radius: 9px; background: rgba(255,255,255,.7); font-size: 15px; }
.sg-help-grid b { display: block; color: #5B4637; font-size: 10px; }
.sg-help-grid i { display: block; margin-top: 2px; color: #A38B7B; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-style: normal; }

.sg-guide-link {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  width: 100%; margin-top: 14px; padding: 13px 15px;
  border: 1px solid #e7eaec; border-radius: 15px;
  background: #f4f5f6; text-align: left; cursor: pointer; font-family: inherit;
}
.sg-guide-link b { display: block; color: #394a5b; font-size: 11px; }
.sg-guide-link i { display: block; margin-top: 3px; color: #889098; font-size: 9px; font-style: normal; }
.sg-guide-link > span:last-child { color: #8898a8; font-size: 17px; }

.sg-footer { margin-top: 24px; padding: 18px 0 6px; border-top: 1px solid #e6e9eb; text-align: center; }
.sg-footer-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; }
.sg-footer-links button { border: 0; background: transparent; padding: 0; color: #8d969f; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; cursor: pointer; }
.sg-footer-copy { margin-top: 7px; color: #acb2b9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.sg-footer-beian { margin-top: 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.sg-footer-beian a { color: #acb2b9; text-decoration: none; }
.sg-footer-beian a:hover { text-decoration: underline; }

@media (max-width: 720px) {
  .sg-topbar { height: 58px; padding: 0 10px; }
  .sg-brand b { font-size: 17px; }
  .sg-brand i { font-size: 8px; }
  .sg-icon-btn { width: 31px; height: 31px; }
  .sg-scroll { padding-top: 12px !important; }
  .sg-hero { padding: 20px 16px 17px; border-radius: 18px; }
  .sg-hero h1 { font-size: 28px; margin: 7px 0 8px; }
  .sg-hero-sub { font-size: 11px; }
  .sg-hero-actions { margin-top: 15px; gap: 8px; }
  .sg-main-btn { min-height: 57px; padding: 8px 9px; gap: 7px; }
  .sg-main-btn b { font-size: 13px; }
  .sg-btn-icon { flex-basis: 24px; width: 24px; height: 24px; font-size: 12px; }
  .sg-btn-arrow { display: none; }
  .sg-trust { margin-top: 14px; padding-top: 11px; gap: 5px 10px; font-size: 9px; }
  .sg-hero-meta { margin-top: 11px; font-size: 9px; gap: 6px 10px; }
  .sg-hero-meta button { font-size: 9px; }
  .sg-notice { margin-top: 10px; padding: 11px 12px; }
  .sg-notice.sg-notice-line { padding: 8px 10px; }
  .sg-notice-line-sub { display: none; }
  .sg-ann-copy b { font-size: 14px; }
  .sg-ann-copy p { font-size: 9px; }
  .sg-ai-card { padding: 12px 12px 11px; }
  .sg-ai-orb { flex-basis: 38px; width: 38px; height: 38px; font-size: 14px; }
  .sg-ai-live { display: none; }
  .sg-ai-title-wrap h2 { font-size: 14px; }
  .sg-ai-steps { gap: 5px; }
  .sg-ai-steps div { padding: 7px; }
  .sg-ai-steps b { font-size: 9px; }
  .sg-tools-grid { gap: 8px; }
  .sg-tool { min-height: 104px; padding: 11px; }
  .sg-tool b { font-size: 13px; }
  .sg-tool i { font-size: 7.5px; }
  .sg-help-grid { grid-template-columns: repeat(2, 1fr); }
  .sg-section { margin-top: 19px; }
  .sg-section-head h2 { font-size: 15px; }
  .sg-latest-grid, .sg-ai-grid { grid-template-columns: 1fr; gap: 8px; }
  .sg-ai { padding: 15px 13px; }
  .sg-ai-grid > div { padding-top: 9px; }
  .sg-feature-grid { grid-template-columns: 1fr; }
  .sg-help-list { grid-template-columns: repeat(2, 1fr); }
  .sg-footer { padding-bottom: 14px; }
}
@media (min-width: 900px) {
  .sg-scroll { padding-bottom: 26px !important; }
}
</style>

<style scoped>
/* 北城 · 暖米白护眼首屏 */
.sg-hero {
  color: #2f342e;
  background:
    radial-gradient(420px 220px at 100% 0%, rgba(196,167,110,.18), transparent 70%),
    linear-gradient(135deg, #fbfdff 0%, #f2f7fc 62%, #e7f0f8 100%);
  box-shadow: 0 16px 34px rgba(80,74,58,.12);
}
.sg-hero::after { border-color: rgba(80,93,106,.12); }
.sg-eyebrow { color: #3e6a8e; }
.sg-hero h1 { color: #2f342e; }
.sg-hero-sub { color: #667686; }
.sg-hero-actions .sg-main-lost { background: #505d6a; color: #fff; border-color: transparent; }
.sg-hero-actions .sg-main-lost .sg-btn-icon { background: #f4eadb; color: #505d6a; }
.sg-hero-actions .sg-main-found { background: rgba(80,93,106,.08); color: #2f342e; border-color: rgba(80,93,106,.22); }
.sg-hero-actions .sg-main-found .sg-btn-icon { background: #e7eee5; color: #505d6a; }
.sg-trust { color: #6f776c; border-top-color: rgba(80,93,106,.16); }
.sg-trust span::before { background: #b58a58; }
.sg-hero-meta { color: #657687; }
.sg-hero-meta b { color: #2f342e; }
.sg-hero-meta button, .sg-hero-all { color: #3e6a8e; }
</style>
