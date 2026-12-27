/* ================================================================
 * module-rules.config.js — 编辑器 ↔ 详情页「模块规则库」（后台新增信息类型时拼接用）
 *
 * 来源口径：《编辑器与详情页模块连线对照图.html》
 * 图码冲突：默认以对照图为准，差异项见下方 diffLog，并在配套手册附录 D5 列出。
 *
 * 结构：
 *   meta            元信息、字段类型枚举、来源图例
 *   types           18 类信息类型注册表快照（详细 8 + 简要 10）
 *   editorModules   编辑器骨架模块库（通用分组，细粒度到字段）
 *   segmentModules  品类专属专业分页模块库（按 bizKey 分组，细粒度到字段）
 *   detailModules   详情页渲染模块库（本条渲染 / 档案派生 / 系统派生）
 *   typeModuleMap   类型 → 模块拼接映射（编辑器骨架 + 专属分组 + 详情模块）
 *   unlockRules    解锁 / 掩码规则库
 *   systemRules     准入矩阵 / 经营范围 / 状态机 / CTA 分流 / 投递门控
 *   diffLog         图码差异清单（以对照图为准，待拍板项）
 * ================================================================ */
(function (global) {

  /* ---------- 字段类型枚举（与 FIELD_CONFIG 对齐） ---------- */
  var FIELD_TYPES = {
    text: '文本（单行）',
    textarea: '长文本（多行）',
    kvlist: '键值表（左名右值，多行）',
    taglist: '标签组（回车 / 点选添加）',
    chips: '多选 chips（受控多选）',
    gridlist: '表格行（可增删，列结构化）',
    obj: '对象（带子项的结构化对象）',
    steplist: '步骤条（有序步骤，多行）',
    file: '文件组（≤5 个，含摘要）',
    cover: '双封面（5:1 横版 + 1:1 矩形）',
    contact: '联系组（姓名 / 手机 / 微信 / 地址）'
  };

  /* ---------- 数据来源图例 ---------- */
  var SOURCES = {
    s1: '① 本条录入',
    s2: '② 主体档案（只读带出，本条不可改）',
    s3: '③ 系统派生（规则 / 状态 / 算法生成，编辑器不采集）',
    mix: '①+② 或 ①+③ 混合'
  };

  /* ================================================================
   * 一、类型注册表快照（18 类）
   * detailLevel: detail=详细类（三步编辑器 + 专业分页）/ brief=简要类（三组编辑器）
   * role: supply=供应侧 / demand=需求侧
   * group: supply=交易类 / resource=资源类
   * bizKey: 对应 FIELD_CONFIG / 详情渲染器的品类键
   * ================================================================ */
  var TYPES = {

    /* ----- 详细类 8 ----- */
    'material-supply': {
      label: '材料-供应', cat: '材料', role: 'supply', group: 'supply', detailLevel: 'detail', bizKey: 'material',
      guideLabel: '我有材料要卖', editor: 'editor.html', desc: '材料生产 / 经销商发布供应，按品类完善参数'
    },
    'labor-supply': {
      label: '劳务-供应', cat: '劳务', role: 'supply', group: 'supply', detailLevel: 'detail', bizKey: 'labor',
      guideLabel: '我有班组要接活', editor: 'editor.html', desc: '班组供应 / 分包承接，劳务公司 / 班组长发布'
    },
    'equipment-supply': {
      label: '设备-供应', cat: '设备', role: 'supply', group: 'supply', detailLevel: 'detail', bizKey: 'equipment',
      guideLabel: '我有设备可租可卖', editor: 'editor.html', desc: '塔吊 / 挖机 / 脚手架等租赁或出售'
    },
    'transport-supply': {
      label: '运输-供应', cat: '运输', role: 'supply', group: 'supply', detailLevel: 'detail', bizKey: 'transport',
      guideLabel: '我有车队运力', editor: 'editor.html', desc: '砂石 / 混凝土 / 设备运输，车队线路与运力调度'
    },
    'franchise-supply': {
      label: '建筑企业-招商', cat: '资质招商', role: 'supply', group: 'resource', detailLevel: 'detail', bizKey: 'franchise',
      guideLabel: '我司招加盟 / 单项目合作', editor: 'editor.html', desc: '总公司招加盟 / 开分公司 / 单项目长期合作'
    },
    'trade-supply': {
      label: '建企转让-需求', cat: '建企买卖', role: 'supply', group: 'resource', detailLevel: 'detail', bizKey: 'trade',
      guideLabel: '我要转让公司', editor: 'editor.html', desc: '转让公司股权与资质，找受让方接盘'
    },
    'personnel-demand': {
      label: '人才-招聘', cat: '招聘', role: 'demand', group: 'resource', detailLevel: 'detail', bizKey: 'personnel',
      guideLabel: '企业方，我要招人', editor: 'editor.html', desc: '企业发布详细招聘岗位，写明薪资、证书与经验要求'
    },
    'agency-supply': {
      label: '提供服务-服务商', cat: '服务商', role: 'supply', group: 'supply', detailLevel: 'detail', bizKey: 'agency',
      guideLabel: '我是服务商，提供服务', editor: 'editor.html', viaSeller: true, desc: '资质代办 / 担保 / 造价 / 检测 / 保险 / 监理等 12 类服务'
    },

    /* ----- 简要类 10 ----- */
    'material-demand': {
      label: '材料-需求', cat: '材料', role: 'demand', group: 'supply', detailLevel: 'brief', bizKey: 'material',
      guideLabel: '我要采购材料', editor: 'brief-editor.html', desc: '项目采购询价，一句话发布材料需求'
    },
    'labor-demand': {
      label: '劳务-需求', cat: '劳务', role: 'demand', group: 'supply', detailLevel: 'brief', bizKey: 'labor',
      guideLabel: '我要找工人干活', editor: 'brief-editor.html', desc: '项目分包 / 找班组，一句话发布用工需求'
    },
    'equipment-demand': {
      label: '设备-需求', cat: '设备', role: 'demand', group: 'supply', detailLevel: 'brief', bizKey: 'equipment',
      guideLabel: '我要租或买设备', editor: 'brief-editor.html', desc: '急租 / 采购设备，买卖或租赁一句话发布'
    },
    'transport-demand': {
      label: '运输-需求', cat: '运输', role: 'demand', group: 'supply', detailLevel: 'brief', bizKey: 'transport',
      guideLabel: '我要用车运输', editor: 'brief-editor.html', desc: '项目用车运输 / 租赁承包，一句话发布'
    },
    'franchise-demand': {
      label: '项目合作-需求', cat: '资质招商', role: 'demand', group: 'resource', detailLevel: 'brief', bizKey: 'franchise',
      guideLabel: '我想加盟或项目合作', editor: 'brief-editor.html', desc: '想加盟 / 加入总公司 / 单项目合作意向'
    },
    'trade-demand': {
      label: '收购或控股建筑企业-需求', cat: '建企买卖', role: 'demand', group: 'resource', detailLevel: 'brief', bizKey: 'trade',
      guideLabel: '我要收购公司', editor: 'brief-editor.html', desc: '收购 / 控股带资质的建筑企业，提收购意向'
    },
    'talent-supply': {
      label: '人才应聘-需求', cat: '求职', role: 'demand', group: 'resource', detailLevel: 'brief', bizKey: 'talent',
      guideLabel: '个人，我要找工作', editor: 'brief-editor.html', channel: 'TALENT',
      desc: '一句话求职意向 + 入驻简历，等企业联系；证书与履历以简历档案为权威源'
    },
    'agency-demand': {
      label: '我要找服务-需求', cat: '服务商', role: 'demand', group: 'supply', detailLevel: 'brief', bizKey: 'agency',
      guideLabel: '我要找服务办事', editor: 'brief-editor.html', serviceCats: true,
      desc: '资质 / 担保 / 造价 / 检测 / 保险 / 监理等 12 类业务直达，二级选择服务业务分类'
    },
    'investment-supply': {
      label: '资金投资-挂牌', cat: '资金投资', role: 'supply', group: 'resource', detailLevel: 'brief', bizKey: 'investment',
      guideLabel: '我有资金找项目', editor: 'brief-editor.html', disclaimer: true,
      desc: '出资找项目 / 股权合作，挂牌投资意向'
    },
    'investment-demand': {
      label: '资金需求-融资意向', cat: '资金投资', role: 'demand', group: 'resource', detailLevel: 'brief', bizKey: 'investment',
      guideLabel: '我有项目找资金', editor: 'brief-editor.html', disclaimer: true,
      desc: '项目找资金 / 融资，发布借款或联合出资意向'
    }
  };

  /* ================================================================
   * 二、编辑器骨架模块库（通用分组，细粒度到字段）
   * visibility: 适用类型 / 隐藏条件；required: 必填 / 选填 / 规则项
   * ================================================================ */
  var EDITOR_MODULES = {

    /* ----- 详细类 · Step1 基础信息 ----- */
    'detail.base.cat': {
      title: '类型 · 子类 · 品类（三级受控选择）', step: '基础信息', side: 'editor',
      source: 'mix', required: '必填（类型 / 子类），品类可选',
      fields: [
        { key: 'cat', label: '类型', type: 'chips', required: true, hint: '类型 select（必填），先选类型解锁子类' },
        { key: 'subCate / subType', label: '子类品名', type: 'text', required: true, hint: '受控建议，先选类型解锁；可手输并标记自定义' },
        { key: 'bizKey', label: '品类九宫格', type: 'chips', required: false, hint: '三级共同决定专业分页与详情渲染器' }
      ],
      fallback: '「没有合适的类型？申请新增」走词库审核，待审核项以 chips 挂起',
      detailPair: 'd-cat → Hero 品类标签'
    },
    'detail.base.city': {
      title: '城市 · 区域', step: '基础信息', side: 'editor',
      source: 's2', required: '必填',
      fields: [ { key: 'city / location', label: '省 / 市 / 区', type: 'text', required: true } ],
      visibility: '企业供应类只读同步企业注册地址，本条不可改；个人类选择填写',
      detailPair: 'd-city → Hero meta 地区'
    },
    'detail.base.title': {
      title: '信息标题', step: '基础信息', side: 'editor',
      source: 's1', required: '必填 · 30 字 · 字数计数',
      fields: [ { key: 'title', label: '标题', type: 'text', required: true, maxlength: 30 } ],
      hint: '一句话概括本条信息，展示在详情头部与列表卡；超长实时计数提示',
      detailPair: 'd-title → Hero 标题'
    },
    'detail.base.intro': {
      title: '简介', step: '基础信息', side: 'editor',
      source: 's1', required: '选填 · 200 字 · 纯文本 · 字数计数',
      fields: [ { key: 'intro', label: '简介', type: 'textarea', required: false, maxlength: 200 } ],
      hint: '正文摘要，一段纯文本；分段标题、正文与多图放入「图文内容组」',
      detailPair: 'd-intro → 正文简介'
    },
    'detail.base.blocks': {
      title: '图文内容组', step: '基础信息', side: 'editor',
      source: 's1', required: '选填 · ≤5 组',
      fields: [ { key: 'contentBlocks[]', label: '图文组', type: 'gridlist', required: false, max: 5,
        columns: [ { key: 'title', label: '内容标题' }, { key: 'body', label: '正文' }, { key: 'images', label: '图片（多张）' } ] } ],
      rule: '每组：1 个内容标题 + 正文与图片至少填一项；按组顺序分区渲染；同组多张图片自上而下连续排列，相邻图片无缝衔接（无间距、无分隔线）',
      detailPair: 'd-blocks → 正文图文组'
    },
    'detail.base.cover': {
      title: '双封面图', step: '基础信息', side: 'editor',
      source: 's1', required: '选填',
      fields: [
        { key: 'coverUrl', label: '水平封面 5:1', type: 'cover', required: false, spec: '建议 1800×360，首页信息卡头图，留空纯文卡' },
        { key: 'coverUrl1', label: '矩形封面 1:1', type: 'cover', required: false, spec: '建议 800×800，中心裁切，列表缩略图' },
        { key: 'coverPos', label: '取景位置', type: 'text', required: false }
      ],
      detailPair: 'd-cover → 附件 / 封面回显'
    },

    /* ----- 详细类 · Step2 交易要求 ----- */
    'detail.trade.price': {
      title: '价格 / 预算空间', step: '交易要求', side: 'editor',
      source: 's1', required: '必填',
      fields: [
        { key: 'price / priceNum', label: '价格', type: 'text', required: true, mode: '自定义 / 面议双模式' },
        { key: 'priceRange', label: '区间价', type: 'text', required: false, hint: '最低价 ~ 最高价' },
        { key: 'priceUnit', label: '计价单位', type: 'chips', required: false, hint: '常用单位 chips，可自输' }
      ],
      rule: '单一价或区间；面议在详情单独标记',
      detailPair: 'd-price → Hero 价格 / 费用明细'
    },
    'detail.trade.qty': {
      title: '数量 / 规模 + 单位', step: '交易要求', side: 'editor',
      source: 's1', required: '选填 · 仅设备采集',
      fields: [ { key: 'qty / unit', label: '数量 / 单位', type: 'text', required: false } ],
      visibility: '仅设备-供应采集「设备台数 / 周转规模」；材料 / 运输整卡隐藏，劳务人数隐藏；招聘、服务商、招商、建企买卖整卡隐藏、不采集',
      detailPair: 'd-qty → 交易速览 / 技术参数'
    },
    'detail.trade.spec': {
      title: '规格 / 参数 · 通用项', step: '交易要求', side: 'editor',
      source: 's1', required: '选填 · 四类供应均不采集',
      fields: [ { key: 'spec', label: '规格通用输入', type: 'text', required: false } ],
      visibility: '材料 / 运输整卡隐藏；劳务工种构成、设备型号成色均走专业分页结构化字段，通用 spec 输入框隐藏；招聘、服务商、招商、建企买卖同样隐藏',
      detailPair: 'd-spec → 交易速览'
    },
    'detail.trade.delivery': {
      title: '交付 / 工期', step: '交易要求', side: 'editor',
      source: 's1', required: '选填 · 仅劳务、设备采集',
      fields: [ { key: 'delivery', label: '交付 / 工期', type: 'text', required: false } ],
      visibility: '劳务「进场时间 / 可承接工期」、设备「进场时间 / 档期」采集；材料 / 运输整卡隐藏；招聘、服务商、招商、建企买卖隐藏',
      detailPair: 'd-delivery → 交易速览 / 交易租期'
    },
    'detail.trade.qual': {
      title: '自身资质 · 专业页强类型字段', step: '交易要求', side: 'editor',
      source: 'mix', required: '按品类',
      fields: [
        { key: 'dynFields.quals / qualPack', label: '资质标签 / 资质包', type: 'taglist', required: false },
        { key: 'qualTags / orgQuals', label: '资质标签 / 机构资质', type: 'taglist', required: false },
        { key: 'certMain', label: '主证书', type: 'gridlist', required: false }
      ],
      rule: '供应方自身资质按各品类专业页强类型字段采集；法定资质以企业认证库为唯一权威源、只读带出，不可覆盖',
      detailPair: 'd-qual → 资质与合规 / 资质与证照'
    },
    'detail.trade.tags': {
      title: '标签', step: '交易要求', side: 'editor',
      source: 's1', required: '选填',
      fields: [ { key: 'tags', label: '标签', type: 'taglist', required: false } ],
      rule: '回车 / 逗号添加；展示在详情正文顶部「标签」区，也用于检索与推荐；无标签时详情不渲染该区块',
      detailPair: 'd-tags → 正文标签'
    },
    'detail.trade.franchise': {
      title: '招商专属：总部资质只读卡 + 开放城市多选', step: '交易要求', side: 'editor',
      source: 'mix', required: '可选 · 仅招商品类',
      fields: [
        { key: 'qualPack', label: '总部资质包（只读回显）', type: 'taglist', required: false },
        { key: 'openRegions', label: '开放城市多选', type: 'chips', required: false }
      ],
      visibility: '仅建筑企业-招商品类出现；总部资质来自企业认证档案只读回显，不在此重复采集；开放城市弹窗多选一次选完，数量 = 城市数',
      detailPair: 'd-franchise → 资质与证照 / 区域名额状态'
    },
    'detail.trade.files': {
      title: '附件资料', step: '交易要求', side: 'editor',
      source: 's1', required: '选填 · ≤5 个 · 最后一个专业分页',
      fields: [ { key: 'files[]', label: '附件原件', type: 'file', required: false, max: 5 } ],
      rule: '资质文件 / 产品手册 / 宣传册 / 尽调报告等原件统一上传；文件摘要公开可见，完整文件解锁后查看',
      detailPair: 'd-files → 附件回显 / 附件原件'
    },

    /* ----- 详细类 · Step3 联系发布 ----- */
    'detail.contact.contact': {
      title: '联系人 / 手机号（微信 / 地址选填）', step: '联系发布', side: 'editor',
      source: 'mix', required: '联系人必填 · 手机号必填；微信 / 地址选填',
      fields: [
        { key: 'contact.name', label: '联系人', type: 'text', required: true },
        { key: 'contact.phone', label: '手机号', type: 'text', required: true, verify: '非本人 / 非本企业关联号码需短信 6 位核验归属' },
        { key: 'contact.wechat', label: '微信号', type: 'text', required: false, rule: '6-20 位字母开头' },
        { key: 'address', label: '联系地址', type: 'text', required: false }
      ],
      fallback: '实名 / 账号档案自动带入可改；缺省隐藏对应行，不留假号',
      detailPair: 'd-contact → 解锁区联系信息'
    },
    'detail.contact.expire': {
      title: '信息有效期', step: '联系发布', side: 'editor',
      source: 'mix', required: '可选 · 默认长期',
      fields: [ { key: 'expireDays', label: '有效期', type: 'chips', required: false, options: ['7', '30', '90', '长期'] } ],
      rule: '详情头部倒计时显示剩余天数，到期下线',
      detailPair: 'd-expire → Hero meta 有效期'
    },
    'detail.contact.unlockLimit': {
      title: '限制解锁数量', step: '联系发布', side: 'editor',
      source: 'mix', required: '可选 · 默认不限制',
      fields: [ { key: 'unlockLimit', label: '解锁人次上限', type: 'text', required: false, rule: '-1 = 不限制' } ],
      rule: '与信息有效期并行生效；可选「不限制」或自定义可被解锁查看的人次上限，达上限整条下架；已解锁账号在有效期内保留查看权，过期后隐藏联系方式。是否需要解锁由平台规则统一控制，发布方不单独选择',
      detailPair: 'd-unlock-limit → 付费 / 解锁墙'
    },
    'detail.contact.fee': {
      title: '发布费用说明', step: '联系发布', side: 'editor',
      source: 's3', required: '规则项 · 只读',
      fields: [ { key: 'feeRows', label: '费用说明卡片', type: 'text', required: false } ],
      rule: '全品类免费发布说明卡片；按平台配置展示，不随本条编辑',
      detailPair: 'd-fee → （不进详情正文）'
    },
    'detail.contact.agree': {
      title: '发布协议勾选', step: '联系发布', side: 'editor',
      source: 's3', required: '规则项 · 必勾',
      fields: [ { key: 'agreement', label: '协议勾选', type: 'chips', required: true } ],
      rule: '末步必须勾选《用户协议》《隐私政策》《信息发布规范》并承诺信息真实有效；属平台规则校验，不进详情正文',
      detailPair: 'd-agree → （不进详情正文）'
    },

    /* ----- 简要类 · 三组骨架 ----- */
    'brief.base.cat': {
      title: '类型 / 子类（受控词表）', step: '基础', side: 'editor',
      source: 'mix', required: '必填（类型；子类必填）',
      fields: [
        { key: 'cat', label: '类型', type: 'chips', required: true },
        { key: 'subType / typeKey', label: '子类', type: 'text', required: true }
      ],
      fallback: '「没有合适的类型？申请新增」走词库审核，待审核项以 chips 挂起',
      detailPair: 'b-cat → Hero 品类标签'
    },
    'brief.base.title': {
      title: '信息标题', step: '基础', side: 'editor',
      source: 's1', required: '必填 · 30 字 · 字数计数',
      fields: [ { key: 'title', label: '标题', type: 'text', required: true, maxlength: 30 } ],
      visibility: '人才应聘分支标题由「期望岗位」承载，不另设此栏',
      detailPair: 'b-title → Hero 标题'
    },
    'brief.base.intro': {
      title: '一句话描述', step: '基础', side: 'editor',
      source: 's1', required: '必填 · ≥6 字 · 语音输入',
      fields: [ { key: 'intro / description', label: '需求 / 供给描述', type: 'textarea', required: true, minlength: 6 } ],
      rule: '最主要的需求 / 供给描述；提示说清品类、地区、数量、预算、时间；语音按钮配状态条，转写后可改；详情正文说明由此展开',
      detailPair: 'b-intro → 信息说明'
    },
    'brief.material.file': {
      title: '提交文件 + 文件摘要', step: '素材', side: 'editor',
      source: 's1', required: '选填 · ≤5 个',
      fields: [
        { key: 'files[]', label: '附件原件', type: 'file', required: false, max: 5 },
        { key: 'fileSummary', label: '文件摘要', type: 'textarea', required: false }
      ],
      rule: '来源弹窗：本机 / 历史 / 微信（微信不可直接读取，需先存本机）；支持 pdf / word / excel / ppt / txt / 网页 / 压缩包；文件摘要独立字段，公开可见，完整文件解锁后查看',
      detailPair: 'b-file → 附件 + 文件摘要'
    },
    'brief.material.cover': {
      title: '双封面图', step: '素材', side: 'editor',
      source: 's1', required: '可选 · ≤10MB · JPG/PNG/WebP',
      fields: [
        { key: 'coverUrl', label: '首页封面 5:1', type: 'cover', required: false, spec: '建议 1800×360，取景滑块' },
        { key: 'coverUrl1', label: '矩形封面 1:1', type: 'cover', required: false, spec: '建议 800×800，中心裁切，无滑块' },
        { key: 'coverPos', label: '取景位置', type: 'text', required: false }
      ],
      fallback: '无封面时系统用纯文卡片兜底',
      detailPair: 'b-cover → Hero 封面'
    },
    'brief.material.preview': {
      title: '发布预览抽屉 / 成功页', step: '素材', side: 'editor',
      source: 'mix', required: '预览 · 系统派生',
      fields: [
        { key: 'preview', label: '预览抽屉', type: 'obj', required: false },
        { key: 'sucMatches', label: '成功页匹配推荐', type: 'gridlist', required: false }
      ],
      rule: '预览抽屉可切换未解锁 / 已解锁两种视角，复用详情渲染器做对比；发布成功页显示「已即时上架」与匹配推荐列表（系统派生）',
      detailPair: 'b-preview → （预览 / 成功页）'
    },
    'brief.contact.contact': {
      title: '联系信息', step: '联系', side: 'editor',
      source: 'mix', required: '选填 · 档案兜底',
      fields: [
        { key: 'contact.name', label: '联系人', type: 'text', required: false },
        { key: 'contact.phone', label: '联系电话', type: 'text', required: false },
        { key: 'contact.wechat', label: '微信号', type: 'text', required: false }
      ],
      fallback: '取实名 / 账号档案；缺省隐藏对应行，不留假号',
      detailPair: 'b-contact → 简版账号卡联系行'
    },
    'brief.contact.expire': {
      title: '有效期默认值', step: '联系', side: 'editor',
      source: 'mix', required: '可选 · 系统默认',
      fields: [ { key: 'expireDays', label: '有效期', type: 'text', required: false } ],
      rule: '简要类默认 30 天；人才应聘（talent-supply）默认 7 天；该值为上架有效期配置，简要详情头部不展示「剩余 N 天」角标（简要记录无真实到期时间戳）',
      detailPair: 'b-expire → Hero meta（不展示倒计时角标）'
    },
    'brief.talent.intent': {
      title: '求职意向分支（仅人才应聘）', step: '基础', side: 'editor',
      source: 's1', required: '必填 · 须有入驻简历',
      visibility: '仅 talent-supply；必须存在已带入的入驻简历（只读权威源），否则不允许发布空简历',
      fields: [
        { key: 'position', label: '期望岗位', type: 'text', required: true, mapTo: '简历 expectedPosition' },
        { key: 'salaryRange', label: '期望薪资区间', type: 'text', required: false, mapTo: '简历 salaryRange' },
        { key: 'location', label: '意向城市', type: 'text', required: false, mapTo: '简历 location / workArea' },
        { key: 'arrivalTime', label: '到岗时间', type: 'chips', required: false, mapTo: '简历 arrivalTime' },
        { key: 'workType', label: '工作性质', type: 'chips', required: false, mapTo: '简历 workType' }
      ],
      detailPair: 'talent → 求职意向（标题由期望岗位承载）'
    }
  };

  global.FIELD_TYPES = FIELD_TYPES;
  global.SOURCES = SOURCES;
  /* ================================================================
   * 三、品类专属专业分页模块库（按 bizKey 分组，细粒度到字段）
   * requiredRule: 专业分页必填规则（对应 DYN_RULES）
   * ================================================================ */
  var SEGMENT_MODULES = {

    material: {
      label: '材料-供应 · 专业分页',
      groups: [
        { title: '核心参数', fields: [ { key: 'spec', label: '核心参数键值表', type: 'kvlist' } ] },
        { title: '计价口径', fields: [ { key: 'priceBasis', label: '计价口径', type: 'text', hint: '如 含泵送 / 含运费 / 含税；总价区间在交易要求页填写' } ] },
        { title: '交易·结算·交付', fields: [ { key: 'trade', label: '交易结算条款', type: 'kvlist', hint: '付款方式 / 结算周期等' } ] },
        { title: '交付与配送能力', fields: [
          { key: 'deliveryRadius', label: '覆盖半径', type: 'text' },
          { key: 'deliveryCapacity', label: '供应能力', type: 'text' },
          { key: 'deliveryEta', label: '交货时效', type: 'text' },
          { key: 'deliveryCost', label: '配送费用', type: 'text' }
        ] },
        { title: '资质与售后', source: 'mix', fields: [
          { key: 'quals', label: '资质标签', type: 'taglist' },
          { key: 'docs', label: '质量证明清单', type: 'kvlist' },
          { key: 'warranty', label: '质量与售后承诺', type: 'text' }
        ], rule: '企业证照以认证档案为权威源' },
        { title: '交易流程', fields: [ { key: 'flow', label: '交易流程步骤', type: 'steplist', hint: '下单确认 → 生产备货 → 物流配送 → 验收结算' } ] }
      ]
    },

    labor: {
      label: '劳务-供应 · 专业分页',
      requiredRule: [ { key: 'workforce', kind: 'gridMin', min: 1, msg: '请至少填写 1 行「工种与人数配置」' } ],
      groups: [
        { title: '班组速览', fields: [ { key: 'laborOverview', label: '班组规模速览', type: 'obj', fields: [
          { key: 'total', label: '班组总人数' }, { key: 'available', label: '进场时效' },
          { key: 'age', label: '人员年龄结构' }, { key: 'area', label: '常驻 / 可服务地区' }
        ] } ] },
        { title: '工种与人数结构', fields: [ { key: 'workforce', label: '工种人数（含技能等级分布）', type: 'gridlist', columns: [
          { key: 'work', label: '工种' }, { key: 'count', label: '人数', kind: 'num' },
          { key: 'senior', label: '高级 / 熟练', kind: 'num' }, { key: 'mid', label: '中级', kind: 'num' },
          { key: 'junior', label: '初级 / 普工', kind: 'num' }
        ], hint: '等级人数之和建议等于工种人数' } ] },
        { title: '工资与计价', fields: [
          { key: 'wageTypes', label: '计酬方式', type: 'taglist' },
          { key: 'wageRows', label: '工资明细', type: 'gridlist', columns: [ { key: 'k', label: '项目' }, { key: 'v', label: '计价' } ] },
          { key: 'wageSettle', label: '结算周期', type: 'text' },
          { key: 'wageAccount', label: '发放方式', type: 'text' }
        ] },
        { title: '合同·结算·考勤', fields: [ { key: 'trade', label: '合同结算条款', type: 'kvlist', hint: '考勤方式 / 质保金等' } ] },
        { title: '合规与资质保障', source: 'mix', fields: [
          { key: 'compliance', label: '合规保障项', type: 'gridlist', columns: [
            { key: 'label', label: '合规项', kind: 'select', options: ['实名制管理', '三级安全教育', '工伤意外险', '工资专户代发', '持证上岗（特种作业）'] },
            { key: 'ok', label: '是否具备', kind: 'select', options: ['具备', '不具备'] },
            { key: 'desc', label: '说明' }
          ] },
          { key: 'quals', label: '资质标签', type: 'taglist' },
          { key: 'docs', label: '资质证照', type: 'kvlist' }
        ] },
        { title: '班组长 / 对接人', fields: [
          { key: 'foremanBase', label: '班组长信息', type: 'obj', fields: [
            { key: 'freeName', label: '姓名' }, { key: 'title', label: '职务 / 职称' },
            { key: 'years', label: '从业年限', kind: 'num' }, { key: 'stability', label: '班组稳定性' }
          ] },
          { key: 'foremanGoodAt', label: '擅长工种 / 工序', type: 'taglist' },
          { key: 'foremanExp', label: '从业简介', type: 'text' },
          { key: 'foremanProjects', label: '代表项目履历', type: 'gridlist', columns: [
            { key: 'time', label: '时间' }, { key: 'title', label: '项目名称' }, { key: 'state', label: '规模 / 职务' }
          ] }
        ] },
        { title: '质量·工期·安全承诺', fields: [ { key: 'promise', label: '承诺条款', type: 'kvlist' } ] },
        { title: '用工 / 劳务流程', fields: [ { key: 'flow', label: '流程步骤', type: 'steplist', hint: '需求对接 → 人员进场 → 安全教育 → 施工管理 → 结算离场' } ] }
      ]
    },

    equipment: {
      label: '设备-供应 · 专业分页',
      groups: [
        { title: '核心技术参数', fields: [ { key: 'specs', label: '技术参数键值表', type: 'kvlist', hint: '型号 / 额定载荷 / 功率 / 出厂年份等' } ] },
        { title: '费用与计价', fields: [
          { key: 'feeRows', label: '费用明细', type: 'kvlist' },
          { key: 'feeTotal', label: '合计参考', type: 'text' }
        ] },
        { title: '交易·结算·租期', fields: [ { key: 'trade', label: '交易租期条款', type: 'kvlist', hint: '租期 / 报停计费 / 结算 / 发票 / 进退场' } ] },
        { title: '资质与合规', source: 'mix', fields: [
          { key: 'quals', label: '资质标签', type: 'taglist' },
          { key: 'docs', label: '证照文件', type: 'kvlist' }
        ] },
        { title: '风险与服务承诺', fields: [ { key: 'promise', label: '服务承诺', type: 'kvlist', hint: '质量 / 补货响应 / 损坏界定等' } ] },
        { title: '设备履历', fields: [ { key: 'history', label: '设备使用履历', type: 'steplist', hint: '入库 / 检测 / 维保 / 当前状态' } ] },
        { title: '租赁流程', fields: [ { key: 'flow', label: '租赁流程步骤', type: 'steplist', hint: '提报 → 报价 → 签约 → 进场' } ] }
      ]
    },

    transport: {
      label: '运输-供应 · 专业分页',
      groups: [
        { title: '运力速览', fields: [
          { key: 'fleet', label: '车队规模', type: 'text' },
          { key: 'capacity', label: '运力说明', type: 'text' },
          { key: 'dispatch', label: '调度响应', type: 'text' }
        ] },
        { title: '车辆配置', fields: [ { key: 'vehicles', label: '车型配置', type: 'kvlist', hint: '车型 / 数量与规格（罐车 / 自卸 / 平板 / 厢式 / 牵引等）' } ] },
        { title: '计价方式', fields: [ { key: 'pricing', label: '计价明细', type: 'kvlist', hint: '吨公里 / 整车包干 / 台班等' } ] },
        { title: '结算与开票', fields: [ { key: 'settle', label: '结算方式', type: 'text', hint: '结算方式 / 发票口径' } ] },
        { title: '服务保障', fields: [ { key: 'guarantee', label: '服务保障条款', type: 'kvlist', hint: '准点率 / 货物保险 / 超时赔付等' } ] },
        { title: '我方营运资质', source: 'mix', fields: [ { key: 'qualTags', label: '营运资质', type: 'taglist', hint: '道路运输经营许可证 / 车辆营运证 / 货运保险 / 司机从业资格证；原件在附件分页上传' } ] },
        { title: '合作流程', fields: [ { key: 'flow', label: '运输合作流程', type: 'steplist', hint: '需求对接 → 报价确认 → 派车装货 → 运输送达 → 签收结算' } ] }
      ]
    },

    franchise: {
      label: '建筑企业-招商 · 专业分页',
      boundary: '资质证照以企业认证库为唯一权威源，只读带出，不在编辑器重复采集；总部资质只读卡见编辑器模块 detail.trade.franchise',
      groups: [
        { title: '企业基本信息', fields: [ { key: 'companyInfo', label: '企业信息', type: 'kvlist', hint: '成立时间 / 注册资本 / 员工人数等' } ] },
        { title: '合作模式与核心条件', fields: [ { key: 'coopTerms', label: '合作条件', type: 'kvlist', hint: '合作模式 / 首批进货等核心条件' } ] },
        { title: '费用结构（透明公开）', fields: [ { key: 'feeStructure', label: '费用明细', type: 'kvlist', hint: '加盟费 / 管理费等，平台不代收、两项公开可查' } ] },
        { title: '注册人员配置', fields: [ { key: 'staffConfig', label: '人员配置', type: 'kvlist', hint: '一级建造师 / 高工 / 技术工人等人数' } ] },
        { title: '扶持权益', fields: [ { key: 'benefits', label: '扶持权益标签', type: 'taglist', hint: '品牌授权 / 技术培训 / 区域保护 / 物料支持等' } ] },
        { title: '已有分公司案例', fields: [ { key: 'cases', label: '分公司案例', type: 'kvlist', hint: '分公司 / 成立年份等' } ] },
        { title: '可提供宣传资料', fields: [ { key: 'pdfFiles', label: '宣传资料', type: 'taglist', hint: '企业宣传册 / 资质画册 / 招商手册；原件在附件分页上传' } ] },
        { title: '加盟流程', fields: [ { key: 'joinProcess', label: '加盟流程步骤', type: 'steplist', hint: '咨询了解 → 资质审核 → 签订合同 → 培训指导 → 开业运营' } ] }
      ]
    },

    trade: {
      label: '建企转让-需求 · 专业分页',
      requiredRule: [
        { key: 'qualPack', kind: 'gridMin', min: 1, msg: '请至少添加 1 项「资质证照包」' },
        { key: 'dealBase', kind: 'objFields', fields: ['transferMethod'], msg: '请在交易条款中填写「转让方式」' },
        { key: 'paymentTerms', kind: 'gridMin', min: 1, msg: '请至少添加 1 条「付款分期」' },
        { key: 'commitment', kind: 'text', msg: '请填写「隐性债务承诺」' }
      ],
      demandExtraRule: '需求侧（trade-demand）另需选择目标资质类别 tradeQualCat；DYN_RULES.trade 在 demand 角色下跳过',
      groups: [
        { title: '企业概况', fields: [
          { key: 'companyBase', label: '工商基本信息', type: 'obj', fields: [
            { key: 'registeredCapital', label: '注册资本' }, { key: 'establishmentDate', label: '成立日期' },
            { key: 'equityStructure', label: '股权结构' }, { key: 'equityPledge', label: '股权质押 / 冻结' }
          ] },
          { key: 'companyExtra', label: '其他工商信息', type: 'kvlist' }
        ] },
        { title: '注册人员配置', fields: [
          { key: 'staffRows', label: '注册人员名册', type: 'gridlist', columns: [ { key: 'k', label: '类别' }, { key: 'v', label: '人数构成' } ] },
          { key: 'staffNote', label: '人员配置说明', type: 'text' }
        ] },
        { title: '资质与证照', source: 'mix', fields: [
          { key: 'qualPack', label: '资质证照包', type: 'gridlist', columns: [
            { key: 'name', label: '名称' }, { key: 'level', label: '等级' },
            { key: 'expiry', label: '有效期' }, { key: 'certNo', label: '证书编号尾号' }
          ] },
          { key: 'safetyLicense', label: '安许证对象', type: 'obj', fields: [ { key: 'no', label: '编号' }, { key: 'expiry', label: '有效期' } ] },
          { key: 'qualExpiry', label: '主资质有效期', type: 'text' },
          { key: 'businessAbnormal', label: '经营合规情况', type: 'text' }
        ] },
        { title: '交易·结算·交付', fields: [
          { key: 'dealBase', label: '交易条款', type: 'obj', fields: [
            { key: 'transferMethod', label: '转让方式' }, { key: 'changeCycle', label: '变更周期' },
            { key: 'urgentReason', label: '转让原因' }, { key: 'priceDrop', label: '议价空间 / 降价幅度' },
            { key: 'fundCustody', label: '资金监管' }
          ] },
          { key: 'paymentTerms', label: '付款分期', type: 'gridlist', columns: [
            { key: 'ratio', label: '比例' }, { key: 'stage', label: '阶段' },
            { key: 'amount', label: '金额' }, { key: 'note', label: '说明' }
          ] }
        ] },
        { title: '股权·税务·社保·账户', fields: [
          { key: 'finBase', label: '财税账户', type: 'obj', fields: [
            { key: 'taxStatus', label: '税务' }, { key: 'socialSecurity', label: '社保' },
            { key: 'bankAccountStatus', label: '账户状态' }, { key: 'bankAccountDetail', label: '账户明细' },
            { key: 'guaranteeDetail', label: '对外担保明细' }, { key: 'guaranteeAmount', label: '担保金额' }
          ] },
          { key: 'ongoingProjects', label: '在建工程', type: 'gridlist', columns: [
            { key: 'name', label: '名称' }, { key: 'amount', label: '合同额' },
            { key: 'progress', label: '进度' }, { key: 'payment', label: '回款' }
          ] },
          { key: 'ongoingHandover', label: '在建处置安排', type: 'text' }
        ] },
        { title: '风险等级与计数', fields: [
          { key: 'radarMeta', label: '综合风险等级', type: 'obj', fields: [ { key: 'level', label: '等级' } ] },
          { key: 'radarCounts', label: '六维计数', type: 'gridlist', columns: [ { key: 'key', label: '维度' }, { key: 'count', label: '计数' } ] }
        ] },
        { title: '司法涉诉', fields: [
          { key: 'litigationRows', label: '近三年涉诉案件', type: 'gridlist', columns: [
            { key: 'date', label: '日期' }, { key: 'type', label: '类型' }, { key: 'status', label: '状态' },
            { key: 'cause', label: '案由' }, { key: 'amount', label: '标的额' }, { key: 'result', label: '结果' }
          ] },
          { key: 'litSummary', label: '案件统计', type: 'obj', fields: [
            { key: 'asDefendant', label: '被告' }, { key: 'asPlaintiff', label: '原告' }, { key: 'asDishonest', label: '失信' }
          ] }
        ] },
        { title: '尽调档案与承诺', fields: [
          { key: 'pdfFiles', label: '尽调资料', type: 'gridlist', columns: [
            { key: 'name', label: '名称' }, { key: 'type', label: '类型' },
            { key: 'size', label: '大小' }, { key: 'visibility', label: '可见性' }
          ] },
          { key: 'siteVisit', label: '现场尽调安排', type: 'text' },
          { key: 'commitment', label: '隐性债务承诺', type: 'text' }
        ] },
        { title: '近三年营收与转让流程', fields: [
          { key: 'revenue', label: '近三年经营数据', type: 'gridlist', columns: [
            { key: 'year', label: '年份' }, { key: 'v', label: '营收' },
            { key: 'profit', label: '净利润' }, { key: 'taxPaid', label: '纳税额' }
          ] },
          { key: 'transferProcess', label: '转让流程', type: 'steplist' }
        ] },
        { title: '收购要求（需求侧）', side: 'demand', fields: [
          { key: 'buyPayment', label: '付款交割口径', type: 'obj', fields: [ { key: 'payMethod', label: '付款方式' }, { key: 'custody', label: '资金共管要求' }, { key: 'dealCycle', label: '交割周期' } ] },
          { key: 'buyRisk', label: '风险容忍度', type: 'obj', fields: [ { key: 'maxRisk', label: '最高风险' }, { key: 'litigation', label: '涉诉接受度' }, { key: 'dishonest', label: '失信限高要求' }, { key: 'debt', label: '隐性债务容忍度' } ] },
          { key: 'buyDocs', label: '尽调资料清单', type: 'taglist' },
          { key: 'siteVisitReq', label: '现场尽调要求', type: 'text' },
          { key: 'buyBiz', label: '经营规模底线', type: 'obj', fields: [ { key: 'minRevenue', label: '最低年营收' }, { key: 'profit', label: '盈利要求' }, { key: 'taxCredit', label: '纳税信用要求' } ] }
        ] }
      ]
    },

    personnel: {
      label: '人才-招聘 · 专业分页',
      requiredRule: [
        { key: 'jobDesc', kind: 'text', msg: '请填写「岗位说明」' },
        { key: 'certMain', kind: 'gridMin', min: 1, msg: '请至少添加 1 项「主要证书要求」' },
        { key: 'jobMeta', kind: 'objFields', fields: ['jobType'], msg: '请在任职要求中填写「岗位类型」' }
      ],
      groups: [
        { title: '岗位说明', fields: [ { key: 'jobDesc', label: '岗位职责 / 描述', type: 'textarea' } ] },
        { title: '证书要求', fields: [
          { key: 'certMain', label: '主要证书', type: 'gridlist', columns: [
            { key: 'name', label: '名称' }, { key: 'major', label: '专业' }, { key: 'required', label: '必须 / 优先 / 加分' }
          ] },
          { key: 'certExtra', label: '职称与 B 证', type: 'obj', fields: [ { key: 'title', label: '职称' }, { key: 'bCert', label: 'B 证' } ] },
          { key: 'certOthers', label: '其他证书能力', type: 'taglist' }
        ] },
        { title: '薪资结构', fields: [ { key: 'salaryStructure', label: '薪资拆分明细', type: 'obj', fields: [
          { key: 'base', label: '基本' }, { key: 'certSubsidy', label: '证书补贴' },
          { key: 'projectBonus', label: '项目奖金' }, { key: 'annualBonus', label: '年终绩效' }, { key: 'note', label: '说明' }
        ], hint: '薪资范围在交易要求页填写' } ] },
        { title: '岗位与任职要求', fields: [ { key: 'jobMeta', label: '任职要求', type: 'obj', fields: [
          { key: 'jobType', label: '岗位类型' }, { key: 'hireCount', label: '招聘人数' },
          { key: 'arrivalTime', label: '到岗时间' }, { key: 'educationReq', label: '学历' },
          { key: 'experienceReq', label: '经验' }, { key: 'registerStatusReq', label: '注册状态' },
          { key: 'socialSecurityReq', label: '社保要求' }
        ] } ] },
        { title: '入职项目信息', fields: [ { key: 'projectInfo', label: '项目对象', type: 'obj', fields: [
          { key: 'name', label: '项目名称' }, { key: 'projectType', label: '项目类型' },
          { key: 'projectRole', label: '担任角色' }, { key: 'scale', label: '项目规模' },
          { key: 'projectLocation', label: '项目地点' }, { key: 'period', label: '项目周期' }, { key: 'projectPhase', label: '当前阶段' }
        ] } ] },
        { title: '注册办理与继续教育', fields: [ { key: 'regContinuing', label: '注册 / 继续教育学安排', type: 'obj', fields: [
          { key: 'registerHandler', label: '注册协办' }, { key: 'registerCycle', label: '注册周期' }, { key: 'continuingEdu', label: '继续教育' }
        ] } ] },
        { title: '企业实力', fields: [
          { key: 'companyQual', label: '企业资质', type: 'text' },
          { key: 'companyScale', label: '企业规模', type: 'text' }
        ] },
        { title: '福利待遇', fields: [ { key: 'benefits', label: '福利标签', type: 'taglist', hint: '五险一金 / 包住宿 / 餐补 / 交通补贴 / 年假 / 年度体检等' } ] },
        { title: '投递说明', fields: [ { key: 'applyHtml', label: '投递说明', type: 'textarea', hint: '投递邮箱 / 邮件主题 / 合则约见等；对应详情投递区' } ] },
        { title: '投递与招聘流程', fields: [ { key: 'hireProcess', label: '招聘流程步骤', type: 'steplist', hint: '简历投递 → 初筛 → 电话面试 → 现场面试 → offer 发放 → 入职' } ] }
      ]
    },

    agency: {
      label: '提供服务-服务商 · 专业分页',
      requiredRule: [
        { key: 'serveMeta', kind: 'objFields', fields: ['serveType'], msg: '请在服务基本信息中填写「服务类型」' },
        { key: 'quoteItems', kind: 'gridMin', min: 1, msg: '请至少添加 1 条「报价明细」' },
        { key: 'requiredMaterials', kind: 'gridMin', min: 1, msg: '请至少添加 1 项「所需材料」' }
      ],
      groups: [
        { title: '服务类目', fields: [ { key: 'serviceCats', label: '服务类目（12 类多选）', type: 'chips', optionsRef: 'SERVICE_CATS' } ] },
        { title: '服务类型与办理目标', fields: [ { key: 'serveMeta', label: '服务基本信息', type: 'obj', fields: [
          { key: 'serveType', label: '服务类型' }, { key: 'targetQualLevel', label: '目标资质等级' },
          { key: 'targetQualMajor', label: '目标资质专业' }, { key: 'handleCycle', label: '预计办理周期' }
        ] } ] },
        { title: '报价单', fields: [
          { key: 'quoteHead', label: '报价概要', type: 'obj', fields: [ { key: 'govFee', label: '官方规费说明' } ] },
          { key: 'quoteItems', label: '报价明细', type: 'gridlist', columns: [ { key: 'k', label: '项目' }, { key: 'v', label: '金额' }, { key: 'note', label: '备注' } ] },
          { key: 'payStages', label: '付款节点', type: 'gridlist', columns: [ { key: 'pct', label: '比例' }, { key: 'stage', label: '节点' }, { key: 'when', label: '支付条件' } ] },
          { key: 'quoteInclude', label: '费用包含', type: 'taglist' },
          { key: 'quoteExclude', label: '费用不含', type: 'taglist' },
          { key: 'invoiceType', label: '发票类型', type: 'text' },
          { key: 'paymentTerms', label: '付款方式', type: 'text' }
        ] },
        { title: '办理流程', fields: [ { key: 'serveProcess', label: '办理流程步骤', type: 'steplist', hint: '需求评估 → 材料准备 → 部门申报 → 审核公示 → 领证交付' } ] },
        { title: '所需材料清单', fields: [ { key: 'requiredMaterials', label: '材料清单', type: 'gridlist', columns: [
          { key: 'name', label: '材料名称' }, { key: 'required', label: '是否必须' },
          { key: 'who', label: '提供方' }, { key: 'note', label: '备注' }
        ] } ] },
        { title: '人员配置与政策依据', fields: [
          { key: 'personnelReq', label: '经办团队配置要求', type: 'text' },
          { key: 'policyBasis', label: '政策依据文号', type: 'text' }
        ] },
        { title: '真实成功案例', fields: [ { key: 'cases', label: '成功案例', type: 'gridlist', columns: [
          { key: 'caseCompany', label: '脱敏企业' }, { key: 'caseLevel', label: '资质等级' },
          { key: 'caseQual', label: '资质事项' }, { key: 'caseCycle', label: '办理周期' },
          { key: 'caseDate', label: '办结时间' }, { key: 'caseResult', label: '办理结果' }, { key: 'verifyUrl', label: '可核验链接' }
        ] } ] },
        { title: '我方机构资质', source: 'mix', fields: [ { key: 'orgQuals', label: '机构资质', type: 'taglist', hint: '营业执照 / 协会会员 / 信用 AAA / ISO9001 等；原件在附件分页上传' } ] },
        { title: '退款保障', fields: [ { key: 'refundPolicy', label: '退款政策', type: 'textarea', hint: '服务不过全额退款 / 已发生成本按实结算等' } ] },
        { title: '超期赔付', fields: [ { key: 'overdueClause', label: '超期赔付条款', type: 'textarea', hint: '超约定周期 30 天赔付服务费比例等' } ] }
      ]
    }
  };

  /* ================================================================
   * 四、详情页渲染模块库
   * renderOn: 渲染条件；emptyRule: 空值 / 缺失兜底
   * ================================================================ */
  var DETAIL_MODULES = {

    /* ----- 详细详情 ----- */
    'detail.state': {
      title: '状态块（优先于正文渲染）', side: 'detail', source: 's3',
      rule: 'pending_review 审核中（本人只读预览，非本人按下架处理）· rejected 已驳回（全员不可见，带驳回备注，可修改后重提）· off 已下架；隐私屏蔽 / 仅认证企业可见按下架处理，不泄露字段',
      renderOn: '始终优先渲染'
    },
    'detail.hero': {
      title: '头部 Hero', side: 'detail', source: 'mix',
      slots: [
        { slot: 'tags', from: 'd-cat', label: '品类标签' },
        { slot: 'title', from: 'd-title', label: '标题' },
        { slot: 'price', from: 'd-price / u-price', label: '价格' },
        { slot: 'meta', from: 'd-city / d-expire', label: '地区 · 有效期' }
      ]
    },
    'detail.body-tags': {
      title: '正文 · 标签', side: 'detail', source: 'mix',
      rule: '本条录入标签 + 系统 AI 速览标签；用于检索与推荐；无标签时不渲染该区块', from: 'd-tags'
    },
    'detail.body-intro': {
      title: '正文 · 简介 / 图文组', side: 'detail', source: 's1',
      rule: 'intro 纯文本 + contentBlocks 按组分区；同组多张图片自上而下连续排列、无缝衔接', from: 'd-intro / d-blocks'
    },
    'detail.params': {
      title: '正文 · 交易速览', side: 'detail', source: 's1',
      rule: '仅渲染编辑器实际采集的字段行：设备出数量+交付，劳务出交付；材料 / 运输通用三字段整卡隐藏、本段不输出；招聘 / 服务商 / 招商 / 建企买卖不注入',
      emptyRule: '任一为空不渲染空行；整段为空则不输出该区块', from: 'd-qty / d-spec / d-delivery'
    },
    'detail.segment': {
      title: '品类专属详情组（随类型渲染）', side: 'detail', source: 's1',
      rule: '按 bizKey 渲染 SEGMENT_MODULES 对应分组的详情卡片；资质合规类为 mix①+②',
      renderOn: '存在对应专业分页分组时'
    },
    'detail.attach': {
      title: '附件 / 封面回显', side: 'detail', source: 's1',
      rule: '水平封面用于头图，矩形封面用于列表 / 推荐卡片缩略图；无封面时系统按纯文卡片兜底', from: 'd-cover / d-files / u-file'
    },
    'detail.unlock-contact': {
      title: '解锁区 · 联系信息', side: 'detail', source: 'mix',
      rule: '联系信息就近打码，解锁后同帧原地还原；本条未填时回退账号档案联系方式，档案也无则隐藏对应行', from: 'd-contact'
    },
    'detail.cert': {
      title: '机构认证卡', side: 'detail', source: 's2',
      rule: '企业名称、头像、行业、主营、注册地、信用代码、法人、注册资本、成立年份、证书清单、认证编号与强调资质，全部取自企业注册 / 认证 / 入驻档案；账号级只读带出，本条编辑器不可修改，编辑器中只展示只读回显'
    },
    'detail.review': {
      title: '口碑 / 评价', side: 'detail', source: 's3',
      rule: '历史成交评价、综合评分与分项按账号聚合；样本 ≥3 条才展示评分与分项，不足则灰态 / 不占位，不回退 Mock 分；本人待审评价仅本人可见并置顶'
    },
    'detail.guarantee': {
      title: '平台保障', side: 'detail', source: 's3',
      rule: '资质核验 · 交易留痕 · 纠纷介入等承诺文案，按品类由系统配置渲染，不随本条编辑；属平台统一规则文案，非发布人填写'
    },
    'detail.rec': {
      title: '同类推荐', side: 'detail', source: 's3',
      rule: '同业务类型、同子类 / 同城优先；卡片默认半透明 0.45，越过视口中线逐张点亮；由系统算法生成，不取自本条录入'
    },
    'detail.unlock-wall': {
      title: '付费 / 解锁墙', side: 'detail', source: 'mix',
      rule: '是否需要解锁由平台规则统一控制，发布方不单独选择；本条可设解锁人次上限（unlockLimit，-1 不限制），达到上限整条信息下线，锁区以下线提示替代付费墙；已解锁账号在有效期内保留查看权，过期后隐藏联系方式', from: 'd-unlock-limit'
    },
    'detail.cta': {
      title: '底部操作栏 CTA', side: 'detail', source: 'mix',
      rule: '主按钮：付费 / 积分类对游客、未实名先做登录 / 实名引导；就近打码类未解锁显示「立即解锁 ¥XX」，解锁后切对接动作；免费留资 / 投递类沿用原 CTA；右侧为收藏（收藏状态系统记录）与分享'
    },
    'detail.apply': {
      title: '投递区（仅招聘岗）', side: 'detail', source: 'mix',
      renderOn: '仅 personnel-demand；其余品类不展示本模块',
      rule: '投递引导区（投递后查看联系方式、平台担保 / 隐私保护 / 免费投递）、投递流程时间线、投递说明、投递成功状态（24h 内查看、待回复、查看投递状态）；投递门控按类型分流'
    },

    /* ----- 简要详情 ----- */
    'brief.state': { title: '状态块（优先于正文渲染）', side: 'detail', source: 's3', rule: '同详细状态块口径；非本人按下架处理' },
    'brief.hero': {
      title: '头部 Hero', side: 'detail', source: 'mix',
      slots: [
        { slot: 'tags', from: 'b-cat', label: '品类 / 子类 / 急需标' },
        { slot: 'title', from: 'b-title', label: '标题' },
        { slot: 'price', from: '预算', label: '预算' },
        { slot: 'meta', from: '地区 / 距离', label: '地区 · 距离' }
      ]
    },
    'brief.intro': { title: '信息说明', side: 'detail', source: 's1', rule: '本条一句话描述（intro / description），正文仅此一段纯文本', from: 'b-intro' },
    'brief.attach': { title: '附件 + 文件摘要', side: 'detail', source: 's1', rule: '文件名称与摘要公开可见；原件按解锁规则查看', from: 'b-file / b-u-file' },
    'brief.account': {
      title: '简版账号卡', side: 'detail', source: 'mix',
      rule: '账号名、认证标签按主体档案真实实名 / 认证状态取值：企业需 verified 或档案企业认证通过才显示「企业认证」，未认证个人显示「个人发布」，不主张认证 / 实名；电话 / 微信行优先本条联系人，缺失回退档案，档案也无则整行隐藏', from: 'b-contact'
    },
    'brief.guarantee-rec': { title: '平台保障 / 同类推荐', side: 'detail', source: 's3', rule: '简要类按品类渲染保障文案与推荐位；保障为平台通用规则，非本条发布者单独承诺' },
    'brief.unlock-wall': { title: '解锁墙', side: 'detail', source: 's3', rule: '按平台解锁规则触发（是否需要解锁由平台统一控制，发布方不单独选择）；状态块优先于正文渲染，非本人按下架处理' },
    'brief.cta': { title: '底部操作栏 CTA', side: 'detail', source: 'mix', rule: '主按钮按品类分流：付费 / 积分类先引导登录 / 实名；未解锁显示解锁价，解锁后切对接动作；免费留资 / 投递类沿用原 CTA；右侧为收藏与分享' },
    'brief.disclaimer': {
      title: '投资 / 融资免责声明', side: 'detail', source: 's3',
      renderOn: '仅 investment-supply / investment-demand 两类固定展示',
      rule: '平台不募资、不托管、不担保、不承诺收益；按品类渲染，非发布人填写；不进入详细类详情'
    }
  };

  /* ================================================================
   * 五、类型 → 模块拼接映射
   * editor: 编辑器骨架模块 ID 列表；segment: 专属专业分页 bizKey；detail: 详情模块 ID 列表
   * ================================================================ */
  var TYPE_MODULE_MAP = {

    'material-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec', 'detail.trade.delivery'],
      segment: 'material',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },
    'labor-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.delivery', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec'],
      segment: 'labor',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },
    'equipment-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qty', 'detail.trade.delivery', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.spec'],
      segment: 'equipment',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.params', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },
    'transport-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec', 'detail.trade.delivery'],
      segment: 'transport',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },
    'franchise-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.franchise', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec', 'detail.trade.delivery'],
      segment: 'franchise',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },
    'trade-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec', 'detail.trade.delivery'],
      segment: 'trade',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },
    'personnel-demand': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec', 'detail.trade.delivery'],
      segment: 'personnel',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta', 'detail.apply']
    },
    'agency-supply': {
      editor: ['detail.base.cat', 'detail.base.city', 'detail.base.title', 'detail.base.intro', 'detail.base.blocks', 'detail.base.cover',
        'detail.trade.price', 'detail.trade.qual', 'detail.trade.tags', 'detail.trade.files',
        'detail.contact.contact', 'detail.contact.expire', 'detail.contact.unlockLimit', 'detail.contact.fee', 'detail.contact.agree'],
      hiddenEditor: ['detail.trade.qty', 'detail.trade.spec', 'detail.trade.delivery'],
      segment: 'agency',
      detail: ['detail.state', 'detail.hero', 'detail.body-tags', 'detail.body-intro', 'detail.segment', 'detail.attach', 'detail.unlock-contact', 'detail.cert', 'detail.review', 'detail.guarantee', 'detail.rec', 'detail.unlock-wall', 'detail.cta']
    },

    /* ----- 简要类 ----- */
    'material-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'labor-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'equipment-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'transport-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'franchise-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'trade-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'talent-supply': {
      editor: ['brief.base.cat', 'brief.talent.intent', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      hiddenEditor: ['brief.base.title'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'agency-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      branch: '二级选择服务业务分类（12 类），serviceCats 标记',
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta']
    },
    'investment-supply': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta', 'brief.disclaimer']
    },
    'investment-demand': {
      editor: ['brief.base.cat', 'brief.base.title', 'brief.base.intro', 'brief.material.file', 'brief.material.cover', 'brief.material.preview', 'brief.contact.contact', 'brief.contact.expire'],
      segment: null,
      detail: ['brief.state', 'brief.hero', 'brief.intro', 'brief.attach', 'brief.account', 'brief.guarantee-rec', 'brief.unlock-wall', 'brief.cta', 'brief.disclaimer']
    }
  };

  /* ================================================================
   * 六、解锁 / 掩码规则库
   * form: price 占位锁价 / file 磨砂锁层 / partial 部分掩码 / full 整值模糊 / name 名称掩码
   * ================================================================ */
  var UNLOCK_RULES = {
    'price': {
      name: '精确价格 / 费用明细', form: 'price', scope: 'detail',
      mask: '价格待解锁',
      rule: '未解锁显示占位文案 + 小锁标；解锁后原地展开精确租金 / 台班单价、费用分项、押金与闲置计费规则。公开线价格（如招商费、机构预算）不锁'
    },
    'file': {
      name: '附件原件', form: 'file', scope: 'detail+brief',
      rule: '文件摘要公开可见；原件在文件卡上覆盖磨砂锁层（锁标 + 解锁提示），解锁后查看 / 下载；无附件时该模块不展示'
    },
    'name': {
      name: '联系人姓名', form: 'partial', scope: 'detail',
      mask: '刘*',
      rule: '剥离职级 / 部门括注后，带称呼后缀保留姓氏首字 + * + 后缀；全名一律「姓 + *」。解锁展开完整姓名；联系人缺失回退档案，档案也无则隐藏该行'
    },
    'phone': {
      name: '联系电话', form: 'partial', scope: 'detail+brief',
      mask: '137****6702',
      rule: '「联系方式需解锁」开启后就近打码：保留前 3 位 + 后 4 位，中间以掩码 + 小锁标呈现；未解锁不可拨打 / 复制，解锁后同帧原地还原明文。电话缺失则整行隐藏，不留假号'
    },
    'wechat': {
      name: '微信号', form: 'full', scope: 'detail+brief',
      mask: 'liu***_99',
      rule: '未解锁整段以磨砂模糊遮罩，点击唤起解锁 Sheet；解锁后原地还原完整微信号。本条与档案均无微信号时不占位、不展示该行'
    },
    'address': {
      name: '联系地址 / 精确场地', form: 'full', scope: 'detail',
      mask: '青白江·祥福镇…',
      rule: '未解锁模糊显示精确门牌 / 停放场地；解锁后展示完整地址与导航范围。地址缺失整行隐藏，取值由本条优先、档案兜底'
    },
    'brief-name': {
      name: '联系人 / 发布账号', form: 'name', scope: 'brief',
      mask: '李*',
      rule: '企业主体走企业名掩码，个人主体走姓名掩码；解锁展开全称。取值本条优先、账号档案兜底，缺失则隐藏对应行，不留空白假号'
    }
  };

  /* ================================================================
   * 七、系统规则（准入 / 范围 / 状态机 / 分流 / 门控）
   * ================================================================ */
  var SYSTEM_RULES = {
    access: {
      detailMatrix: {
        desc: '详细类八子类型三维矩阵：身份维 roles × 会员维 tiers × 分销维 partners；规则之间 OR，单条规则内三维 AND；某维为 [*] 表示不限门槛',
        storage: '矩阵配置存 engchain-detail-matrix（LS 自定义覆盖，后台保存后合并）',
        roles: ['registered 注册用户', 'verified 实名个人', 'professional 持证个人入驻', 'partner 独立合伙人', 'enterprise 企业认证', 'resident-construction 企业入驻·建筑', 'resident-agency 企业入驻·服务商'],
        tiers: ['none 无', 'vip', 'svip', '* 全部'],
        partners: ['none 无', 'partner 独立合伙人', 'agent 省代', '* 全部'],
        fallback: '未列入矩阵的类型放行，交给原闸口'
      },
      brief: '实名 / 个人认证后即可发布对应简要信息；简要类维持原身份×会员闸口，不叠加详细矩阵',
      talent: '人才应聘走 TALENT 通道：必须存在已带入的入驻简历（只读权威源），否则不允许发布空简历'
    },
    scope: {
      desc: '发布经营范围 PUBLISH_SCOPES：l1 为 * 表示两类企业均可，数组为允许的大类；l2 / l3 可空表示该级不限制；供应侧按经营类别收紧；个人身份通道不按企业范围判定，分类模块缺失时降级放行'
    },
    stateMachine: {
      pending_review: '审核中：本人只读预览，非本人按下架处理',
      rejected: '已驳回：全员不可见，带驳回备注，可修改后重提',
      off: '已下架',
      privacy: '隐私屏蔽 / 仅认证企业可见 → 按下架处理，不泄露字段',
      priority: '状态块优先于正文渲染'
    },
    unlock: '就近打码（整值模糊 / 部分掩码 / 价格区间 / 文件磨砂锁层 / 卡内就近解锁胶囊）；解锁后同帧原地还原；达解锁次数上限整条下线，锁区以下线提示替代付费墙',
    ctaFlow: {
      paid: '付费 / 积分类：游客、未实名先登录 / 实名引导',
      masked: '就近打码类：未解锁显示「立即解锁 ¥XX」，解锁后切对接动作',
      free: '免费留资 / 投递类沿用原 CTA；收藏状态由系统记录'
    },
    applyGate: [
      '0 不支持投递', '1 未入驻', '2 标准入驻用户', '信息未完善', '暂时无法投递'
    ],
    serviceCatsRef: '服务业务分类 12 类（SERVICE_CATS）：资质代办 / 工程担保 / 造价咨询 / 劳务派遣 / 企业服务 / 招投标 / 人才证照 / 工程检测 / 工程保险 / 监理咨询 / 评估审计 / 认证信用；agency 双向复用'
  };

  /* ================================================================
   * 八、图码差异清单（默认以对照图为准，待拍板项）
   * ================================================================ */
  var DIFF_LOG = [
    {
      id: 'D-01', item: '简要类数量口径',
      diagram: '对照图总览标题「详细 8 · 简要 10」，附录四列简要 10 个品类',
      code: 'publish-types.js 头部注释写「详细 8 + 简要 8」，但 PUBLISH_TYPES 实际注册 brief 10 个（含 investment-supply / investment-demand）',
      decision: '以对照图为准：简要 10；建议同步修正 js 注释'
    },
    {
      id: 'D-02', item: '资金投资两类详情模板归属',
      diagram: '对照图第二章将 investment-supply / investment-demand 均挂简要模板 + 文末免责声明',
      code: 'detail.js 注释与实现：investment-supply 走 investment 详细结构（bt.investment），investment-demand 走 briefTemplate',
      decision: '以对照图为准标注；两类详情模板归属待产品拍板'
    },
    {
      id: 'D-03', item: '运输运力速览字段',
      diagram: '对照图 d-tra-fleet 键名仅列 fleet / capacity',
      code: 'editor.html FIELD_CONFIG.transport 速览含 fleet / capacity / dispatch 三个 text（dispatch 调度响应未在图上 kv 标注）',
      decision: '以对照图为准；dispatch 是否保留待确认'
    },
    {
      id: 'D-04', item: '矩阵角色枚举未完全使用',
      diagram: '对照图三维矩阵角色维含实名 / 企业 / 入驻建筑 / 入驻服务商等',
      code: 'MATRIX_ROLE_OPTIONS 另含 professional / partner，但 DETAIL_MATRIX 八类 rules 仅使用 resident-construction / resident-agency / enterprise / verified / agent',
      decision: '枚举保留备用；现有八类规则口径以 js rules 为准'
    },
    {
      id: 'D-05', item: '建企买卖需求侧必填',
      diagram: '对照图 d-tr-buy 标注「需求侧 · 选填」',
      code: 'editor.html 对 trade + demand 额外校验 tradeQualCat 目标资质类别必填；DYN_RULES.trade 在 demand 角色下跳过',
      decision: '以对照图为准标注；需求侧目标资质类别必填是否保留待确认'
    },
    {
      id: 'D-06', item: '人才应聘通道与标题承载',
      diagram: '对照图：人才应聘分支标题由期望岗位承载，不另设标题栏；须有入驻简历',
      code: 'brief-editor.html 独立意向字段（期望岗位 / 薪资 / 城市 / 到岗 / 工作类型）；空简历不可发布',
      decision: '口径一致，配置已按此落地'
    },
    {
      id: 'D-07', item: '服务商需求二级分类',
      diagram: '对照图：我要找服务-需求二级选择服务业务分类 12 类',
      code: 'publish-types.js agency-demand 标记 serviceCats: true；SERVICE_CATS 12 类双向复用',
      decision: '口径一致'
    },
    {
      id: 'D-08', item: '人才应聘意向字段落库键名',
      diagram: '对照图未标注意向字段键名，仅描述期望岗位 / 薪资 / 城市 / 到岗 / 工作类型',
      code: 'brief-editor.html 落库键名：position / salaryRange / location / arrivalTime / workType，分别映射简历 expectedPosition / salaryRange / location / arrivalTime / workType；代码无「同步为简历默认意向」勾选字段',
      decision: '配置已按代码实际落库键名修正；syncProfile 字段移除'
    },
    {
      id: 'D-09', item: '简要类默认有效期',
      diagram: '对照图：简要默认 30 天，未区分人才应聘',
      code: 'brief-editor.html：expireDays 人才应聘 7 天，其余简要 30 天',
      decision: '配置 / 手册已按代码口径补注：talent 7 天，其余 brief 30 天'
    }
  ];

  global.MODULE_RULES = {
    meta: {
      version: 'v1.0',
      source: '编辑器与详情页模块连线对照图.html',
      updatedAt: '2026-12-23',
      fieldTypes: FIELD_TYPES,
      sources: SOURCES,
      note: '图码冲突以对照图为准；差异项见 diffLog 与配套手册附录 D5'
    },
    types: TYPES,
    editorModules: EDITOR_MODULES,
    segmentModules: SEGMENT_MODULES,
    detailModules: DETAIL_MODULES,
    typeModuleMap: TYPE_MODULE_MAP,
    unlockRules: UNLOCK_RULES,
    systemRules: SYSTEM_RULES,
    diffLog: DIFF_LOG
  };

})(window);
