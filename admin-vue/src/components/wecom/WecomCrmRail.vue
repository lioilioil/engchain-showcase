<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import api from '@/api'
import { STAGE, BIND, INTENT, E1_STEPS, SOURCE, SIDE, DEMO_ADVISOR } from '@/api/mock/wecom'
import WecomModal from './WecomModal.vue'

const store = useWecomStore()
const crmTab = ref('follow')

const lead = computed(() => store.currentLead)
const extra = computed(() => store.currentExtra)

// 新增跟进模态
const followOpen = ref(false)
const followWay = ref('电话')
const followPoint = ref('')
const FOLLOW_WAYS = ['电话', '会话', '微信咨询', '线下拜访', '企微联系']

// 编辑资料模态
const editOpen = ref(false)
const editRegion = ref('')
const editCat = ref('')
const editNote = ref('')

// 后台 App 账号候选（排除游客、平台内部员工）
const allUsers = ref([])
const bindOpen = ref(false)
const bindKeyword = ref('')
const bindPicked = ref('')

async function loadUsers() {
  const list = await api.user.list()
  allUsers.value = list.filter(u => !u.isPlatformStaff && u.status !== 'guest')
}
onMounted(() => {
  loadUsers()
  // 来自客资台账“编辑资料”的一次性请求：挂载后直接打开编辑弹窗
  const pendingId = store.pendingEditLeadId
  if (pendingId && (!lead.value || lead.value.id === pendingId)) {
    openEdit()
  }
  if (pendingId) store.clearEditLead()
})

function maskMobile(m) {
  if (!m) return '—'
  return m.length >= 7 ? m.slice(0, 3) + '****' + m.slice(-4) : m
}

// 当前已绑定的后台账号
const boundUser = computed(() => {
  const uid = lead.value?.boundUid
  if (!uid) return null
  return allUsers.value.find(u => u.id === uid) || null
})

const bindCandidates = computed(() => {
  const kw = bindKeyword.value.trim().toLowerCase()
  if (!kw) return allUsers.value
  return allUsers.value.filter(u =>
    u.name.toLowerCase().includes(kw) ||
    (u.company || '').toLowerCase().includes(kw) ||
    (u.account || '').toLowerCase().includes(kw) ||
    u.mobile.includes(kw)
  )
})

function openBind() {
  bindKeyword.value = ''
  bindPicked.value = lead.value?.boundUid || ''
  bindOpen.value = true
}

function submitBind() {
  if (!lead.value) return
  if (!bindPicked.value) { ElMessage.warning('请选择要关联的后台账号'); return }
  const u = allUsers.value.find(x => x.id === bindPicked.value)
  if (!u) return
  const prev = lead.value.boundUid
  store.bindLead(lead.value.id, bindPicked.value)
  const verb = prev ? '更换绑定' : '手动绑定'
  extra.value.arch.unshift({ name: verb + '后台账号', meta: `${u.name}（${u.account || u.id}）· ${api.user.tagOf(u)}` })
  extra.value.follow.unshift({ way: '账号核实', point: `已将企微客户与后台账号「${u.name}」关联，跨端身份打通（演示态）。`, time: '今天 ' + nowHM() })
  bindOpen.value = false
  ElMessage.success(prev ? '绑定账号已更换（Mock 演示）' : '已关联后台账号并打通身份（Mock 演示）')
}

function confirmUnbind() {
  if (!lead.value) return
  const u = boundUser.value
  store.unbindLead(lead.value.id)
  extra.value.arch.unshift({ name: '解除账号绑定', meta: u ? `原关联：${u.name}（${u.id}）` : '已解除后台账号关联' })
  ElMessage.info('已解绑，客户回到待匹配（Mock 演示）')
}

// 企微联系：定位到该客户单聊会话 + 打开私信预览浮层（演示态，不真实唤起企微客户端）
const contactOpen = ref(false)
function openContact() {
  if (!lead.value) return
  const conv = store.convOfLead(lead.value.id)
  if (conv) store.selectConv(conv.id)
  contactOpen.value = true
  ElMessage.success('已发起企业微信私信会话（演示态，真实唤起由企微客户端 / 后端完成）')
}

function nowHM() {
  const d = new Date()
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)
}

