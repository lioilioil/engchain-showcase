# platform-docs

Engchain3.0 平台说明文档。目录内为自包含静态 HTML，浏览器直接打开即可阅读，无需构建。

## 文档清单

| 文件 | 内容 | 版本 |
|---|---|---|
| `engchain-user-system.html` | 用户体系与权限说明：身份、角色、特征、属性、数据结构、逻辑、权限、应用功能；内嵌 4 张交互图解 | v1.3 / 2026-11-07 |
| `engchain-money-model.html` | 金额与收费规则：线上/线下两层业务与资金边界、认证与入驻统一标准价、平台内收费科目、线下场景（委托·服务广场·招商·转让）、资金流转与渠道分账、运营与定价、40 项参数总表；内嵌 2 张图解（图 2-1 认证与入驻标准价结构、图 2-2 认证与入驻的资金路径） | v2.6 / 2026-11-26 |
| `identity-architecture.html` | 图解：用户身份架构 | — |
| `identity-lifecycle.html` | 图解：身份生命周期状态机 | — |
| `auth-entry-sequence.html` | 图解：认证与入驻时序 | — |
| `data-layer-architecture.html` | 图解：数据层架构 | — |
| `cert-phase-pricing.html` | 图解：认证与入驻标准价结构（第二章 图 2-1） | — |
| `cert-money-path.html` | 图解：认证与入驻的资金路径（第二章 图 2-2） | — |
| `fig-*.png` | 6 张图解的打印版位图（2400px 宽），供文档打印使用，屏幕上不显示 | — |

前 4 个图解文件由 `engchain-user-system.html` 以 iframe 引用，后 2 个由 `engchain-money-model.html` 引用；6 张 `fig-*-print.png` 与对应图解同名配对（如 `fig-cert-phase-pricing-print.png` ↔ `cert-phase-pricing.html`）。均须同目录存放：缺图解 HTML，屏幕上的图解区为空；缺 PNG，打印时的图页为空。

## 口径

- 文档只描述平台规则与逻辑，不描述前端原型的呈现特征。
- 平台业务分两层：线上信息撮合（不介入交易资金、不抽佣、不托管），线下委托与服务广场、招商加盟、建企转让（合同款在平台外结算，平台只收信息与顾问费用）。阅读金额文档时，凡"不碰交易资金"均指线上这一层。
- 金额、档位、比例均为系统当前配置参数，不是最终执行金额；最终定价与运营数据以公司正式确认为准。
- 平台规费标准价：企业入驻费建筑企业与中介/服务商企业**统一档**，一次性按次，实付 ¥2,998、挂牌原价 ¥6,998（划线展示，可无划线），无年度订阅与续费；企业认证 ¥498 首次核验（无划线价），年度年审 ¥599/年。首年认证费已含当年年审，次年起年审单独收取、单独列账、单独退。入驻/认证/年审费均可在平台运营台「认证年审」模块由后台调整（`FeeConfigStore` 覆盖层，回落 `MOCK.business.entryTypes` / `certification`），不留改前快照。认证费取价由 `ModeStore.certFee()` 给出，年审费由 `ModeStore.reviewFee()` 给出，入驻费由 `DataBus.entryFeeOf()` 给出，页面不直接读配置值。入驻与认证的破冰期减免已取消；`engchain-mode` / `breakin.endAt` 仅保留用于解锁首单限时价的阶段判断。省代工作台渠道对账页脚本链不加载 `stores.js`，由 `uni-shared.js` 自读 `MOCK.business` 标准价，口径同源。

## 版式、屏幕与打印

两份主文档共用同一套版式与交互层（暖白纸面、墨黑正文、衬线标题、直角细框），没有渐变胶囊与彩色标签。

- **A4 打印**：正文 `@page` 设为 A4、页边距 17/15/16mm；标题与表头不落在页尾，表格允许跨页但单行不劈开，`§12` 参数总表用固定列宽避免配置项被逐字符折断。打印时侧栏、工具栏、进度条、横滑提示全部隐藏。
- **图解打印**：6 张 archify 图解在打印时以同目录 `fig-*-print.png` 位图随正文一起输出，位置与阅读顺序不变、宽度占满正文栏，不再强制独占页或横向页；屏幕仍显示 iframe 交互版，位图只在打印态出现。位图由 `?embed=1&theme=light` 离屏 2 倍渲染、按内容裁边导出，2400px 宽。金额文档 20 页、用户文档 20 页。注意：正文栏宽约 170mm，宽幅图解（如 3.9:1 的标准价结构图）印出来子标签约 5pt，需要更大字号只能在打印预览里放大或单独看图解 HTML。
- **屏幕**：≥1280px 为侧栏目录 + 正文双栏；1024–1279px 侧栏收窄；≤1023px 侧栏收为抽屉（含章节筛选与关闭按钮）；≤767px 单栏，宽表横向滚动并显示滑动提示。
- **交互**：顶部阅读进度条、目录滚动高亮、章节锚点复制、正文字号 A−/A＋（记忆在同浏览器 `localStorage`）、PDF/打印按钮、回到顶部。

## 更新方式

工作副本位于 `D:\Engchain3.0-archive\engchain-user-system-doc-20261105\`，改稿在此完成后同步到本目录并提交：

```powershell
Copy-Item -LiteralPath "D:\Engchain3.0-archive\engchain-user-system-doc-20261105\engchain-user-system.html" -Destination "D:\Engchain3.0\platform-docs\" -Force
Copy-Item -LiteralPath "D:\Engchain3.0-archive\engchain-user-system-doc-20261105\engchain-money-model.html" -Destination "D:\Engchain3.0\platform-docs\" -Force
Copy-Item -LiteralPath "D:\Engchain3.0-archive\engchain-user-system-doc-20261105\cert-phase-pricing.html" -Destination "D:\Engchain3.0\platform-docs\" -Force
Copy-Item -LiteralPath "D:\Engchain3.0-archive\engchain-user-system-doc-20261105\cert-money-path.html" -Destination "D:\Engchain3.0\platform-docs\" -Force
Get-ChildItem -LiteralPath "D:\Engchain3.0-archive\engchain-user-system-doc-20261105" -Filter "fig-*-print.png" | Copy-Item -Destination "D:\Engchain3.0\platform-docs\" -Force
git -C D:\Engchain3.0 add platform-docs
git -C D:\Engchain3.0 commit -m "docs: 更新平台说明文档" -- platform-docs
git -C D:\Engchain3.0 push
```

只提交 `platform-docs` 路径，避免把工作区里其它未完成的改动一并提交。
