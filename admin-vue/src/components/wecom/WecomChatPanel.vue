<script setup>
import { ref, watch, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { DEMO_ADVISOR, RECEIPT_LS_KEY } from '@/api/mock/wecom'
import WecomMessageItem from './WecomMessageItem.vue'
import WecomPreview from './WecomPreview.vue'

const store = useWecomStore()
const emit = defineEmits(['openSend'])

const messages = ref([])
const composer = ref('')
const streamRef = ref(null)
const composerRef = ref(null)
const previewItem = ref(null)
const emojiOpen = ref(false)
const replyingTo = ref(null)

// 最近一次通过话术库填入的话术，用于发送存档标注引用来源
const pendingScript = ref(null)

// 会话脚本游标：seed 节点预置，afterOutgoing 出站后延迟追加，manual 手动兜底
const cursor = ref(0)
let replyTimer = null

const currentConv = computed(() => store.currentConv)
const isApp = computed(() => currentConv.value?.kind === 'app')
const canSend = computed(() => composer.value.trim().length > 0)
const convScript = computed(() => currentConv.value?.script || [])

function cardById(id) {
  return store.cards.find(c => c.id === id) || {}
}
function materialById(id) {
  return store.materials.find(m => m.id === id) || {}
}

// 脚本节点 → 会话消息对象（时间在渲染时统一生成）
function nodeToMsg(n) {
  const msg = { who: n.who, kind: n.kind, time: nowHM() }
  if (n.text) msg.text = n.text
  if (n.card) msg.card = cardById(n.card)
  if (n.material) {
    const m = materialById(n.material)
    msg.material = n.material
    msg.name = m.name || '素材'
    msg.meta = m.desc || ''
    msg.thumb = m.kind
  }
  if (n.name) msg.name = n.name
  if (n.color) msg.color = n.color
  if (n.avatar) msg.avatar = n.avatar
  if (n.bars) msg.bars = n.bars
  if (n.dur) msg.dur = n.dur
  if (n.src) msg.src = n.src
  if (n.cap) msg.cap = n.cap
  if (n.link) msg.link = n.link
  if (n.domain) msg.domain = n.domain
  if (n.thumb) msg.thumb = n.thumb
  if (n.tag) msg.tag = n.tag
  if (n.desc) msg.desc = n.desc
  if (n.meta) msg.meta = n.meta
  return msg
}

// 节点分层：客户回应 wx 与顾问合规应答 me·bubble 可自动接续；顾问主动取件 me·mat/card 挂起待手动发送
function isHoldNode(n) {
  return n.who === 'me' && (n.kind === 'mat' || n.kind === 'card')
}
function isAutoNode(n) {
  if (n.who === 'wx') return true
  if (n.who === 'me' && n.kind === 'bubble') return true
  return false
}
// 下一个可调度节点：{ auto: 可自动推进索引 } / { hold: 挂起待发索引 }；交错链按脚本顺序排队，不跳号
function nextSchedulable() {
  for (let i = cursor.value; i < convScript.value.length; i++) {
    const node = convScript.value[i]
    if (node.trigger !== 'afterOutgoing' && node.trigger !== 'manual') continue
    if (isHoldNode(node)) return { hold: i }
    return { auto: i }
  }
  return {}
}

function pushScriptNode(idx) {
  const node = convScript.value[idx]
  if (!node) return
  messages.value.push(nodeToMsg(node))
  cursor.value = idx + 1
  store.advanceScriptCursor(currentConv.value.id, 1)
  nextTick(() => { if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight })
}

// 出站素材/卡片与挂起脚本节点匹配（按 material / card id）
function nodeMatchesOutbox(node, msg) {
  if (node.kind === 'mat') return !!(node.material && msg.material === node.material)
  if (node.kind === 'card') return !!(node.card && msg.card && msg.card.id === node.card)
  return false
}

// 出站后自动延迟接续可自动节点；遇到挂起取件节点暂停，等待顾问手动发出后再推进
function scheduleNextReply() {
  if (isApp.value) return
  const { auto } = nextSchedulable()
  if (auto === undefined) return
  const node = convScript.value[auto]
  if (node.trigger !== 'afterOutgoing') return
  clearTimeout(replyTimer)
  replyTimer = setTimeout(() => {
    pushScriptNode(auto)
    scheduleNextReply()
  }, node.delay || 800)
}

// 手动兜底：单步只推进下一可自动节点；连续回应推进后接续整链
function stepOnce() {
  if (isApp.value) return
  const { auto } = nextSchedulable()
  if (auto === undefined) { ElMessage.info('当前会话暂无待接续的客户回应脚本'); return }
  pushScriptNode(auto)
}
function runAll() {
  if (isApp.value) return
  const { auto } = nextSchedulable()
  if (auto === undefined) { ElMessage.info('当前会话暂无待接续的客户回应脚本'); return }
  pushScriptNode(auto)
  scheduleNextReply()
}

// 回执气泡追加（落地页跨标签回写 / 同标签直接调用）
function appendReceipt(entry) {
  messages.value.push({
    who: 'receipt', kind: 'receipt', time: '刚刚',
    receiptType: entry.type, label: entry.label, title: entry.title,
    text: entry.text, meta: entry.meta
  })
  nextTick(() => { if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight })
}

function onStorage(e) {
  if (e.key !== RECEIPT_LS_KEY) return
  const fresh = store.syncReceiptsFromLS()
  fresh.filter(r => r.convId === currentConv.value?.id).forEach(appendReceipt)
}
onMounted(() => {
  window.addEventListener('storage', onStorage)
  window.addEventListener('message', onDemoBridge)
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  window.removeEventListener('message', onDemoBridge)
  clearTimeout(replyTimer)
})

// 右侧聊天工具栏「快捷话术」点击填入：仅填入输入框，人工可改后再发送
function fillScript(s) {
  if (!s || !s.text) return
  composer.value = s.text
  pendingScript.value = s
  nextTick(autoGrow)
  ElMessage.info('已填入话术，可按客户情况修改后再发送')
}

// 外移到 preview 舞台上方的演示按钮：经 postMessage 由父页触发
function onDemoBridge(e) {
  const type = e?.data?.type
  if (type === 'engchain:demo-step') stepOnce()
  else if (type === 'engchain:demo-runall') runAll()
}
defineExpose({ fillScript, stepOnce, runAll })

function onPreview(item) { previewItem.value = item }

const EMOJIS = ['😀', '😊', '👍', '🙏', '🎉', '👋', '🤝', '📌', '✅', '⚠️', '📄', '🔍']

function pickEmoji(e) {
  composer.value += e
  emojiOpen.value = false
  nextTick(autoGrow)
}

// 会话消息：app / group 走既有生成逻辑；单聊按会话脚本 seed 节点预置
function buildMessages(conv) {
  if (conv.kind === 'app') {
    // GAP-6 助手卡片按归属角色可见：service 仅本人待办，operation 见复核队列，platform 概览；可见范围外不可达
    const appCards = [
      { roles: ['operation', 'platform'], card: { ctype: '通知汇总', title: '今日待办概览', desc: '待跟进 6 · 待复核 2 · 超时未跟进 1；同一客资同类待办已合并提醒、频控去重，明细回工作台看板查看。', meta: '通知中心 · 经营播报 · 归属角色：运营', state: '', buttons: [] } },
      { roles: ['operation', 'platform'], card: { ctype: '审批待办', title: '供方资质材料补充件 · 待复核', desc: '事项：供方资质补充件核验；材料：营业执照 / 产能证明（受控原件）；时限：今日 18:00 前。归属：张运营；归属缺失时进 operation 复核队列兜底。', meta: '审批待办 · 内部事项 · 不对外发送', state: '', buttons: [ { id: 'accept', label: '受理', primary: true }, { id: 'reject', label: '退回补料', primary: false } ] } },
      { roles: ['service', 'operation', 'platform'], card: { ctype: '留资提醒', title: '周总 已提交留资 · 待跟进', desc: '地区：绵阳 · 品类：钢材 / 水泥 · 意向：中等；对口对象：需求跟进顾问。归属：林顾问；无归属时进顾问接待队列兜底，同一客资不重复提醒。', meta: '留资 · lead_submit · 内部通道', state: '', buttons: [ { id: 'follow', label: '立即跟进', primary: true }, { id: 'later', label: '稍后处理', primary: false } ] } }
    ].filter(c => c.roles.includes(store.currentRole))
    const list = [
      { who: 'app', kind: 'notice', text: '工程链助手 · 对内消息通道：提醒仅发归属顾问与对应角色（service 顾问 / operation 复核 / 平台管理），可见范围外成员不可达；行为评分、内部归因与绑定来源不外发，存档原文不进卡片与落地页。', time: '今天 09:00' }
    ]
    appCards.forEach((c, i) => list.push({ who: 'app', kind: 'appcard', card: c.card, time: '今天 09:0' + (2 + i) }))
    return list
  }
  if (conv.kind === 'group') {
    const g = store.groups.find(x => x.id === conv.groupId) || store.groups[0]
    if (!g) return []
    const list = [
      { who: 'org', kind: 'bubble', text: g.notice, time: '今天 09:00' },
      { who: 'me', kind: 'bubble', text: (g.welcome || '').split('\n')[0], time: '今天 09:01' }
    ]
    // 成员代表性发言（脱敏占位，不涉及报价 / 联系方式 / 资质原文）
    const talk = ['想了解下对口的供方 / 需方，方便先发张脱敏名片吗？', '已看到群内卡片，具体规格与资料我回受控页面查看。']
    ;(g.members || []).filter(m => m.archived).slice(0, 2).forEach((m, i) => {
      list.push({ who: 'wx', name: m.name, avatar: m.name.slice(0, 1), color: 'var(--wm-avatar-slate)', kind: 'bubble', text: talk[i] || talk[0], time: '今天 09:0' + (5 + i) })
    })
    // 群播报卡片按群种子 broadcast 映射
    ;(g.broadcast || []).forEach((b, i) => {
      if (b.cardId) list.push({ who: 'me', kind: 'card', card: cardById(b.cardId), time: '今天 09:1' + (6 + i) })
    })
    list.push({ who: 'me', kind: 'news', thumb: './wecom-cards/cover-company.jpg', title: '行业观察：近期建材流通环节对资质核验、交期透明度的要求持续提升', meta: '平台资讯 · 合规参考', time: '今天 09:20' })
    return list
  }
  // 单聊：按会话脚本 seed 节点预置；无脚本时回退方向选卡模板兜底
  const script = conv.script || []
  if (script.length) return script.filter(n => n.trigger === 'seed').map(nodeToMsg)
  const lead = store.leads.find(l => l.id === conv.leadId) || {}
  const t = nowHM()
  const pickCard = () => {
    if (lead.side === 'supply') return cardById('C2')
    if (lead.side === 'demand') return cardById('C1')
    return cardById('C9')
  }
  const list = [
    { who: 'wx', kind: 'bubble', text: lead.note || '需求待跟进。', time: t },
    { who: 'me', kind: 'bubble', text: '您好，已为您登记需求；完整资质与报价请在 App 受控页面查看。', time: t },
    { who: 'me', kind: 'card', card: pickCard(), time: t }
  ]
  if (lead.id === 'QY-1009') list.push({ who: 'me', kind: 'card', card: cardById('C12'), time: t })
  return list
}

function quoteOf(item) {
  return {
    who: item.who === 'me' ? DEMO_ADVISOR : currentConv.value?.name,
    text: item.text || item.name || item.title || '卡片消息'
  }
}

async function reload() {
  clearTimeout(replyTimer)
  messages.value = buildMessages(currentConv.value)
  // 游标初始落在 seed 节点末尾，afterOutgoing / manual 节点待出站或手动触发
  cursor.value = convScript.value.filter(n => n.trigger === 'seed').length
  replyingTo.value = null
  // 回填草稿：切换会话时保留未发送文本
  composer.value = store.drafts[currentConv.value?.id] || ''
  await nextTick()
  autoGrow()
  if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight
}

watch(() => store.currentConvId, reload)
watch(() => store.loaded, (ok) => { if (ok) reload() }, { immediate: true })

// 草稿随输入保存
watch(composer, (v) => {
  const id = currentConv.value?.id
  if (id) store.setDraft(id, v)
})

// 业务面板发出的素材/卡片同步进会话流，并触发客户侧接续脚本
watch(() => store.outbox.length, (n, old) => {
  if (n > old) {
    const msg = store.outbox[n - 1]
    messages.value.push({ ...msg, time: nowHM() })
    // 顾问手动发出的取件素材/卡片：匹配当前挂起脚本节点后仅推进游标（消息已由 outbox 渲染，不重复追加），再接续后续客户回应
    const { hold } = nextSchedulable()
    if (hold !== undefined && nodeMatchesOutbox(convScript.value[hold], msg)) {
      cursor.value = hold + 1
      store.advanceScriptCursor(currentConv.value.id, 1)
    }
    scheduleNextReply()
    nextTick(() => { if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight })
  }
})

function nowHM() {
  const d = new Date()
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)
}

