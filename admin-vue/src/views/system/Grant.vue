<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { list, save } from '@/api/mock/users'

/* 后台主动赠分：运营可向 指定用户 / 指定身份 / 指定用户特征 赠送指定数值积分。
   与前端 DataBus.grantCredits 同口径：命中用户 credits.balance 加分、追加 admin_grant 流水，
   写回 localStorage(engchain-users)；当前登录用户命中则同步 engchain-credits。 */

const ROLES = [
  { k: 'guest', label: '游客（未登录·无账户，不可赠予）' },
  { k: 'registered', label: '注册会员' },
  { k: 'realname', label: '实名个人' },
  { k: 'pro', label: '持证个人入驻' },
  { k: 'partner', label: '独立合伙人' },
  { k: 'enterprise', label: '企业认证（未入驻）' },
  { k: 'construction', label: '企业入驻·建筑蓝V' },
  { k: 'agency', label: '企业入驻·服务商金V' },
  { k: 'agent', label: '省代' }
]

const mode = ref('user')
const targetUser = ref('')
const targetRole = ref('registered')
const tier = ref('')
const province = ref('')
const amount = ref(100)
const note = ref('')
const users = ref([])
const previewHits = ref([])
const previewed = ref(false)

/* 身份判定（与前端 statusOf 同口径） */
function statusOf(u) {
  if (u.banned) return 'banned'
  if (u.identity) {
    if (u.identity.enterprise === 'resident') return 'resident'
    if (u.identity.enterprise === 'verified') return 'enterprise'
    if (u.identity.partner) return 'partner'
    if (u.identity.personal === 'professional' || u.identity.personal === 'full') return 'pro'
    if (u.identity.personal === 'verified') return 'realname'
    return u.status === 'guest' ? 'guest' : 'registered'
  }
  if (u.entry && u.entry.type && u.entry.active && u.entry.status === 'active') return 'resident'
  if (u.auth && u.auth.enterprise && u.auth.enterprise.ok) return 'enterprise'
  if (u.auth && u.auth.partner && u.auth.partner.ok) return 'partner'
  if (u.auth && u.auth.qual && u.auth.qual.ok) return 'pro'
  if (u.auth && u.auth.realname && u.auth.realname.ok) return 'realname'
  return u.status === 'guest' ? 'guest' : 'registered'
}
function agentActive(uid) {
  try {
    const pa = JSON.parse(localStorage.getItem('engchain-province-agents') || '[]')
    if (Array.isArray(pa)) return pa.some(a => a.uid === uid && (a.status === 'active' || a.status === 'suspended'))
  } catch { /* 忽略 */ }
  return false
}
function hasEntryType(u, t) {
  const types = (u.identity && u.identity.entryTypes) || (u.entry && u.entry.type ? [u.entry.type] : []) || []
  return types.indexOf(t) >= 0
}
function match(u) {
  if (mode.value === 'user') return u.id === targetUser.value
  if (mode.value === 'role') {
    const st = statusOf(u)
    if (targetRole.value === 'agent') return agentActive(u.id)
    if (targetRole.value === 'construction') return st === 'resident' && hasEntryType(u, 'construction')
    if (targetRole.value === 'agency') return st === 'resident' && hasEntryType(u, 'agency')
    return st === targetRole.value
  }
  /* feature */
  if (tier.value) {
    const mt = (u.member && u.member.tier) || 'none'
    if (mt !== tier.value) return false
  }
  if (province.value.trim()) {
    const prov = (u.identity && u.identity.region && u.identity.region.province) || (u.region && u.region.province) || ''
    if (prov.indexOf(province.value.trim()) < 0) return false
  }
  return true
}
function currentAccount() {
  try { return (JSON.parse(localStorage.getItem('engchain-state') || '{}').account) || '' } catch { return '' }
}
function doPreview() {
  users.value = list()
  previewHits.value = users.value.filter(match)
  previewed.value = true
}
function doGrant() {
  const n = Number(amount.value)
  if (!Number.isInteger(n) || n <= 0) { ElMessage.warning('赠送积分数值须为 >0 整数'); return }
  const all = list()
  const hits = all.filter(match)
  if (!hits.length) { ElMessage.warning('未命中任何用户，请调整目标条件'); return }
  const now = Date.now()
  hits.forEach(u => {
    u.credits = u.credits || { balance: 0, logs: [] }
    if (!Array.isArray(u.credits.logs)) u.credits.logs = []
    u.credits.balance = (u.credits.balance || 0) + n
    u.credits.logs.unshift({ type: 'admin_grant', credits: n, reason: note.value || '后台赠分', ts: now, status: 'success', operator: '后台管理', mode: mode.value })
  })
  save()
  /* 当前登录用户命中：同步本地 engchain-credits */
  const acct = currentAccount()
  const cur = hits.find(u => u.account === acct)
  if (cur) {
    try {
      const cs = JSON.parse(localStorage.getItem('engchain-credits') || '{"balance":0,"logs":[]}')
      cs.balance = (cs.balance || 0) + n
      cs.logs = cs.logs || []
      cs.logs.unshift({ type: 'admin_grant', credits: n, reason: note.value || '后台赠分', ts: now, status: 'success' })
      localStorage.setItem('engchain-credits', JSON.stringify(cs))
    } catch { /* 忽略 */ }
  }
  ElMessage.success(`已向 ${hits.length} 人发放 +${n} 积分`)
  previewHits.value = hits
  previewed.value = true
}
onMounted(() => { users.value = list() })
</script>

