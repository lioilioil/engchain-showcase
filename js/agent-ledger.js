/* ============================================================================
   js/agent-ledger.js —— M3-2 台账引擎 / M3-3 自营线单盘 / M3-5 CSV
   ----------------------------------------------------------------------------
   定位：合作工作台团队/区域查看台账，非返佣结算（返佣由 Rebate 引擎沿两级关系链生成、满¥50 T+1 提现，本模块不写 BalanceStore、不参与提现）。内部规则（v0.5 §3.3 / D9/D10/D12/D21/D26）：
   - 计入总盘消费（闭合枚举）：订单成交实付净额 / 积分解锁实付 / 增值服务实付；
     不计入：钱包充值、免费积分面值、入驻认证规费、退款/冲减笔；充值与消费各计一次。
   - T+7 冻结（frozenDays=7 自然日）：消费先入 frozen，满 7 日无退款转 settled；冻结期退款直接剔除。
   - 省代单盘：settled 真实消费实付合计 × grossShare(0.5) 全额归省代；不存在二级约定所得/自留拆分。
   - 退款三层：①冻结期退款剔除；②出冻结正常退款先冲当月红字、不足转次月、部分按比例、无挂账；
     ③后台特殊退款 clawbackRef 等额冲减。
   浏览器 → window.AgentLedger；node → module.exports（纯函数，可注入 config）。
   ============================================================================ */
