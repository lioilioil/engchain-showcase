<script setup>
import { ref, watch, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { DEMO_ADVISOR } from '@/api/mock/wecom'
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

const currentConv = computed(() => store.currentConv)
const isApp = computed(() => currentConv.value?.kind === 'app')
const canSend = computed(() => composer.value.trim().length > 0)

// 右侧聊天工具栏「快捷话术」点击填入：仅填入输入框，人工可改后再发送
function fillScript(s) {
  if (!s || !s.text) return
  composer.value = s.text
  pendingScript.value = s
  nextTick(autoGrow)
  ElMessage.info('已填入话术，可按客户情况修改后再发送')
}

defineExpose({ fillScript })

function onPreview(item) { previewItem.value = item }

function cardById(id) {
  return store.cards.find(c => c.id === id) || {}
}

const EMOJIS = ['😀', '😊', '👍', '🙏', '🎉', '👋', '🤝', '📌', '✅', '⚠️', '📄', '🔍']

function pickEmoji(e) {
  composer.value += e
  emojiOpen.value = false
  nextTick(autoGrow)
}

// 还原 Demo：c1 为预置多样例消息，其余单聊/群动态生成
function buildMessages(conv) {
  if (conv.id === 'c1') {
    return [
      { who: 'me', kind: 'bubble', text: '您好，我是工程链顾问 👋 平台专注建筑行业供需对接，可协助匹配本地供方 / 需方、核验资质与跟进意向。以下为脱敏介绍，完整资质与报价请在 App 受控页面查看。', time: '09:30' },
      { who: 'wx', kind: 'bubble', text: '我这边有商品混凝土和常用建材货源，想对接本地工程采购，怎么看供方资质？', time: '09:32' },
      { who: 'me', kind: 'card', card: cardById('C5'), time: '09:33' },
      { who: 'me', kind: 'card', card: cardById('C2'), time: '09:33' },
      { who: 'me', kind: 'card', card: cardById('C3'), time: '09:33' },
      { who: 'wx', kind: 'bubble', text: '企业资质我看了，资质代办这块你们能发个服务说明吗？', time: '09:40' },
      { who: 'me', kind: 'card', card: cardById('C7'), time: '09:41' },
      { who: 'wx', kind: 'bubble', text: '好的，我先看下卡片，有需要再联系你。', time: '09:45' },
      { who: 'me', kind: 'card', card: cardById('C9'), time: '09:46' },
      { who: 'wx', kind: 'voice', bars: [5, 9, 13, 8, 4], dur: '12"', time: '10:02' },
      { who: 'me', kind: 'image', src: './wecom-cards/cover-supply.jpg', cap: '同类供方的供货现场参考，规格与库存以受控详情为准。', time: '10:10' },
      { who: 'me', kind: 'file', name: '供方资质分级清单.pdf', meta: 'PDF · 2.4 MB · 脱敏资料', time: '10:11' },
      { who: 'me', kind: 'link', title: '建筑行业供需对接服务说明（过渡期 H5 兜底页）', domain: 'h5.engchain.example.com/guide', thumb: './wecom-cards/cover-service.jpg', time: '10:12' },
      { who: 'me', kind: 'contact', avatar: '顾', name: '王顾问', tag: '平台顾问', desc: '负责建材与工程供需对接，可一对一跟进咨询（演示样例）。', time: '10:13' },
      { who: 'me', kind: 'video', src: './wecom-cards/cover-talent.jpg', dur: '0:48', time: '10:15' },
      { who: 'me', kind: 'news', thumb: './wecom-cards/cover-company.jpg', title: '行业观察：近期建材流通环节资料核验与交期透明度要求持续提升', meta: '平台资讯 · 合规参考', time: '10:16' }
    ]
  }
  if (conv.id === 'c10') {
    return [
      { who: 'me', kind: 'bubble', text: '您好，我是工程链平台顾问 👋 请问有哪类建材或工程服务需求？我帮您登记匹配。', time: '今天 11:05' },
      { who: 'wx', kind: 'bubble', text: '我先了解下，还不确定具体品类，就想看看你们这边能对接哪些供方。', time: '今天 11:06' },
      { who: 'me', kind: 'bubble', text: '平台覆盖商品混凝土、管材管件、钢材水泥、门窗型材、瓷砖石材与工程服务等方向；完整供方资质、产能与报价请在 App 受控页面查看。', time: '今天 11:08' },
      { who: 'wx', kind: 'bubble', text: '方便先发份介绍和可对接方向给我看看吗？', time: '今天 11:09' },
      { who: 'me', kind: 'card', card: cardById('C9'), time: '今天 11:10' },
      { who: 'me', kind: 'bubble', text: '您补充一下所在地区和大致需求后，我再帮您筛选对应方向；敏感信息不便在此展开，请到 App 受控页面查看。', time: '今天 11:10' }
    ]
  }
  if (conv.kind === 'app') {
    return [
      { who: 'app', kind: 'notice', text: '工程链助手 · 对内消息通道：客户行为提醒、审批待办与经营播报仅对归属顾问与对应角色可见，不混入对外客户会话。', time: '今天 09:00' },
      { who: 'app', kind: 'appcard', card: { ctype: '通知汇总', title: '今日待办概览', desc: '待跟进 6 · 待复核 2 · 超时未跟进 1；明细请回工作台看板查看。', meta: '通知中心 · 经营播报', buttons: [] }, time: '今天 09:00' },
      { who: 'app', kind: 'appcard', card: { ctype: '按钮交互', title: '待复核：供方资质材料补充件', desc: 'operation 复核 · 请在时限内处理；退回将通知客户补料。', meta: '审批待办 · 内部事项', buttons: [ { id: 'accept', label: '受理', primary: true }, { id: 'reject', label: '退回补料', primary: false } ] }, time: '今天 09:52' },
      { who: 'app', kind: 'appcard', card: { ctype: '文本卡片', title: '陈先生 查看了「商品混凝土 / 建材供应 · 成都地区」', desc: '10:24 落地浏览脱敏摘要，尚未提交留资；推荐依据仅后台可见。', meta: '客户浏览 · card_landing_view', buttons: [] }, time: '今天 10:24' },
      { who: 'app', kind: 'appcard', card: { ctype: '按钮交互', title: '周总 已提交留资 · 待跟进', desc: '地区：绵阳 · 品类：钢材 / 水泥 · 意向：中等', meta: '留资 · lead_submit', buttons: [ { id: 'follow', label: '立即跟进', primary: true }, { id: 'later', label: '稍后处理', primary: false } ] }, time: '今天 10:30' }
    ]
  }
  if (conv.kind === 'group') {
    return [
      { who: 'org', kind: 'bubble', text: '本群仅发布脱敏供需信息；报价、联系方式与资质原文请回 App 受控页面查看。', time: '今天 09:00' },
      { who: 'me', kind: 'bubble', text: '欢迎入群，可按需查看下方脱敏供方 / 需方名片；意向品类与地区可 @林顾问 登记匹配。', time: '今天 09:01' },
      { who: 'wx', name: '王工', avatar: '王', color: 'var(--wm-avatar-slate)', kind: 'bubble', text: '群里有成都本地做商品混凝土的供方吗？月底有个房建项目要对接。', time: '今天 09:05' },
      { who: 'me', kind: 'card', card: cardById('C1'), time: '今天 09:06' },
      { who: 'wx', name: '罗经理', avatar: '罗', color: 'var(--wm-avatar-green)', kind: 'bubble', text: '我们这边有混凝土和骨料库存，已经私信顾问登记供货信息了。', time: '今天 09:12' },
      { who: 'wx', name: '王工', avatar: '王', color: 'var(--wm-avatar-slate)', kind: 'bubble', text: '好的，我先看下卡片，需要的话再私聊对接。', time: '今天 09:15' },
      { who: 'me', kind: 'news', thumb: './wecom-cards/cover-company.jpg', title: '行业观察：近期建材流通环节对资质核验、交期透明度的要求持续提升', meta: '平台资讯 · 合规参考', time: '今天 09:20' },
      { who: 'me', kind: 'card', card: cardById('C5'), time: '今天 09:22' }
    ]
  }
  const lead = store.leads.find(l => l.id === conv.leadId) || {}
  const t = nowHM()
  // 按客户供需方向选卡：供方推需方需求，需方推供方名片，人才/散客推留资引导
  const pickCard = () => {
    if (lead.side === 'supply') return cardById('C2')
    if (lead.side === 'demand') return cardById('C1')
    return cardById('C9')
  }
  return [
    { who: 'wx', kind: 'bubble', text: lead.note || '需求待跟进。', time: t },
    { who: 'me', kind: 'bubble', text: '您好，已为您登记需求；完整资质与报价请在 App 受控页面查看。', time: t },
    { who: 'me', kind: 'card', card: pickCard(), time: t }
  ]
}

function quoteOf(item) {
  return {
    who: item.who === 'me' ? DEMO_ADVISOR : currentConv.value?.name,
    text: item.text || item.name || item.title || '卡片消息'
  }
}

async function reload() {
  messages.value = buildMessages(currentConv.value)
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

// 业务面板发出的素材/卡片同步进会话流
watch(() => store.outbox.length, (n, old) => {
  if (n > old) {
    messages.value.push({ ...store.outbox[n - 1], time: nowHM() })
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
    ElMessage.info((item.button?.label || '卡片操作') + '（演示态，不产生真实回调）')
  }
}

function onToolClick(title) {
  if (title === '发对接卡片') {
    emit('openSend')
    // 对接卡片能力挂在右侧聊天工具栏「群发助手」，工具栏收起时先展开
    store.setToolbarApp('send')
    if (!store.sidebarOpen) store.toggleSidebar()
    return
  }
  ElMessage.info((title || '该操作') + '（演示态，不产生真实操作）')
}

const tools = [
  { id: 'emoji', title: '表情' },
  { id: 'cut', title: '截图' },
  { id: 'image', title: '图片' },
  { id: 'file', title: '文件' },
  { id: 'doc', title: '文档' },
  { id: 'checklist', title: '清单' },
  { id: 'folder', title: '文件夹' },
  { id: 'phone', title: '语音通话' },
  { id: 'money', title: '收款' },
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
            @click="t.id === 'emoji' ? (emojiOpen = !emojiOpen) : onToolClick(t.title)"
          >
            <circle v-if="t.id==='emoji'" cx="12" cy="12" r="9" /><path v-if="t.id==='emoji'" d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
            <template v-else-if="t.id==='cut'"><circle cx="6" cy="6" r="2.6" /><circle cx="6" cy="18" r="2.6" /><path d="M20 4 8.4 15.6M14.5 14.5 20 20M8.4 8.4 12 12" /></template>
            <template v-else-if="t.id==='image'"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-4.5-4.5a2 2 0 0 0-3 0L6 19" /></template>
            <template v-else-if="t.id==='file'"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></template>
            <template v-else-if="t.id==='doc'"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h5" /></template>
            <template v-else-if="t.id==='checklist'"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m8 9 1.5 1.5L12 8m-4 7 1.5 1.5L12 14M15 9h3M15 15h3" /></template>
            <template v-else-if="t.id==='folder'"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></template>
            <template v-else-if="t.id==='phone'"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></template>
            <template v-else-if="t.id==='money'"><path d="M12 3 4 6v6c0 4.5 3.2 7.6 8 9 4.8-1.4 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></template>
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
