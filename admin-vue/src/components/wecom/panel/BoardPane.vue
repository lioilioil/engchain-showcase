<script setup>
import { computed } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import { listTrackingEvents, ROLE } from '@/api/mock/wecom'

const store = useWecomStore()

// GAP-6 角色视角指标（演示 Mock；真实指标口径与数据权限归后端报表服务）
const kpiByRole = {
  service: [
    { label: '待跟进', value: '6', sub: '本人名下' },
    { label: '超时未跟进', value: '1', sub: '需优先处理' },
    { label: '平均响应', value: '1.8h', sub: '承接维度' },
    { label: '补料待处理', value: '2', sub: '本人待办' }
  ],
  operation: [
    { label: '承接量', value: '96', sub: '本团队本周' },
    { label: '留资 / 注册转化', value: '38', sub: '有效线索' },
    { label: '意向分布', value: '高 12 · 温 41', sub: '冷 43' },
    { label: '团队进度', value: '86%', sub: '跟进完整度' }
  ],
  platform: [
    { label: '新增客户', value: '96', sub: '全局概览' },
    { label: '回流 App', value: '38', sub: '概览口径' },
    { label: '复访率', value: '46%', sub: '互动 186 次' },
    { label: '明细金额', value: '不下发', sub: '概览视图不含金额' }
  ]
}
const kpis = computed(() => kpiByRole[store.currentRole] || kpiByRole.service)
const roleOptions = computed(() => Object.entries(ROLE).map(([k, v]) => ({ k, label: v.label })))

const funnel = [
  { name: '留资访客', count: 128, width: '100%' },
  { name: '承接建档', count: 96, width: '75%' },
  { name: '持续跟进', count: 64, width: '50%' },
  { name: '回流 App', count: 38, width: '30%' }
]
// 漏斗为全局概览口径，仅运营 / 平台管理可见；客服角色只看本人待办
const showFunnel = computed(() => store.currentRole !== 'service')

// GAP-5 埋点事件演示：前端行为事件与服务端结果事件分列；结果类不在前端采集上报
const events = computed(() => listTrackingEvents())
const clientEvents = computed(() => events.value.filter(e => e.source === 'client'))
const serverEvents = computed(() => events.value.filter(e => e.source === 'server'))
</script>

<template>
  <div class="board-pane">
    <div class="panel-head">
      <div class="p-logo" style="background:var(--wm-blue-soft);color:var(--wm-blue)">板</div>
      <div class="p-title">私域数据看板（演示 Mock）</div>
      <div class="role-switch">
        <select :value="store.currentRole" @change="store.setRole($event.target.value)">
          <option v-for="r in roleOptions" :key="r.k" :value="r.k">{{ r.label }}</option>
        </select>
      </div>
    </div>

    <div class="board-kpis">
      <div v-for="k in kpis" :key="k.label" class="kpi">
        <div class="k-label">{{ k.label }}</div>
        <div class="k-value">{{ k.value }}</div>
        <div class="k-sub">{{ k.sub }}</div>
      </div>
    </div>
    <div class="board-note" style="margin-top: -6px">当前视角：{{ ROLE[store.currentRole].label }} · {{ ROLE[store.currentRole].scope }}；数值为演示占位，真实基线与数据权限以后端报表服务为准。</div>

    <div v-if="showFunnel" class="board-block">
      <h4>转化漏斗</h4>
      <div class="funnel">
        <div v-for="f in funnel" :key="f.name" class="f-row">
          <span class="f-name">{{ f.name }}</span>
          <div class="f-bar" :style="{ width: f.width }">{{ f.count }}</div>
        </div>
      </div>
      <div class="board-note">演示数据仅用于看板效果展示；发布、认证、入驻等重流程始终在 App 受控内完成。</div>
    </div>

    <div class="board-block">
      <h4>行为事件流（演示 Mock · 不上报真实埋点）</h4>
      <div class="ev-group">
        <div class="ev-cap">前端行为事件 <span class="ev-tag">前端可采集</span></div>
        <div v-for="e in clientEvents" :key="e.event + e.time" class="ev-row">
          <span class="ev-time">{{ e.time }}</span>
          <span class="ev-event">{{ e.label }}</span>
          <span class="ev-target">{{ e.target }}</span>
          <span class="ev-channel">{{ e.channel }}</span>
        </div>
      </div>
      <div class="ev-group">
        <div class="ev-cap">服务端结果事件 <span class="ev-tag server">服务端回写 · 前端不采集</span></div>
        <div v-for="e in serverEvents" :key="e.event + e.time" class="ev-row server">
          <span class="ev-time">{{ e.time }}</span>
          <span class="ev-event">{{ e.label }}</span>
          <span class="ev-target">{{ e.target }}</span>
          <span class="ev-channel">{{ e.channel }}</span>
        </div>
      </div>
      <div class="board-note">成交、审核、绑定、审批等结果类事件归服务端回写，前端不派结果事件；顾问后台操作与会话存档不做 C 端埋点；本视图事件为演示占位，未接入真实上报。</div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.board-pane { display: flex; flex-direction: column; gap: 18px; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 15px; font-weight: 600; }
.role-switch { margin-left: auto; }
.role-switch select { border: 1px solid $color-border; border-radius: 8px; padding: 6px 10px; font-size: 12.5px; font-family: inherit; color: $color-text-primary; background: #fff; }
.board-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.kpi { background: #fff; border: 1px solid $color-border-light; border-radius: 12px; padding: 16px; }
.k-label { font-size: 12px; color: $color-text-placeholder; }
.k-value { font-size: 22px; font-weight: 700; color: $color-text-primary; margin-top: 4px; }
.k-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 4px; }
.board-block { border: 1px solid $color-border-light; border-radius: 12px; padding: 16px; }
.board-block h4 { margin: 0 0 14px; font-size: 14px; }
.funnel { display: flex; flex-direction: column; gap: 10px; }
.f-row { display: flex; align-items: center; gap: 10px; }
.f-name { width: 72px; flex: none; font-size: 12.5px; color: $color-text-regular; }
.f-bar { height: 30px; background: $wm-blue-soft; color: $wm-blue; border-radius: 8px; display: flex; align-items: center; padding: 0 12px; font-size: 12.5px; font-weight: 600; }
.board-note { margin-top: 14px; font-size: 11.5px; color: $color-text-placeholder; line-height: 1.5; }

/* GAP-5 事件流 */
.ev-group { margin-bottom: 14px; }
.ev-group:last-of-type { margin-bottom: 0; }
.ev-cap { font-size: 12.5px; color: $color-text-regular; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }
.ev-tag { font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 5px; padding: 1px 8px; }
.ev-tag.server { color: $color-text-placeholder; background: $color-info-bg; }
.ev-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid $color-border-light; font-size: 12.5px; }
.ev-row:last-child { border-bottom: none; }
.ev-row.server { opacity: .62; }
.ev-time { width: 88px; flex: none; color: $color-text-placeholder; font-size: 11.5px; }
.ev-event { width: 92px; flex: none; color: $color-text-primary; font-weight: 500; }
.ev-target { flex: 1; min-width: 0; color: $color-text-regular; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ev-channel { flex: none; font-size: 11px; color: $color-text-placeholder; }
</style>
