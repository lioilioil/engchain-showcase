/* =====================================================================
   js/stores.js —— 商业模式 v1.2 Store 基建（COMMERCE-EXECUTION-MANUAL §2.1）
   遵循 common.js 的 stateStore / CorpPay 范式：
   - 所有 localStorage 键统一 engchain-* 前缀
   - 每个 Store 提供 read/write/reset，write 派发 CustomEvent('engchain:<name>',{detail})
   依赖：js/data.js（window.MOCK.business）；js/common.js（window.UI）
   引入顺序：data.js → common.js → stores.js
   ===================================================================== */
(function () {
  'use strict';
  var LS = window.localStorage;
  var MOCK = window.MOCK || {};

  function jsonSafe(v) { try { return JSON.parse(v); } catch (e) { return null; } }

  /* 所有 Store 实例注册表（用于批量失效缓存） */
  var _allStores = [];

  /* 通用 Store 工厂（v2.0：添加内存缓存，减少 JSON.parse） */
  function makeStore(KEY, def, evtName) {
    var _cached = false;
    var _cacheVal = null;
    var _savePending = false;

    function load() {
      if (_cached) return Object.assign({}, _cacheVal);
      var val = Object.assign({}, def, jsonSafe(LS.getItem(KEY)) || {});
      _cacheVal = val;
      _cached = true;
      return Object.assign({}, val);
    }
    function save(s) {
      _cacheVal = s;
      _cached = true;
      try { LS.setItem(KEY, JSON.stringify(s)); } catch (e) {}
      window.dispatchEvent(new CustomEvent(evtName, { detail: s }));
      return s;
    }
    var store = {
      KEY: KEY,
      read: load,
      get: load,
      write: save,
      set: function (part) { return save(Object.assign(load(), part)); },
      reset: function () { _cached = false; _cacheVal = null; try { LS.removeItem(KEY); } catch (e) {} return save(def); },
      invalidateCache: function () { _cached = false; _cacheVal = null; }
    };
    _allStores.push(store);
    return store;
  }

  /* 第二批清理：已下线 store 的旧本地键一次性清除。
     LeadStore（engchain-agency-leads）/ DemandStore（engchain-agency-demands）/
     DashboardStore（engchain-dashboard）本体已剥离，全站无代码读取；此处仅清残留旧数据。 */
  (function removeLegacyStoreKeys() {
    ['engchain-agency-leads', 'engchain-agency-demands', 'engchain-dashboard'].forEach(function (k) {
      try { LS.removeItem(k); } catch (e) {}
    });
  })();

  /* 批量失效所有 Store 的内存缓存（跨页面同步时调用） */
  window.invalidateAllStoreCaches = function () {
    _allStores.forEach(function (s) { s.invalidateCache(); });
  };

  /* ---- 认证记录（R1，v3.0 五身份叠加） ----
     personalQual = 个人建筑类专业资质（建造师等）；enterpriseQual = 企业资质（建筑业企业资质等）
     personalEntry = 持证个人入驻（资质+完整简历，v3.0 新增；personalQual 保留为兼容别名）
     partner = 独立合伙人（分销意向+推广渠道，v3.0 新增；与企业入驻 partner 类型分离）
     enterprise.shortName/nameBasis/nameProof = 企业简称及命名依据（v3.0 新增）
     旧 qual 字段保留为兼容别名（取 personalQual + enterpriseQual 合并） */
  var AuthStore = makeStore('engchain-auth',
    { realname: { ok: false, ts: 0, name: '', idNo: '', mobile: '', idMask: '' },
      enterprise: { ok: false, expireAt: 0, co: '', code: '', legal: '', status: '', note: '', fee: 0, submittedAt: 0, contactName: '', contactPhone: '', contactWechat: '', address: '', region: '',
        shortName: '', nameBasis: '', nameProof: [], authLetter: null,
        /* [FEAT 9.2-3] 多维资质核验：5项逐项提交/审核 */
        dimensions: { business: { status: 'pending', submittedAt: 0, files: [] }, legal: { status: 'pending', submittedAt: 0, files: [] }, qualification: { status: 'pending', submittedAt: 0, files: [] }, bank: { status: 'pending', submittedAt: 0, files: [] }, office: { status: 'pending', submittedAt: 0, files: [] } },
        registeredAddress: '',
        lastReviewAt: 0, reviewDueAt: 0, annualStatus: 'ok', annualNote: '',
        pendingChanges: { co: '', code: '', legal: '', shortName: '', registeredAddress: '', reason: '', files: [], authLetter: null, submittedAt: 0, status: 'none', rejectReason: '', reviewType: 'daily' },
        changeHistory: [] },
      personalQual: { ok: false, list: [], certs: [], status: '', note: '', submittedAt: 0 },
      personalEntry: { ok: false, status: '', note: '', submittedAt: 0, list: [], certs: [],
        userType: 'jobseeker', resumeComplete: false, /* v3.1：持证个人入驻两类用户区分（jobseeker求职/standard标准）+ 简历完成标记 */
        profile: { basic: { gender: '', birth: '', location: '', jobStatus: '', mobile: '', email: '', titleLevel: '', wechat: '', address: '' },
          education: [], work: [], project: [], skills: [],
          jobIntent: { position: '', salary: '', salaryRange: '', minAcceptable: '', certSubsidy: '', arrivalTime: '', location: '', workType: '' },
          intro: '', resumeFile: '', regStatus: null, socialSecurity: null } },
      enterpriseQual: { ok: false, list: [] },
      partner: { ok: false, status: '', note: '', submittedAt: 0, approvedAt: 0,
        channel: [], intent: '', intro: '', experience: '', profitConfig: {} },
      qual: { ok: false, list: [] } },
    'engchain:auth');
  /* [FEAT 9.2-3] 提交某一维核验材料 */
  AuthStore.submitDimension = function (type, payload) {
    var s = this.read();
    if (!s.enterprise) s.enterprise = {};
    if (!s.enterprise.dimensions) s.enterprise.dimensions = {};
    if (!s.enterprise.dimensions[type]) s.enterprise.dimensions[type] = { status: 'pending', submittedAt: 0, files: [] };
    s.enterprise.dimensions[type].status = 'pending_review';
    s.enterprise.dimensions[type].submittedAt = Date.now();
    s.enterprise.dimensions[type].files = (payload && payload.files) || s.enterprise.dimensions[type].files || [];
    return this.write(s);
  };
  /* [FEAT 9.2-3] 返回各维度审核状态和整体进度，并计算认证等级 */
  AuthStore.dimensionStatus = function () {
    var s = this.read();
    var dims = (s.enterprise && s.enterprise.dimensions) || {};
    var cfg = (MOCK.business.certification && MOCK.business.certification.dimensions) || [];
    var list = [];
    var doneCount = 0;
    cfg.forEach(function (d) {
      var cur = dims[d.id] || { status: 'pending', submittedAt: 0, files: [] };
      var isDone = cur.status === 'approved' || cur.status === 'done';
      if (isDone) doneCount++;
      list.push({ id: d.id, label: d.label, required: d.required, status: cur.status, submittedAt: cur.submittedAt, done: isDone });
    });
    /* 认证等级：完成必选项=基础认证，完成3项以上=高级认证，完成全部5项=完整认证 */
    var level = 'none';
    if (doneCount >= 5) level = 'full';
    else if (doneCount >= 3) level = 'advanced';
    else if (doneCount >= 2) level = 'basic';
    var levelLabelMap = { none: '未认证', basic: '基础认证', advanced: '高级认证', full: '完整认证' };
    return { list: list, doneCount: doneCount, total: cfg.length, level: level, levelLabel: levelLabelMap[level] || '未认证' };
  };

  /* [FEAT 留档审核] 读取待审核变更（安全兜底，旧数据无 pendingChanges 时返回 none） */
  AuthStore.getPendingEnterpriseChange = function () {
    var s = this.read();
    var pc = (s.enterprise && s.enterprise.pendingChanges) || {};
    return {
      co: pc.co || '', code: pc.code || '', legal: pc.legal || '', shortName: pc.shortName || '',
      registeredAddress: pc.registeredAddress || '',
      reason: pc.reason || '', files: pc.files || [], authLetter: pc.authLetter || null, submittedAt: pc.submittedAt || 0,
      status: pc.status || 'none', rejectReason: pc.rejectReason || '', reviewType: pc.reviewType || 'daily'
    };
  };
  /* [FEAT 留档审核] 提交B类字段变更：未认证直接写回正式字段，已认证写入 pendingChanges（正式字段冻结） */
  AuthStore.submitEnterpriseChange = function (payload) {
    payload = payload || {};
    var s = this.read();
    if (!s.enterprise) s.enterprise = {};
    if (!s.enterprise.ok) {
      if (payload.co !== undefined && payload.co !== null) s.enterprise.co = payload.co;
      if (payload.code !== undefined && payload.code !== null) s.enterprise.code = payload.code;
      if (payload.legal !== undefined && payload.legal !== null) s.enterprise.legal = payload.legal;
      if (payload.shortName !== undefined && payload.shortName !== null) s.enterprise.shortName = payload.shortName;
      if (payload.registeredAddress !== undefined && payload.registeredAddress !== null) s.enterprise.registeredAddress = payload.registeredAddress;
      return this.write(s);
    }
    /* 法人变更严格材料校验：legal 有变化时必须有佐证材料(>=1)和变更原因 */
    var legalChanged = !!(payload.legal && payload.legal !== s.enterprise.legal);
    if (legalChanged && (!payload.reason || !payload.files || payload.files.length < 1)) {
      return { ok: false, msg: '法人变更需上传佐证材料（如变更核准通知书/股东会决议），并填写变更原因' };
    }
    s.enterprise.pendingChanges = {
      co: payload.co || '', code: payload.code || '', legal: payload.legal || '', shortName: payload.shortName || '',
      registeredAddress: payload.registeredAddress || '',
      reason: payload.reason || '', files: payload.files || [], authLetter: payload.authLetter || null, submittedAt: Date.now(),
      status: 'pending', rejectReason: '', reviewType: payload.reviewType || 'daily'
    };
    return this.write(s);
  };
  /* [FEAT 留档审核] 审核通过：pending值写入正式字段，旧值入 changeHistory，清空 pendingChanges，广播 engchain:auth */
  AuthStore.approveEnterpriseChange = function (operator) {
    var s = this.read();
    if (!s.enterprise || !s.enterprise.pendingChanges) return s;
    var pc = s.enterprise.pendingChanges;
    if (pc.status !== 'pending') return s;
    if (!s.enterprise.changeHistory) s.enterprise.changeHistory = [];
    var now = Date.now();
    var fields = ['co', 'code', 'legal', 'shortName', 'registeredAddress'];
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (pc[f] && pc[f] !== s.enterprise[f]) {
        s.enterprise.changeHistory.push({ field: f, oldValue: s.enterprise[f], newValue: pc[f], changedAt: pc.submittedAt, approvedAt: now, operator: operator || '', reviewType: pc.reviewType || 'daily' });
        s.enterprise[f] = pc[f];
      }
    }
    /* 委托书随变更/复核结果留档 */
    if (pc.authLetter) s.enterprise.authLetter = pc.authLetter;
    /* 年度复核通过：更新年检时间戳与状态 */
    if (pc.reviewType === 'annual') {
      s.enterprise.lastReviewAt = now;
      s.enterprise.reviewDueAt = now + 365 * 864e5;
      s.enterprise.annualStatus = 'ok';
      s.enterprise.annualNote = '';
    }
    s.enterprise.pendingChanges = { co: '', code: '', legal: '', shortName: '', registeredAddress: '', reason: '', files: [], authLetter: null, submittedAt: 0, status: 'none', rejectReason: '', reviewType: 'daily' };
    return this.write(s);
  };
  /* [FEAT 留档审核] 审核驳回：记录 rejectReason，正式值不变，pendingChanges 保留 rejected 状态供用户查看 */
  AuthStore.rejectEnterpriseChange = function (reason, operator) {
    var s = this.read();
    if (!s.enterprise || !s.enterprise.pendingChanges) return s;
    s.enterprise.pendingChanges.status = 'rejected';
    s.enterprise.pendingChanges.rejectReason = reason || '';
    /* 年度复核驳回：标记年检状态 */
    if (s.enterprise.pendingChanges.reviewType === 'annual') {
      s.enterprise.annualStatus = 'rejected';
      s.enterprise.annualNote = reason || '';
    }
    return this.write(s);
  };
  /* [FEAT 留档审核] 撤回待审核变更（用户主动取消） */
  AuthStore.withdrawEnterpriseChange = function () {
    var s = this.read();
    if (!s.enterprise) s.enterprise = {};
    s.enterprise.pendingChanges = { co: '', code: '', legal: '', shortName: '', registeredAddress: '', reason: '', files: [], authLetter: null, submittedAt: 0, status: 'none', rejectReason: '', reviewType: 'daily' };
    /* 撤回年度复核：恢复年检状态为 due（仍需复核） */
    if (s.enterprise.annualStatus === 'under_review') s.enterprise.annualStatus = 'due';
    return this.write(s);
  };

  /* [FEAT 年度复核] 提交年度认证复核：要求B类全字段，reviewType='annual'，annualStatus='under_review' */
  AuthStore.submitAnnualReview = function (payload) {
    payload = payload || {};
    var s = this.read();
    if (!s.enterprise) s.enterprise = {};
    if (!s.enterprise.ok) return { ok: false, msg: '企业未认证，无需年度复核' };
    var pc = s.enterprise.pendingChanges || {};
    if (pc.status === 'pending') return { ok: false, msg: '已有待审核变更，请勿重复提交' };
    /* 年度复核要求B类全字段（co/code/legal/registeredAddress 为必填，shortName可选） */
    if (!payload.co || !payload.code || !payload.legal || !payload.registeredAddress) {
      return { ok: false, msg: '年度复核需填写企业名称、税号、法人、注册地址' };
    }
    /* 年度复核基线要求佐证材料（营业执照等）；legal变更不再叠加日常法人材料要求 */
    if (!payload.files || payload.files.length < 1) {
      return { ok: false, msg: '年度复核需上传佐证材料（营业执照等）' };
    }
    if (!payload.authLetter) {
      return { ok: false, msg: '年度复核需上传加盖公章的授权委托书' };
    }
    s.enterprise.pendingChanges = {
      co: payload.co, code: payload.code, legal: payload.legal,
      shortName: payload.shortName || s.enterprise.shortName,
      registeredAddress: payload.registeredAddress,
      reason: payload.reason || '年度信息更新', files: payload.files || [], authLetter: payload.authLetter || null,
      submittedAt: Date.now(), status: 'pending', rejectReason: '', reviewType: 'annual'
    };
    s.enterprise.annualStatus = 'under_review';
    this.write(s);
    return { ok: true };
  };
  /* [FEAT 年度复核] 检查年检状态：距上次复核满365天→due，返回当前状态 */
  AuthStore.checkAnnualStatus = function () {
    var s = this.read();
    if (!s.enterprise || !s.enterprise.ok) return 'none';
    var st = s.enterprise.annualStatus || 'ok';
    if (st === 'ok' || st === 'due') {
      /* [Demo补全] 无年检基线(lastReviewAt)时不立即判到期，避免新认证企业一进入就显示年检逾期；
         有基线且满365天才置 due */
      var last = s.enterprise.lastReviewAt || s.enterprise.approvedAt || 0;
      var due = !!last && (Date.now() - last >= 365 * 864e5);
      if (due && st !== 'due') {
        s.enterprise.annualStatus = 'due';
        s.enterprise.reviewDueAt = last + 365 * 864e5;
        this.write(s);
        st = 'due';
      }
    }
    return st;
  };

  /* ---- 入驻记录（R2，v2.0 多类型并行 + v3.0 扩展资料） ----
     types = 入驻类型数组，支持并行（合伙人可与建筑/服务商同时存在；建筑⇄服务商互斥）
     qualifications[] = 建筑资质列表（v3.0 新增）
     intro{} = 企业介绍（成立年份/注册资本/员工规模/简介，v3.0 新增）
     cases[] = 企业案例列表（v3.0 新增）
     address/website = 办公地址/官网（v3.0 新增）
     旧 type 字段保留为兼容别名（取 types[0]） */
  var EntryStore = makeStore('engchain-entry',
    { type: null, types: [], entTypes: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0,
      fee: 0, contact: '', tel: '', scope: '', submittedAt: 0, note: '',
      /* 入驻一次性按次收费，无年度订阅；cycle 仅兼容位，恒为 once */
      cycle: 'once',
      qualifications: [], intro: { founded: '', capital: '', staffSize: '', desc: '' },
      cases: [], address: { province: '', city: '', district: '', detail: '' }, website: '', attachments: [] },
    'engchain:entry');
  /* 入驻为一次性按次收费，无年度订阅/按年续费概念；以下接口保留为空实现，避免旧调用报错。 */
  EntryStore.renew = function () {
    return { error: '已取消年度订阅，入驻为一次性按次收费，无需续费' };
  };
  EntryStore.needRenew = function () { return false; };
  EntryStore.approve = function () { var s = this.read(); s.status = 'active'; s.active = true; return this.write(s); };
  EntryStore.pending = function () { var s = this.read(); s.status = 'pending'; s.active = false; return this.write(s); };

  /* ---- 解锁积分账户（R3+R4） ---- */
  var CreditStore = makeStore('engchain-credits',
    { balance: 0, logs: [] },
    'engchain:credits');
  /* [FEAT 9.2-2] 积分 TTL：入账流水记录 expireAt = ts + ttlDays*86400000；旧历史流水无 expireAt，不参与过期清理（平滑迁移）。 */
  CreditStore._ttlMs = function () {
    /* 防御：未加载 data.js（MOCK.business 缺失）的页面回落 365 天，不抛错 */
    var days = (MOCK.business && MOCK.business.credits && MOCK.business.credits.ttlDays) || 365;
    return days * 864e5;
  };
  CreditStore.add = function (credits, reason, meta) {
    this.expireDue();
    var s = this._rawLoad(); s.balance += credits;
    var rec = Object.assign({ type: 'recharge', credits: credits, reason: reason || '充值到账', ts: Date.now(), expireAt: Date.now() + this._ttlMs(), status: 'success' }, meta || {});
    s.logs.unshift(rec);
    return this.write(s);
  };
  /* [FEAT 9.2-2] 惰性过期清理：扫描 logs 中 expireAt<=now 的入账流水，批量扣减 balance 并写 credits_expired 汇总流水。
     内部直接读写 LS（_rawLoad/write），避免 read() 递归调用。 */
  var _creditExpireLastRun = 0;
  CreditStore.expireDue = function (force) {
    var now = Date.now();
    /* 节流：每60秒最多执行一次，避免每次 read() 都扫描 logs；consume() 调用时 force=true 绕过节流，确保消费前余额准确 */
    if (!force && now - _creditExpireLastRun < 60000) return 0;
    _creditExpireLastRun = now;
    var s = this._rawLoad();
    var expiredTotal = 0;
    (s.logs || []).forEach(function (rec) {
      if (rec && rec.credits > 0 && rec.expireAt && !rec.expired && rec.expireAt <= now) {
        rec.expired = true;
        expiredTotal += rec.credits;
      }
    });
    if (expiredTotal > 0) {
      s.balance = Math.max(0, (s.balance || 0) - expiredTotal);
      s.logs.unshift({ type: 'credits_expired', credits: -expiredTotal, reason: '积分到期自动清零', ts: now, status: 'success' });
      this.write(s);
    }
    return expiredTotal;
  };
  /* [FEAT 9.2-2] 查询未来 withinDays 天内即将过期的积分数（钱包页"即将过期"提示用） */
  CreditStore.expiringSoon = function (withinDays) {
    this.expireDue();
    var s = this._rawLoad();
    var horizon = Date.now() + (withinDays || 30) * 864e5;
    var sum = 0;
    (s.logs || []).forEach(function (rec) {
      if (rec && rec.credits > 0 && rec.expireAt && !rec.expired && rec.expireAt <= horizon) sum += rec.credits;
    });
    return sum;
  };
  CreditStore.consume = function (cost, reason, meta) {
    this.expireDue(true); /* [FIX AUDIT-07] 消费前强制执行过期清理，绕开60秒节流，确保余额准确 */
    var s = this._rawLoad(); if (s.balance < cost) return null;
    s.balance -= cost;
    var rec = Object.assign({ type: 'unlock', credits: -cost, reason: reason || '信息解锁', ts: Date.now(), status: 'success' }, meta || {});
    s.logs.unshift(rec);
    return this.write(s);
  };
  /* [FEAT 9.2-2] 包裹 read()：每次读取前惰性过期清理；_rawLoad 为 makeStore 原始 load */
  CreditStore._rawLoad = CreditStore.read;
  CreditStore.read = function () { this.expireDue(); return this._rawLoad(); };
  /* 任务奖励领取（v1.3）：注册/实名/入驻等一次性奖励，防重发放 */
  var REWARDS_KEY = 'engchain-credits-rewards';
  CreditStore.rewards = function () {
    try { var r = JSON.parse(LS.getItem(REWARDS_KEY)); if (r && r.claimed) return r; } catch (e) {}
    return { claimed: {} };
  };
  CreditStore.claimed = function (key) { return !!this.rewards().claimed[key]; };
  CreditStore.claim = function (key, amount, reason) {
    var r = this.rewards();
    if (r.claimed[key]) return false;
    var cfg = (MOCK.business.credits && MOCK.business.credits.rewards) || {};
    var amt = (typeof amount === 'number') ? amount : (cfg[key] || 0);
    if (amt <= 0) return false;
    r.claimed[key] = { ts: Date.now() };
    try { LS.setItem(REWARDS_KEY, JSON.stringify(r)); } catch (e) {}
    /* 自身任务赠予积分：省代进团队积分，其余进个人积分 */
    var _acc = (typeof entryAccess === 'function') ? entryAccess() : {};
    if (_acc.distTier === 'agent' && typeof TeamAccountStore !== 'undefined') {
      TeamAccountStore.addCredit(amt, reason || '任务奖励');
    } else {
      this.add(amt, reason || '任务奖励');
    }
    return true;
  };
  /* 旧邀请码奖励路径已摘除：被邀人自礼走 CreditStore.claim，邀请方 L1/L2 奖励走 ReferralReward 引擎（engchain-referral-reward-config），三线分离。 */

  /* ---- 人民币余额账本（v1.3）：充值/提现/对公审批入账 全部落账 ----
     [FIX BM-045] 注释：当前原型为单用户单钱包，frozen 种子 ¥200 为演示占位数据；
     多用户切换时余额会随用户表快照同步（见 databus.js login / syncSnapshotIfCurrent）。
     [FIX BM-038] 新增 totalRebate 字段：分销返佣累计（与 totalIn 累计充值口径分离，不污染充值统计）。 */
  /* [v1.4 收支明细统一] 每条余额流水都要有可追溯单号，供「收支明细」点击弹层展示与复制。
     规则：TX + 年月日时分秒 + 2 位序号（同一秒内多笔递增），如 TX20261121153601。 */
  var _txSeq = 0;
  function txId(ts) {
    var d = new Date(ts || Date.now());
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    _txSeq = (_txSeq + 1) % 100;
    return 'TX' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + p(_txSeq);
  }
  var BalanceStore = makeStore('engchain-balance',
    {
      balance: (MOCK.wallet && typeof MOCK.wallet.balance === 'number') ? MOCK.wallet.balance : 1286.50,
      frozen: (MOCK.wallet && typeof MOCK.wallet.frozen === 'number') ? MOCK.wallet.frozen : 200,
      totalIn: (MOCK.wallet && typeof MOCK.wallet.total === 'number') ? MOCK.wallet.total : 13486.50,
      totalRebate: 0,
      logs: []
    }, 'engchain:balance');
  /* 首访种子流水：把 MOCK.transactions 静态明细映射为余额账流水（幂等：logs 非空即跳过） */
  BalanceStore.seedLogs = function () {
    var s = this.read();
    if (s.logs && s.logs.length) return s;
    var arr = ((MOCK.transactions) || []).map(function (t) {
      return { id: txId(new Date(String(t.date).replace(/-/g, '/')).getTime() || Date.now()), type: t.type, amount: t.amount, method: t.type, reason: t.t, ts: new Date(String(t.date).replace(/-/g, '/')).getTime() || Date.now() };
    });
    s.logs = arr;
    return this.write(s);
  };
  /* [v1.4 收支明细统一] 种子补全：① 给早期没有单号的流水回填 id（供弹层显示/复制）；
     ② 补齐几笔典型流水（微信充值 / 会员消费 / 退款入账 / 分销返佣），让「收支明细」每种类型都有可点开的完整记录。
     幂等：按固定 id 判断，重复调用不会重复写入。 */
  BalanceStore.ensureDemoLogs = function () {
    var s = this.read();
    if (!Array.isArray(s.logs)) s.logs = [];
    var changed = false;
    s.logs.forEach(function (l, i) {
      if (!l.id) { l.id = txId(l.ts) + (i < 10 ? '0' + i : '' + i); changed = true; }
    });
    var T = function (str) { return new Date(String(str).replace(/-/g, '/')).getTime(); };
    var demo = [
      { id: 'TX20261120203204', type: 'recharge', amount: 1000, method: 'wechat', channel: '微信支付', orderNo: 'WX2026112020320004',
        reason: '余额充值', note: '零钱支付 · 实时到账', ts: T('2026-11-20 20:32') },
      { id: 'TX20261119101505', type: 'consume', amount: -299, method: 'balance', channel: '余额支付', orderNo: 'MB2026111910150005',
        reason: '会员订阅 · SVIP 月度', note: '余额支付 · 已扣款', ts: T('2026-11-19 10:15') },
      { id: 'TX20261119160206', type: 'refund', amount: 299, method: 'balance', channel: '余额退回', orderNo: 'RF2026111916020006',
        reason: '会员退款 · 平台原因重复扣款', note: '原路退回余额', ts: T('2026-11-19 16:02') },
      { id: 'TX20261118091707', type: 'rebate', amount: 86.4, method: 'rebate', channel: '分销佣金',
        reason: '分销返佣 · 一级成交', note: '已计入余额，可提现', ts: T('2026-11-18 09:17') }
    ];
    demo.forEach(function (d) {
      var hit = s.logs.some(function (x) { return x.id === d.id; });
      if (!hit) { s.logs.push(d); changed = true; }
    });
    if (changed) this.write(s);
    return s;
  };
  BalanceStore.available = function () {
    var s = this.read();
    return Math.round((s.balance - s.frozen) * 100) / 100;
  };
  /* [FIX BM-050] recharge 保持干净：只做充值入账（balance += amt, totalIn += amt），
     不夹带任何返佣/外部 monkey-patch 钩子。返佣请显式调用下方 rebate()。 */
  BalanceStore.recharge = function (amount, method, extra) {
    if (window.DataBus && typeof DataBus.isClosing === 'function' && DataBus.isClosing()) return null;
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    s.balance += amt; s.totalIn += amt;
    s.logs.unshift({
      id: txId(), type: 'recharge', amount: amt, method: method || 'wechat',
      reason: (extra && extra.remark) || (method === 'corp' ? '对公转账' : '充值到账'),
      ts: Date.now()
    });
    return this.write(s);
  };
  /* [FIX BM-005/BM-008/BM-009] 统一消费入口：校验 available() 后扣减并写 logs。
     type 建议 'certification'/'entry'/'consume'；meta.method 记录支付方式。 */
  BalanceStore.consume = function (amount, type, meta) {
    meta = meta || {};
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    if (amt <= 0) return s;
    if (this.available() < amt) return null;
    s.balance = Math.round((s.balance - amt) * 100) / 100;
    s.logs.unshift({
      id: txId(), type: type || 'consume', amount: -amt, method: meta.method || 'balance',
      reason: meta.remark || '消费支出', ts: Date.now()
    });
    return this.write(s);
  };
  /* [FIX BM-003/BM-006] 退款回退：balance += amt，写退款流水。 */
  BalanceStore.refund = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    s.balance = Math.round((s.balance + amt) * 100) / 100;
    s.logs.unshift({
      id: txId(), type: 'refund', amount: amt, method: meta.method || 'balance',
      reason: reason || '退款', ts: Date.now()
    });
    return this.write(s);
  };
  /* [FIX BM-038] 分销返佣派发：balance += amt 且 totalRebate += amt（不计入 totalIn 累计充值）。 */
  BalanceStore.rebate = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    if (amt <= 0) return s;
    s.balance = Math.round((s.balance + amt) * 100) / 100;
    s.totalRebate = Math.round(((s.totalRebate || 0) + amt) * 100) / 100;
    s.logs.unshift({
      id: txId(), type: 'rebate', amount: amt, method: 'rebate',
      reason: reason || '分销返佣', ts: Date.now()
    });
    return this.write(s);
  };
  /* [信息发布激励] 内容浏览量达标现金奖励入账：balance += amt，独立累计 totalReward，
     不计入 totalIn（充值）/ totalRebate（分销返佣）；type='reward'，与返佣/退款区分。 */
  BalanceStore.reward = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    if (amt <= 0) return s;
    s.balance = Math.round((s.balance + amt) * 100) / 100;
    s.totalReward = Math.round(((s.totalReward || 0) + amt) * 100) / 100;
    s.logs.unshift({
      id: txId(), type: 'reward', amount: amt, method: 'reward',
      reason: reason || '信息发布激励 · 浏览量达标', ts: Date.now(),
      itemId: meta.itemId || '', tier: meta.tier != null ? meta.tier : ''
    });
    return this.write(s);
  };
  /* [邀请奖励] 被邀人动作→邀请方现金奖励入账：balance += amt，独立累计 totalReferral，
     不计入 totalIn（充值）/ totalRebate（消费返佣）/ totalReward（发布激励）；type='referral_cash'。 */
  BalanceStore.referralCash = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    if (amt <= 0) return s;
    s.balance = Math.round((s.balance + amt) * 100) / 100;
    s.totalReferral = Math.round(((s.totalReferral || 0) + amt) * 100) / 100;
    s.logs.unshift({
      id: txId(), type: 'referral_cash', amount: amt, method: 'referral_cash',
      reason: reason || '邀请奖励', ts: Date.now(),
      scene: meta.scene || '', level: meta.level != null ? meta.level : ''
    });
    return this.write(s);
  };
  /* 入驻不产生冻结：原先的冻结/解冻/转正三个资金方法已随规则取消移除，
     钱包 frozen 仅由提现审核、封禁等真实冻结场景产生。 */
  BalanceStore.withdraw = function (amount, method, extra) {
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    if (s.balance - s.frozen < amt) return null;
    s.balance -= amt;
    s.logs.unshift({
      id: txId(), type: 'withdraw', amount: -amt, method: method || 'bank',
      reason: (extra && extra.remark) || '余额提现',
      wdId: (extra && extra.wdId) || '', ts: Date.now()
    });
    return this.write(s);
  };
  /* 对公审批通过入账（v1.3）：CorpPay 记录 approved 后调用 */
  BalanceStore.settleCorp = function (corpId, amount) {
    var s = this.read(); var amt = Math.round(amount * 100) / 100;
    s.balance += amt; s.totalIn += amt;
    s.logs.unshift({
      id: txId(), type: 'recharge', amount: amt, method: 'corp', reason: '对公转账 · 审批通过', corpId: corpId,
      ts: Date.now()
    });
    return this.write(s);
  };

  /* =====================================================================
     独立合伙人现金结算池（engchain-partner-settle）
     Q4=A：独立合伙人的返佣 / 邀请现金 / 发布激励现金【不进个人余额】，
     进入本结算池，纯线下结算、无在线提现；合伙人积分仍进个人 CreditStore。
     totalPayable 累计应付；pending 待结算（线下未付）；settled 已结算（线下已付）。
     ===================================================================== */
  var PartnerSettleStore = makeStore('engchain-partner-settle',
    { totalPayable: 0, pending: 0, settled: 0, logs: [] },
    'engchain:partner-settle');
  PartnerSettleStore._r2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  /* 入账：kind = rebate(消费返佣) / referral(邀请现金) / reward(发布激励现金) */
  PartnerSettleStore.add = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = this._r2(amount);
    if (amt <= 0) return s;
    s.totalPayable = this._r2(s.totalPayable + amt);
    s.pending = this._r2(s.pending + amt);
    s.logs.unshift({
      id: txId(), type: meta.kind || 'rebate', amount: amt,
      reason: reason || '返佣结算', status: 'pending',
      ts: Date.now(), settledAt: 0,
      member: meta.member || '', level: meta.level != null ? meta.level : '',
      sourceType: meta.sourceType || '', scene: meta.scene || '', itemId: meta.itemId || ''
    });
    return this.write(s);
  };
  /* 线下标记已结算：按明细 id 把待结算转已结算 */
  PartnerSettleStore.settle = function (ids) {
    var s = this.read(); var done = 0;
    (ids || []).forEach(function (id) {
      s.logs.forEach(function (l) {
        if (l.id === id && l.status === 'pending') {
          l.status = 'settled'; l.settledAt = Date.now();
          s.pending = this._r2(s.pending - l.amount);
          s.settled = this._r2(s.settled + l.amount);
          done++;
        }
      }, this);
    }, this);
    if (done) this.write(s);
    return done;
  };
  PartnerSettleStore.available = function () { return this.read().pending; };
  PartnerSettleStore.stat = function () {
    var s = this.read();
    return { totalPayable: this._r2(s.totalPayable), pending: this._r2(s.pending),
      settled: this._r2(s.settled), count: (s.logs || []).length };
  };

  /* =====================================================================
     省代团队账户（engchain-team-account）—— 本方案“团队”仅指省代团队，
     与企业认证 / 企业入驻等其他主体的组织团队无关。
     Q1=B L1+L2 整网归集；Q2=B+C 团队余额线下标记 + 可在线提现；
     Q3=B 省代无个人积分 / 个人余额，全部收入进团队账；
     Q5 邀请奖励 / 成员积分归团队积分，全体成员可直接使用；
     Q6 发布激励现金 / 积分归团队；团队成员无个人账户，收据为团队整体。
     teamCredits 团队积分余额（共享消耗，1 积分=¥1 解锁抵扣）；
     teamBalance 团队余额（可在线提现 + 线下台账标记）。
     ===================================================================== */
  var TeamAccountStore = makeStore('engchain-team-account',
    { teamCredits: 0, totalCredits: 0, teamBalance: 0, totalRebate: 0, settled: 0, members: [], logs: [] },
    'engchain:team-account');
  TeamAccountStore._r2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  /* 团队积分入账（自身赠予 / 邀请奖励积分 / 发布激励积分） */
  TeamAccountStore.addCredit = function (credits, reason, meta) {
    meta = meta || {};
    var s = this.read(); var c = Math.round(Number(credits) || 0);
    if (c <= 0) return s;
    s.teamCredits = Math.round((s.teamCredits || 0) + c);
    s.totalCredits = Math.round((s.totalCredits || 0) + c);
    s.logs.unshift({
      id: txId(), kind: 'credit', credits: c, reason: reason || '团队积分入账',
      ts: Date.now(), member: meta.member || '', level: meta.level != null ? meta.level : '',
      sourceType: meta.sourceType || '', scene: meta.scene || '', itemId: meta.itemId || ''
    });
    return this.write(s);
  };
  /* 团队现金入账（消费返佣 / 邀请现金 / 发布激励现金）：kind=rebate/referral/reward */
  TeamAccountStore.addBalance = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = this._r2(amount);
    if (amt <= 0) return s;
    s.teamBalance = this._r2(s.teamBalance + amt);
    s.totalRebate = this._r2(s.totalRebate + amt);
    s.logs.unshift({
      id: txId(), kind: 'cash', type: meta.kind || 'rebate', amount: amt,
      reason: reason || '团队现金入账', status: 'available',
      ts: Date.now(), settledAt: 0, withdrawnAt: 0,
      member: meta.member || '', level: meta.level != null ? meta.level : '',
      sourceType: meta.sourceType || '', scene: meta.scene || '', itemId: meta.itemId || ''
    });
    return this.write(s);
  };
  /* 团队积分共享消耗（D3 解锁抵扣）：余额不足返回 null */
  TeamAccountStore.consumeCredit = function (cost, reason, meta) {
    meta = meta || {};
    var s = this.read(); var c = Math.round(Number(cost) || 0);
    if (c <= 0 || (s.teamCredits || 0) < c) return null;
    s.teamCredits = Math.round(s.teamCredits - c);
    s.logs.unshift({
      id: txId(), kind: 'credit', credits: -c, reason: reason || '团队积分抵扣',
      ts: Date.now(), member: meta.member || ''
    });
    return this.write(s);
  };
  /* 团队余额消费扣减（D1 团队共享支出）：余额不足返回 null */
  TeamAccountStore.consumeBalance = function (amount, reason, meta) {
    meta = meta || {};
    var s = this.read(); var amt = this._r2(amount);
    if (amt <= 0 || this._r2(s.teamBalance) < amt) return null;
    s.teamBalance = this._r2(s.teamBalance - amt);
    s.logs.unshift({
      id: txId(), kind: 'cash', type: 'consume', amount: -amt,
      reason: reason || '团队支出', status: 'available', ts: Date.now(), member: meta.member || ''
    });
    return this.write(s);
  };
  /* 团队余额在线提现（D2：沿用通用门槛，后台可配）：校验可用后扣减并写提现流水 */
  TeamAccountStore.withdraw = function (amount, meta) {
    meta = meta || {};
    var s = this.read(); var amt = this._r2(amount);
    if (amt <= 0 || this._r2(s.teamBalance) < amt) return null;
    s.teamBalance = this._r2(s.teamBalance - amt);
    s.logs.unshift({
      id: txId(), kind: 'cash', type: 'withdraw', amount: -amt,
      reason: (meta.remark) || '团队余额提现', status: 'withdrawn',
      ts: Date.now(), withdrawnAt: Date.now(), wdId: meta.wdId || ''
    });
    return this.write(s);
  };
  /* 线下已结算标记：按现金明细 id，available → settled，累计 settled */
  TeamAccountStore.markSettled = function (ids) {
    var s = this.read(); var done = 0;
    (ids || []).forEach(function (id) {
      s.logs.forEach(function (l) {
        if (l.id === id && l.kind === 'cash' && l.status === 'available') {
          l.status = 'settled'; l.settledAt = Date.now();
          s.settled = this._r2(s.settled + l.amount);
          done++;
        }
      }, this);
    }, this);
    if (done) this.write(s);
    return done;
  };
  TeamAccountStore.setMembers = function (list) {
    var s = this.read(); s.members = Array.isArray(list) ? list : []; return this.write(s);
  };
  TeamAccountStore.stat = function () {
    var s = this.read();
    var availCash = 0, settledCash = 0;
    (s.logs || []).forEach(function (l) {
      if (l.kind !== 'cash' || l.type === 'consume') return;
      if (l.status === 'available') availCash += l.amount;
      else if (l.status === 'settled') settledCash += l.amount;
    });
    return {
      teamCredits: Math.round(s.teamCredits || 0), totalCredits: Math.round(s.totalCredits || 0),
      teamBalance: this._r2(s.teamBalance), totalRebate: this._r2(s.totalRebate),
      settled: this._r2(s.settled), availableCash: this._r2(availCash), settledCash: this._r2(settledCash),
      memberCount: (s.members || []).length, count: (s.logs || []).length
    };
  };
  /* D2 团队余额在线提现门槛：沿用通用 minWithdraw（满¥50、工作日 T+1、0 手续费，后台可配） */
  TeamAccountStore.minWithdraw = function () {
    try {
      var m = window.MOCK && MOCK.business && MOCK.business.distribution && MOCK.business.distribution.minWithdraw;
      return Number(m) || 50;
    } catch (e) { return 50; }
  };
  TeamAccountStore.canWithdraw = function (amount) {
    var amt = this._r2(amount);
    if (amt <= 0) return false;
    if (amt < this.minWithdraw()) return false;
    return this._r2(this.read().teamBalance) >= amt;
  };

  /* ---- 服务商线上订单（R5）已下线：撮合模式只做信息解锁，不承接线上订单与履约状态机 ---- */

  /* ---- 发票（engchain-invoices：申请→审核→开票/驳回全链路） ----
     items[] = { id, title, tax, type, amount, email, orderId, status, ts, issuedAt, rejectNote, invoiceNo }
     status: pending(待审核) / issued(已开票) / rejected(已驳回)
     与 databus.js 旧 engchain-invoices 数组兼容：首次加载自动迁移旧格式 */
  var InvoiceStore = makeStore('engchain-invoices', { items: [] }, 'engchain:invoice');
  (function migrateInvoices() {
    try {
      var old = JSON.parse(LS.getItem('engchain-invoices') || 'null');
      if (Array.isArray(old) && old.length) {
        var s = InvoiceStore.read();
        if (!s.items || !s.items.length) {
          s.items = old.map(function (x) {
            var stMap = { pending: 'pending', issued: 'issued', shipped: 'issued', void: 'rejected' };
            return {
              id: x.id || ('INV' + Date.now()),
              title: x.title || '', tax: x.tax || '', type: x.type || '增值税普通发票',
              amount: x.amount || 0, email: x.email || '', orderId: x.orderId || '',
              status: stMap[x.status] || 'pending',
              ts: x.applyAt ? new Date(String(x.applyAt).replace(/-/g, '/')).getTime() : Date.now(),
              issuedAt: x.status === 'issued' ? Date.now() : 0,
              rejectNote: x.note || '', invoiceNo: x.invoiceNo || ''
            };
          });
          InvoiceStore.write(s);
        }
      }
    } catch (e) {}
  })();
  InvoiceStore.apply = function (payload) {
    var s = this.read();
    var item = Object.assign({ id: 'INV' + Date.now(), status: 'pending', ts: Date.now(), issuedAt: 0, rejectNote: '', invoiceNo: '' }, payload);
    s.items.unshift(item);
    this.write(s);
    return item;
  };
  InvoiceStore.approve = function (id) {
    var s = this.read();
    s.items.forEach(function (i) {
      if (i.id === id) { i.status = 'issued'; i.issuedAt = Date.now(); i.invoiceNo = i.invoiceNo || ('FP' + Date.now()); }
    });
    this.write(s);
  };
  InvoiceStore.reject = function (id, note) {
    var s = this.read();
    s.items.forEach(function (i) {
      if (i.id === id) { i.status = 'rejected'; i.rejectNote = note || '资料不完整'; }
    });
    this.write(s);
  };
  InvoiceStore.list = function () { return this.read().items || []; };

  /* ---- 违规记录（防跳单行为留痕；原佣金流水 Store 已随交易佣金规则一并移除） ---- */
  var ViolationStore = makeStore('engchain-violations', { violations: [] }, 'engchain:violations');
  ViolationStore.addViolation = function (v) { var s = this.read(); s.violations.unshift(v); return this.write(s); };

  /* ---- 收藏夹（engchain-favorites：供需/人才/企业等收藏条目） ----
     items[] = { id, bizKey, title, type, dir, location, amount, ts }
     兼容旧键 engchain-favorite（原始数组）首次加载自动迁移 */
  var FavoriteStore = makeStore('engchain-favorites', { items: [] }, 'engchain:favorite');
  (function migrateFavorites() {
    try {
      var old = JSON.parse(LS.getItem('engchain-favorite') || 'null');
      if (Array.isArray(old) && old.length) {
        var s = FavoriteStore.read();
        var existIds = {};
        (s.items || []).forEach(function (it) { existIds[it.id] = true; });
        old.forEach(function (x) {
          var o = (typeof x === 'object' && x) ? x : { id: String(x) };
          if (!existIds[o.id]) { s.items.push({ id: o.id, bizKey: o.bizKey || 'supply', title: o.title || '收藏条目', type: o.type || '', dir: o.dir || '', location: o.location || '', amount: o.amount || '', ts: o.ts || Date.now() }); existIds[o.id] = true; }
        });
        FavoriteStore.write(s);
      }
      LS.removeItem('engchain-favorite');
    } catch (e) {}
  })();
  FavoriteStore.list = function () { return this.read().items || []; };
  FavoriteStore.add = function (item) {
    var s = this.read();
    if (!s.items) s.items = [];
    for (var i = 0; i < s.items.length; i++) if (String(s.items[i].id) === String(item.id)) return s.items[i];
    s.items.unshift(Object.assign({ ts: Date.now() }, item));
    this.write(s);
    return item;
  };
  FavoriteStore.remove = function (id) {
    var s = this.read();
    s.items = (s.items || []).filter(function (it) { return String(it.id) !== String(id); });
    this.write(s);
    return true;
  };
  FavoriteStore.has = function (id) {
    return (this.read().items || []).some(function (it) { return String(it.id) === String(id); });
  };
  FavoriteStore.toggle = function (item) {
    if (this.has(item.id)) { this.remove(item.id); return false; }
    this.add(item); return true;
  };

  /* ---- 联系人备注昵称（engchain-contact-remarks）----
     map = { [peerKey]: { name, ts } }。peerKey 用对方稳定身份：
     有个人认证档案用 'person:<id>'，否则降级 'conv:<会话id>'（同一人多端会话共用同一备注）。
     备注仅影响本机展示名，不改动对方认证姓名等任何档案数据。 */
  var ContactRemarkStore = makeStore('engchain-contact-remarks', { map: {} }, 'engchain:contact-remark');
  ContactRemarkStore.get = function (key) {
    var m = this.read().map || {};
    return (m[key] && m[key].name) || '';
  };
  ContactRemarkStore.set = function (key, name) {
    var s = this.read(); s.map = s.map || {};
    name = String(name == null ? '' : name).trim().slice(0, 20);
    if (name) s.map[key] = { name: name, ts: Date.now() }; else delete s.map[key];
    this.write(s);
    return name;
  };
  ContactRemarkStore.remove = function (key) {
    var s = this.read();
    if (s.map && s.map[key]) { delete s.map[key]; this.write(s); }
    return true;
  };

  /* ---- 统一供需 Store（L1：发布→审核→上架→App 可见 主供需体系） ----
     数据结构：{ items: [...] }，状态机：pending_review(待审核)→active(已上架) / rejected(已驳回)；active↔off(已下架)
     迁移：旧 engchain-supply 数组格式（状态 pending/on/off/rejected）→ 对象格式 + 状态统一
     迁移：旧 engchain-publish 孤岛键记录 → SupplyStore（Step 6） */
  /* 先迁移旧数组格式，避免 makeStore 的 Object.assign 把数组展开成数字键 */
  (function migrateSupplyArrayFormat() {
    try {
      var raw = LS.getItem('engchain-supply');
      if (raw === null) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        var items = parsed.map(function (x) {
          var st = x.status;
          if (st === 'on') st = 'active';
          else if (st === 'pending') st = 'pending_review';
          return Object.assign({}, x, { status: st });
        });
        LS.setItem('engchain-supply', JSON.stringify({ items: items }));
      }
    } catch (e) {}
  })();

  var SupplyStore = makeStore('engchain-supply', { items: [] }, 'engchain:supply');
  SupplyStore.add = function (item) {
    var s = this.read();
    var now = Date.now();
    /* G-P3/G-P7：统一补 ts/updatedAt（展示时间列）；条目自带值优先，不覆盖。
       G-P8：定位键缺省安全兜底——只在缺失时按现有字段/注册表推断，已有值不动、不臆造、不张冠李戴。
       权威信封补齐仍在发布页（editor/brief doSubmit），此处仅兜底旧记录/迁移记录缺键。 */
    var rec = Object.assign({
      id: 'SP' + now + Math.floor(Math.random() * 1000),
      status: 'pending_review',
      ts: now,
      updatedAt: now,
      views: 0
    }, item);
    if (rec.views == null || isNaN(Number(rec.views))) rec.views = 0;
    if (!rec.typeKey) rec.typeKey = rec.pubType || '';
    if (!rec.pubType) rec.pubType = rec.typeKey || '';
    if (!rec.role) rec.role = rec.dir || rec.type || '';
    if (!rec.detailLevel) {
      var tk = rec.typeKey || '';
      var td = (window.PUBLISH_TYPES && PUBLISH_TYPES[tk]) ? PUBLISH_TYPES[tk].detailLevel : '';
      rec.detailLevel = td || '';
    }
    s.items.unshift(rec);
    this.write(s);
    return s.items[0];
  };
  SupplyStore.approve = function (id) {
    var s = this.read();
    s.items.forEach(function (i) { if (i.id === id) i.status = 'active'; });
    this.write(s);
  };
  SupplyStore.reject = function (id, note) {
    var s = this.read();
    s.items.forEach(function (i) { if (i.id === id) { i.status = 'rejected'; i.rejectNote = note; } });
    this.write(s);
  };
  SupplyStore.listActive = function () {
    return this.read().items.filter(function (i) { return i.status === 'active'; });
  };
  SupplyStore.listPending = function () {
    return this.read().items.filter(function (i) { return i.status === 'pending_review'; });
  };
  /* [分片D P0-01] 本人视角待审核：只返回 ownerId 本人发布的 pending_review 条目；
     不传 ownerId 时返回全部 pending（供后台审核）。不做自动通过，保留人工审核。 */
  SupplyStore.listMinePending = function (ownerId) {
    var items = this.read().items || [];
    return items.filter(function (i) {
      if (i.status !== 'pending_review') return false;
      if (ownerId == null || ownerId === '') return true;
      return String(i.publisher) === String(ownerId) || String(i.publisherId) === String(ownerId) || String(i.owner) === String(ownerId);
    });
  };
  SupplyStore.byId = function (id) {
    var items = this.read().items, i;
    for (i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  };
  SupplyStore.remove = function (id) {
    var s = this.read();
    s.items = s.items.filter(function (i) { return i.id !== id; });
    this.write(s);
  };
  /* 岗位/信息上架与下架（active↔off） */
  SupplyStore.off = function (id) {
    var s = this.read();
    s.items.forEach(function (i) { if (i.id === id) i.status = 'off'; });
    this.write(s);
  };
  SupplyStore.on = function (id) {
    var s = this.read();
    s.items.forEach(function (i) { if (i.id === id) i.status = 'active'; });
    this.write(s);
  };

  /* ---- 曝光量计数（仅「我的发布」可见，详情页不展示） ----
     计入条件（全部满足才 +1）：
     1. 条目属于用户发布来源（user_publish / migrated_publish）；
     2. 状态为 active（在架）；下架/驳回/暂停/过期/待审核不计；
     3. 非发布者本人查看（ctx.self === false）；
     4. 非订单内嵌/履约链路（ctx.inline !== true）；
     5. 同一浏览器会话内同一 id 只计一次（sessionStorage 去重）。
     任何校验不通过都静默返回 false，不阻断详情渲染。 */
  SupplyStore.incrementViews = function (id, ctx) {
    ctx = ctx || {};
    if (!id) return false;
    var s = this.read();
    var it = null, i;
    for (i = 0; i < s.items.length; i++) if (String(s.items[i].id) === String(id)) { it = s.items[i]; break; }
    if (!it) return false;
    if (it.source !== 'user_publish' && it.source !== 'migrated_publish') return false;
    if (it.status !== 'active') return false;
    if (ctx.self === true) return false;
    if (ctx.inline === true) return false;
    /* 会话去重 */
    var sessKey = 'engchain-seen-view-' + String(id);
    try {
      if (window.sessionStorage && sessionStorage.getItem(sessKey)) return false;
    } catch (e) {}
    it.views = (Number(it.views) || 0) + 1;
    this.write(s);
    try { if (window.sessionStorage) sessionStorage.setItem(sessKey, '1'); } catch (e) {}
    return true;
  };

  /* 投递记录补充发布者：按 jobId 反查 SupplyStore.publisher（幂等，兼容旧数据） */
  function applyPublisherOf(jobId) {
    try {
      var items = (window.SupplyStore && SupplyStore.read) ? SupplyStore.read().items : [];
      var hit = null;
      for (var i = 0; i < items.length; i++) { if (String(items[i].id) === String(jobId)) { hit = items[i]; break; } }
      return hit ? (hit.publisher || '') : '';
    } catch (e) { return ''; }
  }
  var ApplyStore = makeStore('engchain-applies', { items: [] }, 'engchain:apply');
  ApplyStore.add = function (record) {
    var s = this.read();
    var id = record.id || ('AP' + Date.now() + Math.floor(Math.random() * 1000));
    var item = Object.assign({
      id: id, jobId: '', jobTitle: '', company: '', resumeSnapshot: {},
      applyMsg: '', certsSelected: [], expSelected: '', status: 'pending',
      publisherId: applyPublisherOf(record.jobId),
      ts: Date.now(), updatedAt: Date.now()
    }, record);
    if (!item.publisherId && item.jobId) item.publisherId = applyPublisherOf(item.jobId);
    var existIdx = s.items.findIndex(function (i) {
      /* 去重键 = 岗位 + 投递人姓名：不同求职者可投同一岗位；同一人重复投递同岗位则覆盖（防重投） */
      var n1 = (i.resumeSnapshot && i.resumeSnapshot.name) || '';
      var n2 = (item.resumeSnapshot && item.resumeSnapshot.name) || '';
      return i.jobId === item.jobId && n1 === n2;
    });
    if (existIdx >= 0) {
      item.id = s.items[existIdx].id;
      item.ts = s.items[existIdx].ts;
      s.items[existIdx] = item;
    } else {
      s.items.unshift(item);
    }
    this.write(s);
    return item;
  };
  ApplyStore.list = function () { return this.read().items; };
  /* 按岗位聚合投递（企业侧"我的招聘"使用） */
  ApplyStore.listByJob = function (jobId) {
    return this.read().items.filter(function (i) { return String(i.jobId) === String(jobId); });
  };
  /* 按发布者聚合投递（企业侧收简历）；旧数据无 publisherId 时惰性反查回填 */
  ApplyStore.byPublisher = function (uid) {
    var s = this.read();
    var dirty = false;
    var out = [];
    s.items.forEach(function (i) {
      var pid = i.publisherId;
      if (!pid && i.jobId) { pid = applyPublisherOf(i.jobId); if (pid) { i.publisherId = pid; dirty = true; } }
      if (pid === uid) out.push(i);
    });
    if (dirty) this.write(s);
    return out;
  };
  ApplyStore.byJob = function (jobId) {
    return this.read().items.find(function (i) { return i.jobId === jobId; }) || null;
  };
  ApplyStore.hasApplied = function (jobId) {
    return !!this.byJob(jobId);
  };
  ApplyStore.updateStatus = function (id, status) {
    var s = this.read();
    s.items.forEach(function (i) { if (i.id === id) { i.status = status; i.updatedAt = Date.now(); } });
    this.write(s);
  };
  ApplyStore.remove = function (id) {
    var s = this.read();
    s.items = s.items.filter(function (i) { return i.id !== id; });
    this.write(s);
  };

  /* 迁移旧 engchain-publish 孤岛键中的发布记录 → SupplyStore（Step 6，幂等） */
  (function migrateOldPublishRecords() {
    try {
      var old = JSON.parse(LS.getItem('engchain-publish') || 'null');
      if (old && old.records && old.records.length) {
        var s = SupplyStore.read();
        old.records.forEach(function (r) {
          if (!s.items.find(function (x) { return x.id === r.id; })) {
            var amount = r.price ? (r.price + (r.unit ? ' ' + r.unit : '')) : '';
            s.items.push(Object.assign({
              id: r.id, status: r.status === 'active' ? 'active' : (r.status === 'review' ? 'pending_review' : 'rejected'),
              ts: Date.now(), title: r.title || '未命名信息', cat: r.category || '材料',
              dir: r.role || 'demand', company: r.company || '', location: r.location || '',
              amount: amount, publisher: 'u1', source: 'migrated_publish',
              sub: r.subType || '', unit: r.unit || '', qty: r.qty || '', price: r.price || '',
              spec: r.spec || '', delivery: r.delivery || '', qualification: r.qualification || '',
              tags: r.tags || [], desc: r.description || '', contact: r.contact || {}, address: r.address || ''
            }));
          }
        });
        SupplyStore.write(s);
      }
    } catch (e) {}
  })();



  /* ---- 服务评价聚合（v3.2）：订单评价回流到服务卡片，形成口碑资产 ---- */
  var SvcRatingStore = makeStore('engchain-svc-ratings', { items: {} }, 'engchain:svc-rating');
  SvcRatingStore.add = function (svcId, score) {
    var s = this.read();
    var r = s.items[svcId] || { count: 0, sum: 0 };
    r.count += 1; r.sum += (Number(score) || 0);
    s.items[svcId] = r;
    this.write(s);
    return r;
  };
  SvcRatingStore.get = function (svcId) {
    var r = this.read().items[svcId];
    if (!r || !r.count) return null;
    return { count: r.count, avg: Math.round((r.sum / r.count) * 10) / 10 };
  };

  /* ---- 服务商信用分（v4.0）：仅取平台内已提交的服务评价均分；履约/订单闭环未接入，恒不计权 ----
     无评价返回 null（不出默认起步分）；评价均分 1–5 归一到 0–100。 */
  function svcCreditOf(sellerId, svcId) {
    var ratingInfo = null;
    if (svcId) {
      var r = SvcRatingStore.get(svcId);
      if (r && r.count > 0) ratingInfo = r;
    } else if (sellerId) {
      /* 服务商综合维度：订单闭环未接入，本期不聚合 */
    }
    if (!ratingInfo) return null;
    var score = Math.round(Math.min(100, (ratingInfo.avg / 5) * 100));
    var level = score >= 90 ? '金牌' : (score >= 75 ? '银牌' : (score >= 60 ? '铜牌' : '观察'));
    return { score: score, rating: ratingInfo, fulfillRate: null, totalOrders: 0, level: level };
  }

  /* =====================================================================
     企业口碑评价（v4.0）：信息解锁订单 → 针对发布企业的五维评价 · 后台审核后展
     - 键 engchain-reviews，事件 engchain:review；items[] 字段见 add()
     - 状态机：pending → approved / rejected（rejected 终态，不可重提、不可二次评价）
     - 聚合：仅 approved 计入企业综合分；五维等权；样本门槛灰态由 UI 层按 count 判定
     - 依赖：window.MOCK（企业/信息快照反查）；当前用户由调用方传入 reviewerId
     ===================================================================== */
  var REVIEW_DIMS = [
    { key: 'truth', label: '信息真实度' },
    { key: 'response', label: '响应及时性' },
    { key: 'professional', label: '沟通专业度' },
    { key: 'price', label: '条件合理性' },
    { key: 'willingness', label: '配合意愿' }
  ];
  var REVIEW_TAGS = {
    positive: ['信息真实', '回复及时', '沟通专业', '报价透明', '资质齐全', '配合度高'],
    negative: ['信息有出入', '回复较慢', '报价偏高', '沟通费劲', '诚意不足']
  };
  var REVIEW_LEGAL = { pending: ['approved', 'rejected'], approved: [], rejected: [] };
  var REVIEW_TAG_MAX = 3;

  var ReviewStore = makeStore('engchain-reviews', { items: [] }, 'engchain:review');

  function rvRound1(x) { return Math.round(x * 10) / 10; }
  function rvMean(arr) { if (!arr.length) return 0; return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length; }
  function rvItemScore(dims) {
    if (!dims) return 0;
    var vals = REVIEW_DIMS.map(function (d) { return Number(dims[d.key]) || 0; });
    return rvRound1(rvMean(vals));
  }

  /* 首次播种：三态演示种子（方案 A mock 演示；真实环境由后端评价数据替换）。
     approved 挂 c-znzx 凑足样本门槛演示综合分；pending 仅提交本人可见，rejected 前台一律不展示（数据保留供后台审核留痕）。 */
  (function seedReviews() {
    try {
      var cur = ReviewStore.read();
      var SEED_VER = 4;  /* 三次补播：c-ynjc 区域代理招商详情页评价 3→6 条；旧缓存按版本重播种子，保留本地自提评价 */
      if (cur && Array.isArray(cur.items) && cur.items.length && cur.seedVer === SEED_VER) return;
      var now = Date.now(), DAY = 864e5, HOUR = 3600e3;
      function companyName(cid) { var c = window.MOCK && MOCK.companyById(cid); return (c && c.name) || ''; }
      function supplyTitle(sid) { var r = (window.MOCK && (MOCK.listingById(sid) || MOCK.supplyById(sid))) || null; return (r && (r.title || r.name)) || ''; }
      function mk(over) {
        return {
          id: over.id, orderId: over.orderId || '', reviewerId: over.reviewerId || '', reviewerName: over.reviewerName || '',
          companyId: over.companyId || '', companyName: companyName(over.companyId),
          supplyId: over.supplyId || '', bizKey: over.bizKey || '', srcTitle: supplyTitle(over.supplyId), srcPath: over.srcPath || '',
          dims: over.dims, score: rvItemScore(over.dims), tags: over.tags || [], comment: over.comment || '',
          status: over.status, rejectReason: over.rejectReason || '',
          createdAt: over.ts || now, reviewedAt: over.reviewedAt || 0, reviewer: over.reviewer || '',
          timeline: over.timeline || []
        };
      }
      var items = [
        mk({ id: 'RV-SEED-001', reviewerId: 'u2', reviewerName: '李雅', companyId: 'c-znzx', supplyId: 'a1', bizKey: 'agency', status: 'approved', ts: now - 6 * DAY,
          dims: { truth: 5, response: 5, professional: 5, price: 4, willingness: 5 }, tags: ['信息真实', '回复及时', '沟通专业'],
          comment: '资质升级的材料清单讲得很细，对接人专业，报价一价全包没有隐形收费。',
          reviewedAt: now - 6 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-002', reviewerId: 'u3', reviewerName: '王强', companyId: 'c-znzx', supplyId: 'a2', bizKey: 'agency', status: 'approved', ts: now - 4 * DAY,
          dims: { truth: 5, response: 4, professional: 5, price: 5, willingness: 4 }, tags: ['报价透明', '配合度高'],
          comment: '工商注册一条龙跟进及时，周期把控到位。',
          reviewedAt: now - 4 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-003', reviewerId: 'u5', reviewerName: '赵磊', companyId: 'c-znzx', supplyId: 'a1', bizKey: 'agency', status: 'approved', ts: now - 2 * DAY,
          dims: { truth: 4, response: 5, professional: 4, price: 4, willingness: 5 }, tags: ['回复及时', '配合度高'],
          comment: '沟通顺畅，后续有合作还会对接。',
          reviewedAt: now - 2 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 2 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 2 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-004', reviewerId: 'u6', reviewerName: '刘洋', companyId: 'c-znzx', supplyId: 'a3', bizKey: 'agency', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 5, response: 5, professional: 4, price: 5, willingness: 5 }, tags: ['回复及时', '资质齐全'],
          comment: '安许新办材料一次讲清，中途补件也及时提醒，加急通道确实比预期快，证照下来后还帮忙核对了有效期。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-005', reviewerId: 'u4', reviewerName: '张敏', companyId: 'c-znzx', supplyId: 'a4', bizKey: 'agency', status: 'approved', ts: now - 4 * DAY,
          dims: { truth: 3, response: 3, professional: 4, price: 3, willingness: 3 }, tags: ['报价偏高', '回复较慢'],
          comment: '资质分立流程本身没问题，但报价比别家高，中间有两天没及时回消息，催了一次才跟进。',
          reviewedAt: now - 4 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-006', reviewerId: 'u8', reviewerName: '周航', companyId: 'c-znzx', supplyId: 'a5', bizKey: 'agency', status: 'approved', ts: now - 3 * DAY,
          dims: { truth: 5, response: 4, professional: 5, price: 4, willingness: 5 }, tags: ['报价透明', '配合度高'],
          comment: '',
          reviewedAt: now - 3 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 3 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 3 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-007', reviewerId: 'u9', reviewerName: '孙小美', companyId: 'c-znzx', supplyId: 'a6', bizKey: 'agency', status: 'approved', ts: now - 1 * DAY,
          dims: { truth: 4, response: 5, professional: 4, price: 4, willingness: 4 }, tags: ['沟通专业', '回复及时'],
          comment: '结算审核对接得比较细，疑问都给了依据，过程节点有同步，整体省心。',
          reviewedAt: now - 1 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 1 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 1 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-101', reviewerId: 'u1', reviewerName: '陈建国', companyId: 'c-znzx', supplyId: 'a1', bizKey: 'agency', status: 'pending', ts: now - 3 * HOUR,
          dims: { truth: 5, response: 4, professional: 5, price: 4, willingness: 5 }, tags: ['信息真实'], comment: '（演示待审核评价）',
          timeline: [{ k: 'submit', ts: now - 3 * HOUR, title: '评价提交' }] }),
        mk({ id: 'RV-SEED-102', reviewerId: 'u1', reviewerName: '陈建国', companyId: 'c-cdrj', supplyId: 'fc2', bizKey: 'franchise', status: 'rejected', ts: now - 5 * DAY,
          dims: { truth: 2, response: 3, professional: 3, price: 2, willingness: 3 }, tags: ['信息有出入'], comment: '（演示被驳回评价）',
          rejectReason: '评价内容含联系方式/站外引流信息，按规则不予展示。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'reject', ts: now - 5 * DAY, title: '审核驳回', desc: '评价内容含站外引流信息' }] }),
        /* —— c-gzlw 贵州劳务：完整档（4 条 approved，labor/franchise 板块样例）—— */
        mk({ id: 'RV-SEED-010', reviewerId: 'u23', reviewerName: '马国栋', companyId: 'c-gzlw', supplyId: '1004', bizKey: 'labor', status: 'approved', ts: now - 7 * DAY,
          dims: { truth: 5, response: 4, professional: 5, price: 4, willingness: 5 }, tags: ['配合度高', '信息真实'],
          comment: '钢筋木工班组按期进场，人数和技术水平跟发布的一致，现场配合调度，工序衔接没掉链子。',
          reviewedAt: now - 7 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 7 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 7 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-011', reviewerId: 'u17', reviewerName: '何伟', companyId: 'c-gzlw', supplyId: '1013', bizKey: 'labor', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 4, response: 5, professional: 4, price: 4, willingness: 4 }, tags: ['回复及时'],
          comment: '水电班组持证齐全，进场前沟通需求响应很快。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-012', reviewerId: 'u18', reviewerName: '罗成', companyId: 'c-gzlw', supplyId: 'w2', bizKey: 'labor', status: 'approved', ts: now - 3 * DAY,
          dims: { truth: 3, response: 3, professional: 3, price: 4, willingness: 3 }, tags: ['报价偏高'],
          comment: '防水班组活还行，但人工单价略高于周边行情，议价空间不大。',
          reviewedAt: now - 3 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 3 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 3 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-013', reviewerId: 'u19', reviewerName: '杨敏', companyId: 'c-gzlw', supplyId: 'fc3', bizKey: 'franchise', status: 'approved', ts: now - 2 * DAY,
          dims: { truth: 4, response: 4, professional: 5, price: 4, willingness: 4 }, tags: ['沟通专业', '资质齐全'],
          comment: '',
          reviewedAt: now - 2 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 2 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 2 * DAY, title: '审核通过' }] }),
        /* —— c-cdrj 成都润锦：灰态档（2 条 approved；另保留 1 条 rejected 仅本人可见，不计分）—— */
        mk({ id: 'RV-SEED-020', reviewerId: 'u20', reviewerName: '周磊', companyId: 'c-cdrj', supplyId: 'fc2', bizKey: 'franchise', status: 'approved', ts: now - 6 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 4, willingness: 4 }, tags: ['资质齐全', '配合度高'],
          comment: '加盟对接时资质台账给得齐全，前期答疑比较耐心，后续落地还在跟进。',
          reviewedAt: now - 6 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-021', reviewerId: 'u21', reviewerName: '郑凯', companyId: 'c-cdrj', supplyId: 't1', bizKey: 'trade', status: 'approved', ts: now - 2 * DAY,
          dims: { truth: 4, response: 3, professional: 4, price: 3, willingness: 4 }, tags: ['信息真实'],
          comment: '标的公司工商、税务情况与介绍基本相符，尽调资料提供及时。',
          reviewedAt: now - 2 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 2 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 2 * DAY, title: '审核通过' }] }),
        /* —— c-bszx 标筑标书：灰态档（1 条 approved）—— */
        mk({ id: 'RV-SEED-030', reviewerId: 'u22', reviewerName: '冯涛', companyId: 'c-bszx', supplyId: 'a8', bizKey: 'agency', status: 'approved', ts: now - 4 * DAY,
          dims: { truth: 5, response: 5, professional: 4, price: 5, willingness: 4 }, tags: ['沟通专业', '回复及时'],
          comment: '标书编制思路清晰，废标点提前列了清单，电子标 CA 办理也一并跟进，交稿时间准。',
          reviewedAt: now - 4 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }] }),
        /* —— c-znzjs 四川中建建设：完整档（4 条 approved；招聘 + 运输 + 加盟）—— */
        mk({ id: 'RV-SEED-031', reviewerId: 'u11', reviewerName: '周文杰', companyId: 'c-znzjs', supplyId: 'p1', bizKey: 'personnel', status: 'approved', ts: now - 9 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 4, willingness: 5 }, tags: ['信息真实', '配合度高'],
          comment: '岗位描述和实际岗位一致，企业人事回复及时，证书合作条件沟通清楚，唯一社保也能配合。',
          reviewedAt: now - 9 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 9 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 9 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-032', reviewerId: 'u12', reviewerName: '林海涛', companyId: 'c-znzjs', supplyId: 'p14', bizKey: 'personnel', status: 'approved', ts: now - 7 * DAY,
          dims: { truth: 4, response: 5, professional: 4, price: 4, willingness: 4 }, tags: ['回复及时', '沟通专业'],
          comment: '沟通顺畅，注册流程有人协助跟进，薪酬待遇和发布信息相符。',
          reviewedAt: now - 7 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 7 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 7 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-033', reviewerId: 'u13', reviewerName: '黄志强', companyId: 'c-znzjs', supplyId: '1014', bizKey: 'transport', status: 'approved', ts: now - 6 * DAY,
          dims: { truth: 5, response: 4, professional: 5, price: 4, willingness: 5 }, tags: ['信息真实', '资质齐全'],
          comment: '车队调度响应快，车辆和运力跟发布的一致，砂石运输按点送达，配合度不错。',
          reviewedAt: now - 6 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-034', reviewerId: 'u14', reviewerName: '徐建华', companyId: 'c-znzjs', supplyId: 'fc1', bizKey: 'franchise', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 3, willingness: 4 }, tags: ['报价透明', '沟通专业'],
          comment: '加盟条件和扶持政策讲得透明，资质台账齐全，前期答疑耐心，后续落地还在跟进。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        /* —— c-ynjc 云南建材科技：完整档（6 条 approved；材料 + 加盟 + 招聘 + 区域代理招商）—— */
        mk({ id: 'RV-SEED-035', reviewerId: 'u15', reviewerName: '罗建平', companyId: 'c-ynjc', supplyId: '1006', bizKey: 'material', status: 'approved', ts: now - 8 * DAY,
          dims: { truth: 5, response: 4, professional: 4, price: 4, willingness: 5 }, tags: ['信息真实', '配合度高'],
          comment: '保温材料规格和检测报告齐全，厂家直发到货及时，质量符合标准。',
          reviewedAt: now - 8 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 8 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 8 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-036', reviewerId: 'u16', reviewerName: '唐国强', companyId: 'c-ynjc', supplyId: 'fc4', bizKey: 'franchise', status: 'approved', ts: now - 6 * DAY,
          dims: { truth: 4, response: 4, professional: 5, price: 4, willingness: 4 }, tags: ['资质齐全', '沟通专业'],
          comment: '公路工程资质情况核实无误，合作模式讲解清楚，区域名额划分透明。',
          reviewedAt: now - 6 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-037', reviewerId: 'u17', reviewerName: '冯小军', companyId: 'c-ynjc', supplyId: 'p5', bizKey: 'personnel', status: 'approved', ts: now - 4 * DAY,
          dims: { truth: 4, response: 3, professional: 4, price: 4, willingness: 4 }, tags: ['回复及时'],
          comment: '岗位需求明确，企业对驻场安全工程师的职责讲得清楚，待遇面议后达成一致。',
          reviewedAt: now - 4 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-051', reviewerId: 'u31', reviewerName: '周志明', companyId: 'c-ynjc', supplyId: 'f1', bizKey: 'franchise', status: 'approved', ts: now - 7 * DAY,
          dims: { truth: 5, response: 4, professional: 4, price: 4, willingness: 5 }, tags: ['信息真实', '资质齐全', '配合度高'],
          comment: '专门到昆明厂区看了生产线和防火检测中心，A级防火板的检测报告齐全，样板和大货一致；区域保护和首批铺货政策讲得很清楚，没有含糊其辞。',
          reviewedAt: now - 7 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 7 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 7 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-052', reviewerId: 'u32', reviewerName: '吴桂芬', companyId: 'c-ynjc', supplyId: 'f1', bizKey: 'franchise', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 4, response: 4, professional: 5, price: 4, willingness: 4 }, tags: ['沟通专业', '报价透明'],
          comment: '在贵州做保温工程渠道多年，厂家直供价和代理折扣算得明白，驻店培训、样块和宣传物料支持都写进了协议，加盟条件公开透明。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-053', reviewerId: 'u33', reviewerName: '郑德华', companyId: 'c-ynjc', supplyId: 'f1', bizKey: 'franchise', status: 'approved', ts: now - 2 * DAY,
          dims: { truth: 4, response: 3, professional: 4, price: 3, willingness: 4 }, tags: ['回复及时', '报价偏高'],
          comment: '产品资质和防火认证都没问题，厂家响应也快；就是首批铺货金额不低、议价空间有限，打算再观察一下本地市场销量，再决定签约。',
          reviewedAt: now - 2 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 2 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 2 * DAY, title: '审核通过' }] }),
        /* —— c-sczl 四川租赁：完整档（3 条 approved；设备租赁 + 招聘）—— */
        mk({ id: 'RV-SEED-038', reviewerId: 'u18', reviewerName: '曾德明', companyId: 'c-sczl', supplyId: '1003', bizKey: 'equipment', status: 'approved', ts: now - 10 * DAY,
          dims: { truth: 5, response: 4, professional: 5, price: 4, willingness: 5 }, tags: ['信息真实', '资质齐全'],
          comment: '脚手架库存充足，租赁手续规范，设备成色和描述一致，进退场配合及时。',
          reviewedAt: now - 10 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 10 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 10 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-039', reviewerId: 'u19', reviewerName: '彭勇', companyId: 'c-sczl', supplyId: '1012', bizKey: 'equipment', status: 'approved', ts: now - 7 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 4, willingness: 4 }, tags: ['报价透明', '配合度高'],
          comment: '塔吊租赁报价明细清楚，司机配备到位，整机状态良好，租期安排灵活。',
          reviewedAt: now - 7 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 7 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 7 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-040', reviewerId: 'u20', reviewerName: '蒋丽', companyId: 'c-sczl', supplyId: 'p10', bizKey: 'personnel', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 4, response: 5, professional: 4, price: 4, willingness: 4 }, tags: ['回复及时', '沟通专业'],
          comment: '机电项目岗位对接顺畅，企业资质和项目情况如实介绍，注册配合度高。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        /* —— c-cdrj 成都润锦：补 1 条凑足完整档（现有 2 条 → 3 条 approved）—— */
        mk({ id: 'RV-SEED-041', reviewerId: 'u21', reviewerName: '邓辉', companyId: 'c-cdrj', supplyId: 't2', bizKey: 'trade', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 3, willingness: 4 }, tags: ['信息真实'],
          comment: '标的公司资质、债务情况与介绍基本相符，尽调资料提供及时，转让流程讲解清楚。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        /* —— c-gycj 贵阳城建：灰态档（2 条 approved，招聘）—— */
        mk({ id: 'RV-SEED-042', reviewerId: 'u22', reviewerName: '曹阳', companyId: 'c-gycj', supplyId: 'p2', bizKey: 'personnel', status: 'approved', ts: now - 6 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 4, willingness: 4 }, tags: ['沟通专业'],
          comment: '监理岗位需求沟通清楚，证书合作条件明确，企业回复较及时。',
          reviewedAt: now - 6 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-043', reviewerId: 'u23', reviewerName: '谢明', companyId: 'c-gycj', supplyId: 'p12', bizKey: 'personnel', status: 'approved', ts: now - 3 * DAY,
          dims: { truth: 3, response: 4, professional: 3, price: 3, willingness: 4 }, tags: ['配合度高'],
          comment: '勘察项目岗位介绍属实，入职流程有人对接，待遇和预期基本一致。',
          reviewedAt: now - 3 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 3 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 3 * DAY, title: '审核通过' }] }),
        /* —— c-cqjs 重庆×建设：灰态档（1 条 approved，需求侧采购）—— */
        mk({ id: 'RV-SEED-044', reviewerId: 'u24', reviewerName: '韩雪', companyId: 'c-cqjs', supplyId: '1002', bizKey: 'material', status: 'approved', ts: now - 8 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 4, willingness: 4 }, tags: ['信息真实'],
          comment: '采购需求和规格要求描述清楚，对接响应及时，询价流程规范。',
          reviewedAt: now - 8 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 8 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 8 * DAY, title: '审核通过' }] }),
        /* —— c-sxzy 陕西置业：灰态档（1 条 approved，需求侧租赁）—— */
        mk({ id: 'RV-SEED-045', reviewerId: 'u25', reviewerName: '杨光', companyId: 'c-sxzy', supplyId: '1005', bizKey: 'equipment', status: 'approved', ts: now - 4 * DAY,
          dims: { truth: 3, response: 3, professional: 3, price: 3, willingness: 3 }, tags: ['报价偏高'],
          comment: '设备租赁需求匹配度尚可，报价略高于周边行情，议价空间不大。',
          reviewedAt: now - 4 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }] }),
        /* —— 单条目企业：灰态档（各 1 条 approved，供应/服务商）—— */
        mk({ id: 'RV-SEED-046', reviewerId: 'u26', reviewerName: '侯军', companyId: 'c-hnjq', supplyId: '1008', bizKey: 'equipment', status: 'approved', ts: now - 9 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 4, willingness: 5 }, tags: ['配合度高', '信息真实'],
          comment: '工程机械台班出租响应快，设备状态良好，司机操作熟练，按台班结算清晰。',
          reviewedAt: now - 9 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 9 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 9 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-047', reviewerId: 'u27', reviewerName: '沈琳', companyId: 'c-scjc', supplyId: '1009', bizKey: 'material', status: 'approved', ts: now - 7 * DAY,
          dims: { truth: 5, response: 4, professional: 4, price: 4, willingness: 4 }, tags: ['资质齐全', '信息真实'],
          comment: '水泥散装供应稳定，出厂合格证和检测报告齐全，厂家直发到货及时。',
          reviewedAt: now - 7 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 7 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 7 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-048', reviewerId: 'u28', reviewerName: '邹凯', companyId: 'c-jcjc', supplyId: 'a10', bizKey: 'agency', status: 'approved', ts: now - 5 * DAY,
          dims: { truth: 4, response: 5, professional: 4, price: 4, willingness: 5 }, tags: ['回复及时', '资质齐全'],
          comment: '检测机构资质齐全，见证取样安排及时，CMA 报告出具规范，对接顺畅。',
          reviewedAt: now - 5 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 5 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-049', reviewerId: 'u29', reviewerName: '董倩', companyId: 'c-bxjj', supplyId: 'a11', bizKey: 'agency', status: 'approved', ts: now - 6 * DAY,
          dims: { truth: 4, response: 4, professional: 4, price: 3, willingness: 4 }, tags: ['报价透明'],
          comment: '建工意外险和雇主责任险方案讲解清楚，保费报价透明，保单出单及时。',
          reviewedAt: now - 6 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }] }),
        mk({ id: 'RV-SEED-050', reviewerId: 'u30', reviewerName: '袁斌', companyId: 'c-jlzx', supplyId: 'a12', bizKey: 'agency', status: 'approved', ts: now - 4 * DAY,
          dims: { truth: 4, response: 4, professional: 5, price: 4, willingness: 4 }, tags: ['沟通专业', '配合度高'],
          comment: '监理机构专业度高，全过程咨询节点同步及时，驻场监理工程师安排到位。',
          reviewedAt: now - 4 * DAY, reviewer: '风控审核', timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }] })
      ];
      /* 重播种子时保留本地非种子评价（id 前缀 RV-SEED- 之外为用户自行提交） */
      var mine = (cur && Array.isArray(cur.items) ? cur.items : []).filter(function (x) {
        return x && String(x.id).indexOf('RV-SEED-') !== 0;
      });
      ReviewStore.write({ seedVer: SEED_VER, items: items.concat(mine) });
    } catch (e) {}
  })();

  ReviewStore.list = function () { return this.read().items || []; };
  ReviewStore.byId = function (id) { var a = this.list(); for (var i = 0; i < a.length; i++) if (String(a[i].id) === String(id)) return a[i]; return null; };
  ReviewStore.byOrderId = function (orderId) { var a = this.list(); for (var i = 0; i < a.length; i++) if (String(a[i].orderId) === String(orderId)) return a[i]; return null; };
  ReviewStore.byReviewer = function (uid) { return this.list().filter(function (r) { return String(r.reviewerId) === String(uid); }); };
  ReviewStore.byCompany = function (companyId, status) {
    return this.list().filter(function (r) {
      if (String(r.companyId) !== String(companyId)) return false;
      return !status || r.status === status;
    });
  };

  /* 提交评价：Store 层幂等（同 orderId 已有记录直接返回 duplicated）；状态流转只走 approve/reject */
  ReviewStore.add = function (payload) {
    var s = this.read(), p = payload || {}, exist = null;
    for (var i = 0; i < s.items.length; i++) if (String(s.items[i].orderId) === String(p.orderId)) { exist = s.items[i]; break; }
    if (exist) return { record: exist, duplicated: true };
    var dims = p.dims || {};
    var item = {
      id: p.id || ('RV' + Date.now()),
      orderId: p.orderId || '',
      reviewerId: p.reviewerId || '',
      reviewerName: p.reviewerName || '',
      companyId: p.companyId || '',
      companyName: p.companyName || '',
      supplyId: p.supplyId || '',
      bizKey: p.bizKey || '',
      srcTitle: p.srcTitle || '',
      srcPath: p.srcPath || '',
      dims: dims,
      score: rvItemScore(dims),
      tags: (p.tags || []).slice(0, REVIEW_TAG_MAX),
      comment: (p.comment || '').slice(0, 200),
      status: 'pending',
      rejectReason: '',
      createdAt: Date.now(),
      reviewedAt: 0,
      reviewer: '',
      timeline: [{ k: 'submit', ts: Date.now(), title: '评价提交' }]
    };
    s.items.unshift(item);
    this.write(s);
    return { record: item, duplicated: false };
  };

  ReviewStore.approve = function (id, reviewer) {
    var s = this.read(), it = null;
    for (var i = 0; i < s.items.length; i++) if (String(s.items[i].id) === String(id)) { it = s.items[i]; break; }
    if (!it) return null;
    if ((REVIEW_LEGAL[it.status] || []).indexOf('approved') < 0) { console.warn('[Review] 非法迁移 ' + it.status + ' -> approved (' + id + ')'); return null; }
    it.status = 'approved'; it.reviewedAt = Date.now(); it.reviewer = reviewer || '';
    it.timeline.push({ k: 'approve', ts: Date.now(), title: '审核通过' });
    this.write(s); return it;
  };
  ReviewStore.reject = function (id, reason, reviewer) {
    var s = this.read(), it = null;
    for (var i = 0; i < s.items.length; i++) if (String(s.items[i].id) === String(id)) { it = s.items[i]; break; }
    if (!it) return null;
    if ((REVIEW_LEGAL[it.status] || []).indexOf('rejected') < 0) { console.warn('[Review] 非法迁移 ' + it.status + ' -> rejected (' + id + ')'); return null; }
    it.status = 'rejected'; it.rejectReason = reason || ''; it.reviewedAt = Date.now(); it.reviewer = reviewer || '';
    it.timeline.push({ k: 'reject', ts: Date.now(), title: '审核驳回', desc: reason || '' });
    this.write(s); return it;
  };

  /* 企业口碑聚合：仅 approved。返回 { score, dimAvg, count, distribution, recent } */
  ReviewStore.companySummary = function (companyId) {
    var approved = this.byCompany(companyId, 'approved');
    var count = approved.length;
    var empty = { score: 0, dimAvg: {}, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, recent: [] };
    if (!count) return empty;
    var itemScores = approved.map(function (r) { return Number(r.score) || 0; });
    var dimAvg = {};
    REVIEW_DIMS.forEach(function (d) {
      var vals = approved.map(function (r) { return Number((r.dims || {})[d.key]) || 0; });
      dimAvg[d.key] = rvRound1(rvMean(vals));
    });
    var distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    approved.forEach(function (r) { var star = Math.max(1, Math.min(5, Math.round(Number(r.score) || 0))); distribution[star]++; });
    var recent = approved.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    return {
      score: rvRound1(rvMean(itemScores)),
      dimAvg: dimAvg,
      count: count,
      distribution: distribution,
      recent: recent
    };
  };

  /* 由订单/信息记录解析企业归属：companyId 优先 → supplyId 反查 MOCK → 名称快照兜底 */
  ReviewStore.resolveCompany = function (rec) {
    var r = rec || {};
    var cid = r.companyId || '';
    var companyName = r.company || r.companyName || r.publisherName || '';
    if (!cid && r.supplyId && window.MOCK) {
      var sup = MOCK.listingById(r.supplyId) || MOCK.supplyById(r.supplyId);
      if (sup) { cid = sup.companyId || cid; companyName = companyName || sup.company || ''; }
    }
    if (!companyName && cid && window.MOCK) { var c = MOCK.companyById(cid); if (c) companyName = c.name || ''; }
    return { companyId: cid, companyName: companyName };
  };

  ReviewStore.DIMS = REVIEW_DIMS;
  ReviewStore.TAGS = REVIEW_TAGS;
  ReviewStore.TAG_MAX = REVIEW_TAG_MAX;

  /* ---- 破冰期/成熟期模式（v1.2 §10.4；phase: breakin=破冰期 / normal=成熟期） ---- */
  /* ---- 平台规费后台可调配置（2026-11-26）：入驻费 / 认证费 / 年审费。
     默认值回落 MOCK.business.entryTypes / certification；运营在后台改价后写入本 Store 覆盖层，
     取价优先读覆盖，未覆盖回落配置标准价。不留改前快照与操作日志。 */
  var FeeConfigStore = makeStore('engchain-fee-config', { entry: {}, cert: {} }, 'engchain:fee-config');
  FeeConfigStore.entry = function (type) {
    var cfg = (MOCK.business && MOCK.business.entryTypes && MOCK.business.entryTypes[type]) || {};
    var s = (this.read().entry && this.read().entry[type]) || {};
    var fee = typeof s.fee === 'number' ? s.fee : cfg.fee;
    var original = typeof s.original === 'number' ? s.original : (cfg.original != null ? cfg.original : null);
    /* 无"年度订阅"：原价=挂牌 original（较高），划线价=实收 fee（原价划掉、旁标实收）。 */
    return { fee: fee, original: original, label: cfg.label, badge: cfg.badge };
  };
  FeeConfigStore.setEntry = function (type, part) {
    var e = this.read(); e.entry = e.entry || {};
    e.entry[type] = Object.assign({}, e.entry[type], part);
    this.set({ entry: e.entry });
  };
  FeeConfigStore.cert = function () {
    var c = (MOCK.business && MOCK.business.certification) || {};
    var s = this.read().cert || {};
    return {
      enterprise: typeof s.enterprise === 'number' ? s.enterprise : c.enterprise,
      annualReview: typeof s.annualReview === 'number' ? s.annualReview : c.annualReview
    };
  };
  FeeConfigStore.setCert = function (part) {
    var c = this.read(); c.cert = Object.assign({}, c.cert, part);
    this.set({ cert: c.cert });
  };

  /* ---- 每订阅月发布条数基线 · 后台可配覆盖层（engchain-publish-baseline） ----
     各身份档独立数值，层级要求（高→低）：省代 agent ＞ 企业入驻·建筑/服务商 ＞ 企业认证
     ＞ 独立合伙人 partner ＞ 持证个人入驻 professional ＞ 实名个人 verified ＞ 注册/游客＝0。
     后台 dashboard「发布基线」页可逐档调整；未覆盖时回落 DEFAULTS 种子值。 */
  var PublishBaselineStore = makeStore('engchain-publish-baseline', { values: {} }, 'engchain:baseline');
  PublishBaselineStore.DEFAULTS = {
    guest: 0,                 /* 游客：0（表内显示 -） */
    registered: 0,            /* 注册会员：0（表内显示 -） */
    verified: 3,              /* 实名个人 */
    professional: 5,          /* 持证个人入驻 */
    partner: 6,               /* 独立合伙人（独立参数，＞持证） */
    enterprise: 8,            /* 企业认证（＞独立合伙人、＞持证） */
    'resident-construction': 10, /* 企业入驻·建筑（＞企业认证） */
    'resident-agency': 10,      /* 企业入驻·服务商（＞企业认证，与建筑同档） */
    agent: 12                 /* 省代（独立参数，＞建筑/服务商） */
  };
  PublishBaselineStore.get = function (key) {
    var s = this.read().values || {};
    return typeof s[key] === 'number' ? s[key] : (this.DEFAULTS[key] != null ? this.DEFAULTS[key] : 0);
  };
  PublishBaselineStore.all = function () {
    var out = {}, s = this.read().values || {};
    for (var k in this.DEFAULTS) out[k] = typeof s[k] === 'number' ? s[k] : this.DEFAULTS[k];
    return out;
  };
  PublishBaselineStore.setAll = function (part) {
    var v = this.read(); v.values = Object.assign({}, v.values, part || {});
    this.set({ values: v.values });
  };

  /* ---- 解锁积分折扣系数 · 后台可配覆盖层（engchain-credit-discount） ----
     六档系数：会员 vip 0.7 / svip 0.5；入驻建筑 construction 0.8 / 服务商 agency 0.8；独立合伙人 partner 0.8；省代 agent 0.6。
     后台 dashboard「解锁折扣系数」卡可逐档调整；未覆盖回落 DEFAULTS 种子（与 data.js membership 一致）。
     优先级：会员 Active ＞ 省代 agent ＞ 独立合伙人 partner ＞ 入驻取最小；按身份替换、不相乘。
     系数含义：结果价 = 基数 × 系数；基数 = 划线价 original（空回退原价 price）；0 < 系数 ≤ 1，1 = 不打折。 */
  var CreditDiscountStore = makeStore('engchain-credit-discount', { values: {} }, 'engchain:credit-discount');
  CreditDiscountStore.DEFAULTS = {
    vip: 0.7,
    svip: 0.5,
    construction: 0.8,
    agency: 0.8,
    partner: 0.8,
    agent: 0.6
  };
  CreditDiscountStore.get = function (key, seed) {
    var s = this.read().values || {};
    if (typeof s[key] === 'number') return s[key];
    if (typeof seed === 'number') return seed;
    return this.DEFAULTS[key] != null ? this.DEFAULTS[key] : 1;
  };
  CreditDiscountStore.all = function () {
    var out = {}, s = this.read().values || {};
    for (var k in this.DEFAULTS) out[k] = typeof s[k] === 'number' ? s[k] : this.DEFAULTS[k];
    return out;
  };
  CreditDiscountStore.setAll = function (part) {
    var v = this.read(); v.values = Object.assign({}, v.values, part || {});
    this.set({ values: v.values });
  };

  /* ---- 四项自身行为积分赠予金额 · 后台可配覆盖层（engchain-reward-config） ----
     register 注册礼 / realname 实名礼 / entryConstruction 建筑蓝V入驻礼 / entryAgency 服务商金V入驻礼。
     LS 覆盖层优先，未覆盖回落 data.js business.credits.rewards 种子，再回落 DEFAULTS。 */
  var RewardConfigStore = makeStore('engchain-reward-config', { values: {} }, 'engchain:reward-config');
  RewardConfigStore.DEFAULTS = {
    register: 50,
    realname: 100,
    entryConstruction: 500,
    entryAgency: 500
  };
  RewardConfigStore.get = function (key, seed) {
    var s = this.read().values || {};
    if (typeof s[key] === 'number') return s[key];
    if (typeof seed === 'number') return seed;
    return this.DEFAULTS[key] != null ? this.DEFAULTS[key] : 0;
  };
  RewardConfigStore.all = function () {
    var out = {}, s = this.read().values || {};
    for (var k in this.DEFAULTS) out[k] = typeof s[k] === 'number' ? s[k] : this.DEFAULTS[k];
    return out;
  };
  RewardConfigStore.setAll = function (part) {
    var v = this.read(); v.values = Object.assign({}, v.values, part || {});
    this.set({ values: v.values });
  };

  /* ---- 分销返佣配置（engchain-rebate-config） ----
     三档费率（共用一套，基数=该笔人民币实付，充值不计、积分credit单不计现金返佣）：
       personal 基础档   L1 12% / L2 8%
       partner 独立档1#  L1 30% / L2 5%
       agent 独立档2#    同省 L1 50% / 省外 L1 12% / L2 8%
     五来源开关（后台可配，未配置回落 data.js distribution 种子）：
       order      订单成交（原型无订单结算闭环，默认关，纳入枚举待订单模块接入）
       entry      企业入驻付费
       unlock     站内解锁消费（仅人民币实付，积分单不计）
       membership VIP / SVIP 订阅
       tool       单项运营工具（置顶 / 定向推送 / 条数加成）
     层级固定两级：L1 直推 / L2 间推，超过不返；省代同省/省外差异仅作用于 L1，L2 统一 8%。 */
  var RebateConfigStore = makeStore('engchain-rebate-config', {
    tiers: {
      personal: { t1: 12, t2: 8 },
      partner: { t1: 30, t2: 5 },
      agent: { t1: 50, t2: 8, remoteT1: 12 }
    },
    sources: {
      order:      { enabled: false, label: '订单成交' },
      entry:      { enabled: true,  label: '企业入驻付费' },
      unlock:     { enabled: true,  label: '站内解锁消费' },
      membership: { enabled: true,  label: 'VIP/SVIP 订阅' },
      tool:       { enabled: true,  label: '单项运营工具' }
    },
    minWithdraw: 50,
    freezeDays: 1
  }, 'engchain:rebate-config');

  RebateConfigStore.DEFAULTS = {
    tiers: {
      personal: { t1: 12, t2: 8 },
      partner: { t1: 30, t2: 5 },
      agent: { t1: 50, t2: 8, remoteT1: 12 }
    },
    sources: {
      order:      { enabled: false, label: '订单成交' },
      entry:      { enabled: true,  label: '企业入驻付费' },
      unlock:     { enabled: true,  label: '站内解锁消费' },
      membership: { enabled: true,  label: 'VIP/SVIP 订阅' },
      tool:       { enabled: true,  label: '单项运营工具' }
    },
    minWithdraw: 50,
    freezeDays: 1,
    settleNote: '工作日 T+1 到账',
    maxLevel: 2,
    bindWindowHours: 72
  };

  /* data.js MOCK.business.distribution 种子层（LS 未配置、DEFAULTS 兜底前的出厂值） */
  RebateConfigStore._seed = function () {
    try { return (window.MOCK && MOCK.business && MOCK.business.distribution) || {}; }
    catch (e) { return {}; }
  };

  /* 三层合并：data.js 种子 → DEFAULTS → LS 覆盖，返回完整配置 */
  RebateConfigStore.getConfig = function () {
    var s = this.read() || {};
    var seed = this._seed() || {};
    var d = this.DEFAULTS;
    function tier(base, seedTier, lsTier) {
      return Object.assign({}, base, seedTier || {}, lsTier || {});
    }
    return {
      tiers: {
        personal:   tier(d.tiers.personal,   seed.tiers && seed.tiers.personal,   s.tiers && s.tiers.personal),
        partner:    tier(d.tiers.partner,    seed.tiers && seed.tiers.partner,    s.tiers && s.tiers.partner),
        agent:      tier(d.tiers.agent,      seed.tiers && seed.tiers.agent,      s.tiers && s.tiers.agent)
      },
      sources: Object.assign({}, JSON.parse(JSON.stringify(d.sources)), seed.sources || {}, s.sources || {}),
      minWithdraw: (typeof s.minWithdraw === 'number' ? s.minWithdraw : (typeof seed.minWithdraw === 'number' ? seed.minWithdraw : d.minWithdraw)),
      freezeDays:  (typeof s.freezeDays  === 'number' ? s.freezeDays  : (typeof seed.freezeDays  === 'number' ? seed.freezeDays  : d.freezeDays)),
      settleNote:  s.settleNote || seed.settleNote || d.settleNote,
      maxLevel:    (typeof s.maxLevel === 'number' ? s.maxLevel : (typeof seed.maxLevel === 'number' ? seed.maxLevel : d.maxLevel)),
      bindWindowHours: (typeof s.bindWindowHours === 'number' ? s.bindWindowHours : (typeof seed.bindWindowHours === 'number' ? seed.bindWindowHours : d.bindWindowHours))
    };
  };

  /* 取某档费率（LS 覆盖优先，回落默认种子） */
  RebateConfigStore.getTier = function (tier) {
    var c = this.getConfig();
    return (c.tiers && c.tiers[tier]) || { t1: 0, t2: 0, remoteT1: 0 };
  };

  /* 某来源是否启用计佣 */
  RebateConfigStore.sourceEnabled = function (key) {
    var c = this.getConfig();
    return !!(c.sources && c.sources[key] && c.sources[key].enabled);
  };

  RebateConfigStore.setTiers = function (tiers) {
    var s = this.read() || {};
    s.tiers = Object.assign({}, s.tiers, tiers || {});
    this.set(s);
  };

  RebateConfigStore.setSource = function (key, enabled, label) {
    var s = this.read() || {};
    s.sources = s.sources || {};
    s.sources[key] = Object.assign({}, s.sources[key] || {}, { enabled: !!enabled }, label ? { label: label } : {});
    this.set(s);
  };

  RebateConfigStore.setMeta = function (part) {
    var s = this.read() || {};
    if (typeof part.minWithdraw === 'number') s.minWithdraw = part.minWithdraw;
    if (typeof part.freezeDays === 'number') s.freezeDays = part.freezeDays;
    this.set(s);
  };

  window.RebateConfig = RebateConfigStore;

  /* ---- 邀请奖励配置（engchain-referral-reward-config） ----
     被邀人动作(注册/实名/建筑蓝V入驻/服务商金V入驻)→邀请方 L1/L2 结算；
     与被邀人自礼(credits.rewards)、消费返佣(distribution) 三条独立线，配置/数据/入账互不共用。
     三层合并：data.js business.referralReward 种子 → DEFAULTS → LS 覆盖。
     每格规则：mode=base(被邀人该场景自礼积分×pct) / fixed(kind=credits固定积分 | kind=cash固定现金元)。
     积分即时入账不冻结；现金 frozen→T+1 settled→paid；L2 按场景 l2Enabled 单独开关。 */
  var ReferralRewardConfigStore = makeStore('engchain-referral-reward-config', {}, 'engchain:referral-reward-config');
  ReferralRewardConfigStore.DEFAULTS = {
    cashSettle: { freezeDays: 1, settleNote: '工作日 T+1 到账' },
    scenes: {}
  };
  ReferralRewardConfigStore.SCENES = ['register', 'realname', 'entryConstruction', 'entryAgency'];
  ReferralRewardConfigStore._seed = function () {
    try { return (window.MOCK && MOCK.business && MOCK.business.referralReward) || {}; } catch (e) { return {}; }
  };
  ReferralRewardConfigStore._mergeRule = function () {
    var o = {};
    for (var i = 0; i < arguments.length; i++) Object.assign(o, arguments[i] || {});
    return o;
  };
  ReferralRewardConfigStore.getConfig = function () {
    var s = this.read() || {};
    var seed = this._seed() || {};
    var d = this.DEFAULTS;
    var scenes = {};
    this.SCENES.forEach(function (k) {
      var ds = (d.scenes && d.scenes[k]) || {}, ss = (seed.scenes && seed.scenes[k]) || {}, ls = (s.scenes && s.scenes[k]) || {};
      scenes[k] = {
        enabled: ls.enabled !== undefined ? !!ls.enabled : (ss.enabled !== undefined ? !!ss.enabled : ds.enabled !== false),
        l2Enabled: ls.l2Enabled !== undefined ? !!ls.l2Enabled : (ss.l2Enabled !== undefined ? !!ss.l2Enabled : ds.l2Enabled !== false),
        rules: {
          personal: ReferralRewardConfigStore._mergeRule(ds.rules && ds.rules.personal, ss.rules && ss.rules.personal, ls.rules && ls.rules.personal),
          partner:  ReferralRewardConfigStore._mergeRule(ds.rules && ds.rules.partner,  ss.rules && ss.rules.partner,  ls.rules && ls.rules.partner),
          agent:    ReferralRewardConfigStore._mergeRule(ds.rules && ds.rules.agent,    ss.rules && ss.rules.agent,    ls.rules && ls.rules.agent)
        }
      };
    });
    var cashSettle = Object.assign({}, d.cashSettle, seed.cashSettle || {}, s.cashSettle || {});
    return { scenes: scenes, cashSettle: cashSettle };
  };
  ReferralRewardConfigStore.getScene = function (key) { var c = this.getConfig(); return (c.scenes && c.scenes[key]) || null; };
  ReferralRewardConfigStore.sceneEnabled = function (key) { var sc = this.getScene(key); return !!(sc && sc.enabled); };
  ReferralRewardConfigStore.l2Enabled = function (key) { var sc = this.getScene(key); return !!(sc && sc.l2Enabled); };
  /* 取某场景某档某层规则 {mode,pct|kind,value}，无则 null */
  ReferralRewardConfigStore.rule = function (key, tier, level) {
    var sc = this.getScene(key); if (!sc || !sc.rules) return null;
    var t = sc.rules[tier] || {}; return t['l' + level] || null;
  };
  ReferralRewardConfigStore.cashSettle = function () { return this.getConfig().cashSettle; };
  ReferralRewardConfigStore.setScene = function (key, patch) { var s = this.read() || {}; s.scenes = s.scenes || {}; s.scenes[key] = Object.assign({}, s.scenes[key] || {}, patch || {}); this.set(s); };
  ReferralRewardConfigStore.setCashSettle = function (part) { var s = this.read() || {}; s.cashSettle = Object.assign({}, s.cashSettle || {}, part || {}); this.set(s); };
  window.ReferralRewardConfig = ReferralRewardConfigStore;

  /* 邀请奖励防重表（独立于自礼 CreditStore.claimed，不共用）：
     键 = 被邀人uid + 场景 + 层(L1/L2)，仅记录已结算，引擎批次B使用。 */
  var ReferralRewardClaimed = makeStore('engchain-referral-reward-claimed', { claims: {} }, 'engchain:referral-reward-claimed');
  ReferralRewardClaimed.has = function (key) { var s = this.read(); return !!(s.claims && s.claims[key]); };
  ReferralRewardClaimed.mark = function (key) { var s = this.read(); s.claims = s.claims || {}; s.claims[key] = { ts: Date.now() }; this.set(s); };
  window.ReferralRewardClaimed = ReferralRewardClaimed;

  /* ---- 信息发布激励配置（engchain-publish-incentive-config） ----
     营销策略：用户发布信息（简要类 brief / 详细类 detail）曝光量达到后台配置的阶梯门槛，
     触发一次性赠予指定积分 / 现金；每档仅发一次、跨档独立，门槛与奖励标准后台可配。
     结算主体为发布者本人：在「我的发布」页按条目累计曝光达标后入账本人钱包。 */
  var PublishIncentiveConfig = makeStore('engchain-publish-incentive-config', {
    enabled: true, briefEnabled: true, detailEnabled: true, tiers: []
  }, 'engchain:publish-incentive-config');
  PublishIncentiveConfig.DEFAULT_TIERS = [
    { minViews: 100,  credits: 50,  cash: 0,  enabled: true },
    { minViews: 500,  credits: 0,   cash: 5,  enabled: true },
    { minViews: 2000, credits: 200, cash: 10, enabled: true }
  ];
  PublishIncentiveConfig.getConfig = function () {
    var s = this.read() || {};
    var tiers = (Array.isArray(s.tiers) && s.tiers.length) ? s.tiers :
      this.DEFAULT_TIERS.map(function (t) { return Object.assign({}, t); });
    return {
      enabled: s.enabled !== false,
      briefEnabled: s.briefEnabled !== false,
      detailEnabled: s.detailEnabled !== false,
      tiers: tiers.map(function (t, i) {
        return {
          idx: i,
          minViews: Math.max(0, Number(t.minViews) || 0),
          credits: Math.max(0, Number(t.credits) || 0),
          cash: Math.max(0, Number(t.cash) || 0),
          enabled: t.enabled !== false
        };
      })
    };
  };
  PublishIncentiveConfig.setSwitches = function (part) {
    var s = this.read();
    s.enabled = part.enabled != null ? !!part.enabled : s.enabled !== false;
    s.briefEnabled = part.briefEnabled != null ? !!part.briefEnabled : s.briefEnabled !== false;
    s.detailEnabled = part.detailEnabled != null ? !!part.detailEnabled : s.detailEnabled !== false;
    this.set(s);
  };
  PublishIncentiveConfig.setTiers = function (tiers) {
    var s = this.read();
    s.tiers = Array.isArray(tiers) ? tiers : [];
    this.set(s);
  };

  /* 激励引擎：达标判定 + 发奖（积分 CreditStore.add / 现金 BalanceStore.reward）+ 防重 claimed */
  var PUB_INC_CLAIM_KEY = 'engchain-publish-incentive-claimed';
  var PublishIncentive = (function () {
    function claimedStore() {
      try { var r = JSON.parse(localStorage.getItem(PUB_INC_CLAIM_KEY)); if (r && typeof r === 'object') return r; } catch (e) {}
      return {};
    }
    function saveClaimed(r) { try { localStorage.setItem(PUB_INC_CLAIM_KEY, JSON.stringify(r)); } catch (e) {} }
    function meId() {
      var cur = (window.DataBus && DataBus.current) ? DataBus.current() : null;
      return cur ? (cur.id || cur.account || '') : '';
    }
    function owns(it) {
      var uid = meId(); if (!uid || !it) return false;
      return String(it.publisher) === String(uid) || String(it.publisherId) === String(uid) || String(it.owner) === String(uid);
    }
    function levelOf(it) {
      var lv = it.detailLevel || '';
      if (!lv && it.typeKey && window.PUBLISH_TYPES && PUBLISH_TYPES[it.typeKey]) lv = PUBLISH_TYPES[it.typeKey].detailLevel || '';
      return lv === 'brief' ? 'brief' : (lv === 'detail' ? 'detail' : '');
    }
    function participates(it, cfg) {
      if (!cfg.enabled) return false;
      var lv = levelOf(it);
      if (lv === 'brief') return !!cfg.briefEnabled;
      if (lv === 'detail') return !!cfg.detailEnabled;
      return false;
    }
    function isClaimed(itemId, idx, r) { return !!(r[itemId] && r[itemId][idx]); }

    /* 评估单条（须为本人 active 条目）：逐档达标即发，每档仅一次 */
    function evaluateItem(itemId) {
      var cfg = PublishIncentiveConfig.getConfig();
      if (!cfg.enabled) return null;
      var it = window.SupplyStore ? SupplyStore.byId(itemId) : null;
      if (!it || it.status !== 'active') return null;
      if (it.source !== 'user_publish' && it.source !== 'migrated_publish') return null;
      if (!owns(it)) return null;
      if (!participates(it, cfg)) return null;
      var views = Number(it.views) || 0;
      var r = claimedStore();
      var granted = [];
      /* 当前发布者身份分流：agent→团队积分/团队余额；partner→现金进结算池、积分进个人；personal→个人账 */
      var _myAcc = (typeof entryAccess === 'function') ? entryAccess() : {};
      var _myTier = _myAcc.distTier || 'personal';
      cfg.tiers.forEach(function (t) {
        if (!t.enabled || isClaimed(itemId, t.idx, r) || views < t.minViews) return;
        if (t.credits > 0) {
          if (_myTier === 'agent' && typeof TeamAccountStore !== 'undefined') {
            TeamAccountStore.addCredit(t.credits, '信息发布激励 · 浏览量达标', { itemId: itemId, tier: t.idx });
          } else if (window.CreditStore) {
            CreditStore.add(t.credits, '信息发布激励 · 浏览量达标', { type: 'content_incentive', itemId: itemId, tier: t.idx });
          }
        }
        if (t.cash > 0) {
          if (_myTier === 'agent' && typeof TeamAccountStore !== 'undefined') {
            TeamAccountStore.addBalance(t.cash, '信息发布激励 · 浏览量达标', { kind: 'reward', itemId: itemId, tier: t.idx });
          } else if (_myTier === 'partner' && typeof PartnerSettleStore !== 'undefined') {
            PartnerSettleStore.add(t.cash, '信息发布激励 · 浏览量达标', { kind: 'reward', itemId: itemId, tier: t.idx });
          } else if (window.BalanceStore) {
            BalanceStore.reward(t.cash, '信息发布激励 · 浏览量达标', { itemId: itemId, tier: t.idx });
          }
        }
        r[itemId] = r[itemId] || {};
        r[itemId][t.idx] = { ts: Date.now(), views: views, credits: t.credits, cash: t.cash };
        granted.push({ tier: t.idx, minViews: t.minViews, credits: t.credits, cash: t.cash, views: views });
      });
      if (granted.length) saveClaimed(r);
      return { itemId: itemId, views: views, granted: granted };
    }

    /* 结算本人全部 active 条目（我的发布页 onLoad 调用），返回本次发放汇总 */
    function evaluateMine() {
      var out = { granted: [], count: 0 };
      var cfg = PublishIncentiveConfig.getConfig();
      if (!cfg.enabled || !window.SupplyStore) return out;
      SupplyStore.listActive().forEach(function (it) {
        if (!owns(it)) return;
        if (it.source !== 'user_publish' && it.source !== 'migrated_publish') return;
        var res = evaluateItem(it.id);
        if (res && res.granted && res.granted.length) {
          out.granted.push(res);
          out.count += res.granted.length;
        }
      });
      return out;
    }

    /* 供展示：各档 claimed/done/open 与缺口 */
    function progress(itemId) {
      var cfg = PublishIncentiveConfig.getConfig();
      var it = window.SupplyStore ? SupplyStore.byId(itemId) : null;
      var views = it ? (Number(it.views) || 0) : 0;
      var r = claimedStore();
      return cfg.tiers.map(function (t) {
        var claimed = isClaimed(itemId, t.idx, r);
        var done = !claimed && views >= t.minViews;
        return { idx: t.idx, minViews: t.minViews, credits: t.credits, cash: t.cash, enabled: t.enabled,
                 state: claimed ? 'claimed' : (done ? 'done' : 'open'), views: views, gap: Math.max(0, t.minViews - views) };
      });
    }

    return { config: PublishIncentiveConfig, evaluateItem: evaluateItem, evaluateMine: evaluateMine,
             progress: progress, levelOf: levelOf, owns: owns };
  })();

  var ModeStore = makeStore('engchain-mode', { phase: 'breakin' }, 'engchain:mode');
  /* 破冰期截止日（breakin.endAt，含当日 23:59:59）。到期即视为成熟期，即使开关仍停在 breakin，
     避免“限时减免”变成事实上的永久免费；延期只改配置，不改页面。 */
  ModeStore.breakinEndAt = function () {
    var b = (MOCK.business && MOCK.business.breakin) || {};
    return b.endAt || '';
  };
  ModeStore.isBreakIn = function () {
    var b = MOCK.business && MOCK.business.breakin;
    if (!(b && b.enabled && this.read().phase === 'breakin')) return false;
    var end = b.endAt ? new Date(String(b.endAt) + 'T23:59:59').getTime() : 0;
    if (!end || isNaN(end)) return true;
    return Date.now() <= end;
  };
  ModeStore.switch = function (phase) { return this.set({ phase: phase === 'normal' ? 'normal' : 'breakin' }); };
  /* 认证费取价（单一来源）：优先 FeeConfigStore 后台覆盖，回落 certification.enterprise（¥498 首次核验，无划线）。
     破冰期减免已取消，不再有免费提交审核。首年认证费已含当年年审，续审另走 reviewFee。 */
  ModeStore.certFee = function () {
    var c = (window.FeeConfigStore ? FeeConfigStore.cert() : {}) || {};
    var C = (MOCK.business && MOCK.business.certification) || {};
    return typeof c.enterprise === 'number' ? c.enterprise : (typeof C.enterprise === 'number' ? C.enterprise : 498);
  };
  /* 年度年审费：优先 FeeConfigStore 覆盖，回落 certification.annualReview（¥599/年）。与认证费分列账、分别退。 */
  ModeStore.reviewFee = function () {
    var c = (window.FeeConfigStore ? FeeConfigStore.cert() : {}) || {};
    var C = (MOCK.business && MOCK.business.certification) || {};
    return typeof c.annualReview === 'number' ? c.annualReview : (typeof C.annualReview === 'number' ? C.annualReview : 599);
  };

  /* ---- v3.0 五身份叠加推导：返回结构化身份对象 ----
     个人线 personal: none=未认证 / verified=个人认证(实名) / professional=持证个人入驻(资质+简历)
                      / partner=独立合伙人 / full=持证个人入驻+独立合伙人(叠加)
     企业线 enterprise: none=未认证 / verified=企业认证 / resident=企业入驻
     identities[]: 所有拥有的身份标识数组（realname/pro/partner/enterprise/resident）
     partner: 是否拥有独立合伙人身份（布尔，与企业入驻 partner 类型区分）
     entryTypes: 入驻类型数组（支持并行）
     primary 优先级：企业入驻>企业认证>独立合伙人>持证个人入驻>个人认证>游客
     这是全局唯一的身份推导函数，所有页面应调用此函数 */
  var GUEST_IDENTITY = { personal: 'none', partner: false, enterprise: 'none', identities: [], entryTypes: [], isGuest: true, primary: 'guest',
        personalEntryUserType: 'jobseeker', personalEntryResumeComplete: false };
  function deriveIdentity() {
    var a = AuthStore.read();
    var e = EntryStore.read();
    /* [S5] 统一游客判断口径（DataBus.isGuest：loggedIn===false 或 status==='guest'） */
    if (window.DataBus && DataBus.isGuest && DataBus.isGuest()) {
      return GUEST_IDENTITY;
    }
    /* v2 兜底：个别页面未引 databus.js（如 home/all-functions），DataBus 不存在。
       回退读 UI.state 的【显式负信号】loggedIn===false / status==='guest' 判定游客，
       避免空 Store 被默认推导成 registered。全新默认态（无该字段）不视为游客，保持原行为。 */
    if (!window.DataBus || typeof DataBus.isGuest !== 'function') {
      var _st = (window.UI && UI.state) ? UI.state.get() : null;
      if (_st && (_st.loggedIn === false || _st.status === 'guest')) {
        return GUEST_IDENTITY;
      }
    }
    /* 个人线推导 */
    var realnameOk = !!(a.realname && a.realname.ok);
    /* personalEntry 优先（v3.0 新结构），回退 personalQual / qual（兼容旧数据） */
    var pe = a.personalEntry || a.personalQual || a.qual || { ok: false, list: [] };
    /* v3.1：持证个人入驻用户类型与简历完成标记，仅从 personalEntry 读取，旧数据回退默认值 */
    var peUserType = (a.personalEntry && a.personalEntry.userType) ? a.personalEntry.userType : 'jobseeker';
    var peResumeComplete = !!(a.personalEntry && a.personalEntry.resumeComplete);
    var proOk = !!(pe.ok && pe.list && pe.list.length);
    var partnerOk = !!(a.partner && a.partner.ok);
    var personal = 'none';
    if (proOk && partnerOk) personal = 'full';
    else if (partnerOk) personal = 'partner';
    else if (proOk) personal = 'professional';
    else if (realnameOk) personal = 'verified';
    /* identities 数组：列出所有叠加身份 */
    var identities = [];
    if (realnameOk) identities.push('realname');
    if (proOk) identities.push('pro');
    if (partnerOk) identities.push('partner');
    /* 企业线推导 */
    var enterprise = 'none';
    var types = (e.types && e.types.length) ? e.types : (e.type ? [e.type] : []);
    if (types.length && e.active && e.status === 'active') enterprise = 'resident';
    else if (a.enterprise && a.enterprise.ok && a.enterprise.expireAt > Date.now()) enterprise = 'verified';
    if (enterprise === 'verified') identities.push('enterprise');
    if (enterprise === 'resident') identities.push('resident');
    /* 企业多标签分类 entTypes：优先入驻记录 entTypes；旧记录回退 L1 数组（L2/L3 留空，D5 兜底） */
    var entTypes = [];
    if (window.ENTERPRISE_TAXONOMY) entTypes = window.ENTERPRISE_TAXONOMY.entTypesFromEntry(e);
    else if (e.entTypes && e.entTypes.length) entTypes = e.entTypes;
    else entTypes = types.map(function (t) { return { l1: t, l2: '', l3: '' }; });
    /* 主身份（v3.0 优先级：企业入驻>企业认证>独立合伙人>持证个人入驻>个人认证>游客） */
    var primary = 'registered';
    if (enterprise === 'resident') primary = 'resident';
    else if (enterprise === 'verified') primary = 'enterprise';
    else if (partnerOk) primary = 'partner';
    else if (proOk) primary = 'pro';
    else if (realnameOk) primary = 'realname';
    var idy = { personal: personal, partner: partnerOk, enterprise: enterprise, identities: identities, entryTypes: types, entTypes: entTypes, isGuest: false, primary: primary,
      personalEntryUserType: peUserType, personalEntryResumeComplete: peResumeComplete };
    /* [身份对齐 2026-12-05] 透出会员等级 / 代理角色 / 归属区域，供标识、闸口、结算同源读取。
       memberTier：none / vip / svip；agentRole：leader(负责人) / staff(成员)，非代理为 null；
       region：归属省/市，企业入驻取地址，代理取授权省。 */
    idy.memberTier = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : 'none';
    var _ab = agentAccessBits();
    if (_ab.active) idy.agent = _ab;
    idy.agentRole = _ab.active ? 'leader' : null;
    idy.region = {
      province: (_ab.active && _ab.agentProvince) || (e.address && e.address.province) || '',
      city: (e.address && e.address.city) || ''
    };
    return idy;
  }

  /* ---- v3.0 五轨道"成长路径"状态推导（与认证中心 auth.html 同源的唯一权威） ----
     入参可省略，默认读当前 AuthStore/EntryStore；亦可显式传入 auth/entry 快照用于断言。
     返回：
       states  : { realname, 'personal-entry', partner, enterprise, entry }
                 每轨取值 locked(未解锁) / todo(待开通) / review(审核中) / reject(已驳回) / done(已通过)
       notes   : 各轨驳回/提示文案（实名轨恒为空，实名自动核验）
       doneN   : 已点亮轨道数（0–5）
       priority: 当前应引导用户处理的轨道 key——先 reject 后 review；企业线优先于个人线；无则 null
       idy     : 同步计算的 deriveIdentity() 结果（供权益/主身份展示）
     说明：实名为基石且为二要素+活体自动核验通过，业务上只有 todo/done（无 review/reject 写入路径）。 */
  var IDENTITY_STATE_KEYS = ['realname', 'personal-entry', 'partner', 'enterprise', 'entry'];
  var IDENTITY_PRIORITY_ORDER = ['enterprise', 'entry', 'partner', 'personal-entry', 'realname'];
  function deriveIdentityStates(authArg, entryArg) {
    var a = authArg || (window.AuthStore ? AuthStore.read() : {});
    var e = entryArg || (window.EntryStore ? EntryStore.read() : {});
    var now = Date.now();
    var states = {}, notes = {};

    var rnDone = !!(a.realname && a.realname.ok);
    states.realname = rnDone ? 'done' : (a.realname && a.realname.status === 'pending' ? 'review' : 'todo');
    notes.realname = '';

    var pe = a.personalEntry || a.personalQual || a.qual || { ok: false, list: [], status: '', note: '' };
    notes['personal-entry'] = pe.note || '';
    states['personal-entry'] = (function () {
      if (pe.ok && pe.list && pe.list.length) return 'done';
      if (!rnDone) return 'locked';
      if (pe.status === 'pending') return 'review';
      if (!pe.ok && pe.note) return 'reject';
      return 'todo';
    })();

    var pt = a.partner || { ok: false, status: '', note: '' };
    notes.partner = pt.note || '';
    states.partner = (function () {
      if (pt.ok) return 'done';
      if (!rnDone) return 'locked';
      if (pt.status === 'pending') return 'review';
      if (pt.status === 'rejected' || (!pt.ok && pt.note)) return 'reject';
      return 'todo';
    })();

    var ent = a.enterprise || { ok: false, expireAt: 0, status: '', note: '' };
    notes.enterprise = ent.note || '';
    states.enterprise = (function () {
      if (ent.ok && ent.expireAt > now) return 'done';
      if (!rnDone) return 'locked';
      if (ent.status === 'pending') return 'review';
      if (ent.status === 'rejected' || (!ent.ok && ent.note)) return 'reject';
      return 'todo';
    })();

    var types = (e.types && e.types.length) ? e.types : (e.type ? [e.type] : []);
    notes.entry = e.note || '';
    states.entry = (function () {
      if (!rnDone) return 'locked';
      if (types.length && e.active && e.status === 'active') return 'done';
      if (e.status === 'pending' || e.status === 'first_ok') return 'review';
      if (!e.active && e.status === 'rejected') return 'reject';
      return 'todo';
    })();

    var priority = null;
    for (var r = 0; r < IDENTITY_PRIORITY_ORDER.length; r++) {
      if (states[IDENTITY_PRIORITY_ORDER[r]] === 'reject') { priority = IDENTITY_PRIORITY_ORDER[r]; break; }
    }
    if (!priority) {
      for (var v = 0; v < IDENTITY_PRIORITY_ORDER.length; v++) {
        if (states[IDENTITY_PRIORITY_ORDER[v]] === 'review') { priority = IDENTITY_PRIORITY_ORDER[v]; break; }
      }
    }
    var doneN = 0;
    for (var i = 0; i < IDENTITY_STATE_KEYS.length; i++) if (states[IDENTITY_STATE_KEYS[i]] === 'done') doneN++;

    return { states: states, notes: notes, doneN: doneN, priority: priority, idy: deriveIdentity() };
  }

  /* ---- 状态推导：据认证/入驻记录返回当前有效用户状态 id（六级，@deprecated 兼容旧代码） ----
     v2.0：内部调用 deriveIdentity()，返回主身份单值；新代码应直接使用 deriveIdentity() */
  function deriveStatus() {
    return deriveIdentity().primary;
  }

  /* ---- 会员折扣：按入驻类型取积分折扣系数（v2.0 多类型并行取最高折扣） ---- */
  function creditDiscount() {
    var CD = window.CreditDiscountStore || null;
    /* [身份对齐 2026-12-05] 会员按 VIP/SVIP 档位取配置折扣；旧 membershipAnnual（年度解锁会员）已整体废弃，不再兜底。
       折扣系数优先读 CreditDiscountStore 后台覆盖层，未覆盖回落 data.js 种子。 */
    if (window.MemberStore && MemberStore.isActive()) {
      var tier = (typeof MemberStore.tier === 'function') ? MemberStore.tier() : 'none';
      var tierCfg = (MOCK.business.membership && MOCK.business.membership.tiers && MOCK.business.membership.tiers[tier]) || null;
      var seedTier = tierCfg && typeof tierCfg.creditDiscount === 'number' ? tierCfg.creditDiscount : null;
      return CD ? CD.get(tier, seedTier) : (seedTier != null ? seedTier : 1);
    }
    var idy = deriveIdentity();
    /* 省代（省级总代）0.6x 积分折扣，后台可配（回落种子 0.6）；替换不叠加，优先级高于独立合伙人；会员 Active 已在前覆盖 */
    if (agentAccessBits().active) return CD ? CD.get('agent', 0.6) : 0.6;
    /* P3-7：独立合伙人享有 0.8x 积分折扣（推广者激励；后台可配，回落种子 0.8） */
    if (idy.partner && idy.enterprise !== 'resident') return CD ? CD.get('partner', 0.8) : 0.8;
    if (idy.enterprise !== 'resident') return 1;
    var types = idy.entryTypes;
    if (!types.length) return 1;
    var t = (MOCK.business.membership && MOCK.business.membership.types) || [];
    var best = 1;
    for (var i = 0; i < t.length; i++) {
      if (types.indexOf(t[i].id) >= 0) {
        var seedD = typeof t[i].creditDiscount === 'number' ? t[i].creditDiscount : 1;
        var d = CD ? CD.get(t[i].id, seedD) : seedD;
        if (d < best) best = d;
      }
    }
    return best;
  }

  /* ---- M1-2 省级总代资格位只读叠加（D31 并集，不互覆盖；禁止写 entry.types/auth.partner） ----
     优先读 window.AgentStore.bitsFor(当前uid)；模块未加载时回退直读 localStorage 两键；
     缺键 try/catch 回退空位；terminated/revoked/removed 终止态即时失效。
     仅在命中代理身份时返回 active 块，保证 u1/u2/u7/u8/u9 基线用户深相等不受影响。 */
  function agentBitsFromRaw(uid) {
    var out = { isProvinceAgent: false, agentProvince: '', agentQuotaUsed: 0, status: '', orgId: '' };
    try {
      var pa = JSON.parse(LS.getItem('engchain-province-agents') || '[]');
      if (Array.isArray(pa)) pa.forEach(function (a) {
        if (a.uid === uid && (a.status === 'active' || a.status === 'suspended')) {
          out.isProvinceAgent = true; out.agentProvince = a.province || ''; out.status = a.status; out.orgId = a.orgId || '';
        }
      });
    } catch (e) {}
    return out;
  }
  function agentAccessBits() {
    var empty = { active: false };
    try {
      var uid = '';
      if (window.DataBus && typeof DataBus.current === 'function') { var u = DataBus.current(); uid = u ? u.id : ''; }
      if (!uid) return empty;
      var bits = null;
      if (window.AgentStore && typeof AgentStore.bitsFor === 'function') bits = AgentStore.bitsFor(uid);
      else bits = agentBitsFromRaw(uid);
      if (!bits || !bits.isProvinceAgent) return empty;
      return { active: true, isProvinceAgent: !!bits.isProvinceAgent,
        agentProvince: bits.agentProvince || '', agentQuotaUsed: bits.agentQuotaUsed || 0,
        status: bits.status || '', orgId: bits.orgId || '', legacyDistributor: false };
    } catch (e) { return empty; }
  }

  /* ---- 入口门控源：身份+入驻类型 → 专有入口显隐/档位（单一来源，v3.0 五身份叠加） ----
     规则：分销中心对全部注册用户开放，三档 personal 注册12/8 / partner 合伙人30/5 / agent 省代同省50·省外12·二级8（省代优先）；
     服务商 = 入驻类型含 agency 专有；企业认证(verified)、企业入驻·建筑/服务商(resident)均为叠加实名个人的属性分支，并入注册基础档12/8，不另设高档、无额外规则。
     独立合伙人无团队管理（hasTeam=false）；旧企业合伙人 full 档位已随 M4-4 下线摘除。
     profile 宫格 / distribution×3 / agency×2 统一引用本函数，杜绝入口显隐与页面门控错配。 */
  function entryAccess() {
    var idy = deriveIdentity();
    var id = idy.primary;
    var types = idy.entryTypes;
    var isResident = (idy.enterprise === 'resident');
    /* 独立合伙人：拥有 partner 身份即可，与企业认证/企业入驻并行不互斥（与企业入驻 partner 类型区分） */
    var isIndividualPartner = !!(idy.partner && idy.identities.indexOf('partner') >= 0);
    /* 主入驻类型：取数组第一个（兼容旧单值 type） */
    var type = isResident ? (types.length ? types[0] : 'construction') : '';
    /* [v3.1] 分销三档：partner 独立合伙人30/5 / agent 省代省内50·省外12·二级8 / personal 注册用户12/8（企业入驻并入此档） */
    var _ab = agentAccessBits();
    var isAgent = !!(_ab && _ab.active);
    var distTier = 'personal';
    if (isAgent) distTier = 'agent';
    else if (isIndividualPartner) distTier = 'partner';
    /* 企业认证(verified)是叠加在实名个人上的属性分支，无独立档位，并入注册基础档，与持证个人入驻同等放行分销 */
    var isEntVerified = (idy.enterprise === 'verified');
    var dist = isResident || isEntVerified || isIndividualPartner || isAgent;
    var acc = {
      statusId: id,
      identity: idy,
      isResident: isResident,
      isIndividualPartner: isIndividualPartner,
      type: type,
      types: types,
      /* 分销中心：注册用户/企业认证/企业入驻/独立合伙人/省代可见；企业认证与入驻并入 personal 档 */
      dist: dist,
      distTier: distTier,
      distBadge: distTier === 'partner' ? '独立合伙人' : (distTier === 'agent' ? '省代' : '注册用户'),
      /* 工作台归属门控位（只读增补，不改结算档 dist/distTier）：
         partnerWb 独立合伙人工作台准入；standardDist 标准分销中心准入（登录且非合伙人非省代）。 */
      partnerWb: isIndividualPartner,
      standardDist: !isIndividualPartner && !isAgent && !idy.isGuest,
      /* 账户归属只读门控位（不改结算档）：settlePool 合伙人现金结算池；teamAcct 省代团队账户。
         本 teamAcct 仅指省代团队，与企业认证 / 企业入驻等其他主体的组织团队无关。 */
      settlePool: isIndividualPartner,
      teamAcct: isAgent,
      /* 服务商：入驻类型含 agency 即可（多类型并行时也有效） */
      agency: isResident && types.indexOf('agency') >= 0,
      agencyBadge: '金V',
      /* 团队管理：仅企业入驻且类型含 partner 时拥有；独立合伙人无团队管理 */
      hasTeam: isResident && types.indexOf('partner') >= 0
    };
    /* M1-2 叠加资格位（只读，独立布尔并存，不互覆盖既有位；未命中不追加键，保证基线深相等）。
       legacyDistributor=false：兼容旧字段；三档统一经 Rebate 结算，不再以此关闭旧出口。 */
    if (_ab.active) {
      acc.agent = _ab;
      acc.isProvinceAgent = _ab.isProvinceAgent;
      acc.agentProvince = _ab.agentProvince;
      acc.agentQuotaUsed = _ab.agentQuotaUsed;
      acc.legacyDistributor = _ab.legacyDistributor;
    }
    /* 兼容位：isPureAgent = 命中代理资格且无分销资格；新体系省代已纳入 dist，此位通常不命中，仅作旧出口兜底。 */
    acc.isPureAgent = !!(acc.agent && acc.agent.active && !acc.dist);
    return acc;
  }

  /* ---- 发布能力矩阵（v2 叠加身份模型）：按账号实时计算可用品类 ----
     个人侧：实名→材料/设备/劳务(D+S)+资质招商(D)；专业入驻→+求职(S，单独核准)
     企业侧：认证→材料/设备/劳务(D+S)+资质招商(D+S)+招聘(D)+建企买卖(D，非服务商)
             建筑入驻→+建企买卖(S)；服务商入驻→招聘(D)可发、建企买卖(D)不可发、+服务商(S，
             编辑器内由 data-locked 锁定机制控制仅工作台可见)
     return: role==='demand'? 需求侧品类数组 : 供应侧品类数组 */
  function publishableCats(acc, role) {
    var d = [], s = [];
    if (!acc || !acc.identity) return role === 'demand' ? d : s;
    var per = acc.identity.personal || 'none';
    var ent = acc.identity.enterprise || 'none';
    var types = acc.types || [];
    var isAgency = types.indexOf('agency') >= 0;
    var isConst = types.indexOf('construction') >= 0;
    var isEnt = ent === 'verified' || ent === 'resident';
    /* [叠加] 独立合伙人叠加在实名个人之上，纳入实名个人的基础品类（材料/设备/劳务等）；
       求职(s.push('求职'))仍仅持证个人入驻(professional/full)，不随 partner 下放。 */
    var isPer = per === 'verified' || per === 'professional' || per === 'full' || per === 'partner';
    var base = ['材料', '设备', '劳务'];
    if (isPer || isEnt) { d = d.concat(base); s = s.concat(base); }
    if (isPer) d.push('资质招商');
    if (isEnt) {
      d.push('资质招商');
      d.push('招聘'); /* 企业认证/入驻（含建筑、服务商）均可发布招聘岗位、收取简历 */
      if (!isAgency) {
        s.push('资质招商');
        d.push('建企买卖');
      }
      if (isConst) s.push('建企买卖');
    }
    if (per === 'professional' || per === 'full') s.push('求职');
    if (isAgency) s.push('服务商');
    /* 服务商需求侧（找服务商）本期开放：已实名个人/企业均可发代办/担保等需求 */
    if (isPer || isEnt) d.push('服务商');
    return role === 'demand' ? d : s;
  }

  /* ---- [身份对齐 2026-12-05] 统一发布闸口（类型 key 级） ----
     唯一判定源：发布入口、工作台宫格、编辑器拦截均读这里，禁止页面各自推导。
     类型集合与 js/publish-types.js 类目对齐：
       PUB_BRIEF7 简要需求（除人才应聘）/ PUB_TALENT 人才应聘 / PUB_DETAIL8 详细类。
     真值表（已确认口径）：
       游客/注册 none            → 空
       实名 verified 无会员      → BRIEF7
       专业 professional 无会员  → BRIEF7 + TALENT
       叠加 full（pro+partner）   → 继承 professional 基线 BRIEF7 + TALENT
       VIP / SVIP 个人          → DETAIL8 + BRIEF7（TALENT 应聘仅持证个人入驻自带，不随会员解锁）
       企业 verified / resident → BRIEF7 + DETAIL8（人才应聘为个人通道，不对企业开放）
       省代 active              → BRIEF7 + DETAIL8（不含人才应聘 TALENT，个人求职通道不对省代开放；自带基础发布权，月限额=省代10条基线+会员加成+购包额度，身份档取最高不累加） */
  var PUB_BRIEF7 = ['material-demand', 'labor-demand', 'equipment-demand', 'transport-demand', 'franchise-demand', 'trade-demand', 'agency-demand', 'investment-demand', 'investment-supply'];
  var PUB_TALENT = ['talent-supply'];
  var PUB_DETAIL8 = ['material-supply', 'labor-supply', 'equipment-supply', 'transport-supply', 'franchise-supply', 'trade-supply', 'personnel-demand', 'agency-supply'];

  function publishableTypes(idy) {
    idy = idy || (typeof deriveIdentity === 'function' ? deriveIdentity() : {});
    var ent = idy.enterprise || 'none', per = idy.personal || 'none';
    /* 省代：简要类 + 详细类；人才应聘(TALENT)属个人求职通道，省代不开放，不纳入 */
    if (idy.agent && idy.agent.active) return PUB_BRIEF7.concat(PUB_DETAIL8);
    var set = [];
    if (ent === 'verified' || ent === 'resident') set = set.concat(PUB_BRIEF7, PUB_DETAIL8);
    else if (per === 'professional' || per === 'full') set = set.concat(PUB_BRIEF7, PUB_TALENT);
    /* [叠加] 独立合伙人叠加在实名个人之上，继承实名的简要需求发布权（BRIEF7）；
       人才应聘(TALENT)仍属持证个人入驻专属，不随 partner 下放。 */
    else if (per === 'verified' || per === 'partner') set = set.concat(PUB_BRIEF7);
    /* 会员增量：仅叠加详细类八子类型；人才应聘 TALENT 为持证个人入驻身份专属，
       不随 VIP/SVIP 下放（企业线、省代本就不开放个人应聘通道） */
    var tier = idy.memberTier || 'none';
    if (tier === 'vip' || tier === 'svip') {
      set = set.concat(PUB_DETAIL8);
    }
    return set.filter(function (v, i) { return set.indexOf(v) === i; });
  }
  function canPublishType(idy, typeKey) {
    /* 详细类八子类型的准入已移交身份/会员/分销三维矩阵（publish-types.js matrixOk），
       本闸口不再按身份×会员硬编码拦截，放行后由矩阵按 2 级类型逐条判定；
       简要类 BRIEF7 / 人才应聘 TALENT 维持下表真值表。 */
    if (PUB_DETAIL8.indexOf(typeKey) >= 0) return true;
    return publishableTypes(idy).indexOf(typeKey) >= 0;
  }
  function blockReason(idy, typeKey) {
    if (canPublishType(idy, typeKey)) return { ok: true };
    var per = idy.personal || 'none', ent = idy.enterprise || 'none';
    if (per === 'none' && ent === 'none') return { ok: false, reason: '请先登录并完成实名认证后再发布信息', guide: 'realname' };
    if (typeKey === 'talent-supply') return { ok: false, reason: '人才应聘需完成持证个人入驻，购买会员不解锁应聘', guide: 'member' };
    return { ok: false, reason: '当前身份暂不可发布该类型', guide: null };
  }


  /* ---- [FEAT 9.2-1] 增值道具 Store（R6 B端增值道具） ----
     键 engchain-upgrades，结构 { items: [{id, type, targetId, startedAt, expireAt, status}] } */
  var UpgradeStore = makeStore('engchain-upgrades', { items: [], meta: {} }, 'engchain:upgrades');
  UpgradeStore.purchase = function (type, targetId, payMethod) {
    var cfg = (MOCK.business.vendorCommerce && MOCK.business.vendorCommerce.vendorUpgrades && MOCK.business.vendorCommerce.vendorUpgrades[type]) || null;
    if (!cfg || !cfg.enabled) return { error: '该道具未上架' };
    /* [FEAT 9.2-4] 入驻类型权限检查 */
    var idy = (typeof deriveIdentity === 'function') ? deriveIdentity() : {};
    var isIndividualPartner = !!(idy.partner);
    var types = idy.entryTypes || [];
    var allowed = cfg.entryTypes || [];
    var canBuy = false;
    /* 独立合伙人：旧增值道具购买门控（道具随运营包下线，此分支仅保留兼容） */
    var PARTNER_ADDONS = ['topListing', 'saasTools', 'dailyPack', 'digest', 'matchPush', 'toolLead', 'toolReport', 'toolTeam', 'toolPolicy'];
    if (isIndividualPartner && PARTNER_ADDONS.indexOf(type) >= 0) canBuy = true;
    /* 企业入驻：检查 entryTypes 匹配 */
    if (!canBuy) {
      for (var i = 0; i < types.length; i++) {
        if (allowed.indexOf(types[i]) >= 0) { canBuy = true; break; }
      }
    }
    if (!canBuy) return { error: '您的入驻类型暂不支持购买该道具' };
    /* 置顶道具必须指定目标信息（未应用的置顶名额走 applyTop） */
    if (type === 'topListing' && !targetId) return { error: '请先选择要置顶的供需信息' };
    /* 扣减费用（新客礼首购立减） */
    var price = this.effectivePrice(cfg.price || 0);
    var _mg = (MOCK.business.vendorCommerce.vendorUpgrades.marketing) || {};
    var _gd = (_mg.newGift || {}).discount || 0;
    var _remark = '购买' + (cfg.label || type) + (this.newGiftClaimed() ? '' : '（新客礼立减¥' + _gd + '）');
    var _method = payMethod || 'balance';
    if (_method === 'balance') {
      var consumed = BalanceStore.consume(price, 'upgrade', { method: 'balance', remark: _remark });
      if (!consumed) return { error: '余额不足，无法购买' };
    } else {
      /* 微信/支付宝为保底方式，不校验余额；写人民币模拟流水，不计积分账本 */
      var us = BalanceStore.read();
      us.balance = Math.round((us.balance - price) * 100) / 100;
      us.logs.unshift({ type: 'upgrade_sim_pay', amount: -price, method: _method, reason: _remark + '（模拟）', ts: Date.now() });
      us.logs.unshift({ type: 'platform_income', amount: price, method: _method, reason: '道具购买平台收入（模拟）', ts: Date.now() });
      BalanceStore.write(us);
    }
    /* 创建道具记录 */
    var now = Date.now();
    var duration = (cfg.durationDays || 0) * 86400000;
    var item = {
      id: 'UG' + now + Math.floor(Math.random() * 90 + 10),
      type: type,
      targetId: targetId || '',
      startedAt: now,
      expireAt: duration ? now + duration : 0,
      count: cfg.count || 0,
      used: 0,
      status: 'active',
      purchasedAt: now
    };
    var s = this.read();
    s.items.unshift(item);
    this.write(s);
    if (!this.newGiftClaimed()) this.claimNewGift();
    return item;
  };
  /* [FEAT 9.2-1+] 营销层：meta 读写与新客礼状态 */
  UpgradeStore.meta = function () { return this.read().meta || {}; };
  UpgradeStore.newGiftClaimed = function () { return !!(this.meta() && this.meta().newGiftClaimed); };
  UpgradeStore.claimNewGift = function () {
    var s = this.read();
    if (!s.meta) s.meta = {};
    s.meta.newGiftClaimed = true; s.meta.newGiftClaimedAt = Date.now();
    this.write(s);
  };
  /* 新客礼：首次购买立减；返回优惠后的应付价（无优惠则原价） */
  UpgradeStore.effectivePrice = function (price) {
    var vus = (MOCK.business.vendorCommerce && MOCK.business.vendorCommerce.vendorUpgrades) || {};
    var mg = vus.marketing || {};
    if (mg.newGift && mg.newGift.enabled && !this.newGiftClaimed() && price > 0) {
      return Math.max(0, Math.round((price - (mg.newGift.discount || 0)) * 100) / 100);
    }
    return price;
  };
  /* 应用置顶名额：未使用的 topListing 名额 → 指定目标信息，开始置顶计时 */
  UpgradeStore.applyTop = function (itemId, targetId) {
    var s = this.read();
    var hit = null;
    (s.items || []).forEach(function (it) { if (it.id === itemId) hit = it; });
    if (!hit) return { error: '名额不存在' };
    if (hit.type !== 'topListing' || hit.targetId) return { error: '该名额已使用' };
    var vc = (typeof MOCK !== 'undefined' && MOCK.business && MOCK.business.vendorCommerce && MOCK.business.vendorCommerce.vendorUpgrades) || {};
    var cfg = vc.topListing || {};
    if (cfg.enabled === false) return { error: '该道具未上架' };
    var now = Date.now();
    var activeTop = this.listActive();
    for (var i = 0; i < activeTop.length; i++) {
      var t = activeTop[i];
      if (t.type === 'topListing' && t.targetId === targetId) return { error: '该信息已在置顶中' };
    }
    hit.targetId = targetId;
    hit.startedAt = now;
    hit.expireAt = now + (cfg.durationDays || 7) * 86400000;
    this.write(s);
    return hit;
  };
  UpgradeStore.isActive = function (type, targetId) {
    var now = Date.now();
    var items = this.read().items || [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.type !== type || it.status !== 'active') continue;
      /* 未使用名额不视为生效（topListing 空 targetId，待应用） */
      if (it.type === 'topListing' && !it.targetId) continue;
      if (targetId && it.targetId && it.targetId !== targetId) continue;
      if (it.expireAt && it.expireAt <= now) continue;
      return true;
    }
    return false;
  };
  UpgradeStore.listActive = function () {
    var now = Date.now();
    return (this.read().items || []).filter(function (it) {
      if (it.status !== 'active') return false;
      if (it.expireAt && it.expireAt <= now) return false;
      return true;
    });
  };
  UpgradeStore.listAvailable = function () {
    var vus = (MOCK.business.vendorCommerce && MOCK.business.vendorCommerce.vendorUpgrades) || {};
    var idy = (typeof deriveIdentity === 'function') ? deriveIdentity() : {};
    var isIndividualPartner = !!(idy.partner);
    var types = idy.entryTypes || [];
    var out = [];
    Object.keys(vus).forEach(function (key) {
      var cfg = vus[key];
      if (!cfg || !cfg.enabled) return;
      if (key === 'marketing') return; /* 营销配置非道具 */
      var allowed = cfg.entryTypes || [];
      var canBuy = false;
      var PARTNER_ADDONS = ['topListing', 'saasTools', 'dailyPack', 'digest', 'matchPush', 'toolLead', 'toolReport', 'toolTeam', 'toolPolicy'];
      if (isIndividualPartner && PARTNER_ADDONS.indexOf(key) >= 0) canBuy = true;
      if (!canBuy) {
        for (var i = 0; i < types.length; i++) {
          if (allowed.indexOf(types[i]) >= 0) { canBuy = true; break; }
        }
      }
      out.push(Object.assign({}, cfg, { key: key, available: canBuy }));
    });
    return out;
  };
  UpgradeStore.countActiveByType = function (type) {
    return this.listActive().filter(function (it) { return it.type === type; }).length;
  };
  /* 道具配额：usage 已用 / remaining 剩余 / consume 消耗 1 条 */
  UpgradeStore.usage = function (type) {
    var used = 0;
    this.listActive().forEach(function (it) { if (it.type === type) used += (it.used || 0); });
    return used;
  };
  UpgradeStore.remaining = function (type) {
    var rem = 0;
    this.listActive().forEach(function (it) { if (it.type === type) rem += Math.max(0, (it.count || 0) - (it.used || 0)); });
    return rem;
  };
  UpgradeStore.consume = function (type, meta) {
    var now = Date.now();
    var s = this.read();
    var hit = null;
    (s.items || []).forEach(function (it) {
      if (hit) return;
      if (it.type !== type || it.status !== 'active') return;
      if (it.expireAt && it.expireAt <= now) return;
      if ((it.count || 0) - (it.used || 0) <= 0) return;
      hit = it;
    });
    if (!hit) {
      var _lb = ((MOCK.business.vendorCommerce.vendorUpgrades || {})[type] || {}).label || type;
      return { error: '暂无可用' + _lb + '配额' };
    }
    hit.used = (hit.used || 0) + 1;
    this.write(s);
    return { item: hit, used: hit.used, remaining: Math.max(0, (hit.count || 0) - hit.used) };
  };
  /* 到期提醒：返回在 days 天内到期的生效道具 */
  UpgradeStore.expireSoon = function (days) {
    var now = Date.now(), out = [];
    this.listActive().forEach(function (it) {
      if (it.expireAt && it.expireAt - now <= days * 86400000 && it.expireAt > now) out.push(it);
    });
    return out;
  };

  /* ---- 发布订阅月限额 OpsStore（旧运营包订阅/推送/工单已下线，仅保留发布条数记账） ----
     键 engchain-ops；usage.monthPublish 按 T0 起 30 天订阅月切分，跨月清零不结转。
     限额 = 身份基线 dailyBase() + 会员加成 _memberBonus()；加量条数走 ExtraPostStore。 */
  var OpsStore = makeStore('engchain-ops', { byUid: {} }, 'engchain:ops');

  OpsStore._uid = function () {
    try {
      if (window.DataBus && typeof DataBus.current === 'function') { var u = DataBus.current(); return u ? u.id : ''; }
      if (window.UI && UI.currentUserId) return UI.currentUserId();
    } catch (e) {}
    return '';
  };
  OpsStore._ensure = function (s, uid) {
    if (!s.byUid) s.byUid = {};
    var r = s.byUid[uid];
    if (!r) { r = { usage: {} }; s.byUid[uid] = r; }
    if (!r.usage) r.usage = {};
    return r;
  };
  OpsStore.rec = function () {
    var uid = this._uid();
    var s = this.read();
    var r = this._ensure(s, uid);
    return { uid: uid, rec: r, state: s };
  };
  OpsStore._writeRec = function (state, uid, rec) {
    state.byUid[uid] = rec;
    return this.write(state);
  };
  OpsStore._identity = function () {
    try { var u = window.DataBus && DataBus.current ? DataBus.current() : null; return (u && u.identity) || {}; } catch (e) { return {}; }
  };
  /* 身份档互斥、取最高一档（非各档数值累加）；各档数值由 PublishBaselineStore 后台可配，
     默认层级：省代 agent(12) ＞ 企业入驻·建筑/服务商(10) ＞ 企业认证(8) ＞ 独立合伙人(6)
     ＞ 持证个人入驻(5) ＞ 实名个人(3) ＞ 注册/游客(0)。
     会员 VIP+5 / SVIP+10 不在此相加，由 _memberBonus 单独叠加。 */
  OpsStore.dailyBase = function () {
    var idy = this._identity();
    var B = window.PublishBaselineStore;
    var g = function (k) { return B ? B.get(k) : 0; };
    var cand = [];
    if (idy.agent && idy.agent.active) cand.push(g('agent'));                 /* 省代（独立参数） */
    if (idy.enterprise === 'resident') {                                       /* 企业入驻：建筑/服务商分档 */
      var et = idy.entryTypes || [];
      if (et.indexOf('construction') >= 0) cand.push(g('resident-construction'));
      if (et.indexOf('agency') >= 0) cand.push(g('resident-agency'));
      if (!et.length) { cand.push(g('resident-construction')); cand.push(g('resident-agency')); }
    }
    if (idy.enterprise === 'verified') cand.push(g('enterprise'));             /* 企业认证 */
    if (idy.personal === 'professional' || idy.personal === 'full') cand.push(g('professional')); /* 持证个人入驻 */
    if (idy.personal === 'partner' || idy.partner) cand.push(g('partner'));     /* 独立合伙人（独立参数，不再继承） */
    if (idy.personal === 'verified') cand.push(g('verified'));                  /* 实名个人 */
    return cand.length ? Math.max.apply(null, cand) : 0;                        /* 游客/注册未认证＝0 */
  };
  OpsStore._memberBonus = function () {
    try {
      var tier = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : 'none';
      if (tier === 'none') return 0;
      var cfg = (MOCK.business.membership && MOCK.business.membership.tiers && MOCK.business.membership.tiers[tier]) || null;
      return (cfg && cfg.daily) || 0;
    } catch (e) { return 0; }
  };
  OpsStore.dailyLimit = function () {
    return this.dailyBase() + this._memberBonus();
  };
  /* T0 = 首次实名认证通过时刻（realname.ts），终身固定；购买/续费不改变 */
  OpsStore._t0 = function () {
    try {
      var a = (window.AuthStore && AuthStore.read) ? AuthStore.read() : {};
      var rn = a.realname || {};
      return (rn.ok && rn.ts) ? rn.ts : 0;
    } catch (e) { return 0; }
  };
  OpsStore._PERIOD = 30 * 864e5;
  /* 当前订阅月：从 T0 起每 30 天切一段；无 T0（未实名）返回 null */
  OpsStore._period = function () {
    var t0 = this._t0();
    if (!t0) return null;
    var now = Date.now();
    var k = Math.floor((now - t0) / this._PERIOD);
    var start = t0 + k * this._PERIOD;
    return { k: k, start: start, end: start + this._PERIOD };
  };
  /* 当前周期额度记录：periodStart 不匹配即重置为新周期（跨周期自然清零＝不结转） */
  OpsStore._monthRec = function () {
    var r = this.rec().rec;
    if (!r.usage) r.usage = {};
    var p = this._period();
    if (!p) return null;
    var mp = r.usage.monthPublish;
    if (!mp || mp.periodStart !== p.start) { mp = { periodStart: p.start, count: 0, extra: 0 }; r.usage.monthPublish = mp; }
    return mp;
  };
  OpsStore.dailyUsed = function () { var m = this._monthRec(); return m ? (m.count || 0) : 0; };
  OpsStore.extraPool = function () { var m = this._monthRec(); return m ? (m.extra || 0) : 0; };
  /* 加包入账：在当前订阅月额外 +n，不动 T0 与周期时间轴；周期到期随清零、不结转 */
  OpsStore.addExtraPool = function (n) {
    var m = this._monthRec(); if (!m) return;
    m.extra = (m.extra || 0) + (n || 0);
    var r = this.rec(); this._writeRec(r.state, r.uid, r.rec);
  };
  OpsStore.canPublishToday = function () {
    var lim = this.dailyLimit();
    var used = this.dailyUsed();
    var extra = this.extraPool() + (window.ExtraPostStore ? ExtraPostStore.remaining() : 0);
    return { ok: used < lim + extra, limit: lim, used: used, extra: extra };
  };
  OpsStore.consumeDailyPublish = function () {
    var m = this._monthRec(); if (!m) return;
    m.count += 1;
    if (window.ExtraPostStore) ExtraPostStore.consume();
    var r = this.rec(); this._writeRec(r.state, r.uid, r.rec);
  };
  OpsStore.usage = function (key) { return this.rec().rec.usage[key] || 0; };
  /* ---- [FEAT 9.2-3] 供需匹配智能推送 Store ----
     键 engchain-matches，结构 { feed: [...], preferences: {cats, subs, dir, location, notify, updatedAt} }
     v2：匹配池与发现页 mergedList 同源（MOCK.catalog + SupplyStore 活跃条目），
         评分升级为 一级品类/二级细分/方向/地区/认证/热门/新发布 七维；
         preferences 结构向后兼容（旧数据缺字段时按默认值补齐）。 */
  var MatchStore = makeStore('engchain-matches',
    { feed: [], preferences: { cats: [], subs: [], dir: '', location: '', notify: true, updatedAt: 0 } }, 'engchain:matches');

  /* 品类归一：目录内部口径（服务商/加盟/买卖/资质/人才）→ 用户可见标准品类 */
  MatchStore.normCat = function (cat) {
    var m = { '材料':'材料', '设备':'设备', '劳务':'劳务',
      '中介':'服务商', '中介服务':'服务商', '加盟':'资质招商', '资质招商':'资质招商', '招商':'资质招商',
      '买卖':'建企买卖', '建企买卖':'建企买卖', '资质':'招聘', '人才':'求职',
      '招聘':'招聘', '求职':'求职' };
    return m[cat] || cat || '';
  };

  /* 有效方向：机会类（资质招商/建企买卖/招商加盟）按业务语义判定供需侧 */
  MatchStore.effDir = function (item) {
    var d = item.dir || item.type || '';
    if (d === 'supply' || d === 'demand') return d;
    var t = String(item.title || '');
    if (item.bizKey === 'personnel') return 'demand';
    if (item.bizKey === 'talent') return 'supply';
    if (item.bizKey === 'franchise') return 'supply';
    if (item.bizKey === 'trade') return /收购|求购|购买/.test(t) ? 'demand' : 'supply';
    if (d === 'opportunity') return /收购|求购|购买|招聘|急需|需要|发包|采购|急租/.test(t) ? 'demand' : 'supply';
    return 'supply';
  };

  /* 城市归一：city 字段优先，缺失时取 location「·」前段 */
  MatchStore.cityOf = function (item) {
    if (item.city) return String(item.city).split('·')[0];
    if (item.location) return String(item.location).split('·')[0];
    return '';
  };

  /* 匹配池：与发现页 mergedList 同源（MOCK.catalog + SupplyStore 活跃条目），按 id 去重 */
  MatchStore.pool = function () {
    var out = [], seen = {};
    function push(x) {
      if (!x) return;
      var k = String(x.id || '');
      if (k && seen[k]) return;
      if (k) seen[k] = 1;
      out.push(x);
    }
    try { ((window.MOCK && MOCK.catalog) || []).forEach(push); } catch (e) {}
    try { ((window.SupplyStore ? SupplyStore.listActive() : []) || []).forEach(push); } catch (e) {}
    return out;
  };

  /* 七维评分：页面实时预览与 generate 共用同一逻辑 */
  MatchStore.score = function (item, prefs) {
    var p = prefs || {};
    var cats = p.cats || [], subs = p.subs || [], dir = p.dir || '', loc = p.location || '';
    if (!cats.length && !subs.length && !dir && !loc) {
      return { score: 30, hints: [] };
    }
    var s = 0, hints = [];
    var ncat = MatchStore.normCat(item.cat || item.category || '');
    if (cats.length && cats.indexOf(ncat) >= 0) { s += 35; hints.push('品类'); }
    var sub = item.sub || item.subType || '';
    if (subs.length && sub && subs.indexOf(sub) >= 0) { s += 20; hints.push('细分'); }
    var ed = MatchStore.effDir(item);
    if (dir && ed === dir) { s += 15; hints.push('方向'); }
    var c = MatchStore.cityOf(item);
    if (loc && c && (c === loc || String(item.location || '').indexOf(loc) >= 0)) { s += 20; hints.push('地区'); }
    if (item.verified) { s += 5; hints.push('认证'); }
    if (item.hot) { s += 5; hints.push('热门'); }
    if (item.ts) {
      try { if ((Date.now() - Date.parse(item.ts)) / 864e5 <= 7) { s += 5; hints.push('新发布'); } } catch (e) {}
    }
    return { score: Math.min(100, s), hints: hints };
  };

  MatchStore.setPreferences = function (prefs) {
    var merged = Object.assign({}, this.read().preferences, prefs || {});
    merged.updatedAt = Date.now();
    return this.set({ preferences: merged });
  };

  MatchStore.generate = function () {
    var s = this.read();
    var prefs = Object.assign({ cats: [], subs: [], dir: '', location: '', notify: true, updatedAt: 0 }, s.preferences || {});
    var list = MatchStore.pool();
    var scored = list.map(function (item) {
      var r = MatchStore.score(item, prefs);
      return { item: item, score: r.score, hints: r.hints };
    });
    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      var ta = a.item.ts ? (Date.parse(a.item.ts) || 0) : 0;
      var tb = b.item.ts ? (Date.parse(b.item.ts) || 0) : 0;
      return tb - ta;
    });
    var top = scored.slice(0, 10);
    /* 生成 feed（保留已读状态与旧时间戳） */
    var existing = {};
    (s.feed || []).forEach(function (f) { existing[f.sourceId] = f; });
    var now = Date.now();
    var newFeed = top.map(function (x, idx) {
      var src = x.item;
      var eid = src.id || ('M' + idx);
      var old = existing[eid];
      var ed = MatchStore.effDir(src);
      return {
        id: eid,
        type: ed,
        title: src.title || src.cat || '供需信息',
        desc: src.desc || src.sub || '',
        matchScore: x.score,
        sourceId: src.id,
        cat: MatchStore.normCat(src.cat || ''),
        sub: src.sub || '',
        location: src.location || src.city || '',
        effDir: ed,
        hints: x.hints || [],
        verified: !!src.verified,
        hot: !!src.hot,
        ts: old ? old.ts : now,
        read: old ? old.read : false
      };
    });
    this.write({ feed: newFeed, preferences: prefs });
    return newFeed;
  };
  MatchStore.markRead = function (id) {
    var s = this.read();
    (s.feed || []).forEach(function (f) { if (f.id === id) f.read = true; });
    this.write(s);
  };
  MatchStore.listUnread = function () {
    return (this.read().feed || []).filter(function (f) { return !f.read; });
  };
  /* ---- VIP/SVIP 会员订阅：按档位（vip/svip）扣年费/月费，享可发类型范围 + 解锁折扣（VIP 7折 / SVIP 5折），不免费解锁详情 ----
     结构：{ active, tier, billing, startedAt, expireAt, autoRenew, type }
     subscribe()：BalanceStore.consume 扣订阅费；已在有效期内则续费叠加（expireAt 在原到期日上顺延） */
  var MemberStore = makeStore('engchain-member',
    { active: false, tier: 'none', billing: 'year', startedAt: 0, expireAt: 0, autoRenew: false, type: 'none' },
    'engchain:member');
  MemberStore.isActive = function () {
    var s = this.read();
    return !!(s.active && s.expireAt > Date.now());
  };
  /* 当前有效会员等级：none / vip / svip；过期即时回落 none */
  MemberStore.tier = function () {
    if (!this.isActive()) return 'none';
    return this.read().tier || 'none';
  };
  MemberStore.isActiveTier = function (t) { return this.tier() === t; };
  MemberStore._cfg = function (tier) {
    return (MOCK.business.membership && MOCK.business.membership.tiers && MOCK.business.membership.tiers[tier]) || null;
  };
  MemberStore.subscribe = function (tier, billing, payMethod) {
    tier = tier || 'vip';
    billing = billing || 'year';
    var cfg = this._cfg(tier);
    if (!cfg) return { ok: false, reason: 'invalid_tier' };
    var plan = (cfg.billings && cfg.billings[billing]) || cfg.billings.year;
    var price = Math.round((plan.price || 0) * 100) / 100;
    var method = payMethod || 'balance';
    if (window.BalanceStore) {
      if (method === 'balance') {
        if (BalanceStore.available() < price) return { ok: false, reason: 'insufficient_balance' };
        BalanceStore.consume(price, 'membership', { method: 'balance', remark: cfg.label + '订阅' });
      } else {
        /* 微信/支付宝为保底方式，不校验余额；写人民币模拟流水，不计积分账本 */
        var ms = BalanceStore.read();
        ms.balance = Math.round((ms.balance - price) * 100) / 100;
        ms.logs.unshift({ type: 'membership_sim_pay', amount: -price, method: method, reason: cfg.label + '订阅（模拟）', ts: Date.now() });
        ms.logs.unshift({ type: 'platform_income', amount: price, method: method, reason: '会员订阅平台收入（模拟）', ts: Date.now() });
        BalanceStore.write(ms);
      }
    }
    var now = Date.now();
    var s = this.read();
    var base = (s.active && s.expireAt > now) ? s.expireAt : now;
    s.active = true; s.tier = tier; s.billing = billing; s.type = tier; /* type 兼容旧读取路径 */
    if (!s.startedAt) s.startedAt = now;
    s.expireAt = base + plan.days * 864e5;
    this.write(s);
    /* VIP/SVIP 订阅现金返佣（含续费），来源开关关闭时引擎自动跳过；仅人民币实付 */
    if (window.Rebate && Rebate.createFromEvent) {
      try { Rebate.createFromEvent({ sourceType: 'membership', sourceOrderId: 'MB:' + tier + ':' + billing + ':' + now, baseAmount: price }); } catch (e) {}
    }
    return { ok: true, expireAt: s.expireAt, tier: tier, billing: billing };
  };
  MemberStore.renew = function () {
    var s = this.read();
    return this.subscribe(s.tier || 'vip', s.billing || 'year');
  };
  /* 登录时按种子快照恢复演示会员态：无档位或 none 则复位；不扣余额、不写支付流水。
     seed: { tier:'vip'|'svip', billing:'month'|'year' }；天数取自档位配置，可后台调整。 */
  MemberStore.restore = function (seed) {
    if (!seed || !seed.tier || seed.tier === 'none') { this.reset(); return; }
    var cfg = this._cfg(seed.tier);
    var billing = seed.billing || 'year';
    var plan = (cfg && cfg.billings && cfg.billings[billing]) || {};
    var now = Date.now();
    var days = plan.days || 365;
    this.write({ active: true, tier: seed.tier, billing: billing, startedAt: now, expireAt: now + days * 864e5, autoRenew: false, type: seed.tier });
  };

  /* ---- [按条加量SKU] 增加发布数量：100元/条，原价划线后台可配，30天有效到期作废 ----
     键 engchain-extra-posts；items 为购买批次账：{ id, qty, used, boughtAt, expireAt, price, originalPrice, method, status }
     单价固定 pricePer，总价=qty×pricePer，不随数量阶梯；expireAt<=now 作废，剩余=qty-used。 */
  var ExtraPostStore = makeStore('engchain-extra-posts', { items: [] }, 'engchain:extra-posts');
  ExtraPostStore.cfg = function () {
    return ((MOCK.business.membership && MOCK.business.membership.extraPosts) || {});
  };
  ExtraPostStore.priceFor = function (qty) {
    var c = this.cfg(); var unit = (c.pricePer != null) ? c.pricePer : 100;
    return Math.round(unit * (qty || 0) * 100) / 100;
  };
  ExtraPostStore.purchase = function (qty, payMethod) {
    qty = Math.max(1, Math.floor(qty || 1));
    var c = this.cfg();
    var unit = (c.pricePer != null) ? c.pricePer : 100;
    var price = Math.round(unit * qty * 100) / 100;
    var method = payMethod || 'balance';
    if (window.BalanceStore) {
      if (method === 'balance') {
        if (BalanceStore.available() < price) return { ok: false, reason: 'insufficient_balance' };
        BalanceStore.consume(price, 'extra_post', { method: 'balance', remark: '增加发布数量 ×' + qty });
      } else {
        var bs = BalanceStore.read();
        bs.balance = Math.round((bs.balance - price) * 100) / 100;
        bs.logs.unshift({ type: 'extra_post_sim_pay', amount: -price, method: method, reason: '增加发布数量 ×' + qty + '（模拟）', ts: Date.now() });
        bs.logs.unshift({ type: 'platform_income', amount: price, method: method, reason: '加量条数平台收入（模拟）', ts: Date.now() });
        BalanceStore.write(bs);
      }
    }
    var now = Date.now();
    var days = (c.durationDays != null) ? c.durationDays : 30;
    var s = this.read();
    if (!s.items) s.items = [];
    s.items.unshift({
      id: 'EP' + now + Math.floor(Math.random() * 900 + 100),
      qty: qty, used: 0, boughtAt: now,
      expireAt: now + days * 864e5,
      price: price, originalPrice: (c.originalPrice != null) ? c.originalPrice : null,
      method: method, status: 'active'
    });
    this.write(s);
    /* 单项运营工具（条数加成）现金返佣，来源开关关闭时引擎自动跳过；仅人民币实付 */
    if (window.Rebate && Rebate.createFromEvent) {
      try { Rebate.createFromEvent({ sourceType: 'tool', sourceOrderId: 'EP:' + (s.items[0] && s.items[0].id), baseAmount: price }); } catch (e) {}
    }
    return { ok: true, qty: qty, price: price, expireAt: now + days * 864e5 };
  };
  /* 生效中批次：未过期且未用尽 */
  ExtraPostStore.activeBatches = function () {
    var now = Date.now();
    return (this.read().items || []).filter(function (it) {
      return it.expireAt > now && (it.qty - (it.used || 0)) > 0;
    });
  };
  /* 剩余可发条数（生效批次合计） */
  ExtraPostStore.remaining = function () {
    return this.activeBatches().reduce(function (sum, it) { return sum + Math.max(0, it.qty - (it.used || 0)); }, 0);
  };
  /* 全部批次（含历史/过期/用尽），按购买时间倒序，供明细页 */
  ExtraPostStore.listAll = function () {
    var now = Date.now();
    return (this.read().items || []).slice().sort(function (a, b) { return b.boughtAt - a.boughtAt; })
      .map(function (it) {
        var left = Math.max(0, it.qty - (it.used || 0));
        var state = it.expireAt <= now ? 'expired' : (left <= 0 ? 'used' : 'active');
        return Object.assign({}, it, {
          left: left, state: state,
          daysLeft: state === 'active' ? Math.max(0, Math.ceil((it.expireAt - now) / 86400000)) : 0
        });
      });
  };
  /* FIFO 消耗一个批次：最早生效批次 used+1，返回剩余；无可用返回错误 */
  ExtraPostStore.consume = function () {
    var now = Date.now();
    var s = this.read();
    var hit = null;
    (s.items || []).forEach(function (it) {
      if (hit) return;
      if (it.expireAt <= now) return;
      if ((it.qty - (it.used || 0)) <= 0) return;
      hit = it;
    });
    if (!hit) return { error: '暂无可用加量条数' };
    hit.used = (hit.used || 0) + 1;
    this.write(s);
    return { used: hit.used, left: Math.max(0, hit.qty - hit.used) };
  };
  ExtraPostStore.isAvailable = function () { return this.remaining() > 0; };

  /* [独立SKU·信息置顶] engchain-top-spots：50元/7天，购买得 q 个未绑定置顶名额；
     每个名额后续绑定一条供需信息并置顶 7 天（绑定生效与判权在置顶阶段接入）。 */
  var TopSpotStore = makeStore('engchain-top-spots', { items: [] }, 'engchain:top-spots');
  TopSpotStore.cfg = function () { return ((MOCK.business.membership && MOCK.business.membership.topSpot) || {}); };
  TopSpotStore.priceFor = function (qty) { var c = this.cfg(); var u = (c.price != null) ? c.price : 50; return Math.round(u * (qty || 0) * 100) / 100; };
  TopSpotStore.purchase = function (qty, payMethod) {
    qty = Math.max(1, Math.floor(qty || 1));
    var c = this.cfg(); var unit = (c.price != null) ? c.price : 50;
    var price = Math.round(unit * qty * 100) / 100;
    var method = payMethod || 'balance';
    if (window.BalanceStore) {
      if (method === 'balance') {
        if (BalanceStore.available() < price) return { ok: false, reason: 'insufficient_balance' };
        BalanceStore.consume(price, 'top_spot', { method: 'balance', remark: '信息置顶名额 ×' + qty });
      } else {
        var bs = BalanceStore.read();
        bs.balance = Math.round((bs.balance - price) * 100) / 100;
        bs.logs.unshift({ type: 'top_spot_sim_pay', amount: -price, method: method, reason: '信息置顶名额 ×' + qty + '（模拟）', ts: Date.now() });
        bs.logs.unshift({ type: 'platform_income', amount: price, method: method, reason: '信息置顶平台收入（模拟）', ts: Date.now() });
        BalanceStore.write(bs);
      }
    }
    var now = Date.now();
    var days = (c.durationDays != null) ? c.durationDays : 7;
    var s = this.read(); if (!s.items) s.items = [];
    s.items.unshift({
      id: 'TS' + now + Math.floor(Math.random() * 900 + 100),
      qty: qty, used: 0, boughtAt: now,
      expireAt: now + days * 864e5,
      price: price, originalPrice: (c.originalPrice != null) ? c.originalPrice : null,
      method: method, status: 'active', targetId: ''
    });
    this.write(s);
    /* 单项运营工具（信息置顶）现金返佣，来源开关关闭时引擎自动跳过；仅人民币实付 */
    if (window.Rebate && Rebate.createFromEvent) {
      try { Rebate.createFromEvent({ sourceType: 'tool', sourceOrderId: 'TS:' + (s.items[0] && s.items[0].id), baseAmount: price }); } catch (e) {}
    }
    return { ok: true, qty: qty, price: price, expireAt: now + days * 864e5 };
  };
  TopSpotStore.activeBatches = function () {
    var now = Date.now();
    return (this.read().items || []).filter(function (it) { return it.expireAt > now && (it.qty - (it.used || 0)) > 0; });
  };
  TopSpotStore.remaining = function () {
    return this.activeBatches().reduce(function (sum, it) { return sum + Math.max(0, it.qty - (it.used || 0)); }, 0);
  };
  TopSpotStore.listAll = function () {
    var now = Date.now();
    return (this.read().items || []).slice().sort(function (a, b) { return b.boughtAt - a.boughtAt; })
      .map(function (it) {
        var left = Math.max(0, it.qty - (it.used || 0));
        var state = it.expireAt <= now ? 'expired' : (left <= 0 ? 'used' : 'active');
        return Object.assign({}, it, { left: left, state: state, daysLeft: state === 'active' ? Math.max(0, Math.ceil((it.expireAt - now) / 86400000)) : 0 });
      });
  };
  TopSpotStore.consume = function () {
    var now = Date.now(); var s = this.read(); var hit = null;
    (s.items || []).forEach(function (it) {
      if (hit) return;
      if (it.expireAt <= now) return;
      if ((it.qty - (it.used || 0)) <= 0) return;
      hit = it;
    });
    if (!hit) return { error: '暂无可用置顶名额' };
    hit.used = (hit.used || 0) + 1; this.write(s);
    return { used: hit.used, left: Math.max(0, hit.qty - hit.used) };
  };
  TopSpotStore.isAvailable = function () { return this.remaining() > 0; };

  /* ---- 统一置顶池：会员月赠送名额(VIP1/SVIP3，按订阅月重置) + 购买名额合并，先扣会员后扣购买 ---- */
  /* 会员当前订阅月起点：以 MemberStore.startedAt 起每 30 天切一段；非活跃会员返回 0 */
  TopSpotStore._memberMonthStart = function () {
    try {
      var s = (window.MemberStore && MemberStore.read) ? MemberStore.read() : {};
      if (!s.active || !s.expireAt || s.expireAt <= Date.now()) return 0;
      var start = s.startedAt || 0;
      if (!start) return 0;
      var k = Math.floor((Date.now() - start) / (30 * 864e5));
      return start + k * 30 * 864e5;
    } catch (e) { return 0; }
  };
  /* 本月赠送记录：periodStart 不匹配即按当前档位重置 granted=topSlots、used=0（跨月/换档清零不结转） */
  TopSpotStore.monthRec = function () {
    var ms = this._memberMonthStart();
    var s = this.read();
    if (!ms) { if (s.month) { s.month = null; this.write(s); } return null; }
    if (!s.month || s.month.periodStart !== ms) {
      var tier = (window.MemberStore && MemberStore.tier) ? MemberStore.tier() : 'none';
      var cfg = ((MOCK.business.membership && MOCK.business.membership.tiers && MOCK.business.membership.tiers[tier]) || {});
      s.month = { periodStart: ms, tier: tier, granted: (cfg.topSlots || 0), used: 0 };
      this.write(s);
    }
    return s.month;
  };
  /* 本月会员剩余赠送名额 */
  TopSpotStore.monthRemaining = function () {
    var m = this.monthRec();
    return m ? Math.max(0, m.granted - m.used) : 0;
  };
  /* 统一池剩余 = 会员本月赠送 + 购买名额 */
  TopSpotStore.poolRemaining = function () {
    return this.monthRemaining() + this.remaining();
  };
  /* 绑定一条置顶：写入 UpgradeStore.topListing 生效项，7 天有效，供列表/ranking 判权 */
  TopSpotStore._bindTop = function (targetId, source) {
    var us = (window.UpgradeStore && UpgradeStore.read) ? UpgradeStore.read() : { items: [] };
    if (!us.items) us.items = [];
    var now = Date.now();
    us.items.unshift({
      id: 'TSB' + now + Math.floor(Math.random() * 900 + 100),
      type: 'topListing', targetId: targetId, startedAt: now,
      expireAt: now + 7 * 864e5, count: 0, used: 0, status: 'active',
      purchasedAt: now, slotSource: source
    });
    if (window.UpgradeStore && UpgradeStore.write) UpgradeStore.write(us);
    return { ok: true, expireAt: now + 7 * 864e5, source: source };
  };
  /* 从统一池取一个名额绑定 targetId：先扣会员本月赠送，不足再 FIFO 扣购买名额 */
  TopSpotStore.takeSlot = function (targetId) {
    if (!targetId) return { error: '请选择要置顶的供需信息' };
    var m = this.monthRec();
    var s = this.read();
    if (m && (m.granted - m.used) > 0) {
      m.used += 1; this.write(s);
      return this._bindTop(targetId, 'member');
    }
    var now = Date.now(); var hit = null;
    (s.items || []).forEach(function (it) {
      if (hit) return;
      if (it.expireAt <= now) return;
      if ((it.qty - (it.used || 0)) <= 0) return;
      hit = it;
    });
    if (!hit) return { error: '暂无可用置顶名额，可在会员中心购买' };
    hit.used = (hit.used || 0) + 1; this.write(s);
    return this._bindTop(targetId, 'purchase');
  };

  /* [独立SKU·定向推送] engchain-push-once：50元/次，购买 q 次；未使用 30 天有效，到期作废。
     对自己发布的信息按目标画像特征人群发起一次定向推送，经消息页定时下发；发起动作在会员中心推送弹窗接入。
     推送资格 = 会员本月赠送次数(pushSlots) 或 已购 SKU 剩余次数；两者皆无则任何身份不可发起。品类不作为推送筛选维度。 */
  var PushOnceStore = makeStore('engchain-push-once', { items: [] }, 'engchain:push-once');
  PushOnceStore.cfg = function () { return ((MOCK.business.membership && MOCK.business.membership.pushOnce) || {}); };
  PushOnceStore.priceFor = function (qty) { var c = this.cfg(); var u = (c.price != null) ? c.price : 50; return Math.round(u * (qty || 0) * 100) / 100; };
  PushOnceStore.purchase = function (qty, payMethod) {
    qty = Math.max(1, Math.floor(qty || 1));
    var c = this.cfg(); var unit = (c.price != null) ? c.price : 50;
    var price = Math.round(unit * qty * 100) / 100;
    var method = payMethod || 'balance';
    if (window.BalanceStore) {
      if (method === 'balance') {
        if (BalanceStore.available() < price) return { ok: false, reason: 'insufficient_balance' };
        BalanceStore.consume(price, 'push_once', { method: 'balance', remark: '定向推送 ×' + qty });
      } else {
        var bs = BalanceStore.read();
        bs.balance = Math.round((bs.balance - price) * 100) / 100;
        bs.logs.unshift({ type: 'push_once_sim_pay', amount: -price, method: method, reason: '定向推送 ×' + qty + '（模拟）', ts: Date.now() });
        bs.logs.unshift({ type: 'platform_income', amount: price, method: method, reason: '定向推送平台收入（模拟）', ts: Date.now() });
        BalanceStore.write(bs);
      }
    }
    var now = Date.now();
    var days = (c.durationDays != null) ? c.durationDays : 30;
    var s = this.read(); if (!s.items) s.items = [];
    s.items.unshift({
      id: 'PO' + now + Math.floor(Math.random() * 900 + 100),
      qty: qty, used: 0, boughtAt: now,
      expireAt: now + days * 864e5,
      price: price, originalPrice: (c.originalPrice != null) ? c.originalPrice : null,
      method: method, status: 'active'
    });
    this.write(s);
    /* 单项运营工具（定向推送）现金返佣，来源开关关闭时引擎自动跳过；仅人民币实付 */
    if (window.Rebate && Rebate.createFromEvent) {
      try { Rebate.createFromEvent({ sourceType: 'tool', sourceOrderId: 'PO:' + (s.items[0] && s.items[0].id), baseAmount: price }); } catch (e) {}
    }
    return { ok: true, qty: qty, price: price, expireAt: now + days * 864e5 };
  };
  PushOnceStore.activeBatches = function () {
    var now = Date.now();
    return (this.read().items || []).filter(function (it) { return it.expireAt > now && (it.qty - (it.used || 0)) > 0; });
  };
  PushOnceStore.remaining = function () {
    return this.activeBatches().reduce(function (sum, it) { return sum + Math.max(0, it.qty - (it.used || 0)); }, 0);
  };
  PushOnceStore.listAll = function () {
    var now = Date.now();
    return (this.read().items || []).slice().sort(function (a, b) { return b.boughtAt - a.boughtAt; })
      .map(function (it) {
        var left = Math.max(0, it.qty - (it.used || 0));
        var state = it.expireAt <= now ? 'expired' : (left <= 0 ? 'used' : 'active');
        return Object.assign({}, it, { left: left, state: state, daysLeft: state === 'active' ? Math.max(0, Math.ceil((it.expireAt - now) / 86400000)) : 0 });
      });
  };
  PushOnceStore.isAvailable = function () { return this.poolRemaining() > 0; };

  /* ---- 统一推送次数池：会员月赠送次数(VIP1/SVIP3，按订阅月重置) + 购买次数合并，先扣会员后扣购买 ---- */
  /* 会员当前订阅月起点：以 MemberStore.startedAt 起每 30 天切一段；非活跃会员返回 0 */
  PushOnceStore._memberMonthStart = function () {
    try {
      var s = (window.MemberStore && MemberStore.read) ? MemberStore.read() : {};
      if (!s.active || !s.expireAt || s.expireAt <= Date.now()) return 0;
      var start = s.startedAt || 0;
      if (!start) return 0;
      var k = Math.floor((Date.now() - start) / (30 * 864e5));
      return start + k * 30 * 864e5;
    } catch (e) { return 0; }
  };
  /* 本月赠送记录：periodStart 不匹配即按当前档位重置 granted=pushSlots、used=0（跨月/换档清零不结转） */
  PushOnceStore.monthRec = function () {
    var ms = this._memberMonthStart();
    var s = this.read();
    if (!ms) { if (s.month) { s.month = null; this.write(s); } return null; }
    if (!s.month || s.month.periodStart !== ms) {
      var tier = (window.MemberStore && MemberStore.tier) ? MemberStore.tier() : 'none';
      var cfg = ((MOCK.business.membership && MOCK.business.membership.tiers && MOCK.business.membership.tiers[tier]) || {});
      s.month = { periodStart: ms, tier: tier, granted: (cfg.pushSlots || 0), used: 0 };
      this.write(s);
    }
    return s.month;
  };
  /* 本月会员剩余赠送次数 */
  PushOnceStore.monthRemaining = function () {
    var m = this.monthRec();
    return m ? Math.max(0, m.granted - m.used) : 0;
  };
  /* 统一池剩余 = 会员本月赠送 + 购买次数 */
  PushOnceStore.poolRemaining = function () {
    return this.monthRemaining() + this.remaining();
  };
  /* 推送资格：会员本月赠送或已购 SKU 剩余次数 > 0；两者皆无则不可发起 */
  PushOnceStore.canPush = function () { return this.poolRemaining() > 0; };
  /* 从统一池取 1 次：先扣会员本月赠送，不足再 FIFO 扣购买次数；都无则报错 */
  PushOnceStore.takePush = function () {
    var m = this.monthRec(); var s = this.read();
    if (m && (m.granted - m.used) > 0) {
      m.used += 1; this.write(s);
      return { ok: true, source: 'member', left: this.poolRemaining() };
    }
    var now = Date.now(); var hit = null;
    (s.items || []).forEach(function (it) {
      if (hit) return;
      if (it.expireAt <= now) return;
      if ((it.qty - (it.used || 0)) <= 0) return;
      hit = it;
    });
    if (!hit) return { error: '暂无可用推送次数，开通会员或在会员中心购买' };
    hit.used = (hit.used || 0) + 1; this.write(s);
    return { ok: true, source: 'purchase', left: this.poolRemaining() };
  };

  /* ---- [FEAT 9.2-5] 行业资讯/数据报告订阅 Store（P2） ----
     键 engchain-reports，结构 { subscribed, expireAt, readIds, reports } */
  var ReportStore = makeStore('engchain-reports',
    { subscribed: false, expireAt: 0, readIds: [], reports: [] },
    'engchain:reports');
  ReportStore.subscribe = function (cycle) {
    var cfg = (MOCK.business.industryReport && MOCK.business.industryReport.subscription) || { monthly: 29, yearly: 299 };
    var price = cycle === 'yearly' ? (cfg.yearly || 299) : (cfg.monthly || 29);
    if (window.BalanceStore) {
      if (BalanceStore.available() < price) return { error: '余额不足，请先充值' };
      BalanceStore.consume(price, 'report_subscribe', { remark: '行业报告订阅-' + (cycle === 'yearly' ? '年费' : '月费') });
    }
    var now = Date.now();
    var s = this.read();
    var base = (s.subscribed && s.expireAt > now) ? s.expireAt : now;
    s.subscribed = true;
    s.expireAt = cycle === 'yearly' ? base + 365 * 864e5 : base + 30 * 864e5;
    this.write(s);
    return { ok: true, expireAt: s.expireAt, price: price };
  };
  ReportStore.isSubscribed = function () {
    var s = this.read();
    return !!(s.subscribed && s.expireAt > Date.now());
  };
  ReportStore.list = function (category) {
    var reports = (window.MOCK && MOCK.reports) || [];
    if (category && category !== '全部') reports = reports.filter(function (r) { return r.category === category; });
    return reports;
  };
  var _origReportRead = ReportStore.read;
  ReportStore.read = function (id) {
    var s = _origReportRead.call(this);
    if (id !== undefined) {
      if (s.readIds.indexOf(id) < 0) { s.readIds.push(id); this.write(s); }
    }
    return s;
  };
  ReportStore.isRead = function (id) {
    return (this.read().readIds || []).indexOf(id) >= 0;
  };

  /* ---- [FEAT 9.2-6] R7 B端数据服务/API Store（P3） ----
     键 engchain-api，结构 { balance, calls, subscriptions } */
  var ApiStore = makeStore('engchain-api',
    { balance: 0, calls: [], subscriptions: [] },
    'engchain:api');
  ApiStore.recharge = function (amount) {
    var amt = Math.round(amount * 100) / 100;
    if (amt <= 0) return { error: '充值金额必须大于0' };
    if (window.BalanceStore) {
      if (BalanceStore.available() < amt) return { error: '余额不足，请先充值' };
      BalanceStore.consume(amt, 'api_recharge', { remark: 'API余额充值' });
    }
    var s = this.read();
    s.balance = Math.round((s.balance + amt) * 100) / 100;
    this.write(s);
    return { ok: true, balance: s.balance };
  };
  ApiStore.call = function (productId, params) {
    var products = (MOCK.business.dataApi && MOCK.business.dataApi.products) || [];
    var prod = null;
    for (var i = 0; i < products.length; i++) { if (products[i].id === productId) { prod = products[i]; break; } }
    if (!prod) return { error: 'API产品不存在' };
    var s = this.read();
    if (s.balance < prod.price) return { error: 'API余额不足，请充值' };
    s.balance = Math.round((s.balance - prod.price) * 100) / 100;
    var result = (window.MOCK && MOCK.apiResults && MOCK.apiResults[productId]) ? MOCK.apiResults[productId](params || {}) : { code: 0, message: 'success', data: {} };
    var callRec = {
      id: 'API' + Date.now() + Math.floor(Math.random() * 90 + 10),
      product: productId, productName: prod.name,
      params: params || {}, result: result,
      ts: Date.now(), status: 'success', cost: prod.price
    };
    s.calls.unshift(callRec);
    this.write(s);
    return callRec;
  };
  ApiStore.history = function () {
    return (this.read().calls || []).slice(0, 50);
  };
  ApiStore.products = function () {
    return (MOCK.business.dataApi && MOCK.business.dataApi.products) || [];
  };

  /* ---- [FEAT 9.2-7] 收入结构规划与路线图 Store（P3） ----
     键 engchain-revenue，结构 { streams, monthly, total }
     generate()：从 BalanceStore.logs / CreditStore.logs / ApiStore 等聚合各收入流数据 */
  var RevenueStore = makeStore('engchain-revenue',
    { streams: { R1_cert: 0, R2_entry: 0, R3_unlock: 0, R4_credits: 0, R6_upgrade: 0, R7_api: 0, other: 0 },
      monthly: [], total: 0 },
    'engchain:revenue');
  RevenueStore.generate = function () {
    var s = this.read();
    var streams = { R1_cert: 0, R2_entry: 0, R3_unlock: 0, R4_credits: 0, R6_upgrade: 0, R7_api: 0, other: 0 };
    /* R1/R2/R6：从 BalanceStore.logs 聚合 */
    try {
      var logs = (window.BalanceStore ? BalanceStore.read().logs : []) || [];
      logs.forEach(function (log) {
        var amt = Math.abs(Number(log.amount) || 0);
        if (log.type === 'certification') streams.R1_cert += amt;
        else if (log.type === 'entry') streams.R2_entry += amt;
        else if (log.type === 'entry_renew') streams.R2_entry += amt;
        else if (log.type === 'membership') streams.R6_upgrade += amt;
        else if (log.type === 'upgrade') streams.R6_upgrade += amt;
        else if (log.type === 'report_subscribe') streams.R6_upgrade += amt;
        else if (log.type === 'api_recharge') streams.R7_api += amt;
        else if (log.type === 'unlock_cny_pay') streams.R3_unlock += amt;
        else if (log.type === 'consume' || log.type === 'recharge') { /* skip */ }
      });
    } catch (e) {}
    /* R3/R4：从 CreditStore.logs 聚合（积分充值额；积分消耗不再重复计收入——充值时已确认） */
    try {
      var creditLogs = (window.CreditStore ? CreditStore.read().logs : []) || [];
      creditLogs.forEach(function (log) {
        var amt = Math.abs(Number(log.credits) || 0);
        if (log.type === 'recharge') streams.R4_credits += Math.round(amt);
        /* [P2 修复] type='unlock' 是消耗已充值积分，钱在充值时已计入 R4，不再重复计 R3。
           现金直付解锁（unlock_cny_pay）在上面 BalanceStore.logs 里已归入 R3。 */
      });
    } catch (e) {}
    /* R7：从 ApiStore.calls 聚合 API 调用费用 */
    try {
      var apiCalls = (window.ApiStore ? ApiStore.read().calls : []) || [];
      apiCalls.forEach(function (c) { streams.R7_api += Math.abs(Number(c.cost) || 0); });
    } catch (e) {}
    /* 生成 Mock 月度趋势（近6个月） */
    var monthly = [];
    var now = new Date();
    for (var m = 5; m >= 0; m--) {
      var d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      var seed = (m * 13 + 7) % 100;
      monthly.push({
        month: (d.getMonth() + 1) + '月',
        total: Math.round(50000 + seed * 2000 + (5 - m) * 8000),
        R1_cert: Math.round(streams.R1_cert / 6 + seed * 200),
        R2_entry: Math.round(streams.R2_entry / 6 + seed * 300),
        R3_unlock: Math.round(streams.R3_unlock / 6 + seed * 150)
      });
    }
    s.streams = streams;
    s.monthly = monthly;
    s.total = Object.keys(streams).reduce(function (sum, k) { return sum + streams[k]; }, 0);
    this.write(s);
    return s;
  };
  RevenueStore.byStream = function () {
    var s = this.read();
    var streams = s.streams || {};
    var total = s.total || 1;
    var labels = { R1_cert: 'R1认证费', R2_entry: 'R2入驻费', R3_unlock: 'R3解锁', R4_credits: 'R4积分', R6_upgrade: 'R6增值', R7_api: 'R7API', other: '其他' };
    return Object.keys(streams).map(function (k) {
      return { key: k, label: labels[k] || k, amount: streams[k] || 0, pct: Math.round((streams[k] / total) * 1000) / 10 };
    });
  };
  RevenueStore.trend = function () {
    return (this.read().monthly) || [];
  };

  /* ---- 历史文件（FileStore）：全站文件事件统一收口 ----
     记录企业在「工商信息查询 / 详情页编辑 / 浏览详情页 / 会话消息发送·接收 / 转发」等场景
     生成、上传、发送、收到的文件，按最近事件时间倒序展示，带来源标签。
     键 engchain-history-files，结构 { items: [ { id, name, ext, size, source, sourceKey,
     time, createdAt, timeText, href, note, forwarded, event } ] }
     add() 对同名文件做“去重置新”（同一文件再次生成/上传/发送只刷新时间，不重复建档）。 */
  var FileStore = makeStore('engchain-history-files', { items: [] }, 'engchain:files');

  /* ---- 引擎信封判别工具（契约 §4.3 / §6.1），供 file-editor adapter 与历史页预览共用 ----
     信封：{ v:1, engine, kind:'doc'|'sheet', data, snapshot, meta:{updatedAt,engineVersion} }
     纯函数，不依赖 Store 状态；挂 window.EcUtils 跨页复用。 */
  function ecIsEnvelope(content) {
    return !!(content && typeof content === 'object' && content.v === 1 && content.engine);
  }
  function ecUnwrapEnvelope(content) {
    return ecIsEnvelope(content) ? content.data : null;
  }
  /* 旧 doc：HTML 字符串（trim 后以 < 开头） */
  function ecIsLegacyDoc(content) {
    return typeof content === 'string' && /^\s*</.test(content);
  }
  /* 旧 sheet：JSON 字符串且 parse 为二维数组（首元素为数组） */
  function ecIsLegacySheet(content) {
    if (typeof content !== 'string' || !content.trim()) return false;
    try {
      var v = JSON.parse(content);
      return Array.isArray(v) && v.length > 0 && Array.isArray(v[0]);
    } catch (e) { return false; }
  }
  window.EcUtils = {
    isEnvelope: ecIsEnvelope,
    unwrapEnvelope: ecUnwrapEnvelope,
    isLegacyDoc: ecIsLegacyDoc,
    isLegacySheet: ecIsLegacySheet
  };

  /* attrs：按文件类型存储的属性元数据对象；null=未设置。
     tags 为字符串数组；xlsx/xls 的 rows/cols 为表格实际行列数。
     由“编辑文件”页写入，历史文件页可读；不传时为 null，不影响原有行为。
     engine/formatVer：新引擎信封标记（§4.3，旧记录无此字段也兼容）；
     legacy：旧格式惰性打标（'html'=旧 doc HTML 串 / 'array'=旧 sheet 二维数组串）。 */
  FileStore.DEFAULT_ATTRS = {
    txt:  { encoding: 'UTF-8', author: '', tags: [] },
    md:   { encoding: 'UTF-8', author: '', tags: [] },
    docx: { title: '', author: '', fontSize: '13.5px', header: '', footer: '', engine: null, formatVer: null, legacy: null },
    doc:  { title: '', author: '', fontSize: '13.5px', header: '', footer: '', engine: null, formatVer: null, legacy: null },
    xlsx: { sheetName: 'Sheet1', rows: 0, cols: 0, delimiter: ',', author: '', engine: null, formatVer: null, legacy: null },
    xls:  { sheetName: 'Sheet1', rows: 0, cols: 0, delimiter: ',', author: '', engine: null, formatVer: null, legacy: null }
  };

  /* ---- 旧格式惰性打标迁移（契约 §6.1，仿 migrateInvoices IIFE 模式） ----
     只给 attrs.engine 为空的旧 doc/sheet 记录原地补 attrs.legacy 标记：
     不转换 content、不新建记录、不改写信封；txt/md 与其他类型不碰。
     真正的内容迁移由编辑页 load() 时惰性完成（引擎装载 legacy.raw → 保存时写新信封）。 */
  (function migrateLegacyEngineFiles() {
    try {
      var s = FileStore.read();
      var items = s.items || [];
      var changed = false;
      items.forEach(function (it) {
        try {
          if (!it || ecIsEnvelope(it.content)) return;
          var attrs = (it.attrs && typeof it.attrs === 'object') ? it.attrs : null;
          if (attrs && attrs.engine) return;
          var suffix = String(it.name || '').split('.').pop().toLowerCase();
          var legacy = null;
          if (suffix === 'docx' || suffix === 'doc') {
            if (ecIsLegacyDoc(it.content)) legacy = 'html';
          } else if (suffix === 'xlsx' || suffix === 'xls') {
            if (ecIsLegacySheet(it.content)) legacy = 'array';
          }
          if (legacy && (!attrs || attrs.legacy !== legacy)) {
            it.attrs = Object.assign(attrs || {}, { legacy: legacy });
            changed = true;
          }
        } catch (e) {}
      });
      if (changed) FileStore.write(s);
    } catch (e) {}
  })();
  FileStore.list = function () {
    var s = this.read();
    return (s.items || []).slice().sort(function (a, b) { return (b.time || 0) - (a.time || 0); });
  };
  FileStore.count = function () {
    return ((this.read().items) || []).length;
  };
  FileStore.add = function (rec) {
    if (!rec || !rec.name) return null;
    var s = this.read();
    var items = s.items || [];
    var now = Date.now();
    var base = {
      id: 'f' + now.toString(36) + Math.random().toString(36).slice(2, 6),
      name: rec.name,
      ext: rec.ext || 'PDF',
      size: rec.size || '',
      source: rec.source || '其他',
      sourceKey: rec.sourceKey || 'other',
      time: rec.time || now,
      createdAt: now,
      timeText: rec.timeText || '',
      href: rec.href || '',
      note: rec.note || '',
      content: rec.content || '',
      forwarded: 0,
      event: rec.event || '',
      attrs: rec.attrs || null
    };
    var dup = null;
    for (var i = 0; i < items.length; i++) {
      if (items[i].name === base.name) { dup = items[i]; break; }
    }
    if (dup) {
      dup.time = base.time;
      dup.timeText = base.timeText || dup.timeText;
      dup.source = base.source || dup.source;
      dup.sourceKey = base.sourceKey || dup.sourceKey;
      dup.href = base.href || dup.href;
      dup.note = base.note || dup.note;
      dup.ext = base.ext || dup.ext;
      dup.size = base.size || dup.size;
      if (base.content) dup.content = base.content;
      if (base.event) dup.event = base.event;
      if (base.attrs) dup.attrs = base.attrs;
      this.write(s);
      return dup;
    }
    items.unshift(base);
    if (items.length > 200) items.length = 200;
    this.write(s);
    return base;
  };
  FileStore.remove = function (id) {
    var s = this.read();
    s.items = (s.items || []).filter(function (it) { return it.id !== id; });
    this.write(s);
  };
  /* 编辑：更新已有文件（名称/扩展名/内容/大小/备注/时间），返回更新后的记录 */
  FileStore.updateContent = function (id, patch) {
    if (!id || !patch) return null;
    var s = this.read();
    var it = null;
    (s.items || []).forEach(function (x) { if (x.id === id) it = x; });
    if (!it) return null;
    if (patch.name != null) it.name = patch.name;
    if (patch.ext != null) it.ext = patch.ext;
    if (patch.content != null) it.content = patch.content;
    if (patch.size != null) it.size = patch.size;
    if (patch.note != null) it.note = patch.note;
    if (patch.attrs != null) it.attrs = patch.attrs;
    it.time = patch.time || Date.now();
    it.timeText = patch.timeText || '';
    this.write(s);
    return it;
  };
  FileStore.clear = function () {
    this.write({ items: [] });
  };
  /* 转发：文件被转发到会话窗口 → 刷新最近事件时间并计数 */
  FileStore.markForwarded = function (id, convName) {
    var s = this.read();
    var it = null;
    (s.items || []).forEach(function (x) { if (x.id === id) it = x; });
    if (!it) return null;
    it.forwarded = (it.forwarded || 0) + 1;
    it.time = Date.now();
    it.event = '转发到会话';
    it.note = convName ? ('转发至 ' + convName) : it.note;
    this.write(s);
    return it;
  };
  /* ---- 操作记录（OpLog）：文件每次操作的按时间流水 ----
     由 FileStore.add / markForwarded 及历史文件页的 下载/转发/删除/撤销 写入；
     键 engchain-oplog，结构 { items: [ { id, ts, fid, name, type, label, detail } ] }。
     type: created 生成类 / download / forward / delete / undo */
  var OpLog = makeStore('engchain-oplog', { items: [] }, 'engchain:oplog');
  OpLog.list = function () {
    var s = this.read();
    return (s.items || []).slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  };
  OpLog.push = function (rec) {
    if (!rec || !rec.name) return;
    var s = this.read();
    var items = s.items || [];
    items.push({
      id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ts: rec.ts || Date.now(),
      fid: rec.fid || '',
      name: rec.name,
      type: rec.type || 'created',
      label: rec.label || '',
      detail: rec.detail || ''
    });
    if (items.length > 200) items.splice(0, items.length - 200);
    this.write(s);
  };
  function opCreatedLabel(it) {
    if (it.sourceKey === 'qcc') return '生成';
    if (it.sourceKey === 'edit') return '上传';
    if (it.sourceKey === 'detail') return '下载';
    if (it.sourceKey === 'view') return '浏览';
    if ((it.source || '').indexOf('收到') > -1) return '收到';
    if ((it.source || '').indexOf('发送') > -1) return '发送';
    if (it.event === '转发到会话') return '转发';
    return '生成';
  }
  /* 采集钩子：文件建档（生成/上传/浏览/发送/收到）与 转发到会话 自动落流水 */
  var _fsAdd = FileStore.add;
  FileStore.add = function (rec) {
    var out = _fsAdd.call(this, rec);
    if (out) {
      try { OpLog.push({ fid: out.id, name: out.name, ts: out.time || Date.now(), type: 'created', label: opCreatedLabel(out), detail: out.source || '' }); } catch (e) {}
    }
    return out;
  };
  var _fsMark = FileStore.markForwarded;
  FileStore.markForwarded = function (id, convName) {
    var out = _fsMark.call(this, id, convName);
    if (out) {
      try { OpLog.push({ fid: out.id, name: out.name, ts: Date.now(), type: 'forward', label: '转发', detail: convName ? ('会话：' + convName) : '会话' }); } catch (e) {}
    }
    return out;
  };

  /* 会话消息源：文件消息发送/接收落库（去重键 = 会话id + 文件名） */
  FileStore.ensureChatFile = function (convId, name, size, me) {
    var s = this.read();
    var items = s.items || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].note && items[i].note.indexOf('会话·' + convId) === 0 && items[i].name === name) return items[i];
    }
    return this.add({
      name: name, size: size, ext: 'PDF',
      source: me ? '会话消息·发送' : '会话消息·收到',
      sourceKey: 'chat',
      note: '会话·' + convId
    });
  };

  /* ---- 账号注销申请 Store（engchain-close） ----
     status: none 正常 / pending 注销审核中（冷静期 + 复核中）/ approved 复核通过待冷静期满 /
             rejected 复核驳回 / closed 已注销
     issues: 提交时未结事项快照 [{ key, label, detail, href }]
     notes:  注销流程站内信留痕 [{ ts, title, body }] */
  var CloseStore = makeStore('engchain-close', {
    status: 'none',
    uid: '', account: '', name: '', identity: '', mobile: '',
    submittedAt: 0, reviewDueAt: 0, closeDueAt: 0,
    reviewedAt: 0, reviewer: '', rejectReason: '',
    issues: [],
    notes: []
  }, 'engchain:close');
  CloseStore.REVIEW_WINDOW = 48 * 3600 * 1000;   /* 平台复核时限 48h */
  CloseStore.COOLING_PERIOD = 7 * 864e5;         /* 冷静期 7 天 */
  CloseStore.isActive = function () {
    var s = this.read();
    return s.status === 'pending' || s.status === 'approved';
  };
  CloseStore.addNote = function (title, body) {
    var s = this.read();
    s.notes = s.notes || [];
    s.notes.unshift({ ts: Date.now(), title: title, body: body || '' });
    this.write(s);
  };

  window.AuthStore = AuthStore;
  window.EntryStore = EntryStore;
  window.CreditStore = CreditStore;
  /* [健壮性修复] 余额/积分 Store 可能被缺少 logs 的快照整体覆盖（如登录同步种子余额），
     保证 read()/get() 永远返回带 logs 数组的对象，杜绝 logs.unshift 崩溃。 */
  (function () {
    var _br = BalanceStore.read.bind(BalanceStore);
    BalanceStore.read = function () { var s = _br(); if (!Array.isArray(s.logs)) s.logs = []; return s; };
    BalanceStore.get = BalanceStore.read;
    var _cr = CreditStore.read.bind(CreditStore);
    CreditStore.read = function () {
      var s = _cr();
      if (!Array.isArray(s.logs)) s.logs = [];
      return s;
    };
    CreditStore.get = CreditStore.read;
  })();
  window.BalanceStore = BalanceStore;
  window.PartnerSettleStore = PartnerSettleStore;
  window.TeamAccountStore = TeamAccountStore;
  window.InvoiceStore = InvoiceStore;
  window.ViolationStore = ViolationStore;
  window.FavoriteStore = FavoriteStore;
  window.ContactRemarkStore = ContactRemarkStore;
  window.SupplyStore = SupplyStore;
  window.CloseStore = CloseStore;
  window.ApplyStore = ApplyStore;
  window.SvcRatingStore = SvcRatingStore;
  window.ReviewStore = ReviewStore;
  window.ModeStore = ModeStore;
  window.FeeConfigStore = FeeConfigStore;
  window.PublishBaselineStore = PublishBaselineStore;
  window.CreditDiscountStore = CreditDiscountStore;
  window.RewardConfigStore = RewardConfigStore;
  window.PublishIncentiveConfig = PublishIncentiveConfig;
  window.PublishIncentive = PublishIncentive;
  window.MemberStore = MemberStore;
  window.ExtraPostStore = ExtraPostStore;
  window.TopSpotStore = TopSpotStore;
  window.PushOnceStore = PushOnceStore;
  window.UpgradeStore = UpgradeStore;
  window.OpsStore = OpsStore;
  window.MatchStore = MatchStore;
  window.ReportStore = ReportStore;
  window.ApiStore = ApiStore;
  window.RevenueStore = RevenueStore;
  window.FileStore = FileStore;
  window.OpLog = OpLog;
  /* 派生规则暴露给后台复用（身份派生与 App 同一函数） */
  window.deriveStatus = deriveStatus;
  window.deriveIdentity = deriveIdentity;
  window.deriveIdentityStates = deriveIdentityStates;
  window.creditDiscount = creditDiscount;
  window.entryAccess = entryAccess;
  window.publishableCats = publishableCats;
  window.publishGate = { publishableTypes: publishableTypes, canPublishType: canPublishType, blockReason: blockReason,
    BRIEF7: PUB_BRIEF7, TALENT: PUB_TALENT, DETAIL8: PUB_DETAIL8 };

  window.svcCreditOf = svcCreditOf;

  /* =====================================================================
     平台综合评分（自包含，不接外部 API）
     企业：口碑 R(50) + 认证完备 C(30) + 信息完整 I(20)；履约 F 预留 0 权重
     个人：资质完备 P-C(40) + 简历完整 P-I(60)；个人口碑 P-R 预留 0 权重
     样本不足的信号不计权，其余权重等比归一；无任何有效信号返回 null（不出默认分）
     ===================================================================== */
  var CompositeScore = (function () {
    function clamp100(v) { return Math.max(0, Math.min(100, Number(v) || 0)); }
    function round1(v) { return Math.round(v * 10) / 10; }
    function levelOf(score) {
      if (score >= 90) return '金牌';
      if (score >= 75) return '银牌';
      if (score >= 60) return '铜牌';
      return '观察';
    }
    function starsOf(score) { return Math.max(1, Math.min(5, Math.round(score / 100 * 5))); }
    function filled(v) { return v && (Array.isArray(v) ? v.length : String(v).trim()); }

    /* 企业口碑信号：仅 approved 且 ≥3 条才计入 */
    function reviewSignal(cid) {
      if (!window.ReviewStore || !cid) return null;
      var sum = ReviewStore.companySummary(cid);
      if (!sum || sum.count < 3) return null;
      return { value: clamp100((Number(sum.score) || 0) / 5 * 100), weight: 50, count: sum.count, summary: sum };
    }
    /* 企业认证完备度：平台内已通过核验项 / 标准 5 项 */
    function certSignal(c) {
      var certs = (c && c.certs) || [];
      if (!certs.length) return null;
      var standard = 5;
      return { value: clamp100(certs.length / standard * 100), weight: 30, items: certs.length, standard: standard };
    }
    /* 企业信息完整度：发布详细类信息数量分级 */
    function listingSignal(c) {
      var n = ((c && c.published) || []).length;
      if (!n) return null;
      var value = n <= 2 ? 60 : 80;
      return { value: value, weight: 20, count: n };
    }

    function combine(signals) {
      var valid = signals.filter(function (s) { return s && filled(s.value); });
      if (!valid.length) return null;
      var wSum = valid.reduce(function (a, s) { return a + s.weight; }, 0);
      var score = valid.reduce(function (a, s) { return a + s.value * s.weight; }, 0) / wSum;
      score = round1(clamp100(score));
      return { score: score, level: levelOf(score), stars: starsOf(score), signals: valid, wSum: wSum };
    }

    function ofCompany(c) {
      c = c || {};
      var R = reviewSignal(c.id);
      var C = certSignal(c);
      var I = listingSignal(c);
      var combined = combine([R, C, I]);
      if (!combined) return null;
      return Object.assign({ scope: 'company', source: 'platform', review: R }, combined);
    }

    /* 个人资质完备度：实名认证 + 执业资格证书 + 注册/社保状态（标准 3 项） */
    function personCertSignal(p) {
      var items = 0; var notes = [];
      var tags = (p.tags || []).map(function (t) { return (t && (t.t || t)) || ''; });
      var tagText = tags.join(' ') + ' ' + (p.title || '') + ' ' + (p.emphasis || '');
      if (p.verified || /实名|认证/.test(tagText)) { items++; notes.push('实名认证'); }
      var certs = p.certPack || p.certs || [];
      if (certs.length) { items++; notes.push('执业资格 ' + certs.length + ' 本'); }
      var ss = p.socialSecurity || {};
      if (ss.uniqueSocial || ss.status || p.registerStatus || p.registerNo) { items++; notes.push('注册/社保状态'); }
      if (!items) return null;
      return { value: clamp100(items / 3 * 100), weight: 40, items: items, notes: notes };
    }
    /* 个人简历完整度：简介/学历/履历/项目/技能/附件 6 模块 */
    function resumeSignal(p) {
      var modules = [
        p.bio || p.selfEvaluation || p.desc || (p.intro && p.intro.desc),
        p.education,
        p.workHistory || p.work,
        p.projectExperience || p.projects,
        p.languageSkill || p.skills,
        p.profileFile || p.resumeFile
      ];
      var filledN = modules.filter(filled).length;
      if (!filledN) return null;
      return { value: clamp100(filledN / modules.length * 100), weight: 60, filled: filledN, total: modules.length };
    }

    function ofPerson(p) {
      p = p || {};
      var C = personCertSignal(p);
      var I = resumeSignal(p);
      var combined = combine([C, I]);
      if (!combined) return null;
      return Object.assign({ scope: 'person', source: 'platform' }, combined);
    }

    return { ofCompany: ofCompany, ofPerson: ofPerson, levelOf: levelOf, starsOf: starsOf };
  })();
  window.CompositeScore = CompositeScore;
})();

