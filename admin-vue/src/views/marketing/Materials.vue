<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProTable from '@/components/ProTable/index.vue'

const STATUS_MAP = {
  draft:    { label: '草稿',   type: 'info' },
  pending:  { label: '待审核', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'danger' }
}
// 素材类型定稿五码（D-4 / C-5）：背书/模板/清单/海报/资讯；话术归 D-5 话术库，素材库仅做快捷引用位，不在此生产
const TYPE_MAP = {
  endorsement: '背书', template: '模板', checklist: '清单', poster: '海报', news: '资讯'
}

const seedMaterials = [
  { id: 'M1', title: '平台品牌介绍海报（脱敏版）', type: 'poster', status: 'approved', owner: '林顾问', updatedAt: '2026-12-07 15:20', scene: '对外扩散 / 朋友圈', desc: '平台背书与信任状，不含报价与联系方式。' },
  { id: 'M2', title: '平台服务能力与认证形式说明', type: 'endorsement', status: 'approved', owner: '运营', updatedAt: '2026-12-06 11:08', scene: '破冰 / 信任建立', desc: '平台定位、流程说明与脱敏案例摘要，不构成履约或质量担保。' },
  { id: 'M3', title: '供方资料清单模板', type: 'checklist', status: 'approved', owner: '运营', updatedAt: '2026-12-05 09:44', scene: '入驻 / 认证补资料', desc: '企业与资质材料清单，供客户对照准备。' },
  { id: 'M4', title: '商品混凝土品类介绍模板', type: 'template', status: 'pending', owner: '林顾问', updatedAt: '2026-12-08 09:30', scene: '供方对外介绍', desc: '品类方向、供货范围与对接入口，待审核脱敏口径。' },
  { id: 'M5', title: '年末采购需求调研海报', type: 'poster', status: 'pending', owner: '运营', updatedAt: '2026-12-08 08:55', scene: '渠道引流', desc: '留资活动海报，待审核活动规则与文案。' },
  { id: 'M6', title: '行业政策与行情知识科普', type: 'news', status: 'draft', owner: '运营', updatedAt: '2026-12-07 17:12', scene: '播报 / 唤醒', desc: '公开资讯转载，须注明来源与授权范围，不改编为平台承诺。' },
  { id: 'M7', title: '工程案例介绍卡片', type: 'poster', status: 'draft', owner: '运营', updatedAt: '2026-12-06 16:40', scene: '朋友圈 / 会话', desc: '脱敏案例展示草稿，案例数据待补。' },
  { id: 'M8', title: '钢材报价对比模板（旧版）', type: 'template', status: 'rejected', owner: '林顾问', updatedAt: '2026-12-04 13:26', scene: '供方比价', desc: '驳回原因：含未脱敏报价区间与供方联系方式，需改为受控引导。' }
]

const allData = ref(seedMaterials)
const tableData = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const activeFilters = ref({})

const statusStats = computed(() => Object.keys(STATUS_MAP).map(k => ({
  key: k, label: STATUS_MAP[k].label, type: STATUS_MAP[k].type,
  count: allData.value.filter(m => m.status === k).length
})))

const columns = [
  { prop: 'title', label: '素材名称', minWidth: 220, slot: 'title' },
  { prop: 'type', label: '类型', width: 96, formatter: row => TYPE_MAP[row.type] || row.type },
  { prop: 'status', label: '审核状态', width: 104, formatter: row => ({ text: STATUS_MAP[row.status].label, type: STATUS_MAP[row.status].type }) },
  { prop: 'scene', label: '适用场景', minWidth: 150 },
  { prop: 'owner', label: '提交人', width: 96 },
  { prop: 'updatedAt', label: '更新时间', width: 150 }
]

const filters = [
  { prop: 'keyword', label: '关键词', type: 'input', placeholder: '搜索素材名称/场景' },
  { prop: 'type', label: '类型', type: 'select', options: Object.entries(TYPE_MAP).map(([v, label]) => ({ value: v, label })) },
  { prop: 'status', label: '状态', type: 'select', options: Object.entries(STATUS_MAP).map(([v, o]) => ({ value: v, label: o.label })) }
]

// 行操作：通过 if(row) 条件控制按状态显隐（ProTable 约定 actions 为数组）
const actions = [
  { label: '提交审核', action: 'submit',  if: r => r.status === 'draft' },
  { label: '编辑',     action: 'edit',   if: r => r.status === 'draft' || r.status === 'rejected' },
  { label: '预览',     action: 'preview', if: r => r.status === 'pending' || r.status === 'approved' },
  { label: '撤回',     action: 'withdraw',if: r => r.status === 'pending' },
  { label: '发送客户', action: 'send',   if: r => r.status === 'approved' },
  { label: '查看驳回', action: 'reject',  if: r => r.status === 'rejected' }
]

