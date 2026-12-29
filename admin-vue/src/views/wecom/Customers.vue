<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { STAGE, BIND, INTENT, SOURCE, MOMENT_CAT, DEMO_ADVISOR } from '@/api/mock/wecom'
import { openLanding } from '@/components/wecom/openLanding.js'
import WecomContactEntry from '@/components/wecom/WecomContactEntry.vue'
import WecomModal from '@/components/wecom/WecomModal.vue'

const store = useWecomStore()
const route = useRoute()

const tabs = [
  { k: 'customers', label: '客户' },
  { k: 'groups', label: '客户群' },
  { k: 'moments', label: '朋友圈' }
]

// 客户（队列数据经 store 统一加载，承接闭环同步归属与状态）
const queue = computed(() => store.queue)
const currentCustId = ref('')
const activeStage = ref('all')
const custNote = ref('')

const custCounts = computed(() => {
  const c = { all: queue.value.length, pending: 0, following: 0, hot: 0, asleep: 0 }
  queue.value.forEach(q => { c[q.stage] = (c[q.stage] || 0) + 1 })
  return c
})
const custFilters = [
  { k: 'all', label: '全部' },
  { k: 'pending', label: '待接待' },
  { k: 'following', label: '跟进中' },
  { k: 'hot', label: '已升级' },
  { k: 'asleep', label: '沉睡' }
]
const filteredCusts = computed(() =>
  activeStage.value === 'all' ? queue.value : queue.value.filter(q => q.stage === activeStage.value)
)
const currentCust = computed(() => queue.value.find(q => q.id === currentCustId.value) || null)

// 联系入口复用企微工作台 lead 数据（含会话 / 个微号）；未匹配时按接待队列对象降级
const contactLead = computed(() => {
  const q = currentCust.value
  if (!q) return null
  return store.leads.find(l => l.name === q.name)
    || { id: q.id, name: q.name, note: q.note, preview: q.preview, mobile: q.mobile }
})

// 客户群（数据经 store 统一加载）
const groups = computed(() => store.groups)
const currentGroupId = ref(groups.value[0]?.id || '')
const currentGroup = computed(() => groups.value.find(g => g.id === currentGroupId.value) || null)
// 群成员归档：群主 + 外部成员（含群昵称/企业名/入群方式/是否已建档匹配）
const groupMembers = computed(() => {
  const g = currentGroup.value
  if (!g) return []
  const listed = (g.members || []).map(m => ({
    name: m.name,
    groupNick: m.groupNick,
    company: m.company,
    joinWay: m.joinWay,
    archived: m.archived,
    leadId: m.leadId,
    tag: m.archived ? '已建档' : '待挂接'
  }))
  return [{ name: DEMO_ADVISOR, groupNick: '', company: '平台运营', joinWay: '群主', archived: true, leadId: '', tag: '群主' }, ...listed]
})

// 朋友圈（数据经 store 统一加载）
const moments = computed(() => store.moments)
const commentDraft = ref({})

// GAP-9 群成员变更记录 + 防骚扰规则（成员进出 / 退群 / 移出由企微回调落库，演示层回放）
const groupEvents = computed(() => currentGroup.value?.events || [])
const antiHarass = computed(() => currentGroup.value?.antiHarass || null)
const autoReply = computed(() => currentGroup.value?.antiHarass?.autoReply || null)
const EVENT_LABEL = { join: '入群', leave: '退群', remove: '移出' }
const removingMember = ref(null)
function askRemove(m) { removingMember.value = m }
function confirmRemove() {
  const g = currentGroup.value
  const m = removingMember.value
  if (!g || !m) return
  g.members = (g.members || []).filter(x => x.name !== m.name)
  g.events.unshift({ type: 'remove', name: m.name, way: '群主移出（演示：违规 / 骚扰）', time: '刚刚' })
  ElMessage.success('已移出该成员并记入成员变更记录（Mock 演示，真实移出以企微官方能力为准）')
  removingMember.value = null
}

onMounted(() => {
  store.init()
  if (route.query.tab && ['customers', 'groups', 'moments'].includes(route.query.tab)) {
    store.setCustomersTab(route.query.tab)
  }
  watch(() => store.queue, qs => {
    if (qs.length && !currentCustId.value) currentCustId.value = qs[0].id
  })
  watch(() => store.groups, gs => {
    if (gs.length && !currentGroupId.value) currentGroupId.value = gs[0].id
  })
})

function switchTab(k) {
  store.setCustomersTab(k)
}

function pickCust(id) {
  currentCustId.value = id
  const c = queue.value.find(x => x.id === id)
  custNote.value = c?.note || ''
}

