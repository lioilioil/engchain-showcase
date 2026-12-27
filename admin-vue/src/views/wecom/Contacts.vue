<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import api from '@/api'
import { DEPT_TREE, deptMembers } from '@/api/mock/contacts.js'

const store = useWecomStore()
const users = ref([])
const activeDept = ref('internal')
const activeMemberId = ref('')
const expanded = ref({ internal: true, tenant: true })

onMounted(async () => {
  store.init()
  users.value = await api.user.list()
  // 默认选中内部分组首位成员
  const first = deptMembers(activeDept.value, users.value)[0]
  if (first) activeMemberId.value = first.id
})

const members = computed(() => deptMembers(activeDept.value, users.value))

const activeMember = computed(() =>
  members.value.find(m => m.id === activeMemberId.value) || null
)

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

function onMessage() { ElMessage.info('已定位到对应会话（演示态，不产生真实消息）') }
function onCall() { ElMessage.info('拨打演示（演示态，不真实呼出）') }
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
        <div class="card-ops">
          <button class="btn-primary" type="button" @click="onMessage">发消息</button>
          <button class="btn-ghost" type="button" @click="onCall">拨打电话</button>
        </div>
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
.empty { padding: 40px 0; text-align: center; font-size: 12px; color: $color-text-placeholder; }
</style>