function autoGrow() {
  const ta = composerRef.value
  if (!ta) return
  ta.style.height = 'auto'
  ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
}

function send() {
  const text = composer.value.trim()
  if (!text) return
  messages.value.push({ who: 'me', kind: 'bubble', text, time: nowHM(), quote: replyingTo.value })
  // 跟进时间线 + 存档留痕
  const extra = store.currentExtra
  extra.follow.unshift({ way: '会话', point: text, time: '今天 ' + nowHM() })
  const scriptTag = pendingScript.value ? `（引用话术：${pendingScript.value.name}）` : ''
  extra.arch.unshift({ name: '已回复客户' + scriptTag, meta: text })
  pendingScript.value = null
  composer.value = ''
  replyingTo.value = null
  store.setDraft(currentConv.value.id, '')
  scheduleNextReply()
  nextTick(() => {
    if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight
    autoGrow()
  })
  ElMessage.success('已回复客户（Mock 演示）')
}

function onAction({ type, index, item }) {
  if (type === 'reply') {
    replyingTo.value = quoteOf(item)
  } else if (type === 'copy') {
    ElMessage.info('已复制消息内容（演示态）')
  } else if (type === 'forward') {
    ElMessage.info('转发至会话 / 客户群（演示态，不产生真实转发）')
  } else if (type === 'fav') {
    ElMessage.success('已收藏到素材夹（演示态）')
  } else if (type === 'recall') {
    messages.value.splice(index, 1)
    ElMessage.info('消息已撤回（演示态）')
  } else if (type === 'delete') {
    messages.value.splice(index, 1)
    ElMessage.info('消息已删除（演示态，仅本地展示）')
  } else if (type === 'appbtn') {
    const btn = item.button
    const stateMap = {
      follow:  ['followed', '已跟进'],
      later:   ['later', '暂缓处理'],
      accept:  ['accepted', '已受理'],
      reject:  ['rejected', '已退回补料']
    }
    const [state, label] = stateMap[btn.id] || ['', btn.label]
    const msg = messages.value[index]
    if (msg?.card) {
      msg.card.state = state
      msg.card.buttons = []
    }
    if (store.currentExtra) {
      store.currentExtra.arch.unshift({ name: `助手待办：${label}`, meta: item.card?.title || btn.label, tag: '内部留痕' })
    }
    ElMessage.success(`已「${label}」，卡片状态已更新（Mock 演示，不产生真实回调）`)
  }
}