function takeOver() {
  if (!currentCust.value) return
  const lead = store.leads.find(l => l.name === currentCust.value.name)
  const res = store.acceptLead(lead?.id)
  if (res?.ok) {
    ElMessage.success(res.already ? '该客户已接手跟进（Mock 演示）' : '已接手跟进，会话已归入你的消息列表（Mock 演示，已留痕）')
  } else {
    ElMessage.warning(res?.reason || '接手失败（Mock 演示）')
  }
}
function upgrade() {
  if (!currentCust.value) return
  currentCust.value.stage = 'hot'
  ElMessage.success('已标记高意向并升级转交专人（Mock 演示）')
}
function wake(c) {
  ElMessage.success(`已向「${c.name}」发起沉睡唤醒触达（Mock）`)
}

// 首接备注保存落档：写入队列客户备注，并回写同名台账客户与档案留痕
function saveNote() {
  if (!currentCust.value) return
  const text = custNote.value.trim()
  if (!text) { ElMessage.warning('请先填写备注内容'); return }
  currentCust.value.note = text
  const lead = store.leads.find(l => l.name === currentCust.value.name)
  if (lead) {
    lead.note = text
    if (store.currentExtra) {
      store.currentExtra.arch.unshift({ name: '首接备注更新', meta: text })
    }
  }
  ElMessage.success('备注已保存并留痕（Mock 演示）')
}

function sendMaterial(m) {
  ElMessage.success(`已将「${m.name}」发送到群（Mock 演示，不真实推送）`)
}

// GAP-10 朋友圈发布草稿：选材 → 文案 → 分层范围 → 预览 → 排入 Mock 发布队列（不真实发送；先审后发，朋友圈为企微独立渠道）
const SCOPE_OPTIONS = ['按供需方向标签分组可见', '全部已添加客户', '已添加客户 · 按认证等级可见']
const draftOpen = ref(false)
const draft = ref({ cat: 'news', text: '', scope: SCOPE_OPTIONS[1], cardId: '', materialId: '' })
const queuedDrafts = ref([])
const approvedCards = computed(() => store.cards.filter(c => c.status === '已审核'))
const approvedMaterials = computed(() => store.materials.filter(m => m.status === '已审核'))
const draftCard = computed(() => approvedCards.value.find(c => c.id === draft.value.cardId) || null)
const draftMaterial = computed(() => approvedMaterials.value.find(m => m.id === draft.value.materialId) || null)
function openDraft() {
  draft.value = { cat: 'news', text: '', scope: SCOPE_OPTIONS[1], cardId: '', materialId: '' }
  draftOpen.value = true
}
function submitDraft() {
  if (!draft.value.text.trim()) { ElMessage.warning('请先填写朋友圈文案'); return }
  queuedDrafts.value.unshift({ ...draft.value, id: 'D' + Date.now(), time: '刚刚', likes: 0, comments: 0 })
  draftOpen.value = false
  ElMessage.success('已排入待发布队列（Mock 演示，先审后发，不真实发送）')
}
function removeDraft(id) {
  queuedDrafts.value = queuedDrafts.value.filter(d => d.id !== id)
}
function publish() { openDraft() }
function like(id) {
  const m = moments.value.find(x => x.id === id)
  if (m) m.likes += 1
}
function submitComment(id) {
  const text = (commentDraft.value[id] || '').trim()
  if (!text) { ElMessage.warning('请先输入评论内容'); return }
  const m = moments.value.find(x => x.id === id)
  if (m) {
    m.comments = (m.comments || 0) + 1
    ;(m.commentList ||= []).push({ author: DEMO_ADVISOR, text })
    commentDraft.value[id] = ''
  }
  ElMessage.success('评论已提交（Mock 演示）')
}

function bcColor(t) {
  const map = { supply: 'var(--wm-blue-soft)', demand: 'var(--wm-blue-soft)', company: 'var(--wm-bg-soft)', talent: 'var(--wm-green-soft)', service: 'var(--wm-orange-soft)' }
  return { background: map[t] || 'var(--wm-purple-soft)', color: 'var(--wm-gray-text)' }
}
</script>

