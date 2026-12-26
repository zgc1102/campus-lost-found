<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import GuideCard from './GuideCard.vue'
import AiCompareDemo from './AiCompareDemo.vue'
import { guideSteps } from './guideSteps'

const KEY = 'sg:tour:v14'
const show = ref(false)
const index = ref(0)
const holeStyle = ref({ display: 'none' })
const cardStyle = ref({})
const placement = ref('center')
const layerClass = ref('')
const demoOpen = ref(false)

function isFirstVisit() {
  if (location.search.includes('tour=off')) return false
  if (new URLSearchParams(location.search).get('tour') === '1') return true
  try { return localStorage.getItem(KEY) !== '1' } catch (e) { return true }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
function route(target) {
  if (target) window.dispatchEvent(new CustomEvent('sg:guide-route', { detail: { target } }))
}
function close() {
  const current = guideSteps[index.value]
  show.value = false
  try { localStorage.setItem(KEY, '1') } catch (e) {}
  if (current && current.route) route('home')
}

async function next() {
  if (index.value >= guideSteps.length - 1) return close()
  const current = guideSteps[index.value]
  const nextStep = guideSteps[index.value + 1]
  if (current && current.route && nextStep && !nextStep.route) {
    route('home')
    await sleep(320)
  }
  index.value++
  await nextTick()
  if (nextStep && nextStep.route) {
    route(nextStep.route)
    await sleep(480)
  }
  place()
}

function centerCard() {
  placement.value = 'center'
  layerClass.value = 'dim'
  holeStyle.value = { display: 'none' }
  cardStyle.value = {
    position: 'fixed',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    width: 'min(360px, calc(100vw - 28px))'
  }
}

function bottomCard() {
  placement.value = 'center'
  layerClass.value = 'is-spot'
  const margin = 16
  const width = Math.min(380, window.innerWidth - margin * 2)
  cardStyle.value = {
    position: 'fixed',
    left: '50%',
    bottom: '16px',
    top: 'auto',
    transform: 'translateX(-50%)',
    width: width + 'px'
  }
}

async function place() {
  if (!show.value) return
  await nextTick()
  const slide = guideSteps[index.value]
  const target = slide.target ? document.querySelector(slide.target) : null
  if (!target) {
    centerCard()
    return
  }
  target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' })
  const r = target.getBoundingClientRect()
  const pad = 7
  holeStyle.value = {
    display: 'block',
    left: Math.max(7, r.left - pad) + 'px',
    top: Math.max(7, r.top - pad) + 'px',
    width: Math.max(18, r.width + pad * 2) + 'px',
    height: Math.max(18, r.height + pad * 2) + 'px'
  }
  bottomCard()
}

function dismiss() {
  show.value = false
  try { localStorage.setItem(KEY, '1') } catch (e) {}
}

function replay() {
  index.value = 0
  show.value = true
  centerCard()
  place()
}

function onKey(e) {
  if (!show.value) return
  if (e.key === 'Escape') close()
  if (e.key === 'ArrowRight' || e.key === 'Enter') next()
}

onMounted(() => {
  window.addEventListener('sg:tour', replay)
  window.addEventListener('sg:guide-dismiss', dismiss)
  window.addEventListener('resize', place)
  document.addEventListener('keydown', onKey)
  if (isFirstVisit()) {
    show.value = true
    centerCard()
    place()
  }
})
onUnmounted(() => {
  window.removeEventListener('sg:tour', replay)
  window.removeEventListener('sg:guide-dismiss', dismiss)
  window.removeEventListener('resize', place)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="guide-layer" :class="layerClass">
    <div class="guide-blocker"></div>
    <div class="guide-hole" :style="holeStyle"></div>
    <div class="guide-card-wrap" :style="cardStyle">
      <GuideCard
        :slide="guideSteps[index]"
        :index="index"
        :total="guideSteps.length"
        :placement="placement"
        @next="next"
        @skip="close"
        @demo="demoOpen = true"
      />
    </div>
    </div>
    <AiCompareDemo v-if="demoOpen" @close="demoOpen = false" />
  </Teleport>
</template>

<style scoped>
.guide-layer { position: fixed; inset: 0; z-index: 9998; }
.guide-blocker { position: absolute; inset: 0; background: transparent; }
.guide-layer.dim .guide-blocker { background: rgba(10,4,11,.72); }
.guide-card-wrap { position: fixed !important; z-index: 10000; box-sizing: border-box; opacity: 1; }
.guide-hole { position: fixed; z-index: 9999; border-radius: 16px; border: 0; box-shadow: 0 0 0 9999px rgba(10,4,11,.80), 0 0 34px rgba(232, 205, 142, .12); pointer-events: none; transition: left .08s linear, top .08s linear, width .08s linear, height .08s linear; }
</style>
