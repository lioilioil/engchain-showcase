<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import ProTable from '@/components/ProTable/index.vue'
import api from '@/api'
import { ElMessage } from 'element-plus'

const router = useRouter()

const STATUS_MAP = {
  pending: { label: '待复核', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'danger' }
}

const columns = [
  { prop: 'name', label: '申请人', width: 110 },
  { prop: 'company', label: '企业/机构', minWidth: 200 },
  { prop: 'identity', label: '身份类型', width: 130, slot: 'identity' },
  { prop: 'mobile', label: '手机号', width: 130 },
  { prop: 'submittedAt', label: '提交时间', width: 160, formatter: (row) => row.submittedAt ? formatTime(row.submittedAt) : '-' },
  { prop: 'reviewDueAt', label: '复核截止', width: 160, formatter: (row) => row.reviewDueAt ? formatTime(row.reviewDueAt) : '-' },
  { prop: 'closeDueAt', label: '冷静期截止', width: 160, formatter: (row) => row.closeDueAt ? formatTime(row.closeDueAt) : '-' },
  { prop: 'status', label: '状态', width: 100, slot: 'status' }
]

function formatTime(ts) {
  if (!ts) return '-'
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

const loading = ref(false)
const allData = ref([])
const tableData = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)

const auditDialogVisible = ref(false)
const currentRow = ref(null)
const auditForm = ref({ reason: '' })
const auditLoading = ref(false)

async function loadData() {
  loading.value = true
  try {
    const list = await api.close.list()
    allData.value = list || []
    applyFilter()
  } finally {
    loading.value = false
  }
}

function applyFilter() {
  total.value = allData.value.length
  const start = (page.value - 1) * pageSize.value
  tableData.value = allData.value.slice(start, start + pageSize.value)
}

function onPageChange({ page: p, pageSize: ps }) {
  page.value = p
  pageSize.value = ps
  applyFilter()
}

function openAudit(row) {
  currentRow.value = row
  auditForm.value = { reason: '' }
  auditDialogVisible.value = true
}

async function handleAudit(passed) {
  if (!currentRow.value) return
  if (!passed && !auditForm.value.reason.trim()) {
    ElMessage.warning('驳回时请填写驳回原因')
    return
  }
  auditLoading.value = true
  try {
    await api.close.review(currentRow.value.id, passed ? 'approve' : 'reject', auditForm.value.reason.trim(), '平台管理员')
    ElMessage.success(passed ? '已通过注销复核' : '已驳回注销申请')
    auditDialogVisible.value = false
    await loadData()
  } finally {
    auditLoading.value = false
  }
}

onMounted(loadData)
</script>

<template>
  <div class="close-review-page">
    <div class="page-header">
      <div>
        <h2>注销审核</h2>
        <p class="page-desc">账号注销申请复核：通过后待 7 天冷静期满执行真实注销；驳回需填写原因，账号恢复正常使用。</p>
      </div>
    </div>

    <ProTable
      :columns="columns"
      :actions="[
        { label: '复核', type: 'primary', action: 'audit', if: (row) => row.status === 'pending' },
        { label: '查看', action: 'view', if: (row) => row.status !== 'pending' }
      ]"
      :data="tableData"
      :total="total"
      :loading="loading"
      v-model:page="page"
      v-model:page-size="pageSize"
      row-key="id"
      @page-change="onPageChange"
      @action-click="({ action, row }) => { const a = (action && action.action) || action; if (a === 'audit' || a === 'view') openAudit(row); }"
    >
      <template #identity="{ row }">
        <el-tag size="small" effect="plain">{{ row.identity || '-' }}</el-tag>
      </template>
      <template #status="{ row }">
        <el-tag size="small" :type="(STATUS_MAP[row.status] || {}).type || 'info'">
          {{ (STATUS_MAP[row.status] || {}).label || row.status }}
        </el-tag>
      </template>
    </ProTable>

    <el-dialog v-model="auditDialogVisible" title="注销复核" width="520px">
      <template v-if="currentRow">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="申请人">{{ currentRow.name }}</el-descriptions-item>
          <el-descriptions-item label="企业/机构">{{ currentRow.company || '—' }}</el-descriptions-item>
          <el-descriptions-item label="身份类型">{{ currentRow.identity || '—' }}</el-descriptions-item>
          <el-descriptions-item label="手机号">{{ currentRow.mobile || '—' }}</el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ formatTime(currentRow.submittedAt) }}</el-descriptions-item>
          <el-descriptions-item label="复核截止">{{ formatTime(currentRow.reviewDueAt) }}</el-descriptions-item>
          <el-descriptions-item label="冷静期截止">{{ formatTime(currentRow.closeDueAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="issue-block" v-if="currentRow.issues && currentRow.issues.length">
          <div class="issue-title">提交时未结事项</div>
          <div class="issue-item" v-for="it in currentRow.issues" :key="it.key">
            <span class="issue-label">{{ it.label }}</span>
            <span class="issue-detail">{{ it.detail }}</span>
          </div>
        </div>

        <el-input
          v-if="currentRow.status === 'pending'"
          v-model="auditForm.reason"
          type="textarea"
          :rows="3"
          placeholder="驳回原因（驳回时必填）"
          style="margin-top: 16px"
        />
        <div class="reject-reason" v-if="currentRow.status === 'rejected'">
          驳回原因：{{ currentRow.rejectReason || '—' }}
        </div>
      </template>
      <template #footer>
        <el-button @click="auditDialogVisible = false" :disabled="auditLoading">取消</el-button>
        <el-button v-if="currentRow && currentRow.status === 'pending'" type="danger" :loading="auditLoading" @click="handleAudit(false)">驳回</el-button>
        <el-button v-if="currentRow && currentRow.status === 'pending'" type="primary" :loading="auditLoading" @click="handleAudit(true)">通过</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.close-review-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.page-header {
  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
  }
}

.page-desc {
  margin: $spacing-xs 0 0;
  font-size: 13px;
  color: $color-text-secondary;
}

.issue-block {
  margin-top: 16px;
  padding: 12px;
  background: $color-bg-hover;
  border-radius: 8px;
}

.issue-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}

.issue-item {
  display: flex;
  gap: 10px;
  font-size: 12.5px;
  line-height: 1.6;
  padding: 4px 0;
}

.issue-label {
  flex: none;
  font-weight: 600;
  color: $color-text-primary;
  min-width: 130px;
}

.issue-detail {
  color: $color-text-secondary;
}

.reject-reason {
  margin-top: 16px;
  font-size: 13px;
  color: $color-text-secondary;
  line-height: 1.6;
}
</style>
