<script setup>
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { DEMO_ADVISOR } from '@/api/mock/wecom'

const props = defineProps({
  // toolbar-single：1v1 可发送名片入当前会话；toolbar-group / workbench：名片不群发，仅预览
  context: { type: String, default: 'workbench' }
})

const store = useWecomStore()

// 企业名片：仅一对一发送；顾问名片：一对一与外部群（专人认领、推送对接责任人）可发，工作台群发均不可发
const canSendCompany = computed(() => props.context === 'toolbar-single')
const canSendAdvisor = computed(() => props.context === 'toolbar-single' || props.context === 'toolbar-group')
const currentConvName = computed(() => store.currentConv?.name || '')
const targetName = computed(() => {
  if (props.context === 'toolbar-single') return store.currentLead?.name || '当前客户'
  if (props.context === 'toolbar-group') return currentConvName.value || '当前群'
  return '所选对象'
})

// 对外企业 / 顾问名片预览：仅说明承接方向，不夹带成交承诺；承接人归属以后台回传为准
const companyCard = {
  name: '成都工程链数字科技有限公司',
  tag: '平台运营方',
  scope: '建筑供需对接 · 供需 / 人才 / 服务信息对接',
  intro: '提供资料分级公示、供需匹配与受控详情查阅；认证仅为形式审查，不构成履约担保，交易与签约以 App 内受控流程为准。'
}
// 顾问身份与档案承接人 owner 同源；无归属时回退演示顾问
const advisor = computed(() => ({
  name: store.currentLead?.owner || DEMO_ADVISOR,
  role: '一对一承接顾问',
  scope: '供需对接咨询 · 意向品类与地区匹配',
  note: '顾问身份为演示占位，真实归属由后台按承接关系回传。'
}))

function pushContact(contact, kind) {
  const allowed = kind === 'company' ? canSendCompany.value : canSendAdvisor.value
  if (!allowed) {
    ElMessage.info(kind === 'company' ? '企业名片仅一对一发送，不用于外部群或群发' : '顾问名片不在工作台群发中发送')
    return
  }
  store.pushOutgoing({ who: 'me', kind: 'contact', ...contact })
  store.currentExtra.arch.unshift({
    name: `已发名片：${contact.tag}`,
    meta: `${contact.name} · ${contact.scope} · 发送给 ${targetName.value}`,
    tag: '名片留痕'
  })
  ElMessage.success(`已发送「${contact.tag}」名片到当前会话（Mock 演示；真实名片走企微原生能力）`)
}

function sendCompany() {
  pushContact({ avatar: '链', name: companyCard.name, tag: companyCard.tag, desc: companyCard.scope }, 'company')
}
function sendAdvisor() {
  pushContact({ avatar: advisor.value.name.slice(0, 1), name: advisor.value.name, tag: advisor.value.role, desc: advisor.value.scope }, 'advisor')
}
</script>

<template>
  <div class="card-pane">
    <div class="panel-head">
      <div class="p-logo" style="background:var(--wm-purple-soft);color:var(--wm-purple)">片</div>
      <div class="p-title">企业 / 顾问名片 · 对外形象预览</div>
    </div>

    <div class="card-stack">
      <div class="biz-card">
        <div class="bc-head">
          <div class="bc-avatar">链</div>
          <div class="bc-id">
            <div class="bc-name">{{ companyCard.name }}</div>
            <div class="bc-tag">{{ companyCard.tag }}</div>
          </div>
        </div>
        <div class="bc-scope">{{ companyCard.scope }}</div>
        <div class="bc-intro">{{ companyCard.intro }}</div>
        <div class="card-ops">
          <button class="btn-primary" type="button" :disabled="!canSendCompany" @click="sendCompany">发送企业名片到会话</button>
        </div>
      </div>

      <div class="biz-card advisor">
        <div class="bc-head">
          <div class="bc-avatar alt">{{ advisor.name.slice(0, 1) }}</div>
          <div class="bc-id">
            <div class="bc-name">{{ advisor.name }}</div>
            <div class="bc-tag">{{ advisor.role }}</div>
          </div>
        </div>
        <div class="bc-scope">{{ advisor.scope }}</div>
        <div class="bc-intro">{{ advisor.note }}</div>
        <div class="card-ops">
          <button class="btn-ghost" type="button" :disabled="!canSendAdvisor" @click="sendAdvisor">发送顾问名片到会话</button>
        </div>
      </div>
    </div>

    <div class="cp-bound">名片仅说明承接方向与平台身份，不含报价、联系方式、资质原文与成交承诺；对外企业形象、认证标识与顾问承接人均在后台配置，真实承接人归属以后台回传为准。企业名片仅一对一发送；顾问名片可在一对一与外部群（专人认领场景）推送，工作台群发均不发送名片。</div>
  </div>
</template>

<style lang="scss" scoped>
.card-pane { display: flex; flex-direction: column; gap: 16px; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 32px; height: 32px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.card-stack { display: flex; flex-direction: column; gap: 12px; max-width: 420px; }
.biz-card { border: 1px solid $color-border-light; border-radius: $wm-radius-card; background: #fff; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.bc-head { display: flex; align-items: center; gap: 12px; }
.bc-avatar { width: 40px; height: 40px; border-radius: $wm-radius-control; background: $wm-blue; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 17px; }
.bc-avatar.alt { background: $wm-purple; }
.bc-id { flex: 1; min-width: 0; }
.bc-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.bc-tag { margin-top: 3px; display: inline-block; font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 7px; }
.bc-scope { font-size: 12.5px; color: $color-text-regular; }
.bc-intro { font-size: 12px; color: $color-text-placeholder; line-height: 1.6; }
.card-ops { display: flex; gap: 12px; margin-top: 2px; }
.btn-primary { border: none; background: $wm-blue; color: #fff; border-radius: $wm-radius-control; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: $wm-radius-control; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary:disabled, .btn-ghost:disabled { opacity: .45; cursor: not-allowed; }
.cp-bound { font-size: 12px; color: $color-text-placeholder; background: $wm-bg-subtle; border-radius: $wm-radius-control; padding: 10px 13px; line-height: 1.6; max-width: 420px; }
</style>
