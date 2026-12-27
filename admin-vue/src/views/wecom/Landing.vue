<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { listCards, CARD_TYPE, CERT, DEMO_ADVISOR } from '@/api/mock/wecom'

const route = useRoute()

const card = computed(() => {
  const id = route.query.id
  return listCards().find(c => c.id === id) || null
})

const cover = computed(() =>
  card.value ? `./wecom-cards/${card.value.poster.replace('v-', 'cover-')}.jpg` : ''
)

// 按卡片类型映射落地页导航标题
const PAGE_TITLE = {
  supply: '供需详情', demand: '供需详情', tender: '供需详情', invest: '供需详情',
  company: '企业主页', talent: '人才主页', service: '服务详情',
  event: '活动页', lead: '留资页', advisor: '顾问会话'
}
const pageTitle = computed(() => (card.value ? PAGE_TITLE[card.value.type] || '详情' : '详情'))

// 各类型对外可见的脱敏要点（不引用报价 / 联系方式 / 资质原文）
const OUTLINE = {
  supply: ['产能与供货范围已脱敏展示', '交期与产地按分级口径呈现'],
  demand: ['采购规格与量级脱敏展示', '项目进展待对接供方匹配'],
  tender: ['项目规模与发包信息脱敏', '意向对接请先经顾问核对'],
  invest: ['合作方向与区域脱敏展示', '对接条件以受控规则为准'],
  company: ['主营方向与所在地区展示', '资质分级公示状态可见'],
  talent: ['求职意向与所在地区展示', '履历完整信息受控查看'],
  service: ['服务范围与办理口径说明', '不含报价承诺，方案回 App 确认'],
  event: ['活动时间与地点摘要展示', '报名与签到在 H5 落地页完成（过渡期兜底）'],
  lead: ['留资后由顾问一对一跟进', '供需信息按权限受控解锁'],
  advisor: ['演示顾问身份承接咨询', '供需对接由顾问统一协助']
}
const outline = computed(() => (card.value ? OUTLINE[card.value.type] || [] : []))

const typeLabel = computed(() => (card.value ? CARD_TYPE[card.value.type].label : ''))
const certLabel = computed(() => (card.value?.cert === 'certified' ? CERT.certified : ''))

// 摘要标签：类型 · 二级品类（无二级时回落一级 / 匹配词；与类型同名则去重）
const tagSub = computed(() => {
  const c = card.value
  if (!c) return ''
  const sub = c.cat2 || c.cat1 || c.match || ''
  return sub && sub !== typeLabel.value ? sub : ''
})
const tagText = computed(() => (tagSub.value ? `${typeLabel.value} · ${tagSub.value}` : typeLabel.value))

function goBack() {
  if (window.history.length > 1) window.history.back()
  else window.close()
}
function onDetail() {
  ElMessage.info('完整信息请回到工程链 App 受控页面查看（Mock 演示）')
}
function onAdvisor() {
  ElMessage.info('正在为你对接平台顾问（Mock 演示）')
}
</script>

<template>
  <div class="landing-stage">
    <div class="phone-shell">
      <div class="phone-screen">
        <header class="ls-navbar">
          <button class="nav-back" aria-label="返回" @click="goBack">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <div class="nav-title">{{ pageTitle }}</div>
          <div class="nav-right"></div>
        </header>

        <main class="ls-scroll">
          <template v-if="card">
            <div class="mp-source">
              <span class="src-avatar">顾</span>
              <span>来自平台顾问 <b>{{ DEMO_ADVISOR }}</b> 的企微分享（演示）</span>
            </div>

            <div class="mp-cover">
              <img :src="cover" :alt="card.title" />
            </div>

            <section class="detail-hero">
              <div class="dh-tag">{{ tagText }}</div>
              <h1 class="dh-title">{{ card.title }}</h1>
              <div class="dh-meta">
                <span v-if="card.region && card.region !== '不限'" class="dh-meta-item">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                  {{ card.region }}
                </span>
                <span v-if="certLabel" class="dh-meta-item cert">已认证主体</span>
              </div>
            </section>

            <p class="mp-intro">{{ card.summary }}</p>

            <section class="cl-outline">
              <div v-for="item in outline" :key="item" class="outline-item">
                <span class="dot"></span>{{ item }}
              </div>
            </section>

            <section class="mp-notice">
              <div class="n-ic">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4M12 16h.01"/></svg>
              </div>
              <div class="n-body">为保护双方信息，本页<b>不展示报价、联系方式与资质原文</b>。留下意向后由平台顾问统一对接；完整信息请回到 <b>工程链 App</b> 受控页面查看。</div>
            </section>
          </template>

          <el-empty v-else description="未找到对应卡片（Mock）" />
        </main>

        <footer class="mp-cta-bar">
          <button class="btn btn-ghost" @click="onDetail">查看完整详情</button>
          <button class="btn btn-primary" @click="onAdvisor">联系平台顾问</button>
        </footer>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.landing-stage { min-height: 100vh; background: $wm-bg-desktop; display: flex; align-items: center; justify-content: center; padding: 24px; }

