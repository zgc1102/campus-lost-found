<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import HomeView from './views/HomeView.vue'
import ListView from './views/ListView.vue'
import HelpView from './views/HelpView.vue'
import HelpPublishView from './views/HelpPublishView.vue'
import PublishView from './views/PublishView.vue'
import RadarView from './views/RadarView.vue'
import MatchView from './views/MatchView.vue'
import TagView from './views/TagView.vue'
import MyTagsView from './views/MyTagsView.vue'
import TagShowView from './views/TagShowView.vue'
import TagNotifyView from './views/TagNotifyView.vue'
import TagScanView from './views/TagScanView.vue'
import MineView from './views/MineView.vue'
import MyPostsView from './views/MyPostsView.vue'
import MyClaimsView from './views/MyClaimsView.vue'
import RecentView from './views/RecentView.vue'
import GuideView from './views/GuideView.vue'
import MapView from './views/MapView.vue'
import AskView from './views/AskView.vue'
import NoticesView from './views/NoticesView.vue'
import AnnouncementsView from './views/AnnouncementsView.vue'
import SearchView from './views/SearchView.vue'
import StaticInfoView from './views/StaticInfoView.vue'
import SuccessView from './views/SuccessView.vue'
import ToolsView from './views/ToolsView.vue'
import MemorialView from './views/MemorialView.vue'
import FaqView from './views/FaqView.vue'
import PhonesView from './views/PhonesView.vue'
import InfoView from './views/InfoView.vue'
import BottomNav from './components/BottomNav.vue'
import SpotlightGuide from './components/guide/SpotlightGuide.vue'
import { readRouteStack, writeRouteStack, viewFromRouteKey } from './utils/navigation'

const params = new URLSearchParams(location.search)
const initial = params.get('view')
const tagCode = ref(params.get('tag') || params.get('code') || '')
const initialView = tagCode.value ? 'tag-scan' : ['lost', 'found', 'help', 'publish', 'help-publish', 'radar', 'match', 'tag', 'mytags', 'tagshow', 'tagnotify', 'mine', 'myposts', 'myclaims', 'recent', 'guide', 'map', 'ask', 'notices', 'announcements', 'info', 'search', 'legacy', 'success', 'lend', 'borrow', 'memorial', 'faq', 'phones'].includes(initial) ? initial : 'home'
const view = ref(initialView)
const publishType = ref(params.get('type') || 'lost')
const helpCat = ref(params.get('cat') || 'help_borrow')
const helpPublishCat = ref('help_borrow')
const editingItem = ref(null)
const infoKey = ref(params.get('info') || 'about')
const legacyName = ref(params.get('screen') || 'about')

function routeKeyFor(target, arg) {
  if (target === 'help') return 'help|' + (arg || helpCat.value || 'help_borrow')
  if (target === 'info') return 'info|' + (arg || 'about')
  if (target === 'legacy') return 'legacy|' + (arg || 'about')
  if (target === 'publish') return 'publish|' + (arg === 'help' ? 'help' : 'lost')
  if (target === 'tagshow') return 'tagshow|' + (sessionStorage.getItem('bcu:tagShowCode') || '')
  if (target === 'tagnotify') return 'tagnotify|' + (sessionStorage.getItem('bcu:tagNotifyCode') || '')
  return target === 'detective' ? 'radar' : target
}

function currentRouteKey() {
  if (view.value === 'help') return 'help|' + (helpCat.value || 'help_borrow')
  if (view.value === 'info') return 'info|' + (infoKey.value || 'about')
  if (view.value === 'legacy') return 'legacy|' + (legacyName.value || 'about')
  if (view.value === 'publish') return 'publish|' + (publishType.value || 'lost')
  if (view.value === 'help-publish') return 'publish|help'
  if (view.value === 'tagshow') return 'tagshow|' + (sessionStorage.getItem('bcu:tagShowCode') || '')
  if (view.value === 'tagnotify') return 'tagnotify|' + (sessionStorage.getItem('bcu:tagNotifyCode') || '')
  return view.value
}

// 初始导航栈：同一标签页刷新时恢复；新打开时从当前页开始。
const initialHistoryStack = history.state && Array.isArray(history.state.sgStack)
  ? history.state.sgStack
  : []
