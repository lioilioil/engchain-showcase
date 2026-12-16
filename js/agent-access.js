/* ============================================================================
   js/agent-access.js —— 旧出口兼容门控矩阵（三档统一真实结算后保留）
   ----------------------------------------------------------------------------
   - 三档（注册 personal / 合伙人 partner / 省代 agent）返佣均经 Rebate 入账、佣金页可提现；
   - 自身余额（wallet 自有经营余额）开放，沿用原门槛，不经本模块改写；
   - 持分销/代理资格即放行旧出口，旧"纯代理测算不可提"隔离已废除；
   - u9 独立合伙人、企业入驻并入注册基础档 12/8。
   纯函数，供各旧出口复用；浏览器 → window.AgentAccess；node → module.exports。
   ============================================================================ */
(function (root) {
  'use strict';

  /* acc 字段（来自 entryAccess）：
     isIndividualPartner, isResident, dist, distTier,
     agent:{active,isProvinceAgent,legacyDistributor} | undefined */
  /* 纯代理：命中省代/代理资格，且不持有任何分销返佣资格（非入驻企业、非独立合伙人）。
     D1=A 并集口径：叠加入驻 / 独立合伙人的代理保留其个人线分销出口，不算纯代理。 */
  function isPureAgent(acc) {
    return !!(acc && acc.agent && acc.agent.active && !acc.dist);
  }

  function agentBlocked(acc) {
    if (!isPureAgent(acc)) return false;
    var a = acc.agent;
    return !a.legacyDistributor;
  }

  /* 旧邀请返佣中心 / 佣金提现 / 海报 / 直达URL：新代理（无分销资格叠加）否定门控 */
  function legacyExitAllowed(exit, acc) {
    acc = acc || {};
    /* 自身余额出口不在旧返佣门控内，单独处理 */
    if (exit === 'ownBalance') return true;
    if (exit === 'agentLedger') return !!(acc.agent && acc.agent.active);
    /* 独立合伙人(u9) / 旧企业入驻(base/limited/resident) 原样放行 */
    if (acc.dist) return true;
    /* 仅纯代理身份：旧返佣出口关闭 */
    return !agentBlocked(acc);
  }

  /* [v3.1] 三档统一真实结算：注册用户/独立合伙人/省代返佣均经 Rebate 入账、在佣金页可提现；
     旧"纯代理测算一律不可提"隔离已废除（新体系纯代理不成立，持分销/代理资格即可提）。 */
  function commissionWithdrawable(acc) {
    if (acc && acc.dist) return true;
    return !!(acc && acc.isProvinceAgent);
  }

  /* [身份对齐 2026-12-05 / v3.1 三档统一] 成员佣金结算路由口径：
     - agent      省代：按授权省内外差异化（同省50/省外12/二级8），经 Rebate 统一结算可提现；
     - internal   纯代理（旧口径兜底，新体系纯代理不成立）：区域内佣金进内部账，不生成独立佣金单；
     - individual 独立合伙人：30/5 经 Rebate 独立结算，走成员提现出口；
     - enterprise 入驻企业：并入注册用户基础档12/8，按既有分销规则结算；
     - none       无分销/代理资格。
     三档均由 Rebate 引擎生成返佣单、统一满50 T+1 提现；本函数只标注路由口径，不改写提现门控。 */
  function settlementRoute(acc) {
    if (acc && acc.isProvinceAgent) return 'agent';
    if (isPureAgent(acc)) return 'internal';
    if (acc && acc.isIndividualPartner) return 'individual';
    if (acc && acc.dist) return 'enterprise';
    return 'none';
  }

  /* 并集门控：任一资格位命中即放行对应既有入口（不新增公司主体资格） */
  function hasAny(bits, flags) {
    if (!bits) return false;
    for (var i = 0; i < flags.length; i++) if (bits[flags[i]]) return true;
    return false;
  }

  var api = {
    legacyExitAllowed: legacyExitAllowed,
    commissionWithdrawable: commissionWithdrawable,
    settlementRoute: settlementRoute,
    agentBlocked: agentBlocked,
    isPureAgent: isPureAgent,
    hasAny: hasAny
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AgentAccess = api;
})(typeof window !== 'undefined' ? window : globalThis);
