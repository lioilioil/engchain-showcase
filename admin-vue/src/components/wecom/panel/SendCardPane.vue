<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { CARD_TYPE, SOURCE, CATEGORY_TREE, CERT, CARD_SCENE, SIDE_RECOMMEND } from '@/api/mock/wecom'
import WecomCard from '../WecomCard.vue'

const store = useWecomStore()

// 方向选项：对应卡片 type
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
  { k: 'lead', label: '留资' },
  { k: 'advisor', label: '顾问' }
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

const selected = ref(null)
const target = ref(store.currentLead?.id || store.leads[0]?.id || '')
const note = ref('')

// 当前发送对象客户
const currentLead = computed(() =>
  store.leads.find(l => l.id === target.value) || store.currentLead
)

// 一级品类联动出二级子类
const cat2s = computed(() => (cat1.value === 'all' ? [] : CATEGORY_TREE[cat1.value] || []))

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

// 切换发送对象 / 会话时仅清空已选卡片；客户画像通过匹配排序体现，
// 不自动收窄筛选条件，避免地区 + 品类硬过滤叠加导致默认空列表
watch(target, () => {
  selected.value = null
})

// 切换单聊会话时，发送对象跟随当前客户
watch(() => store.currentLeadId, id => {
  if (id && id !== target.value) target.value = id
})

// 顾问主动要求时，才按当前客户的地区 / 意向品类收窄筛选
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
  return (store.sentCards[target.value] || []).includes(card.id)
}