if (initialHistoryStack.length && viewFromRouteKey(initialHistoryStack[initialHistoryStack.length - 1]) === view.value) {
  writeRouteStack(initialHistoryStack)
} else {
  const initialKey = currentRouteKey()
  writeRouteStack([initialKey])
  history.replaceState({ sgStack: [initialKey] }, '', location.href)
}

function pushRoute(key, url) {
  const stack = readRouteStack()
  if (!stack.length) stack.push('home')
  if (stack[stack.length - 1] !== key) stack.push(key)
  writeRouteStack(stack)
  history.pushState({ sgStack: stack.slice() }, '', url)
}

// 目标已经在栈里时，直接退回那一层；不重复压入相同页面。
function goExistingRoute(key) {
  const stack = readRouteStack()
  if (!stack.length) return false
  const cur = stack[stack.length - 1]
  if (cur === key) return true
  const idx = stack.lastIndexOf(key)
  if (idx >= 0) {
    const delta = stack.length - 1 - idx
    if (delta > 0) history.go(-delta)
    return true
  }
  return false
}

function go(target, arg) {
  if (target === '__back__') {
    window.dispatchEvent(new Event('sg:guide-dismiss'))
    goBack()
    return
  }
  saveCurrentScroll()
  if (target === 'publish') {
    publish(arg === 'help' ? 'help' : 'lost')
    return
  }
  const key = routeKeyFor(target, arg)
  if (goExistingRoute(key)) return
  if (target === 'home') {
    tagCode.value = ''
    view.value = 'home'
    pushRoute('home', location.pathname)
    return
  }
  if (target === 'legacy') {
    legacyName.value = arg || 'about'
    view.value = 'legacy'
    pushRoute(key, location.pathname + '?view=legacy&screen=' + legacyName.value)
    return
  }
  if (target === 'info') {
    infoKey.value = arg || 'about'
    view.value = 'info'
    pushRoute(key, location.pathname + '?view=info&info=' + infoKey.value)
    return
  }
  if (target === 'lost' || target === 'found' || target === 'help' || target === 'lend' || target === 'borrow') {
    if (target === 'help' && arg) helpCat.value = arg
    view.value = target
    pushRoute(key, location.pathname + '?view=' + target + (target === 'help' ? '&cat=' + helpCat.value : ''))
    return
  }
  if (target === 'mine' || target === 'tag' || target === 'radar' || target === 'detective') {
    view.value = target === 'detective' ? 'radar' : target
    pushRoute(key, location.pathname + '?view=' + (target === 'detective' ? 'radar' : target))
    return
  }
  if (target === 'guide' || target === 'map' || target === 'ask' || target === 'notices' || target === 'announcements' || target === 'myposts' || target === 'myclaims' || target === 'mytags' || target === 'tagshow' || target === 'tagnotify' || target === 'recent' || target === 'search' || target === 'success' || target === 'memorial' || target === 'faq' || target === 'phones') {
    view.value = target
    pushRoute(key, location.pathname + '?view=' + target)
    return
  }
  view.value = 'home'
  pushRoute('home', location.pathname)
}

const viewKey = computed(() => [view.value, publishType.value, helpCat.value, editingItem.value?.id || '', infoKey.value, legacyName.value, tagCode.value].join('|'))

const scrollPositions = new Map()
let pendingScrollRestore = null
let scrollSaveFrame = 0
let scrollRestoreSeq = 0

function currentScrollY() {
  return window.scrollY || document.documentElement.scrollTop || 0
}
function saveCurrentScroll() {
  try { scrollPositions.set(currentRouteKey(), currentScrollY()) } catch (_) {}
}
function onWindowScroll() {
  if (scrollSaveFrame) return
  scrollSaveFrame = requestAnimationFrame(() => {
    scrollSaveFrame = 0
    saveCurrentScroll()
  })
}
function applyScrollRestore(req, seq) {
  const target = Math.max(0, Number(req && req.y) || 0)
  let tries = 0
  const run = () => {
    if (seq !== scrollRestoreSeq) return
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    const y = Math.min(target, max)
    window.scrollTo(0, y)
    if (tries < 12 && Math.abs(y - target) > 2) {
      tries += 1
      setTimeout(run, 160)
    }
  }
  requestAnimationFrame(run)
  setTimeout(run, 300)
  setTimeout(run, 900)
}
function onGuideRoute(event) {
  const target = event && event.detail && event.detail.target
  if (target) go(target)
}
watch(viewKey, async () => {
  const req = pendingScrollRestore
  pendingScrollRestore = null
  const seq = ++scrollRestoreSeq
  await nextTick()
  if (req && req.mode === 'restore') applyScrollRestore(req, seq)
  else window.scrollTo(0, 0)
}, { flush: 'post' })