// 附件素材联动：从已审核素材库选取对应类型物料送入会话流（Mock 演示，不做真实上传 / 转码）
function approvedImage() {
  return store.materials.find(m => m.status === '已审核' && (m.kind === 'poster' || m.kind === 'news'))
    || store.materials.find(m => m.status === '已审核')
}
function approvedVideo() {
  return store.materials.find(m => m.status === '已审核' && m.kind === 'video')
}
function sendAsImage() {
  const m = approvedImage()
  if (!m) { ElMessage.info('素材库暂无可用图片素材'); return }
  store.pushOutgoing({ who: 'me', kind: 'image', src: m.src || './wecom-cards/cover-supply.jpg', cap: m.name, name: m.name, meta: m.scene })
  ElMessage.success('已从素材库选取图片发送（Mock 演示，不真实上传）')
}
function sendAsVideo() {
  const m = approvedVideo()
  if (!m) { ElMessage.info('素材库暂无可用视频素材'); return }
  store.pushOutgoing({ who: 'me', kind: 'video', src: m.src, dur: m.dur, name: m.name, meta: m.scene })
  ElMessage.success('已从素材库选取视频发送（Mock 演示，不真实上传）')
}
function sendAsFile() {
  store.pushOutgoing({ who: 'me', kind: 'file', name: '脱敏资料清单.pdf', meta: 'PDF · 1.8 MB · 脱敏资料' })
  ElMessage.success('已发送文件（Mock 演示，不真实上传）')
}

