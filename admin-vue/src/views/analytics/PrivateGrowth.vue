<script setup>
import { computed } from 'vue'
import KpiCard from '@/components/KpiCard/index.vue'

// ===== Mock 指标（演示态，不接后端）=====
const kpis = [
  { title: '本月新增客户', value: 128, change: 12.4, trend: 'up', theme: 'primary', trendData: [82, 91, 88, 104, 99, 116, 128] },
  { title: '留资客户', value: 96, change: 8.1, trend: 'up', theme: 'primary', trendData: [60, 66, 72, 70, 81, 88, 96] },
  { title: '持续跟进', value: 64, change: 3.2, trend: 'up', theme: 'success', trendData: [44, 48, 51, 55, 58, 61, 64] },
  { title: '回流 App', value: 38, change: -2.5, trend: 'down', theme: 'warning', trendData: [40, 38, 42, 36, 39, 35, 38] }
]

// 沉淀 · 来源触点分布
const sourceDist = [
  { key: 'channel', label: '渠道码', count: 32 },
  { key: 'session', label: '会话', count: 28 },
  { key: 'poster', label: '海报', count: 24 },
  { key: 'mp', label: '中转落地页', count: 30 },
  { key: 'offline', label: '线下', count: 14 }
]
const sourceMax = computed(() => Math.max(...sourceDist.map(s => s.count), 1))

// 转化漏斗：留资 → 承接建档 → 跟进中 → 回流 App
const funnel = [
  { stage: '留资访客', count: 128 },
  { stage: '顾问承接建档', count: 96 },
  { stage: '持续跟进', count: 64 },
  { stage: '回流 App', count: 38 }
].map((item, i, arr) => ({
  ...item,
  rate: Math.round((item.count / (arr[0].count || 1)) * 100),
  stepRate: i === 0 ? 100 : Math.round((item.count / (arr[i - 1].count || 1)) * 100)
}))

// 效率指标
const efficiency = [
  { label: '本月跟进次数', value: '214', sub: '人均 36 次' },
  { label: '平均响应时长', value: '1.8h', sub: '较上周 -0.4h' },
  { label: '待跟进积压', value: '17', sub: '需今日跟进' }
]

// 活跃指标
const active = [
  { label: '复访率', value: '46%', sub: '近 30 天回访客户占比' },
  { label: '互动次数', value: '186', sub: '会话 / 素材互动合计' },
  { label: '沉睡唤醒', value: '12 人', sub: '沉睡客户重新互动' }
]
</script>

<template>
  <div class="private-growth-page">
    <div class="page-header">
      <h2>私域数据看板</h2>
      <p class="page-desc">沉淀 · 转化 · 效率 · 活跃四类指标演示（Mock 数据，不含敏感明细）</p>
    </div>

    <!-- 顶部 KPI -->
    <div class="kpi-row">
      <KpiCard v-for="k in kpis" :key="k.title" v-bind="k" />
    </div>

    <div class="two-col">
      <!-- 沉淀 · 来源分布 -->
      <div class="section-block">
        <h3>沉淀 · 来源触点分布</h3>
        <div class="bar-list">
          <div v-for="s in sourceDist" :key="s.key" class="bar-item">
            <div class="bar-item__label">{{ s.label }}</div>
            <div class="bar-item__wrap">
              <div class="bar-item__bar" :style="{ width: (s.count / sourceMax * 100) + '%' }" />
            </div>
            <div class="bar-item__value">{{ s.count }}</div>
          </div>
        </div>
      </div>

      <!-- 转化漏斗 -->
      <div class="section-block">
        <h3>转化 · 回流漏斗</h3>
        <div class="funnel-list">
          <div v-for="(item, i) in funnel" :key="item.stage" class="funnel-item">
            <div class="funnel-item__label">{{ item.stage }}</div>
            <div class="funnel-item__wrap">
              <div class="funnel-item__bar" :style="{ width: item.rate + '%' }" />
            </div>
            <div class="funnel-item__value">{{ item.count }} · {{ item.rate }}%</div>
          </div>
        </div>
      </div>
    </div>

    <div class="two-col">
      <!-- 效率 -->
      <div class="section-block">
        <h3>效率 · 跟进节奏</h3>
        <div class="stat-grid">
          <div v-for="e in efficiency" :key="e.label" class="stat-item">
            <div class="stat-item__value">{{ e.value }}</div>
            <div class="stat-item__label">{{ e.label }}</div>
            <div class="stat-item__sub">{{ e.sub }}</div>
          </div>
        </div>
      </div>

      <!-- 活跃 -->
      <div class="section-block">
        <h3>活跃 · 回访与唤醒</h3>
        <div class="stat-grid">
          <div v-for="a in active" :key="a.label" class="stat-item">
            <div class="stat-item__value">{{ a.value }}</div>
            <div class="stat-item__label">{{ a.label }}</div>
            <div class="stat-item__sub">{{ a.sub }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.private-growth-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }

.kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: $spacing-md; }
.two-col { display: grid; grid-template-columns: repeat(2, 1fr); gap: $spacing-md; }

.section-block {
  padding: $spacing-lg; background: $color-bg-container;
  border: 1px solid $color-border; border-radius: $radius-md;
  h3 { margin: 0 0 $spacing-md; font-size: 15px; font-weight: 600; }
}

.bar-list { display: flex; flex-direction: column; gap: $spacing-md; }
.bar-item { display: flex; align-items: center; gap: $spacing-md; }
.bar-item__label { width: 72px; font-size: 13px; color: $color-text-regular; text-align: right; }
.bar-item__wrap { flex: 1; height: 24px; background: $color-bg-page; border-radius: $radius-sm; overflow: hidden; }
.bar-item__bar { height: 100%; background: linear-gradient(90deg, $color-primary, $color-primary-500, $color-accent); border-radius: $radius-sm; }
.bar-item__value { width: 48px; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }

.funnel-list { display: flex; flex-direction: column; gap: $spacing-md; }
.funnel-item { display: flex; align-items: center; gap: $spacing-md; }
.funnel-item__label { width: 110px; font-size: 13px; color: $color-text-regular; text-align: right; }
.funnel-item__wrap { flex: 1; height: 28px; background: $color-bg-page; border-radius: $radius-sm; overflow: hidden; }
.funnel-item__bar { height: 100%; background: linear-gradient(90deg, #1f883d, #2ea043); border-radius: $radius-sm; }
.funnel-item__value { width: 120px; font-size: 13px; font-weight: 500; }

.stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: $spacing-md; }
.stat-item {
  padding: $spacing-md; background: $color-bg-page; border: 1px solid $color-border; border-radius: $radius-md;
  text-align: center;
  &__value { font-size: 20px; font-weight: 700; color: $color-text-primary; }
  &__label { margin-top: 2px; font-size: 12px; color: $color-text-regular; }
  &__sub { margin-top: 2px; font-size: 11px; color: $color-text-secondary; }
}
</style>
