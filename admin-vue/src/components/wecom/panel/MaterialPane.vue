<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { ORIGIN, MATERIAL_KIND, SCRIPT_TYPE, FEEDBACK_TYPE } from '@/api/mock/wecom'
import WecomModal from '@/components/wecom/WecomModal.vue'

const props = defineProps({
  // 是否挂载在聊天工具栏：是则点击话术填入当前会话；否则（工作台）退化为复制
  fillable: { type: Boolean, default: false },
  // toolbar-single：1v1 锁定当前客户；toolbar-group：外部群锁定当前群；workbench：工作台群发必选目标
  context: { type: String, default: 'workbench' }
})
const emit = defineEmits(['fill'])

const store = useWecomStore()

const isSingle = computed(() => props.context === 'toolbar-single')
const isGroup = computed(() => props.context === 'toolbar-group')
const isWorkbench = computed(() => props.context === 'workbench')

// 素材库内部分段：可发素材 / 快捷话术
const mode = ref('material')

// 内容可用三态：direct 可直接发 / var 需补变量 / copy 仅可复制
const USE_STATE = {
  direct: { label: '可直接发', cls: 'us-direct' },
  var:    { label: '需补变量', cls: 'us-var' },
  copy:   { label: '仅可复制', cls: 'us-copy' }
}
const USE_OPTIONS = [
  { k: 'direct', label: '可直接发' },
  { k: 'var', label: '需补变量' },
  { k: 'copy', label: '仅可复制' }
]

const activeKind = ref('all')
const kw = ref('')
const selected = ref(null)
// 工作台群发：无默认对象，必须先选客户；工具栏上下文目标由会话锁定
const target = ref('')
const note = ref('')
const currentLead = computed(() => {
  if (isSingle.value) return store.currentLead
  if (isWorkbench.value) return store.leads.find(l => l.id === target.value) || null
  return null
})
const currentConvName = computed(() => store.currentConv?.name || '')

// GAP-1 内容反馈弹层
const fbVisible = ref(false)
const fbTarget = ref(null)
const fbType = ref('expired')
const fbNote = ref('')

function openFeedback(kind, item) {
  fbTarget.value = { kind, id: item.id, name: item.name }
  fbType.value = 'expired'
  fbNote.value = ''
  fbVisible.value = true
}
function closeFeedback() {
  fbVisible.value = false
  fbTarget.value = null
}
function submitFeedback() {
  if (!fbTarget.value) return
  const type = FEEDBACK_TYPE[fbType.value]
  store.addFeedback(target.value, fbTarget.value, type, fbNote.value)
  ElMessage.success('反馈已提交，转交内容负责人复核更新（Mock 内部留痕，不影响对外可发状态）')
  closeFeedback()
}

watch(() => store.currentLeadId, id => {
  if (isSingle.value && id) target.value = id
})

// 当前会话上下文：单聊 / 外部群内容不混用
const convKind = computed(() => store.currentConv?.kind)
const convCtx = computed(() => convKind.value === 'group' ? '外部群上下文' : '单聊上下文')

// 取用 / 发送留痕（A-09）：调用成功仅代表送入会话，不代表客户已读
function logUsage(name, action) {
  if (!store.currentExtra) return
  store.currentExtra.arch.unshift({
    name: `内容取用 · ${action}`,
    meta: `${name} · ${convCtx.value} · 调用成功不代表客户已读`,
    tag: '内容留痕'
  })
}

// ========== 分类分层 ==========
// 分组键：种子回退到内置 kind / script_type；自建自定义分类前缀 mine:
const matGroupKey = m => m.groupKey || m.kind
const scGroupKey = s => s.groupKey || s.script_type

// 素材类型筛选 chips（内置类型 + 全部）
const CATS = computed(() => [
  { k: 'all', label: '全部' },
  ...Object.entries(MATERIAL_KIND).map(([k, v]) => ({ k, label: v.label }))
])

const filteredMaterials = computed(() => {
  let list = store.materials
  if (activeKind.value !== 'all') list = list.filter(m => matGroupKey(m) === activeKind.value)
  const k = kw.value.trim().toLowerCase()
  if (k) list = list.filter(m => (m.name + m.desc + m.scene).toLowerCase().includes(k))
  return list
})

// 素材分组：先内置类型，后追加自建分类
const matGroups = computed(() => {
  const builtin = Object.keys(MATERIAL_KIND)
  const mineKeys = [...new Set(store.materials.map(matGroupKey).filter(k => k.startsWith('mine:')))]
  return [...builtin, ...mineKeys].map(key => {
    const isMine = key.startsWith('mine:')
    return {
      key,
      isMine,
      label: isMine ? key.slice(5) : MATERIAL_KIND[key].label,
      items: filteredMaterials.value.filter(m => matGroupKey(m) === key)
    }
  }).filter(g => g.items.length)
})

