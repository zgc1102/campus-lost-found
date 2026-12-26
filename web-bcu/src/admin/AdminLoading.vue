<script setup>
defineProps({
  text: { type: String, default: '正在加载管理后台…' }
})
</script>

<template>
  <div class="admin-loading" role="status" aria-live="polite">
    <span class="spinner" aria-hidden="true"></span>
    <span>{{ text }}</span>
  </div>
</template>

<style scoped>
.admin-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 30px 16px;
  color: #727b85;
  font-size: 12px;
}
.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid #e3e6ea;
  border-top-color: #26384b;
  border-radius: 50%;
  animation: adminSpin .8s linear infinite;
  flex: none;
}
@keyframes adminSpin { to { transform: rotate(360deg); } }
</style>
