<script setup>
import { watch, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  title: { type: String, default: '' },
  visible: { type: Boolean, default: false },
  // global：整页视图弹窗（fixed 全屏遮罩、居中）；panel：聊天工具栏窄栏内浮层（绝对定位、不越出工具栏）
  scope: { type: String, default: 'global' }
})
const emit = defineEmits(['close'])

function onKey(e) { if (e.key === 'Escape') emit('close') }
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
watch(() => props.visible, (v) => {
  if (props.scope === 'global') document.body.style.overflow = v ? 'hidden' : ''
})
</script>

<template>
  <div v-if="visible" class="wm-modal-mask" :class="scope === 'panel' ? 'is-panel' : ''" @click.self="emit('close')">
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

/* panel 模式：浮层约束在聊天工具栏窄栏内，遮罩与弹窗均不越出工具栏，不锁整页滚动 */
.wm-modal-mask.is-panel { position: absolute; inset: 0; z-index: 30; background: rgba(17,24,39,.35); }
.wm-modal-mask.is-panel .wm-modal { width: 100%; max-width: 252px; max-height: calc(100% - 24px); border-radius: $wm-radius-card; display: flex; flex-direction: column; }
.wm-modal-mask.is-panel .wm-modal-body { overflow-y: auto; }
.wm-modal-mask.is-panel .wm-modal-head { padding: 14px 14px 0; }
.wm-modal-mask.is-panel .wm-modal-title { font-size: 14px; }
.wm-modal-mask.is-panel .wm-modal-body { padding: 14px; }
.wm-modal-mask.is-panel .wm-modal-foot { padding: 0 14px 14px; }
.wm-modal-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 20px 0; }
.wm-modal-title { font-size: 16px; font-weight: 600; color: $color-text-primary; }
.wm-modal-x { border: none; background: $color-info-bg; width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: $color-text-placeholder; cursor: pointer; }
.wm-modal-body { padding: 18px 20px; }
.wm-modal-foot { padding: 0 20px 18px; display: flex; justify-content: flex-end; gap: 10px; }
</style>
