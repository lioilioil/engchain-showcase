<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import api from '@/api'
import { STAGE, BIND, INTENT, E1_STEPS, SOURCE, SIDE, TAGS, DEMO_ADVISOR, ALLOWED_TRANSITIONS } from '@/api/mock/wecom'
import WecomModal from './WecomModal.vue'
import WecomContactEntry from './WecomContactEntry.vue'

const store = useWecomStore()
const crmTab = ref('follow')

const lead = computed(() => store.currentLead)
const extra = computed(() => store.currentExtra)
const sensitiveList = computed(() => lead.value?.sensitive || [])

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

// 后台 App 账号候选（排除游客、平台内部员工）
const allUsers = ref([])
const bindOpen = ref(false)
const bindKeyword = ref('')
const bindPicked = ref('')

async function loadUsers() {
  const list = await api.user.list()
  allUsers.value = list.filter(u => !u.isPlatformStaff && u.status !== 'guest')
}
onMounted(() => {
  loadUsers()
  // 来自客资台账“编辑资料”的一次性请求：挂载后直接打开编辑弹窗
  const pendingId = store.pendingEditLeadId
  if (pendingId && (!lead.value || lead.value.id === pendingId)) {
    openEdit()
  }
  if (pendingId) store.clearEditLead()
  // GAP-7 台账“转交”一次性信号
  const pendingTid = store.pendingTransferLeadId
  if (pendingTid && (!lead.value || lead.value.id === pendingTid)) {
    openTransfer()
  }
  if (pendingTid) store.clearTransferLead()
})

function maskMobile(m) {
  if (!m) return '—'
  return m.length >= 7 ? m.slice(0, 3) + '****' + m.slice(-4) : m
}

// 当前已绑定的后台账号
const boundUser = computed(() => {
  const uid = lead.value?.boundUid
  if (!uid) return null
  return allUsers.value.find(u => u.id === uid) || null
})

const bindCandidates = computed(() => {
  const kw = bindKeyword.value.trim().toLowerCase()
  if (!kw) return allUsers.value
  return allUsers.value.filter(u =>
    u.name.toLowerCase().includes(kw) ||
    (u.company || '').toLowerCase().includes(kw) ||
    (u.account || '').toLowerCase().includes(kw) ||
    (u.nickname || '').toLowerCase().includes(kw) ||
    (u.groupNick || '').toLowerCase().includes(kw) ||
    u.mobile.includes(kw)
  )
})

function openBind() {
  bindKeyword.value = ''
  bindPicked.value = lead.value?.boundUid || ''
  bindOpen.value = true
}

function submitBind() {
  if (!lead.value) return
  if (!bindPicked.value) { ElMessage.warning('请选择要关联的后台账号'); return }
  const u = allUsers.value.find(x => x.id === bindPicked.value)
  if (!u) return
  const prev = lead.value.boundUid
  store.bindLead(lead.value.id, bindPicked.value)
  const verb = prev ? '更换绑定' : '手动绑定'
  extra.value.arch.unshift({ name: verb + '后台账号', meta: `${u.name}（${u.account || u.id}）· ${api.user.tagOf(u)}` })
  extra.value.follow.unshift({ way: '账号核实', point: `已将企微客户与后台账号「${u.name}」关联，跨端身份打通（演示态）。`, time: '今天 ' + nowHM() })
  bindOpen.value = false
  ElMessage.success(prev ? '绑定账号已更换（Mock 演示）' : '已关联后台账号并打通身份（Mock 演示）')
}

function confirmUnbind() {
  if (!lead.value) return
  const u = boundUser.value
  store.unbindLead(lead.value.id)
  extra.value.arch.unshift({ name: '解除账号绑定', meta: u ? `原关联：${u.name}（${u.id}）` : '已解除后台账号关联' })
  ElMessage.info('已解绑，客户回到待匹配（Mock 演示）')
}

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

// GAP-7 转交 / 离职交接清单
const TRANSFER_OWNERS = ['林顾问', '张运营']
const transferOpen = ref(false)
const transferOwner = ref('')
const transferInherit = ref(false)
const transferNote = ref('')

