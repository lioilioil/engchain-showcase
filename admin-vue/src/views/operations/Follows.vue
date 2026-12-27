<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable/index.vue'
import ProDrawer from '@/components/ProDrawer/index.vue'
import { usePermissionStore } from '@/store/permission.js'
import { maskPhone } from '@/utils/mask.js'

const route = useRoute()
const permStore = usePermissionStore()
const canSeeSensitive = computed(() => permStore.has('sensitive:view'))

const STAGE_MAP = {
  pending: { label: '待跟进', type: 'warning' },
  following: { label: '跟进中', type: 'primary' },
  hot: { label: '高意向', type: 'success' },
  asleep: { label: '沉睡', type: 'info' }
}
const CHANNEL_MAP = {
  wecom: '企微会话', phone: '电话沟通', offline: '线下见面', mp: '中转落地页回访'
}

// 客户基础信息（与台账同口径，脱敏演示）
const contacts = [
  { id: 'L1', name: '陈先生', company: '成都某建材供应部', mobile: '13808001234' },
  { id: 'L2', name: '王工', company: '重庆某市政工程公司', mobile: '13908002345' },
  { id: 'L3', name: '李经理', company: '成都装饰工程队', mobile: '13708003456' },
  { id: 'L5', name: '周总', company: '绵阳某建材贸易', mobile: '13508005678' },
  { id: 'L7', name: '黄工', company: '德阳安装工程有限公司', mobile: '13908007890' },
  { id: 'L9', name: '罗经理', company: '南充某混凝土搅拌站', mobile: '13708009012' }
]

const seedFollows = [
  { id: 'F1', leadId: 'L1', channel: 'wecom', stage: 'hot', owner: '林顾问', ts: '2026-12-08 10:24', content: '客户介绍建材货源与供货半径，关注本地工程采购需求，已发送平台供方名片。', nextStep: '匹配 1–2 个近期采购项目，约下次回访。', handoff: false },
  { id: 'F2', leadId: 'L2', channel: 'phone', stage: 'following', owner: '林顾问', ts: '2026-12-07 16:02', content: '市政道路防撞护栏询价，对比两家供方产能，对交期较敏感。', nextStep: '回传供方受控报价清单，次日回访确认意向。', handoff: false },
  { id: 'F3', leadId: 'L5', channel: 'offline', stage: 'following', owner: '林顾问', ts: '2026-12-08 09:10', content: '线下物料留资，补充了钢材/水泥品类与地区，资质材料待完善。', nextStep: '顾问协助代录资质缺口，客户在线确认后回写档案。', handoff: false },
  { id: 'F4', leadId: 'L7', channel: 'wecom', stage: 'hot', owner: '林顾问', ts: '2026-12-07 18:44', content: '高意向客户，已引导查看受控详情，等待对接匹配供方。', nextStep: '推送匹配供方并安排三方对接，保持当日跟进。', handoff: false },
  { id: 'F5', leadId: 'L3', channel: 'mp', stage: 'pending', owner: '林顾问', ts: '2026-12-06 09:40', content: '扫渠道码进入中转落地页浏览门窗型材条目，尚未主动咨询。', nextStep: '首接登记需求，发送欢迎语与品类介绍。', handoff: false },
  { id: 'F6', leadId: 'L9', channel: 'wecom', stage: 'following', owner: '林顾问', ts: '2026-12-06 15:37', content: '渠道码登记，资质资料缺口较多，已列待补清单。', nextStep: '代录模板同步客户，确认后补齐认证资料。', handoff: true, handoffNote: '由前序运营交接给林顾问跟进，已附客户原始留资记录。' },
  { id: 'F7', leadId: 'L2', channel: 'wecom', stage: 'following', owner: '林顾问', ts: '2026-12-05 11:18', content: '首次接待，了解项目阶段与采购预算区间，客户暂未提供具体数量。', nextStep: '跟进项目进度，等待供方报价反馈。', handoff: false },
  { id: 'F8', leadId: 'L5', channel: 'phone', stage: 'following', owner: '林顾问', ts: '2026-12-04 14:02', content: '电话回访确认供货品类，客户希望优先对接周边工程方。', nextStep: '按地区与品类筛选匹配，纳入本周跟进池。', handoff: false }
]

