<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { CARD_TYPE, SOURCE, CATEGORY_TREE, CERT, CARD_SCENE, SIDE_RECOMMEND } from '@/api/mock/wecom'
import WecomCard from '../WecomCard.vue'
import WecomModal from '../WecomModal.vue'

const props = defineProps({
  // toolbar-single：1v1 单聊工具栏，目标锁定当前客户；toolbar-group：外部群工具栏，目标=当前群；workbench：工作台群发，无默认对象、必选
  context: { type: String, default: 'workbench' }
})

const store = useWecomStore()

const isSingle = computed(() => props.context === 'toolbar-single')
const isGroup = computed(() => props.context === 'toolbar-group')
const isWorkbench = computed(() => props.context === 'workbench')

// 方向选项：对应卡片 type；顾问卡归名片面板，不在对接卡列表
const DIRS = [
  { k: 'all', label: '全部方向' },
  { k: 'supply', label: '供方' },
  { k: 'demand', label: '需方' },
  { k: 'tender', label: '招标' },
  { k: 'invest', label: '资金' },
  { k: 'company', label: '企业' },
  { k: 'talent', label: '人才' },
  { k: 'service', label: '服务' },
  { k: 'event', label: '活动' },
  { k: 'lead', label: '留资' }
]
const REGIONS = ['全部地区', '成都', '重庆', '绵阳', '不限']
const CERTS = [{ k: 'all', label: '全部等级' }, { k: 'certified', label: '已认证' }, { k: 'plain', label: '未认证' }]
const SCENES = [{ k: 'all', label: '全部场景' }, ...Object.entries(CARD_SCENE).map(([k, label]) => ({ k, label }))]
const CAT1S = Object.keys(CATEGORY_TREE)

// 筛选状态
const dir = ref('all')
const cat1 = ref('all')
const cat2 = ref('all')
const region = ref('all')
const cert = ref('all')
const scene = ref('all')
const onlyAudited = ref(true)
const excludeSent = ref(false)
const sortMatch = ref(true)
// 高级筛选（地区 / 背书 / 场景 / 开关）默认收起，保证首屏可见卡片列表
const advancedOpen = ref(false)

const selected = ref(null)
// 工作台群发：无默认对象，必须先选目标（客户 / 客户群）；工具栏上下文目标由会话锁定，不用此值
const target = ref('')
// 工作台群发对象类型：lead 客户 / group 客户群
const targetType = ref('lead')
const note = ref('')

// 当前发送对象：1v1 锁定当前客户；群锁定当前群；工作台按所选客户
const currentLead = computed(() => {
  if (isSingle.value) return store.currentLead
  if (isWorkbench.value && targetType.value === 'lead') return store.leads.find(l => l.id === target.value) || null
  return null
})
// 工作台选中的客户群；群工具栏锁定当前群
const currentGroup = computed(() => {
  if (isWorkbench.value && targetType.value === 'group') return store.groups.find(g => g.id === target.value) || null
  if (isGroup.value) {
    const conv = store.currentConv
    return conv ? store.groups.find(g => g.id === conv.groupId) || null : null
  }
  return null
})
const currentConvName = computed(() => store.currentConv?.name || '')
const currentTargetName = computed(() => {
  if (currentLead.value) return currentLead.value.name
  if (currentGroup.value) return currentGroup.value.name
  if (isGroup.value) return currentConvName.value
  return '客户'
})

// 切换对象类型时清空已选目标与卡片
watch(targetType, () => { target.value = '' })

// 一级品类联动出二级子类
const cat2s = computed(() => (cat1.value === 'all' ? [] : CATEGORY_TREE[cat1.value] || []))

// 高级筛选中处于非默认状态的项数，用于折叠按钮上的角标
const advancedActiveCount = computed(() => {
  let n = 0
  if (region.value !== 'all') n++
  if (cert.value !== 'all') n++
  if (scene.value !== 'all') n++
  if (excludeSent.value) n++
  return n
})