// 交接清单派生：跟进记录 / 已发物料 / 标签 / 绑定关系 / 待办 / 备注
const transferChecklist = computed(() => {
  const l = lead.value
  if (!l) return []
  const followCount = extra.value.follow.length
  const sentCount = extra.value.arch.filter(a => /已发/.test(a.name || '')).length
  const tagCount = sourceTags.value.length + behaviorTags.value.length + intentTags.value.length
  const openTodos = extra.value.todos.filter(t => !t.done).length
  const items = [
    { key: 'follow', label: '历史跟进记录', ok: followCount > 0, detail: `${followCount} 条跟进记录` },
    { key: 'sent', label: '已发卡片 / 物料', ok: sentCount > 0, detail: `${sentCount} 条已发记录` },
    { key: 'tags', label: '客户标签', ok: tagCount > 0, detail: `${tagCount} 个标签` },
    { key: 'bind', label: '账号绑定关系', ok: l.bind !== 'pending', detail: bind.value.label },
    { key: 'todo', label: '待办事项', ok: true, detail: openTodos ? `${openTodos} 项未完成待办，需一并列明` : '无未完成待办' },
    { key: 'note', label: '跟进备注', ok: true, detail: l.note || '暂无备注（转出时注明无）' }
  ]
  return items
})
const transferReady = computed(() => transferChecklist.value.filter(i => ['follow', 'sent', 'tags', 'bind'].includes(i.key)).every(i => i.ok))

function openTransfer() {
  if (!lead.value) return
  transferOwner.value = TRANSFER_OWNERS[0]
  transferInherit.value = false
  transferNote.value = ''
  transferOpen.value = true
}
function submitTransfer() {
  if (!lead.value) return
  if (!transferReady.value) { ElMessage.warning('交接清单未齐全：请先补齐跟进记录 / 已发物料 / 标签 / 绑定关系后再转出'); return }
  if (!transferOwner.value) { ElMessage.warning('请选择接收承接人'); return }
  store.transferLead(lead.value.id, transferOwner.value, { inherit: transferInherit.value, note: transferNote.value })
  transferOpen.value = false
  ElMessage.success(transferInherit.value ? '已按离职继承整体移交，记录沿用、不另建档案（Mock）' : '已转交并留痕（Mock 演示）')
}
// 台账“转交”一次性信号
if (store.pendingTransferLeadId && (!lead.value || lead.value.id === store.pendingTransferLeadId)) {
  openTransfer()
  store.clearTransferLead()
}

const stage = computed(() => (lead.value && STAGE[lead.value.stage]) || { label: '', k: 'plain' })
const bind = computed(() => (lead.value && BIND[lead.value.bind]) || { label: '' })
const intent = computed(() => (lead.value && INTENT[lead.value.intent]) || { label: '' })
const side = computed(() => (lead.value && SIDE[lead.value.side]) || { label: '' })

const rows = computed(() => {
  const l = lead.value
  if (!l) return []
  const dash = v => (v && String(v).trim()) || '—'
  const hidden = v => (v && String(v).trim()) || '—（对方未隐藏时返回）'
  const genderPos = [l.gender, l.position].filter(Boolean).join(' · ')
  // 昵称并入主名副行展示、归属承接人保留在头像副行；此处不再重复列出
  const list = [
    ['客户类型', side.value.label || '—'],
    ['企业名', hidden(l.company)],
    ['所在群', l.groupNick || ''],
    ['性别 / 职位', genderPos || '—'],
    ['手机', dash(l.mobile)],
    ['地区', dash(l.region)],
    ['意向品类', dash(l.cat)],
    ['工况', dash(l.workCondition)],
    ['量级', dash(l.scale)],
    ['交期', dash(l.deadline)],
    ['来源触点', SOURCE[l.source]],
    ['绑定状态', bind.value.label],
    ['跟进备注', dash(l.note)]
  ]
  return list.filter(r => r[1] !== '')
})

// 昵称与主名不一致时（带后缀 / 微信号），在主名副行补充展示；一致则不重复
const nicknameDiff = computed(() => {
  const l = lead.value
  return !!(l && l.nickname && l.nickname !== l.name)
})

