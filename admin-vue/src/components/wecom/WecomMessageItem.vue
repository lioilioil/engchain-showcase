<script setup>
import { computed } from 'vue'
import { DEMO_ADVISOR } from '@/api/mock/wecom'
import WecomCard from './WecomCard.vue'

const props = defineProps({
  item: { type: Object, required: true },
  convName: { type: String, default: '' },
  convAvatar: { type: String, default: '' },
  convColor: { type: String, default: 'var(--wm-avatar-slate)' },
  convAvatarImg: { type: String, default: '' },
  showTime: { type: Boolean, default: false },
  index: { type: Number, default: 0 },
  isLast: { type: Boolean, default: false }
})
const emit = defineEmits(['preview', 'action'])

const whoName = computed(() => {
  if (props.item.who === 'me') return DEMO_ADVISOR
  if (props.item.who === 'app') return props.convName
  if (props.item.who === 'receipt') return '系统回执'
  if (props.item.name) return props.item.name
  if (props.item.who === 'wx') return props.convName
  return '群公告'
})

const ownAvatar = computed(() => props.item.avatar || (props.item.who === 'me' ? '顾' : props.convAvatar || props.convName.slice(0, 1)))
const ownColor = computed(() => props.item.color || (props.item.who === 'me' ? 'var(--wm-avatar)' : props.convColor))
const ownAvatarImg = computed(() => {
  if (props.item.who === 'me') return ''
  return props.item.avatarImg || (props.item.avatar ? '' : props.convAvatarImg)
})

const PREVIEW_KINDS = ['image', 'file', 'link', 'contact', 'video', 'news']
function onPreview() {
  if (PREVIEW_KINDS.includes(props.item.kind)) emit('preview', props.item)
}

const actions = computed(() => {
  if (props.item.who === 'receipt') return []
  if (props.item.who === 'app') return [ { id: 'copy', title: '复制' }, { id: 'delete', title: '删除' } ]
  const base = [
    { id: 'reply', title: '回复' },
    { id: 'copy', title: '复制' },
    { id: 'forward', title: '转发' },
    { id: 'fav', title: '收藏' },
    { id: 'delete', title: '删除' }
  ]
  if (props.item.who === 'me') base.splice(4, 0, { id: 'recall', title: '撤回' })
  return base
})

const quoteText = computed(() => {
  const q = props.item.quote
  if (!q) return ''
  return q.text || q.name || q.title || '卡片消息'
})

const STATE_LABEL = {
  followed: '已跟进',
  later: '暂缓处理',
  accepted: '已受理',
  rejected: '已退回补料'
}

function onAction(type) {
  emit('action', { type, index: props.index, item: props.item })
}
function onAppBtn(button) {
  emit('action', { type: 'appbtn', index: props.index, item: { ...props.item, button } })
}
</script>

