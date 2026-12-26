<script setup>
const emit = defineEmits(['nav'])
const groups = [
  { g: '校园服务', items: [
    { n: '校内接诉即办热线', t: '010-69421234' },
    { n: '学生处（综合服务）', t: '010-61440716' },
    { n: '学生处（学生社区）', t: '010-61440716' }
  ] },
  { g: '安全保卫', items: [
    { n: '保卫处（校园管理 / 安全管理）', t: '010-69445498' }
  ] },
  { g: '后勤服务', items: [
    { n: '后勤处（食堂 / 保洁）', t: '010-61440798' },
    { n: '后勤处（超市 / 气膜馆）', t: '010-61419377' },
    { n: '后勤处（浴室）', t: '010-61440828' },
    { n: '理发店 / 复印店', t: '010-61450052' }
  ] },
  { g: '医疗与招生', items: [
    { n: '社区卫生服务站', t: '010-61456270' },
    { n: '招生办公室', t: '010-62321818' }
  ] }
]
</script>

<template>
  <section class="screen active" id="screen-phones">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'faq')">‹</div>
      <div class="t">常用电话</div>
    </div>
    <div class="scroll">
      <div class="hintline">以下电话整理自北京城市学院公开的顺义校区服务热线；点按号码可直接拨号。以学校最新公布为准。</div>
      <template v-for="g in groups" :key="g.g">
        <div class="cat">{{ g.g }}</div>
        <a v-for="it in g.items" :key="it.n + it.t" class="ph-row" :href="'tel:' + it.t.replace(/-/g, '')">
          <span class="ph-n">{{ it.n }}</span><span class="ph-t">{{ it.t }}</span><span class="qa">›</span>
        </a>
      </template>
      <div class="faq-note">📞 号码来源：北京城市学院公开的《北城服务热线（顺义校区）》等公开信息；如与最新官方公布不符，以学校官方渠道为准。校外紧急电话：报警 110 · 火警 119 · 急救 120 / 999。</div>
    </div>
  </section>
</template>
