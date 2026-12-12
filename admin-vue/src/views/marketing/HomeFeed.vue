<script setup>
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'

/* ===== 栏目配置（冻结 v1.0 §5；Demo Mock，真实环境由 /api/admin/home-feed/config 下发） ===== */
const config = reactive({
  enabled: true,
  stayMs: 3200,
  windowHours: 24,
  fallbackDays: 7,
  autoRatio: 0.7,
  snapshotAt: '2026-12-12 09:30',
  typeVisible: { register: true, verify: true, entry: true, unlock: true, rebate: true, deal: true }
})

const TYPE_OPTIONS = [
  { k: 'register', label: '新注册' },
  { k: 'verify', label: '已认证' },
  { k: 'entry', label: '已入驻' },
  { k: 'unlock', label: '已解锁' },
  { k: 'rebate', label: '推广收益' },
  { k: 'deal', label: '成交签约' }
]

/* ===== 手动喜报种子（冻结 v1.0 §7 deal 类；Mock 内存态） ===== */
const manualList = ref([
  { id: 'HF-m1', kind: 'signed', actor: '赵**', org: '中建**', region: '成都市·武侯区', category: '房建总包', amount: '¥126万', time: '2026-12-12 09:48', pinned: true, status: 'on' },
  { id: 'HF-m2', kind: 'coop',   actor: '孙**', org: '华冶**', region: '成都市·金牛区', category: '钢材供应', amount: '¥18.6万', time: '2026-12-12 09:15', pinned: false, status: 'on' },
  { id: 'HF-m3', kind: 'signed', actor: '钱**', org: '城投**', region: '成都市', category: '市政分包', amount: '¥42.8万', time: '2026-12-12 08:00', pinned: false, status: 'on' },
  { id: 'HF-m4', kind: 'coop',   actor: '杨**', org: '锦里**', region: '成都市', category: '监理服务', amount: '¥6.8万', time: '2026-12-12 06:30', pinned: false, status: 'on' },
  { id: 'HF-m5', kind: 'signed', actor: '朱**', org: '川交**', region: '成都市', category: '道路养护', amount: '¥57万', time: '2026-12-12 05:30', pinned: false, status: 'on' },
  { id: 'HF-m6', kind: 'coop',   actor: '沈**', org: '渝建**', region: '重庆市', category: '混凝土供应', amount: '¥9.2万', time: '2026-12-12 03:00', pinned: false, status: 'on' },
  { id: 'HF-m7', kind: 'signed', actor: '韩**', org: '曙光**', region: '成都市', category: '机电安装', amount: '¥35万', time: '2026-12-06 14:00', pinned: false, status: 'off' }
])

/* ===== 自动事件预览（只读：注册/认证/入驻/解锁/返佣，系统统计不可编辑） ===== */
const autoPreview = ref([
  { type: 'register', actor: '王**', title: '完成注册并开通账号', time: '2026-12-12 09:52', source: '系统统计' },
  { type: 'unlock',  actor: '张**', title: '解锁「天府新区商混采购需求」联系方式（120 积分）', time: '2026-12-12 09:45', source: '系统统计' },
  { type: 'verify',   actor: '李**', title: '完成实名认证 · 平台已核验', time: '2026-12-12 09:25', source: '系统统计' },
  { type: 'entry',    actor: '蜀建**', title: '成功入驻平台 · 建筑工程类', time: '2026-12-12 09:10', source: '系统统计' },
  { type: 'rebate',  actor: '刘**', title: '获得一级推广佣金 ¥86.40', time: '2026-12-12 09:06', source: '系统统计' },
  { type: 'register', actor: '周**', title: '完成注册并开通账号', time: '2026-12-12 09:00', source: '系统统计' },
  { type: 'verify',  actor: '何**', org: '蓉信**', title: '企业认证通过', time: '2026-12-12 08:12', source: '系统统计' },
  { type: 'entry',   actor: '蓉信**', title: '成功入驻平台 · 工程咨询类', time: '2026-12-12 07:36', source: '系统统计' },
  { type: 'unlock',  actor: '许**', title: '解锁「一级注册建造师求职简历」联系方式（200 积分）', time: '2026-12-12 07:00', source: '系统统计' },
  { type: 'rebate',  actor: '曹**', title: '获得二级推广佣金 ¥32.50', time: '2026-12-12 05:00', source: '系统统计' }
])