<template>
  <div class="msg-group" :class="{ 'is-last': isLast }">
    <div v-if="showTime" class="time-div">{{ item.time || '今天' }}</div>
    <div class="wm-msg" :class="item.who === 'me' ? 'me' : item.who === 'wx' ? 'wx' : 'org'">
      <div v-if="item.kind !== 'notice' && item.kind !== 'receipt'" class="m-avatar" :style="ownAvatarImg ? {} : { background: ownColor }">
        <img v-if="ownAvatarImg" :src="ownAvatarImg" :alt="whoName" />
        <template v-else>{{ ownAvatar }}</template>
      </div>
      <div class="m-body" :class="{ 'is-notice': item.kind === 'notice' || item.kind === 'receipt' }">
        <div v-if="item.who !== 'app' && item.kind !== 'notice' && item.kind !== 'receipt'" class="who" :class="item.who">{{ whoName }}</div>
        <div class="m-content">

          <div v-if="quoteText" class="m-quote">
            <span class="mq-name">{{ item.quote?.who || '对方' }}</span>
            <span class="mq-text">{{ quoteText }}</span>
          </div>

          <!-- 文字气泡 -->
          <div v-if="item.kind === 'bubble'" class="wm-bubble">{{ item.text }}</div>

          <!-- 小程序卡片 -->
          <WecomCard v-else-if="item.kind === 'card'" :card="item.card" />

          <!-- 语音 -->
          <div v-else-if="item.kind === 'voice'" class="wm-voice">
            <span class="bars"><i v-for="(h, i) in item.bars" :key="i" :style="{ height: h + 'px' }" /></span>
            <span class="dur">{{ item.dur }}</span>
          </div>

          <!-- 图片 -->
          <div v-else-if="item.kind === 'image'" class="wm-img" @click="onPreview">
            <img :src="item.src" :alt="item.cap" />
            <div class="img-cap" v-if="item.cap">{{ item.cap }}</div>
          </div>

          <!-- 文件 -->
          <div v-else-if="item.kind === 'file'" class="wm-file" @click="onPreview">
            <div class="f-ico">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></svg>
            </div>
            <div class="f-main"><div class="f-name">{{ item.name }}</div><div class="f-meta">{{ item.meta }}</div></div>
          </div>

          <!-- 链接 -->
          <div v-else-if="item.kind === 'link'" class="wm-link" @click="onPreview">
            <div class="l-main">
              <div class="l-title">{{ item.title }}</div>
              <div class="l-domain">{{ item.domain }}</div>
            </div>
            <img class="l-thumb" :src="item.thumb" alt="" />
          </div>

          <!-- 顾问名片 -->
          <div v-else-if="item.kind === 'contact'" class="wm-contact" @click="onPreview">
            <div class="c-top">
              <div class="c-avatar">{{ item.avatar }}</div>
              <div class="c-id"><div class="c-name">{{ item.name }}</div><span class="c-tag">{{ item.tag }}</span></div>
            </div>
            <div class="c-foot">{{ item.desc }}</div>
          </div>

          <!-- 视频 -->
          <div v-else-if="item.kind === 'video'" class="wm-vid" @click="onPreview">
            <img :src="item.src" alt="项目现场视频封面" />
            <div class="play"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></div>
            <span class="v-dur">{{ item.dur }}</span>
          </div>

          <!-- 资讯 -->
          <div v-else-if="item.kind === 'news'" class="wm-news" @click="onPreview">
            <img class="n-thumb" :src="item.thumb" alt="" />
            <div class="n-main"><div class="n-title">{{ item.title }}</div><div class="n-meta">{{ item.meta }}</div></div>
          </div>

          <!-- 素材消息 -->
          <div v-else-if="item.kind === 'mat'" class="wm-mat">
            <div class="m-ico" :class="item.thumb">{{ (item.name || '').slice(0, 1) }}</div>
            <div class="m-main"><div class="m-name">{{ item.name }}</div><div class="m-meta">{{ item.meta }}</div></div>
          </div>

          <!-- 助手应用通知（系统说明） -->
          <div v-else-if="item.kind === 'notice'" class="wm-notice">{{ item.text }}</div>

          <!-- 客户回执（浏览/点击/留资/确认/收藏/分享，Mock 演示） -->
          <div v-else-if="item.kind === 'receipt'" class="wm-receipt">
            <span class="rc-tag" :class="'rc-' + item.receiptType">{{ item.label }}</span>
            <span class="rc-text">{{ item.text }}</span>
          </div>

          <!-- 助手应用消息卡片 -->
          <div v-else-if="item.kind === 'appcard'" class="app-card">
            <div class="ac-top">
              <span class="ac-ctype">{{ item.card.ctype }}</span>
              <span v-if="item.card.meta" class="ac-meta">{{ item.card.meta }}</span>
            </div>
            <div class="ac-title">{{ item.card.title }}</div>
            <div v-if="item.card.desc" class="ac-desc">{{ item.card.desc }}</div>
            <div v-if="item.card.state" class="ac-state" :class="'st-' + item.card.state">{{ STATE_LABEL[item.card.state] || item.card.state }}</div>
            <div v-else-if="item.card.buttons && item.card.buttons.length" class="ac-actions">
              <button
                v-for="b in item.card.buttons"
                :key="b.id"
                type="button"
                :class="['ac-btn', { primary: b.primary }]"
                @click="onAppBtn(b)"
              >{{ b.label }}</button>
            </div>
          </div>

          <!-- 操作条：hover 浮出，相对消息内容定位且不占文档流 -->
          <div class="m-ops">
            <button v-for="a in actions" :key="a.id" class="op" :title="a.title" @click="onAction(a.id)">
              <svg v-if="a.id === 'reply'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17l-5-5 5-5" /><path d="M4 12h11a5 5 0 0 1 0 10h-2" /></svg>
              <svg v-else-if="a.id === 'copy'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
              <svg v-else-if="a.id === 'forward'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>
              <svg v-else-if="a.id === 'fav'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>
              <svg v-else-if="a.id === 'recall'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-15-6.7L3 13" /></svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.msg-group { display: flex; flex-direction: column; position: relative; z-index: 1; }