<template>
  <div class="grant-page">
    <div class="page-header">
      <h2>后台主动赠分</h2>
      <p class="page-desc">向指定用户 / 指定身份 / 指定用户特征赠送指定数值积分，入账至对应账户余额并写流水；预览仅核算不落库</p>
    </div>

    <el-card shadow="never" class="form-card">
      <el-form label-position="top">
        <el-form-item label="目标方式">
          <el-radio-group v-model="mode">
            <el-radio value="user">指定用户（单个精确）</el-radio>
            <el-radio value="role">指定身份（批量）</el-radio>
            <el-radio value="feature">指定用户特征（会员档位 / 归属省）</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item v-if="mode === 'user'" label="选择用户">
          <el-select v-model="targetUser" style="width: 100%">
            <el-option v-for="u in users" :key="u.id" :value="u.id" :label="`${u.id} · ${u.name || '未命名'}（${u.account || '无账号'}）`" />
          </el-select>
        </el-form-item>

        <el-form-item v-else-if="mode === 'role'" label="选择身份">
          <el-select v-model="targetRole" style="width: 100%">
            <el-option v-for="r in ROLES" :key="r.k" :value="r.k" :label="r.label" />
          </el-select>
        </el-form-item>

        <template v-else>
          <el-form-item label="会员档位">
            <el-select v-model="tier" style="width: 100%">
              <el-option value="" label="不限" />
              <el-option value="vip" label="VIP" />
              <el-option value="svip" label="SVIP" />
            </el-select>
          </el-form-item>
          <el-form-item label="归属省（模糊匹配，可空）">
            <el-input v-model="province" placeholder="如：四川" />
          </el-form-item>
        </template>

        <el-form-item label="赠送积分数值">
          <el-input-number v-model="amount" :min="1" :step="1" :precision="0" :controls="false" style="width: 160px" />
          <span class="unit">分</span>
        </el-form-item>

        <el-form-item label="赠分备注（可选）">
          <el-input v-model="note" placeholder="如：活动奖励 / 补偿发放" />
        </el-form-item>
      </el-form>

      <div class="actions">
        <el-button @click="doPreview">预览命中</el-button>
        <el-button type="primary" @click="doGrant">执行赠分</el-button>
      </div>
    </el-card>

    <el-card v-if="previewed" shadow="never" class="result-card">
      <div class="result-title">命中 {{ previewHits.length }} 人</div>
      <div class="result-list">
        <div v-for="u in previewHits" :key="u.id" class="result-row">
          {{ u.id }} · {{ u.name || '未命名' }}（{{ u.account || '无账号' }}）· 当前余额 {{ (u.credits && u.credits.balance) || 0 }}
        </div>
        <div v-if="!previewHits.length" class="empty">未命中任何用户，请调整目标条件。</div>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.grant-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.form-card :deep(.el-form-item) { margin-bottom: $spacing-md; }
.unit { margin-left: $spacing-sm; color: $color-text-secondary; }
.actions { display: flex; gap: $spacing-sm; margin-top: $spacing-sm; }
.result-card { margin-top: $spacing-md; }
.result-title { font-weight: 600; margin-bottom: $spacing-sm; }
.result-row { font-size: 13px; padding: 4px 0; color: $color-text-primary; }
.empty { font-size: 13px; color: $color-text-secondary; }
</style>
