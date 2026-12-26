<script setup>
import { ref } from 'vue'

const emit = defineEmits(['nav'])
const groups = [
  { cat: '入校与校门', items: [
    { q: '校外访客怎么进校？', a: '访客入校请以北京城市学院最新入校规定为准，配合门卫登记和身份核验。南门正对综合楼与大石头，西门在木燕路一侧，北门靠近北侧道路。' },
    { q: '南门和西门怎么区分？', a: '南门是正门方向，进门正对综合楼和“北京城市学院”大石头；西门是西侧门房，有红砖校名灯箱和奶白门房；北门在校园北侧。' }
  ] },
  { cat: '校园地标', items: [
    { q: '校园 3D 地图在哪里看？', a: '在首页「初入北城校园」打开校园地图，再点「顺义校区 3D 地图」入口即可进入；支持旋转、缩放、点地标，顶部「返回拾光里」会回到北城站。' },
    { q: '潮白讲堂在几号教学楼？', a: '潮白讲堂在 1号教学楼中央，白色门厅、宽台阶和深色玻璃门；1号教学楼在运动场北侧。' },
    { q: '综合楼长什么样？', a: '综合楼是 10 层白色高楼，在校园南侧；楼前有“北京城市学院”大石头，南门正对它。' },
    { q: '图书馆在哪？', a: '图书馆在校园东南角，红砖方形楼、中间有方形中庭；具体开放时间以学校最新通知为准。' }
  ] },
  { cat: '食堂与生活', items: [
    { q: '学生食堂在哪？', a: '学生食堂在运动场东侧，5 层；1—6号学生公寓开口都朝学生食堂，7—9号公寓朝操场。' },
    { q: '快递柜在哪取？', a: '快递柜在 6#实训楼旁边，北侧不设快递柜；取件时按取件码和现场指引操作。' },
    { q: '校园卡丢了怎么办？', a: '先在校卡系统或校园一卡通服务渠道挂失，再回忆最后使用地点；也可以直接在拾光里发布寻物或查看招领。' }
  ] },
  { cat: '打卡与散步', items: [
    { q: '北城哪里适合拍照？', a: '潮白讲堂宽台阶、综合楼前大石头、西门校名灯箱、7—9号公寓前花园、运动场周边都比较适合；具体以现场开放情况为准。' }
  ] }
]
const selected = ref(null)
</script>

<template>
  <section class="screen active" id="screen-faqList">
    <div class="topbar">
      <div class="back" @click="$emit('nav', 'guide')">‹</div>
      <div class="t">常问的问题</div>
    </div>
    <div class="scroll">
      <div class="q" style="background:linear-gradient(135deg,#eef5fa,#fff8ec);border-color:var(--purple-ll)" @click="$emit('nav', 'phones')">
        <div class="qt"><b>📞 常见电话</b><br><span style="font-size:12px;color:var(--sub)">校园服务 · 保卫处 · 后勤 · 招生，一键拨打</span></div>
        <div class="qa">›</div>
      </div>
      <template v-for="g in groups" :key="g.cat">
        <div class="cat">{{ g.cat }}</div>
        <div v-for="it in g.items" :key="it.q" class="q" @click="selected = it">
          <div class="qt">{{ it.q }}</div><div class="qa">›</div>
        </div>
      </template>
      <div class="faq-note">🗺️ 地标、道路和建筑资料来自北京城市学院公开校园平面图、公开照片与视频，以及现场公开地图对照；以学校最新公布和现场实际为准。</div>
    </div>
    <div v-if="selected" class="sheet vue-sheet show">
      <button type="button" class="sheet-x" @click="selected = null">收起</button>
      <div class="sh">{{ selected.q }}</div>
      <div class="sa">{{ selected.a }}</div>
      <div class="close" @click="selected = null">收起</div>
    </div>
  </section>
</template>
