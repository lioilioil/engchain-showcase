import { defineStore } from 'pinia'
import * as wecomMock from '@/api/mock/wecom'

/**
 * 私域承接（企微工作台）共享状态
 * 仅 A 演示层 Mock；跨组件联动状态集中在此，子组件通过 store 读写。
 */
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
    // 业务面板当前 Tab
    activePanel: 'leads',
    // 出站消息队列：素材/卡片发送后同步到会话流
    outbox: [],
    // 已发卡片归属：leadId → [cardId]，用于历史发送去重演示
    sentCards: {}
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
    },
    selectLead(id) {
      this.currentLeadId = id
    },
    setActivePanel(tab) {
      this.activePanel = tab
    },
    pushOutgoing(msg) {
      this.outbox.push(msg)
    },
    markSent(leadId, cardId) {
      if (!this.sentCards[leadId]) this.sentCards[leadId] = []
      if (!this.sentCards[leadId].includes(cardId)) this.sentCards[leadId].push(cardId)
    }
  }
})
