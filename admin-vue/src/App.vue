<template>
  <a href="#main-content" class="skip-link">跳到主内容</a>
  <router-view />
  <Onboarding v-if="!isWecom" />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Onboarding from '@/components/Onboarding/index.vue'
const route = useRoute()
// 企业微信独立壳 / 卡片落地页不挂载后台功能新手引导
const isWecom = computed(() => route.path.startsWith('/wecom/'))
</script>
