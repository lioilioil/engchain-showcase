/**
 * 私域承接（企微工作台）Mock 数据模块
 * 数据来源：pages/wecom-workbench 静态 Demo 内联种子（只读归档对照）
 * 边界：A 演示层 Mock，不接真实接口；真实落库 / 埋点归 B 层。
 */

// ========== 字典 ==========
export const STAGE = {
  hot:       { label: '已升级', k: 'pay' },
  following: { label: '跟进中', k: 'engine' },
  pending:   { label: '待接待', k: 'plain' },
  asleep:    { label: '沉睡',   k: 'plain' }
}
export const BIND = {
  bound:   { label: '已绑定', k: 'pay' },
  pending: { label: '待匹配', k: 'engine' },
  manual:  { label: '人工核实', k: 'plain' }
}
export const INTENT = {
  high: { label: '热意向', k: 'pay' },
  mid:  { label: '温意向', k: 'engine' },
  low:  { label: '冷意向', k: 'plain' }
}
export const E1_STEPS = ['咨询', '留资', '已发布', '已认证', '已入驻', '有效线索']
export const SOURCE = { channel: '渠道码', session: '会话', poster: '海报', mp: '中转落地页', offline: '线下' }
export const ORIGIN = { platform: '平台素材库', original: '运营原创', ugc: 'UGC 转发', repost: '资讯转载' }

// 演示顾问占位：真实顾问归属由后端按承接关系回传（B 层 / P2-7），原型内不绑定真实人员
export const DEMO_ADVISOR = '林顾问'

// 卡片背书等级
export const CERT = { certified: '已认证', plain: '未认证' }
// 卡片内容场景（对应运营触达阶段）
export const CARD_SCENE = {
  break: '破冰', endorsement: '背书', objection: '异议', broadcast: '播报', wake: '唤醒'
}
// 品类一级 → 二级子类字典（A 演示层；真实二级字典归 C 层配置）
export const CATEGORY_TREE = {
  '建材混凝土': ['商品混凝土', '建材'],
  '管材护栏': ['管材', '管件', '防撞护栏'],
  '钢材水泥': ['钢材', '水泥'],
  '门窗型材': ['门窗', '型材'],
  '瓷砖石材': ['瓷砖', '石材'],
  '企业资质': ['企业背书'],
  '人才': ['施工管理'],
  '工程招标': ['道路改造'],
  '资金对接': ['联合体'],
  '综合服务': ['资质服务'],
  '平台活动': ['活动报名'],
  '留资引导': ['留资解锁'],
  '人工陪跑': ['顾问对接']
}
// 客户供需方向 → 应推荐的卡片类型（避免把供方推给供方）
export const SIDE_RECOMMEND = {
  supply: ['demand', 'tender', 'invest', 'event', 'lead', 'advisor'],
  demand: ['supply', 'company', 'talent', 'service', 'event', 'lead', 'advisor']
}

// ========== 客户类型 side（D-2 草案，待 PM+运营评审后入 C-5） ==========
// 占位说明：码值命名与 visitor/demand 边界待评审；talent/visitor 推荐方向评审后再补入 SIDE_RECOMMEND
export const SIDE = {
  supply:  { label: '供方/服务商/中介', desc: '有货源、产能、服务能力，寻找工程采购与合作' },
  demand:  { label: '需方/建筑企业/工程方', desc: '寻找供方、材料、服务或合作方' },
  talent:  { label: '个人人才', desc: '求职个人；P1 仅建档打类型标签，不建人岗匹配引擎' },
  visitor: { label: '散客/外部需求方', desc: '需求零散、描述不清的一次性外部咨询' }
}

// ========== 承接角色 owner_role（D-3 草案，待评审后入 C-5） ==========
// 运营管理属非一线承接角色，不进枚举；SLA 阈值/班次/承接上限待回填，不在字典内
export const OWNER_ROLE = {
  service:   { label: '平台客服', desc: '首接登记、基础答疑、线索录入' },
  operation: { label: '私域运营', desc: '陪跑、素材分发、分层培育、意向判定、发起升级' },
  expert:    { label: '行业专家·审核', desc: '预留；P1 不分配真实承接' }
}

// ========== 标签字典（D-2 草案；供 B-3 自动打标与圈选读取） ==========
// 分组：source 来源标签 / behavior 行为标签 / intent 意向标签；身份同源标签（认证等级/入驻阶段）只读 App，不在此列
// act_favorited、act_shared 待收藏/分享事件名落入 §8.2 字典后启用，当前为占位
export const TAGS = {
  source: {
    src_channel:    '渠道码',
    src_session:    '会话',
    src_poster:     '海报',
    src_mp:         '中转落地页',
    src_offline:    '线下'
  },
  behavior: {
    act_viewed:        '浏览',
    act_clicked:       '点击咨询/详情',
    act_favorited:     '收藏（待定稿）',
    act_shared:        '分享（待定稿）',
    act_sent:          '已发对接',
    act_joined_group:  '已入群',
    act_returned_app:  '回流 App'
  },
  intent: {
    intent_high: '热意向',
    intent_mid:  '温意向',
    intent_low:  '冷意向'
  }
}

// ========== 素材类型 material_kind（D-4 定稿枚举，已录入 C-5 字典；B-6 素材库读取） ==========
// 种子映射已定稿：poster/template 沿用；list→checklist；script 剥离至话术库 SCRIPT_TYPE；endorsement/news 已补演示种子。
// 注意：endorsement 与卡片场景码 CARD_SCENE.endorsement 同名，分属两套字典，不得混用。
export const MATERIAL_KIND = {
  endorsement: { label: '背书', desc: '平台服务能力、脱敏案例摘要、认证形式说明' },
  template:    { label: '模板', desc: '发布资料、资料整理的填写示例与结构模板' },
  checklist:   { label: '清单', desc: '资料准备、认证/入驻/发布事项清单' },
  poster:      { label: '海报', desc: '主题活动、行业主题、召回视觉物料' },
  news:        { label: '资讯', desc: '行业资讯、政策解读、知识科普（转载注明出处）' }
}

