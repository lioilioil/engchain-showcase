/* ============================================================================
   js/agent-demo.js —— M3-9 u11 播种 + 硬刷新重置（DEMO_SCENARIOS）
   ----------------------------------------------------------------------------
   - u11 四川总代（自营线：充值不进、frozen/settled/冲减、法定税、自营线全额、
     团队 admin+member、叠加个人合伙人示例、清理日志样例）；
   - reset 仅清代理体系键+清理日志，绝不覆盖 u9/u10/u1-u8 种子；
   - 示例数字均为「模拟测算」。浏览器 → window.AgentDemo；node → module.exports。
   ============================================================================ */
(function (root) {
  'use strict';
  var DAY = 864e5;

  function deps() {
    var S = (typeof window !== 'undefined' && window.AgentStore) || (typeof require === 'function' ? require('./agent-store.js') : null);
    var L = (typeof window !== 'undefined' && window.AgentLedger) || (typeof require === 'function' ? require('./agent-ledger.js') : null);
    var T = (typeof window !== 'undefined' && window.AgentTax) || (typeof require === 'function' ? require('./agent-tax.js') : null);
    var A = (typeof window !== 'undefined' && window.AuthStore) || null;
    return { S: S, L: L, T: T, A: A };
  }

  var AUTH_BACKUP_KEY = 'engchain-agent-auth-backup';

  /* 重置：仅清代理体系键，不动 databus 用户种子 / BalanceStore / 既有合同 */
  function reset(opts) {
    opts = opts || {};
    var S = deps().S;
    if (S && typeof S.reset === 'function') S.reset();
    var st = opts.store || (typeof window !== 'undefined' && window.localStorage);
    if (st) {
      /* 恢复 seed 前的 auth 备份（u11 兼任个人合伙人标记还原，不覆盖 databus u9/u1 等种子） */
      try {
        var backup = st.getItem(AUTH_BACKUP_KEY);
        if (backup) { st.setItem('engchain-auth', backup); st.removeItem(AUTH_BACKUP_KEY); }
      } catch (e) {}
      /* 仅移除本阶段播种的演示组织，保留 M1/M2 既有 org1/org2/org3 与用户种子 */
      try {
        var orgs = JSON.parse(st.getItem('engchain-orgs') || '[]');
        if (Array.isArray(orgs)) {
          var kept = orgs.filter(function (o) { return o.orgId !== 'org-a11'; });
          st.setItem('engchain-orgs', JSON.stringify(kept));
        }
      } catch (e) {}
    }
    return { ok: true, cleared: ['province-agents', 'agent-ledger', 'agent-behavior', 'behavior-cleanup-log', 'org-a11', AUTH_BACKUP_KEY] };
  }

  function seed(opts) {
    opts = opts || {};
    var d = deps(), S = d.S, L = d.L, T = d.T;
    if (!S) return { error: 'E_DEPS_MISSING' };
    reset(opts);
    var now = Date.now();

    /* ---- R-15 兼任并集：播种前备份原 auth，reset 时还原（仅浏览器环境；node 测试跳过） ----
       合伙人标记本身不在这里写了：这里是"谁当前登录就给谁加"，而 seed() 也被
       u3（省代申请人）等场景调用，会被套上不属于自己的合伙人身位；
       且该写入只落在 L2 AuthStore、与 L1 用户表快照不一致，页面下次启动时
       ensureCurrentSynced() 会按用户表覆盖回去（表现为刷新后身份回退）。
       现在由 databus 里 u11 系列场景显式调用 grantUnionPartner() 写入。 */
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        if (!window.localStorage.getItem(AUTH_BACKUP_KEY)) {
          window.localStorage.setItem(AUTH_BACKUP_KEY, window.localStorage.getItem('engchain-auth') || '');
        }
      } catch (e) {}
    }

    /* ---- u11 四川总代（active） ---- */
    var pa = {
      id: 'pa-u11', uid: 'u11', province: '四川省', provinceCode: '510000',
      branchCompany: { name: '四川华建工程管理有限公司', uscc: '91510000MA6K9L8M7N', license: '营业执照', legalRep: '林振华', contact: '林振华', phone: '13900000011',
        shortName: '华建管理', address: '成都市锦江区东大街下东大街段216号喜年广场A座22楼', founded: '2011-05-26',
        capital: '800万元', staffSize: '51-100人', industry: '工程管理服务业', website: 'https://www.huajian-gc.example.com',
        scope: '工程管理服务 · 工程造价咨询 · 招标代理 · 房屋建筑工程施工 · 市政公用工程施工' },
      status: 'active', appointedAt: now - 30 * DAY, appointedBy: 'admin', source: 'seed',
      rejects: [], statusLog: [{ operator: 'admin', at: now - 30 * DAY, reason: '播种开通', fromStatus: '', toStatus: 'active' }],
      provinceHistory: [], sealedAt: 0, orgId: 'org-a11', legalRep: '林振华',
      admins: ['u11'], materials: ['建筑工程施工总承包贰级证书'], fee: 0,
      /* 叠加个人合伙人示例（并集，独立布尔，不合并身份） */
      union: { individualPartner: true }
    };
    S.saveProvince(pa);

    /* ---- 台账样例：自营线 直营消费8000 → ×50% 全额归省代；充值笔不计入基数 ---- */
    S.appendEntry({ serialNo: 'ALG-DEMO-03', line: 'selfLine', type: 'order_paid_net', amount: 8000, orderNo: 'DEMO-ORD-03', subject: 'u21', channelOwner: 'u11', frozenStatus: 'settled', at: now - 12 * DAY, month: L.monthKey(now - 12 * DAY), balanceAfter: 0 });
    S.appendEntry({ serialNo: 'ALG-DEMO-02', line: 'selfLine', type: 'order_paid_net', amount: 3000, orderNo: 'DEMO-ORD-02', subject: 'u21', channelOwner: 'u11', frozenStatus: 'frozen', at: now - 1 * DAY, month: L.monthKey(now - 1 * DAY), balanceAfter: 0 });
    /* 充值笔：明确不计入自营线基数 */
    S.appendEntry({ serialNo: 'ALG-DEMO-04', line: 'selfLine', type: 'recharge', amount: 5000, orderNo: 'DEMO-RC-01', subject: 'u21', channelOwner: 'u11', frozenStatus: 'settled', at: now - 9 * DAY, month: L.monthKey(now - 9 * DAY), balanceAfter: 0 });

    /* ---- 法定税列（方案A 示例：自营所得 1000 → 预扣示例） ---- */
    if (T) {
      var tax = T.laborWithholding(1000);
      S.appendEntry({ serialNo: 'ALG-DEMO-TAX', line: 'selfLine', type: 'tax_note', amount: 0, subject: 'u21', frozenStatus: 'settled', at: now - 10 * DAY, month: L.monthKey(now - 10 * DAY), tax: { scheme: 'labor', gross: tax.gross, rate: tax.rate, tax: tax.tax, net: tax.net, certNo: 'EC-DEMO-001' }, balanceAfter: 0 });
    }

    /* ---- 行为清理日志样例（M1-10） ---- */
    S.appendCleanupLog({ operator: 'admin', at: now - 5 * DAY, rangeStart: now - 90 * DAY, rangeEnd: now - 30 * DAY, count: 3 });

    /* ---- M3-10 团队：在 OrgsStore 建 u11 公司组织（复用既有团队树，不另造） ----
       legalRep 由执照法定代表人派生只读；admin 可操作；member 日常。
       仅浏览器环境有 OrgsStore/localStorage；node 测试跳过。 */
    if (typeof window !== 'undefined' && window.OrgsStore) {
      try {
        var raw = JSON.parse(window.localStorage.getItem('engchain-orgs') || '[]');
        if (!Array.isArray(raw)) raw = [];
        var exists = {}; raw.forEach(function (o) { exists[o.orgId] = true; });
        if (!exists['org-a11']) raw.push({
          orgId: 'org-a11', co: '四川华建工程管理有限公司', shortName: '华建管理',
          code: pa.branchCompany.uscc, legal: '林振华', entryTypes: ['province_agent'],
          entStatus: 'active', expireAt: now + 365 * DAY, ownerUid: 'u11', memberLimit: 10,
          members: [
            { uid: 'u11', role: 'owner', status: 'active', joinedAt: now - 30 * DAY },
            { uid: 'u11a', role: 'admin', status: 'active', joinedAt: now - 25 * DAY }
          ],
          invites: [], joins: [], ownerClaims: []
        });
        window.localStorage.setItem('engchain-orgs', JSON.stringify(raw));
      } catch (e) {}
    }

    return { ok: true, seeded: ['pa-u11'], note: '示例数字均为模拟测算，非税务意见，非实际代扣金额' };
  }

  var api = { seed: seed, reset: reset, DEMO_SCENARIOS: { seed: seed, reset: reset } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AgentDemo = api;
})(typeof window !== 'undefined' ? window : globalThis);
