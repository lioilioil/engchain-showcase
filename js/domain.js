/* ============================================================================
   js/domain.js —— 分销 & 服务商 领域层（v3.0 迭代新增，纯增量、不改动既有 Store 语义）
   ----------------------------------------------------------------------------
   职责（对应《分销与服务商迭代计划书》S1~S5 + 《规则配置化任务书》C0~C2）：
   0. 配置中心：CONFIG_PATCH 出厂补齐 + ConfigAPI（override 真正生效）+ 全局 RULE() 唯一读取入口
   1. Timeline 记录时间线（Twenty CRM Record Timeline，多态 bizType:bizId）
   2. Ledger 资金台账（多科目、借贷相等、幂等、守恒校验）
   3. Referral 邀请关系（L1/L2、自邀/成环/超深/重复绑定校验、合规上限二级）
   4. Rebate 返佣引擎（消费事件生成 → frozen → settled(T+1) → paid；退款 clawback）
      6. Outbox/Sync/FormStash 离线队列、增量同步元数据、表单回退暂存
   依赖顺序：data.js → common.js → stores.js → databus.js → domain.js
   说明：本层为前端原型的"后台能力占位"，方法签名即后端接口契约，接真实后端时仅替换读写实现。
   ============================================================================ */
(function () {
  'use strict';
  var LS = window.localStorage;
  var DAY = 864e5;

  function parse(key, def) { try { var v = JSON.parse(LS.getItem(key)); if (v === null || v === undefined) return def; return v; } catch (e) { return def; } }
  function save(key, v) { try { LS.setItem(key, JSON.stringify(v)); } catch (e) {} return v; }
  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {} }
  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function uid(prefix) { return prefix + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1e3).toString(36).toUpperCase(); }
  function deepGet(obj, path) {
    if (!path) return obj;
    var seg = String(path).split('.'); var cur = obj;
    for (var i = 0; i < seg.length; i++) { if (cur == null) return undefined; cur = cur[seg[i]]; }
    return cur;
  }
  function deepMerge(target, src) {
    if (!src) return target;
    Object.keys(src).forEach(function (k) {
      var sv = src[k];
      if (sv && typeof sv === 'object' && !Array.isArray(sv)) {
        if (!target[k] || typeof target[k] !== 'object' || Array.isArray(target[k])) target[k] = {};
        deepMerge(target[k], sv);
      } else target[k] = sv;
    });
    return target;
  }
  function B() { return (window.MOCK && MOCK.business) ? MOCK.business : {}; }
  function currentUid() { try { var u = window.DataBus && DataBus.current(); return u ? u.id : ''; } catch (e) { return ''; } }

  /* ==========================================================================
     0. 配置中心：出厂补齐 + override 应用 + RULE() 唯一读取入口
     ========================================================================== */
  var OVERRIDE_KEY = 'engchain-config-override';
  var CONFIG_HIST_KEY = 'engchain-config-history';
  /* 出厂默认补齐（不写进 data.js，避免改动大文件；运行时幂等合入 MOCK.business） */
  var CONFIG_PATCH = {
    distribution: {
      maxLevel: 2, freezeDays: 1, bindWindowHours: 72,
      tiers: {
        /* [v3.1 分销三档] 全部注册用户可分销，无叠加：
           personal 注册用户基础档 12%/8%（企业入驻蓝V/金V并入此档，不另设高档）；
           partner 独立合伙人 30%/5%（实名前置，与企业身份无关）；
           agent 省代：省内一级 t1=50%、省外一级 remoteT1=12%、二级 t2=8%（按被发展用户注册省比对授权省，无省视为省外）。
           费率走 RULE 配置，后台 ConfigAPI.save 可改价即时生效。旧 base12/3、limited6/0、individualPartner8/2 已并入新体系。 */
        personal: { label: '注册用户', t1: 12, t2: 8 },
        partner: { label: '独立合伙人', t1: 30, t2: 5 },
        agent: { label: '省代', t1: 50, t2: 8, remoteT1: 12 }
      },
      levelRules: [
        { level: 1, name: '见习推广员', minActive: 0, minConsume: 0 },
        { level: 2, name: '高级推广员', minActive: 3, minConsume: 10000 },
        { level: 3, name: '金牌合伙人', minActive: 10, minConsume: 50000 }
      ],
      states: { pending: '待生成', frozen: '冻结中', settled: '已结算', paid: '已发放', clawback: '已追回', failed: '发放失败' }
    },
    orderStates: {
      draft: '草稿', intent: '意向已确认', escrowed: '已确认', serving: '履约中', await_confirm: '待验收',
      settled: '已结算', refunded: '已退款', partial_refund: '部分退款', disputed: '平台介入中', cancelled: '已取消'
    },
    accountTypes: {
      available: '可用余额', withdraw_frozen: '提现冻结',
      rebate_frozen: '返佣冻结', platform_income: '平台收入'
    },
    credits: { deduct: { pointsToYuan: 100, capRate: 0.1 } },
    invoice: { taxRate: 0.06 },
    clue: { validDays: 7 },
    riskControl: {
      /* 防跳单罚则档位（只作用于权益与功能，账户层面没有可扣的资金池） */
      actions: [
        { id: 'warn', label: '警告' }, { id: 'ban7', label: '禁聊 7 天' }, { id: 'ban30', label: '二次禁聊 30 天' },
        { id: 'fine', label: '罚款 ¥5,000' }, { id: 'freeze15', label: '停号 15 天' }, { id: 'remove', label: '二次清退' }
      ]
    },
    refund: { days: 7 }
  };

  function applyOverride() {
    var ov = parse(OVERRIDE_KEY, null);
    if (ov && ov.snapshot) deepMerge(B(), ov.snapshot);
  }
  function applyConfig() {
    deepMerge(B(), CONFIG_PATCH);
    /* [FIX BM-030] 分销费率双轨收敛：以 data.js MOCK.business.distribution.tiers 为唯一来源，
       运行时覆盖 CONFIG_PATCH.tiers.personal/partner/agent；后台 ConfigAPI.save 改价后再次 applyConfig 仍生效 */
    var dist = B().distribution || {};
    if (dist.tiers && typeof dist.tiers === 'object') {
      /* [v3.1] data.js MOCK.business.distribution.tiers 覆盖出厂三档 personal/partner/agent */
      var factoryTiers = (B().distribution && B().distribution.tiers) || {};
      ['personal', 'partner', 'agent'].forEach(function (k) {
        if (dist.tiers[k]) factoryTiers[k] = Object.assign({}, factoryTiers[k], dist.tiers[k]);
      });
    }
    applyOverride();
  }
  applyConfig();

  /* 唯一规则读取入口：后端下发(override) → 运行时 MOCK.business；页面/逻辑一律走 RULE(path) */
  function RULE(path, fallback) { var v = deepGet(B(), path); return (v === undefined) ? fallback : v; }

  var ConfigAPI = {
    KEY: OVERRIDE_KEY,
    get: RULE,
    raw: function () { return B(); },
    /* 保存：浅校验 + 写 override + 合入运行时 + 历史留痕 + 全端广播（修复旧 pricing 写而不读） */
    save: function (snapshot, remark) {
      var errors = ConfigAPI.validate(snapshot);
      if (errors.length) return { error: errors.join('；') };
      var hist = parse(CONFIG_HIST_KEY, []);
      /* 历史版本键必须唯一：同一毫秒内连续保存时递增，避免 rollback 错配到最新版本 */
      var tsNow = Date.now();
      while (hist.some(function (h) { return h.ts === tsNow; })) tsNow++;
      hist.unshift({ ts: tsNow, remark: remark || '', snapshot: JSON.parse(JSON.stringify(snapshot || {})) });
      save(CONFIG_HIST_KEY, hist.slice(0, 50));
      save(OVERRIDE_KEY, { savedAt: Date.now(), snapshot: snapshot });
      deepMerge(B(), snapshot);
      emit('engchain:config', { source: 'save' });
      return { ok: true };
    },
    validate: function (snapshot) {
      var errs = [];
      function num(path, min, max) {
        var v = deepGet(snapshot, path);
        if (v === undefined) return;
        if (typeof v !== 'number' || isNaN(v)) errs.push(path + ' 必须为数字');
        else if (min !== undefined && v < min) errs.push(path + ' 不得小于 ' + min);
        else if (max !== undefined && v > max) errs.push(path + ' 不得大于 ' + max);
      }
      num('distribution.tiers.personal.t1', 0, 100);
      num('distribution.tiers.personal.t2', 0, 100);
      /* [v3.1] 独立合伙人档 30%/5%、省代档省内50/省外12/二级8 校验 */
      num('distribution.tiers.partner.t1', 0, 100);
      num('distribution.tiers.partner.t2', 0, 100);
      num('distribution.tiers.agent.t1', 0, 100);
      num('distribution.tiers.agent.t2', 0, 100);
      num('distribution.tiers.agent.remoteT1', 0, 100);
      /* 合规锁：分销层级最多二级 */
      var ml = deepGet(snapshot, 'distribution.maxLevel');
      if (ml !== undefined && ml > 2) errs.push('分销层级合规上限为 2 级');
      return errs;
    },
    history: function () { return parse(CONFIG_HIST_KEY, []); },
    reset: function () { LS.removeItem(OVERRIDE_KEY); applyConfig(); emit('engchain:config', { source: 'reset' }); return { ok: true }; },
    rollback: function (ts) {
      var hist = parse(CONFIG_HIST_KEY, []), target = null;
      for (var i = 0; i < hist.length; i++) if (hist[i].ts === ts) { target = hist[i]; break; }
      if (!target) return { error: '未找到指定版本' };
      return ConfigAPI.save(target.snapshot, '回滚至 ' + new Date(ts).toLocaleString());
    }
  };
  /* 跨标签：其它页保存后本页同步合入 */
  window.addEventListener('storage', function (e) { if (e.key === OVERRIDE_KEY) { applyOverride(); emit('engchain:config', { source: 'storage' }); } });

  /* ==========================================================================
     1. Timeline 记录时间线（不可变、只追加）
     ========================================================================== */
  var TL_KEY = 'engchain-timeline';
  var Timeline = {
    KEY: TL_KEY,
    add: function (bizType, bizId, event, actor, meta) {
      var all = parse(TL_KEY, {}); var k = bizType + ':' + bizId;
      all[k] = all[k] || [];
      all[k].unshift({ ts: Date.now(), event: event, actor: actor || 'system', meta: meta || null });
      save(TL_KEY, all); return all[k][0];
    },
    list: function (bizType, bizId) { return parse(TL_KEY, {})[bizType + ':' + bizId] || []; }
  };

  /* ==========================================================================
     2. Ledger 资金台账（多科目、复式记账、幂等）
     ========================================================================== */
  var LEDGER_KEY = 'engchain-ledger';
  var PLATFORM = 'PLATFORM';
  function ledgerRead() {
    var s = parse(LEDGER_KEY, null);
    if (!s) { s = { accounts: {}, txns: [] }; save(LEDGER_KEY, s); }
    return s;
  }
  function acctEnsure(led, uid, type) {
    led.accounts[uid] = led.accounts[uid] || {};
    if (led.accounts[uid][type] === undefined) led.accounts[uid][type] = 0;
    return led.accounts[uid];
  }
  var Ledger = {
    KEY: LEDGER_KEY, PLATFORM: PLATFORM,
    accounts: function (uid) { var led = ledgerRead(); acctEnsure(led, uid, 'available'); return led.accounts[uid]; },
    balance: function (uid, type) { var a = this.accounts(uid); return r2(a[type] || 0); },
    /* 复式划转：from 科目减、to 科目加，金额相等；idemKey 防重 */
    transfer: function (opt) {
      var amt = r2(opt.amount);
      if (!(amt > 0)) return { error: '划转金额必须大于 0' };
      var led = ledgerRead();
      if (opt.idemKey) {
        for (var i = 0; i < led.txns.length; i++) if (led.txns[i].idemKey === opt.idemKey) return { ok: true, duplicate: true, txn: led.txns[i] };
      }
      var fa = acctEnsure(led, opt.fromUid || PLATFORM, opt.fromAcct);
      var ta = acctEnsure(led, opt.toUid || PLATFORM, opt.toAcct);
      if ((fa[opt.fromAcct] || 0) + 1e-9 < amt && !opt.allowNegative) return { error: '账户余额不足：' + opt.fromAcct };
      fa[opt.fromAcct] = r2((fa[opt.fromAcct] || 0) - amt);
      ta[opt.toAcct] = r2((ta[opt.toAcct] || 0) + amt);
      var txn = {
        id: uid('LX'), ts: Date.now(), fromUid: opt.fromUid || PLATFORM, fromAcct: opt.fromAcct,
        toUid: opt.toUid || PLATFORM, toAcct: opt.toAcct, amount: amt,
        bizType: opt.bizType || '', bizId: opt.bizId || '', idemKey: opt.idemKey || '', remark: opt.remark || ''
      };
      led.txns.unshift(txn); if (led.txns.length > 2000) led.txns = led.txns.slice(0, 2000);
      save(LEDGER_KEY, led);
      emit('engchain:ledger', txn);
      return { ok: true, txn: txn };
    },
    txns: function (filter) {
      var t = ledgerRead().txns;
      if (!filter) return t;
      return t.filter(function (x) {
        return (!filter.uid || x.fromUid === filter.uid || x.toUid === filter.uid) &&
          (!filter.bizType || x.bizType === filter.bizType) && (!filter.bizId || x.bizId === filter.bizId);
      });
    },
    /* 守恒校验：①每笔借贷相等 ②全局科目借贷净额=0（资金不凭空产生/消失，跨主体划转守恒） */
    reconcile: function () {
      var led = ledgerRead(); var checks = [];
      var balanced = true;
      led.txns.forEach(function (x) { /* 复式：单边划转天然等额，这里复核非负与有效科目 */ if (!(x.amount > 0)) balanced = false; });
      checks.push({ name: '流水金额均为正', ok: balanced });
      var sum = {};
      led.txns.forEach(function (x) {
        sum[x.fromUid + ':' + x.fromAcct] = r2((sum[x.fromUid + ':' + x.fromAcct] || 0) - x.amount);
        sum[x.toUid + ':' + x.toAcct] = r2((sum[x.toUid + ':' + x.toAcct] || 0) + x.amount);
      });
      var neg = Object.keys(sum).filter(function (k) { return sum[k] < -1e-6; });
      /* 平台/外部注入账户允许为负（代表外部资金通道），用户科目不得为负 */
      var userNeg = neg.filter(function (k) { return k.indexOf(PLATFORM + ':') !== 0; });
      checks.push({ name: '用户科目无负余额', ok: userNeg.length === 0, detail: userNeg.join(',') });
      return { ok: checks.every(function (c) { return c.ok; }), checks: checks, sums: sum };
    }
  };

  /* ==========================================================================
     3. Referral 邀请关系（L1/L2，合规校验）
     ========================================================================== */
  var REF_KEY = 'engchain-referral-links';
  function codeOf(uidStr) { return 'ENG' + String(uidStr || '').replace(/^u/i, ''); }
  function uidByCode(code) {
    if (!code) return '';
    var m = String(code).trim().toUpperCase().match(/^ENG(\d+)$/);
    return m ? ('u' + m[1]) : '';
  }
  var Referral = {
    KEY: REF_KEY, codeOf: codeOf, uidByCode: uidByCode,
    all: function () { return parse(REF_KEY, []); },
    _write: function (a) { return save(REF_KEY, a); },
    /* 直接上级链路：返回 invitee 的 L1 邀请人 link */
    uplineOf: function (inviteeId) { return this.all().filter(function (l) { return l.inviteeId === inviteeId && l.level === 1; })[0] || null; },
    /* 下级（我邀请的人）；[M4-3] full 档位摘除后仅可见一级（独立合伙人不建团队线） */
    downline: function (inviterId) {
      return this.all().filter(function (l) {
        if (l.inviterId !== inviterId || l.status !== 'active') return false;
        return l.level === 1;
      });
    },
    /* 绑定邀请关系：code=邀请人码，inviteeId=被邀人；含全部合规校验 */
    bind: function (code, inviteeId, channel) {
      var inviterId = uidByCode(code);
      if (!inviterId) return { error: '邀请码无效' };
      if (!inviteeId) return { error: '被邀人缺失' };
      if (inviterId === inviteeId) return { error: '不能邀请自己' };
      var inviter = window.DataBus && DataBus.byId(inviterId);
      if (!inviter) return { error: '邀请人不存在' };
      var links = this.all();
      /* 被邀人已有 L1 → 不可重复绑定 */
      if (links.some(function (l) { return l.inviteeId === inviteeId && l.level === 1 && l.status === 'active'; }))
        return { error: '该账号已绑定邀请关系，不可重复绑定' };
      /* 成环校验：邀请人不能是被邀人的下级（沿 invitee 下游链不可遇到 inviter） */
      var frontier = [inviteeId], guard = 0;
      while (frontier.length && guard++ < 50) {
        var cur = frontier.shift();
        var kids = links.filter(function (l) { return l.inviterId === cur; }).map(function (l) { return l.inviteeId; });
        if (kids.indexOf(inviterId) >= 0) return { error: '不允许循环邀请' };
        frontier = frontier.concat(kids);
      }
      var maxLevel = RULE('distribution.maxLevel', 2);
      var created = [];
      var l1 = { id: uid('RF'), inviterId: inviterId, inviteeId: inviteeId, level: 1, rootId: inviterId,
                 channel: channel || 'register', code: String(code).toUpperCase(), boundAt: Date.now(), status: 'active' };
      links.push(l1); created.push(l1);
      /* [M4-3] 旧 full 二级绑定分支已摘除：不再为旧合伙人企业自动建 L2 关系（合规上限 maxLevel 保留） */
      if (maxLevel >= 2) {
        var up = links.filter(function (l) { return l.inviteeId === inviterId && l.level === 1; })[0];
        /* full 档位摘除后无任何档位可触发 L2 自动绑定，此处仅保留结构占位，不创建 level2 记录 */
      }
      this._write(links);
      /* 关系绑定本身不发奖：被邀人自礼由 CreditStore.claim 发放，邀请方 L1/L2 奖励由 ReferralReward 引擎结算，三线分离。 */
      created.forEach(function (l) { Timeline.add('referral', l.id, '建立 L' + l.level + ' 关系', inviteeId, { inviterId: l.inviterId }); });
      emit('engchain:referral', { created: created });
      return { ok: true, links: created };
    },
    invalidate: function (id, reason) {
      var a = this.all();
      a.forEach(function (l) { if (l.id === id) { l.status = 'invalid'; l.invalidReason = reason || ''; } });
      this._write(a); return { ok: true };
    },
    tree: function (inviterId) {
      var lvl1 = this.downline(inviterId).filter(function (l) { return l.level === 1; });
      return lvl1.map(function (l) {
        var kids = Referral.all().filter(function (x) { return x.inviterId === l.inviteeId && x.level === 1 && x.status === 'active'; });
        return { l1: l, l2: kids };
      });
    }
  };
  /* [v3.1] 省代资格位读取：优先 AgentStore.bitsFor，回退 localStorage engchain-province-agents */
  function provinceAgentBits(uidStr) {
    try {
      if (window.AgentStore && typeof window.AgentStore.bitsFor === 'function') {
        var b = window.AgentStore.bitsFor(uidStr);
        if (b && b.isProvinceAgent) return { agentProvince: b.agentProvince || '', status: b.status || '' };
      }
      var raw = parse('engchain-province-agents', []);
      if (Array.isArray(raw)) {
        for (var i = 0; i < raw.length; i++) {
          var a = raw[i];
          if (a.uid === uidStr && (a.status === 'active' || a.status === 'suspended')) {
            return { agentProvince: a.province || '', status: a.status };
          }
        }
      }
    } catch (e) {}
    return null;
  }
  function isProvinceAgent(uidStr) { return !!provinceAgentBits(uidStr); }
  function agentProvinceOf(uidStr) { var b = provinceAgentBits(uidStr); return b ? (b.agentProvince || '') : ''; }

  /* [v3.1] 省名归一：去后缀与空白，用于省内外比对 */
  function normProv(s) {
    return String(s == null ? '' : s).trim()
      .replace(/省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区/g, '')
      .replace(/\s/g, '');
  }
  /* [v3.1] 被发展用户注册省：entry.address.province → enterprise.region → profile.basic.location；空串视为省外 */
  function userProvinceOf(uidStr) {
    var u = window.DataBus && DataBus.byId(uidStr);
    if (!u) return '';
    var e = u.entry || {};
    if (e.address && e.address.province) return e.address.province;
    var ent = (u.auth && u.auth.enterprise) || {};
    if (ent.region) return ent.region;
    var loc = (((u.personalEntry || {}).profile || {}).basic || {}).location || '';
    return loc;
  }

  /* 取某用户的分销档位（不依赖当前登录态，直接读用户表 + 身份规则）。
     [v3.1] 兼任优先级：有效省代授权 > 独立合伙人 > 注册用户（省代优先，独立合伙人让位）。 */
  function safeDistTier(uidStr) {
    var u = window.DataBus && DataBus.byId(uidStr);
    if (!u) return 'personal';
    /* 省代：授权省比对在 Rebate 引擎内按被发展用户注册省判定省内外；兼任时省代优先 */
    if (isProvinceAgent(uidStr)) return 'agent';
    /* 独立合伙人：auth.partner.ok（实名前置，与企业身份无关） */
    if (u.auth && u.auth.partner && u.auth.partner.ok) return 'partner';
    /* 其余全部注册用户统一注册用户基础档（企业入驻蓝V/金V并入此档，不另设高档） */
    return 'personal';
  }
  /* 是否为有效分销员：v3.1 全部注册用户可分销，仅游客（status=guest）排除 */
  function isDistributor(uidStr) {
    var u = window.DataBus && DataBus.byId(uidStr);
    if (!u) return false;
    if (u.status === 'guest') return false;
    return true;
  }
  function safeCreditAdd(uidStr, amount, reason) {
    /* 非当前登录用户：直接改用户表积分；当前用户：同时写 CreditStore */
    var cur = currentUid();
    var users = DataBus.users();
    for (var i = 0; i < users.length; i++) if (users[i].id === uidStr) {
      users[i].credits = users[i].credits || { balance: 0 };
      users[i].credits.balance = (users[i].credits.balance || 0) + amount; break;
    }
    try { LS.setItem(DataBus.USERS_KEY, JSON.stringify(users)); } catch (e) {}
    if (cur === uidStr && window.CreditStore) CreditStore.add(amount, reason);
  }

  /* ==========================================================================
     4. Rebate 返佣引擎
     ========================================================================== */
  var REB_KEY = 'engchain-rebate-orders';
  var Rebate = {
    KEY: REB_KEY,
    all: function () { return parse(REB_KEY, []); },
    _write: function (a) { return save(REB_KEY, a); },
    /* 消费事件 → 为上游 L1/L2 生成 frozen 返佣单（幂等：sourceType+sourceOrderId+beneficiary） */
    createFromEvent: function (ev) {
      var consumer = ev.sourceUserId || currentUid();
      if (!consumer) return { error: '消费用户缺失' };
      var base = r2(ev.baseAmount);
      if (!(base > 0)) return { error: '返佣基数需大于 0' };
      /* 来源开关：未启用的消费来源不派发返佣（order 订单成交原型无结算闭环，默认关） */
      if (window.RebateConfig && !RebateConfig.sourceEnabled(ev.sourceType)) return { error: '返佣来源未启用: ' + ev.sourceType };
      var list = this.all(), created = [];
      var links = Referral.all().filter(function (l) { return l.inviteeId === consumer && l.status === 'active'; });
      links.forEach(function (link) {
        var ben = link.inviterId, tier = safeDistTier(ben);
        /* v3.1 全部注册用户可分销，仅游客排除；未通过资格校验不获佣 */
        if (!isDistributor(ben)) return;
        /* 省代：按被发展用户注册省比对授权省；同省一级 t1=50，省外一级 remoteT1=12，二级 t2=8；无省视为省外 */
        var cProv = normProv(userProvinceOf(consumer));
        var aProv = normProv(agentProvinceOf(ben));
        var same = !!cProv && cProv === aProv;
        var RC = window.RebateConfig;
        var rate = 0;
        if (tier === 'agent') {
          var at = RC ? RC.getTier('agent') : null;
          if (at) rate = link.level === 2 ? (at.t2 || 0) : (same ? (at.t1 || 0) : (at.remoteT1 || 0));
          else rate = link.level === 2 ? (RULE('distribution.tiers.agent.t2', 0) || 0) : (same ? (RULE('distribution.tiers.agent.t1', 0) || 0) : (RULE('distribution.tiers.agent.remoteT1', 0) || 0));
        } else if (tier === 'partner') {
          var pt = RC ? RC.getTier('partner') : null;
          if (pt) rate = link.level === 2 ? (pt.t2 || 0) : (pt.t1 || 0);
          else rate = link.level === 2 ? (RULE('distribution.tiers.partner.t2', 0) || 0) : (RULE('distribution.tiers.partner.t1', 0) || 0);
        } else {
          var pz = RC ? RC.getTier('personal') : null;
          if (pz) rate = link.level === 2 ? (pz.t2 || 0) : (pz.t1 || 0);
          else rate = link.level === 2 ? (RULE('distribution.tiers.personal.t2', 0) || 0) : (RULE('distribution.tiers.personal.t1', 0) || 0);
        }
        if (rate <= 0) return;
        var idem = [ev.sourceType, ev.sourceOrderId || ('NOSRC' + Date.now()), ben, link.level].join('|');
        if (list.some(function (x) { return x.idemKey === idem; })) return;
        var fee = r2(base * rate / 100);
        if (fee <= 0) return;
        var order = {
          id: uid('RB'), beneficiaryId: ben, sourceUserId: consumer, level: link.level, tier: tier,
          sourceType: ev.sourceType, sourceOrderId: ev.sourceOrderId || '', baseAmount: base, rate: rate, fee: fee,
          status: 'frozen', frozenUntil: Date.now() + (RULE('distribution.freezeDays', 1)) * DAY,
          createdAt: Date.now(), settledAt: 0, paidAt: 0, walletTxnId: '', clawbackOf: '', idemKey: idem, ruleSnapshot: { tier: tier, rate: rate }
        };
        /* 返佣冻结由平台运营账户拨付（非佣金收入科目，避免冲减服务商佣金），待发放后转受益人可用 */
        Ledger.transfer({ fromUid: Ledger.PLATFORM, fromAcct: 'available', toUid: ben, toAcct: 'rebate_frozen', amount: fee, bizType: 'rebate', bizId: order.id, remark: ev.sourceType + ' 返佣冻结', allowNegative: true });
        list.push(order); created.push(order);
        Timeline.add('rebate', order.id, '生成返佣单（冻结）', 'system', { fee: fee, rate: rate, level: link.level });
      });
      if (created.length) { this._write(list); emit('engchain:rebate', { created: created }); }
      return { ok: true, created: created };
    },
    /* T+N：冻结到期 → 已结算（原型惰性，进入页面/后台批次时调用） */
    settleDue: function () {
      var list = this.all(), nowTs = Date.now(), n = 0;
      list.forEach(function (o) { if (o.status === 'frozen' && o.frozenUntil <= nowTs) { o.status = 'settled'; o.settledAt = nowTs; n++; Timeline.add('rebate', o.id, 'T+1 结算', 'system'); } });
      if (n) { this._write(list); emit('engchain:rebate', { settled: n }); }
      return n;
    },
    settleOne: function (id) {
      var list = this.all(), o = null;
      list.forEach(function (x) { if (x.id === id) o = x; });
      if (!o || (o.status !== 'frozen' && o.status !== 'pending')) return null;
      o.status = 'settled'; o.settledAt = Date.now(); this._write(list); Timeline.add('rebate', id, '手动结算', 'finance');
      emit('engchain:rebate', { id: id }); return o;
    },
    /* 发放：rebate_frozen → 受益人 available；同步用户表/当前钱包 */
    pay: function (id) {
      var list = this.all(), o = null;
      list.forEach(function (x) { if (x.id === id) o = x; });
      if (!o || o.status !== 'settled') return null;
      var tx = Ledger.transfer({ fromUid: o.beneficiaryId, fromAcct: 'rebate_frozen', toUid: o.beneficiaryId, toAcct: 'available', amount: o.fee, bizType: 'rebate_pay', bizId: o.id, idemKey: 'pay_' + o.id, remark: '返佣发放入钱包' });
      if (tx.error) return { error: tx.error };
      o.status = 'paid'; o.paidAt = Date.now(); o.walletTxnId = tx.txn ? tx.txn.id : '';
      this._write(list);
      /* 受益人按档位分流：personal→个人余额；partner→结算池；agent→团队余额 */
      var _bTier = safeDistTier(o.beneficiaryId);
      if (_bTier === 'agent' && window.TeamAccountStore) {
        TeamAccountStore.addBalance(o.fee, '分销返佣发放 · L' + o.level,
          { kind: 'rebate', level: o.level, sourceType: o.sourceType, member: o.beneficiaryId });
      } else if (_bTier === 'partner' && window.PartnerSettleStore) {
        PartnerSettleStore.add(o.fee, '分销返佣发放 · L' + o.level,
          { kind: 'rebate', level: o.level, sourceType: o.sourceType });
      } else {
        safeMoneyAdd(o.beneficiaryId, o.fee, '分销返佣发放');
      }
      Timeline.add('rebate', id, '发放至钱包', 'finance', { walletTxnId: o.walletTxnId });
      emit('engchain:rebate', { id: id }); return o;
    },
    /* 退款追回：按原单生成负向 clawback；已发则记待补扣 */
    clawback: function (origOrderId, ratio) {
      var list = this.all(), rr = (ratio === undefined ? 1 : ratio), created = [];
      list.filter(function (o) { return o.sourceOrderId === origOrderId && ['frozen', 'settled', 'paid'].indexOf(o.status) >= 0; })
        .forEach(function (o) {
          var back = r2(o.fee * rr);
          if (back <= 0) return;
          var neg = JSON.parse(JSON.stringify(o));
          neg.id = uid('RB'); neg.fee = -back; neg.status = 'clawback'; neg.clawbackOf = o.id;
          neg.createdAt = Date.now(); neg.idemKey = 'cb_' + o.id + '_' + origOrderId;
          if (list.some(function (x) { return x.idemKey === neg.idemKey; })) return;
          o.status = 'clawback';
          list.push(neg); created.push(neg);
          Timeline.add('rebate', neg.id, '退款追回（负向单）', 'system', { amount: -back });
        });
      if (created.length) { this._write(list); emit('engchain:rebate', { clawback: created }); }
      return { ok: true, created: created };
    },
    listBy: function (beneficiaryId, filter) {
      var a = this.all().filter(function (o) { return o.beneficiaryId === beneficiaryId; });
      this.settleDue();
      a = this.all().filter(function (o) { return o.beneficiaryId === beneficiaryId; });
      if (filter && filter.status) a = a.filter(function (o) { return o.status === filter.status; });
      if (filter && filter.level) a = a.filter(function (o) { return 't' + o.level === filter.level || o.level === Number(String(filter.level).replace('t', '')); });
      if (filter && filter.source) a = a.filter(function (o) { return o.sourceType === filter.source; });
      return a.sort(function (x, y) { return y.createdAt - x.createdAt; });
    },
    stat: function (beneficiaryId) {
      this.settleDue();
      var a = this.all().filter(function (o) { return o.beneficiaryId === beneficiaryId; });
      var st = { total: 0, available: 0, frozen: 0, settled: 0, paid: 0, today: 0, pending: 0, count: a.length, t1: 0, t2: 0 };
      var start = new Date(); start.setHours(0, 0, 0, 0); var t0 = start.getTime();
      a.forEach(function (o) {
        if (o.status === 'clawback') return;
        st.total = r2(st.total + o.fee);
        if (o.status === 'frozen' || o.status === 'pending') st.frozen = r2(st.frozen + o.fee);
        if (o.status === 'settled') st.settled = r2(st.settled + o.fee);
        if (o.status === 'paid') { st.paid = r2(st.paid + o.fee); st.available = r2(st.available + o.fee); }
        if (o.createdAt >= t0) st.today = r2(st.today + o.fee);
        if (o.level === 1) st.t1 = r2(st.t1 + o.fee); else st.t2 = r2(st.t2 + o.fee);
      });
      return st;
    },
    /* 后台：全量批次结算/发放 */
    batchSettle: function () { return this.settleDue(); },
    batchPay: function (ids) { var self = this, ok = 0; (ids || this.all().filter(function (o) { return o.status === 'settled'; }).map(function (o) { return o.id; })).forEach(function (id) { if (self.pay(id)) ok++; }); return ok; }
  };

  /* ==========================================================================
     5. ReferralReward 邀请奖励引擎（被邀人动作 → 邀请方 L1/L2）
     独立于 被邀人自礼(credits.rewards) 与 消费返佣(Rebate)：配置/单据/入账科目分开。
     积分：base(自礼积分×pct)/fixed(固定积分) 即时入账不冻结；
     现金：fixed(固定现金) 生成 frozen 单，平台拨付 → T+1 settled → paid 入余额，支持 clawback。
     配置：ReferralRewardConfig（engchain-referral-reward-config）；防重：ReferralRewardClaimed。
     ========================================================================== */
  var RCASH_KEY = 'engchain-referral-cash-orders';
  var ReferralReward = {
    KEY: RCASH_KEY,
    all: function () { return parse(RCASH_KEY, []); },
    _write: function (a) { return save(RCASH_KEY, a); },
    /* 被邀人该场景自礼积分基数（base 模式基数来源；与自礼同键 register/realname/entryConstruction/entryAgency）。
       不传 seed=0，避免 get() 把 0 当 seed 直接返回而不回落 DEFAULTS/种子。 */
    _selfBase: function (scene) {
      try { if (window.RewardConfigStore) { var v = RewardConfigStore.get(scene); if (typeof v === 'number' && v > 0) return v; } } catch (e) {}
      return RULE('credits.rewards.' + scene, 0) || 0;
    },
    /* 求上级：level=1 取被邀人 L1；level=2 取 L1 的 L1（仅场景 l2Enabled 时调用） */
    _upline: function (inviteeUid, level) {
      var link = Referral.uplineOf(inviteeUid);
      if (!link) return null;
      if (level === 1) return link;
      return Referral.uplineOf(link.inviterId);
    },
    /* 结算入口：scene=register|realname|entryConstruction|entryAgency；inviteeUid=被邀人 */
    settle: function (scene, inviteeUid) {
      if (!window.ReferralRewardConfig || !ReferralRewardConfig.sceneEnabled(scene)) return { error: '场景未启用: ' + scene };
      if (!inviteeUid) return { error: '被邀人缺失' };
      var selfBase = this._selfBase(scene);
      var list = this.all(), created = [], self = this;
      var levels = [1];
      if (ReferralRewardConfig.l2Enabled(scene)) levels.push(2);
      levels.forEach(function (level) {
        var up = self._upline(inviteeUid, level);
        if (!up) return;
        var ben = up.inviterId;
        var ck = inviteeUid + ':' + scene + ':l' + level;
        if (window.ReferralRewardClaimed && ReferralRewardClaimed.has(ck)) return;
        if (!isDistributor(ben)) return;
        var tier = safeDistTier(ben);
        var rule = ReferralRewardConfig.rule(scene, tier, level);
        if (!rule) return;
        var mode = rule.mode || 'base';
        var amount = 0;
        if (mode === 'fixed') amount = r2(Number(rule.value) || 0);
        else amount = r2(selfBase * (Number(rule.pct) || 0) / 100);
        var idem = [scene, inviteeUid, ben, 'l' + level].join('|');
        if (list.some(function (x) { return x.idemKey === idem; })) { if (window.ReferralRewardClaimed) ReferralRewardClaimed.mark(ck); return; }
        if (amount <= 0) { if (window.ReferralRewardClaimed) ReferralRewardClaimed.mark(ck); return; }
        if (mode === 'fixed' && rule.kind === 'cash') {
          /* 现金：frozen 单，平台拨付 referral_cash_frozen，T+1 settled → paid */
          var cs = (window.ReferralRewardConfig && ReferralRewardConfig.cashSettle()) || {};
          var freezeDays = Number(cs.freezeDays) || RULE('distribution.freezeDays', 1) || 1;
          var order = {
            id: uid('RC'), beneficiaryId: ben, sourceUserId: inviteeUid, scene: scene, level: level, tier: tier,
            mode: mode, baseAmount: selfBase, pct: Number(rule.pct) || 0, value: Number(rule.value) || 0,
            amount: amount, status: 'frozen', frozenUntil: Date.now() + freezeDays * DAY,
            createdAt: Date.now(), settledAt: 0, paidAt: 0, walletTxnId: '', clawbackOf: '', idemKey: idem,
            ruleSnapshot: { tier: tier, mode: mode, pct: rule.pct, kind: rule.kind }
          };
          Ledger.transfer({ fromUid: Ledger.PLATFORM, fromAcct: 'available', toUid: ben, toAcct: 'referral_cash_frozen', amount: amount, bizType: 'referral_cash', bizId: order.id, remark: scene + ' 邀请现金冻结', allowNegative: true });
          list.push(order); created.push(order);
        } else {
          /* 积分：即时入账，不冻结、不结算；agent 进团队积分，其余进个人积分 */
          routeCreditByTier(ben, amount, '邀请奖励·' + scene + '·L' + level, { level: level, scene: scene });
        }
        if (window.ReferralRewardClaimed) ReferralRewardClaimed.mark(ck);
        Timeline.add('referral_reward', uid('RR'), '邀请奖励结算', 'system', { ben: ben, scene: scene, level: level, amount: amount });
      });
      if (created.length) this._write(list);
      emit('engchain:referral-reward', { created: created });
      return { ok: true, created: created };
    },
    /* T+N：冻结到期 → settled（惰性，进入页面/后台批次时调用） */
    settleDue: function () {
      var list = this.all(), nowTs = Date.now(), n = 0;
      list.forEach(function (o) { if (o.status === 'frozen' && o.frozenUntil <= nowTs) { o.status = 'settled'; o.settledAt = nowTs; n++; } });
      if (n) { this._write(list); emit('engchain:referral-reward', { settled: n }); }
      return n;
    },
    settleOne: function (id) {
      var list = this.all(), o = null; list.forEach(function (x) { if (x.id === id) o = x; });
      if (!o || (o.status !== 'frozen' && o.status !== 'pending')) return null;
      o.status = 'settled'; o.settledAt = Date.now(); this._write(list);
      emit('engchain:referral-reward', { id: id }); return o;
    },
    /* 发放：referral_cash_frozen → 本人 available；当前用户写 BalanceStore.referralCash（独立累计） */
    pay: function (id) {
      var list = this.all(), o = null; list.forEach(function (x) { if (x.id === id) o = x; });
      if (!o || o.status !== 'settled') return null;
      var tx = Ledger.transfer({ fromUid: o.beneficiaryId, fromAcct: 'referral_cash_frozen', toUid: o.beneficiaryId, toAcct: 'available', amount: o.amount, bizType: 'referral_cash_pay', bizId: o.id, idemKey: 'pay_' + o.id, remark: '邀请现金发放入钱包' });
      if (tx.error) return { error: tx.error };
      o.status = 'paid'; o.paidAt = Date.now(); o.walletTxnId = tx.txn ? tx.txn.id : '';
      this._write(list);
      /* 按受益人档位分流：personal→个人余额；partner→结算池；agent→团队余额 */
      var _rTier = safeDistTier(o.beneficiaryId);
      if (_rTier === 'agent' && window.TeamAccountStore) {
        TeamAccountStore.addBalance(o.amount, '邀请奖励·' + o.scene + '·L' + o.level,
          { kind: 'referral', level: o.level, scene: o.scene, member: o.beneficiaryId });
      } else if (_rTier === 'partner' && window.PartnerSettleStore) {
        PartnerSettleStore.add(o.amount, '邀请奖励·' + o.scene + '·L' + o.level,
          { kind: 'referral', level: o.level, scene: o.scene });
      } else {
        /* personal：入用户表余额（独立，不计 totalRebate/totalIn）；当前用户额外写钱包 */
        var users = DataBus.users();
        for (var i = 0; i < users.length; i++) if (users[i].id === o.beneficiaryId) {
          users[i].balance = users[i].balance || { balance: 0, frozen: 0 };
          users[i].balance.balance = r2((users[i].balance.balance || 0) + o.amount); break;
        }
        try { LS.setItem(DataBus.USERS_KEY, JSON.stringify(users)); } catch (e) {}
        if (currentUid() === o.beneficiaryId && window.BalanceStore && typeof BalanceStore.referralCash === 'function')
          BalanceStore.referralCash(o.amount, '邀请奖励·' + o.scene + '·L' + o.level, { scene: o.scene, level: o.level });
      }
      Timeline.add('referral_reward', o.id, '邀请现金发放至钱包', 'finance', { walletTxnId: o.walletTxnId });
      emit('engchain:referral-reward', { id: id }); return o;
    },
    /* 追回：按原单生成负向 clawback；原单置 clawback */
    clawback: function (origId, ratio) {
      var list = this.all(), rr = (ratio === undefined ? 1 : ratio), created = [];
      list.filter(function (o) { return o.id === origId && ['frozen', 'settled', 'paid'].indexOf(o.status) >= 0; }).forEach(function (o) {
        var back = r2(o.amount * rr); if (back <= 0) return;
        var neg = JSON.parse(JSON.stringify(o));
        neg.id = uid('RC'); neg.amount = -back; neg.status = 'clawback'; neg.clawbackOf = o.id;
        neg.createdAt = Date.now(); neg.idemKey = 'cb_' + o.id;
        if (list.some(function (x) { return x.idemKey === neg.idemKey; })) return;
        o.status = 'clawback'; list.push(neg); created.push(neg);
        Timeline.add('referral_reward', neg.id, '邀请奖励追回（负向单）', 'system', { amount: -back });
      });
      if (created.length) { this._write(list); emit('engchain:referral-reward', { clawback: created }); }
      return { ok: true, created: created };
    },
    listBy: function (beneficiaryId, filter) {
      var a = this.all().filter(function (o) { return o.beneficiaryId === beneficiaryId; });
      this.settleDue();
      a = this.all().filter(function (o) { return o.beneficiaryId === beneficiaryId; });
      if (filter && filter.status) a = a.filter(function (o) { return o.status === filter.status; });
      if (filter && filter.level) a = a.filter(function (o) { return o.level === Number(String(filter.level).replace('t', '')); });
      if (filter && filter.scene) a = a.filter(function (o) { return o.scene === filter.scene; });
      return a.sort(function (x, y) { return y.createdAt - x.createdAt; });
    },
    stat: function (beneficiaryId) {
      this.settleDue();
      var a = this.all().filter(function (o) { return o.beneficiaryId === beneficiaryId; });
      var st = { total: 0, available: 0, frozen: 0, settled: 0, paid: 0, count: a.length, l1: 0, l2: 0 };
      a.forEach(function (o) {
        if (o.status === 'clawback') return;
        st.total = r2(st.total + o.amount);
        if (o.status === 'frozen') st.frozen = r2(st.frozen + o.amount);
        if (o.status === 'settled') st.settled = r2(st.settled + o.amount);
        if (o.status === 'paid') { st.paid = r2(st.paid + o.amount); st.available = r2(st.available + o.amount); }
        if (o.level === 1) st.l1 = r2(st.l1 + o.amount); else st.l2 = r2(st.l2 + o.amount);
      });
      return st;
    }
  };
  window.ReferralReward = ReferralReward;

  /* ==========================================================================
     账户归属路由（省代团队分账 / 合伙人线下结算）
     按受益人分销档位把现金 / 积分分流到对应账户：
       personal → 个人余额 / 个人积分（现状）
       partner → 现金进结算池 PartnerSettleStore（Q4=A，不进余额、纯线下、无在线提现），
                 积分仍进个人 CreditStore
       agent   → 现金进团队余额 TeamAccountStore、积分进团队积分（Q3=B/Q1=B/Q5/Q6，无个人账户）
     说明：本“团队”仅指省代团队，与企业认证 / 企业入驻等其他主体的组织团队无关。
     ========================================================================== */
  function routeCashByTier(uid, amount, kind, reason, meta) {
    meta = meta || {};
    var tier = safeDistTier(uid);
    if (tier === 'agent' && window.TeamAccountStore) {
      TeamAccountStore.addBalance(amount, reason, Object.assign({}, meta, { kind: kind }));
    } else if (tier === 'partner' && window.PartnerSettleStore) {
      PartnerSettleStore.add(amount, reason, Object.assign({}, meta, { kind: kind }));
    } else if (window.BalanceStore) {
      if (kind === 'referral' && typeof BalanceStore.referralCash === 'function') BalanceStore.referralCash(amount, reason, meta);
      else if (kind === 'reward' && typeof BalanceStore.reward === 'function') BalanceStore.reward(amount, reason, meta);
      else if (typeof BalanceStore.rebate === 'function') BalanceStore.rebate(amount, reason, meta);
    }
  }
  function routeCreditByTier(uid, credits, reason, meta) {
    if (safeDistTier(uid) === 'agent' && window.TeamAccountStore) {
      TeamAccountStore.addCredit(credits, reason, meta);
    } else {
      safeCreditAdd(uid, credits, reason);
    }
  }

  function safeMoneyAdd(uidStr, amount, reason) {
    var users = DataBus.users();
    /* [FIX BM-050] 返佣类入账计入 totalRebate 而非 totalIn，避免充值口径被返佣污染 */
    var isRebate = /返佣|rebate/i.test(reason || '');
    for (var i = 0; i < users.length; i++) if (users[i].id === uidStr) {
      users[i].balance = users[i].balance || { balance: 0, frozen: 0, totalIn: 0 };
      users[i].balance.balance = r2((users[i].balance.balance || 0) + amount);
      if (isRebate) users[i].balance.totalRebate = r2((users[i].balance.totalRebate || 0) + amount);
      else users[i].balance.totalIn = r2((users[i].balance.totalIn || 0) + amount);
      break;
    }
    try { LS.setItem(DataBus.USERS_KEY, JSON.stringify(users)); } catch (e) {}
    var cur = currentUid();
    if (cur === uidStr && window.BalanceStore && typeof BalanceStore.rebate === 'function') {
      /* [M4 收口] 返佣入账只走核心层 BalanceStore.rebate()（totalRebate+=amount，不污染 totalIn）；
         物理移除旧 recharge(method='rebate') 回退链，充值通道不再承载任何返佣发放。 */
      BalanceStore.rebate(amount, reason || '分销返佣');
    }
  }

  function safeMoneyMinus(uidStr, amount, reason) {
    var users = DataBus.users();
    for (var i = 0; i < users.length; i++) if (users[i].id === uidStr) {
      users[i].balance = users[i].balance || { balance: 0, frozen: 0, totalIn: 0 };
      users[i].balance.balance = r2((users[i].balance.balance || 0) - amount); break;
    }
    try { LS.setItem(DataBus.USERS_KEY, JSON.stringify(users)); } catch (e) {}
    var cur = currentUid();
    if (cur === uidStr && window.BalanceStore) { var b = BalanceStore.read(); b.balance = r2(b.balance - amount); b.logs.unshift({ type: 'order', amount: -amount, reason: reason, ts: Date.now() }); BalanceStore.write(b); }
  }

  /* ==========================================================================
     6. Outbox 离线队列 / Sync 元数据 / FormStash 回退暂存
     ========================================================================== */
  var OUT_KEY = 'engchain-outbox', META_KEY = 'engchain-sync-meta', STASH_KEY = 'engchain-form-stash';
  var Outbox = {
    enqueue: function (action, payload) { var q = parse(OUT_KEY, []); var item = { tempId: uid('TMP'), action: action, payload: payload, idemKey: (payload && payload.idemKey) || uid('IK'), ts: Date.now(), retry: 0, status: 'pending' }; q.unshift(item); save(OUT_KEY, q); emit('engchain:outbox', item); return item; },
    list: function () { return parse(OUT_KEY, []); },
    remove: function (tempId) { save(OUT_KEY, parse(OUT_KEY, []).filter(function (x) { return x.tempId !== tempId; })); },
    /* 原型 flush：runner(action,payload) 返回 {ok}；成功移除，业务错误标记 failed */
    flush: function (runner) {
      var q = parse(OUT_KEY, []), done = [], fail = [];
      q.slice().reverse().forEach(function (item) {
        try { var r = runner ? runner(item.action, item.payload) : { ok: true }; if (r && r.error) { item.status = 'failed'; item.retry++; fail.push(item); } else { done.push(item.tempId); } } catch (e) { item.status = 'failed'; item.retry++; fail.push(item); }
      });
      save(OUT_KEY, q.filter(function (x) { return done.indexOf(x.tempId) < 0; }));
      return { done: done.length, failed: fail };
    },
    pending: function () { return parse(OUT_KEY, []).filter(function (x) { return x.status === 'pending'; }).length; }
  };
  var Sync = {
    meta: function () { return parse(META_KEY, {}); },
    markPull: function (collection) { var m = parse(META_KEY, {}); m[collection] = Date.now(); save(META_KEY, m); return m; }
  };
  var FormStash = {
    save: function (formKey, data) { var all = parse(STASH_KEY, {}); all[formKey] = { data: data, ts: Date.now() }; try { sessionStorage.setItem(STASH_KEY, JSON.stringify(all)); } catch (e) { save(STASH_KEY, all); } return data; },
    get: function (formKey) { var all = {}; try { all = JSON.parse(sessionStorage.getItem(STASH_KEY) || '{}'); } catch (e) { all = parse(STASH_KEY, {}); } return all[formKey] || null; },
    clear: function (formKey) { var all = {}; try { all = JSON.parse(sessionStorage.getItem(STASH_KEY) || '{}'); } catch (e) {} delete all[formKey]; try { sessionStorage.setItem(STASH_KEY, JSON.stringify(all)); } catch (e) {} }
  };

  /* ==========================================================================
     7. 分佣引擎挂接三类消费事件（无侵入包装既有方法）
     ========================================================================== */
  function hookRebate() {
    /* 7.1 充值通道仅做资金双账对齐，物理不产生任何返佣：
       - 合法职责：真实外部充值(wechat/alipay/corp…)时 Ledger 台账双账对齐（否则订单扣款走 Ledger.available 会失败）；
       - method='rebate'/internal 为领域层内部划转（卖家结算/退款回补），台账已由 Ledger.transfer 记过，跳过对齐防重复；
       - [M4 收口] 充值不再触发也不承载任何返佣事件；返佣只由订单 settled(7.3) 与入驻终审(7.2) 经 Rebate.createFromEvent 产生，
         返佣发放走 BalanceStore.rebate()，返佣基数=真实消费（解锁/入驻/增值实付），杜绝充值即返套现。 */
    if (window.BalanceStore && !BalanceStore.__rebateHooked) {
      var origRecharge = BalanceStore.recharge;
      BalanceStore.recharge = function (amount, method, extra) {
        var r = origRecharge.apply(this, arguments);
        if (method === 'rebate' || (extra && extra.internal)) return r;
        try {
          var me = currentUid();
          if (me && window.Ledger) {
            /* 资金双账对齐：钱包充值同步记入台账（外部通道 PLATFORM.available → 用户 available，允许平台为负） */
            Ledger.transfer({ fromUid: Ledger.PLATFORM, fromAcct: 'available', toUid: me, toAcct: 'available',
              amount: r2(amount), bizType: 'wallet_recharge', allowNegative: true, idemKey: 'rc_' + me + '_' + r2(amount) + '_' + Date.now(), remark: '钱包充值入账' });
          }
        } catch (e) {}
        return r;
      };
      BalanceStore.__rebateHooked = true;
    }
    /* 7.2 入驻终审/直通通过 → 入驻返佣（基数=实缴入驻费） */
    if (window.DataBus && !DataBus.__rebateHooked) {
      ['entryFinalApprove', 'entryApprove'].forEach(function (fn) {
        var orig = DataBus[fn];
        if (typeof orig !== 'function') return;
        DataBus[fn] = function (id, type, note) {
          var u = orig.apply(this, arguments);
          try { if (u) { var fee = DataBus.entryFeeOf(type); if (fee > 0) Rebate.createFromEvent({ sourceType: 'entry', sourceUserId: id, baseAmount: fee, sourceOrderId: u.entry && u.entry.orderId }); } } catch (e) {}
          return u;
        };
      });
      DataBus.__rebateHooked = true;
    }
  }
  /* domain.js 在 databus.js 之后加载，立即挂钩 */
  hookRebate();

  /* ==========================================================================
     8. 分销档位派生（有效伙伴 + 有效消费） + 团队统计
     ========================================================================== */
  function distLevel(uidStr) {
    var rules = RULE('distribution.levelRules', []);
    var down = Referral.downline(uidStr);
    var active = 0, consume = 0;
    var reb = Rebate.all();
    down.forEach(function (l) {
      var hasConsume = reb.some(function (o) { return o.sourceUserId === l.inviteeId && o.status !== 'clawback'; });
      if (hasConsume) { active++; consume += reb.filter(function (o) { return o.sourceUserId === l.inviteeId && o.status !== 'clawback'; }).reduce(function (s, o) { return s + (o.baseAmount || 0); }, 0); }
    });
    var lv = rules[0] || { level: 1, name: '见习推广员' };
    rules.forEach(function (r) { if (active >= r.minActive && consume >= r.minConsume) lv = r; });
    return { level: lv.level, name: lv.name, active: active, consume: r2(consume), total: down.length, next: rules[lv.level] || null };
  }

  /* 注册新账号落用户表（原型无独立注册接口，领域层幂等补建），返回用户对象 */
  function provisionUser(account, name) {
    var users = DataBus.users();
    var ex = users.filter(function (u) { return u.account === account; })[0];
    if (ex) return ex;
    var maxN = 0;
    users.forEach(function (u) { var m = String(u.id).match(/^u(\d+)$/); if (m) maxN = Math.max(maxN, +m[1]); });
    var nu = {
      id: 'u' + (maxN + 1), account: account, name: name || ('用户' + String(account).slice(-4)), avatar: '新',
      identity: { enterprise: 'registered', professional: 'registered', entryTypes: [], entryType: '', entryStatus: '', statusId: 'registered' },
      credits: { balance: 0 }, balance: { balance: 0, frozen: 0, totalIn: 0, logs: [] },
      entry: { active: false, types: [], records: [] }, createdAt: Date.now()
    };
    users.push(nu); LS.setItem(DataBus.USERS_KEY, JSON.stringify(users));
    Timeline.add('user', nu.id, '注册账号', nu.id);
    return nu;
  }

  /* ==========================================================================
     7.5 防跳单检测 JumpContract（BM-039）
         聊天内容正则扫描手机号/微信号/QQ，命中即写入 ViolationStore.violations
     ========================================================================== */
  var JumpContract = {
    /* [FIX BM-039] 防跳单：手机号 1[3-9]xxxxxxxxx / 微信号 wx|weixin|微信 / QQ号 */
    PHONE_RE: /(?:(?:\+?86[\s-]?)?1[3-9]\d{9})/,
    WX_RE: /(?:wx|weixin|微信)[\s:：]*[A-Za-z][-_A-Za-z0-9]{5,19}/i,
    QQ_RE: /(?:qq|腾讯QQ)[\s:：]*\d{5,12}/i,
    /* 扫描文本：命中返回 {hit:true,type,matched}，否则 {hit:false} */
    scanMessage: function (text) {
      if (!text) return { hit: false };
      var s = String(text), m;
      if ((m = s.match(this.PHONE_RE))) return { hit: true, type: 'phone', matched: m[0] };
      if ((m = s.match(this.WX_RE))) return { hit: true, type: 'wechat', matched: m[0] };
      if ((m = s.match(this.QQ_RE))) return { hit: true, type: 'qq', matched: m[0] };
      return { hit: false };
    },
    /* 记录违规则到 ViolationStore.violations（结构与 databus seedViolations 对齐） */
    recordViolation: function (uidStr, type, content) {
      var hit = this.scanMessage(content);
      var u = window.DataBus && DataBus.byId(uidStr);
      var v = {
        id: uid('VIO'), uid: uidStr, userName: u ? u.name : (uidStr || ''),
        company: (u && u.company) || '', level: 'warn',
        type: type || (hit.hit ? hit.type : 'unknown'),
        desc: '聊天中疑似跳单引流：命中' + (hit.hit ? hit.type : (type || '未知')) + '「' + (hit.matched || content || '') + '」',
        ts: Date.now(), status: 'open', note: ''
      };
      if (window.ViolationStore && typeof ViolationStore.addViolation === 'function') ViolationStore.addViolation(v);
      Timeline.add('jumpcontract', v.id, '防跳单命中', uidStr, { type: v.type, matched: hit.matched || '' });
      emit('engchain:violations', v);
      return v;
    },
    /* 聊天落库前调用：命中才记违规，返回扫描结果 */
    scanAndRecord: function (uidStr, text) {
      var hit = this.scanMessage(text);
      if (hit.hit) { hit.violation = this.recordViolation(uidStr, hit.type, text); }
      return hit;
    }
  };
  window.JumpContract = JumpContract;

  /* ==========================================================================
     7.6 加盟 Franchise（BM-048）
         applyFranchise 扣加盟费 → 加盟关系（engchain-franchise-relations）→ settleFranchiseProfit 分润
     ========================================================================== */
  var FRAN_KEY = 'engchain-franchise-relations';
  var Franchise = {
    KEY: FRAN_KEY,
    all: function () { return parse(FRAN_KEY, []); },
    _write: function (a) { return save(FRAN_KEY, a); },
    /* 按 id 取招商信息（data.js MOCK.franchises） */
    _listing: function (franchiseId) {
      var list = (window.MOCK && MOCK.franchises) || [];
      for (var i = 0; i < list.length; i++) if (list[i].id === franchiseId) return list[i];
      return null;
    },
    /* 演示原型加盟费：优先 payload.fee；否则按资质分级读 unlock.franchise / credits.consume.franchise 档价（元）。
       真实区间价见招商信息 fc.fee.join（文本），以后台 ConfigAPI 配置为准。 */
    _feeOf: function (fr) {
      var cfg = RULE('credits.consume.franchise', null) || RULE('unlock.franchise', null);
      if (!cfg) return 0;
      var qual = (fr.qualLevel || '') + ' ' + (fr.qualCategory || '');
      var tier = /一级|特级/.test(qual) ? cfg.t1 : (/二级|甲级|乙级/.test(qual) ? cfg.t2 : cfg.t3);
      return r2(tier && tier.price ? tier.price : 0);
    },
    /* 申请加盟：扣加盟费（平台收入科目 + 用户表）并建立加盟关系 */
    apply: function (franchiseId, payload) {
      payload = payload || {};
      var me = payload.uid || currentUid();
      if (!me) return { error: '登录态缺失' };
      var fr = this._listing(franchiseId);
      if (!fr) return { error: '招商信息不存在' };
      var u = window.DataBus && DataBus.byId(me);
      var fee = r2(payload.fee != null ? payload.fee : this._feeOf(fr));
      if (!(fee >= 0)) return { error: '加盟费计算失败' };
      if (fee > 0) {
        var tx = Ledger.transfer({ fromUid: me, fromAcct: 'available', toUid: Ledger.PLATFORM, toAcct: 'platform_income',
          amount: fee, bizType: 'franchise_join', bizId: franchiseId, idemKey: 'fr_' + me + '_' + franchiseId,
          remark: '加盟费：' + (fr.name || fr.title || '') });
        if (tx.error) return tx;
        safeMoneyMinus(me, fee, '加盟费：' + (fr.name || fr.title || ''));
      }
      var now = Date.now();
      var rel = {
        id: uid('FR'), franchiseId: franchiseId, franchiseName: fr.name || fr.title || '',
        uid: me, userName: u ? u.name : (payload.userName || me), fee: fee, status: 'active',
        joinedAt: now, expireAt: now + (payload.years || 1) * 365 * 864e5,
        profitShare: { rate: payload.profitRate || 0.01, totalEarned: 0 }
      };
      var a = this.all(); a.push(rel); this._write(a);
      Timeline.add('franchise', rel.id, '提交加盟申请并缴费', me, { fee: fee });
      emit('engchain:franchise', { relation: rel });
      return { ok: true, relation: rel };
    },
    list: function (uidStr) {
      var a = this.all();
      if (uidStr) a = a.filter(function (r) { return r.uid === uidStr; });
      return a;
    },
    /* 分润记账：平台收入 → 加盟商可用；累计 profitShare.totalEarned */
    settleProfit: function (relationId, amount) {
      var a = this.all(), rel = null;
      a.forEach(function (r) { if (r.id === relationId) rel = r; });
      if (!rel) return { error: '加盟关系不存在' };
      var amt = r2(amount);
      if (!(amt > 0)) return { error: '分润金额需大于 0' };
      var tx = Ledger.transfer({ fromUid: Ledger.PLATFORM, fromAcct: 'platform_income', toUid: rel.uid, toAcct: 'available',
        amount: amt, bizType: 'franchise_profit', bizId: relationId,
        idemKey: 'fp_' + relationId + '_' + amt + '_' + Date.now(), remark: '加盟分润', allowNegative: true });
      if (tx.error) return tx;
      rel.profitShare.totalEarned = r2((rel.profitShare.totalEarned || 0) + amt);
      this._write(a);
      if (currentUid() === rel.uid) safeMoneyAdd(rel.uid, amt, '加盟分润');
      Timeline.add('franchise', relationId, '分润入账', rel.uid, { amount: amt });
      emit('engchain:franchise', { relationId: relationId, amount: amt });
      return { ok: true, relation: rel };
    }
  };
  window.Franchise = Franchise;

  /* ---- 导出 ---- */
  window.RULE = RULE;
  window.ConfigAPI = ConfigAPI;
  window.Timeline = Timeline;
  window.Ledger = Ledger;
  window.Referral = Referral;
  window.Rebate = Rebate;

  /* ---- [DEMO SEED] 首次进入预置演示邀请链 + 示例返佣单（空态填充，幂等，不覆盖真实数据） ----
     链：u1(陈建国) → u9(孙小美·独立合伙人) → u5(赵磊)，两级；
     示例单 ben=u1，覆盖 entry/membership/unlock/tool 四来源、paid/settled/frozen/clawback 四状态、L1/L2 两级。
     仅写 Referral/Rebate 的 LS，不动 Ledger/钱包；已有真实链/单则跳过。 */
  (function seedDemoReferralRebate() {
    try {
      var SEED_FLAG = 'engchain-rebate-seed-v';
      if (LS.getItem(SEED_FLAG)) return;
      var now = Date.now(), DAY = 864e5;
      /* 受益人跟随当前登录用户（空兜底 u1），链：ben → u9(独立合伙人) → u5 */
      var ben = currentUid() || 'u1';
      /* 邀请链：仅当现有为空时写入 */
      var links = parse(REF_KEY, []);
      if (!Array.isArray(links)) links = [];
      if (!links.length) {
        links = links.concat([
          { id: 'RF-DEMO-01', inviterId: ben, inviteeId: 'u9', level: 1, rootId: ben, channel: 'register', code: 'ENG9', boundAt: now - 20 * DAY, status: 'active' },
          { id: 'RF-DEMO-02', inviterId: 'u9', inviteeId: 'u5', level: 1, rootId: ben, channel: 'register', code: 'ENG5', boundAt: now - 12 * DAY, status: 'active' }
        ]);
        save(REF_KEY, links);
      }
      /* 示例返佣单：仅当现有为空时写入 */
      var orders = parse(REB_KEY, []);
      if (!Array.isArray(orders)) orders = [];
      if (!orders.length) {
        var mk = function (o) {
          return Object.assign({
            id: '', beneficiaryId: ben, sourceUserId: '', level: 1, tier: 'personal',
            sourceType: 'entry', sourceOrderId: '', baseAmount: 0, rate: 12, fee: 0,
            status: 'frozen', frozenUntil: now + DAY, createdAt: now, settledAt: 0, paidAt: 0,
            walletTxnId: '', clawbackOf: '', idemKey: '', ruleSnapshot: { tier: 'personal', rate: 12 }
          }, o);
        };
        orders = orders.concat([
          mk({ id: 'RB-DEMO-01', sourceUserId: 'u9', level: 1, tier: 'personal', sourceType: 'entry', sourceOrderId: 'DEMO-ENTRY-u9', baseAmount: 2000, rate: 12, fee: 240, status: 'paid', createdAt: now - 30 * DAY, settledAt: now - 29 * DAY, paidAt: now - 29 * DAY, idemKey: 'seed_entry_u9' }),
          mk({ id: 'RB-DEMO-02', sourceUserId: 'u9', level: 1, tier: 'personal', sourceType: 'membership', sourceOrderId: 'DEMO-MB-u9', baseAmount: 388, rate: 12, fee: 46.56, status: 'paid', createdAt: now - 12 * DAY, settledAt: now - 11 * DAY, paidAt: now - 11 * DAY, idemKey: 'seed_mb_u9' }),
          mk({ id: 'RB-DEMO-03', sourceUserId: 'u5', level: 1, tier: 'personal', sourceType: 'unlock', sourceOrderId: 'DEMO-UNLOCK-u5', baseAmount: 99, rate: 12, fee: 11.88, status: 'settled', createdAt: now - 6 * DAY, settledAt: now - 5 * DAY, paidAt: 0, idemKey: 'seed_unlock_u5' }),
          mk({ id: 'RB-DEMO-04', sourceUserId: 'u5', level: 2, tier: 'personal', sourceType: 'tool', sourceOrderId: 'DEMO-TOOL-u5', baseAmount: 100, rate: 8, fee: 8, status: 'frozen', createdAt: now - 1 * DAY, frozenUntil: now + DAY, idemKey: 'seed_tool_u5' }),
          mk({ id: 'RB-DEMO-05', sourceUserId: 'u5', level: 1, tier: 'personal', sourceType: 'unlock', sourceOrderId: 'DEMO-UNLOCK-u5', baseAmount: 99, rate: 12, fee: -11.88, status: 'clawback', clawbackOf: 'RB-DEMO-03', createdAt: now - 4 * DAY, idemKey: 'seed_cb_u5' })
        ]);
        save(REB_KEY, orders);
      }
      LS.setItem(SEED_FLAG, 'v1');
    } catch (e) { /* seed 失败不阻断主流程 */ }
  })();

  /* ==========================================================================
     独立合伙人结算池演示种子（Q4=A）：仅当前身份为 partner 且结算池为空时写入。
     现金进结算池、纯线下、无在线提现；积分仍进个人。金额为演示占位，非对外承诺。
     ========================================================================== */
  (function seedPartnerSettleDemo() {
    try {
      if (!window.PartnerSettleStore) return;
      if (safeDistTier(currentUid() || '') !== 'partner') return;
      var s = PartnerSettleStore.read();
      if (s.logs && s.logs.length) return;
      PartnerSettleStore.add(240, '分销返佣 · L1 成交（线下待结算）', { kind: 'rebate', level: 1, sourceType: 'entry', member: 'u9' });
      var settled = PartnerSettleStore.add(50, '邀请奖励 · 注册（线下已结算）', { kind: 'referral', level: 1, scene: 'register' });
      PartnerSettleStore.settle([settled.logs[0].id]);
      PartnerSettleStore.add(10, '信息发布激励 · 浏览量达标（线下待结算）', { kind: 'reward' });
    } catch (e) { /* seed 失败不阻断主流程 */ }
  })();

  /* ==========================================================================
     省代团队账演示种子（Q1=B/Q2=B+C/Q3=B/Q5/Q6）：仅当前身份为 agent 且团队账为空时写入。
     团队积分 + 团队余额，L1+L2 整网归集；成员无个人账户，收据为团队整体。
     金额为演示占位，非对外承诺。
     ========================================================================== */
  (function seedTeamAccountDemo() {
    try {
      if (!window.TeamAccountStore) return;
      if (safeDistTier(currentUid() || '') !== 'agent') return;
      var s = TeamAccountStore.read();
      if (s.logs && s.logs.length) return;
      TeamAccountStore.setMembers([
        { uid: 'm1', name: '直属成员 · 王工', level: 1, province: '四川' },
        { uid: 'm2', name: '间推成员 · 李工', level: 2, province: '四川' }
      ]);
      TeamAccountStore.addCredit(500, '团队积分 · 成员注册/实名赠予整网归集', { member: 'm1', level: 1 });
      TeamAccountStore.addBalance(240, '分销返佣 · L1 整网归集', { kind: 'rebate', level: 1, sourceType: 'entry', member: 'm1' });
      var settled = TeamAccountStore.addBalance(50, '邀请奖励 · 注册整网归集', { kind: 'referral', level: 1, scene: 'register', member: 'm1' });
      TeamAccountStore.markSettled([settled.logs[0].id]);
      TeamAccountStore.addBalance(10, '信息发布激励 · 浏览量达标整网归集', { kind: 'reward', member: 'm2' });
    } catch (e) { /* seed 失败不阻断主流程 */ }
  })();

  window.Outbox = Outbox;
  window.Sync = Sync;
  window.FormStash = FormStash;
  window.Domain = {
    RULE: RULE, ConfigAPI: ConfigAPI, Timeline: Timeline, Ledger: Ledger, Referral: Referral, Rebate: Rebate,
    Outbox: Outbox, Sync: Sync, FormStash: FormStash, distLevel: distLevel,
    provisionUser: provisionUser,
    safeDistTier: safeDistTier, round2: r2,
    JumpContract: JumpContract, Franchise: Franchise
  };
})();
