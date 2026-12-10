<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { STAGE, BIND, INTENT, E1_STEPS, SOURCE, SIDE, DEMO_ADVISOR } from '@/api/mock/wecom'
import WecomModal from './WecomModal.vue'

const store = useWecomStore()
const railCollapsed = ref(false)
const crmTab = ref('follow')

const lead = computed(() => store.currentLead)
const extra = computed(() => store.currentExtra)

// 新增跟进模态
const followOpen = ref(false)
const followWay = ref('电话')
const followPoint = ref('')
const FOLLOW_WAYS = ['电话', '会话', '微信咨询', '线下拜访', '企微联系']

// 编辑资料模态
const editOpen = ref(false)
const editRegion = ref('')
const editCat = ref('')
const editNote = ref('')

function nowHM() {
  const d = new Date()
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)
}

function openFollow() {
  followWay.value = '电话'
  followPoint.value = ''
  followOpen.value = true
}

function submitFollow() {
  if (!followPoint.value.trim()) { ElMessage.warning('请填写跟进内容'); return }
  extra.value.follow.unshift({ way: followWay.value, point: followPoint.value.trim(), time: '今天 ' + nowHM() })
  extra.value.arch.unshift({ name: '新增跟进', meta: followPoint.value.trim() })
  followOpen.value = false
  ElMessage.success('跟进已记录并留痕（Mock 演示）')
}

function openEdit() {
  editRegion.value = lead.value?.region || ''
  editCat.value = lead.value?.cat || ''
  editNote.value = lead.value?.note || ''
  editOpen.value = true
}

function submitEdit() {
  if (!lead.value) return
  lead.value.region = editRegion.value
  lead.value.cat = editCat.value
  lead.value.note = editNote.value
  extra.value.arch.unshift({ name: '编辑客户资料', meta: `地区：${editRegion.value} · 品类：${editCat.value}` })
  editOpen.value = false
  ElMessage.success('客户资料已更新并留痕（Mock 演示）')
}

const stage = computed(() => (lead.value && STAGE[lead.value.stage]) || { label: '', k: 'plain' })
const bind = computed(() => (lead.value && BIND[lead.value.bind]) || { label: '' })
const intent = computed(() => (lead.value && INTENT[lead.value.intent]) || { label: '' })
const side = computed(() => (lead.value && SIDE[lead.value.side]) || { label: '' })

const rows = computed(() => {
  const l = lead.value
  if (!l) return []
  const dash = v => (v && String(v).trim()) || '—'
  return [
    ['客户类型', side.value.label || '—'],
    ['手机', l.mobile],
    ['地区', l.region],
    ['意向品类', l.cat],
    ['工况', dash(l.workCondition)],
    ['量级', dash(l.scale)],
    ['交期', dash(l.deadline)],
    ['来源触点', SOURCE[l.source]],
    ['绑定状态', bind.value.label]
  ]
})

const metrics = computed(() => {
  const l = lead.value
  if (!l) return []
  const view = 10 + l.share * 2 + l.fav
  const click = 3 + l.share
  return [
    { v: view, k: '浏览' },
    { v: click, k: '点击' },
    { v: l.fav, k: '收藏' },
    { v: l.share, k: '分享' }
  ]
})

function toggleTodo(i) {
  const todo = extra.value.todos[i]
  if (todo) todo.done = !todo.done
}
</script>

