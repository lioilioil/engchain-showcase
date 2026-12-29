<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { CATEGORY_TREE } from '@/api/mock/wecom'
import WecomModal from '../WecomModal.vue'

const props = defineProps({
  // toolbar-single：1v1 锁定当前客户；toolbar-group：外部群（代录仅 1v1，拦截）；workbench：工作台必选目标客户
  context: { type: String, default: 'workbench' }
})

const store = useWecomStore()

const isSingle = computed(() => props.context === 'toolbar-single')
const isGroup = computed(() => props.context === 'toolbar-group')
const isWorkbench = computed(() => props.context === 'workbench')

// 代录可发布的五类信息：供方供货 / 需方采购 / 招标项目 / 服务能力 / 人才求职
const PUB_TYPES = [
  { k: 'supply',  label: '供方供货', desc: '有货源、产能或服务能力，寻找工程采购与合作', big: '供', cls: 't-supply' },
  { k: 'demand',  label: '需方采购', desc: '发布采购需求，寻找供方、材料或服务方',   big: '需', cls: 't-supply' },
  { k: 'tender',  label: '招标项目', desc: '发包工程项目信息，对接应标供方',         big: '招', cls: 't-supply' },
  { k: 'service', label: '服务能力', desc: '资质代办、担保、咨询等分级服务',       big: '服', cls: 't-service' },
  { k: 'talent',  label: '人才求职', desc: '个人求职意向与岗位匹配',               big: '才', cls: 't-talent' }
]
const REGIONS = ['成都', '重庆', '绵阳', '南充', '宜宾', '不限']

function emptyForm() {
  return { title: '', region: '', cat1: 'all', cat2: 'all', work: '', scale: '', deadline: '', note: '' }
}

// 分步：type 选发布类型 → edit 填写供需信息
const step = ref('type')
const publishType = ref('')
// 工作台必选目标客户（代录不发群，不提供群选择）；工具栏上下文由会话锁定
const target = ref('')
const form = ref(emptyForm())
const error = ref('')
const confirmVisible = ref(false)

const currentLead = computed(() => {
  if (isSingle.value) return store.currentLead
  if (isWorkbench.value) return store.leads.find(l => l.id === target.value) || null
  return null
})
const currentConvName = computed(() => store.currentConv?.name || '')

watch(() => store.currentLeadId, id => { if (isSingle.value && id) target.value = id })

const cat2s = computed(() => form.value.cat1 === 'all' ? [] : (CATEGORY_TREE[form.value.cat1] || []))
const typeDef = computed(() => PUB_TYPES.find(t => t.k === publishType.value) || null)

// 按客户画像预填地区 / 工况 / 量级 / 交期 / 备注，品类尝试匹配一级与二级
function prefill() {
  const lead = currentLead.value
  if (!lead) return
  form.value.region = lead.region || ''
  form.value.work = lead.workCondition || ''
  form.value.scale = lead.scale || ''
  form.value.deadline = lead.deadline || ''
  form.value.note = lead.note || ''
  const hit1 = Object.keys(CATEGORY_TREE).find(c1 =>
    (CATEGORY_TREE[c1] || []).some(c2 => lead.cat && lead.cat.includes(c2))
  )
  if (hit1) {
    form.value.cat1 = hit1
    const hit2 = (CATEGORY_TREE[hit1] || []).find(c2 => lead.cat && lead.cat.includes(c2))
    if (hit2) form.value.cat2 = hit2
  }
}

// 工作台切换目标客户后，按新客户画像重新预填
watch(target, () => { if (currentLead.value) prefill() })

function chooseType(k) {
  publishType.value = k
  step.value = 'edit'
  prefill()
}
function backToType() { step.value = 'type' }

const formValid = computed(() => {
  const f = form.value
  return !!(f.title.trim() && f.region && f.cat1 !== 'all' && f.cat2 !== 'all')
})

// 入口校验：群上下文 / 未选目标 / 暂停联系 / 未选类型
function guardEntry() {
  if (isGroup.value) { ElMessage.warning('代录发布仅一对一发起，不在群内代客户起草'); return false }
  if (!currentLead.value) { ElMessage.warning('请先选择要代录的目标客户'); return false }
  if (currentLead.value.paused) { ElMessage.warning('该客户已标记暂停联系，暂不代录发布'); return false }
  if (!publishType.value) { ElMessage.warning('请先选择发布类型'); return false }
  return true
}

