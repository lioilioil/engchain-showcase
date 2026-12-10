<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listMoments, MOMENT_CAT } from '@/api/mock/wecom'
import { openLanding } from '@/components/wecom/openLanding.js'

const moments = ref(listMoments())

function publish() {
  ElMessage.info('发布朋友圈属运营产出流程，演示层不直接发布（Mock）')
}
function like(id) {
  const m = moments.value.find(x => x.id === id)
  if (m) m.likes += 1
}
function bcColor(t) {
  const map = { supply: '#EAF2FE', company: '#F1F2F4', service: '#FDF0E3', talent: '#EAF5EC' }
  return { background: map[t] || '#F4F1F9', color: '#5a6068' }
}
</script>

<template>
  <div class="moments-page">
    <div class="mt-head">
      <div>
        <h2>朋友圈</h2>
        <div class="mt-sub">顾问朋友圈动态流；内容脱敏，不含报价、联系方式与资质原文。</div>
      </div>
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
            <button class="op" @click="like(m.id)">♥ 点赞 {{ m.likes }}</button>
            <span class="op">💬 {{ m.comments }} 评论</span>
          </div>

          <div v-if="m.comment" class="m-comment" v-html="m.comment"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.moments-page { padding: 24px; min-height: 100%; }
.mt-head { display: flex; justify-content: space-between; align-items: flex-start; }
.mt-head h2 { font-size: 18px; font-weight: 600; color: $color-text-primary; }
.mt-sub { margin-top: 6px; font-size: 12.5px; color: $color-text-placeholder; }
.btn-primary { border: none; background: #267EF0; color: #fff; border-radius: 9px; padding: 9px 16px; font-size: 13px; cursor: pointer; }

.mt-feed { margin-top: 22px; max-width: 640px; display: flex; flex-direction: column; gap: 22px; }
.moment { display: flex; gap: 12px; }
.m-avatar { width: 42px; height: 42px; border-radius: 11px; background: #3a3f47; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.m-main { flex: 1; min-width: 0; }
.m-head { display: flex; align-items: center; gap: 8px; }
.m-author { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.m-cat { font-size: 10.5px; border-radius: 5px; padding: 1px 7px; }
.cat-endorsement { background: #fdf0e3; color: #E8811F; }
.cat-news { background: #EAF2FE; color: #267EF0; }
.cat-supply { background: #eaf5ec; color: #1f9d3f; }
.cat-feature { background: #f0ecf7; color: #7a63a8; }
.m-time { font-size: 11.5px; color: $color-text-placeholder; margin-left: auto; }
.m-text { margin-top: 8px; font-size: 13.5px; color: $color-text-primary; line-height: 1.7; }

.m-imgs { display: flex; gap: 8px; margin-top: 10px; }
.m-img { width: 120px; height: 90px; border-radius: 10px; background: $color-info-bg; display: flex; align-items: center; justify-content: center; font-size: 11.5px; color: $color-text-placeholder; }

.m-card { display: flex; gap: 12px; margin-top: 10px; border: 1px solid $color-border-light; border-radius: 12px; padding: 13px; background: #fff; cursor: pointer; }
.mc-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.mc-main { flex: 1; min-width: 0; }
.mc-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.mc-summary { margin-top: 4px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.mc-src { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }

.m-ops { display: flex; gap: 18px; margin-top: 10px; }
.op { font-size: 12.5px; color: $color-text-placeholder; background: none; border: none; cursor: pointer; padding: 0; }
.m-comment { margin-top: 10px; background: $color-info-bg; border-radius: 9px; padding: 9px 12px; font-size: 12.5px; color: $color-text-regular; line-height: 1.5; }
.m-comment b { color: $color-text-primary; }
</style>
