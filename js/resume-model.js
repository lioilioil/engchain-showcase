/* ============================================================
   工程链：简历档案共享模型（个人专业入驻 / 简历编辑 双入口同源）
   枚举字典 · 默认结构 · 完成判定 · 完整度进度 · 旧值归一
   纯函数模块，无 DOM 依赖；须在 stores.js 之后、页面内联脚本之前加载。
   ============================================================ */
(function () {
  'use strict';

  /* ---- 枚举字典（双入口同源，唯一取值来源） ---- */
  var JOB_STATUS = ['在职-考虑机会', '在职-暂不考虑', '离职-可立即到岗', '应届毕业生'];
  var ARRIVAL_TIME = ['1周内到岗', '2周内到岗', '1个月内到岗', '1-3个月到岗', '面议'];
  var DEGREES = ['高中', '大专', '本科', '硕士', '博士'];
  var WORK_TYPES = ['全职', '兼职', '实习', '不限'];
  var TITLE_LEVELS = ['正高级', '高级', '中级', '初级', '员级', '无职称'];

  /* 旧值 / 异写 → 统一枚举归一表（兼容历史数据回显） */
  var JOB_STATUS_ALIAS = { '离职-正在找工作': '离职-可立即到岗' };
  var ARRIVAL_ALIAS = {
    '随时到岗': '1周内到岗',
    '一周内': '1周内到岗',
    '一个月内': '1个月内到岗',
    '三个月内': '1-3个月到岗',
    '不确定': '面议'
  };

  function normalizeEnum(val, list, alias) {
    if (val == null) return '';
    var s = String(val).trim();
    if (!s) return '';
    if (list.indexOf(s) >= 0) return s;
    if (alias && alias[s]) return alias[s];
    return s; /* 未知自定义值保留，不强行丢弃 */
  }

  /* 薪资取值：优先 salaryRange，回退旧键 salary */
  function salaryOf(ji) {
    ji = ji || {};
    return ji.salaryRange || ji.salary || '';
  }

  function maskPhone(mobile) {
    if (!mobile) return '';
    var s = String(mobile).replace(/\D/g, '');
    if (s.length < 7) return String(mobile);
    return s.slice(0, 3) + '****' + s.slice(-4);
  }

  function defaultProfile() {
    return {
      basic: { gender: '', birth: '', location: '', jobStatus: '', mobile: '', email: '', titleLevel: '', wechat: '', address: '' },
      education: [], work: [], project: [], skills: [],
      jobIntent: { position: '', salary: '', salaryRange: '', minAcceptable: '', certSubsidy: '', arrivalTime: '', location: '', workType: '' },
      intro: '', resumeFile: '', regStatus: null, socialSecurity: null
    };
  }

  /* 归一历史数据：补默认键、枚举归一、薪资双读兼容，返回新对象不改动入参 */
  function normalizeProfile(profile) {
    var p = profile || {};
    var def = defaultProfile();
    var basic = Object.assign({}, def.basic, p.basic || {});
    basic.jobStatus = normalizeEnum(basic.jobStatus, JOB_STATUS, JOB_STATUS_ALIAS);
    basic.titleLevel = normalizeEnum(basic.titleLevel, TITLE_LEVELS);
    var ji = Object.assign({}, def.jobIntent, p.jobIntent || {});
    ji.arrivalTime = normalizeEnum(ji.arrivalTime, ARRIVAL_TIME, ARRIVAL_ALIAS);
    ji.workType = normalizeEnum(ji.workType, WORK_TYPES);
    if (!ji.salaryRange && ji.salary) ji.salaryRange = ji.salary;
    return {
      basic: basic,
      education: (p.education || []).slice(),
      work: (p.work || []).slice(),
      project: (p.project || []).slice(),
      skills: (p.skills || []).slice(),
      jobIntent: ji,
      intro: p.intro || '',
      resumeFile: p.resumeFile || '',
      regStatus: p.regStatus || null,
      socialSecurity: p.socialSecurity || null
    };
  }

  /* 门控布尔：简历是否完成（jobseeker 投递门槛，与入驻提交同一口径） */
  function isResumeComplete(profile) {
    var p = profile || {};
    var b = p.basic || {};
    var ji = p.jobIntent || {};
    var basicOk = !!(b.gender && b.birth && b.location && b.jobStatus && b.mobile);
    var eduOk = (p.education || []).length > 0;
    var workOk = (p.work || []).length > 0;
    var intentOk = !!(ji.position && salaryOf(ji) && ji.location && ji.workType);
    var introOk = !!(p.intro && String(p.intro).trim());
    return basicOk && eduOk && workOk && intentOk && introOk;
  }

  /* 完整度进度：18 项（basic 8 + intent 4 + 列表 4 + 文本 2） */
  function resumeProgress(profile) {
    var p = normalizeProfile(profile);
    var b = p.basic, ji = p.jobIntent;
    var checks = [
      !!b.gender, !!b.birth, !!b.location, !!b.jobStatus, !!b.mobile,
      !!b.wechat, !!b.address, !!b.titleLevel,
      !!ji.position, !!salaryOf(ji), !!ji.location, !!ji.workType,
      (p.education || []).length > 0, (p.work || []).length > 0,
      (p.project || []).length > 0, (p.skills || []).length > 0,
      !!(p.intro && String(p.intro).trim()), !!p.resumeFile
    ];
    var filled = checks.filter(Boolean).length;
    var total = checks.length;
    return { filled: filled, total: total, pct: Math.round(filled / total * 100) };
  }

  window.ResumeModel = {
    JOB_STATUS: JOB_STATUS,
    ARRIVAL_TIME: ARRIVAL_TIME,
    DEGREES: DEGREES,
    WORK_TYPES: WORK_TYPES,
    TITLE_LEVELS: TITLE_LEVELS,
    normalizeEnum: normalizeEnum,
    salaryOf: salaryOf,
    maskPhone: maskPhone,
    defaultProfile: defaultProfile,
    normalizeProfile: normalizeProfile,
    isResumeComplete: isResumeComplete,
    resumeProgress: resumeProgress
  };
})();
