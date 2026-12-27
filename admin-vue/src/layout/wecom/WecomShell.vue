<script setup>
import { onMounted } from 'vue'
import { useWecomStore } from '@/store/wecom.js'
import WecomSidebar from '@/components/wecom/WecomSidebar.vue'

const store = useWecomStore()

onMounted(() => {
  store.init()
})
</script>

<template>
  <div class="wecom-shell">
    <div class="wm-window">
      <WecomSidebar />

      <div class="wm-body">
        <router-view v-slot="{ Component }">
          <transition name="wecom-fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wecom-shell {
  height: 100vh;
  width: 100%;
  background: $wm-bg-desktop;
  padding: 14px;
  overflow: hidden;
}

.wm-window {
  position: relative;
  display: flex;
  width: 100%;
  height: calc(100vh - 28px);
  min-width: 1280px;
  border-radius: 14px;
  background: $wm-bg-hover;
  box-shadow: 0 1px 2px rgba(20, 24, 32, .06), 0 18px 48px rgba(20, 24, 32, .12);
  overflow: hidden;
}

.wm-body {
  flex: 1;
  min-width: 0;
  display: flex;
  overflow: hidden;
  background: $wm-bg-hover;
}

.wecom-fade-enter-active,
.wecom-fade-leave-active { transition: opacity 180ms ease-out, transform 180ms ease-out; }
.wecom-fade-enter-from { opacity: 0; transform: translateY(4px); }
.wecom-fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