// 标签三组：来源（渠道归因自动 + 人工确认）/ 行为（rule 采集 + 人工确认）/ 意向（人工研判）
const sourceTags = computed(() => (lead.value ? [SOURCE[lead.value.source]] : []))
const behaviorTags = computed(() => (lead.value?.behaviorTags || []).map(k => TAGS.behavior[k]).filter(Boolean))
const intentTags = computed(() => [intent.value.label].filter(Boolean))
const isManual = computed(() => bind.value.k === 'manual')

// GAP-8 状态机流转：下拉只列当前状态的合法可流转目标；越级不在选项内，兜底再走一次状态机校验
function transitionTargets(field) {
  if (!lead.value) return []
  return (ALLOWED_TRANSITIONS[field] && ALLOWED_TRANSITIONS[field][lead.value[field]]) || []
}
function transitionOptions(field) {
  const dict = field === 'stage' ? STAGE : field === 'intent' ? INTENT : BIND
  const cur = lead.value ? lead.value[field] : null
  const targets = transitionTargets(field)
  const opts = [{ val: cur, label: dict[cur]?.label || cur, current: true }]
  targets.forEach(t => { if (t !== cur) opts.push({ val: t, label: dict[t]?.label || t, current: false }) })
  return opts
}
function onTransition(field, to) {
  if (!lead.value || to === lead.value[field]) return
  const r = store.transitionLead(lead.value.id, field, to)
  if (!r.ok) { ElMessage.warning(r.reason); return }
  ElMessage.success('状态已按状态机流转并留痕（Mock 演示）')
}

// 群聊没有单一外部客户：右侧展示群信息态，不沿用 currentLead 的 CRM 数据
const isGroup = computed(() => store.currentConv?.kind === 'group')
const groupConv = computed(() => store.currentConv)

