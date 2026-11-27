/* ============================================================
   uni-team.js · 团队管理（省代团队成员版）
   成员身份：直属省代的团队成员；成员不挂合作企业、不设独立返现比例。
   角色模型：法定代表人（企业主体，天然持有管理权，不可停用）>
             管理员（法定代表人委托的经营负责人，1 名）> 成员。
   能力：
     · 管理员 / 法定代表人可查看成员操作记录（本人只读查看本人）
     · 管理员可暂停 / 恢复 / 终止成员应用权限；法人只读不执行状态变更
   成员状态：active 在职 / suspended 暂停（冻结渠道与线索，可恢复）/
             terminated 终止（归档只读，不可撤销）。
   数据：store 场景种子 team + 本地覆盖层（engchain-uni-team-v1），
         新增成员、状态、留痕与管理员委托持久于 localStorage。
   S1 铁律：全页仅 `var V = Uni.stateVariantFor(STATE_VARIANTS, ctx.identity);` 一行身份分支。
   ============================================================ */
(function () {
  "use strict";
  var store = window.V3.store, ui = window.V3.ui;

  var TEAM_LIMIT = 5;
  var OVERRIDE_KEY = "engchain-uni-team-v1";
  var KW_KEY = "engchain-uni-team-kw";

  /* ---------- 本地覆盖层（新增成员 + 状态/留痕覆盖 + 管理员委托） ---------- */
  function loadOverride() {
    try {
      var o = JSON.parse(localStorage.getItem(OVERRIDE_KEY)) || {};
      o.added = o.added || [];
      o.adminName = o.adminName || null;
      o.overrides = o.overrides || {};
      return o;
    } catch (e) { return { added: [], adminName: null, overrides: {} }; }
  }
  function saveOverride(o) {
    try { localStorage.setItem(OVERRIDE_KEY, JSON.stringify(o)); } catch (e) {}
  }
  function searchKw() {
    try { return localStorage.getItem(KW_KEY) || ""; } catch (e) { return ""; }
  }
  function setSearchKw(k) {
    try { localStorage.setItem(KW_KEY, k); } catch (e) {}
  }

  /* 账号头像池（复用 app 头像池资源；路径相对本页 pages/province-agent/uni/pages/） */
  var AV_BASE = "../../../../assets/me/avatars/";
  var AV_POOL = ["ox-01.jpg", "ox-02.jpg", "ox-03.jpg", "ox-04.jpg", "ox-05.jpg",
    "horse-01.jpg", "horse-02.jpg", "horse-03.jpg", "horse-04.jpg", "horse-05.jpg",
    "cat-01.jpg", "cat-02.jpg", "cat-03.jpg", "cat-04.jpg", "cat-05.jpg",
    "dog-01.jpg", "dog-02.jpg", "dog-03.jpg", "dog-04.jpg", "dog-05.jpg"];
  function pickAvatar(name) {
    var n = 0;
    for (var i = 0; i < name.length; i++) n = (n * 31 + name.charCodeAt(i)) % 997;
    return AV_BASE + AV_POOL[n % AV_POOL.length];
  }
  function avatarHtml(m, lg) {
    var cls = "uh-avatar tm-avatar" + (lg ? " tm-avatar--lg" : "");
    if (m.avatar && m.avatar.indexOf(".") > -1) {
      return '<img class="' + cls + ' tm-avatar--img" src="' + ui.esc(m.avatar) + '" alt="" role="img">';
    }
    return '<div class="' + cls + " " + m.roleAv + '"><span class="tm-initial">' + ui.esc(m.initial) + '</span></div>';
  }

  /* 名下线索统计（成员归账口径：只数本人 owner 线索，直属 direct 桶） */
  function ownedStats(ctx, name) {
    var count = 0, amount = 0;
    var leads = ctx.s.leads || {};
    Object.keys(leads).forEach(function (ch) {
      (leads[ch] || []).forEach(function (l) {
        if (l.owner === name) {
          count++;
          if (l.stage === "paid" || l.stage === "repaid") amount += l.amount || 0;
        }
      });
    });
    return { count: count, amount: amount };
  }

  var ROLE_META = {
    legal: { label: "法定代表人", badge: "uh-badge--gold", av: "tm-avatar--legal", note:
      "企业主体，天然持有经营终审权；可委托、更换或撤销管理员，不可被停用。" },
    admin: { label: "管理员", badge: "uh-badge--info", av: "tm-avatar--admin", note:
      "由法定代表人委托的经营负责人：可添加成员、暂停或终止成员应用权限。" },
    staff: { label: "成员", badge: "uh-badge--mute", av: "tm-avatar--staff", note:
      "仅可管理本人渠道码与本人线索；成员权限管控由管理员或法定代表人操作。" }
  };

  var STATUS_META = {
    active:     { label: "在职",   badge: "uh-badge--ok" },
    suspended:  { label: "已暂停", badge: "uh-badge--bad" },
    terminated: { label: "已终止", badge: "uh-badge--bad" }
  };

  function enrich(m, ctx, ov, adminName) {
    var st = ownedStats(ctx, m.name);
    var inviteCount = m.leads != null ? m.leads : st.count;
    var status = ov.status || m.status || "active";
    if (["active", "suspended", "terminated"].indexOf(status) < 0) status = "active";

    var rows = [];
    rows.push({ k: "职务", v: m.title || "—" });
    rows.push({ k: "电话", v: m.phone || "—" });
    rows.push({ k: "加入时间", v: m.since || "—" });
    if (m.channel) rows.push({ k: "所属渠道码", v: m.channel });
    rows.push({ k: "邀请用户数", v: inviteCount + " 人" });
    rows.push({ k: "名下合格消费金额", v: ui.money(st.amount) });

    var isAdmin = !m.isLegal && m.name === adminName;
    var roleKey = m.isLegal ? "legal" : (isAdmin ? "admin" : "staff");
    var meta = ROLE_META[roleKey];
    var sMeta = STATUS_META[status];
    return {
      name: m.name, isLegal: !!m.isLegal, isAdmin: isAdmin,
      status: status,
      statusAt: ov.statusAt || m.statusAt || "", statusReason: ov.statusReason || m.statusReason || "",
      roleKey: roleKey, roleLabel: meta.label, roleBadge: meta.badge, roleAv: meta.av,
      statusLabel: sMeta.label, statusBadge: sMeta.badge,
      initial: (m.name || "?").slice(0, 1),
      avatar: m.avatar || null,
      statusLog: m.statusLog || [],
      rows: rows
    };
  }

  function membersModel(ctx) {
    var base = ctx.s.team || [];
    var ov = loadOverride();
    var list = base.concat(ov.added.map(function (a) {
      return {
        name: a.name, role: "staff", title: a.title || "渠道专员",
        phone: a.phone || "—", since: a.since, leads: 0, isLegal: false, channel: "",
        status: a.status || "active", avatar: a.avatar || pickAvatar(a.name)
      };
    }));
    var legalName = null;
    list.forEach(function (m) { if (m.isLegal) legalName = m.name; });
    var adminName = ov.adminName != null ? ov.adminName : legalName;
    return {
      list: list.map(function (m) {
        var o = (ov.overrides && ov.overrides[m.name]) || {};
        return enrich(m, ctx, o, adminName);
      }),
      adminName: adminName,
      legalName: legalName
    };
  }

  function findMember(model, name) {
    for (var i = 0; i < model.list.length; i++) {
      if (model.list[i].name === name) return model.list[i];
    }
    return null;
  }

  function ownerOf(list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].isLegal || list[i].role === "boss" || list[i].role === "admin") return list[i];
    }
    return list[0] || null;
  }

  /* 当前登录者姓名（（我）标记的唯一定义：仅当前身份本人） */
  function loginName(ctx) {
    if (ctx.identity === "staff" || ctx.identity === "partner") return ctx.staffName || "";
    var o = ownerOf(membersModel(ctx).list);
    return o ? o.name : "";
  }

  /* 操作权限判定：管理员可添加成员、暂停 / 终止成员权限 */
  function canManage(ctx) {
    if (ctx.readonly) return false;
    if (_V.manage) return true;
    if (ctx.identity === "staff") {
      return loginName(ctx) === membersModel(ctx).adminName;
    }
    return false;
  }
  /* 是否为法定代表人本人（不区分只读/可操作；用于全量查看权判定）。
     只读法人位可查看成员操作记录，但不具备任何写操作。 */
  function isLegalActor(ctx, model) {
    return !!model.legalName && loginName(ctx) === model.legalName;
  }
  /* 当前操作者是否为可操作的法定代表人（唯一可变更管理员委托；只读身份一律不具备委托变更权） */
  function isLegalOperator(ctx, model) {
    if (ctx.readonly) return false;
    return isLegalActor(ctx, model);
  }

  var STATE_VARIANTS = {
    admin: {
      label: "省级总代 · 管理员",
      manage: true,
      data: function (ctx) { return membersModel(ctx); },
      lockedNote: "团队信息已锁定，仅可查看"
    },
    staff: {
      label: "省级总代 · 企业成员",
      manage: false,
      data: function (ctx) { return membersModel(ctx); },
      lockedNote: "团队信息已锁定，仅可查看"
    }
  };

  var _V = null;
  function V() { return _V; }
  var _el = null, _ctx = null, _Uni = null;
  function rerender() { if (_el && _ctx && _Uni) mount(_el, _ctx, _Uni); }

  /* ---------- 法定代表人身份卡 ---------- */
  function ownerCardHtml(owner, ctx) {
    if (!owner) return "";
    var isMe = (ctx.identity === "admin" && owner.isLegal) || (ctx.identity === "staff" && owner.name === ctx.staffName);
    return '<section class="uh-sec"><div class="card tm-owner">' +
      avatarHtml(owner, false) +
      '<div class="tm-owner__main">' +
      '<div class="tm-owner__nm">' + ui.esc(owner.name) + (isMe ? '<span class="mc-self">（我）</span>' : "") + '</div>' +
      '<div class="tm-owner__role"><span class="uh-badge ' + owner.roleBadge + '">' + ui.esc(owner.roleLabel) + '</span></div>' +
      '</div>' +
      '</div></section>';
  }

  /* ---------- 成员摘要卡 ---------- */
  function memberCardHtml(m, ctx) {
    var isMe = m.name === loginName(ctx);
    var tags = '<span class="uh-badge ' + m.statusBadge + '">' + ui.esc(m.statusLabel) + '</span>';
    return '<section class="card tm-card' + (m.status === "terminated" || m.status === "suspended" ? " tm-off" : "") + '" data-act="open-member" data-name="' + ui.esc(m.name) + '" role="button" tabindex="0">' +
      avatarHtml(m, false) +
      '<div class="tm-card__main">' +
      '<div class="tm-card__row1">' +
      '<span class="tm-card__nm">' + ui.esc(m.name) + (isMe ? '<span class="mc-self">（我）</span>' : "") + '</span>' +
      '<span class="tm-card__tags">' + tags + '</span>' +
      '<span class="tm-card__chev">' + ui.icon("chev", 16) + '</span>' +
      '</div>' +
      '<div class="tm-card__role"></div>' +
      '</div>' +
      '</section>';
  }

  /* ---------- 成员详情弹窗 ---------- */
  function memberSheetBody(m, ctx, model) {
    var kv = m.rows.map(function (r) {
      return '<div class="uh-kv"><span class="k">' + ui.esc(r.k) + '</span><span class="v">' + ui.esc(r.v) + '</span></div>';
    }).join("");
    var brief = (m.rows[0] ? m.rows[0].v : "") + " · " + (m.rows[2] ? m.rows[2].v : "");
    var head =
      '<div class="tm-detail__head">' +
      avatarHtml(m, true) +
      '<div class="tm-detail__id">' +
      '<div class="tm-detail__nm">' + ui.esc(m.name) +
      '<span class="uh-badge ' + m.statusBadge + '">' + ui.esc(m.statusLabel) + '</span></div>' +
      '<div class="tm-detail__sub"><span class="uh-badge ' + m.roleBadge + '">' + ui.esc(m.roleLabel) + '</span> ' + ui.esc(brief) + '</div>' +
      '</div></div>';
    var note =
      '<div class="uh-clause"><div class="c">' + ui.esc(ROLE_META[m.roleKey].note) + '</div></div>';
    if (m.isAdmin && !m.isLegal) {
      note += '<div class="uh-clause"><div class="no">委托关系</div><div class="c">由法定代表人 <b>' + ui.esc(model.legalName || "—") +
        '</b> 委托；法定代表人可随时更换或撤销该委托。</div></div>';
    }
    if (m.status === "terminated") {
      note += '<div class="uh-clause"><div class="no">终止档案</div><div class="c">该成员应用权限已终止，档案归档只读，不可撤销。' +
        (m.statusReason ? ' 终止原因：' + ui.esc(m.statusReason) : '') + '</div></div>';
    }
    return head + '<div class="tm-detail__kv">' + kv + '</div>' + note;
  }

  /* 弹窗底部固定操作按钮（按身份与权限显隐；danger 在左、primary 在右） */
  function memberActs(m, ctx, model) {
    var manage = canManage(ctx);
    var legalActor = isLegalActor(ctx, model);
    var legalOp = isLegalOperator(ctx, model);
    var items = [];
    if (m.isLegal) return items;
    if (m.status === "terminated") return items;

    /* 查看类入口：管理者 / 法定代表人全量；本人只读查看本人。只读法人可查看记录。 */
    var viewer = manage || legalActor || m.name === loginName(ctx);

    if (viewer) {
      items.push({ act: "records", t: "操作记录", kind: "ghost" });
    }
    /* 状态管控：仅管理员（manage）。法人只读，不执行暂停 / 终止。 */
    if (manage) {
      if (m.status === "suspended") {
        items.push({ act: "resume", t: "恢复应用权限", kind: "primary" });
        items.push({ act: "terminate", t: "终止应用权限", kind: "danger" });
      } else {
        items.push({ act: "suspend", t: "暂停应用权限", kind: "danger" });
        items.push({ act: "terminate", t: "终止应用权限", kind: "danger" });
      }
    }
    /* 管理员委托：仅法人；非法人在职成员均可被委托 */
    if (legalOp && !m.isAdmin) {
      items.push({ act: "delegate", t: "设为管理员", kind: "primary" });
    }
    return items;
  }

  function openMemberSheet(ctx, Uni, name) {
    var model = membersModel(ctx);
    var m = findMember(model, name);
    if (!m) return;
    var body = memberSheetBody(m, ctx, model);
    var ft = memberActs(m, ctx, model).map(function (it) {
      return {
        t: it.t, kind: it.kind,
        onClick: function (sh) { sh.close(); handleMemberAct(it.act, ctx, Uni, name); return false; }
      };
    });
    var sh = Uni.sheet({ title: "成员详情", body: body, footer: ft });
  }

  function handleMemberAct(act, ctx, Uni, name) {
    if (act === "delegate") delegateTo(ctx, Uni, name);
    else if (act === "change-admin") openChangeAdmin(ctx, Uni);
    else if (act === "revoke-admin") revokeAdmin(ctx, Uni, name);
    else if (act === "records") openRecordsSheet(ctx, Uni, name);
    else if (act === "suspend") statusDialog(ctx, Uni, name, "suspended");
    else if (act === "resume") statusDialog(ctx, Uni, name, "active");
    else if (act === "terminate") statusDialog(ctx, Uni, name, "terminated");
  }

  /* ---------- 管理员委托流程（仅法定代表人） ---------- */
  function delegateTo(ctx, Uni, name) {
    var model = membersModel(ctx);
    var cur = findMember(model, model.adminName);
    var curTxt = cur ? (cur.isLegal ? "法定代表人兼任" : "成员「" + cur.name + "」") : "未设置";
    Uni.center({
      title: "设为管理员",
      body:
        '<div class="uh-clause"><div class="c">将 <b>' + ui.esc(name) + '</b> 设为管理员后，其将获得团队管理与经营终审权限。' +
        '当前管理员为 ' + ui.esc(curTxt) + '，确认后自动卸任为成员。</div></div>',
      footer: [
        { t: "取消", kind: "ghost", onClick: function (ov) { ov.close(); } },
        {
          t: "确认委托", kind: "primary",
          onClick: function (ov) {
            var o = loadOverride();
            o.adminName = name;
            saveOverride(o);
            Uni.toast("已委托 " + name + " 为管理员", "ok");
            ov.close();
            rerender();
            return true;
          }
        }
      ]
    });
  }

  function openChangeAdmin(ctx, Uni) {
    var model = membersModel(ctx);
    /* 委托候选：非法人、未终止 */
    var candidates = model.list.filter(function (m) {
      return !m.isLegal && m.status !== "terminated";
    });
    if (!candidates.length) { Uni.toast("暂无可委托的在职成员", "err"); return; }
    var picked = "";
    var rows = candidates.map(function (m) {
      return '<button type="button" class="tm-pick" data-pick="' + ui.esc(m.name) + '">' +
        '<div class="uh-avatar tm-avatar ' + m.roleAv + '">' + (m.isAdmin ? ui.icon("shield", 18) : '<span class="tm-initial">' + ui.esc(m.initial) + '</span>') + '</div>' +
        '<div class="tm-pick__main">' +
        '<div class="tm-pick__nm">' + ui.esc(m.name) + '</div>' +
        '<div class="tm-pick__sub">' + ui.esc(m.rows[0] ? m.rows[0].v : "") + ' · ' + ui.esc(m.rows[1] ? m.rows[1].v : "") + '</div>' +
        '</div>' +
        '<span class="tm-pick__radio"></span>' +
        '</button>';
    }).join("");
    var body =
      '<div class="uh-eyebrow">选择新的管理员</div>' +
      '<div class="tm-picklist">' + rows + '</div>' +
      '<div class="uh-readnote">' + ui.icon("info", 15) +
      '<span>确认后原管理员自动卸任为成员。</span></div>';
    var sh = Uni.sheet({
      title: "更换管理员委托",
      body: body,
      footer: [
        { t: "取消", kind: "ghost", onClick: function (s) { s.close(); } },
        {
          t: "确认更换", kind: "primary",
          onClick: function (s) {
            if (!picked) { Uni.toast("请选择新的管理员", "err"); return false; }
            var o = loadOverride();
            o.adminName = picked;
            saveOverride(o);
            Uni.toast("管理员已更换为 " + picked, "ok");
            s.close();
            rerender();
            return true;
          }
        }
      ]
    });
    Array.prototype.forEach.call(sh.querySelectorAll("[data-pick]"), function (row) {
      row.addEventListener("click", function () {
        picked = this.getAttribute("data-pick");
        Array.prototype.forEach.call(sh.querySelectorAll("[data-pick]"), function (r) {
          r.classList.toggle("tm-pick--on", r === this);
        }, this);
      });
    });
  }

  function revokeAdmin(ctx, Uni, name) {
    var model = membersModel(ctx);
    Uni.center({
      title: "撤销管理员委托",
      body:
        '<div class="uh-clause"><div class="c">撤销后 <b>' + ui.esc(name) + '</b> 回到成员身份，' +
        '经营终审与团队管理权回归法定代表人 <b>' + ui.esc(model.legalName || "—") + '</b>。</div></div>',
      footer: [
        { t: "取消", kind: "ghost", onClick: function (ov) { ov.close(); } },
        {
          t: "确认撤销", kind: "danger",
          onClick: function (ov) {
            var o = loadOverride();
            o.adminName = model.legalName;
            saveOverride(o);
            Uni.toast("已撤销管理员委托", "ok");
            ov.close();
            rerender();
            return true;
          }
        }
      ]
    });
  }

  /* ---------- 操作记录（权限状态变更，时间倒序） ---------- */
  function openRecordsSheet(ctx, Uni, name) {
    var model = membersModel(ctx);
    var m = findMember(model, name);
    if (!m) return;
    var rows = [];
    (m.statusLog || []).forEach(function (r) {
      var lab = { suspended: "暂停应用权限", active: "恢复应用权限", terminated: "终止应用权限" }[r.to] || r.to;
      rows.push({ at: r.at, title: lab, desc: r.reason ? "原因：" + r.reason : "", note: r.by ? "操作人：" + r.by : "" });
    });
    rows.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
    var body = rows.length
      ? rows.map(function (r) {
          return '<div class="uh-todo-row"><div class="mn"><span class="amt">' + ui.esc(r.title) + '</span>' +
            '<span class="mt">' + ui.esc(r.desc) + (r.note ? " · " + ui.esc(r.note) : "") + '</span>' +
            '<span class="mt">' + ui.esc(r.at) + '</span></div></div>';
        }).join("")
      : '<div class="uh-dim">暂无操作记录</div>';
    Uni.sheet({ title: "操作记录 · " + m.name, body: body });
  }

  /* ---------- 权限状态管控：暂停 / 恢复 / 终止（仅管理员） ---------- */
  function statusDialog(ctx, Uni, name, to) {
    var model = membersModel(ctx);
    var m = findMember(model, name);
    if (!m) return;
    var ST_LABEL = { suspended: "暂停", active: "恢复", terminated: "终止" };
    var M = {
      suspended: { ok: "确认暂停", danger: false, note: "暂停后其名下渠道码与线索冻结、不计入团队业绩；可随时恢复。" },
      active:    { ok: "确认恢复", danger: false, note: "恢复后其名下渠道码、线索与业务一并恢复计入。" },
      terminated:{ ok: "确认终止", danger: true, note: "终止后解除成员应用权限，档案归档只读、不可撤销；请谨慎操作。" }
    }[to];
    var needReason = to !== "active";
    Uni.center({
      title: ST_LABEL[to] + "应用权限",
      body:
        '<div class="uh-clause"><div class="c">' + M.note + '</div></div>' +
        (needReason
          ? '<div class="field" style="margin-top:10px"><label class="field-label">原因（将留痕在操作记录中）</label>' +
            '<textarea class="textarea" id="tm-status-reason" placeholder="说明操作原因"></textarea></div>'
          : ""),
      footer: [
        { t: "取消", kind: "ghost", onClick: function (ov) { ov.close(); } },
        {
          t: M.ok, kind: M.danger ? "danger" : "primary",
          onClick: function (ov) {
            var v = needReason ? ((ov.querySelector("#tm-status-reason").value || "").trim()) : "";
            if (needReason && !v) { Uni.toast("请填写操作原因", "err"); return false; }
            var o = loadOverride();
            var orr = o.overrides[name] = o.overrides[name] || {};
            orr.status = to;
            orr.statusAt = todayStr();
            if (to !== "active") orr.statusReason = v; else { delete orr.statusReason; }
            orr.statusLog = orr.statusLog || [];
            orr.statusLog.unshift({ at: todayStr(), to: to, reason: v, by: "管理员" });
            /* 终止的若是当前管理员，自动解除委托并回归法定代表人 */
            if (to === "terminated" && o.adminName === name && model.legalName) o.adminName = model.legalName;
            saveOverride(o);
            Uni.toast(ST_LABEL[to] + "成功：" + name, "ok");
            ov.close();
            rerender();
            return true;
          }
        }
      ]
    });
  }

  function todayStr() {
    var d = new Date(), p = function (n) { return n < 10 ? "0" + n : "" + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  /* ---------- 列表区 HTML ---------- */
  function listHtml(model, ctx, manage) {
    var q = searchKw().trim().toLowerCase();
    var filtered = q ? model.list.filter(function (m) {
      return m.name.toLowerCase().indexOf(q) > -1 || String(m.rows[1] ? m.rows[1].v : "").toLowerCase().indexOf(q) > -1;
    }) : model.list;
    var on = filtered.filter(function (m) { return m.status !== "terminated"; });
    var off = filtered.filter(function (m) { return m.status === "terminated"; });
    var h = "";
    h += '<section class="uh-sec"><div class="uh-sechead"><span class="lbl">成员</span>' +
      '<span class="uh-badge uh-badge--mute">' + on.length + ' 人</span></div>' +
      (on.length ? on.map(function (m) { return memberCardHtml(m, ctx); }).join("") :
        '<div class="card" style="padding:18px 14px"><div class="uh-readnote">' + ui.icon("users", 15) +
        '<span>' + (q ? "没有匹配的在职成员" : "暂无在职成员") + '</span></div></div>') +
      '</section>';
    if (off.length) {
      h += '<section class="uh-sec"><div class="uh-sechead"><span class="lbl">已终止</span>' +
        '<span class="uh-badge uh-badge--mute">' + off.length + ' 人</span></div>' +
        off.map(function (m) { return memberCardHtml(m, ctx); }).join("") + '</section>';
    }
    h += '<section class="uh-sec"><div class="card">' +
      '<div class="uh-finhead" style="margin-bottom:4px"><span class="uh-eyebrow">成员管理说明</span></div>' +
      '<div class="uh-clause"><div class="c">团队成员直属省代，按本人渠道与线索参与归账，不挂合作企业、不设独立返现比例。</div>' +
      '<div class="c">法定代表人可委托一名成员为管理员（经营终审），并可随时更换或撤销委托；管理员可添加成员、暂停或终止成员应用权限。</div>' +
      '<div class="c">管理员与法定代表人可查看成员操作记录；暂停成员后其名下渠道码与线索冻结、不计入团队业绩，终止后档案归档只读。</div></div>' +
      (manage ? '<div class="uh-readnote">' + ui.icon("info", 15) + '<span>团队成员上限 ' + TEAM_LIMIT + ' 人，成员新增后自动持久保存。</span></div>' : '') +
      '</div></section>';
    return h;
  }

  /* ---------- 唯一渲染路径 ---------- */
  function mount(el, ctx, Uni) {
    _V = Uni.stateVariantFor(STATE_VARIANTS, ctx.identity);
    _el = el; _ctx = ctx; _Uni = Uni;
    var model = _V.data(ctx);
    var owner = ownerOf(model.list);
    var manage = canManage(ctx);
    var legalOp = isLegalOperator(ctx, model);

    var html = "";
    if (ctx.readonly) {
      html += '<section class="uh-sec"><div class="uh-lockbar">' + ui.icon("lock", 18) +
        '<div><span class="lb-t">' + ui.esc(Uni.lockTitle(ctx, _V)) + '（仅可查看）</span>' +
        '<span class="lb-s">' + ui.esc(_V.lockedNote) + '</span></div></div></section>';
    }
    html += ownerCardHtml(owner, ctx);

    html += '<section class="uh-sec"><div class="tm-tools">' +
      '<div class="tm-search">' + ui.icon("search", 16) +
      '<input id="tm-search-input" placeholder="搜索成员姓名 / 电话"></div>' +
      '</div></section>';

    html += '<div id="tm-list">' + listHtml(model, ctx, manage) + '</div>';

    el.innerHTML = html;
    bindEvents(el, ctx, Uni, model, legalOp);
    initCta(ctx, manage, legalOp);
  }

  /* ---------- 底部固定悬浮操作条 ---------- */
  function initCta(ctx, manage, legalOp) {
    var bar = document.querySelector(".tm-cta");
    if (!bar) return;
    var add = document.getElementById("tm-cta-add");
    var chg = document.getElementById("tm-cta-admin");
    var showAdd = !!manage, showChg = !!legalOp;
    if (add) {
      if (!add.getAttribute("data-ic")) {
        add.setAttribute("data-ic", "1");
        add.insertAdjacentHTML("afterbegin", ui.icon("user-plus", 16));
      }
      add.style.display = showAdd ? "" : "none";
      add.onclick = showAdd ? function () { openAddSheet(ctx, Uni); } : null;
    }
    if (chg) {
      if (!chg.getAttribute("data-ic")) {
        chg.setAttribute("data-ic", "1");
        chg.insertAdjacentHTML("afterbegin", ui.icon("shield", 16));
      }
      chg.style.display = showChg ? "" : "none";
      chg.onclick = showChg ? function () { openChangeAdmin(ctx, Uni); } : null;
    }
    bar.style.display = (showAdd || showChg) ? "" : "none";
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents(el, ctx, Uni, model, legalOp) {
    var inp = el.querySelector("#tm-search-input");
    if (inp) {
      inp.value = searchKw();
      inp.addEventListener("input", function () {
        setSearchKw(this.value);
        var l = document.getElementById("tm-list");
        if (l) { l.innerHTML = listHtml(membersModel(ctx), ctx, canManage(ctx)); bindListEvents(l, ctx, Uni); }
      });
    }
    bindListEvents(el, ctx, Uni);
  }
  function bindListEvents(root, ctx, Uni) {
    root.querySelectorAll("[data-act='open-member']").forEach(function (n) {
      function open() { openMemberSheet(ctx, Uni, n.getAttribute("data-name")); }
      n.addEventListener("click", open);
      n.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
  }

  /* ---------- 添加成员（管理权持有者） ---------- */
  function openAddSheet(ctx, Uni) {
    var total = membersModel(ctx).list.length;
    if (total >= TEAM_LIMIT) { Uni.toast("成员数已达上限 " + TEAM_LIMIT + " 人", "err"); return; }
    var sh = Uni.sheet({
      title: "添加成员",
      body:
        '<div class="field"><label class="field-label">姓名<span class="req">*</span></label>' +
        '<input class="input" id="tm-name" maxlength="12" placeholder="请输入成员姓名"></div>' +
        '<div class="field"><label class="field-label">手机号<span class="req">*</span></label>' +
        '<input class="input" id="tm-mobile" type="tel" inputmode="numeric" maxlength="11" placeholder="输入 11 位手机号"></div>' +
        '<div class="field"><label class="field-label">职务</label>' +
        '<input class="input" id="tm-title" maxlength="12" placeholder="如：渠道专员"></div>' +
        '<div class="uh-readnote">' + ui.icon("info", 15) + '<span>新增为团队成员：仅可管理本人渠道与线索，经营终审权由法定代表人及其委托的管理员持有。</span></div>',
      footer: [
        { t: "取消", kind: "ghost", onClick: function (sh2) { sh2.close(); } },
        {
          t: "添加", kind: "primary",
          onClick: function (sh2) {
            var name = ((sh2.querySelector("#tm-name") || {}).value || "").trim();
            var mob = ((sh2.querySelector("#tm-mobile") || {}).value || "").trim();
            var title = ((sh2.querySelector("#tm-title") || {}).value || "").trim();
            if (!name) { Uni.toast("请输入成员姓名", "err"); return false; }
            if (!/^1\d{10}$/.test(mob)) { Uni.toast("请输入 11 位有效手机号", "err"); return false; }
            var o = loadOverride();
            if (membersModel(ctx).list.length + 1 > TEAM_LIMIT) { Uni.toast("成员数已达上限 " + TEAM_LIMIT + " 人", "err"); return false; }
            var d = new Date();
            o.added.push({
              name: name, phone: mob, title: title || "渠道专员",
              since: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"),
              status: "active"
            });
            saveOverride(o);
            Uni.toast("已添加成员：" + name, "ok");
            rerender();
            return true;
          }
        }
      ]
    });
  }

  window.Uni.register({
    view: "uni-team",
    route: "team.html",
    modes: ["province"],
    STATE_VARIANTS: STATE_VARIANTS,
    mount: mount
  });
})();
