<script setup>
import { watch, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  title: { type: String, default: '' },
  visible: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])

function onKey(e) { if (e.key === 'Escape') emit('close') }
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
watch(() => props.visible, (v) => {
  document.body.style.overflow = v ? 'hidden' : ''
})
</script>

<template>
  <div v-if="visible" class="wm-modal-mask" @click.self="emit('close')">
    <div class="wm-modal">
      <div class="wm-modal-head">
        <span class="wm-modal-title">{{ title }}</span>
        <button class="wm-modal-x" @click="emit('close')">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="wm-modal-body"><slot /></div>
      <div class="wm-modal-foot" v-if="$slots.footer"><slot name="footer" /></div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wm-modal-mask { position: fixed; inset: 0; background: rgba(17,24,39,.42); display: flex; align-items: center; justify-content: center; z-index: 2000; }
.wm-modal { width: 420px; max-width: calc(100vw - 40px); background: #fff; border-radius: $wm-radius-panel; overflow: hidden; box-shadow: 0 20px 50px rgba(17,24,39,.25); }
.wm-modal-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 20px 0; }
.wm-modal-title { font-size: 16px; font-weight: 600; color: $color-text-primary; }
.wm-modal-x { border: none; background: $color-info-bg; width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: $color-text-placeholder; cursor: pointer; }
.wm-modal-body { padding: 18px 20px; }
.wm-modal-foot { padding: 0 20px 18px; display: flex; justify-content: flex-end; gap: 10px; }
</style>