// 切换发送对象 / 会话时仅清空已选卡片
watch(target, () => { selected.value = null })
watch(() => store.currentLeadId, id => { if (isSingle.value && id) target.value = id })

// 按客户画像预填筛选（地区 / 一级品类），方向保持可自选
function applyProfile(lead) {
  if (!lead) return
  region.value = lead.region || 'all'
  const hit1 = CAT1S.find(c1 =>
    (CATEGORY_TREE[c1] || []).some(c2 => lead.cat && lead.cat.includes(c2))
  )
  cat1.value = hit1 || 'all'
  cat2.value = 'all'
}

function applyProfileFilter() {
  applyProfile(currentLead.value)
  selected.value = null
}

// 匹配打分与命中维度（A 演示规则；真实评分归 B 层）
function score(card, lead) {
  const dims = []
  let s = 0
  const recommend = SIDE_RECOMMEND[lead?.side] || []
  if (lead && recommend.includes(card.type)) { s += 3; dims.push('方向对口') }
  if (card.region === lead?.region) { s += 2; dims.push('地区一致') }
  else if (card.region === '不限') { s += 1; dims.push('地区不限') }
  const tokens = (lead?.cat || '').split(/[\/\s]+/).filter(t => t.length >= 2)
  if (tokens.some(t => card.match.includes(t) || card.title.includes(t))) { s += 3; dims.push('品类对口') }
  if (card.cert === 'certified' && lead?.note?.includes('资质')) { s += 1; dims.push('认证背书') }
  return { s, dims }
}

function matchLevel(s) {
  if (s >= 5) return { label: '高匹配', cls: 'lv-high' }
  if (s >= 2) return { label: '中匹配', cls: 'lv-mid' }
  return { label: '低匹配', cls: 'lv-low' }
}

function isSent(card) {
  const leadId = currentLead.value?.id
  return leadId ? (store.sentCards[leadId] || []).includes(card.id) : false
}

const filtered = computed(() => {
  const lead = currentLead.value
  const list = store.cards.filter(c => {
    // 顾问卡归名片面板，对接卡列表三上下文均不出现
    if (c.type === 'advisor') return false
    // 代录确认卡仅 1v1 可达；群与群发拦截
    if (c.oneOnOne && !isSingle.value) return false
    if (dir.value !== 'all' && c.type !== dir.value) return false
    if (cat1.value !== 'all' && c.cat1 !== cat1.value) return false
    if (cat2.value !== 'all' && c.cat2 !== cat2.value) return false
    if (region.value !== 'all' && c.region !== region.value && c.region !== '不限') return false
    if (cert.value !== 'all' && c.cert !== cert.value) return false
    if (scene.value !== 'all' && c.scene !== scene.value) return false
    if (onlyAudited.value && c.status !== '已审核') return false
    if (excludeSent.value && isSent(c)) return false
    return true
  })
  if (sortMatch.value) list.sort((a, b) => score(b, lead).s - score(a, lead).s)
  return list
})

function itemScore(card) { return score(card, currentLead.value) }

function icoColor(type) {
  return { supply: 'var(--wm-blue-soft)', demand: 'var(--wm-blue-soft)', company: 'var(--wm-bg-soft)', talent: 'var(--wm-green-soft)', tender: 'var(--wm-blue-soft)', invest: 'var(--wm-blue-soft)', service: 'var(--wm-orange-soft)', event: 'var(--wm-purple-soft)', lead: 'var(--wm-purple-soft)' }[type] || 'var(--wm-blue-soft)'
}
function icoText(type) {
  return { supply: 'var(--wm-blue)', demand: 'var(--wm-blue)', company: 'var(--wm-gray-text)', talent: 'var(--wm-green)', tender: 'var(--wm-blue)', invest: 'var(--wm-blue)', service: 'var(--wm-orange)', event: 'var(--wm-purple)', lead: 'var(--wm-purple)' }[type] || 'var(--wm-blue)'
}

