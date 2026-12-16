<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

/* 四项自身行为积分赠予金额 · 后台可调（mock，localStorage 持久化，键与前端 engchain-reward-config 对齐）
   register 注册礼 50 / realname 实名礼 100 / entryConstruction 建筑蓝V入驻礼 500 / entryAgency 服务商金V入驻礼 500。
   一次性固定积分，仅对应身份完成动作后发放，不可提现/转让；未配置回落 data.js 种子。 */
const LS_KEY = 'engchain-reward-config'

const DEFAULTS = {
  register: 50,
  realname: 100,
  entryConstruction: 500,
  entryAgency: 500
}

const rows = [
  { key: 'register', label: '注册礼', hint: '注册会员完成注册一次性赠送（种子 50）' },
  { key: 'realname', label: '实名礼', hint: '实名个人认证通过一次性赠送（种子 100）' },
  { key: 'entryConstruction', label: '企业入驻 · 建筑蓝V', hint: '建筑入驻通过一次性赠送（种子 500）' },
  { key: 'entryAgency', label: '企业入驻 · 服务商金V', hint: '服务商入驻通过一次性赠送（种子 500）' }
]

const form = ref({ ...DEFAULTS })

function load() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return
    const stored = (JSON.parse(raw) || {}).values || {}
    const next = { ...DEFAULTS }
    rows.forEach(r => { if (typeof stored[r.key] === 'number') next[r.key] = stored[r.key] })
    form.value = next
  } catch (e) { /* 忽略损坏缓存，回落种子 */ }
}

function save() {
  const val = {}
  for (const r of rows) {
    const n = Number(form.value[r.key])
    if (isNaN(n) || n < 0 || !Number.isInteger(n)) {
      ElMessage.warning(`赠予金额须为 ≥0 整数：${r.label}`)
      return
    }
    val[r.key] = n
  }
  localStorage.setItem(LS_KEY, JSON.stringify({ values: val }))
  ElMessage.success('赠予金额已保存')
}

function reset() {
  form.value = { ...DEFAULTS }
  ElMessage.info('已恢复种子值，点击保存生效')
}

onMounted(load)
</script>

<template>
  <div class="reward-page">
    <div class="page-header">
      <h2>自身行为积分赠予金额</h2>
      <p class="page-desc">四项一次性固定积分，仅对应身份完成动作后发放，后台可调；未配置时回落种子值</p>
    </div>

    <el-card class="intro-card" shadow="never">
      <div class="intro-line">
        注册礼（注册会员）、实名礼（实名个人）、建筑蓝V入驻礼、服务商金V入驻礼；均为一次性、不可提现/转让。
        邀请/分享返佣属第六章积分分享，不在此配置。下列为开发默认种子，非商业报价。
      </div>
    </el-card>

    <el-card shadow="never" class="form-card">
      <el-form label-position="top">
        <el-form-item v-for="r in rows" :key="r.key" :label="r.label">
          <div class="row-line">
            <span class="row-hint">{{ r.hint }}</span>
            <el-input-number
              v-model="form[r.key]"
              :min="0"
              :step="1"
              :precision="0"
              :controls="false"
              style="width: 140px"
            />
            <span class="row-x">分</span>
          </div>
        </el-form-item>
      </el-form>

      <div class="actions">
        <el-button type="primary" @click="save">保存赠予金额</el-button>
        <el-button @click="reset">恢复种子值</el-button>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.reward-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.intro-card { margin-bottom: $spacing-md; }
.intro-line { font-size: 12.5px; color: $color-text-secondary; line-height: 1.7; }
.form-card :deep(.el-form-item) { margin-bottom: $spacing-md; }
.row-line { display: flex; align-items: center; gap: $spacing-md; width: 100%; }
.row-hint { flex: 1; font-size: 12.5px; color: $color-text-secondary; }
.row-x { color: $color-text-secondary; }
.actions { display: flex; gap: $spacing-sm; margin-top: $spacing-sm; }
</style>
