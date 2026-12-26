<script setup>
const props = defineProps({
  infoKey: { type: String, default: 'about' }
})
const emit = defineEmits(['nav'])

const content = {
  about: {
    title: '平台简介',
    body: 'BCU 北城校园拾光里是一个面向北京城市学院校园的失物招领与爱心互助平台。我们希望把散落在各个群里的失物信息集中起来，让捡到的人更快找到失主，也让需要帮忙的人更容易被看见。'
  },
  contact: {
    title: '联系方式',
    body: '项目用于校园公益，当前由拾光里同学维护。\n反馈与建议：可在「我的发布」留言，或联系项目组同学。\n校园紧急情况请联系保卫处：010-69445498；校内接诉即办：010-69421234。\n学校官方信息以北京城市学院最新公布为准。'
  },
  legal: {
    title: '法律声明',
    body: '平台仅提供信息发布与匹配服务，不对线下交接过程作担保。请勿发布违法、危险或侵犯他人隐私的内容。\n涉及证件、贵重物品时，请当面核对特征，谨防冒领与诈骗。'
  },
  privacy: {
    title: '隐私权保护',
    body: '完整手机号只用于失物联系，列表页默认打码。\n认领留言只用于发布者核对，不对外展示联系方式。\n上传的照片仅用于失物展示与审核。'
  },
  faq: {
    title: '来北城常问的问题',
    body: '访客进校：以北京城市学院最新入校规定为准，配合门卫登记与身份核验。\n校园卡丢了：先挂失，再回忆最后使用地点，并在拾光里发布寻物或查看招领。\n食堂：学生食堂在运动场东侧，1—6号学生公寓朝食堂；以现场支付与开放情况为准。\n地图：1—9号学生公寓、1—6号实训楼、综合楼、潮白讲堂、图书馆、气膜馆、报告厅、快递柜等都在 3D 地图里。'
  },
  phones: {
    title: '常用电话',
    body: '校内接诉即办热线：010-69421234\n学生处综合服务：010-61440716\n保卫处（校园管理 / 安全管理）：010-69445498\n后勤处（食堂 / 保洁）：010-61440798\n后勤处（超市 / 气膜馆）：010-61419377\n后勤处（浴室）：010-61440828\n社区卫生服务站：010-61456270\n招生办公室：010-62321818'
  }
}[props.infoKey] || { title: '说明', body: '暂无内容。' }
</script>

<template>
  <section class="screen active" id="screen-info">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'guide')">‹</div>
      <div class="t">{{ content.title }}</div>
    </div>
    <div class="scroll">
      <div class="form-card" style="padding:18px">
        <p style="font-size:12px;line-height:1.9;color:var(--ink);white-space:pre-wrap">{{ content.body }}</p>
      </div>
    </div>
  </section>
</template>
