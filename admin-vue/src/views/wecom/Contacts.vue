<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import api from '@/api'
import { DEPT_TREE, deptMembers } from '@/api/mock/contacts.js'
import WecomModal from '@/components/wecom/WecomModal.vue'

const store = useWecomStore()
const users = ref([])
const activeDept = ref('internal')
const activeMemberId = ref('')
const expanded = ref({ internal: true, tenant: true })

// GAP-11 员工侧 H5 网页授权识别演示：本地绑定覆盖（种子状态 + 本地授权结果合并），真实回调与账号映射归后端
const localBind = ref({})
// 授权抽屉流程步骤：1 发起授权 → 2 回调识别 UserID → 3 核对挂接
const authOpen = ref(false)
const authStep = ref(1)
const authUserId = ref('')
const authResult = ref('match') // match 自动匹配 / manual 转人工核实
const authMode = ref('bind') // bind 绑定 / rebind 换绑

const members = computed(() => deptMembers(activeDept.value, users.value).map(m => ({ ...m, ...(localBind.value[m.id] || {}) })))

const activeMember = computed(() =>
  members.value.find(m => m.id === activeMemberId.value) || null
)

onMounted(async () => {
  store.init()
  users.value = await api.user.list()
  // 默认选中内部分组首位成员
  const first = deptMembers(activeDept.value, users.value)[0]
  if (first) activeMemberId.value = first.id
})

function toggleGroup(key) {
  expanded.value[key] = !expanded.value[key]
}

function selectDept(key) {
  activeDept.value = key
  const first = deptMembers(key, users.value)[0]
  activeMemberId.value = first ? first.id : ''
}

function selectMember(id) {
  activeMemberId.value = id
}

function memberTag(m) {
  if (m.kind === 'internal') return '平台内部'
  const u = users.value.find(x => x.id === m.id)
  return u ? api.user.tagOf(u) : ''
}

function deptLabel(key) {
  for (const g of DEPT_TREE) {
    if (g.key === key) return g.label
    const c = g.children.find(x => x.key === key)
    if (c) return c.label
  }
  return ''
}

const isInternal = computed(() => activeMember.value?.kind === 'internal')

function onMessage() {
  if (isInternal.value) {
    ElMessage.info('内部成员通讯走员工工作台，不在外部客户会话内（演示态，不产生真实消息）')
  } else {
    ElMessage.info('已定位到对应会话（演示态，不产生真实消息）')
  }
}
function onCall() { ElMessage.info('拨打演示（演示态，不真实呼出）') }

function onRebind() { openAuth('rebind') }
function onUnbind() {
  const m = activeMember.value
  if (!m) return
  localBind.value[m.id] = { bindState: 'pending', userId: '', customerCount: 0 }
  ElMessage.info('解绑后该员工名下客户回待匹配队列，历史画像与沟通记录沿用、不删档（Mock）')
}
function onBind() { openAuth('bind') }

// GAP-11 H5 网页授权识别流程：发起授权 → 回调返回 UserID → 与后台账号核对 → 匹配挂接 / 不一致转人工
function openAuth(mode) {
  if (!activeMember.value) return
  authMode.value = mode
  authStep.value = 1
  authUserId.value = ''
  authResult.value = 'match'
  authOpen.value = true
}
function startAuth() {
  authStep.value = 2
  const m = activeMember.value
  const seq = (m.id.replace(/\D/g, '') || '000').padStart(3, '0')
  authUserId.value = 'UserID: u' + seq + '****'
}
function confirmAuth() {
  const m = activeMember.value
  if (!m) return
  if (authResult.value === 'manual') {
    ElMessage.warning('成员身份与后台账号对不上，已转管理员 / 后台人工核实后再绑定（Mock，不自动挂接）')
    return
  }
  localBind.value[m.id] = { bindState: 'bound', userId: authUserId.value, customerCount: m.customerCount || 0 }
  authOpen.value = false
  ElMessage.success('授权识别完成，已挂接后台员工账号，名下客户与会话归属到该员工（Mock 演示）')
}
</script>

