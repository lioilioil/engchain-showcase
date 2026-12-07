/* ============================================================================
   js/agent-access.js —— M3-7 旧返佣出口门控矩阵（D11/F-01/F-06/D31 并集）
   ----------------------------------------------------------------------------
   - 新代理身份（总代）的测算佣金不可提现、不进旧返佣中心/海报/直达URL；
   - 自身余额（wallet 自有经营余额）开放，沿用原门槛，不经本模块改写；
   - 叠加个人合伙人：保留其返佣/提现入口（并集门控，各资格位独立不互关）；
   - u9 个人合伙人、旧 base/limited 企业正常。
   纯函数，供各旧出口复用；浏览器 → window.AgentAccess；node → module.exports。
   ============================================================================ */
(function (root) {
  'use strict';

  /* acc 字段（来自 entryAccess）：
     isIndividualPartner, isResident, dist, distTier,
     agent:{active,isProvinceAgent,legacyDistributor} | undefined */
  /* 纯代理：命中省代/代理资格，且不持有任何分销返佣资格（非入驻企业、非个人合伙人）。
     D1=A 并集口径：叠加入驻 / 个人合伙人的代理保留其个人线分销出口，不算纯代理。 */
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
    /* 个人合伙人(u9) / 旧企业入驻(base/limited/resident) 原样放行 */
    if (acc.dist) return true;
    /* 仅纯代理身份：旧返佣出口关闭 */
    return !agentBlocked(acc);
  }

  /* 测算佣金是否可提现：纯代理测算一律不可提（平台不付款）；叠加分销资格者按各自既有规则放行 */
  function commissionWithdrawable(acc) {
    if (isPureAgent(acc)) return false;
    return true;
  }

  /* [身份对齐 2026-12-05] 成员佣金结算路由口径：
     - internal   纯代理：省代负责区域内用户佣金进省代内部账，平台不生成成员独立佣金单；
     - individual 叠加个人合伙人：区域外用户佣金按个人合伙人身份独立结算，走成员提现出口；
     - enterprise 入驻企业：按既有企业分销规则结算；
     - none       无分销/代理资格。
     两条链路独立记账、互不混同；本函数只标注路由口径，不改写既有提现门控。 */
  function settlementRoute(acc) {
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
