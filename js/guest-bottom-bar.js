/* ============================================================================
   工程链 ENGCHAIN — 底部轻量递进引导条 GuestBottomBar（P0-5 · P1-1 分层 · P1-3 软触发节奏）
   ----------------------------------------------------------------------------
   · 独立于 HomePromoModal（居中运营模态）：底部悬浮、不遮内容、可关闭；
   · P1-1 身份分层：
       - guest（未登录）         → 注册/登录引导，跳 login.html 带 redirect；
       - realname（已登录未实名）→ 实名引导，跳 profile/auth-personal.html；
       - enterprise（已实名未认证）→ 不常驻，交由动作点击递进（P1-2）；
       - done（完整认证）        → 不渲染。
   · P1-3 软触发节奏（用户决策）：
       - L0 公开页（help / guide / all-functions）维持现状：进入即显示，
         sessionStorage 关闭记忆；
       - L1 半公开页：停留 8 秒 或 下滑约一屏（scrollY ≥ innerHeight），
         先到先浮出；关闭后冷却 30 分钟，到时可再次浮出（不设每日硬上限）；
       - gate_impress 在实际浮出瞬间才上报（L0 立即显示亦同）。
   · 依赖：无（localStorage / sessionStorage / location；AuthStore 缺失安全降级）。
   ============================================================================ */