const allData = ref(seedFollows)
const tableData = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const activeFilters = ref({})

function contactOf(id) { return contacts.find(c => c.id === id) || {} }

const columns = [
  { prop: 'leadName', label: '客户', minWidth: 180, slot: 'lead' },
  { prop: 'channel', label: '方式', width: 100, formatter: row => CHANNEL_MAP[row.channel] || row.channel },
  { prop: 'content', label: '跟进要点', minWidth: 260, slot: 'content' },
  { prop: 'nextStep', label: '下一步动作', minWidth: 220, slot: 'next' },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'stage', label: '阶段', width: 100, formatter: row => ({ text: STAGE_MAP[row.stage].label, type: STAGE_MAP[row.stage].type }) },
  { prop: 'ts', label: '跟进时间', width: 150 }
]

const filters = [
  { prop: 'keyword', label: '关键词', type: 'input', placeholder: '搜索客户/要点/下一步' },
  { prop: 'channel', label: '跟进方式', type: 'select', options: Object.entries(CHANNEL_MAP).map(([v, label]) => ({ value: v, label })) },
  { prop: 'stage', label: '阶段', type: 'select', options: Object.entries(STAGE_MAP).map(([v, o]) => ({ value: v, label: o.label })) }
]

const actions = [
  { label: '详情', action: 'detail' }
]

function applyFilter(filters = activeFilters.value) {
  let result = [...allData.value]
  if (route.query.lead) result = result.filter(f => f.leadId === route.query.lead)
  if (filters.keyword) {
    const kw = filters.keyword.toLowerCase()
    result = result.filter(f => {
      const c = contactOf(f.leadId)
      return c.name?.toLowerCase().includes(kw) || f.content?.toLowerCase().includes(kw) || f.nextStep?.toLowerCase().includes(kw)
    })
  }
  if (filters.channel) result = result.filter(f => f.channel === filters.channel)
  if (filters.stage) result = result.filter(f => f.stage === filters.stage)
  total.value = result.length
  const start = (page.value - 1) * pageSize.value
  tableData.value = result.slice(start, start + pageSize.value)
}

function onFilterChange(f) { activeFilters.value = { ...f }; page.value = 1; applyFilter() }
function onPageChange({ page: p, pageSize: ps }) { page.value = p; pageSize.value = ps; applyFilter() }

// 详情抽屉
const drawerVisible = ref(false)
const currentRow = ref(null)
const drawerFields = computed(() => currentRow.value ? [
  { label: '客户', formatter: r => contactOf(r.leadId).name },
  { label: '单位', formatter: r => contactOf(r.leadId).company },
  { label: '手机号', formatter: r => canSeeSensitive.value ? contactOf(r.leadId).mobile : maskPhone(contactOf(r.leadId).mobile) },
  { label: '跟进方式', formatter: r => CHANNEL_MAP[r.channel] },
  { label: '阶段', formatter: r => STAGE_MAP[r.stage].label },
  { label: '负责人', prop: 'owner' },
  { label: '跟进时间', prop: 'ts' },
  { label: '交接留痕', formatter: r => r.handoff ? '是' : '否' },
  { label: '跟进要点', prop: 'content', span: 2 },
  { label: '下一步动作', prop: 'nextStep', span: 2 },
  { label: '交接备注', prop: 'handoffNote', span: 2 }
] : [])

function openDetail(row) { currentRow.value = row; drawerVisible.value = true }
function onActionClick({ row }) { openDetail(row) }

// 新增跟进（Mock 提交，写入列表顶部并留痕）
const dialogVisible = ref(false)
const form = ref({ leadId: '', channel: 'wecom', stage: 'following', content: '', nextStep: '', owner: '林顾问' })
const formRef = ref(null)
const formRules = {
  leadId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  content: [{ required: true, message: '请填写跟进要点', trigger: 'blur' }],
  nextStep: [{ required: true, message: '请填写下一步动作', trigger: 'blur' }]
}

