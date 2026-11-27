/* ============================================================================
   js/agent-referral.js —— 兼容空壳（原省代招商码模块已随二级身份下线归档）
   ----------------------------------------------------------------------------
   原「总代招募二级企业」的招商码（engchain-agent-invites / agent-invite-logs）
   属二级招募链路，已随独立二级身份一并移除。本文件仅保留 window.AgentReferral
   空导出，避免旧脚本/缓存引用出现未定义报错；不再产生任何招商码或写入旧键。
   个人分销返佣链路（engchain-referral-links）与此无关，保持不变。
   ============================================================================ */
(function (root) {
  'use strict';

  var api = {
    KEYS: { invites: '', logs: '' },
    init: function () { return api; },
    listInvites: function () { return []; },
    getByCode: function () { return null; },
    listByUid: function () { return []; },
    activeCodeFor: function () { return null; },
    recruitState: function () { return { allowCreate: false, canView: false, reason: 'E_NOT_PROVINCE_AGENT' }; },
    createCode: function () { return { error: 'E_CODE_DISABLED', msg: '招商码功能已下线' }; },
    codeFor: function () { return { error: 'E_CODE_DISABLED', msg: '招商码功能已下线' }; },
    uidByCode: function () { return null; },
    revokeCode: function () { return { error: 'E_CODE_DISABLED' }; },
    markUsed: function () { return { error: 'E_CODE_DISABLED' }; },
    listLogs: function () { return []; },
    log: function () { return { ok: true }; },
    cleanupLogs: function () { return { ok: true, count: 0 }; },
    __resetForTest: function () { return { ok: true }; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.AgentReferral = api;
})(typeof self !== 'undefined' ? self : this);
