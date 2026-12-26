<script setup>
import { computed, ref } from 'vue'
import ImageViewer from './ImageViewer.vue'

const props = defineProps({
  images: { type: Array, default: () => [] },
  original: { type: Boolean, default: false }
})
const viewerUrl = ref('')

const list = computed(() => (props.images || []).map((row, index) => {
  if (typeof row === 'string') return { image: row, moderation: {}, at: 0, index }
  return {
    image: row.image || '',
    moderation: row.moderation || row.imageModeration || {},
    at: row.at || 0,
    index
  }
}).filter((row) => row.image))

function label(index) {
  if (props.original) return index === 0 ? '原始照片' : `补充照片 ${index}`
  return `补充图片 ${index + 1}`
}

function reviewText(r) {
  if (!r || !r.safe) return ''
  const pct = Math.round(Number(r.confidence || 0) * 100)
  return `图片审核：通过 · ${r.category || '无'} · ${pct}%${r.reason ? ' · ' + r.reason : ''}`
}

function time(ts) {
  const d = new Date(Number(ts) || 0)
  if (!Number.isFinite(d.getTime()) || !ts) return ''
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<template>
  <div v-if="list.length" class="ih-list">
    <div v-for="row in list" :key="row.index + '-' + row.at" class="ih-item">
      <div class="ih-head">
        <b>{{ label(row.index) }}</b>
        <span v-if="row.at">{{ time(row.at) }}</span>
      </div>
      <img :src="row.image" :alt="label(row.index)" @click="viewerUrl = row.image">
      <div v-if="reviewText(row.moderation)" class="ih-review">{{ reviewText(row.moderation) }}</div>
    </div>
    <ImageViewer :src="viewerUrl" @close="viewerUrl = ''" />
  </div>
</template>

<style scoped>
.ih-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.ih-item { padding: 8px; border: 1px solid #e8ecf7; border-radius: 10px; background: #f9fcff; }
.ih-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-family: -apple-system, "Microsoft YaHei", sans-serif; }
.ih-head b { color: #2b3c81; font-size: 9px; font-weight: 600; }
.ih-head span { color: #9aa0a8; font-size: 8px; }
.ih-item img { display: block; max-width: 100%; max-height: 210px; margin: 0 auto; border-radius: 8px; border: 1px solid #e8ecf7; object-fit: contain; cursor: zoom-in; }
.ih-review { margin-top: 5px; color: #646a73; font-family: -apple-system, "Microsoft YaHei", sans-serif; font-size: 8px; line-height: 1.5; }
</style>