// ========== 话术类别 script_type（D-5 定稿枚举，已录入 C-5 字典；话术引用位读取） ==========
// 与卡片场景码 CARD_SCENE 分属两套字典；objection/broadcast/wake 同名不同义，不得混用。
export const SCRIPT_TYPE = {
  open:       { label: '开场', desc: '官方身份介绍、告知留存用途、澄清来意' },
  reply:      { label: '应答', desc: '解答疑问、引导补全结构化需求' },
  objection:  { label: '异议', desc: '化解信任顾虑、用脱敏素材回应' },
  broadcast:  { label: '播报', desc: '群/朋友圈内容价值触达' },
  wake:       { label: '唤醒', desc: '沉睡客资低打扰召回' },
  sensitive:  { label: '敏感回流', desc: '敏感问题不展开，引导回 App 受控页' }
}

// ========== 客资（leads） ==========
const seedLeads = [
  { id: 'QY-1001', name: '陈先生', region: '成都', side: 'supply', source: 'poster', stage: 'hot',       bind: 'bound',  intent: 'high', e1: 1, mobile: '138****1234', cat: '商品混凝土 / 建材',  workCondition: '房建 / 市政', scale: '长期供货', deadline: '待沟通', note: '高意向，已引导查看受控详情', share: 2, fav: 1, views: 26, clicks: 9, addedAt: '10:24', boundUid: 'u1' },
  { id: 'QY-1002', name: '王工',   region: '重庆', side: 'demand', source: 'session', stage: 'following', bind: 'pending', intent: 'mid',  e1: 1, mobile: '139****2345', cat: '防撞护栏 / 管材',  workCondition: '道路改造', scale: '批量采购', deadline: '本月内', note: '已推送供方名片，待回访',     share: 1, fav: 0, views: 14, clicks: 5, addedAt: '昨天 16:02' },
  { id: 'QY-1003', name: '李经理', region: '成都', side: 'demand', source: 'channel', stage: 'pending',  bind: 'manual', intent: 'low',  e1: 0, mobile: '137****3456', cat: '门窗 / 型材',      workCondition: '装饰装修', scale: '零星采购', deadline: '待沟通', note: '首接待登记需求，待跟进',     share: 0, fav: 0, views: 3, clicks: 1, addedAt: '今天 09:40' },
  { id: 'QY-1004', name: '周总',   region: '绵阳', side: 'demand', source: 'offline',  stage: 'following', bind: 'bound',  intent: 'mid',  e1: 2, mobile: '135****5678', cat: '钢材 / 水泥',      workCondition: '房建 / 市政', scale: '批量采购', deadline: '待沟通', note: '资质材料待完善，顾问协助中', share: 1, fav: 0, views: 17, clicks: 6, addedAt: '昨天 09:10', boundUid: 'u8' },
  { id: 'QY-1005', name: '何女士', region: '宜宾', side: 'demand', source: 'offline',  stage: 'asleep',  bind: 'pending', intent: 'low',  e1: 0, mobile: '135****1123', cat: '瓷砖 / 石材',      workCondition: '', scale: '', deadline: '', note: '两周未互动，进入沉睡待唤醒',  share: 0, fav: 0, views: 5, clicks: 1, addedAt: '11-25 14:30' },
  { id: 'QY-1006', name: '唐工',   region: '泸州', side: 'demand', source: 'mp',       stage: 'following', bind: 'bound',  intent: 'mid',  e1: 1, mobile: '138****2234', cat: '管材 / 管件',      workCondition: '管材管件', scale: '持续供货', deadline: '待沟通', note: '持续跟进报价反馈',           share: 1, fav: 0, views: 13, clicks: 4, addedAt: '昨天 17:45', boundUid: 'u3', wxId: 'tang_pipe2024' },
  { id: 'QY-1007', name: '黄工',   region: '德阳', side: 'demand', source: 'poster',  stage: 'hot',       bind: 'bound',  intent: 'high', e1: 2, mobile: '139****7890', cat: '电气安装 / 设备', workCondition: '房建 / 市政', scale: '批量采购', deadline: '本月内', note: '高意向，已约看受控详情，等待对接匹配供方。', share: 2, fav: 1, views: 22, clicks: 8, addedAt: '昨天 18:44', boundUid: 'u13' },
  { id: 'QY-1008', name: '刘女士', region: '乐山', side: 'demand', source: 'mp',       stage: 'pending',  bind: 'manual', intent: 'low',  e1: 0, mobile: '138****6789', cat: '防水材料',      workCondition: '装饰装修', scale: '零星采购', deadline: '待沟通', note: '落地页浏览建材条目，留资意向待确认。',   share: 0, fav: 0, views: 6, clicks: 2, addedAt: '昨天 11:26' },
  { id: 'QY-1009', name: '罗经理', region: '南充', side: 'supply', source: 'channel', stage: 'following', bind: 'bound',  intent: 'mid',  e1: 2, mobile: '137****9012', cat: '混凝土 / 骨料', workCondition: '建材生产', scale: '长期供货', deadline: '待沟通', note: '渠道码登记，资质资料待补，顾问协助代录中。', share: 1, fav: 0, views: 15, clicks: 5, addedAt: '前天 15:37', boundUid: 'u9' },
  { id: 'QY-1010', name: '赵工', region: '成都', side: 'talent', source: 'session', stage: 'following', bind: 'pending', intent: 'mid',  e1: 1, mobile: '139****5521', cat: '施工管理', workCondition: '在职-考虑机会', scale: '全职', deadline: '本月内', note: '持证求职，期望项目经理岗，待匹配有团队扩张需求的供方或工程方。', share: 0, fav: 0, views: 9, clicks: 3, addedAt: '昨天 14:20' },
  { id: 'QY-1011', name: '苏女士', region: '宜宾', side: 'visitor', source: 'offline', stage: 'pending', bind: 'manual', intent: 'low',  e1: 0, mobile: '135****8842', cat: '待明确', workCondition: '', scale: '零散咨询', deadline: '待沟通', note: '咨询描述较零散，先登记基础信息，待回访确认具体需求。', share: 0, fav: 0, views: 2, clicks: 1, addedAt: '今天 11:05' }
]