/* ===== 新增 / 编辑弹窗 ===== */
const dialogVisible = ref(false)
const editingId = ref(null)
const emptyForm = { kind: 'signed', actor: '', org: '', region: '', category: '', amount: '', time: '', pinned: false, status: 'on' }
const form = reactive({ ...emptyForm })

function openCreate() {
  editingId.value = null
  Object.assign(form, emptyForm)
  dialogVisible.value = true
}
function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, { kind: row.kind, actor: row.actor, org: row.org, region: row.region, category: row.category, amount: row.amount, time: row.time, pinned: row.pinned, status: row.status })
  dialogVisible.value = true
}
function saveForm() {
  if (!form.actor.trim()) { ElMessage.warning('请填写脱敏昵称'); return }
  if (!form.amount.trim()) { ElMessage.warning('金额必填，不留空'); return }
  if (!form.time.trim()) { ElMessage.warning('请选择事件时间'); return }
  const payload = {
    id: editingId.value || 'HF-m' + Date.now(),
    kind: form.kind, actor: form.actor.trim(), org: form.org.trim(),
    region: form.region.trim(), category: form.category.trim(),
    amount: form.amount.trim(), time: form.time.trim(),
    pinned: form.pinned, status: form.status
  }
  if (editingId.value) {
    const i = manualList.value.findIndex(x => x.id === editingId.value)
    if (i > -1) manualList.value[i] = payload
    ElMessage.success('喜报已更新')
  } else {
    manualList.value.unshift(payload)
    ElMessage.success('喜报已加入待展示池')
  }
  dialogVisible.value = false
}

function removeRow(row) {
  manualList.value = manualList.value.filter(x => x.id !== row.id)
  ElMessage.success('已删除')
}
function togglePin(row) { row.pinned = !row.pinned; ElMessage.success(row.pinned ? '已置顶' : '已取消置顶') }
function toggleStatus(row) { row.status = row.status === 'on' ? 'off' : 'on'; ElMessage.success(row.status === 'on' ? '已上架' : '已下架') }

/* ===== 模拟 30 分钟聚合刷新 ===== */
function refreshAggregate() {
  config.snapshotAt = new Date().toLocaleString('zh-CN', { hour12: false })
  ElMessage.success('已模拟一次 30 分钟聚合，快照已刷新')
}

const KIND_LABEL = { signed: '已签约', coop: '达成合作' }
const TYPE_TAG = Object.fromEntries(TYPE_OPTIONS.map(t => [t.k, t.label]))
</script>

