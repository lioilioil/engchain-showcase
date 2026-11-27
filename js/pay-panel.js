/* =====================================================================
   js/pay-panel.js —— 统一支付方式选择面板（复用 app.css .pm-* 类）
   - 供信息解锁、订单/会员/入驻/运营包/电签包等各场景复用
   - 余额足额仅用于判定「余额支付」是否可选；微信/支付宝恒可选，不依赖余额
   依赖：js/common.js（UI.money / UI.esc / UI.toast、PayOrder）；js/stores.js（CreditStore/BalanceStore 快照可由调用方传入）
   引入顺序：common.js → stores.js → pay-panel.js
   ===================================================================== */
(function () {
  'use strict';

  var META = {
    credit:  { name: '积分支付', icon: 'i-star',   color: '#D2B169' },
    balance: { name: '余额支付', icon: 'i-wallet', color: '#B08A3C' },
    wechat:  { name: '微信支付', icon: 'i-chat',   color: '#07C160' },
    alipay:  { name: '支付宝',   icon: 'i-box',   color: '#1677FF' },
    corp:    { name: '对公转账', icon: 'i-company', color: '#8A6D3B' }
  };

  function money(n) { return (window.UI && UI.money) ? UI.money(n) : ('¥' + (Number(n) || 0).toFixed(2)); }
  function esc(s) { return (window.UI && UI.esc) ? UI.esc(s) : String(s == null ? '' : s); }

  /*
   * create(opts)
   * opts:
   *  ids              可选方式 id 数组，如 ['credit','balance','wechat','alipay']
   *  rmb              人民币应付（余额 / 微信 / 支付宝 / 对公 文案用）
   *  creditCost       积分应付
   *  creditBalance    积分余额（不传则读 CreditStore）
   *  balanceAvailable 余额可用（不传则读 BalanceStore.available()）
   *  creditOk        积分是否参与「默认优先」（默认 true）
   *  actionLabel     固定按钮文案（传入后 label() 恒返回该文案，不再拼接方式名 / 金额；缺省回退动态文案）
   *  onSelect(id)     切换支付方式回调
   * 返回 { html, methods, defaultId, current(), label(id), bind(scopeEl) }
   */
  function create(opts) {
    opts = opts || {};
    var rmb = Math.round((Number(opts.rmb) || 0) * 100) / 100;
    var creditCost = Number(opts.creditCost) || 0;
    var creditBal = opts.creditBalance != null ? Number(opts.creditBalance)
      : (window.CreditStore ? CreditStore.read().balance : 0);
    var balCash = opts.balanceAvailable != null ? Number(opts.balanceAvailable)
      : (window.BalanceStore ? BalanceStore.available() : 0);

    var ids = (opts.ids && opts.ids.length) ? opts.ids : ['balance', 'wechat', 'alipay'];

    var methods = ids.map(function (id) {
      var meta = META[id] || { name: id, icon: 'i-wallet', color: '#B08A3C' };
      var m = { id: id, name: meta.name, icon: meta.icon, color: meta.color, ok: true, desc: '', tip: '' };
      if (id === 'credit') {
        var gapC = Math.max(0, creditCost - creditBal);
        m.ok = creditBal >= creditCost;
        m.desc = m.ok ? ('余额 ' + creditBal + ' 积分') : ('差 ' + gapC + ' 积分');
        m.tip = '积分不足，还需 ' + gapC + ' 积分，可改用其他方式';
      } else if (id === 'balance') {
        var gapB = Math.max(0, rmb - balCash);
        m.ok = balCash >= rmb;
        m.desc = m.ok ? ('可用 ' + money(balCash)) : ('差 ' + money(gapB));
        m.tip = '可用余额不足，还需 ' + money(gapB) + '，请先充值或改用其他方式';
      } else {
        /* wechat / alipay / corp：恒可选，不校验账户余额 */
        m.ok = true;
        m.desc = id === 'corp' ? '公对公打款 · 单笔 5 万内' : ('单次 ' + money(rmb));
      }
      return m;
    });

    if (window.PayOrder) methods = PayOrder.sort(methods);

    var usable = methods.filter(function (m) { return m.ok; });
    var pref = window.PayOrder ? PayOrder.defaultId(methods, { creditOk: opts.creditOk !== false }) : null;
    var cur = pref || (usable[0] && usable[0].id) || methods[0].id;
    var hitUsable = usable.some(function (m) { return m.id === cur; });
    if (!hitUsable) cur = (usable[0] || methods[0]).id;

    function label(id) {
      if (opts.actionLabel) return opts.actionLabel;
      switch (id) {
        case 'credit':  return '确认支付 · ' + creditCost + ' 积分';
        case 'balance': return '余额支付 ' + money(rmb);
        case 'wechat':  return '微信支付 ' + money(rmb);
        case 'alipay':  return '支付宝 ' + money(rmb);
        case 'corp':    return '对公转账 ' + money(rmb);
        default:        return '确认支付';
      }
    }

    var html = '<div class="unlock-paymethods"><div class="pm-label">选择支付方式</div><div class="pm-grid">' +
      methods.map(function (pm) {
        var dis = pm.ok ? '' : ' is-disabled';
        var sel = pm.id === cur ? ' selected' : '';
        return '<div class="pm-item' + dis + sel + '" data-pay="' + pm.id + '"' +
          (pm.ok ? '' : ' aria-disabled="true" data-tip="' + esc(pm.tip) + '"') + '>' +
          '<div class="pm-icon" style="background:' + pm.color + '15;color:' + pm.color + ';"><svg class="ic"><use href="#' + pm.icon + '"/></svg></div>' +
          '<div class="pm-body"><div class="pm-name">' + esc(pm.name) + (pm.ok ? '' : '<span class="pm-warn">不足</span>') + '</div>' +
          '<div class="pm-desc">' + esc(pm.desc) + '</div></div>' +
          '<div class="pm-radio"></div>' +
        '</div>';
      }).join('') + '</div></div>';

    function bind(scopeEl) {
      var root = scopeEl || document;
      var items = root.querySelectorAll('.pm-item');
      Array.prototype.forEach.call(items, function (item) {
        item.addEventListener('click', function () {
          if (item.classList.contains('is-disabled')) {
            if (window.UI && UI.toast) UI.toast(item.getAttribute('data-tip') || '该支付方式余额不足，请选择其他方式', 'warn');
            return;
          }
          Array.prototype.forEach.call(root.querySelectorAll('.pm-item'), function (i) { i.classList.remove('selected'); });
          item.classList.add('selected');
          cur = item.getAttribute('data-pay');
          if (opts.onSelect) opts.onSelect(cur);
        });
      });
    }

    return { html: html, methods: methods, defaultId: cur, current: function () { return cur; }, label: label, bind: bind };
  }

  window.PayPanel = { create: create, META: META };
})();
