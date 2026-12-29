<script setup>
import { computed } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import { ElMessage } from 'element-plus'

const store = useWecomStore()
const channels = computed(() => store.channels)

// 获客引流组件：渠道码 / 活码 / 海报 / 线下码；带参归因到个人与触点，真实建码与统计归后台
const acquisition = computed(() =>
  channels.value.map(c => ({
    name: c.name,
    source: c.src,
    ico: c.ico,
    channel: '渠道码 / 引流组件'
  }))
)

function copyCode(c) {
  ElMessage.success(`已复制「${c.name}」带参入口（Mock 演示；真实活码 / 二维码生成与扫码统计在后台配置）`)
}
</script>

<template>
  <div class="acq-pane">
    <div class="panel-head">
      <div class="p-logo" style="background:#9A86C9;color:#fff">获</div>
      <div class="p-title">获客助手 · 引流组件与归因</div>
    </div>

    <div class="sec-cap">引流组件（后台建码 · 带参归因）</div>
    <div class="acq-grid">
      <div v-for="c in acquisition" :key="c.name" class="acq-card">
        <div class="aq-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="c.ico" /></svg>
        </div>
        <div class="aq-main">
          <div class="aq-name">{{ c.name }}</div>
          <div class="aq-source">{{ c.source }}</div>
          <div class="aq-channel">{{ c.channel }} · 归因到承接人与触点</div>
        </div>
        <button class="btn-ghost sm" type="button" @click="copyCode(c)">复制入口</button>
      </div>
    </div>

    <div class="sec-cap">留资引导组件</div>
    <div class="lead-card">
      <div class="lc-ico">留</div>
      <div class="lc-main">
        <div class="lc-name">轻注册留资卡片</div>
        <div class="lc-desc">访客扫码或点卡片进入小程序轻表单，脱敏填写意向品类与地区；提交后由顾问一对一承接，全量信息回 App 受控查看。</div>
      </div>
      <button class="btn-ghost sm" type="button" @click="ElMessage.info('留资卡片素材在素材库取用，先审后发（Mock）')">查看素材</button>
    </div>

    <div class="aq-bound">获客渠道、活码、二维码与扫码归因统计在后台配置；渠道码 / 名片带参归因，来源渠道与触点记入客户画像，内部渠道标签不对客户展示。真实活码生成、渠道数据回流归后端。</div>
  </div>
</template>

<style lang="scss" scoped>
.acq-pane { display: flex; flex-direction: column; gap: 16px; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 15px; font-weight: 600; color: $color-text-primary; }
.sec-cap { font-size: 13px; color: $color-text-regular; }
.acq-grid { display: flex; flex-direction: column; gap: 12px; }
.acq-card { display: flex; align-items: center; gap: 12px; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 13px; }
.aq-ico { width: 38px; height: 38px; border-radius: 10px; background: $wm-purple-soft; color: $wm-purple; display: flex; align-items: center; justify-content: center; flex: none; }
.aq-ico svg { width: 19px; height: 19px; }
.aq-main { flex: 1; min-width: 0; }
.aq-name { font-size: 13.5px; color: $color-text-primary; font-weight: 500; }
.aq-source { font-size: 11.5px; color: $color-text-placeholder; margin-top: 3px; }
.aq-channel { font-size: 11.5px; color: $color-text-regular; margin-top: 3px; }
.lead-card { display: flex; align-items: center; gap: 12px; border: 1px dashed $wm-blue; border-radius: 12px; background: #fff; padding: 13px; }
.lc-ico { width: 38px; height: 38px; border-radius: 10px; background: $wm-blue-soft; color: $wm-blue; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.lc-main { flex: 1; min-width: 0; }
.lc-name { font-size: 13.5px; color: $color-text-primary; font-weight: 500; }
.lc-desc { font-size: 12px; color: $color-text-regular; line-height: 1.6; margin-top: 3px; }
.btn-ghost { border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 9px; cursor: pointer; }
.btn-ghost.sm { padding: 6px 12px; font-size: 12px; border-radius: 8px; }
.aq-bound { font-size: 12px; color: $color-text-placeholder; background: $wm-bg-subtle; border-radius: 9px; padding: 10px 13px; line-height: 1.6; }
</style>
