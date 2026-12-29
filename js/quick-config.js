/* ============================================================
 * quick-config.js — 「我的」常用服务网格配置（跨页共享）
 * window.QuickConfig
 *
 * 2026-12-05 重构：
 *  - 常用卡列项由「身份 × 状态」规则驱动，不再支持用户自定义增删/排序
 *    （原编辑面板已下线；add/remove/reorder/save/reset 仅作兼容空实现保留）。
 *  - CATALOG 为全量入口元数据单一来源，与 all-functions.html 的 GROUPS 同源同口径。
 *  - 入口类型：T1 高频深链 / T2 偶发重要深链 / T3 权限引导入口。
 *  - 依赖（运行时可选链 + typeof 兜底）：
 *    localStorage / window.entryAccess(stores.js) / window.DataBus(databus.js) / window.OrgsStore(orgs.js)
 * ============================================================ */
(function () {
  'use strict';

  var KEY = 'engchain-quick-tools';

  /* 小程序副本内暂不复制的重操作/代理/后台模块（B 档）：仅在 mp 环境从常用网格剔除，母版环境保持原样 */
  var MP_HIDE = {
    'wallet': 1, 'invoice': 1, 'refund': 1, 'credits': 1, 'pay-method': 1, 'member': 1,
    'my-applies': 1, 'my-jobs': 1, 'complaint': 1, 'partner-wb': 1, 'uni-workbench': 1,
    'general': 1, 'guide': 1, 'help': 1, 'platform-dash': 1
  };

  /* ------------------------------------------------------------
   * 全量入口元数据
   *  id      唯一标识（与 all-functions GROUPS 一致）
   *  n       liquid-glass PNG 编号；缺省时用 icon 指定 sprite 名
   *  icon    sprite 图标名（n 缺省时兜底）
   *  label   入口文案（两库一致）
   *  href    跳转路径（相对 pages/profile/）
   *  type    T1 高频深链 | T2 偶发重要深链 | T3 权限引导
   *  gate    open 所有人 | login 登录 | resume 个人人才线 | jobs 企业招聘线
   *          | dist 分销准入 | workbench 省代 | staff 平台员工 | org 有企业成员
   *  dup     一级页面重复来源：tab 底部Tab | home 主页宫格/胶囊 | me 我的页卡片/KPI
   *  okKey   认证完成标识键 | pay 付费 | hs 联系官方
   * ---------------------------------------------------------- */
  var CATALOG = {
    /* ── 交易与资金 ── */
    'orders':        { id:'orders',        n:'01', label:'我的订单',   href:'../order/index.html',            type:'T1', gate:'login', dup:'me' },
    'wallet':        { id:'wallet',        n:'02', label:'我的钱包',   href:'../wallet/index.html',           type:'T1', gate:'login', dup:'me' },
    'invoice':       { id:'invoice',       n:'03', label:'开票记录',   href:'../wallet/invoice.html',         type:'T2', gate:'login' },
    'refund':        { id:'refund',        n:'04', label:'退款售后',   href:'../refund/index.html',           type:'T2', gate:'login' },
    'credits':       { id:'credits',       n:'38', label:'我的积分',   href:'../wallet/credits.html',         type:'T2', gate:'login' },
    'pay-method':    { id:'pay-method',    n:'41', label:'支付方式',   href:'../wallet/payment-method.html',   type:'T2', gate:'login' },
    'member':        { id:'member',        n:'05', label:'会员中心',   href:'../wallet/membership.html',       type:'T3', gate:'open',  pay:true },

    /* ── 内容与足迹 ── */
    'pub-center':    { id:'pub-center',   n:'12', label:'发布工作台', href:'../publish/index.html',          type:'T1', gate:'login' },
    'pub-records':   { id:'pub-records',  n:'11', label:'我的发布',   href:'../publish/records.html',        type:'T1', gate:'login', dup:'me' },
    'fav':           { id:'fav',          n:'13', label:'我的收藏',   href:'../favorite/index.html',         type:'T1', gate:'login', dup:'me' },
    'history':       { id:'history',      n:'14', label:'浏览记录',   href:'history.html',                   type:'T2', gate:'login', dup:'me' },
    'share':         { id:'share',         n:'37', label:'我的分享',   href:'share.html',                     type:'T1', gate:'login', dup:'me' },
    'delegate':      { id:'delegate',      n:'10', label:'我的委托',   href:'delegates.html',                 type:'T1', gate:'login', dup:'home' },
    'industry':      { id:'industry',      n:'16', label:'行业资讯',   href:'../industry/index.html',          type:'T2', gate:'open',  dup:'home' },

    /* ── 市场与人才 ── */
    'trade':         { id:'trade',         n:'19', label:'建企股转',   href:'../trade/index.html',            type:'T1', gate:'open',  dup:'home' },
    'personnel':     { id:'personnel',    n:'20', label:'建工人才',   href:'../personnel/index.html',        type:'T1', gate:'open',  dup:'home' },
    'agency-plaza':  { id:'agency-plaza',  n:'21', label:'服务广场',   href:'../agency/index.html',           type:'T1', gate:'open',  dup:'home' },
    'franchise':     { id:'franchise',    n:'22', label:'建企招商',   href:'../franchise/index.html',        type:'T1', gate:'open',  dup:'home' },
    'investment':    { id:'investment',   icon:'bank', label:'资融互通', href:'../supply/list.html?type=biz&cat=investment', type:'T1', gate:'open', dup:'home' },
    'circles':       { id:'circles',      n:'15', label:'工程圈子', href:'../circles/index.html',         type:'T1', gate:'open',  dup:'home' },
    'demand-pool':   { id:'demand-pool',   n:'17',  label:'供需广场', href:'../demand-pool/index.html',     type:'T1', gate:'open',  dup:'home' },
    'resume':        { id:'resume',        n:'24', label:'简历投递',   href:'../personnel/index.html?tab=talent', type:'T3', gate:'resume' },
    'my-applies':    { id:'my-applies',    n:'25', label:'我的投递',   href:'my-applies.html',                 type:'T1', gate:'login' },
    'my-jobs':       { id:'my-jobs',       n:'26', label:'我的招聘',   href:'my-jobs.html',                   type:'T1', gate:'jobs' },

    /* ── 认证与入驻 ── */
    'auth-center':   { id:'auth-center',  n:'27', label:'认证中心',   href:'auth.html',                       type:'T3', gate:'open',  dup:'me' },
    'auth-realname': { id:'auth-realname',n:'28', label:'实名认证',   href:'auth-prep.html?type=realname',    type:'T3', gate:'open',  okKey:'realname' },
    'auth-pro':      { id:'auth-pro',      n:'29', label:'个人专业入驻', href:'auth-prep.html?type=qualification', type:'T3', gate:'open', okKey:'pro' },
    'auth-partner':  { id:'auth-partner', n:'30', label:'独立合伙人', href:'auth-prep.html?type=partner',     type:'T3', gate:'open',  okKey:'partner' },
    'auth-ent':      { id:'auth-ent',      n:'31', label:'企业工商认证', href:'auth-prep.html?type=enterprise', type:'T3', gate:'open',  okKey:'enterprise' },
    'auth-entry':    { id:'auth-entry',    n:'32', label:'企业专业入驻', href:'auth-prep.html?type=entry',      type:'T3', gate:'open',  okKey:'resident' },
    'company-home':  { id:'company-home',  icon:'company', label:'企业主页', href:'../company/index.html',      type:'T2', gate:'open' },
    'org-members':   { id:'org-members',  n:'51', label:'企业成员',   href:'org-members.html',               type:'T1', gate:'org',   dup:'me' },

    /* ── 沟通与保障 ── */
    'message':       { id:'message',      n:'33', label:'我的消息',   href:'../message/index.html',          type:'T1', gate:'login', dup:'tab' },
    'feedback':      { id:'feedback',     n:'34', label:'意见反馈',   href:'../help/feedback.html',           type:'T2', gate:'open',  hs:true },
    'complaint':     { id:'complaint',    n:'18', label:'投诉举报', href:'../message/complaint.html',      type:'T2', gate:'open' },
    'dist':          { id:'dist',         n:'35', label:'标准分销中心', href:'../distribution/index.html',      type:'T3', gate:'dist' },
    'partner-wb':    { id:'partner-wb',   n:'06', label:'独立合伙人工作台', href:'../partner/workbench.html', type:'T1', gate:'partnerWb', dup:'me' },
    'uni-workbench': { id:'uni-workbench',n:'53', label:'合作工作台', href:'../province-agent/uni/pages/home.html', type:'T1', gate:'workbench', dup:'me' },

    /* ── 设置与帮助 ── */
    'general':       { id:'general',      n:'44', label:'通用设置',   href:'general-setting.html',            type:'T2', gate:'open' },
    'security':      { id:'security',     n:'45', label:'账号安全',   href:'security.html',                    type:'T2', gate:'login' },
    'notify':        { id:'notify',        n:'46', label:'通知设置',   href:'notify.html',                      type:'T2', gate:'login' },
    'match':         { id:'match',         n:'07', label:'匹配偏好',   href:'../match/preferences.html',        type:'T2', gate:'login' },
    'guide':         { id:'guide',         n:'43', label:'新手指引',   href:'../guide/index.html',              type:'T2', gate:'open' },
    'help':          { id:'help',          n:'47', label:'帮助中心',   href:'../help/index.html',               type:'T2', gate:'open',  hs:true },
    'about':         { id:'about',         n:'48', label:'关于我们',   href:'about.html',                       type:'T2', gate:'open' },

    /* ── 平台治理 ── */
    'platform-dash':{ id:'platform-dash',n:'42', label:'平台运营台', href:'../platform/dashboard.html',       type:'T1', gate:'staff' }
  };

  /* ---------- 身份工具（全部防御性兜底） ---------- */
  function loggedIn() {
    try {
      return !!(window.UI && UI.state && UI.state.get && UI.state.get() && UI.state.get().loggedIn);
    } catch (e) { return false; }
  }
  function identity() {
    try { return (typeof deriveIdentity === 'function') ? deriveIdentity() : { primary:'guest', identities:[] }; }
    catch (e) { return { primary:'guest', identities:[] }; }
  }
  function access() {
    try { return (typeof window.entryAccess === 'function') ? window.entryAccess() : null; }
    catch (e) { return null; }
  }
  function isStaff() {
    try { return !!(window.DataBus && DataBus.isPlatformStaff && DataBus.isPlatformStaff()); }
    catch (e) { return false; }
  }

  /* §4.1 我的招聘可见：已登录 && 企业认证(verified)/入驻企业（含建筑、服务商）或省代 */
  function canShowMyJobs() {
    try {
      if (!loggedIn()) return false;
      var a = access(); if (!a) return false;
      var ent = a.identity ? a.identity.enterprise : 'none';
      return (ent === 'verified' || ent === 'resident') || !!(a.agent && a.agent.active);
    } catch (e) { return false; }
  }

  /* §4.2 企业成员可见：已登录 && 当前用户在任一企业存在 membership */
  function canShowOrgMembers() {
    try {
      if (!loggedIn()) return false;
      var me = (window.DataBus && typeof window.DataBus.current === 'function') ? window.DataBus.current() : null;
      if (!me) return false;
      if (!(window.OrgsStore && typeof window.OrgsStore.orgsOf === 'function')) return false;
      return window.OrgsStore.orgsOf(me.id).length > 0;
    } catch (e) { return false; }
  }

  /* ---------- 常用卡列项：身份 × 状态规则驱动 ----------
   * 返回有序 id 数组（不含末尾固定的「全部」入口），功能项控制在 8–11 个（含全部 ≤12）。
   * 分层：T1 高频深链 → T2 偶发重要深链 → T3 权限引导。
   * 已在 L0 Tab / 主页宫格 / 我的页卡片-KPI 承载的入口（dup 标记）不再进网格。
   * 个人线与企业线分流：投递记录（my-applies）仅个人线展示。 */
  function quickIds() {
    var out = [];
    function push(id) { if (CATALOG[id] && out.indexOf(id) < 0) out.push(id); }
    function pushAll(arr) { arr.forEach(push); }

    if (!loggedIn()) {
      /* G 游客：仅保留引导与帮助类，不铺其他锁位 */
      pushAll(['auth-center', 'member', 'guide', 'help']);
      return out;
    }

    var idy = identity();
    var acc = access();
    var primary = idy.primary;
    var identities = idy.identities || [];
    var isPro = identities.indexOf('pro') >= 0;
    var isPartner = identities.indexOf('partner') >= 0;
    var isVerified = idy.enterprise === 'verified';
    var isResident = idy.enterprise === 'resident';
    var isPersonal = primary === 'realname' || isPro || isPartner;
    var isEnterprise = isVerified || isResident;

    var t1 = [], t2 = [], t3 = [];

    if (isPersonal) {
      /* ── 个人人才线 ── */
      t1.push('pub-center', 'my-applies');
      t2.push('invoice', 'refund', 'match');
      if (primary === 'realname') {
        /* N 实名个人：下一轨引导持证个人入驻 */
        t2.push('security');
        t3.push('resume', 'auth-pro', 'auth-partner', 'member');
      } else {
        /* P 专业入驻 / K 独立合伙人 */
        t1.unshift('resume');
        t2.push('credits');
        if (isPartner) {
          t1.push('partner-wb');
          t3.push('member');
        } else {
          t3.push('auth-partner', 'dist', 'member');
        }
      }
    } else if (isEnterprise) {
      /* ── 企业线（不含个人投递记录）；服务商剔除招聘 ── */
      t1.push('pub-center');
      if (canShowMyJobs()) t1.push('my-jobs');
      t2.push('company-home', 'invoice', 'refund', 'credits', 'pay-method', 'security');
      if (isResident) {
        t3.push('dist', 'member', 'upgrades');
      } else {
        t3.push('auth-entry', 'dist', 'member');
      }
    } else {
      /* ── R 注册未实名：先引导实名 ── */
      t1.push('pub-center', 'my-applies');
      t2.push('invoice', 'refund', 'match', 'security');
      t3.push('auth-realname', 'auth-pro', 'member');
    }

    /* 平台员工：内部线入口前置到 T1 */
    if (isStaff()) t1.push('platform-dash');

    pushAll(t1); pushAll(t2); pushAll(t3);
    if (window.__mpEnv) out = out.filter(function (id) { return !MP_HIDE[id]; });
    return out;
  }

  /* ---------- 兼容 API（自定义面板已下线，仅保留接口避免旧调用报错） ---------- */
  function load() { return quickIds(); }
  function save(ids) { return quickIds(); }
  function reset() { return quickIds(); }
  function add() { return quickIds(); }
  function remove() { return quickIds(); }
  function reorder() { return quickIds(); }
  function isRequired() { return false; }

  window.QuickConfig = {
    KEY: KEY,
    CATALOG: CATALOG,
    load: load,
    save: save,
    reset: reset,
    canShowMyJobs: canShowMyJobs,
    canShowOrgMembers: canShowOrgMembers,
    quickIds: quickIds,
    visibleIds: quickIds,
    isRequired: isRequired,
    add: add,
    remove: remove,
    reorder: reorder
  };
})();
