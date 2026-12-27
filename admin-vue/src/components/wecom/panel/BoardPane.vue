<script setup>
const kpis = [
  { label: '新增客户', value: '96', sub: '本周沉淀' },
  { label: '回流 App', value: '38', sub: '有效线索' },
  { label: '平均响应', value: '1.8h', sub: '跟进完整度 86%' },
  { label: '复访率', value: '46%', sub: '互动 186 次' }
]
const funnel = [
  { name: '留资访客', count: 128, width: '100%' },
  { name: '承接建档', count: 96, width: '75%' },
  { name: '持续跟进', count: 64, width: '50%' },
  { name: '回流 App', count: 38, width: '30%' }
]
</script>

<template>
  <div class="board-pane">
    <div class="panel-head">
      <div class="p-logo" style="background:var(--wm-blue-soft);color:var(--wm-blue)">板</div>
      <div class="p-title">私域数据看板（演示 Mock）</div>
    </div>

    <div class="board-kpis">
      <div v-for="k in kpis" :key="k.label" class="kpi">
        <div class="k-label">{{ k.label }}</div>
        <div class="k-value">{{ k.value }}</div>
        <div class="k-sub">{{ k.sub }}</div>
      </div>
    </div>
    <div class="board-note" style="margin-top: -6px">以上数值为演示占位，非真实基线；基线与目标值上线前按埋点回写补齐。</div>

    <div class="board-block">
      <h4>转化漏斗</h4>
      <div class="funnel">
        <div v-for="f in funnel" :key="f.name" class="f-row">
          <span class="f-name">{{ f.name }}</span>
          <div class="f-bar" :style="{ width: f.width }">{{ f.count }}</div>
        </div>
      </div>
      <div class="board-note">演示数据仅用于看板效果展示；发布、认证、入驻等重流程始终在 App 受控内完成。</div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.board-pane { display: flex; flex-direction: column; gap: 18px; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 15px; font-weight: 600; }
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
</style>
