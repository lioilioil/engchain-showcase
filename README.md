# Engchain3.0 · 工程链 B2B 平台 Demo

> 建筑行业供需匹配平台 · 纯前端静态 Demo（HTML + JS Mock 数据层）
>
> **商用成熟度：已交付（2026-10-23）**——省级总代体系 S0–S5 六阶段补齐完成（交互零残留/视觉系统收口/后台主题对齐/省代合作工作台 13 页/商用文案/全量终验 R-01~R-18），四套冒烟全绿，红线零回退。过程文档《省级总代体系-商用成熟度补齐执行计划-v1.md》已随 2026-10-28 归档移出仓库。

---

## 快速开始

两种浏览 / 演示方式，均为纯静态，无需本地控制服务：

- **本地浏览**：双击仓库根目录 `启动演示.bat`（`serve_demo.py`），脚本自动在 8765~8780 挑选空闲端口并打开 `home.html`；原型总览入口为同目录 `preview.html`。
- **在线浏览**：仓库部署到 GitHub Pages 后，直接访问 `preview.html`，iframe 全部按相对路径加载。

页面入口：

- **前端 App**：`/home.html`；原型总览 `/preview.html`（含演示场景切换器）；认证引导入口 `/index.html`
- **企业微信桌面 demo（Vue3 SPA 源码）**：`admin-vue/` 为源码工程，`npm ci && npm run dev` 仅供本地开发调试；演示产物经 `npm run build` 生成后同步到 `admin/` 静态伺服副本（`admin-vue/dist/` 为本地构建产物，已在 `.gitignore` 排除），`admin/` 随仓库发布供 GitHub Pages 直接加载。仅承载企微五视图（消息会话 / 通讯录 / 工作台 / 客户联系 / 卡片落地页）与客户联系侧边栏，数据为 Mock。
- **后台对照模板（FastAdmin 静态原型 L1）**：`admin-fa/` 为 ThinkPHP + Bootstrap / AdminLTE 形态的纯静态页面，数据为 Mock、不接真实后端；壳内切换承接顾问 / 运营 / 平台管理 / 超管视角，无独立登录账号
- 旧版静态后台 `admin-20261009/` 已于 2026-10-12 归档至 `D:\Engchain3.0-archive\engchain-cleanup-20261012\`，仅作历史参考；旧 Vue 后台 40+ 视图已于 2026-12-28 归档至 `D:\Engchain3.0-archive\归档-20261228-旧后台Vue视图剥离\`，可回滚

---

## 演示账号

| 账号 | 角色 | 用途 |
|---|---|---|
| u1 / 13800001234 | 建筑企业（已入驻）· 四川省蜀建第九建筑工程有限公司 | 主演示账号，有订单/钱包/旧返佣数据（base 12%/3% 保留） |
| u2 / 13700002345 | 服务商（已入驻）· 四川蓉信工程服务有限公司 | 演示服务商撮合流程（limited 6% 保留） |
| u3 / 13600003456 | 建筑企业（已认证 · 待入驻）· 成都鼎信建设工程有限公司 | 演示入驻审核流程 |
| u4 / 13900005678 | 认证个人人才（pro）· 张敏 | 个人专业认证（realname+personal-entry 已点亮） |
| u5 / 13500004567 | 需求方（个人认证）· 赵磊 | 演示需求匹配 |
| u6 / 13400005678 | 注册会员 | 已注册未认证（演示注册态） |
| u8 / 13300008901 | 实名普通用户（M4-4 已回退） | 旧企业合伙人已定点清零，无旧返佣资格 |
| u9 / 13200009012 | 独立合伙人（孙小美） | 30%/5%、最低提现 ¥50、T+1；返佣中心/提现正常 |
| u10 / 13000000000 | 平台内部运营 | 全量审核/治理视角 |
| u11（代理演示场景，非独立登录） | 四川省级总代（active，n/21） | 单盘台账、充值不进、frozen/settled/冲减、法定税、自身余额、团队 admin+member、叠加独立合伙人示例、清理日志样例；由 agent-demo 播种/重置 |
| u13（仅后台演示） | 服务商企业（已认证 · 待入驻）· 四川恒信工程造价咨询有限公司 | 何文彬；后台「入驻审核 / 企业主验证审核」待审样例，企业工商信息完整 |

> 代理演示数据（u11 四川省级总代）由 `preview.html` 的演示场景切换写入 `engchain-province-agents` 代理键，硬刷新可还原；不覆盖 u9/u10 等既有种子。
>
> **身份联动**：在「演示场景」选择 **省级总代 · 已开通/已暂停** 后进入工作台，即以该域管理员身份打开；选择其它身份时工作台显示无权限占位。在工作台「设置 → 身份卡」可切换 **管理员 / 法定代表人 / 员工 / 团队成员本人**（本域 4 个身份），`preview.html` 与「我的」页同步显示同一身份；员工权限收窄（可发码 / 跟进 / 登记传凭证，不可签协议、查看总盘、全量导出）。

### 省级总代体系 · 合作工作台（9 个独立页）

> 入口 `pages/province-agent/uni/pages/home.html`；页间为真实链接（无 hash 路由），底部 tabbar 三主入口：工作台 / 消息 / 设置。「消息」统一跳转全局会话列表 `pages/message/index.html`，不再保留工作台独立消息中心页。

| # | 页面 | 路径 | 内容 |
|---|---|---|---|
| 1 | 工作台 | `pages/province-agent/uni/pages/home.html` | 身份条、财务卡（省代单盘）、待办、团队成员概览、邀请获客入口 |
| 2 | 经营与渠道 | `pages/province-agent/uni/pages/invite-code.html` | 按成员组织的渠道码卡、复制链接（话术库 + 推广渠道）、推广海报、作废与恢复 |
| 3 | 获客记录 | `pages/province-agent/uni/pages/invite-records.html` | 线索列表、筛选、跟进、阶段推进 |
| 4 | 获客转化 | `pages/province-agent/uni/pages/invite-stats.html` | 漏斗与转化数据 |
| 5 | 账目中心（省代） | `pages/province-agent/uni/pages/reconcile.html` | 交易金额与流水凭证只读统计（仅省代域） |
| 6 | 账目历史 | `pages/province-agent/uni/pages/reconcile-history.html` | 历史账单记录 |
| 7 | 专用设置 | `pages/province-agent/uni/pages/settings.html` | 身份卡、通知与规则设置 |
| 8 | 消息（会话列表） | `pages/message/index.html` | 平台与业务通知；省代工作台待办、系统通知同源并入本列表 |
| 9 | 团队管理 | `pages/province-agent/uni/pages/team.html` | 成员与权限 |

> 旧版 v3 工作台（`pages/province-agent/` 根目录下的 index/sub/tax-guide/recruit/apply/network/data-center/rules 等页面）已于 2026-10-28 归档移出仓库，仅 `v3/js/` 的场景与存储脚本仍被 uni 页面引用。

> 红线说明：独立合伙人返佣/提现、base/limited、招商加盟信息解锁（积分 49/39/29，加盟费由招商企业对公收取、平台不代收）、自身钱包等红线页仅作对照演示，不在合作工作台主路径内操作。

后台对照模板：`admin-fa/` 左上角角色切换按钮，在承接顾问 / 运营 / 平台管理 / 超管视角间切换（静态原型，不做真实鉴权）

---

## 目录结构

> 目录精简约定（2026-10-12）：本目录仅留存 **app demo** 与 **后台 demo** 的项目文件；
> 其余文件（报告 / 图表 / 截图 / 工具配置 / 旧版后台等）一律归档至
> `D:\Engchain3.0-archive\engchain-cleanup-20261012\`，后续更新 demo 时遵循同样规则。

```
Engchain3.0/
├── home.html              # 前端 App 首页
├── preview.html           # 原型总览入口（含演示场景切换器）
├── index.html             # 认证引导入口
├── showcase.html          # 全屏展示模式
├── 根目录 *.html          # 模块连线、身份权益、消息触达、埋点锚点等对照/对比表，由 preview.html 导航进入
│
├── admin-vue/             # 企微桌面 demo 源码（Vue3 SPA，views/components/store/router 分层，npm run dev 启动）
│   ├── src/               # 源码（仅企微五视图 + 客户联系侧边栏 + Mock）
│   └── ...
├── admin/                 # 企微 SPA 构建产物静态伺服副本（由 admin-vue/dist 同步，随仓库发布供 Pages 加载）
├── admin-fa/              # 后台对照模板（FastAdmin/ThinkPHP+Bootstrap 静态原型 L1，纯静态页面 + Mock，无后端）
├── platform-docs/         # 平台说明文档（自包含 HTML + 6 张 archify 图解）
│
├── pages/                 # 前端 App（169 个页面文件 / 63 个子目录，含 mp 小程序渠道页）
│   ├── auth/              # 登录/注册
│   ├── profile/           # 个人中心/认证/入驻
│   ├── supply/            # 供需发布/详情
│   ├── order/             # 订单列表/详情
│   ├── wallet/            # 钱包/充值/提现/积分
│   ├── distribution/      # 分销中心
│   ├── province-agent/    # 省代合作工作台（uni 13 页 + v3 脚本）
│   ├── mp/                # 轻量小程序渠道页（微信/抖音/小红书引流留资，访客态 + 归因参数透传）
│   └── ...
│
├── css/  assets/  vendor/ # 样式、静态资源、第三方库（液态玻璃两套实现）
│
└── js/                    # 数据层（核心）
    ├── data.js            # MOCK 种子数据（用户/企业/供需/定价）
    ├── stores.js          # Store 层（BalanceStore/AuthStore/EntryStore/RevenueStore...）
    ├── databus.js         # DataBus 总线（用户表/订单/审批状态机/storage 事件联动）
    ├── domain.js          # 业务域（Rebate 返佣引擎 / Ledger 平台账户）
    ├── delegates.js       # 委托服务（L1/L2/L3 流程 + ¥29.9 收银台）
    ├── detail.js          # 供需/建企买卖详情/解锁/权益回收
    └── common.js          # 通用工具（UI/格式化/事件）
