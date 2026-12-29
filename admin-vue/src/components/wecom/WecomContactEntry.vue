<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useWecomStore } from '@/store/wecom.js'
import WecomModal from './WecomModal.vue'

/**
 * 私域联系统一入口（演示态）
 * 三态：
 *  - wecom    已是当前顾问的企微外部联系人（有单聊会话 / externalUserid）：定位会话并预览
 *  - personal 仅个微关系（有个微号）：复制个微号 + 引导邀请加企微，不能直接唤起个微会话
 *  - none     未建立可直达通道：发送「联系我」二维码 / 邀请话术
 * 真实唤起企微客户端依赖企微 JS-SDK（openEnterpriseChat 等）与 external_userid 归属，Web 后台不直接唤起。
 */
const props = defineProps({
  lead: { type: Object, default: null },
  size: { type: String, default: 'block' }, // block | sm
  // panelMode：聊天工具栏窄栏内浮层（absolute、不越出工具栏）；false 为整页全局弹窗
  panelMode: { type: Boolean, default: false }
})

const store = useWecomStore()
const route = useRoute()
const router = useRouter()

const conv = computed(() => {
  const l = props.lead
  if (!l) return null
  return store.conversations.find(
    c => c.kind === 'single' && (c.leadId === l.id || c.name === l.name)
  ) || null
})

const state = computed(() => {
  const l = props.lead
  if (!l) return 'none'
  if (conv.value || l.externalUserid || l.contactType === 'wecom') return 'wecom'
  if (l.wxId || l.personalWx || l.contactType === 'personal') return 'personal'
  return 'none'
})

const wxId = computed(() => props.lead?.wxId || props.lead?.personalWx || '')
const displayName = computed(() => props.lead?.name || '该客户')

const previewOpen = ref(false)
const inviteOpen = ref(false)

function copyText(text, okMsg) {
  const fallback = () => {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      ElMessage.success(okMsg)
    } catch {
      ElMessage.warning('复制失败，请手动记录：' + text)
    }
    document.body.removeChild(ta)
  }
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => ElMessage.success(okMsg)).catch(fallback)
  } else {
    fallback()
  }
}

function copyWx() {
  if (wxId.value) copyText(wxId.value, `已复制微信号 ${wxId.value}（Mock）`)
}

const inviteText = computed(() =>
  `您好，我是工程链顾问林顾问，这是我的企业微信名片，添加后可接收需求对接与资料进度提醒。`
)
function copyInvite() {
  copyText(inviteText.value, '邀请话术已复制，可通过个人微信 / 短信发送（Mock）')
}

function openWecom() {
  if (!props.lead) return
  if (conv.value) {
    store.selectConv(conv.value.id)
    store.setToolbarApp('detail')
    if (!store.sidebarOpen) store.toggleSidebar()
  }
  if (route.path !== '/wecom/messages') router.push('/wecom/messages')
  previewOpen.value = true
}

// 演示用确定性伪二维码（非真实可扫），三个定位角用样式叠加
const qrCells = computed(() => {
  const seedStr = String(props.lead?.id || props.lead?.name || 'engchain')
  let h = 7
  for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) >>> 0
  const n = 25
  const inFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
  const cells = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      h = (h * 1664525 + 1013904223) >>> 0
      cells.push(!inFinder(r, c) && h / 4294967296 > 0.55 ? 1 : 0)
    }
  }
  return { n, cells }
})
</script>

