<script setup>
import { useWecomStore } from '@/store/wecom.js'
import { ElMessage } from 'element-plus'

const store = useWecomStore()

function onCard() {
  ElMessage.info('渠道活码 / 入口为演示占位，真实建码属后台配置（Mock）')
}
</script>

<template>
  <div class="channel-pane">
    <div class="panel-head">
      <div class="p-logo" style="background:var(--wm-bg-soft);color:var(--wm-gray-text)">码</div>
      <div class="p-title">渠道添加入口演示</div>
    </div>

    <div class="channel-grid">
      <div v-for="c in store.channels" :key="c.name" class="channel-card" @click="onCard">
        <div class="cc-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="c.ico" /></svg>
        </div>
        <div>
          <div class="cc-name">{{ c.name }}</div>
          <div class="cc-src">{{ c.src }}</div>
        </div>
      </div>
    </div>
    <div class="board-note" style="margin-top: 14px">二维码与入口为样式演示，带来源标记用于归因；真实建码 / 接口建码属后台配置（C/B 类）。</div>
  </div>
</template>

<style lang="scss" scoped>
.channel-pane { display: flex; flex-direction: column; gap: 16px; }
.panel-head { display: flex; align-items: center; gap: 12px; }
.p-logo { width: 34px; height: 34px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-weight: 700; }
.p-title { font-size: 15px; font-weight: 600; }
.channel-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
.channel-card { display: flex; gap: 12px; align-items: center; border: 1px solid $color-border-light; border-radius: 12px; background: #fff; padding: 16px; cursor: pointer; }
.cc-ico { width: 40px; height: 40px; border-radius: 10px; background: $color-info-bg; color: $wm-gray-text; display: flex; align-items: center; justify-content: center; flex: none; }
.cc-ico svg { width: 20px; height: 20px; }
.cc-name { font-size: 14px; color: $color-text-primary; font-weight: 500; }
.cc-src { font-size: 12px; color: $color-text-placeholder; margin-top: 3px; }
.board-note { font-size: 11.5px; color: $color-text-placeholder; line-height: 1.5; }
</style>
