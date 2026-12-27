<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import { DEMO_ADVISOR } from '@/api/mock/wecom'

const route = useRoute()
const router = useRouter()
const store = useWecomStore()

const navItems = [
  { k: 'message', label: '消息',   path: '/wecom/messages',   icon: 'message' },
  { k: 'contacts', label: '通讯录', path: '/wecom/contacts', icon: 'contacts' },
  { k: 'workbench', label: '工作台', path: '/wecom/workbench', icon: 'workbench' },
  { k: 'customers', label: '客户联系', path: '/wecom/customers', icon: 'customers' }
]

const unreadTotal = computed(() =>
  store.conversations.reduce((sum, c) => sum + (c.unread || 0), 0)
)

function isActive(item) {
  if (item.k === 'customers') return route.path.startsWith('/wecom/customers')
  return route.path === item.path
}

function go(path) {
  if (route.path === path) return
  router.push(path)
}

function openAdmin() {
  ElMessage.info('管理后台与企微工作台同属演示后台，无需跳转（Mock 演示位）')
}
</script>

<template>
  <aside class="wm-sidebar">
    <div class="wm-me">
      <div class="avatar">{{ DEMO_ADVISOR.slice(0, 1) }}</div>
      <div class="nm">{{ DEMO_ADVISOR }}</div>
    </div>

    <nav class="wm-nav">
      <button
        v-for="item in navItems"
        :key="item.k"
        type="button"
        class="wm-nav-item"
        :class="{ active: isActive(item) }"
        @click="go(item.path)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <template v-if="item.icon === 'message'">
            <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.38c-1.5 0-3-.4-4.2-1.1L3 19l1.3-4.3A8.38 8.38 0 0 1 3 11.5 8.38 8.38 0 0 1 11.5 3 8.38 8.38 0 0 1 21 11.5z" />
          </template>
          <template v-else-if="item.icon === 'contacts'">
            <path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
            <path d="M21 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M15.5 3.13a4 4 0 0 1 0 7.75" />
          </template>
          <template v-else-if="item.icon === 'customers'">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M3 9h18" />
            <path d="M8 13h4" />
          </template>
          <template v-else>
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </template>
        </svg>
        <span>{{ item.label }}</span>
        <span v-if="item.k === 'message' && unreadTotal > 0" class="badge">{{ unreadTotal }}</span>
      </button>
    </nav>

    <div class="wm-nav-bottom">
      <button type="button" class="wm-nav-item" @click="openAdmin">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 13h8" />
        </svg>
        <span>管理后台</span>
      </button>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.wm-sidebar {
  flex: 0 0 136px;
  min-width: 0;
  background: $wm-bg-panel;
  border-right: 1px solid $color-border-light;
  padding: 16px 10px;
  display: flex;
  flex-direction: column;
}

.wm-me {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 4px 18px;
  white-space: nowrap;
}
.wm-me .avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: $wm-avatar;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
  flex: none;
}
.wm-me .nm { font-size: 13px; font-weight: 500; color: $color-text-primary; white-space: nowrap; }

.wm-nav { display: flex; flex-direction: column; gap: 4px; }
.wm-nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 8px;
  border-radius: $wm-radius-control;
  color: $color-text-regular;
  cursor: pointer;
  border: none;
  background: transparent;
  width: 100%;
  text-align: left;
  font-size: 13px;
  position: relative;
  white-space: nowrap;
  transition: background 0.15s ease;
}
.wm-nav-item svg { width: 19px; height: 19px; flex: none; }
.wm-nav-item:hover { background: $wm-bg-hover-strong; }
.wm-nav-item.active { background: $wm-nav-soft; color: $wm-blue; font-weight: 500; }
.wm-nav-item .badge {
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  background: $wm-danger;
  color: #fff;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
}

.wm-nav-bottom { margin-top: auto; display: flex; flex-direction: column; gap: 4px; }
</style>
