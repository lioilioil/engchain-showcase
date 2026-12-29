<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { STAGE, SOURCE, SIDE } from '@/api/mock/wecom'
import WecomModal from '../WecomModal.vue'
import WecomContactEntry from '../WecomContactEntry.vue'

const props = defineProps({
  // toolbar-single / toolbar-group：聊天工具栏上下文；workbench：工作台宽面板
  context: { type: String, default: 'workbench' }
})

const store = useWecomStore()
const isToolbar = computed(() => props.context === 'toolbar-single' || props.context === 'toolbar-group')

const activeStage = ref('all')
const keyword = ref('')

const filters = [
  { k: 'all', label: '全部' },
  { k: 'pending', label: '待接待' },
  { k: 'following', label: '跟进中' },
  { k: 'hot', label: '已升级' },
  { k: 'asleep', label: '沉睡' }
]

// 登记接待模态
const regOpen = ref(false)
const regName = ref('')
const regRegion = ref('')
const regCat = ref('')
const regSide = ref('visitor')
const regNote = ref('')

function openReg() {
  regName.value = ''; regRegion.value = ''; regCat.value = ''; regSide.value = 'visitor'; regNote.value = ''
  regOpen.value = true
}

function nextLeadId() {
  let max = 1000
  store.leads.forEach(l => {
    const m = /QY-(\d+)/.exec(l.id || '')
    if (m) max = Math.max(max, Number(m[1]))
  })
  return 'QY-' + (max + 1)
}

function submitReg() {
  if (!regName.value.trim()) { ElMessage.warning('请填写客户称呼'); return }
  const newLead = {
    id: nextLeadId(),
    name: regName.value.trim(),
    region: regRegion.value.trim() || '待补充',
    side: regSide.value,
    source: 'session',
    stage: 'following',
    bind: 'pending',
    intent: 'low',
    e1: 1,
    mobile: '—（脱敏）',
    cat: regCat.value.trim() || '待补充',
    note: regNote.value.trim() || '登记待跟进',
    share: 0, fav: 0,
    addedAt: '刚刚'
  }
  store.leads.unshift(newLead)
  const extra = store.currentExtra
  extra.arch.unshift({ name: '接待登记', meta: `${newLead.name} · ${newLead.region} · ${newLead.cat}` })
  extra.follow.unshift({ way: '会话', point: '首接登记已建档，待进一步确认需求。', time: '刚刚' })
  store.selectLead(newLead.id)
  regOpen.value = false
  ElMessage.success('已建档并进入跟进（Mock 演示）')
}

const counts = computed(() => {
  const c = { all: store.leads.length, pending: 0, following: 0, hot: 0, asleep: 0 }
  store.leads.forEach(l => { c[l.stage] = (c[l.stage] || 0) + 1 })
  return c
})

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return store.leads.filter(l => {
    if (activeStage.value !== 'all' && l.stage !== activeStage.value) return false
    if (!kw) return true
    const haystack = [
      l.id, l.name, l.mobile, l.note, l.region, l.cat,
      SOURCE[l.source], SIDE[l.side]?.label, STAGE[l.stage]?.label
    ]
    return haystack.some(v => (v || '').toString().toLowerCase().includes(kw))
  })
})

const currentTitle = computed(() => {
  // 工具栏内台账是跨会话的名下客资队列，标题不绑定当前会话客户；工作台宽面板保留当前客户名标题
  if (isToolbar.value) return '客资接待 · 名下待办'
  const l = store.currentLead
  return l ? `${l.name} · ${l.region} ${l.cat ? l.cat.split('/')[0].trim() : ''}` : '客资接待'
})

