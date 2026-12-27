<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import ProTable from '@/components/ProTable/index.vue'
import { listMaterials } from '@/api/mock/wecom'

const AUDIENCE_MAP = {
  all: '全部客户', supplier: '供方客户', buyer: '需方客户', hot: '高意向客户', asleep: '沉睡客户'
}
const SEND_STATUS = {
  sent: { label: '已发送', type: 'success' },
  scheduled: { label: '定时发送', type: 'warning' }
}
const MOMENT_CAT = {
  endorsement: '平台背书', news: '行业资讯', supply: '供需播报', feature: '功能引导'
}

// ===== 群发已发记录（Mock）=====
const seedBroadcast = [
  { id: 'B1', audience: 'all', content: '平台近期新增一批本地建材供方与工程需求，欢迎顾问陪同客户查看受控详情。', material: '平台品牌介绍海报', mode: '群发', status: 'sent', createdAt: '2026-12-08 10:00' },
  { id: 'B2', audience: 'hot', content: '近期匹配到与您品类相关的采购项目，可联系平台顾问获取完整供需信息。', material: '建材供需沟通话术模板', mode: '群发', status: 'sent', createdAt: '2026-12-07 15:30' },
  { id: 'B3', audience: 'asleep', content: '许久未联系，平台新增供需与撮合动态，欢迎回 App 查看最新匹配。', material: '新客户欢迎语话术', mode: '群发', status: 'scheduled', createdAt: '2026-12-09 09:00' },
  { id: 'B4', audience: 'supplier', content: '入驻资料清单已更新，可对照准备企业与资质材料，顾问可协助代录。', material: '供方资料清单模板', mode: '群发', status: 'sent', createdAt: '2026-12-06 11:20' }
]

// ===== 朋友圈已发动态（Mock，脱敏）=====
const seedMoments = [
  { id: 'P1', cat: 'endorsement', author: '林顾问', content: '平台认证企业与工程师持续入驻，供需双向核验，撮合过程信息脱敏、交易回受控流程。', likes: 18, comments: 3, createdAt: '2026-12-08 09:12' },
  { id: 'P2', cat: 'news', author: '林顾问', content: '近期本地建材与工程材料行情概览（公开资讯，非具体报价），供供需双方参考方向。', likes: 12, comments: 1, createdAt: '2026-12-07 17:40' },
  { id: 'P3', cat: 'supply', author: '林顾问', content: '新增一则工程需求与一则建材供方信息，详情与联系方式需在 App 受控页查看对接。', likes: 25, comments: 6, createdAt: '2026-12-07 10:05' },
  { id: 'P4', cat: 'feature', author: '林顾问', content: '发布供需、完善资料过程中如有卡点，可联系专属顾问协助代录与补充。', likes: 9, comments: 2, createdAt: '2026-12-06 14:22' },
  { id: 'P5', cat: 'endorsement', author: '林顾问', content: '平台合规撮合：资质分层核验、比价免费、解锁后再联系，避免私下跳单。', likes: 21, comments: 4, createdAt: '2026-12-05 16:48' }
]

const activeTab = ref('broadcast')

// 可附带素材：仅素材库中已审核通过的物料（先审后发，待审核/驳回不可选）
const materialOptions = computed(() =>
  listMaterials().filter(m => m.status === '已审核').map(m => ({ value: m.name, label: m.name }))
)

// 群发记录
const broadcastList = ref(seedBroadcast)
const bColumns = [
  { prop: 'audience', label: '受众', width: 110, formatter: r => AUDIENCE_MAP[r.audience] },
  { prop: 'content', label: '群发内容', minWidth: 280, slot: 'content' },
  { prop: 'material', label: '附带素材', minWidth: 150 },
  { prop: 'status', label: '状态', width: 100, formatter: r => ({ text: SEND_STATUS[r.status].label, type: SEND_STATUS[r.status].type }) },
  { prop: 'createdAt', label: '时间', width: 150 }
]

// 编排表单
const form = ref({ audience: 'all', material: '', content: '', mode: 'sent' })
function submitBroadcast() {
  if (!form.value.content.trim()) { ElMessage.warning('请填写群发内容'); return }
  broadcastList.value.unshift({
    id: 'B' + Date.now(), mode: '群发', status: form.value.mode,
  createdAt: new Date().toLocaleString('zh-CN', { hour12: false }), ...form.value
  })
  form.value = { audience: 'all', material: '', content: '', mode: 'sent' }
  ElMessage.success('群发已排入发送队列（Mock 演示）')
}