function openAdd() {
  form.value = { leadId: route.query.lead || '', channel: 'wecom', stage: 'following', content: '', nextStep: '', owner: '林顾问' }
  dialogVisible.value = true
}
function handleSave() {
  if (!formRef.value) return
  formRef.value.validate().then(() => {
    const now = new Date()
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    allData.value.unshift({ id: 'F' + Date.now(), handoff: false, ts, ...form.value })
    dialogVisible.value = false
    applyFilter()
    ElMessage.success('跟进记录已登记')
  }).catch(() => {})
}

onMounted(applyFilter)
</script>

<template>
  <div class="follows-page">
    <div class="page-header">
      <div>
        <h2>跟进记录</h2>
        <p class="page-desc">按客户沉淀每次跟进要点、下一步与负责人，交接全程留痕（Mock 演示）</p>
      </div>
      <el-button type="primary" @click="openAdd">登记跟进</el-button>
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
      empty-description="暂无跟进记录"
      @filter-change="onFilterChange"
      @page-change="onPageChange"
      @row-click="onActionClick"
      @action-click="onActionClick"
    >
      <template #lead="{ row }">
        <div class="lead-cell">
          <div class="lead-cell__avatar">{{ contactOf(row.leadId).name?.slice(0, 1) || '客' }}</div>
          <div class="lead-cell__meta">
            <div class="lead-cell__name">{{ contactOf(row.leadId).name }}</div>
            <div class="lead-cell__company">{{ contactOf(row.leadId).company }}</div>
          </div>
        </div>
      </template>
      <template #content="{ row }">
        <div class="cell-text">{{ row.content }}</div>
        <el-tag v-if="row.handoff" size="small" type="warning" effect="plain" style="margin-top: 4px">交接留痕</el-tag>
      </template>
      <template #next="{ row }">
        <div class="cell-text cell-text--next">{{ row.nextStep }}</div>
      </template>
    </ProTable>

    <ProDrawer
      v-model="drawerVisible"
      title="跟进详情"
      mode="detail"
      size="md"
      :data="currentRow"
      :fields="drawerFields"
    />

    <el-dialog v-model="dialogVisible" title="登记跟进" width="520px">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="客户" prop="leadId">
          <el-select v-model="form.leadId" style="width: 100%" placeholder="选择客户">
            <el-option v-for="c in contacts" :key="c.id" :label="`${c.name} · ${c.company}`" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="跟进方式" prop="channel">
          <el-select v-model="form.channel" style="width: 100%">
            <el-option v-for="(label, v) in CHANNEL_MAP" :key="v" :label="label" :value="v" />
          </el-select>
        </el-form-item>
        <el-form-item label="阶段" prop="stage">
          <el-select v-model="form.stage" style="width: 100%">
            <el-option v-for="(o, v) in STAGE_MAP" :key="v" :label="o.label" :value="v" />
          </el-select>
        </el-form-item>
        <el-form-item label="跟进要点" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="3" placeholder="记录本次沟通要点、客户诉求与反馈" />
        </el-form-item>
        <el-form-item label="下一步" prop="nextStep">
          <el-input v-model="form.nextStep" type="textarea" :rows="2" placeholder="下一步动作与计划时间" />
        </el-form-item>
        <el-form-item label="负责人" prop="owner">
          <el-input v-model="form.owner" placeholder="负责顾问" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.follows-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.lead-cell { display: flex; align-items: center; gap: $spacing-sm; }
.lead-cell__avatar {
  display: flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; border-radius: 50%;
  background: $color-primary; color: #fff; font-size: 13px; font-weight: 500; flex: none;
}
.lead-cell__name { font-weight: 500; color: $color-text-primary; }
.lead-cell__company { font-size: 12px; color: $color-text-secondary; }
.cell-text { font-size: 13px; color: $color-text-regular; line-height: 1.6; }
.cell-text--next { color: $color-text-secondary; }
</style>