<template>
  <div class="home-feed-page">
    <div class="page-header">
      <h2>首页动态管理</h2>
      <p class="page-desc">App 首页「实时入驻/成交动态」播报栏目：自动事件系统统计，成交/签约喜报由运营手动录入；Mock 演示，不写真实记录</p>
    </div>

    <!-- 栏目设置 -->
    <el-card shadow="never" class="cfg-card">
      <template #header><span class="card-title">栏目设置</span></template>
      <el-form label-width="96px">
        <el-form-item label="栏目总开关">
          <el-switch v-model="config.enabled" active-text="显示栏目" />
        </el-form-item>
        <el-form-item label="停留时长">
          <el-input-number v-model="config.stayMs" :min="2400" :max="5000" :step="200" />
          <span class="hint">ms（单条停留，默认 3200）</span>
        </el-form-item>
        <el-form-item label="时间窗">
          <el-input-number v-model="config.windowHours" :min="6" :max="72" /> 小时
          <span class="hint">，不足回补</span>
          <el-input-number v-model="config.fallbackDays" :min="1" :max="30" style="margin-left:12px" /> 天
        </el-form-item>
        <el-form-item label="自动:手动">
          <el-input-number v-model="config.autoRatio" :min="0" :max="1" :step="0.1" :precision="1" />
          <span class="hint">自动事件占比（默认 0.7）</span>
        </el-form-item>
        <el-form-item label="类型可见性">
          <el-checkbox-group v-model="config.typeVisible">
            <el-checkbox v-for="t in TYPE_OPTIONS" :key="t.k" :value="t.k" :label="t.k">{{ t.label }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item label="聚合快照">
          <el-button type="primary" @click="refreshAggregate">立即刷新聚合</el-button>
          <span class="hint">最近更新：{{ config.snapshotAt }}（每 30 分钟自动统计）</span>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 手动喜报管理 -->
    <el-card shadow="never" class="list-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">手动喜报管理（成交 / 签约）</span>
          <el-button type="primary" size="small" @click="openCreate">新增喜报</el-button>
        </div>
      </template>
      <el-table :data="manualList" size="small" border>
        <el-table-column label="类型" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="row.kind === 'signed' ? 'success' : 'warning'">{{ KIND_LABEL[row.kind] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="actor" label="脱敏昵称" width="90" />
        <el-table-column prop="org" label="脱敏企业" width="100" />
        <el-table-column prop="category" label="品类" width="110" />
        <el-table-column prop="amount" label="金额" width="90" />
        <el-table-column prop="time" label="事件时间" width="150" />
        <el-table-column label="置顶" width="70">
          <template #default="{ row }">
            <el-button link size="small" @click="togglePin(row)">{{ row.pinned ? '取消置顶' : '置顶' }}</el-button>
          </template>
        </el-table-column>
        <el-table-column label="上下架" width="80">
          <template #default="{ row }">
            <el-switch :model-value="row.status === 'on'" @change="toggleStatus(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130">
          <template #default="{ row }">
            <el-button link size="small" type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link size="small" type="danger" @click="removeRow(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 自动事件预览（只读） -->
    <el-card shadow="never" class="list-card">
      <template #header><span class="card-title">自动事件预览（系统统计，仅预览不可编辑）</span></template>
      <el-table :data="autoPreview" size="small" border>
        <el-table-column label="类型" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ TYPE_TAG[row.type] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="actor" label="脱敏昵称" width="90" />
        <el-table-column prop="title" label="事件" min-width="260" />
        <el-table-column prop="time" label="时间" width="150" />
        <el-table-column prop="source" label="来源" width="100" />
      </el-table>
    </el-card>

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog v-model="dialogVisible" title="编辑喜报" width="480px">
      <el-form label-width="80px">
        <el-form-item label="类型">
          <el-radio-group v-model="form.kind">
            <el-radio value="signed">成功签约</el-radio>
            <el-radio value="coop">达成合作</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="脱敏昵称"><el-input v-model="form.actor" placeholder="如：赵**" /></el-form-item>
        <el-form-item label="脱敏企业"><el-input v-model="form.org" placeholder="如：中建**（可空）" /></el-form-item>
        <el-form-item label="地区"><el-input v-model="form.region" placeholder="如：成都市·武侯区" /></el-form-item>
        <el-form-item label="品类"><el-input v-model="form.category" placeholder="如：房建总包 / 钢材供应" /></el-form-item>
        <el-form-item label="金额"><el-input v-model="form.amount" placeholder="必填，如 ¥126万 / ¥86.40" /></el-form-item>
        <el-form-item label="事件时间"><el-input v-model="form.time" placeholder="2026-12-12 09:48" /></el-form-item>
        <el-form-item label="置顶"><el-switch v-model="form.pinned" /></el-form-item>
        <el-form-item label="上架"><el-switch v-model="form.status" active-value="on" inactive-value="off" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.home-feed-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.cfg-card, .list-card { background: $color-bg-container; border: 1px solid $color-border; border-radius: $radius-md; }
.card-title { font-weight: 600; }
.card-head { display: flex; align-items: center; justify-content: space-between; }
.hint { margin-left: 8px; font-size: 12px; color: $color-text-secondary; }
</style>