(function (w) {
  'use strict';

  var STAY_MS = 8000;                 // 停留 8 秒触发
  var COOLDOWN_MS = 30 * 60 * 1000;   // 关闭后冷却 30 分钟

  /* 身份层级：guest / realname / enterprise / done
     loggedIn 优先 UI.state，回退 engchain-state；realname/enterprise 优先
     AuthStore.read()，回退 engchain-auth；读不到认证数据时保守归为 done，不误弹。 */
  function tier() {
    var loggedIn = false;
    try { if (w.UI && w.UI.state && w.UI.state.get) loggedIn = !!w.UI.state.get().loggedIn; } catch (e) { }
    if (!loggedIn) {
      try {
        var s = JSON.parse(localStorage.getItem('engchain-state') || '{}');
        loggedIn = !!(s && s.loggedIn === true);
      } catch (e) { }
    }
    if (!loggedIn) return 'guest';

    var auth = null;
    try { if (w.AuthStore && w.AuthStore.read) auth = w.AuthStore.read() || {}; } catch (e) { }
    if (!auth) {
      try { auth = JSON.parse(localStorage.getItem('engchain-auth') || '{}') || {}; } catch (e) { auth = null; }
    }
    if (!auth) return 'done'; // 已登录但读不到认证数据，保守不弹递进，避免误导向

    var realname = !!(auth.realname && auth.realname.ok);
    var enterprise = !!(auth.enterprise && auth.enterprise.ok);
    if (!realname) return 'realname';
    if (!enterprise) return 'enterprise';
    return 'done';
  }

  /* guest 主按钮落点：登录页 + 完整来源 redirect（file:/// 或相对，login 端安全校验）。 */
  function loginHref() {
    var src = w.location.href || '';
    return '../auth/login.html?redirect=' + encodeURIComponent(src);
  }

  /* 各身份条配置：key=L0 会话关闭记忆键；href=主按钮落点。 */
  function configs() {
    return {
      guest: {
        key: 'gbbar-dismissed',
        aria: '登录注册引导',
        title: '登录解锁联系方式与报价',
        sub: '发布供需 · 邀请返佣赚收益 · 查看企业资质',
        btn: '登录 / 注册',
        href: loginHref()
      },
      realname: {
        key: 'gbbar-dismissed-realname',
        aria: '实名认证引导',
        title: '完成实名认证解锁完整功能',
        sub: '实名后可查看联系方式、投递简历、发布供需',
        btn: '去实名认证',
        href: '../profile/auth-personal.html'
      }
      /* enterprise 不常驻：交由动作点击 checkIdentity('enterprise') 弹窗递进（P1-2） */
    };
  }

  /* L0 公开页白名单：进入即显示，维持 P0-5 现状 */
  function isL0() {
    var p = w.location.pathname || '';
    return p.endsWith('/pages/help/index.html') ||
           p.endsWith('/pages/guide/index.html') ||
           p.endsWith('/pages/profile/all-functions.html');
  }

  /* L1 冷却：localStorage 时间戳，guest / realname 分键 */
  function cooldownKey(t) { return t === 'realname' ? 'gbbar-cooldown-realname' : 'gbbar-cooldown'; }
  function inCooldown(t) {
    try {
      var ts = Number(localStorage.getItem(cooldownKey(t)));
      if (ts && Date.now() - ts < COOLDOWN_MS) return true;
    } catch (e) { }
    return false;
  }
  function markCooldown(t) {
    try { localStorage.setItem(cooldownKey(t), String(Date.now())); } catch (e) { }
  }

  /* 构建并挂载条；l0=true 用 sessionStorage 关闭记忆，否则写 30 分钟冷却 */
  function build(cfg, t, l0) {
    var bar = document.createElement('div');
    bar.className = 'gbbar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', cfg.aria);
    bar.innerHTML =
      '<div class="gbbar-text">' +
        '<div class="gbbar-title">' + cfg.title + '</div>' +
        '<div class="gbbar-sub">' + cfg.sub + '</div>' +
      '</div>' +
      '<a class="gbbar-btn" href="' + cfg.href + '">' + cfg.btn + '</a>' +
      '<button class="gbbar-close" type="button" aria-label="关闭引导条">×</button>';

    bar.querySelector('.gbbar-close').addEventListener('click', function () {
      if (l0) {
        try { sessionStorage.setItem(cfg.key, '1'); } catch (e) { }
      } else {
        markCooldown(t);
      }
      if (bar.parentNode) bar.parentNode.removeChild(bar);
    });

    document.body.appendChild(bar);
    var barBtn = bar.querySelector('.gbbar-btn');
    if (barBtn) {
      barBtn.addEventListener('click', function () {
        if (w.Track) w.Track.event('gate_click', { source: 'bottom_bar', tier: t, from: location.pathname + location.search, href: barBtn.getAttribute('href') });
      });
    }
    if (w.Track) w.Track.event('gate_impress', { source: 'bottom_bar', tier: t, from: location.pathname + location.search });
  }

  /* 取当前最大滚动距离：兼容 window 滚动与内部可滚动容器（scroll 不冒泡，
     故用捕获阶段监听并从事件 target 读 scrollTop）。 */
  function currentScrollTop() {
    var max = w.scrollY || 0;
    var nodes = document.querySelectorAll('body *');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.scrollTop > max && n.scrollHeight > n.clientHeight) max = n.scrollTop;
    }
    return max;
  }

  /* L1 软触发：停留 8s 或下滑约一屏，先到先浮出；只触发一次，触发后清理定时器与监听 */
  function scheduleSoft(cfg, t) {
    var fired = false;
    var timer = null;

    function onScroll(e) {
      var el = e && e.target;
      var top = (el && el !== document && el.scrollTop != null) ? el.scrollTop : (w.scrollY || 0);
      if (top >= w.innerHeight) fire();
    }
    function fire() {
      if (fired) return;
      fired = true;
      if (timer) { clearTimeout(timer); timer = null; }
      w.removeEventListener('scroll', onScroll, true);
      build(cfg, t, false);
    }

    /* 加载时若已滚动到一屏（深链 / 刷新定位，含内部容器），立即浮出 */
    if (currentScrollTop() >= w.innerHeight) { fire(); return; }
    timer = w.setTimeout(fire, STAY_MS);
    w.addEventListener('scroll', onScroll, true);
  }

  function mount() {
    var t = tier();
    var cfg = configs()[t];
    /* enterprise / done 不渲染；无配置也不渲染 */
    if (!cfg) return;

    if (isL0()) {
      /* L0：维持现状，sessionStorage 关闭记忆，进入即显示 */
      try { if (sessionStorage.getItem(cfg.key)) return; } catch (e) { }
      build(cfg, t, true);
      return;
    }

    /* L1：冷却内不浮；否则进入软触发 */
    if (inCooldown(t)) return;
    scheduleSoft(cfg, t);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(window);
