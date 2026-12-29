import { createRouter, createWebHashHistory } from 'vue-router'
import { useUserStore } from '@/store/user.js'
import { usePermissionStore } from '@/store/permission.js'

// 占位兜底组件
const PlaceholderView = () => import('@/views/PlaceholderView.vue')

// ============ 企微桌面 demo 路由（后台 Vue 视图已随 admin-fa 后台归档移出） ============
const PAGE_COMPONENTS = {
  '/wecom/messages': () => import('@/views/wecom/Messages.vue'),
  '/wecom/contacts': () => import('@/views/wecom/Contacts.vue'),
  '/wecom/workbench': () => import('@/views/wecom/WorkbenchHome.vue'),
  '/wecom/customers': () => import('@/views/wecom/Customers.vue')
}

const routes = [
  {
    // 小程序卡片落地：客户视角脱敏详情，独立全屏承载，不套后台 Layout 骨架
    path: '/wecom/landing',
    component: () => import('@/views/wecom/Landing.vue'),
    meta: { title: '卡片落地', public: true }
  },
  {
    // 企业微信桌面端场景：独立企微壳（常驻企微侧边导航 + 窗口），不套后台 Layout，免登录演示
    path: '/wecom',
    component: () => import('@/layout/wecom/WecomShell.vue'),
    redirect: '/wecom/messages',
    meta: { title: '企业微信', public: true },
    children: [
      { path: 'messages', component: PAGE_COMPONENTS['/wecom/messages'], meta: { title: '消息', public: true } },
      { path: 'contacts', component: PAGE_COMPONENTS['/wecom/contacts'], meta: { title: '通讯录', public: true } },
      { path: 'workbench', component: PAGE_COMPONENTS['/wecom/workbench'], meta: { title: '工作台', public: true } },
      { path: 'customers', component: PAGE_COMPONENTS['/wecom/customers'], meta: { title: '客户联系', public: true } },
      // 旧路径兼容重定向
      { path: 'reception', redirect: { path: '/wecom/customers', query: { tab: 'customers' } } },
      { path: 'groups', redirect: { path: '/wecom/customers', query: { tab: 'groups' } } },
      { path: 'moments', redirect: { path: '/wecom/customers', query: { tab: 'moments' } } }
    ]
  },
  { path: '/403', component: () => import('@/views/error/403.vue'), meta: { title: '无权访问', group: '' } },
  { path: '/500', component: () => import('@/views/error/500.vue'), meta: { title: '服务异常', group: '' } },
  { path: '/404', component: PlaceholderView, meta: { title: '页面不存在', group: '' } },
  { path: '/:pathMatch(.*)*', redirect: '/404' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// ============ 路由守卫：公开页（企微 demo / 兜底页）直接放行 ============
router.beforeEach((to, from, next) => {
  const userStore = useUserStore()
  const permStore = usePermissionStore()
  permStore.setRole(userStore.role)

  // 公开页直接放行（企微桌面 demo 免登录演示）
  if (to.meta.public) {
    next()
    return
  }

  // 兜底页不做分组权限拦截
  if (to.path === '/403' || to.path === '/404' || to.path === '/500') {
    next()
    return
  }

  // 其余未挂载路径统一回 404 兜底
  next('/404')
})

export default router
