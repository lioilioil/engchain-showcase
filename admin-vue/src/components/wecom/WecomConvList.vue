<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import { ROLE } from '@/api/mock/wecom'

const store = useWecomStore()
const emit = defineEmits(['select'])

const keyword = ref('')

const roleOptions = computed(() => Object.entries(ROLE).map(([k, v]) => ({ k, label: v.label, scope: v.scope })))

// 会话列宽度：右缘拖拽调整，记忆到本地；右侧聊天工作区 flex 自适应
const WIDTH_KEY = 'wecom.convWidth'
const WIDTH_DEFAULT = 256
const WIDTH_MIN = 220
const WIDTH_MAX = 380
function clampWidth(w) {
  return Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, Math.round(w)))
}
const convWidth = ref(clampWidth(Number(localStorage.getItem(WIDTH_KEY)) || WIDTH_DEFAULT))

let startX = 0
let startW = 0
let dragging = false
function onResizeMove(e) {
  if (!dragging) return
  convWidth.value = clampWidth(startW + e.clientX - startX)
}
function onResizeEnd() {
  if (!dragging) return
  dragging = false
  document.body.style.userSelect = ''
  document.body.style.cursor = ''
  window.removeEventListener('mousemove', onResizeMove)
  window.removeEventListener('mouseup', onResizeEnd)
  localStorage.setItem(WIDTH_KEY, String(convWidth.value))
}
function onResizeStart(e) {
  dragging = true
  startX = e.clientX
  startW = convWidth.value
  document.body.style.userSelect = 'none'
  document.body.style.cursor = 'col-resize'
  window.addEventListener('mousemove', onResizeMove)
  window.addEventListener('mouseup', onResizeEnd)
  e.preventDefault()
}
function resetWidth() {
  convWidth.value = WIDTH_DEFAULT
  localStorage.setItem(WIDTH_KEY, String(WIDTH_DEFAULT))
}
onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onResizeMove)
  window.removeEventListener('mouseup', onResizeEnd)
})

function bucket(time) {
  if (/昨天/.test(time)) return '昨天'
  if (/前天/.test(time)) return '前天'
  if (/星期|周/.test(time)) return '更早'
  return '今天'
}

const groups = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const matched = store.visibleConvs.filter(c => {
    if (!kw) return true
    return [c.name, c.preview, c.tag].some(t => (t || '').toLowerCase().includes(kw))
  })
  const pinned = matched.filter(c => c.pinned)
  const rest = matched.filter(c => !c.pinned)
  const map = {}
  rest.forEach(c => (map[bucket(c.time)] ||= []).push(c))
  const order = ['今天', '昨天', '前天', '更早']
  const list = []
  if (pinned.length) list.push({ label: '置顶', items: pinned })
  order.forEach(k => { if (map[k]?.length) list.push({ label: k, items: map[k] }) })
  return list
})

function onSelect(id) {
  store.selectConv(id)
  emit('select', id)
}
</script>

<template>
  <section class="wm-chats" :style="{ width: convWidth + 'px' }">
    <div class="wm-search">
      <div class="box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input v-model="keyword" class="kw" type="text" placeholder="搜索" />
      </div>
      <button class="add" title="添加外部联系人">+</button>
    </div>
    <div class="role-bar" :title="ROLE[store.currentRole].scope">
      <span class="rb-label">演示角色</span>
      <select class="rb-select" :value="store.currentRole" @change="store.setRole($event.target.value)">
        <option v-for="r in roleOptions" :key="r.k" :value="r.k">{{ r.label }}</option>
      </select>
      <span class="rb-scope">{{ ROLE[store.currentRole].scope }}</span>
    </div>
    <div class="wm-chat-list">
      <template v-for="g in groups" :key="g.label">
        <div class="group-label">{{ g.label }}</div>
        <div
          v-for="c in g.items"
          :key="c.id"
          class="wm-conv"
          :class="{ active: c.id === store.currentConvId, muted: c.muted && !c.unread, 'is-app': c.kind === 'app' }"
          @click="onSelect(c.id)"
        >
          <div class="c-avatar" :style="c.avatarImg ? {} : { background: c.color }">
            <img v-if="c.avatarImg" :src="c.avatarImg" :alt="c.name" />
            <template v-else>{{ c.avatar }}</template>
          </div>
          <div class="c-main">
            <div class="c-row">
              <span class="c-name">{{ c.name }}</span>
              <span v-if="c.kind === 'single'" class="c-wx">@微信</span>
              <span class="c-tag" :class="{ 'tag-app': c.kind === 'app' }">{{ c.tag }}</span>
              <span class="c-time">{{ c.time }}</span>
              <span v-if="(c.unread || 0) > 0" class="c-unread">{{ c.unread }}</span>
            </div>
            <div class="c-preview">{{ c.preview }}</div>
          </div>
        </div>
      </template>
      <div v-if="!groups.length" class="empty">未找到相关会话</div>
    </div>
    <div
      class="wm-resizer"
      title="拖动调整会话列宽度 · 双击恢复默认"
      @mousedown="onResizeStart"
      @dblclick="resetWidth"
    ><span class="wm-resizer-line"></span></div>
  </section>