function syncFromUrl(event) {
  saveCurrentScroll()
  const p = new URLSearchParams(location.search)
  const v = p.get('view')
  const allowed = ['home','lost','found','help','publish','help-publish','radar','match','tag','tag-scan','mine','myposts','myclaims','mytags','tagshow','tagnotify','recent','guide','map','ask','notices','announcements','info','search','legacy','success','lend','borrow','memorial','faq','phones']
  tagCode.value = p.get('tag') || p.get('code') || ''
  publishType.value = p.get('type') || 'lost'
  helpCat.value = p.get('cat') || 'help_borrow'
  infoKey.value = p.get('info') || 'about'
  legacyName.value = p.get('screen') || 'about'
  if (tagCode.value) view.value = 'tag-scan'
  else view.value = allowed.includes(v) ? v : 'home'
  const stateStack = event && event.state && Array.isArray(event.state.sgStack) ? event.state.sgStack : []
  if (stateStack.length) {
    writeRouteStack(stateStack)
  } else {
    const stack = readRouteStack()
    const current = currentRouteKey()
    const idx = stack.lastIndexOf(current)
    if (idx >= 0) writeRouteStack(stack.slice(0, idx + 1))
    else writeRouteStack([current])
  }
  pendingScrollRestore = { mode: 'restore', y: scrollPositions.get(currentRouteKey()) || 0 }
}

function goBack() {
  saveCurrentScroll()
  const stack = readRouteStack()
  if (stack.length > 1) history.back()
  else go('home')
}

let touchStart = null
function onTouchStart(e) {
  const t = e.touches && e.touches[0]
  if (!t || t.clientX > 40 || view.value === 'map') return
  touchStart = { x: t.clientX, y: t.clientY, at: Date.now() }
}
function onTouchEnd(e) {
  if (!touchStart) return
  const t = e.changedTouches && e.changedTouches[0]
  const start = touchStart
  touchStart = null
  if (!t) return
  const dx = t.clientX - start.x
  const dy = Math.abs(t.clientY - start.y)
  if (dx > 72 && dy < 70 && Date.now() - start.at < 700) goBack()
}

onMounted(() => {
  window.addEventListener('popstate', syncFromUrl)
  window.addEventListener('sg:guide-route', onGuideRoute)
  window.addEventListener('scroll', onWindowScroll, { passive: true })
  try { history.scrollRestoration = 'manual' } catch (_) {}
})
onUnmounted(() => {
  window.removeEventListener('popstate', syncFromUrl)
  window.removeEventListener('sg:guide-route', onGuideRoute)
  window.removeEventListener('scroll', onWindowScroll)
})

function publish(type, cat) {
  saveCurrentScroll()
  const isHelp = type === 'help'
  const key = 'publish|' + (isHelp ? 'help' : (type === 'found' ? 'found' : 'lost'))
  if (goExistingRoute(key)) return
  editingItem.value = null
  if (isHelp) {
    publishType.value = 'help'
    helpPublishCat.value = cat || 'help_borrow'
    view.value = 'help-publish'
    pushRoute(key, location.pathname + '?view=help-publish')
    return
  }
  publishType.value = type
  helpCat.value = cat || helpCat.value
  view.value = 'publish'
  pushRoute(key, location.pathname + '?view=publish&type=' + encodeURIComponent(type))
}

function editItem(item) {
  saveCurrentScroll()
  const key = 'publish|edit|' + (item.id || '')
  if (goExistingRoute(key)) return
  editingItem.value = item
  if (item.type === 'help') {
    publishType.value = 'help'
    helpPublishCat.value = item.cat || item.helpCat || 'help_borrow'
    view.value = 'help-publish'
    pushRoute(key, location.pathname + '?view=help-publish&cat=' + helpPublishCat.value)
    return
  }
  publishType.value = item.type === 'found' ? 'found' : 'lost'
  view.value = 'publish'
  pushRoute(key, location.pathname + '?view=publish&type=' + publishType.value)
}
</script>