function openFollow() {
  followWay.value = '电话'
  followPoint.value = ''
  followOpen.value = true
}

function submitFollow() {
  if (!followPoint.value.trim()) { ElMessage.warning('请填写跟进内容'); return }
  extra.value.follow.unshift({ way: followWay.value, point: followPoint.value.trim(), time: '今天 ' + nowHM() })
  extra.value.arch.unshift({ name: '新增跟进', meta: followPoint.value.trim() })
  followOpen.value = false
  ElMessage.success('跟进已记录并留痕（Mock 演示）')
}

function openEdit() {
  editRegion.value = lead.value?.region || ''
  editCat.value = lead.value?.cat || ''
  editNote.value = lead.value?.note || ''
  editOpen.value = true
}

function submitEdit() {
  if (!lead.value) return
  lead.value.region = editRegion.value
  lead.value.cat = editCat.value
  lead.value.note = editNote.value
  extra.value.arch.unshift({ name: '编辑客户资料', meta: `地区：${editRegion.value} · 品类：${editCat.value}` })
  editOpen.value = false
  ElMessage.success('客户资料已更新并留痕（Mock 演示）')
}

const stage = computed(() => (lead.value && STAGE[lead.value.stage]) || { label: '', k: 'plain' })
const bind = computed(() => (lead.value && BIND[lead.value.bind]) || { label: '' })
const intent = computed(() => (lead.value && INTENT[lead.value.intent]) || { label: '' })
const side = computed(() => (lead.value && SIDE[lead.value.side]) || { label: '' })

const rows = computed(() => {
  const l = lead.value
  if (!l) return []
  const dash = v => (v && String(v).trim()) || '—'
  return [
    ['客户类型', side.value.label || '—'],
    ['手机', l.mobile],
    ['地区', l.region],
    ['意向品类', l.cat],
    ['工况', dash(l.workCondition)],
    ['量级', dash(l.scale)],
    ['交期', dash(l.deadline)],
    ['来源触点', SOURCE[l.source]],
    ['绑定状态', bind.value.label]
  ]
})

// 群聊没有单一外部客户：右侧展示群信息态，不沿用 currentLead 的 CRM 数据
const isGroup = computed(() => store.currentConv?.kind === 'group')
const groupConv = computed(() => store.currentConv)

const metrics = computed(() => {
  const l = lead.value
  if (!l) return []
  const view = Number.isFinite(l.views) ? l.views : 10 + l.share * 2 + l.fav
  const click = Number.isFinite(l.clicks) ? l.clicks : 3 + l.share
  return [
    { v: view, k: '浏览' },
    { v: click, k: '点击' },
    { v: l.fav, k: '收藏' },
    { v: l.share, k: '分享' }
  ]
})

function toggleTodo(i) {
  const todo = extra.value.todos[i]
  if (todo) todo.done = !todo.done
}
</script>

