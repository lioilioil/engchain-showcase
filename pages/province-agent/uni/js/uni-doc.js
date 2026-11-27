/* ============================================================
   uni-doc.js · 账单卷宗唯一真源（共享模块，无 DOM 副作用）
   原属 uni-reconcile-history.js，2026-11-01 抽离：
     历史账目记录页（openSheet 弹窗 + 下载）与账目中心明细页
     （对账单行 → 单据弹窗 + 下载）共用同一套卷宗模板，
     禁止各自维护第二份 HTML 模板（两份模板必然漂移成两个真值）。
   本卷宗仅作交易金额与流水凭证的只读统计展示，不展示待确认 /
   有异议 / 已平账等成交状态，也不提供任何状态变更与确认操作。
   暴露 window.UniDoc：
     resolve(ctx, h)        历史月 → {calcId, detail, eligibleBase, regs, stmt}
     build(h, ctx, d)       拼接自包含单文件 HTML 卷宗
     fileCard(h, ctx)       → { html, blob, fname, kb } 文件卡 + 下载物料
     bindDownload(el, doc, Uni)  绑定 [data-dl-file] 下载
     fileName / typeLabel / billLine / fmt
   ============================================================ */
(function () {
  "use strict";
  var ui = window.V3.ui;

  var METHOD = { bank: "对公转账", wechat: "微信/支付宝", cash: "现金", other: "其他" };
  var ITEM_LABEL = { cert: "企业认证", entry: "企业入驻", unlock: "线索解锁", order: "供需订单" };

  /* ---------- 文案与小工具 ---------- */
  function typeLabel(h) {
    return "平台→省代";
  }
  function billLine(h) {
    return "平台分润账单";
  }
  function fileName(h) {
    return "账单明细_" + h.month + "_" + billLine(h) + ".html";
  }
  function fmt(n) {
    return "¥" + Number(n || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtNow() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function itemLb(it) { return ITEM_LABEL[it] || "其他付费"; }
  function sumReg(regs) {
    var t = 0;
    regs.forEach(function (r) { t += Number(r.amount || 0); });
    return t;
  }
  function stNoOf(regs) {
    for (var i = 0; i < regs.length; i++) {
      var v = regs[i].vouchers && regs[i].vouchers[0] && regs[i].vouchers[0].meta;
      if (v && v.purpose) { var m = /(ST-[0-9A-Za-z-]+)/.exec(v.purpose); if (m) return m[1]; }
    }
    return null;
  }

  /* ---------- 数据映射（产品方案 4.5；按种子数据形态自动适配，无身份分支）
     付款登记池：payRegs1。
     历史月 → calcId 固定对应：当月(2026-10)直接取 calc1 对象；
     2026-09 省代无 calc → 固定 c0-l1（detail 缺失走兜底 A）。
     2026-08 无任何登记/明细数据 → 空态。 */
  function resolve(ctx, h) {
    var s = ctx.s;
    var pool = Array.isArray(s.payRegs1) ? s.payRegs1 : (s.payRegs || []);
    var calcId = null, detail = null, eligibleBase = null;
    if (h.month === "2026-10") {
      if (s.calc1) {
        calcId = s.calc1.id; detail = s.calc1.detail; eligibleBase = s.calc1.eligibleBase;
      } else if (Array.isArray(s.calc)) {
        var c = s.calc.filter(function (x) { return x.month === h.month; })[0];
        if (c) { calcId = c.id; detail = c.detail; eligibleBase = c.eligibleBase; }
      }
    } else if (h.month === "2026-09") {
      calcId = "c0-l1";
      if (Array.isArray(s.calc)) {
        var c0 = s.calc.filter(function (x) { return x.month === h.month; })[0];
        if (c0) { calcId = c0.id; detail = c0.detail; eligibleBase = c0.eligibleBase; }
      }
    }
    var regs = calcId ? pool.filter(function (r) { return r.calcId === calcId && r.status !== "void"; }) : [];
    var stmt = calcId ? (s.statements || []).filter(function (x) { return x.calcId === calcId; })[0] || null : null;
    return { calcId: calcId, detail: detail, eligibleBase: eligibleBase, regs: regs, stmt: stmt };
  }

  /* ---------- 下载卷宗：内联样式（UI 规范 4.2 色板硬编码 light + dark 两套，唯一例外） ---------- */
  var DOC_CSS = [
    ":root{",
    "--bg:#F4F2EE;--bg-card:#FFFFFF;--bg-subtle:#EDEAE3;--bg-inset:#E4E1DA;",
    "--text-1:#161616;--text-2:#4A4A4A;--text-3:#7A7A7A;",
    "--line:rgba(22,22,22,.07);--line-strong:rgba(22,22,22,.12);",
    "--primary:#B08A3C;--primary-dim:#7A5C1E;--primary-soft:rgba(176,138,60,.12);",
    "--success:#2B6B4F;--success-soft:rgba(43,107,79,.12);",
    "--warning:#C0442A;--warning-ink:#A8321C;--warning-soft:rgba(192,68,42,.14);",
    "--danger:#B3261E;--error-soft:rgba(179,38,30,.10);",
    "}",
    "@media (prefers-color-scheme: dark){:root{",
    "--bg:#0E0E0E;--bg-card:#1C1C1E;--bg-subtle:#2A2A2C;--bg-inset:#2A2A2C;",
    "--text-1:#F2F0EC;--text-2:#B9B5AD;--text-3:#7A7A7A;",
    "--line:rgba(255,255,255,.10);--line-strong:rgba(255,255,255,.16);",
    "--primary:#C9A45C;--primary-dim:#E0BE80;--primary-soft:rgba(201,164,92,.14);",
    "--success:#52B788;--success-soft:rgba(82,183,136,.16);",
    "--warning:#F0907A;--warning-ink:#F0907A;--warning-soft:rgba(240,144,122,.18);",
    "--danger:#F28B82;--error-soft:rgba(242,139,130,.16);",
    "}}",
    "body{font-family:'PingFang SC','Barlow','Hiragino Sans GB','Microsoft YaHei',sans-serif;background:var(--bg);color:var(--text-1);margin:0;-webkit-font-smoothing:antialiased;}",
    ".doc{max-width:640px;margin:0 auto;padding:32px 20px 48px;}",
    ".doc-eyebrow{font-size:12px;font-weight:600;letter-spacing:.08em;color:var(--text-3);}",
    ".doc-head h1{font-size:24px;font-weight:700;letter-spacing:-.01em;margin:8px 0 10px;}",
    ".doc-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:12px;color:var(--text-3);margin-top:10px;}",
    ".doc-bignum{font-size:32px;font-weight:800;margin-top:14px;font-variant-numeric:tabular-nums;}",
    ".sec{margin-top:26px;}",
    ".sec-t{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;margin:0 0 10px;}",
    ".sec-t::before{content:'';width:3px;height:13px;background:var(--primary);border-radius:1px;}",
    ".sum{padding:12px 14px;background:var(--bg-subtle);border:1px solid var(--line);border-radius:11px;}",
    ".sum-row{display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-size:13px;color:var(--text-3);}",
    ".sum-row b{font-size:15px;font-weight:800;color:var(--text-1);font-variant-numeric:tabular-nums;}",
    ".t-ok{color:var(--success);}",
    ".t-no{color:var(--warning-ink);}",
    ".dl-item{display:flex;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);}",
    ".dl-item:last-child{border-bottom:0;}",
    ".dl-item .amt{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;flex:none;}",
    ".dl-info{flex:1;min-width:0;}",
    ".dl-nm{font-size:14px;font-weight:600;}",
    ".dl-od{font-size:11px;color:var(--text-3);margin-top:2px;}",
    ".dl-tag{display:inline-block;font-size:10px;color:var(--primary-dim);background:var(--primary-soft);border-radius:6px;padding:1px 6px;margin-right:4px;}",
    ".dl-total{display:flex;justify-content:space-between;padding:8px 0;font-size:12px;color:var(--text-3);border-top:1px solid var(--line-strong);}",
    ".dl-total b{color:var(--text-1);font-weight:700;}",
    ".note{font-size:12px;color:var(--text-3);line-height:1.6;padding:10px 12px;background:var(--bg-subtle);border:1px solid var(--line);border-radius:11px;}",
    ".dl-reg{padding:11px 0;border-bottom:1px solid var(--line);}",
    ".dl-reg:last-child{border-bottom:0;}",
    ".dl-reg__hd{display:flex;align-items:center;gap:8px;}",
    ".dl-reg__amt{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;}",
    ".dl-reg__meta{font-size:12px;color:var(--text-3);margin-top:3px;}",
    ".dl-vc{margin-top:8px;border-top:1px dashed var(--line-strong);padding-top:8px;}",
    ".dl-vc__bank{font-size:12px;font-weight:600;color:var(--text-2);margin-bottom:4px;}",
    ".dl-vc__row{display:flex;justify-content:space-between;gap:12px;padding:5px 0;font-size:12px;border-bottom:1px solid var(--line);}",
    ".dl-vc__row:last-child{border-bottom:0;}",
    ".dl-vc__row .k{color:var(--text-3);flex:none;}",
    ".dl-vc__row .v{color:var(--text-1);font-weight:600;text-align:right;}",
    ".concl{font-size:13px;line-height:1.8;color:var(--text-2);}",
    ".doc-foot{font-size:11px;color:var(--text-3);text-align:center;margin-top:40px;}",
    "@media print{body{background:#fff;color:#000;}.doc{max-width:none;padding:0;}.sec{break-inside:avoid;}}"
  ].join("");

  function vcRow(k, v) {
    return '<div class="dl-vc__row"><span class="k">' + k + '</span><span class="v">' + ui.esc(v || "—") + '</span></div>';
  }

  /* ---------- 结论段（纯金额口径，数字如实计算） ---------- */
  function conclText(h, d) {
    var line = billLine(h);
    var regSum = sumReg(d.regs);
    var diff = h.amount - regSum;
    var p = [h.month + " " + line + " 账单金额 " + fmt(h.amount) + "，已登记流水合计 " +
      (d.regs.length ? fmt(regSum) : "—") + "（" + d.regs.length + " 笔）。"];
    if (d.regs.length) {
      if (Math.abs(diff) < 0.005) p.push("账单金额与已登记流水一致。");
      else if (diff > 0) p.push("账单与已登记流水之间仍有差额 " + fmt(diff) + "。");
      else p.push("登记总额超过账单 " + fmt(-diff) + "，超登部分不计入账单构成。");
    }
    p.push("本卷宗仅作金额与凭证留痕参考。");
    return p.join("");
  }

  /* ---------- 明细账单卷宗 HTML（自包含单文件） ---------- */
  function build(h, ctx, d) {
    var s = ctx.s;
    var line = billLine(h);
    var now = fmtNow();
    var entity = (s.profile && s.profile.name) || "";

    var regs = d.regs;
    var regSum = sumReg(regs);
    var diff = h.amount - regSum;

    function srow(k, v, c) {
      return '<div class="sum-row"><span>' + k + '</span><b' + (c ? ' class="' + c + '"' : "") + '>' + v + '</b></div>';
    }
    var sumHtml = '<div class="sum">' +
      srow("账单金额", fmt(h.amount)) +
      srow("已登记合计", regs.length ? fmt(regSum) : "—") +
      srow("当前差异", regs.length ? fmt(diff) : "—", regs.length ? (Math.abs(diff) < 0.005 ? "t-ok" : "t-no") : "") +
      '</div>';

    /* 逐笔消费明细（有 detail 展示；province 2026-09 无 → 兜底 A 提示条） */
    var detailSec = "";
    if (d.detail && d.detail.length) {
      var rows = d.detail.map(function (it) {
        return '<div class="dl-item"><span class="amt">' + fmt(it.amount) + '</span>' +
          '<span class="dl-info"><span class="dl-nm">' + ui.esc(it.user) + '</span>' +
          '<span class="dl-od"><span class="dl-tag">' + itemLb(it.item) + '</span>' +
          ui.esc(it.order) + ' · ' + ui.esc(it.date) + '</span></span></div>';
      }).join("");
      var detSum = d.detail.reduce(function (a, it) { return a + Number(it.amount || 0); }, 0);
      detailSec = '<section class="sec"><h2 class="sec-t">逐笔消费明细</h2>' + rows +
        '<div class="dl-total"><span>逐笔合计（' + d.detail.length + ' 笔）</span><b>' + fmt(detSum) + '</b></div>' +
        (d.eligibleBase ? '<div class="dl-total"><span>合格消费基数</span><b>' + fmt(d.eligibleBase) + '</b></div>' : "") +
        '</section>';
    } else {
      detailSec = '<section class="sec"><h2 class="sec-t">逐笔消费明细</h2>' +
        '<div class="note">该月逐笔消费明细未留存；本卷宗以付款登记与银行电子回单为依据。</div></section>';
    }

    /* 付款登记与凭证留痕（无登记 → 兜底 B） */
    var regSec = "";
    if (!regs.length) {
      regSec = '<section class="sec"><h2 class="sec-t">付款登记与凭证留痕</h2>' +
        '<div class="note">该月无付款登记记录</div></section>';
    } else {
      var rr = regs.map(function (r) {
        var g = '<div class="dl-reg"><div class="dl-reg__hd">' +
          '<span class="dl-reg__amt">' + fmt(r.amount) + '</span></div>' +
          '<div class="dl-reg__meta">' + (METHOD[r.method] || r.method) + " · " + ui.esc(r.date) +
          ' · 登记人 ' + ui.esc(r.registeredBy || "") + '</div>';
        /* 兜底 D：有 vouchers.meta 才展开回单要素，不虚构流水号 */
        if (r.vouchers && r.vouchers[0] && r.vouchers[0].meta) {
          var m = r.vouchers[0].meta;
          g += '<div class="dl-vc"><div class="dl-vc__bank">' + ui.esc(m.bank || "银行") + ' · 电子转账回单</div>' +
            vcRow("银行", m.bank) + vcRow("交易流水号", m.bankNo) + vcRow("付款方", m.payer) +
            vcRow("收款方", m.payee) + vcRow("转账用途", m.purpose) + vcRow("交易时间", m.at) +
            vcRow("经办人", m.by) + vcRow("金额大写", m.amountCn) + '</div>';
        }
        return g + '</div>';
      }).join("");
      regSec = '<section class="sec"><h2 class="sec-t">付款登记与凭证留痕</h2>' + rr + '</section>';
    }

    var concl = conclText(h, d);

    return '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + ui.esc(h.month + " " + line + " · 账单明细") + '</title>\n' +
      '<style>' + DOC_CSS + '</style>\n</head>\n<body>\n<div class="doc">\n' +
      '<header class="doc-head">' +
      '<div class="doc-eyebrow">ENGCHAIN 合作工作台 · 账单明细卷宗</div>' +
      '<h1>' + ui.esc(h.month + " " + line) + '</h1>' +
      '<div class="doc-meta">' +
      '<span>出账日：' + ui.esc(h.issueAt || "—") + '</span>' +
      '<span>账期截止：' + ui.esc(h.dueAt || "—") + '</span>' +
      '<span>出具时间：' + ui.esc(now) + '</span>' +
      '<span>企业主体：' + ui.esc(entity) + '</span>' +
      '</div>' +
      '<div class="doc-bignum">' + fmt(h.amount) + '</div>' +
      '</header>' +
      '<section class="sec"><h2 class="sec-t">账目概要</h2>' + sumHtml + '</section>' +
      detailSec + regSec +
      '<section class="sec"><h2 class="sec-t">结论</h2><p class="concl">' + ui.esc(concl) + '</p></section>' +
      '<footer class="doc-foot">本文件由合作工作台于 ' + ui.esc(now) + ' 自动生成，仅作金额与凭证留痕参考；数据口径以平台月度合格消费账单为准。</footer>' +
      '</div>\n</body>\n</html>';
  }

  /* ---------- 文件卡（生成文件 → Blob 真实大小 → 渲染 meta，不编造固定值） ---------- */
  function fileCard(h, ctx) {
    var data = resolve(ctx, h);
    var html = build(h, ctx, data);
    var blob = new Blob([html], { type: "text/html;charset=utf-8" });
    var fname = fileName(h);
    return {
      data: data, blob: blob, fname: fname, kb: (blob.size / 1024).toFixed(1),
      html: '<div class="dl-file">' +
        '<div class="dl-file__row">' +
        '<span class="dl-file__ic">' + ui.icon("file", 22) + '</span>' +
        '<div class="dl-file__info">' +
        '<div class="dl-file__nm">' + ui.esc(fname) + '</div>' +
        '<div class="dl-file__meta">HTML 网页 · 约 ' + (blob.size / 1024).toFixed(1) + ' KB</div>' +
        '</div></div>' +
        '<button type="button" class="btn btn-primary btn-sm btn-block" data-dl-file>' +
        ui.icon("download", 15) + ' 下载明细账单文件</button>' +
        '</div>'
    };
  }

  function bindDownload(el, doc, Uni) {
    var btn = el.querySelector("[data-dl-file]");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var url = URL.createObjectURL(doc.blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = doc.fname;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 0);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      if (Uni && Uni.toast) Uni.toast("已开始下载明细账单文件", "ok");
    });
  }

  /* ---------- 单据弹窗（账目中心明细 / 账目历史共用） ----------
     opt.more = { t: "全部账期", on: function () {} } → 右下角附加跳转按钮 */
  function openSheet(ctx, h, Uni, opt) {
    opt = opt || {};
    var d = resolve(ctx, h);
    var doc = fileCard(h, ctx);
    var regSum = sumReg(d.regs);
    function row(k, v) {
      return '<div class="uh-kv"><span class="k">' + k + '</span><span class="v">' + v + "</span></div>";
    }
    var body =
      '<div class="uh-finhead" style="margin:2px 0 0"><span class="uh-eyebrow">' +
      ui.esc(typeLabel(h) + " · " + h.month) + '</span></div>' +
      '<div class="uh-bignum">' + ui.moneyD(h.amount) + "</div>" +
      '<div class="uh-sechead" style="margin:18px 0 2px"><span class="lbl">账单信息</span></div>' +
      row("出账日", ui.esc(h.issueAt || "—")) +
      row("账期截止", ui.esc(h.dueAt || "—")) +
      '<div class="uh-sechead" style="margin:18px 0 2px"><span class="lbl">账单摘要</span></div>' +
      row("账单金额", ui.money(h.amount)) +
      row("已登记合计", d.regs.length ? ui.money(regSum) : "—") +
      row("当前差异", d.regs.length ? ui.money(h.amount - regSum) : "—") +
      '<div class="uh-sechead" style="margin:18px 0 2px"><span class="lbl">账单文件</span></div>' +
      doc.html;
    var foot = [{ t: "关闭", kind: "ghost" }];
    if (opt.more) foot.push({ t: opt.more.t, kind: "primary", onClick: opt.more.on });
    var ov = Uni.center({ title: "账单 · " + h.month, body: body, footer: foot });
    bindDownload(ov, doc, Uni);
    return ov;
  }

  window.UniDoc = {
    METHOD: METHOD, ITEM_LABEL: ITEM_LABEL,
    typeLabel: typeLabel, billLine: billLine, fileName: fileName, fmt: fmt, sumReg: sumReg,
    resolve: resolve, build: build, fileCard: fileCard, bindDownload: bindDownload,
    openSheet: openSheet
  };
})();
