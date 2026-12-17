/* ============================================================================
   工程链 ENGCHAIN — 首页居中运营弹窗 HomePromoModal（v1.0）
   ----------------------------------------------------------------------------
   进入首页后居中弹出的模态运营位：3:4 纯运营图，多图左右轮播 + 定时自动切换。

   内容类型 target 解析：
     auth      引导进一步认证 → 站内认证页
     entry     引导入驻       → 站内入驻页
     activity  平台活动       → 站内活动详情页（pages/activity/detail.html）
     wecom     企微顾问好友   → 企业微信获客链接，直接拉起微信添加
     external  外链广告       → 外部 http/https 链接
     internal  指定站内页面   → 站内相对路径
     image     纯图展示       → 不可点、无跳转

   规则：
     · 频次 always：每次进入首页都尝试弹出；与既有模态互斥，不叠加；
     · 关闭钮倒计时结束后才悬浮淡入，前 3 秒不可关闭；遮罩不响应点击关闭；
     · 人群按 identity 过滤；已认证 / 已入驻不再投 auth / entry；
     · 外链仅放行 http/https，拒绝 javascript:/data: 等伪协议。

   素材与种子为 Demo MOCK；真实环境由运营后台下发，结构保持一致，可通过
   window.HOME_PROMO_CONFIG 覆盖（slides / interval / closeCountdown）。
   ============================================================================ */