function pick(card) {
  if (card.status === '待审核') {
    ElMessage.warning('该卡片待合规审核，先审后发，暂不可选择发送')
    return
  }
  if (card.oneOnOne && !isSingle.value) {
    ElMessage.warning('代录确认卡仅一对一发送，不进群发、不发外部群')
    return
  }
  selected.value = card
}

function resetFilters() {
  dir.value = 'all'; cat1.value = 'all'; cat2.value = 'all'
  cert.value = 'all'; scene.value = 'all'; region.value = 'all'
  onlyAudited.value = true; excludeSent.value = false; sortMatch.value = true
}

const paneTitle = computed(() => {
  if (isSingle.value) return '对接卡片 · 发送给当前客户'
  if (isGroup.value) return '群内分发 · 发送到当前群'
  return '群发助手 · 选择目标客户 / 客户群'
})

// 入口校验：待审核 / 代录确认卡上下文 / 工作台未选目标 / 暂停联系，不通过就地提示并拦截
function guardEntry() {
  const card = selected.value
  if (!card) return false
  if (card.status !== '已审核') { ElMessage.warning('待审核卡片不可发送，请先完成合规审核'); return false }
  if (card.oneOnOne && !isSingle.value) { ElMessage.warning('代录确认卡仅一对一发送，不进群发、不发外部群'); return false }
  const lead = currentLead.value
  const group = currentGroup.value
  if (isWorkbench.value && !lead && !group) { ElMessage.warning('请先选择要发送的目标客户或客户群，未选对象不可群发'); return false }
  if (lead?.paused) { ElMessage.warning('该客户已标记暂停联系，不纳入营销群发，仅可按事务需要低频沟通'); return false }
  return true
}

// 最终校验：对接卡片附言非必填，预留扩展
function guardFinal() {
  return true
}

// 主按钮是否可点（未选 / 待审核 / 未选目标 / 暂停联系置灰）
const sendDisabled = computed(() => {
  const card = selected.value
  if (!card) return true
  if (card.status !== '已审核') return true
  if (isWorkbench.value && !currentLead.value && !currentGroup.value) return true
  if (currentLead.value?.paused) return true
  return false
})

// 二次确认弹窗：入口校验通过后打开，弹窗内核对卡片 / 对象 / 附言
const confirmVisible = ref(false)
function openConfirm() {
  if (!guardEntry()) return
  confirmVisible.value = true
}
function closeConfirm() {
  confirmVisible.value = false
}

function confirmSend() {
  if (!guardEntry() || !guardFinal()) return
  const card = selected.value
  const lead = currentLead.value
  const group = currentGroup.value
  const targetName = currentTargetName.value
  // 客户群群发：演示态创建群群发任务，待成员确认后发出；不直接误入当前会话流
  if (isWorkbench.value && group) {
    store.currentExtra.arch.unshift({
      name: `已创建群群发任务：${CARD_TYPE[card.type].label}卡片`,
      meta: `${card.title} · 落地：${card.target} · 目标群：${targetName} · 待成员确认后发出（Mock，真实群发走企微群发模板与成员确认）`,
      tag: SOURCE[card.src]
    })
    ElMessage.success(`群群发任务已创建，待成员确认后发出（Mock 演示；目标群：${targetName}）`)
    confirmVisible.value = false
    note.value = ''
    return
  }
  store.pushOutgoing({ who: 'me', kind: 'card', card })
  store.markSent(lead?.id, card.id)
  store.currentExtra.arch.unshift({
    name: `已发：${CARD_TYPE[card.type].label}卡片`,
    meta: `${card.title} · 落地：${card.target} · 发送给 ${targetName}${note.value.trim() ? ' · 附言：' + note.value.trim() : ''}`,
    tag: SOURCE[card.src]
  })
  ElMessage.success(`已发送「${CARD_TYPE[card.type].label}卡片」给 ${targetName}（Mock 演示）`)
  confirmVisible.value = false
  note.value = ''
}
</script>

