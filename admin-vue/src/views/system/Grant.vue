<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { list, save } from '@/api/mock/users'

/* 后台主动赠予：运营可向 指定用户 / 指定身份 / 指定用户特征 赠送指定数值积分或现金。
   与前端 DataBus.grantCredits / grantCash 同口径：命中用户对应余额增额、追加赠予流水，
   写回 localStorage(engchain-users)；当前登录用户命中则同步 engchain-credits / engchain-balance。
   赠予单入账起 30 天内可撤回；允许余额扣成负数（后续入账优先抵扣）；撤回备注必填。 */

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

const REVOKE_MS = 30 * 24 * 3600 * 1000

const kind = ref('credits')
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

function genId(prefix) { return prefix + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase() }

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

/* 汇总全部用户的后台赠予原始单（赠分 admin_grant / 赠现金 admin_grant_cash），按时间倒序 */
const records = computed(() => {
  const recs = []
  list().forEach(u => {
    ;(u.credits && u.credits.logs || []).forEach(l => {
      if (l.type === 'admin_grant') recs.push({ uid: u.id, name: u.name || '', account: u.account || '', kind: 'credits', logId: l.id, amount: l.credits, reason: l.reason, ts: l.ts, status: l.status, revokeNote: l.revokeNote })
    })
    ;(u.balance && u.balance.logs || []).forEach(l => {
      if (l.type === 'admin_grant_cash') recs.push({ uid: u.id, name: u.name || '', account: u.account || '', kind: 'cash', logId: l.id, amount: l.amount, reason: l.reason, ts: l.ts, status: l.status, revokeNote: l.revokeNote })
    })
  })
  recs.sort((a, b) => (b.ts || 0) - (a.ts || 0))
  return recs
})
function canRevoke(r) {
  return r.status !== 'recalled' && Date.now() - (r.ts || 0) <= REVOKE_MS
}

function doPreview() {
  users.value = list()
  previewHits.value = users.value.filter(match)
  previewed.value = true
}

function doGrant() {
  const n = Number(amount.value)
  if (kind.value === 'cash') {
    if (!(n > 0) || Math.round(n * 100) / 100 !== n) { ElMessage.warning('现金金额须为 >0、最多两位小数'); return }
  } else {
    if (!Number.isInteger(n) || n <= 0) { ElMessage.warning('赠送积分数值须为 >0 整数'); return }
  }
  const all = list()
  const hits = all.filter(match)
  if (!hits.length) { ElMessage.warning('未命中任何用户，请调整目标条件'); return }
  const now = Date.now()
  hits.forEach(u => {
    if (kind.value === 'cash') {
      u.balance = u.balance || { balance: 0, frozen: 0, totalIn: 0 }
      if (!Array.isArray(u.balance.logs)) u.balance.logs = []
      u.balance.balance = Math.round(((u.balance.balance || 0) + n) * 100) / 100
      u.balance.logs.unshift({ id: genId('CG'), type: 'admin_grant_cash', amount: n, reason: note.value || '后台提交现金', ts: now, status: 'success', operator: '后台管理', mode: mode.value })
    } else {
      u.credits = u.credits || { balance: 0, logs: [] }
      if (!Array.isArray(u.credits.logs)) u.credits.logs = []
      u.credits.balance = (u.credits.balance || 0) + n
      u.credits.logs.unshift({ id: genId('AG'), type: 'admin_grant', credits: n, reason: note.value || '后台赠分', ts: now, status: 'success', operator: '后台管理', mode: mode.value })
    }
  })
  save()
  /* 当前登录用户命中：同步本地快照 */
  const acct = currentAccount()
  const cur = hits.find(u => u.account === acct)
  if (cur) {
    try {
      if (kind.value === 'cash') {
        const bs = JSON.parse(localStorage.getItem('engchain-balance') || '{"balance":0,"frozen":0,"totalIn":0}')
        bs.balance = Math.round(((bs.balance || 0) + n) * 100) / 100
        bs.logs = bs.logs || []
        bs.logs.unshift({ id: genId('CG'), type: 'admin_grant_cash', amount: n, reason: note.value || '后台提交现金', ts: now, status: 'success' })
        localStorage.setItem('engchain-balance', JSON.stringify(bs))
      } else {
        const cs = JSON.parse(localStorage.getItem('engchain-credits') || '{"balance":0,"logs":[]}')
        cs.balance = (cs.balance || 0) + n
        cs.logs = cs.logs || []
        cs.logs.unshift({ id: genId('AG'), type: 'admin_grant', credits: n, reason: note.value || '后台赠分', ts: now, status: 'success' })
        localStorage.setItem('engchain-credits', JSON.stringify(cs))
      }
    } catch { /* 忽略 */ }
  }
  ElMessage.success(kind.value === 'cash' ? `已向 ${hits.length} 人提交 +${n} 元` : `已向 ${hits.length} 人发放 +${n} 积分`)
  previewHits.value = hits
  previewed.value = true
}

