/* ══════════════════════════════════════════════════════════
   解锁共享核心（UnlockCore）
   解锁态 / 定价 / 支付扣费 / 下单 / 身份门控，被供需详情页(detail.js)
   与企业招聘管理页(profile/my-jobs.html)共同引用。
   页面专属的支付 sheet UI、揭示动画仍留在各页面，不在本模块。
   依赖：data.js(MOCK)、common.js(UI)、stores.js(CreditStore/BalanceStore/deriveStatus)、
         databus.js(DataBus)、unlock-pricing.js(UnlockPricing)；MemberStore/PromoCard 可选。
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var UNLOCK_KEY = 'engchain-unlocked';
  var COUNT_KEY = 'engchain-unlock-count';

  function readLS(key) { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; } }
  function writeLS(key, o) { try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) { } }

  function ttlDays(rec) {
    var bk = rec && rec.bizKey;
    if (bk === 'talent') return 7;
    if (rec && rec.detailLevel === 'brief') return 7;
    return -1;
  }
  function recKey(rec) { return (rec.bizKey || 'unknown') + '_' + rec.id; }

  /* ---- 定价（委托 UnlockPricing 系统侧配置；发布方记录级 unlockLimit 优先，其次 unlock 审核覆盖层） ---- */
  function priceOf(rec) {
    var sys = (window.UnlockPricing && UnlockPricing.resolve(rec)) || { price: 19, original: null, unlockLimit: -1, match: null };
    var ov = rec && rec.unlock || null;
    var hasOv = !!ov;
    var price = (hasOv && typeof ov.price === 'number' && ov.price >= 0) ? ov.price : sys.price;
    var original = hasOv ? ov.original : sys.original;
    var unlockLimit = (rec && typeof rec.unlockLimit === 'number' && rec.unlockLimit != null) ? rec.unlockLimit : (hasOv && ov.unlockLimit != null) ? ov.unlockLimit : sys.unlockLimit;
    if (original != null && original > price) original = price;
    return {
      price: price, original: original, tiered: original != null && original > 0,
      mode: price === 0 ? 'free' : 'credit', unlockLimit: unlockLimit, system: sys
    };
  }
  function discount() {
    try { return window.CC && CC.discountRate ? CC.discountRate() : (window.creditDiscount ? creditDiscount() : 1); }
    catch (e) { return 1; }
  }
  function cnyRate() {
    try { var r = (MOCK.business.credits || {}).cnyToCreditRate; return (typeof r === 'number' && r > 0) ? r : 1; }
    catch (e) { return 1; }
  }

  /* ---- 解锁态持久化（本地模拟，与详情页同一 storage 键与 TTL 口径） ---- */
  var store = {
    KEY: UNLOCK_KEY,
    _read: function () { return readLS(UNLOCK_KEY); },
    _write: function (o) {
      writeLS(UNLOCK_KEY, o);
      try { window.dispatchEvent(new CustomEvent('engchain-unlock-changed', { detail: o })); } catch (e) { }
    },
    _key: recKey,
    _ttlDays: ttlDays,
    isFree: function (x) {
      if (x && typeof x === 'object') {
        if (x.bizKey === 'publish') return true;
        try { return priceOf(x).mode === 'free'; } catch (e) { return false; }
      }
      return x === 'publish';
    },
    isUnlocked: function (rec) {
      if (!rec) return false;
      try { if (new URLSearchParams(location.search).get('forceUnlock') === '1') return true; } catch (eF) { }
      if (this.isFree(rec)) return true;
      var hit = this._read()[this._key(rec)];
      if (!hit) return false;
      var days = ttlDays(rec);
      if (days < 0) return true;
      return (Date.now() - (hit.t || 0)) < days * 864e5;
    },
    mark: function (rec) { var o = this._read(); o[this._key(rec)] = { t: Date.now() }; this._write(o); },
    clear: function (rec) { var o = this._read(); delete o[this._key(rec)]; this._write(o); },
    reset: function () {
      try { localStorage.removeItem(UNLOCK_KEY); } catch (e) { }
      try { window.dispatchEvent(new CustomEvent('engchain-unlock-changed', { detail: {} })); } catch (e) { }
    }
  };

  /* ---- 解锁人次计数（达限整条下架口径，与详情页一致） ---- */
  var counter = {
    KEY: COUNT_KEY,
    _read: function () { return readLS(COUNT_KEY); },
    _write: function (o) { writeLS(COUNT_KEY, o); },
    _key: recKey,
    limitOf: function (rec) {
      try { var up = priceOf(rec); return (up && typeof up.unlockLimit === 'number') ? up.unlockLimit : -1; } catch (e) { return -1; }
    },
    count: function (rec) { var r = this._read()[this._key(rec)]; return (r && r.count) || 0; },
    isReached: function (rec) { var lim = this.limitOf(rec); return lim === -1 ? false : this.count(rec) >= lim; },
    increment: function (rec) {
      var o = this._read(); var k = this._key(rec);
      var cur = (o[k] && o[k].count) || 0;
      o[k] = { count: cur + 1, lastAt: Date.now() };
      this._write(o); return o[k].count;
    },
    reset: function (rec) { var o = this._read(); delete o[this._key(rec)]; this._write(o); },
    resetAll: function () { try { localStorage.removeItem(COUNT_KEY); } catch (e) { } }
  };

  /* ---- 身份门控：游客→登录；未实名→实名；实名及以上放行 ---- */
  function gate() {
    var st = '';
    try { st = window.deriveStatus ? deriveStatus() : ''; } catch (e) { st = ''; }
    var authed = ['realname', 'pro', 'enterprise', 'resident', 'partner'].indexOf(st) >= 0;
    if (authed) return { pass: true };
    var isGuest = false;
    try {
      if (window.deriveIdentity) isGuest = !!deriveIdentity().isGuest;
      else { var d = JSON.parse(localStorage.getItem('engchain-state') || '{}'); isGuest = d.status === 'guest'; }
    } catch (e) { }
    return { pass: false, isGuest: isGuest, label: isGuest ? '登录 / 注册后解锁完整信息' : '实名认证后解锁完整信息' };
  }

  /* ---- 解锁订单（type=unlock；积分单不写人民币金额） ---- */
  function recordOrder(rec, pay) {
    try {
      if (!window.DataBus || typeof DataBus.addOrder !== 'function' || !rec) return null;
      var me = (DataBus.current && DataBus.current()) || {};
      if (!me.id) return null;
      var m = pay || {};
      var isCreditPay = m.method === 'credit';
      var p = String(location.pathname || ''), i = p.indexOf('/pages/');
      return DataBus.addOrder({
        type: 'unlock',
        title: '解锁 · ' + String(rec.title || rec.name || '供需信息'),
        srcTitle: String(rec.title || rec.name || '供需信息'),
        amount: isCreditPay ? 0 : (Number(m.amount) || 0),
        credits: Number(m.credits) || 0,
        owner: me.id, payer: me.id,
        counterparty: String(rec.company || rec.publisherName || '平台'),
        counterpartyId: String(rec.sellerId || rec.publisher || ''),
        supplyId: String(rec.id || ''),
        bizKey: String(rec.bizKey || ''),
        srcPath: i >= 0 ? p.slice(i + 1) : '',
        location: String(rec.location || rec.city || ''),
        payMethod: String(m.method || ''),
        payLabel: String(m.label || '解锁')
      });
    } catch (e) { return null; }
  }

  /* ---- 统一扣费入口 ----
   * pay(rec, method, opts) -> { ok, method, credits, amount, reason }
   * method: credit | balance | wechat | alipay；仅本就免费的类别（mode=free）由内部判定放行，会员按折扣正常扣费。
   * 失败不写解锁标记、不写订单。 */
  function pay(rec, method, opts) {
    opts = opts || {};
    var up = priceOf(rec);
    var title = String(rec.title || rec.name || '供需信息').slice(0, 16);

    /* 免费类别：直接放行 */
    if (up.mode === 'free') {
      store.mark(rec);
      recordOrder(rec, { method: 'free', amount: 0, credits: 0, label: '免费解锁' });
      return { ok: true, method: 'free', credits: 0, amount: 0 };
    }
    /* 会员仅享解锁折扣（VIP 7折 / SVIP 5折），不免费：走下方 credit/balance/wechat/alipay 正常扣费，折扣由 discount() 折算。
       基数 = 划线价 original（可空，空则回退原价 price）；结果价 = round(基数 × 折扣比例)。
       会员/入驻/合伙人折扣按身份替换执行，不相乘；会员 Active 覆盖入驻/合伙人。 */
    var basePrice = (up.original != null) ? up.original : up.price;
    var costCredit = (typeof opts.costCredit === 'number' && opts.costCredit > 0) ? opts.costCredit : Math.round(basePrice * discount());
    var rmb = Math.round(costCredit * cnyRate());

    if (method === 'credit') {
      if (!window.CreditStore) return { ok: false, method: method, reason: 'unavailable' };
      var res = CreditStore.consume(costCredit, '解锁沟通权限 · ' + title, { method: 'credit' });
      if (res === null) return { ok: false, method: method, reason: 'credit', credits: costCredit };
      store.mark(rec);
      counter.increment(rec);
      recordOrder(rec, { method: 'credit', credits: costCredit, label: '积分支付' });
      return { ok: true, method: 'credit', credits: costCredit, amount: 0 };
    }

    if (method === 'balance') {
      if (!window.BalanceStore) return { ok: false, method: method, reason: 'unavailable' };
      var balOk = BalanceStore.consume(rmb, 'unlock', { method: 'balance', remark: '余额支付 · 信息解锁 · ' + title });
      if (!balOk) return { ok: false, method: method, reason: 'balance', amount: rmb };
      store.mark(rec);
      counter.increment(rec);
      recordOrder(rec, { method: 'balance', amount: rmb, label: '余额支付' });
      /* 站内解锁现金返佣：仅人民币实付计佣，积分单(credit)不计；来源开关关闭时引擎自动跳过 */
      if (window.Rebate && Rebate.createFromEvent) {
        try { Rebate.createFromEvent({ sourceType: 'unlock', sourceOrderId: rec.id + ':balance', baseAmount: rmb }); } catch (e) {}
      }
      return { ok: true, method: 'balance', credits: 0, amount: rmb };
    }

    /* 微信 / 支付宝：模拟人民币流水（原型环境，不调真实支付）；不碰积分账本，不双扣 */
    if (method === 'wechat' || method === 'alipay') {
      if (window.BalanceStore) {
        var s = BalanceStore.read();
        s.balance = Math.round((s.balance - rmb) * 100) / 100;
        s.logs.unshift({ type: 'unlock_sim_pay', amount: -rmb, method: method, reason: (method === 'alipay' ? '支付宝' : '微信支付') + ' · 单次解锁模拟支付', ts: Date.now(), ref: rec.id });
        s.logs.unshift({ type: 'unlock_cny_pay', amount: -rmb, method: method, reason: (method === 'alipay' ? '支付宝' : '微信支付') + '扣款 · 单次解锁', ts: Date.now(), ref: rec.id });
        s.logs.unshift({ type: 'platform_income', amount: rmb, method: method, reason: '单次解锁平台收入（模拟）', ts: Date.now(), ref: rec.id });
        BalanceStore.write(s);
      }
      store.mark(rec);
      counter.increment(rec);
      recordOrder(rec, { method: method, amount: rmb, label: method === 'alipay' ? '支付宝' : '微信支付' });
      /* 站内解锁现金返佣（微信/支付宝实付），来源开关关闭时引擎自动跳过 */
      if (window.Rebate && Rebate.createFromEvent) {
        try { Rebate.createFromEvent({ sourceType: 'unlock', sourceOrderId: rec.id + ':' + method, baseAmount: rmb }); } catch (e) {}
      }
      return { ok: true, method: method, credits: 0, amount: rmb };
    }

    return { ok: false, method: method, reason: 'method' };
  }

  function maskPhone(p) {
    p = String(p == null ? '' : p);
    if (p.length >= 7) return p.slice(0, 3) + '****' + p.slice(7);
    return p ? p.slice(0, 3) + '****' : '未留电话';
  }

  window.UnlockCore = {
    store: store,
    counter: counter,
    priceOf: priceOf,
    discount: discount,
    cnyRate: cnyRate,
    gate: gate,
    recordOrder: recordOrder,
    pay: pay,
    maskPhone: maskPhone
  };
})();