// 话术分组：先内置类别，后追加自建分类；仅展示已审核话术，关键词叠加过滤
const scriptGroups = computed(() => {
  const builtin = Object.keys(SCRIPT_TYPE)
  const mineKeys = [...new Set(store.scripts.map(scGroupKey).filter(k => k.startsWith('mine:')))]
  const k = kw.value.trim().toLowerCase()
  return [...builtin, ...mineKeys].map(key => {
    const isMine = key.startsWith('mine:')
    return {
      key,
      isMine,
      label: isMine ? key.slice(5) : SCRIPT_TYPE[key].label,
      desc: isMine ? '我的自建分类' : SCRIPT_TYPE[key].desc,
      items: store.scripts.filter(s => {
        if (scGroupKey(s) !== key || s.status !== '已审核') return false
        if (!k) return true
        return (s.name + s.text + s.desc).toLowerCase().includes(k)
      })
    }
  }).filter(g => g.items.length)
})

// 分组折叠状态
const collapsed = ref({})
function toggleGroup(key) {
  collapsed.value = { ...collapsed.value, [key]: !collapsed.value[key] }
}

const KIND_COLOR = {
  poster: 'c-poster',
  template: 'c-template',
  checklist: 'c-checklist',
  endorsement: 'c-endorsement',
  news: 'c-news',
  video: 'c-video'
}
function kindColor(kind) {
  return KIND_COLOR[kind] || 'c-poster'
}
function groupIco(g) {
  if (g.isMine) return 'c-endorsement'
  const first = g.items[0]
  return first ? kindColor(first.kind) : 'c-poster'
}
function kindLabel(kind, fallback) {
  return MATERIAL_KIND[kind]?.label || fallback || ''
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('话术已复制，可粘贴到输入框')
  } catch {
    ElMessage.info('复制失败，请手动选择文本复制（演示态）')
  }
}

function onScriptClick(s) {
  if (s.useState === 'copy') {
    logUsage(s.name, '复制')
    copyText(s.text)
    return
  }
  if (s.useState === 'var') {
    logUsage(s.name, '填入')
    ElMessage.warning(`需先补全变量：${s.vars || '客户信息'}；统一口径句不可改写`)
  }
  if (props.fillable) {
    emit('fill', s)
    return
  }
  logUsage(s.name, '复制')
  copyText(s.text)
}

function pick(m) {
  selected.value = m
  if (m.status !== '已审核') ElMessage.warning('该素材待审核，审核通过后方可发送（先审后发）')
}

// 入口校验：待审核 / 仅复制 / 未选目标 / 暂停联系，不通过就地提示并拦截
function guardEntry() {
  const m = selected.value
  if (!m) return false
  if (m.status !== '已审核') { ElMessage.warning('该素材待审核，审核通过后方可发送（先审后发）'); return false }
  if (m.useState === 'copy') { ElMessage.warning('该素材为统一口径内容，仅可复制引用，不可直接发送'); return false }
  if (isWorkbench.value && !currentLead.value) { ElMessage.warning('请先选择要发送的目标客户，未选对象不可发送'); return false }
  if (currentLead.value?.paused) { ElMessage.warning('该客户已标记暂停联系，不纳入营销素材发送，仅可按事务需要低频沟通'); return false }
  return true
}

// 确认时校验：var 素材须在弹窗内补全变量后再落发
function guardFinal() {
  const m = selected.value
  if (m.useState === 'var' && !note.value.trim()) { ElMessage.warning(`该素材需先补全变量：${m.vars || '客户信息'}`); return false }
  return true
}

// 主按钮是否可点（待审核 / 仅复制 / 未选目标 / 暂停联系置灰）
const sendDisabled = computed(() => {
  const m = selected.value
  if (!m) return true
  if (m.status !== '已审核' || m.useState === 'copy') return true
  if (isWorkbench.value && !currentLead.value) return true
  if (currentLead.value?.paused) return true
  return false
})

// 二次确认弹窗：入口校验通过后打开，弹窗内核对素材 / 对象 / 变量补充或附言
const confirmVisible = ref(false)
function openConfirm() {
  if (!guardEntry()) return
  confirmVisible.value = true
}
function closeConfirm() {
  confirmVisible.value = false
}