function onToolClick(title, id) {
  if (id === 'send') {
    emit('openSend')
    // 对接卡片能力挂在右侧聊天工具栏「对接卡片」，工具栏收起时先展开
    store.setToolbarApp('send')
    if (!store.sidebarOpen) store.toggleSidebar()
    return
  }
  if (id === 'image') { sendAsImage(); return }
  if (id === 'video') { sendAsVideo(); return }
  if (id === 'file') { sendAsFile(); return }
  if (id === 'contact') { ElMessage.info('名片请从右侧「名片」面板选择发送（演示态）'); return }
  ElMessage.info((title || '该操作') + '（演示态，不产生真实操作）')
}

const tools = [
  { id: 'emoji', title: '表情' },
  { id: 'cut', title: '截图' },
  { id: 'image', title: '图片' },
  { id: 'video', title: '视频' },
  { id: 'file', title: '文件' },
  { id: 'contact', title: '名片' },
  { id: 'location', title: '位置' },
  { id: 'fav', title: '收藏' },
  { id: 'grid', title: '更多应用' },
  { id: 'send', title: '发对接卡片' }
]

// 时间分隔：与上一条时间不同才显示
function showTime(i) {
  if (i === 0) return true
  return messages.value[i].time !== messages.value[i - 1].time
}
</script>