function onSelect(id) {
  store.selectLead(id)
}
function onWake(l) {
  // 唤醒仅发起降频维持触达；回流 / 持续沉睡由人工结合会话回应判断后回写，系统不自动定级
  const r = store.transitionLead(l.id, 'stage', 'following')
  if (!r.ok) { ElMessage.warning(r.reason); return }
  l.lastWake = '已触达待观察'
  ElMessage.info(`已向「${l.name}」发起沉睡唤醒触达（Mock）；是否回流按客户后续回应人工判定后回写。`)
}
function onFav(l) {
  l.fav = l.fav ? 0 : 1
  ElMessage.info(l.fav ? '已收藏该客户（Mock）' : '已取消收藏（Mock）')
}
function onShare(l) {
  store.selectLead(l.id)
  // 消息视图：切到聊天工具栏「对接卡片」并展开；工作台宽面板内由本页提示承接
  store.setToolbarApp('send')
  if (!store.sidebarOpen) store.toggleSidebar()
  ElMessage.info(`为「${l.name}」选择可发卡片（Mock）`)
}
// 查看档案 / 编辑资料：选中客户并在聊天工具栏打开客户详情；编辑带一次性弹窗信号
function openInDetail(l, edit = false) {
  store.selectLead(l.id)
  if (edit) store.requestEditLead(l.id)
  store.setToolbarApp('detail')
  if (!store.sidebarOpen) store.toggleSidebar()
}
// GAP-7 转交：打开客户详情并弹出交接清单抽屉
function onTransfer(l) {
  store.selectLead(l.id)
  store.requestTransferLead(l.id)
  store.setToolbarApp('detail')
  if (!store.sidebarOpen) store.toggleSidebar()
}

const INTENT_MAP = { high: '热意向', mid: '温意向', low: '冷意向' }
function intentLabel(l) { return INTENT_MAP[l.intent] || l.intent }
function sideLabel(l) { return SIDE[l.side]?.label || '' }
</script>