<template>
  <div class="contacts-page">
    <!-- 左：组织架构树 -->
    <aside class="ct-tree">
      <div class="ct-search">
        <div class="box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span>搜索成员</span>
        </div>
      </div>
      <div class="tree-body">
        <div v-for="g in DEPT_TREE" :key="g.key" class="tree-group">
          <div class="tree-root" @click="toggleGroup(g.key)">
            <svg class="arrow" :class="{ open: expanded[g.key] }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6" /></svg>
            <span>{{ g.label }}</span>
          </div>
          <div v-if="expanded[g.key]" class="tree-children">
            <div
              v-for="c in g.children"
              :key="c.key"
              class="tree-child"
              :class="{ active: activeDept === c.key }"
              @click="selectDept(c.key)"
            >
              <span class="dot"></span>{{ c.label }}
            </div>
            <div
              class="tree-child"
              :class="{ active: activeDept === g.key }"
              @click="selectDept(g.key)"
            >
              <span class="dot"></span>全部成员
            </div>
          </div>
        </div>
      </div>
    </aside>

    <!-- 中：成员列表 -->
    <section class="ct-list">
      <div class="list-head">{{ deptLabel(activeDept) }} · {{ members.length }} 人</div>
      <div class="list-body">
        <div
          v-for="m in members"
          :key="m.id"
          class="ct-member"
          :class="{ active: activeMemberId === m.id }"
          @click="selectMember(m.id)"
        >
          <div class="m-avatar" :style="{ background: m.color }">{{ m.avatar }}</div>
          <div class="m-main">
            <div class="m-row"><span class="m-name">{{ m.name }}</span><span class="m-tag">{{ memberTag(m) }}</span></div>
            <div class="m-sub">{{ m.company || m.position }}</div>
          </div>
        </div>
        <div v-if="!members.length" class="empty">该部门暂无成员</div>
      </div>
    </section>

    <!-- 右：成员名片 -->
    <section class="ct-card">
      <template v-if="activeMember">
        <div class="card-avatar" :style="{ background: activeMember.color }">{{ activeMember.avatar }}</div>
        <div class="card-name">{{ activeMember.name }}</div>
        <div class="card-tag">{{ memberTag(activeMember) }}</div>
        <div class="card-rows">
          <div class="card-row"><span class="k">部门</span><span class="v">{{ deptLabel(activeMember.dept) }}</span></div>
          <div class="card-row"><span class="k">职位</span><span class="v">{{ activeMember.position }}</span></div>
          <div class="card-row" v-if="activeMember.company"><span class="k">企业</span><span class="v">{{ activeMember.company }}</span></div>
          <div class="card-row"><span class="k">手机</span><span class="v">{{ activeMember.phone }}</span></div>
        </div>

        <!-- 员工侧：企微成员身份 ↔ 后台员工账号绑定（仅内部成员） -->
        <div v-if="isInternal" class="bind-box">
          <div class="bind-head">
            <span class="bind-title">企微身份绑定</span>
            <span v-if="activeMember.bindState === 'bound'" class="bind-state ok">已绑定员工账号</span>
            <span v-else class="bind-state pending">待绑定</span>
          </div>

          <template v-if="activeMember.bindState === 'bound'">
            <div class="card-row"><span class="k">成员 UserID</span><span class="v mono">{{ activeMember.userId }}</span></div>
            <div class="card-row"><span class="k">归属客户</span><span class="v">名下 {{ activeMember.customerCount }} 位；客户、会话与操作归属到该员工</span></div>
            <div class="bind-actions">
              <button class="btn-ghost sm" type="button" @click="onRebind">更换绑定</button>
              <button class="btn-ghost sm" type="button" @click="onUnbind">解绑</button>
            </div>
            <p class="bind-note">{{ activeMember.inherit }}</p>
          </template>
          <template v-else>
            <p class="bind-note">需先将本人企微成员身份（UserID）绑定到后台员工账号，名下客户与会话方可归属；绑定前不进入外部客户候选池。</p>
            <div class="bind-actions">
              <button class="btn-primary sm" type="button" @click="onBind">去绑定</button>
            </div>
          </template>

          <p class="bind-boundary">员工成员标识为 UserID，与外部联系人 ExternalUserId 不同；员工不进外部客户候选池。</p>
        </div>

        <div class="card-ops">
          <button class="btn-primary" type="button" @click="onMessage">{{ isInternal ? '内部消息' : '发消息' }}</button>
          <button class="btn-ghost" type="button" @click="onCall">拨打电话</button>
        </div>

        <WecomModal :title="authMode === 'rebind' ? '更换绑定 · 企微身份授权' : '企微身份绑定 · H5 网页授权'" :visible="authOpen" @close="authOpen = false">
          <div class="auth-form">
            <div class="auth-steps">
              <div class="auth-step" :class="{ done: authStep > 1, cur: authStep === 1 }">① 后台账号已开通</div>
              <div class="auth-step" :class="{ done: authStep > 2, cur: authStep === 2 }">② H5 授权回调</div>
              <div class="auth-step" :class="{ cur: authStep === 3 }">③ 核对挂接</div>
            </div>

            <template v-if="authStep === 1">
              <p class="auth-note">后台已按岗位开通员工账号并分配角色与可见范围；通过企微可信域名的自建应用 H5 发起网页授权，由成员本人确认授权后回调成员标识。</p>
              <button class="btn-primary" @click="startAuth">发起企微网页授权</button>
            </template>

            <template v-else>
              <div class="auth-row"><span class="k">回调成员标识</span><span class="v mono">{{ authUserId }}</span></div>
              <div class="auth-row"><span class="k">后台账号姓名</span><span class="v">{{ activeMember.name }}</span></div>
              <div class="auth-row"><span class="k">岗位 / 部门</span><span class="v">{{ activeMember.position }} · {{ deptLabel(activeMember.dept) }}</span></div>
              <div class="auth-result">
                <label><input type="radio" v-model="authResult" value="match" /> 身份一致，自动匹配挂接</label>
                <label><input type="radio" v-model="authResult" value="manual" /> 身份不一致，转人工核实</label>
              </div>
              <div v-if="authResult === 'manual'" class="auth-bound">成员身份与后台账号对不上、一人多企微身份或岗位调整时，系统不自动挂接，转管理员 / 后台人工核实后再绑定。</div>
            </template>

            <div class="auth-bound">企微成员回调、账号映射与权限分配归后端账号与组织架构服务；绑定前该员工不进入外部客户候选池，绑定明细仅后台内部可见。</div>
          </div>
          <template #footer>
            <button class="btn-ghost" @click="authOpen = false">取消</button>
            <button v-if="authStep === 1" class="btn-primary" @click="startAuth">下一步</button>
            <button v-else class="btn-primary" :disabled="authResult !== 'match'" @click="confirmAuth">确认挂接</button>
          </template>
        </WecomModal>
      </template>
      <div v-else class="empty">选择成员查看名片</div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.contacts-page { flex: 1; min-width: 0; display: flex; overflow: hidden; background: #fff; }

.ct-tree { width: 210px; flex: none; border-right: 1px solid $color-border-light; display: flex; flex-direction: column; }
.ct-search { padding: 14px 14px 10px; }
.ct-search .box { display: flex; align-items: center; gap: 7px; background: $color-info-bg; border-radius: 9px; padding: 8px 11px; color: $color-text-placeholder; }
.ct-search .box svg { width: 15px; height: 15px; }
.ct-search .box span { font-size: 13px; }
.tree-body { flex: 1; overflow-y: auto; padding: 4px 10px 12px; }
.tree-group { margin-bottom: 2px; }
.tree-root { display: flex; align-items: center; gap: 6px; padding: 9px 10px; font-size: 13px; font-weight: 600; color: $color-text-primary; cursor: pointer; border-radius: 9px; }
.tree-root:hover { background: $wm-bg-hover; }
.tree-root .arrow { width: 14px; height: 14px; transition: transform .15s ease; color: $color-text-placeholder; }
.tree-root .arrow.open { transform: rotate(90deg); }
.tree-children { padding-left: 18px; }
.tree-child { display: flex; align-items: center; gap: 8px; padding: 8px 10px; font-size: 13px; color: $color-text-regular; cursor: pointer; border-radius: 9px; }
.tree-child:hover { background: $wm-bg-hover; }
.tree-child.active { background: $wm-blue-soft; color: $wm-blue; font-weight: 500; }
.tree-child .dot { width: 6px; height: 6px; border-radius: 50%; background: $wm-border-strong; flex: none; }
.tree-child.active .dot { background: $wm-blue; }

.ct-list { width: 270px; flex: none; border-right: 1px solid $color-border-light; display: flex; flex-direction: column; }
.list-head { padding: 16px 18px 10px; font-size: 13px; font-weight: 600; color: $color-text-primary; }
.list-body { flex: 1; overflow-y: auto; padding: 0 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.ct-member { display: flex; gap: 11px; padding: 10px; border-radius: 10px; cursor: pointer; }
.ct-member:hover { background: $wm-bg-hover; }
.ct-member.active { background: $wm-blue-soft; }
.ct-member .m-avatar { width: 42px; height: 42px; border-radius: 10px; flex: none; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 600; font-size: 14px; }
.ct-member .m-main { flex: 1; min-width: 0; }
.ct-member .m-row { display: flex; align-items: center; gap: 6px; }
.m-name { font-size: 14px; font-weight: 500; color: $color-text-primary; }
.m-tag { font-size: 10px; color: $wm-gray-text; background: $wm-bg-soft; border: none; border-radius: $wm-radius-chip; padding: 1px 6px; }
.m-sub { margin-top: 4px; font-size: 12px; color: $color-text-placeholder; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ct-card { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; padding: 36px 24px; background: $wm-bg-subtle; }
.card-avatar { width: 72px; height: 72px; border-radius: 14px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; font-size: 26px; }
.card-name { margin-top: 16px; font-size: 18px; font-weight: 600; color: $color-text-primary; }
.card-tag { margin-top: 6px; font-size: 12px; color: $wm-blue; background: $wm-blue-soft; border-radius: $wm-radius-chip; padding: 2px 10px; }
.card-rows { width: 100%; max-width: 340px; margin-top: 26px; display: flex; flex-direction: column; gap: 12px; }
.card-row { display: flex; justify-content: space-between; font-size: 13px; }
.card-row .k { color: $color-text-placeholder; }
.card-row .v { color: $color-text-regular; }
.card-ops { margin-top: 28px; display: flex; gap: 12px; }
.btn-primary { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 9px 18px; font-size: 13px; cursor: pointer; }
.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; padding: 9px 18px; font-size: 13px; cursor: pointer; }
.btn-primary.sm, .btn-ghost.sm { padding: 6px 12px; font-size: 12px; border-radius: 8px; }

.bind-box { width: 100%; max-width: 340px; margin-top: 22px; background: #fff; border: 1px solid $color-border-light; border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
.bind-head { display: flex; align-items: center; justify-content: space-between; }
.bind-title { font-size: 13px; font-weight: 600; color: $color-text-primary; }
.bind-state { font-size: 11px; border-radius: $wm-radius-chip; padding: 1px 8px; }
.bind-state.ok { color: $wm-green; background: $wm-green-soft; }
.bind-state.pending { color: $wm-orange; background: $wm-orange-soft; }
.bind-actions { display: flex; gap: 10px; }
.bind-note { font-size: 12px; line-height: 1.6; color: $color-text-regular; }
.bind-boundary { font-size: 11px; line-height: 1.6; color: $color-text-placeholder; border-top: 1px dashed $color-border-light; padding-top: 9px; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.empty { padding: 40px 0; text-align: center; font-size: 12px; color: $color-text-placeholder; }

/* GAP-11 H5 授权识别 */
.auth-form { display: flex; flex-direction: column; gap: 14px; }
.auth-steps { display: flex; gap: 8px; }
.auth-step { flex: 1; text-align: center; font-size: 12px; color: $color-text-placeholder; border: 1px solid $color-border-light; border-radius: 9px; padding: 8px 6px; }
.auth-step.cur { border-color: $wm-blue; background: $wm-blue-soft; color: $wm-blue; }
.auth-step.done { color: $wm-green; background: $wm-green-soft; border-color: $wm-green-soft; }
.auth-note { font-size: 13px; color: $color-text-regular; line-height: 1.7; }
.auth-row { display: flex; justify-content: space-between; font-size: 13px; background: #fff; border: 1px solid $color-border-light; border-radius: 9px; padding: 10px 12px; }
.auth-row .k { color: $color-text-placeholder; }
.auth-row .v { color: $color-text-regular; }
.auth-result { display: flex; flex-direction: column; gap: 9px; }
.auth-result label { display: flex; align-items: center; gap: 8px; font-size: 13px; color: $color-text-regular; }
.auth-result input { width: 15px; height: 15px; }
.auth-bound { font-size: 12px; color: $color-text-placeholder; background: $wm-bg-subtle; border-radius: 9px; padding: 9px 12px; line-height: 1.6; }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; }
</style>