<template>
  <div class="customers-page">
    <div class="cs-tabs">
      <button
        v-for="t in tabs"
        :key="t.k"
        class="cs-tab"
        :class="{ active: store.customersTab === t.k }"
        @click="switchTab(t.k)"
      >{{ t.label }}</button>
    </div>

    <!-- 客户 -->
    <section v-if="store.customersTab === 'customers'" class="cs-body">
      <div class="cs-left">
        <div class="cs-filters">
          <button v-for="f in custFilters" :key="f.k" class="chip" :class="{ active: activeStage === f.k }" @click="activeStage = f.k">
            {{ f.label }}<span class="n">{{ custCounts[f.k] }}</span>
          </button>
        </div>
        <div class="cs-list">
          <div
            v-for="q in filteredCusts"
            :key="q.id"
            class="cs-item"
            :class="{ active: currentCustId === q.id }"
            @click="pickCust(q.id)"
          >
            <div class="ri-top">
              <span class="ri-name">{{ q.name }}</span>
              <span class="ri-tag" :class="'stage-' + q.stage">{{ STAGE[q.stage].label }}</span>
            </div>
            <div class="ri-preview">{{ q.preview }}</div>
            <div class="ri-meta">{{ q.region }} · {{ SOURCE[q.source] }} · {{ q.time }}</div>
          </div>
          <div v-if="!filteredCusts.length" class="panel-empty">当前筛选下暂无客户</div>
        </div>
      </div>

      <div class="cs-right">
        <div v-if="!currentCust" class="panel-empty">从左侧选择一位客户查看详情</div>
        <template v-else>
          <div class="cust-detail">
            <div class="cd-name">{{ currentCust.name }}</div>
            <div class="cd-sub">外部联系人 · 归属：{{ currentCust.owner }} · 绑定：{{ BIND[currentCust.bind].label }}</div>

            <div class="cd-grid">
              <div class="cd-row"><span class="k">地区</span><span class="v">{{ currentCust.region }}</span></div>
              <div class="cd-row"><span class="k">意向品类</span><span class="v">{{ currentCust.intentCat }}</span></div>
              <div class="cd-row"><span class="k">手机（脱敏）</span><span class="v">{{ currentCust.mobile }}</span></div>
              <div class="cd-row"><span class="k">意向档</span><span class="v">{{ INTENT[currentCust.intent].label }}</span></div>
            </div>

            <div class="cd-block">
              <div class="cd-cap">诉求预览</div>
              <div class="cd-note">{{ currentCust.preview }}</div>
            </div>
            <div class="cd-block">
              <div class="cd-cap">跟进备注</div>
              <div class="cd-note">{{ currentCust.note }}</div>
            </div>

            <div class="cd-block" v-if="currentCust.sent && currentCust.sent.length">
              <div class="cd-cap">已发送记录</div>
              <div v-for="(s, i) in currentCust.sent" :key="i" class="sent-item">
                <div class="si-ico">{{ s.t.slice(0, 1) }}</div>
                <div class="si-main">
                  <div class="si-name">{{ s.name }}</div>
                  <div class="si-meta">已发送卡片 / 素材 · {{ s.time }}</div>
                </div>
              </div>
            </div>

            <div class="cd-block">
              <div class="cd-cap">诉求备注（首接登记）</div>
              <textarea v-model="custNote" rows="3" class="cd-input" placeholder="补充本次接待要点，脱敏填写，勿留报价与联系方式"></textarea>
              <div class="cd-note-ops">
                <button class="btn-ghost" type="button" @click="saveNote">保存备注</button>
                <span class="cd-note-hint">保存后写入客户档案并留痕；脱敏填写，不留报价与联系方式。</span>
              </div>
            </div>

            <div class="cd-actions">
              <WecomContactEntry class="cd-contact" :lead="contactLead" size="sm" />
              <button class="btn-ghost" @click="upgrade">升级转交专人</button>
              <button class="btn-ghost" @click="wake(currentCust)">沉睡唤醒</button>
              <button class="btn-primary" @click="takeOver">登记并接手</button>
            </div>
          </div>
        </template>
      </div>
    </section>

    <!-- 客户群 -->
    <section v-else-if="store.customersTab === 'groups'" class="cs-body">
      <div class="cs-left">
        <div v-for="g in groups" :key="g.id" class="cs-item" :class="{ active: currentGroupId === g.id }" @click="currentGroupId = g.id">
          <div class="ri-name">{{ g.name }}</div>
          <div class="ri-meta">{{ g.type }} · {{ (g.members || []).length + 1 }} 人 · 群主：{{ g.owner }}</div>
        </div>
      </div>

      <div class="cs-right">
        <div v-if="!currentGroup" class="panel-empty">从左侧选择一个群查看详情</div>
        <template v-else>
          <div class="group-detail">
            <div class="gd-title">{{ currentGroup.name }}</div>
            <div class="gd-sub">{{ currentGroup.type }} · {{ groupMembers.length }} 人 · 群主：{{ currentGroup.owner }}</div>

            <section class="gd-block">
              <h4>群公告</h4>
              <div class="gd-box">{{ currentGroup.notice }}</div>
            </section>

            <section class="gd-block">
              <h4>入群欢迎语</h4>
              <div class="gd-box">{{ currentGroup.welcome }}</div>
              <div class="gd-tagline">欢迎语按群独立配置、不跨群复用；真实文案与发送规则在企业微信管理后台设置。</div>
              <div class="gd-boundary">群内可分发脱敏素材与平台卡片；群内不报价、不留联系方式、不承诺成交。成员增减、退群、防骚扰与群风控等能力以企业微信官方后台为准。</div>
            </section>

            <section class="gd-block" v-if="autoReply">
              <h4>自动回复与群模板规则（后台配置 · 只读演示）</h4>
              <div class="anti-list">
                <div class="anti-row"><span class="anti-k">触发关键词</span><span class="anti-v">{{ autoReply.keywords }}</span></div>
                <div class="anti-row"><span class="anti-k">答疑口径</span><span class="anti-v">{{ autoReply.answer }}</span></div>
                <div class="anti-row"><span class="anti-k">生效范围</span><span class="anti-v">{{ autoReply.scope }}</span></div>
              </div>
              <div class="gd-bound">{{ autoReply.rule }}</div>
            </section>

            <section class="gd-block">
              <h4>群成员归档（{{ groupMembers.length }}）</h4>
              <div class="gd-tagline" style="margin-bottom:10px">成员档案与内部客户匹配关系由会话存档与接待记录回填；未建档访客先标注「待挂接」，不自动定级、不自动转单。</div>
              <div class="member-list">
                <div v-for="(m, i) in groupMembers" :key="i" class="member" :class="{ 'member-pending': !m.archived && m.tag !== '群主' }">
                  <div class="mb-avatar">{{ m.name.slice(0, 1) }}</div>
                  <div class="mb-main">
                    <div class="mb-name">
                      {{ m.groupNick ? m.groupNick : m.name }}
                      <span v-if="m.company" class="mb-company"> · {{ m.company }}</span>
                    </div>
                    <div class="mb-sub">原名：{{ m.name }} · 入群方式：{{ m.joinWay }}</div>
                    <span class="mb-tag" :class="m.archived ? '' : 'tag-pending'">{{ m.tag }}</span>
                  </div>
                  <button v-if="m.tag !== '群主'" class="mb-remove" type="button" @click="askRemove(m)">移出群</button>
                </div>
              </div>
              <div class="gd-tagline" style="margin: 12px 0 8px">成员进出、退群与移出由企业微信回调落库，后台归档可追溯、可交接；成员身份与互动记录回写画像，不自动定级、不自动转单。</div>
              <div class="event-list">
                <div v-for="(e, i) in groupEvents" :key="i" class="event">
                  <span class="ev-tag" :class="'ev-' + e.type">{{ EVENT_LABEL[e.type] || e.type }}</span>
                  <div class="ev-main">
                    <div class="ev-name">{{ e.name }} · {{ e.way }}</div>
                    <div class="ev-time">{{ e.time }}</div>
                  </div>
                </div>
              </div>
            </section>

            <section class="gd-block" v-if="antiHarass">
              <h4>防骚扰与群风控规则（后台配置 · 只读演示）</h4>
              <div class="anti-list">
                <div class="anti-row"><span class="anti-k">触达频次</span><span class="anti-v">{{ antiHarass.freq }}</span></div>
                <div class="anti-row"><span class="anti-k">刷屏拦截</span><span class="anti-v">{{ antiHarass.antiSpam }}</span></div>
                <div class="anti-row"><span class="anti-k">违禁内容</span><span class="anti-v">{{ antiHarass.forbidden }}</span></div>
              </div>
              <div class="gd-boundary">{{ antiHarass.source }}</div>
            </section>

            <section class="gd-block">
              <h4>群内可分发脱敏素材</h4>
              <div class="material-list">
                <div v-for="(m, i) in currentGroup.materials" :key="i" class="material">
                  <div class="m-ico" :class="m.cls">{{ m.kind.slice(0, 1) }}</div>
                  <div class="m-main">
                    <div class="m-name">{{ m.name }}</div>
                    <div class="m-meta">{{ m.kind }}</div>
                  </div>
                  <button class="btn-ghost" @click="sendMaterial(m)">发送到群</button>
                </div>
              </div>
            </section>

            <section class="gd-block">
              <h4>群内卡片播报</h4>
              <div class="broadcast-feed">
                <div v-for="(b, i) in currentGroup.broadcast" :key="i" class="broadcast" @click="openLanding(b)">
                  <div class="bc-ico" :style="bcColor(b.type)">{{ b.big }}</div>
                  <div class="bc-main">
                    <div class="bc-title">{{ b.title }}</div>
                    <div class="bc-summary">{{ b.summary }}</div>
                    <div class="bc-src">来源：{{ b.src }}</div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </template>
      </div>
    </section>

    <!-- 朋友圈 -->
    <section v-else class="moments-body">
      <div class="mt-head">
        <div class="mt-sub">顾问朋友圈动态流；按客户标签/认证等级分层可见，内容脱敏，不含报价、联系方式与资质原文。点赞、评论仅内部成员及可见客户可见；客户浏览只进入漏斗指标，不自动打意向标签。</div>
        <button class="btn-primary" @click="openDraft">＋ 写朋友圈草稿</button>
      </div>
      <div v-if="queuedDrafts.length" class="draft-queue">
        <div class="dq-cap">待发布草稿（{{ queuedDrafts.length }}）· 排入 Mock 发布队列，先审后发，不对外可见</div>
        <div v-for="d in queuedDrafts" :key="d.id" class="draft-card">
          <div class="dc-head">
            <span class="m-author">{{ DEMO_ADVISOR }}</span>
            <span class="m-cat" :class="MOMENT_CAT[d.cat].cls">{{ MOMENT_CAT[d.cat].label }}</span>
            <span class="m-scope">{{ d.scope }}</span>
            <span class="dc-status">待发布 · Mock 队列</span>
            <button class="dc-del" type="button" @click="removeDraft(d.id)">撤回</button>
          </div>
          <div class="m-text">{{ d.text }}</div>
          <div v-if="d.materialId" class="dc-meta">选用素材：{{ approvedMaterials.find(m => m.id === d.materialId)?.name || '—' }}</div>
        </div>
      </div>
      <div class="mt-feed">
        <div v-for="m in moments" :key="m.id" class="moment">
          <div class="m-avatar">林</div>
          <div class="m-main">
            <div class="m-head">
              <span class="m-author">{{ m.author }}</span>
              <span class="m-cat" :class="MOMENT_CAT[m.cat].cls">{{ MOMENT_CAT[m.cat].label }}</span>
              <span class="m-scope">{{ m.scope }}</span>
              <span class="m-time">{{ m.time }}</span>
            </div>
            <div class="m-text">{{ m.text }}</div>

            <div v-if="m.imgs" class="m-imgs">
              <div v-for="(img, i) in m.imgs" :key="i" class="m-img">{{ img }}</div>
            </div>

            <div v-if="m.card" class="m-card" @click="openLanding(m.card)">
              <div class="mc-ico" :style="bcColor(m.card.type)">{{ m.card.big }}</div>
              <div class="mc-main">
                <div class="mc-title">{{ m.card.title }}</div>
                <div class="mc-summary">{{ m.card.summary }}</div>
                <div class="mc-src">来源：{{ m.card.src }}</div>
              </div>
            </div>

            <div class="m-ops">
              <button class="op" @click="like(m.id)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7.5-4.7-9.5-9C1.2 8.6 3 5 6.5 5c2 0 3.5 1.2 5.5 3.5C13.9 6.2 15.4 5 17.5 5 21 5 22.8 8.6 21.5 12c-2 4.3-9.5 9-9.5 9z"/></svg>
                点赞 {{ m.likes }}
              </button>
              <span class="op">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l1.7-2.6A8 8 0 1 1 21 12z"/></svg>
                {{ m.comments }} 评论
              </span>
            </div>

            <div v-if="m.comment" class="m-comment" v-html="m.comment"></div>
            <div v-for="(c, i) in (m.commentList || [])" :key="i" class="m-comment">
              <b>{{ c.author }}：</b>{{ c.text }}
            </div>
            <div class="comment-input">
              <input v-model="commentDraft[m.id]" type="text" placeholder="写下评论…" @keydown.enter.exact.prevent="submitComment(m.id)" />
              <button class="cm-btn" @click="submitComment(m.id)">发送</button>
            </div>
          </div>
        </div>
      </div>

      <WecomModal title="朋友圈发布草稿" :visible="draftOpen" @close="draftOpen = false">
        <div class="draft-form">
          <div class="df-row">
            <label>内容分类</label>
            <select v-model="draft.cat" class="df-input">
              <option v-for="(v, k) in MOMENT_CAT" :key="k" :value="k">{{ v.label }}</option>
            </select>
          </div>
          <div class="df-row">
            <label>分层可见范围</label>
            <select v-model="draft.scope" class="df-input">
              <option v-for="s in SCOPE_OPTIONS" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div class="df-row">
            <label>朋友圈文案</label>
            <textarea v-model="draft.text" rows="3" class="df-input" placeholder="脱敏文案：不含报价、联系方式、资质原文与成交承诺"></textarea>
          </div>
          <div class="df-row">
            <label>关联卡片（可选）</label>
            <select v-model="draft.cardId" class="df-input">
              <option value="">不关联卡片</option>
              <option v-for="c in approvedCards" :key="c.id" :value="c.id">{{ c.title }}</option>
            </select>
          </div>
          <div class="df-row">
            <label>选用素材（可选）</label>
            <select v-model="draft.materialId" class="df-input">
              <option value="">不选用素材</option>
              <option v-for="m in approvedMaterials" :key="m.id" :value="m.id">{{ m.name }}</option>
            </select>
          </div>

          <div class="df-cap">预览</div>
          <div class="draft-preview">
            <div class="m-head">
              <span class="m-author">{{ DEMO_ADVISOR }}</span>
              <span class="m-cat" :class="MOMENT_CAT[draft.cat].cls">{{ MOMENT_CAT[draft.cat].label }}</span>
              <span class="m-scope">{{ draft.scope }}</span>
            </div>
            <div class="m-text">{{ draft.text || '文案将在这里展示…' }}</div>
            <div v-if="draftCard" class="m-card">
              <div class="mc-ico" :style="bcColor(draftCard.type)">{{ draftCard.big }}</div>
              <div class="mc-main">
                <div class="mc-title">{{ draftCard.title }}</div>
                <div class="mc-summary">{{ draftCard.summary }}</div>
              </div>
            </div>
          </div>
          <div class="df-bound">朋友圈为企业微信独立发布渠道，发布频次、可见范围与互动能力按官方规则执行；素材先审后发，草稿排入队列经审核后再发布，演示层不真实发送。</div>
        </div>
        <template #footer>
          <button class="btn-ghost" @click="draftOpen = false">取消</button>
          <button class="btn-primary" @click="submitDraft">排入待发布队列</button>
        </template>
      </WecomModal>
    </section>

    <WecomModal title="移出群成员" :visible="!!removingMember" @close="removingMember = null">
      <div class="draft-form">
        <div class="cd-name" style="font-size:14px">确认将成员「{{ removingMember?.name }}」移出本群？</div>
        <div class="gd-bound">移出后记入成员变更记录并留痕；成员历史画像与沟通记录保留在后台档案，不随移出删除。演示态，真实移出以企微官方能力为准。</div>
      </div>
      <template #footer>
        <button class="btn-ghost" type="button" @click="removingMember = null">取消</button>
        <button class="btn-primary" type="button" @click="confirmRemove">确认移出</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.customers-page { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; background: #fff; }
.cs-tabs { display: flex; gap: 22px; padding: 0 24px; border-bottom: 1px solid $color-border-light; }
.cs-tab { padding: 15px 2px; font-size: 14px; color: $color-text-regular; cursor: pointer; border: none; background: transparent; position: relative; white-space: nowrap; }
.cs-tab.active { color: $color-text-primary; font-weight: 600; }
.cs-tab.active::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: $color-text-primary; }
.cs-body { flex: 1; min-height: 0; display: flex; gap: 18px; padding: 16px 20px; overflow: hidden; }

