<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { APP_LIST } from '@/api/mock/wecom'
import LeadsPane from '@/components/wecom/panel/LeadsPane.vue'
import MaterialPane from '@/components/wecom/panel/MaterialPane.vue'
import BoardPane from '@/components/wecom/panel/BoardPane.vue'
import ChannelPane from '@/components/wecom/panel/ChannelPane.vue'
import SendCardPane from '@/components/wecom/panel/SendCardPane.vue'
import PublishPane from '@/components/wecom/panel/PublishPane.vue'
import AcqPane from '@/components/wecom/panel/AcqPane.vue'
import CardPane from '@/components/wecom/panel/CardPane.vue'

const store = useWecomStore()
const router = useRouter()
const keyword = ref('')

const PANE_MAP = {
  leads: LeadsPane,
  material: MaterialPane,
  board: BoardPane,
  channel: ChannelPane,
  send: SendCardPane,
  publish: PublishPane,
  acq: AcqPane,
  card: CardPane
}

onMounted(() => store.init())

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return APP_LIST
  return APP_LIST.filter(a => [a.name, a.desc, a.group].some(t => (t || '').toLowerCase().includes(kw)))
})

const groups = computed(() => {
  const order = ['客户联系', '渠道与素材', '内部管理']
  const map = {}
  filtered.value.forEach(a => (map[a.group] ||= []).push(a))
  return order.filter(g => map[g]?.length).map(g => ({ label: g, items: map[g] }))
})

const favoriteApps = computed(() =>
  store.favoriteApps.map(k => APP_LIST.find(a => a.key === k)).filter(Boolean)
)

const currentApp = computed(() => APP_LIST.find(a => a.key === store.currentApp) || null)
const CurrentPane = computed(() => currentApp.value?.pane ? PANE_MAP[currentApp.value.pane] : null)

function openApp(app) {
  // 客户联系为独立客户 / 群 / 朋友圈视图，跳转到对应路由，不在工作台内嵌打开
  if (app.key === 'crm') { router.push('/wecom/customers'); return }
  store.setCurrentApp(app.key)
}

function backGrid() {
  store.setCurrentApp('')
}

function toggleFav() {
  if (!currentApp.value) return
  store.toggleFavorite(currentApp.value.key)
}

function onFavCell(app) {
  store.toggleFavorite(app.key)
}
</script>