async function doRevoke(r) {
  let nv = ''
  try {
    const res = await ElMessageBox.prompt(
      `将撤回该笔${r.kind === 'cash' ? '现金' : '积分'}赠予并冲减对应余额（允许余额为负，后续入账优先抵扣）。请填写撤回备注（必填）。`,
      '撤回后台赠予',
      {
        inputPlaceholder: '如：误发撤回 / 补偿纠正',
        confirmButtonText: '确认撤回',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: v => (v && v.trim()) ? true : '撤回备注必填'
      }
    )
    nv = (res.value || '').trim()
  } catch { return }
  const all = list()
  const u = all.find(x => x.id === r.uid)
  if (!u) { ElMessage.warning('未找到目标用户'); return }
  const bucket = r.kind === 'credits' ? (u.credits = u.credits || { balance: 0, logs: [] }) : (u.balance = u.balance || { balance: 0, logs: [] })
  const rec = bucket.logs.find(l => l.id === r.logId)
  if (!rec) { ElMessage.warning('未找到对应赠予单'); return }
  if (rec.status === 'recalled') { ElMessage.warning('该赠予单已撤回'); return }
  const amt = Number(rec.amount != null ? rec.amount : rec.credits) || 0
  bucket.balance = Math.round(((bucket.balance || 0) - amt) * 100) / 100
  rec.status = 'recalled'
  rec.recalledAt = Date.now()
  rec.recalledBy = '后台管理'
  rec.revokeNote = nv
  const rvEntry = r.kind === 'credits'
    ? { id: genId('RV'), type: 'admin_revoke', kind: 'credits', credits: -amt, reason: nv, refLogId: r.logId, ts: Date.now(), status: 'success' }
    : { id: genId('RV'), type: 'admin_revoke', kind: 'cash', amount: -amt, reason: nv, refLogId: r.logId, ts: Date.now(), status: 'success' }
  bucket.logs.unshift(rvEntry)
  save()
  /* 当前登录用户命中：同步本地快照 */
  const acct = currentAccount()
  if (u.account === acct) {
    try {
      if (r.kind === 'credits') {
        const cs = JSON.parse(localStorage.getItem('engchain-credits') || '{"balance":0,"logs":[]}')
        cs.balance = Math.round(((cs.balance || 0) - amt) * 100) / 100
        cs.logs = cs.logs || []
        cs.logs.unshift({ type: 'admin_revoke', kind: 'credits', credits: -amt, reason: nv, refLogId: r.logId, ts: Date.now(), status: 'success' })
        localStorage.setItem('engchain-credits', JSON.stringify(cs))
      } else {
        const bs = JSON.parse(localStorage.getItem('engchain-balance') || '{"balance":0,"frozen":0,"totalIn":0}')
        bs.balance = Math.round(((bs.balance || 0) - amt) * 100) / 100
        bs.logs = bs.logs || []
        bs.logs.unshift({ id: genId('RV'), type: 'admin_revoke', kind: 'cash', amount: -amt, reason: nv, refLogId: r.logId, ts: Date.now(), status: 'success' })
        localStorage.setItem('engchain-balance', JSON.stringify(bs))
      }
    } catch { /* 忽略 */ }
  }
  ElMessage.success('已撤回')
}