<template>
  <div class="send-pane">
    <div class="send-layout">
      <div class="send-side">
        <div class="panel-head-inline">
          <div class="p-title">{{ paneTitle }}</div>
        </div>

        <div class="filter-group">
          <div class="fg-title">供需方向</div>
          <div class="send-cats">
            <button v-for="d in DIRS" :key="d.k" class="chip" :class="{ active: dir === d.k }" @click="dir = d.k">{{ d.label }}</button>
          </div>
        </div>

        <div class="filter-group">
          <div class="fg-title">品类</div>
          <div class="send-cats">
            <button class="chip" :class="{ active: cat1 === 'all' }" @click="cat1 = 'all'; cat2 = 'all'">全部品类</button>
            <button v-for="c1 in CAT1S" :key="c1" class="chip" :class="{ active: cat1 === c1 }" @click="cat1 = c1; cat2 = 'all'">{{ c1 }}</button>
          </div>
          <div v-if="cat2s.length" class="send-cats sub">
            <button class="chip sub-chip" :class="{ active: cat2 === 'all' }" @click="cat2 = 'all'">全部子类</button>
            <button v-for="c2 in cat2s" :key="c2" class="chip sub-chip" :class="{ active: cat2 === c2 }" @click="cat2 = c2">{{ c2 }}</button>
          </div>
        </div>

        <button type="button" class="adv-toggle" @click="advancedOpen = !advancedOpen">
          <svg class="adv-chevron" :class="{ open: advancedOpen }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          更多筛选
          <span v-if="advancedActiveCount" class="adv-count">{{ advancedActiveCount }} 项已选</span>
        </button>

        <div v-show="advancedOpen" class="filter-advanced">
        <div class="filter-group">
          <div class="fg-title">地区</div>
          <div class="send-cats">
            <button v-for="r in REGIONS" :key="r" class="chip" :class="{ active: region === (r === '全部地区' ? 'all' : r) }" @click="region = r === '全部地区' ? 'all' : r">{{ r }}</button>
          </div>
        </div>

        <div class="filter-group">
          <div class="fg-title">背书等级</div>
          <div class="send-cats">
            <button v-for="c in CERTS" :key="c.k" class="chip" :class="{ active: cert === c.k }" @click="cert = c.k">{{ c.label }}</button>
          </div>
        </div>

        <div class="filter-group">
          <div class="fg-title">内容场景</div>
          <div class="send-cats">
            <button v-for="s in SCENES" :key="s.k" class="chip" :class="{ active: scene === s.k }" @click="scene = s.k">{{ s.label }}</button>
          </div>
        </div>

        <div class="filter-toggles">
          <label class="toggle"><input type="checkbox" v-model="onlyAudited"> 仅看已审核</label>
          <label class="toggle"><input type="checkbox" v-model="excludeSent"> 排除已发</label>
          <label class="toggle"><input type="checkbox" v-model="sortMatch"> 按匹配度排序</label>
          <div class="filter-actions">
            <button class="profile-btn" type="button" @click="applyProfileFilter">按客户筛选</button>
            <button class="link-btn" type="button" @click="resetFilters">重置</button>
          </div>
        </div>
        </div><!-- /.filter-advanced -->

        <div class="field-note">先审后发 · 单客每日 ≤1 条营销触达 · 暂停联系不纳入群发 · 频控阈值后台配置</div>

        <div class="send-grid">
          <div
            v-for="c in filtered"
            :key="c.id"
            class="send-item"
            :class="{ active: selected?.id === c.id, disabled: c.status === '待审核', sent: isSent(c) }"
            @click="pick(c)"
          >
            <div class="si-head">
              <div class="si-ico" :style="{ background: icoColor(c.type), color: icoText(c.type) }">{{ c.big }}</div>
              <div class="si-name">{{ c.title }}</div>
              <span v-if="isSent(c)" class="sent-tag">已发</span>
            </div>
            <div class="si-meta">{{ CARD_TYPE[c.type].label }} · {{ c.region }} · {{ SOURCE[c.src] }}</div>
            <div class="si-foot">
              <span class="lv" :class="matchLevel(itemScore(c).s).cls">{{ matchLevel(itemScore(c).s).label }}</span>
              <span class="dims">{{ itemScore(c).dims.join(' / ') }}</span>
            </div>
          </div>
          <div v-if="!filtered.length" class="panel-empty" style="grid-column: 1/-1">当前筛选条件下暂无卡片</div>
        </div>
      </div>

      <div class="send-preview">
        <div v-if="!selected" class="panel-empty">从左侧选择一张卡片<br>预览后发送给客户</div>
        <template v-else>
          <div class="sp-label">卡片预览</div>
          <WecomCard :card="selected" />

          <div class="mp-fb">
            <span class="fb-note">核对无误后发送，附言在确认弹窗内补充</span>
            <button class="card-send" :disabled="sendDisabled" @click="openConfirm">发送</button>
          </div>

          <div class="sp-confirm">
            <!-- 1v1 单聊：目标锁定当前客户，只读 -->
            <div v-if="isSingle" class="cf-row"><span class="cf-k">发送对象</span><span class="cf-v">{{ currentLead?.name || '当前客户' }}（当前会话）</span></div>
            <!-- 外部群：目标锁定当前群 -->
            <div v-else-if="isGroup" class="cf-row"><span class="cf-k">发送对象</span><span class="cf-v">{{ currentConvName }}（当前群）</span></div>
            <!-- 工作台群发：先选对象类型，再选客户或客户群 -->
            <div v-else class="cf-row"><span class="cf-k">发送对象</span>
              <div class="seg-wrap">
                <div class="seg">
                  <button type="button" :class="{ active: targetType === 'lead' }" @click="targetType = 'lead'">客户</button>
                  <button type="button" :class="{ active: targetType === 'group' }" @click="targetType = 'group'">客户群</button>
                </div>
                <select v-model="target" class="send-select">
                  <option value="" disabled>{{ targetType === 'group' ? '请选择客户群' : '请选择目标客户' }}</option>
                  <option v-if="targetType === 'lead'" v-for="l in store.leads" :key="l.id" :value="l.id">{{ l.name }} · {{ l.region }} · {{ l.cat }}{{ l.paused ? ' · 暂停联系' : '' }}</option>
                  <option v-else v-for="g in store.groups" :key="g.id" :value="g.id">{{ g.name }} · {{ g.type }}</option>
                </select>
              </div>
            </div>
            <div class="cf-row"><span class="cf-k">落地实体</span><span class="cf-v">{{ selected.target }}</span></div>
            <div class="cf-row"><span class="cf-k">落地页面</span><span class="cf-v">{{ selected.landPage }}</span></div>
            <div class="cf-row"><span class="cf-k">审核状态</span><span class="cf-v" :class="selected.status === '已审核' ? 'ok' : 'warn'">{{ selected.status }}</span></div>
            <div class="cf-reason"><span class="cf-k">推荐依据</span><span>{{ selected.reason }}</span></div>
          </div>

          <div class="send-action-bar">
            <button class="btn-primary bar-main" :disabled="sendDisabled" @click="openConfirm">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
              发送到{{ isSingle ? '当前会话' : isGroup ? '当前群' : '所选对象' }}
            </button>
            <span class="bar-hint" v-if="selected.status !== '已审核'">先审后发：审核通过后方可发送</span>
            <span class="bar-hint" v-else>核对卡片与对象，弹窗内确认发送</span>
          </div>
        </template>
      </div>
    </div>

    <WecomModal :scope="isWorkbench ? 'global' : 'panel'" :visible="confirmVisible" title="确认发送卡片" @close="closeConfirm">
      <div v-if="selected" class="cf-box">
        <div class="cf-tip">核对卡片与发送对象，确认后送入会话；调用成功仅代表已发送，不代表客户已读。</div>
        <div class="cf-confirm-mat">
          <div class="cm-cover" :style="{ background: icoColor(selected.type), color: icoText(selected.type) }">{{ selected.big }}</div>
          <div class="cm-main">
            <div class="cm-name">{{ selected.title }}</div>
            <div class="cm-meta">
              <span class="us-tag">{{ CARD_TYPE[selected.type].label }}</span>
              <span class="cm-scene">{{ selected.target }}</span>
            </div>
          </div>
        </div>
        <div class="cf-field">
          <label class="cf-label">发送对象</label>
          <div v-if="isSingle" class="obj-readonly">{{ currentLead?.name || '当前客户' }}（当前会话）</div>
          <div v-else-if="isGroup" class="obj-readonly">{{ currentConvName }}（当前群）</div>
          <div v-else class="obj-readonly">{{ currentLead?.name || currentGroup?.name || '未选择目标' }}</div>
        </div>
        <div class="cf-field">
          <label class="cf-label">附言（可选）</label>
          <textarea v-model="note" class="cf-input" rows="2" placeholder="随卡片一并发送给客户的补充说明"></textarea>
        </div>
      </div>
      <template #footer>
        <button type="button" class="fb-cancel" @click="closeConfirm">取消</button>
        <button type="button" class="fb-submit" @click="confirmSend">确认发送</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.send-layout { display: flex; gap: 16px; height: 100%; min-height: 0; }
