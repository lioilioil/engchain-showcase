<script setup>
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import WecomCrmRail from './WecomCrmRail.vue'
import MaterialPane from './panel/MaterialPane.vue'
import SendCardPane from './panel/SendCardPane.vue'
import LeadsPane from './panel/LeadsPane.vue'

const store = useWecomStore()
const emit = defineEmits(['fill-script'])

function onFillScript(script) {
  emit('fill-script', script)
}

const tabs = [
  { key: 'detail',  label: '客户详情' },
  { key: 'material', label: '素材库' },
  { key: 'send',    label: '群发助手' },
  { key: 'leads',   label: '客资台账' },
  { key: 'card',    label: '企业名片' },
  { key: 'pay',     label: '对外收款' }
]

const PANE_MAP = {
  detail: WecomCrmRail,
  material: MaterialPane,
  send: SendCardPane,
  leads: LeadsPane
}

const currentTab = computed(() => tabs.find(t => t.key === store.toolbarApp) || tabs[0])
const CurrentPane = computed(() => PANE_MAP[store.toolbarApp] || null)

const placeholder = computed(() =>
  store.toolbarApp === 'card'
    ? { icon: '片', name: '企业名片', desc: '对外企业形象名片，演示占位；真实能力以正式版本为准。' }
    : { icon: '款', name: '对外收款', desc: '对公收款与账单记录，演示占位；真实能力以正式版本为准。' }
)
</script>

<template>
  <aside class="chat-toolbar" :class="{ collapsed: !store.sidebarOpen }">
    <!-- 关闭时整列宽度归零并裁切，不保留图标窄条；开合入口在聊天输入工具行常驻 -->
    <div class="tb-open">
      <div class="tb-tabs">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          class="tb-tab"
          :class="{ active: store.toolbarApp === t.key }"
          @click="store.setToolbarApp(t.key)"
        >{{ t.label }}</button>
        <button type="button" class="tb-fold" title="收起标签栏" @click="ElMessage.info('标签栏收起为演示态，正式版本以工作台配置为准')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6" /></svg>
        </button>
      </div>

      <div class="tb-body">
        <component
          :is="CurrentPane"
          v-if="CurrentPane"
          v-bind="store.toolbarApp === 'material' ? { fillable: true } : {}"
          @fill="onFillScript"
        />
        <div v-else class="tb-placeholder">
          <div class="tb-ph-logo">{{ placeholder.icon }}</div>
          <div class="tb-ph-name">{{ placeholder.name }}</div>
          <div class="tb-ph-desc">{{ placeholder.desc }}</div>
        </div>
      </div>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.chat-toolbar {
  flex: none;
  width: 280px;
  min-width: 0;
  border-left: 1px solid $color-border-light;
  background: #fff;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  transition: width .22s cubic-bezier(.22,.61,.36,1);
}
/* 完整关闭：宽度与左边框均收起，不残留任何图标列或分隔线占位；内部固定宽避免收缩期重排 */
.chat-toolbar.collapsed {
  width: 0;
  border-left: 0;
  pointer-events: none;
}

/* 纵向高度链闭合：允许在固定栏高内收缩，由 .tb-body 统一滚动；
   宽度仍固定 280px，关闭动画期由外层 overflow:hidden 裁切，不产生重排 */
.tb-open { flex: 1 1 0; min-height: 0; width: 280px; display: flex; flex-direction: column; }
.tb-tabs { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; padding: 10px 10px 8px; border-bottom: 1px solid $color-border-light; }
.tb-tab {
  border: none;
  background: transparent;
  color: $color-text-regular;
  border-radius: 7px;
  padding: 5px 9px;
  font-size: 12.5px;
  cursor: pointer;
  font-family: inherit;
}
.tb-tab:hover { background: $wm-bg-soft; }
.tb-tab.active { background: $wm-bg-soft; color: $color-text-primary; font-weight: 500; }
.tb-fold { margin-left: auto; border: none; background: transparent; color: $color-text-placeholder; cursor: pointer; display: flex; align-items: center; padding: 4px; }
.tb-fold svg { width: 16px; height: 16px; }

.tb-body { flex: 1 1 0; min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; }

.tb-placeholder { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 60px 20px; }

/* 窄栏内复用 Pane：统一页边距与密度、双栏堆叠为单列；仅作用于聊天工具栏，不影响工作台宽面板 */
.tb-body :deep(.material-pane),
.tb-body :deep(.send-pane),
.tb-body :deep(.leads-pane) { height: auto; padding: 12px 12px 20px; gap: 12px; }