<template>
  <aside class="wm-flow" :class="{ collapsed: railCollapsed }">
    <div class="crm-scroll">
      <div class="crm-profile">
        <div class="cp-top">
          <div class="cp-avatar">{{ lead?.name?.slice(0, 1) }}</div>
          <div class="cp-main">
            <div class="cp-name">{{ lead?.name }} <span class="lc-tag" :class="stage.k">{{ stage.label }}</span></div>
            <div class="cp-sub">对接顾问：{{ DEMO_ADVISOR }}（演示，真实归属由后端回传）</div>
            <div class="cp-sub">已添加 {{ lead?.addedAt || '10:24' }}</div>
          </div>
          <button class="flow-collapse" title="收起客户信息" @click="railCollapsed = true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>

        <div class="crm-rows">
          <div v-for="r in rows" :key="r[0]" class="crm-row">
            <span class="k">{{ r[0] }}</span><span class="v">{{ r[1] }}</span>
          </div>
        </div>

        <div class="crm-tags">
          <span class="crm-tag k-engine">{{ intent.label }}</span>
          <span class="crm-tag k-plain">{{ (lead?.cat || '').split('/')[0].trim() }}</span>
          <span class="crm-tag k-plain">{{ SOURCE[lead?.source] }}来源</span>
        </div>

        <div class="crm-metrics">
          <div v-for="m in metrics" :key="m.k" class="crm-metric">
            <div class="mv">{{ m.v }}</div><div class="ml">{{ m.k }}</div>
          </div>
        </div>
        <div class="board-note">演示数据 · 指标口径以正式埋点回写为准。</div>
        <div class="edit-row"><button class="btn-ghost" type="button" @click="openEdit">编辑客户资料</button></div>
      </div>

      <div class="crm-tabs">
        <button class="crm-tab" :class="{ active: crmTab === 'follow' }" @click="crmTab = 'follow'">跟进记录</button>
        <button class="crm-tab" :class="{ active: crmTab === 'archive' }" @click="crmTab = 'archive'">信息存档</button>
      </div>

      <div class="crm-body">
        <div v-if="crmTab === 'follow'">
          <div class="stage-cap">需求阶段（E1）</div>
          <div class="stage-steps">
            <div v-for="(name, i) in E1_STEPS" :key="name" class="step" :class="i < (lead?.e1 || 0) ? 'done' : i === lead?.e1 ? 'cur' : ''">
              <span class="dot"></span><span class="sl">{{ name }}</span>
            </div>
          </div>
          <div class="follow-tools">
            <button class="btn-ghost" type="button" @click="openFollow">＋ 新增跟进</button>
          </div>
          <div class="todo-list">
            <div v-for="(t, i) in extra.todos" :key="i" class="todo" :class="{ done: t.done }" @click="toggleTodo(i)">
              <span class="td-check"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 13l4 4L19 7" /></svg></span>
              <div class="td-main"><div class="td-t">{{ t.t }}</div><div class="td-s">{{ t.s }}</div></div>
            </div>
          </div>
          <div class="tl">
            <div v-for="(f, i) in extra.follow" :key="i" class="tl-item">
              <span class="tl-dot"></span>
              <div class="tl-main">
                <div class="tl-line"><span class="tl-who">{{ DEMO_ADVISOR }}</span><span class="tl-time">{{ f.time }}</span></div>
                <div class="tl-content"><span class="tl-way">{{ f.way }}</span>{{ f.point }}</div>
              </div>
            </div>
          </div>
        </div>

        <div v-else>
          <div class="arch-list">
            <div v-for="(a, i) in extra.arch" :key="i" class="arch-item">
              <div class="ai-ico">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 10h18" /></svg>
              </div>
              <div class="ai-main"><div class="ai-name">{{ a.name }}</div><div class="ai-meta">{{ a.meta }}</div></div>
              <span v-if="a.tag" class="ai-tag">{{ a.tag }}</span>
            </div>
          </div>
          <div class="board-note" style="margin-top: 2px">报价、联系方式、资质解锁等受控详情，始终在 App 受控页面查看。</div>
        </div>
      </div>
    </div>

    <div class="flow-tab">
      <button title="展开客户信息" @click="railCollapsed = false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6" /></svg>
      </button>
      <span class="ft-tip">客户档案</span>
    </div>

    <WecomModal title="新增跟进" :visible="followOpen" @close="followOpen = false">
      <div class="fm-field">
        <label>跟进方式</label>
        <select v-model="followWay" class="fm-input">
          <option v-for="w in FOLLOW_WAYS" :key="w" :value="w">{{ w }}</option>
        </select>
      </div>
      <div class="fm-field">
        <label>跟进内容</label>
        <textarea v-model="followPoint" rows="3" class="fm-input" placeholder="记录本次沟通要点（脱敏，勿填报价 / 联系方式）"></textarea>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="followOpen = false">取消</button>
        <button class="btn-primary" @click="submitFollow">保存跟进</button>
      </template>
    </WecomModal>

    <WecomModal title="编辑客户资料" :visible="editOpen" @close="editOpen = false">
      <div class="fm-field">
        <label>地区</label>
        <input v-model="editRegion" class="fm-input" placeholder="客户所在地区" />
      </div>
      <div class="fm-field">
        <label>意向品类</label>
        <input v-model="editCat" class="fm-input" placeholder="如：建材 / 混凝土 / 工程服务" />
      </div>
      <div class="fm-field">
        <label>备注</label>
        <textarea v-model="editNote" rows="3" class="fm-input" placeholder="补充客户情况说明"></textarea>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="editOpen = false">取消</button>
        <button class="btn-primary" @click="submitEdit">保存资料</button>
      </template>
    </WecomModal>
  </aside>
</template>

