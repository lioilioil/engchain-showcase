/* ══════════════════════════════════════════════════════════
   积分三页共用口径 —— 全站唯一的一套数字
   依赖：js/data.js、js/common.js、js/stores.js、js/databus.js
   页面只负责渲染，不许在这里之外写死价格/奖励/折扣
   ══════════════════════════════════════════════════════════ */
window.CC = (function () {
  var CFG  = (MOCK.business && MOCK.business.credits) || {};
  var RW   = CFG.rewards || {};
  var CONS = CFG.consume || {};
  var packs = (CFG.packages && CFG.packages.length) ? CFG.packages :
              [{ id:'single', price:98, credits:98 },
               { id:'pack10', price:580, credits:1000 },
               { id:'pack30', price:1280, credits:3000 }];
  var BASE_UNLOCK = Number(CONS.material || 98);   /* 普通供需详情解锁单价（面值） */
  var TTL_DAYS    = Number(CFG.ttlDays || 365);
  var BEST_I      = 1;                             /* 主推中间档（与资金模型一致） */

  /* 四项自身行为赠予金额：LS 后台覆盖层(RewardConfigStore)优先，回落 MOCK 种子，再回落 DEFAULTS。
     register / realname / entryConstruction(建筑蓝V) / entryAgency(服务商金V)。 */
  function rewardSeed(key) { return (RW[key] != null) ? Number(RW[key]) : 0; }
  function rewardAmt(key) {
    try { return window.RewardConfigStore ? RewardConfigStore.get(key, rewardSeed(key)) : rewardSeed(key); }
    catch (e) { return rewardSeed(key); }
  }
  /* 当前账号入驻类型对应的奖励键；未入驻默认建筑档（任务引导占位） */
  function entryRewardKey() {
    try { var en = window.EntryStore ? EntryStore.read() : {}; return en && en.type === 'agency' ? 'entryAgency' : 'entryConstruction'; }
    catch (e) { return 'entryConstruction'; }
  }

  var state = { sel: BEST_I, pay: 'balance', filter: 'all', limit: 30 };

  function discountRate() { try { return window.creditDiscount ? creditDiscount() : 1; } catch (e) { return 1; } }
  function unitCost() { return Math.max(1, Math.round(BASE_UNLOCK * discountRate())); }
  function unlocksOf(credits) { return Math.floor((Number(credits) || 0) / unitCost()); }
  function loggedIn() { try { var s = UI.state.get(); return !!(s && s.loggedIn); } catch (e) { return false; } }
  function banned() { try { var u = DataBus.current(); return !!(u && u.banned); } catch (e) { return false; } }
  function fmt(n) { return (Number(n) || 0).toLocaleString('zh-CN'); }
  function money(n) { return (Number(n) || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pad2(n) { return ('0' + n).slice(-2); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* 明细分类：充值 / 奖励 / 解锁 / 到期 */
  function typeOf(l) {
    var cr = Number(l.credits) || 0;
    if (l.type === 'credits_expired') return 'expire';
    if (l.type === 'admin_grant') return 'bonus';
    if (l.type === 'admin_revoke') return 'revoke';
    if (l.type === 'content_incentive') return 'bonus';
    if (cr > 0) return /签到|奖励|邀请|注册礼|入驻|实名|发布|曝光|浏览/.test(l.reason || '') ? 'bonus' : 'recharge';
    return 'spend';
  }
  var TYPE_META = {
    recharge: { tag:'充值', icon:'wallet', color:'var(--primary-dim)', bg:'var(--primary-soft)' },
    bonus:    { tag:'奖励', icon:'star',   color:'var(--success)',     bg:'rgba(43,107,79,.12)' },
    spend:    { tag:'解锁', icon:'eye',    color:'var(--danger)',      bg:'rgba(234,102,104,.10)' },
    revoke:   { tag:'撤回', icon:'swap',   color:'var(--warning)',     bg:'rgba(192,68,42,.10)' },
    expire:   { tag:'到期', icon:'clock',  color:'var(--warning)',     bg:'rgba(192,68,42,.10)' }
  };

  /* 数据联动：任一 store 变化都重渲染当前页 */
  function onData(fn) {
    ['engchain:credits', 'engchain:mode', 'engchain:balance', 'engchain:store-change']
      .forEach(function (ev) { window.addEventListener(ev, fn); });
  }

  /* 入场：轻微上浮，最多 8 个元素依次出现 */
  function intro(sel) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    Array.prototype.forEach.call(document.querySelectorAll(sel || '.cc-hero,.ec,.tk,.cc-head,.cc-strip,.lg-sum'), function (el, i) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(function () {
        el.style.transition = 'opacity .4s var(--e-out), transform .4s var(--e-out)';
        el.style.opacity = '1';
        el.style.transform = 'none';
      }, Math.min(i, 8) * 40);
    });
  }

  return {
    CFG: CFG, RW: RW, CONS: CONS, packs: packs,
    BASE_UNLOCK: BASE_UNLOCK, TTL_DAYS: TTL_DAYS, BEST_I: BEST_I,
    state: state,
    discountRate: discountRate, unitCost: unitCost, unlocksOf: unlocksOf,
    loggedIn: loggedIn, banned: banned,
    fmt: fmt, money: money, pad2: pad2, esc: esc,
    typeOf: typeOf, TYPE_META: TYPE_META,
    rewardAmt: rewardAmt, rewardSeed: rewardSeed, entryRewardKey: entryRewardKey,
    onData: onData, intro: intro
  };
})();