<template>
  <div class="wb-page">
    <!-- 应用主页 -->
    <template v-if="currentApp">
      <div class="app-head">
        <button class="back" type="button" title="返回宫格" @click="backGrid">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <div class="app-logo" :style="{ background: currentApp.color }">{{ currentApp.icon }}</div>
        <div class="app-title">
          <div class="t-name">{{ currentApp.name }}</div>
          <div class="t-desc">{{ currentApp.desc }}</div>
        </div>
        <button class="btn-fav" :class="{ on: store.favoriteApps.includes(currentApp.key) }" type="button" @click="toggleFav">
          {{ store.favoriteApps.includes(currentApp.key) ? '移出常用' : '添加常用' }}
        </button>
      </div>

      <div class="app-body">
        <component :is="CurrentPane" v-if="CurrentPane" context="workbench" />
        <div v-else class="placeholder-app">
          <div class="pa-logo" :style="{ background: currentApp.color }">{{ currentApp.icon }}</div>
          <div class="pa-name">{{ currentApp.name }}</div>
          <div class="pa-desc">演示占位，真实能力以后台配置为准。</div>
        </div>
      </div>
    </template>

    <!-- 宫格主页 -->
    <template v-else>
      <div class="grid-search">
        <div class="box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input v-model="keyword" type="text" placeholder="搜索应用" />
        </div>
      </div>

      <div class="grid-body">
        <div v-if="favoriteApps.length" class="fav-group">
          <div class="group-label">常用</div>
          <div class="fav-grid">
            <div v-for="a in favoriteApps" :key="a.key" class="app-cell" @click="openApp(a)">
              <div class="cell-logo" :style="{ background: a.color }">{{ a.icon }}</div>
              <div class="cell-name">{{ a.name }}</div>
              <button class="cell-fav" type="button" title="移出常用" @click.stop="onFavCell(a)">★</button>
            </div>
          </div>
        </div>

        <div v-for="g in groups" :key="g.label" class="app-group">
          <div class="group-label">{{ g.label }}</div>
          <div class="app-grid">
            <div v-for="a in g.items" :key="a.key" class="app-cell" @click="openApp(a)">
              <div class="cell-logo" :style="{ background: a.color }">{{ a.icon }}</div>
              <div class="cell-name">{{ a.name }}<span v-if="a.placeholder" class="cell-ph">占位</span></div>
              <div class="cell-desc">{{ a.desc }}</div>
              <button
                class="cell-fav"
                :class="{ on: store.favoriteApps.includes(a.key) }"
                type="button"
                :title="store.favoriteApps.includes(a.key) ? '移出常用' : '添加常用'"
                @click.stop="onFavCell(a)"
              >★</button>
            </div>
          </div>
        </div>

        <div v-if="!groups.length" class="empty">未找到相关应用</div>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.wb-page { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; background: #fff; }

/* 宫格 */
.grid-search { padding: 16px 24px 10px; }
.grid-search .box { max-width: 320px; display: flex; align-items: center; gap: 8px; background: $color-info-bg; border-radius: 9px; padding: 8px 12px; }
.grid-search .box svg { width: 15px; height: 15px; color: $color-text-placeholder; flex: none; }
.grid-search .box input { flex: 1; border: none; background: transparent; outline: none; font-size: 13px; font-family: inherit; color: $color-text-primary; }
.grid-body { flex: 1; overflow-y: auto; padding: 6px 24px 24px; }
.fav-group, .app-group { margin-top: 14px; }
.group-label { font-size: 12px; color: $color-text-placeholder; padding: 4px 2px 10px; }
.fav-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 12px; }
.app-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.app-cell { position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 12px; border-radius: 14px; background: $wm-bg-subtle; cursor: pointer; transition: background .15s ease; }
.app-cell:hover { background: $wm-bg-hover; }
.cell-logo { width: 46px; height: 46px; border-radius: 13px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 600; font-size: 18px; }
.cell-name { font-size: 13.5px; font-weight: 500; color: $color-text-primary; display: flex; align-items: center; gap: 5px; }
.cell-ph { font-size: 10px; font-weight: 400; color: $color-text-placeholder; border: 1px solid $color-border; border-radius: 4px; padding: 0 5px; }
.cell-desc { font-size: 11.5px; color: $color-text-placeholder; text-align: center; line-height: 1.4; }
.cell-fav { position: absolute; top: 8px; right: 8px; border: none; background: transparent; color: $wm-border-strong; font-size: 14px; cursor: pointer; }
.cell-fav.on { color: $wm-orange-warn; }
.empty { padding: 60px 0; text-align: center; font-size: 13px; color: $color-text-placeholder; }

/* 应用主页 */
.app-head { display: flex; align-items: center; gap: 12px; padding: 16px 24px; border-bottom: 1px solid $color-border-light; }
.back { border: none; background: transparent; color: $color-text-regular; cursor: pointer; display: flex; align-items: center; }
.back svg { width: 19px; height: 19px; }
.app-logo { width: 40px; height: 40px; border-radius: 11px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 600; font-size: 16px; }
.app-title { flex: 1; min-width: 0; }
.t-name { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.t-desc { font-size: 12px; color: $color-text-placeholder; margin-top: 2px; }
.btn-fav { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; padding: 7px 14px; font-size: 12.5px; cursor: pointer; }
.btn-fav.on { background: $wm-blue-soft; }
.app-body { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 16px 20px 22px; }
.placeholder-app { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 60px 24px; }
.pa-logo { width: 60px; height: 60px; border-radius: 16px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 700; font-size: 24px; }
.pa-name { font-size: 16px; font-weight: 600; color: $color-text-primary; }
.pa-desc { font-size: 12.5px; color: $color-text-placeholder; }
</style>