<template>
  <div class="leads-pane">
    <div class="panel-head">
      <div class="p-logo">链</div>
      <div class="p-title">{{ currentTitle }}</div>
      <span v-if="isToolbar" class="ctx-note">全部名下客资 · 跨群可见</span>
      <div class="p-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input v-model="keyword" type="text" placeholder="搜索称呼 / 手机 / 备注 / 编号" />
        <button v-if="keyword" type="button" class="p-clear" title="清空" @click="keyword = ''">×</button>
      </div>
    </div>

    <div class="panel-filters">
      <button v-for="f in filters" :key="f.k" class="chip" :class="{ active: activeStage === f.k }" @click="activeStage = f.k">
        {{ f.label }}<span class="n">{{ counts[f.k] }}</span>
      </button>
      <button class="btn-primary" type="button" @click="openReg">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M19 8v6M22 11h-6" /></svg>
        登记接待
      </button>
    </div>

    <div class="freq-note">
      <b>触达与沉睡口径</b>：营销类主动触达单客每日不超过 1 条（审核、进度等事务通知不计入）；30 天无有效互动转入沉睡；暂停联系客户降频维持、不进高压召回。首响 SLA、超期与频控阈值在后台规则配置，演示层不写死。
    </div>

    <div class="panel-grid">
      <div
        v-for="l in filtered"
        :key="l.id"
        class="lead-card"
        :class="{ active: store.currentLeadId === l.id, fav: l.fav }"
        @click="onSelect(l.id)"
      >
        <div class="lc-head">
          <span class="lc-id">{{ l.id }}</span>
          <span v-if="sideLabel(l)" class="lc-tag k-plain">{{ sideLabel(l) }}</span>
          <span class="lc-tag" :class="STAGE[l.stage].k">{{ STAGE[l.stage].label }}</span>
          <span class="lc-tag k-engine">{{ intentLabel(l) }}</span>
          <span class="lc-tag plain">{{ SOURCE[l.source] }}</span>
          <span v-if="l.paused" class="lc-tag k-pause">暂停联系</span>
          <span v-if="l.lastWake" class="lc-tag" :class="l.lastWake === '回流' ? 'k-wake-back' : 'k-wake-still'">唤醒·{{ l.lastWake }}</span>
        </div>
        <div class="lc-time"><span>{{ l.region }}</span><span class="dot"></span><span>{{ l.cat }}</span></div>
        <div class="lc-rows">
          <div class="lc-row"><span class="k">称呼</span><span class="v">{{ l.name }}</span></div>
          <div class="lc-row"><span class="k">手机</span><span class="v">{{ l.mobile }}</span></div>
          <div class="lc-row"><span class="k">备注</span><span class="v note" :class="{ empty: !l.note }">{{ l.note || '暂无备注' }}</span></div>
          <div v-if="l.pauseNote" class="lc-row"><span class="k">暂停</span><span class="v note">{{ l.pauseNote }}</span></div>
        </div>
        <WecomContactEntry class="lc-contact" :lead="l" size="sm" :panel-mode="isToolbar" />
        <div class="lc-foot">
          <div class="left">
            <span class="lc-ic" title="查看档案" @click.stop="openInDetail(l)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg></span>
            <span class="lc-ic" title="编辑资料" @click.stop="openInDetail(l, true)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></span>
            <span class="lc-ic" title="转交 / 交接" @click.stop="onTransfer(l)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="m22 11-3-3m0 0-3 3m3-3v6" /></svg></span>
          </div>
          <div class="right">
            <span class="lc-ic" title="转发"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" @click.stop="onShare(l)"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg></span>
            <span class="lc-ic" title="收藏" @click.stop="onFav(l)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg><span class="cnt">{{ l.fav }}</span></span>
          </div>
          <button v-if="l.stage === 'asleep'" class="ic-wake" type="button" @click.stop="onWake(l)">唤醒</button>
        </div>
      </div>
      <div v-if="!filtered.length" class="grid-empty">没有符合条件的客资，可调整筛选或搜索词</div>
    </div>

    <WecomModal title="登记接待" :scope="isToolbar ? 'panel' : 'global'" :visible="regOpen" @close="regOpen = false">
      <div class="fm-field">
        <label>客户称呼</label>
        <input v-model="regName" class="fm-input" placeholder="脱敏称呼（不填真实姓名全称）" />
      </div>
      <div class="fm-field">
        <label>地区</label>
        <input v-model="regRegion" class="fm-input" placeholder="客户所在地区" />
      </div>
      <div class="fm-field">
        <label>客户类型</label>
        <select v-model="regSide" class="fm-input">
          <option v-for="(v, k) in SIDE" :key="k" :value="k">{{ v.label }}</option>
        </select>
      </div>
      <div class="fm-field">
        <label>意向品类</label>
        <input v-model="regCat" class="fm-input" placeholder="如：建材 / 混凝土 / 工程服务" />
      </div>
      <div class="fm-field">
        <label>备注</label>
        <textarea v-model="regNote" rows="3" class="fm-input" placeholder="登记本次接待要点"></textarea>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="regOpen = false">取消</button>
        <button class="btn-primary" @click="submitReg">建档并接待</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.panel-head { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 12px; }
.p-logo { width: 32px; height: 32px; border-radius: $wm-radius-control; background: $wm-blue; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 14px; font-weight: 600; white-space: nowrap; }
.ctx-note { flex: none; font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: $wm-radius-chip; padding: 3px 10px; white-space: nowrap; }
.p-search { margin-left: auto; flex: 1 1 160px; min-width: 0; display: flex; align-items: center; gap: 7px; background: $color-info-bg; border-radius: $wm-radius-control; padding: 8px 11px; color: $color-text-placeholder; }
.p-search svg { width: 14px; height: 14px; flex: none; }
.p-search input { flex: 1; min-width: 0; border: none; background: transparent; outline: none; font-size: 12.5px; font-family: inherit; color: $color-text-primary; }
.p-search input::placeholder { color: $color-text-placeholder; }
.p-clear { flex: none; border: none; background: transparent; color: $color-text-placeholder; font-size: 15px; line-height: 1; cursor: pointer; padding: 0 1px; }
.grid-empty { grid-column: 1 / -1; text-align: center; color: $color-text-placeholder; font-size: 12.5px; padding: 40px 0; }