<template>
  <div class="crm-detail">
    <div class="crm-scroll">
      <div v-if="isGroup" class="crm-group">
        <div class="crm-profile">
          <div class="cp-top">
            <div class="cp-avatar is-group">{{ groupConv?.avatar || '群' }}</div>
            <div class="cp-main">
              <div class="cp-name">{{ groupConv?.name }} <span class="lc-tag plain">外部群</span></div>
              <div class="cp-sub">群主：{{ groupConv?.owner || '—' }}</div>
              <div class="cp-sub">{{ groupConv?.members || '—' }} 位成员</div>
            </div>
          </div>
        </div>
        <div class="crm-rows">
          <div class="crm-row"><span class="k">群类型</span><span class="v">外部客户服务群</span></div>
          <div class="crm-row"><span class="k">群主 / 顾问</span><span class="v">{{ groupConv?.owner || '—' }}</span></div>
          <div class="crm-row"><span class="k">群成员</span><span class="v">{{ groupConv?.members || '—' }} 人</span></div>
          <div class="crm-row"><span class="k">消息免打扰</span><span class="v">{{ groupConv?.muted ? '已开启' : '未开启' }}</span></div>
        </div>
        <div class="board-note">群成员、群公告与群管理以企业微信官方群能力为准；本演示不产生真实群操作，群内仅流转已审核的脱敏供需内容。</div>
      </div>

      <template v-else>
      <div class="crm-profile">
        <div class="cp-top">
          <div class="cp-avatar">{{ lead?.name?.slice(0, 1) }}</div>
          <div class="cp-main">
            <div class="cp-name">{{ lead?.name }} <span class="lc-tag" :class="stage.k">{{ stage.label }}</span></div>
            <div class="cp-sub">对接顾问：{{ DEMO_ADVISOR }}（演示，真实归属由后端回传）</div>
            <div class="cp-sub">已添加 {{ lead?.addedAt || '10:24' }}</div>
          </div>
        </div>

        <div class="crm-rows">
          <div v-for="r in rows" :key="r[0]" class="crm-row">
            <span class="k">{{ r[0] }}</span><span class="v">{{ r[1] }}</span>
          </div>
        </div>

        <div class="bind-card">
          <div class="bind-head">
            <span class="bind-title">账号绑定</span>
            <span class="lc-tag" :class="bind.k">{{ bind.label }}</span>
          </div>
          <div v-if="boundUser" class="bind-user">
            <div class="bu-avatar">{{ boundUser.name.slice(0, 1) }}</div>
            <div class="bu-main">
              <div class="bu-name">{{ boundUser.name }}</div>
              <div class="bu-sub">{{ api.user.tagOf(boundUser) }} · {{ maskMobile(boundUser.mobile) }}</div>
              <div class="bu-sub bu-co">{{ boundUser.company || boundUser.account }}</div>
            </div>
          </div>
          <div v-else class="bind-empty">企微外部联系人与后台账号分属两套 ID 体系，核实后手动关联。</div>
          <div class="bind-ops">
            <button v-if="!boundUser" class="btn-ghost" type="button" @click="openBind">＋ 关联后台账号</button>
            <template v-else>
              <button class="btn-ghost" type="button" @click="openBind">更换</button>
              <button class="btn-ghost danger" type="button" @click="confirmUnbind">解绑</button>
            </template>
          </div>
        </div>

        <div class="crm-tags">
          <span class="crm-tag k-engine">{{ intent.label }}</span>
          <span class="crm-tag k-plain">{{ (lead?.cat || '').split('/')[0].trim() }}</span>
          <span class="crm-tag k-plain">{{ SOURCE[lead?.source] }}来源</span>
        </div>

        <div class="crm-metrics">
          <div v-for="m in metrics" :key="m.k" class="crm-metric">
            <div class="mv">{{ m.v }}</div><div class="ml">{{ m.k }}</div>
          </div>
        </div>
        <div class="board-note">演示数据 · 指标口径以正式埋点回写为准。</div>
        <div class="contact-row">
          <button class="btn-contact" type="button" @click="openContact">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.38c-1.5 0-3-.4-4.2-1.1L3 19l1.3-4.3A8.38 8.38 0 0 1 3 11.5 8.38 8.38 0 0 1 11.5 3 8.38 8.38 0 0 1 21 11.5z" /></svg>
            企微联系
          </button>
        </div>
        <div class="edit-row"><button class="btn-ghost" type="button" @click="openEdit">编辑客户资料</button></div>
      </div>

      <div class="crm-tabs">
        <button class="crm-tab" :class="{ active: crmTab === 'follow' }" @click="crmTab = 'follow'">跟进记录</button>
        <button class="crm-tab" :class="{ active: crmTab === 'archive' }" @click="crmTab = 'archive'">信息存档</button>
      </div>

      <div class="crm-body">
        <div v-if="crmTab === 'follow'">
          <div class="stage-cap">需求阶段（E1）</div>
          <div class="stage-steps">
            <div v-for="(name, i) in E1_STEPS" :key="name" class="step" :class="i < (lead?.e1 || 0) ? 'done' : i === lead?.e1 ? 'cur' : ''">
              <span class="dot"></span><span class="sl">{{ name }}</span>
            </div>
          </div>
          <div class="follow-tools">
            <button class="btn-ghost" type="button" @click="openFollow">＋ 新增跟进</button>
          </div>
          <div class="todo-list">
            <div v-for="(t, i) in extra.todos" :key="i" class="todo" :class="{ done: t.done }" @click="toggleTodo(i)">
              <span class="td-check"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 13l4 4L19 7" /></svg></span>
              <div class="td-main"><div class="td-t">{{ t.t }}</div><div class="td-s">{{ t.s }}</div></div>
            </div>
          </div>
          <div class="tl">
            <div v-for="(f, i) in extra.follow" :key="i" class="tl-item">
              <span class="tl-dot"></span>
              <div class="tl-main">
                <div class="tl-line"><span class="tl-who">{{ DEMO_ADVISOR }}</span><span class="tl-time">{{ f.time }}</span></div>
                <div class="tl-content"><span class="tl-way">{{ f.way }}</span>{{ f.point }}</div>
              </div>
            </div>
          </div>
        </div>

        <div v-else>
          <div class="arch-list">
            <div v-for="(a, i) in extra.arch" :key="i" class="arch-item">
              <div class="ai-ico">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 10h18" /></svg>
              </div>
              <div class="ai-main"><div class="ai-name">{{ a.name }}</div><div class="ai-meta">{{ a.meta }}</div></div>
              <span v-if="a.tag" class="ai-tag">{{ a.tag }}</span>
            </div>
          </div>
          <div class="board-note" style="margin-top: 2px">报价、联系方式、资质解锁等受控详情，始终在 App 受控页面查看。</div>
        </div>
      </div>
      </template>
    </div>

    <WecomModal title="新增跟进" :visible="followOpen" @close="followOpen = false">
      <div class="fm-field">
        <label>跟进方式</label>
        <select v-model="followWay" class="fm-input">
          <option v-for="w in FOLLOW_WAYS" :key="w" :value="w">{{ w }}</option>
        </select>
      </div>
      <div class="fm-field">
        <label>跟进内容</label>
        <textarea v-model="followPoint" rows="3" class="fm-input" placeholder="记录本次沟通要点（脱敏，勿填报价 / 联系方式）"></textarea>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="followOpen = false">取消</button>
        <button class="btn-primary" @click="submitFollow">保存跟进</button>
      </template>
    </WecomModal>

    <WecomModal title="编辑客户资料" :visible="editOpen" @close="editOpen = false">
      <div class="fm-field">
        <label>地区</label>
        <input v-model="editRegion" class="fm-input" placeholder="客户所在地区" />
      </div>
      <div class="fm-field">
        <label>意向品类</label>
        <input v-model="editCat" class="fm-input" placeholder="如：建材 / 混凝土 / 工程服务" />
      </div>
      <div class="fm-field">
        <label>备注</label>
        <textarea v-model="editNote" rows="3" class="fm-input" placeholder="补充客户情况说明"></textarea>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="editOpen = false">取消</button>
        <button class="btn-primary" @click="submitEdit">保存资料</button>
      </template>
    </WecomModal>

    <WecomModal title="关联后台账号" :visible="bindOpen" @close="bindOpen = false">
      <div class="fm-field">
        <input v-model="bindKeyword" class="fm-input" placeholder="搜索姓名 / 企业 / 账号 / 手机号" />
      </div>
      <div class="bind-list">
        <div v-for="u in bindCandidates" :key="u.id" class="bind-option" :class="{ active: bindPicked === u.id }" @click="bindPicked = u.id">
          <span class="bu-avatar sm">{{ u.name.slice(0, 1) }}</span>
          <span class="bo-main">
            <span class="bo-name">{{ u.name }}<span class="bo-tag">{{ api.user.tagOf(u) }}</span></span>
            <span class="bo-sub">{{ u.company || u.account || '—' }}</span>
          </span>
          <span class="bo-mobile">{{ maskMobile(u.mobile) }}</span>
        </div>
        <div v-if="!bindCandidates.length" class="bind-empty">未匹配到后台账号</div>
      </div>
      <template #footer>
        <button class="btn-ghost" @click="bindOpen = false">取消</button>
        <button class="btn-primary" @click="submitBind">确认关联</button>
      </template>
    </WecomModal>

    <div v-if="contactOpen" class="wx-pop-mask" @click.self="contactOpen = false">
      <div class="wx-pop">
        <div class="wx-pop-head">
          <div class="wx-pop-avatar">{{ lead?.name?.slice(0, 1) }}</div>
          <div class="wx-pop-main">
            <div class="wx-pop-name">{{ lead?.name }}</div>
            <div class="wx-pop-sub">外部联系人 · 企微私信（演示预览）</div>
          </div>
          <button class="wx-pop-x" title="关闭" @click="contactOpen = false">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="wx-pop-msgs">
          <div class="wx-msg wx-wx">{{ lead?.note || lead?.cat || '需求待跟进。' }}</div>
          <div class="wx-msg wx-me">您好，我是工程链顾问，已为您登记需求；完整资质与报价请在 App 受控页面查看。</div>
        </div>
        <div class="wx-pop-note">演示态预览：真实环境点击后，将在已登录的企业微信客户端打开与该客户的私信窗口。</div>
        <div class="wx-pop-foot">
          <input class="fm-input" placeholder="演示输入，真实发送在企微客户端" disabled />
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.crm-detail { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #fff; }

.crm-scroll { flex: 1; overflow-y: auto; padding: 18px 16px; }
.cp-top { display: flex; gap: 10px; }
.cp-avatar { width: 42px; height: 42px; border-radius: 10px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.cp-avatar.is-group { background: $wm-blue; font-size: 15px; }
.cp-main { flex: 1; min-width: 0; }
.cp-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.cp-sub { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }

.crm-rows { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.crm-row { display: flex; justify-content: space-between; font-size: 13px; }
.crm-row .k { color: $color-text-placeholder; }
.crm-row .v { color: $color-text-regular; }

.crm-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.crm-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; }
.k-engine { background: $wm-orange-soft; color: $wm-orange; }
.k-plain { color: $color-text-placeholder; background: $color-info-bg; }

.crm-metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
.crm-metric { background: #fff; border-radius: 10px; padding: 10px 4px; text-align: center; }
.mv { font-size: 16px; font-weight: 700; color: $color-text-primary; }
.ml { font-size: 11px; color: $color-text-placeholder; margin-top: 2px; }
.board-note { margin-top: 10px; font-size: 11px; color: $color-text-placeholder; line-height: 1.5; }

.crm-tabs { display: flex; gap: 16px; padding: 0 18px; border-bottom: 1px solid $color-border-light; }
.crm-tab { padding: 13px 2px; font-size: 13px; color: $color-text-regular; cursor: pointer; border: none; background: transparent; position: relative; }
.crm-tab.active { color: $color-text-primary; font-weight: 600; }
.crm-tab.active::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: $color-text-primary; }
.crm-body { flex: 1; overflow-y: auto; padding: 16px 18px; }

.stage-cap { font-size: 13px; color: $color-text-regular; margin-bottom: 10px; }
.stage-steps { display: flex; flex-direction: column; gap: 10px; }
.step { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: $color-text-placeholder; }
.step .dot { width: 10px; height: 10px; border-radius: 50%; border: 2px solid $color-border; flex: none; }
.step.done .dot { background: $wm-green; border-color: $wm-green; }
.step.cur .dot { border-color: $wm-blue; background: $wm-blue-soft; }
.step.done { color: $color-text-regular; }

.follow-tools { margin: 14px 0; }
.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; padding: 7px 11px; font-size: 12.5px; cursor: pointer; }

.todo-list, .tl { display: flex; flex-direction: column; gap: 12px; }
.todo { display: flex; gap: 10px; cursor: pointer; }
.todo.done .td-t { text-decoration: line-through; color: $color-text-placeholder; }
.td-check { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid $color-border; display: flex; align-items: center; justify-content: center; flex: none; margin-top: 2px; color: $wm-green; }
.todo.done .td-check { background: $wm-green-soft; border-color: $wm-green; }
.td-t { font-size: 13px; color: $color-text-primary; }
.td-s { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; line-height: 1.5; }

.tl-item { display: flex; gap: 10px; }
.tl-dot { width: 8px; height: 8px; border-radius: 50%; background: $wm-blue; margin-top: 6px; flex: none; }
.tl-main { flex: 1; min-width: 0; }
.tl-line { display: flex; justify-content: space-between; }
.tl-who { font-size: 12.5px; font-weight: 500; color: $color-text-primary; }
.tl-time { font-size: 11px; color: $color-text-placeholder; }
.tl-content { font-size: 12.5px; color: $color-text-regular; margin-top: 3px; line-height: 1.5; }
.tl-way { display: inline-block; font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 6px; margin-right: 6px; }

.arch-list { display: flex; flex-direction: column; gap: 12px; }
.arch-item { display: flex; gap: 10px; background: #fff; border-radius: 11px; padding: 12px; }
.ai-ico { width: 34px; height: 34px; border-radius: 9px; background: $wm-bg-soft; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; flex: none; }
.ai-main { flex: 1; min-width: 0; }
.ai-name { font-size: 13px; color: $color-text-primary; }
.ai-meta { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }
.ai-tag { font-size: 10.5px; color: $color-text-placeholder; background: $color-info-bg; border-radius: 4px; padding: 1px 7px; align-self: flex-start; }

.edit-row { margin-top: 12px; }
.fm-field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
.fm-field label { font-size: 13px; color: $color-text-regular; }
.fm-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; font-family: inherit; color: $color-text-primary; background: #fff; outline: none; }
.fm-input:focus { border-color: $wm-blue; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.btn-primary { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary:hover { background: $wm-blue-hover; }

.bind-card { margin-top: 12px; background: #fff; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.bind-head { display: flex; align-items: center; justify-content: space-between; }
.bind-title { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.bind-user { display: flex; gap: 10px; }
.bu-avatar { width: 34px; height: 34px; border-radius: 9px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.bu-avatar.sm { width: 30px; height: 30px; border-radius: 8px; }
.bu-main { flex: 1; min-width: 0; }
.bu-name { font-size: 13px; color: $color-text-primary; font-weight: 500; }
.bu-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 2px; }
.bu-sub.bu-co { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bind-empty { font-size: 12px; color: $color-text-placeholder; line-height: 1.5; }
.bind-ops { display: flex; gap: 8px; }
.btn-ghost.danger { border-color: $wm-danger-text; color: $wm-danger-text; background: #fff; }
.bind-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
.bind-option { display: flex; align-items: center; gap: 10px; border: 1px solid $color-border-light; border-radius: 10px; padding: 10px; cursor: pointer; }
.bind-option.active { border-color: $wm-blue; background: $wm-blue-soft; }
.bo-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.bo-name { font-size: 13px; color: $color-text-primary; font-weight: 500; display: flex; align-items: center; gap: 6px; }
.bo-tag { font-size: 10.5px; color: $color-text-placeholder; background: $color-info-bg; border-radius: 4px; padding: 1px 6px; }
.bo-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bo-mobile { font-size: 12px; color: $color-text-regular; flex: none; }

.contact-row { margin-top: 12px; }
.btn-contact { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: $wm-blue; color: #fff; border: none; border-radius: 10px; padding: 10px; font-size: 13.5px; cursor: pointer; }
.btn-contact svg { width: 17px; height: 17px; }
.btn-contact:hover { background: $wm-blue-hover; }

.wx-pop-mask { position: fixed; inset: 0; background: rgba(17,24,39,.42); display: flex; align-items: center; justify-content: center; z-index: 2100; }
.wx-pop { width: 380px; max-width: calc(100vw - 40px); height: 520px; max-height: calc(100vh - 60px); background: $wm-bg-hover; border-radius: $wm-radius-panel; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(17,24,39,.25); }
.wx-pop-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; background: #fff; border-bottom: 1px solid $color-border-light; }
.wx-pop-avatar { width: 36px; height: 36px; border-radius: 10px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.wx-pop-main { flex: 1; min-width: 0; }
.wx-pop-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.wx-pop-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 2px; }
.wx-pop-x { border: none; background: $color-info-bg; width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: $color-text-placeholder; cursor: pointer; }
.wx-pop-msgs { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.wx-msg { max-width: 76%; padding: 10px 12px; border-radius: 12px; font-size: 13px; line-height: 1.5; }
.wx-wx { align-self: flex-start; background: #fff; color: $color-text-regular; border-top-left-radius: 4px; }
.wx-me { align-self: flex-end; background: $wm-blue; color: #fff; border-top-right-radius: 4px; }
.wx-pop-note { margin: 0 16px; font-size: 11px; color: $color-text-placeholder; line-height: 1.5; }
.wx-pop-foot { padding: 12px 16px; }
.wx-pop-foot .fm-input { background: #fff; }
</style>
