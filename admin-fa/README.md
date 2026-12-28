# admin-fa · 后台 FastAdmin 静态模板（L1）

## 定位
- 按 D3-b 另起的 FastAdmin 形态静态模板，承载后台全菜单组（11 组 57 项，含详情与撮合子页）。
- 本期 L1：静态 HTML + 静态 Mock，不跑 PHP/MySQL；数据在 `mock/`，样式/脚本在 `assets/`。
- 现有 `admin-vue/` 后台视图仅作对照参照，本期保留不删除；企微 `/wecom/*` 仍在 admin-vue SPA，不迁入本目录。

## 目录约定（对齐 FastAdmin）
```
admin-fa/
  index.html              # 壳：左侧权限菜单树 + 顶栏 + addtabs 多标签 + 面包屑 ribbon + 内容区
  后端骨架映射表.html      # 业务表 / 控制器 / 模型 / 视图 / JS / 菜单 / 权限节点 ↔ 页面字段对照
  pages/<组>/<页>.html    # 列表 / 表单 / 详情 / 看板页，57 个菜单项全部落地为业务视图
  assets/css/fa.css       # AdminLTE 风格共享样式
  assets/js/              # fa.app.js 壳路由 / fa.page.js 表格抽屉通用组件
  mock/*.json             # 静态种子：menu / 各业务台账与看板数据
```

## 已落地业务页（57 项，含详情与撖子页）
- 总览：待办中心、数据总览
- 运营中心：客户台账、跟进记录、审批中心、通知消息、供需条目、运营订单
- 营销中心：素材库、话术库、群发/朋友圈、首页动态、权益名额
- 撮合中心：需求画像、匹配建议、撮合订单、供方档案
- 用户与认证：用户台账、认证/入驻/企业主/注销/省代审核、代理确认、用户详情、转化漏斗
- 会员中心：续费管理
- 资金中心：钱包、充值、提现、积分台账、积分看板、发票、收入看板
- 分销中心：总览、计提台账、团队关系树、发放批次
- 风控合规：审计、合规规则、信用分、评价审核、客诉工单、风控日志
- 数据分析：运营分析、增长分析、私域看板
- 系统设置：定价、折扣、激励、返佣、推荐、阶段、赠予、角色权限、短语库

各页均含筛选、统计卡、行内操作（详情抽屉 / 确认弹窗 / 状态流转 / 跳转）与 Mock 种子数据；L2 按《后端骨架映射表》落地真实 ThinkPHP+MySQL。

## 菜单组（11 组，对齐 admin-vue 路由）
总览 todo/dashboard；运营中心 operations；营销中心 marketing；撮合中心 mediation；用户与认证 users；会员中心 membership；资金中心 finance；分销中心 distribution；风控合规 risk；数据分析 analytics；系统设置 system/settings。

## 边界
- 静态模板不解析 ThinkPHP `{:...}` 模板标签，统一出静态版呈现。
- 与企微 SPA 之间不伪造跨端回写；内部归因字段不进客户可见落地页。
- L2 可运行 ThinkPHP+MySQL 工程后置，环境（PHP≥7.4 / MySQL5.6–8.0 / Composer / 扩展 / Docker daemon）就绪后按骨架映射表落地。
