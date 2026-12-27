<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable/index.vue'
import ProDrawer from '@/components/ProDrawer/index.vue'
import { usePermissionStore } from '@/store/permission.js'
import { maskPhone } from '@/utils/mask.js'
import api from '@/api'

const router = useRouter()
const route = useRoute()
const permStore = usePermissionStore()
// 敏感字段（手机号）查看权限；无权限一律脱敏，明文不入 DOM
const canSeeSensitive = computed(() => permStore.has('sensitive:view'))

// ===== 枚举契约（与计划口径一致：阶段四态 × 来源五触点）=====
const STAGE_MAP = {
  pending:  { label: '待跟进', type: 'warning' },
  following:{ label: '跟进中', type: 'primary' },
  hot:      { label: '高意向', type: 'success' },
  asleep:   { label: '沉睡',   type: 'info' }
}
const SOURCE_MAP = {
  channel: '渠道码', session: '会话', poster: '海报', mp: '中转落地页', offline: '线下'
}
const TYPE_MAP = {
  supplier: '供方', buyer: '需方', contractor: '工程方', personal: '个人'
}
const INTENT_MAP = { high: '高', mid: '中', low: '低' }

// ===== Mock 种子（示范客户陈先生置顶；全部脱敏演示，不含真实后端）=====
// qyId：对应企微工作台外部联系人 ID，用于读取手动绑定的后台 App 账号（跨端闭环演示）
const seedLeads = [
  { id: 'L1',  qyId: 'QY-1001', name: '陈先生', company: '成都某建材供应部', mobile: '13808001234', type: 'supplier', stage: 'hot',   intent: 'high', intentCat: '商品混凝土 / 建材', source: 'poster',  owner: '林顾问', lastFollow: '2026-12-08 10:24', summary: '已有建材货源，想对接本地工程采购，等待平台匹配合适项目。' },
  { id: 'L2',  qyId: 'QY-1002', name: '王工',   company: '重庆某市政工程公司', mobile: '13908002345', type: 'contractor', stage: 'following', intent: 'mid', intentCat: '防撞护栏 / 管材', source: 'session', owner: '林顾问', lastFollow: '2026-12-07 16:02', summary: '市政道路项目询价中，已推送供方名片，待回访报价意向。' },
  { id: 'L3',  qyId: 'QY-1003', name: '李经理', company: '成都装饰工程队', mobile: '13708003456', type: 'buyer',    stage: 'pending', intent: 'mid', intentCat: '门窗 / 型材', source: 'channel', owner: '林顾问', lastFollow: '2026-12-06 09:40', summary: '扫渠道码进入中转落地页，尚未打招呼，待首接登记。' },
  { id: 'L4',  qyId: '', name: '赵师傅', company: '个人 · 劳务班组', mobile: '13608004567', type: 'personal', stage: 'asleep', intent: 'low', intentCat: '劳务分包', source: 'mp',       owner: '林顾问', lastFollow: '2026-11-28 14:15', summary: '两周未互动，进入沉睡，待唤醒触达。' },
  { id: 'L5',  qyId: 'QY-1004', name: '周总',   company: '绵阳某建材贸易', mobile: '13508005678', type: 'supplier', stage: 'following', intent: 'high', intentCat: '钢材 / 水泥', source: 'offline', owner: '林顾问', lastFollow: '2026-12-08 09:10', summary: '线下物料留资，已补充品类与地区，跟进匹配进度。' },
  { id: 'L6',  qyId: 'QY-1008', name: '刘女士', company: '乐山装饰材料商行', mobile: '13808006789', type: 'buyer',    stage: 'pending', intent: 'low', intentCat: '防水材料', source: 'mp',       owner: '林顾问', lastFollow: '2026-12-05 11:26', summary: '中转落地页浏览建材条目，留资意向待确认。' },
  { id: 'L7',  qyId: 'QY-1007', name: '黄工',   company: '德阳安装工程有限公司', mobile: '13908007890', type: 'contractor', stage: 'hot', intent: 'high', intentCat: '电气安装 / 设备', source: 'poster',  owner: '林顾问', lastFollow: '2026-12-07 18:44', summary: '高意向，已约看受控详情，等待对接供方。' },
  { id: 'L8',  qyId: '', name: '徐老板', company: '个人 · 设备租赁', mobile: '13608008901', type: 'personal', stage: 'asleep', intent: 'low', intentCat: '机械设备租赁', source: 'session', owner: '林顾问', lastFollow: '2026-11-25 10:03', summary: '咨询后未再回复，列入沉睡唤醒池。' },
  { id: 'L9',  qyId: 'QY-1009', name: '罗经理', company: '南充某混凝土搅拌站', mobile: '13708009012', type: 'supplier', stage: 'following', intent: 'mid', intentCat: '混凝土 / 骨料', source: 'channel', owner: '林顾问', lastFollow: '2026-12-06 15:37', summary: '渠道码登记，资质资料待补，顾问协助代录中。' },
  { id: 'L10', qyId: 'QY-1005', name: '何女士', company: '宜宾建材批发部', mobile: '13508001123', type: 'buyer',    stage: 'pending', intent: 'mid', intentCat: '瓷砖 / 石材', source: 'offline', owner: '林顾问', lastFollow: '2026-12-04 13:52', summary: '线下展会留资，待首次跟进确认需求。' },
  { id: 'L11', qyId: 'QY-1006', name: '唐工',   company: '泸州市政项目部', mobile: '13808002234', type: 'contractor', stage: 'following', intent: 'mid', intentCat: '管材 / 管件', source: 'mp',       owner: '林顾问', lastFollow: '2026-12-07 08:58', summary: '落地页卡片转发进入，正在比较供方报价。' },
  { id: 'L12', qyId: '', name: '袁总',   company: '内江贸易有限公司', mobile: '13908003345', type: 'supplier', stage: 'asleep', intent: 'low', intentCat: '保温材料', source: 'poster',  owner: '林顾问', lastFollow: '2026-11-20 17:20', summary: '海报点击后无后续，沉睡待唤醒。' }
]