const filtered = computed(() => {
  const lead = currentLead.value
  const list = store.cards.filter(c => {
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
  if (sortMatch.value) {
    list.sort((a, b) => score(b, lead).s - score(a, lead).s)
  }
  return list
})

// 列表项匹配信息
function itemScore(card) {
  return score(card, currentLead.value)
}

function icoColor(type) {
  return { supply: 'var(--wm-blue-soft)', demand: 'var(--wm-blue-soft)', company: 'var(--wm-bg-soft)', talent: 'var(--wm-green-soft)', tender: 'var(--wm-blue-soft)', invest: 'var(--wm-blue-soft)', service: 'var(--wm-orange-soft)', event: 'var(--wm-purple-soft)', lead: 'var(--wm-purple-soft)', advisor: 'var(--wm-purple-soft)' }[type] || 'var(--wm-blue-soft)'
}
function icoText(type) {
  return { supply: 'var(--wm-blue)', demand: 'var(--wm-blue)', company: 'var(--wm-gray-text)', talent: 'var(--wm-green)', tender: 'var(--wm-blue)', invest: 'var(--wm-blue)', service: 'var(--wm-orange)', event: 'var(--wm-purple)', lead: 'var(--wm-purple)', advisor: 'var(--wm-purple)' }[type] || 'var(--wm-blue)'
}

function pick(card) {
  if (card.status === '待审核') {
    ElMessage.warning('该素材待合规审核，先审后发，暂不可选择发送')
    return
  }
  selected.value = card
}

function resetFilters() {
  dir.value = 'all'; cat1.value = 'all'; cat2.value = 'all'
  cert.value = 'all'; scene.value = 'all'; region.value = 'all'
  onlyAudited.value = true; excludeSent.value = false; sortMatch.value = true
}

function send() {
  if (!selected.value) return
  if (selected.value.status !== '已审核') {
    ElMessage.warning('待审核卡片不可发送，请先完成合规审核')
    return
  }
  const lead = currentLead.value
  store.pushOutgoing({ who: 'me', kind: 'card', card: selected.value })
  store.markSent(lead?.id, selected.value.id)
  store.currentExtra.arch.unshift({
    name: `已发：${CARD_TYPE[selected.value.type].label}卡片`,
    meta: `${selected.value.title} · 落地：${selected.value.target} · 发送给 ${lead?.name}`,
    tag: SOURCE[selected.value.src]
  })
  ElMessage.success(`已发送「${CARD_TYPE[selected.value.type].label}卡片」给 ${lead?.name || '客户'}（Mock 演示）`)
}
</script>

<template>
  <div class="send-pane">
    <div class="send-layout">
      <div class="send-side">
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

        <div class="field-note">工况 / 量级 / 交期字段详设中，暂以品类、地区与备注口径匹配；结构化检索属后续迭代。</div>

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
        <div v-if="!selected" class="panel-empty">从左侧选择一张卡片<br>预览并附言发送</div>
        <template v-else>
          <div class="sp-label">卡片预览</div>
          <WecomCard :card="selected" />

          <div class="sp-confirm">
            <div class="cf-row"><span class="cf-k">发送对象</span>
              <select v-model="target" class="send-select">
                <option v-for="l in store.leads" :key="l.id" :value="l.id">{{ l.name }} · {{ l.region }} · {{ l.cat }}</option>
              </select>
            </div>
            <div class="cf-row"><span class="cf-k">落地实体</span><span class="cf-v">{{ selected.target }}</span></div>
            <div class="cf-row"><span class="cf-k">落地页面</span><span class="cf-v">{{ selected.landPage }}</span></div>
            <div class="cf-row"><span class="cf-k">审核状态</span><span class="cf-v" :class="selected.status === '已审核' ? 'ok' : 'warn'">{{ selected.status }}</span></div>
            <div class="cf-reason"><span class="cf-k">推荐依据</span><span>{{ selected.reason }}</span></div>
          </div>

          <div class="sp-label">附言（可选）</div>
          <textarea v-model="note" class="send-note" rows="2" placeholder="随卡片一并发送给客户的补充说明"></textarea>
          <div class="send-actions">
            <button class="btn-primary" @click="send">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
              发送到当前会话
            </button>
            <span class="hint">Mock 演示 · 不推送真实消息</span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.send-layout { display: flex; gap: 16px; height: 100%; min-height: 0; }
.send-side { width: 320px; flex: none; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
.filter-group { display: flex; flex-direction: column; gap: 7px; }
.fg-title { font-size: 12px; color: $color-text-placeholder; }
.send-cats { display: flex; flex-wrap: wrap; gap: 8px; }
.send-cats.sub { margin-top: 2px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: 9px; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.sub-chip { font-size: 12px; padding: 5px 10px; border-radius: 8px; }
.filter-toggles { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 4px 2px; font-size: 12.5px; color: $color-text-regular; }
.toggle { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.filter-actions { margin-left: auto; display: flex; align-items: center; gap: 10px; flex: none; }
.profile-btn { border: 1px solid $wm-blue; background: $wm-blue-soft; color: $wm-blue; border-radius: 7px; padding: 4px 10px; font-size: 11.5px; font-family: inherit; cursor: pointer; white-space: nowrap; }
.profile-btn:hover { border-color: $wm-blue-hover; color: $wm-blue-hover; }
.link-btn { border: none; background: none; color: $color-text-placeholder; font-size: 11.5px; font-family: inherit; cursor: pointer; }
.link-btn:hover { color: $wm-blue; }
.field-note { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.6; padding: 2px 2px; }
.send-grid { display: grid; grid-template-columns: 1fr; gap: 12px; overflow-y: auto; }
.send-item { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 12px; cursor: pointer; }
.send-item.active { border-color: $wm-blue; background: $wm-blue-soft; }
.send-item.disabled { opacity: .5; }
.send-item.sent { border-style: dashed; }
.si-head { display: flex; gap: 10px; align-items: flex-start; }
.si-ico { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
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
.sp-confirm { margin-top: 14px; border: 1px solid $color-border-light; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.cf-row { display: flex; align-items: center; gap: 10px; font-size: 13px; }
.cf-k { color: $color-text-placeholder; width: 72px; flex: none; }
.cf-v { color: $color-text-regular; }
.cf-v.ok { color: $wm-green; }
.cf-v.warn { color: $wm-orange; }
.cf-reason { display: flex; gap: 10px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.send-select, .send-note { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; }
.send-note { resize: vertical; }
.send-actions { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
.btn-primary { display: inline-flex; align-items: center; gap: 7px; background: $wm-blue; color: #fff; border: none; border-radius: 9px; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.btn-primary svg { width: 15px; height: 15px; }
.hint { font-size: 12px; color: $color-text-placeholder; }
.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }
</style>