function openConfirm() {
  if (!guardEntry()) return
  if (!formValid.value) {
    error.value = '请完善信息标题、所在地区与意向品类后再提交'
    ElMessage.warning('请完善信息标题、所在地区与意向品类后再提交')
    return
  }
  error.value = ''
  confirmVisible.value = true
}
function closeConfirm() { confirmVisible.value = false }

// 确认弹窗内回显字段
const summaryRows = computed(() => {
  const f = form.value
  const cat = f.cat2 !== 'all' ? f.cat2 : f.cat1
  return [
    { k: '发布类型', v: typeDef.value?.label || '' },
    { k: '意向品类', v: cat },
    { k: '所在地区', v: f.region },
    { k: '工况 / 情况', v: f.work || '—' },
    { k: '规模 / 量级', v: f.scale || '—' },
    { k: '交期 / 时效', v: f.deadline || '—' },
    { k: '补充说明', v: f.note || '—' }
  ]
})

function confirmPublish() {
  if (!guardEntry() || !formValid.value) return
  const f = form.value
  const lead = currentLead.value
  const td = typeDef.value
  const cat = f.cat2 !== 'all' ? f.cat2 : f.cat1
  const draft = {
    ptype: publishType.value,
    ptypeLabel: td.label,
    title: f.title.trim(),
    region: f.region,
    cat,
    work: f.work.trim(),
    scale: f.scale.trim(),
    deadline: f.deadline.trim(),
    note: f.note.trim()
  }
  // 代录确认卡：送出会话待本人小程序确认；确认前不生效、不进终审
  const card = {
    id: 'MINE-DRAFT-' + Date.now().toString(36),
    type: 'draft-confirm',
    title: '您的待发布供需信息待本人确认',
    summary: `${td.label} · ${cat} · ${f.region}；确认前不生效、不进终审，可修改或撤回`,
    big: '认',
    poster: 'v-platform',
    src: 'session',
    land: '代录确认页',
    landPage: 'draft-confirm',
    target: '本人待发布草稿确认',
    region: f.region,
    match: cat,
    cat1: f.cat1,
    cat2: f.cat2,
    cert: 'plain',
    scene: 'break',
    status: '已审核',
    oneOnOne: true,
    draft,
    reason: '顾问代录后由本人在小程序确认；仅一对一发送，不进群发与外部群。'
  }
  store.pushOutgoing({ who: 'me', kind: 'card', card })
  store.currentExtra.arch.unshift({
    name: `顾问代录草稿 · ${td.label}`,
    meta: `${f.title.trim()} · 发送给 ${lead.name} · 待本人小程序确认后才进终审（Mock 演示，不真实落库）`,
    tag: '代录留痕'
  })
  ElMessage.success(`代录草稿已发送给 ${lead.name}，待本人确认后提交审核（Mock 演示）`)
  confirmVisible.value = false
  form.value = emptyForm()
  publishType.value = ''
  step.value = 'type'
}
</script>

