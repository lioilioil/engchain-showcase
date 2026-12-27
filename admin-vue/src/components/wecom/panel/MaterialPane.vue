<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { ORIGIN, MATERIAL_KIND, SCRIPT_TYPE } from '@/api/mock/wecom'

const props = defineProps({
  // 是否挂载在聊天工具栏：是则点击话术填入当前会话；否则（工作台）退化为复制
  fillable: { type: Boolean, default: false }
})
const emit = defineEmits(['fill'])

const store = useWecomStore()

// 素材库内部分段：可发素材 / 快捷话术
const mode = ref('material')

const CATS = computed(() => [
  { k: 'all', label: '全部' },
  ...Object.entries(MATERIAL_KIND).map(([k, v]) => ({ k, label: v.label }))
])

const activeKind = ref('all')
const selected = ref(null)
// 发送对象默认跟随当前会话客户；顾问仍可在下拉中改选其他客户
const target = ref(store.currentLeadId || store.leads[0]?.id || '')
const note = ref('')

watch(() => store.currentLeadId, id => {
  if (id) target.value = id
})

// 话术按定稿类别分组，仅展示已审核话术
const scriptGroups = computed(() =>
  Object.entries(SCRIPT_TYPE)
    .map(([k, v]) => ({
      type: k,
      label: v.label,
      desc: v.desc,
      items: store.scripts.filter(s => s.script_type === k && s.status === '已审核')
    }))
    .filter(g => g.items.length)
)

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('话术已复制，可粘贴到输入框')
  } catch {
    ElMessage.info('复制失败，请手动选择文本复制（演示态）')
  }
}

function onScriptClick(s) {
  if (props.fillable) {
    emit('fill', s)
    return
  }
  copyText(s.text)
}

const filtered = computed(() =>
  activeKind.value === 'all'
    ? store.materials
    : store.materials.filter(m => m.kind === activeKind.value)
)

const KIND_COLOR = {
  poster: 'c-poster',
  template: 'c-template',
  checklist: 'c-checklist',
  endorsement: 'c-endorsement',
  news: 'c-news'
}
function kindColor(kind) {
  return KIND_COLOR[kind] || 'c-poster'
}
function kindLabel(kind, fallback) {
  return MATERIAL_KIND[kind]?.label || fallback || ''
}

function pick(m) {
 selected.value = m
  if (m.status !== '已审核') ElMessage.warning('该素材待审核，审核通过后方可发送（先审后发）')
}

function send() {
  if (!selected.value) return
  if (selected.value.status !== '已审核') {
    ElMessage.warning('该素材待审核，审核通过后方可发送（先审后发）')
    return
  }
  const lead = store.leads.find(l => l.id === target.value) || store.currentLead
  store.pushOutgoing({
    who: 'me',
    kind: 'mat',
    thumb: kindColor(selected.value.kind),
    name: selected.value.name,
    meta: selected.value.scene
  })
  // 存档留痕
  store.currentExtra.arch.unshift({
    name: `已发素材：${kindLabel(selected.value.kind, selected.value.kindLabel)}`,
    meta: selected.value.name
  })
  selected.value.use += 1
  ElMessage.success(`已发送素材「${selected.value.name}」给 ${lead?.name || '客户'}（Mock 演示）`)
}
</script>