<template>
  <section class="wm-chat">
    <div class="wm-msgs" ref="streamRef">
      <WecomMessageItem
        v-for="(m, i) in messages"
        :key="i"
        :item="m"
        :index="i"
        :conv-name="currentConv?.name"
        :conv-avatar="currentConv?.avatar"
        :conv-color="currentConv?.color"
        :conv-avatar-img="currentConv?.avatarImg"
        :show-time="showTime(i)"
        :is-last="i === messages.length - 1"
        @preview="onPreview"
        @action="onAction"
      />
    </div>

    <div v-if="replyingTo" class="quote-bar">
      <span class="qb-label">回复：</span>
      <span class="qb-name">{{ replyingTo.who }}</span>
      <span class="qb-text">{{ replyingTo.text }}</span>
      <button class="qb-x" type="button" title="取消引用" @click="replyingTo = null">×</button>
    </div>

    <div v-if="!isApp" class="composer-wrap">
      <div class="wm-composer">
        <div class="wm-chat-tools">
          <svg
            v-for="t in tools"
            :key="t.id"
            :title="t.title"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            @click="t.id === 'emoji' ? (emojiOpen = !emojiOpen) : onToolClick(t.title, t.id)"
          >
            <circle v-if="t.id==='emoji'" cx="12" cy="12" r="9" /><path v-if="t.id==='emoji'" d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
            <template v-else-if="t.id==='cut'"><circle cx="6" cy="6" r="2.6" /><circle cx="6" cy="18" r="2.6" /><path d="M20 4 8.4 15.6M14.5 14.5 20 20M8.4 8.4 12 12" /></template>
            <template v-else-if="t.id==='image'"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-4.5-4.5a2 2 0 0 0-3 0L6 19" /></template>
            <template v-else-if="t.id==='video'"><rect x="2" y="5" width="15" height="14" rx="2" /><path d="m17 10 5-3v10l-5-3" /></template>
            <template v-else-if="t.id==='file'"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></template>
            <template v-else-if="t.id==='contact'"><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.8-2.6 3-4 5.5-4s4.7 1.4 5.5 4" /><path d="M16 5.5a3.2 3.2 0 0 1 0 5M18.5 19c-.6-1.8-1.9-3-3.5-3.6" /></template>
            <template v-else-if="t.id==='location'"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></template>
            <template v-else-if="t.id==='fav'"><path d="m12 17.8 6.2 3.2-1.2-6.9 5-4.8-6.9-1-3.1-6.2-3.1 6.2-6.9 1 5 4.8L5.8 21z" /></template>
            <template v-else-if="t.id==='grid'"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></template>
            <template v-else-if="t.id==='send'"><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></template>
          </svg>
          <div class="right">
            <button type="button" class="quick-meet" title="快速会议" @click="onToolClick('快速会议')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></svg>
              快速会议
            </button>
            <button
              type="button"
              class="toggle-bar"
              :title="store.sidebarOpen ? '收起聊天工具栏' : '展开聊天工具栏'"
              @click="store.toggleSidebar()"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M15 5v14" /></svg>
            </button>
          </div>
        </div>

        <textarea
          ref="composerRef"
          v-model="composer"
          rows="3"
          class="cp-input"
          @keydown.enter.exact.prevent="send"
          @input="autoGrow"
        />

        <div class="cp-foot">
          <button
            type="button"
            class="cp-send"
            :class="{ ready: canSend }"
            :disabled="!canSend"
            @click="send"
          >发送(S)</button>
        </div>
      </div>

      <div v-if="emojiOpen" class="emoji-pop">
        <button v-for="e in EMOJIS" :key="e" class="emoji" type="button" @click="pickEmoji(e)">{{ e }}</button>
      </div>
    </div>

    <WecomPreview :item="previewItem" :visible="!!previewItem" @close="previewItem = null" />
  </section>