```

> `serve_demo.py` / `启动演示.bat`、`style.json`、`.dsh/`、`ui-design-runs/` 均属本机工具与运行产物，已在 `.gitignore` 中排除（`*.py` 全局忽略，启动脚本单独排除），不随仓库发布。

---

## 数据层架构

```
data.js（种子数据）
    ↓
stores.js（Store 层：业务规则）
    ↓
databus.js（DataBus 总线：跨页通信 + storage 事件）
    ↓
domain.js / delegates.js / detail.js（业务域逻辑）
    ↓
各页面（渲染 + 交互）
```

### 核心 Store

| Store | 职责 | 存储 Key |
|---|---|---|
| BalanceStore | 钱包余额/冻结/流水 | engchain-balance |
| AuthStore | 实名认证状态 | engchain-auth |
| EntryStore | 入驻申请状态 | engchain-entry |
| CreditStore | 积分余额/流水 | engchain-credits |
| RevenueStore | 平台收入统计 | engchain-revenue |
| Rebate | 分销返佣引擎 | engchain-rebate-orders |

### DataBus 核心方法

```js
DataBus.users()           // 全部用户
DataBus.current()         // 当前登录用户
DataBus.orders()          // 全部订单
DataBus.supply()          // 全部供需单
DataBus.withdrawals()     // 全部提现申请
DataBus.messages()        // 全部平台消息
DataBus.stats()           // 平台统计（用户数/入驻数/订单量）
DataBus.orderCalc(amt)    // 订单计费口径（平台不抽佣，恒为 0）
```

---

## Phase 0 口径（重要）

本 Demo 处于 **Phase 0 · 纯信息撮合** 阶段：

- ✅ 平台只做信息匹配，**不碰交易资金**
- ✅ **不抽佣**（commission._phase0.tradingEnabled = false）
- ✅ **交易类收费与资金托管已下线**（不抽佣、不代收代付，mediation 模块已清理）
- ✅ 收入来源：企业认证（首次核验 ¥999 / 年度年审 ¥599/年）+ 入驻与续费 + 信息解锁（积分）+ 订阅与增值服务（破冰期认证与入驻减免为 ¥0，标准价照常展示）

---

## 已知限制

1. **后台对照模板**：`admin-fa/` 为 L1 静态原型，页面数据来自本地 Mock，审批通过/退回、结算发放等操作不回写真实后端，也不与 App 标签页实时联动
2. **浏览器缓存**：改 admin-vue 代码后需重新 `npm run build` 并同步 `admin/`，浏览器硬刷新（Ctrl+Shift+R）即可。

---

## 技术栈

- 纯 HTML/CSS/JS（无框架、无构建）
- localStorage 持久化
- storage 事件跨标签页联动
- GitHub 风格设计系统（CSS Variables）
- 响应式布局（侧边栏 + 主内容区）

---

*最后更新：2026-12-29*
