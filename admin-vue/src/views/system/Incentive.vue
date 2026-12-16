<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

/* 信息发布激励 · 浏览量阶梯（mock，localStorage 持久化，键与前端 engchain-publish-incentive-config 对齐）
   用户发布简要类/详细类信息，累计曝光达到门槛后一次性赠予指定积分/现金；
   每档仅发一次、跨档独立；积分入积分账户不可提现，现金入余额可按提现规则提现。未配置回落种子。 */
const LS_KEY = 'engchain-publish-incentive-config'

const DEFAULT_TIERS = [
  { minViews: 100, credits: 50, cash: 0, enabled: true },
  { minViews: 500, credits: 0, cash: 5, enabled: true },
  { minViews: 2000, credits: 200, cash: 10, enabled: true }
]

const form = ref({
  enabled: true,
  briefEnabled: true,
  detailEnabled: true,
  tiers: DEFAULT_TIERS.map(t => ({ ...t }))
})

function load() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return
    const s = JSON.parse(raw) || {}
    form.value.enabled = s.enabled !== false
    form.value.briefEnabled = s.briefEnabled !== false
    form.value.detailEnabled = s.detailEnabled !== false
    const tiers = Array.isArray(s.tiers) && s.tiers.length ? s.tiers : DEFAULT_TIERS
    form.value.tiers = tiers.map(t => ({
      minViews: Math.max(0, Number(t.minViews) || 0),
      credits: Math.max(0, Number(t.credits) || 0),
      cash: Math.max(0, Number(t.cash) || 0),
      enabled: t.enabled !== false
    }))
  } catch (e) { /* 忽略损坏缓存，回落种子 */ }
}

function addTier() {
  form.value.tiers.push({ minViews: 0, credits: 0, cash: 0, enabled: true })
}

function removeTier(i) {
  form.value.tiers.splice(i, 1)
}

function save() {
  const tiers = []
  for (let i = 0; i < form.value.tiers.length; i++) {
    const t = form.value.tiers[i]
    const mv = Number(t.minViews), cr = Number(t.credits), ca = Number(t.cash)
    if (isNaN(mv) || mv < 0 || !Number.isInteger(mv)) {
      ElMessage.warning(`第${i + 1}档浏览门槛须为 ≥0 整数`)
      return
    }
    if (isNaN(cr) || cr < 0 || !Number.isInteger(cr)) {
      ElMessage.warning(`第${i + 1}档积分须为 ≥0 整数`)
      return
    }
    if (isNaN(ca) || ca < 0) {
      ElMessage.warning(`第${i + 1}档现金须为 ≥0 金额`)
      return
    }
    tiers.push({ minViews: mv, credits: cr, cash: Math.round(ca * 100) / 100, enabled: t.enabled !== false })
  }
  localStorage.setItem(LS_KEY, JSON.stringify({
    enabled: form.value.enabled,
    briefEnabled: form.value.briefEnabled,
    detailEnabled: form.value.detailEnabled,
    tiers
  }))
  ElMessage.success('发布激励配置已保存')
}

function reset() {
  form.value = {
    enabled: true,
    briefEnabled: true,
    detailEnabled: true,
    tiers: DEFAULT_TIERS.map(t => ({ ...t }))
  }
  ElMessage.info('已恢复种子值，点击保存生效')
}

onMounted(load)
</script>

<template>
  <div class="incentive-page">
    <div class="page-header">
      <div class="title-row">
        <h2>信息发布激励 · 浏览量阶梯</h2>
        <span class="tag tag-opt">后台可选积分或现金</span>
        <span class="tag tag-param">后台自定义参数</span>
      </div>
      <p class="page-desc">发布简要类/详细类信息，累计曝光达标后一次性赠予奖励；每档仅发一次、跨档独立</p>
    </div>

    <el-card class="intro-card" shadow="never">
      <div class="intro-line">
        符合简要类/详细类发布的发布者默认参与、无需报名；发放形态后台可选（每档可分别配置积分额 / 现金额），阶梯曝光门槛与奖励数值为后台自定义参数。激励面向发布者本人：条目累计曝光达到门槛即结算，积分入积分账户（不可提现/转让），现金入余额（可按提现规则提现）。
        下列为开发默认种子，非商业报价。
      </div>
    </el-card>

    <el-card shadow="never" class="form-card">
      <div class="switch-row">
        <span class="switch-label">总开关</span>
        <el-switch v-model="form.enabled" />
        <span class="switch-label">简要类参与</span>
        <el-switch v-model="form.briefEnabled" />
        <span class="switch-label">详细类参与</span>
        <el-switch v-model="form.detailEnabled" />
      </div>

      <div class="tier-head">阶梯（浏览门槛 / 积分 / 现金）</div>
      <div class="tier-list">
        <div class="tier-row" v-for="(t, i) in form.tiers" :key="i">
          <span class="tier-no">第{{ i + 1 }}档</span>
          <label class="tier-field">
            <span>曝光门槛</span>
            <el-input-number v-model="t.minViews" :min="0" :step="1" :precision="0" :controls="false" style="width:110px" />
          </label>
          <label class="tier-field">
            <span>积分</span>
            <el-input-number v-model="t.credits" :min="0" :step="1" :precision="0" :controls="false" style="width:110px" />
          </label>
          <label class="tier-field">
            <span>现金 ¥</span>
            <el-input-number v-model="t.cash" :min="0" :step="0.5" :precision="2" :controls="false" style="width:110px" />
          </label>
          <label class="tier-field">
            <span>启用</span>
            <el-switch v-model="t.enabled" />
          </label>
          <el-button size="small" type="danger" plain @click="removeTier(i)">删除</el-button>
        </div>
      </div>
      <el-button size="small" @click="addTier">添加一档</el-button>

      <div class="actions">
        <el-button type="primary" @click="save">保存激励配置</el-button>
        <el-button @click="reset">恢复种子值</el-button>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.incentive-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tag { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px; border: 1px solid; line-height: 1.5; white-space: nowrap; }
.tag-opt { background: #e6eef5; color: #2c5d82; border-color: #c9dcea; }
.tag-param { background: #e7eff0; color: #2f6672; border-color: #c8dde0; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.intro-card { margin-bottom: $spacing-md; }
.intro-line { font-size: 12.5px; color: $color-text-secondary; line-height: 1.7; }
.form-card :deep(.el-form-item) { margin-bottom: $spacing-md; }
.switch-row { display: flex; align-items: center; gap: $spacing-md; flex-wrap: wrap; margin-bottom: $spacing-lg; }
.switch-label { font-size: 13px; color: $color-text-primary; }
.tier-head { font-size: 13px; font-weight: 600; margin-bottom: $spacing-sm; }
.tier-list { display: flex; flex-direction: column; gap: $spacing-sm; margin-bottom: $spacing-md; }
.tier-row { display: flex; align-items: center; gap: $spacing-md; flex-wrap: wrap; padding: $spacing-sm 0; border-bottom: 1px dashed $color-border; }
.tier-no { width: 56px; font-size: 12.5px; color: $color-text-secondary; }
.tier-field { display: flex; align-items: center; gap: $spacing-xs; font-size: 12.5px; color: $color-text-secondary; }
.actions { display: flex; gap: $spacing-sm; margin-top: $spacing-md; }
</style>
