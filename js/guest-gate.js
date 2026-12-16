/* ============================================================================
   工程链 ENGCHAIN — 游客登录引导统一组件 GuestGate
   依赖：css/guest-gate.css（页面需同时引入）
   判定：页面自行判断游客态后调用 GuestGate.open(opts)
   opts:
     mode     'replace'(清空 .phone 整页替换) | 'overlay'(盖在 .phone 上, 默认)
     auth     true 时使用登录/注册页背景变体
     title    主标题，如「登录后查看钱包」
     note     说明文案
     badge    眉标胶囊文字，默认「游客模式」
     btnText  主按钮文案，默认「去登录」
     btnHref  主按钮跳转，默认 ../auth/login.html
     altText  次链文案（如「返回分销中心 ›」），留空则不渲染
     altHref  次链跳转
     icon     'lock' | 'shield' | 'user' | 'key'，默认 lock
   ========================================================================== */
(function (w) {
  'use strict';

  var ICONS = {
    lock:     '<rect x="4.5" y="11" width="15" height="9.5" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/><circle cx="12" cy="15.5" r="1.1"/>',
    shield:   '<path d="M12 3l7 2.5v5.2c0 4.6-3 7.4-7 9.3-4-1.9-7-4.7-7-9.3V5.5L12 3z"/><path d="M9.3 12l2 2 3.4-3.6"/>',
    user:     '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.8 3.8-5.6 7-5.6s6.2 1.8 7 5.6"/>',
    users:    '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 20c.6-3.4 3-5 5.5-5s4.9 1.6 5.5 5"/><path d="M15.5 6a3.2 3.2 0 0 1 0 6.2M17.6 15.4c1.5.8 2.5 2.3 2.9 4.6"/>',
    key:      '<circle cx="8" cy="12" r="3.4"/><path d="M11.4 12H21"/><path d="M17 12v3M19.5 12v2"/>',
    list:     '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    edit:     '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/>',
    check:    '<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.2l2.6 2.6 5-5.4"/>',
    share:    '<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="6" r="2.6"/><circle cx="17.5" cy="18" r="2.6"/><path d="M8.3 10.7l6.9-3.7M8.3 13.3l6.9 3.7"/>',
    image:    '<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="M5 17l4.5-4.5 3 3L16 12l3 3.5"/>',
    bank:     '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    phone:    '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    doc:      '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    building: '<rect x="4" y="4" width="16" height="17" rx="1.5"/><path d="M9 9h2M13 9h2M9 13h2M13 13h2M10 21v-3h4v3"/>',
    wallet:   '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M16 12.5h.01M3 10h18"/>',
    heart:    '<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z"/>',
    clock:    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    chat:     '<path d="M4 5h16v11H8l-4 4V5z"/>',
    list:     '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    file:     '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    chart:    '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'
  };

  var ARROW = '<svg class="gg-btn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var TRUST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 2.5v5.2c0 4.6-3 7.4-7 9.3-4-1.9-7-4.7-7-9.3V5.5L12 3z"/><path d="M9.3 12l2 2 3.4-3.6"/></svg>';

  /* P0-3：登录按钮自动附来源页 redirect，登录成功后回来源页重试被拦动作。
     仅对指向 login.html 的主按钮生效；已带 redirect 不重复；当前在登录页则不附，避免自循环。 */
  function withRedirect(href) {
    if (!href || href.indexOf('login.html') === -1) return href;
    if (/[?&]redirect=/.test(href)) return href;
    try {
      var src = w.location.href || '';
      if (!src || src.indexOf('login.html') > -1) return href;
      return href + (/[?]/.test(href) ? '&' : '?') + 'redirect=' + encodeURIComponent(src);
    } catch (e) { return href; }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 背景滚动锁：overlay 弹出时禁止 .phone 内滚动容器（.scroll）继续滚动，
     使引导固定在首屏；软关闭/移除时恢复原滚动位置。replace 整页模式不锁。 */
  function lockScroll() {
    var sc = document.querySelector('.scroll') || document.body;
    if (!sc) return null;
    var record = {
      el: sc,
      overflowY: sc.style.overflowY || '',
      top: sc.scrollTop || 0,
      role: sc === document.body ? 'body' : 'scroll'
    };
    try {
      sc.style.overflowY = 'hidden';
      sc.style.touchAction = 'none';
    } catch (e) {}
    return record;
  }
  function unlockScroll(lock) {
    if (!lock || !lock.el) return;
    try {
      lock.el.style.overflowY = lock.overflowY;
      lock.el.style.touchAction = '';
      if (lock.role !== 'body') lock.el.scrollTop = lock.top;
    } catch (e) {}
  }

  function open(opts) {
    var o = opts || {};
    var phone = o.phone || document.querySelector('.phone');
    if (!phone) return null;

    var icon = ICONS[o.icon] || ICONS.lock;
    var badge = o.badge == null ? '游客模式' : o.badge;
    var btnText = o.btnText || '去登录';
    var btnHref = withRedirect(o.btnHref || '../auth/login.html');

    var html = '';
    html += '<div class="gg-bg" aria-hidden="true"></div>';
    html += '<div class="gg-inner">';
    html += '  <div class="gg-orb" aria-hidden="true"><svg class="gg-ic" viewBox="0 0 24 24">' + icon + '</svg></div>';
    if (badge) html += '  <div class="gg-badge">' + esc(badge) + '</div>';
    html += '  <h1 class="gg-title">' + esc(o.title || '登录后查看') + '</h1>';
    if (o.note) html += '  <p class="gg-note">' + esc(o.note) + '</p>';
    if (o.perk) html += '  <div class="gg-perk"><span class="gg-perk-ic"><svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-star"/></svg></span><span>' + esc(o.perk) + '</span></div>';
    if (Array.isArray(o.benefits) && o.benefits.length) {
      html += '  <div class="gg-benefits">';
      o.benefits.forEach(function (b) {
        html += '    <div class="gb-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg><span>' + esc(b) + '</span></div>';
      });
      html += '  </div>';
    }
    html += '  <a class="gg-btn" href="' + esc(btnHref) + '">' + esc(btnText) + ARROW + '</a>';
    if (o.altText) html += '  <a class="gg-alt" href="' + esc(o.altHref || '#') + '">' + esc(o.altText) + '</a>';
    html += '</div>';
    html += '<div class="gg-foot"><span class="gg-trust">' + TRUST + '信息加密传输 · 安全登录</span></div>';

    var el = document.createElement('div');
    var mode = o.mode || 'overlay';
    el.className = 'gg gg--' + (mode === 'replace' ? 'screen' : 'overlay') + (o.auth ? ' gg--auth' : '');
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', o.title || '登录引导');
    el.innerHTML = html;
    var ggBtn = el.querySelector('.gg-btn');
    if (ggBtn) {
      ggBtn.addEventListener('click', function () {
        if (w.Track) w.Track.event('gate_click', { mode: mode, from: location.pathname + location.search, href: ggBtn.getAttribute('href') });
      });
    }

    if (mode === 'replace') {
      // 整页替换：清屏同时释放可能残留的滚动锁
      var prev = phone.querySelector('.gg--overlay');
      if (prev) unlockScroll(prev._gateScroll);
      phone.innerHTML = '';
      phone.appendChild(el);
    } else {
      // overlay：避免重复注入，先释放旧遮罩的滚动锁
      var old = phone.querySelector('.gg--overlay');
      if (old) { unlockScroll(old._gateScroll); old.parentNode.removeChild(old); }
      var lock = lockScroll();
      el._gateScroll = lock;
      // 次链软关闭：altHref 为空或 '#' 时收起遮罩并解锁；真实跳转链接照常导航
      var alt = el.querySelector('.gg-alt');
      if (alt) {
        alt.addEventListener('click', function (ev) {
          var href = alt.getAttribute('href') || '#';
          if (href === '#' || href === '') {
            ev.preventDefault();
            unlockScroll(lock);
            if (el.parentNode) el.parentNode.removeChild(el);
          }
        });
      }
      phone.appendChild(el);
    }
    if (w.Track) w.Track.event('gate_impress', { mode: mode, title: o.title || '登录引导', from: location.pathname + location.search });
    return el;
  }

  /* ── 统一身份校验（收敛 index/guide/editor 三层重复判定） ──
     level: 'guest'(登录) | 'realname'(实名) | 'enterprise'(企业认证)
     opts:
       mode         'overlay'(默认，未通过时用 GuestGate.open 弹层 / 显示门控层) | 'redirect'(直接跳转)
       gateEl       实名门控 DOM（overlay 模式：未实名时显示该层）
       entGateEl    企业门控 DOM（enterprise 级：未企业认证时显示该层）
       hideEls      需同步隐藏的 DOM 数组（如工作台 #pub-content）
       overlayMode  弹层模式（'replace' | 'overlay'），默认 'replace'
       弹层文案透传：icon / badge / title / note / perk / btnText / btnHref
       跳转目标：loginHref / realnameHref / enterpriseHref
     返回 true=通过；false=未通过（已按 mode 拦截） */
  function hideExtra(o) {
    if (o.hideEls) o.hideEls.forEach(function (el) { if (el) { try { el.style.display = 'none'; } catch (e) {} } });
  }
  function checkIdentity(level, opts) {
    var o = opts || {};
    var st = (w.UI && w.UI.state) ? w.UI.state.get() : {};
    var loggedIn = !!st.loggedIn;
    var auth = (w.AuthStore && w.AuthStore.read) ? w.AuthStore.read() : {};
    var realname = !!(auth.realname && auth.realname.ok);
    var enterprise = !!(auth.enterprise && auth.enterprise.ok);

    if (!loggedIn) {
      if (o.mode === 'redirect') { w.location.href = o.loginHref || '../auth/login.html'; }
      else {
        w.GuestGate.open({
          mode: o.overlayMode || 'replace', icon: o.icon || 'lock', badge: o.badge,
          title: o.title || '登录后继续', note: o.note, perk: o.perk,
          btnText: o.btnText || '立即登录', btnHref: o.loginHref || '../auth/login.html'
        });
      }
      hideExtra(o);
      return false;
    }
    if (!realname) {
      if (o.mode === 'redirect') { w.location.href = o.realnameHref || '../profile/auth-personal.html'; }
      else if (o.gateEl) {
        try { o.gateEl.classList.remove('gate-hidden'); o.gateEl.style.display = ''; } catch (e) {}
      }
      hideExtra(o);
      return false;
    }
    if (level === 'enterprise' && !enterprise) {
      if (o.mode === 'redirect') { w.location.href = o.enterpriseHref || '../profile/auth-enterprise.html'; }
      else if (o.entGateEl) {
        try { o.entGateEl.classList.remove('gate-hidden'); o.entGateEl.style.display = ''; } catch (e) {}
      }
      hideExtra(o);
      return false;
    }
    return true;
  }

  /* ---- C2 私有列表统一空态基座（批次 D 由收藏/历史/消息/订单等页套用） ----
     opts: el 容器(缺省 .scroll) / label 如「收藏」 / desc / loginHref / browseHref(去逛逛) / icon */
  function emptyList(opts) {
    var o = opts || {};
    var el = o.el || document.querySelector('.scroll') || document.body;
    var label = o.label || '内容';
    var loginHref = o.loginHref || '../auth/login.html';
    var browseHref = o.browseHref || '';
    var ic = ICONS[o.icon] || ICONS.heart;
    var html = '<div class="empty-state empty-motion">'
      + '<div class="e-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style="width:40px;height:40px;color:var(--text-3);">' + ic + '</svg></div>'
      + '<div class="e-title">登录后查看你的' + esc(label) + '</div>'
      + '<div class="e-desc">' + esc(o.desc || ('登录后即可查看并管理你的' + label + '，数据仅自己可见')) + '</div>'
      + '<div class="es-actions">'
      + '<a class="btn es-cta es-action" href="' + esc(loginHref) + '">去登录</a>'
      + (browseHref ? '<a class="es-link es-action" href="' + esc(browseHref) + '" style="color:var(--primary-dim,#7A5C1E);font-size:13px;font-weight:600;text-decoration:none;padding:0 10px;">去逛逛 ›</a>' : '')
      + '</div></div>';
    el.innerHTML = html;
    return el;
  }

  w.GuestGate = { open: open, checkIdentity: checkIdentity, emptyList: emptyList };
})(window);
