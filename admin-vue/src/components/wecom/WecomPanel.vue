<script setup>
import { useWecomStore } from '@/store/wecom.js'
import LeadsPane from './panel/LeadsPane.vue'
import MaterialPane from './panel/MaterialPane.vue'
import BoardPane from './panel/BoardPane.vue'
import ChannelPane from './panel/ChannelPane.vue'
import SendCardPane from './panel/SendCardPane.vue'

const store = useWecomStore()

const tabs = [
  { k: 'leads', label: '客资接待' },
  { k: 'material', label: '素材库' },
  { k: 'board', label: '私域看板' },
  { k: 'channel', label: '渠道入口' },
  { k: 'send', label: '发卡片' }
]

function switchTab(k) {
  store.setActivePanel(k)
}
</script>

<template>
  <section class="wm-panel">
    <div class="wm-tabs">
      <button
        v-for="t in tabs"
        :key="t.k"
        class="wm-tab"
        :class="{ active: store.activePanel === t.k }"
        @click="switchTab(t.k)"
      >{{ t.label }}</button>
    </div>
    <div class="wm-panel-body">
      <LeadsPane v-if="store.activePanel === 'leads'" />
      <MaterialPane v-else-if="store.activePanel === 'material'" />
      <BoardPane v-else-if="store.activePanel === 'board'" />
      <ChannelPane v-else-if="store.activePanel === 'channel'" />
      <SendCardPane v-else-if="store.activePanel === 'send'" />
      <div v-else class="panel-empty">该面板内容待迁入</div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.wm-panel { flex: 1.55 1 0; min-width: 0; border-left: 1px solid $color-border-light; display: flex; flex-direction: column; background: #fff; }
.wm-tabs { display: flex; gap: 22px; padding: 0 20px; border-bottom: 1px solid $color-border-light; }
.wm-tab { padding: 15px 2px; font-size: 14px; color: $color-text-regular; cursor: pointer; border: none; background: transparent; position: relative; white-space: nowrap; }
.wm-tab.active { color: $color-text-primary; font-weight: 600; }
.wm-tab.active::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: $color-text-primary; }
.wm-panel-body { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 18px 20px; }
.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }
</style>