<template>
  <div class="publish-pane">
    <div class="panel-head">
      <div class="p-logo" :style="typeDef ? '' : 'background:var(--wm-purple-soft);color:var(--wm-purple)'">录</div>
      <div class="p-title">代录发布</div>
      <div class="head-right">
        <span class="ctx-tag">顾问代客户起草 · 待本人确认</span>
      </div>
    </div>

    <!-- 外部群：代录仅一对一，拦截提示 -->
    <div v-if="isGroup" class="group-block">
      <div class="gb-ico">录</div>
      <div class="gb-title">代录发布仅一对一发起</div>
      <div class="gb-desc">代录确认卡需客户本人在小程序核对确认，不在外部群内代客户起草；请切换到与客户的单聊会话后再操作。</div>
    </div>

    <!-- 第一步：选择发布类型 -->
    <div v-if="!isGroup && step === 'type'" class="type-grid">
      <div
        v-for="t in PUB_TYPES"
        :key="t.k"
        class="type-card"
        :class="{ active: publishType === t.k }"
        @click="chooseType(t.k)"
      >
        <div class="tc-ico" :class="t.cls">{{ t.big }}</div>
        <div class="tc-main">
          <div class="tc-label">{{ t.label }}</div>
          <div class="tc-desc">{{ t.desc }}</div>
        </div>
      </div>
      <div class="pub-bound">
        代录草稿先发给客户本人在小程序确认；确认前不生效、不进入终审、不对外展示。资质、报价、联系方式等敏感内容请回 App 受控页面补充。
      </div>
    </div>

    <!-- 第二步：填写供需信息 -->
    <div v-else-if="!isGroup && step === 'edit'" class="edit-wrap">
      <div class="edit-back" @click="backToType">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        重新选择类型
      </div>

      <!-- 目标对象：1v1 锁定当前客户；群拦截；工作台先选客户 -->
      <div class="cf-field">
        <label class="cf-label">代录对象</label>
        <div v-if="isSingle" class="obj-readonly">{{ currentLead?.name || '当前客户' }}（当前会话）</div>
        <div v-else-if="isGroup" class="obj-readonly">{{ currentConvName }}（当前群 · 代录仅一对一，已拦截）</div>
        <select v-else v-model="target" class="cf-input">
          <option value="" disabled>请选择目标客户</option>
          <option v-for="l in store.leads" :key="l.id" :value="l.id">{{ l.name }} · {{ l.region }} · {{ l.cat }}{{ l.paused ? ' · 暂停联系' : '' }}</option>
        </select>
      </div>

      <div class="cf-field">
        <label class="cf-label">发布类型</label>
        <div class="obj-readonly">{{ typeDef?.label }}</div>
      </div>

      <div class="cf-field">
        <label class="cf-label">信息标题（必填）</label>
        <input v-model="form.title" class="cf-input" placeholder="一句话概括供需信息，如：商品混凝土长期供货 · 成都地区" />
      </div>

      <div class="cf-field">
        <label class="cf-label">所在地区（必填）</label>
        <select v-model="form.region" class="cf-input">
          <option value="" disabled>请选择地区</option>
          <option v-for="r in REGIONS" :key="r" :value="r">{{ r }}</option>
        </select>
      </div>

      <div class="cf-field">
        <label class="cf-label">意向品类（必填）</label>
        <div class="cat-row">
          <select v-model="form.cat1" class="cf-input">
            <option value="all">一级品类</option>
            <option v-for="c1 in Object.keys(CATEGORY_TREE)" :key="c1" :value="c1">{{ c1 }}</option>
          </select>
          <select v-model="form.cat2" class="cf-input" :disabled="form.cat1 === 'all'">
            <option value="all">二级子类</option>
            <option v-for="c2 in cat2s" :key="c2" :value="c2">{{ c2 }}</option>
          </select>
        </div>
      </div>

      <div class="cf-field">
        <label class="cf-label">工况 / 经营情况</label>
        <input v-model="form.work" class="cf-input" placeholder="如：房建 / 市政、建材生产、施工管理" />
      </div>

      <div class="cf-field">
        <label class="cf-label">规模 / 量级</label>
        <input v-model="form.scale" class="cf-input" placeholder="如：长期供货、批量采购、项目规模" />
      </div>

      <div class="cf-field">
        <label class="cf-label">交期 / 时效</label>
        <input v-model="form.deadline" class="cf-input" placeholder="如：本月内、长期、待沟通" />
      </div>

      <div class="cf-field">
        <label class="cf-label">补充说明</label>
        <textarea v-model="form.note" class="cf-input" rows="3" placeholder="脱敏补充说明；不含报价明细、联系方式原文与成交承诺"></textarea>
      </div>

      <div v-if="error" class="cf-error">{{ error }}</div>

      <div class="send-action-bar">
        <button class="btn-ghost" @click="backToType">上一步</button>
        <button class="btn-primary bar-main" :disabled="!formValid" @click="openConfirm">生成待确认卡片</button>
      </div>
    </div>

    <!-- 二次确认弹窗：核对草稿与对象 -->
    <WecomModal :scope="isWorkbench ? 'global' : 'panel'" :visible="confirmVisible" title="确认代录草稿" @close="closeConfirm">
      <div v-if="typeDef" class="cf-box">
        <div class="cf-tip">草稿将发送给客户本人在小程序确认；确认前不生效、不进终审、不对外展示。</div>
        <div class="cf-confirm-mat">
          <div class="cm-ico" :class="typeDef.cls">{{ typeDef.big }}</div>
          <div class="cm-main">
            <div class="cm-name">{{ form.title.trim() }}</div>
            <div class="cm-meta"><span class="us-tag">{{ typeDef.label }}</span></div>
          </div>
        </div>
        <div class="cf-field">
          <label class="cf-label">代录对象</label>
          <div v-if="isSingle" class="obj-readonly">{{ currentLead?.name || '当前客户' }}（当前会话）</div>
          <div v-else class="obj-readonly">{{ currentLead?.name || '未选择目标客户' }}</div>
        </div>
        <div class="cf-summary">
          <div v-for="r in summaryRows" :key="r.k" class="cs-row">
            <span class="cs-k">{{ r.k }}</span>
            <span class="cs-v">{{ r.v }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <button type="button" class="fb-cancel" @click="closeConfirm">取消</button>
        <button type="button" class="fb-submit" @click="confirmPublish">发送待确认卡片</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.publish-pane { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.panel-head { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 12px; }
.p-logo { width: 32px; height: 32px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 700; background: var(--wm-purple-soft); color: var(--wm-purple); }
.p-title { font-size: 14px; font-weight: 600; white-space: nowrap; }
.head-right { margin-left: auto; flex: 1 1 120px; min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.ctx-tag { flex: none; font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: $wm-radius-chip; padding: 3px 10px; white-space: nowrap; }

/* 类型选择网格 */
.type-grid { display: flex; flex-direction: column; gap: 12px; }
.type-card { display: flex; gap: 11px; align-items: flex-start; border: 1px solid $color-border-light; border-radius: $wm-radius-card; background: #fff; padding: 13px 12px; cursor: pointer; }
.type-card.active { border-color: $wm-blue; background: $wm-blue-soft; }
.tc-ico { width: 38px; height: 38px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.t-supply { background: $wm-blue-soft; color: $wm-blue; }
.t-service { background: $wm-orange-soft; color: $wm-orange; }
.t-talent { background: $wm-green-soft; color: $wm-green; }
.tc-main { flex: 1; min-width: 0; }
.tc-label { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.tc-desc { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; line-height: 1.5; }
.pub-bound { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.6; padding: 2px 2px; }
.group-block { display: flex; flex-direction: column; align-items: center; gap: 9px; text-align: center; padding: 40px 20px; }
.gb-ico { width: 46px; height: 46px; border-radius: $wm-radius-control; background: $wm-bg-soft; color: $color-text-placeholder; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.gb-title { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.gb-desc { font-size: 12px; color: $color-text-placeholder; line-height: 1.6; max-width: 240px; }

/* 编辑器 */
.edit-wrap { display: flex; flex-direction: column; gap: 13px; }
.edit-back { display: inline-flex; align-items: center; gap: 5px; border: none; background: none; color: $wm-blue; font-size: 12.5px; font-family: inherit; cursor: pointer; padding: 0; }
.edit-back svg { width: 15px; height: 15px; }
.cat-row { display: flex; gap: 8px; }
.cat-row .cf-input { flex: 1; min-width: 0; }

.cf-box { display: flex; flex-direction: column; gap: 10px; }
.cf-tip { font-size: 11.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: $wm-radius-control; padding: 8px 10px; line-height: 1.5; }
.cf-field { display: flex; flex-direction: column; gap: 5px; }
.cf-label { font-size: 12.5px; color: $color-text-regular; }
.cf-input { width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 8px 11px; font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; resize: vertical; }
.cf-input:focus { border-color: $wm-blue; }
.obj-readonly { border: 1px dashed $color-border; background: $wm-bg-soft; border-radius: $wm-radius-control; padding: 9px 12px; font-size: 13px; color: $color-text-regular; }
.cf-error { font-size: 12px; color: $wm-orange-warn; }

.cf-confirm-mat { display: flex; gap: 10px; align-items: center; border: 1px solid $color-border-light; border-radius: $wm-radius-card; padding: 10px; }
.cm-ico { width: 44px; height: 44px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.cm-main { flex: 1; min-width: 0; }
.cm-name { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.cm-meta { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.us-tag { font-size: 10.5px; border-radius: 4px; padding: 1px 7px; white-space: nowrap; background: $wm-bg-soft; color: $color-text-regular; }

.cf-summary { display: flex; flex-direction: column; gap: 8px; border: 1px solid $color-border-light; border-radius: $wm-radius-card; padding: 10px 12px; }
.cs-row { display: flex; gap: 10px; font-size: 12.5px; }
.cs-k { width: 76px; flex: none; color: $color-text-placeholder; }
.cs-v { flex: 1; color: $color-text-regular; line-height: 1.5; }

/* 底部固定操作条 */
.send-action-bar { position: sticky; bottom: 0; z-index: 10; display: flex; align-items: center; gap: 10px; margin-top: 4px; padding: 10px 0 2px; background: #fff; border-top: 1px solid $color-border-light; }
.bar-main { flex: 1; justify-content: center; }
.btn-primary { display: inline-flex; align-items: center; gap: 7px; background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }
.btn-ghost { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 9px 15px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.fb-cancel { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 8px 15px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.fb-submit { background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 8px 16px; font-size: 13px; cursor: pointer; }
</style>