(function (root) {
  'use strict';

  var DAY = 864e5;

  var DEFAULTS = {
    frozenDays: 7,
    grossShare: 0.5,
    eligibleTypes: ['order_paid_net', 'points_unlock_paid', 'value_added_paid'],
    excludedTypes: ['recharge', 'free_points', 'entry_fee', 'refund_reversal']
  };

  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function monthKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function resolveCfg(over) {
    var c = JSON.parse(JSON.stringify(DEFAULTS));
    over = over || {};
    ['frozenDays', 'grossShare'].forEach(function (k) { if (typeof over[k] === 'number') c[k] = over[k]; });
    if (Array.isArray(over.eligibleTypes)) c.eligibleTypes = over.eligibleTypes;
    if (Array.isArray(over.excludedTypes)) c.excludedTypes = over.excludedTypes;
    return c;
  }

  /* ---------- M3-2 白名单：是否计入总盘消费 ---------- */
  function isEligibleConsumption(type, cfg) {
    cfg = resolveCfg(cfg);
    return cfg.eligibleTypes.indexOf(type) >= 0;
  }
  function isExcludedType(type, cfg) {
    cfg = resolveCfg(cfg);
    return cfg.excludedTypes.indexOf(type) >= 0;
  }

  /* ---------- T+7 冻结：给定当前时间，frozen 是否可转 settled ---------- */
  function settleDue(entry, now, cfg) {
    cfg = resolveCfg(cfg);
    if (!entry || entry.frozenStatus !== 'frozen') return false;
    var born = Number(entry.at) || 0;
    return now >= born + cfg.frozenDays * DAY;
  }

  /* ---------- M3-2 单盘：仅 settled 合格消费 ---------- */
  function settledConsumptions(entries, cfg) {
    cfg = resolveCfg(cfg);
    return (entries || []).filter(function (e) {
      return e.frozenStatus === 'settled' &&
        isEligibleConsumption(e.type, cfg) && !e.clawed && !e.refunded;
    });
  }
  function buildPool(entries, cfg) {
    cfg = resolveCfg(cfg);
    var gross = r2(settledConsumptions(entries, cfg).reduce(function (s, e) { return s + (Number(e.amount) || 0); }, 0));
    return { gross: gross, pool: r2(gross * cfg.grossShare) };
  }

  /* ---------- 自营线：省代直营获客用户 settled 消费 × grossShare 全额归省代 ---------- */
  function selfLineAmount(entries, cfg) {
    cfg = resolveCfg(cfg);
    var base = (entries || []).filter(function (e) {
      return e.frozenStatus === 'settled' &&
        isEligibleConsumption(e.type, cfg) && !e.refunded && !e.clawed;
    }).reduce(function (s, e) { return s + (Number(e.amount) || 0); }, 0);
    return { base: r2(base), amount: r2(base * cfg.grossShare) };
  }

  /* ---------- 单盘小计（省代自营线） ---------- */
  function partitionSubtotals(entries, cfg) {
    cfg = resolveCfg(cfg);
    var self = { line: 'selfLine', settledBase: 0, amount: 0, count: 0 };
    (entries || []).forEach(function (e) {
      if (e.frozenStatus !== 'settled' || e.refunded || e.clawed) return;
      if (isEligibleConsumption(e.type, cfg)) {
        self.settledBase = r2(self.settledBase + (Number(e.amount) || 0));
        self.count++;
      }
    });
    self.amount = r2(self.settledBase * cfg.grossShare);
    return { selfLine: self };
  }

  /* ---------- M3-2 退款三层（纯函数：返回新 entries，不原地改） ----------
     ①冻结期退款 → 剔除（标记 refunded，不计入）；
     ②出冻结正常退款 → 先冲当月 settled 红字，不足转次月，部分按比例，无挂账；
     ③clawbackRef 等额冲减指定笔。 */
  function applyRefund(entries, refund, cfg) {
    cfg = resolveCfg(cfg);
    var list = (entries || []).map(function (e) { return JSON.parse(JSON.stringify(e)); });
    var remaining = r2(Number(refund.amount) || 0);
    var rMonth = monthKey(refund.at || Date.now());
    var line = refund.line || 'selfLine';

    /* ③特殊退款：按 clawbackRef 等额冲减指定笔 */
    if (refund.clawbackRef) {
      var target = list.filter(function (e) { return e.serialNo === refund.clawbackRef && e.line === line; })[0];
      if (target) {
        target.clawed = true;
        target.clawbackOf = refund.clawbackRef;
        target.refunded = true;
        target.refundAmount = r2(target.refundAmount || 0) + remaining;
        return { ok: true, entries: list, offset: remaining, hung: 0 };
      }
    }

    /* ①冻结期退款剔除：同线同笔号或冻结笔直接剔除 */
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (remaining <= 0) break;
      if (e.refunded) continue;
      if (e.frozenStatus === 'frozen' && (!refund.refOf || e.serialNo === refund.refOf)) {
        e.refunded = true; e.refundAmount = r2(e.refundAmount || 0) + (Number(e.amount) || 0);
        remaining = r2(remaining - (Number(e.amount) || 0));
      }
    }

    /* ②出冻结：先冲当月红字，不足转次月，部分按比例，无挂账 */
    var settled = list.filter(function (e) {
      return e.frozenStatus === 'settled' && !e.refunded;
    }).sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    for (var j = 0; j < settled.length && remaining > 0; j++) {
      var s = settled[j];
      var m = monthKey(s.at);
      var take = Math.min(remaining, Number(s.amount) || 0);
      s.redOffset = r2((s.redOffset || 0) + take);
      s.refunded = take >= (Number(s.amount) || 0);
      s.refundAmount = r2(s.refundAmount || 0) + take;
      s.offsetMonth = m === rMonth ? 'current' : 'next';
      remaining = r2(remaining - take);
    }
    return { ok: true, entries: list, offset: r2((Number(refund.amount) || 0) - remaining), hung: remaining };
  }

  /* ---------- M3-5 CSV 字段齐套（当前月；空台账导表头） ---------- */
  var CSV_HEADERS = ['流水号', '时间', '主体', '类型', '金额', '订单号', '冻结状态', '冲减记录', '税项', '余额', '税前', '预扣率', '预扣税额', '税后实发', '税单号'];
  function toCsv(entries, month, opts) {
    opts = opts || {};
    var rows = [CSV_HEADERS.join(',')];
    (entries || []).forEach(function (e) {
      if (month && monthKey(e.at) !== month) return;
      if (opts.line && e.line !== opts.line) return;
      var tax = e.tax || {};
      var cells = [
        e.serialNo || '', isoDate(e.at), e.subject || '', e.type || '',
        num(e.amount), e.orderNo || '', e.frozenStatus || '',
        (e.redOffset ? '红字冲减' + e.redOffset : '') + (e.clawed ? ';clawback:' + e.clawbackOf : ''),
        tax.scheme || '', num(e.balanceAfter),
        num(tax.gross), tax.rate != null ? (tax.rate * 100 + '%') : '',
        num(tax.tax), num(tax.net), tax.certNo || ''
      ];
      rows.push(csvRow(cells));
    });
    return rows.join('\n');
  }
  function isoDate(ts) { var d = new Date(ts || Date.now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function num(n) { return (Number(n) || 0).toFixed(2); }
  function csvRow(cells) {
    return cells.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',');
  }

  var api = {
    DAY: DAY,
    DEFAULTS: DEFAULTS,
    resolveCfg: resolveCfg,
    isEligibleConsumption: isEligibleConsumption,
    isExcludedType: isExcludedType,
    settleDue: settleDue,
    settledConsumptions: settledConsumptions,
    buildPool: buildPool,
    selfLineAmount: selfLineAmount,
    partitionSubtotals: partitionSubtotals,
    applyRefund: applyRefund,
    toCsv: toCsv,
    CSV_HEADERS: CSV_HEADERS,
    round2: r2,
    monthKey: monthKey
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AgentLedger = api;
})(typeof window !== 'undefined' ? window : globalThis);
