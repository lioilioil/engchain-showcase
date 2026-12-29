<script setup>
import { computed, ref } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import { ElMessage } from 'element-plus'
import WecomModal from '@/components/wecom/WecomModal.vue'

const store = useWecomStore()

const props = defineProps({
  context: { type: String, default: 'workbench' }
})
const isToolbar = computed(() => props.context === 'toolbar-single' || props.context === 'toolbar-group')

const channels = computed(() => store.channels)
const distributors = computed(() => store.distributors)

function onOrigin() {
  ElMessage.info('渠道活码 / 入口为演示占位，真实建码属后台配置（Mock）')
}

// GAP-3 分销对账演示面板：仅展示层级、归因线索与对账状态；收益金额与回款明细回 App，私域不报金额承诺
const settleTarget = ref(null)
function openSettle(d) {
  if (d.status === 'closed') {
    ElMessage.warning('该推广者已暂停 / 终止，团队与对账入口已关闭（Mock）')
    return
  }
  settleTarget.value = d
}
function closeSettle() { settleTarget.value = null }
function goAppSettle() {
  ElMessage.info('收益明细、对账金额与回款在 App 工作台办理（Mock 演示 · 私域不展示金额与成交承诺）')
}

// R-11 推广素材包：取用素材库已审核脱敏物料，随渠道码 / 素材包转发；真实素材审核与下发归后台
const approvedMaterials = computed(() => store.materials.filter(m => m.status === '已审核'))
function takeMaterial(m) {
  ElMessage.success(`已取用「${m.name}」，随渠道码 / 素材包转发给推广者（Mock 演示，不真实推送）`)
}
</script>

<template>
  <div class="channel-pane">
    <div class="panel-head">
      <div class="p-logo" style="background:var(--wm-bg-soft);color:var(--wm-gray-text)">码</div>
      <div class="p-title">渠道与分销入口演示</div>
    </div>

    <div class="sec-cap">普通渠道码（来源归因）</div>
    <div class="channel-grid">
      <div v-for="c in channels" :key="c.name" class="channel-card" @click="onOrigin">
        <div class="cc-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="c.ico" /></svg>
        </div>
        <div>
          <div class="cc-name">{{ c.name }}</div>
          <div class="cc-src">{{ c.src }}</div>
        </div>
      </div>
    </div>

    <div class="sec-cap">分销分层（合伙人 / 推广者 / 省代）</div>
    <div class="dist-grid">
      <div v-for="d in distributors" :key="d.id" class="dist-card" :class="{ closed: d.status === 'closed' }">
        <div class="dc-head">
          <span class="dc-name">{{ d.name }}</span>
          <span class="dc-status" :class="d.status === 'closed' ? 'st-closed' : 'st-active'">
            {{ d.status === 'closed' ? '已暂停 / 终止' : '可操作' }}
          </span>
        </div>
        <div class="dc-desc">{{ d.desc }}</div>
        <div class="dc-apps">
          <span v-for="a in d.apps" :key="a" class="dc-app">{{ a }}</span>
          <span v-if="!d.apps.length" class="dc-app none">无可用操作入口</span>
        </div>
        <div v-if="d.status !== 'closed'" class="dc-summary">
          <span>层级：{{ d.subLevel }}</span>
          <span>归因线索：{{ d.leadsAttributed }} 条</span>
          <span class="dc-settle" :class="'st-' + d.settleStatus">{{ d.settleStatus }}</span>
        </div>
        <div class="dc-note">{{ d.note }}</div>
        <button class="dc-btn" type="button" :disabled="d.status === 'closed'" @click="openSettle(d)">
          {{ d.status === 'closed' ? '入口已关闭' : '查看对账概览 / 素材包' }}
        </button>
      </div>
    </div>

    <WecomModal :scope="isToolbar ? 'panel' : 'global'" :visible="!!settleTarget" :title="settleTarget?.name + ' · 对账概览（演示）'" @close="closeSettle">
      <div v-if="settleTarget" class="st-box">
        <div class="st-grid">
          <div class="st-item"><div class="st-k">团队层级</div><div class="st-v">{{ settleTarget.subLevel }}</div></div>
          <div class="st-item"><div class="st-k">下级成员</div><div class="st-v">{{ settleTarget.teamSize }} 人</div></div>
          <div class="st-item"><div class="st-k">归因线索</div><div class="st-v">{{ settleTarget.leadsAttributed }} 条</div></div>
          <div class="st-item"><div class="st-k">对账状态</div><div class="st-v">{{ settleTarget.settleStatus }}</div></div>
        </div>
        <div class="st-cap">近期归因记录（明细以 App 工作台为准）</div>
        <div v-if="settleTarget.records.length" class="st-records">
          <div v-for="(r, i) in settleTarget.records" :key="i" class="st-record">
            <div class="sr-main">
              <div class="sr-lead">{{ r.lead }}</div>
              <div class="sr-meta">{{ r.time }} · {{ r.source }}</div>
            </div>
            <span class="sr-status">{{ r.status }}</span>
          </div>
        </div>
        <div v-else class="st-empty">暂无归因记录</div>
        <div v-if="settleTarget.status !== 'closed'" class="st-cap">推广素材包取用（已审核脱敏物料）</div>
        <div v-if="settleTarget.status !== 'closed'" class="st-records">
          <div v-for="m in approvedMaterials" :key="m.id" class="st-record">
            <div class="sr-main">
              <div class="sr-lead">{{ m.name }}</div>
              <div class="sr-meta">{{ m.kindLabel || m.kind }} · {{ m.scene }}</div>
            </div>
            <button type="button" class="sr-take" @click="takeMaterial(m)">取用</button>
          </div>
        </div>
        <div class="st-bound">本面板仅演示层级、归因与对账状态；收益金额、提成明细与回款统一回 App 工作台查看，私域侧不展示收益金额、不作成交承诺。</div>
      </div>
      <template #footer>
        <button type="button" class="st-cancel" @click="closeSettle">关闭</button>
        <button type="button" class="st-app" @click="goAppSettle">前往 App 工作台对账</button>
      </template>
    </WecomModal>

    <div class="board-note" style="margin-top: 14px">二维码与入口为样式演示，带来源标记用于归因；推广收益对账、团队成员与对账回款统一回 App 工作台办理，私域不展示收益金额、不作成交承诺；真实建码 / 接口建码属后台配置。</div>
  </div>
