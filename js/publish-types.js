/* ================================================================
 * publish-types.js — 16类信息注册表（详细8类 + 简要8类）
 * 被以下页面共用：
 *   - js/publish-type-sheet.js   （底部类型选择弹窗，全产品唯一类型选择交互；guide/editor/brief 复用）
 *   - pages/publish/guide.html   （对话式发布引导）
 *   - pages/publish/editor.html  （详细类：按 type 渲染专属结构）
 *   - pages/publish/brief-editor.html （简要类：一句话AI分析+文件发布）
 *
 * 命名口径（2026-10-09 与用户确认）：
 *   详细类：材料-供应 / 劳务-供应 / 设备-供应 / 运输-供应 / 建筑企业-招商 /
 *          建企转让-需求 / 人才-招聘 / 提供服务-服务商
 *   简要类：材料-需求 / 劳务-需求 / 设备-需求 / 运输-需求 /
 *          项目合作-需求 / 收购或控股建筑企业-需求 / 人才应聘-需求 / 我要找服务-需求
 *          （agency-demand 2026-11-04 起二级选择服务业务分类 12 类，见 SERVICE_CATS）
 * 判定逻辑：长期存在方 / 先发生方发布详细类；一次性意向方发布简要类。
 * 招标不单独成类，发布详细类的需求即承载招标语义。
 * ================================================================ */
