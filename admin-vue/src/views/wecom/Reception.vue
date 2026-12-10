<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { listReceptionQueue, STAGE, BIND, INTENT, SOURCE } from '@/api/mock/wecom'

const queue = ref(listReceptionQueue())
const currentId = ref(queue.value[0]?.id || '')
const activeStage = ref('all')
const note = ref('')

const counts = computed(() => {
  const c = { all: queue.value.length, pending: 0, following: 0, hot: 0, asleep: 0 }
  queue.value.forEach(q => { c[q.stage] = (c[q.stage] || 0) + 1 })
  return c
})

const filtered = computed(() =>
  activeStage.value === 'all' ? queue.value : queue.value.filter(q => q.stage === activeStage.value)
)
const current = computed(() => queue.value.find(q => q.id === currentId.value) || null)

const FILTERS = [
  { k: 'all', label: '全部' },
  { k: 'pending', label: '待接待' },
  { k: 'following', label: '跟进中' },
  { k: 'hot', label: '已升级' },
  { k: 'asleep', label: '沉睡' }
]

function takeOver() {
  if (!current.value) return
  current.value.stage = 'following'
  ElMessage.success('已登记并接手跟进（Mock 演示，已留痕）')
}
function upgrade() {
  if (!current.value) return
  current.value.stage = 'hot'
  ElMessage.success('已标记高意向并升级转交专人（Mock 演示）')
}
function wake(q) {
  ElMessage.success(`已向「${q.name}」发起沉睡唤醒触达（Mock）`)
}
</script>

<template>
  <div class="reception-page">
    <div class="rp-head">
      <h2>接待队列</h2>
      <div class="rp-sub">来自不同场景的咨询汇入同一视图；首接登记后接手推进，高意向标记升级、转交专人。演示数据不接真实后端。</div>
    </div>

    <div class="rp-layout">
      <div class="rp-left">
        <div class="rp-filters">
          <button v-for="f in FILTERS" :key="f.k" class="chip" :class="{ active: activeStage === f.k }" @click="activeStage = f.k">
            {{ f.label }}<span class="n">{{ counts[f.k] }}</span>
          </button>
        </div>

        <div class="rp-list">
          <div
            v-for="q in filtered"
            :key="q.id"
            class="rp-item"
            :class="{ active: currentId === q.id }"
            @click="currentId = q.id"
          >
            <div class="ri-top">
              <span class="ri-name">{{ q.name }}</span>
              <span class="ri-tag" :class="'stage-' + q.stage">{{ STAGE[q.stage].label }}</span>
            </div>
            <div class="ri-preview">{{ q.preview }}</div>
            <div class="ri-meta">{{ q.region }} · {{ SOURCE[q.source] }} · {{ q.time }}</div>
          </div>
          <div v-if="!filtered.length" class="panel-empty">当前筛选下暂无接待客户</div>
        </div>
      </div>

      <div class="rp-right">
        <div v-if="!current" class="panel-empty">从左侧选择一位客户查看接待详情与首接登记</div>
        <template v-else>
          <div class="rp-detail">
            <div class="rd-name">{{ current.name }}</div>
            <div class="rd-sub">外部联系人 · 归属：{{ current.owner }} · 绑定：{{ BIND[current.bind].label }}</div>

            <div class="rd-grid">
              <div class="rd-row"><span class="k">地区</span><span class="v">{{ current.region }}</span></div>
              <div class="rd-row"><span class="k">意向品类</span><span class="v">{{ current.intentCat }}</span></div>
              <div class="rd-row"><span class="k">手机（脱敏）</span><span class="v">{{ current.mobile }}</span></div>
              <div class="rd-row"><span class="k">意向档</span><span class="v">{{ INTENT[current.intent].label }}</span></div>
            </div>

            <div class="rd-block">
              <div class="rd-cap">诉求预览</div>
              <div class="rd-note">{{ current.preview }}</div>
            </div>
            <div class="rd-block">
              <div class="rd-cap">跟进备注</div>
              <div class="rd-note">{{ current.note }}</div>
            </div>

            <div class="rd-block" v-if="current.sent && current.sent.length">
              <div class="rd-cap">已发送记录</div>
              <div v-for="(s, i) in current.sent" :key="i" class="sent-item">
                <div class="si-ico">{{ s.t.slice(0, 1) }}</div>
                <div class="si-main">
                  <div class="si-name">{{ s.name }}</div>
                  <div class="si-meta">已发送卡片 / 素材 · {{ s.time }}</div>
                </div>
              </div>
            </div>

            <div class="rd-block">
              <div class="rd-cap">诉求备注（首接登记）</div>
              <textarea v-model="note" rows="3" class="rd-input" placeholder="补充本次接待要点，脱敏填写，勿留报价与联系方式"></textarea>
            </div>

            <div class="rd-actions">
              <button class="btn-ghost" @click="upgrade">升级转交专人</button>
              <button class="btn-primary" @click="takeOver">登记并接手</button>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.reception-page { padding: 24px; min-height: 100%; }
