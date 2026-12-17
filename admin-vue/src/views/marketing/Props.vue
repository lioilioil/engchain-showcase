<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

const props = ref([
  { id: 'p1', name: '信息置顶', price: 50, unit: '元/7天', desc: '广场排序置前 + 金色置顶标识，会员中心购买' },
  { id: 'p2', name: '定向推送', price: 50, unit: '元/次', desc: '按画像人群定向推送，30 天有效，会员中心购买' },
  { id: 'p3', name: '按条加量', price: 100, unit: '元/条', desc: '订阅月额度外加发，30 天批次有效，会员中心购买' }
])

function handleEdit(item) {
  ElMessage.info(`编辑 ${item.name}`)
}
</script>

<template>
  <div class="props-page">
    <div class="page-header">
      <h2>付费 SKU 管理</h2>
      <p class="page-desc">会员中心内独立付费 SKU 配置（信息置顶 / 定向推送 / 按条加量）</p>
    </div>
    <div class="props-grid">
      <div v-for="item in props" :key="item.id" class="prop-card">
        <div class="prop-card__name">{{ item.name }}</div>
        <div class="prop-card__price">¥{{ item.price }} <span class="prop-card__unit">{{ item.unit }}</span></div>
        <div class="prop-card__desc">{{ item.desc }}</div>
        <el-button size="small" type="primary" link @click="handleEdit(item)">编辑</el-button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.props-page { display: flex; flex-direction: column; gap: $spacing-lg; }
.page-header h2 { margin: 0; font-size: 20px; font-weight: 600; }
.page-desc { margin: $spacing-xs 0 0; font-size: 13px; color: $color-text-secondary; }
.props-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: $spacing-md; }
.prop-card { padding: $spacing-lg; background: $color-bg-container; border: 1px solid $color-border; border-radius: $radius-md;
  &__name { font-weight: 500; margin-bottom: $spacing-sm; }
  &__price { font-size: 20px; font-weight: 700; color: $color-primary; margin-bottom: $spacing-xs; }
  &__unit { font-size: 12px; font-weight: 400; color: $color-text-secondary; }
  &__desc { font-size: 13px; color: $color-text-secondary; margin-bottom: $spacing-sm; }
}
</style>