const metrics = computed(() => {
  const l = lead.value
  if (!l) return []
  const view = Number.isFinite(l.views) ? l.views : 10 + l.share * 2 + l.fav
  const click = Number.isFinite(l.clicks) ? l.clicks : 3 + l.share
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
  <div class="crm-detail">
    <div class="crm-scroll">
      <div v-if="isGroup" class="crm-group">
        <div class="crm-profile">
          <div class="cp-top">
            <div class="cp-avatar is-group">{{ groupConv?.avatar || '群' }}</div>
            <div class="cp-main">
              <div class="cp-name">{{ groupConv?.name }} <span class="lc-tag plain">外部群</span></div>
              <div class="cp-sub">群主：{{ groupConv?.owner || '—' }}</div>
              <div class="cp-sub">{{ groupConv?.members || '—' }} 位成员</div>
            </div>
          </div>
        </div>
        <div class="crm-rows">
          <div class="crm-row"><span class="k">群类型</span><span class="v">外部客户服务群</span></div>
          <div class="crm-row"><span class="k">群主 / 顾问</span><span class="v">{{ groupConv?.owner || '—' }}</span></div>
          <div class="crm-row"><span class="k">群成员</span><span class="v">{{ groupConv?.members || '—' }} 人</span></div>
          <div class="crm-row"><span class="k">消息免打扰</span><span class="v">{{ groupConv?.muted ? '已开启' : '未开启' }}</span></div>
        </div>
        <div class="board-note">群成员、群公告与群管理以企业微信官方群能力为准；本演示不产生真实群操作，群内仅流转已审核的脱敏供需内容。</div>
      </div>

      <template v-else-if="lead">
      <div class="crm-profile">
        <div class="cp-top">
          <div class="cp-avatar">{{ lead?.name?.slice(0, 1) }}</div>
          <div class="cp-main">
            <div class="cp-name">{{ lead?.name }} <span v-if="nicknameDiff" class="cp-nick">昵称：{{ lead?.nickname }}</span><span class="lc-tag" :class="stage.k">{{ stage.label }}</span><span v-if="lead?.paused" class="lc-tag k-pause">暂停联系</span><span v-if="lead?.lastWake" class="lc-tag" :class="lead.lastWake === '回流' ? 'k-wake-back' : 'k-wake-still'">唤醒·{{ lead.lastWake }}</span></div>
            <div class="cp-sub">归属承接人：{{ lead?.owner || '待分配' }}</div>
            <div class="cp-sub">已添加 {{ lead?.addedAt || '10:24' }}</div>
            <div v-if="lead?.pauseNote" class="cp-sub cp-pause">暂停原因：{{ lead.pauseNote }}；降频维持，不进入高压召回。</div>
          </div>
        </div>

        <div class="crm-rows">
          <div v-for="r in rows" :key="r[0]" class="crm-row">
            <span class="k">{{ r[0] }}</span><span class="v">{{ r[1] }}</span>
          </div>
        </div>
        <div class="board-note src-note">字段来源：地区 / 品类 / 工况 / 量级为表单直填；企业名 / 昵称 / 职位为对方授权后返回；跟进备注为人工补录；归属人与 E1 阶段由服务端 / App 同步，私域只读不改写。</div>

        <div class="bind-card">
          <div class="bind-head">
            <span class="bind-title">账号绑定</span>
            <span class="lc-tag" :class="bind.k">{{ bind.label }}</span>
          </div>
          <div v-if="boundUser" class="bind-user">
            <div class="bu-avatar">{{ boundUser.name.slice(0, 1) }}</div>
            <div class="bu-main">
              <div class="bu-name">{{ boundUser.name }}</div>
              <div class="bu-sub">{{ api.user.tagOf(boundUser) }} · {{ maskMobile(boundUser.mobile) }}</div>
              <div class="bu-sub bu-co">{{ boundUser.company || boundUser.account }}</div>
            </div>
          </div>
          <div v-else-if="isManual" class="bind-empty">人工核实中：企微线索与后台账号双来源保留、暂不自动合并；依据昵称、群昵称、企业名与会话告知的部分手机号比对，转人工工单核实。</div>
          <div v-else class="bind-empty">企微外部联系人与后台账号分属两套 ID 体系，核实后手动关联。</div>
          <div class="bind-ops">
            <button v-if="!boundUser" class="btn-ghost" type="button" @click="openBind">＋ 关联后台账号</button>
            <template v-else>
              <button class="btn-ghost sm" type="button" @click="openBind">更换</button>
              <button class="btn-ghost danger sm" type="button" @click="confirmUnbind">解绑</button>
            </template>
          </div>
        </div>

        <div class="tag-groups">
          <div class="tag-group">
            <span class="tg-label">来源</span>
            <span v-for="t in sourceTags" :key="'src-' + t" class="crm-tag k-plain">{{ t }}</span>
            <span class="crm-tag k-plain">{{ (lead?.cat || '').split('/')[0].trim() }}</span>
          </div>
          <div class="tag-group">
            <span class="tg-label">行为</span>
            <span v-for="t in behaviorTags" :key="'act-' + t" class="crm-tag k-behavior">{{ t }}</span>
            <span class="tg-note">人工确认</span>
          </div>
          <div class="tag-group">
            <span class="tg-label">意向</span>
            <span v-for="t in intentTags" :key="'int-' + t" class="crm-tag k-engine">{{ t }}</span>
            <span class="tg-note">人工研判 · 存档会话仅作线索</span>
          </div>
        </div>

        <div v-if="sensitiveList.length" class="sensitive-block">
          <div class="sb-cap">敏感诉求留痕（回受控页办理）</div>
          <div v-for="(s, i) in sensitiveList" :key="i" class="sb-item">
            <div class="sb-head">
              <span class="sb-tag" :class="'k-' + s.kind">{{ s.label }}</span>
              <span class="sb-time">{{ s.time }}</span>
            </div>
            <div class="sb-note">{{ s.note }}</div>
            <div class="sb-route">处置：敏感动作统一回 App 受控页（{{ s.route === 'app_return' ? 'App 回流' : s.route }}），私域不沉淀资质原件与私人联系方式。</div>
          </div>
        </div>

        <div class="crm-metrics">
          <div v-for="m in metrics" :key="m.k" class="crm-metric">
            <div class="mv">{{ m.v }}</div><div class="ml">{{ m.k }}</div>
          </div>
        </div>
        <div class="board-note">演示数据 · 指标口径以正式埋点回写为准。</div>
        <div class="edit-row">
          <button class="btn-ghost sm" type="button" @click="openTransfer">转交专人 / 交接</button>
        </div>
      </div>

      <div class="crm-tabs">
        <button class="crm-tab" :class="{ active: crmTab === 'follow' }" @click="crmTab = 'follow'">跟进记录</button>
        <button class="crm-tab" :class="{ active: crmTab === 'archive' }" @click="crmTab = 'archive'">信息存档</button>
      </div>

      <div class="crm-body">
        <div v-if="crmTab === 'follow'">
          <div class="stage-cap">需求阶段（E1 · App 同步只读）</div>
          <div class="stage-steps">
            <div v-for="(name, i) in E1_STEPS" :key="name" class="step" :class="i < (lead?.e1 || 0) ? 'done' : i === lead?.e1 ? 'cur' : ''">
              <span class="dot"></span><span class="sl">{{ name }}</span>
            </div>
          </div>
          <div class="board-note">演示态：不自动定级、不自动转单；阶段推进与意向变更须落在可流转集合内，E1 由 App 同源同步只读回写，冲突以 App 正式态为准并记录差异。</div>
          <div class="sm-box">
            <div class="sm-cap">状态机流转（人工把关 · 仅可逐级流转）</div>
            <div class="sm-row">
              <label>跟进阶段</label>
              <select class="fm-input" :value="lead?.stage" @change="onTransition('stage', $event.target.value)">
                <option v-for="o in transitionOptions('stage')" :key="o.val" :value="o.val" :disabled="o.current">{{ o.label }}</option>
              </select>
            </div>
            <div class="sm-row">
              <label>意向分级</label>
              <select class="fm-input" :value="lead?.intent" @change="onTransition('intent', $event.target.value)">
                <option v-for="o in transitionOptions('intent')" :key="o.val" :value="o.val" :disabled="o.current">{{ o.label }}</option>
              </select>
            </div>
            <div class="sm-row">
              <label>绑定关系</label>
              <select class="fm-input" :value="lead?.bind" @change="onTransition('bind', $event.target.value)">
                <option v-for="o in transitionOptions('bind')" :key="o.val" :value="o.val" :disabled="o.current">{{ o.label }}</option>
              </select>
            </div>
            <div class="sm-bound">越级跳变在前端即拦截、不下发；可流转集合为演示口径，真实状态机以服务端为准，App 同源状态私域不改写。</div>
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
      </template>
      <div v-else class="crm-empty">
        <div class="ce-ic">助</div>
        <div class="ce-title">应用助手 / 无绑定客户会话</div>
        <div class="ce-desc">该会话为平台助手通知或尚未挂接外部客户，右侧不展示客户档案；客户留资、归属与画像在挂接后由后台回写。</div>
      </div>
    </div>

    <!-- 底部固定操作条：核心高频动作固定在工具栏底部，不随档案滚动；仅 1v1 客户态显示 -->
    <div v-if="lead && !isGroup" class="crm-action-bar">
      <button class="btn-primary ab-main" type="button" @click="openFollow">新增跟进</button>
      <button class="btn-ghost ab-side" type="button" @click="openEdit">编辑资料</button>
      <div class="ab-contact">
        <WecomContactEntry :lead="lead" panel-mode size="sm" />
      </div>
    </div>

    <WecomModal title="新增跟进" scope="panel" :visible="followOpen" @close="followOpen = false">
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

    <WecomModal title="编辑客户资料" scope="panel" :visible="editOpen" @close="editOpen = false">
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

    <WecomModal title="关联后台账号" scope="panel" :visible="bindOpen" @close="bindOpen = false">
      <div class="fm-field">
        <input v-model="bindKeyword" class="fm-input" placeholder="搜索姓名 / 企业 / 账号 / 手机号" />
      </div>
      <div class="bind-list">
        <div v-for="u in bindCandidates" :key="u.id" class="bind-option" :class="{ active: bindPicked === u.id }" @click="bindPicked = u.id">
          <span class="bu-avatar sm">{{ u.name.slice(0, 1) }}</span>
          <span class="bo-main">
            <span class="bo-name">{{ u.name }}<span class="bo-tag">{{ api.user.tagOf(u) }}</span></span>
            <span class="bo-sub">{{ u.company || u.account || '—' }}</span>
          </span>
          <span class="bo-mobile">{{ maskMobile(u.mobile) }}</span>
        </div>
        <div v-if="!bindCandidates.length" class="bind-empty">未匹配到后台账号</div>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="bindOpen = false">取消</button>
        <button class="btn-primary" @click="submitBind">确认关联</button>
      </template>
    </WecomModal>

    <WecomModal title="转交 / 离职交接清单" scope="panel" :visible="transferOpen" @close="transferOpen = false">
      <div class="hm-box">
        <div class="fm-field">
          <label>接收承接人</label>
          <select v-model="transferOwner" class="fm-input">
            <option v-for="o in TRANSFER_OWNERS" :key="o" :value="o">{{ o }}</option>
          </select>
        </div>
        <label class="hm-inherit">
          <input type="checkbox" v-model="transferInherit" />
          离职整体继承：历史画像与跟进记录沿用、不另建重复档案
        </label>
        <div class="hm-cap">交接清单（齐全后方可转出）</div>
        <div class="hm-list">
          <div v-for="it in transferChecklist" :key="it.key" class="hm-item" :class="{ ok: it.ok }">
            <span class="hm-mark">{{ it.ok ? '✓' : '!' }}</span>
            <div class="hm-main">
              <div class="hm-label">{{ it.label }}</div>
              <div class="hm-detail">{{ it.detail }}</div>
            </div>
          </div>
        </div>
        <div class="fm-field">
          <label>交接备注（可选）</label>
          <textarea v-model="transferNote" rows="2" class="fm-input" placeholder="补充交接要点，随记录一并移交"></textarea>
        </div>
        <div class="hm-bound">交接过程与归属变更仅内部留痕，客户侧不感知内部转派；离职继承由后台审核开通，真实归属以服务端为准。</div>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="transferOpen = false">取消</button>
        <button class="btn-primary" :disabled="!transferReady" @click="submitTransfer">确认转交</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.crm-detail { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #fff; }

.crm-scroll { flex: 1; overflow-y: auto; padding: 18px 16px; }
.crm-empty { padding: 40px 18px; text-align: center; color: #8a93a6; }
.ce-ic { width: 46px; height: 46px; border-radius: 12px; background: #f0f3f8; color: #8a93a6; display: flex; align-items: center; justify-content: center; font-weight: 600; margin: 0 auto 12px; }
.ce-title { font-size: 14px; font-weight: 600; color: #33394a; margin-bottom: 6px; }
.ce-desc { font-size: 12px; line-height: 1.7; }
.cp-top { display: flex; gap: 10px; }
.cp-avatar { width: 42px; height: 42px; border-radius: 10px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.cp-avatar.is-group { background: $wm-blue; font-size: 15px; }
.cp-main { flex: 1; min-width: 0; }
.cp-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.cp-nick { font-size: 12px; font-weight: 400; color: $color-text-placeholder; margin-left: 6px; }
.cp-sub { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }
.cp-pause { color: $wm-orange; }
.lc-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; white-space: nowrap; }
.lc-tag.k-pause { color: $wm-orange; background: $wm-orange-soft; }
.lc-tag.k-wake-back { color: $wm-green; background: $wm-green-soft; }
.lc-tag.k-wake-still { color: $color-text-placeholder; background: $color-info-bg; }

.crm-rows { margin-top: 14px; display: flex; flex-direction: column; }
.crm-row { display: grid; grid-template-columns: 76px 1fr; gap: 10px; font-size: 12.5px; padding: 6px 0; align-items: baseline; }
.crm-row + .crm-row { border-top: 1px dashed $color-border-light; }
.crm-row .k { color: $color-text-placeholder; }
.crm-row .v { color: $color-text-regular; min-width: 0; overflow-wrap: break-word; }

.tag-groups { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.tag-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tg-label { font-size: 11px; color: $color-text-placeholder; width: 34px; flex: none; }
.tg-note { font-size: 10px; color: $color-text-placeholder; }
.crm-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; }
.k-engine { background: $wm-orange-soft; color: $wm-orange; }
.k-behavior { background: $wm-teal-soft; color: $wm-teal; }
.k-plain { color: $color-text-placeholder; background: $color-info-bg; }
.src-note { margin-top: 8px; }

.sensitive-block { margin-top: 14px; display: flex; flex-direction: column; gap: 10px; }
.sb-cap { font-size: 13px; color: $color-text-regular; }
.sb-item { border: 1px solid $color-border-light; border-radius: 10px; background: $wm-bg-subtle; padding: 10px 12px; }
.sb-head { display: flex; align-items: center; justify-content: space-between; }
.sb-tag { font-size: 11px; border-radius: 4px; padding: 2px 8px; }
.sb-tag.k-k1 { background: $wm-orange-soft; color: $wm-orange; }
.sb-tag.k-k2 { background: $wm-blue-soft; color: $wm-blue; }
.sb-tag.k-k3 { background: $wm-purple-soft; color: $wm-purple; }
.sb-time { font-size: 11px; color: $color-text-placeholder; }
.sb-note { margin-top: 6px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.sb-route { margin-top: 5px; font-size: 11.5px; color: $color-text-placeholder; line-height: 1.5; }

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
.step.done .dot { background: $wm-green; border-color: $wm-green; }
.step.cur .dot { border-color: $wm-blue; background: $wm-blue-soft; }
.step.done { color: $color-text-regular; }

.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: $wm-radius-control; padding: 7px 11px; font-size: 12.5px; cursor: pointer; }
/* 原位低频 / 危险操作：小号按钮 */
.btn-ghost.sm { padding: 6px 10px; font-size: 12px; border-radius: $wm-radius-control; }

/* 底部固定操作条：吸附工具栏可视底部，不随档案内容滚动 */
.crm-action-bar { position: sticky; bottom: 0; z-index: 10; display: grid; grid-template-columns: repeat(3, 1fr); align-items: center; gap: 8px; padding: 10px 14px; background: #fff; border-top: 1px solid $color-border-light; }
.crm-action-bar .ab-main,
.crm-action-bar .ab-side,
.crm-action-bar .ab-contact { min-width: 0; }
.crm-action-bar :deep(.wce.is-sm) { width: 100%; }
.crm-action-bar .ab-main,
.crm-action-bar .ab-side,
.crm-action-bar :deep(.wce-primary),
.crm-action-bar :deep(.wce-ghost) { height: 36px; display: inline-flex; align-items: center; justify-content: center; line-height: 1; }
.crm-action-bar .ab-main { padding: 0 12px; font-size: 13px; border-radius: $wm-radius-control; }
.crm-action-bar .ab-side { padding: 0 12px; font-size: 12.5px; border-radius: $wm-radius-control; }
.crm-action-bar :deep(.wce-primary),
.crm-action-bar :deep(.wce-ghost) { padding: 0 10px; font-size: 12.5px; border-radius: $wm-radius-control; }
.crm-action-bar :deep(.wce-row) { gap: 6px; }
.crm-action-bar :deep(.wce-row .wce-ghost),
.crm-action-bar :deep(.wce-row .wce-primary) { flex: 1; padding: 9px 6px; font-size: 12px; }
.crm-action-bar :deep(.wce-primary svg) { display: none; }

.todo-list, .tl { display: flex; flex-direction: column; gap: 12px; }
.todo { display: flex; gap: 10px; cursor: pointer; }
.todo.done .td-t { text-decoration: line-through; color: $color-text-placeholder; }
.td-check { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid $color-border; display: flex; align-items: center; justify-content: center; flex: none; margin-top: 2px; color: $wm-green; }
.todo.done .td-check { background: $wm-green-soft; border-color: $wm-green; }
.td-t { font-size: 13px; color: $color-text-primary; }
.td-s { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; line-height: 1.5; }

.tl-item { display: flex; gap: 10px; }
.tl-dot { width: 8px; height: 8px; border-radius: 50%; background: $wm-blue; margin-top: 6px; flex: none; }
.tl-main { flex: 1; min-width: 0; }
.tl-line { display: flex; justify-content: space-between; }
.tl-who { font-size: 12.5px; font-weight: 500; color: $color-text-primary; }
.tl-time { font-size: 11px; color: $color-text-placeholder; }
.tl-content { font-size: 12.5px; color: $color-text-regular; margin-top: 3px; line-height: 1.5; }
.tl-way { display: inline-block; font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 6px; margin-right: 6px; }

.arch-list { display: flex; flex-direction: column; gap: 12px; }
.arch-item { display: flex; gap: 10px; background: #fff; border-radius: 11px; padding: 12px; }
.ai-ico { width: 34px; height: 34px; border-radius: 9px; background: $wm-bg-soft; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; flex: none; }
.ai-main { flex: 1; min-width: 0; }
.ai-name { font-size: 13px; color: $color-text-primary; }
.ai-meta { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }
.ai-tag { font-size: 10.5px; color: $color-text-placeholder; background: $color-info-bg; border-radius: 4px; padding: 1px 7px; align-self: flex-start; }

.edit-row { margin-top: 12px; }
.fm-field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
.fm-field label { font-size: 13px; color: $color-text-regular; }
.fm-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; font-family: inherit; color: $color-text-primary; background: #fff; outline: none; }
.fm-input:focus { border-color: $wm-blue; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.btn-primary { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary:hover { background: $wm-blue-hover; }

.bind-card { margin-top: 12px; background: #fff; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.bind-head { display: flex; align-items: center; justify-content: space-between; }
.bind-title { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.bind-user { display: flex; gap: 10px; }
.bu-avatar { width: 34px; height: 34px; border-radius: 9px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.bu-avatar.sm { width: 30px; height: 30px; border-radius: 8px; }
.bu-main { flex: 1; min-width: 0; }
.bu-name { font-size: 13px; color: $color-text-primary; font-weight: 500; }
.bu-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 2px; }
.bu-sub.bu-co { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bind-empty { font-size: 12px; color: $color-text-placeholder; line-height: 1.5; }
.bind-ops { display: flex; gap: 8px; }
.btn-ghost.danger { border-color: $wm-danger-text; color: $wm-danger-text; background: #fff; }
.bind-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
.bind-option { display: flex; align-items: center; gap: 10px; border: 1px solid $color-border-light; border-radius: 10px; padding: 10px; cursor: pointer; }
.bind-option.active { border-color: $wm-blue; background: $wm-blue-soft; }
.bo-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.bo-name { font-size: 13px; color: $color-text-primary; font-weight: 500; display: flex; align-items: center; gap: 6px; }
.bo-tag { font-size: 10.5px; color: $color-text-placeholder; background: $color-info-bg; border-radius: 4px; padding: 1px 6px; }
.bo-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bo-mobile { font-size: 12px; color: $color-text-regular; flex: none; }

/* GAP-7 交接清单 */
.hm-box { display: flex; flex-direction: column; gap: 13px; }
.hm-inherit { display: flex; align-items: center; gap: 8px; font-size: 13px; color: $color-text-regular; }
.hm-inherit input { width: 15px; height: 15px; }
.hm-cap { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.hm-list { display: flex; flex-direction: column; gap: 9px; }
.hm-item { display: flex; gap: 10px; align-items: flex-start; border: 1px solid $color-border-light; border-radius: 10px; padding: 10px 12px; background: #fff; }
.hm-mark { width: 20px; height: 20px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }
.hm-item.ok .hm-mark { background: $wm-green-soft; color: $wm-green; }
.hm-item:not(.ok) .hm-mark { background: $wm-orange-warn-soft; color: $wm-orange-warn; }
.hm-main { display: flex; flex-direction: column; gap: 3px; }
.hm-label { font-size: 13px; color: $color-text-primary; }
.hm-detail { font-size: 12px; color: $color-text-placeholder; }
.hm-bound { font-size: 12px; color: $color-text-placeholder; background: $wm-bg-subtle; border-radius: 9px; padding: 9px 12px; line-height: 1.6; }
.btn-ghost:disabled { opacity: .5; cursor: not-allowed; }

/* GAP-8 状态机流转 */
.sm-box { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; display: flex; flex-direction: column; gap: 11px; margin: 12px 0; }
.sm-cap { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.sm-row { display: flex; align-items: center; gap: 10px; }
.sm-row label { width: 62px; flex: none; font-size: 12.5px; color: $color-text-regular; }
.sm-row .fm-input { flex: 1; padding: 7px 10px; font-size: 12.5px; }
.sm-bound { font-size: 12px; color: $color-text-placeholder; background: $wm-bg-subtle; border-radius: 9px; padding: 9px 12px; line-height: 1.6; }
</style>