function confirmSend() {
  if (!guardEntry() || !guardFinal()) return
  const m = selected.value
  const lead = currentLead.value
  const targetName = lead?.name || (isGroup.value ? currentConvName : '客户')
  // 视频素材走视频气泡（封面 + 时长角标）；其余素材走素材消息气泡
  const isVideo = m.kind === 'video'
  store.pushOutgoing({
    who: 'me',
    kind: isVideo ? 'video' : 'mat',
    material: m.id,
    thumb: kindColor(m.kind),
    name: m.name,
    meta: m.scene,
    ...(isVideo ? { src: m.src, dur: m.dur } : {})
  })
  // 存档留痕：调用成功仅代表送入会话，不代表客户已读
  store.currentExtra.arch.unshift({
    name: `已发素材：${kindLabel(m.kind, m.kindLabel)}`,
    meta: `${m.name} · ${convCtx.value} · 发送给 ${targetName} · 调用成功不代表客户已读`,
    tag: '内容留痕'
  })
  m.use += 1
  ElMessage.success(`已发送素材「${m.name}」给 ${targetName}（Mock 演示 · 调用成功不代表已读）`)
  confirmVisible.value = false
  note.value = ''
}

// ========== 运营自建素材 / 话术（免审批、本人专用、演示态本地保存） ==========
const createVisible = ref(false)
const createError = ref('')
const createForm = ref(emptyForm())

function emptyForm() {
  return {
    name: '',
    groupKey: '',
    newGroup: '',
    scene: '',
    useState: 'direct',
    vars: '',
    desc: '',
    text: '',
    locked: '',
    src: '',
    dur: ''
  }
}

// 平台内置分类选项
const groupOptions = computed(() => {
  const dict = mode.value === 'material' ? MATERIAL_KIND : SCRIPT_TYPE
  return Object.entries(dict).map(([k, v]) => ({ key: k, label: v.label }))
})

// 已有的我的自建分类
const mineGroupOptions = computed(() => {
  const keys = mode.value === 'material'
    ? [...new Set(store.materials.map(matGroupKey).filter(k => k.startsWith('mine:')))]
    : [...new Set(store.scripts.map(scGroupKey).filter(k => k.startsWith('mine:')))]
  return keys.map(k => ({ key: k, label: k.slice(5) }))
})

const createGroupNew = computed(() => createForm.value.groupKey === '__new')

function openCreate() {
  createError.value = ''
  createForm.value = emptyForm()
  const first = groupOptions.value[0]
  createForm.value.groupKey = first ? first.key : '__new'
  createVisible.value = true
}
function closeCreate() {
  createVisible.value = false
}