(function (w, d) {
  'use strict';

  /* ---------- 默认配置（可被 window.HOME_PROMO_CONFIG 覆盖） ---------- */
  var DEFAULTS = {
    interval: 4000,          /* 自动切换间隔 ms */
    closeCountdown: 3000,    /* 关闭钮可出现的倒计时 ms */
    slides: [
      {
        id: 'hpm-auth',
        type: 'auth',
        image: 'assets/covers/hpm-auth.jpg',
        identity: ['guest', 'unverified'],
        target: { path: 'pages/profile/auth-prep.html' }
      },
      {
        id: 'hpm-entry',
        type: 'entry',
        image: 'assets/covers/hpm-entry.jpg',
        identity: ['unverified', 'verified'],
        target: { path: 'pages/profile/entry.html' }
      },
      {
        id: 'hpm-activity',
        type: 'activity',
        image: 'assets/covers/hpm-activity.jpg',
        target: { path: 'pages/activity/detail.html?id=act-001' }
      },
      {
        id: 'hpm-wecom',
        type: 'wecom',
        image: 'assets/covers/hpm-wecom.jpg',
        target: { url: 'https://work.weixin.qq.com/ca/demo-engchain' }
      },
      {
        id: 'hpm-external',
        type: 'external',
        image: 'assets/covers/hpm-external.jpg',
        target: { url: 'https://www.example.com' }
      },
      {
        id: 'hpm-internal',
        type: 'internal',
        image: 'assets/covers/hpm-internal.jpg',
        target: { path: 'pages/industry/index.html' }
      },
      {
        id: 'hpm-image',
        type: 'image',
        image: 'assets/covers/hpm-image.jpg'
      }
    ]
  };

  var cfg = Object.assign({}, DEFAULTS, w.HOME_PROMO_CONFIG || {});
  cfg.slides = (w.HOME_PROMO_CONFIG && w.HOME_PROMO_CONFIG.slides) || DEFAULTS.slides;

  var current = null;
  var CLOSING_SELECTOR = '.modal-overlay, .deliver-modal, .kefu-modal, .hpm-root';

  function reduced() {
    try { return w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 身份口径（与 promo-cards / stores.js deriveIdentity 一致） ---------- */
  function identityKey() {
    var idy = { primary: 'guest', isGuest: true, enterprise: 'none', personal: 'none' };
    try { if (w.deriveIdentity) idy = w.deriveIdentity() || idy; } catch (e) {}
    if (idy.isGuest || idy.primary === 'guest') return 'guest';
    if (idy.enterprise === 'resident') return 'resident';
    if (['realname', 'pro', 'partner', 'enterprise'].indexOf(idy.primary) >= 0) return 'verified';
    return 'unverified';
  }

  function matchIdentity(slide) {
    if (!slide.identity || !slide.identity.length) return true;
    return slide.identity.indexOf(identityKey()) >= 0;
  }

  /* 访客态（小程序/访客链接）下，站内认证/入驻链接透传 mp=1，回流后保持访客上下文 */
  function isMpVisitor() {
    return /[?&](mp|visitor)=1|from=mp/.test(location.search);
  }
  function appendMp(path) {
    if (!isMpVisitor()) return path;
    return path + (/[?]/.test(path) ? '&mp=1' : '?mp=1');
  }

  /* ---------- 跳转目标解析 ---------- */
  function safeHttpUrl(url) {
    if (!url) return null;
    var s = String(url).trim();
    return /^https?:\/\//i.test(s) ? s : null;
  }

  function resolveTarget(slide) {
    var t = slide.target || {};
    switch (slide.type) {
      case 'external':
      case 'wecom':
        return { kind: slide.type, url: safeHttpUrl(t.url) };
      case 'internal':
        return { kind: 'internal', path: t.path || '' };
      case 'auth':
        return { kind: 'internal', path: t.path || 'pages/profile/auth-prep.html' };
      case 'entry':
        return { kind: 'internal', path: t.path || 'pages/profile/entry.html' };
      case 'activity':
        return { kind: 'internal', path: t.path || 'pages/activity/detail.html' };
      case 'image':
      default:
        return null; /* 纯图不可点 */
    }
  }

  function goTarget(slide) {
    var r = resolveTarget(slide);
    if (!r) return;
    if (r.kind === 'external' || r.kind === 'wecom') {
      if (!r.url) return; /* 非法外链不跳转 */
      w.location.href = r.url;
      return;
    }
    var path = r.path;
    if (!path) return;
    w.location.href = appendMp(path);
  }

  /* ---------- 互斥：已有模态在展示时，本次不叠加 ---------- */
  function hasBlockingModal() {
    return !!d.querySelector(CLOSING_SELECTOR);
  }

  /* ---------- 渲染 ---------- */
  function buildSlides(slides) {
    return slides.filter(matchIdentity);
  }

  function show() {
    /* 仅首次弹一次：已展示过（engchain-promo-shown=1）直接不再弹，与 boot 自动弹、首启补弹共用此闸 */
    try { if (w.localStorage.getItem('engchain-promo-shown') === '1') return null; } catch (e) {}
    if (current) return null;
    if (hasBlockingModal()) return null;

    var slides = buildSlides(cfg.slides);
    if (!slides.length) return null;

    var root = d.createElement('div');
    root.className = 'hpm-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '平台活动');

    var trackHtml = slides.map(function (s, i) {
      var link = s.type !== 'image';
      return '<div class="hpm-slide' + (link ? ' is-link' : '') + '" data-i="' + i + '" data-type="' + esc(s.type) + '">' +
        '<img src="' + esc(s.image) + '" alt="" draggable="false" onerror="this.parentNode.style.background=\'linear-gradient(135deg,#3A2F1D,#6B5326)\';this.remove()">' +
        '</div>';
    }).join('');

    var dotsHtml = '';
    if (slides.length > 1) {
      dotsHtml = '<div class="hpm-dots" id="hpm-dots">' +
        slides.map(function (_, i) { return '<button type="button" class="hpm-dot' + (i === 0 ? ' is-active' : '') + '" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 张"></button>'; }).join('') +
        '</div>';
    }

    root.innerHTML =
      '<div class="hpm-scrim"></div>' +
      '<div class="hpm-dialog">' +
        '<div class="hpm-stage">' +
          '<div class="hpm-track" id="hpm-track">' + trackHtml + '</div>' +
          dotsHtml +
        '</div>' +
        '<div class="hpm-close-wrap" id="hpm-close-wrap">' +
          '<button type="button" class="hpm-close is-disabled" id="hpm-close" aria-label="关闭" aria-disabled="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
          '</button>' +
          '<div class="hpm-close-count" id="hpm-close-count" aria-live="polite"></div>' +
        '</div>' +
      '</div>';

    (d.querySelector('.phone') || d.body).appendChild(root);

    var ctrl = {
      root: root,
      slides: slides,
      idx: 0,
      timer: null,
      tickTimer: null,
      ready: false,
      closing: false,
      escHandler: null,
      onVis: null
    };
    current = ctrl;
    /* 成功展示即标记，之后不再弹（仅首次一次）；互斥拦截/无匹配 slide 的提前 return 不写键 */
    try { w.localStorage.setItem('engchain-promo-shown', '1'); } catch (e) {}

    var track = root.querySelector('#hpm-track');
    var dots = root.querySelectorAll('.hpm-dot');
    var closeBtn = root.querySelector('#hpm-close');
    var countEl = root.querySelector('#hpm-close-count');
    var stage = root.querySelector('.hpm-stage');

    function goTo(n) {
      var nLen = ctrl.slides.length;
      if (!nLen) return;
      ctrl.idx = ((n % nLen) + nLen) % nLen;
      track.style.transform = 'translateX(-' + ctrl.idx * 100 + '%)';
      dots.forEach(function (d2, i) { d2.classList.toggle('is-active', i === ctrl.idx); });
    }
    function next() { goTo(ctrl.idx + 1); }
    function play() {
      stop();
      if (ctrl.slides.length < 2) return;
      ctrl.timer = w.setInterval(next, cfg.interval);
    }
    function stop() {
      if (ctrl.timer) { w.clearInterval(ctrl.timer); ctrl.timer = null; }
    }

    /* 点击跳转：事件委托在 root 上；拖拽抬起后抑制尾随的 click，避免误跳转 */
    var suppressClick = false;
    root.addEventListener('click', function (e) {
      if (suppressClick) { suppressClick = false; return; }
      var slide = e.target.closest('.hpm-slide');
      if (!slide) return;
      var i = parseInt(slide.dataset.i, 10);
      goTarget(ctrl.slides[i]);
    });

    /* dots 点击 */
    dots.forEach(function (dot) {
      dot.addEventListener('click', function (e) {
        e.stopPropagation();
        goTo(parseInt(dot.dataset.i, 10));
        play();
      });
    });

    /* 手势左右滑动：Pointer Events 统一鼠标 / 触摸 / 触控笔，跟手拖动后按阈值切换；
       水平主导且位移超 8px 才判定为拖拽，保留垂直滚动与短点按跳转 */
    var drag = { active: false, sx: 0, sy: 0, dx: 0, moved: false };
    stage.addEventListener('pointerdown', function (e) {
      drag.active = true;
      drag.moved = false;
      drag.sx = e.clientX;
      drag.sy = e.clientY;
      drag.dx = 0;
      stop();
      track.style.transition = 'none';
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    });
    stage.addEventListener('pointermove', function (e) {
      if (!drag.active) return;
      var mx = e.clientX - drag.sx;
      var my = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) drag.moved = true;
      if (!drag.moved) return;
      drag.dx = mx;
      track.style.transform = 'translateX(calc(-' + ctrl.idx * 100 + '% + ' + mx + 'px))';
      if (e.cancelable) e.preventDefault();
    });
    function endDrag() {
      if (!drag.active) return;
      drag.active = false;
      track.style.transition = '';
      var wBox = stage.clientWidth || 1;
      if (drag.moved && drag.dx > wBox * 0.2) goTo(ctrl.idx - 1);
      else if (drag.moved && drag.dx < -wBox * 0.2) goTo(ctrl.idx + 1);
      else goTo(ctrl.idx);
      /* 拖拽抬起：抑制随后 click 的跳转；短点按未移动则正常点击 */
      suppressClick = drag.moved;
      drag.dx = 0;
      drag.moved = false;
      play();
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    /* 悬停暂停（桌面预览） */
    stage.addEventListener('mouseenter', stop);
    stage.addEventListener('mouseleave', play);

    /* 页面隐藏暂停、可见恢复 */
    ctrl.onVis = function () {
      if (d.hidden) stop(); else play();
    };
    d.addEventListener('visibilitychange', ctrl.onVis);

    /* 关闭钮倒计时：前 N 秒禁用并在图标下方显示剩余整秒，归零后可关闭；遮罩点击不关闭 */
    var totalMs = cfg.closeCountdown;
    var startTs = Date.now();
    function makeReady() {
      ctrl.ready = true;
      if (ctrl.tickTimer) { w.clearInterval(ctrl.tickTimer); ctrl.tickTimer = null; }
      countEl.style.display = 'none';
      closeBtn.classList.remove('is-disabled');
      closeBtn.setAttribute('aria-disabled', 'false');
      /* 强制回流后再上就绪类，保证过渡生效 */
      void closeBtn.offsetWidth;
      closeBtn.classList.add('is-ready');
    }
    function renderCount() {
      var remain = totalMs - (Date.now() - startTs);
      var sec = Math.ceil(remain / 1000);
      if (sec <= 0) { makeReady(); return; }
      countEl.textContent = sec + 's';
    }
    renderCount();
    ctrl.tickTimer = w.setInterval(renderCount, 200);

    function close() {
      if (ctrl.closing) return;
      ctrl.closing = true;
      stop();
      if (ctrl.tickTimer) { w.clearInterval(ctrl.tickTimer); ctrl.tickTimer = null; }
      d.removeEventListener('keydown', ctrl.escHandler);
      d.removeEventListener('visibilitychange', ctrl.onVis);
      root.classList.add('hpm-leave');
      w.setTimeout(function () {
        if (root.parentNode) root.parentNode.removeChild(root);
        d.body.style.overflow = '';
        if (current === ctrl) current = null;
      }, reduced() ? 0 : 320);
    }
    ctrl.close = close;

    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!ctrl.ready) return;
      close();
    });

    ctrl.escHandler = function (e) {
      if (e.key === 'Escape' && ctrl.ready && current === ctrl) close();
    };
    d.addEventListener('keydown', ctrl.escHandler);

    /* 入场：下一帧打上 is-show 触发过渡 */
    w.requestAnimationFrame(function () {
      root.classList.add('is-show');
    });
    d.body.style.overflow = 'hidden';
    play();

    return ctrl;
  }

  function closeAll() {
    if (current && current.close) current.close();
  }

  w.HomePromoModal = {
    show: show,
    close: closeAll,
    isOpen: function () { return !!current; }
  };

  /* 首页就绪后延迟弹出（与待付款提醒等节奏错开）；已有模态则本次不弹 */
  function boot() {
    if (hasBlockingModal()) return;
    w.setTimeout(show, 350);
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();

})(window, document);