<style lang="scss" scoped>
.wm-flow { width: 264px; flex: none; border-left: 1px solid $color-border-light; background: #EBEDF0; display: flex; flex-direction: column; min-width: 0; position: relative; transition: width .22s cubic-bezier(.22,.61,.36,1), opacity .18s ease; }
.wm-flow.collapsed { width: 52px; }
.wm-flow.collapsed .crm-scroll { display: none; }
.flow-tab { display: none; flex: none; flex-direction: column; align-items: center; gap: 10px; padding: 16px 0; }
.wm-flow.collapsed .flow-tab { display: flex; }
.flow-tab button { border: none; background: #EAF2FE; color: #267EF0; width: 32px; height: 32px; border-radius: 9px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.flow-tab button svg { width: 17px; height: 17px; }
.flow-tab .ft-tip { writing-mode: vertical-rl; font-size: 11px; color: $color-text-placeholder; letter-spacing: 2px; }

.crm-scroll { flex: 1; overflow-y: auto; padding: 18px 16px; }
.cp-top { display: flex; gap: 10px; }
.cp-avatar { width: 42px; height: 42px; border-radius: 10px; background: #3a3f47; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.cp-main { flex: 1; min-width: 0; }
.cp-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.cp-sub { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }
.flow-collapse { margin-left: auto; flex: none; border: none; background: transparent; color: $color-text-placeholder; cursor: pointer; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
.flow-collapse svg { width: 17px; height: 17px; }

.crm-rows { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.crm-row { display: flex; justify-content: space-between; font-size: 13px; }
.crm-row .k { color: $color-text-placeholder; }
.crm-row .v { color: $color-text-regular; }

.crm-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.crm-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; }
.k-engine { background: #fdf0e3; color: #E8811F; }
.k-plain { color: $color-text-placeholder; background: $color-info-bg; }

.crm-metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
.crm-metric { background: #fff; border-radius: 10px; padding: 10px 4px; text-align: center; }
.mv { font-size: 16px; font-weight: 700; color: $color-text-primary; }
.ml { font-size: 11px; color: $color-text-placeholder; margin-top: 2px; }
.board-note { margin-top: 10px; font-size: 11px; color: $color-text-placeholder; line-height: 1.5; }

.crm-tabs { display: flex; gap: 16px; padding: 0 18px; border-bottom: 1px solid $color-border-light; }
.crm-tab { padding: 13px 2px; font-size: 13px; color: $color-text-regular; cursor: pointer; border: none; background: transparent; position: relative; }
.crm-tab.active { color: $color-text-primary; font-weight: 600; }
.crm-tab.active::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: $color-text-primary; }
.crm-body { flex: 1; overflow-y: auto; padding: 16px 18px; }

.stage-cap { font-size: 13px; color: $color-text-regular; margin-bottom: 10px; }
.stage-steps { display: flex; flex-direction: column; gap: 10px; }
.step { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: $color-text-placeholder; }
.step .dot { width: 10px; height: 10px; border-radius: 50%; border: 2px solid $color-border; flex: none; }
.step.done .dot { background: #1f9d3f; border-color: #1f9d3f; }
.step.cur .dot { border-color: #267EF0; background: #EAF2FE; }
.step.done { color: $color-text-regular; }

.follow-tools { margin: 14px 0; }
.btn-ghost { border: 1px solid #267EF0; color: #267EF0; background: #fff; border-radius: 9px; padding: 7px 11px; font-size: 12.5px; cursor: pointer; }

.todo-list, .tl { display: flex; flex-direction: column; gap: 12px; }
.todo { display: flex; gap: 10px; cursor: pointer; }
.todo.done .td-t { text-decoration: line-through; color: $color-text-placeholder; }
.td-check { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid $color-border; display: flex; align-items: center; justify-content: center; flex: none; margin-top: 2px; color: #1f9d3f; }
.todo.done .td-check { background: #e9f6ee; border-color: #1f9d3f; }
.td-t { font-size: 13px; color: $color-text-primary; }
.td-s { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; line-height: 1.5; }

.tl-item { display: flex; gap: 10px; }
.tl-dot { width: 8px; height: 8px; border-radius: 50%; background: #267EF0; margin-top: 6px; flex: none; }
.tl-main { flex: 1; min-width: 0; }
.tl-line { display: flex; justify-content: space-between; }
.tl-who { font-size: 12.5px; font-weight: 500; color: $color-text-primary; }
.tl-time { font-size: 11px; color: $color-text-placeholder; }
.tl-content { font-size: 12.5px; color: $color-text-regular; margin-top: 3px; line-height: 1.5; }
.tl-way { display: inline-block; font-size: 10.5px; color: #267EF0; background: #EAF2FE; border-radius: 4px; padding: 1px 6px; margin-right: 6px; }

.arch-list { display: flex; flex-direction: column; gap: 12px; }
.arch-item { display: flex; gap: 10px; background: #fff; border-radius: 11px; padding: 12px; }
.ai-ico { width: 34px; height: 34px; border-radius: 9px; background: #F1F2F4; color: #5a6068; display: flex; align-items: center; justify-content: center; flex: none; }
.ai-main { flex: 1; min-width: 0; }
.ai-name { font-size: 13px; color: $color-text-primary; }
.ai-meta { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }
.ai-tag { font-size: 10.5px; color: $color-text-placeholder; background: $color-info-bg; border-radius: 4px; padding: 1px 7px; align-self: flex-start; }

.edit-row { margin-top: 12px; }
.fm-field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
.fm-field label { font-size: 13px; color: $color-text-regular; }
.fm-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; font-family: inherit; color: $color-text-primary; background: #fff; outline: none; }
.fm-input:focus { border-color: #267EF0; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.btn-primary { border: none; background: #267EF0; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary:hover { background: #1F6FD6; }
</style>
