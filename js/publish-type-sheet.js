/* ================================================================
 * publish-type-sheet.js — 「选择 / 切换发布类型」自下而上底部弹窗（bottom sheet）
 * 被详细类 editor.html、简要类 brief-editor.html、对话引导 guide.html 复用，
 * 是全产品唯一的类型选择交互（独立的 choose.html 已于 2026-10-16 移除）。
 *
 * 设计口径（2026-10-15 与用户确认；2026-10-16 扩展到 guide「查看全部类型」）：
 *   - 提交页顶部类型卡「更换类型」、引导页「查看全部类型」均在当前页原地弹出，不离开页面层级；
 *   - 复用 publish-types.js 的 16 类注册表 / 当前身份可发类型 / 编辑器路由，
 *     各入口的分组、供需要、权限锁定、认证引导保持一致；
 *   - 选中一个【与当前不同且可发布】的类型后直接切换，不做二次确认
 *     （切换必然进入另一种空白提交页，不存在编辑内容复用）；
 *   - 是否保存草稿由调用方决定：本组件只产出目标 href，editor 在 onPick 中
 *     主动取消自动保存定时器并丢弃本次未手动存草稿的自动草稿后再跳转。
 *
 * 依赖（两页面均已引入）：common.js(UI) / stores.js / databus.js(entryAccess) /
 *                        publish-types.js(PUBLISH_TYPES/availableTypesByAccount/publishTypeHref)
 *
 * 用法：
 *   PublishTypeSheet.open({
 *     current: 'material-supply',          // 可选；当前 typeKey，传入则标记“当前”并禁用该项（引导页首次选择不传）
 *     title: '选择发布类型',                // 可选；默认“切换发布类型”
 *     sub: '选择一个类型，进入对应发布表单', // 可选；默认切换语义的说明文案
 *     onPick: function(href, key){ ... }   // 可选；默认 location.href = href；返回 false 可自行接管导航
 *   });
 * ================================================================ */
