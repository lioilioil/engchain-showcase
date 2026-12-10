<script setup>
import { useWecomStore } from '@/store/wecom.js'

const store = useWecomStore()
const emit = defineEmits(['select', 'focus'])

function onSelect(id) {
  store.selectConv(id)
  emit('select', id)
}
</script>

<template>
  <section class="wm-chats">
    <div class="wm-search">
      <div class="box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <span>搜索</span>
      </div>
      <button class="add" title="添加外部联系人">+</button>
    </div>
    <div class="chats-hint">双击会话可进入专注视图</div>
    <div class="wm-chat-list">
      <div
        v-for="c in store.conversations"
        :key="c.id"
        class="wm-conv"
        :class="{ active: c.id === store.currentConvId }"
        @click="onSelect(c.id)"
        @dblclick="emit('focus')"
      >
        <div class="c-avatar" :style="{ background: c.color }">{{ c.avatar }}</div>
        <div class="c-main">
          <div class="c-row">
            <span class="c-name">{{ c.name }}</span>
            <span class="c-tag">{{ c.tag }}</span>
            <span class="c-time">{{ c.time }}</span>
          </div>
          <div class="c-preview">{{ c.preview }}</div>
        </div>
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.wm-chats { width: 232px; background: #fff; flex: none; border-right: 1px solid $color-border-light; display: flex; flex-direction: column; min-width: 0; }
.wm-search { display: flex; align-items: center; gap: 8px; padding: 14px 14px 10px; }
.wm-search .box { flex: 1; display: flex; align-items: center; gap: 7px; background: $color-info-bg; border-radius: 9px; padding: 8px 11px; color: $color-text-placeholder; }
.wm-search .box svg { width: 15px; height: 15px; }
.wm-search .box span { font-size: 13px; }
.wm-search .add { width: 32px; height: 32px; border-radius: 9px; border: 1px solid $color-border; background: #fff; color: $color-text-regular; font-size: 18px; line-height: 1; cursor: pointer; }
.chats-hint { padding: 0 16px 8px; font-size: 11px; color: $color-text-placeholder; }
.wm-chat-list { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 4px 10px 12px; }
.wm-conv { display: flex; gap: 11px; padding: 10px 10px; border-radius: 10px; cursor: pointer; transition: background .15s ease; }
.wm-conv:hover { background: #EBEDF0; }
.wm-conv.active { background: #267EF0; }
.wm-conv.active .c-name, .wm-conv.active .c-preview { color: #fff; }
.wm-conv.active .c-time { color: rgba(255,255,255,.8); }
.wm-conv .c-avatar { width: 44px; height: 44px; border-radius: 10px; flex: none; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 600; font-size: 15px; overflow: hidden; }
.wm-conv .c-main { flex: 1; min-width: 0; }
.wm-conv .c-row { display: flex; align-items: center; gap: 6px; }
.wm-conv .c-name { font-size: 14px; font-weight: 500; color: $color-text-primary; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wm-tag { font-size: 10px; color: $color-text-placeholder; border: 1px solid $color-border; border-radius: 4px; padding: 0 4px; flex: none; }
.wm-conv.active .c-tag { color: rgba(255,255,255,.85); border-color: rgba(255,255,255,.35); }
.wm-conv .c-time { margin-left: auto; font-size: 11px; color: $color-text-placeholder; flex: none; }
.wm-conv .c-preview { margin-top: 4px; font-size: 12px; color: $color-text-placeholder; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