function submitCreate() {
  const f = createForm.value
  const name = f.name.trim()
  if (!name) { createError.value = '请填写名称'; return }

  let groupKey = f.groupKey
  if (groupKey === '__new') {
    const nm = f.newGroup.trim()
    if (!nm) { createError.value = '请填写新分类名称'; return }
    groupKey = 'mine:' + nm
  }
  const isMineGroup = groupKey.startsWith('mine:')

  if (mode.value === 'material') {
    if (!f.desc.trim()) { createError.value = '请填写内容描述'; return }
    const kind = isMineGroup ? 'custom' : groupKey
    const entry = {
      kind,
      kindLabel: isMineGroup ? groupKey.slice(5) : MATERIAL_KIND[groupKey].label,
      name,
      desc: f.desc.trim(),
      scene: f.scene.trim() || '自建素材',
      stage: '自建',
      useState: f.useState,
      vars: f.vars.trim(),
      groupKey,
      ...(kind === 'video' ? { src: f.src.trim(), dur: f.dur.trim() } : {})
    }
    store.addMineContent('material', entry)
  } else {
    if (!f.text.trim()) { createError.value = '请填写话术正文'; return }
    const type = isMineGroup ? 'custom' : groupKey
    const entry = {
      script_type: type,
      name,
      scene: f.scene.trim() || '自建话术',
      desc: f.desc.trim(),
      text: f.text.trim(),
      useState: f.useState,
      vars: f.vars.trim(),
      locked: f.locked.trim(),
      groupKey
    }
    store.addMineContent('script', entry)
  }
  ElMessage.success('已保存为我的自建内容，免审批可直接取用（演示态本地保存）')
  closeCreate()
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
      <div class="head-right">
        <span class="ctx-tag">{{ convCtx }}</span>
        <div class="p-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input v-model="kw" class="kw-input" :placeholder="mode === 'material' ? '搜索素材名称 / 描述 / 场景' : '搜索话术内容'" />
        </div>
        <button type="button" class="create-btn" @click="openCreate">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
          {{ mode === 'material' ? '新建素材' : '新建话术' }}
        </button>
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
          <div v-for="g in matGroups" :key="g.key" class="m-group">
            <button type="button" class="group-head" @click="toggleGroup(g.key)">
              <span class="gh-ico" :class="groupIco(g)">{{ g.label.slice(0, 1) }}</span>
              <span class="gh-label">{{ g.label }}</span>
              <span v-if="g.isMine" class="mine-badge">我的</span>
              <span class="gh-count">{{ g.items.length }}</span>
              <svg class="gh-arrow" :class="{ open: !collapsed[g.key] }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <div v-show="!collapsed[g.key]" class="group-body">
              <div
                v-for="m in g.items"
                :key="m.id"
                class="mat-item"
                :class="{ 'm-pending': m.status !== '已审核', active: selected?.id === m.id }"
                @click="pick(m)"
              >
                <div class="mi-ico" :class="kindColor(m.kind)">{{ kindLabel(m.kind, m.kindLabel).slice(0, 1) }}</div>
                <div class="mi-main">
                  <div class="mi-name">
                    {{ m.name }}
                    <span v-if="m.mine" class="mine-tag">自建</span>
                  </div>
                  <div class="mi-meta">{{ m.scene }} · {{ ORIGIN[m.origin] }}</div>
                  <div class="mi-tags">
                    <span class="us-tag" :class="USE_STATE[m.useState]?.cls">{{ USE_STATE[m.useState]?.label }}</span>
                    <span v-if="m.vars" class="mi-vars">变量：{{ m.vars }}</span>
                  </div>
                </div>
                <div class="mi-side">
                  <span class="mi-status" :class="{ pending: m.status !== '已审核' }">{{ m.status }}</span>
                  <span class="mi-use">已发 {{ m.use }} 次</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="!matGroups.length" class="panel-empty">无匹配素材</div>
        </div>
      </div>

      <div class="mat-preview">
        <div v-if="!selected" class="panel-empty">从左侧选择素材<br>预览后发送给客户</div>
        <template v-else>
          <div class="sp-label">素材预览</div>
          <div class="mp-card" :class="{ 'm-pending-card': selected.status !== '已审核' }">
            <div v-if="selected.kind === 'video' && selected.src" class="mp-cover mp-cover-video">
              <img :src="selected.src" :alt="selected.name" />
              <span class="mp-play"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
              <span v-if="selected.dur" class="mp-dur">{{ selected.dur }}</span>
            </div>
            <div v-else class="mp-cover" :class="kindColor(selected.kind)">{{ kindLabel(selected.kind, selected.kindLabel) }}</div>
            <div class="mp-body">
              <div class="mp-name">
                {{ selected.name }}
                <span v-if="selected.mine" class="mine-tag">自建</span>
              </div>
              <div class="mp-desc">{{ selected.desc }}</div>
              <div class="mp-meta"><span>可用态：<span class="us-tag" :class="USE_STATE[selected.useState]?.cls">{{ USE_STATE[selected.useState]?.label }}</span></span><span>阶段：{{ selected.stage }}</span></div>
              <div class="mp-meta"><span>适用场景：{{ selected.scene }}</span></div>
              <div class="mp-meta"><span>内容来源：{{ ORIGIN[selected.origin] }}</span></div>
              <div v-if="selected.vars" class="mp-vars">需补变量：{{ selected.vars }}（一线仅可替换允许变量，统一口径句不可改写）</div>
              <div class="mp-meta"><span>审核状态：{{ selected.status }}</span><span class="mp-use">累计发送 {{ selected.use }} 次</span></div>
              <div class="mp-fb">
                <button type="button" class="fb-link" @click="openFeedback('material', selected)">反馈此素材</button>
                <button type="button" class="card-send" :disabled="sendDisabled" @click="openConfirm">发送</button>
              </div>
            </div>
          </div>

          <div class="sp-label">发送对象</div>
          <div v-if="isSingle" class="obj-readonly">{{ currentLead?.name || '当前客户' }}（当前会话）</div>
          <div v-else-if="isGroup" class="obj-readonly">{{ currentConvName }}（当前群）</div>
          <select v-else v-model="target" class="send-select">
            <option value="" disabled>请选择目标客户</option>
            <option v-for="l in store.leads" :key="l.id" :value="l.id">{{ l.name }} · {{ l.region }} · {{ l.cat }}{{ l.paused ? ' · 暂停联系' : '' }}</option>
          </select>
          <div class="send-action-bar">
            <button class="btn-primary bar-main" :disabled="sendDisabled" @click="openConfirm">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
              发送到会话
            </button>
            <span class="bar-hint" v-if="selected.status !== '已审核'">先审后发：审核通过后方可发送</span>
            <span class="bar-hint" v-else>核对素材与对象，弹窗内确认发送</span>
          </div>
        </template>
      </div>
    </div>

    <div v-else class="script-layout">
      <div v-for="g in scriptGroups" :key="g.key" class="sc-group">
        <button type="button" class="sc-head" @click="toggleGroup(g.key)">
          <span class="sc-label">{{ g.label }}</span>
          <span v-if="g.isMine" class="mine-badge">我的</span>
          <span class="sc-desc">{{ g.desc }}</span>
          <span class="gh-count">{{ g.items.length }}</span>
          <svg class="gh-arrow" :class="{ open: !collapsed[g.key] }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <div v-show="!collapsed[g.key]" class="group-body">
          <button v-for="s in g.items" :key="s.id" type="button" class="sc-item" @click="onScriptClick(s)">
            <div class="sc-name">
              <span class="sc-title">
                {{ s.name }}
                <span v-if="s.mine" class="mine-tag">自建</span>
              </span>
              <span class="sc-tags">
                <span v-if="s.sensitiveKind" class="us-tag" :class="'sk-' + s.sensitiveKind">{{ { k1: '报价/资质', k2: '联系方式', k3: '交易/签约' }[s.sensitiveKind] }}</span>
                <span class="us-tag" :class="USE_STATE[s.useState]?.cls">{{ USE_STATE[s.useState]?.label }}</span>
                <span class="sc-action">{{ fillable ? '填入输入框' : '复制话术' }}</span>
                <span class="sc-fb" title="反馈此话术" @click.stop="openFeedback('script', s)">反馈</span>
              </span>
            </div>
            <div class="sc-text">{{ s.text }}</div>
            <div class="sc-desc-item">{{ s.desc }}</div>
            <div v-if="s.vars" class="sc-vars">需补变量：{{ s.vars }}</div>
            <div v-if="s.locked" class="sc-locked">锁定句不可改写：{{ s.locked }}</div>
          </button>
        </div>
      </div>
      <div v-if="!scriptGroups.length" class="panel-empty">暂无可用话术</div>
    </div>

    <WecomModal :scope="isWorkbench ? 'global' : 'panel'" :visible="fbVisible" title="内容反馈" @close="closeFeedback">
      <div class="fb-box">
        <div class="fb-target">反馈对象：{{ fbTarget?.name }}</div>
        <div class="fb-label">反馈类型</div>
        <div class="fb-types">
          <button
            v-for="(v, k) in FEEDBACK_TYPE"
            :key="k"
            type="button"
            class="fb-type-chip"
            :class="{ active: fbType === k }"
            @click="fbType = k"
          >{{ v.label }}</button>
        </div>
        <div class="fb-type-desc">{{ FEEDBACK_TYPE[fbType]?.desc }}</div>
        <div class="fb-label">备注（可选）</div>
        <textarea v-model="fbNote" class="fb-note" rows="3" placeholder="补充说明具体问题，便于内容负责人定位更新"></textarea>
        <div class="fb-bound">仅内部留痕转交内容负责人复核；不改动素材/话术对外可发状态与统一锁定句。</div>
      </div>
      <template #footer>
        <button type="button" class="fb-cancel" @click="closeFeedback">取消</button>
        <button type="button" class="fb-submit" @click="submitFeedback">提交反馈</button>
      </template>
    </WecomModal>

    <WecomModal :scope="isWorkbench ? 'global' : 'panel'" :visible="confirmVisible" title="确认发送素材" @close="closeConfirm">
      <div v-if="selected" class="cf-box">
        <div class="cf-tip">核对素材与发送对象，确认后送入会话；调用成功仅代表已发送，不代表客户已读。</div>
        <div class="cf-confirm-mat">
          <div class="cm-cover" :class="kindColor(selected.kind)">
            <img v-if="selected.kind === 'video' && selected.src" :src="selected.src" :alt="selected.name" />
            <template v-else>{{ kindLabel(selected.kind, selected.kindLabel).slice(0, 1) }}</template>
          </div>
          <div class="cm-main">
            <div class="cm-name">
              {{ selected.name }}
              <span v-if="selected.mine" class="mine-tag">自建</span>
            </div>
            <div class="cm-meta">
              <span class="us-tag" :class="USE_STATE[selected.useState]?.cls">{{ USE_STATE[selected.useState]?.label }}</span>
              <span class="cm-scene">{{ selected.scene }}</span>
            </div>
          </div>
        </div>
        <div class="cf-field">
          <label class="cf-label">发送对象</label>
          <div v-if="isSingle" class="obj-readonly">{{ currentLead?.name || '当前客户' }}（当前会话）</div>
          <div v-else-if="isGroup" class="obj-readonly">{{ currentConvName }}（当前群）</div>
          <div v-else class="obj-readonly">{{ currentLead?.name || '未选择目标客户' }}</div>
        </div>
        <div class="cf-field">
          <label class="cf-label">{{ selected.useState === 'var' ? '变量补充（必填）' : '附言（可选）' }}</label>
          <textarea
            v-model="note"
            class="cf-input"
            rows="2"
            :placeholder="selected.useState === 'var' ? `补全变量：${selected.vars || '客户信息'}` : '随素材一并发送给客户的补充说明'"
          ></textarea>
        </div>
      </div>
      <template #footer>
        <button type="button" class="fb-cancel" @click="closeConfirm">取消</button>
        <button type="button" class="fb-submit" @click="confirmSend">确认发送</button>
      </template>
    </WecomModal>

    <WecomModal :scope="isWorkbench ? 'global' : 'panel'" :visible="createVisible" :title="mode === 'material' ? '新建素材' : '新建话术'" @close="closeCreate">
      <div class="cf-box">
        <div class="cf-tip">自建内容免审批、仅本人专用，演示态保存在本地；保存后可直接取用 / 发送。</div>
        <div class="cf-field">
          <label class="cf-label">名称</label>
          <input v-model="createForm.name" class="cf-input" placeholder="给素材 / 话术起个简短名称" />
        </div>
        <div class="cf-field">
          <label class="cf-label">所属分类</label>
          <select v-model="createForm.groupKey" class="cf-input">
            <optgroup label="平台分类">
              <option v-for="o in groupOptions" :key="o.key" :value="o.key">{{ o.label }}</option>
            </optgroup>
            <optgroup v-if="mineGroupOptions.length" label="我的分类">
              <option v-for="o in mineGroupOptions" :key="o.key" :value="o.key">{{ o.label }}</option>
            </optgroup>
            <option value="__new">＋ 新建我的分类</option>
          </select>
        </div>
        <div v-if="createGroupNew" class="cf-field">
          <label class="cf-label">新分类名称</label>
          <input v-model="createForm.newGroup" class="cf-input" placeholder="如：本地供方常问" />
        </div>
        <div class="cf-field">
          <label class="cf-label">适用场景</label>
          <input v-model="createForm.scene" class="cf-input" placeholder="如：新客首接待 / 异议处理" />
        </div>
        <div class="cf-field">
          <label class="cf-label">可用态</label>
          <select v-model="createForm.useState" class="cf-input">
            <option v-for="u in USE_OPTIONS" :key="u.k" :value="u.k">{{ u.label }}</option>
          </select>
        </div>
        <div v-if="mode === 'material'" class="cf-field">
          <label class="cf-label">内容描述</label>
          <textarea v-model="createForm.desc" class="cf-input" rows="2" placeholder="素材内容说明与适用边界"></textarea>
        </div>
        <div v-else class="cf-field">
          <label class="cf-label">话术正文</label>
          <textarea v-model="createForm.text" class="cf-input" rows="3" placeholder="要发送 / 填入会话的话术内容"></textarea>
        </div>
        <div v-if="mode === 'material'" class="cf-field">
          <label class="cf-label">封面 / 链接（可选）</label>
          <input v-model="createForm.src" class="cf-input" placeholder="演示态可留空，用色块预览" />
        </div>
        <div v-if="createForm.useState === 'var'" class="cf-field">
          <label class="cf-label">需补变量</label>
          <input v-model="createForm.vars" class="cf-input" placeholder="如：客户称呼 / 意向品类" />
        </div>
        <div v-if="mode === 'script'" class="cf-field">
          <label class="cf-label">锁定句（可选）</label>
          <input v-model="createForm.locked" class="cf-input" placeholder="不可改写的统一口径句" />
        </div>
        <div v-if="createError" class="cf-error">{{ createError }}</div>
      </div>
      <template #footer>
        <button type="button" class="fb-cancel" @click="closeCreate">取消</button>
        <button type="button" class="fb-submit" @click="submitCreate">保存</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.material-pane { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.panel-head { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 12px; }
.p-logo { width: 32px; height: 32px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 14px; font-weight: 600; white-space: nowrap; }
.head-right { margin-left: auto; flex: 1 1 120px; min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.ctx-tag { flex: none; font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: $wm-radius-chip; padding: 3px 10px; white-space: nowrap; }
.p-search { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; background: $color-info-bg; border-radius: $wm-radius-control; padding: 7px 10px; color: $color-text-placeholder; }
.p-search svg { width: 14px; height: 14px; flex: none; }
.kw-input { flex: 1; min-width: 0; width: 100%; border: none; background: transparent; outline: none; font-size: 12.5px; font-family: inherit; color: $color-text-primary; }
.kw-input::placeholder { color: $color-text-placeholder; }
.create-btn {
  flex: none; display: inline-flex; align-items: center; gap: 5px;
  border: 1px solid $wm-blue; background: #fff; color: $wm-blue;
  border-radius: $wm-radius-control; padding: 7px 11px; font-size: 12.5px; cursor: pointer; font-family: inherit;
}
.create-btn svg { width: 13px; height: 13px; }
.create-btn:hover { background: $wm-blue-soft; }

.us-tag { font-size: 10.5px; border-radius: 4px; padding: 1px 7px; white-space: nowrap; }
.us-direct { background: $wm-green-soft; color: $wm-green; }
.us-var { background: $wm-orange-soft; color: $wm-orange; }
.us-copy { background: $color-info-bg; color: $color-text-placeholder; }
.sk-k1 { background: $wm-orange-soft; color: $wm-orange; }
.sk-k2 { background: $wm-blue-soft; color: $wm-blue; }
.sk-k3 { background: $wm-purple-soft; color: $wm-purple; }
.mi-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; }
.mi-vars, .mp-vars, .sc-vars, .sc-locked { font-size: 11px; color: $color-text-placeholder; }
.mp-vars { margin-top: 4px; line-height: 1.5; }
.sc-tags { display: flex; align-items: center; gap: 8px; }
.sc-locked { color: $wm-orange; }

/* 自建标记 */
.mine-tag {
  font-size: 10px; color: $wm-purple; background: $wm-purple-soft;
  border-radius: 4px; padding: 1px 6px; margin-left: 5px; vertical-align: 1px;
}
.mine-badge {
  flex: none; font-size: 10px; color: $wm-purple; background: $wm-purple-soft;
  border-radius: $wm-radius-chip; padding: 1px 8px;
}

.mat-layout { display: flex; gap: 16px; flex: 1; min-height: 0; }
.mat-left { width: 260px; flex: none; display: flex; flex-direction: column; gap: 12px; }
.send-cats { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.mat-list { display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }

/* 分组手风琴 */
.m-group { display: flex; flex-direction: column; gap: 8px; }
.group-head {
  display: flex; align-items: center; gap: 8px; width: 100%;
  border: none; background: transparent; padding: 2px 0; cursor: pointer; font-family: inherit;
}
.gh-ico { width: 26px; height: 26px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 12px; flex: none; }
.gh-label { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.gh-count { font-size: 11px; color: $color-text-placeholder; background: $color-info-bg; border-radius: 10px; padding: 0 8px; }
.gh-arrow { width: 15px; height: 15px; margin-left: auto; color: $color-text-placeholder; transition: transform .15s ease; }
.gh-arrow.open { transform: rotate(180deg); }
.group-body { display: flex; flex-direction: column; gap: 10px; }

.mat-item { border: 1px solid $color-border-light; border-radius: $wm-radius-card; background: #fff; padding: 11px 12px; display: flex; gap: 11px; cursor: pointer; }
.mat-item.active { border-color: $wm-blue; background: $wm-blue-soft; }
.m-pending { opacity: .75; }
.mi-ico { width: 38px; height: 38px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.c-poster { background: $wm-blue-soft; color: $wm-blue; }
.c-template { background: $wm-orange-soft; color: $wm-orange; }
.c-checklist { background: $wm-green-soft; color: $wm-green; }
.c-endorsement { background: $wm-purple-soft; color: $wm-purple; }
.c-news { background: $wm-teal-soft; color: $wm-teal; }
.c-video { background: $wm-gray-soft; color: $wm-gray-text; }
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
.mp-card { border: 1px solid $color-border-light; border-radius: $wm-radius-card; overflow: hidden; }
.m-pending-card { opacity: .8; }
.mp-cover { height: 72px; display: flex; align-items: center; justify-content: center; font-weight: 600; }
.mp-cover-video { position: relative; overflow: hidden; padding: 0; }
.mp-cover-video img { width: 100%; height: 100%; object-fit: cover; }
.mp-play { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; background: rgba(20, 40, 70, .28); }
.mp-dur { position: absolute; right: 8px; bottom: 6px; color: #fff; font-size: 11px; background: rgba(0, 0, 0, .55); border-radius: 5px; padding: 1px 7px; }
.mp-body { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.mp-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.mp-desc { font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.mp-meta { display: flex; justify-content: space-between; font-size: 12px; color: $color-text-placeholder; }
.mp-use { color: $color-text-placeholder; }
.send-select { width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 9px 12px; font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; }
.obj-readonly { border: 1px dashed $color-border; background: $wm-bg-soft; border-radius: $wm-radius-control; padding: 9px 12px; font-size: 13px; color: $color-text-regular; }

/* 卡内快捷发送按钮 */
.mp-fb { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 4px; }
.card-send {
  flex: none; border: none; background: $wm-blue; color: #fff; border-radius: $wm-radius-control;
  padding: 6px 13px; font-size: 12.5px; cursor: pointer; font-family: inherit;
}
.card-send:disabled { opacity: .5; cursor: not-allowed; }

/* 底部固定操作条：吸附预览区可视底部，不随内容滚动 */
.send-action-bar {
  position: sticky; bottom: 0; z-index: 10; display: flex; align-items: center; gap: 10px;
  margin-top: 14px; padding: 10px 0 2px; background: #fff; border-top: 1px solid $color-border-light;
}
.bar-main { flex: 1; justify-content: center; }
.bar-hint { font-size: 11.5px; color: $color-text-placeholder; }
.btn-primary { display: inline-flex; align-items: center; gap: 7px; background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 9px 15px; font-size: 13px; cursor: pointer; }
.btn-primary svg { width: 15px; height: 15px; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }

/* 确认弹窗素材摘要 */
.cf-confirm-mat { display: flex; gap: 10px; align-items: center; border: 1px solid $color-border-light; border-radius: $wm-radius-card; padding: 10px; }
.cm-cover { width: 44px; height: 44px; border-radius: $wm-radius-control; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; overflow: hidden; }
.cm-cover img { width: 100%; height: 100%; object-fit: cover; }
.cm-main { flex: 1; min-width: 0; }
.cm-name { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.cm-meta { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.cm-scene { font-size: 11.5px; color: $color-text-placeholder; }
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
.sc-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; width: 100%; border: none; background: transparent; padding: 0; cursor: pointer; font-family: inherit; }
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
  opacity: .72;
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

/* GAP-1 内容反馈 */
.mp-fb { margin-top: 4px; }
.fb-link { border: none; background: none; color: $wm-blue; font-size: 12px; cursor: pointer; padding: 0; font-family: inherit; }
.fb-link:hover { text-decoration: underline; }
.sc-fb {
  flex: none; font-size: 11px; color: $color-text-placeholder; cursor: pointer;
  border: 1px solid $color-border; border-radius: 6px; padding: 1px 7px; opacity: 0; transition: opacity .15s ease;
}
.sc-item:hover .sc-fb { opacity: 1; }
.sc-fb:hover { color: $wm-blue; border-color: $wm-blue; }
.fb-box { display: flex; flex-direction: column; gap: 10px; }
.fb-target { font-size: 13px; color: $color-text-primary; font-weight: 600; }
.fb-label { font-size: 12.5px; color: $color-text-regular; margin-top: 2px; }
.fb-types { display: flex; flex-wrap: wrap; gap: 8px; }
.fb-type-chip {
  border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 6px 12px;
  font-size: 12.5px; color: $color-text-regular; cursor: pointer; font-family: inherit;
}
.fb-type-chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.fb-type-desc { font-size: 11.5px; color: $color-text-placeholder; }
.fb-note {
  width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 9px 12px;
  font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; resize: vertical;
}
.fb-bound { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.5; }
.fb-cancel { border: 1px solid $color-border; background: #fff; border-radius: $wm-radius-control; padding: 8px 15px; font-size: 13px; color: $color-text-regular; cursor: pointer; }
.fb-submit { background: $wm-blue; color: #fff; border: none; border-radius: $wm-radius-control; padding: 8px 16px; font-size: 13px; cursor: pointer; }

/* 新建素材 / 话术表单 */
.cf-box { display: flex; flex-direction: column; gap: 10px; }
.cf-tip {
  font-size: 11.5px; color: $wm-blue; background: $wm-blue-soft;
  border-radius: $wm-radius-control; padding: 8px 10px; line-height: 1.5;
}
.cf-field { display: flex; flex-direction: column; gap: 5px; }
.cf-label { font-size: 12.5px; color: $color-text-regular; }
.cf-input {
  width: 100%; border: 1px solid $color-border; border-radius: $wm-radius-control; padding: 8px 11px;
  font-size: 13px; font-family: inherit; background: #fff; color: $color-text-primary; outline: none; resize: vertical;
}
.cf-input:focus { border-color: $wm-blue; }
.cf-error { font-size: 12px; color: $wm-orange-warn; }
</style>