// ========== 客资台账附加：待办 / 跟进时间线 / 信息存档 ==========
const seedLeadExtra = {
  'QY-1001': {
    todos: [
      { t: '下次跟进待办', s: '明天 10:00 回访需方需求与发包项目匹配反馈', done: false },
      { t: '陪跑待办 · 资料缺口', s: '资质材料待补充；客户口述后代录供货信息，线上确认后再发布', done: false }
    ],
    follow: [
      { way: '会话', point: '客户咨询对接流程与企业资质，已回复并发送企业名片、资质服务卡片。', time: '今天 10:24' },
      { way: '卡片', point: '推送脱敏招标项目与需方需求名片，客户已点击查看。', time: '昨天 16:02' },
      { way: '首接', point: '海报扫码进入，登记供货方向与意向品类。', time: '昨天 09:10' }
    ],
    arch: [
      { name: '会话摘要', meta: '有商品混凝土与建材货源，意向对接本地工程采购，关注需方需求与发包项目。' },
      { name: '已发：招标项目卡片', meta: '市政道路提升改造项目 · 成都', tag: '海报' },
      { name: '已发：需方需求卡片', meta: '工程管材采购需求 · 重庆渝中', tag: '会话' },
      { name: '已发：企业名片卡片', meta: '认证企业 · 房建 / 市政', tag: '会话' },
      { name: '已发：资质服务卡片', meta: '资质代办 · 担保咨询服务', tag: '会话' },
      { name: '已发：留资引导卡片', meta: '轻注册获取完整供需信息', tag: '会话' }
    ]
  },
  'QY-1002': {
    todos: [ { t: '回访待办', s: '对比供方产能与交期，下周中前反馈结果', done: false } ],
    follow: [
      { way: '会话', point: '客户咨询防撞护栏供方对比，已回复并发送供方名片。', time: '昨天 16:02' },
      { way: '首接', point: '渠道会话接待，登记管材采购意向。', time: '昨天 11:20' }
    ],
    arch: [
      { name: '会话摘要', meta: '市政项目询价，正在对比供方产能、交期与资质分级。' },
      { name: '已发：供方信息卡片', meta: '防撞护栏 / 管材供应 · 重庆地区', tag: '会话' }
    ]
  },
  'QY-1003': {
    todos: [ { t: '首接待办', s: '补充门窗型材需求明细，安排首次回访', done: false } ],
    follow: [ { way: '首接', point: '扫渠道码进入，登记采购方向与意向品类。', time: '今天 09:40' } ],
    arch: [ { name: '会话摘要', meta: '渠道码进入，待首次接待后补充需求明细。' } ]
  },
  'QY-1004': {
    todos: [ { t: '资料待完善', s: '协助客户补充资质材料，确认后再发布供需', done: false } ],
    follow: [
      { way: '会话', point: '钢材水泥需求沟通，已推送资质服务卡片。', time: '昨天 09:10' },
      { way: '首接', point: '线下活动留资，登记品类与地区。', time: '前天 15:40' }
    ],
    arch: [
      { name: '会话摘要', meta: '钢材 / 水泥采购，资质材料完善中，顾问协助陪跑。' },
      { name: '已发：资质服务卡片', meta: '资质代办 · 担保咨询服务', tag: '渠道码' }
    ]
  },
  'QY-1005': {
    todos: [ { t: '沉睡唤醒', s: '两周未互动，择机推送行业资讯或活动重新触达', done: false } ],
    follow: [ { way: '首接', point: '线下留资，登记瓷砖石材采购意向。', time: '11-25 14:30' } ],
    arch: [ { name: '会话摘要', meta: '瓷砖 / 石材采购，长期未互动，标记沉睡待唤醒。' } ]
  },
  'QY-1006': {
    todos: [ { t: '反馈跟进', s: '持续跟进管材管件报价反馈，记录意向变化', done: false } ],
    follow: [
      { way: '卡片', point: '推送供方名片，客户已点击查看。', time: '昨天 17:45' },
      { way: '会话', point: '中转落地页渠道进入，咨询管材管件对接。', time: '昨天 10:15' }
    ],
    arch: [
      { name: '会话摘要', meta: '管材 / 管件持续跟进中，等待客户反馈。' },
      { name: '已发：供方信息卡片', meta: '管材管件供应 · 泸州地区', tag: '中转落地页' }
    ]
  },
  'QY-1007': {
    todos: [ { t: '对接待办', s: '本月内匹配电气安装供方，约看受控详情后回访', done: false } ],
    follow: [
      { way: '会话', point: '客户咨询电气安装供方资质，已回复并推送供方名片。', time: '昨天 18:44' },
      { way: '首接', point: '海报扫码进入，登记房建/市政批量采购意向。', time: '昨天 14:20' }
    ],
    arch: [
      { name: '会话摘要', meta: '电气安装/设备批量采购，高意向，已约看受控详情，待对接匹配供方。' },
      { name: '已发：供方信息卡片', meta: '电气安装 / 设备供应 · 德阳地区', tag: '海报' }
    ]
  },
  'QY-1008': {
    todos: [ { t: '首接待办', s: '确认防水材料采购明细，安排首次回访', done: false } ],
    follow: [ { way: '首接', point: '中转落地页浏览建材条目，留下联系方式待确认。', time: '昨天 11:26' } ],
    arch: [ { name: '会话摘要', meta: '防水材料零星采购，留资意向待确认，尚未进入正式跟进。' } ]
  },
  'QY-1009': {
    todos: [ { t: '资料待补', s: '协助补充混凝土/骨料供货资质材料，线上确认后发布', done: false } ],
    follow: [
      { way: '会话', point: '供方咨询对接流程，已发送资质服务与发布说明卡片。', time: '前天 15:37' },
      { way: '首接', point: '渠道码登记，登记长期供货品类与地区。', time: '前天 10:08' }
    ],
    arch: [
      { name: '会话摘要', meta: '混凝土/骨料长期供货，资质资料待补，顾问协助代录中。' },
      { name: '已发：资质服务卡片', meta: '资质代办 · 担保咨询服务', tag: '渠道码' }
    ]
  },
  'QY-1010': {
    todos: [ { t: '求职跟进', s: '确认求职方向与地区，匹配有扩张需求的供方或工程方', done: false } ],
    follow: [ { way: '首接', point: '会话接待，登记持证个人求职意向与岗位期望。', time: '昨天 14:20' } ],
    arch: [ { name: '会话摘要', meta: '持证个人求职，施工管理方向，期望项目经理岗位。' } ]
  },
  'QY-1011': {
    todos: [ { t: '回访确认', s: '回访明确咨询品类与地区，再决定是否进入正式跟进', done: false } ],
    follow: [ { way: '首接', point: '线下留资，咨询内容零散，先登记基础信息。', time: '今天 11:05' } ],
    arch: [ { name: '会话摘要', meta: '散客咨询，需求待回访明确，暂不推送受控供需卡片。' } ]
  }
}

