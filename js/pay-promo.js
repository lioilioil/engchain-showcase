/*
  js/pay-promo.js —— 通用首单限时价促销凭证组件（与 js/pay-panel.js 并列）

  职责：促销资格判定、首单价折算、凭证卡 HTML、倒计时挂载与到期收尾、品类核销记录。
  不含：支付方式选择（走 PayPanel）、账本扣款、协议勾选、安全背书。

  引入顺序：common.js → stores.js → pay-panel.js → pay-promo.js → 页面内联脚本。
  计时为纯前端 localStorage demo mock；真实活动接入时只需把 remain() 的数据源换成后台 expireAt。

  API:
    PromoCard.eligible(opts)        → boolean
    PromoCard.promoCost(opts)       → number（积分按折扣率；人民币按定额立减）
    PromoCard.priceHtml(opts)       → string（资格不满足时返回 ''）
    PromoCard.mount(root, opts)     → { stop(), setMode('credit'|'cash') }
    PromoCard.categoryOf(rec)        → string 核销键
    PromoCard.markUsed(key) / PromoCard.releaseUsed(key)
    PromoCard.remain() / PromoCard.hms(ms)

  opts.eligible:  { scene, mode:'credit'|'cash', regular, categoryKey, memberActive }
  opts.priceHtml: { scene, mode, regular, cost, original, unit, cny, cashCost, cashRegular, statusText, btnSelector }
  opts.mount:     { regular, cost, mode, unit, cny, cashCost, cashRegular, original, remain, onExpire, btnSelector, formatRegular }
*/
(function (global) {
  'use strict';

  var FALLBACK = {
    enabled: true, hours: 24, criticalMinutes: 60, firstOrderRate: 0.8,
    cashDiscounts: { order: 20, entry: 200, pack: 20, addon: 20 },
    scenes: { unlock: true, delegate: true, order: true, entry: true, pack: true, addon: true, membership: false, cert: false }
  };

  function config() {
    var c = (global.MOCK && MOCK.business && MOCK.business.limitedOffer) || {};
    return {
      enabled: c.enabled === undefined ? true : !!c.enabled,
      demoKeepAlive: c.demoKeepAlive === undefined ? false : !!c.demoKeepAlive,
      hours: Number(c.hours) || 24,
      criticalMinutes: Number(c.criticalMinutes) || 60,
      firstOrderRate: (typeof c.firstOrderRate === 'number' && c.firstOrderRate > 0 && c.firstOrderRate <= 1) ? c.firstOrderRate : 0.8,
      cashDiscounts: Object.assign({}, FALLBACK.cashDiscounts, c.cashDiscounts || {}),
      scenes: Object.assign({}, FALLBACK.scenes, c.scenes || {}),
      startKey: c.startKey || 'engchain:promo-start',
      previewKey: c.previewKey || 'engchain:promo-preview',
      usedKey: c.usedKey || 'engchain:promo-used'
    };
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function promoQuery() {
    try { return new URLSearchParams(location.search).get('promo') || ''; } catch (e) { return ''; }
  }

  var _modeCache = null;
  function mode() {
    if (_modeCache !== null) return _modeCache;
    var key = config().previewKey;
    var q = promoQuery();
    var m = '';
    try {
      if (q === 'off') { localStorage.removeItem(key); m = ''; }
      else if (q === '1' || q === 'critical' || q === 'expired') { localStorage.setItem(key, '1'); m = q; }
      else { m = localStorage.getItem(key) || ''; }
    } catch (e) {
      m = (q === '1' || q === 'critical' || q === 'expired') ? q : '';
    }
    _modeCache = m;
    return m;
  }
  function isForced() { var m = mode(); return m === '1' || m === 'critical' || m === 'expired'; }

  var _startCache = 0;
  function startAt() {
    if (_startCache) return _startCache;
    var cfg = config();
    var now = Date.now();
    var v = 0;
    try { v = parseInt(localStorage.getItem(cfg.startKey), 10) || 0; } catch (e) { v = 0; }
    var valid = v > 0 && isFinite(v) && v <= now;
    var expired = valid && (v + cfg.hours * 3600000 <= now);
    /* 未写入 / ?promo=1 强制预览 / 演示态保活：刷新起点；生产口径「过期不补」保留旧起点 */
    var reseed = !valid || expired && (cfg.demoKeepAlive || promoQuery() === '1');
    if (valid && !reseed) { _startCache = v; return v; }
    try { localStorage.setItem(cfg.startKey, String(now)); } catch (e) {}
    _startCache = now;
    return now;
  }

  var _criticalBase = 0;
  function remain() {
    var cfg = config();
    var m = mode();
    if (m === 'critical') {
      if (!_criticalBase) _criticalBase = Date.now();
      return Math.max(0, (cfg.criticalMinutes || 60) * 60000 - 5 * 60000 - (Date.now() - _criticalBase));
    }
    if (m === 'expired') return 0;
    return Math.max(0, startAt() + cfg.hours * 3600000 - Date.now());
  }

  function hms(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return { h: pad2(h), m: pad2(m), s: pad2(s), text: pad2(h) + ':' + pad2(m) + ':' + pad2(s) };
  }

  /* ===== 核销记录（每场景/品类一次；退款后可 releaseUsed 释放） ===== */
  function usedMap() {
    try {
      var raw = localStorage.getItem(config().usedKey);
      var m = raw ? JSON.parse(raw) : {};
      return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
    } catch (e) { return {}; }
  }
  function used(key) { return !!(key && usedMap()[key]); }
  function markUsed(key) {
    if (!key) return;
    try {
      var m = usedMap();
      m[key] = Date.now();
      localStorage.setItem(config().usedKey, JSON.stringify(m));
    } catch (e) {}
  }
  function releaseUsed(key) {
    if (!key) return;
    try {
      var m = usedMap();
      delete m[key];
      localStorage.setItem(config().usedKey, JSON.stringify(m));
    } catch (e) {}
  }

  function categoryOf(rec) {
    if (rec == null) return 'default';
    if (typeof rec === 'string') return rec;
    try {
      return String(rec.bizKey || rec.typeKey || rec.bizType || rec.cat || rec.type || rec.id || rec.rid || 'default');
    } catch (e) { return 'default'; }
  }

  function cnyRate() {
    if (global.creditToCnyRate) { var r = global.creditToCnyRate(); return (typeof r === 'number' && r > 0) ? r : 1; }
    return 1;
  }

  /* 首单价：积分按折扣率（保底 1）；人民币按场景定额立减（保底 0） */
  function promoCost(opts) {
    var cfg = config();
    var regular = Number(opts.regular) || 0;
    if (opts.mode === 'cash') {
      var disc = (cfg.cashDiscounts[opts.sku || opts.scene]) || 0;
      return Math.max(0, Math.round((regular - disc) * 100) / 100);
    }
    return Math.max(1, Math.round(regular * cfg.firstOrderRate));
  }

  function eligible(opts) {
    var cfg = config();
    if (!cfg.enabled) return false;
    if (opts.scene && cfg.scenes[opts.scene] === false) return false;
    if (opts.mode && ['credit', 'cash'].indexOf(opts.mode) < 0) return false;
    if (opts.memberActive) return false;
    /* Q5：首单限时价仅面向游客/注册/实名三类基础用户；显式 baseUser=false（会员/合伙人/入驻/企业认证）不享。
       未传 baseUser 的其他场景保持原放行，不做硬性拦截。 */
    if (opts.baseUser === false) return false;
    if (!(Number(opts.regular) > 0)) return false;
    if (promoQuery() === 'off') return false;
    if (opts.categoryKey && !cfg.demoKeepAlive && used(opts.categoryKey)) return false;
    if (isForced()) return true;
    return remain() > 0;
  }

  /* 活动是否已结束（仅用于常规价块补「限时活动已结束」文案；演示态保活下恒为 false） */
  function ended(opts) {
    var cfg = config();
    if (!cfg.enabled) return false;
    if (opts && opts.scene && cfg.scenes[opts.scene] === false) return false;
    if (opts && opts.memberActive) return false;
    if (opts && opts.baseUser === false) return false;
    if (promoQuery() === 'off') return false;
    if (isForced()) return false;
    if (opts && opts.categoryKey && !cfg.demoKeepAlive && used(opts.categoryKey)) return false;
    return remain() <= 0;
  }

  function money(n) {
    if (global.UI && UI.money) return UI.money(n);
    return '¥' + (Math.round(Number(n) * 100) / 100);
  }

  function priceHtml(opts) {
    var cfg = config();
    var remainMs = remain();
    var critical = remainMs > 0 && remainMs <= (cfg.criticalMinutes || 60) * 60000;
    var regular = Number(opts.regular) || 0;
    var cost = Number(opts.cost) || 0;
    var original = opts.original || opts.restore || null;
    var hasOriginal = !!original;
    var isCash = opts.mode === 'cash';
    var unit = opts.unit || (isCash ? '' : '积分');
    var cashCost = opts.cashCost != null ? Number(opts.cashCost) : Math.round(cost * cnyRate());
    var cashRegular = opts.cashRegular != null ? Number(opts.cashRegular) : Math.round(regular * cnyRate());
    var backTo = isCash ? cashRegular : regular;
    var save = Math.max(0, backTo - (isCash ? cashCost : cost));
    var cny = opts.cny != null ? opts.cny : (isCash ? null : Math.round(cost * cnyRate()));
    var crossed = (hasOriginal ? '折后价 ' : '常规价 ') + (isCash ? money(backTo) : backTo + ' ' + unit);
    var backWord = hasOriginal ? '折后价' : '常规价';

    var noteParts = [];
    if (hasOriginal) noteParts.push('原价 ' + original);
    noteParts.push(critical ? '仅剩不到 1 小时' : '首单 ' + (isCash ? money(cashCost) : cost + ' ' + unit));
    if (!critical) noteParts.push('24 小时内');
    noteParts.push('每品类 1 次');
    noteParts.push('到期恢复 ' + (isCash ? money(backTo) : backTo + ' ' + unit));

    var h = hms(remainMs);
    var clock = '<svg class="promo-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.2v4.8l3.2 2"/></svg>';
    var amtHtml = isCash
      ? '<span class="promo-amt" data-promo-amt>' + money(cashCost) + '</span>'
      : '<span class="promo-amt" data-promo-amt>' + cost + '</span><span class="promo-unit" data-promo-unit>' + unit + '</span>';
    var cnyHtml = cny != null && !isCash ? '<span class="promo-cny" data-promo-cny>约 ¥' + cny + '</span>' : '<span class="promo-cny" data-promo-cny' + (isCash ? ' style="display:none;"' : '') + '></span>';
    var srText = '首单限时价 ' + (isCash ? money(cashCost) : cost + ' ' + unit) + '，' + backWord + ' ' + (isCash ? money(backTo) : backTo + ' ' + unit) +
      (hasOriginal ? '，原价 ' + original + ' ' + unit : '') + '，到期恢复 ' + (isCash ? money(backTo) : backTo + ' ' + unit);

    return '<div class="us-promo' + (critical ? ' is-critical' : '') + '" data-promo-root>' +
      '<div class="promo-strip" role="button" tabindex="0" aria-label="首单限时价倒计时">' +
        '<div class="promo-strip-l">' + clock + '<span class="promo-tag" data-promo-tag>' + (critical ? '最后 1 小时' : '首单限时价') + '</span></div>' +
        '<div class="promo-strip-c"><span class="promo-lead">剩</span>' +
          '<span class="promo-time" aria-hidden="true"><span data-promo-hm>' + h.h + ':' + h.m + ':</span><span class="promo-sec" data-promo-sec>' + h.s + '</span></span>' +
        '</div>' +
        '<div class="promo-strip-r" data-promo-strip-r>到期恢复常规价</div>' +
      '</div>' +
      '<div class="promo-body">' +
        '<div class="promo-price">' + amtHtml + cnyHtml +
          (backTo > cost ? '<span class="promo-orig" data-promo-orig>' + crossed + '</span>' : '') +
          (save > 0 ? '<span class="promo-save" data-promo-save>省 ' + (isCash ? money(save) : save) + '（较 ' + (isCash ? money(backTo) : backTo) + '）</span>' : '') +
        '</div>' +
        (opts.statusText ? '<div class="promo-status" data-promo-status>' + opts.statusText + '</div>' : '') +
        '<div class="promo-note" data-promo-note>' + noteParts.join(' · ') + '</div>' +
        '<div class="promo-sr" data-promo-sr>' + srText + '</div>' +
      '</div>' +
    '</div>';
  }

  function mount(root, opts) {
    if (!root) return function () {};
    var cfg = config();
    var hmEl = root.querySelector('[data-promo-hm]');
    var secEl = root.querySelector('[data-promo-sec]');
    var tagEl = root.querySelector('[data-promo-tag]');
    var noteEl = root.querySelector('[data-promo-note]');
    var statusEl = root.querySelector('[data-promo-status]');
    var amtEl = root.querySelector('[data-promo-amt]');
    var unitEl = root.querySelector('[data-promo-unit]');
    var cnyEl = root.querySelector('[data-promo-cny]');
    var origEl = root.querySelector('[data-promo-orig]');
    var saveEl = root.querySelector('[data-promo-save]');
    var srEl = root.querySelector('[data-promo-sr]');
    var strip = root.querySelector('.promo-strip');
    var criticalMs = (cfg.criticalMinutes || 60) * 60000;
    var regular = Number(opts.regular) || 0;
    var cost = Number(opts.cost) || 0;
    var hasOriginal = !!opts.original;
    var unit = opts.unit || '积分';
    var cashCost = opts.cashCost != null ? Number(opts.cashCost) : Math.round(cost * cnyRate());
    var cashRegular = opts.cashRegular != null ? Number(opts.cashRegular) : Math.round(regular * cnyRate());
    var regularCny = opts.regularCny != null ? opts.regularCny : cashRegular;
    var mode = opts.mode === 'cash' ? 'cash' : 'credit';
    var lastSec = -1, ended = false, timer = null;
    var reduceMotion = false;
    var currentCritical = false;
    try { reduceMotion = !!(global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

    function regularLabel(m) {
      if (opts.formatRegular) return opts.formatRegular(regular);
      return m === 'cash' ? money(cashRegular) : regular + ' ' + unit;
    }
    function costLabel(m) { return m === 'cash' ? money(cashCost) : cost + ' ' + unit; }

    function renderMode() {
      var cash = mode === 'cash';
      if (amtEl) amtEl.textContent = cash ? money(cashCost) : cost;
      if (unitEl) { unitEl.textContent = unit; unitEl.style.display = cash ? 'none' : ''; }
      if (cnyEl) {
        cnyEl.textContent = '约 ¥' + (cash ? cashCost : Math.round(cost * cnyRate()));
        cnyEl.style.display = cash ? 'none' : '';
      }
      var back = cash ? cashRegular : regular;
      if (origEl) origEl.textContent = (hasOriginal ? '折后价 ' : '常规价 ') + (cash ? money(back) : back + ' ' + unit);
      var save = Math.max(0, back - (cash ? cashCost : cost));
      if (saveEl) {
        saveEl.textContent = save > 0 ? ('省 ' + (cash ? money(save) : save) + '（较 ' + (cash ? money(back) : back) + '）') : '';
        saveEl.style.display = save > 0 ? '' : 'none';
      }
      if (noteEl) noteEl.textContent = noteText(currentCritical);
      if (srEl) srEl.textContent = '首单限时价 ' + costLabel(mode) + '，常规价 ' + regularLabel(mode) +
        (hasOriginal ? '，原价 ' + opts.original + ' ' + unit : '') + '，到期恢复 ' + regularLabel(mode);
    }

    function finish() {
      if (ended) return;
      ended = true;
      root.classList.remove('is-critical');
      root.classList.add('is-ending');
      if (tagEl) tagEl.textContent = '首单限时已结束';
      if (amtEl) amtEl.textContent = mode === 'cash' ? money(cashRegular) : regular;
      if (cnyEl) { cnyEl.textContent = '约 ¥' + regularCny; cnyEl.style.display = mode === 'cash' ? 'none' : ''; }
      if (statusEl) statusEl.textContent = '首单限时已结束 · 当前为常规价';
      if (noteEl) noteEl.textContent = '常规价 ' + regularLabel(mode) + ' · 每品类 1 次';
      if (srEl) srEl.textContent = '首单限时已结束，当前为常规价 ' + regularLabel(mode);
      if (strip) { strip.setAttribute('tabindex', '-1'); strip.setAttribute('aria-hidden', 'true'); }
      /* 到期禁用促销态 CTA：中性外观 + 常规价文案；按拍板口径停留常规价弹窗，不自动关闭 */
      try {
        var sheetEl = root.closest('.sheet');
        var sel = opts.btnSelector || '#pay-go';
        var payBtn = sheetEl && sheetEl.querySelector(sel);
        if (payBtn) {
          payBtn.disabled = true;
          payBtn.classList.add('is-promo-end');
          payBtn.textContent = '首单已结束 · 按常规价 ' + regularLabel(mode);
        }
      } catch (e) {}
      if (opts.onExpire) { try { opts.onExpire(regular); } catch (e) {} }
      setTimeout(function () { if (root.isConnected) root.classList.add('is-expired'); }, 850);
    }

    function noteText(critical) {
      var parts = [];
      if (opts.original) parts.push('原价 ' + opts.original);
      parts.push(critical ? '仅剩不到 1 小时' : '首单 ' + costLabel(mode));
      if (!critical) parts.push('24 小时内');
      parts.push('每品类 1 次');
      parts.push('到期恢复 ' + regularLabel(mode));
      return parts.join(' · ');
    }

    function tick() {
      if (!root.isConnected) { if (timer) clearInterval(timer); return; }
      var remainMs = opts.remain ? opts.remain() : remain();
      if (remainMs <= 0) {
        if (hmEl) hmEl.textContent = '00:00:';
        if (secEl) secEl.textContent = '00';
        finish();
        return;
      }
      var h = hms(remainMs);
      if (hmEl) hmEl.textContent = h.h + ':' + h.m + ':';
      var secNum = parseInt(h.s, 10);
      if (secEl && secNum !== lastSec) {
        secEl.textContent = h.s;
        if (!reduceMotion) {
          secEl.classList.remove('is-flip');
          void secEl.offsetWidth;
          secEl.classList.add('is-flip');
        }
        lastSec = secNum;
      }
      var critical = remainMs <= criticalMs;
      currentCritical = critical;
      root.classList.toggle('is-critical', critical);
      if (tagEl) tagEl.textContent = critical ? '最后 1 小时' : '首单限时价';
      if (noteEl) noteEl.textContent = noteText(critical);
    }

    function tap() {
      root.classList.add('is-tapped');
      setTimeout(function () { root.classList.remove('is-tapped'); }, 180);
      if (global.UI && UI.toast) UI.toast('首单限时价 24 小时内有效，到期恢复常规价 ' + regularLabel(mode), 'warn');
    }
    if (strip) {
      strip.addEventListener('click', tap);
      strip.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
    }
    renderMode();
    tick();
    timer = setInterval(tick, 1000);
    function setMode(m) {
      if (m !== 'cash' && m !== 'credit') return;
      if (mode === m) return;
      mode = m;
      renderMode();
    }
    return { stop: function () { if (timer) clearInterval(timer); }, setMode: setMode };
  }

  global.PromoCard = {
    config: config,
    remain: remain,
    hms: hms,
    categoryOf: categoryOf,
    used: used,
    markUsed: markUsed,
    releaseUsed: releaseUsed,
    promoCost: promoCost,
    eligible: eligible,
    ended: ended,
    priceHtml: priceHtml,
    mount: mount
  };
})(typeof window !== 'undefined' ? window : this);
