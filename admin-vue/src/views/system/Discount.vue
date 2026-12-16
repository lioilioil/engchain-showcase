<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

/* 解锁积分折扣系数 · 后台可调（mock，localStorage 持久化，键与前端 engchain-credit-discount 对齐）
   六档：会员 vip 0.7 / svip 0.5；入驻建筑 construction 0.8 / 服务商 agency 0.8；独立合伙人 partner 0.8；省代 agent 0.6。
   结果价 = 基数 × 系数；基数 = 划线价 original（空回退原价 price）；0 < 系数 ≤ 1，1 = 不打折。
   优先级：会员 Active ＞ 省代 ＞ 独立合伙人 ＞ 入驻取最小；按身份替换执行，不相乘。 */
const LS_KEY = 'engchain-credit-discount'

const DEFAULTS = {
  vip: 0.7,
  svip: 0.5,
  construction: 0.8,
  agency: 0.8,
  partner: 0.8,
  agent: 0.6
}

const rows = [
  { key: 'vip', label: 'VIP 会员', hint: '会员档解锁折扣系数（种子 0.7）' },
  { key: 'svip', label: 'SVIP 会员', hint: '会员档解锁折扣系数（种子 0.5），应 ≤ VIP' },
  { key: 'construction', label: '企业入驻 · 建筑蓝V', hint: '入驻折扣系数（种子 0.8）' },
  { key: 'agency', label: '企业入驻 · 服务商金V', hint: '入驻折扣系数（种子 0.8）' },
  { key: 'partner', label: '独立合伙人', hint: '推广激励折扣系数（种子 0.8）' },
  { key: 'agent', label: '省代（省级总代）', hint: '分销省代折扣系数（种子 0.6）' }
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
    if (isNaN(n) || n <= 0 || n > 1) {
      ElMessage.warning(`系数须在 (0, 1] 区间：${r.label}`)
      return
    }
    val[r.key] = Math.round(n * 100) / 100
  }
  if (!(val.svip <= val.vip)) {
    ElMessage.warning('SVIP 系数应 ≤ VIP（会员越高折扣越低）')
    return
  }
  localStorage.setItem(LS_KEY, JSON.stringify({ values: val }))
  ElMessage.success('折扣系数已保存')
}

function reset() {
  form.value = { ...DEFAULTS }
  ElMessage.info('已恢复种子值，点击保存生效')
}

onMounted(load)
</script>

<template>
  <div class="discount-page">
    <div class="page-header">
      <h2>解锁积分折扣系数</h2>
      <p class="page-desc">各身份档解锁积分享受的折扣系数，后台可调；未配置时回落种子值</p>
    </div>

    <el-card class="intro-card" shadow="never">
      <div class="intro-line">
        结果价 = 基数 × 系数；基数 = 划线价 original（空回退原价 price）；0 &lt; 系数 ≤ 1，1 = 不打折。
        会员 VIP/SVIP 档位 Active 覆盖入驻/合伙人折扣，按身份替换、不相乘。下列为开发默认种子，非商业报价。
      </div>
    </el-card>

    <el-card shadow="never" class="form-card">
      <el-form label-position="top">
        <el-form-item v-for="r in rows" :key="r.key" :label="r.label">
          <div class="row-line">
            <span class="row-hint">{{ r.hint }}</span>
            <el-input-number
              v-model="form[r.key]"
              :min="0.1"
              :max="1"
              :step="0.05"
              :precision="2"
              :controls="false"
              style="width: 140px"
            />
            <span class="row-x">×</span>
          </div>
        </el-form-item>
      </el-form>

      <div class="actions">
        <el-button type="primary" @click="save">保存折扣系数</el-button>
        <el-button @click="reset">恢复种子值</el-button>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.discount-page { display: flex; flex-direction: column; gap: $spacing-lg; }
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