onMounted(() => { users.value = list() })
</script>

<template>
  <div class="grant-page">
    <div class="page-header">
      <h2>后台主动赠予</h2>
      <p class="page-desc">向指定用户 / 指定身份 / 指定用户特征赠送指定数值积分或现金，入账至对应账户余额并写流水；预览仅核算不落库。赠予单入账起 30 天内可撤回。</p>
    </div>

    <el-card shadow="never" class="form-card">
      <el-form label-position="top">
        <el-form-item label="赠予形态">
          <el-radio-group v-model="kind">
            <el-radio value="credits">赠送积分</el-radio>
            <el-radio value="cash">提交现金</el-radio>
          </el-radio-group>
        </el-form-item>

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

        <el-form-item :label="kind === 'cash' ? '提交现金额度（元 · 两位小数）' : '赠送积分数值（整数）'">
          <el-input-number
            v-model="amount"
            :min="0.01"
            :step="kind === 'cash' ? 0.01 : 1"
            :precision="kind === 'cash' ? 2 : 0"
            :controls="false"
            style="width: 160px"
          />
          <span class="unit">{{ kind === 'cash' ? '元' : '分' }}</span>
        </el-form-item>

        <el-form-item label="赠予备注（可选）">
          <el-input v-model="note" placeholder="如：活动奖励 / 补偿发放" />
        </el-form-item>
      </el-form>

      <div class="actions">
        <el-button @click="doPreview">预览命中</el-button>
        <el-button type="primary" @click="doGrant">{{ kind === 'cash' ? '提交现金' : '执行赠分' }}</el-button>
      </div>
    </el-card>

    <el-card v-if="previewed" shadow="never" class="result-card">
      <div class="result-title">命中 {{ previewHits.length }} 人</div>
      <div class="result-list">
        <div v-for="u in previewHits" :key="u.id" class="result-row">
          {{ u.id }} · {{ u.name || '未命名' }}（{{ u.account || '无账号' }}）· 当前余额 {{ kind === 'cash' ? '¥' + ((u.balance && u.balance.balance) || 0).toFixed(2) : ((u.credits && u.credits.balance) || 0) }}
        </div>
        <div v-if="!previewHits.length" class="empty">未命中任何用户，请调整目标条件。</div>
      </div>
    </el-card>

    <el-card shadow="never" class="result-card">
      <div class="result-title">后台赠予记录 <span class="meta">30 天内可撤回</span></div>
      <div v-if="!records.length" class="empty">暂无后台赠予记录。</div>
      <div v-for="r in records" :key="r.logId + r.kind" class="record-row">
        <div class="record-main">
          <div class="record-title">{{ r.uid }} · {{ r.name || '未命名' }}（{{ r.account || '无账号' }}）</div>
          <div class="record-sub">
            {{ r.kind === 'cash' ? '现金' : '积分' }} · {{ r.kind === 'cash' ? '¥' + Number(r.amount).toFixed(2) : r.amount + ' 分' }}
            · {{ r.reason || '无备注' }} · {{ r.ts ? new Date(r.ts).toLocaleString() : '' }}
          </div>
        </div>
        <div class="record-action">
          <el-tag v-if="r.status === 'recalled'" type="info" size="small">已撤回{{ r.revokeNote ? ' · ' + r.revokeNote : '' }}</el-tag>
          <el-tag v-else-if="!canRevoke(r)" type="info" size="small">已超可撤回期</el-tag>
          <el-button v-else size="small" type="danger" plain @click="doRevoke(r)">撤回</el-button>
        </div>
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
.result-title .meta { font-weight: 400; font-size: 12px; color: $color-text-secondary; }
.result-row { font-size: 13px; padding: 4px 0; color: $color-text-primary; }
.empty { font-size: 13px; color: $color-text-secondary; }
.record-row { display: flex; align-items: center; justify-content: space-between; gap: $spacing-md; padding: 10px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
.record-row:last-child { border-bottom: none; }
.record-title { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.record-sub { font-size: 12px; color: $color-text-secondary; margin-top: 2px; }
</style>
