<script setup>
import { ref, onMounted } from 'vue'

/* 分账台账（只读）：账户归属查看
   - 普通用户：个人积分 + 个人余额（通用提现，现状）
   - 独立合伙人：积分进个人；现金进结算池，纯线下、不进余额、无在线提现
   - 省代：无个人账户；团队积分 + 团队余额，L1+L2 整网归集，线下标记 + 可在线提现
   本“团队”仅指省代团队，与企业组织团队无关。
   数据读取前端 localStorage 键（与 stores.js PartnerSettleStore / TeamAccountStore 对齐）。 */
const settle = ref({ totalPayable: 0, pending: 0, settled: 0, logs: [] })
const team = ref({ teamCredits: 0, totalCredits: 0, teamBalance: 0, totalRebate: 0, settled: 0, members: [], logs: [] })

function readLS(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {} } catch (e) { return {} }
}
function money(n) {
  const v = Number(n) || 0
  return '¥' + v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
const KIND = { rebate: '消费返佣', referral: '邀请现金', reward: '发布激励' }
const LOG_STATUS = { pending: '待结算', settled: '已结算', available: '可用', withdrawn: '已提现' }

onMounted(() => {
  settle.value = Object.assign({ totalPayable: 0, pending: 0, settled: 0, logs: [] }, readLS('engchain-partner-settle'))
  team.value = Object.assign({ teamCredits: 0, totalCredits: 0, teamBalance: 0, totalRebate: 0, settled: 0, members: [], logs: [] }, readLS('engchain-team-account'))
})
</script>

<template>
  <div class="ledger-page">
    <div class="page-header">
      <h2>分账台账 · 账户归属</h2>
      <p class="page-desc">普通用户进个人积分/余额；独立合伙人现金进结算池纯线下；省代团队积分/余额整网归集。本“团队”仅指省代团队，与企业组织团队无关。</p>
    </div>

    <!-- 独立合伙人结算池 -->
    <section class="panel">
      <div class="panel__head">
        <b>独立合伙人现金结算池</b>
        <span class="tag tag--muted">纯线下 · 不进余额 · 无在线提现</span>
      </div>
      <div class="stat-row">
        <div class="stat"><span class="stat__k">累计应付</span><span class="stat__v">{{ money(settle.totalPayable) }}</span></div>
        <div class="stat"><span class="stat__k">待结算</span><span class="stat__v">{{ money(settle.pending) }}</span></div>
        <div class="stat"><span class="stat__k">已结算</span><span class="stat__v">{{ money(settle.settled) }}</span></div>
      </div>
      <table class="tbl" v-if="settle.logs && settle.logs.length">
        <thead><tr><th>类型</th><th>金额</th><th>事由</th><th>状态</th><th>时间</th></tr></thead>
        <tbody>
          <tr v-for="l in settle.logs" :key="l.id">
            <td>{{ KIND[l.type] || l.type }}</td>
            <td>{{ money(l.amount) }}</td>
            <td>{{ l.reason }}</td>
            <td>{{ LOG_STATUS[l.status] || l.status }}</td>
            <td>{{ fmtTime(l.ts) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="empty" v-else>当前无合伙人结算池记录（以当前演示账号为准）。</p>
    </section>

    <!-- 省代团队账 -->
    <section class="panel">
      <div class="panel__head">
        <b>省代团队账户（L1+L2 整网归集）</b>
        <span class="tag tag--gold">无个人账户 · 线下标记 + 可在线提现</span>
      </div>
      <div class="stat-row">
        <div class="stat"><span class="stat__k">团队积分</span><span class="stat__v">{{ team.teamCredits }} 分</span></div>
        <div class="stat"><span class="stat__k">团队余额</span><span class="stat__v">{{ money(team.teamBalance) }}</span></div>
        <div class="stat"><span class="stat__k">累计返佣</span><span class="stat__v">{{ money(team.totalRebate) }}</span></div>
        <div class="stat"><span class="stat__k">成员数</span><span class="stat__v">{{ (team.members || []).length }} 人</span></div>
      </div>

      <div class="sub" v-if="team.members && team.members.length">团队成员（L1 直推 / L2 间推）</div>
      <table class="tbl" v-if="team.members && team.members.length">
        <thead><tr><th>成员</th><th>层级</th><th>省份</th></tr></thead>
        <tbody>
          <tr v-for="(m, i) in team.members" :key="i">
            <td>{{ m.name || m.uid }}</td>
            <td>L{{ m.level }}</td>
            <td>{{ m.province || '—' }}</td>
          </tr>
        </tbody>
      </table>

      <div class="sub" v-if="team.logs && team.logs.length">团队流水（积分 / 现金）</div>
      <table class="tbl" v-if="team.logs && team.logs.length">
        <thead><tr><th>类别</th><th>数量/金额</th><th>事由</th><th>状态</th><th>时间</th></tr></thead>
        <tbody>
          <tr v-for="l in team.logs" :key="l.id">
            <td>{{ l.kind === 'credit' ? '积分' : '现金' }}</td>
            <td>{{ l.kind === 'credit' ? (l.credits + ' 分') : money(l.amount) }}</td>
            <td>{{ l.reason }}</td>
            <td>{{ LOG_STATUS[l.status] || l.status || '—' }}</td>
            <td>{{ fmtTime(l.ts) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="empty" v-else>当前无省代团队账记录（以当前演示账号为准）。</p>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.ledger-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; max-width: 720px; line-height: 1.6; }
.panel { background: $color-bg-container; border: 1px solid $color-border; border-radius: $radius-md; padding: $spacing-lg; }
.panel__head { display: flex; align-items: center; gap: $spacing-md; margin-bottom: $spacing-md; }
.tag { font-size: 12px; padding: 2px 10px; border-radius: 999px; }
.tag--muted { background: $color-bg-page; color: $color-text-secondary; }
.tag--gold { background: rgba(201,164,92,.16); color: #8a6a2f; }
.stat-row { display: flex; gap: $spacing-lg; flex-wrap: wrap; margin-bottom: $spacing-md; }
.stat { display: flex; flex-direction: column; gap: 2px; }
.stat__k { font-size: 12px; color: $color-text-secondary; }
.stat__v { font-size: 18px; font-weight: 700; }
.sub { font-size: 13px; font-weight: 600; margin: $spacing-md 0 $spacing-sm; }
.tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
.tbl th, .tbl td { text-align: left; padding: $spacing-sm $spacing-md; border-bottom: 1px solid $color-border; }
.tbl th { color: $color-text-secondary; font-weight: 600; }
.empty { color: $color-text-secondary; font-size: 13px; padding: $spacing-md 0; }
</style>
