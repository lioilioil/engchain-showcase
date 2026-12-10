<script setup>
import { ref, watch, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { SOURCE, DEMO_ADVISOR, SCRIPT_TYPE } from '@/api/mock/wecom'
import WecomMessageItem from './WecomMessageItem.vue'
import WecomPreview from './WecomPreview.vue'

const store = useWecomStore()
const emit = defineEmits(['openSend'])

const messages = ref([])
const composer = ref('')
const streamRef = ref(null)
const previewItem = ref(null)

// 话术引用位：点击填入 composer，人工可改后再发送；不直接发出
const scriptOpen = ref(false)
const pendingScript = ref(null)

const scriptGroups = computed(() =>
  Object.entries(SCRIPT_TYPE)
    .map(([k, v]) => ({
      type: k,
      label: v.label,
      desc: v.desc,
      items: store.scripts.filter(s => s.script_type === k)
    }))
    .filter(g => g.items.length)
)

function toggleScripts() { scriptOpen.value = !scriptOpen.value }

function fillScript(s) {
  composer.value = s.text
  pendingScript.value = s
  scriptOpen.value = false
  ElMessage.info('已填入话术，可按客户情况修改后再发送')
}

function onPreview(item) { previewItem.value = item }

const currentConv = computed(() => store.currentConv)

const subText = computed(() => {
  const conv = currentConv.value
  if (!conv) return ''
  if (conv.kind === 'group') return `外部群 · 群主：<b>${conv.owner}</b> · ${conv.members} 人`
  const lead = store.leads.find(l => l.id === conv.leadId)
  const src = lead ? SOURCE[lead.source] : ''
  return `外部联系人 · 来源：${src} · 已添加 10:24 · 对接顾问：<b>${DEMO_ADVISOR}（演示）</b>`
})

function cardById(id) {
  return store.cards.find(c => c.id === id) || {}
}

// 还原 Demo：c1 为预置多样例消息，其余单聊/群动态生成
function buildMessages(conv) {
  if (conv.id === 'c1') {
    return [
      { who: 'me', kind: 'bubble', text: '您好，我是工程链顾问 👋 平台专注建筑行业供需对接，可协助匹配本地供方 / 需方、核验资质与跟进意向。以下为脱敏介绍，完整资质与报价请在 App 受控页面查看。' },
      { who: 'wx', kind: 'bubble', text: '我这边有商品混凝土和常用建材货源，想对接本地工程采购，怎么看供方资质？' },
      { who: 'me', kind: 'card', card: cardById('C1') },
      { who: 'me', kind: 'card', card: cardById('C3') },
      { who: 'wx', kind: 'bubble', text: '企业资质我看了，资质代办这块你们能发个服务说明吗？' },
      { who: 'me', kind: 'card', card: cardById('C7') },
      { who: 'wx', kind: 'bubble', text: '好的，我先看下卡片，有需要再联系你。' },
      { who: 'me', kind: 'card', card: cardById('C9') },
      { who: 'wx', kind: 'voice', bars: [5, 9, 13, 8, 4], dur: '12"' },
      { who: 'me', kind: 'image', src: '/wecom-cards/cover-supply.jpg', cap: '同类供方的供货现场参考，规格与库存以受控详情为准。' },
      { who: 'me', kind: 'file', name: '供方资质分级清单.pdf', meta: 'PDF · 2.4 MB · 脱敏资料' },
      { who: 'me', kind: 'link', title: '建筑行业供需对接服务说明（过渡期 H5 兜底页）', domain: 'h5.engchain.example.com/guide', thumb: '/wecom-cards/cover-service.jpg' },
      { who: 'me', kind: 'contact', avatar: '顾', name: '王顾问', tag: '平台顾问', desc: '负责建材与工程供需对接，可一对一跟进咨询（演示样例）。' },
      { who: 'me', kind: 'video', src: '/wecom-cards/cover-talent.jpg', dur: '0:48' },
      { who: 'me', kind: 'news', thumb: '/wecom-cards/cover-company.jpg', title: '行业观察：近期建材流通环节资料核验与交期透明度要求持续提升', meta: '平台资讯 · 合规参考' }
    ]
  }
  if (conv.kind === 'group') {
    return [
      { who: 'org', kind: 'bubble', text: '本群仅发布脱敏供需信息；报价、联系方式与资质原文请回 App 受控页面查看。' },
      { who: 'me', kind: 'bubble', text: '欢迎入群，可按需查看下方脱敏供方 / 需方名片。' },
      { who: 'me', kind: 'card', card: cardById('C2') }
    ]
  }
  const lead = store.leads.find(l => l.id === conv.leadId) || {}
  return [
    { who: 'wx', kind: 'bubble', text: lead.note || '需求待跟进。' },
    { who: 'me', kind: 'bubble', text: '您好，已为您登记需求；完整资质与报价请在 App 受控页面查看。' },
    { who: 'me', kind: 'card', card: cardById('C1') }
  ]
}

async function reload() {
  messages.value = buildMessages(currentConv.value)
  await nextTick()
  if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight
}

watch(() => store.currentConvId, reload)
watch(() => store.loaded, (ok) => { if (ok) reload() }, { immediate: true })

// 业务面板发出的素材/卡片同步进会话流
watch(() => store.outbox.length, (n, old) => {
  if (n > old) {
    messages.value.push({ ...store.outbox[n - 1] })
    nextTick(() => { if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight })
  }
})

function nowHM() {
  const d = new Date()
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)
}

