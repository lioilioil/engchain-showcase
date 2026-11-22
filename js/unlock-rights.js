/* ============================================================================
   unlock-rights.js · 解锁权益回收（退款结算联动）
   ----------------------------------------------------------------------------
   场景：信息 / 委托解锁订单完成退款结算后，必须同步收回已解锁的权益，
   否则「钱退了、联系方式还在」——钱包与权益账实不符。
   本模块只做本地存储层面的权益回收，不涉及资金：
     - 详情类解锁：engchain-unlocked（key = bizKey + '_' + 信息ID，与 detail.js UnlockStore 同 key）
     - 委托类解锁：engchain_delegate_unlocks（delegates.js 写入的解锁记录数组）
   回收后派发 engchain-unlock-changed，已打开页面可据此把「已解锁」态回退为锁定态。
   依赖：仅 localStorage + window 自定义事件，可被任意页面安全引用。
   ============================================================================ */
(function (global) {
  'use strict';

  var UNLOCK_KEY = 'engchain-unlocked';
  var DELEGATE_UNLOCK_KEY = 'engchain_delegate_unlocks';

  function readMap() {
    try { return JSON.parse(localStorage.getItem(UNLOCK_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeMap(o) {
    try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(o)); } catch (e) { }
    try { global.dispatchEvent(new CustomEvent('engchain-unlock-changed', { detail: o })); } catch (e) { }
  }
  function readArr(key) {
    try { var a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  /* 解锁 key 形如 'trade_SU002'：业务线不含下划线，故以第一个下划线切分取信息 ID */
  function supplyIdOfKey(k) {
    var i = String(k).indexOf('_');
    return i < 0 ? '' : String(k).slice(i + 1);
  }

  /* 按信息回收：优先用 bizKey + id 精确命中；bizKey 缺失时按 ID 后缀兜底匹配全部业务线 */
  function revokeBySupply(supplyId, bizKey) {
    var id = String(supplyId || '');
    if (!id) return { revoked: false, keys: [] };
    var map = readMap();
    var keys = [];
    if (bizKey) {
      var k = String(bizKey) + '_' + id;
      if (Object.prototype.hasOwnProperty.call(map, k)) keys.push(k);
    }
    if (!keys.length) {
      Object.keys(map).forEach(function (k) {
        if (supplyIdOfKey(k) === id) keys.push(k);
      });
    }
    if (!keys.length) return { revoked: false, keys: [] };
    keys.forEach(function (k) { delete map[k]; });
    writeMap(map);
    return { revoked: true, keys: keys };
  }

  /* 按委托单号回收委托解锁记录（delegate 订单的 orderNo / id） */
  function revokeDelegate(orderNo) {
    var no = String(orderNo || '');
    if (!no) return false;
    var arr = readArr(DELEGATE_UNLOCK_KEY);
    var before = arr.length;
    var kept = arr.filter(function (x) {
      return String(x && (x.id || x.orderNo || '')) !== no;
    });
    if (kept.length === before) return false;
    try { localStorage.setItem(DELEGATE_UNLOCK_KEY, JSON.stringify(kept)); } catch (e) { }
    try { global.dispatchEvent(new CustomEvent('engchain:delegate-order', { detail: { revoked: no } })); } catch (e) { }
    return true;
  }

  /* 按订单回收：unlock 单 → 信息解锁；带 orderNo 的委托单 → 委托解锁。
     返回 { revoked, detail } 供调用方决定提示文案。 */
  function revokeOrder(order) {
    if (!order) return { revoked: false };
    var done = false;
    var parts = [];
    if (order.type === 'unlock' || order.supplyId) {
      var r = revokeBySupply(order.supplyId, order.bizKey);
      if (r.revoked) { done = true; parts.push('信息解锁权益'); }
    }
    if (order.orderNo && revokeDelegate(order.orderNo)) { done = true; parts.push('委托解锁权益'); }
    if (!done && order.id && String(order.id).indexOf('UN') === 0) {
      /* 兜底：历史 unlock 单可能没有 supplyId，用订单号反查不到时不做误删 */
    }
    return { revoked: done, what: parts.join('、') };
  }

  global.UnlockRights = {
    revokeOrder: revokeOrder,
    revokeBySupply: revokeBySupply,
    revokeDelegate: revokeDelegate,
    isUnlocked: function (supplyId, bizKey) {
      var map = readMap();
      if (bizKey && map[String(bizKey) + '_' + String(supplyId)]) return true;
      return Object.keys(map).some(function (k) { return supplyIdOfKey(k) === String(supplyId); });
    }
  };
})(window);