.rp-head h2 { font-size: 18px; font-weight: 600; color: $color-text-primary; }
.rp-sub { margin-top: 6px; font-size: 12.5px; color: $color-text-placeholder; }

.rp-layout { display: flex; gap: 18px; margin-top: 20px; min-height: calc(100vh - 130px); }
.rp-left { width: 300px; flex: none; display: flex; flex-direction: column; gap: 14px; }
.rp-filters { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: 9px; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; display: flex; gap: 6px; }
.chip.active { background: #EAF2FE; border-color: #267EF0; color: #267EF0; }
.chip .n { color: $color-text-placeholder; font-size: 12px; }
.rp-list { display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.rp-item { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.rp-item.active { border-color: #267EF0; background: #EAF2FE; }
.ri-top { display: flex; justify-content: space-between; align-items: center; }
.ri-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.ri-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; }
.ri-tag.stage-hot { background: #e9f6ee; color: #1f9d3f; }
.ri-tag.stage-following { background: #EAF2FE; color: #267EF0; }
.ri-tag.stage-pending { background: #fdf0e3; color: #E8811F; }
.ri-tag.stage-asleep { color: $color-text-placeholder; background: $color-info-bg; }
.ri-preview { margin-top: 6px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.ri-meta { margin-top: 6px; font-size: 11.5px; color: $color-text-placeholder; }

.rp-right { flex: 1; min-width: 0; background: #fff; border: 1px solid $color-border-light; border-radius: 16px; overflow: hidden; }
.rp-detail { padding: 22px; }
.rd-name { font-size: 18px; font-weight: 700; color: $color-text-primary; }
.rd-sub { margin-top: 5px; font-size: 12.5px; color: $color-text-placeholder; }
.rd-grid { margin-top: 18px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.rd-row { display: flex; justify-content: space-between; font-size: 13px; background: $color-info-bg; border-radius: 9px; padding: 10px 12px; }
.rd-row .k { color: $color-text-placeholder; }
.rd-row .v { color: $color-text-regular; }
.rd-block { margin-top: 18px; }
.rd-cap { font-size: 13px; color: $color-text-regular; margin-bottom: 8px; }
.rd-note { font-size: 13px; color: $color-text-regular; line-height: 1.6; }
.sent-item { display: flex; gap: 10px; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px; margin-bottom: 8px; }
.si-ico { width: 34px; height: 34px; border-radius: 9px; background: #F1F2F4; color: #5a6068; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.si-name { font-size: 13px; color: $color-text-primary; }
.si-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.rd-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 10px 12px; font-size: 13px; font-family: inherit; resize: vertical; outline: none; }
.rd-input:focus { border-color: #267EF0; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.rd-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.btn-ghost { border: 1px solid $color-border; color: $color-text-regular; background: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary { border: none; background: #267EF0; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }
</style>