function send() {
  const text = composer.value.trim()
  if (!text) { ElMessage.warning('请先输入回复内容'); return }
  messages.value.push({ who: 'me', kind: 'bubble', text })
  // 跟进时间线 + 存档留痕
  const extra = store.currentExtra
  extra.follow.unshift({ way: '会话', point: text, time: '今天 ' + nowHM() })
  const scriptTag = pendingScript.value ? `（引用话术：${pendingScript.value.name}）` : ''
  extra.arch.unshift({ name: '已回复客户' + scriptTag, meta: text })
  pendingScript.value = null
  composer.value = ''
  nextTick(() => { if (streamRef.value) streamRef.value.scrollTop = streamRef.value.scrollHeight })
  ElMessage.success('已回复客户（Mock 演示）')
}

function onToolClick(title) {
  if (title === '发对接卡片') { emit('openSend'); return }
  ElMessage.info((title || '该操作') + '（演示态，不产生真实操作）')
}

const tools = [
  { id: 'emoji', title: '表情' },
  { id: 'image', title: '图片' },
  { id: 'file', title: '文件' },
  { id: 'doc', title: '文档' },
  { id: 'send', title: '发对接卡片' }
]
</script>

<template>
  <section class="wm-chat">
    <div class="wm-chat-head">
      <h3>{{ currentConv?.name || '会话' }}</h3>
      <div class="sub" v-html="subText"></div>
      <div class="head-ops">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>
      </div>
    </div>

    <div class="wm-msgs" ref="streamRef">
      <WecomMessageItem v-for="(m, i) in messages" :key="i" :item="m" :conv-name="currentConv?.name" @preview="onPreview" />
    </div>

    <div class="wm-chat-tools">
      <svg v-for="t in tools" :key="t.id" :title="t.title" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" @click="onToolClick(t.title)">
        <circle v-if="t.id==='emoji'" cx="12" cy="12" r="9" /><path v-if="t.id==='emoji'" d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
        <rect v-if="t.id==='image'" x="3" y="4" width="18" height="16" rx="2" /><circle v-if="t.id==='image'" cx="9" cy="10" r="2" /><path v-if="t.id==='image'" d="m21 16-4.5-4.5a2 2 0 0 0-3 0L6 19" />
        <path v-if="t.id==='file'" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path v-if="t.id==='file'" d="M14 2v6h6" />
        <rect v-if="t.id==='doc'" x="4" y="4" width="16" height="16" rx="2" /><path v-if="t.id==='doc'" d="M8 9h8M8 13h5" />
        <rect v-if="t.id==='send'" x="3" y="5" width="18" height="15" rx="2" /><path v-if="t.id==='send'" d="M3 10h18M8 3v4M16 3v4" />
      </svg>
      <div class="right">
        <svg title="语音" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" @click="onToolClick('语音')"><path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.38c-1.5 0-3-.4-4.2-1.1L3 19l1.3-4.3A8.38 8.38 0 0 1 3 11.5 8.38 8.38 0 0 1 11.5 3 8.38 8.38 0 0 1 21 11.5z" /></svg>
        <svg title="视频通话" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" @click="onToolClick('视频通话')"><rect x="3" y="4" width="18" height="16" rx="2" /></svg>
      </div>
    </div>

    <div class="wm-composer">
      <button class="script-btn" type="button" :class="{ active: scriptOpen }" @click="toggleScripts">话术</button>
      <textarea v-model="composer" rows="1" placeholder="脱敏回复客户；勿填写报价、联系方式等敏感信息" @keydown.enter.exact.prevent="send" />
      <button class="composer-send" type="button" @click="send">发送</button>
    </div>

    <div v-if="scriptOpen" class="script-pop">
      <div v-for="g in scriptGroups" :key="g.type" class="sp-group">
        <div class="sp-head">
          <span class="sp-label">{{ g.label }}</span>
          <span class="sp-desc">{{ g.desc }}</span>
        </div>
        <div class="sp-list">
          <button v-for="s in g.items" :key="s.id" class="sp-item" @click="fillScript(s)">
            <div class="sp-name">{{ s.name }}</div>
            <div class="sp-desc-item">{{ s.desc }}</div>
          </button>
        </div>
      </div>
    </div>

    <WecomPreview :item="previewItem" :visible="!!previewItem" @close="previewItem = null" />
  </section>
