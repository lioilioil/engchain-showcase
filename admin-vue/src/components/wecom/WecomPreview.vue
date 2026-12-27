<script setup>
import { watch, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  item: { type: Object, default: null },
  visible: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])

function onKey(e) { if (e.key === 'Escape') emit('close') }
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
watch(() => props.visible, (v) => { document.body.style.overflow = v ? 'hidden' : '' })
</script>

<template>
  <div v-if="visible && item" class="wm-preview-mask" @click.self="emit('close')">
    <button class="pv-x" @click="emit('close')">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
    </button>

    <div class="pv-body">
      <!-- 图片 -->
      <div v-if="item.kind === 'image'" class="pv-image">
        <img :src="item.src" :alt="item.cap" />
        <div class="pv-cap" v-if="item.cap">{{ item.cap }}</div>
      </div>

      <!-- 视频 -->
      <div v-else-if="item.kind === 'video'" class="pv-video">
        <img :src="item.src" alt="视频封面" />
        <div class="pv-play"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></div>
        <span class="pv-dur">{{ item.dur }}</span>
      </div>

      <!-- 文件 -->
      <div v-else-if="item.kind === 'file'" class="pv-file">
        <div class="pf-ico">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></svg>
        </div>
        <div class="pf-name">{{ item.name }}</div>
        <div class="pf-meta">{{ item.meta }}</div>
      </div>

      <!-- 链接 -->
      <div v-else-if="item.kind === 'link'" class="pv-card">
        <div class="pc-title">{{ item.title }}</div>
        <div class="pc-domain">{{ item.domain }}</div>
        <img v-if="item.thumb" class="pc-thumb" :src="item.thumb" alt="" />
      </div>

      <!-- 名片 -->
      <div v-else-if="item.kind === 'contact'" class="pv-card">
        <div class="pv-contact">
          <div class="pc-avatar">{{ item.avatar }}</div>
          <div>
            <div class="pc-title">{{ item.name }}</div>
            <span class="pc-tag">{{ item.tag }}</span>
          </div>
        </div>
        <div class="pc-desc">{{ item.desc }}</div>
      </div>

      <!-- 资讯 -->
      <div v-else-if="item.kind === 'news'" class="pv-card">
        <img class="pc-thumb" :src="item.thumb" alt="" />
        <div>
          <div class="pc-title">{{ item.title }}</div>
          <div class="pc-domain">{{ item.meta }}</div>
        </div>
      </div>

      <div class="pv-note">演示预览 · 不承载真实下载、播放或转发；受控详情回 App 查看。</div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wm-preview-mask { position: fixed; inset: 0; background: rgba(10,14,20,.72); display: flex; align-items: center; justify-content: center; z-index: 2100; }
.pv-x { position: absolute; top: 22px; right: 22px; border: none; background: rgba(255,255,255,.16); color: #fff; width: 34px; height: 34px; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.pv-body { width: 460px; max-width: calc(100vw - 48px); background: #fff; border-radius: $wm-radius-panel; padding: 22px; display: flex; flex-direction: column; gap: 14px; }
.pv-image img { width: 100%; border-radius: 12px; object-fit: cover; aspect-ratio: 16/10; }
.pv-cap { font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.pv-video { position: relative; border-radius: 12px; overflow: hidden; }
.pv-video img { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; }
.pv-play { position: absolute; inset: 0; margin: auto; width: 46px; height: 46px; border-radius: 50%; background: rgba(0,0,0,.45); color: #fff; display: flex; align-items: center; justify-content: center; }
.pv-dur { position: absolute; right: 10px; bottom: 10px; font-size: 11px; color: #fff; background: rgba(0,0,0,.5); border-radius: 4px; padding: 1px 7px; }
.pv-file { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 0; }
.pf-ico { width: 54px; height: 54px; border-radius: 13px; background: $wm-bg-soft; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; }
.pf-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.pf-meta { font-size: 12px; color: $color-text-placeholder; }
.pv-card { display: flex; flex-direction: column; gap: 10px; }
.pc-title { font-size: 15px; font-weight: 600; color: $color-text-primary; line-height: 1.45; }
.pc-domain { font-size: 12px; color: $color-text-placeholder; }
.pc-thumb { width: 100%; border-radius: 10px; aspect-ratio: 16/9; object-fit: cover; }
.pv-contact { display: flex; align-items: center; gap: 12px; }
.pc-avatar { width: 46px; height: 46px; border-radius: 11px; background: $wm-contact-blue; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; }
.pc-tag { display: inline-block; margin-top: 3px; font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 7px; }
.pc-desc { font-size: 12.5px; color: $color-text-placeholder; line-height: 1.5; }
.pv-note { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.5; border-top: 1px solid $color-border-light; padding-top: 12px; }
</style>
