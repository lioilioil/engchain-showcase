<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { listReceptionQueue, listGroups, listMoments, STAGE, BIND, INTENT, SOURCE, MOMENT_CAT, DEMO_ADVISOR } from '@/api/mock/wecom'
import { openLanding } from '@/components/wecom/openLanding.js'
import WecomContactEntry from '@/components/wecom/WecomContactEntry.vue'

const store = useWecomStore()
const route = useRoute()

const tabs = [
  { k: 'customers', label: '客户' },
  { k: 'groups', label: '客户群' },
  { k: 'moments', label: '朋友圈' }
]

// 客户
const queue = ref(listReceptionQueue())
const currentCustId = ref(queue.value[0]?.id || '')
const activeStage = ref('all')
const custNote = ref('')

const custCounts = computed(() => {
  const c = { all: queue.value.length, pending: 0, following: 0, hot: 0, asleep: 0 }
  queue.value.forEach(q => { c[q.stage] = (c[q.stage] || 0) + 1 })
  return c
})
const custFilters = [
  { k: 'all', label: '全部' },
  { k: 'pending', label: '待接待' },
  { k: 'following', label: '跟进中' },
  { k: 'hot', label: '已升级' },
  { k: 'asleep', label: '沉睡' }
]
const filteredCusts = computed(() =>
  activeStage.value === 'all' ? queue.value : queue.value.filter(q => q.stage === activeStage.value)
)
const currentCust = computed(() => queue.value.find(q => q.id === currentCustId.value) || null)

// 联系入口复用企微工作台 lead 数据（含会话 / 个微号）；未匹配时按接待队列对象降级
const contactLead = computed(() => {
  const q = currentCust.value
  if (!q) return null
  return store.leads.find(l => l.name === q.name)
    || { id: q.id, name: q.name, note: q.note, preview: q.preview, mobile: q.mobile }
})

// 客户群
const groups = ref(listGroups())
const currentGroupId = ref(groups.value[0]?.id || '')
const currentGroup = computed(() => groups.value.find(g => g.id === currentGroupId.value) || null)
// 群成员演示：群主 + 部分外部成员
const groupMembers = computed(() => {
  const g = currentGroup.value
  if (!g) return []
  const external = queue.value.slice(0, 5).map(q => ({ name: q.name, tag: '外部成员' }))
  return [{ name: DEMO_ADVISOR, tag: '群主' }, ...external]
})

// 朋友圈
const moments = ref(listMoments())
const commentDraft = ref({})

onMounted(() => {
  store.init()
  if (route.query.tab && ['customers', 'groups', 'moments'].includes(route.query.tab)) {
    store.setCustomersTab(route.query.tab)
  }
})

function switchTab(k) {
  store.setCustomersTab(k)
}

function pickCust(id) {
  currentCustId.value = id
  const c = queue.value.find(x => x.id === id)
  custNote.value = c?.note || ''
}

function takeOver() {
  if (!currentCust.value) return
  currentCust.value.stage = 'following'
  ElMessage.success('已登记并接手跟进（Mock 演示，已留痕）')
}
function upgrade() {
  if (!currentCust.value) return
  currentCust.value.stage = 'hot'
  ElMessage.success('已标记高意向并升级转交专人（Mock 演示）')
}
function wake(c) {
  ElMessage.success(`已向「${c.name}」发起沉睡唤醒触达（Mock）`)
}

function sendMaterial(m) {
  ElMessage.success(`已将「${m.name}」发送到群（Mock 演示，不真实推送）`)
}

function publish() {
  ElMessage.info('发布朋友圈属运营产出流程，演示层不直接发布（Mock）')
}
function like(id) {
  const m = moments.value.find(x => x.id === id)
  if (m) m.likes += 1
}
function submitComment(id) {
  const text = (commentDraft.value[id] || '').trim()
  if (!text) { ElMessage.warning('请先输入评论内容'); return }
  const m = moments.value.find(x => x.id === id)
  if (m) {
    m.comments = (m.comments || 0) + 1
    ;(m.commentList ||= []).push({ author: DEMO_ADVISOR, text })
    commentDraft.value[id] = ''
  }
  ElMessage.success('评论已提交（Mock 演示）')
}

