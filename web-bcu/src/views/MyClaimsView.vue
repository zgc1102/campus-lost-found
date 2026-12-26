<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'

const emit = defineEmits(['nav'])
const claims = ref([])
const sentClaims = ref([])
const claimsLoading = ref(true)
const successMsg = ref('')
const errorMsg = ref('')

const lostClaims = computed(() => claims.value.filter((c) => c.itemType !== 'help'))
const helpClaims = computed(() => claims.value.filter((c) => c.itemType === 'help'))

async function load() {
  claimsLoading.value = true
  try {
    const cs = await api.claims()
    claims.value = cs.received || []
    sentClaims.value = cs.sent || []
  } catch (e) {
    errorMsg.value = e.message || '加载失败'
  } finally {
    claimsLoading.value = false
  }
}
onMounted(load)

async function actClaim(c, status) {
  if (status === 'rejected' && !window.confirm('确定拒绝这条申请吗？')) return
  try {
    if (c.itemType === 'help') await api.helpClaimAction(c.id, { status })
    else await api.claimAction(c.id, { status })
    await load()
  } catch (e) {
    errorMsg.value = e.message || '操作失败'
  }
}
async function completeClaim(c) {
  successMsg.value = ''
  try {
    if (c.itemType === 'help') {
      await api.helpClaimComplete(c.id)
      successMsg.value = isDonation(c) ? '已完成捐赠' : '已完成帮助'
    } else {
      await api.claimComplete(c.id, { code: '' })
      successMsg.value = '已确认归还，该招领已结束'
    }
    await load()
  } catch (e) {
    errorMsg.value = e.message || '确认失败'
  }
}
function openClaim(c) {
  if (c?.id) sessionStorage.setItem('bcu:focusClaim', c.id)
  emit('nav', 'notices')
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
</script>

<template>
  <section class="screen active mc-screen" id="screen-myclaims">
    <div class="topbar">
      <div class="back" @click="emit('nav', 'mine')">‹</div>
      <div class="t">我的认领</div>
      <span class="mc-top-space"></span>
    </div>

    <div class="scroll mc-body">
      <div class="mc-title"><h1>我的认领</h1><p>收到的申请 / 我发出的申请</p></div>
      <div v-if="successMsg" class="mc-success">{{ successMsg }}</div>
      <div v-if="errorMsg" class="mc-error">{{ errorMsg }}</div>

      <div v-if="claimsLoading" class="mc-empty"><b>正在读取申请记录…</b></div>
      <template v-else>
        <div v-if="lostClaims.length" class="mc-group">
          <div class="mc-section-title">认领申请 <span>{{ lostClaims.length }} 条</span></div>
          <article v-for="c in lostClaims" :key="c.id" class="mc-card claim-click" @click="openClaim(c)">
            <div class="mc-card-line"><i>认领</i><b>{{ c.itemTitle }}</b><span>{{ claimStatus(c.status) }}</span></div>
            <div class="mc-card-meta">{{ claimLabel(c) }}</div>
            <p class="mc-msg">{{ c.message }}</p>
            <div v-if="['high','restricted'].includes(c.claimantRisk?.level)" class="mc-risk">安全提醒：{{ c.claimantRisk.level === 'restricted' ? '该申请人近期有多次高风险内容记录' : '该申请人近期有高风险内容记录' }}，请谨慎交接。</div>
            <div v-if="c.aiCheck" class="mc-ai">信息对比度 {{ claimConfidence(c.aiCheck) }}% · {{ claimVerdict(c.aiCheck) }}</div>
            <div v-if="c.hint" class="mc-hint">{{ c.hint.text }}</div>
            <div class="mc-actions">
              <template v-if="c.status === 'accepted'"><button type="button" class="primary" @click.stop="completeClaim(c)">确认归还</button></template>
              <template v-else-if="c.status === 'pending'">
                <button type="button" class="primary" @click.stop="actClaim(c, 'accepted')">通过</button>
                <button type="button" class="ghost" @click.stop="actClaim(c, 'need_more')">补充</button>
                <button type="button" class="ghost" @click.stop="actClaim(c, 'rejected')">拒绝</button>
              </template>
              <template v-else-if="c.status === 'need_more'">
                <button type="button" class="primary" @click.stop="actClaim(c, 'accepted')">通过</button>
                <button type="button" class="ghost" @click.stop="actClaim(c, 'rejected')">拒绝</button>
              </template>
            </div>
          </article>
        </div>

        <div v-if="helpClaims.length" class="mc-group">
          <div class="mc-section-title">帮忙 / 赠与申请 <span>{{ helpClaims.length }} 条</span></div>
          <article v-for="c in helpClaims" :key="c.id" class="mc-card claim-click" @click="openClaim(c)">
            <div class="mc-card-line"><i>互助</i><b>{{ c.itemTitle }}</b><span>{{ claimStatus(c.status) }}</span></div>
            <div class="mc-card-meta">{{ claimLabel(c) }}</div>
            <p class="mc-msg">{{ c.message }}</p>
            <div v-if="['high','restricted'].includes(c.claimantRisk?.level)" class="mc-risk">安全提醒：{{ c.claimantRisk.level === 'restricted' ? '该申请人近期有多次高风险内容记录' : '该申请人近期有高风险内容记录' }}，请谨慎交接。</div>
            <div class="mc-actions">
              <template v-if="c.status === 'accepted'"><button type="button" class="primary" @click.stop="completeClaim(c)">{{ isDonation(c) ? '完成捐赠' : '完成帮助' }}</button></template>
              <template v-else-if="c.status === 'pending'"><button type="button" class="primary" @click.stop="actClaim(c, 'accepted')">{{ isDonation(c) ? '同意赠与' : '接受帮忙' }}</button><button type="button" class="ghost" @click.stop="actClaim(c, 'need_more')">补充说明</button><button type="button" class="ghost" @click.stop="actClaim(c, 'rejected')">{{ isDonation(c) ? '婉拒赠与' : '婉拒' }}</button></template>
              <template v-else-if="c.status === 'need_more'"><button type="button" class="primary" @click.stop="actClaim(c, 'accepted')">{{ isDonation(c) ? '同意赠与' : '接受帮忙' }}</button><button type="button" class="ghost" @click.stop="actClaim(c, 'rejected')">{{ isDonation(c) ? '婉拒赠与' : '婉拒' }}</button></template>
            </div>
          </article>
        </div>

        <div v-if="sentClaims.length" class="mc-group">
          <div class="mc-section-title">我发出的 <span>{{ sentClaims.length }} 条</span></div>
          <article v-for="c in sentClaims" :key="'s'+c.id" class="mc-card claim-click" @click="openClaim(c)">
            <div class="mc-card-line"><i>我发起</i><b>{{ c.itemTitle }}</b><span>{{ claimStatus(c.status) }}</span></div>
            <div class="mc-card-meta">{{ claimLabel(c) }}</div>
            <p class="mc-msg">{{ c.message }}</p>
            <div v-if="c.aiCheck && c.itemType !== 'help'" class="mc-ai">信息对比度 {{ claimConfidence(c.aiCheck) }}% · {{ claimVerdict(c.aiCheck) }}</div>
          </article>
        </div>

        <div v-if="!lostClaims.length && !helpClaims.length && !sentClaims.length" class="mc-empty">
          <div class="mc-empty-icon">·</div><b>还没有认领记录</b><span>别人申请你的物品，或你申请别人的物品，都会出现在这里。</span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.mc-screen { background: #f4f8fb; }
.mc-top-space { width: 30px; }
.mc-body { padding-top: 10px !important; padding-bottom: 96px !important; }
.mc-title h1 { margin: 0; color: #1d2f42; font-size: 26px; font-weight: 800; }
.mc-title p { margin: 4px 0 0; color: #8a99a9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mc-success { margin-top: 10px; color: #3b8a6b; background: #edf6f2; border-radius: 7px; padding: 8px 9px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mc-error { margin-top: 10px; color: #c05c56; background: #fbedeb; border-radius: 7px; padding: 8px 9px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; }
.mc-group { margin-top: 4px; }
.mc-section-title { display: flex; justify-content: space-between; align-items: baseline; color: #1d2f42; font-size: 13px; font-weight: 800; padding: 18px 0 8px; }
.mc-section-title span { color: #8a99a9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; font-weight: 400; }
.mc-card { background: #fff; border: 1px solid #eaf0f5; border-radius: 13px; padding: 11px; margin-bottom: 9px; box-shadow: 0 6px 16px rgba(31,58,86,.03); }
.mc-card-line { display: flex; align-items: center; gap: 6px; min-width: 0; }
.mc-card-line i { flex: 0 0 auto; color: #b1843e; font-size: 8px; font-style: normal; font-weight: 700; }
.mc-card-line b { flex: 1; min-width: 0; color: #1d2f42; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mc-card-line span { flex: 0 0 auto; color: #1f476f; background: #ecf3fa; border-radius: 5px; padding: 2px 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mc-card-meta { margin-top: 4px; color: #a0b2c4; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mc-msg { margin: 6px 0 0; color: #3a4a5b; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 9px; line-height: 1.55; }
.mc-ai { margin-top: 6px; color: #1f476f; background: #f7fafc; border: 1px solid #eaf0f5; border-radius: 6px; padding: 4px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mc-risk { margin-top: 6px; color: #9a5547; background: #fff4f0; border: 1px solid #f0c9bc; border-radius: 6px; padding: 5px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.55; }
.mc-hint { margin-top: 5px; color: #b1843e; background: #fff9ed; border-radius: 6px; padding: 4px 7px; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; }
.mc-actions { display: flex; gap: 6px; margin-top: 9px; flex-wrap: wrap; }
.mc-actions button { height: 29px; padding: 0 9px; border-radius: 7px; font-family: inherit; font-size: 9px; font-weight: 700; border: 1px solid transparent; cursor: pointer; }
.mc-actions .primary { background: #2a5682; color: #fff; }
.mc-actions .ghost { background: #fff; border-color: #dfe7ef; color: #1f476f; }
.mc-empty { padding: 42px 10px; text-align: center; color: #8a99a9; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 10px; }
.mc-empty b { display: block; color: #1d2f42; font-size: 12px; }
.mc-empty span { display: block; margin-top: 5px; line-height: 1.7; }
.mc-empty-icon { width: 48px; height: 48px; margin: 0 auto 8px; border-radius: 14px; background: #e9f0f8; color: #2a5682; display: flex; align-items: center; justify-content: center; font-size: 22px; }
.claim-click { cursor: pointer; }
@media (min-width: 900px) { .mc-body { padding-bottom: 26px !important; } }
</style>