</template>

<style lang="scss" scoped>
.wm-chat { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; background: #fff; position: relative; }
.wm-chat-head { position: relative; padding: 16px 20px 12px; border-bottom: 1px solid $color-border-light; }
.wm-chat-head h3 { font-size: 16px; font-weight: 600; }
.wm-chat-head .sub { margin-top: 5px; font-size: 12px; color: $color-text-placeholder; }
.wm-chat-head .sub b { color: #FA8F25; font-weight: 400; }
.head-ops { position: absolute; right: 20px; display: flex; gap: 14px; color: $color-text-placeholder; }
.wm-msgs { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 18px 20px; display: flex; flex-direction: column; gap: 18px; }
.wm-chat-tools { display: flex; align-items: center; gap: 16px; padding: 12px 20px; border-top: 1px solid $color-border-light; color: $color-text-regular; }
.wm-chat-tools svg { width: 19px; height: 19px; cursor: pointer; }
.wm-chat-tools .right { margin-left: auto; display: flex; gap: 16px; }
.wm-composer { display: flex; gap: 10px; align-items: flex-end; padding: 12px 20px; border-top: 1px solid $color-border-light; }
.wm-composer textarea { flex: 1; resize: none; border: 1px solid $color-border; border-radius: 10px; background: $color-info-bg; padding: 9px 12px; font-size: 13px; font-family: inherit; color: $color-text-primary; line-height: 1.5; max-height: 96px; outline: none; }
.wm-composer textarea:focus { border-color: #267EF0; background: #fff; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.composer-send { flex: none; border: none; background: #267EF0; color: #fff; border-radius: 9px; padding: 9px 18px; font-size: 13px; cursor: pointer; font-family: inherit; }
.composer-send:hover { background: #1F6FD6; }
.script-btn { flex: none; border: 1px solid $color-border; background: #fff; color: $color-text-regular; border-radius: 9px; padding: 9px 12px; font-size: 13px; cursor: pointer; font-family: inherit; }
.script-btn.active { background: #EAF2FE; border-color: #267EF0; color: #267EF0; }
.script-pop { position: absolute; left: 16px; right: 16px; bottom: 66px; max-height: 264px; overflow-y: auto; background: #fff; border: 1px solid $color-border-light; border-radius: 12px; box-shadow: 0 10px 30px rgba(20, 40, 70, .14); padding: 12px; display: flex; flex-direction: column; gap: 14px; z-index: 20; }
.sp-group { display: flex; flex-direction: column; gap: 8px; }
.sp-head { display: flex; align-items: baseline; gap: 8px; }
.sp-label { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.sp-desc { font-size: 11.5px; color: $color-text-placeholder; }
.sp-list { display: flex; flex-direction: column; gap: 8px; }
.sp-item { text-align: left; border: 1px solid $color-border-light; border-radius: 10px; background: #fff; padding: 9px 12px; cursor: pointer; font-family: inherit; }
.sp-item:hover { border-color: #267EF0; background: #EAF2FE; }
.sp-name { font-size: 13px; color: $color-text-primary; font-weight: 500; }
.sp-desc-item { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
</style>
