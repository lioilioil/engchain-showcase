/* ================================================================
 * enterprise-taxonomy.js — 企业多级分类受控词表 + 发布范围判定
 *
 * 口径（2026-11-27 定稿，见 docs/发布权限-企业多级分类与发布范围属性-方案评审-20261127.md）：
 *   - L1 维持现有两个入驻档：construction 建筑企业 / agency 服务商企业；
 *   - L2 对齐信息发布品类；L3 为经营形态细分；分类仅用于发布权限界定；
 *   - 一个企业可具备多个企业类型（多标签），权限判定任一命中即放行；
 *   - 省代、个人合伙人、团队成员等复合身份不进入本分类树；
 *   - 存量企业 L2/L3 为空时按 L1 放行（D5），不阻断发布，标记「分类待补全」。
 *
 * 降级：本文件缺失时，消费方回退原有认证闸口口径，不阻断发布。
 * ================================================================ */
(function (global) {
  'use strict';

  if (global.ENTERPRISE_TAXONOMY) return;

  /* ---------------- 受控分类树 ----------------
   * l2: { code: { label, cat(服务商业务分类 id, 对齐 SERVICE_CATS), l3: { code: label } } }
   */
  var TAXONOMY = {
    construction: {
      label: '建筑企业',
      l2: {
        'c-material': {
          label: '材料经营',
          l3: { 'c-material-prod': '材料生产企业', 'c-material-dealer': '材料经销/贸易企业' }
        },
        'c-equipment': {
          label: '设备经营',
          l3: { 'c-equipment-leasing': '设备租赁企业', 'c-equipment-owner': '机主/个体设备经营者' }
        },
        'c-labor': {
          label: '劳务分包',
          l3: { 'c-labor-company': '劳务分包公司', 'c-labor-team': '班组/班组长' }
        },
        'c-transport': {
          label: '运输物流',
          l3: { 'c-transport-fleet': '车队/物流公司' }
        },
        'c-construction': {
          label: '工程施工与持证主体',
          l3: { 'c-general': '施工总承包', 'c-specialty': '专业承包', 'c-professional': '设计/勘察/监理/造价机构' }
        }
      }
    },
    agency: {
      label: '服务商企业',
      l2: {
        'qual':      { label: '资质代办',   cat: 'qual',      l3: {} },
        'guarantee': { label: '工程担保',   cat: 'guarantee',  l3: {} },
        'cost':      { label: '造价咨询',   cat: 'cost',       l3: {} },
        'labor':     { label: '劳务派遣',   cat: 'labor',      l3: {} },
        'corp':      { label: '企业服务',   cat: 'corp',       l3: {} },
        'bid':       { label: '招投标',       cat: 'bid',         l3: {} },
        'talent':    { label: '人才证照',     cat: 'talent',      l3: {} },
        'test':      { label: '工程检测',   cat: 'test',       l3: {} },
        'insure':    { label: '工程保险',   cat: 'insure',      l3: {} },
        'supv':      { label: '监理咨询',   cat: 'supv',       l3: {} },
        'audit':     { label: '评估审计',   cat: 'audit',      l3: {} },
        'credit':    { label: '认证信用',   cat: 'credit',     l3: {} }
      }
    }
  };

  function l1List() {
    return Object.keys(TAXONOMY);
  }
  function l2List(l1) {
    var node = TAXONOMY[l1];
    return node ? Object.keys(node.l2) : [];
  }
  function l3List(l1, l2) {
    var node = TAXONOMY[l1] && TAXONOMY[l1].l2[l2];
    return node ? Object.keys(node.l3) : [];
  }
  function l1Label(l1) { var n = TAXONOMY[l1]; return n ? n.label : l1; }
  function l2Label(l1, l2) { var n = TAXONOMY[l1] && TAXONOMY[l1].l2[l2]; return n ? n.label : l2; }
  function l3Label(l1, l2, l3) { var n = TAXONOMY[l1] && TAXONOMY[l1].l2[l2]; return (n && n.l3[l3]) || l3; }
  function isValid(l1, l2, l3) {
    if (!TAXONOMY[l1]) return false;
    if (!l2) return true; /* L1 未细分，存量兜底 */
    var n = TAXONOMY[l1].l2[l2];
    if (!n) return false;
    if (!l3) return true;
    return !!n.l3[l3];
  }

  /* 规范化多标签数组：去重、丢弃非法编码；入参可兼容旧的 L1 字符串数组 */
  function normalizeEntTypes(list, fallbackL1s) {
    var out = [];
    var seen = {};
    function push(l1, l2, l3) {
      if (!l1 || !TAXONOMY[l1]) return;
      l2 = l2 || ''; l3 = l3 || '';
      if (l2 && !TAXONOMY[l1].l2[l2]) l2 = '';
      if (l3 && !(TAXONOMY[l1].l2[l2] && TAXONOMY[l1].l2[l2].l3[l3])) l3 = '';
      var key = l1 + '|' + l2 + '|' + l3;
      if (seen[key]) return;
      seen[key] = true;
      out.push({ l1: l1, l2: l2, l3: l3 });
    }
    if (list && list.length) {
      list.forEach(function (it) {
        if (typeof it === 'string') push(it, '', '');
        else if (it && typeof it === 'object') push(it.l1, it.l2, it.l3);
      });
    }
    if (fallbackL1s && fallbackL1s.length) {
      fallbackL1s.forEach(function (f) {
        if (typeof f === 'string') push(f, '', '');
        else if (f && typeof f === 'object') push(f.l1, f.l2, f.l3);
      });
    }
    return out;
  }

  /* 从入驻记录构造 entTypes：优先 entTypes 多标签，旧记录回退 L1 数组 */
  function entTypesFromEntry(entry) {
    var e = entry || {};
    if (e.entTypes && e.entTypes.length) return normalizeEntTypes(e.entTypes);
    var types = e.types && e.types.length ? e.types : (e.type ? [e.type] : []);
    return normalizeEntTypes(null, types);
  }

  /* 范围匹配：scope { l1: '*' | [...], l2: [...], l3: [...] }；entTypes 任一命中即放行。
     企业侧未细分（l2/l3 为空）时该级不限制（D5 存量按 L1 放行）。 */
  function scopeAllows(scope, entTypes) {
    if (!scope) return true;
    var l1 = scope.l1;
    if (!l1 || l1 === '*') return true;
    if (!entTypes || !entTypes.length) return true; /* 身份缺失：降级放行，不阻断 */
    var l2 = scope.l2 || [], l3 = scope.l3 || [];
    var hit = entTypes.some(function (ent) {
      if (l1.indexOf(ent.l1) < 0) return false;
      if (l2.length && ent.l2 && l2.indexOf(ent.l2) < 0) return false;
      if (l3.length && ent.l3 && l3.indexOf(ent.l3) < 0) return false;
      return true;
    });
    return hit;
  }

  /* 禁用原因文案：按范围反推需要的企业类型 */
  function scopeReason(scope) {
    if (!scope) return '';
    var parts = [];
    var l1 = scope.l1;
    if (l1 && l1 !== '*') {
      var l1Names = l1.map(l1Label).join('、');
      var l2 = scope.l2 || [];
      if (l2.length) {
        var l2Names = l2.map(function (code) {
          var l1c = l1.indexOf(code.charAt(0) === 'c' ? 'construction' : 'agency') >= 0 ? (TAXONOMY.construction.l2[code] ? 'construction' : 'agency') : l1[0];
          return l2Label(l1c, code);
        });
        parts.push(l1Names + ' · ' + l2Names.join('、'));
      } else {
        parts.push(l1Names);
      }
    }
    return parts.length ? '需' + parts.join(' 或 ') + '发布' : '当前企业类型不可发布';
  }

  /* 展示用：entTypes → 标签串（多标签并列；未细分标注待补全） */
  function entTypesLabel(entTypes) {
    if (!entTypes || !entTypes.length) return '分类待补全';
    return entTypes.map(function (ent) {
      var label = l1Label(ent.l1);
      if (ent.l2) { label += ' · ' + l2Label(ent.l1, ent.l2); }
      if (ent.l3) { label += ' · ' + l3Label(ent.l1, ent.l2, ent.l3); }
      return label;
    }).join('、');
  }

  global.ENTERPRISE_TAXONOMY = {
    TAXONOMY: TAXONOMY,
    l1List: l1List,
    l2List: l2List,
    l3List: l3List,
    l1Label: l1Label,
    l2Label: l2Label,
    l3Label: l3Label,
    isValid: isValid,
    normalizeEntTypes: normalizeEntTypes,
    entTypesFromEntry: entTypesFromEntry,
    scopeAllows: scopeAllows,
    scopeReason: scopeReason,
    entTypesLabel: entTypesLabel
  };

})(window);