.tb-body :deep(.panel-head) { flex-wrap: wrap; gap: 8px 9px; }
.tb-body :deep(.p-logo) { width: 30px; height: 30px; border-radius: 8px; font-size: 14px; }
.tb-body :deep(.p-title) { font-size: 14px; }
.tb-body :deep(.p-search) { width: 100% !important; margin-left: 0; padding: 7px 10px; }
.tb-body :deep(.panel-head .p-search span) { white-space: normal; line-height: 1.45; font-size: 11.5px; }

/* 筛选 chips 与主按钮 */
.tb-body :deep(.panel-filters) { margin: 11px 0 2px; gap: 6px; }
.tb-body :deep(.chip) { padding: 4px 9px; font-size: 12px; border-radius: 7px; }
.tb-body :deep(.btn-primary) { padding: 7px 12px; font-size: 12.5px; border-radius: 8px; }

/* 客资台账卡片 */
.tb-body :deep(.panel-grid) { grid-template-columns: 1fr; gap: 9px; }
.tb-body :deep(.lead-card) { padding: 11px; gap: 8px; border-radius: 10px; }
.tb-body :deep(.lc-head) { gap: 5px; row-gap: 4px; }
.tb-body :deep(.lc-tag) { font-size: 10.5px; padding: 1px 6px; }
.tb-body :deep(.lc-rows) { gap: 5px; }
.tb-body :deep(.lc-row) { font-size: 12.5px; }

/* 素材库 / 话术 */
.tb-body :deep(.mat-layout),
.tb-body :deep(.send-layout) { flex-direction: column; gap: 12px; height: auto; overflow: visible; }
.tb-body :deep(.mat-left),
.tb-body :deep(.send-side) { width: 100%; gap: 9px; overflow: visible; }
.tb-body :deep(.mat-list),
.tb-body :deep(.send-grid) { gap: 8px; overflow: visible; }
.tb-body :deep(.mat-item),
.tb-body :deep(.send-item) { padding: 10px; border-radius: 10px; }
.tb-body :deep(.mi-ico),
.tb-body :deep(.si-ico) { width: 32px; height: 32px; border-radius: 8px; }
.tb-body :deep(.mp-body) { padding: 11px; gap: 6px; }
.tb-body :deep(.sp-label) { margin: 10px 0 6px; font-size: 12.5px; }
.tb-body :deep(.script-layout) { gap: 10px; overflow: visible; }
.tb-body :deep(.sc-item) { padding: 9px 10px; gap: 4px; border-radius: 10px; }

/* 群发助手筛选与发送确认 */
.tb-body :deep(.send-preview) { min-width: 0; }
.tb-body :deep(.filter-group) { gap: 6px; }
.tb-body :deep(.send-cats) { gap: 6px; }
.tb-body :deep(.filter-toggles) { gap: 8px 12px; }
.tb-body :deep(.sp-confirm) { margin-top: 10px; padding: 11px; gap: 8px; border-radius: 10px; }

/* 发送操作区：按钮不折字，说明文字空间不足时落到下一行 */
.tb-body :deep(.send-actions) { flex-wrap: wrap; row-gap: 6px; }
.tb-body :deep(.send-actions .btn-primary) { white-space: nowrap; }
.tb-body :deep(.send-actions .hint) { flex-basis: 100%; }

/* 客户详情：窄栏改为整栏自然滚动，分区标签吸顶；
   避免资料区按内容撑高、把跟进/存档区与标签推出可视范围 */
.tb-body :deep(.crm-detail) { height: auto; min-height: 100%; }
.tb-body :deep(.crm-scroll) { flex: none; overflow: visible; padding: 14px 14px 8px; }
.tb-body :deep(.crm-tabs) { position: sticky; top: 0; z-index: 6; background: #fff; padding: 0 14px; margin-top: 6px; }
.tb-body :deep(.crm-body) { flex: none; overflow: visible; padding: 12px 14px 20px; }
.tb-ph-logo { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; color: $wm-blue; background: $wm-blue-soft; font-weight: 600; font-size: 19px; }
.tb-ph-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.tb-ph-desc { font-size: 12.5px; color: $color-text-placeholder; text-align: center; line-height: 1.5; }
</style>