// 朋友圈按类别筛选
const momentFilter = ref('all')
const filteredMoments = computed(() => momentFilter.value === 'all'
  ? seedMoments : seedMoments.filter(m => m.cat === momentFilter.value))
</script>

<template>
  <div class="broadcast-page">
    <div class="page-header">
      <div>
        <h2>群发 / 朋友圈演示</h2>
        <p class="page-desc">面向客户的群发编排与朋友圈动态记录；内容脱敏，不含报价与联系方式（Mock 演示）</p>
      </div>
    </div>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="群发通知" name="broadcast" />
      <el-tab-pane label="朋友圈动态" name="moments" />
    </el-tabs>

    <!-- 群发编排 + 记录 -->
    <div v-if="activeTab === 'broadcast'" class="bc-wrap">
      <div class="bc-compose">
        <h3>群发编排</h3>
        <el-form label-width="84px">
          <el-form-item label="目标受众">
            <el-select v-model="form.audience" style="width: 100%">
              <el-option v-for="(label, v) in AUDIENCE_MAP" :key="v" :label="label" :value="v" />
            </el-select>
          </el-form-item>
          <el-form-item label="附带素材">
            <el-select v-model="form.material" clearable placeholder="引用素材库中已通过的素材（可空）" style="width: 100%">
              <el-option v-for="o in materialOptions" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="群发内容">
            <el-input v-model="form.content" type="textarea" :rows="4" placeholder="脱敏文案，引导客户回 App 受控页查看详情" />
          </el-form-item>
          <el-form-item label="发送方式">
            <el-radio-group v-model="form.mode">
              <el-radio value="sent">立即发送</el-radio>
              <el-radio value="scheduled">定时发送</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-form>
        <el-button type="primary" @click="submitBroadcast">提交发送</el-button>
      </div>

      <div class="bc-list">
        <ProTable
          :columns="bColumns"
          :data="broadcastList"
          :total="broadcastList.length"
          row-key="id"
          :show-download-csv="false"
          :show-column-setting="false"
          empty-description="暂无群发记录"
        >
          <template #content="{ row }">
            <div class="bc-content">{{ row.content }}</div>
          </template>
        </ProTable>
      </div>
    </div>

    <!-- 朋友圈动态 -->
    <div v-else class="moments-wrap">
      <div class="moment-filter">
        <el-radio-group v-model="momentFilter">
          <el-radio-button value="all">全部</el-radio-button>
          <el-radio-button v-for="(label, v) in MOMENT_CAT" :key="v" :value="v">{{ label }}</el-radio-button>
        </el-radio-group>
      </div>
      <div class="moment-grid">
        <div v-for="m in filteredMoments" :key="m.id" class="moment-card">
          <div class="moment-card__head">
            <div class="moment-card__avatar">{{ m.author.slice(0, 1) }}</div>
            <div class="moment-card__meta">
              <div class="moment-card__author">{{ m.author }}</div>
              <div class="moment-card__time">{{ m.createdAt }}</div>
            </div>
            <el-tag size="small" type="plain">{{ MOMENT_CAT[m.cat] }}</el-tag>
          </div>
          <div class="moment-card__body">{{ m.content }}</div>
          <div class="moment-card__foot">
            <span>👍 {{ m.likes }}</span>
            <span>💬 {{ m.comments }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.broadcast-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.bc-wrap { display: grid; grid-template-columns: 360px 1fr; gap: $spacing-md; }
.bc-compose {
  padding: $spacing-lg; background: $color-bg-container;
  border: 1px solid $color-border; border-radius: $radius-md;
  h3 { margin: 0 0 $spacing-md; font-size: 15px; font-weight: 600; }
}
.bc-content { font-size: 13px; color: $color-text-regular; line-height: 1.6; }
.moment-filter { margin-bottom: $spacing-md; }
.moment-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: $spacing-md; }
.moment-card {
  padding: $spacing-lg; background: $color-bg-container;
  border: 1px solid $color-border; border-radius: $radius-md;
  &__head { display: flex; align-items: center; gap: $spacing-sm; }
  &__avatar {
    width: 34px; height: 34px; border-radius: 50%; background: $color-primary;
    color: #fff; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center; flex: none;
  }
  &__meta { flex: 1; }
  &__author { font-weight: 500; color: $color-text-primary; }
  &__time { font-size: 12px; color: $color-text-secondary; }
  &__body { margin: $spacing-md 0; font-size: 13px; color: $color-text-regular; line-height: 1.7; }
  &__foot { display: flex; gap: $spacing-lg; font-size: 12px; color: $color-text-secondary; }
}
</style>