function bcColor(t) {
  const map = { supply: 'var(--wm-blue-soft)', demand: 'var(--wm-blue-soft)', company: 'var(--wm-bg-soft)', talent: 'var(--wm-green-soft)', service: 'var(--wm-orange-soft)' }
  return { background: map[t] || 'var(--wm-purple-soft)', color: 'var(--wm-gray-text)' }
}
</script>

<template>
  <div class="customers-page">
    <div class="cs-tabs">
      <button
        v-for="t in tabs"
        :key="t.k"
        class="cs-tab"
        :class="{ active: store.customersTab === t.k }"
        @click="switchTab(t.k)"
      >{{ t.label }}</button>
    </div>

    <!-- 客户 -->
    <section v-if="store.customersTab === 'customers'" class="cs-body">
      <div class="cs-left">
        <div class="cs-filters">
          <button v-for="f in custFilters" :key="f.k" class="chip" :class="{ active: activeStage === f.k }" @click="activeStage = f.k">
            {{ f.label }}<span class="n">{{ custCounts[f.k] }}</span>
          </button>
        </div>
        <div class="cs-list">
          <div
            v-for="q in filteredCusts"
            :key="q.id"
            class="cs-item"
            :class="{ active: currentCustId === q.id }"
            @click="pickCust(q.id)"
          >
            <div class="ri-top">
              <span class="ri-name">{{ q.name }}</span>
              <span class="ri-tag" :class="'stage-' + q.stage">{{ STAGE[q.stage].label }}</span>
            </div>
            <div class="ri-preview">{{ q.preview }}</div>
            <div class="ri-meta">{{ q.region }} · {{ SOURCE[q.source] }} · {{ q.time }}</div>
          </div>
          <div v-if="!filteredCusts.length" class="panel-empty">当前筛选下暂无客户</div>
        </div>
      </div>

      <div class="cs-right">
        <div v-if="!currentCust" class="panel-empty">从左侧选择一位客户查看详情</div>
        <template v-else>
          <div class="cust-detail">
            <div class="cd-name">{{ currentCust.name }}</div>
            <div class="cd-sub">外部联系人 · 归属：{{ currentCust.owner }} · 绑定：{{ BIND[currentCust.bind].label }}</div>

            <div class="cd-grid">
              <div class="cd-row"><span class="k">地区</span><span class="v">{{ currentCust.region }}</span></div>
              <div class="cd-row"><span class="k">意向品类</span><span class="v">{{ currentCust.intentCat }}</span></div>
              <div class="cd-row"><span class="k">手机（脱敏）</span><span class="v">{{ currentCust.mobile }}</span></div>
              <div class="cd-row"><span class="k">意向档</span><span class="v">{{ INTENT[currentCust.intent].label }}</span></div>
            </div>

            <div class="cd-block">
              <div class="cd-cap">诉求预览</div>
              <div class="cd-note">{{ currentCust.preview }}</div>
            </div>
            <div class="cd-block">
              <div class="cd-cap">跟进备注</div>
              <div class="cd-note">{{ currentCust.note }}</div>
            </div>

            <div class="cd-block" v-if="currentCust.sent && currentCust.sent.length">
              <div class="cd-cap">已发送记录</div>
              <div v-for="(s, i) in currentCust.sent" :key="i" class="sent-item">
                <div class="si-ico">{{ s.t.slice(0, 1) }}</div>
                <div class="si-main">
                  <div class="si-name">{{ s.name }}</div>
                  <div class="si-meta">已发送卡片 / 素材 · {{ s.time }}</div>
                </div>
              </div>
            </div>

            <div class="cd-block">
              <div class="cd-cap">诉求备注（首接登记）</div>
              <textarea v-model="custNote" rows="3" class="cd-input" placeholder="补充本次接待要点，脱敏填写，勿留报价与联系方式"></textarea>
            </div>

            <div class="cd-actions">
              <WecomContactEntry class="cd-contact" :lead="contactLead" size="sm" />
              <button class="btn-ghost" @click="upgrade">升级转交专人</button>
              <button class="btn-ghost" @click="wake(currentCust)">沉睡唤醒</button>
              <button class="btn-primary" @click="takeOver">登记并接手</button>
            </div>
          </div>
        </template>
      </div>
    </section>

    <!-- 客户群 -->
    <section v-else-if="store.customersTab === 'groups'" class="cs-body">
      <div class="cs-left">
        <div v-for="g in groups" :key="g.id" class="cs-item" :class="{ active: currentGroupId === g.id }" @click="currentGroupId = g.id">
          <div class="ri-name">{{ g.name }}</div>
          <div class="ri-meta">{{ g.type }} · {{ g.members }} 人 · 群主：{{ g.owner }}</div>
        </div>
      </div>

      <div class="cs-right">
        <div v-if="!currentGroup" class="panel-empty">从左侧选择一个群查看详情</div>
        <template v-else>
          <div class="group-detail">
            <div class="gd-title">{{ currentGroup.name }}</div>
            <div class="gd-sub">{{ currentGroup.type }} · {{ currentGroup.members }} 人 · 群主：{{ currentGroup.owner }}</div>

            <section class="gd-block">
              <h4>群公告</h4>
              <div class="gd-box">{{ currentGroup.notice }}</div>
            </section>

            <section class="gd-block">
              <h4>入群欢迎语</h4>
              <div class="gd-box">{{ currentGroup.welcome }}</div>
              <div class="gd-tagline">欢迎语为演示内容；真实配置在企业微信管理后台完成。</div>
            </section>

            <section class="gd-block">
              <h4>群成员（{{ groupMembers.length }}）</h4>
              <div class="member-list">
                <div v-for="(m, i) in groupMembers" :key="i" class="member">
                  <div class="mb-avatar">{{ m.name.slice(0, 1) }}</div>
                  <div class="mb-main">
                    <div class="mb-name">{{ m.name }}</div>
                    <span class="mb-tag">{{ m.tag }}</span>
                  </div>
                </div>
              </div>
            </section>

            <section class="gd-block">
              <h4>群内可分发脱敏素材</h4>
              <div class="material-list">
                <div v-for="(m, i) in currentGroup.materials" :key="i" class="material">
                  <div class="m-ico" :class="m.cls">{{ m.kind.slice(0, 1) }}</div>
                  <div class="m-main">
                    <div class="m-name">{{ m.name }}</div>
                    <div class="m-meta">{{ m.kind }}</div>
                  </div>
                  <button class="btn-ghost" @click="sendMaterial(m)">发送到群</button>
                </div>
              </div>
            </section>

            <section class="gd-block">
              <h4>群内卡片播报</h4>
              <div class="broadcast-feed">
                <div v-for="(b, i) in currentGroup.broadcast" :key="i" class="broadcast" @click="openLanding(b)">
                  <div class="bc-ico" :style="bcColor(b.type)">{{ b.big }}</div>
                  <div class="bc-main">
                    <div class="bc-title">{{ b.title }}</div>
                    <div class="bc-summary">{{ b.summary }}</div>
                    <div class="bc-src">来源：{{ b.src }}</div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </template>
      </div>
    </section>

    <!-- 朋友圈 -->
    <section v-else class="moments-body">
      <div class="mt-head">
        <div class="mt-sub">顾问朋友圈动态流；内容脱敏，不含报价、联系方式与资质原文。</div>
        <button class="btn-primary" @click="publish">＋ 发布朋友圈</button>
      </div>
      <div class="mt-feed">
        <div v-for="m in moments" :key="m.id" class="moment">
          <div class="m-avatar">林</div>
          <div class="m-main">
            <div class="m-head">
              <span class="m-author">{{ m.author }}</span>
              <span class="m-cat" :class="MOMENT_CAT[m.cat].cls">{{ MOMENT_CAT[m.cat].label }}</span>
              <span class="m-time">{{ m.time }}</span>
            </div>
            <div class="m-text">{{ m.text }}</div>

            <div v-if="m.imgs" class="m-imgs">
              <div v-for="(img, i) in m.imgs" :key="i" class="m-img">{{ img }}</div>
            </div>

            <div v-if="m.card" class="m-card" @click="openLanding(m.card)">
              <div class="mc-ico" :style="bcColor(m.card.type)">{{ m.card.big }}</div>
              <div class="mc-main">
                <div class="mc-title">{{ m.card.title }}</div>
                <div class="mc-summary">{{ m.card.summary }}</div>
                <div class="mc-src">来源：{{ m.card.src }}</div>
              </div>
            </div>

            <div class="m-ops">
              <button class="op" @click="like(m.id)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7.5-4.7-9.5-9C1.2 8.6 3 5 6.5 5c2 0 3.5 1.2 5.5 3.5C13.9 6.2 15.4 5 17.5 5 21 5 22.8 8.6 21.5 12c-2 4.3-9.5 9-9.5 9z"/></svg>
                点赞 {{ m.likes }}
              </button>
              <span class="op">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l1.7-2.6A8 8 0 1 1 21 12z"/></svg>
                {{ m.comments }} 评论
              </span>
            </div>

            <div v-if="m.comment" class="m-comment" v-html="m.comment"></div>
            <div v-for="(c, i) in (m.commentList || [])" :key="i" class="m-comment">
              <b>{{ c.author }}：</b>{{ c.text }}
            </div>
            <div class="comment-input">
              <input v-model="commentDraft[m.id]" type="text" placeholder="写下评论…" @keydown.enter.exact.prevent="submitComment(m.id)" />
              <button class="cm-btn" @click="submitComment(m.id)">发送</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.customers-page { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; background: #fff; }
.cs-tabs { display: flex; gap: 22px; padding: 0 24px; border-bottom: 1px solid $color-border-light; }
.cs-tab { padding: 15px 2px; font-size: 14px; color: $color-text-regular; cursor: pointer; border: none; background: transparent; position: relative; white-space: nowrap; }
.cs-tab.active { color: $color-text-primary; font-weight: 600; }
.cs-tab.active::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: $color-text-primary; }
.cs-body { flex: 1; min-height: 0; display: flex; gap: 18px; padding: 16px 20px; overflow: hidden; }

