<script setup>
import { ref, onMounted } from 'vue'
import ProTable from '@/components/ProTable/index.vue'
import api from '@/api'
import { ElMessage } from 'element-plus'
import { useLogStore } from '@/store/log.js'

const logStore = useLogStore()

// 五维列项（与前台 ReviewStore.DIMS、mock reviews.js 口径一致）
const DIMS = [
  { key: 'truth', label: '信息真实度' },
  { key: 'response', label: '响应及时性' },
  { key: 'professional', label: '沟通专业度' },
  { key: 'price', label: '条件合理性' },
  { key: 'willingness', label: '配合意愿' }
]

const STATUS_MAP = {
  pending: { label: '待审核', tag: 'warning' },
  approved: { label: '已通过', tag: 'success' },
  rejected: { label: '已驳回', tag: 'danger' }
}

const columns = [
  { prop: 'reviewerName', label: '评价人', width: 120, slot: 'reviewer' },
  { prop: 'companyName', label: '被评企业', minWidth: 180 },
  { prop: 'srcTitle', label: '关联信息', minWidth: 200, slot: 'srcTitle' },
  { prop: 'score', label: '综合评分', width: 130, slot: 'score' },
  { prop: 'tags', label: '标签', minWidth: 160, slot: 'tags' },
  { prop: 'status', label: '状态', width: 100, slot: 'status' },
  { prop: 'createdAt', label: '提交时间', width: 150, formatter: row => row.createdAt ? new Date(row.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-' },
  { prop: 'reviewedAt', label: '审核时间', width: 150, formatter: row => row.reviewedAt ? new Date(row.reviewedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-' }
]

const filters = [
  { prop: 'status', label: '状态', type: 'select', options: [
    { value: 'pending', label: '待审核' },
    { value: 'approved', label: '已通过' },
    { value: 'rejected', label: '已驳回' }
  ]}
]

const loading = ref(false)
const allData = ref([])
const tableData = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)

const auditDialogVisible = ref(false)
const currentRow = ref(null)
const auditForm = ref({ note: '' })
const auditLoading = ref(false)

async function loadData() {
  loading.value = true
  try {
    allData.value = await api.review.list()
    applyFilter()
  } finally {
    loading.value = false
  }
}

function applyFilter(filters = {}) {
  let result = [...allData.value]
  if (filters.status) result = result.filter(r => r.status === filters.status)
  result.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  total.value = result.length
  const start = (page.value - 1) * pageSize.value
  tableData.value = result.slice(start, start + pageSize.value)
}

function onFilterChange(filters) {
  page.value = 1
  applyFilter(filters)
}

function onPageChange({ page: p, pageSize: ps }) {
  page.value = p
  pageSize.value = ps
  applyFilter()
}

function openAudit(row) {
  currentRow.value = row
  auditForm.value = { note: '' }
  auditDialogVisible.value = true
}

function dimLabel(key) {
  const d = DIMS.find(x => x.key === key)
  return d ? d.label : key
}

async function handleAudit(passed) {
  if (!passed && !auditForm.value.note.trim()) {
    ElMessage.warning('驳回时请填写审核理由')
    return
  }
  auditLoading.value = true
  try {
    const row = currentRow.value
    if (passed) {
      await api.review.approve(row.id, '风控审核')
      row.status = 'approved'
      row.reviewedAt = new Date().toISOString()
      row.reviewer = '风控审核'
    } else {
      await api.review.reject(row.id, auditForm.value.note.trim(), '风控审核')
      row.status = 'rejected'
      row.rejectReason = auditForm.value.note.trim()
      row.reviewedAt = new Date().toISOString()
      row.reviewer = '风控审核'
    }
    logStore.addLog({
      action: passed ? '评价审核通过' : '评价审核驳回',
      module: '评价审核',
      target: `${row.companyName} · ${row.reviewerName}`,
      extra: passed ? '' : auditForm.value.note.trim()
    })
    ElMessage.success(passed ? '已通过审核' : '已驳回')
    auditDialogVisible.value = false
    applyFilter()
  } finally {
    auditLoading.value = false
  }
}

onMounted(loadData)
</script>

<template>
  <div class="review-audit-page">
    <div class="page-header">
      <h2>评价审核</h2>
      <p class="page-desc">用户针对解锁信息发布企业提交的五维评价，先审后展；驳回为终态，不允许修改重提</p>
    </div>

    <ProTable
      :columns="columns"
      :filters="filters"
      :data="tableData"
      :total="total"
      :loading="loading"
      v-model:page="page"
      v-model:page-size="pageSize"
      row-key="id"
      :selection="false"
      :actions="[
        { label: '通过', type: 'success', action: 'approve' },
        { label: '驳回', action: 'reject', danger: true }
      ]"
      @filter-change="onFilterChange"
      @page-change="onPageChange"
      @action-click="({ row }) => openAudit(row)"
    >
      <template #reviewer="{ row }">
        <div class="user-cell">
          <div class="user-cell__avatar">{{ row.reviewerName?.[0] || '?' }}</div>
          <span>{{ row.reviewerName }}</span>
        </div>
      </template>
      <template #srcTitle="{ row }">
        <div class="src-cell" :title="row.srcTitle">{{ row.srcTitle || '-' }}</div>
      </template>
      <template #score="{ row }">
        <el-rate :model-value="Number(row.score) || 0" disabled :colors="['#B08A3C', '#B08A3C', '#B08A3C']" size="small" />
        <span class="score-num">{{ Number(row.score).toFixed(1) }}</span>
      </template>
      <template #tags="{ row }">
        <el-tag v-for="t in (row.tags || [])" :key="t" size="small" style="margin-right: 4px">{{ t }}</el-tag>
        <span v-if="!(row.tags || []).length" class="text-muted">-</span>
      </template>
      <template #status="{ row }">
        <el-tag size="small" :type="STATUS_MAP[row.status]?.tag">{{ STATUS_MAP[row.status]?.label || row.status }}</el-tag>
      </template>
    </ProTable>

    <!-- 审核弹窗 -->
    <el-dialog v-model="auditDialogVisible" title="评价审核" width="560px">
      <template v-if="currentRow">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="评价人">{{ currentRow.reviewerName }}</el-descriptions-item>
          <el-descriptions-item label="被评企业">{{ currentRow.companyName }}</el-descriptions-item>
          <el-descriptions-item label="关联信息">{{ currentRow.srcTitle || '-' }}</el-descriptions-item>
        </el-descriptions>

        <!-- 五维明细 -->
        <div class="dims" style="margin-top: 14px">
          <div class="dims__title">五维评分</div>
          <div v-for="d in DIMS" :key="d.key" class="dims__row">
            <span class="dims__label">{{ d.label }}</span>
            <el-rate :model-value="Number(currentRow.dims?.[d.key]) || 0" disabled size="small" />
            <span class="dims__val">{{ currentRow.dims?.[d.key] || 0 }}/5</span>
          </div>
        </div>

        <div v-if="(currentRow.tags || []).length" style="margin-top: 12px">
          <el-tag v-for="t in currentRow.tags" :key="t" size="small" style="margin-right: 6px">{{ t }}</el-tag>
        </div>

        <div v-if="currentRow.comment" class="comment" style="margin-top: 12px">
          <div class="dims__title">评价内容</div>
          <p>{{ currentRow.comment }}</p>
        </div>

        <el-alert
          v-if="currentRow.status === 'rejected' && currentRow.rejectReason"
          type="warning" :closable="false" style="margin-top: 12px"
          :title="'历史驳回理由：' + currentRow.rejectReason"
        />

        <el-input
          v-model="auditForm.note"
          type="textarea"
          :rows="3"
          placeholder="审核理由（驳回时必填）"
          style="margin-top: 16px"
        />
      </template>

      <template #footer>
        <el-button @click="auditDialogVisible = false" :disabled="auditLoading">取消</el-button>
        <el-button type="danger" :loading="auditLoading" @click="handleAudit(false)">驳回</el-button>
        <el-button type="primary" :loading="auditLoading" @click="handleAudit(true)">通过</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.review-audit-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.page-header {
  h2 { margin: 0; font-size: 20px; font-weight: 600; }
}

.page-desc {
  margin: $spacing-xs 0 0;
  font-size: 13px;
  color: $color-text-secondary;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: $spacing-sm;

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: $color-primary;
    color: #fff;
    font-size: 12px;
  }
}

.src-cell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.score-num {
  margin-left: 6px;
  font-weight: 700;
}

.text-muted { color: #999; }

.dims {
  &__title { font-size: 13px; font-weight: 600; margin-bottom: 8px; }
  &__row { display: flex; align-items: center; gap: 10px; padding: 5px 0; }
  &__label { flex: none; width: 88px; font-size: 12px; color: $color-text-secondary; }
  &__val { flex: none; width: 36px; text-align: right; font-size: 12px; }
}

.comment p {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.7;
}
</style>