<template>
  <div class="wce" :class="'is-' + size" @click.stop>
    <!-- 已是企微外部联系人：一键定位单聊 -->
    <button v-if="state === 'wecom'" class="wce-primary" type="button" @click="openWecom">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.38c-1.5 0-3-.4-4.2-1.1L3 19l1.3-4.3A8.38 8.38 0 0 1 3 11.5 8.38 8.38 0 0 1 11.5 3 8.38 8.38 0 0 1 21 11.5z" /></svg>
      企微联系
    </button>

    <!-- 仅个微关系：复制个微号 + 引导迁移到企微 -->
    <template v-else-if="state === 'personal'">
      <div class="wce-row">
        <button class="wce-primary" type="button" @click="copyWx">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
          复制微信号
        </button>
        <button class="wce-ghost" type="button" @click="inviteOpen = true">邀请加企微</button>
      </div>
      <p v-if="size === 'block'" class="wce-hint">个微好友 · 微信号仅用于人工查找，后台不能直接打开个人微信会话；建议邀请客户添加企微，形成可一键直达的承接通道。</p>
    </template>

    <!-- 未建立直达通道：发送联系我邀请 -->
    <template v-else>
      <button class="wce-primary" type="button" @click="inviteOpen = true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M21 14v.01M17 21h.01M21 17v4h-4" /></svg>
        邀请加企微
      </button>
      <p v-if="size === 'block'" class="wce-hint">尚未建立企微 / 个微直达通道，可发送「联系我」二维码或复制邀请话术。</p>
    </template>

    <!-- 企微私信演示预览：panel 模式 teleport 到工具栏容器，避免被 sticky 底部条等定位祖先困住包含块 -->
    <Teleport :to="'.chat-toolbar'" :disabled="!panelMode">
      <div v-if="previewOpen" class="wx-pop-mask" :class="panelMode ? 'is-panel' : ''" @click.self="previewOpen = false">
      <div class="wx-pop">
        <div class="wx-pop-head">
          <div class="wx-pop-avatar">{{ displayName.slice(0, 1) }}</div>
          <div class="wx-pop-main">
            <div class="wx-pop-name">{{ displayName }}</div>
            <div class="wx-pop-sub">企微外部联系人 · 单聊（演示预览）</div>
          </div>
          <button class="wx-pop-x" title="关闭" @click="previewOpen = false">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="wx-pop-msgs">
          <div class="wx-msg wx-wx">{{ lead?.note || lead?.preview || lead?.cat || '需求待跟进。' }}</div>
          <div class="wx-msg wx-me">您好，我是工程链顾问，已为您登记需求；完整资质与报价请在 App 受控页面查看。</div>
        </div>
        <div class="wx-pop-note">演示态预览：真实环境由企微 JS-SDK（openEnterpriseChat）在已登录的企业微信客户端打开与该外部联系人的单聊；浏览器后台不直接唤起。</div>
        <div class="wx-pop-foot">
          <input class="wx-input" placeholder="演示输入，真实发送在企微客户端" disabled />
        </div>
      </div>
    </div>
    </Teleport>

    <!-- 邀请加企微 -->
    <WecomModal title="邀请添加企业微信" :scope="panelMode ? 'panel' : 'global'" :visible="inviteOpen" @close="inviteOpen = false">
      <div class="invite">
        <div class="qr">
          <div class="qr-grid" :style="{ gridTemplateColumns: `repeat(${qrCells.n}, 1fr)` }">
            <i v-for="(on, i) in qrCells.cells" :key="i" :class="{ on }"></i>
          </div>
          <span class="qr-finder tl"></span>
          <span class="qr-finder tr"></span>
          <span class="qr-finder bl"></span>
          <span class="qr-logo">企</span>
        </div>
        <div class="iv-name">工程链顾问 · 林顾问（演示名片）</div>
        <p class="iv-tip">请客户用微信扫码添加；或复制邀请话术，通过个人微信 / 短信发送。</p>
        <div class="iv-text">{{ inviteText }}</div>
        <div class="iv-boundary">客户添加并产生企微外部联系人回调后，系统建立 external_userid 与归属关系，「企微联系」一键直达才可用。个微微信号与手机号仅用于身份匹配和人工查找，不能由后台直接唤起个人微信聊天窗口。</div>
      </div>
      <template #footer>
        <button class="wce-ghost" type="button" @click="copyInvite">复制邀请话术</button>
        <button class="wce-primary" type="button" @click="inviteOpen = false">完成</button>
      </template>
    </WecomModal>
  </div>
</template>

<style lang="scss" scoped>
.wce { width: 100%; }
.wce.is-sm { width: auto; }
.wce-row { display: flex; gap: 8px; }

.wce-primary {
  width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  background: $wm-blue; color: #fff; border: none; border-radius: 10px;
  padding: 10px 14px; font-size: 13.5px; cursor: pointer; white-space: nowrap;
}
.wce-primary svg { width: 16px; height: 16px; flex: none; }
.wce-primary:hover { background: $wm-blue-hover; }

.wce-ghost {
  flex: 1; display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid $wm-blue; color: $wm-blue; background: #fff; border-radius: 10px;
  padding: 10px 14px; font-size: 13.5px; cursor: pointer; white-space: nowrap;
}
.wce-ghost:hover { background: $wm-blue-soft; }