<template>
  <div class="phone" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
    <nav v-if="view !== 'map' && view !== 'ask' && view !== 'tag-scan'" class="desktop-nav" aria-label="桌面导航">
      <button type="button" :class="{ on: view === 'home' }" @click="go('home')">首页</button>
      <button type="button" :class="{ on: view === 'lost' || view === 'found' }" @click="go('lost')">失物招领</button>
      <button type="button" :class="{ on: view === 'help' }" @click="go('help')">爱心互助</button>
      <button type="button" :class="{ on: view === 'mine' }" @click="go('mine')">我的</button>
    </nav>
    <Transition name="page" mode="out-in">
      <div :key="viewKey" class="page-view">
    <HomeView v-if="view === 'home'" @nav="go" @publish="publish" />
    <ListView v-else-if="view === 'lost' || view === 'found'" :type="view" @nav="go" @publish="publish" />
    <HelpView v-else-if="view === 'help'" :key="helpCat" :initial-cat="helpCat" @nav="go" @publish="publish" />
    <HelpPublishView v-else-if="view === 'help-publish'" :key="editingItem ? editingItem.id : 'new-' + helpPublishCat" :help-cat="helpPublishCat" :edit-item="editingItem" @nav="go" />
    <PublishView v-else-if="view === 'publish'" :key="publishType + '-' + helpCat + '-' + (editingItem ? editingItem.id : 'new')" :type="publishType" :help-cat="helpCat" :edit-item="editingItem" @nav="go" />
    <RadarView v-else-if="view === 'radar'" @nav="go" />
    <MatchView v-else-if="view === 'match'" @nav="go" />
    <TagScanView v-else-if="view === 'tag-scan'" :code="tagCode" @nav="go" />
    <TagView v-else-if="view === 'tag'" @nav="go" />
    <MyTagsView v-else-if="view === 'mytags'" @nav="go" />
    <TagShowView v-else-if="view === 'tagshow'" @nav="go" />
    <TagNotifyView v-else-if="view === 'tagnotify'" @nav="go" />
    <MineView v-else-if="view === 'mine'" @nav="go" @publish="publish" @edit="editItem" />
    <MyPostsView v-else-if="view === 'myposts'" @nav="go" @publish="publish" @edit="editItem" />
    <MyClaimsView v-else-if="view === 'myclaims'" @nav="go" />
    <RecentView v-else-if="view === 'recent'" @nav="go" />
    <GuideView v-else-if="view === 'guide'" @nav="go" />
    <MapView v-else-if="view === 'map'" @nav="go" />
    <AskView v-else-if="view === 'ask'" @nav="go" />
    <NoticesView v-else-if="view === 'notices'" @nav="go" />
    <AnnouncementsView v-else-if="view === 'announcements'" @nav="go" />
    <InfoView v-else-if="view === 'info'" :info-key="infoKey" @nav="go" />
    <SearchView v-else-if="view === 'search'" @nav="go" />
    <StaticInfoView v-else-if="view === 'legacy'" :name="legacyName" @nav="go" />
    <SuccessView v-else-if="view === 'success'" :type="publishType" @nav="go" />
    <ToolsView v-else-if="view === 'lend' || view === 'borrow'" :mode="view" @nav="go" />
    <MemorialView v-else-if="view === 'memorial'" @nav="go" />
    <FaqView v-else-if="view === 'faq'" @nav="go" />
    <PhonesView v-else-if="view === 'phones'" @nav="go" />
      </div>
    </Transition>
    <SpotlightGuide v-if="view !== 'tag-scan'" />
    <BottomNav v-if="view !== 'map' && view !== 'ask' && view !== 'tag-scan'" :active="view === 'publish' ? (publishType === 'help' ? 'help' : publishType) : view" @nav="go" />
  </div>
</template>

<style>
html {
  scrollbar-gutter: stable;
}
body {
  min-height: 100vh;
}
.page-view { min-height: 100%; }
.page-enter-active, .page-leave-active { transition: opacity .18s ease, transform .18s ease; }
.page-enter-from { opacity: 0; transform: translateX(14px); }
.page-leave-to { opacity: 0; transform: translateX(-10px); }
@media (max-width: 759px) {
  html, body, #app {
    width: 100%;
    overflow-x: hidden;
  }
  body {
    display: block;
  }
  .phone {
    width: 390px;
    max-width: 100%;
    margin: 0 auto;
    border-radius: 0;
    box-shadow: none;
  }
  .bottom-nav {
    position: fixed;
    left: 50%;
    width: 390px;
    max-width: 100%;
    transform: translateX(-50%);
  }
}
</style>