function applyFilter(filters = activeFilters.value) {
  let result = [...allData.value]
  if (filters.keyword) {
    const kw = filters.keyword.toLowerCase()
    result = result.filter(m => m.title?.toLowerCase().includes(kw) || m.scene?.toLowerCase().includes(kw))
  }
  if (filters.type) result = result.filter(m => m.type === filters.type)
  if (filters.status) result = result.filter(m => m.status === filters.status)
  total.value = result.length
  const start = (page.value - 1) * pageSize.value
  tableData.value = result.slice(start, start + pageSize.value)
}
function onFilterChange(f) { activeFilters.value = { ...f }; page.value = 1; applyFilter() }
function onPageChange({ page: p, pageSize: ps }) { page.value = p; pageSize.value = ps; applyFilter() }

function submitReview(row) {
  row.status = 'pending'
  row.updatedAt = new Date().toLocaleString('zh-CN', { hour12: false })
  applyFilter()
  ElMessage.success(`「${row.title}」已提交审核`)
}
function withdraw(row) {
  ElMessageBox.confirm(`确定撤回「${row.title}」的审核申请吗？`, '撤回审核', { type: 'warning' })
    .then(() => { row.status = 'draft'; applyFilter(); ElMessage.info('已撤回至草稿') })
    .catch(() => {})
}
function preview(row) { ElMessage.info(`预览「${row.title}」（Mock 演示）`) }
function send(row) { ElMessage.success(`「${row.title}」已选择发送至客户（Mock 演示）`) }
function reject(row) { ElMessage.warning(`驳回原因：${row.desc}`) }

// 新增素材（Mock 登记，进入草稿）
const dialogVisible = ref(false)
const form = ref({ title: '', type: 'poster', scene: '', desc: '' })
const formRef = ref(null)
const formRules = {
  title: [{ required: true, message: '请输入素材名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择类型', trigger: 'change' }]
}
function openAdd() {
  form.value = { title: '', type: 'poster', scene: '', desc: '' }
  dialogVisible.value = true
}
function handleSave() {
  formRef.value.validate().then(() => {
    allData.value.unshift({
      id: 'M' + Date.now(), status: 'draft', owner: '林顾问',
      updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }), ...form.value
    })
    dialogVisible.value = false
  applyFilter()
  ElMessage.success('素材已保存为草稿，可提交审核')
  }).catch(() => {})
}

function onActionClick({ action, row }) {
  const key = action?.action
  if (key === 'submit') submitReview(row)
  else if (key === 'withdraw') withdraw(row)
  else if (key === 'preview') preview(row)
  else if (key === 'send') send(row)
  else if (key === 'reject') reject(row)
  else if (key === 'edit') ElMessage.info(`编辑「${row.title}」（Mock 演示）`)
}

onMounted(applyFilter)
</script>

<template>
  <div class="materials-page">
    <div class="page-header">
      <div>
        <h2>素材库管理</h2>
        <p class="page-desc">可发客户的脱敏素材维护与先审后发；素材内容为运营产出，本页仅演示审核与选用流程</p>
      </div>
      <el-button type="primary" @click="openAdd">新增素材</el-button>
    </div>

    <div class="status-row">
      <div v-for="s in statusStats" :key="s.key" class="status-card" :class="`status-card--${s.type}`">
        <div class="status-card__count">{{ s.count }}</div>
        <div class="status-card__label">{{ s.label }}</div>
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
      empty-description="暂无素材"
      @filter-change="onFilterChange"
      @page-change="onPageChange"
      @action-click="onActionClick"
    >
      <template #title="{ row }">
        <div class="mat-title">
          <div class="mat-title__name">{{ row.title }}</div>
          <div class="mat-title__desc">{{ row.desc }}</div>
        </div>
      </template>
    </ProTable>

    <el-dialog v-model="dialogVisible" title="新增素材" width="520px">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="素材名称" prop="title">
          <el-input v-model="form.title" placeholder="请输入素材名称" />
        </el-form-item>
        <el-form-item label="类型" prop="type">
          <el-select v-model="form.type" style="width: 100%">
            <el-option v-for="(label, v) in TYPE_MAP" :key="v" :label="label" :value="v" />
          </el-select>
        </el-form-item>
        <el-form-item label="适用场景" prop="scene">
          <el-input v-model="form.scene" placeholder="如 首接咨询 / 朋友圈 / 会话扩散" />
        </el-form-item>
        <el-form-item label="说明" prop="desc">
          <el-input v-model="form.desc" type="textarea" :rows="3" placeholder="素材要点与脱敏口径说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">保存草稿</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.materials-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.status-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: $spacing-md; }
.status-card {
  padding: $spacing-md $spacing-lg; background: $color-bg-container;
  border: 1px solid $color-border; border-radius: $radius-md; border-left: 3px solid $color-border;
  &--info { border-left-color: $color-text-secondary; }
  &--warning { border-left-color: $color-warning; }
  &--success { border-left-color: $color-success; }
  &--danger { border-left-color: $color-danger; }
  &__count { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
  &__label { margin-top: 2px; font-size: 12px; color: $color-text-secondary; }
}
.mat-title__name { font-weight: 500; color: $color-text-primary; }
.mat-title__desc { margin-top: 2px; font-size: 12px; color: $color-text-secondary; }
</style>
