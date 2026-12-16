<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

/* 邀请奖励（被邀人动作 → 邀请方 L1/L2）· 后台可调（mock，localStorage 持久化，键与前端 engchain-referral-reward-config 对齐）
   与「自身行为积分赠予」(engchain-reward-config)、「分销返佣」(engchain-rebate-config) 三条独立线。
   四场景：register 注册 / realname 实名 / entryConstruction 建筑蓝V入驻 / entryAgency 服务商金V入驻；
   三档：personal 基础档 / partner 独立档1# / agent 独立档2#；两层：L1 直推 / L2 间推。
   mode=base：被邀人该场景自礼积分 × pct（%）；fixed-credits：固定积分（即时入账不冻结）；fixed-cash：固定现金（冻结→T+1 结算→发放，可追回）。
   下列为开发默认种子，非商业报价。 */
const LS_KEY = 'engchain-referral-reward-config'

const SCENES = [
  { key: 'register', label: '注册', hint: '被邀人完成注册' },
  { key: 'realname', label: '实名', hint: '实名个人认证通过' },
  { key: 'entryConstruction', label: '建筑蓝V入驻', hint: '建筑企业入驻通过' },
  { key: 'entryAgency', label: '服务商金V入驻', hint: '服务商入驻通过' }
]
const TIERS = [
  { key: 'personal', label: '基础档' },
  { key: 'partner', label: '独立档1#' },
  { key: 'agent', label: '独立档2#' }
]
const LEVELS = [
  { key: 'l1', label: 'L1 直推' },
  { key: 'l2', label: 'L2 间推' }
]

// 与 data.js business.referralReward 种子对齐（占位演示值）
const DEFAULTS = {
  cashSettle: { freezeDays: 1, settleNote: '工作日 T+1 到账' },
  scenes: {
    register: { enabled: true, l2Enabled: true, rules: {
      personal: { l1: { mode: 'base', pct: 20 }, l2: { mode: 'base', pct: 10 } },
      partner: { l1: { mode: 'base', pct: 30 }, l2: { mode: 'base', pct: 15 } },
      agent: { l1: { mode: 'base', pct: 40 }, l2: { mode: 'base', pct: 20 } }
    } },
    realname: { enabled: true, l2Enabled: true, rules: {
      personal: { l1: { mode: 'base', pct: 15 }, l2: { mode: 'base', pct: 8 } },
      partner: { l1: { mode: 'base', pct: 25 }, l2: { mode: 'base', pct: 12 } },
      agent: { l1: { mode: 'base', pct: 35 }, l2: { mode: 'base', pct: 18 } }
    } },
    entryConstruction: { enabled: true, l2Enabled: true, rules: {
      personal: { l1: { mode: 'base', pct: 10 }, l2: { mode: 'base', pct: 5 } },
      partner: { l1: { mode: 'base', pct: 20 }, l2: { mode: 'base', pct: 10 } },
      agent: { l1: { mode: 'base', pct: 30 }, l2: { mode: 'base', pct: 15 } }
    } },
    entryAgency: { enabled: true, l2Enabled: true, rules: {
      personal: { l1: { mode: 'base', pct: 10 }, l2: { mode: 'base', pct: 5 } },
      partner: { l1: { mode: 'base', pct: 20 }, l2: { mode: 'base', pct: 10 } },
      agent: { l1: { mode: 'base', pct: 30 }, l2: { mode: 'base', pct: 15 } }
    } }
  }
}

const form = ref(deepClone(DEFAULTS))

function deepClone(o) { return JSON.parse(JSON.stringify(o)) }

// 归一化为可编辑 {mode, val}；base→pct，fixed→value
function unpack(rule) {
  const r = rule || {}
  if (r.mode === 'fixed') return { mode: r.kind === 'cash' ? 'fixed-cash' : 'fixed-credits', val: Number(r.value) || 0 }
  return { mode: 'base', val: Number(r.pct) || 0 }
}
// 从可编辑 {mode,val} 还原为存储结构
function pack(mode, val) {
  const n = Number(val) || 0
  if (mode === 'fixed-credits') return { mode: 'fixed', kind: 'credits', value: Math.round(n) }
  if (mode === 'fixed-cash') return { mode: 'fixed', kind: 'cash', value: Math.round(n * 100) / 100 }
  return { mode: 'base', pct: Math.round(n * 100) / 100 }
}

// 初始化：为每格挂 _edit 视图模型（保留原始 rule 于同对象）
function wire() {
  SCENES.forEach(s => {
    const sc = form.value.scenes[s.key]
    TIERS.forEach(t => {
      LEVELS.forEach(l => {
        const cell = sc.rules[t.key][l.key]
        cell._edit = unpack(cell)
      })
    })
  })
}

function load() {
  let stored = {}
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) stored = JSON.parse(raw) || {}
  } catch (e) { /* 损坏缓存回落种子 */ }
  // 深合并：种子为底，LS 覆盖
  const next = deepClone(DEFAULTS)
  if (stored.cashSettle) Object.assign(next.cashSettle, stored.cashSettle)
  SCENES.forEach(s => {
    const lsSc = (stored.scenes && stored.scenes[s.key]) || {}
    const sc = next.scenes[s.key]
    if (lsSc.enabled !== undefined) sc.enabled = !!lsSc.enabled
    if (lsSc.l2Enabled !== undefined) sc.l2Enabled = !!lsSc.l2Enabled
    TIERS.forEach(t => {
      LEVELS.forEach(l => {
        const lsRule = lsSc.rules && lsSc.rules[t.key] && lsSc.rules[t.key][l.key]
        if (lsRule) sc.rules[t.key][l.key] = deepClone(lsRule)
      })
    })
  })
  form.value = next
  wire()
}