</template>

<style lang="scss" scoped>
.wm-chat {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: $wm-bg-panel;
  position: relative;
}

.wm-msgs {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.quote-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 16px 8px;
  padding: 7px 12px;
  background: $wm-bg-soft;
  border-left: 2px solid $wm-border-strong;
  border-radius: $wm-radius-control;
  font-size: 12px;
}
.qb-label { color: $color-text-placeholder; }
.qb-name { color: $color-text-regular; font-weight: 600; }
.qb-text { color: $color-text-regular; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.qb-x { border: none; background: transparent; color: $color-text-placeholder; cursor: pointer; font-size: 16px; line-height: 1; }
.qb-x:hover { color: $color-text-primary; }

/* 输入区：浅灰聊天底上的白色一体化圆角卡片 */
.composer-wrap {
  position: relative;
  flex: none;
  padding: 0 16px 14px;
}
.wm-composer {
  background: #fff;
  border: 1px solid $wm-border;
  border-radius: $wm-radius-card;
  padding: 4px 14px 8px;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.wm-composer:focus-within {
  border-color: $wm-blue;
  box-shadow: 0 0 0 3px rgba(38, 126, 240, .10);
}

.wm-chat-tools {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 7px 0 3px;
  color: $wm-gray-text;
}
.wm-chat-tools svg.tool-ico,
.wm-chat-tools > svg {
  width: 19px;
  height: 19px;
  cursor: pointer;
  flex: none;
}
.wm-chat-tools > svg:hover { color: $color-text-primary; }
.wm-chat-tools .right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.quick-meet {
  border: none;
  background: transparent;
  color: $wm-gray-text;
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 2px;
}
.quick-meet svg { width: 16px; height: 16px; }
.quick-meet:hover { color: $color-text-primary; }
.toggle-bar {
  border: none;
  background: $wm-bg-soft;
  color: $wm-gray-text;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  padding: 0;
}
.toggle-bar svg { width: 17px; height: 17px; }
.toggle-bar:hover { background: $wm-bg-hover-strong; color: $color-text-primary; }

.cp-input {
  width: 100%;
  display: block;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  min-height: 118px;
  max-height: 200px;
  padding: 8px 0 4px;
  font-size: 13.5px;
  line-height: 1.6;
  font-family: inherit;
  color: $color-text-primary;
}
.cp-input::placeholder { color: $color-text-placeholder; }

.cp-foot { display: flex; justify-content: flex-end; align-items: center; }
.cp-send {
  border: none;
  background: transparent;
  padding: 4px 2px;
  font-size: 13px;
  font-family: inherit;
  color: $color-text-placeholder;
  cursor: not-allowed;
}
.cp-send.ready { color: $wm-blue; cursor: pointer; font-weight: 500; }
.cp-send.ready:hover { color: $wm-blue-hover; }

.emoji-pop {
  position: absolute;
  left: 16px;
  bottom: calc(100% - 4px);
  width: 312px;
  background: #fff;
  border: 1px solid $wm-border;
  border-radius: $wm-radius-panel;
  box-shadow: 0 10px 30px rgba(20, 40, 70, .14);
  padding: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  z-index: 20;
}
.emoji {
  border: none;
  background: $wm-bg-soft;
  border-radius: $wm-radius-control;
  width: 38px;
  height: 38px;
  font-size: 18px;
  cursor: pointer;
}
.emoji:hover { background: $wm-bg-hover-strong; }
</style>
