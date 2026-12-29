import { defineStore } from 'pinia'
import * as wecomMock from '@/api/mock/wecom'
import { RECEIPT_TYPE, RECEIPT_LS_KEY } from '@/api/mock/wecom'

/**
 * 私域承接（企微工作台）共享状态
 * 仅 A 演示层 Mock；跨组件联动状态集中在此，子组件通过 store 读写。
 */
const BIND_LS_KEY = 'engchain-wecom-bind'
const OWNER_LS_KEY = 'engchain-wecom-owner'
// 运营自建素材/话术（免审批、本人专用；演示态本地闭环，不接后端审核流）
const MINE_LS_KEY = 'engchain-wecom-mine-content'

function readBindLS() {
  try {
    const raw = localStorage.getItem(BIND_LS_KEY)
    if (!raw) return null
    const obj = JSON.parse(raw)
    return obj && typeof obj === 'object' ? obj : null
  } catch { return null }
}
function writeBindLS(map) {
  try { localStorage.setItem(BIND_LS_KEY, JSON.stringify(map)) } catch { /* 忽略写入失败 */ }
}
// 队列接手归属持久化（演示态）：leadId -> owner；刷新后覆盖种子，接手状态不回退
function readOwnerLS() {
  try {
    const raw = localStorage.getItem(OWNER_LS_KEY)
    if (!raw) return null
    const obj = JSON.parse(raw)
    return obj && typeof obj === 'object' ? obj : null
  } catch { return null }
}
function writeOwnerLS(map) {
  try { localStorage.setItem(OWNER_LS_KEY, JSON.stringify(map)) } catch { /* 忽略写入失败 */ }
}

