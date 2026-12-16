/* ============================================================================
   收支明细 · 条目详情弹层（js/tx-sheet.js）
   —— 钱包首页「收支明细」除对公转账外的每一条记录，点开都由本模块渲染：
      账户充值 / 余额提现（含在途审批五态）/ 消费支出 / 退款入账 / 分销返佣 / 订单收款
   对公转账沿用 js/corp-sheet.js（CorpSheet），编号与回单逻辑独立，互不覆盖。
   依赖：UI.sheet（common.js）、BalanceStore（stores.js）、DataBus（databus.js）
   ========================================================================== */
(function () {
  'use strict';

  var sh = null;
  var cur = null;              /* { kind:'wd'|'log', id, rec } */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function money(n) { return (window.UI && UI.money) ? UI.money(Math.abs(Number(n) || 0)) : '¥' + Math.abs(Number(n) || 0); }
  function fmt(ts) {
    if (!ts) return '';
    var d = new Date(ts); if (isNaN(d)) return '';
    return (d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function fmtFull(ts) {
    if (!ts) return '';
    var d = new Date(ts); if (isNaN(d)) return '';
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function copyText(text, label) {
    try {
      var ta = document.createElement('textarea');
      ta.value = String(text);
      ta.style.position = 'fixed'; ta.style.top = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      UI.toast((label || '内容') + '已复制', 'ok');
    } catch (e) { UI.toast('复制失败，可长按手动复制', 'warn'); }
  }

  /* ---------- 状态元数据 ---------- */
  var WD_STATUS = {
    pending:   { label: '待审核',   chip: 'warn' },
    first_ok:  { label: '初审通过',  chip: 'pri' },
    paid:      { label: '已到账',   chip: 'ok' },
    rejected:  { label: '已驳回',   chip: 'fail' },
    cancelled: { label: '已撤销',   chip: 'gray' }
  };
  var METHOD_LB = {
    wechat: '微信支付', alipay: '支付宝', bank: '银行卡', balance: '余额支付',
    corp: '对公转账', rebate: '分销佣金', in: '余额', pay: '余额支付'
  };
  function methodLabel(m) { return METHOD_LB[m] || (m || '余额'); }

  function logMeta(l) {
    var t = l.type || 'pay';
    if (t === 'recharge') return { key: 'recharge', name: '账户充值', icon: 'wallet', tint: 'rgba(176,138,60,.16)', color: 'var(--primary-dim)', chip: '已入账', chipCls: 'ok' };
    if (t === 'withdraw') return { key: 'withdraw', name: '余额提现', icon: 'bank', tint: 'rgba(37,99,235,.12)', color: '#2563EB', chip: '已到账', chipCls: 'ok' };
    if (t === 'refund') return { key: 'refund', name: '退款入账', icon: 'swap', tint: 'rgba(82,196,26,.12)', color: 'var(--success)', chip: '已入账', chipCls: 'ok' };
    if (t === 'rebate') return { key: 'rebate', name: '分销返佣', icon: 'share', tint: 'rgba(82,196,26,.12)', color: 'var(--success)', chip: '已入账', chipCls: 'ok' };
    if (t === 'in') return { key: 'in', name: '订单收款', icon: 'wallet', tint: 'rgba(22,22,22,.06)', color: 'var(--text-2)', chip: '已入账', chipCls: 'ok' };
    /* [FEAT 余额支付进解锁] 余额支付解锁的两类流水，与钱包首页 TX_LOG 同名同色 */
    if (t === 'unlock') return { key: 'unlock', name: '信息解锁', icon: 'eye', tint: 'rgba(176,138,60,.16)', color: 'var(--primary-dim)', chip: '已支付', chipCls: 'gray' };
    if (t === 'delegate') return { key: 'delegate', name: '委托信息解锁', icon: 'doc', tint: 'rgba(37,99,235,.12)', color: '#2563EB', chip: '已支付', chipCls: 'gray' };
    return { key: 'pay', name: '消费支出', icon: 'wallet', tint: 'rgba(22,22,22,.06)', color: 'var(--text-2)', chip: '已支付', chipCls: 'gray' };
  }

  /* ---------- 数据读取 ---------- */
  function findWd(id) {
    try {
      var a = (window.DataBus && DataBus.withdrawals) ? DataBus.withdrawals() : [];
      for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    } catch (e) {}
    return null;
  }
  function findLog(id) {
    try {
      var logs = (window.BalanceStore ? BalanceStore.read().logs : []) || [];
      for (var i = 0; i < logs.length; i++) if (logs[i].id === id) return logs[i];
    } catch (e) {}
    return null;
  }

  /* ---------- 纵向流程时间线 ---------- */
  function node(label, time, state, desc) {
    return { l: label, t: time || 0, s: state || 'wait', d: desc || '' };
  }
  function timeline(nodes) {
    var html = '<div class="ts-tl">';
    nodes.forEach(function (n, i) {
      var dot = '';
      if (n.s === 'done') dot = '<svg class="ic"><use href="#i-check"/></svg>';
      else if (n.s === 'fail') dot = '<svg class="ic"><use href="#i-x"/></svg>';
      else if (n.s === 'active') dot = '<svg class="ic"><use href="#i-clock"/></svg>';
      html += '<div class="ts-tl-i ' + n.s + (i === nodes.length - 1 ? ' last' : '') + '">' +
        '<div class="ts-tl-rail"><span class="ts-dot">' + dot + '</span></div>' +
        '<div class="ts-tl-b"><div class="ts-tl-lb">' + esc(n.l) + '</div>' +
        (n.t ? '<div class="ts-tl-tm">' + fmt(n.t) + '</div>' : '') +
        (n.d ? '<div class="ts-tl-d">' + n.d + '</div>' : '') +
        '</div></div>';
    });
    return html + '</div>';
  }

  function wdSteps(r) {
    var st = r.status;
    var amt = money(r.amount);
    var A = fmt(r.appliedAt);
    if (st === 'pending') return [
      node('已提交申请', r.appliedAt, 'done', amt + ' 已冻结，等待平台审核'),
      node('平台审核中', 0, 'active', '一般 2 小时内完成初审，请留意站内通知'),
      node('打款到账', 0, 'wait')
    ];
    if (st === 'first_ok') return [
      node('已提交申请', r.appliedAt, 'done'),
      node('初审通过', r.firstAt, 'done', esc(r.firstNote || '账户信息核对无误')),
      node('财务打款中', 0, 'active', '预计 2 小时内到账至 ' + esc(r.bank || '银行卡')),
      node('已到账', 0, 'wait')
    ];
    if (st === 'paid') return [
      node('已提交申请', r.appliedAt, 'done'),
      node('初审通过', r.firstAt || r.paidAt, 'done'),
      node('财务打款', r.paidAt, 'done'),
      node('已到账', r.paidAt, 'done', amt + ' 已打款至 ' + esc(r.bank || '银行卡'))
    ];
    if (st === 'rejected') return [
      node('已提交申请', r.appliedAt, 'done'),
      node('审核未通过', r.rejectedAt, 'fail', esc(r.note || '资料核验未通过')),
      node('资金已解冻', r.rejectedAt, 'done', amt + ' 已退回可用余额')
    ];
    return [
      node('已提交申请', r.appliedAt, 'done'),
      node('用户撤销', r.cancelledAt, 'fail', amt + ' 已解冻回可用余额')
    ];
  }

  function logSteps(l, meta) {
    var t = l.ts || Date.now();
    var pre = function (min) { return t - (min || 2) * 60000; };
    var amt = money(l.amount);
    if (meta.key === 'recharge') return [
      node('发起充值', pre(3), 'done', methodLabel(l.method)),
      node('支付成功', pre(1), 'done', esc(l.orderNo || '') ? '交易号 ' + esc(l.orderNo) : ''),
      node('已入账', t, 'done', amt + ' 已计入余额')
    ];
    if (meta.key === 'withdraw') return [
      node('已提交申请', pre(30), 'done'),
      node('平台审核通过', pre(20), 'done'),
      node('已到账', t, 'done', amt + ' 已打入绑定银行卡')
    ];
    if (meta.key === 'refund') return [
      node('退款申请', pre(40), 'done', esc(l.reason || '退款')),
      node('平台审核通过', pre(10), 'done'),
      node('已退回余额', t, 'done', amt + ' 已原路退回余额')
    ];
    if (meta.key === 'rebate') return [
      node('佣金生成', pre(5), 'done', esc(l.reason || '分销返佣')),
      node('已计入余额', t, 'done', amt + ' 可用于消费或提现')
    ];
    if (meta.key === 'in') return [
      node('订单完成', pre(30), 'done', esc(l.reason || '订单结算')),
      node('结算入账', t, 'done', amt + ' 已计入余额')
    ];
    return [
      node('提交订单', pre(1), 'done'),
      node('支付成功', t, 'done', amt + ' 已从余额扣减'),
      node('已完成', t, 'done')
    ];
  }

  /* ---------- 信息卡 ---------- */
  function row(k, v, opts) {
    opts = opts || {};
    return '<div class="cs-row"><span class="k">' + esc(k) + '</span>' +
      '<span class="v' + (opts.mono ? ' mono' : '') + '">' + (opts.raw ? v : esc(v || '—')) + '</span>' +
      (opts.copy ? '<button type="button" class="cs-copy" data-copy="' + esc(opts.copy) + '">复制</button>' : '') +
      '</div>';
  }

  function wdInfo(r) {
    var done = r.status === 'paid' ? r.paidAt : (r.status === 'rejected' ? r.rejectedAt : (r.status === 'cancelled' ? r.cancelledAt : 0));
    var html = '<div class="cs-card">' +
      row('提现单号', r.id, { mono: true, copy: r.id }) +
      row('提现方式', methodLabel(r.method)) +
      row('到账账户', r.bank || '—') +
      row('提现金额', money(r.amount), { mono: true }) +
      row('手续费', '¥0.00', { mono: true }) +
      row('实际到账', money(r.amount), { mono: true }) +
      row('申请时间', fmtFull(r.appliedAt)) +
      (done ? row('完成时间', fmtFull(done)) : '') +
      (r.note ? row('备注', r.note) : '') +
      '</div>';
    return html;
  }

  function logInfo(l, meta) {
    return '<div class="cs-card">' +
      row('交易单号', l.id || '—', { mono: true, copy: l.id || '' }) +
      row('交易类型', meta.name) +
      row('支付方式', l.channel || methodLabel(l.method)) +
      row('交易金额', (l.amount > 0 ? '+' : '-') + money(l.amount), { mono: true }) +
      row('交易时间', fmtFull(l.ts)) +
      (l.orderNo ? row('业务单号', l.orderNo, { mono: true, copy: l.orderNo }) : '') +
      (l.reason ? row('用途说明', l.reason) : '') +
      (l.note ? row('备注', l.note) : '') +
      '</div>';
  }

  /* ---------- 状态说明 ---------- */
  function noteOf(kind, r, meta) {
    if (kind === 'wd') {
      if (r.status === 'pending') return ['#i-info', '', '资金在审核期间处于<b>冻结</b>状态，不可用于其他支付；如不想提现，可点下方「撤销申请」立即解冻。'];
      if (r.status === 'first_ok') return ['#i-clock', '', '初审已通过，财务正在安排打款，通常 <b>2 小时内</b>到账，请保持银行卡正常状态。'];
      if (r.status === 'paid') return ['#i-check', '', '该笔提现已打款至 <b>' + esc(r.bank || '绑定银行卡') + '</b>，到账时间以银行处理为准。'];
      if (r.status === 'rejected') return ['#i-alert', 'warn', '<b>驳回原因：</b>' + esc(r.note || '资料核验未通过') + '。资金已解冻回可用余额，修改后可重新申请。'];
      return ['#i-x', 'warn', '你已主动撤销该笔申请，资金已<b>解冻</b>回可用余额。'];
    }
    if (meta.key === 'recharge') return ['#i-info', '', '充值金额可用于支付、解锁与消费；对公转账需财务核验后入账。'];
    if (meta.key === 'withdraw') return ['#i-info', '', '余额提现已于到期日打入绑定银行卡，可在银行卡账单中核对。'];
    if (meta.key === 'refund') return ['#i-info', '', '退款已原路退回余额，可在「收支明细」中继续查看后续流水。'];
    if (meta.key === 'unlock' || meta.key === 'delegate') return ['#i-info', '', '费用已从平台余额扣减。解锁信息原则上不退，信息严重不实、重复扣款等特殊情形可在「退款/申诉」中申请原路退回余额。'];
    if (meta.key === 'rebate') return ['#i-info', '', '分销返佣已计入余额，可按提现规则申请提现。'];
    if (meta.key === 'in') return ['#i-info', '', '订单结算款已计入余额，可用于提现或消费。'];
    return ['#i-info', '', '该笔消费已从余额扣减。会员及置顶、定向推送、按条加量等开通即生效的项目不支持退款。'];
  }

  /* ---------- 底部动作 ---------- */
  function footHtml(kind, r) {
    var btns;
    if (kind === 'wd' && r.status === 'pending') {
      btns = '<button type="button" class="btn btn-ghost" data-act="cancel" style="flex:1;">撤销申请</button>' +
        '<button type="button" class="btn btn-primary" data-act="close" style="flex:1;">完成</button>';
    } else if (kind === 'wd' && (r.status === 'rejected' || r.status === 'cancelled')) {
      btns = '<button type="button" class="btn btn-primary btn-block btn-lg" data-act="again">重新申请提现</button>';
    } else {
      btns = '<button type="button" class="btn btn-primary btn-block btn-lg" data-act="close">完成</button>';
    }
    return '<div class="ts-foot">' + btns + '</div>';
  }

  /* ---------- 渲染 ---------- */
  function heroHtml(kind, r, meta) {
    var st = kind === 'wd' ? WD_STATUS[r.status] : { label: meta.chip, chip: meta.chipCls };
    var out = kind === 'wd' ? true : (r.amount < 0);   /* 提现记录金额为正数（申请金额），展示时按支出处理 */
    var sub = '';
    if (kind === 'wd') {
      sub = (r.bank || '银行卡') + (r.status === 'paid' ? ' · 已到账' : (r.status === 'rejected' || r.status === 'cancelled' ? ' · 资金已解冻' : ' · 预计 2 小时内到账'));
    } else {
      sub = (r.channel || methodLabel(r.method)) + (out ? ' · 已扣款' : ' · 已到账');
    }
    return '<div class="ts-hero">' +
      '<div class="ts-hero-l">' + (out ? '支出金额' : '收入金额') + '</div>' +
      '<div class="ts-hero-v ' + (out ? 'is-out' : 'is-in') + '">' + (out ? '-' : '+') + money(r.amount) + '</div>' +
      '<div class="ts-chip ts-chip--' + st.chip + '">' + esc(st.label) + '</div>' +
      '<div class="ts-hero-sub">' + esc(sub) + '</div>' +
      '</div>';
  }

  function bodyHtml(kind, r) {
    var meta = kind === 'wd' ? { key: 'wd', name: '余额提现' } : logMeta(r);
    var n = noteOf(kind, r, meta);
    var html = heroHtml(kind, r, meta) +
      '<div class="ts-sec">处理进度</div>' +
      '<div class="ts-flowcard">' + timeline(kind === 'wd' ? wdSteps(r) : logSteps(r, meta)) + '</div>' +
      '<div class="ts-sec">' + (kind === 'wd' ? '提现信息' : '交易信息') + '</div>' +
      (kind === 'wd' ? wdInfo(r) : logInfo(r, meta)) +
      '<div class="cs-note' + (n[1] === 'warn' ? ' cs-note--warn' : '') + '"><svg class="ic"><use href="' + n[0] + '"/></svg><div>' + n[2] + '</div></div>' +
      footHtml(kind, r);
    return html;
  }

  function titleOf(kind, r, meta) {
    if (kind === 'wd') return '余额提现 · ' + ((WD_STATUS[r.status] || {}).label || '处理中');
    return meta.name + ' · ' + meta.chip;
  }

  function lift() {
    var foot = sh.querySelector('.sheet-foot');
    var box = sh.querySelector('.ts-foot');
    if (!foot || !box) return;
    var inner = document.createElement('div');
    inner.className = 'sheet-foot-inner';
    while (box.firstChild) inner.appendChild(box.firstChild);
    foot.innerHTML = '';
    foot.appendChild(inner);
    foot.style.display = 'block';
    sh.body().style.paddingBottom = 'calc(var(--sp-5) + 82px)';
  }

  function paint() {
    var kind = cur.kind, r = cur.rec;
    var meta = kind === 'wd' ? { key: 'wd', name: '余额提现' } : logMeta(r);
    sh.setText(titleOf(kind, r, meta));
    sh.body().innerHTML = bodyHtml(kind, r);
    sh.body().scrollTop = 0;
    bind();
  }

  /* 撤销提现：优先 DataBus 单一来源，缺失时退回本地改写 */
  function cancelWithdraw(id) {
    var r = findWd(id);
    if (!r) return;
    UI.dialog({
      title: '撤销提现申请',
      text: '撤销后 <b style="color:var(--primary)">' + money(r.amount) + '</b> 将立即解冻回可用余额，需要时须重新申请。',
      ok: '撤销申请', cancel: '再想想', danger: true,
      onOk: function () {
        var done = null;
        try { if (window.DataBus && DataBus.withdrawCancel) done = DataBus.withdrawCancel(id); } catch (e) {}
        if (!done) {
          /* 兜底：DataBus 不可用时直接改本地记录 + 解冻 */
          try {
            var all = JSON.parse(localStorage.getItem('engchain-withdrawals') || '[]');
            for (var i = 0; i < all.length; i++) if (all[i].id === id) {
              all[i].status = 'cancelled'; all[i].cancelledAt = Date.now();
              localStorage.setItem('engchain-withdrawals', JSON.stringify(all));
              var bs = (window.BalanceStore ? BalanceStore.read() : null);
              if (bs) { bs.frozen = Math.max(0, Math.round((bs.frozen - all[i].amount) * 100) / 100); BalanceStore.write(bs); }
              done = all[i];
              break;
            }
          } catch (e) {}
        }
        if (!done) { UI.toast('撤销失败，请稍后重试', 'err'); return; }
        try { sh && sh.close(); } catch (e) {}
        UI.toast('已撤销，资金已解冻', 'ok');
        try { window.dispatchEvent(new CustomEvent('engchain:tx-refresh')); } catch (e) {}
      }
    });
  }

  function bind() {
    Array.prototype.forEach.call(sh.querySelectorAll('.cs-copy'), function (b) {
      b.onclick = function () { copyText(b.getAttribute('data-copy'), '单号'); };
    });
    /* 底部按钮可能已被 lift() 移入 .sheet-foot，故在弹层根节点上查找 */
    var acts = sh.querySelectorAll('[data-act]');
    Array.prototype.forEach.call(acts, function (b) {
      b.onclick = function () {
        var act = b.getAttribute('data-act');
        if (act === 'close') { try { sh.close(); } catch (e) {} }
        else if (act === 'cancel') cancelWithdraw(cur.id);
        else if (act === 'again') location.href = 'withdraw.html';
      };
    });
  }

  function open(kind, id) {
    var rec = kind === 'wd' ? findWd(id) : findLog(id);
    if (!rec) { UI.toast('该记录不存在或已被清理', 'warn'); return; }
    cur = { kind: kind, id: id, rec: rec };
    if (sh) { try { sh.close(); } catch (e) {} sh = null; }
    sh = UI.sheet();
    sh.classList.add('ts-sheet');
    /* 钱包页启用了液态玻璃：详情弹层必须实底可读（与 CorpSheet 同一处理） */
    sh.style.setProperty('background', 'var(--bg-elev)', 'important');
    sh.style.setProperty('background-image', 'none', 'important');
    sh.style.setProperty('backdrop-filter', 'none', 'important');
    sh.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
    paint();
    sh.show();
    /* show() 内的 boostStickyFoot 找不到正文里的 .btn-block 会把 foot 收起，
       因此置底动作要在 show 之后再做（与 CorpSheet 同一顺序） */
    lift();
    return sh;
  }

  window.TxSheet = { open: open };
})();