// ========== 素材库（materials）：可发脱敏物料，类型读 MATERIAL_KIND ==========
const seedMaterials = [
  { id: 'M1',  kind: 'poster',      kindLabel: '海报', name: '供方品牌介绍海报',   desc: '脱敏案例与服务范围介绍，不含报价与联系方式', scene: '首次破冰 · 信任背书', use: 12, status: '已审核', origin: 'platform' },
  { id: 'M2',  kind: 'poster',       kindLabel: '海报', name: '行业供需月报海报',   desc: '近期品类供需动态与区域分布概览',             scene: '朋友圈 / 群播报',   use: 8,  status: '已审核', origin: 'original' },
  { id: 'M3',  kind: 'template',      kindLabel: '模板', name: '供需信息登记模板',   desc: '标准化登记字段与提交流程说明',               scene: '新客首接待',         use: 15, status: '已审核', origin: 'platform' },
  { id: 'M4',  kind: 'template',     kindLabel: '模板', name: '对接需求沟通模板',   desc: '首次接洽所需信息收集清单',                   scene: '咨询开场',           use: 9,  status: '已审核', origin: 'platform' },
  { id: 'M5',  kind: 'checklist',    kindLabel: '清单', name: '资质材料提交清单',   desc: '分级公示所需材料与口径说明',                 scene: '资料补录',           use: 11, status: '已审核', origin: 'platform' },
  { id: 'M6',  kind: 'checklist',    kindLabel: '清单', name: '受控信息查阅清单',   desc: '列明哪些信息需在 App 受控页面解锁查看',       scene: '打消敏感顾虑',       use: 6,  status: '已审核', origin: 'platform' },
  { id: 'M9',  kind: 'poster',       kindLabel: '海报', name: '季度供方招募海报（待审核样例）', desc: '新版招募活动物料，内容尚在合规复核中，暂不可对外发送', scene: '渠道拉新', use: 0, status: '待审核', origin: 'original' },
  { id: 'M10', kind: 'endorsement',  kindLabel: '背书', name: '平台对接服务说明',   desc: '平台服务流程与脱敏案例摘要；认证仅为形式审查，不构成履约担保', scene: '信任背书', use: 4, status: '已审核', origin: 'platform' },
  { id: 'M11', kind: 'news',         kindLabel: '资讯', name: '行业资讯周报',       desc: '近期行业政策与供需动态摘要，转载注明出处',     scene: '群 / 朋友圈播报',     use: 3,  status: '已审核', origin: 'repost' }
]

// ========== 话术库（scripts）：话术类别读 SCRIPT_TYPE，以引用/附言方式使用，不计入素材物料 ==========
const seedScripts = [
  { id: 'S1', script_type: 'open',       name: '首次接洽',     scene: '开场接待', origin: 'original', status: '已审核',
    text: '您好，我是工程链平台顾问，专注建筑行业供需对接。您的需求我已登记，完整资质与报价请在 App 受控页面查看。',
    desc: '官方身份介绍 + 告知留存用途 + 澄清来意' },
  { id: 'S2', script_type: 'reply',      name: '需求应答',     scene: '咨询应答', origin: 'original', status: '已审核',
    text: '您提到的方向我已记录，为更准确对接，麻烦补充一下品类、地区与大致量级，我这边协助匹配。',
    desc: '解答疑问并引导补全结构化需求，不查户口式施压' },
  { id: 'S3', script_type: 'objection',   name: '资质核验异议', scene: '异议处理', origin: 'original', status: '已审核',
    text: '资质材料需在 App 受控页面核验查看；平台认证为形式审查，不构成履约担保，具体以受控详情为准。',
    desc: '化解信任顾虑，用脱敏背书回应，不贬低同行' },
  { id: 'S4', script_type: 'broadcast',   name: '内容播报',     scene: '群 / 朋友圈', origin: 'original', status: '已审核',
    text: '近期品类供需动态已整理为脱敏摘要，有需要可查看下方卡片，详细规格以受控页面为准。',
    desc: '内容价值触达，不刷屏硬广' },
  { id: 'S5', script_type: 'wake',        name: '沉睡唤醒',     scene: '低频召回', origin: 'original', status: '已审核',
    text: '您好，之前登记的需求近期有新的同类信息同步，若仍在对接可回复我；暂不需要也不打扰您。',
    desc: '低打扰召回，尊重暂停联系意愿' },
  { id: 'S6', script_type: 'sensitive',   name: '敏感回流',     scene: '敏感问题', origin: 'platform', status: '已审核',
    text: '报价明细、联系方式与证件原文不便在此展开，请在 App 受控页面按规则查看，我可协助引导入口。',
    desc: '私域不展开敏感原文，引导回 App 受控页' }
]

