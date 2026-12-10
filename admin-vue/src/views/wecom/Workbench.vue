<script setup>
import { onMounted, ref } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import WecomConvList from '@/components/wecom/WecomConvList.vue'
import WecomChatPanel from '@/components/wecom/WecomChatPanel.vue'
import WecomPanel from '@/components/wecom/WecomPanel.vue'
import WecomCrmRail from '@/components/wecom/WecomCrmRail.vue'

const store = useWecomStore()
const focused = ref(false)

onMounted(() => {
  store.init()
})
</script>

<template>
  <div class="wecom-stage">
    <div class="wm-window" :class="{ 'is-focus': focused }">
      <div class="focus-traffic" @click="focused = false"><i></i><i></i><i></i></div>

      <WecomConvList @focus="focused = true" />
      <WecomChatPanel @open-send="store.setActivePanel('send')" />
      <WecomPanel />
      <WecomCrmRail />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wecom-stage { height: 100%; }
.wm-window {
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 1180px;
  border-radius: 14px;
  background: #EBEDF0;
  box-shadow: 0 1px 2px rgba(20,24,32,.06), 0 18px 48px rgba(20,24,32,.12);
  overflow: hidden;
}
.focus-traffic { position: absolute; left: 14px; top: 14px; display: none; gap: 6px; z-index: 30; }
.focus-traffic i { width: 11px; height: 11px; border-radius: 50%; display: block; cursor: pointer; }
.focus-traffic i:nth-child(1) { background: #f56a5a; }
.focus-traffic i:nth-child(2) { background: #f7c85a; }
.focus-traffic i:nth-child(3) { background: #5fc06f; }
.wm-window.is-focus .focus-traffic { display: flex; }
</style>