.msg-group:hover { z-index: 8; }
.time-div { align-self: center; font-size: 11px; color: $color-text-placeholder; background: #fff; border-radius: 6px; padding: 2px 10px; margin: 4px 0 2px; }

.wm-msg { display: flex; gap: 10px; align-items: flex-start; }
.wm-msg.me { flex-direction: row-reverse; }
.wm-msg.org { align-items: flex-start; }

.m-avatar { width: 36px; height: 36px; border-radius: 9px; flex: none; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 600; font-size: 14px; overflow: hidden; }
.m-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.m-body { max-width: 70%; display: flex; flex-direction: column; position: relative; }
.wm-msg.me .m-body { align-items: flex-end; }

.who { font-size: 12px; margin-bottom: 6px; color: $color-text-placeholder; }
.who.org { color: $wm-orange-warn; }
.who.me { color: $wm-blue; }
.who.wx { color: $wm-wx-green; }

.m-content { display: flex; flex-direction: column; position: relative; }
.m-quote { display: flex; flex-direction: column; gap: 2px; background: rgba(0,0,0,.05); border-left: 2px solid $wm-border-strong; border-radius: 6px; padding: 6px 9px; margin-bottom: 6px; max-width: 100%; }
.wm-msg.me .m-quote { background: rgba(38,126,240,.08); border-left-color: $wm-blue; }
.mq-name { font-size: 11px; color: $color-text-placeholder; }
.mq-text { font-size: 12px; color: $color-text-regular; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }

.wm-bubble { display: inline-block; background: #fff; border: 1px solid $color-border-light; border-radius: 4px 12px 12px 12px; padding: 10px 13px; font-size: 13px; color: $color-text-primary; max-width: 72%; line-height: 1.6; }
.wm-msg.me .wm-bubble { background: $wm-blue-soft; border-radius: 12px 4px 12px 12px; }

.wm-voice { display: flex; align-items: center; gap: 8px; padding: 10px 14px; max-width: 200px; }
.wm-msg.me .wm-voice { background: $wm-blue-soft; border-radius: 12px 4px 12px 12px; }
.wm-msg.wx .wm-voice { background: #fff; border: 1px solid $color-border-light; border-radius: 4px 12px 12px 12px; }
.wm-voice .bars { display: flex; gap: 2px; align-items: center; height: 16px; }
.wm-voice .bars i { width: 3px; border-radius: 2px; background: currentColor; opacity: .7; }
.wm-voice .dur { font-size: 12px; color: $color-text-regular; }

.wm-img { border-radius: 10px; overflow: hidden; max-width: 230px; background: $color-info-bg; }
.wm-img img { width: 100%; display: block; object-fit: cover; }
.wm-img .img-cap { padding: 7px 10px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }

.wm-file { display: flex; gap: 11px; align-items: center; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px 12px; max-width: 280px; }
.wm-file .f-ico { width: 38px; height: 38px; border-radius: 9px; background: $wm-bg-soft; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; flex: none; }
.wm-file .f-main { flex: 1; min-width: 0; }
.wm-file .f-name { font-size: 13px; color: $color-text-primary; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wm-file .f-meta { margin-top: 3px; font-size: 11.5px; color: $color-text-placeholder; }

.wm-link { background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px 12px; max-width: 300px; display: flex; gap: 11px; }
.wm-link .l-main { flex: 1; min-width: 0; }
.wm-link .l-title { font-size: 13px; color: $color-text-primary; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.wm-link .l-domain { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }
.wm-link .l-thumb { width: 72px; height: 56px; border-radius: 8px; flex: none; object-fit: cover; background: $color-info-bg; }

.wm-contact { background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 12px; max-width: 280px; }
.wm-contact .c-top { display: flex; gap: 11px; align-items: center; }
.wm-contact .c-avatar { width: 42px; height: 42px; border-radius: 10px; background: $wm-contact-blue; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.wm-contact .c-id { flex: 1; min-width: 0; }
.wm-contact .c-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.wm-contact .c-tag { margin-top: 3px; display: inline-block; font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 7px; }
.wm-contact .c-foot { margin-top: 10px; padding-top: 10px; border-top: 1px solid $color-border-light; font-size: 12px; color: $color-text-placeholder; }

.wm-vid { position: relative; width: 230px; border-radius: 10px; overflow: hidden; background: #111; }
.wm-vid img { width: 100%; display: block; object-fit: cover; aspect-ratio: 16/9; }
.wm-vid .play { position: absolute; inset: 0; margin: auto; width: 38px; height: 38px; border-radius: 50%; background: rgba(0,0,0,.45); color: #fff; display: flex; align-items: center; justify-content: center; }
.wm-vid .v-dur { position: absolute; right: 8px; bottom: 8px; font-size: 11px; color: #fff; background: rgba(0,0,0,.5); border-radius: 4px; padding: 1px 6px; }

.wm-news { display: flex; gap: 11px; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px; max-width: 300px; }
.wm-news .n-thumb { width: 84px; height: 64px; border-radius: 8px; flex: none; object-fit: cover; background: $color-info-bg; }
.wm-news .n-main { flex: 1; min-width: 0; }
.wm-news .n-title { font-size: 13px; color: $color-text-primary; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.wm-news .n-meta { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }

.wm-mat { display: flex; gap: 11px; align-items: center; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px 12px; max-width: 280px; }
.wm-mat .m-ico { width: 38px; height: 38px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.m-ico.c-poster { background: $wm-blue-soft; color: $wm-blue; }
.m-ico.c-template { background: $wm-orange-soft; color: $wm-orange; }
.m-ico.c-checklist { background: $wm-green-soft; color: $wm-green; }
.m-ico.c-endorsement { background: $wm-purple-soft; color: $wm-purple; }
.m-ico.c-news { background: $wm-teal-soft; color: $wm-teal; }
.wm-mat .m-main { flex: 1; min-width: 0; }
.wm-mat .m-name { font-size: 13px; color: $color-text-primary; }
.wm-mat .m-meta { margin-top: 3px; font-size: 11.5px; color: $color-text-placeholder; }

.who.app { color: $wm-gray-text; }

.m-body.is-notice { width: 100%; max-width: 100%; align-items: center; }
.wm-notice { align-self: center; max-width: 72%; text-align: center; font-size: 12px; line-height: 1.6; color: $color-text-placeholder; }

/* 客户回执：居中系统小标，标签按回执类型着色 */
.wm-receipt { align-self: center; display: inline-flex; align-items: center; gap: 8px; max-width: 72%; background: #fff; border: 1px solid $wm-border; border-radius: 12px; padding: 8px 12px; font-size: 12px; color: $color-text-regular; }
.rc-tag { flex: none; font-size: 10.5px; border-radius: 4px; padding: 1px 7px; font-weight: 600; }
.rc-view, .rc-open { background: $wm-blue-soft; color: $wm-blue; }
.rc-lead { background: $wm-purple-soft; color: $wm-purple; }
.rc-confirm { background: $wm-green-soft; color: $wm-green; }
.rc-fav { background: $wm-orange-soft; color: $wm-orange; }
.rc-share { background: $wm-teal-soft; color: $wm-teal; }
.rc-text { line-height: 1.5; }

.app-card { width: 300px; max-width: 72%; background: #fff; border: 1px solid $wm-border; border-radius: $wm-radius-card; padding: 12px 13px; }
.app-card .ac-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.ac-ctype { flex: none; font-size: 11px; color: $color-accent; background: $color-accent-soft; border-radius: $wm-radius-chip; padding: 1px 7px; }
.ac-meta { font-size: 11px; color: $color-text-placeholder; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ac-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; line-height: 1.5; }
.ac-desc { margin-top: 6px; font-size: 12.5px; color: $color-text-regular; line-height: 1.6; }
.ac-actions { display: flex; gap: 8px; margin-top: 11px; padding-top: 10px; border-top: 1px solid $color-border-light; }
.ac-btn { flex: 1; border: 1px solid $wm-border; background: #fff; border-radius: $wm-radius-control; padding: 6px 10px; font-size: 12.5px; color: $color-text-regular; cursor: pointer; font-family: inherit; }
.ac-btn.primary { background: $wm-blue; border-color: $wm-blue; color: #fff; }
.ac-btn.primary:hover { background: $wm-blue-hover; }
.ac-btn:not(.primary):hover { background: $wm-bg-hover; }
.ac-state { margin-top: 11px; padding-top: 10px; border-top: 1px solid $color-border-light; font-size: 12px; font-weight: 600; }
.ac-state.st-followed, .ac-state.st-accepted { color: $wm-green; }
.ac-state.st-later { color: $color-text-placeholder; }
.ac-state.st-rejected { color: $wm-orange; }

/* 操作条悬浮在消息下方，绝对定位脱离文档流，显示时不挤压后续消息 */
.m-ops {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  margin-top: 4px;
  background: #fff;
  border: 1px solid $wm-border;
  border-radius: 9px;
  box-shadow: 0 6px 18px rgba(20, 40, 70, .14);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-2px);
  transition: opacity .14s ease, transform .14s ease, visibility .14s;
}
/* 桥接浮层与消息体之间的间隙，避免鼠标移向图标时浮层提前关闭 */
.m-ops::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: -7px;
  height: 7px;
}
.wm-msg.me .m-ops { left: auto; right: 0; flex-direction: row-reverse; }
/* 最后一条贴近输入区时向上翻转，避免浮层被滚动容器底部裁剪 */
.msg-group.is-last .m-ops { top: auto; bottom: calc(100% + 4px); }
.msg-group.is-last .m-ops::before { top: auto; bottom: -7px; }
.m-body:hover .m-ops,
.m-ops:hover,
.m-ops:focus-within {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}
.op { border: none; background: transparent; color: $wm-gray-text; width: 26px; height: 26px; border-radius: 7px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.op:hover { background: $wm-bg-hover; color: $color-text-primary; }
.op svg { width: 14px; height: 14px; }
</style>
