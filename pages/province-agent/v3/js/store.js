/* ============================================================
   store.js · 省级总代 · 演示数据模型（单一数据源）
   规则：
   - 所有写操作统一走 act(type, payload)，返回 { ok:true } 或 { ok:false, reason }
   - 角色：admin（省代管理员，旧值 boss 兼容）/ staff（省代员工，仅本人渠道数据）/
            legal_rep（法定代表人，只读）/ partner（受限只读变体）
   - 暂停态 profile.status !== 'active' 时所有写操作拒绝（只读）
   - 测算均为演示口径，页面须标注"模拟测算，以平台月度对账为准"
   ============================================================ */
(function () {
  "use strict";

  var LS_KEY = "engchain-v3-demo-state-v1";
  var STATE_KEY = "engchain-v3-demo-scenario";

  /* 演示时钟：账期叙事固定在 10 月账期、10-27 当天，与种子数据同日。
     用墙钟会让种子随时间推移整体"逾期失效"（calc1.dueAt=2026-10-30），
     所有对账页在演示时变成一片锁定态。 */
  var TODAY = "2026-10-27";

  /* 业务常量（演示口径；分佣规则常量权威见 js/agent-ledger.js DEFAULTS：grossShare=0.5） */
  var CONST = {
    grossShare: 0.50,          // 省代总盘 = 平台总合格消费 × 50%
    frozenDays: 7,             // T+7 冻结
    cap: 21,
    bindWindowDays: 30,        // 注册后 30 天内必须绑定上级
    reassignOnce: 1,           // 每个用户最多换绑 1 次
    idleRecycleDays: 30,      // 渠道沉寂 30 天提示回收（本期仅提示，不做回收动作）
    l1DisputeDays: 5          // 省代对账：T+5 工作日内可提异议
  };

  /* ---------------- 编号 ---------------- */
  var pad = function (n) { return String(n < 10 ? "0" + n : n); };
  var rnd6 = function () { return Math.random().toString(36).slice(2, 8).toUpperCase(); };
  function genChannelCode(state, ownerType) {
    /* ownerType: CH-P 省代管理员 / CH-E 省代员工 */
    var prefix = "CH-P";
    if (ownerType === "staff" || state.role === "staff") prefix = "CH-E";
    return prefix + "-" + rnd6();
  }
  function genId(prefix) { return prefix + "-" + Date.now().toString(36).slice(-4) + Math.floor(Math.random() * 90 + 10); }

  /* ---------------- 汇总（省代单盘） ---------------- */
  function calcFinance(fin) {
    if (!fin) return null;
    var gross = Math.round(fin.gross * CONST.grossShare);
    return {
      gross: gross,
      eligible: gross,
      grossShare: CONST.grossShare,
      frozen: Math.round(0.05 * gross),
      cap: CONST.cap
    };
  }

  function funnelOf(leads) {
    var all = [];
    Object.keys(leads || {}).forEach(function (ch) {
      all = all.concat(leads[ch]);
    });
    return {
      registered: all.length,
      onboarded: all.filter(function (l) { return ["onboarded", "paid", "repaid"].indexOf(l.stage) >= 0; }).length,
      paid: all.filter(function (l) { return l.stage === "paid" || l.stage === "repaid"; }).length,
      lost: all.filter(function (l) { return l.stage === "lost"; }).length,
      paidAmount: all.reduce(function (s, l) { return s + (l.amount || 0); }, 0)
    };
  }

  /* ---------------- 获客转化（消费记录域）：逐笔消费明细 + 成员/渠道/事项聚合 ---------------- */
  /* scope: all=省代团队（管理员/法代）| mine=员工本人
     记录为逐笔消费（含企业入驻等非合格事项）；展示层按主体系 eligibleTypes 口径标注合格 */
  function consumeOf(state, opts) {
    opts = opts || {};
    var d = state.state;
    var scope = opts.scope || "all";
    var my = opts.myName || "";
    var pairs = [];
    var channels = [];
    ["direct"].forEach(function (ch) {
      (d.leads[ch] || []).forEach(function (l) {
        if (scope === "mine" && l.owner !== my) return;
        pairs.push({ l: l, ch: ch });
      });
      (d.channels[ch] || []).forEach(function (c) { channels.push(c); });
    });
    var records = [];
    pairs.forEach(function (p) {
      (p.l.consumption || []).forEach(function (c) {
        records.push({
          leadId: p.l.id, name: p.l.name, phone: p.l.phone, company: p.l.company || "",
          member: p.l.owner || "", channel: p.ch, stage: p.l.stage,
          date: c.date, type: c.type, amount: c.amount
        });
      });
    });
    records.sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });
    var byType = {}, byChannel = {}, byMember = {};
    records.forEach(function (r) {
      byType[r.type] = byType[r.type] || { type: r.type, count: 0, amount: 0 };
      byType[r.type].count += 1;
      byType[r.type].amount += r.amount;
      byChannel[r.channel] = byChannel[r.channel] || { channel: r.channel, count: 0, amount: 0, reg: 0, paid: 0, paidAmount: 0 };
      byChannel[r.channel].count += 1;
      byChannel[r.channel].amount += r.amount;
      if (r.member) {
        byMember[r.member] = byMember[r.member] || { member: r.member, reg: 0, paid: 0, amount: 0 };
      }
    });
    pairs.forEach(function (p) {
      var l = p.l;
      if (byChannel[p.ch]) {
        byChannel[p.ch].reg += 1;
        if (l.stage === "paid" || l.stage === "repaid") byChannel[p.ch].paid += 1;
        byChannel[p.ch].paidAmount += (l.amount || 0);
      }
      if (byMember[l.owner]) {
        byMember[l.owner].reg += 1;
        if (l.stage === "paid" || l.stage === "repaid") byMember[l.owner].paid += 1;
        byMember[l.owner].amount += (l.amount || 0);
      }
    });
    var arrOf = function (m) {
      return Object.keys(m).map(function (k) { return m[k]; });
    };
    return {
      records: records,
      byType: arrOf(byType),
      byChannel: arrOf(byChannel),
      byMember: arrOf(byMember).sort(function (a, b) { return b.amount - a.amount; }),
      channelCount: channels.length
    };
  }

  /* ---------------- 登记勾稽 ---------------- */
  /* 勾稽口径：仅确认计入；异议/作废不计入"已确认到账" */
  function regsOf(d, layer, calcId) {
    var list = d.payRegs1;
    if (!list) return [];
    return list.filter(function (r) { return r.calcId === calcId; });
  }
  function regsSum(list, calcId) {
    return list.filter(function (r) { return r.calcId === calcId && r.status !== "void" && r.status !== "disputed"; })
      .reduce(function (s, r) { return s + r.amount; }, 0);
  }
  function regsAllSum(list, calcId) {
    return list.filter(function (r) { return r.calcId === calcId && r.status !== "void"; })
      .reduce(function (s, r) { return s + r.amount; }, 0);
  }
  function monthlyStatement(calc, regs) {
    var sum = regsSum(regs, calc.id);
    var diff = calc.calcAmount - sum;
    return {
      id: "st-" + calc.id,
      calcId: calc.id,
      month: calc.month,
      calcAmount: calc.calcAmount,
      registered: sum,
      diff: diff,
      status: diff === 0 ? "balanced" : "open"
    };
  }

  /* ---------------- 待办 / 消息（单源派生） ---------------- */

  function todoOf(state) {
    var d = state.state;
    /* 待办为提醒 / 关注类静态清单，按身份分组匹配可见范围；
       不承载审批 / 对账等可操作闭环。空场景或无对应分组时返回空。 */
    var groups = (d.todos && d.todos[state.role]) || [];
    var items = groups.map(function (t, i) {
      return { key: t.key, id: t.id || (t.key + ":" + i), icon: t.icon, type: t.type, t: t.t, s: t.s, to: t.to };
    });
    return {
      reconcile: 0,
      invite: 0,
      total: items.length,
      l1: { pending: 0, disputed: 0 },
      items: items
    };
  }

  /* 消息列表：派生待办（source=todo）+ 系统消息（source=state）
     系统消息 = 业务通知 msgLog + 平台公告 sysMsgs + 暂停封条。
     20261102 起 msgLog 归入系统消息（它本来就是"通知"），
     「动作留痕」改由 freeActsOf 独立供给 —— 二者混在同一栏会让
     "谁在什么时候免费解锁了什么"这类审计信息淹没在业务通知里。 */
  function messagesOf(state) {
    var todo = todoOf(state);
    var msgs = [];
    var d = state.state;
    todo.items.forEach(function (it) {
      msgs.push({ key: it.key, id: it.key + ":" + (it.id || ""), icon: it.icon, type: it.type, title: it.t, desc: it.s, body: "", to: it.to, time: "今天", source: "todo", tag: "" });
    });
    if (d.profile.status === "suspended") {
      msgs.push({ id: "sys-suspended", icon: "lock", type: "danger", title: "账号已暂停（仅可查看）", desc: "全部经营动作锁定，请联系平台或上级处理", body: "", to: "#/home", time: "今天", source: "state", tag: "状态" });
    }
    (d.msgLog || []).forEach(function (m, i) {
      msgs.push({ id: m.id || ("ml-" + i), icon: m.icon || "bell", type: m.type || "info", title: m.title, desc: m.desc, body: m.body || "", to: m.to || "", time: m.time || "刚刚", source: "state", tag: m.tag || "通知" });
    });
    (d.sysMsgs || []).forEach(function (m) {
      msgs.push({ id: m.id, icon: m.icon || "bell", type: m.type || "info", title: m.title, desc: m.desc, body: m.body || "", to: m.to || "", time: m.time || "", source: "state", tag: m.tag || "公告" });
    });
    return msgs;
  }

  /* 首页动态流：独立事件源（仅 msgLog 时间线，不含待办派生与状态封条） */
  function activitiesOf(state) {
    var d = state.state;
    return (d.msgLog || []).slice();
  }

  /* 动作留痕：省内免费解锁执行记录（时间倒序）。
     独立事件源 —— 不进 messagesOf，否则底部导航的消息角标会被审计流水撑爆。 */
  function freeActsOf(state) {
    var d = state.state;
    var list = (d.freeActs || []).slice();
    list.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
    return list;
  }

  /* ---------------- store 主体 ---------------- */
  var state = null;

  function seed(initial, scenarioKey) {
    /* 深拷贝种子，防止重置不彻底 */
    state = JSON.parse(JSON.stringify(initial));
    state.scenarioKey = scenarioKey || "active";
    if (!state.state.msgLog) state.state.msgLog = [];
    if (!state.state.sysMsgs) state.state.sysMsgs = [];
    if (!state.state.freeActs) state.state.freeActs = [];
    save();
    return state;
  }
  function getState() { return state; }
  function reset(initial, scenarioKey) { return seed(initial, scenarioKey); }
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
  function appMode() { return "province"; }
  function defaultScenario() { return "active"; }
  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        /* 双壳共用 LS 键：模式不匹配、种子版本过旧（_v 不符）或场景键与当前演示场景不一致时
           强制重新播种，避免沿用陈旧种子以及生效/暂停场景串状态 */
        var ver = window.V3.scenarios.dataVersion();
        var want = null;
        try { want = localStorage.getItem(STATE_KEY); } catch (e2) {}
        var sceneOk = !want || !parsed.scenarioKey || parsed.scenarioKey === want;
        /* 身份域校验（2026-11-01）：role 必须属于省代域。
           历史缺陷：持久化旧场景 + ?role=staff 时身份与种子不匹配，
           页面取 staff 变体去读旧字段（无对应数据）→ mount 抛错、容器已清空 → 永久白屏。
           roleOk 不通过即丢弃缓存，由 boot 重新播种回该场景的默认身份。 */
        var roleOk = !parsed.role || roleModeOf(parsed.role) === parsed.mode;
        state = (parsed && parsed.mode === appMode() && parsed._v === ver && sceneOk && roleOk) ? parsed : null;
      }
    } catch (e) { state = null; }
    return state;
  }
  function currentScenario() {
    try {
      var k = localStorage.getItem(STATE_KEY);
      if (k && window.V3.scenarios && window.V3.scenarios.seedByScenario(k)) {
        var seed = window.V3.scenarios.seedByScenario(k);
        if (seed.mode === appMode()) return k;
      }
    } catch (e) {}
    return defaultScenario();
  }

  /* ---------------- 守卫 ---------------- */
  /* 身份归一化（与 uni-shared IDENTITY_ALIAS/IDENTITY_META 同源；公共库独立实现）。 */
  var ROLE_ALIAS = { boss: "admin", legalRep: "legal_rep" };
  var ROLES6 = { admin: 1, legal_rep: 1, staff: 1, partner: 1 };
  /* 身份 → 所属域（与 uni-shared IDENTITY_META.mode 同源）。跨域身份禁止写入该域状态。 */
  var ROLE_MODE = { admin: "province", legal_rep: "province", staff: "province", partner: "province" };
  function normId(r) { var m = ROLE_ALIAS[r]; if (m) return m; return ROLES6[r] ? r : "admin"; }
  function roleModeOf(r) { return ROLE_MODE[normId(r)]; }
  function ctxInfo() {
    var d = state.state;
    var role = state.role;
    var mode = state.mode;
    var readonly = d.profile.status !== "active";
    return {
      mode: mode, role: role, readonly: readonly,
      isBoss: mode === "province" && (role === "boss" || role === "admin"),
      isStaff: mode === "province" && role === "staff",
      isPartner: mode === "province" && role === "partner",
      staffName: role === "partner" ? (state.partnerSelfName || "") : (state.roleStaffName || "王敏")
    };
  }
  function fail(reason) { return { ok: false, reason: reason }; }
  var ok = function () { return { ok: true }; };

  function act(type, payload) {
    payload = payload || {};
    var d = state.state, c = ctxInfo();
    var p = payload;

    /* 只读：除主题/角色演示切换外一律拒绝 */
    if (c.readonly && type !== "theme/set" && type !== "role/set") {
      return fail("账号已暂停（仅可查看）");
    }

    switch (type) {
      case "theme/set":
        state.theme = p.theme; save(); return ok();

      case "role/set": {
        /* 演示身份切换（非真实业务动作）。
           域校验：身份必须属于当前省代域，跨域一律拒绝——
           防身份被写进错误状态导致取变体读错种子（白屏根因）。 */
        var nid = normId(p.role);
        if (roleModeOf(nid) !== state.mode) return fail("身份与当前工作台域不匹配");
        state.role = nid;
        if (nid === "staff" && !state.roleStaffName) state.roleStaffName = "王敏";
        save(); return ok();
      }

      /* ---------- 渠道码 ---------- */
      case "channel/gen": {
        if (!c.isBoss && !c.isStaff) return fail("仅管理员或员工可生成渠道码");
        var list = d.channels, ch = p.channel;
        if (!list[ch]) return fail("渠道不存在");
        var ownerType = p.ownerType || (c.isStaff ? "staff" : "province");
        var code = genChannelCode(state, ownerType);
        var ownerName = c.isStaff ? c.staffName : d.profile.contact;
        var cName = String(p.name || "").trim();
        list[ch].push({
          code: code,
          name: cName || "通用推广",
          channel: ch,
          ownerType: ownerType,
          ownerName: ownerName,
          createdAt: "2026-10",
          users: 0,
          validUntil: "2026-12-31",
          status: "active"
        });
        save(); return { ok: true, code: code };
      }

      case "channel/void": {
        if (!c.isBoss && !c.isStaff) return fail("无权限作废旧码");
        var arr = d.channels[p.channel] || [];
        var rec = arr.filter(function (x) { return x.code === p.code; })[0];
        if (!rec) return fail("渠道码不存在");
        if (c.isStaff && rec.ownerName !== c.staffName) return fail("员工仅可作废本人渠道码");
        rec.status = "void";
        rec.voidAt = "2026-10";
        save(); return ok();
      }

      case "channel/restore": {
        /* 作废恢复对称操作（仅页面暴露给 admin；守卫与 void 同构） */
        if (!c.isBoss && !c.isStaff) return fail("无权限恢复渠道码");
        var arrR = d.channels[p.channel] || [];
        var recR = arrR.filter(function (x) { return x.code === p.code; })[0];
        if (!recR) return fail("渠道码不存在");
        if (recR.status !== "void") return fail("仅已作废的渠道码可恢复");
        if (c.isStaff && recR.ownerName !== c.staffName) return fail("员工仅可恢复本人渠道码");
        recR.status = "active";
        delete recR.voidAt;
        save(); return ok();
      }

      /* ---------- 线索（员工仅本人） ---------- */
      case "lead/follow": {
        if (!c.isBoss && !c.isStaff) return fail("无权限跟进线索");
        var lf = d.leads[p.channel].filter(function (x) { return x.id === p.id; })[0];
        if (!lf) return fail("线索不存在");
        if (c.isStaff && lf.owner !== c.staffName) return fail("仅可跟进本人渠道线索");
        lf.notes = lf.notes || [];
        lf.notes.push({ at: "今天", by: c.isStaff ? c.staffName : d.profile.contact, text: p.note });
        save(); return ok();
      }

      case "lead/stage": {
        if (!c.isBoss && !c.isStaff) return fail("无权限更新线索");
        var ls = d.leads[p.channel].filter(function (x) { return x.id === p.id; })[0];
        if (!ls) return fail("线索不存在");
        if (c.isStaff && ls.owner !== c.staffName) return fail("仅可更新本人渠道线索");
        ls.stage = p.stage;
        save(); return ok();
      }

      case "lead/rebind": {
        /* 本期不做回收/换绑动作（决策 10） */
        return fail("线索已进入沉寂期，暂不支持换绑");
      }

      /* ---------- 付款登记 / 确认 / 异议 / 冲销 ---------- */
      case "pay/addReg": {
        if (normId(c.role) !== "admin") return fail("仅管理员可登记线下付款");
        var regs = d.payRegs1;
        var calc = d.calc1;
        if (!p.data || !p.data.amount || Number(p.data.amount) <= 0) return fail("请填写正确金额");
        if (!p.data.vouchers || !p.data.vouchers.length) return fail("请上传付款凭证（凭证强制）");
        var confirmed = regsSum(regs, calc.id);
        var remain = calc.calcAmount - confirmed;
        if (Number(p.data.amount) > remain + 0.01) {
          return fail("登记金额 ¥" + Number(p.data.amount).toLocaleString() + " 超过未登记差额 ¥" + remain.toLocaleString() + "，请先冲销更正后再登记");
        }
        regs.push({
          id: genId("r"),
          calcId: calc.id,
          amount: Number(p.data.amount),
          method: p.data.method || "bank",
          date: p.data.date || "2026-10-27",
          vouchers: p.data.vouchers,
          registeredBy: "王建国",
          status: "pending_confirm",
          dueDay: 3,
          createdAt: "2026-10-27"
        });
        save(); return ok();
      }

      case "pay/confirm": {
        if (normId(c.role) !== "admin") return fail("仅管理员可确认平台对账");
        var r1 = d.payRegs1.filter(function (x) { return x.id === p.id; })[0];
        if (!r1 || r1.status === "void") return fail("付款记录不存在");
        if (r1.status === "confirmed") return fail("该登记已确认，无需重复确认");
        if (r1.status === "disputed" && !p.verifiedNote) return fail("异议记录须填写线下核实说明后再确认");
        r1.status = "confirmed";
        r1.confirmedAt = "2026-10-27";
        r1.signMethod = p.signMethod || "record";
        r1.verifiedNote = p.verifiedNote || "";
        save(); return ok();
      }

      case "pay/dispute": {
        if (normId(c.role) !== "admin") return fail("仅管理员可对平台对账提异议");
        if (!p.reason) return fail("请填写异议说明");
        var rd = d.payRegs1
          .filter(function (x) { return x.id === p.id; })[0];
        if (!rd || rd.status === "void") return fail("付款记录不存在");
        rd.status = "disputed";
        rd.reason = p.reason;
        rd.disputedAt = "2026-10-27";
        save(); return ok();
      }

      case "pay/void": {
        if (normId(c.role) !== "admin") return fail("仅管理员可冲销/作废登记");
        var rv = d.payRegs1.filter(function (x) { return x.id === p.id; })[0];
        if (!rv) return fail("付款记录不存在");
        if (rv.status === "confirmed") return fail("已确认记录不可冲销");
        rv.status = "void";
        rv.voidInfo = { reason: p.reason || "信息登记错误，冲销后重登", at: "2026-10-27", by: "王建国" };
        save(); return ok();
      }

      case "stmt/balance": {
        if (normId(c.role) !== "admin") return fail("仅管理员可月度平账");
        var regsB = d.payRegs1;
        var calcB = d.calc1;
        var stmts = d.statements;
        var st = stmts.filter(function (x) { return x.calcId === calcB.id; })[0];
        if (!st || st.status !== "open") return fail("对账单不存在或已平账");
        var rel = regsB.filter(function (r) { return r.calcId === calcB.id; });
        if (rel.some(function (r) { return r.status === "disputed"; })) return fail("存在未闭环异议，不能平账");
        if (rel.some(function (r) { return r.status === "pending_confirm"; })) return fail("存在待确认登记，不能平账");
        var sum = regsSum(regsB, calcB.id);
        if (calcB.calcAmount - sum !== 0) return fail("差异未清零，不能平账");
        st.status = "balanced";
        st.balancedAt = "2026-10-27";
        st.balancedBy = "王建国";
        save(); return ok();
      }

      /* ---------- 提醒（落消息留痕） ---------- */
      case "msg/add": {
        if (!c.isBoss) return fail("无权限发送提醒");
        pushMsg(d, p.msg || { icon: "bell", type: "info", title: "提醒", desc: "" });
        save(); return ok();
      }

      default:
        return fail("未知动作：" + type);
    }
  }

  function pushMsg(d, m) {
    d.msgLog = d.msgLog || [];
    d.msgLog.unshift(Object.assign({ time: "刚刚" }, m));
    if (d.msgLog.length > 20) d.msgLog.length = 20;
  }

  window.V3 = window.V3 || {};
  window.V3.store = {
    LS_KEY: LS_KEY,
    TODAY: TODAY,
    CONST: CONST,
    genChannelCode: genChannelCode,
    calcFinance: calcFinance,
    funnelOf: funnelOf,
    consumeOf: consumeOf,
    regsSum: regsSum,
    regsAllSum: regsAllSum,
    monthlyStatement: monthlyStatement,
    todoOf: todoOf,
    messagesOf: messagesOf,
    activitiesOf: activitiesOf,
    freeActsOf: freeActsOf,
    seed: seed,
    getState: getState,
    reset: reset,
    save: save,
    load: load,
    currentScenario: currentScenario,
    act: act
  };
})();
