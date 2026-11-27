/* ============================================================================
   js/agent-ui.js —— 代理端通用 UI 工具层（toast / 状态徽标 / 成员名解析 / 动效兜底）
   ----------------------------------------------------------------------------
   仅保留被申请链路等复用的通用展示工具；旧的省代/二级工作台视图装配已随二级
   身份下线拆除，不再在此文件渲染任何代理视图、台账分区或二级卡片。
   浏览器 → window.AgentUI；node → module.exports。
   ============================================================================ */
(function (root) {
  'use strict';

  function g(n) { return root[n]; }
  function uid() { var db = g('DataBus'); return db && db.current ? (db.current() || {}).id || '' : ''; }
  function fmt(n) { return (Number(n) || 0).toFixed(2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* UI2：slow-push 公共动效 —— 卡片 stagger 入场 + hero 数字 count-up（reduced-motion 降级） */
  function prefersReduced() {
    try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function agRise(scope) {
    if (!root.document || prefersReduced()) return;
    var cards = (scope || root.document).querySelectorAll('.ag-card');
    cards.forEach(function (el, i) {
      if (i <= 5) el.style.animationDelay = (i * 55) + 'ms';
    });
  }
  function agCountUp(scope) {
    if (!root.document || prefersReduced()) return;
    var els = (scope || root.document).querySelectorAll('.ag-big');
    els.forEach(function (el) {
      if (el.dataset.agCounted) return;
      el.dataset.agCounted = '1';
      var txt = el.textContent, m = txt.match(/([\d,]+(?:\.\d+)?)/);
      if (!m) return;
      var target = parseFloat(m[1].replace(/,/g, ''));
      var dec = (m[1].split('.')[1] || '').length;
      var dur = 560, t0 = null;
      function fmtv(v) { return v.toLocaleString('zh-CN', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = txt.replace(m[1], fmtv(target * e));
        if (p < 1) root.requestAnimationFrame(step);
      }
      root.requestAnimationFrame(step);
    });
  }
  function agAnimate(scope) { agRise(scope); agCountUp(scope); }

  /* ---------- 状态词典（H-04：中文 + 语义色，禁止渲染英文枚举） ---------- */
  var STATUS_LABEL = {
    active: ['已开通', 'ag-st-active'],
    pending: ['待审核', 'ag-st-pending'],
    suspended: ['已暂停', 'ag-st-suspended'],
    rejected: ['已驳回', 'ag-st-terminated'],
    terminated: ['已终止', 'ag-st-terminated'],
    revoked: ['资质已撤销', 'ag-st-revoked'],
    approved: ['已通过', 'ag-st-active'],
    removed: ['已解除', 'ag-st-removed']
  };
  function badge(status) {
    var m = STATUS_LABEL[status] || ['状态未知', ''];
    return '<span class="ag-badge ' + m[1] + '">' + m[0] + '</span>';
  }

  /* ---------- 统一 toast（成功/失败/警告三态，单一实现；兼容旧布尔 ok） ---------- */
  function toast(msg, kind) {
    if (typeof document === 'undefined') return;
    if (kind === true) kind = 'ok';
    else if (kind === false) kind = 'err';
    if (!kind) kind = 'ok';
    var variant = kind === 'err' ? ' ag-toast--err' : kind === 'warn' ? ' ag-toast--warn' : ' ag-toast--ok';
    var t = document.getElementById('ag-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'ag-toast';
      t.className = 'ag-toast';
      document.body.appendChild(t);
    }
    t.className = 'ag-toast ag-toast--show' + variant;
    t.textContent = msg || '';
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.className = 'ag-toast'; }, 2400);
  }

  /* ---------- 成员名解析（姓名/公司回退 uid） ---------- */
  function nameOf(uidVal) {
    var db = g('DataBus');
    var u = db && db.byId ? db.byId(uidVal) : null;
    if (u && u.name) return u.name;
    return uidVal || '成员';
  }

  var api = {
    toast: toast,
    badge: badge,
    nameOf: nameOf,
    animate: agAnimate
  };

  /* UI2：静态页兜底 —— 首轮渲染完成后统一注入卡片入场 + 数字滚动 */
  if (root.document && root.document.readyState !== 'loading') {
    root.requestAnimationFrame(function () { agAnimate(root.document); });
  } else if (root.document) {
    root.document.addEventListener('DOMContentLoaded', function () { agAnimate(root.document); });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AgentUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
