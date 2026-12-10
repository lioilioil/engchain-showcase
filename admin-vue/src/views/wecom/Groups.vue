<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { listGroups } from '@/api/mock/wecom'
import { openLanding } from '@/components/wecom/openLanding.js'

const groups = ref(listGroups())
const currentId = ref(groups.value[0]?.id || '')
const current = computed(() => groups.value.find(g => g.id === currentId.value) || null)

function sendMaterial(m) {
  ElMessage.success(`已将「${m.name}」发送到群（Mock 演示，不真实推送）`)
}

function bcColor(t) {
  const map = { supply: '#EAF2FE', demand: '#EAF2FE', company: '#F1F2F4', talent: '#EAF5EC', service: '#FDF0E3' }
  return { background: map[t] || '#F4F1F9', color: '#5a6068' }
}
</script>

<template>
  <div class="groups-page">
    <div class="gp-head">
      <h2>客户群</h2>
      <div class="gp-sub">查看群公告、欢迎语与群内脱敏素材 / 播报；群内不发报价、联系方式与资质原文。</div>
    </div>

    <div class="gp-layout">
      <div class="gp-left">
        <div v-for="g in groups" :key="g.id" class="gp-item" :class="{ active: currentId === g.id }" @click="currentId = g.id">
          <div class="gi-name">{{ g.name }}</div>
          <div class="gi-meta">{{ g.type }} · {{ g.members }} 人 · 群主：{{ g.owner }}</div>
        </div>
      </div>

      <div class="gp-right">
        <div v-if="!current" class="panel-empty">从左侧选择一个群查看公告、欢迎语与群内脱敏素材</div>
        <template v-else>
          <div class="gp-detail">
            <div class="gd-title">{{ current.name }}</div>
            <div class="gd-sub">{{ current.type }} · {{ current.members }} 人 · 群主：{{ current.owner }}</div>

            <section class="gd-block">
              <h4>群公告</h4>
              <div class="gd-notice">{{ current.notice }}</div>
            </section>

            <section class="gd-block">
              <h4>入群欢迎语</h4>
              <div class="gd-welcome">{{ current.welcome }}</div>
              <div class="gd-tagline">欢迎语为演示内容；真实配置在企业微信管理后台完成（C/D 类）。</div>
            </section>

            <section class="gd-block">
              <h4>群内可分发脱敏素材</h4>
              <div class="material-list">
                <div v-for="(m, i) in current.materials" :key="i" class="material">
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
                <div v-for="(b, i) in current.broadcast" :key="i" class="broadcast" @click="openLanding(b)">
                  <div class="bc-ico" :style="bcColor(b.t)">{{ b.big }}</div>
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
    </div>
  </div>
</template>

<style lang="scss" scoped>
.groups-page { padding: 24px; min-height: 100%; }
.gp-head h2 { font-size: 18px; font-weight: 600; color: $color-text-primary; }
.gp-sub { margin-top: 6px; font-size: 12.5px; color: $color-text-placeholder; }

.gp-layout { display: flex; gap: 18px; margin-top: 20px; min-height: calc(100vh - 130px); }
.gp-left { width: 300px; flex: none; display: flex; flex-direction: column; gap: 10px; }
.gp-item { border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 14px; cursor: pointer; }
.gp-item.active { border-color: #267EF0; background: #EAF2FE; }
.gi-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.gi-meta { margin-top: 5px; font-size: 12px; color: $color-text-placeholder; }

.gp-right { flex: 1; min-width: 0; background: #fff; border: 1px solid $color-border-light; border-radius: 16px; overflow: hidden; }
.gd-detail { padding: 22px; }
.gd-title { font-size: 18px; font-weight: 700; color: $color-text-primary; }
.gd-sub { margin-top: 5px; font-size: 12.5px; color: $color-text-placeholder; }
.gd-block { margin-top: 20px; }
.gd-block h4 { margin: 0 0 10px; font-size: 14px; color: $color-text-primary; }
.gd-notice, .gd-welcome { background: $color-info-bg; border-radius: 10px; padding: 12px 14px; font-size: 13px; color: $color-text-regular; line-height: 1.7; white-space: pre-line; }
.gd-welcome { margin-bottom: 8px; }
.gd-tagline { font-size: 11.5px; color: $color-text-placeholder; margin-top: 6px; }

.material-list { display: flex; flex-direction: column; gap: 10px; }
.material { display: flex; align-items: center; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; padding: 12px; }
.m-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.avatar-a { background: #EAF2FE; color: #267EF0; }
.avatar-b { background: #FDF0E3; color: #E8811F; }
.avatar-c { background: #EAF5EC; color: #1f9d3f; }
.m-main { flex: 1; min-width: 0; }
.m-name { font-size: 13px; color: $color-text-primary; }
.m-meta { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.btn-ghost { border: 1px solid #267EF0; color: #267EF0; background: #fff; border-radius: 9px; padding: 7px 12px; font-size: 12.5px; cursor: pointer; flex: none; }

.broadcast-feed { display: flex; flex-direction: column; gap: 12px; }
.broadcast { display: flex; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; padding: 13px; cursor: pointer; }
.bc-ico { width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex: none; }
.bc-main { flex: 1; min-width: 0; }
.bc-title { font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.bc-summary { margin-top: 4px; font-size: 12px; color: $color-text-regular; line-height: 1.5; }
.bc-src { margin-top: 5px; font-size: 11px; color: $color-text-placeholder; }
.panel-empty { padding: 60px 20px; text-align: center; color: $color-text-placeholder; font-size: 13px; }
</style>