.panel-filters { display: flex; align-items: center; gap: 8px; margin: 18px 0 16px; flex-wrap: wrap; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; display: flex; gap: 6px; align-items: center; }
.chip .n { color: $color-text-placeholder; font-size: 12px; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.btn-primary { margin-left: auto; flex: none; display: flex; align-items: center; gap: 7px; background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.btn-primary svg { width: 15px; height: 15px; }

.panel-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; min-width: 0; }
.lead-card { border: 1px solid $color-border-light; border-radius: $wm-radius-card; background: #fff; padding: 12px; display: flex; flex-direction: column; gap: 11px; min-width: 0; cursor: pointer; }
.lead-card.active { border-color: $wm-blue; background: $wm-blue-soft; box-shadow: 0 2px 12px rgba(38,126,240,.12); }
.lead-card.fav { border-color: $wm-orange-warn; background: $wm-orange-warn-soft; }
.lc-head { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; row-gap: 6px; }
.lc-id { font-size: 13px; font-weight: 600; white-space: nowrap; }
.lc-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; white-space: nowrap; }
.lc-tag.pay { background: $wm-green-soft; color: $wm-green; }
.lc-tag.engine { background: $wm-orange-soft; color: $wm-orange; }
.lc-tag.plain { color: $color-text-placeholder; background: $color-info-bg; }
.lc-tag.k-pause { color: $wm-orange; background: $wm-orange-soft; }
.lc-tag.k-wake-back { color: $wm-green; background: $wm-green-soft; }
.lc-tag.k-wake-still { color: $color-text-placeholder; background: $color-info-bg; }
.freq-note { margin: 14px 0 12px; font-size: 12px; color: $color-text-regular; background: $wm-bg-subtle; border-radius: $wm-radius-control; padding: 10px 13px; line-height: 1.6; }
.freq-note b { color: $color-text-primary; }
.lc-time { display: flex; align-items: center; gap: 7px; font-size: 11px; color: $color-text-placeholder; flex-wrap: wrap; }
.lc-time .dot { width: 4px; height: 4px; border-radius: 50%; background: $color-text-placeholder; }
.lc-rows { display: flex; flex-direction: column; gap: 8px; }
.lc-contact { margin-top: 1px; }
.lc-row { display: flex; align-items: baseline; font-size: 13px; gap: 10px; }
.lc-row .k { color: $color-text-placeholder; width: 40px; flex: none; }
.lc-row .v { margin-left: auto; color: $color-text-regular; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lc-row .v.note { flex: 1; white-space: normal; line-height: 1.5; text-align: left; color: $color-text-regular; }
.lc-row .v.note.empty { color: $color-text-placeholder; }
.lc-foot { display: flex; align-items: center; margin-top: auto; padding-top: 4px; }
.lc-foot .left { display: flex; gap: 14px; color: $color-text-placeholder; }
.lc-foot .right { margin-left: auto; display: flex; gap: 14px; color: $color-text-placeholder; }
.lc-ic { display: inline-flex; cursor: pointer; }
.lc-ic svg { width: 16px; height: 16px; }
.lc-ic:hover svg { color: $wm-blue; }
.cnt { font-size: 11px; margin-left: 3px; }
.ic-wake { flex: none; border: 1px solid $wm-orange-warn; color: $wm-orange-warn; background: $wm-orange-warn-soft; border-radius: $wm-radius-control; padding: 5px 11px; font-size: 12px; cursor: pointer; }

.fm-field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
.fm-field label { font-size: 13px; color: $color-text-regular; }
.fm-input { width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 9px 12px; font-size: 13px; font-family: inherit; color: $color-text-primary; background: #fff; outline: none; }
.fm-input:focus { border-color: $wm-blue; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.btn-ghost { border: 1px solid $color-border; color: $color-text-regular; background: #fff; border-radius: $wm-radius-control; padding: 9px 16px; font-size: 13px; cursor: pointer; }
</style>