</template>

<style lang="scss" scoped>
.wm-chats { position: relative; width: 256px; background: #fff; flex: none; border-right: 1px solid $color-border-light; display: flex; flex-direction: column; min-width: 0; }
/* 右缘拖拽热区：透明加宽，hover/拖动时显示主蓝指示线 */
.wm-resizer { position: absolute; top: 0; right: -3px; width: 7px; height: 100%; z-index: 20; cursor: col-resize; display: flex; justify-content: center; }
.wm-resizer-line { width: 2px; height: 100%; background: transparent; transition: background .15s ease; }
.wm-resizer:hover .wm-resizer-line,
.wm-resizer:active .wm-resizer-line { background: $wm-blue; }
.wm-search { display: flex; align-items: center; gap: 8px; padding: 14px 14px 10px; }
.wm-search .box { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; background: $wm-bg-soft; border-radius: $wm-radius-control; padding: 8px 11px; color: $color-text-placeholder; }
.wm-search .box svg { width: 15px; height: 15px; flex: none; }
.wm-search .kw { flex: 1; min-width: 0; border: none; background: transparent; outline: none; font-size: 13px; font-family: inherit; color: $color-text-primary; }
.wm-search .kw::placeholder { color: $color-text-placeholder; }
.wm-search .add { flex: none; width: 32px; height: 32px; border-radius: $wm-radius-control; border: 1px solid $color-border-light; background: #fff; color: $color-text-regular; font-size: 18px; line-height: 1; cursor: pointer; }
.role-bar { display: flex; align-items: center; gap: 8px; padding: 0 14px 10px; font-size: 11.5px; color: $color-text-placeholder; }
.rb-label { flex: none; }
.rb-select { flex: none; border: 1px solid $color-border; border-radius: 7px; padding: 4px 8px; font-size: 12px; font-family: inherit; color: $color-text-primary; background: #fff; }
.rb-scope { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wm-chat-list { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 4px 10px 12px; }
.wm-conv { display: flex; gap: 11px; padding: 10px 10px; border-radius: $wm-radius-card; cursor: pointer; transition: background .15s ease; }
.wm-conv:hover { background: $wm-bg-hover; }
.wm-conv.active { background: $wm-blue-active; }
.wm-conv.active .c-name, .wm-conv.active .c-preview { color: #fff; }
.wm-conv.active .c-time { color: rgba(255,255,255,.8); }
.wm-conv.muted .c-preview { color: $color-text-placeholder; opacity: .65; }
.wm-conv .c-avatar { width: 44px; height: 44px; border-radius: $wm-radius-control; flex: none; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 600; font-size: 15px; overflow: hidden; }
.wm-conv .c-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.wm-conv .c-main { flex: 1; min-width: 0; }
.wm-conv .c-row { display: flex; align-items: center; gap: 6px; }
.wm-conv .c-name { font-size: 14px; font-weight: 500; color: $color-text-primary; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c-wx { font-size: 12px; color: $wm-wx-green; flex: none; }
.c-tag { font-size: 10px; color: $wm-wx-green; background: $color-success-bg; border-radius: $wm-radius-chip; padding: 1px 5px; flex: none; }
.c-tag.tag-app { color: $wm-blue; background: $wm-blue-soft; }
.wm-conv.active .c-wx { color: rgba(255,255,255,.92); }
.wm-conv.active .c-tag { color: rgba(255,255,255,.92); background: rgba(255,255,255,.22); }
.wm-conv .c-time { margin-left: auto; font-size: 11px; color: $color-text-placeholder; flex: none; }
.wm-conv .c-preview { margin-top: 4px; font-size: 12px; color: $color-text-placeholder; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c-unread {
  flex: none;
  min-width: 17px;
  height: 17px;
  border-radius: 9px;
  background: $wm-danger;
  color: #fff;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
}
.wm-conv.active .c-unread { background: $wm-danger; color: #fff; }
.group-label { padding: 10px 10px 4px; font-size: 11px; color: $color-text-placeholder; }
.empty { padding: 40px 0; text-align: center; font-size: 12px; color: $color-text-placeholder; }
</style>
