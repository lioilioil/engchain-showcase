<script setup>
import { computed } from 'vue'
import { CARD_TYPE } from '@/api/mock/wecom'
import { openLanding } from './openLanding.js'

const props = defineProps({
  card: { type: Object, required: true }
})

const type = computed(() => CARD_TYPE[props.card.type] || { label: '卡片', cls: '' })
const cover = computed(() => `./wecom-cards/${props.card.poster.replace('v-', 'cover-')}.jpg`)

function onOpen() { openLanding(props.card) }
</script>

<template>
  <div class="wm-card" @click.stop="onOpen">
    <div class="mc-top">
      <div class="mc-logo">链</div>
      <div class="mc-name">工程链</div>
      <span class="mc-more">···</span>
    </div>
    <div class="mc-tags"><span class="mc-type" :class="type.cls">{{ type.label }}</span></div>
    <div class="mc-title">{{ card.title }}</div>
    <div class="mc-summary">{{ card.summary }}</div>
    <div class="mc-poster"><img :src="cover" :alt="card.title" /></div>
    <div class="mc-foot">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="4" width="14" height="16" rx="2" /><path d="M12 4v16" /></svg>
      {{ card.land }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wm-card {
  width: 100%;
  max-width: 340px;
  border: 1px solid $color-border-light;
  border-radius: $wm-radius-panel;
  overflow: hidden;
  background: #fff;
  cursor: pointer;
}
.mc-top { display: flex; gap: 8px; align-items: center; padding: 12px 12px 0; }
.mc-logo { width: 22px; height: 22px; border-radius: $wm-radius-control; background: var(--wm-blue, $wm-blue); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; flex: none; }
.mc-name { font-size: 12px; color: $color-text-secondary; }
.mc-more { margin-left: auto; color: $color-text-placeholder; font-size: 15px; letter-spacing: 1px; }
.mc-tags { display: flex; align-items: center; gap: 6px; padding: 9px 12px 0; }
.mc-type { font-size: 10px; font-weight: 500; border-radius: $wm-radius-chip; padding: 1px 6px; white-space: nowrap; }
.t-supply { background: $wm-blue-soft; color: $wm-blue; }
.t-company { background: $wm-gray-soft; color: $wm-gray-text; }
.t-talent { background: $wm-green-soft; color: $wm-green; }
.t-service { background: $wm-orange-soft; color: $wm-orange; }
.t-platform { background: $wm-purple-soft; color: $wm-purple; }
.mc-title { padding: 8px 12px 0; font-size: 14px; font-weight: 600; color: $color-text-primary; line-height: 1.45; }
.mc-summary { padding: 6px 12px 0; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.mc-poster { margin: 10px 12px 0; border-radius: 8px; overflow: hidden; aspect-ratio: 16/9; background: $color-info-bg; }
.mc-poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mc-foot { display: flex; align-items: center; gap: 6px; padding: 10px 12px 12px; font-size: 11px; color: $color-text-secondary; }
.mc-foot svg { width: 13px; height: 13px; }
</style>