.phone-shell { width: 412px; height: 866px; background: #111; border-radius: 44px; padding: 10px; box-shadow: 0 24px 60px rgba(17,24,39,.3); }
.phone-screen { position: relative; width: 392px; height: 846px; background: $color-bg-page; border-radius: 36px; overflow: hidden; display: flex; flex-direction: column; }

/* 导航 */
.ls-navbar { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px 10px; }
.nav-back { width: 32px; height: 32px; border: none; background: none; color: $color-text-primary; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 9px; }
.nav-back svg { width: 20px; height: 20px; }
.nav-title { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.nav-right { width: 32px; }

.ls-scroll { flex: 1; overflow-y: auto; padding: 0 18px 124px; }

/* 来源行 */
.mp-source { display: flex; align-items: center; gap: 8px; font-size: 12px; color: $color-text-placeholder; padding: 12px 2px 0; }
.src-avatar { width: 22px; height: 22px; border-radius: 7px; background: linear-gradient(135deg, $wm-blue, $wm-blue-hover); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 600; flex: none; }
.mp-source b { color: $color-text-regular; font-weight: 600; }

/* 封面 */
.mp-cover { position: relative; height: 168px; border-radius: 16px; overflow: hidden; margin: 14px 2px 0; background: $color-info-bg; }
.mp-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* Hero 摘要卡 */
.detail-hero { padding: 18px 2px 0; }
.dh-tag { display: inline-block; font-size: 11px; color: $wm-blue; background: $wm-blue-soft; border-radius: 5px; padding: 2px 8px; }
.dh-title { margin: 10px 0 10px; font-size: 19px; font-weight: 700; color: $color-text-primary; line-height: 1.45; }
.dh-meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12.5px; color: $color-text-regular; }
.dh-meta-item { display: inline-flex; align-items: center; gap: 5px; }
.dh-meta-item svg { width: 14px; height: 14px; }
.dh-meta-item.cert { color: $wm-green; }

.mp-intro { margin: 14px 0; font-size: 13.5px; color: $color-text-regular; line-height: 1.75; }

/* 脱敏要点 */
.cl-outline { background: #fff; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.outline-item { display: flex; align-items: flex-start; gap: 9px; font-size: 13px; color: $color-text-regular; line-height: 1.5; }
.outline-item .dot { width: 6px; height: 6px; border-radius: 50%; background: $wm-blue; margin-top: 7px; flex: none; }

/* 受控提示 */
.mp-notice { display: flex; gap: 10px; margin-top: 14px; padding: 13px 14px; border-radius: 12px; background: $wm-blue-soft; border: 1px solid rgba(38,126,240,.22); }
.n-ic { flex: none; width: 30px; height: 30px; border-radius: 9px; background: #fff; color: $wm-blue; display: flex; align-items: center; justify-content: center; }
.n-ic svg { width: 15px; height: 15px; }
.n-body { flex: 1; min-width: 0; font-size: 12.5px; color: $color-text-regular; line-height: 1.65; }
.n-body b { color: $color-text-primary; font-weight: 600; }

/* 底部 CTA */
.mp-cta-bar { position: absolute; left: 18px; right: 18px; bottom: calc(22px + env(safe-area-inset-bottom, 0px)); display: flex; gap: 10px; }
.mp-cta-bar .btn { flex: 1; border: none; border-radius: 10px; padding: 12px 0; font-size: 14px; font-weight: 600; cursor: pointer; }
.btn-ghost { background: #fff; color: $color-text-regular; border: 1px solid $color-border !important; }
.btn-primary { background: $wm-blue; color: #fff; }
</style>