.cs-left { width: 300px; flex: none; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.cs-filters { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid $color-border; background: #fff; border-radius: 9px; padding: 7px 12px; font-size: 13px; color: $color-text-regular; cursor: pointer; display: flex; gap: 6px; }
.chip.active { background: $wm-blue-soft; border-color: $wm-blue; color: $wm-blue; }
.chip .n { color: $color-text-placeholder; font-size: 12px; }
.cs-list { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.cs-item { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.cs-item.active { border-color: $wm-blue; background: $wm-blue-soft; }
.ri-top { display: flex; justify-content: space-between; align-items: center; }
.ri-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.ri-tag { font-size: 11px; border-radius: 4px; padding: 2px 7px; }
.ri-tag.stage-hot { background: $wm-green-soft; color: $wm-green; }
.ri-tag.stage-following { background: $wm-blue-soft; color: $wm-blue; }
.ri-tag.stage-pending { background: $wm-orange-soft; color: $wm-orange; }
.ri-tag.stage-asleep { color: $color-text-placeholder; background: $color-info-bg; }
.ri-preview { margin-top: 6px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.ri-meta { margin-top: 6px; font-size: 11.5px; color: $color-text-placeholder; }

.cs-right { flex: 1; min-width: 0; background: $wm-bg-subtle; border: 1px solid $color-border-light; border-radius: $wm-radius-panel; overflow-y: auto; }
.cust-detail { padding: 22px; }
.cd-name { font-size: 18px; font-weight: 700; color: $color-text-primary; }
.cd-sub { margin-top: 5px; font-size: 12.5px; color: $color-text-placeholder; }
.cd-grid { margin-top: 18px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.cd-row { display: flex; justify-content: space-between; font-size: 13px; background: #fff; border-radius: 9px; padding: 10px 12px; }
.cd-row .k { color: $color-text-placeholder; }
.cd-row .v { color: $color-text-regular; }
.cd-block { margin-top: 18px; }
.cd-cap { font-size: 13px; color: $color-text-regular; margin-bottom: 8px; }
.cd-note { font-size: 13px; color: $color-text-regular; line-height: 1.6; }
.sent-item { display: flex; gap: 10px; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 11px; margin-bottom: 8px; }
.si-ico { width: 34px; height: 34px; border-radius: 9px; background: $wm-bg-soft; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.si-name { font-size: 13px; color: $color-text-primary; }
.si-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.cd-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 10px 12px; font-size: 13px; font-family: inherit; resize: vertical; outline: none; }
.cd-input:focus { border-color: $wm-blue; box-shadow: 0 0 0 3px rgba(38,126,240,.12); }
.cd-actions { display: flex; justify-content: flex-end; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
.cd-contact { margin-right: auto; }
.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }
.btn-primary { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }

.group-detail { padding: 22px; }
.gd-title { font-size: 18px; font-weight: 700; color: $color-text-primary; }
.gd-sub { margin-top: 5px; font-size: 12.5px; color: $color-text-placeholder; }
.gd-block { margin-top: 20px; }
.gd-block h4 { margin: 0 0 10px; font-size: 14px; color: $color-text-primary; }
.gd-box { background: $wm-bg-muted; border-radius: 10px; padding: 12px 14px; font-size: 13px; color: $color-text-regular; line-height: 1.7; white-space: pre-line; }
.gd-tagline { font-size: 11.5px; color: $color-text-placeholder; margin-top: 6px; }
.member-list { display: flex; flex-wrap: wrap; gap: 12px; }
.member { display: flex; align-items: center; gap: 9px; background: #fff; border: 1px solid $color-border-light; border-radius: 11px; padding: 9px 12px; }
.mb-avatar { width: 32px; height: 32px; border-radius: 9px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; }
.mb-name { font-size: 13px; color: $color-text-primary; }
.mb-tag { font-size: 10.5px; color: $wm-blue; background: $wm-blue-soft; border-radius: 4px; padding: 1px 7px; margin-left: 6px; }
.material-list { display: flex; flex-direction: column; gap: 10px; }
.material { display: flex; align-items: center; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 12px; }
.m-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.avatar-a { background: $wm-blue-soft; color: $wm-blue; }
.avatar-b { background: $wm-orange-soft; color: $wm-orange; }
.avatar-c { background: $wm-green-soft; color: $wm-green; }
.m-main { flex: 1; min-width: 0; }
.m-name { font-size: 13px; color: $color-text-primary; }
.m-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.broadcast-feed { display: flex; flex-direction: column; gap: 12px; }
.broadcast { display: flex; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.bc-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.bc-main { flex: 1; min-width: 0; }
.bc-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.bc-summary { margin-top: 4px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.bc-src { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }

.moments-body { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; padding: 16px 24px; }
.mt-head { display: flex; justify-content: space-between; align-items: flex-start; }
.mt-sub { margin-top: 6px; font-size: 12.5px; color: $color-text-placeholder; }
.mt-feed { flex: 1; min-height: 0; overflow-y: auto; margin-top: 14px; max-width: 640px; display: flex; flex-direction: column; gap: 22px; }
.moment { display: flex; gap: 12px; }
.m-avatar { width: 42px; height: 42px; border-radius: 11px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.m-main { flex: 1; min-width: 0; }
.m-head { display: flex; align-items: center; gap: 8px; }
.m-author { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.m-cat { font-size: 10.5px; border-radius: 5px; padding: 1px 7px; }
.cat-endorsement { background: $wm-orange-soft; color: $wm-orange; }
.cat-news { background: $wm-blue-soft; color: $wm-blue; }
.cat-supply { background: $wm-green-soft; color: $wm-green; }
.cat-feature { background: $wm-purple-soft; color: $wm-purple; }
.m-time { font-size: 11.5px; color: $color-text-placeholder; margin-left: auto; }
.m-text { margin-top: 8px; font-size: 13.5px; color: $color-text-primary; line-height: 1.7; }
.m-imgs { display: flex; gap: 8px; margin-top: 10px; }
.m-img { width: 120px; height: 90px; border-radius: 10px; background: $color-info-bg; display: flex; align-items: center; justify-content: center; font-size: 11.5px; color: $color-text-placeholder; }
.m-card { display: flex; gap: 12px; margin-top: 10px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; cursor: pointer; }
.mc-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.mc-main { flex: 1; min-width: 0; }
.mc-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.mc-summary { margin-top: 4px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.mc-src { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }
.m-ops { display: flex; gap: 18px; margin-top: 10px; }
.op { font-size: 12.5px; color: $color-text-placeholder; background: none; border: none; cursor: pointer; padding: 0; display: inline-flex; align-items: center; gap: 5px; }
.op svg { width: 15px; height: 15px; }
.m-comment { margin-top: 10px; background: $color-info-bg; border-radius: 9px; padding: 9px 12px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.m-comment b { color: $color-text-primary; }
.comment-input { display: flex; gap: 8px; margin-top: 10px; }
.comment-input input { flex: 1; border: 1px solid $color-border; border-radius: 9px; padding: 8px 12px; font-size: 12.5px; outline: none; }
.cm-btn { border: none; background: $wm-blue; color: #fff; border-radius: 9px; padding: 8px 14px; font-size: 12.5px; cursor: pointer; }

.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }
</style>