(function (global) {
  'use strict';

  /* 分组顺序（2026-11-05 用户指定）：建筑企业 → 人才 → 服务商 → 材料 → 设备 → 劳务 → 运输；
     「其他」组暂缺——现有 16 类已全部归入以下 7 组，无游离类型可挂，待用户确认是否新增。 */
  var GROUPS = [
    { name: '建筑企业', keys: ['franchise-supply', 'franchise-demand', 'trade-supply', 'trade-demand', 'investment-supply', 'investment-demand'] },
    { name: '人才', keys: ['personnel-demand', 'talent-supply'] },
    { name: '服务商', keys: ['agency-supply', 'agency-demand'] },
    { name: '材料', keys: ['material-supply', 'material-demand'] },
    { name: '设备', keys: ['equipment-supply', 'equipment-demand'] },
    { name: '劳务', keys: ['labor-supply', 'labor-demand'] },
    { name: '运输', keys: ['transport-supply', 'transport-demand'] }
  ];

  var SVG = {
    demand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>',
    supply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 2-1.73z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 一次性注入样式（局部色板，兼容暗色，不依赖具体页面变量） */
  var styleInjected = false;
  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    var css = ''
      + '.pts-mask{position:fixed;inset:0;z-index:99990;background:rgba(20,15,8,.46);opacity:0;transition:opacity .24s ease;-webkit-tap-highlight-color:transparent;}'
      + '.pts-mask.pts-show{opacity:1;}'
      + '.pts-sheet{position:fixed;left:0;right:0;bottom:0;z-index:99991;max-height:84vh;display:flex;flex-direction:column;'
      + 'background:#FBFAF7;border-radius:20px 20px 0 0;box-shadow:0 -12px 40px rgba(20,15,8,.22);'
      + 'transform:translateY(102%);transition:transform .28s cubic-bezier(.22,.61,.36,1);padding-bottom:env(safe-area-inset-bottom);}'
      + '.pts-sheet.pts-show{transform:translateY(0);}'
      + '.pts-grab{flex:none;width:38px;height:4px;border-radius:99px;background:rgba(38,30,18,.18);margin:9px auto 2px;}'
      + '.pts-hd{flex:none;display:flex;align-items:flex-start;gap:10px;padding:8px 16px 10px;}'
      + '.pts-hd .pts-ti{flex:1;min-width:0;}'
      + '.pts-hd b{display:block;font-size:16px;font-weight:800;color:#26201A;letter-spacing:.01em;}'
      + '.pts-hd .pts-sub{display:block;margin-top:3px;font-size:11px;line-height:1.5;color:rgba(38,30,18,.58);}'
      + '.pts-x{flex:none;width:30px;height:30px;border-radius:99px;border:1px solid rgba(38,30,18,.12);background:#fff;color:rgba(38,30,18,.6);display:flex;align-items:center;justify-content:center;cursor:pointer;}'
      + '.pts-x svg{width:15px;height:15px;}'
      + '.pts-bd{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:2px 14px 14px;}'
      + '.pts-grp{margin-top:12px;}'
      + '.pts-gh{display:flex;align-items:center;gap:7px;margin:0 2px 7px;}'
      + '.pts-gh i{flex:none;width:21px;height:21px;border-radius:7px;background:rgba(138,106,40,.12);color:#7A5C1E;font-style:normal;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;}'
      + '.pts-gh b{font-size:13px;font-weight:700;color:#26201A;}'
      + '.pts-gh span{font-size:10px;color:rgba(38,30,18,.42);}'
      + '.pts-row{position:relative;display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;margin-bottom:7px;border-radius:13px;background:#fff;border:1px solid rgba(38,30,18,.09);cursor:pointer;transition:transform .12s;}'
      + '.pts-row:active{transform:scale(.985);}'
      + '.pts-ic{flex:none;width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;}'
      + '.pts-ic svg{width:16px;height:16px;}'
      + '.pts-ic.supply{background:rgba(138,106,40,.12);color:#7A5C1E;}'
      + '.pts-ic.demand{background:rgba(43,107,79,.1);color:#2B6B4F;}'
      + '.pts-main{flex:1;min-width:0;}'
      + '.pts-main b{display:block;font-size:13.5px;font-weight:700;color:#26201A;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.pts-main span{display:block;margin-top:2px;font-size:10.5px;color:rgba(38,30,18,.45);line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.pts-badge{flex:none;font-size:10px;font-weight:800;letter-spacing:.04em;padding:3px 8px;border-radius:99px;}'
      + '.pts-badge.supply{color:#7A5C1E;background:rgba(138,106,40,.12);}'
      + '.pts-badge.demand{color:#2B6B4F;background:rgba(43,107,79,.1);}'
      + '.pts-badge.cur{color:#2B6B4F;background:rgba(43,107,79,.12);display:inline-flex;align-items:center;gap:3px;}'
      + '.pts-badge.cur svg{width:11px;height:11px;}'
      + '.pts-badge.lock{color:#8A5A2A;background:rgba(138,90,42,.1);border:1px dashed rgba(138,90,42,.34);display:inline-flex;align-items:center;gap:3px;}'
      + '.pts-badge.lock svg{width:11px;height:11px;}'
      + '.pts-row.is-current{border-color:rgba(43,107,79,.35);background:rgba(43,107,79,.05);cursor:default;}'
      + '.pts-row.is-locked{opacity:.62;}'
      + '.pts-row.is-locked .pts-main b{color:rgba(38,30,18,.45);}'
      + '.pts-row.is-locked .pts-ic{background:#EFECE3;color:rgba(38,30,18,.4);}'
      + 'html[data-theme="dark"] .pts-sheet{background:#211D18;box-shadow:0 -12px 40px rgba(0,0,0,.5);}'
      + 'html[data-theme="dark"] .pts-hd b{color:#F4F0E9;}'
      + 'html[data-theme="dark"] .pts-hd .pts-sub{color:rgba(244,240,233,.6);}'
      + 'html[data-theme="dark"] .pts-x{background:#2A251E;border-color:rgba(244,240,233,.16);color:rgba(244,240,233,.7);}'
      + 'html[data-theme="dark"] .pts-grab{background:rgba(244,240,233,.2);}'
      + 'html[data-theme="dark"] .pts-gh b{color:#F4F0E9;}'
      + 'html[data-theme="dark"] .pts-gh span{color:rgba(244,240,233,.45);}'
      + 'html[data-theme="dark"] .pts-gh i{background:rgba(201,164,92,.16);color:#C9A45C;}'
      + 'html[data-theme="dark"] .pts-row{background:#2A251E;border-color:rgba(244,240,233,.1);}'
      + 'html[data-theme="dark"] .pts-main b{color:#F4F0E9;}'
      + 'html[data-theme="dark"] .pts-main span{color:rgba(244,240,233,.45);}'
      + 'html[data-theme="dark"] .pts-row.is-locked{opacity:.62;}'
      + 'html[data-theme="dark"] .pts-row.is-locked .pts-main b{color:rgba(244,240,233,.40);}'
      + 'html[data-theme="dark"] .pts-row.is-locked .pts-ic{background:rgba(244,240,233,.10);color:rgba(244,240,233,.42);}'
      + 'html[data-theme="dark"] .pts-badge.lock{color:rgba(244,240,233,.55);background:rgba(244,240,233,.08);border-color:rgba(244,240,233,.20);}'
      + 'html[data-theme="dark"] .pts-row.is-current{border-color:rgba(111,184,154,.4);background:rgba(111,184,154,.08);}'
      + 'html[data-theme="dark"] .pts-ic.supply{background:rgba(201,164,92,.16);color:#C9A45C;}'
      + 'html[data-theme="dark"] .pts-badge.supply{color:#C9A45C;background:rgba(201,164,92,.16);}'
      + 'html[data-theme="dark"] .pts-lock-ic{color:rgba(244,240,233,.5);}'
      /* 服务业务分类二级视图：首字色块 + 返回条 */
      + '.pts-ic-c{font-weight:800;font-size:13px;font-style:normal;width:32px;height:32px;border-radius:10px;}'
      + '.pts-back{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:14px;padding:11px;'
      + 'font-size:12px;font-weight:700;color:rgba(38,30,18,.55);background:rgba(38,30,18,.04);border:1px dashed rgba(38,30,18,.16);border-radius:12px;cursor:pointer;}'
      + '.pts-back svg{width:14px;height:14px;}'
      + '.pts-back:active{background:rgba(38,30,18,.08);}'
      + 'html[data-theme="dark"] .pts-back{color:rgba(244,240,233,.55);background:rgba(244,240,233,.05);border-color:rgba(244,240,233,.18);}';
    var st = document.createElement('style');
    st.setAttribute('data-pts', '1');
    st.textContent = css;
    document.head.appendChild(st);
  }

  function getAccount() {
    try { return global.entryAccess ? global.entryAccess() : null; } catch (e) { return null; }
  }
  function authState() {
    var st = (global.UI && global.UI.state) ? global.UI.state.get() : {};
    var loggedIn = !!(st.loggedIn && st.status !== 'guest');
    var auth = (global.AuthStore && global.AuthStore.read) ? global.AuthStore.read() : {};
    var realname = !!(auth.realname && auth.realname.ok);
    return { loggedIn: loggedIn, realname: realname };
  }
  function lockReason(t, au, key) {
    if (!au.loggedIn) return '需登录';
    if (!au.realname) return '需实名';
    var acc = getAccount();
    var idy = acc && acc.identity;
    var ent = idy && (idy.enterprise === 'verified' || idy.enterprise === 'resident');
    if (t.detailLevel === 'detail') {
      /* 详细类可发 2 级范围由后台身份/会员/分销三维矩阵配置，未命中规则给矩阵原因，
         不再写死“需企业认证”；实名/持证/合伙人也可能被后台放开部分类型 */
      if (global.canPublishType) {
        var g = global.canPublishType(key, acc);
        if (!g.ok) return g.reason || '可发范围由后台配置';
      }
      return '可发范围由后台配置';
    }
    if (t.cat === '求职') return '需专业入驻';
    if (ent && global.canPublishType) {
      var g2 = global.canPublishType(key, acc);
      if (!g2.ok) return g2.reason || '当前企业类型不可发布';
    }
    return '需认证';
  }

  var openSheet = null;

  function close() {
    if (!openSheet) return;
    var mask = openSheet.mask, panel = openSheet.panel;
    mask.classList.remove('pts-show');
    panel.classList.remove('pts-show');
    var ref = openSheet;
    openSheet = null;
    setTimeout(function () {
      if (mask && mask.parentNode) mask.parentNode.removeChild(mask);
      if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    }, 300);
    document.removeEventListener('keydown', ref.onKey, true);
  }

  function open(opts) {
    opts = opts || {};
    /* refpop-category-fix：参考弹窗打开期间禁止打开类型选择器 */
    var _rp = document.getElementById('ref-pop');
    if (_rp && _rp.classList.contains('show')) return;
    if (openSheet) close();
    injectStyle();

    var PT = global.PUBLISH_TYPES || {};
    var current = opts.current || '';
    var title = opts.title || '切换发布类型';
    var subText = opts.sub || '选择后进入该类型的全新表单；当前未点「存草稿」的内容不会保留、也不会自动保存。';
    var allowed = {};
    try { (global.availableTypesByAccount(getAccount()) || []).forEach(function (k) { allowed[k] = true; }); } catch (e) {}
    var au = authState();

    var mask = document.createElement('div');
    mask.className = 'pts-mask';
    var panel = document.createElement('div');
    panel.className = 'pts-sheet';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', title);

    panel.innerHTML = ''
      + '<div class="pts-grab"></div>'
      + '<div class="pts-hd"><div class="pts-ti"><b>' + esc(title) + '</b>'
      + '<span class="pts-sub">' + esc(subText) + '</span></div>'
      + '<button type="button" class="pts-x" aria-label="关闭">' + SVG.close + '</button></div>'
      + '<div class="pts-bd"></div>';

    document.body.appendChild(mask);
    document.body.appendChild(panel);

    var sheet = { mask: mask, panel: panel, onKey: function (e) { if (e.key === 'Escape') close(); } };
    openSheet = sheet;
    document.addEventListener('keydown', sheet.onKey, true);

    /* 视图状态：主视图 / 服务业务分类二级视图共用同一 sheet，渲染函数按 state 重建 .pts-bd */
    var state = { PT: PT, allowed: allowed, current: current, au: au, opts: opts, title: title, subText: subText, panel: panel };
    renderMainInto(state);

    requestAnimationFrame(function () {
      mask.classList.add('pts-show');
      panel.classList.add('pts-show');
    });

    mask.addEventListener('click', close);
    panel.querySelector('.pts-x').addEventListener('click', close);

    panel.addEventListener('click', function (ev) {
      var row = ev.target.closest('.pts-row');
      if (!row || row.disabled) return;
      var k = row.getAttribute('data-key');
      var t = PT[k];
      if (!t) return;

      if (row.getAttribute('data-locked') === '1') {
        var reason = lockReason(t, au, k);
        if (global.UI && UI.toast) UI.toast('「' + reason + '」后方可发布', 'warn');
        var needAuth = ['需登录', '需实名', '需企业认证', '需专业入驻', '需认证'].indexOf(reason) >= 0;
        if (needAuth) setTimeout(function () {
          global.location.href = !au.loggedIn ? '../auth/login.html'
            : (!au.realname ? '../profile/auth-personal.html' : '../profile/auth.html');
        }, 420);
        return;
      }
      if (k === current) { close(); return; }

      /* 「我要找服务」类：先展开 12 类服务业务分类二级选择，选中后带 serviceCat 直达发布表单 */
      if (t.serviceCats) {
        renderServiceCatView(state, k);
        return;
      }

      /* 目标编辑器 URL：复用统一路由，并标记 fresh=1 —— 目标页以全新空白表单起步，不弹自动草稿恢复 */
      var href = global.publishTypeHref(k);
      href += (href.indexOf('?') >= 0 ? '&' : '?') + 'fresh=1';
      close();
      if (typeof opts.onPick === 'function') {
        var ret = opts.onPick(href, k);
        if (ret === false) return; /* 调用方自行接管导航 */
      }
      global.location.href = href;
    });
  }

  /* ---- 主视图：全部发布类型分组列表 ---- */
  function renderMainView(state) {
    var rowsHtml = '';
    GROUPS.forEach(function (g) {
      var inner = '';
      g.keys.forEach(function (k) {
        var t = state.PT[k];
        if (!t || t.hide) return;
        var isCur = (k === state.current);
        var locked = !state.allowed[k] && !isCur;
        var side = t.role === 'supply' ? 'supply' : 'demand';
        var badge;
        if (isCur) badge = '<span class="pts-badge cur">' + SVG.check + '当前</span>';
        else if (locked) badge = '<span class="pts-badge lock">' + SVG.lock + esc(lockReason(t, state.au, k)) + '</span>';
        else badge = '<span class="pts-badge ' + side + '">' + (side === 'supply' ? '供' : '需') + '</span>';
        inner += '<button type="button" class="pts-row' + (isCur ? ' is-current' : '') + (locked ? ' is-locked' : '') + '"'
          + ' data-key="' + esc(k) + '" data-locked="' + (locked ? '1' : '0') + '"' + (isCur ? ' disabled' : '') + '>'
          + '<span class="pts-ic ' + side + '">' + SVG[side] + '</span>'
          + '<span class="pts-main"><b>' + esc(t.guideLabel || t.label) + '</b><span>' + esc(t.guideSub || t.sub) + '</span></span>'
          + badge + '</button>';
      });
      if (inner) rowsHtml += '<div class="pts-grp"><div class="pts-gh"><i>' + esc(g.name.charAt(0)) + '</i><b>' + esc(g.name) + '</b><span>' + g.keys.length + ' 类</span></div>' + inner + '</div>';
    });
    return rowsHtml;
  }

  function renderMainInto(state) {
    var hd = state.panel.querySelector('.pts-hd');
    hd.querySelector('b').textContent = state.title;
    hd.querySelector('.pts-sub').textContent = state.subText;
    state.panel.querySelector('.pts-bd').innerHTML = renderMainView(state);
  }

  /* ---- 服务业务分类二级视图：「我要找服务」→ 12 类直达 ---- */
  var SERVICE_TONES = ['#7A5C1E', '#2B6B4F', '#8A5A2A', '#3E6B8A', '#6B4E8A', '#8A4E4E'];
  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255);
  }
  function renderServiceCatView(state, k) {
    var hd = state.panel.querySelector('.pts-hd');
    hd.querySelector('b').textContent = '选择你要的服务业务分类';
    hd.querySelector('.pts-sub').textContent = '按你要办的事选分类，直达发布表单，平台按分类匹配服务方';
    var html = '';
    (global.SERVICE_CATS || []).forEach(function (c, i) {
      var c1 = SERVICE_TONES[i % SERVICE_TONES.length];
      html += '<button type="button" class="pts-row pts-sc" data-sc="' + esc(c.id) + '">'
        + '<span class="pts-ic pts-ic-c" style="background:rgba(' + hexToRgb(c1) + ',.14);color:' + c1 + ';">' + esc(c.label.charAt(0)) + '</span>'
        + '<span class="pts-main"><b>' + esc(c.label) + '</b><span>' + esc(c.sub) + '</span></span>'
        + '<span class="pts-badge demand">需</span></button>';
    });
    html += '<button type="button" class="pts-back" data-pts-back="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>返回全部发布类型</button>';
    var bd = state.panel.querySelector('.pts-bd');
    bd.innerHTML = html;
    bd.querySelector('[data-pts-back]').addEventListener('click', function () { renderMainInto(state); });
    bd.querySelectorAll('.pts-sc').forEach(function (row) {
      row.addEventListener('click', function () {
        var sc = row.getAttribute('data-sc');
        var href = global.publishTypeHref(k);
        href += (href.indexOf('?') >= 0 ? '&' : '?') + 'serviceCat=' + encodeURIComponent(sc) + '&fresh=1';
        close();
        if (typeof state.opts.onPick === 'function') {
          var ret = state.opts.onPick(href, k);
          if (ret === false) return;
        }
        global.location.href = href;
      });
    });
  }

  global.PublishTypeSheet = { open: open, close: close };
})(window);
