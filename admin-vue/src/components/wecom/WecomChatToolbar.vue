<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import WecomCrmRail from './WecomCrmRail.vue'
import MaterialPane from './panel/MaterialPane.vue'
import SendCardPane from './panel/SendCardPane.vue'
import LeadsPane from './panel/LeadsPane.vue'
import CardPane from './panel/CardPane.vue'
import PublishPane from './panel/PublishPane.vue'

const store = useWecomStore()
const emit = defineEmits(['fill-script'])

// 工具栏宽度：左缘拖拽调整，记忆到本地；左侧聊天工作区 flex 自适应
const TB_WIDTH_KEY = 'wecom.toolbarWidth'
const TB_WIDTH_DEFAULT = 280
const TB_WIDTH_MIN = 240
const TB_WIDTH_MAX = 380
function clampTB(w) {
  return Math.min(TB_WIDTH_MAX, Math.max(TB_WIDTH_MIN, Math.round(w)))
}
const toolbarWidth = ref(clampTB(Number(localStorage.getItem(TB_WIDTH_KEY)) || TB_WIDTH_DEFAULT))

let tbStartX = 0
let tbStartW = 0
let tbDragging = false
function onTBResizeMove(e) {
  if (!tbDragging) return
  toolbarWidth.value = clampTB(tbStartW + e.clientX - tbStartX)
}
function onTBResizeEnd() {
  if (!tbDragging) return
  tbDragging = false
  document.body.style.userSelect = ''
  document.body.style.cursor = ''
  window.removeEventListener('mousemove', onTBResizeMove)
  window.removeEventListener('mouseup', onTBResizeEnd)
  localStorage.setItem(TB_WIDTH_KEY, String(toolbarWidth.value))
}
function onTBResizeStart(e) {
  tbDragging = true
  tbStartX = e.clientX
  tbStartW = toolbarWidth.value
  document.body.style.userSelect = 'none'
  document.body.style.cursor = 'col-resize'
  window.addEventListener('mousemove', onTBResizeMove)
  window.addEventListener('mouseup', onTBResizeEnd)
  e.preventDefault()
}
function resetTBWidth() {
  toolbarWidth.value = TB_WIDTH_DEFAULT
  localStorage.setItem(TB_WIDTH_KEY, String(TB_WIDTH_DEFAULT))
}
onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onTBResizeMove)
  window.removeEventListener('mouseup', onTBResizeEnd)
})

function onFillScript(script) {
  emit('fill-script', script)
}

// 工具栏上下文：外部群 → toolbar-group；单聊 → toolbar-single；目标对象由会话锁定
const paneContext = computed(() => store.currentConv?.kind === 'group' ? 'toolbar-group' : 'toolbar-single')

const tabs = [
  { key: 'detail',  label: '客户详情', icon: 'detail' },
  { key: 'material', label: '素材库',   icon: 'material' },
  { key: 'send',    label: '对接卡片', icon: 'send' },
  { key: 'publish', label: '代发布',   icon: 'publish' },
  { key: 'card',    label: '名片',     icon: 'card' },
  { key: 'leads',   label: '客资台账', icon: 'leads' }
]

const PANE_MAP = {
  detail: WecomCrmRail,
  material: MaterialPane,
  send: SendCardPane,
  publish: PublishPane,
  card: CardPane,
  leads: LeadsPane
}

const currentTab = computed(() => tabs.find(t => t.key === store.toolbarApp) || tabs[0])
const CurrentPane = computed(() => PANE_MAP[store.toolbarApp] || null)
</script>

<template>
  <aside class="chat-toolbar" :class="{ collapsed: !store.sidebarOpen, dragging: tbDragging }" :style="{ width: toolbarWidth + 'px' }">
    <!-- 左缘拖拽热区：拖动调整工具栏宽度，双击恢复默认 -->
    <div
      class="tb-resizer"
      title="拖动调整工具栏宽度 · 双击恢复默认"
      @mousedown="onTBResizeStart"
      @dblclick="resetTBWidth"
    ><span class="tb-resizer-line"></span></div>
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
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <template v-if="t.icon === 'detail'"><circle cx="12" cy="8" r="3.2" /><path d="M5.5 19c.9-3 3.1-4.5 6.5-4.5s5.6 1.5 6.5 4.5" /></template>
            <template v-else-if="t.icon === 'material'"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 13h8M8 16h5" /></template>
            <template v-else-if="t.icon === 'send'"><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 10h18" /></template>
            <template v-else-if="t.icon === 'publish'"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></template>
            <template v-else-if="t.icon === 'card'"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M6 10h6M6 14h4" /></template>
            <template v-else><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></template>
          </svg>
          {{ t.label }}
        </button>
        <button type="button" class="tb-fold" title="收起标签栏" @click="ElMessage.info('标签栏收起为演示态，正式版本以工作台配置为准')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6" /></svg>
        </button>
      </div>

      <div class="tb-body">
        <component
          :is="CurrentPane"
          v-if="CurrentPane"
          :context="paneContext"
          v-bind="store.toolbarApp === 'material' ? { fillable: true } : {}"
          @fill="onFillScript"
        />
        <div v-else class="tb-placeholder">
          <div class="tb-ph-logo">片</div>
          <div class="tb-ph-name">占位入口</div>
          <div class="tb-ph-desc">演示占位；真实能力以后台配置为准。</div>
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
/* 拖拽过程关闭宽度过渡，避免实时跟随卡顿 */
.chat-toolbar.dragging { transition: none; }
/* 完整关闭：宽度与左边框均收起，不残留任何图标列或分隔线占位；内部固定宽避免收缩期重排 */
.chat-toolbar.collapsed {
  width: 0;
  border-left: 0;
  pointer-events: none;
}

/* 纵向高度链闭合：允许在固定栏高内收缩，由 .tb-body 统一滚动；
   宽度随外层工具栏，关闭动画期由外层 overflow:hidden 裁切，不产生重排 */
.tb-open { flex: 1 1 0; min-height: 0; width: 100%; display: flex; flex-direction: column; }

/* 左缘拖拽热区：透明加宽，hover/拖动时显示主蓝指示线 */
.tb-resizer { position: absolute; top: 0; left: 0; width: 7px; height: 100%; z-index: 20; cursor: col-resize; display: flex; justify-content: center; }
.tb-resizer-line { width: 2px; height: 100%; background: transparent; transition: background .15s ease; }
.tb-resizer:hover .tb-resizer-line,
.tb-resizer:active .tb-resizer-line { background: $wm-blue; }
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
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.tb-tab svg { width: 14px; height: 14px; flex: none; }
.tb-tab:hover { background: $wm-bg-soft; }
.tb-tab.active { background: $wm-bg-soft; color: $color-text-primary; font-weight: 500; }
.tb-fold { margin-left: auto; border: none; background: transparent; color: $color-text-placeholder; cursor: pointer; display: flex; align-items: center; padding: 4px; }
.tb-fold svg { width: 16px; height: 16px; }

.tb-body { flex: 1 1 0; min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; }

.tb-placeholder { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 60px 20px; }

/* 窄栏内复用 Pane：统一页边距与密度、双栏堆叠为单列；仅作用于聊天工具栏，不影响工作台宽面板 */
.tb-body :deep(.material-pane),
.tb-body :deep(.send-pane),
.tb-body :deep(.publish-pane),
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
.tb-body :deep(.send-action-bar) { flex-wrap: wrap; row-gap: 6px; }
.tb-body :deep(.send-action-bar .btn-primary) { white-space: nowrap; }
.tb-body :deep(.send-action-bar .bar-hint) { flex-basis: 100%; }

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
