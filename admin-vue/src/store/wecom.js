import { defineStore } from 'pinia'
import * as wecomMock from '@/api/mock/wecom'

/**
 * 私域承接（企微工作台）共享状态
 * 仅 A 演示层 Mock；跨组件联动状态集中在此，子组件通过 store 读写。
 */
const BIND_LS_KEY = 'engchain-wecom-bind'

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
export const useWecomStore = defineStore('wecom', {
  state: () => ({
    loaded: false,
    leads: [],
    leadExtra: {},
    materials: [],
    scripts: [],
    cards: [],
    conversations: [],
    channels: [],
    moments: [],
    // 当前选中
    currentConvId: 'c1',
    currentLeadId: 'QY-1001',
    // 聊天侧边栏开合（消息视图；对应官方聊天工具栏，不做专注态）
    sidebarOpen: true,
    // 聊天工具栏当前应用标签：detail / material / send / leads / card / pay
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
    pendingEditLeadId: null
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
    }
  },

  actions: {
    async init() {
      if (this.loaded) return
      const [leads, materials, scripts, cards, conversations, channels] = await Promise.all([
        wecomMock.listLeads(),
        wecomMock.listMaterials(),
        wecomMock.listScripts(),
        wecomMock.listCards(),
        wecomMock.listConversations(),
        wecomMock.listChannels()
      ])
      this.leads = leads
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
      this.materials = materials
      this.scripts = scripts
      this.cards = cards
      this.conversations = conversations
      this.channels = channels
      // 已发卡片归属（演示去重）
      this.sentCards = {}
      cards.forEach(c => (c.sentBy || []).forEach(leadId => {
        (this.sentCards[leadId] ||= []).push(c.id)
      }))
      // 台账附加
      this.leadExtra = {}
      leads.forEach(l => { this.leadExtra[l.id] = wecomMock.leadExtra(l.id) })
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
    }
  }
})