.is-sm .wce-primary,
.is-sm .wce-ghost { padding: 6px 12px; font-size: 12px; border-radius: 8px; }
.is-sm .wce-primary svg { width: 14px; height: 14px; }
.is-sm .wce-row { gap: 6px; }

.wce-hint { margin: 8px 2px 0; font-size: 11.5px; line-height: 1.6; color: $color-text-placeholder; }

/* 企微私信预览：默认整页全局弹窗；工具栏窄栏内（is-panel）改为绝对定位、不越出工具栏 */
.wx-pop-mask { position: fixed; inset: 0; background: rgba(17,24,39,.42); display: flex; align-items: center; justify-content: center; z-index: 2100; }
.wx-pop { width: 380px; max-width: calc(100vw - 40px); height: 520px; max-height: calc(100vh - 60px); background: $wm-bg-hover; border-radius: $wm-radius-panel; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(17,24,39,.25); }
.wx-pop-mask.is-panel { position: absolute; inset: 0; background: rgba(17,24,39,.35); z-index: 30; }
.wx-pop-mask.is-panel .wx-pop { width: 100%; max-width: 252px; max-height: calc(100% - 24px); border-radius: $wm-radius-card; }
.wx-pop-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; background: #fff; border-bottom: 1px solid $color-border-light; }
.wx-pop-avatar { width: 36px; height: 36px; border-radius: 10px; background: $wm-avatar; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 600; flex: none; }
.wx-pop-main { flex: 1; min-width: 0; }
.wx-pop-name { font-size: 14px; font-weight: 600; color: $color-text-primary; }
.wx-pop-sub { font-size: 11.5px; color: $color-text-placeholder; margin-top: 2px; }
.wx-pop-x { border: none; background: $color-info-bg; width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: $color-text-placeholder; cursor: pointer; }
.wx-pop-msgs { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.wx-msg { max-width: 78%; padding: 10px 12px; border-radius: 12px; font-size: 13px; line-height: 1.5; }
.wx-wx { align-self: flex-start; background: #fff; color: $color-text-regular; border-top-left-radius: 4px; }
.wx-me { align-self: flex-end; background: $wm-blue; color: #fff; border-top-right-radius: 4px; }
.wx-pop-note { margin: 0 16px; font-size: 11px; color: $color-text-placeholder; line-height: 1.5; }
.wx-pop-foot { padding: 12px 16px; }
.wx-input { width: 100%; border: 1px solid $color-border; border-radius: 9px; padding: 9px 12px; font-size: 13px; background: #fff; color: $color-text-placeholder; }

/* 邀请弹窗 */
.invite { display: flex; flex-direction: column; align-items: center; }
.qr { position: relative; width: 172px; height: 172px; padding: 13px; background: #fff; border: 1px solid $color-border-light; border-radius: 14px; }
.qr-grid { width: 100%; height: 100%; display: grid; }
.qr-grid i { background: transparent; }
.qr-grid i.on { background: #1f2937; border-radius: 1px; }
.qr-finder { position: absolute; width: 40px; height: 40px; border: 5px solid #1f2937; border-radius: 8px; background: #fff; }
.qr-finder::after { content: ''; position: absolute; inset: 5px; background: #1f2937; border-radius: 2px; }
.qr-finder.tl { top: 13px; left: 13px; }
.qr-finder.tr { top: 13px; right: 13px; }
.qr-finder.bl { bottom: 13px; left: 13px; }
.qr-logo { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 32px; height: 32px; border-radius: 9px; background: $wm-blue; border: 3px solid #fff; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; }
.iv-name { margin-top: 12px; font-size: 13.5px; font-weight: 600; color: $color-text-primary; }
.iv-tip { margin: 6px 0 0; font-size: 12px; color: $color-text-placeholder; text-align: center; line-height: 1.6; }
.iv-text { margin-top: 12px; width: 100%; box-sizing: border-box; background: $color-info-bg; border-radius: 10px; padding: 10px 12px; font-size: 12.5px; line-height: 1.6; color: $color-text-regular; }
.iv-boundary { margin-top: 10px; width: 100%; box-sizing: border-box; border: 1px solid $color-border-light; background: $wm-bg-subtle; border-radius: 10px; padding: 10px 12px; font-size: 11.5px; line-height: 1.7; color: $color-text-placeholder; }
</style>
