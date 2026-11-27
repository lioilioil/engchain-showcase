# Engchain3.0 Deck · 演示幻灯片

## 启动

确保 `D:\Engchain3.0` 下已起静态服务器（通常是 `python -m http.server 8767`），然后浏览器打开：

```
http://127.0.0.1:8767/deck/
```

> ⚠️ 必须 http 协议打开，不要 file:// 双击。iframe 内 demo 依赖 localStorage 与相对资源。

## 键盘

| 键 | 行为 |
|---|---|
| → / Space | 下一页 |
| ← | 上一页 |
| F | 全屏 |
| O | 概览 |
| 1-9 | 跳章节 |
| . | 暂停/继续自动巡游 |
| R | 重置当前 iframe |
| Esc | 关弹窗 |

## 当前状态

**M2 样板阶段**：已完成 5 页样板（封面 / 身份架构 iframe / 数字计数页 / Tab 对比页 / 省代巡游页），等待用户确认风格后批量生产 75 页。

## 打印 PDF

浏览器打开后地址栏加 `?print-pdf`，Ctrl+P 保存为 PDF，A4 横版。
