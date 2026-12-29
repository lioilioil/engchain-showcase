/* ============================================================
 * 小程序专属访客态适配层（mp-visitor.css 配套）
 * 仅 pages/mp/ 目录下的小程序副本与中转页加载；App 母版页面不挂载本脚本。
 * 副本化后按路径恒为访客态，不依赖 mp=1 参数。
 *
 * 职责：
 *  1. 读取并留存来源触点 src（渠道码/会话/海报/小程序/线下），供归因；
 *  2. 给 body 打 data-mp / data-src 标记，配套 CSS 隐藏 [data-mp-hide]；
 *  3. 卡片报价脱敏：非面议价格替换为「咨询顾问」；
 *  4. 站内链接保留归因 src；
 *  5. 注入底部回流 CTA（联系平台顾问）与来源轻条；
 *  6. 暴露 window.MpVisitor 供业务页按需取用。
 * 轻动作（收藏/分享/复制链接）不在本层隐藏，由各页按口径保留。
 * ============================================================ */
(function () {
  'use strict';

  var q = new URLSearchParams(location.search);
  var inMpDir = /\/pages\/mp\//.test(location.pathname);
  /* 小程序专属适配层：仅 pages/mp/ 目录下的副本与中转页加载，App 母版页面不挂载本脚本；
     副本化后按路径恒为访客态，不再依赖 mp=1 参数，也不再用 sessionStorage 跨态兜底。 */
  var active = inMpDir;
  if (!active) return;

  var src = q.get('src') || q.get('ch') || '';

  /* 轻注册 Mock 态：localStorage engchain-mp-user（phone/loginAt/bind）。
     仅前端演示，不接后端、不与 App 账号打通；bind 缺省 pending，URL ?bind= 可覆盖用于验收演示。 */
  var BIND_STATES = ['bound', 'pending', 'manual'];
  var BIND_META = {
    bound:   { label: '已绑定 App 账号', cls: 'mp-bound',  desc: '已与 App 账号关联，身份与权益沿用 App 侧。' },
    pending: { label: '待匹配绑定',     cls: 'mp-pending', desc: '资料已登记，待与 App 账号匹配；可补填手机号或添加顾问后回填绑定。' },
    manual:  { label: '人工核实中',     cls: 'mp-manual',  desc: '账号信息待人工核实，期间保留双来源记录，不会自动合并。' }
  };
  /* 认证 / 入驻状态枚举（前端 Mock，不接后端；草稿/审核中/通过/驳回） */
  var ONBOARD_STATES = ['none', 'draft', 'reviewing', 'approved', 'rejected'];
  var ONBOARD_META = {
    draft:     { label: '资料草稿', cls: 'mp-draft' },
    reviewing: { label: '审核中',   cls: 'mp-reviewing' },
    approved:  { label: '已通过',  cls: 'mp-approved' },
    rejected:  { label: '已驳回',   cls: 'mp-rejected' }
  };
  var ONBOARD_LINES = ['enterprise', 'entry', 'qual', 'partner'];
  function onboardState(v, fallback) {
    return ONBOARD_STATES.indexOf(v) > -1 ? v : (fallback || 'none');
  }
  function maskPhone(phone) {
    if (!phone) return '';
    return String(phone).replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2');
  }
  function authLineState(ok, status) {
    if (ok) return 'approved';
    var s = String(status || '');
    if (/reject|deny|decline/i.test(s)) return 'rejected';
    if (/pending|review|submitted|reviewing|draft/i.test(s)) return 'reviewing';
    return 'none';
  }
  function readAuthBridge() {
    try { if (window.AuthStore && AuthStore.read) return AuthStore.read(); } catch (e) {}
    return null;
  }
  function readEntryBridge() {
    try { if (window.EntryStore && EntryStore.read) return EntryStore.read(); } catch (e) {}
    return null;
  }
  function readAccount() {
    var acc = null;
    try { acc = JSON.parse(localStorage.getItem('engchain-mp-user') || 'null'); } catch (e) { acc = null; }
    /* 母版当前登录用户兜底：走母版注册/登录后身份写在 DataBus/AuthStore，mp-user 未回写时以母版账号补齐，保证两端身份归一 */
    var me = null;
    try { if (window.DataBus && DataBus.current && !(DataBus.isGuest && DataBus.isGuest())) me = DataBus.current(); } catch (e) { me = null; }
    var phone = (acc && acc.phone) || (me && (me.mobile || me.phone || me.account)) || '';
    if (!phone && !me) return null;
    var bind = BIND_STATES.indexOf(acc && acc.bind) > -1 ? acc.bind : 'pending';
    var qBind = q.get('bind');
    if (BIND_STATES.indexOf(qBind) > -1) bind = qBind;
    var out = {
      phone: phone, loginAt: acc && acc.loginAt, bind: bind,
      realname: (acc && acc.realname === 'done') ? 'done' : 'none',
      enterprise: onboardState(acc && acc.enterprise),
      entry: onboardState(acc && acc.entry),
      qual: onboardState(acc && acc.qual),
      partner: onboardState(acc && acc.partner)
    };
    /* 桥接 App 母版身份（AuthStore）：母版办理进度归一到小程序状态枚举，读取侧与母版同步 */
    var auth = readAuthBridge();
    if (auth) {
      if (!out.realname || out.realname === 'none') out.realname = (auth.realname && auth.realname.ok) ? 'done' : 'none';
      if (auth.enterprise) out.enterprise = authLineState(auth.enterprise.ok, auth.enterprise.status);
      if (auth.personalEntry) out.qual = authLineState(auth.personalEntry.ok, auth.personalEntry.status);
      if (auth.partner) out.partner = authLineState(auth.partner.ok, auth.partner.status);
    }
    /* 桥接企业专业入驻（EntryStore）：状态口径与母版 deriveIdentityStates 对齐（active+status=active 通过 / pending·first_ok 审核中 / rejected 驳回） */
    var entry = readEntryBridge();
    if (entry) {
      var etypes = (entry.types && entry.types.length) ? entry.types : (entry.type ? [entry.type] : []);
      var es = 'none';
      if (etypes.length && entry.active && entry.status === 'active') es = 'approved';
      else if (entry.status === 'pending' || entry.status === 'first_ok') es = 'reviewing';
      else if (!entry.active && entry.status === 'rejected') es = 'rejected';
      if (es !== 'none') out.entry = es;
    }
    /* URL 演示态覆盖：?realname=done & ?ent=reviewing & ?entry=... & ?qual=... & ?partner=... */
    var qReal = q.get('realname');
    if (qReal) out.realname = qReal === 'done' ? 'done' : 'none';
    var qMap = { ent: 'enterprise', entry: 'entry', qual: 'qual', partner: 'partner' };
    for (var k in qMap) { var qv = q.get(k); if (qv) out[qMap[k]] = onboardState(qv); }
    return out;
  }
  var account = readAccount();
  var isRegistered = !!account;
  var SRC_LABEL = {
    channel: '渠道码', session: '会话', poster: '海报',
    mp: '中转落地页', offline: '线下'
  };
  /* 根路径：尊重页面显式设置的 __ROOT__（首页为合法空串 ''，不可回落）；
     未设置时按 location.pathname 深度推算，与 common.js autoBootstrap 口径一致。
     避免空串被 `||` 误判为缺省而回落 '../../'，导致子路径部署下 css / 站内链接跳出仓库根。 */
  function resolveMpRoot() {
    if (typeof window.__ROOT__ === 'string' && window.__ROOT__) return window.__ROOT__;
    var p = location.pathname;
    if (p.indexOf('/pages/') === -1) return '';
    var rest = p.split('/pages/')[1] || '';
    var seg = rest.split('/').filter(Boolean).length;
    return '../'.repeat(Math.max(seg, 1));
  }
  var root = resolveMpRoot();
  var srcLabel = SRC_LABEL[src] || '';

  function qsString(extra) {
    var pairs = [];
    if (src) pairs.push('src=' + encodeURIComponent(src));
    if (extra) pairs.push(extra);
    return pairs.join('&');
  }

  /* 副本化后登录/注册入口导向小程序自建登录副本（pages/mp/auth/login.html），不走 App 账号密码体系。 */
  var mpRegHref = root + 'pages/mp/auth/login.html' + (src ? '?src=' + encodeURIComponent(src) : '');

  /* 访客态：App 登录/注册入口统一导向小程序注册页（轻注册，不走 App 账号密码体系） */
  var AUTH_PAGE_RE = /pages\/auth\/login\.html/;
  function rewriteAuthLinks(scope) {
    var links = (scope || document).querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.dataset.mpAuthDone === '1') continue;
      var href = a.getAttribute('href') || '';
      if (AUTH_PAGE_RE.test(href)) a.setAttribute('href', mpRegHref);
      a.dataset.mpAuthDone = '1';
    }
  }

  function isInternal(href) {
    if (!href) return false;
    return !/^(https?:|mailto:|tel:|sms:|#|javascript:|data:)/i.test(href);
  }

  /* 给站内相对链接保留归因 src，保留路径、锚点与既有查询；副本间跳转不再追加 mp=1。 */
  function withMp(href) {
    if (!isInternal(href)) return href;
    var hash = '';
    var rest = href;
    var hi = rest.indexOf('#');
    if (hi > -1) { hash = rest.slice(hi); rest = rest.slice(0, hi); }
    var qi = rest.indexOf('?');
    var path = qi > -1 ? rest.slice(0, qi) : rest;
    var params = qi > -1 ? new URLSearchParams(rest.slice(qi + 1)) : new URLSearchParams();
    if (src) params.set('src', src);
    var qs = params.toString();
    return path + (qs ? '?' + qs : '') + hash;
  }

  function bindTagHTML() {
    if (!isRegistered) return '';
    var meta = BIND_META[account.bind];
    return '<span class="mp-bind-tag ' + meta.cls + '"><span class="mbt-dot"></span>' + meta.label + '</span>';
  }
  /* 认证 / 入驻线名称（账号页与发起页共用） */
  var ONBOARD_LINE_META = {
    enterprise: '企业工商认证',
    entry: '企业专业入驻',
    qual: '个人专业入驻',
    partner: '独立合伙人'
  };
  function onboardTagHTML(line) {
    if (!isRegistered) return '';
    if (line === 'realname') {
      return account.realname === 'done'
        ? '<span class="mp-bind-tag mp-approved"><span class="mbt-dot"></span>已实名</span>' : '';
    }
    var st = account[line];
    if (!st || st === 'none') return '';
    var meta = ONBOARD_META[st];
    if (!meta) return '';
    return '<span class="mp-bind-tag ' + meta.cls + '"><span class="mbt-dot"></span>' + meta.label + '</span>';
  }
  /* 写入 Mock 认证/入驻状态（前端演示，不接后端）；partial 为待合并字段 */
  function saveOnboard(partial) {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem('engchain-mp-user') || 'null'); } catch (e) { raw = null; }
    if (!raw) return;
    for (var k in partial) {
      if (k === 'realname') raw.realname = partial[k] === 'done' ? 'done' : 'none';
      else raw[k] = onboardState(partial[k]);
    }
    localStorage.setItem('engchain-mp-user', JSON.stringify(raw));
    account = readAccount();
  }

  window.MpVisitor = {
    active: true,
    src: src,
    srcLabel: srcLabel,
    withMp: withMp,
    account: account,
    isRegistered: isRegistered,
    maskPhone: maskPhone,
    BIND_META: BIND_META,
    bindTagHTML: bindTagHTML,
    ONBOARD_META: ONBOARD_META,
    ONBOARD_STATES: ONBOARD_STATES,
    ONBOARD_LINES: ONBOARD_LINES,
    ONBOARD_LINE_META: ONBOARD_LINE_META,
    onboardTagHTML: onboardTagHTML,
    saveOnboard: saveOnboard
  };

  var barInjected = false;
  var stripInjected = false;
  var capsuleReady = false;

  /* 配套注入适配层样式表：副本若未手动 link，由本层自动补注；已手动 link 的页面不重复注入。 */
  function ensureVisitorCss() {
    if (document.querySelector('link[href*="mp-visitor.css"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = root + 'css/mp-visitor.css?v=20261211a';
    document.head.appendChild(link);
  }

  /* 高保真胶囊内部结构：左侧更多三点 · 竖分隔 · 右侧关闭圆圈 ×（仅视觉占位） */
  function capsuleHTML() {
    return '<span class="mc-more"><i></i><i></i><i></i></span>' +
      '<span class="mc-divider"></span>' +
      '<span class="mc-close"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="7.2"/><path d="M6.3 6.3l5.4 5.4M11.7 6.3l-5.4 5.4"/></svg></span>';
  }

  function fillCapsule(el) {
    if (el.dataset.mcReady === '1') return;
    el.classList.add('mp-capsule');
    el.innerHTML = capsuleHTML();
    el.dataset.mcReady = '1';
  }

  /* 胶囊水平贴屏右 7px（参照满宽 .phone），垂直对齐目标导航中线；
     导航祖先可能带页边距内缩，挂导航槽会被连带内缩，故统一挂到 .phone 下由 JS 测位。 */
  function positionCapsule(cap, nav) {
    var phone = document.querySelector('.phone') || document.body;
    var pRect = phone.getBoundingClientRect();
    var nRect = nav ? nav.getBoundingClientRect() : null;
    var centerY = nRect ? nRect.top + nRect.height / 2 : (pRect.top + 22);
    cap.style.top = Math.round(centerY - pRect.top) + 'px';
  }

  function attachCapsule(cap, nav) {
    var phone = document.querySelector('.phone') || document.body;
    phone.appendChild(cap);
    positionCapsule(cap, nav);
    requestAnimationFrame(function () { positionCapsule(cap, nav); });
    setTimeout(function () { positionCapsule(cap, nav); }, 120);
    window.addEventListener('resize', function () { positionCapsule(cap, nav); });
  }

  /* 访客态右上角胶囊：优先填充页面既有占位；无占位则创建后挂到 .phone 下测位 */
  function injectCapsule() {
    if (capsuleReady) return;
    var nav = document.querySelector('.navbar, .topbar, .mp-topbar, .app-top');
    var existing = document.querySelector('.mp-capsule');
    if (existing) { fillCapsule(existing); attachCapsule(existing, nav); capsuleReady = true; return; }
    var cap = document.createElement('div');
    cap.className = 'mp-capsule';
    cap.setAttribute('role', 'button');
    cap.setAttribute('aria-label', '胶囊');
    cap.innerHTML = capsuleHTML();
    cap.dataset.mcReady = '1';
    attachCapsule(cap, nav);
    capsuleReady = true;
  }

  /* 价格脱敏：面议(is-nego)保留，其余报价/预算/薪资/投资额替换为引导语。
     覆盖共享卡 .hc-price（含 hc-val/pre/unit 子节点）与企业/个人页内联卡 .sc-price（纯文本）。 */
  function sanitizePrices(scope) {
    var prices = (scope || document).querySelectorAll('.hc-price, .sc-price, .hh-price');
    for (var i = 0; i < prices.length; i++) {
      var p = prices[i];
      if (p.dataset.mpSanitized === '1') continue;
      if (p.classList.contains('is-nego')) { p.dataset.mpSanitized = '1'; continue; }
      /* 首页重点项目横幅 .hh-price：纯文本 + .unit 后缀，无 hc-val 子节点 */
      if (p.classList.contains('hh-price') && !p.querySelector('.hc-val')) {
        if (/面议|协商|另议/.test(p.textContent)) { p.dataset.mpSanitized = '1'; continue; }
        p.textContent = '咨询顾问';
        p.dataset.mpSanitized = '1';
        continue;
      }
      /* 内联纯文本价格（.sc-price）：整段替换为引导语 */
      if (p.classList.contains('sc-price') && !p.querySelector('.hc-val')) {
        if (/面议|协商|另议/.test(p.textContent)) { p.dataset.mpSanitized = '1'; continue; }
        p.textContent = '咨询顾问';
        p.dataset.mpSanitized = '1';
        continue;
      }
      var val = p.querySelector('.hc-val');
      if (!val) continue;
      if (/面议|协商|另议/.test(val.textContent)) { p.dataset.mpSanitized = '1'; continue; }
      val.textContent = '咨询顾问';
      var pre = p.querySelector('.hc-pre');
      if (pre) pre.textContent = '';
      var unit = p.querySelector('.hc-unit');
      if (unit) unit.textContent = '';
      p.dataset.mpSanitized = '1';
    }
  }

  /* 详情页受控金额兜底脱敏：结构化速览标签 / 信息要点 / 参数行中，
     已走既有 pwp 掩码机制的节点跳过；含金额特征且未受保护的文本弱化为引导语。 */
  var MONEY_RE = /¥|￥|万元|预算|报价|单价|采购额|投资额|转让费|租金|意向金额|服务费|代理费/;
  function sanitizeDetailMoney(scope) {
    var nodes = (scope || document).querySelectorAll('.tag-gold, .ap-v, .spt-v, .jc-price, .pw-inline-price');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.dataset.mpMoneyDone === '1') continue;
      if (el.querySelector('.pwp-real, .pwp-mask, .pw-inline')) { el.dataset.mpMoneyDone = '1'; continue; }
      if (/面议|协商|另议/.test(el.textContent)) { el.dataset.mpMoneyDone = '1'; continue; }
      if (MONEY_RE.test(el.textContent)) {
        el.textContent = '咨询顾问';
        el.dataset.mpMoneyDone = '1';
      }
    }
  }

  /* 信息流内嵌轮播 `.ac-sub`：纯文本摘要内嵌报价 / 预算（如 ¥0.32/吨/天、预算 ¥135万），
     未走卡片价格结构，不在其他脱敏选择器内；访客态剥离金额数值与计价语境，弱化为引导语。 */
  var PRICE_TOKEN_RE = /[¥￥]\s?[0-9,]+(?:\.[0-9]+)?(?:\s*(?:万|元|吨|月|年|%|天))?(?:\/(?:吨\/天|吨\/月|吨|天|月))?/;
  function sanitizeInfeedSub(scope) {
    var subs = (scope || document).querySelectorAll('.ac-sub');
    for (var i = 0; i < subs.length; i++) {
      var el = subs[i];
      if (el.dataset.mpInfeedDone === '1') continue;
      if (MONEY_RE.test(el.textContent)) {
        var txt = el.textContent
          .replace(PRICE_TOKEN_RE, '咨询顾问')
          .replace(/\/(吨\/天|吨\/月|吨|天|月)/g, '')
          .replace(/预算\s*咨询顾问/, '预算 · 咨询顾问')
          .replace(/\s*·\s*/g, ' · ')
          .replace(/^ · | · $/g, '');
        el.textContent = txt || '报价 · 预算详情咨询顾问';
      }
      el.dataset.mpInfeedDone = '1';
    }
  }

  function tagInternalLinks(scope) {    var links = (scope || document).querySelectorAll('a[href]');    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.dataset.mpTagged === '1') continue;
      var raw = a.getAttribute('href');
      if (isInternal(raw)) a.setAttribute('href', withMp(raw));
      a.dataset.mpTagged = '1';
    }
  }

  /* onclick 内联跳转归因：母版按钮多用 location.href='xxx.html' / location.replace('xxx.html')，
     不走 <a href>，tagInternalLinks 覆盖不到；这里解析 onclick 字符串中的相对跳转并保留 src。 */
  var ONCLICK_LOC_RE = /location\.(href\s*=|replace\(\s*)['"]([^'"]+)['"]/g;
  function rewriteOnclickLinks(scope) {
    var els = (scope || document).querySelectorAll('[onclick]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.dataset.mpOcDone === '1') continue;
      var oc = el.getAttribute('onclick') || '';
      var out = oc.replace(ONCLICK_LOC_RE, function (m, op, url) {
        if (!isInternal(url)) return m;
        return 'location.' + op + "'" + withMp(url) + "'";
      });
      if (out !== oc) el.setAttribute('onclick', out);
      el.dataset.mpOcDone = '1';
    }
  }

  /* 受控动作占位：认证 / 入驻 / 解锁 / 开通 / 投递 / 联系方式等重操作，访客态仅保留占位，
     标注「App 内办理」并拦截点击，不触发真实解锁 / 扣费 / 提交；顾问对接类轻动作除外。
     办理母版（登录/注册、实名、四线认证/入驻）在小程序内闭环提交，不做受控拦截，保留母版自带提交/结算/状态回显。 */
  var ONBOARD_MASTER_RE = /pages\/(auth\/login|profile\/auth-personal|profile\/auth-enterprise|profile\/entry|profile\/entry-form|profile\/auth-qualification|profile\/auth-partner|profile\/auth-prep|profile\/auth|profile\/auth-result|profile\/entry-result|profile\/entry-review|profile\/entry-personal-result|profile\/gate|mp\/draft-confirm)\.html/;
  var APP_ONLY_RE = /解锁|认证|入驻|开通|会员|投递|委托|发布|查看联系方式|查看电话|查看微信|联系TA|免费解锁|立即解锁/;
  var ALLOW_RE = /联系平台顾问|添加企微顾问|联系顾问|返回|收藏|分享|复制链接|查看全部|查看更多/;
  function annotateAppOnly(scope) {
    if (ONBOARD_MASTER_RE.test(location.pathname)) return;
    var sel = '[data-pw-unlock], .pw-inline, .dab-cta, .at-cta, .cc-phone-btn, .btn-primary, a.btn, button.btn';
    var els = (scope || document).querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.dataset.mpAppOnly === '1') continue;
      if (el.hasAttribute('data-mp-hide')) continue;
      if (el.classList.contains('pw-blur')) continue;
      var t = el.textContent.trim();
      if (!t || ALLOW_RE.test(t) || !APP_ONLY_RE.test(t)) continue;
      el.dataset.mpAppOnly = '1';
      var tag = document.createElement('span');
      tag.className = 'mp-app-only';
      tag.textContent = 'App 内办理';
      el.appendChild(tag);
      el.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (window.UI && UI.toast) UI.toast('该事项需在 App 内办理', 'warn');
      }, true);
    }
  }

  /* 缴费回流 App：办理母版内付费提交 / 支付面板在小程序访客态不完成支付，
     拦截缴费类按钮并引导回 App 受控页；免费 / ¥0 审核制的表单提交放行。
     双保险：① 包装元素 onclick 属性函数（母版 btn-next 直接绑定）；② capture 阶段拦截委托监听（document 冒泡）。
     注意：每按钮用独立闭包（IIFE）绑定当前元素，避免循环共享末位 el 导致文案误判。 */
  var PAY_ACTION_RE = /支付|立即支付|缴费|付费|余额支付|微信支付|支付宝|转账|上传凭证|年审|续费|年度复核|¥\s?[0-9]/;
  /* 固定强制拦截的缴费入口（年审续费等文案不含“支付 / ¥”，按 id 兜底拦截） */
  var FORCE_PAY_ID_RE = /renew-btn/;
  function guardPayActions(scope) {
    if (!ONBOARD_MASTER_RE.test(location.pathname)) return;
    var sel = 'button.btn-primary, a.btn, button.btn, #pay-btn, #btn-next, .ef-btn-next, #cfm-pay, #ef-cfm, #renew-btn';
    var els = (scope || document).querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) {
      (function (node) {
        if (node.dataset.mpPayGuard === '1') return;
        node.dataset.mpPayGuard = '1';
        var isPay = function () {
          if (FORCE_PAY_ID_RE.test(node.id)) return true;
          return PAY_ACTION_RE.test((node.textContent || '').trim());
        };
        var block = function (e) {
          if (window.UI && UI.toast) UI.toast('认证 / 入驻缴费需在 App 受控页完成，本落地页内不办理支付', 'warn');
        };
        /* 包装直接绑在元素上的 onclick 函数（母版 .onclick= 赋值），付费时不调用原函数 */
        var origOnclick = (typeof node.onclick === 'function') ? node.onclick : null;
        if (origOnclick) {
          node.onclick = function (ev) {
            ev = ev || window.event;
            if (!isPay()) return origOnclick.call(node, ev);
            if (ev) { ev.preventDefault(); ev.stopPropagation(); }
            block(ev);
          };
        }
        /* capture 阶段拦截 document 委托监听与其余冒泡绑定 */
        node.addEventListener('click', function (e) {
          if (!isPay()) return;
          e.preventDefault();
          e.stopPropagation();
          block(e);
        }, true);
      })(els[i]);
    }
  }

  /* 金刚区首行：访客态由原独立频道页改为直达发现结果流（type/cat 深链），
     对齐发现页 SUBTABS 已支持品类，避免死链；withMp 保留归因 src。 */
  var KINGKONG_MAP = [
    { from: /pages\/franchise\/index\.html/, to: 'pages/mp/supply/list.html?type=resource&cat=franchise' },
    { from: /pages\/trade\/index\.html/, to: 'pages/mp/supply/list.html?type=resource&cat=trade' },
    { from: /pages\/personnel\/index\.html/, to: 'pages/mp/supply/list.html?type=resource&cat=personnel' },
    { from: /pages\/demand-pool\/index\.html/, to: 'pages/mp/supply/list.html?type=resource&cat=all' }
  ];
  function rewriteKingkong(scope) {
    var items = (scope || document).querySelectorAll('.kk-row-a .kk-item[href]');
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      if (el.dataset.mpKkDone === '1') continue;
      var href = el.getAttribute('href') || '';
      for (var k = 0; k < KINGKONG_MAP.length; k++) {
        if (KINGKONG_MAP[k].from.test(href)) {
          el.setAttribute('href', withMp(KINGKONG_MAP[k].to));
          break;
        }
      }
      el.dataset.mpKkDone = '1';
    }
  }

  /* 消息页访客态：仅保留系统类通知；摘除邀请/业务动作按钮与卡片链接；
     条目点击仍走既有详情 sheet（只读查看）。分类子栏隐藏。 */
  function slimMessages(scope) {
    if (!document.body || document.body.dataset.tab !== 'message') return;
    var root = scope || document;
    var sub = root.querySelectorAll('.notice-subbar');
    for (var s = 0; s < sub.length; s++) sub[s].style.display = 'none';
    var items = root.querySelectorAll('.n-item');
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      if (it.dataset.mpMsgDone === '1') continue;
      var cat = it.querySelector('.n-cat');
      var catTxt = cat ? cat.textContent.trim() : '';
      if (catTxt !== '系统') { it.style.display = 'none'; it.dataset.mpMsgDone = '1'; continue; }
      var acts = it.querySelectorAll('.inv-act-row, .n-acts');
      for (var a = 0; a < acts.length; a++) {
        if (acts[a].parentNode) acts[a].parentNode.removeChild(acts[a]);
      }
      it.dataset.mpMsgDone = '1';
    }
  }

  /* 详情访客态：锁定首屏，底部起至 30% 屏高做 50%→0% 渐变遮罩；
     底部固定 收藏 / 分享 / 去 App 解锁 三按钮；既有字段级脱敏保留。 */
  var paywallReady = false;
  function lockDetail() {
    if (paywallReady) return;
    var phone = document.querySelector('.phone');
    if (!phone) return;
    if (!document.querySelector('#lock, .detail-actionbar, #hero')) return;
    var oldBar = phone.querySelector('.detail-actionbar');
    if (oldBar) oldBar.style.display = 'none';
    var lead = phone.querySelector('.advisor-lead-card');
    if (lead) lead.style.display = 'none';

    var mask = document.createElement('div');
    mask.className = 'mp-paywall-mask';
    var bar = document.createElement('div');
    bar.className = 'mp-paywall-bar';
    bar.innerHTML =
      '<button type="button" class="mp-pw-light" data-pw="fav">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17.3l-6.2 3.7 1.7-7.1L2 9.2l7.2-.6L12 2l2.8 6.6 7.2.6-5.5 4.7 1.7 7.1z"/></svg>' +
        '<span>收藏</span></button>' +
      '<button type="button" class="mp-pw-light" data-pw="share">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>' +
        '<span>分享</span></button>' +
      '<button type="button" class="mp-pw-go" data-pw="unlock">去 App 解锁</button>';
    phone.appendChild(mask);
    phone.appendChild(bar);

    var scroller = phone.querySelector('.scroll');
    if (scroller) scroller.style.overflow = 'hidden';

    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pw]');
      if (!btn) return;
      var act = btn.dataset.pw;
      if (act === 'fav') { if (window.UI && UI.toast) UI.toast('收藏需登录后同步到 App', 'warn'); }
      else if (act === 'share') { if (window.UI && UI.toast) UI.toast('链接已复制，可分享给好友', 'ok'); }
      else {
        if (typeof window.openKefu === 'function') window.openKefu();
        else if (window.UI && UI.toast) UI.toast('请在 App 内联系顾问', 'warn');
      }
    });
    paywallReady = true;
  }

  /* 我的页访客态：剥离钱包/积分/认证/代理/经营通知/服务网格/历史/身份切换/页脚，
     仅保留头部身份态与极简通用入口清单。 */
  function slimProfile() {
    if (!document.body || document.body.dataset.tab !== 'me') return;
    /* 认证成长卡(#wb-ident-card)为母版现成的实名+四线进度总览，保留由母版脚本按登录态自然显隐；
       代理工作台/业务通知/服务网格/钱包/历史/身份切换/页脚属 App 侧，访客态剥离。 */
    var hideIds = ['#org-identity-bar', '#wb-agent-card', '#wb-task-card', '#pf-quick-card', '.me-footer', '.wb-ident-cluster', '.promo-card'];
    hideIds.forEach(function (sel) { var el = document.querySelector(sel); if (el) el.style.display = 'none'; });
    var cards = document.querySelectorAll('.wb-card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].querySelector('#pf-wallet-balance')) cards[i].style.display = 'none';
    }
    var hist = document.getElementById('pf-history');
    if (hist && hist.closest('.wb-card')) hist.closest('.wb-card').style.display = 'none';
    var demo = document.getElementById('pf-demo-entry');
    if (demo) demo.style.display = 'none';

    if (!document.querySelector('.mp-mini-menu')) {
      var menu = document.createElement('div');
      menu.className = 'mp-mini-menu';
      menu.innerHTML =
        '<a class="mp-mm-item" href="javascript:void(0)" data-mm="fav">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17.3l-6.2 3.7 1.7-7.1L2 9.2l7.2-.6L12 2l2.8 6.6 7.2.6-5.5 4.7 1.7 7.1z"/></svg>' +
          '<span>我的收藏</span><i class="mp-mm-chevron">›</i></a>' +
        '<a class="mp-mm-item" href="javascript:void(0)" data-mm="history">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>' +
          '<span>浏览历史</span><i class="mp-mm-chevron">›</i></a>' +
        '<a class="mp-mm-item" href="javascript:void(0)" data-mm="advisor">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27 1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>' +
          '<span>联系顾问</span><i class="mp-mm-chevron">›</i></a>' +
        '<a class="mp-mm-item" href="' + root + 'pages/mp/profile/about.html?' + qsString() + '" data-mm="about">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>' +
          '<span>关于我们</span><i class="mp-mm-chevron">›</i></a>' +
        '<a class="mp-mm-item" href="javascript:void(0)" data-mm="settings">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 1-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-1.65-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 1 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82 1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09"/></svg>' +
          '<span>设置</span><i class="mp-mm-chevron">›</i></a>';
      var content = document.querySelector('.profile-content') || phone;
      if (content) content.appendChild(menu);
      menu.addEventListener('click', function (e) {
        var item = e.target.closest('.mp-mm-item');
        if (!item) return;
        var mm = item.dataset.mm;
        if (mm === 'fav' || mm === 'history') {
          e.preventDefault();
          if (typeof requireLoginSheet === 'function') requireLoginSheet('登录后查看' + (mm === 'fav' ? '收藏' : '浏览历史'));
          else if (window.UI && UI.toast) UI.toast('请先登录', 'warn');
        } else if (mm === 'settings') {
          e.preventDefault();
          if (window.UI && UI.toast) UI.toast('设置项请在 App 内查看', 'warn');
        } else if (mm === 'advisor') {
          e.preventDefault();
          if (typeof window.openKefu === 'function') window.openKefu();
          else if (window.UI && UI.toast) UI.toast('请在 App 内联系顾问', 'warn');
        }
      });
    }
  }

  /* 办理页访客态裁剪：按拍板口径，注册积分礼与邀请码/分销绑定在小程序侧保留，
     故不隐藏积分徽章(.point-badge)与邀请码行(#field-invite)；缴费 / 续费 / 复核等动作由 guardPayActions 拦截回流 App，不在小程序内完成支付。 */
  function slimOnboarding() {
    /* 预留：后续如需在办理页裁剪受控元素，在此补充选择器。 */
  }

  /* 金刚区/频道入口分流：仅已接入访客态脱敏的频道放行站内；
     未适配受控频道点击拦截并引导 App，避免进入未脱敏页面。客服入口直接唤起企微客服弹窗，不在此拦截。 */
  var VISITOR_OK_CH = /pages\/(supply\/list|company\/index|personal\/index|industry\/index|profile\/about)/;
  function guardChannels(scope) {
    var els = (scope || document).querySelectorAll('.kk-item[href], .kk-item[data-action]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.dataset.mpChanDone === '1') continue;
      var href = el.getAttribute('href') || '';
      var act = el.getAttribute('data-action') || '';
      if (act === 'kefu') { el.dataset.mpChanDone = '1'; continue; }
      if (VISITOR_OK_CH.test(href)) { el.dataset.mpChanDone = '1'; continue; }
      el.dataset.mpChanDone = '1';
      el.dataset.mpChanBlock = '1';
      el.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (window.UI && UI.toast) UI.toast('该频道请在 App 内查看', 'warn');
      }, true);
    }
  }

  /* 未开放路由统一兜底：资金/退款/会员/支付密码/投诉/帮助与通用设置/平台后台/代理与省代工作台，
     以及未复制的发布编辑器/草稿、分销资金团队海报、转让经纪、委托详情与编辑、账号注销等重操作页，
     在小程序内一律不导航、不跳母版、不产生 404，统一引导回 App。
     仅 mp 目录加载本脚本，母版零影响；已复制的只读/轻页（publish/guide、unlocked、distribution/rules、
     resume-edit、help/feedback 等）不在黑名单，正常放行。 */
  var BLOCK_ROUTE_RES = [
    /* 目录/路径段 */
    /wallet\//, /refund\//, /province-agent\//, /partner\/workbench/,
    /general-setting/, /platform\/dashboard/, /message\/complaint/,
    /uni-workbench/, /\/admin\//, /distribution\/(earnings|withdraw|team|poster)/,
    /* 文件名（兼容同目录裸相对链接与 ?query） */
    /invoice\.html/, /credits\.html/, /payment-method/, /membership\.html/,
    /recharge\.html/, /withdraw\.html/, /my-applies\.html/, /my-jobs\.html/,
    /guide\/index\.html/, /help\/index\.html/, /pay-password\.html/, /close-account\.html/,
    /(^|\/)(editor|brief-editor|drafts)\.html/,
    /(^|\/)(earnings|broker|poster|team)\.html/,
    /delegate-(detail|new|edit)\.html/
  ];
  function isBlockedMpUrl(u) {
    if (!u) return false;
    var s = String(u).split(/[?#]/)[0];
    for (var i = 0; i < BLOCK_ROUTE_RES.length; i++) {
      if (BLOCK_ROUTE_RES[i].test(s)) return true;
    }
    return false;
  }
  function blockedToast() {
    if (window.UI && UI.toast) UI.toast('该功能需在 App 内办理', 'warn');
  }
  var blockGuardBound = false;
  function guardBlockedRoutes() {
    if (blockGuardBound) return;
    blockGuardBound = true;
    /* 捕获阶段最早拦截：覆盖静态/动态渲染的 <a href> 与内联 onclick 中的页面跳转 */
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var t = e.target;
      if (!t || !t.closest) return;
      var a = t.closest('a[href]');
      if (a && isBlockedMpUrl(a.getAttribute('href') || '')) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        blockedToast();
        return;
      }
      var ocEl = t.closest('[onclick]');
      if (ocEl) {
        var oc = ocEl.getAttribute('onclick') || '';
        if (oc.indexOf('.html') > -1) {
          var urlRe = /['"]([^'"]*\.html[^'"]*)['"]/g;
          var um;
          while ((um = urlRe.exec(oc))) {
            if (isBlockedMpUrl(um[1])) {
              e.preventDefault();
              e.stopPropagation();
              if (e.stopImmediatePropagation) e.stopImmediatePropagation();
              blockedToast();
              return;
            }
          }
        }
      }
    }, true);

    /* 编程式导航统一闸门：location.href 赋值无法直接改写，改用 Navigation API，
       在浏览器实际跳转前取消命中黑名单的同源文档导航，覆盖 assign/replace、
       定时器与异步回调中的跳转；不支持的浏览器静默降级到上方点击拦截。 */
    if (window.navigation && typeof window.navigation.addEventListener === 'function') {
      window.navigation.addEventListener('navigate', function (e) {
        if (e.hashChange || !e.canIntercept || !e.destination || !e.destination.url) return;
        var u;
        try { u = new URL(e.destination.url, location.href); } catch (_) { return; }
        if (u.origin !== location.origin) return;
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
        if (isBlockedMpUrl(u.pathname)) {
          e.preventDefault();
          blockedToast();
        }
      });
    }

    /* window.open 打开的新标签不经过当前文档 navigate 事件，单独兜底 */
    if (typeof window.open === 'function') {
      var rawOpen = window.open.bind(window);
      window.open = function (url) {
        if (url) {
          var path = String(url);
          try {
            var ou = new URL(path, location.href);
            if (ou.origin === location.origin) path = ou.pathname;
            else path = '';
          } catch (_) { path = ''; }
          if (path && isBlockedMpUrl(path)) {
            blockedToast();
            return null;
          }
        }
        return rawOpen.apply(null, arguments);
      };
    }

    window.__mpIsBlockedUrl = isBlockedMpUrl;
  }

  /* 访客态仅保留明亮模式：强制移除暗色，拦截一切暗色回写；不写 localStorage，不改全局主题偏好。
     覆盖三种回写来源：common.js 初始化读存储、UI.theme.set 运行时切换、宿主 postMessage 下发暗色。 */
  function forceLight() {
    var root = document.documentElement;
    function stripDark() {
      if (root.getAttribute('data-theme') === 'dark') root.removeAttribute('data-theme');
    }
    function hookThemeSetter() {
      try {
        if (window.UI && UI.theme && typeof UI.theme.set === 'function' && !UI.theme.__mpForced) {
          var origSet = UI.theme.set.bind(UI.theme);
          UI.theme.set = function (t) { if (t === 'dark') { stripDark(); return; } origSet('light'); };
          UI.theme.__mpForced = true;
        }
      } catch (e) {}
    }
    stripDark();
    hookThemeSetter();
    /* 宿主经 postMessage 下发暗色时忽略并复位 */
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (d && d.type === 'engchain:theme' && d.theme === 'dark') stripDark();
    }, true);
    /* 兜底：属性被外部改回 dark 时再次移除 */
    if (window.MutationObserver) {
      var moT = new MutationObserver(stripDark);
      moT.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }
    /* common.js 可能晚于本脚本初始化：DOMContentLoaded 后补挂 setter 拦截 */
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', hookThemeSetter);
    }
  }

  function injectSrcStrip() {
    if (stripInjected || !srcLabel) return;
    var phone = document.querySelector('.phone') || document.body;
    var navbar = phone.querySelector('.navbar, .mp-topbar');
    var strip = document.createElement('div');
    strip.className = 'mp-src-strip';
    strip.innerHTML = '<span class="ms-dot"></span><span>来自</span><span class="ms-label">' +
      (window.UI ? UI.esc(srcLabel) : srcLabel) + '</span><span>· 中转落地页访客浏览</span>';
    if (navbar && navbar.parentNode === phone) {
      phone.insertBefore(strip, navbar.nextSibling);
    } else {
      phone.insertBefore(strip, phone.firstChild);
    }
    stripInjected = true;
  }

  function injectCtaBar() {
    if (barInjected) return;
    var phone = document.querySelector('.phone');
    if (!phone) return;
    /* 会话页自带底部输入栏：不注入固定回流栏，避免与输入区叠加遮挡 */
    if (phone.querySelector('.chat-inputbar')) { barInjected = true; return; }
    /* 主 Tab 页（body[data-tab]，带底部 4+1 主导航）：固定回流栏让位底栏，避免双底栏叠加遮挡 */
    if (document.body && document.body.dataset.tab) { barInjected = true; return; }
    /* 中转页已自绘回流栏：不重复注入 */
    if (phone.querySelector(':scope > .mp-cta-bar')) { barInjected = true; return; }
    /* 详情页流内已带私域承接卡（联系顾问 / 添加企微顾问）：不重复注入固定回流栏，避免双 CTA 叠加遮挡 */
    if (phone.querySelector('.advisor-lead-card')) { barInjected = true; return; }
    /* 迁移原固定底部栏的收藏 / 分享轻动作图标，保留原有事件绑定；原栏整体隐藏，避免双栏重叠 */
    var oldBar = phone.querySelector(':scope > .fixed-cta');
    var lightIcons = oldBar ? Array.prototype.slice.call(oldBar.querySelectorAll('.dab-icon')) : [];

    var bar = document.createElement('div');
    bar.className = 'mp-cta-bar';
    var lightRow = lightIcons.length ? '<div class="mp-light-acts"></div>' : '';
    bar.innerHTML =
      lightRow +
      '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="window.openKefu&&openKefu()">' +
        '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:16px;height:16px;"><path d="M22 16.92v3a2 2 0 0 1 -2.18 2 19.79 19.79 0 0 1 -8.63 -3.07 19.5 19.5 0 0 1 -6 -6 19.79 19.79 0 0 1 -3.07 -8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1 -.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27 -1.27a2 2 0 0 1 2.11 -.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>' +
        '联系平台顾问' +
      '</button>' +
      '<div class="mp-alt">报价 · 联系方式 · 资质原文，需在 <b>App 受控页</b>查看与对接</div>';
    phone.appendChild(bar);

    if (lightIcons.length) {
      var wrap = bar.querySelector('.mp-light-acts');
      lightIcons.forEach(function (ic) { wrap.appendChild(ic); });
      var scLight = phone.querySelector('.scroll');
      if (scLight) scLight.classList.add('mp-with-light');
    }
    if (oldBar) oldBar.style.display = 'none';
    barInjected = true;
  }

  function apply(scope) {
    document.body.setAttribute('data-mp', '1');
    if (src) document.body.setAttribute('data-src', src);
    if (isRegistered) document.body.setAttribute('data-mp-registered', '1');
    else document.body.removeAttribute('data-mp-registered');
    sanitizePrices(scope);
    sanitizeDetailMoney(scope);
    sanitizeInfeedSub(scope);
    tagInternalLinks(scope);
    rewriteOnclickLinks(scope);
    rewriteAuthLinks(scope);
    annotateAppOnly(scope);
    guardPayActions(scope);
    rewriteKingkong(scope);
    guardChannels(scope);
    injectCapsule();
    injectSrcStrip();
    slimMessages(scope);
    lockDetail();
    slimProfile();
    slimOnboarding();
    injectCtaBar();
  }

  function boot() {
    ensureVisitorCss();
    forceLight();
    guardBlockedRoutes();
    apply();
    /* 兜底业务脚本异步渲染的卡片：观察后续插入节点再脱敏/透传 */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (node.nodeType === 1) apply(node);
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