<template>
  <div class="material-pane">
    <div class="panel-head">
      <div
        class="p-logo"
        :style="mode === 'material'
          ? 'background:var(--wm-orange-soft);color:var(--wm-orange)'
          : 'background:var(--wm-blue-soft);color:var(--wm-blue)'"
      >{{ mode === 'material' ? '材' : '话' }}</div>
      <div class="p-title">{{ mode === 'material' ? '可发脱敏素材' : '快捷话术库' }}</div>
      <div class="p-search" style="width:auto">
        <span>{{ mode === 'material' ? '先审后发 · 不含报价与联系方式' : '审核通过话术 · 点击填入输入框' }}</span>
      </div>
    </div>

    <div class="mode-switch">
      <button type="button" class="mode-btn" :class="{ active: mode === 'material' }" @click="mode = 'material'">素材</button>
      <button type="button" class="mode-btn" :class="{ active: mode === 'script' }" @click="mode = 'script'">快捷话术</button>
    </div>

    <div v-if="mode === 'material'" class="mat-layout">
      <div class="mat-left">
        <div class="send-cats">
          <button v-for="c in CATS" :key="c.k" class="chip" :class="{ active: activeKind === c.k }" @click="activeKind = c.k">{{ c.label }}</button>
        </div>
        <div class="mat-list">
          <div
            v-for="m in filtered"
            :key="m.id"
            class="mat-item"
            :class="{ 'm-pending': m.status !== '已审核', active: selected?.id === m.id }"
            @click="pick(m)"
          >
            <div class="mi-ico" :class="kindColor(m.kind)">{{ kindLabel(m.kind, m.kindLabel).slice(0, 1) }}</div>
            <div class="mi-main">
              <div class="mi-name">{{ m.name }}</div>
              <div class="mi-meta">{{ m.scene }} · {{ ORIGIN[m.origin] }}</div>
            </div>
            <div class="mi-side">
              <span class="mi-status" :class="{ pending: m.status !== '已审核' }">{{ m.status }}</span>
              <span class="mi-use">已发 {{ m.use }} 次</span>
            </div>
          </div>
        </div>
      </div>

      <div class="mat-preview">
        <div v-if="!selected" class="panel-empty">从左侧选择素材<br>预览后发送给客户</div>
        <template v-else>
          <div class="sp-label">素材预览</div>
          <div class="mp-card" :class="{ 'm-pending-card': selected.status !== '已审核' }">
            <div class="mp-cover" :class="kindColor(selected.kind)">{{ kindLabel(selected.kind, selected.kindLabel) }}</div>
            <div class="mp-body">
              <div class="mp-name">{{ selected.name }}</div>
              <div class="mp-desc">{{ selected.desc }}</div>
              <div class="mp-meta"><span>适用场景：{{ selected.scene }}</span></div>
              <div class="mp-meta"><span>内容来源：{{ ORIGIN[selected.origin] }}</span></div>
              <div class="mp-meta"><span>审核状态：{{ selected.status }}</span><span class="mp-use">累计发送 {{ selected.use }} 次</span></div>
            </div>
          </div>

          <div class="sp-label">发送对象</div>
          <select v-model="target" class="send-select">
            <option v-for="l in store.leads" :key="l.id" :value="l.id">{{ l.name }} · {{ l.region }} · {{ l.cat }}</option>
          </select>
          <div class="sp-label">附言（可选）</div>
          <textarea v-model="note" class="send-note" rows="2" placeholder="随素材一并发送给客户的补充说明"></textarea>
          <div class="send-actions">
            <button class="btn-primary" :disabled="selected.status !== '已审核'" @click="send">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
              发送到会话
            </button>
            <span class="hint" v-if="selected.status !== '已审核'" style="color:var(--wm-orange-warn)">先审后发：审核通过后方可发送</span>
            <span class="hint" v-else>Mock 演示 · 不推送真实消息</span>
          </div>
        </template>
      </div>
    </div>

    <div v-else class="script-layout">
      <div v-for="g in scriptGroups" :key="g.type" class="sc-group">
        <div class="sc-head">
          <span class="sc-label">{{ g.label }}</span>
          <span class="sc-desc">{{ g.desc }}</span>
        </div>
        <button v-for="s in g.items" :key="s.id" type="button" class="sc-item" @click="onScriptClick(s)">
          <div class="sc-name">
            <span class="sc-title">{{ s.name }}</span>
            <span class="sc-action">{{ fillable ? '填入输入框' : '复制话术' }}</span>
          </div>
          <div class="sc-text">{{ s.text }}</div>
          <div class="sc-desc-item">{{ s.desc }}</div>
        </button>
      </div>
      <div v-if="!scriptGroups.length" class="panel-empty">暂无可用话术</div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.material-pane { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 15px; font-weight: 600; white-space: nowrap; }
