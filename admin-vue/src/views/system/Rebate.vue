<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

/* 分销返佣 · 三档费率 + 五来源开关（mock，localStorage 持久化，键与前端 engchain-rebate-config 对齐）
   personal 注册基础档 L1 12% / L2 8%；partner 独立合伙人档 L1 30% / L2 5%；
   agent 省代档 同省 L1 50% / 省外 L1 12% / L2 8%。
   仅人民币实付计入返佣基数，充值不计、积分支付不计现金返佣；邀请注册仅发固定积分不发现金。
   层级固定两级：L1 直推 / L2 间推。未配置回落 data.js distribution 种子。 */
const LS_KEY = 'engchain-rebate-config'

const DEFAULTS = {
  tiers: {
    personal: { t1: 12, t2: 8 },
    partner: { t1: 30, t2: 5 },
    agent: { t1: 50, t2: 8, remoteT1: 12 }
  },
  sources: {
    order: { enabled: false, label: '订单成交' },
    entry: { enabled: true, label: '企业入驻付费' },
    unlock: { enabled: true, label: '站内解锁消费' },
    membership: { enabled: true, label: 'VIP/SVIP 订阅' },
    tool: { enabled: true, label: '单项运营工具' }
  }
}

const tierGroups = [
  { key: 'personal', name: '注册基础档', note: '全部已注册用户（企业认证/建筑/服务商入驻叠加并入此档）', fields: [
    { key: 't1', label: '一级 L1' }, { key: 't2', label: '二级 L2' } ] },
  { key: 'partner', name: '独立合伙人档', note: '实名前置 · 全国无区域限制', fields: [
    { key: 't1', label: '一级 L1' }, { key: 't2', label: '二级 L2' } ] },
  { key: 'agent', name: '省代档', note: '按授权省内外差异化，无省视为省外', fields: [
    { key: 't1', label: '同省一级' }, { key: 'remoteT1', label: '省外一级' }, { key: 't2', label: '二级 L2' } ] }
]

const sourceRows = [
  { key: 'order', label: '订单成交', hint: '原型无结算闭环，默认关，待订单模块接入' },
  { key: 'entry', label: '企业入驻付费', hint: '完成企业入驻·建筑/服务商并支付入驻费' },
  { key: 'unlock', label: '站内解锁消费', hint: '仅人民币实付，积分单不计现金返佣' },
  { key: 'membership', label: 'VIP/SVIP 订阅', hint: '含续费，按实付订阅价计佣' },
  { key: 'tool', label: '单项运营工具', hint: '信息置顶 / 定向推送 / 发布条数加成' }
]

const clone = (o) => JSON.parse(JSON.stringify(o))
const form = ref({ tiers: clone(DEFAULTS.tiers), sources: clone(DEFAULTS.sources) })

function load () {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return
    const s = JSON.parse(raw) || {}
    form.value.tiers = Object.assign(clone(DEFAULTS.tiers), s.tiers || {})
    form.value.sources = Object.assign(clone(DEFAULTS.sources), s.sources || {})
  } catch (e) { /* 忽略损坏缓存，回落种子 */ }
}

function save () {
  for (const g of tierGroups) {
    for (const f of g.fields) {
      const n = Number(form.value.tiers[g.key][f.key])
      if (isNaN(n) || n < 0 || n > 100) {
        ElMessage.warning(`费率须为 0-100：${g.name} · ${f.label}`)
        return
      }
    }
  }
  const out = { tiers: clone(form.value.tiers), sources: {} }
  sourceRows.forEach(r => {
    out.sources[r.key] = { enabled: !!form.value.sources[r.key].enabled, label: DEFAULTS.sources[r.key].label }
  })
  localStorage.setItem(LS_KEY, JSON.stringify(out))
  ElMessage.success('返佣配置已保存')
}

function reset () {
  form.value.tiers = clone(DEFAULTS.tiers)
  form.value.sources = clone(DEFAULTS.sources)
  ElMessage.info('已恢复种子值，点击保存生效')
}

onMounted(load)
</script>

<template>
  <div class="rebate-page">
    <div class="page-header">
      <h2>分销返佣 · 三档费率与来源开关</h2>
      <p class="page-desc">仅人民币实付计入返佣基数，充值不计、积分支付不计现金返佣；邀请注册仅发固定积分不发现金。层级固定两级 L1 直推 / L2 间推</p>
    </div>

    <el-card class="intro-card" shadow="never">
      <div class="intro-line">
        三档费率共用一套派发引擎：注册基础档、独立合伙人档、省代档（同省/省外差异化）。
        五类消费来源可单独开关计佣。下列为开发默认种子，非商业报价。
      </div>
    </el-card>

    <el-card shadow="never" class="form-card">
      <div class="group-title">三档费率（%）</div>
      <el-form label-position="top">
        <el-form-item v-for="g in tierGroups" :key="g.key" :label="g.name">
          <div class="tier-note">{{ g.note }}</div>
          <div class="field-row">
            <span v-for="f in g.fields" :key="f.key" class="field-item">
              <span class="field-label">{{ f.label }}</span>
              <el-input-number
                v-model="form.tiers[g.key][f.key]"
                :min="0" :max="100" :step="1" :precision="0" :controls="false"
                style="width: 96px"
              />
              <span class="field-x">%</span>
            </span>
          </div>
        </el-form-item>
      </el-form>

      <div class="group-title" style="margin-top: 20px;">计佣来源开关</div>
      <div class="src-list">
        <div v-for="r in sourceRows" :key="r.key" class="src-row">
          <el-checkbox v-model="form.sources[r.key].enabled" :label="r.label" />
          <span class="src-hint">{{ r.hint }}</span>
        </div>
      </div>

      <div class="actions">
        <el-button type="primary" @click="save">保存返佣配置</el-button>
        <el-button @click="reset">恢复种子值</el-button>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.rebate-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.intro-card { margin-bottom: $spacing-md; }
.intro-line { font-size: 12.5px; color: $color-text-secondary; line-height: 1.7; }
.form-card :deep(.el-form-item) { margin-bottom: $spacing-md; }
.group-title { font-size: 14px; font-weight: 600; margin-bottom: $spacing-sm; }
.tier-note { font-size: 12px; color: $color-text-secondary; margin-bottom: 6px; }
.field-row { display: flex; gap: $spacing-lg; flex-wrap: wrap; }
.field-item { display: inline-flex; align-items: center; gap: 6px; }
.field-label { font-size: 12.5px; color: $color-text-secondary; }
.field-x { color: $color-text-secondary; }
.src-list { display: flex; flex-direction: column; gap: $spacing-sm; }
.src-row { display: flex; align-items: center; gap: $spacing-md; }
.src-hint { font-size: 12px; color: $color-text-secondary; }
.actions { display: flex; gap: $spacing-sm; margin-top: $spacing-md; }
</style>