function unitOf(mode) {
  if (mode === 'fixed-credits') return '分'
  if (mode === 'fixed-cash') return '元'
  return '%（自礼积分比例）'
}

function save() {
  const out = { cashSettle: { freezeDays: 0, settleNote: '' }, scenes: {} }
  const fd = Number(form.value.cashSettle.freezeDays)
  if (isNaN(fd) || fd < 0) { ElMessage.warning('现金冻结天数须为 ≥0 整数'); return }
  out.cashSettle = { freezeDays: Math.round(fd), settleNote: form.value.cashSettle.settleNote || '工作日 T+1 到账' }

  for (const s of SCENES) {
    const sc = form.value.scenes[s.key]
    const sceneOut = { enabled: !!sc.enabled, l2Enabled: !!sc.l2Enabled, rules: {} }
    for (const t of TIERS) {
      sceneOut.rules[t.key] = {}
      for (const l of LEVELS) {
        const edit = sc.rules[t.key][l.key]._edit
        const n = Number(edit.val)
        if (isNaN(n) || n < 0) { ElMessage.warning(`数值须为 ≥0：${s.label}·${t.label}·${l.label}`); return }
        sceneOut.rules[t.key][l.key] = pack(edit.mode, n)
      }
    }
    out.scenes[s.key] = sceneOut
  }
  localStorage.setItem(LS_KEY, JSON.stringify(out))
  ElMessage.success('邀请奖励配置已保存')
}

function reset() {
  form.value = deepClone(DEFAULTS)
  wire()
  ElMessage.info('已恢复种子值，点击保存生效')
}

onMounted(load)
</script>

<template>
  <div class="referral-page">
    <div class="page-header">
      <div class="title-row">
        <h2>邀请奖励 · 被邀人动作 → 邀请方</h2>
        <span class="tag tag-opt">后台可选积分或现金</span>
        <span class="tag tag-param">后台自定义参数</span>
      </div>
      <p class="page-desc">被邀人完成注册/实名/入驻后，按三档向其 L1 直推、L2 间推结算；与自身行为积分赠予、分销返佣为三条独立线</p>
    </div>

    <el-card class="intro-card" shadow="never">
      <div class="intro-line">
        发放形态后台可选：基数模式奖励 = 被邀人该场景自礼积分 × 比例；固定积分即时入账不冻结；固定现金冻结 → T+1 结算 → 发放，可追回。各档比例与固定数值为后台自定义参数。
        邀请与分享已合并为一项；L2 间推可按场景单独开关。下列为开发默认种子，非商业报价。
      </div>
    </el-card>

    <el-card shadow="never" class="settle-card">
      <div class="settle-row">
        <span class="settle-label">现金冻结天数</span>
        <el-input-number v-model="form.cashSettle.freezeDays" :min="0" :step="1" :precision="0" :controls="false" style="width: 120px" />
        <span class="settle-label">结算说明</span>
        <el-input v-model="form.cashSettle.settleNote" style="width: 220px" placeholder="工作日 T+1 到账" />
      </div>
    </el-card>

    <el-card v-for="s in SCENES" :key="s.key" shadow="never" class="scene-card">
      <template #header>
        <div class="scene-head">
          <b>{{ s.label }}</b>
          <span class="scene-hint">{{ s.hint }}</span>
          <el-switch v-model="form.scenes[s.key].enabled" active-text="启用" style="margin-left: auto" />
          <el-switch v-model="form.scenes[s.key].l2Enabled" active-text="L2 间推" />
        </div>
      </template>
      <el-table :data="TIERS" border size="small">
        <el-table-column label="档位" width="110">
          <template #default="{ row }">{{ row.label }}</template>
        </el-table-column>
        <el-table-column v-for="l in LEVELS" :key="l.key" :label="l.label">
          <template #default="{ row }">
            <div class="cell-edit">
              <el-select v-model="form.scenes[s.key].rules[row.key][l.key]._edit.mode" size="small" style="width: 120px">
                <el-option value="base" label="基数×比例" />
                <el-option value="fixed-credits" label="固定积分" />
                <el-option value="fixed-cash" label="固定现金" />
              </el-select>
              <el-input-number
                v-model="form.scenes[s.key].rules[row.key][l.key]._edit.val"
                :min="0" :controls="false" size="small" style="width: 110px"
              />
              <span class="cell-unit">{{ unitOf(form.scenes[s.key].rules[row.key][l.key]._edit.mode) }}</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <div class="actions">
      <el-button type="primary" @click="save">保存邀请奖励配置</el-button>
      <el-button @click="reset">恢复种子值</el-button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.referral-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tag { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px; border: 1px solid; line-height: 1.5; white-space: nowrap; }
.tag-opt { background: #e6eef5; color: #2c5d82; border-color: #c9dcea; }
.tag-param { background: #e7eff0; color: #2f6672; border-color: #c8dde0; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.intro-card { margin-bottom: 0; }
.intro-line { font-size: 12.5px; color: $color-text-secondary; line-height: 1.7; }
.settle-card .settle-row { display: flex; align-items: center; gap: $spacing-md; flex-wrap: wrap; }
.settle-label { font-size: 13px; color: $color-text-secondary; }
.scene-card { margin-bottom: $spacing-md; }
.scene-head { display: flex; align-items: center; gap: $spacing-sm; }
.scene-hint { font-size: 12px; color: $color-text-secondary; }
.cell-edit { display: flex; align-items: center; gap: $spacing-sm; }
.cell-unit { font-size: 12px; color: $color-text-secondary; white-space: nowrap; }
.actions { display: flex; gap: $spacing-sm; }
</style>