.p-search { margin-left: auto; flex: none; display: flex; align-items: center; gap: 7px; background: $color-info-bg; border-radius: 9px; padding: 9px 12px; color: $color-text-placeholder; }
.p-search span { font-size: 12.5px; }

.mat-layout { display: flex; gap: 16px; flex: 1; min-height: 0; }
.mat-left { width: 260px; flex: none; display: flex; flex-direction: column; gap: 12px; }
.send-cats { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: 9px; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.mat-list { display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.mat-item { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 12px; display: flex; gap: 11px; cursor: pointer; }
.mat-item.active { border-color: $wm-blue; background: $wm-blue-soft; }
.m-pending { opacity: .75; }
.mi-ico { width: 38px; height: 38px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.c-poster { background: $wm-blue-soft; color: $wm-blue; }
.c-template { background: $wm-orange-soft; color: $wm-orange; }
.c-checklist { background: $wm-green-soft; color: $wm-green; }
.c-endorsement { background: $wm-purple-soft; color: $wm-purple; }
.c-news { background: $wm-teal-soft; color: $wm-teal; }
.mi-main { flex: 1; min-width: 0; }
.mi-name { font-size: 13px; color: $color-text-primary; font-weight: 500; }
.mi-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.mi-side { text-align: right; display: flex; flex-direction: column; gap: 4px; flex: none; }
.mi-status { font-size: 11px; color: $wm-green; }
.mi-status.pending { color: $wm-orange-warn; }
.mi-use { font-size: 11px; color: $color-text-placeholder; }

.mat-preview { flex: 1; min-width: 0; }
.sp-label { font-size: 13px; color: $color-text-regular; margin: 12px 0 7px; }
.sp-label:first-child { margin-top: 0; }
.mp-card { border: 1px solid $color-border-light; border-radius: 12px; overflow: hidden; }
.m-pending-card { opacity: .8; }
.mp-cover { height: 72px; display: flex; align-items: center; justify-content: center; font-weight: 600; }
.mp-body { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.mp-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.mp-desc { font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.mp-meta { display: flex; justify-content: space-between; font-size: 12px; color: $color-text-placeholder; }
.mp-use { color: $color-text-placeholder; }
.send-select, .send-note { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; }
.send-note { resize: vertical; }
.send-actions { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
.btn-primary { display: inline-flex; align-items: center; gap: 7px; background: $wm-blue; color: #fff; border: none; border-radius: 9px; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.btn-primary svg { width: 15px; height: 15px; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }
.hint { font-size: 12px; color: $color-text-placeholder; }
.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }

/* 素材 / 话术 分段切换 */
.mode-switch {
  flex: none;
  display: flex;
  gap: 4px;
  padding: 3px;
  background: $wm-bg-soft;
  border-radius: $wm-radius-control;
}
.mode-btn {
  flex: 1;
  border: none;
  background: transparent;
  border-radius: 6px;
  padding: 7px 0;
  font-size: 13px;
  font-family: inherit;
  color: $color-text-regular;
  cursor: pointer;
}
.mode-btn.active {
  background: #fff;
  color: $color-text-primary;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(20, 40, 70, .08);
}

/* 快捷话术列表 */
.script-layout {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 2px;
}
.sc-group { display: flex; flex-direction: column; gap: 8px; }
.sc-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.sc-label { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.sc-desc { font-size: 11.5px; color: $color-text-placeholder; }
.sc-item {
  text-align: left;
  width: 100%;
  border: 1px solid $color-border-light;
  border-radius: $wm-radius-card;
  background: #fff;
  padding: 10px 12px;
  cursor: pointer;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.sc-item:hover { border-color: $wm-blue; background: $wm-blue-soft; }
.sc-name { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.sc-title { font-size: 13px; color: $color-text-primary; font-weight: 600; }
.sc-action {
  flex: none;
  font-size: 11px;
  color: $wm-blue;
  opacity: 0;
  transition: opacity .15s ease;
}
.sc-item:hover .sc-action { opacity: 1; }
.sc-text {
  font-size: 12.5px;
  line-height: 1.55;
  color: $color-text-regular;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.sc-desc-item { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.45; }
</style>