(function (global) {
  var PUBLISH_TYPES = {

    /* ===================== 详细类（8）：企业认证即可发布 ===================== */
    'material-supply': {
      cat: '材料', role: 'supply', group: 'supply', detailLevel: 'detail',
      label: '材料-供应', sub: '卖建材',
      guideLabel: '我有材料要卖', guideSub: '材料生产企业 / 经销商发布供应',
      nav: '发布材料供应', desc: '你有材料要卖'
    },
    'labor-supply': {
      cat: '劳务', role: 'supply', group: 'supply', detailLevel: 'detail',
      label: '劳务-供应', sub: '班组供应 / 分包承接',
      guideLabel: '我有班组要接活', guideSub: '劳务公司 / 班组长发布供应',
      nav: '发布劳务供应', desc: '你有班组要接活'
    },
    'equipment-supply': {
      cat: '设备', role: 'supply', group: 'supply', detailLevel: 'detail',
      label: '设备-供应', sub: '塔吊/挖机/脚手架等',
      guideLabel: '我有设备可租可卖', guideSub: '租赁公司 / 机主发布供应',
      nav: '发布设备供应', desc: '你有设备要出租或出售'
    },
    'transport-supply': {
      cat: '运输', role: 'supply', group: 'supply', detailLevel: 'detail',
      label: '运输-供应', sub: '砂石/混凝土/设备运输',
      guideLabel: '我有车队运力', guideSub: '物流 / 运输公司发布供应',
      nav: '发布运输供应', desc: '你有车队、线路与运力'
    },
    'franchise-supply': {
      cat: '资质招商', role: 'supply', group: 'resource', detailLevel: 'detail',
      label: '建筑企业-招商', sub: '加盟招商 / 单项目合作',
      guideLabel: '我司招加盟 / 单项目合作', guideSub: '总公司招商，长期合作',
      nav: '发布招商', desc: '招加盟、开分公司、单项目合作'
    },
    'trade-supply': {
      cat: '建企买卖', role: 'supply', group: 'resource', detailLevel: 'detail',
      label: '建企转让-需求', sub: '转让公司股权与资质',
      guideLabel: '我要转让公司', guideSub: '转让公司股权与资质',
      nav: '发布建企转让', desc: '转让公司、资质，找买家'
    },
    'personnel-demand': {
      cat: '招聘', role: 'demand', group: 'resource', detailLevel: 'detail',
      label: '人才-招聘', sub: '企业招人',
      guideLabel: '企业方，我要招人', guideSub: '发布详细招聘岗位',
      nav: '发布招聘', desc: '企业发岗位，收简历'
    },
    'agency-supply': {
      cat: '服务商', role: 'supply', group: 'supply', detailLevel: 'detail',
      label: '提供服务-服务商', sub: '资质/担保/造价/检测/保险/监理…12 类',
      guideLabel: '我是服务商，提供服务', guideSub: '资质代办 / 检测 / 保险 / 监理等 12 类服务',
      nav: '发布服务', desc: '服务商挂服务菜单',
      viaSeller: true
    },

    /* ===================== 简要类（8）：个人认证即可发布 ===================== */
    'material-demand': {
      cat: '材料', role: 'demand', group: 'supply', detailLevel: 'brief',
      label: '材料-需求', sub: '一句话采购',
      guideLabel: '我要采购材料', guideSub: '项目采购询价，一句话发布',
      nav: '发布材料需求', desc: '你要采购材料'
    },
    'labor-demand': {
      cat: '劳务', role: 'demand', group: 'supply', detailLevel: 'brief',
      label: '劳务-需求', sub: '一句话用工',
      guideLabel: '我要找工人干活', guideSub: '项目分包 / 找班组，一句话发布',
      nav: '发布用工需求', desc: '你要找工人干活'
    },
    'equipment-demand': {
      cat: '设备', role: 'demand', group: 'supply', detailLevel: 'brief',
      label: '设备-需求', sub: '买卖 / 租赁一句话',
      guideLabel: '我要租或买设备', guideSub: '项目急租 / 采购，一句话发布',
      nav: '发布设备需求', desc: '你要租或买设备'
    },
    'transport-demand': {
      cat: '运输', role: 'demand', group: 'supply', detailLevel: 'brief',
      label: '运输-需求', sub: '租赁 / 承包一句话',
      guideLabel: '我要用车运输', guideSub: '项目运输 / 租赁承包，一句话发布',
      nav: '发布运输需求', desc: '你要用车运输'
    },
    'franchise-demand': {
      cat: '资质招商', role: 'demand', group: 'resource', detailLevel: 'brief',
      label: '项目合作-需求', sub: '想项目合作 / 加盟',
      guideLabel: '我想加盟或项目合作', guideSub: '加入总公司 / 单项目合作',
      nav: '发布加盟意向', desc: '你想找资质合作，发需求'
    },
    'trade-demand': {
      cat: '建企买卖', role: 'demand', group: 'resource', detailLevel: 'brief',
      label: '收购或控股建筑企业-需求', sub: '收购带资质公司',
      guideLabel: '我要收购公司', guideSub: '收购 / 控股建筑企业',
      nav: '发布收购意向', desc: '买公司、控股，提收购意向'
    },
    'talent-supply': {
      cat: '求职', role: 'demand', group: 'resource', detailLevel: 'brief',
      label: '人才应聘-需求', sub: '一句话求职 + 简历',
      guideLabel: '个人，我要找工作', guideSub: '求职简历 / 求职意向',
      nav: '发布应聘', desc: '人才发求职意向，等企业联系'
    },
    'agency-demand': {
      cat: '服务商', role: 'demand', group: 'supply', detailLevel: 'brief',
      label: '我要找服务-需求', sub: '资质/担保/造价/检测/保险/监理…12 类直达',
      guideLabel: '我要找服务办事', guideSub: '选业务分类直达：资质、担保、造价、检测、保险、监理…12 类',
      nav: '发布找服务需求', desc: '你要办资质、做检测、上保险等，选分类直达',
      serviceCats: true
    },

  };

  /* ================================================================
   * SERVICE_CATS — 服务业务分类注册表（12 类）
   * 与服务广场（pages/agency/index.html 的 CATS）同口径：
   *   id 一致、label 一致；此处用于发布侧「我要找服务」分类选择、
   *   服务商发布的服务类目、供需列表服务子 tab。
   * 2026-11-04 由服务广场 5→12 类方案同步建立。
   * ================================================================ */
  var SERVICE_CATS = [
    { id: 'qual', label: '资质代办', sub: '办资质 / 升级 / 增项 / 延续' },
    { id: 'guarantee', label: '工程担保', sub: '投标 / 履约 / 预付款保函' },
    { id: 'cost', label: '造价咨询', sub: '预算编制 / 结算审核 / 全过程' },
    { id: 'labor', label: '劳务派遣', sub: '用工派遣 / 班组合作' },
    { id: 'corp', label: '企业服务', sub: '工商注册 / 记账报税' },
    { id: 'bid', label: '招投标', sub: '标书编制 / 投标代办 / 电子标' },
    { id: 'talent', label: '人才证照', sub: '建造师配置 / 职称 / 特种作业证' },
    { id: 'test', label: '工程检测', sub: '见证取样 / 桩基结构 / 消防防雷' },
    { id: 'insure', label: '工程保险', sub: '建工意外 / 雇主责任 / 安责险' },
    { id: 'supv', label: '监理咨询', sub: '工程监理 / 全过程咨询' },
    { id: 'audit', label: '评估审计', sub: '资产评估 / 财务审计 / 决算' },
    { id: 'credit', label: '认证信用', sub: 'ISO / AAA 信用 / 高新申报' }
  ];

  /* ================================================================
   * 发布范围属性 publishScope（2026-11-27 定稿，见方案评审文档）
   *   l1: '*' = 两类企业均可（需求侧不按类别限制，D6）；数组 = 允许的大类
   *   l2 / l3: 可空 = 该级不限制；供应侧按经营类别收紧
   *   个人身份通道不按企业范围判定，仍走现有认证资格闸口。
   * ================================================================ */
  var PUBLISH_SCOPES = {
    'material-supply':  { l1: ['construction'], l2: ['c-material'] },
    'material-demand':  { l1: '*' },
    'labor-supply':    { l1: ['construction'], l2: ['c-labor'] },
    'labor-demand':    { l1: '*' },
    'equipment-supply': { l1: ['construction'], l2: ['c-equipment'] },
    'equipment-demand': { l1: '*' },
    'transport-supply': { l1: ['construction'], l2: ['c-transport'] },
    'transport-demand': { l1: '*' },
    'franchise-supply': { l1: ['construction'], l2: ['c-construction'], l3: ['c-general', 'c-specialty'] },
    'franchise-demand': { l1: '*' },
    'trade-supply':     { l1: ['construction'], l2: ['c-construction'] },
    'trade-demand':    { l1: '*' },
    'personnel-demand': { l1: ['construction', 'agency'] },
    'talent-supply':   null, /* 个人应聘通道，范围由现有应聘资格闸口处理 */
    'agency-supply':   { l1: ['agency'] },
    'agency-demand':   { l1: '*' }
  };
  Object.keys(PUBLISH_TYPES).forEach(function (k) {
    PUBLISH_TYPES[k].publishScope = PUBLISH_SCOPES[k] || null;
  });

  /* 从账号解析企业多标签 entTypes：优先身份快照，回退入驻记录/旧 L1 数组 */
  function entTypesOfAccount(acc) {
    var idy = (acc && acc.identity) || {};
    if (idy.entTypes && idy.entTypes.length) return idy.entTypes;
    var entry = acc && acc.entry;
    if (entry && entry.entTypes && entry.entTypes.length) return entry.entTypes;
    var types = idy.entryTypes || (acc && acc.types) || (entry && entry.types) || (entry && entry.type ? [entry.type] : []);
    if (window.ENTERPRISE_TAXONOMY) return window.ENTERPRISE_TAXONOMY.normalizeEntTypes(null, types);
    return (types || []).map(function (t) { return { l1: t, l2: '', l3: '' }; });
  }

  /* 企业范围判定：仅企业身份参与；个人通道放行；分类模块缺失时降级放行 */
  function scopeOkForAccount(key, acc) {
    var t = PUBLISH_TYPES[key];
    if (!t) return true;
    var scope = t.publishScope;
    if (!scope || !window.ENTERPRISE_TAXONOMY) return true;
    var idy = (acc && acc.identity) || {};
    var isEnterprise = idy.enterprise === 'verified' || idy.enterprise === 'resident';
    if (!isEnterprise) return true;
    return window.ENTERPRISE_TAXONOMY.scopeAllows(scope, entTypesOfAccount(acc));
  }

  function scopeDeniedReason(key) {
    var t = PUBLISH_TYPES[key];
    if (t && t.publishScope && window.ENTERPRISE_TAXONOMY) {
      return window.ENTERPRISE_TAXONOMY.scopeReason(t.publishScope);
    }
    return '当前企业类型不可发布该信息';
  }

  /* 当前身份可发布的 16 类列表（按新权限口径）：
     - 游客/未认证：不可发布
     - 个人认证（实名）/个人入驻：仅简要类（应聘类个人仅人才应聘-需求）
     - 企业认证/入驻：详细类 + 简要类，并叠加企业经营类别范围判定
     - 单一合伙人身份：仅分销推荐，不直接发布（返回空） */
  function availableTypesByAccount(acc) {
    var out = [];
    try {
      /* acc 为 entryAccess() 返回对象（含 identity=deriveIdentity() 结果） */
      var idy = (acc && acc.identity) ? acc.identity : {};
      var isEnterprise = idy.enterprise === 'verified' || idy.enterprise === 'resident';
      var isPersonal = idy.personal === 'verified' || idy.personal === 'professional' || idy.personal === 'full';
      var isApplicant = idy.personal === 'professional' || idy.personal === 'full';
      var isPurePartner = idy.personal === 'partner' && !isEnterprise;
      if (isPurePartner) return out; /* 单一合伙人身份仅分销推荐，不直接发布 */
      Object.keys(PUBLISH_TYPES).forEach(function (k) {
        var t = PUBLISH_TYPES[k];
        if (t.hide) return;
        if (t.detailLevel === 'detail' && !isEnterprise) return;
        if (t.detailLevel === 'brief' && !isEnterprise && !isPersonal) return;
        /* 人才应聘-需求仅应聘类个人可发（企业侧不代发求职） */
        if (t.cat === '求职' && !isApplicant) return;
        /* 企业经营类别范围判定（供应侧收紧，需求侧不限） */
        if (!scopeOkForAccount(k, acc)) return;
        out.push(k);
      });
    } catch (e) { out = []; }
    return out;
  }

  /* type → 编辑器 URL（简要类 → brief-editor.html，详细类 → editor.html）；
     无效 / 隐藏类型回到对话式发布引导 guide.html（独立 choose.html 已移除） */
  function editorHref(typeKey) {
    var t = PUBLISH_TYPES[typeKey];
    if (!t || t.hide) return 'guide.html';
    var q = 'type=' + encodeURIComponent(typeKey);
    if (t.viaSeller) q += '&via=seller';
    return (t.detailLevel === 'brief' ? 'brief-editor.html?' : 'editor.html?') + q;
  }

  /* 兼容旧接口：按角色返回可发 type（类型选择弹窗统一用 availableTypesByAccount） */
  function availableTypes(acc, role) {
    var all = availableTypesByAccount(acc);
    return all.filter(function (k) { return !role || PUBLISH_TYPES[k].role === role; });
  }

  /* 单类型发布资格判定：先过现有认证闸口，再叠加企业范围；返回 { ok, reason } */
  function canPublishType(typeKey, acc) {
    var t = PUBLISH_TYPES[typeKey];
    if (!t || t.hide) return { ok: false, reason: '类型不存在或已下架' };
    var idy = (acc && acc.identity) || {};
    var isEnterprise = idy.enterprise === 'verified' || idy.enterprise === 'resident';
    var isPersonal = idy.personal === 'verified' || idy.personal === 'professional' || idy.personal === 'full';
    var isApplicant = idy.personal === 'professional' || idy.personal === 'full';
    var isPurePartner = idy.personal === 'partner' && !isEnterprise;
    if (isPurePartner) return { ok: false, reason: '合伙人仅可分销推荐，不能直接发布' };
    if (t.detailLevel === 'detail' && !isEnterprise) return { ok: false, reason: '需企业认证' };
    if (t.detailLevel === 'brief' && !isEnterprise && !isPersonal) return { ok: false, reason: '需认证' };
    if (t.cat === '求职' && !isApplicant) return { ok: false, reason: '需专业入驻' };
    if (!scopeOkForAccount(typeKey, acc)) return { ok: false, reason: scopeDeniedReason(typeKey) };
    return { ok: true };
  }

  global.PUBLISH_TYPES = PUBLISH_TYPES;
  global.SERVICE_CATS = SERVICE_CATS;
  global.serviceCatById = function (id) {
    for (var i = 0; i < SERVICE_CATS.length; i++) { if (SERVICE_CATS[i].id === id) return SERVICE_CATS[i]; }
    return null;
  };
  global.publishTypeHref = editorHref;
  global.availablePublishTypes = availableTypes;
  global.availableTypesByAccount = availableTypesByAccount;
  global.canPublishType = canPublishType;
  global.publishScopeOf = function (key) { var t = PUBLISH_TYPES[key]; return t ? t.publishScope : null; };
  global.entTypesOfAccount = entTypesOfAccount;
})(window);