</template>

<style lang="scss" scoped>
.channel-pane { display: flex; flex-direction: column; gap: 14px; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 15px; font-weight: 600; }
.sec-cap { font-size: 13px; color: $color-text-regular; margin-top: 4px; }
.channel-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
.channel-card { display: flex; gap: 12px; align-items: center; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 16px; cursor: pointer; }
.cc-ico { width: 40px; height: 40px; border-radius: 10px; background: $color-info-bg; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; flex: none; }
.cc-ico svg { width: 20px; height: 20px; }
.cc-name { font-size: 14px; color: $color-text-primary; font-weight: 500; }
.cc-src { font-size: 12px; color: $color-text-placeholder; margin-top: 3px; }

.dist-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
.dist-card { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 15px; display: flex; flex-direction: column; gap: 9px; }
.dist-card.closed { opacity: .6; background: $wm-bg-subtle; }
.dc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dc-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.dc-status { font-size: 11px; border-radius: 5px; padding: 2px 8px; }
.st-active { color: $wm-green; background: $wm-green-soft; }
.st-closed { color: $color-text-placeholder; background: $color-info-bg; }
.dc-desc { font-size: 12.5px; color: $color-text-regular; line-height: 1.55; }
.dc-apps { display: flex; flex-wrap: wrap; gap: 6px; }
.dc-app { font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: 5px; padding: 2px 8px; }
.dc-app.none { color: $color-text-placeholder; background: $color-info-bg; }
.dc-note { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.55; }
.dc-btn { margin-top: 2px; border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; padding: 8px 12px; font-size: 12.5px; cursor: pointer; font-family: inherit; }
.dc-btn:disabled { border-color: $color-border; color: $color-text-placeholder; background: $wm-bg-soft; cursor: not-allowed; }
.board-note { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.5; }

/* GAP-3 对账概览 */
.dc-summary { display: flex; flex-wrap: wrap; gap: 10px; font-size: 11.5px; color: $color-text-regular; }
.dc-settle { border-radius: 5px; padding: 1px 8px; }
.st-待对账 { color: $wm-orange-warn; background: $wm-orange-warn-soft; }
.st-部分已对账 { color: $wm-blue; background: $wm-blue-soft; }
.st-已终止 { color: $color-text-placeholder; background: $color-info-bg; }
.st-box { display: flex; flex-direction: column; gap: 12px; }
.st-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.st-item { border: 1px solid $color-border-light; border-radius: 10px; padding: 11px 12px; background: $wm-bg-subtle; }
.st-k { font-size: 11px; color: $color-text-placeholder; }
.st-v { font-size: 13.5px; color: $color-text-primary; font-weight: 600; margin-top: 3px; }
.st-cap { font-size: 12.5px; color: $color-text-regular; }
.st-records { display: flex; flex-direction: column; gap: 8px; }
.st-record { display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 1px solid $color-border-light; border-radius: 10px; padding: 10px 12px; }
.sr-lead { font-size: 13px; color: $color-text-primary; }
.sr-meta { font-size: 11px; color: $color-text-placeholder; margin-top: 2px; }
.sr-status { font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: 5px; padding: 2px 8px; flex: none; }
.sr-take { border: 1px solid $wm-blue; background: #fff; color: $wm-blue; border-radius: 7px; padding: 4px 12px; font-size: 12px; cursor: pointer; flex: none; font-family: inherit; }
.sr-take:hover { background: $wm-blue-soft; }
.st-empty { font-size: 12px; color: $color-text-placeholder; text-align: center; padding: 18px 0; }
.st-bound { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.55; }
.st-cancel { border: 1px solid $color-border; background: #fff; border-radius: 9px; padding: 8px 15px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.st-app { background: $wm-blue; color: #fff; border: none; border-radius: 9px; padding: 8px 16px; font-size: 13px; cursor: pointer; }
</style>
