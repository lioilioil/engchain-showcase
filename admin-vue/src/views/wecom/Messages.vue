<script setup>
import { ref, computed, onMounted } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import WecomConvList from '@/components/wecom/WecomConvList.vue'
import WecomChatHeader from '@/components/wecom/WecomChatHeader.vue'
import WecomChatPanel from '@/components/wecom/WecomChatPanel.vue'
import WecomChatToolbar from '@/components/wecom/WecomChatToolbar.vue'

const store = useWecomStore()
const chatRef = ref(null)
const isApp = computed(() => store.currentConv?.kind === 'app')

onMounted(() => {
  store.init()
})

// 右侧工具栏「快捷话术」点击后，填入当前会话输入框（不直接发送）
function onFillScript(script) {
  chatRef.value?.fillScript(script)
}
</script>

<template>
  <div class="msg-page">
    <WecomConvList />
    <div class="msg-main">
      <WecomChatHeader />
      <div class="msg-body">
        <WecomChatPanel ref="chatRef" />
        <WecomChatToolbar v-if="!isApp" @fill-script="onFillScript" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.msg-page {
  flex: 1;
  min-width: 0;
  display: flex;
  overflow: hidden;
  background: $wm-bg-hover;
}
.msg-main {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.msg-body {
  flex: 1;
  min-height: 0;
  display: flex;
}
</style>