// 跨标签回执通道（Mock）：落地页写入本地存储，主会话标签订阅 storage 事件后回写；真实已读/点击/落库归后端
function readReceiptsLS() {
  try {
    const raw = localStorage.getItem(RECEIPT_LS_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch { return [] }
}
function writeReceiptsLS(arr) {
  try { localStorage.setItem(RECEIPT_LS_KEY, JSON.stringify(arr.slice(-50))) } catch { /* 忽略写入失败 */ }
}
function readMineLS() {
  try {
    const raw = localStorage.getItem(MINE_LS_KEY)
    const obj = raw ? JSON.parse(raw) : { materials: [], scripts: [] }
    return {
      materials: Array.isArray(obj.materials) ? obj.materials : [],
      scripts: Array.isArray(obj.scripts) ? obj.scripts : []
    }
  } catch { return { materials: [], scripts: [] } }
}
function writeMineLS(mine) {
  try { localStorage.setItem(MINE_LS_KEY, JSON.stringify(mine)) } catch { /* 忽略写入失败 */ }
}
export const useWecomStore = defineStore('wecom', {
  state: () => ({
    loaded: false,
    leads: [],
    leadExtra: {},
    materials: [],
    scripts: [],
    cards: [],
    conversations: [],
    // 接待队列（承接闭环：接手后同步归属与状态）
    queue: [],
    channels: [],
    distributors: [],
    groups: [],
    moments: [],
    // 当前选中
    currentConvId: 'c1',
    currentLeadId: 'QY-1001',
    // 聊天侧边栏开合（消息视图；对应官方聊天工具栏，不做专注态）
    sidebarOpen: true,
    // 聊天工具栏当前应用标签：detail / material / send / leads / card
    toolbarApp: 'detail',
    // 会话草稿：convId → 文本
    drafts: {},
    // 工作台：当前打开的应用主页 key，空值表示宫格视图；常用应用 key 集合
    currentApp: '',
    favoriteApps: [],
    // 客户联系视图页签：customers / groups / moments
    customersTab: 'customers',
    // 出站消息队列：素材/卡片发送后同步到会话流
    outbox: [],
    // 已发卡片归属：leadId → [cardId]，用于历史发送去重演示
    sentCards: {},
    // 请求客户详情打开编辑弹窗：台账/列表“编辑资料”跨组件一次性信号，消费后清空
    pendingEditLeadId: null,
    // GAP-7 转交抽屉跨组件一次性信号
    pendingTransferLeadId: null,
    // 内容反馈留痕（GAP-1）：素材/话术一键反馈，仅内部留痕，不改素材可发状态与锁定句
    feedbacks: [],
    // GAP-6 演示当前内部角色（真实鉴权与可见范围归后端权限服务）：service / operation / platform
    currentRole: 'service',
    // 客户侧回执记录（浏览/点击/留资/确认/收藏/分享，前端 Mock 闭环）
    receipts: [],
    // 会话脚本已消费节点游标：convId -> 已追加脚本节点数（切换会话/出站接续用）
    scriptCursor: {}
  }),

  getters: {
    currentConv(state) {
      return state.conversations.find(c => c.id === state.currentConvId) || null
    },
    currentLead(state) {
      return state.leads.find(l => l.id === state.currentLeadId) || null
    },
    currentExtra(state) {
      return state.leadExtra[state.currentLeadId] || { todos: [], follow: [], arch: [] }
    },
    // GAP-6 角色可见范围（演示 Mock；真实权限归后端）：service 仅本人名下 / operation 本团队 / platform 全部概览
    visibleLeads(state) {
      if (state.currentRole === 'platform') return state.leads
      if (state.currentRole === 'operation') return state.leads.filter(l => l.owner && l.owner !== '待分配')
      return state.leads.filter(l => l.owner === wecomMock.DEMO_ADVISOR)
    },
    visibleConvs(state) {
      const vIds = new Set(this.visibleLeads.map(l => l.id))
      return state.conversations.filter(c => {
        if (c.kind === 'app') return true
        if (c.kind === 'group') return state.currentRole !== 'service' || c.owner === wecomMock.DEMO_ADVISOR
        return !c.leadId || vIds.has(c.leadId)
      })
    }
  },

  actions: {
    async init() {
      if (this.loaded) return
      const [leads, materials, scripts, cards, conversations, channels, distributors, groups, moments, queue] = await Promise.all([
        wecomMock.listLeads(),
        wecomMock.listMaterials(),
        wecomMock.listScripts(),
        wecomMock.listCards(),
        wecomMock.listConversations(),
        wecomMock.listChannels(),
        wecomMock.listDistributors(),
        wecomMock.listGroups(),
        wecomMock.listMoments(),
        wecomMock.listReceptionQueue()
      ])
      this.leads = leads
      this.queue = queue
      // 队列接手归属持久化覆盖（演示态）：localStorage 覆盖种子 owner，解绑/回退留痕由调用方处理
      const ownerLS = readOwnerLS()
      if (ownerLS) {
        this.leads.forEach(l => {
          if (Object.prototype.hasOwnProperty.call(ownerLS, l.id)) {
            l.owner = ownerLS[l.id]
          }
        })
      }
      // 手动绑定关系持久化（演示态）：localStorage 覆盖种子 boundUid，解绑记为 null
      const bindLS = readBindLS()
      if (bindLS) {
        this.leads.forEach(l => {
          if (Object.prototype.hasOwnProperty.call(bindLS, l.id)) {
            const uid = bindLS[l.id]
            if (uid) { l.boundUid = uid; l.bind = 'bound' }
            else { delete l.boundUid; l.bind = 'pending' }
          }
        })
      }
      // 运营自建素材/话术（免审批）并入种子，演示态本地持久化；真实归属与审核归后端
      const mineLS = readMineLS()
      this.materials = [...materials, ...mineLS.materials]
      this.scripts = [...scripts, ...mineLS.scripts]
      this.cards = cards
      this.conversations = conversations
      this.channels = channels
      this.distributors = distributors
      this.groups = groups
      this.moments = moments
      // 已发卡片归属（演示去重）
      this.sentCards = {}
      cards.forEach(c => (c.sentBy || []).forEach(leadId => {
        (this.sentCards[leadId] ||= []).push(c.id)
      }))
      // 台账附加
      this.leadExtra = {}
      leads.forEach(l => { this.leadExtra[l.id] = wecomMock.leadExtra(l.id) })
      // 跨标签回执归档（演示态，刷新后只读并入，不重复累加指标）
      this.receipts = readReceiptsLS()
      this.loaded = true
    },
    selectConv(id) {
      this.currentConvId = id
      const conv = this.conversations.find(c => c.id === id)
      if (!conv) return
      conv.unread = 0
      // 单聊外部客户：第 4 列客户详情随会话切换到对应 lead；
      // 群聊无单一 lead，保留 currentLeadId 供其他 Pane 使用，由客户详情视图按群态展示。
      if (conv.kind === 'single' && conv.leadId) this.currentLeadId = conv.leadId
    },
    selectLead(id) {
      this.currentLeadId = id
    },
    // 手动绑定后台 App 账号（顾问人工核实后关联两套 ID 体系）
    bindLead(leadId, uid) {
      const lead = this.leads.find(l => l.id === leadId)
      if (!lead) return
      lead.boundUid = uid
      lead.bind = 'bound'
      const map = readBindLS() || {}
      map[leadId] = uid
      writeBindLS(map)
    },
    // 解绑：回到待匹配，绑定关系留痕由调用方写入跟进/存档
    unbindLead(leadId) {
      const lead = this.leads.find(l => l.id === leadId)
      if (!lead) return
      delete lead.boundUid
      lead.bind = 'pending'
      const map = readBindLS() || {}
      map[leadId] = null
      writeBindLS(map)
    },
    // GAP-8 状态机流转：先查可流转集合，越级即拦截不下发；合法流转才改字段并按事件码留痕
    transitionLabel(field, val) {
      const dict = field === 'stage' ? wecomMock.STAGE : field === 'intent' ? wecomMock.INTENT : wecomMock.BIND
      return (dict[val] && dict[val].label) || val
    },
    transitionLead(leadId, field, to) {
      const lead = this.leads.find(l => l.id === leadId)
      if (!lead) return { ok: false, reason: '客户不存在' }
      const from = lead[field]
      if (from === to) return { ok: false, reason: '状态未发生变化' }
      if (!wecomMock.canTransition(field, from, to)) {
        return { ok: false, reason: `越级拦截：${this.transitionLabel(field, from)} 不可直接变更为 ${this.transitionLabel(field, to)}，请按状态机逐级流转（真实状态以后端为准）` }
      }
      const fromLabel = this.transitionLabel(field, from)
      const toLabel = this.transitionLabel(field, to)
      lead[field] = to
      const extra = this.leadExtra[leadId]
      if (extra) {
        const ev = field === 'stage' ? 'stage_advanced' : field === 'intent' ? 'intent_changed' : 'identity_bound'
        extra.arch.unshift({
          name: `${fromLabel} → ${toLabel}`,
          meta: `状态机流转（${ev}）：${fromLabel} → ${toLabel}，人工把关留痕；真实状态以服务端为准`,
          tag: '状态变更',
          time: '刚刚'
        })
      }
      return { ok: true }
    },
    // 按企微客户找到对应单聊会话（供"企微联系"定位）
    convOfLead(leadId) {
      return this.conversations.find(c => c.kind === 'single' && c.leadId === leadId) || null
    },
    toggleSidebar() {
      this.sidebarOpen = !this.sidebarOpen
    },
    setToolbarApp(key) {
      this.toolbarApp = key
    },
    setDraft(convId, text) {
      if (text) this.drafts[convId] = text
      else delete this.drafts[convId]
    },
    setCurrentApp(key) {
      this.currentApp = key
    },
    toggleFavorite(key) {
      const i = this.favoriteApps.indexOf(key)
      if (i >= 0) this.favoriteApps.splice(i, 1)
      else this.favoriteApps.push(key)
    },
    setCustomersTab(tab) {
      this.customersTab = tab
    },
    pushOutgoing(msg) {
      this.outbox.push(msg)
    },
    markSent(leadId, cardId) {
      if (!this.sentCards[leadId]) this.sentCards[leadId] = []
      if (!this.sentCards[leadId].includes(cardId)) this.sentCards[leadId].push(cardId)
    },
    requestEditLead(leadId) {
      this.pendingEditLeadId = leadId || this.currentLeadId
    },
    clearEditLead() {
      this.pendingEditLeadId = null
    },
    requestTransferLead(leadId) {
      this.pendingTransferLeadId = leadId || this.currentLeadId
    },
    clearTransferLead() {
      this.pendingTransferLeadId = null
    },
    // GAP-6 切换演示角色（真实登录角色与权限由后端鉴权下发）
    setRole(role) {
      this.currentRole = role
    },
    // GAP-7 转交 / 离职交接：清单齐全后变更 owner，写内部留痕；历史画像与沟通记录沿用、不另建重复档案，客户侧不感知内部转派
    transferLead(leadId, newOwner, opts) {
      const lead = this.leads.find(l => l.id === leadId)
      if (!lead) return null
      const prevOwner = lead.owner || '待分配'
      const inherit = !!(opts && opts.inherit)
      const handoverNote = (opts && opts.note) || ''
      lead.owner = newOwner
      const extra = this.leadExtra[leadId]
      if (extra) {
        extra.arch.unshift({
          name: inherit ? '离职继承 · 整体移交' : '转交专人',
          meta: `归属：${prevOwner} → ${newOwner} · ${inherit ? '离职整体继承，历史画像与跟进记录沿用、不另建档案' : '交接清单齐全后转出'}${handoverNote ? ' · 备注：' + handoverNote : ''} · 客户侧不感知内部转派`,
          tag: '归属变更',
          time: '刚刚'
        })
      }
      return lead
    },
    // 队列接手闭环：待分配线索归属当前演示顾问，同步队列/台账/档案留痕并持久化（演示态，真实分配归后端）
    acceptLead(leadId) {
      const lead = this.leads.find(l => l.id === leadId)
      if (!lead) return { ok: false, reason: '客户不存在' }
      const prevOwner = lead.owner || '待分配'
      if (prevOwner !== '待分配') return { ok: true, already: true, lead }
      // 状态机校验：沉睡/待接待回流 → 跟进中（合法流转，越级由 transitionLead 拦截）
      this.transitionLead(leadId, 'stage', 'following')
      lead.owner = wecomMock.DEMO_ADVISOR
      // 同步接待队列条目（队列按 name 匹配，无 leadId 字段）
      const q = this.queue.find(x => x.name === lead.name)
      if (q) { q.owner = wecomMock.DEMO_ADVISOR; q.stage = 'following' }
      const extra = this.leadExtra[leadId]
      if (extra) {
        extra.arch.unshift({
          name: '队列接手 · 归属变更',
          meta: `归属：${prevOwner} → ${wecomMock.DEMO_ADVISOR} · 顾问队列接手，历史画像与跟进记录沿用、不另建档案 · 客户侧不感知内部转派`,
          tag: '归属变更',
          time: '刚刚'
        })
      }
      const map = readOwnerLS() || {}
      map[leadId] = wecomMock.DEMO_ADVISOR
      writeOwnerLS(map)
      return { ok: true, lead }
    },
    addFeedback(leadId, target, typeKey, note) {
      const rec = {
        id: 'FB-' + (this.feedbacks.length + 1),
        leadId: leadId || this.currentLeadId,
        targetKind: target.kind,
        targetId: target.id,
        targetName: target.name,
        type: typeKey,
        note: (note || '').trim(),
        time: '刚刚'
      }
      this.feedbacks.unshift(rec)
      const extra = this.leadExtra[rec.leadId]
      if (extra) {
        extra.arch.unshift({
          name: `内容反馈 · ${target.kind === 'script' ? '话术' : '素材'}`,
          meta: `${target.name} · 反馈类型：${typeKey.label}${rec.note ? ' · 备注：' + rec.note : ''} · 提交内容负责人复核更新，不改动对外可发状态`,
          tag: '内容反馈',
          time: '刚刚'
        })
      }
      return rec
    },
    // 运营自建素材/话术：免审批直接入库（演示态本地闭环），与平台种子内容同列表展示并打「自建」标记
    addMineContent(type, item) {
      const mine = readMineLS()
      const entry = {
        ...item,
        id: 'MINE-' + Date.now().toString(36),
        status: '已审核',
        origin: 'original',
        use: 0,
        mine: true
      }
      if (type === 'script') {
        this.scripts.push(entry)
        mine.scripts.push(entry)
      } else {
        this.materials.push(entry)
        mine.materials.push(entry)
      }
      writeMineLS(mine)
      return entry
    },
    // 互动指标累加（演示态，仅本地计数，不产生真实埋点事件）
    recordInteraction(leadId, metric) {
      const lead = this.leads.find(l => l.id === leadId)
      if (!lead || !metric) return
      const map = { views: 'views', clicks: 'clicks', fav: 'fav', share: 'share' }
      const key = map[metric]
      if (key) lead[key] = (lead[key] || 0) + 1
    },
    // 客户回执：写记录、累加指标、档案留痕，并同步本地存储供跨标签落地页回写
    addReceipt(record) {
      const conv = this.conversations.find(c => c.id === record.convId)
      const leadId = record.leadId || conv?.leadId
      const typeDef = RECEIPT_TYPE[record.type]
      const title = record.title || '未命名卡片'
      const meta = record.meta || ''
      const text = (typeDef?.text || '客户已操作').replace('{title}', title).replace('{meta}', meta)
      const entry = {
        id: 'R-' + (this.receipts.length + 1) + '-' + Date.now(),
        ts: Date.now(),
        convId: record.convId,
        leadId,
        cardId: record.cardId || '',
        type: record.type,
        label: typeDef?.label || record.type,
        title,
        meta,
        text,
        time: '刚刚'
      }
      this.receipts.unshift(entry)
      if (typeDef) this.recordInteraction(leadId, typeDef.metric)
      const extra = this.leadExtra[leadId]
      if (extra) {
        extra.arch.unshift({
          name: `客户回执 · ${typeDef?.label || record.type}`,
          meta: text + '（Mock 演示回执，不产生真实回调）',
          tag: '客户回执',
          time: '刚刚'
        })
      }
      const ls = readReceiptsLS()
      ls.unshift(entry)
      writeReceiptsLS(ls)
      return entry
    },
    // 拉取本地存储中尚未入店的回执（落地页跨标签写入后调用），返回新增条目
    syncReceiptsFromLS() {
      const known = new Set(this.receipts.map(r => r.id))
      const fresh = readReceiptsLS().filter(r => !known.has(r.id))
      fresh.forEach(r => {
        this.receipts.unshift(r)
        const typeDef = RECEIPT_TYPE[r.type]
        if (typeDef) this.recordInteraction(r.leadId, typeDef.metric)
      })
      return fresh
    },
    scriptCursorOf(convId) { return this.scriptCursor[convId] || 0 },
    advanceScriptCursor(convId, n) { this.scriptCursor[convId] = (this.scriptCursor[convId] || 0) + (n || 1) },
    resetScriptCursor(convId) { this.scriptCursor[convId] = 0 }
  }
})
