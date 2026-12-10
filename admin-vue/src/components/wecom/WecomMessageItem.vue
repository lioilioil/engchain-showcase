<script setup>
import { computed } from 'vue'
import { DEMO_ADVISOR } from '@/api/mock/wecom'
import WecomCard from './WecomCard.vue'

const props = defineProps({
  item: { type: Object, required: true },
  convName: { type: String, default: '' }
})
const emit = defineEmits(['preview'])

const whoName = computed(() => {
  if (props.item.who === 'me') return DEMO_ADVISOR
  if (props.item.who === 'wx') return props.convName
  return '群公告'
})

const PREVIEW_KINDS = ['image', 'file', 'link', 'contact', 'video', 'news']
function onPreview() {
  if (PREVIEW_KINDS.includes(props.item.kind)) emit('preview', props.item)
}
</script>

<template>
  <div class="wm-msg" :class="item.who === 'me' ? 'me' : item.who === 'wx' ? 'wx' : 'org'">
    <div class="who" :class="item.who">{{ whoName }}</div>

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
      <img :src="item.src" :alt="item.cap" loading="lazy" />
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
      <img class="l-thumb" :src="item.thumb" alt="" loading="lazy" />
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
      <img :src="item.src" alt="项目现场视频封面" loading="lazy" />
      <div class="play"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></div>
      <span class="v-dur">{{ item.dur }}</span>
    </div>

    <!-- 资讯 -->
    <div v-else-if="item.kind === 'news'" class="wm-news" @click="onPreview">
      <img class="n-thumb" :src="item.thumb" alt="" loading="lazy" />
      <div class="n-main"><div class="n-title">{{ item.title }}</div><div class="n-meta">{{ item.meta }}</div></div>
    </div>

    <!-- 素材消息 -->
    <div v-else-if="item.kind === 'mat'" class="wm-mat">
      <div class="m-ico" :class="item.thumb">{{ (item.name || '').slice(0, 1) }}</div>
      <div class="m-main"><div class="m-name">{{ item.name }}</div><div class="m-meta">{{ item.meta }}</div></div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wm-msg { display: flex; flex-direction: column; gap: 0; }
.wm-msg.me { align-items: flex-end; }
.wm-msg.wx, .wm-msg.org { align-items: flex-start; }
.wm-msg .who { font-size: 12px; margin-bottom: 7px; }
.who.org { color: #FA8F25; }
.who.me { color: #267EF0; }
.who.wx { color: #26BF4C; }

.wm-bubble { display: inline-block; background: #F5F6F7; border-radius: 4px 12px 12px 12px; padding: 10px 13px; font-size: 13px; color: $color-text-primary; max-width: 72%; line-height: 1.6; }
.wm-msg.me .wm-bubble { background: #EAF2FE; border-radius: 12px 4px 12px 12px; }

.wm-voice { display: flex; align-items: center; gap: 8px; padding: 10px 14px; max-width: 200px; }
.wm-msg.me .wm-voice { background: #EAF2FE; border-radius: 12px 4px 12px 12px; }
.wm-msg.wx .wm-voice { background: #F5F6F7; border-radius: 4px 12px 12px 12px; }
.wm-voice .bars { display: flex; gap: 2px; align-items: center; height: 16px; }
.wm-voice .bars i { width: 3px; border-radius: 2px; background: currentColor; opacity: .7; }
.wm-voice .dur { font-size: 12px; color: $color-text-regular; }

.wm-img { border-radius: 10px; overflow: hidden; max-width: 230px; background: $color-info-bg; }
.wm-img img { width: 100%; display: block; object-fit: cover; }
.wm-img .img-cap { padding: 7px 10px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }

.wm-file { display: flex; gap: 11px; align-items: center; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px 12px; max-width: 280px; }
.wm-file .f-ico { width: 38px; height: 38px; border-radius: 9px; background: #F1F2F4; color: #5a6068; display: flex; align-items: center; justify-content: center; flex: none; }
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
.wm-contact .c-avatar { width: 42px; height: 42px; border-radius: 10px; background: #5B8DEF; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.wm-contact .c-id { flex: 1; min-width: 0; }
.wm-contact .c-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.wm-contact .c-tag { margin-top: 3px; display: inline-block; font-size: 10.5px; color: #267EF0; background: #EAF2FE; border-radius: 4px; padding: 1px 7px; }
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
.m-ico.c-poster { background: #EAF2FE; color: #267EF0; }
.m-ico.c-template { background: #FDF0E3; color: #E8811F; }
.m-ico.c-checklist { background: #EAF5EC; color: #1f9d3f; }
.m-ico.c-endorsement { background: #F4F1F9; color: #7A63A8; }
.m-ico.c-news { background: #E6F4F3; color: #1E8E88; }
.wm-mat .m-main { flex: 1; min-width: 0; }
.wm-mat .m-name { font-size: 13px; color: $color-text-primary; }
.wm-mat .m-meta { margin-top: 3px; font-size: 11.5px; color: $color-text-placeholder; }
</style>
