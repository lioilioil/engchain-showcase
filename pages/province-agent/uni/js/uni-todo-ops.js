/* ============================================================
   uni-todo-ops.js · 待办操作闭环（共享模块，版本 A2）
   工作台首页（uni-home）待办点击复用本模块；消息中心副本归档后仅首页调用。
   团队成员口径统一后，外部合作申请审批闭环已下线；
   账目中心为只读统计，不派生可操作待办。本模块保留空壳供调用方
   （待办点击）安全落空，不再承载任何审批 / 状态变更动作。
   依赖：window.V3.ui；Uni（uni-shared）由调用方注入。
   ============================================================ */
(function () {
  "use strict";

  /* 已无待办操作类型：合作申请审批闭环已下线。 */
  var TODO_META = {};

  function open(ctx, item, Uni) {
    var m = TODO_META[item && item.key];
    if (!m) return;
  }

  window.UniTodoOps = {
    TODO_META: TODO_META,
    open: open
  };
})();
