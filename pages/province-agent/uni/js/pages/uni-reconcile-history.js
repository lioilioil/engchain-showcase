/* ============================================================
   uni-reconcile-history.js · 历史账目记录（modes=['province']）
   按月倒序直排全部 hist 记录（无 .card 包裹）；行本身只读不可点，
   仅右侧 .hist-go 按钮（chev-r 16px，44×44 透明热区）触发弹窗；
   省代身份直排平台结算历史；页底居中悬浮「共 N 张」数量胶囊；
   弹窗内除既有键值外，附「明细账单文件卡」：
   拼装自包含 HTML 账单卷宗，Blob 真实生成 → 真实大小渲染 → 浏览器下载 → toast。
   2026-11-01：卷宗模板整体迁至 uni/js/uni-doc.js（window.UniDoc），
   本页与「账目中心 · 明细 → 对账单」共用同一份模板，不再各维护一套。
   S1 铁律：全页仅 `var V = Uni.stateVariantFor(STATE_VARIANTS, ctx.identity);` 一行身份分支。
   ============================================================ */
(function () {
  "use strict";
  var ui = window.V3.ui;
  var Doc = window.UniDoc;

  /* 本页纯查看 + 下载取证，不锁任何动作；各身份同权（查看与下载本就不区分角色）。 */
  var STATE_VARIANTS = {
    admin: { label: "省级总代 · 管理员", locked: false, note: null },
    legal_rep: { label: "省级总代 · 法定代表人", locked: false, note: null },
    staff: { label: "省级总代 · 员工", locked: false, note: null },
    partner: { label: "团队成员 · 本人", locked: true, note: "团队成员仅可查看本人名下线索。" }
  };

  /* ---------- 弹窗：模板统一走 uni-doc.js（三处入口同一张单） ---------- */
  function openSheet(h, ctx, Uni) {
    Doc.openSheet(ctx, h, Uni, { more: null });
  }

  /* ---------- 唯一渲染路径 ---------- */
  function mount(el, ctx, Uni) {
    var nid = Uni.normalizeIdentity(ctx.identity);
    /* 本部历史账目仅管理员 / 法定代表人可查看；员工与团队成员不展示总盘历史流水。 */
    if (nid === "staff" || nid === "partner") {
      el.innerHTML =
        '<div class="empty-state" style="padding:64px 24px">' +
        Uni.emptyHtml("本部历史账目不对当前角色开放",
          (nid === "partner" ? "团队成员" : "员工") + "仅可查看本人名下线索；本部历史账目由管理员、法定代表人查看。",
          "lock") +
        "</div>";
      return;
    }

    var V = Uni.stateVariantFor(STATE_VARIANTS, ctx.identity);

    /* hist 按 month 倒序直排（仅平台结算记录） */
    var all = (ctx.s.hist || []).filter(function (h) {
      return (h.type || "platform") === "platform";
    }).slice().sort(function (a, b) {
      return a.month === b.month ? 0 : (a.month < b.month ? 1 : -1);
    });

    /* 空态（empty 场景 hist 播种为 []） */
    if (!all.length) {
      el.innerHTML = Uni.emptyHtml("暂无历史账目记录",
        "月度账单出账后生成账目记录，届时可在此查看与下载明细卷宗。", "history");
      return;
    }

    function render() {
      var hist = all;
      var body = "";

      if (!hist.length) {
        body = '<section class="uh-sec"><div class="card">' + Uni.emptyHtml("暂无与平台账目记录", "月度账单出账后生成账目记录，届时可在此查看与下载明细卷宗。", "history") + '</div></section>';
      } else {
        var rows = hist.map(function (h, i) {
          var tl = Doc.typeLabel(h);
          var rowT = ui.money(h.amount);
          return '<div class="uc-histrow" role="group" aria-label="' + ui.esc(h.month + " " + tl + " 账目记录") + '">' +
            '<span class="m">' + ui.esc(h.month) + '</span>' +
            '<span class="t">' + rowT + '</span>' +
            '<button type="button" class="arr hist-go" data-hist-go="' + i + '" aria-label="查看 ' +
            ui.esc(h.month + " " + tl) + " 账目记录" + '">' +
            ui.icon("chev-r", 16) + '</button>' +
            '</div>';
        }).join("");
        body = '<section class="uh-sec" style="padding-bottom:84px"><div class="uc-hist">' + rows + '</div></section>' +
          '<div class="uc-histcnt" role="status" aria-label="账目记录数量">共 <b>' + hist.length + '</b> 张</div>';
      }

      el.innerHTML = body;

      /* 事件绑定：行是 div 无点击行为；仅 .hist-go 按钮可点（弹窗） */
      el.querySelectorAll("[data-hist-go]").forEach(function (n) {
        n.addEventListener("click", function () {
          openSheet(hist[Number(n.getAttribute("data-hist-go"))], ctx, Uni);
        });
      });
    }

    render();
  }

  window.Uni.register({
    view: "uni-reconcile-history",
    route: "reconcile-history.html",
    modes: ["province"],
    STATE_VARIANTS: STATE_VARIANTS,
    mount: mount
  });
})();