.cs-left { width: 300px; flex: none; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.cs-filters { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: 9px; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; display: flex; gap: 6px; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.chip .n { color: $color-text-placeholder; font-size: 12px; }
.cs-list { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.cs-item { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.cs-item.active { border-color: $wm-blue; background: $wm-blue-soft; }
.ri-top { display: flex; justify-content: space-between; align-items: center; }
.ri-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.ri-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; }
.ri-tag.stage-hot { background: $wm-green-soft; color: $wm-green; }
.ri-tag.stage-following { background: $wm-blue-soft; color: $wm-blue; }
.ri-tag.stage-pending { background: $wm-orange-soft; color: $wm-orange; }
.ri-tag.stage-asleep { color: $color-text-placeholder; background: $color-info-bg; }
.ri-preview { margin-top: 6px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.ri-meta { margin-top: 6px; font-size: 11.5px; color: $color-text-placeholder; }

.cs-right { flex: 1; min-width: 0; background: $wm-bg-subtle; border: 1px solid $color-border-light; border-radius: $wm-radius-panel; overflow-y: auto; }
.cust-detail { padding: 22px; }
.cd-name { font-size: 18px; font-weight: 700; color: $color-text-primary; }
.cd-sub { margin-top: 5px; font-size: 12.5px; color: $color-text-placeholder; }
.cd-grid { margin-top: 18px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.cd-row { display: flex; justify-content: space-between; font-size: 13px; background: #fff; border-radius: 9px; padding: 10px 12px; }
.cd-row .k { color: $color-text-placeholder; }
.cd-row .v { color: $color-text-regular; }
.cd-block { margin-top: 18px; }
.cd-cap { font-size: 13px; color: $color-text-regular; margin-bottom: 8px; }
.cd-note { font-size: 13px; color: $color-text-regular; line-height: 1.6; }
.sent-item { display: flex; gap: 10px; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px; margin-bottom: 8px; }
.si-ico { width: 34px; height: 34px; border-radius: 9px; background: $wm-bg-soft; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.si-name { font-size: 13px; color: $color-text-primary; }
.si-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.cd-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 10px 12px; font-size: 13px; font-family: inherit; resize: vertical; outline: none; }
.cd-input:focus { border-color: $wm-blue; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.cd-note-ops { display: flex; align-items: center; gap: 10px; margin-top: 9px; flex-wrap: wrap; }
.cd-note-hint { font-size: 11.5px; color: $color-text-placeholder; }
.cd-actions { display: flex; justify-content: flex-end; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
.cd-contact { margin-right: auto; }
.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }

.group-detail { padding: 22px; }
.gd-title { font-size: 18px; font-weight: 700; color: $color-text-primary; }
.gd-sub { margin-top: 5px; font-size: 12.5px; color: $color-text-placeholder; }
.gd-block { margin-top: 20px; }
.gd-block h4 { margin: 0 0 10px; font-size: 14px; color: $color-text-primary; }
.gd-box { background: $wm-bg-muted; border-radius: 10px; padding: 12px 14px; font-size: 13px; color: $color-text-regular; line-height: 1.7; white-space: pre-line; }
.gd-tagline { font-size: 11.5px; color: $color-text-placeholder; margin-top: 6px; }
.member-list { display: flex; flex-wrap: wrap; gap: 12px; }
.member { display: flex; align-items: center; gap: 9px; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 9px 12px; }
.mb-avatar { width: 32px; height: 32px; border-radius: 9px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; }
.mb-name { font-size: 13px; color: $color-text-primary; }
.mb-company { color: $color-text-regular; font-weight: 400; }
.mb-sub { font-size: 11px; color: $color-text-placeholder; margin-top: 2px; }
.mb-tag { font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 7px; margin-left: 6px; }
.mb-tag.tag-pending { color: $wm-orange; background: $wm-orange-soft; }
.member-pending { border-color: $wm-orange-soft; }
.mb-remove { margin-left: auto; flex: none; border: 1px solid $wm-danger-text; color: $wm-danger-text; background: #fff; border-radius: 8px; padding: 5px 11px; font-size: 12px; cursor: pointer; }
.event-list { display: flex; flex-direction: column; gap: 9px; }
.event { display: flex; align-items: center; gap: 10px; background: #fff; border: 1px solid $color-border-light; border-radius: 10px; padding: 9px 12px; }
.ev-tag { font-size: 11px; border-radius: 4px; padding: 2px 8px; flex: none; }
.ev-join { background: $wm-green-soft; color: $wm-green; }
.ev-leave { background: $color-info-bg; color: $color-text-placeholder; }
.ev-remove { background: $wm-orange-warn-soft; color: $wm-orange-warn; }
.ev-main { display: flex; flex-direction: column; gap: 2px; }
.ev-name { font-size: 12.5px; color: $color-text-primary; }
.ev-time { font-size: 11px; color: $color-text-placeholder; }
.anti-list { display: flex; flex-direction: column; gap: 9px; }
.anti-row { display: flex; gap: 12px; background: #fff; border: 1px solid $color-border-light; border-radius: 10px; padding: 10px 12px; }
.anti-k { width: 66px; flex: none; font-size: 12.5px; color: $color-text-regular; }
.anti-v { flex: 1; font-size: 12.5px; color: $color-text-regular; line-height: 1.6; }
.gd-boundary { margin-top: 8px; font-size: 12px; color: $color-text-regular; background: $wm-bg-subtle; border-left: 3px solid $wm-orange-soft; border-radius: 8px; padding: 9px 12px; line-height: 1.6; }
.m-scope { font-size: 11px; color: $color-text-placeholder; border: 1px solid $color-border-light; border-radius: 5px; padding: 1px 7px; }
.material-list { display: flex; flex-direction: column; gap: 10px; }
.material { display: flex; align-items: center; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 12px; }
.m-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.avatar-a { background: $wm-blue-soft; color: $wm-blue; }
.avatar-b { background: $wm-orange-soft; color: $wm-orange; }
.avatar-c { background: $wm-green-soft; color: $wm-green; }
.m-main { flex: 1; min-width: 0; }
.m-name { font-size: 13px; color: $color-text-primary; }
.m-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.broadcast-feed { display: flex; flex-direction: column; gap: 12px; }
.broadcast { display: flex; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.bc-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.bc-main { flex: 1; min-width: 0; }
.bc-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.bc-summary { margin-top: 4px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.bc-src { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }

.moments-body { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; padding: 16px 24px; }
.mt-head { display: flex; justify-content: space-between; align-items: flex-start; }
.mt-sub { margin-top: 6px; font-size: 12.5px; color: $color-text-placeholder; }
.mt-feed { flex: 1; min-height: 0; overflow-y: auto; margin-top: 14px; max-width: 640px; display: flex; flex-direction: column; gap: 22px; }
.moment { display: flex; gap: 12px; }
.m-avatar { width: 42px; height: 42px; border-radius: 11px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.m-main { flex: 1; min-width: 0; }
.m-head { display: flex; align-items: center; gap: 8px; }
.m-author { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.m-cat { font-size: 10.5px; border-radius: 5px; padding: 1px 7px; }
.cat-endorsement { background: $wm-orange-soft; color: $wm-orange; }
.cat-news { background: $wm-blue-soft; color: $wm-blue; }
.cat-supply { background: $wm-green-soft; color: $wm-green; }
.cat-feature { background: $wm-purple-soft; color: $wm-purple; }
.m-time { font-size: 11.5px; color: $color-text-placeholder; margin-left: auto; }
.m-text { margin-top: 8px; font-size: 13.5px; color: $color-text-primary; line-height: 1.7; }
.m-imgs { display: flex; gap: 8px; margin-top: 10px; }
.m-img { width: 120px; height: 90px; border-radius: 10px; background: $color-info-bg; display: flex; align-items: center; justify-content: center; font-size: 11.5px; color: $color-text-placeholder; }
.m-card { display: flex; gap: 12px; margin-top: 10px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.mc-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.mc-main { flex: 1; min-width: 0; }
.mc-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.mc-summary { margin-top: 4px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.mc-src { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }
.m-ops { display: flex; gap: 18px; margin-top: 10px; }
.op { font-size: 12.5px; color: $color-text-placeholder; background: none; border: none; cursor: pointer; padding: 0; display: inline-flex; align-items: center; gap: 5px; }
.op svg { width: 15px; height: 15px; }
.m-comment { margin-top: 10px; background: $color-info-bg; border-radius: 9px; padding: 9px 12px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.m-comment b { color: $color-text-primary; }
.comment-input { display: flex; gap: 8px; margin-top: 10px; }
.comment-input input { flex: 1; border: 1px solid $color-border; border-radius: 9px; padding: 8px 12px; font-size: 12.5px; outline: none; }
.cm-btn { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 8px 14px; font-size: 12.5px; cursor: pointer; }

.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }

/* GAP-10 朋友圈草稿 */
.draft-queue { max-width: 640px; display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
.dq-cap { font-size: 12.5px; color: $color-text-regular; }
.draft-card { background: #fff; border: 1px dashed $wm-blue; border-radius: 12px; padding: 13px; }
.dc-head { display: flex; align-items: center; gap: 8px; }
.dc-status { font-size: 10.5px; color: $wm-orange-warn; background: $wm-orange-warn-soft; border-radius: 4px; padding: 1px 7px; }
.dc-del { margin-left: auto; border: none; background: none; color: $color-text-placeholder; font-size: 12px; cursor: pointer; }
.dc-del:hover { color: $wm-danger-text; }
.dc-meta { margin-top: 8px; font-size: 11.5px; color: $color-text-placeholder; }
.draft-form { display: flex; flex-direction: column; gap: 13px; }
.df-row { display: flex; flex-direction: column; gap: 7px; }
.df-row label { font-size: 13px; color: $color-text-regular; }
.df-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; font-family: inherit; color: $color-text-primary; background: #fff; outline: none; }
.df-input:focus { border-color: $wm-blue; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.df-cap { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.draft-preview { border: 1px solid $color-border-light; border-radius: 12px; padding: 13px; background: $wm-bg-subtle; display: flex; flex-direction: column; gap: 8px; }
.df-bound { font-size: 12px; color: $color-text-placeholder; background: $wm-bg-subtle; border-radius: 9px; padding: 9px 12px; line-height: 1.6; }
</style>