.send-side { width: 320px; flex: none; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
.panel-head-inline { display: flex; align-items: center; }
.p-title { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.filter-group { display: flex; flex-direction: column; gap: 7px; }
.fg-title { font-size: 12px; color: $color-text-placeholder; }
.send-cats { display: flex; flex-wrap: wrap; gap: 8px; }
.send-cats.sub { margin-top: 2px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.sub-chip { font-size: 12px; padding: 5px 10px; border-radius: $wm-radius-control; }
.adv-toggle { display: inline-flex; align-items: center; gap: 6px; border: none; background: none; color: $wm-blue; font-size: 12px; font-family: inherit; cursor: pointer; padding: 2px 0; }
.adv-chevron { width: 14px; height: 14px; transition: transform .15s ease; }
.adv-chevron.open { transform: rotate(180deg); }
.adv-count { font-size: 11px; color: $color-text-placeholder; }
.filter-advanced { display: flex; flex-direction: column; gap: 12px; }
.filter-toggles { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 4px 2px; font-size: 12.5px; color: $color-text-regular; }
.toggle { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.filter-actions { margin-left: auto; display: flex; align-items: center; gap: 10px; flex: none; }
.profile-btn { border: 1px solid $wm-blue; background: $wm-blue-soft; color: $wm-blue; border-radius: $wm-radius-control; padding: 4px 10px; font-size: 11.5px; font-family: inherit; cursor: pointer; white-space: nowrap; }
.profile-btn:hover { border-color: $wm-blue-hover; color: $wm-blue-hover; }
.link-btn { border: none; background: none; color: $color-text-placeholder; font-size: 11.5px; font-family: inherit; cursor: pointer; }
.field-note { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.6; padding: 2px 2px; }
.send-grid { display: grid; grid-template-columns: 1fr; gap: 12px; overflow-y: auto; }
.send-item { border: 1px solid $color-border-light; border-radius: $wm-radius-card; background: #fff; padding: 11px 12px; cursor: pointer; }
.send-item.active { border-color: $wm-blue; background: $wm-blue-soft; }
.send-item.disabled { opacity: .5; }
.send-item.sent { border-style: dashed; }
.si-head { display: flex; gap: 10px; align-items: flex-start; }
.si-ico { width: 34px; height: 34px; border-radius: $wm-radius-control; flex: none; font-weight: 700; }
.si-name { font-size: 13px; color: $color-text-primary; font-weight: 500; line-height: 1.4; flex: 1; }
.sent-tag { flex: none; font-size: 10px; color: $color-text-placeholder; border: 1px solid $color-border; border-radius: 5px; padding: 1px 6px; }
.si-meta { margin-top: 6px; font-size: 11.5px; color: $color-text-placeholder; }
.si-foot { margin-top: 8px; display: flex; align-items: center; gap: 8px; }
.lv { font-size: 10.5px; border-radius: 5px; padding: 1px 7px; white-space: nowrap; }
.lv-high { background: $wm-green-soft; color: $wm-green; }
.lv-mid { background: $wm-blue-soft; color: $wm-blue; }
.lv-low { background: $wm-bg-soft; color: $wm-gray-text; }
.dims { font-size: 11px; color: $color-text-placeholder; }

.send-preview { flex: 1; min-width: 0; }
.sp-label { font-size: 13px; color: $color-text-regular; margin: 12px 0 7px; }
.sp-label:first-child { margin-top: 0; }
.sp-confirm { margin-top: 14px; border: 1px solid $color-border-light; border-radius: $wm-radius-card; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
.cf-row { display: flex; align-items: center; gap: 10px; font-size: 13px; }
.cf-k { color: $color-text-placeholder; width: 72px; flex: none; }
.cf-v { color: $color-text-regular; }
.cf-v.ok { color: $wm-green; }
.cf-v.warn { color: $wm-orange; }
.cf-reason { display: flex; gap: 10px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.send-select { width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 9px 12px; font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; }
.seg-wrap { flex: 1; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.seg { display: inline-flex; gap: 4px; background: $wm-bg-soft; border-radius: $wm-radius-control; padding: 3px; width: fit-content; }
.seg button { border: none; background: transparent; font-size: 12px; padding: 5px 12px; border-radius: 6px; color: $color-text-regular; cursor: pointer; font-family: inherit; }
.seg button.active { background: #fff; color: $wm-blue; font-weight: 600; box-shadow: 0 1px 3px rgba(20,40,70,.08); }
.btn-primary { display: inline-flex; align-items: center; gap: 7px; background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.btn-primary svg { width: 15px; height: 15px; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }

/* 卡内快捷按钮 */
.mp-fb { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; }
.fb-note { font-size: 11.5px; color: $color-text-placeholder; }
.card-send { flex: none; border: none; background: $wm-blue; color: #fff; border-radius: $wm-radius-control; padding: 6px 13px; font-size: 12.5px; cursor: pointer; font-family: inherit; }
.card-send:disabled { opacity: .5; cursor: not-allowed; }

/* 底部固定操作条：吸附预览区可视底部，不随内容滚动 */
.send-action-bar { position: sticky; bottom: 0; z-index: 10; display: flex; align-items: center; gap: 10px; margin-top: 14px; padding: 10px 0 2px; background: #fff; border-top: 1px solid $color-border-light; }
.bar-main { flex: 1; justify-content: center; }
.bar-hint { font-size: 11.5px; color: $color-text-placeholder; }

/* 确认弹窗摘要 */
.cf-box { display: flex; flex-direction: column; gap: 10px; }
.cf-tip { font-size: 11.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: $wm-radius-control; padding: 8px 10px; line-height: 1.5; }
.cf-confirm-mat { display: flex; gap: 10px; align-items: center; border: 1px solid $color-border-light; border-radius: $wm-radius-card; padding: 10px; }
.cm-cover { width: 44px; height: 44px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.cm-main { flex: 1; min-width: 0; }
.cm-name { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.cm-meta { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.cm-scene { font-size: 11.5px; color: $color-text-placeholder; }
.us-tag { font-size: 10.5px; border-radius: 4px; padding: 1px 7px; white-space: nowrap; background: $wm-bg-soft; color: $color-text-regular; }
.cf-field { display: flex; flex-direction: column; gap: 5px; }
.cf-label { font-size: 12.5px; color: $color-text-regular; }
.cf-input { width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 8px 11px; font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; resize: vertical; }
.obj-readonly { border: 1px dashed $color-border; background: $wm-bg-soft; border-radius: $wm-radius-control; padding: 9px 12px; font-size: 13px; color: $color-text-regular; }
.fb-cancel { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 8px 15px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.fb-submit { background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 8px 16px; font-size: 13px; cursor: pointer; }
.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }
</style>
