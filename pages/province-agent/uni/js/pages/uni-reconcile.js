/* ============================================================
   uni-reconcile.js · 账目中心（省代，modes=['province']）
   ------------------------------------------------------------
   信息架构：吸顶「账目分组（我与平台）」
   + 视图分段（概览 / 明细 / 分析），仅作交易金额与流水的统计展示，
   不执行登记、确认、异议、冲销、平账等任何成交状态变更操作。

   概览：账期账单金额 + 金额构成（已登记 / 未登记差额 / 超登）+ 口径公式 + 本月流水
   明细：按月分组登记流水 + 凭证回单查看 + 对账单档案 + 账目历史入口
   分析：金额构成说明 + 登记覆盖率 + 距截止日期 + 月度金额对照

   财务口径（本页唯一计算源 bandModel，按金额汇总，不做成交状态分桶）：
     bill      账单金额（合格消费 × 分成比例）
     regSum    已登记流水合计（不含作废 void）
     overReg   超登 = max(regSum − bill, 0)
     gap       未登记差额 = max(bill − regSum, 0)
     prevReg   历史账期登记金额合计（月度对照）
   说明：本页不展示待确认 / 有异议 / 已平账等成交状态，也不提供对应操作入口。
   ============================================================ */
(function () {
  "use strict";
  var store = window.V3.store, ui = window.V3.ui, Uni = window.Uni;

  var METHOD = { bank: "对公转账", wechat: "微信/支付宝", cash: "现金", other: "其他" };

  var LAYER = {
    "1": { no: "分组01", dir: "平台 → 省代", short: "我与平台" }
  };
  var VIEWS = [{ k: "check", t: "概览" }, { k: "list", t: "明细" }, { k: "insight", t: "分析" }];
  var STATUS_NOTE = {
    suspended: "当前合作状态为「已暂停」，账目记录与凭证仍可查看。",
    terminated: "当前合作状态为「已终止」，账目记录转为归档只读。"
  };
  /* 演示当日：与 store 种子时间线保持一致（真机接入后取系统时间）。 */
  var DEMO_TODAY = "2026-10-27";

  /* ---------- 文件级视图状态（重挂载后保持所在视图） ---------- */
  var _view = "check";
  var _focusPending = true;

  /* ============================================================
     一、时间与金额工具
     ============================================================ */
  function d0(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  /* 距今（演示当日）多少天：正数=已过去，负数=尚未到 */
  function daysSince(s) {
    var a = d0(s), b = d0(DEMO_TODAY);
    if (!a || !b) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }
  function daysTo(s) { return daysSince(s) === null ? null : -daysSince(s); }
  function mmdd(s) { return s ? String(s).slice(5, 10) : ""; }
  function monthOf(r) { return String((r && r.date) || "").slice(0, 7); }

  /* ============================================================
     二、身份变体（全页只读；保留变体结构以兼容工作台注册契约）
     ============================================================ */
  var STATE_VARIANTS = {
    admin: {
      label: "省级总代 · 管理员",
      data: function () { return { note: null }; },
      entries: [], perms: {}, badges: {}, empty: {},
      lockedNote: "账目中心为只读统计视图，不执行任何账务操作"
    },
    legal_rep: {
      label: "省级总代 · 法定代表人",
      data: function () {
        return { note: "法定代表人视角：可查看全部账目记录、凭证与历史档案，不执行任何账务操作。" };
      },
      entries: [], perms: {}, badges: {}, empty: {},
      lockedNote: "法定代表人角色为只读视图"
    },
    staff: {
      label: "省级总代 · 员工",
      data: function () {
        return { note: "员工视角：账目记录与凭证仅可查看，不执行任何账务操作。" };
      },
      entries: [], perms: {}, badges: {}, empty: {},
      lockedNote: "账目中心为只读视图"
    },
    partner: {
      label: "团队成员 · 本人",
      data: function () {
        return { note: "团队成员仅可查看本人名下线索，本部总盘账不对本人开放。" };
      },
      entries: [], perms: {}, badges: {}, empty: {},
      lockedNote: "受限视图"
    }
  };

  /* ============================================================
     三、账目模型（全页唯一计算源，仅汇总金额，不派生成交状态）
     ============================================================ */
  function bandModel(ctx) {
    var s = ctx.s || {};
    var layer = "1";
    var calc = s.calc1 ||
      { id: "c1-l1", month: "", calcAmount: 0, detail: [] };
    var regs = s.payRegs1 || [];
    var stmts = (s.statements || []).slice();

    var cur = regs.filter(function (r) { return r.calcId === calc.id; });
    var hist = regs.filter(function (r) { return r.calcId !== calc.id; });

    var bill = Number(calc.calcAmount || 0);
    var regSum = 0;
    cur.forEach(function (r) {
      if (r.status === "void") return;
      regSum += Number(r.amount || 0);
    });
    var overReg = Math.max(regSum - bill, 0);
    var gap = Math.max(bill - regSum, 0);

    var remain = daysTo(calc.dueAt);
    var isEmpty = bill <= 0 && !cur.length;

    /* 历史账期登记金额合计（月度对照） */
    var prevReg = 0;
    hist.forEach(function (r) { if (r.status !== "void") prevReg += Number(r.amount || 0); });

    return {
      layer: layer, L: LAYER[layer], calc: calc, stmts: stmts,
      cur: cur, hist: hist, detail: calc.detail || [],
      bill: bill, regSum: regSum,
      overReg: overReg, gap: gap,
      remain: remain, isEmpty: isEmpty, prevReg: prevReg
    };
  }

  /* ============================================================
     四、通用片段
     ============================================================ */
  function sechead(lbl, right, tight) {
    return '<div class="uh-sechead" style="margin:' + (tight ? "2px 0 10px" : "0 0 12px") + '">' +
      '<span class="lbl">' + lbl + "</span>" +
      (right ? '<span style="display:flex;align-items:center;gap:8px">' + right + "</span>" : "") +
      "</div>";
  }
  function kv(k, v, tone, tail) {
    return '<div class="uh-kv"><span class="k">' + k + (tail ? "<em>" + tail + "</em>" : "") + "</span>" +
      '<span class="v' + (tone ? " v--" + tone : "") + '">' + v + "</span></div>";
  }
  function dueBox(tone, ic, text) {
    return '<div class="ur-due ur-due--' + tone + '">' + ui.icon(ic, 14) + "<span>" + ui.esc(text) + "</span></div>";
  }
  function pct(a, b) { return (Math.round((b ? a / b : 0) * 1000) / 10) + "%"; }

  /* ============================================================
     五、吸顶导航（分组切换 + 视图分段）
     ============================================================ */
  function navHtml(b1) {
    return '<section class="ur-nav">' +
      '<div class="ur-views" role="tablist" aria-label="视图">' +
      VIEWS.map(function (v) {
        var on = _view === v.k;
        return '<button type="button" role="tab" aria-selected="' + on + '" class="ur-view' + (on ? " is-on" : "") +
          '" data-view="' + v.k + '">' + v.t + "</button>";
      }).join("") +
      '<i class="ur-ink" aria-hidden="true"></i></div></section>';
  }

  /* ============================================================
     六、概览视图 · 账目金额带
     ============================================================ */
  function heroHtml(bm) {
    var h = '<section class="card uh-sec ur-hero" data-band="' + bm.layer + '">' +
      '<div class="ur-hero__top">' +
      '<span class="ur-tier ur-tier--in">' + bm.L.dir + "</span>" +
      '<span class="ur-hero__mon">' + ui.esc(bm.calc.month || "—") + " 账期</span>" +
      "</div>" +
      (bm.isEmpty ? '<div class="ur-hero__lab">本月未出账</div>'
        : '<div class="ur-hero__lab">账单金额<span class="ur-hero__hint">合格消费 × 分成比例</span></div>') +
      '<div class="uh-bignum" data-count="' + bm.bill + '">' + ui.moneyD(0) + "</div>";

    if (!bm.isEmpty) {
      var denom = Math.max(bm.bill, bm.regSum) || 1;
      if (bm.bill > 0) {
        var segs = [];
        if (bm.regSum) segs.push(["ok", bm.regSum]);
        if (bm.gap) segs.push(["gap", bm.gap]);
        h += '<div class="ur-comp">' + segs.map(function (x, i) {
          return '<i class="ur-comp__seg ur-comp__s--' + x[0] + '" data-w="' + pct(x[1], denom) +
            '" style="transition-delay:' + (80 + i * 90) + 'ms"></i>';
        }).join("") + (bm.overReg > 0
          ? '<i class="ur-comp__mark" style="left:' + pct(bm.bill, denom) + '"></i>' : "") + "</div>";
      }

      var kids = brk("ok", "已登记流水", bm.regSum, denom, bm.cur.filter(function (r) { return r.status !== "void"; }).length + " 笔");
      if (bm.gap) kids += brk("gap", "未登记差额", bm.gap, denom, "");
      h += '<div class="ur-brk">' + brk("bill", "账单金额", bm.bill, denom, "", " is-base", "基准") +
        '<div class="ur-brk__kids">' + kids + "</div>" +
        (bm.overReg ? '<div class="ur-brk__over">' + ui.icon("alert-circle", 13) +
          "<span>超登 " + ui.money(bm.overReg) + " · 不计入账单构成</span></div>" : "") +
        "</div>";
      h += dueHtml(bm);
      h += lifeHtml(bm);
    }
    return h + "</section>";
  }

  /* 分解行：色点（与构成条同色）+ 名称（附笔数）+ 占比 + 金额 */
  function brk(tone, k, v, denom, tail, extra, pctTxt) {
    var vc = tone === "ok" ? " v--ok" : tone === "gap" ? "" : "";
    return '<div class="ur-brk__row' + (extra || "") + '">' +
      '<i class="ur-brk__dot is-' + tone + '"></i>' +
      '<span class="ur-brk__k">' + k + (tail ? "<em>" + tail + "</em>" : "") + "</span>" +
      '<span class="ur-brk__pct">' + (pctTxt || pct(v, denom)) + "</span>" +
      '<span class="ur-brk__v' + vc + '">' + ui.money(v) + "</span></div>";
  }

  function dueHtml(bm) {
    if (bm.isEmpty) return "";
    var d = bm.remain;
    if (d === null) return "";
    if (d <= 2) return dueBox("warn", "clock", "距出账截止 " + mmdd(bm.calc.dueAt) + " 仅剩 " + d + " 天");
    return dueBox("ok", "clock", "出账截止 " + mmdd(bm.calc.dueAt) + " · 剩余 " + d + " 天");
  }

  /* 账目进度轴：出账 → 登记（各带日期，当前节点高亮） */
  function lifeHtml(bm) {
    var regDate = "";
    bm.cur.forEach(function (r) {
      if (r.status === "void") return;
      var d = r.createdAt || r.date;
      if (d && d > regDate) regDate = d;
    });
    var steps = [
      { t: "出账", d: bm.calc.issueAt || "", done: !!bm.calc.issueAt },
      { t: "登记", d: regDate, done: bm.regSum > 0 }
    ];
    var at = -1;
    for (var i = 0; i < steps.length; i++) { if (!steps[i].done) { at = i; break; } }
    return '<div class="ur-life">' + steps.map(function (s, i) {
      var cls = s.done ? " is-done" : (i === at ? " is-cur" : "");
      return '<div class="ur-life__s' + cls + '"><span class="dot"></span>' +
        '<span class="lb">' + s.t + "</span>" +
        '<span class="dt">' + (mmdd(s.d) || "—") + "</span></div>";
    }).join("") + "</div>";
  }

  /* ============================================================
     七、口径公式
     ============================================================ */
  function formulaOf(bm) {
    var base = Number(bm.calc.eligibleBase || 0);
    if (!base) bm.detail.forEach(function (d) { base += Number(d.amount || 0); });
    if (!base) return "";
    var gs = Number(bm.calc.grossShare || 0);
    var factors = [];
    if (gs) factors.push(Math.round(gs * 100) + "%");
    if (!factors.length) factors.push(Math.round((bm.bill / base) * 100) + "%");
    return "口径：合格消费 <b>" + ui.money(base) + "</b> × " +
      factors.join(" × ") + " = 应结 <b>" + ui.money(bm.bill) + "</b>";
  }

  /* ============================================================
     八、登记流水行（概览 / 明细共用，只读）
     ============================================================ */
  function regRow(r, bm) {
    var vn = (r.vouchers || []).length;
    var h = '<div class="ur-reg' + (r.status === "void" ? " is-void" : "") + '">' +
      '<div class="ur-reg__hd">' +
      '<button type="button" class="ur-reg__tap" data-reg="' + ui.esc(r.id) + '">' +
      '<span class="ur-reg__top">' +
      '<span class="ur-reg__amt">' + ui.money(r.amount) + "</span>" +
      "</span>" +
      '<span class="ur-reg__meta">' + (METHOD[r.method] || "线下付款") + " · " + ui.esc(r.date) +
      " · 登记人 " + ui.esc(r.registeredBy || "—") + (vn ? " · 凭证 " + vn + " 张" : "") + "</span>" +
      "</button>" +
      (vn ? '<button type="button" class="ur-reg__doc" data-voucher="' + ui.esc(r.id) + '">' +
        ui.icon("receipt", 13) + "回单</button>" : "") +
      "</div></div>";
    return h;
  }

  /* ============================================================
     九、明细视图
     ============================================================ */
  function listPanel(bm, ctx) {
    var all = bm.cur.concat(bm.hist).slice().sort(function (a, b) {
      if ((a.date || "") === (b.date || "")) return 0;
      return (a.date || "") < (b.date || "") ? 1 : -1;
    });

    var groups = {};
    all.forEach(function (r) { var m = monthOf(r) || "—"; (groups[m] = groups[m] || []).push(r); });
    var keys = Object.keys(groups).sort().reverse();

    var body = keys.map(function (m) {
      var isCur = m === (bm.calc.month || "");
      var tag = isCur ? "本月" : "";
      return '<div class="ur-ghead"><span class="ur-ghead__m">' + m + "</span>" +
        (tag ? '<span class="ur-ghead__tag">' + tag + "</span>" : "") +
        '<span class="ur-ghead__rule"></span>' +
        '<span class="ur-ghead__n">' + groups[m].length + " 笔</span></div>" +
        '<div class="card" style="padding:2px 14px">' +
        groups[m].map(function (r) { return regRow(r, bm); }).join("") + "</div>";
    }).join("");

    if (!all.length) {
      body = '<div class="card" style="padding:4px 14px"><div class="ur-empty">该分组下暂无登记记录。</div></div>';
    }

    /* 账单档案（本层全部账期；点击行 = 打开该期单据） */
    var stmts = bm.stmts.slice().sort(function (a, b) { return (a.month || "") < (b.month || "") ? 1 : -1; });
    var stmtRows = stmts.length ? stmts.map(function (s) {
      var hrec = histRecOf(ctx, s);
      return '<button type="button" class="ur-stmt" data-stmt="' + ui.esc(s.month) + '"' +
        ' aria-label="查看 ' + ui.esc(s.month) + ' 账单">' +
        '<span class="k">' + ui.esc(s.month) + " 账期</span>" +
        '<span class="v">' +
        (hrec ? "<b>" + ui.money(hrec.amount) + "</b>" : "") +
        ui.icon("chev", 15) + "</span></button>";
    }).join("") : '<div class="ur-empty">暂无账单记录。</div>';

    return '<section class="uh-sec">' + body + "</section>" +
      '<section class="card uh-sec">' + sechead("账单档案", "", true) + stmtRows + "</section>" +
      '<section class="card uh-sec" style="padding:0 14px">' +
      '<a class="ur-link" href="reconcile-history.html"><span class="ur-link__t">账目历史</span>' +
      '<span class="ur-link__s">全部月份留痕</span>' + ui.icon("chev", 16) + "</a>" +
      "</section>";
  }

  /* ============================================================
     十、分析视图（金额构成 / 覆盖进度 / 月度对照）
     ============================================================ */
  /* s = 次要说明标签，收成金额下方的语义小标签 */
  function fact(ic, tone, t, d, v, s) {
    var stag = s ? " ur-fact__tag--" + tone : "";
    return '<div class="ur-fact">' +
      '<span class="ur-fact__ic' + (tone ? " ur-fact__ic--" + tone : "") + '">' + ui.icon(ic, 15) + "</span>" +
      '<span class="ur-fact__b"><span class="ur-fact__t">' + t + "</span>" +
      '<span class="ur-fact__d">' + d + "</span>" +
      (s ? '<span class="ur-fact__tag' + stag + '">' + s + "</span>" : "") + "</span>" +
      (v ? '<span class="ur-fact__v">' + v + "</span>" : "") +
      "</div>";
  }

  function insightPanel(bm) {
    /* 1 · 金额构成 */
    var facts = [];
    if (bm.regSum > 0) {
      facts.push(fact("reconcile", "ok", "已登记流水 · " + bm.cur.filter(function (r) { return r.status !== "void"; }).length + " 笔",
        "本期通过登记流水形成的付款合计。", ui.money(bm.regSum)));
    }
    if (bm.gap) {
      facts.push(fact("doc", "wait", "未登记差额", "账单与已登记流水之间仍有差额。",
        ui.money(bm.gap), "差额"));
    }
    if (bm.overReg) {
      facts.push(fact("warn", "bad", "超登", "登记总额超过账单，超登部分不计入账单构成。",
        ui.money(bm.overReg), "超登"));
    }
    if (!facts.length) {
      facts.push(fact("reconcile", "ok", "无差额", "账单与已登记流水一致。"));
    }
    var card1 = '<section class="card uh-sec">' +
      sechead("金额构成", "", true) + facts.join("") + "</section>";

    /* 2 · 覆盖进度 */
    var cover = bm.bill > 0 ? Math.min(bm.regSum / bm.bill, 1) : 0;
    var tiles = '<div class="ur-tiles">' +
      tile("登记覆盖", Math.round(cover * 100) + "%", "已登记 " + ui.money(bm.regSum) + " / 账单 " + ui.money(bm.bill), cover, cover >= 1) +
      tile("距截止", bm.remain === null ? "—" : (bm.remain < 0 ? "已过期" : bm.remain + " 天"), "截止 " + (mmdd(bm.calc.dueAt) || "—")) +
      "</div>";
    var card2 = '<section class="card uh-sec">' + sechead("覆盖进度", "", true) + tiles + "</section>";

    /* 3 · 月度对照（两根同基线的对照条，差值单列成标签，不做单值相减推理） */
    var delta = bm.prevReg > 0 ? Math.round((bm.bill - bm.prevReg) / bm.prevReg * 100) : null;
    var mx = Math.max(bm.bill, bm.prevReg) || 1;
    var cmp = '<div class="ur-cmrow is-cur"><span class="k">本月账单</span>' +
      '<span class="track"><i data-ratio="' + (bm.bill / mx * 100) + '"></i></span>' +
      '<span class="v">' + ui.money(bm.bill) + "</span></div>" +
      '<div class="ur-cmrow"><span class="k">上月登记</span>' +
      '<span class="track"><i data-ratio="' + (bm.prevReg / mx * 100) + '"></i></span>' +
      '<span class="v">' + ui.money(bm.prevReg) + "</span></div>" +
      (delta === null ? "" : '<span class="ur-delta ' + (delta >= 0 ? "ur-delta--up" : "ur-delta--down") + '">' +
        (delta >= 0 ? "↑" : "↓") + " 环比 " + (delta >= 0 ? "+" : "") + delta + "%</span>");
    var card3 = '<section class="card uh-sec">' + sechead("月度对照", "", true) + cmp + "</section>";

    return card1 + card2 + card3;
  }

  /* ratio 省略 = 不画进度条（如「距截止」，没有可比的满值） */
  function tile(k, v, s, ratio, full) {
    return '<div class="ur-tile"><div class="ur-tile__k">' + k + '</div>' +
      '<div class="ur-tile__v">' + v + '</div>' +
      (ratio === undefined ? "" : '<div class="ur-tile__bar"><i class="' + (full ? "is-done" : "") +
        '" data-ratio="' + Math.round(Math.max(0, Math.min(ratio, 1)) * 1000) / 10 + '"></i></div>') +
      '<div class="ur-tile__s">' + s + "</div></div>";
  }

  /* ============================================================
     十一、页底口径说明
     ============================================================ */
  function rulesClauseHtml() {
    return '<div class="uh-clause"><div class="no">合格消费</div><div class="c">以平台月度合格消费账单为准；退货、退款、取消订单不计入。</div></div>' +
      '<div class="uh-clause"><div class="no">我与平台</div><div class="c">平台出账后按合格消费与分成比例形成账单金额。</div></div>' +
      '<div class="uh-clause"><div class="no">凭证留存</div><div class="c">线下付款凭证在流水详情中留存，可供查阅与追溯。</div></div>';
  }
  function rulesCard() {
    return '<section class="uh-sec"><div class="card" style="padding:0 14px">' +
      '<button type="button" class="ur-link" data-act="rules">' +
      '<span class="ur-link__t">费用口径与统计规则</span>' +
      '<span class="ur-link__s">结算范围 · 口径</span>' + ui.icon("chev", 16) + "</button></div></section>";
  }

  /* ============================================================
     十二、只读详情 / 单据弹窗
     ============================================================ */
  function regOf(ctx, id) {
    var all = ctx.s.payRegs1 || [];
    return all.filter(function (r) { return r.id === id; })[0] || null;
  }

  /* 登记详情（只读留痕全貌，不含任何操作按钮） */
  function regDetailSheet(ctx, Uni, bm, rec) {
    var mine = rec.calcId === bm.calc.id;
    var body =
      '<div class="uh-finhead" style="margin-bottom:4px"><span class="uh-eyebrow">' +
      (mine ? ui.esc(bm.calc.month || "") + " 账期 · 本月" : "历史账期") + '</span></div>' +
      '<div class="uh-bignum" style="font-size:28px">' + ui.moneyD(rec.amount) + "</div>" +
      '<div style="height:12px"></div>' +
      '<div class="uh-sheetkv"><span class="k">付款方式</span><span class="v">' + (METHOD[rec.method] || "线下付款") + "</span></div>" +
      '<div class="uh-sheetkv"><span class="k">付款日期</span><span class="v">' + ui.esc(rec.date) + "</span></div>" +
      '<div class="uh-sheetkv"><span class="k">登记人</span><span class="v">' + ui.esc(rec.registeredBy || "—") + "</span></div>" +
      '<div class="uh-sheetkv"><span class="k">登记时间</span><span class="v">' + ui.esc(rec.createdAt || rec.date) + "</span></div>" +
      ((rec.vouchers || []).length
        ? '<button type="button" class="btn btn-ghost btn-block" id="ur-doc" style="margin-top:14px">' +
          ui.icon("receipt", 16) + " 查看付款凭证</button>" : "");

    var sh = Uni.sheet({ title: "登记详情", body: body, footer: [{ t: "关闭", kind: "ghost" }] });
    var doc = sh.querySelector("#ur-doc");
    if (doc) doc.addEventListener("click", function () {
      var v = (rec.vouchers || [])[0];
      if (v) Uni.voucherCenter(v);
    });
  }

  /* ---------- 账单 → 单据弹窗（模板与下载统一走 uni-doc.js） ----------
     账单记录只带 {month, calcId, status}，卷宗模板要 hist 形态
     {month,type,issueAt,dueAt,amount,state}；月份+层级在 hist 中唯一。 */
  function histRecOf(ctx, stmt) {
    var s = ctx.s || {};
    return (s.hist || []).filter(function (h) {
      return (h.month || "") === (stmt.month || "") && (h.type || "platform") === "platform";
    })[0] || null;
  }

  function stmtDocSheet(ctx, Uni, h) {
    var Doc = window.UniDoc;
    if (!Doc) { Uni.toast("账单文件模块未加载，请刷新后重试", "err"); return; }
    Doc.openSheet(ctx, h, Uni, {
      more: { t: "全部账期", on: function () { Uni.navTo("reconcile-history.html"); } }
    });
  }

  /* ============================================================
     十三、挂载
     ============================================================ */
  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function flash(el, sel) {
    var t = el.querySelector(sel);
    if (!t) return;
    try { t.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" }); }
    catch (e) { t.scrollIntoView(); }
    t.classList.add("ur-flash");
    setTimeout(function () { t.classList.remove("ur-flash"); }, 1300);
  }

  /* 进入时清理账期 focus 参数（单盘后无分组跳转） */
  function applyFocus() {
    if (!_focusPending) return false;
    _focusPending = false;
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    } catch (e) { /* file:// 等环境忽略 */ }
    return true;
  }

  function mount(el, ctx) {
    var nid = Uni.normalizeIdentity(ctx.identity);
    /* 本部总盘账（平台→省代）仅管理员 / 法定代表人可查看；
       员工与团队成员仅在团队管理中查看本人名下线索，不展示总盘金额带与流水。 */
    if (nid === "staff" || nid === "partner") {
      el.innerHTML =
        '<section class="uh-sec"><div class="card">' +
        Uni.emptyHtml("本部账目不对当前角色开放",
          (nid === "partner" ? "团队成员" : "员工") + "仅可查看本人名下线索（见团队管理）；本部平台结算总盘由管理员、法定代表人查看。",
          "lock") +
        "</div></section>" +
        '<div class="uh-stickybar is-empty"></div>';
      el.classList.add("ur-hasbar");
      return;
    }

    var V = Uni.stateVariantFor(STATE_VARIANTS, ctx.identity);
    var vm = (V && typeof V.data === "function") ? V.data(ctx) : { note: null };

    var bm = bandModel(ctx);
    applyFocus();
    if (_view !== "check" && _view !== "list" && _view !== "insight") _view = "check";

    var pageEmpty = bm.isEmpty;

    var profileStatus = (ctx.s.profile || {}).status;
    var note = STATUS_NOTE[profileStatus] || vm.note;

    var html = "";
    if (note) {
      html += '<section class="uh-sec"><div class="uh-readnote">' +
        ui.icon("info", 15) + "<span>" + ui.esc(note) + "</span></div></section>";
    }
    if (pageEmpty) {
      html += '<section class="uh-sec"><div class="card">' +
        Uni.emptyHtml("本月暂无账目", "平台出账后自动生成本月账单与流水。", "reconcile") +
        "</div></section>";
    } else {
      html += navHtml(bm);
      var panel;
      if (_view === "list") panel = listPanel(bm, ctx);
      else if (_view === "insight") panel = insightPanel(bm);
      else {
        var f = formulaOf(bm);
        var flowRows = bm.cur.filter(function (r) { return r.status !== "void"; });
        panel = '<div class="ur-grid">' +
          '<div class="ur-grid__aside">' + heroHtml(bm) + "</div>" +
          '<div class="ur-grid__main">' +
          '<section class="card uh-sec">' + sechead("本月登记流水", '<span class="uh-badge uh-badge--ok">' + flowRows.length + " 笔</span>", true) +
          (flowRows.length ? flowRows.map(function (r) { return regRow(r, bm); }).join("")
            : '<div class="ur-empty">本月暂无登记流水。</div>') +
          (f ? '<div class="ur-formula">' + f + "</div>" : "") + "</section>" +
          '<button type="button" class="ur-more" data-act="goto-list">查看全部登记流水' + ui.icon("chev", 14) + "</button>" +
          "</div></div>";
      }
      html += '<div class="ur-panel" role="tabpanel">' + panel + "</div>";
    }
    html += rulesCard();
    html += '<div class="uh-stickybar is-empty"></div>';

    el.innerHTML = html;
    if (pageEmpty) { el.classList.remove("ur-hasbar"); return; }

    /* 主数字 count-up（reduced-motion 直跳终值） */
    var cnum = el.querySelector("[data-count]");
    if (cnum) Uni.countUp(cnum, parseFloat(cnum.getAttribute("data-count")) || 0, 460, ui.moneyD);

    /* 构成条 / 进度条入场：宽度从 0 过渡到目标值（reduced-motion 直跳） */
    var segs = el.querySelectorAll(".ur-comp__seg");
    var bars = el.querySelectorAll("[data-ratio]");
    if (segs.length || bars.length) {
      var grow = function () {
        Array.prototype.forEach.call(segs, function (s) { s.style.width = s.getAttribute("data-w"); });
        Array.prototype.forEach.call(bars, function (b) { b.style.width = b.getAttribute("data-ratio") + "%"; });
      };
      if (reduceMotion()) grow(); else requestAnimationFrame(grow);
    }

    wireStuck(el);
    wireInk(el);

    /* ---- 视图切换 ---- */
    el.querySelectorAll("[data-view]").forEach(function (n) {
      n.addEventListener("click", function () {
        var v = n.getAttribute("data-view");
        if (v === _view) return;
        _view = v;
        mount(el, ctx);
        var p = el.querySelector(".ur-panel");
        if (p) {
          try { p.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" }); }
          catch (e) { p.scrollIntoView(); }
        }
      });
    });

    /* ---- 登记详情 / 凭证 ---- */
    el.querySelectorAll("[data-reg]").forEach(function (n) {
      n.addEventListener("click", function () {
        var rec = regOf(ctx, n.getAttribute("data-reg"));
        if (!rec) return;
        regDetailSheet(ctx, Uni, bandModel(ctx), rec);
      });
    });
    el.querySelectorAll("[data-voucher]").forEach(function (n) {
      n.addEventListener("click", function () {
        var rec = regOf(ctx, n.getAttribute("data-voucher"));
        var v = rec && rec.vouchers && rec.vouchers[0];
        if (v) Uni.voucherCenter(v);
        else Uni.toast("该登记未上传凭证");
      });
    });

    /* ---- 账单行 → 单据弹窗（只读） ---- */
    el.querySelectorAll("[data-stmt]").forEach(function (n) {
      n.addEventListener("click", function () {
        var month = n.getAttribute("data-stmt");
        var stmt = (bm.stmts || []).filter(function (x) { return x.month === month; })[0];
        if (!stmt) return;
        var h = histRecOf(ctx, stmt);
        if (!h) { Uni.toast("该账期账单文件缺失", "err"); return; }
        stmtDocSheet(ctx, Uni, h);
      });
    });

    /* ---- 动作分发（仅保留只读导航与规则弹窗） ---- */
    el.querySelectorAll("[data-act]").forEach(function (n) {
      n.addEventListener("click", function () {
        var act = n.getAttribute("data-act");
        if (act === "rules") {
          Uni.sheet({
            title: "费用口径与统计规则",
            body: Uni.scopeSheetBody(rulesClauseHtml()),
            footer: [{ t: "关闭", kind: "ghost" }]
          });
          return;
        }
        if (act === "goto-list") { _view = "list"; mount(el, ctx); return; }
      });
    });
  }

  /* 视图分段的共享墨条：首帧直接落位（不播动画），之后在两项之间滑动。 */
  var _inkX = null;
  function wireInk(el) {
    var wrap = el.querySelector(".ur-views");
    var ink = el.querySelector(".ur-ink");
    var on = wrap && wrap.querySelector(".ur-view.is-on");
    if (!ink || !on) { _inkX = null; return; }
    var x = on.offsetLeft, w = on.offsetWidth;
    if (_inkX === null || _inkX === x || reduceMotion()) {
      ink.style.transition = "none";
      ink.style.width = w + "px";
      ink.style.transform = "translateX(" + x + "px)";
      void ink.offsetWidth;
      ink.style.transition = "";
    } else {
      ink.style.transition = "none";
      ink.style.width = w + "px";
      ink.style.transform = "translateX(" + _inkX + "px)";
      void ink.offsetWidth;
      ink.style.transition = "";
      requestAnimationFrame(function () { ink.style.transform = "translateX(" + x + "px)"; });
    }
    _inkX = x;
  }

  /* 吸顶背景（监听器文件级单例，重挂载仅换目标） */
  var _navEl = null, _navScroller = null;
  function onNavScroll() {
    if (_navEl && _navScroller) _navEl.classList.toggle("is-stuck", _navScroller.scrollTop > 4);
  }
  function wireStuck(el) {
    var nav = el.querySelector(".ur-nav");
    var sc = el.closest(".scroll") || el;
    if (!nav) return;
    if (_navScroller !== sc) {
      if (_navScroller) _navScroller.removeEventListener("scroll", onNavScroll);
      _navScroller = sc;
      sc.addEventListener("scroll", onNavScroll, { passive: true });
    }
    _navEl = nav;
    onNavScroll();
  }

  window.Uni.register({
    view: "uni-reconcile",
    route: "reconcile.html",
    modes: ["province"],
    STATE_VARIANTS: STATE_VARIANTS,
    skeleton: true,
    mount: mount
  });
})();
