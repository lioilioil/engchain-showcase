<script setup>
import { computed } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import { SOURCE, DEMO_ADVISOR } from '@/api/mock/wecom'

const store = useWecomStore()

const currentConv = computed(() => store.currentConv)

// 会话标题下的业务副信息：群聊显示群主与人数，单聊显示来源、添加时间与对接顾问。
// 属于 Engchain 增量信息，以弱化字呈现在贯通标题条第二行。
const subText = computed(() => {
  const conv = currentConv.value
  if (!conv) return ''
  if (conv.kind === 'app') return '自建应用 · 对内消息通道 · 行为提醒 / 审批待办 / 播报入口'
  if (conv.kind === 'group') return `外部群 · 群主：<b>${conv.owner}</b> · ${conv.members} 人`
  const lead = store.leads.find(l => l.id === conv.leadId)
  const src = lead ? SOURCE[lead.source] : ''
  return `外部联系人 · 来源：${src} · 已添加 10:24 · 对接顾问：<b>${DEMO_ADVISOR}（演示）</b>`
})
</script>

<template>
  <header class="wm-chat-head">
    <div class="head-main">
      <div class="head-title">
        <h3>{{ currentConv?.name || '会话' }}</h3>
        <span v-if="currentConv?.kind === 'single'" class="head-wx">@微信</span>
      </div>
      <div v-if="subText" class="sub" v-html="subText"></div>
    </div>
    <div class="head-ops">
      <button v-if="currentConv?.kind !== 'app'" type="button" class="head-op" title="添加客户">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M17 8.5v5M19.5 11h-5" /></svg>
      </button>
      <button type="button" class="head-op" title="更多">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.wm-chat-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 20px;
  background: $wm-bg-muted;
  border-bottom: 1px solid $wm-border;
}
.head-main { min-width: 0; flex: 1; }
.head-title { display: flex; align-items: baseline; gap: 7px; min-width: 0; }
.wm-chat-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: $color-text-primary;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.head-wx { font-size: 13px; color: $wm-wx-green; font-weight: 400; flex: none; }
.sub {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.4;
  color: $color-text-placeholder;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sub b { color: $color-text-regular; font-weight: 400; }
.head-ops { flex: none; display: flex; gap: 6px; align-items: center; color: $wm-gray-text; }
.head-op {
  border: none;
  background: transparent;
  color: $wm-gray-text;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  padding: 0;
}
.head-op:hover { background: $wm-bg-hover; color: $color-text-primary; }
</style>