const allData = ref(seedLeads)
const tableData = ref([])
// 企微客户 → 后台 App 账号绑定关系（种子绑定 + 工作台手动绑定 localStorage 覆盖）
const bindMap = ref({})
const userMap = new Map()
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const activeFilters = ref({})

// 顶部阶段计数
const stageStats = computed(() => {
  const stats = Object.keys(STAGE_MAP).map(k => ({
    key: k, label: STAGE_MAP[k].label, type: STAGE_MAP[k].type,
    count: allData.value.filter(l => l.stage === k).length
  }))
  return stats
})

const columns = [
  { prop: 'name', label: '客户', minWidth: 180, slot: 'name' },
  { prop: 'type', label: '类型', width: 92, formatter: row => TYPE_MAP[row.type] || row.type },
  { prop: 'mobile', label: '手机号', width: 132, formatter: row => canSeeSensitive.value ? row.mobile : maskPhone(row.mobile) },
  { prop: 'intentCat', label: '意向品类', minWidth: 150 },
  { prop: 'stage', label: '阶段', width: 100, formatter: row => ({ text: STAGE_MAP[row.stage].label, type: STAGE_MAP[row.stage].type }) },
  { prop: 'intent', label: '意向', width: 88, formatter: row => INTENT_MAP[row.intent] || row.intent },
  { prop: 'source', label: '来源触点', width: 100, formatter: row => SOURCE_MAP[row.source] || row.source },
  { prop: 'owner', label: '负责顾问', width: 96 },
  { prop: 'appUser', label: '关联账号', minWidth: 150, slot: 'appUser' },
  { prop: 'lastFollow', label: '最近跟进', width: 150 }
]

