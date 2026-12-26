<script setup>
import { ref } from 'vue'

const emit = defineEmits(['nav'])
const active = ref(null)
const map3d = '/web/assets/beicheng-3d-v12/index.html?overview&v=12'
const spots = [
  { name: '1号教学楼', icon: '🏫', desc: '8 层红砖教学楼，中央是白色潮白讲堂；宽台阶、玻璃门、一号教学楼竖牌。', photo: '/web/assets/photo-1teaching-day.jpg' },
  { name: '潮白讲堂', icon: '🎤', desc: '1号教学楼中央白色门厅，正对运动场，入口有宽台阶、深色玻璃门与潮白讲堂标识。', photo: '/web/assets/photo-chaobai.jpg' },
  { name: '综合楼', icon: '🏢', desc: '10 层白色综合楼，楼前有“北京城市学院”大石头；南门正对综合楼。', photo: '/web/assets/photo-zonghe-night.jpg' },
  { name: '综合楼前大石头', icon: '🪨', desc: '综合楼前的“北京城市学院”大石头，南门与综合楼中轴线上。', photo: null },
  { name: '图书馆', icon: '📚', desc: '校园东南角红砖方形楼，带方形中庭。', photo: '/web/assets/photo-library.jpg' },
  { name: '学生食堂', icon: '🍚', desc: '运动场东侧 5 层学生食堂，1—6号学生公寓开口均朝向食堂。', photo: null },
  { name: '气膜馆', icon: '🏟️', desc: '校园南侧气膜体育馆，白色穹顶，靠近报告厅。', photo: null },
  { name: '报告厅', icon: '🎭', desc: '校园南侧报告厅，位于图书馆西侧、气膜馆东侧。', photo: null },
  { name: '运动场', icon: '🏃', desc: '田径场、足球场和篮球场；7—9号学生公寓朝操场开口。', photo: '/web/assets/photo-track.jpg' },
  { name: '会议中心', icon: '🏛️', desc: '校园西南侧会议中心，紧邻 2# 实训楼，南侧有停车场。', photo: null },
  { name: '1—9号学生公寓', icon: '🛏️', desc: '1—6号公寓朝学生食堂开口，7—9号朝操场开口；7—9号前有休息花园。', photo: '/web/assets/photo-dormgroup.jpg' },
  { name: '1—6号实训楼', icon: '🔧', desc: 'C 字形实训楼，两翼加中间连廊；4—6号位于校内马路西侧，马路对面是花园。', photo: null },
  { name: '6#实训楼快递柜', icon: '📦', desc: '6#实训楼旁的快递柜 / 快递区；北侧不设快递柜。', photo: null },
  { name: '6#实训楼停车场', icon: '🅿️', desc: '6#实训楼北侧的停车场。', photo: null },
  { name: '西门', icon: '🚪', desc: '学校西门，奶白门房、红砖校名灯箱和雨棚；位于校园西侧。', photo: '/web/assets/photo-westgate.jpg' },
  { name: '南门', icon: '🚪', desc: '学校南门，正对综合楼和大石头，进门即见综合楼。', photo: null },
  { name: '北门', icon: '🚪', desc: '学校北侧出入口，靠近 9号学生公寓和北侧道路。', photo: null }
]
</script>

<template>
  <section class="screen active" id="screen-map">
    <div class="topbar">
      <div class="back" @click="$emit('nav', '__back__')">‹</div>
      <div class="t">BCU 校园 3D 地图</div>
    </div>
    <div class="scroll">
      <div class="bcu-map-hero">
        <b>北京城市学院顺义校区</b>
        <span>一期二期已建成校园 · 北侧为未来三期在建</span>
      </div>
      <div class="bcu-map-frame">
        <iframe :src="map3d" title="北京城市学院顺义校区 3D 地图" loading="lazy"></iframe>
      </div>
      <a class="bcu-map-full" :href="map3d" target="_blank" rel="noopener">全屏打开 3D 地图 →</a>
      <div class="sectitle">点击地标查看简介与实景图</div>
      <button v-for="s in spots" :key="s.name" type="button" class="bcu-spot" @click="active = s">
        <span class="bcu-spot-icon">{{ s.icon }}</span>
        <span class="bcu-spot-copy"><b>{{ s.name }}</b><i>{{ s.desc }}</i></span>
        <span class="bcu-spot-arrow">›</span>
      </button>
      <div class="bcu-map-source">地图为公开资料重建的 3D 校园示意，非官方导航底图。北侧蓝色区域为未来三期，可能与实物存在不符。</div>
    </div>
    <div v-if="active" class="bcu-sheet-backdrop" @click.self="active = null"></div>
    <div v-if="active" class="sheet show bcu-sheet">
      <button type="button" class="sheet-x" @click="active = null">✕</button>
      <div v-if="active.photo" class="bcu-sheet-photo"><img :src="active.photo" :alt="active.name"></div>
      <div class="sh">{{ active.name }}</div>
      <div class="sa">{{ active.desc }}</div>
      <div class="close" @click="active = null">收起</div>
    </div>
  </section>
</template>

<style scoped>
#screen-map{background:#f7f8fa!important;}
.bcu-map-hero{margin:10px 0 10px;padding:13px 15px;border-radius:14px;background:linear-gradient(135deg,#2b3c81,#1b4568);color:#fff;box-shadow:0 10px 22px rgba(6,11,32,.16);}
.bcu-map-hero b{display:block;font-size:15px;letter-spacing:.04em;color:#fff6e2;}
.bcu-map-hero span{display:block;margin-top:4px;font-size:10px;color:rgba(255,244,225,.68);}
.bcu-map-frame{height:58vh;min-height:360px;border-radius:15px;overflow:hidden;border:1px solid #c4d9e7;background:#0b1c2c;box-shadow:0 12px 26px rgba(6,11,32,.14);}
.bcu-map-frame iframe{width:100%;height:100%;border:0;display:block;}
.bcu-map-full{display:flex;align-items:center;justify-content:center;min-height:40px;margin:10px 0 4px;border-radius:11px;background:linear-gradient(135deg,#2b3c81,#4b5fa8);color:#fff;font-size:12px;font-weight:700;text-decoration:none;}
.bcu-spot{display:flex;align-items:center;gap:11px;width:100%;margin:7px 0;padding:12px 13px;border:1px solid #dce8f1;border-radius:13px;background:#fff;text-align:left;color:#172b3c;font-family:inherit;}
.bcu-spot-icon{flex:0 0 auto;width:36px;height:36px;border-radius:10px;background:#e8f0f6;display:flex;align-items:center;justify-content:center;font-size:18px;}
.bcu-spot-copy{flex:1;min-width:0;}
.bcu-spot-copy b{display:block;font-size:13px;color:#2b3c81;}
.bcu-spot-copy i{display:block;margin-top:3px;font-size:10px;line-height:1.55;color:#6e8293;font-style:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
.bcu-spot-arrow{flex:0 0 auto;color:#b08b54;font-size:18px;}
.bcu-map-source{margin:10px 2px 16px;padding:10px 12px;border-radius:11px;background:#eef5fa;color:#6e8293;font-size:10px;line-height:1.65;}
.bcu-sheet-backdrop{position:fixed;inset:0;z-index:19;background:rgba(6,11,32,.72);}
.bcu-sheet{background:#fff;}
.bcu-sheet-photo{width:100%;height:190px;margin-bottom:12px;border-radius:12px;overflow:hidden;background:#e8f0f6;}
.bcu-sheet-photo img{width:100%;height:100%;object-fit:cover;display:block;}
</style>