// ========== 渠道入口（channels） ==========
const seedChannels = [
  { name: 'App 内添加入口', src: '来源标记：App 内引导', ico: 'M12 2 3 7v10l9 5 9-5V7z' },
  { name: '海报分享卡片',   src: '来源标记：海报卡片',    ico: 'M4 4h16v16H4zM4 9h16M9 4v16' },
  { name: '注册流程引导',   src: '来源标记：注册流程',    ico: 'M16 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6' },
  { name: '线下物料二维码', src: '来源标记：线下物料',    ico: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 14h3v3h-3zM14 18h3v3h-3zM18 18h3v3h-3z' }
]

// ========== 小程序卡片全集（CARDS） ==========
export const CARD_TYPE = {
  supply:  { label: '供方', cls: 't-supply' },
  demand:  { label: '需方', cls: 't-supply' },
  company: { label: '企业', cls: 't-company' },
  talent:  { label: '人才', cls: 't-talent' },
  tender:  { label: '招标', cls: 't-supply' },
  invest:  { label: '资金', cls: 't-supply' },
  service: { label: '服务', cls: 't-service' },
  event:   { label: '活动', cls: 't-platform' },
  lead:    { label: '留资', cls: 't-platform' },
  advisor: { label: '顾问', cls: 't-platform' }
}

const seedCards = [
  { id: 'C1',  type: 'supply',  title: '商品混凝土 / 建材供应 · 成都地区', summary: '本地供方 · 资质分级公示 · 产能与交期已脱敏', big: '供', poster: 'v-supply',  src: 'poster',  land: '供需详情', landPage: '供需详情', target: '成都本地供方 · 商品混凝土', region: '成都', match: '商品混凝土 / 建材', cat1: '建材混凝土', cat2: '商品混凝土', cert: 'certified', scene: 'broadcast', status: '已审核', sentBy: ['QY-1007'], reason: '需方批量采购，优先推荐本地供方产能与交期脱敏卡片。' },
  { id: 'C2',  type: 'demand',  title: '工程管材采购需求 · 重庆渝中',   summary: '需方项目 · 采购规格与量级脱敏 · 待匹配供方', big: '需', poster: 'v-supply',  src: 'session',  land: '供需详情', landPage: '供需详情', target: '重庆需方 · 管材采购', region: '重庆', match: '管材 / 管件', cat1: '管材护栏', cat2: '管材', cert: 'plain', scene: 'broadcast', status: '已审核', sentBy: ['QY-1001'], reason: '供方客户寻找工程采购，推荐本地需方采购需求脱敏卡片。' },
  { id: 'C3',  type: 'company', title: '成都××建筑工程有限公司',       summary: '认证企业 · 主营房建 / 市政 · 地区：成都',   big: '企', poster: 'v-company', src: 'channel', land: '企业主页',     landPage: '企业主页', target: '认证企业 · 房建 / 市政', region: '成都', match: '企业资质背书', cat1: '企业资质', cat2: '企业背书', cert: 'certified', scene: 'endorsement', status: '已审核', sentBy: ['QY-1001'], reason: '客户在核验企业资质，推荐认证企业背书卡片建立信任。' },
  { id: 'C4',  type: 'talent',  title: '持二级建造师 · 施工管理 8 年',  summary: '求职意向：项目经理 · 地区：成都',         big: '才', poster: 'v-talent',  src: 'mp',       land: '个人主页',     landPage: '个人主页', target: '建造师 · 施工管理 8 年', region: '成都', match: '人才求职', cat1: '人才', cat2: '施工管理', cert: 'plain', scene: 'broadcast', status: '已审核', sentBy: [], reason: '人才求职卡片，匹配有团队扩张需求的供方或工程方。' },
  { id: 'C5',  type: 'tender',  title: '市政道路提升改造项目',         summary: '项目规模 / 地区 · 发包信息脱敏 · 查看受控详情', big: '招', poster: 'v-supply', src: 'poster', land: '供需详情',     landPage: '供需详情', target: '市政道路改造项目', region: '成都', match: '工程招标', cat1: '工程招标', cat2: '道路改造', cert: 'plain', scene: 'broadcast', status: '已审核', sentBy: ['QY-1001'], reason: '供方客户寻找工程采购，推荐地区匹配的发包项目脱敏卡片。' },
  { id: 'C6',  type: 'invest',  title: '联合体 / 资金对接需求',       summary: '投资方向 · 区域 · 意向阶段脱敏',           big: '投', poster: 'v-supply',  src: 'offline',  land: '供需详情',     landPage: '供需详情', target: '联合体 / 资金合作线索', region: '不限', match: '资金对接', cat1: '资金对接', cat2: '联合体', cert: 'plain', scene: 'broadcast', status: '已审核', sentBy: [], reason: '资金与联合体合作线索，适合有扩张计划的供方客户。' },
  { id: 'C7',  type: 'service', title: '资质代办 · 担保咨询服务',     summary: '分级资质服务 · 不含报价承诺，方案回 App 确认', big: '服', poster: 'v-service', src: 'channel', land: '服务详情',   landPage: '服务详情', target: '资质代办 · 担保咨询', region: '不限', match: '资质服务', cat1: '综合服务', cat2: '资质服务', cert: 'certified', scene: 'objection', status: '已审核', sentBy: ['QY-1004'], reason: '客户已主动询问资质代办，推荐分级资质服务说明卡片。' },
  { id: 'C8',  type: 'event',   title: '平台供需对接专场 · 本周六',   summary: '活动时间 / 地点 · 报名回中转落地页',           big: '告', poster: 'v-platform', src: 'mp',     land: '公告 / 活动页', landPage: '活动页', target: '供需对接专场活动', region: '成都', match: '平台活动', cat1: '平台活动', cat2: '活动报名', cert: 'plain', scene: 'wake', status: '已审核', sentBy: [], reason: '活动召回，适合持续跟进客户与沉睡客户二次触达。' },
  { id: 'C9',  type: 'lead',    title: '轻注册获取完整供方信息',     summary: '留资后顾问一对一跟进 · 信息受控',         big: '留', poster: 'v-platform', src: 'session', land: '注册 / 留资落地页', landPage: '留资页', target: '轻注册 · 留资解锁', region: '不限', match: '留资引导', cat1: '留资引导', cat2: '留资解锁', cert: 'plain', scene: 'break', status: '已审核', sentBy: [], reason: '引导尚未留资的客户轻注册，解锁更多受控供需信息。' },
  { id: 'C10', type: 'advisor', title: '演示顾问 · 一对一陪跑对接',   summary: '演示身份 · 承接供需对接咨询（真实归属由后端回传）', big: '问', poster: 'v-platform', src: 'session', land: '顾问会话',   landPage: '顾问会话', target: '演示顾问 · 一对一陪跑', region: '不限', match: '人工陪跑', cat1: '人工陪跑', cat2: '顾问对接', cert: 'plain', scene: 'break', status: '已审核', sentBy: [], reason: '客户需要一对一咨询时，推荐顾问承接名片；顾问身份为演示占位。' },
  { id: 'C11', type: 'supply',  title: '新版建材供方招募（待审核样例）', summary: '新版招募物料，合规复核中，暂不可对外发送',   big: '供', poster: 'v-supply',  src: 'poster', land: '供需详情',     landPage: '供需详情', target: '待审核供方招募', region: '成都', match: '建材招募', cat1: '建材混凝土', cat2: '建材', cert: 'plain', scene: 'broadcast', status: '待审核', sentBy: [], reason: '素材尚在合规复核，先审后发，未通过前不可选择发送。' }
]

// ========== 会话（conversations） ==========
const seedConversations = [
  { id: 'c1', name: '陈先生', avatar: '陈', color: '#5B8DEF', avatarImg: './wecom-cards/avatars/contact-1.jpg', tag: '外部',   time: '10:24',     preview: '有建材货源，想对接本地工程采购',   kind: 'single', leadId: 'QY-1001', unread: 0, pinned: true,  muted: false },
  { id: 'c2', name: '工程链建材供方大群', avatar: '群', color: '#267EF0', avatarImg: './wecom-cards/avatars/group-supply.jpg', tag: '外部群', time: '17分钟前', preview: '林顾问：已推送脱敏供方名片', kind: 'group',  members: '48', owner: '林顾问', unread: 3, pinned: true, muted: false },
  { id: 'c3', name: '王工',   avatar: '王', color: '#6E84A8', avatarImg: './wecom-cards/avatars/contact-2.jpg', tag: '外部', time: '昨天 16:02', preview: '市政项目询价，对比供方产能与交期', kind: 'single', leadId: 'QY-1002', unread: 0, pinned: false, muted: false },
  { id: 'c4', name: '周总',   avatar: '周', color: '#9A86C9', avatarImg: './wecom-cards/avatars/contact-3.jpg', tag: '外部', time: '昨天 09:10', preview: '线下留资，补充品类与地区',         kind: 'single', leadId: 'QY-1004', unread: 0, pinned: false, muted: false },
  { id: 'c5', name: '李经理', avatar: '李', color: '#57B97C', avatarImg: './wecom-cards/avatars/contact-4.jpg', tag: '外部', time: '今天 09:40', preview: '扫渠道码进入，待首次接待',         kind: 'single', leadId: 'QY-1003', unread: 0, pinned: false, muted: false },
  { id: 'c6', name: '黄工',   avatar: '黄', color: '#E89A6A', avatarImg: './wecom-cards/avatars/contact-5.jpg', tag: '外部', time: '昨天 18:44', preview: '房建市政批量采购，约看受控详情',   kind: 'single', leadId: 'QY-1007', unread: 0, pinned: false, muted: false },
  { id: 'c7', name: '刘女士', avatar: '刘', color: '#4FB6A6', avatarImg: './wecom-cards/avatars/contact-6.jpg', tag: '外部', time: '昨天 11:26', preview: '落地页浏览，防水材料采购待确认',     kind: 'single', leadId: 'QY-1008', unread: 0, pinned: false, muted: true },
  { id: 'c8', name: '罗经理', avatar: '罗', color: '#6E84A8', avatarImg: './wecom-cards/avatars/contact-7.jpg', tag: '外部', time: '前天 15:37', preview: '混凝土骨料长期供货，资质资料待补',   kind: 'single', leadId: 'QY-1009', unread: 0, pinned: false, muted: false },
  { id: 'c9', name: '赵工', avatar: '赵', color: '#4FB6A6', avatarImg: './wecom-cards/avatars/contact-8.jpg', tag: '外部', time: '昨天 14:20', preview: '持证个人求职，期望项目经理岗位',           kind: 'single', leadId: 'QY-1010', unread: 0, pinned: false, muted: false },
  { id: 'c10', name: '苏女士', avatar: '苏', color: '#9A86C9', avatarImg: './wecom-cards/avatars/contact-9.jpg', tag: '外部', time: '今天 11:05', preview: '散客咨询，需求待回访明确',               kind: 'single', leadId: 'QY-1011', unread: 2, pinned: false, muted: false },
  { id: 'c11', name: '工程链助手', avatar: '助', color: '#8A6A28', avatarImg: './wecom-cards/avatars/app-assistant.jpg', tag: '应用', time: '今天 10:30', preview: '周总 提交留资，待跟进', kind: 'app', unread: 2, pinned: false, muted: false }
]

// ========== 接待队列（reception） ==========
const seedQueue = [
  { id: 'V1', name: '陈先生', region: '成都', source: 'poster', intentCat: '商品混凝土 / 建材', mobile: '138****1234', stage: 'hot',       bind: 'bound',  intent: 'high', owner: '林顾问', time: '10:24', preview: '有建材货源，想对接本地工程采购', note: '高意向客户，已引导查看受控详情，匹配需方需求与发包项目后转交专人对接。', sent: [ { t: '招标', name: '市政道路提升改造项目 · 成都', time: '昨天 16:02' }, { t: '企业', name: '认证企业主页名片', time: '今天 10:10' } ] },
  { id: 'V2', name: '王工', region: '重庆', source: 'session', intentCat: '防撞护栏 / 管材', mobile: '139****2345', stage: 'following', bind: 'pending', intent: 'mid',  owner: '林顾问', time: '16:02', preview: '市政项目询价，对比供方产能与交期', note: '已推送供方名片，待回访报价意向。', sent: [ { t: '供方', name: '管材护栏供方名片', time: '昨天 15:40' } ] },
  { id: 'V3', name: '李经理', region: '成都', source: 'channel', intentCat: '门窗 / 型材', mobile: '137****3456', stage: 'pending',  bind: 'manual', intent: 'low',  owner: '—', time: '09:40', preview: '扫渠道码进入中转落地页，尚未打招呼', note: '首接待登记需求，发送欢迎语与品类介绍。', sent: [] },
  { id: 'V4', name: '周总', region: '绵阳', source: 'offline', intentCat: '钢材 / 水泥', mobile: '135****5678', stage: 'following', bind: 'bound',  intent: 'mid',  owner: '林顾问', time: '09:10', preview: '线下留资，补充品类与地区', note: '资质材料待完善，顾问协助代录中。', sent: [ { t: '服务', name: '资质材料提交清单', time: '昨天 11:20' } ] },
  { id: 'V5', name: '何女士', region: '宜宾', source: 'offline', intentCat: '瓷砖 / 石材', mobile: '135****1123', stage: 'asleep',   bind: 'pending', intent: 'low',  owner: '—', time: '昨天 13:52', preview: '展会留资，待首次跟进确认需求', note: '两周未互动，进入沉睡，待唤醒触达。', sent: [] },
  { id: 'V6', name: '唐工', region: '泸州', source: 'mp', intentCat: '管材 / 管件', mobile: '138****2234', stage: 'following', bind: 'bound', intent: 'mid', owner: '林顾问', time: '昨天 08:58', preview: '兜底卡片转发进入，比较供方报价', note: '持续跟进报价反馈，留意意向变化。', sent: [ { t: '供需', name: '管材管件供需播报卡', time: '昨天 09:05' } ] },
  { id: 'V7', name: '黄工', region: '德阳', source: 'poster', intentCat: '电气安装 / 设备', mobile: '139****7890', stage: 'hot', bind: 'bound', intent: 'high', owner: '林顾问', time: '昨天 18:44', preview: '房建市政批量采购，约看受控详情', note: '高意向，本月内匹配电气安装供方，约看受控详情后回访。', sent: [ { t: '供方', name: '电气安装 / 设备供方名片', time: '昨天 18:30' } ] },
  { id: 'V8', name: '刘女士', region: '乐山', source: 'mp', intentCat: '防水材料', mobile: '138****6789', stage: 'pending', bind: 'manual', intent: 'low', owner: '—', time: '昨天 11:26', preview: '落地页浏览建材条目，留资待确认', note: '首接待，确认采购明细后安排回访。', sent: [] },
  { id: 'V9', name: '罗经理', region: '南充', source: 'channel', intentCat: '混凝土 / 骨料', mobile: '137****9012', stage: 'following', bind: 'bound', intent: 'mid', owner: '林顾问', time: '前天 15:37', preview: '混凝土骨料长期供货，资质资料待补', note: '供方登记，协助补充资质材料，线上确认后发布。', sent: [ { t: '服务', name: '资质材料提交清单', time: '前天 15:20' } ] }
]

// ========== 客户群（groups） ==========
const seedGroups = [
  {
    id: 'G1', name: '工程链建材供方大群', owner: '林顾问', members: 215, type: '综合服务大群',
    notice: '本群为建材供需对接演示群。群内素材均为脱敏内容，不含报价与联系方式；需查看供方完整资质、报价，请在 App 受控详情页确认。',
    welcome: '欢迎加入工程链建材供方大群 👋\n请先阅读群公告；有采购 / 供货需求可@林顾问，意向品类与地区填写后由顾问匹配对应供方。\n入群即代表已知晓群内信息仅作对接参考，交易与签约请以 App 内受控流程为准。',
    materials: [
      { kind: '海报', name: '供方品牌介绍海报', cls: 'avatar-a', action: '发送到群' },
      { kind: '模板', name: '供需信息登记模板', cls: 'avatar-b', action: '发送到群' },
      { kind: '清单', name: '资质材料提交清单', cls: 'avatar-c', action: '发送到群' }
    ],
    broadcast: [
      { type: 'supply', t: '供方', title: '商品混凝土 / 建材供应 · 成都地区', summary: '本地供方 · 资质分级公示 · 产能与交期已脱敏', big: '供', poster: 'v-supply', src: '海报' },
      { type: 'company', t: '企业', title: '成都××建筑工程有限公司', summary: '认证企业 · 主营房建 / 市政 · 地区：成都', big: '企', poster: 'v-company', src: '渠道码' }
    ]
  },
  {
    id: 'G2', name: '成都供需对接群', owner: '林顾问', members: 128, type: '区域对接群',
    notice: '区域供需对接演示群；群内只发布脱敏供需播报，具体报价、联系方式请回 App 查看。',
    welcome: '欢迎加入成都供需对接群 👋\n可在群内发布脱敏供需信息；意向对接请@林顾问登记品类与地区。',
    materials: [
      { kind: '模板', name: '供需播报模板', cls: 'avatar-a', action: '发送到群' },
      { kind: '海报', name: '区域服务说明海报', cls: 'avatar-c', action: '发送到群' }
    ],
    broadcast: [
      { type: 'demand', t: '需方', title: '工程管材采购需求 · 重庆渝中', summary: '需方项目 · 采购规格与量级脱敏 · 待匹配供方', big: '需', poster: 'v-supply', src: '会话' }
    ]
  },
  {
    id: 'G3', name: '项目协作小群', owner: '林顾问', members: 46, type: '项目协作群',
    notice: '单个项目跟进协作演示群；进度与档案在客户台账内可见。',
    welcome: '欢迎进入项目协作群 👋\n本群用于阶段性进度同步，资料补录进度由顾问在档案内留痕。',
    materials: [
      { kind: '清单', name: '项目资料补录清单', cls: 'avatar-b', action: '发送到群' }
    ],
    broadcast: [
      { type: 'service', t: '服务', title: '资质代办 · 担保咨询服务', summary: '分级资质服务 · 不含报价承诺，方案回 App 确认', big: '服', poster: 'v-service', src: '渠道码' }
    ]
  }
]

// ========== 朋友圈（moments） ==========
export const MOMENT_CAT = {
  endorsement: { label: '背书', cls: 'cat-endorsement' },
  news:        { label: '资讯', cls: 'cat-news' },
  supply:      { label: '供需播报', cls: 'cat-supply' },
  feature:     { label: '功能引导', cls: 'cat-feature' }
}

const seedMoments = [
  {
    id: 'M1', author: '林顾问', cat: 'endorsement', time: '10:24', likes: 18, comments: 2,
    text: '工程链深耕建筑供需对接，已为成都本地多家供方与工程方提供资料核验与意向匹配服务。完整资质与案例请在 App 受控页面查看。',
    card: { t: '企业', type: 'company', title: '认证企业 · 房建 / 市政主营', summary: '资质分级公示 · 企业信息脱敏展示', big: '企', poster: 'v-company', src: '渠道码' },
    comment: '<b>陈先生：</b>资料看着比较规范，想了解下本地供方。'
  },
  {
    id: 'M2', author: '林顾问', cat: 'news', time: '昨天 16:40', likes: 9, comments: 0,
    text: '行业观察：近期建材流通环节对资质核验、交期透明度的要求持续提升。内容仅作行业参考，不构成报价建议。',
    imgs: ['资讯配图'],
    comment: ''
  },
  {
    id: 'M3', author: '林顾问', cat: 'supply', time: '昨天 11:15', likes: 14, comments: 3,
    text: '脱敏供需播报：成都地区有供方可供应商品混凝土与常用建材，具体产能、报价与联系方式请回 App 查看受控详情。',
    card: { t: '供方', type: 'supply', title: '商品混凝土 / 建材供应 · 成都', summary: '本地供方 · 资质分级公示 · 交期脱敏', big: '供', poster: 'v-supply', src: '海报' },
    comment: '<b>王工：</b>方便发一下对应供方名片吗？'
  },
  {
    id: 'M4', author: '林顾问', cat: 'feature', time: '周一 09:30', likes: 6, comments: 1,
    text: '功能引导：在 App 内完善企业资料与意向品类后，可更快获得供方 / 需方匹配。发布、认证等重流程请在 App 内完成。',
    imgs: ['功能引导图'],
    comment: ''
  },
  {
    id: 'M5', author: '林顾问', cat: 'endorsement', time: '周日 15:02', likes: 12, comments: 1,
    text: '信任状：平台对入驻资料做分级公示，未认证信息仅展示脱敏摘要。交易与签约始终以 App 内受控流程为准。',
    card: { t: '服务', type: 'service', title: '资质代办 · 担保咨询服务', summary: '分级资质服务 · 不含报价承诺', big: '服', poster: 'v-service', src: '渠道码' },
    comment: ''
  }
]

// ========== 内存缓存 ==========
let _leads = null
let _materials = null
let _scripts = null
let _channels = null
let _cards = null
let _convs = null
let _queue = null
let _groups = null
let _moments = null

const clone = (d) => JSON.parse(JSON.stringify(d))

// ========== API 导出 ==========
export function listLeads() {
  if (!_leads) _leads = clone(seedLeads)
  return _leads
}
export function leadExtra(leadId) {
  return clone(seedLeadExtra[leadId] || { todos: [], follow: [], arch: [] })
}
export function listMaterials() {
  if (!_materials) _materials = clone(seedMaterials)
  return _materials
}
export function listScripts() {
  if (!_scripts) _scripts = clone(seedScripts)
  return _scripts
}
export function listChannels() {
  if (!_channels) _channels = clone(seedChannels)
  return _channels
}
export function listCards() {
  if (!_cards) _cards = clone(seedCards)
  return _cards
}
export function listConversations() {
  if (!_convs) _convs = clone(seedConversations)
  return _convs
}
export function listReceptionQueue() {
  if (!_queue) _queue = clone(seedQueue)
  return _queue
}
export function listGroups() {
  if (!_groups) _groups = clone(seedGroups)
  return _groups
}
export function listMoments() {
  if (!_moments) _moments = clone(seedMoments)
  return _moments
}

// ========== 工作台应用清单 ==========
// pane 为 null 表示纯宫格占位入口（无后端联动，仅占位反馈）
export const APP_LIST = [
  { key: 'leads',    name: '客资台账', desc: '接待跟进与客户台账',   group: '客户联系',   icon: '台', color: '#267EF0', pane: 'leads' },
  { key: 'send',     name: '群发助手', desc: '批量选客发送卡片素材', group: '客户联系',   icon: '群', color: '#5B8DEF', pane: 'send' },
  { key: 'material', name: '素材库',   desc: '资质案例与话术素材',   group: '渠道与素材', icon: '素', color: '#57B97C', pane: 'material' },
  { key: 'channel',  name: '渠道入口', desc: '渠道码、海报与落地页', group: '渠道与素材', icon: '码', color: '#E8811F', pane: 'channel' },
  { key: 'board',    name: '私域看板', desc: '互动数据与转化概览',   group: '内部管理',   icon: '板', color: '#6E84A8', pane: 'board' },
  { key: 'acq',      name: '获客助手', desc: '获客渠道与引流组件',   group: '内部管理',   icon: '获', color: '#9A86C9', pane: null, placeholder: true },
  { key: 'card',     name: '企业名片', desc: '对外企业形象名片',     group: '内部管理',   icon: '片', color: '#4FB6A6', pane: null, placeholder: true },
  { key: 'pay',      name: '对外收款', desc: '对公收款与账单记录',   group: '内部管理',   icon: '款', color: '#FA8F25', pane: null, placeholder: true }
]

export default {
  listLeads, leadExtra, listMaterials, listScripts, listChannels, listCards,
  listConversations, listReceptionQueue, listGroups, listMoments
}