const filters = [
  { prop: 'keyword', label: '关键词', type: 'input', placeholder: '搜索姓名/企业/品类' },
  { prop: 'stage', label: '阶段', type: 'select', options: Object.entries(STAGE_MAP).map(([v, o]) => ({ value: v, label: o.label })) },
  { prop: 'source', label: '来源触点', type: 'select', options: Object.entries(SOURCE_MAP).map(([v, label]) => ({ value: v, label })) },
  { prop: 'type', label: '类型', type: 'select', options: Object.entries(TYPE_MAP).map(([v, label]) => ({ value: v, label })) }
]

const actions = [
  { label: '档案', action: 'detail' },
  { label: '跟进记录', action: 'follow' }
]

function applyFilter(filters = activeFilters.value) {
  let result = [...allData.value]
  if (filters.keyword) {
    const kw = filters.keyword.toLowerCase()
    result = result.filter(l =>
      l.name?.toLowerCase().includes(kw) ||
      l.company?.toLowerCase().includes(kw) ||
      l.intentCat?.toLowerCase().includes(kw)
    )
  }
  if (filters.stage) result = result.filter(l => l.stage === filters.stage)
  if (filters.source) result = result.filter(l => l.source === filters.source)
  if (filters.type) result = result.filter(l => l.type === filters.type)
  total.value = result.length
  const start = (page.value - 1) * pageSize.value
  tableData.value = result.slice(start, start + pageSize.value)
}

function onFilterChange(f) {
  activeFilters.value = { ...f }
  page.value = 1
  applyFilter()
}
function onPageChange({ page: p, pageSize: ps }) {
  page.value = p; pageSize.value = ps; applyFilter()
}

// 详情抽屉
const drawerVisible = ref(false)
const currentRow = ref(null)
const drawerFields = computed(() => currentRow.value ? [
  { label: '客户称呼', prop: 'name' },
  { label: '企业/单位', prop: 'company' },
  { label: '类型', formatter: r => TYPE_MAP[r.type] },
  { label: '手机号', formatter: r => canSeeSensitive.value ? r.mobile : maskPhone(r.mobile) },
  { label: '意向品类', prop: 'intentCat' },
  { label: '当前阶段', formatter: r => STAGE_MAP[r.stage].label },
  { label: '意向程度', formatter: r => INTENT_MAP[r.intent] },
  { label: '来源触点', formatter: r => SOURCE_MAP[r.source] },
  { label: '负责顾问', prop: 'owner' },
  { label: '关联 App 账号', formatter: r => { const u = boundOf(r); return u ? `${u.name}（${api.user.tagOf(u)}）` : '未关联后台账号' } },
  { label: '最近跟进时间', prop: 'lastFollow' },
  { label: '跟进摘要', prop: 'summary', span: 2 }
] : [])

function openDetail(row) {
  currentRow.value = row
  drawerVisible.value = true
}

function onRowClick({ row }) { openDetail(row) }

function onActionClick({ action, row }) {
  const key = action?.action
  if (key === 'detail') openDetail(row)
  else if (key === 'follow') router.push({ path: '/operations/follows', query: { lead: row.id } })
}

async function loadBindings() {
  const [users, leads] = await Promise.all([api.user.list(), api.wecom.listLeads()])
  users.forEach(u => userMap.set(u.id, u))
  const map = {}
  leads.forEach(l => { if (l.boundUid) map[l.id] = l.boundUid })
  try {
    const ls = JSON.parse(localStorage.getItem('engchain-wecom-bind') || '{}')
    Object.entries(ls).forEach(([k, v]) => { if (v) map[k] = v; else delete map[k] })
  } catch { /* 忽略读取失败 */ }
  bindMap.value = map
}
function boundOf(row) {
  const uid = row.qyId ? bindMap.value[row.qyId] : null
  return uid ? userMap.get(uid) || null : null
}

onMounted(async () => {
  await loadBindings()
  if (route.query.lead) {
    const lead = allData.value.find(l => l.id === route.query.lead)
    if (lead) activeFilters.value = {}
  }
  applyFilter()
})
</script>

<template>
  <div class="leads-page">
    <div class="page-header">
      <div>
        <h2>私域客户台账</h2>
        <p class="page-desc">私域沉淀客户列表，按阶段、意向与来源触点分组跟进；敏感信息受控展示</p>
      </div>
    </div>

    <div class="stage-row">
      <div v-for="s in stageStats" :key="s.key" class="stage-card" :class="`stage-card--${s.type}`">
        <div class="stage-card__count">{{ s.count }}</div>
        <div class="stage-card__label">{{ s.label }}</div>
      </div>
    </div>

    <ProTable
      :columns="columns"
      :filters="filters"
      :actions="actions"
      :data="tableData"
      :total="total"
      v-model:page="page"
      v-model:page-size="pageSize"
      row-key="id"
      row-clickable
      empty-description="暂无符合条件的私域客户"
      @filter-change="onFilterChange"
      @page-change="onPageChange"
      @row-click="onRowClick"
      @action-click="onActionClick"
    >
      <template #name="{ row }">
        <div class="lead-cell">
          <div class="lead-cell__avatar">{{ row.name.slice(0, 1) }}</div>
          <div class="lead-cell__meta">
            <div class="lead-cell__name">{{ row.name }}</div>
            <div class="lead-cell__company">{{ row.company }}</div>
          </div>
        </div>
      </template>
      <template #appUser="{ row }">
        <div class="app-user">
          <template v-if="boundOf(row)">
            <span class="app-user__avatar">{{ boundOf(row).name.slice(0, 1) }}</span>
            <div class="app-user__meta">
              <div class="app-user__name">{{ boundOf(row).name }}</div>
              <div class="app-user__tag">{{ api.user.tagOf(boundOf(row)) }}</div>
            </div>
          </template>
          <span v-else class="app-user__none">待匹配</span>
        </div>
      </template>
    </ProTable>

    <ProDrawer
      v-model="drawerVisible"
      title="客户档案"
      mode="detail"
      size="md"
      :data="currentRow"
      :fields="drawerFields"
    />
  </div>
</template>

<style lang="scss" scoped>
.leads-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }

.stage-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $spacing-md;
}
.stage-card {
  padding: $spacing-md $spacing-lg;
  background: $color-bg-container;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  border-left: 3px solid $color-border;
  &--warning { border-left-color: $color-warning; }
  &--primary { border-left-color: $color-primary; }
  &--success { border-left-color: $color-success; }
  &--info { border-left-color: $color-text-secondary; }
  &__count { font-size: 22px; font-weight: 700; color: $color-text-primary; font-variant-numeric: tabular-nums; }
  &__label { margin-top: 2px; font-size: 12px; color: $color-text-secondary; }
}

.lead-cell { display: flex; align-items: center; gap: $spacing-sm; }
.lead-cell__avatar {
  display: flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; border-radius: 50%;
  background: $color-primary; color: #fff; font-size: 13px; font-weight: 500; flex: none;
}
.lead-cell__name { font-weight: 500; color: $color-text-primary; }
.lead-cell__company { font-size: 12px; color: $color-text-secondary; }

.app-user { display: flex; align-items: center; gap: 8px; }
.app-user__avatar { width: 26px; height: 26px; border-radius: 50%; background: #EAF2FE; color: $color-primary; font-size: 12px; font-weight: 500; display: flex; align-items: center; justify-content: center; flex: none; }
.app-user__meta { display: flex; flex-direction: column; }
.app-user__name { font-size: 13px; color: $color-text-primary; }
.app-user__tag { font-size: 11px; color: $color-text-secondary; }
.app-user__none { font-size: 12px; color: $color-text-secondary; }
</style>
