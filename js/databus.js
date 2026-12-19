/* ============================================================================
   工程链 ENGCHAIN — 统一业务数据层 DataBus + 完整用户表（v1.1）
   ----------------------------------------------------------------------------
   多用户真实场景基建：
   - 用户表 engchain-users：预置 8 类画像（覆盖六级身份 × 三类入驻 × 差异权益）
   - 登录历史 engchain-login-history：最近登录账号，App 登录页"历史登录"一键切换
   - 登录切换 = 目标用户快照整体写入各业务 Store（engchain-state/auth/entry/balance/credits）
   - 全端（App / 后台 / preview）共用本层读写与派生，保证"完整联动，不止 localStorage 键共享"
   依赖：data.js → common.js → stores.js → databus.js
   ============================================================================ */
window.DataBus = (function () {
  'use strict';
  var LS = window.localStorage;
  var USERS_KEY = 'engchain-users';
  var HIST_KEY = 'engchain-login-history';
  var AUDIT_KEY = 'engchain-audit';
  var now = Date.now();
  var DAY = 864e5, YEAR = 365 * DAY;

  /* ============================================================
     [分片D P0-02] 16 类型注册表（typeKey ↔ cat/role/detailLevel/bizKey）
     权威来源 js/publish-types.js:18-121；此处为消费端只读镜像，供分发兜底。
     分发优先级：typeKey → 注册表 → 旧 bizKey → null（未识别不回退材料，禁止张冠李戴）。
     ============================================================ */
  var TYPE_MAP = {
    'material-supply':   { cat: '材料',   role: 'supply',  detailLevel: 'detail', bizKey: 'material' },
    'labor-supply':      { cat: '劳务',   role: 'supply',  detailLevel: 'detail', bizKey: 'labor' },
    'equipment-supply':  { cat: '设备',   role: 'supply',  detailLevel: 'detail', bizKey: 'equipment' },
    'transport-supply':  { cat: '运输',   role: 'supply',  detailLevel: 'detail', bizKey: 'transport' },
    'franchise-supply':  { cat: '资质招商', role: 'supply', detailLevel: 'detail', bizKey: 'franchise' },
    'trade-supply':      { cat: '建企买卖', role: 'supply', detailLevel: 'detail', bizKey: 'trade' },
    'personnel-demand':  { cat: '招聘',   role: 'demand',  detailLevel: 'detail', bizKey: 'personnel' },
    'agency-supply':     { cat: '服务商', role: 'supply', detailLevel: 'detail', bizKey: 'agency' },
    'material-demand':   { cat: '材料',   role: 'demand',  detailLevel: 'brief',  bizKey: 'material' },
    'labor-demand':      { cat: '劳务',   role: 'demand',  detailLevel: 'brief',  bizKey: 'labor' },
    'equipment-demand':  { cat: '设备',   role: 'demand',  detailLevel: 'brief',  bizKey: 'equipment' },
    'transport-demand':  { cat: '运输',   role: 'demand',  detailLevel: 'brief',  bizKey: 'transport' },
    'franchise-demand':  { cat: '资质招商', role: 'demand', detailLevel: 'brief',  bizKey: 'franchise' },
    'trade-demand':      { cat: '建企买卖', role: 'demand', detailLevel: 'brief', bizKey: 'trade' },
    'talent-supply':     { cat: '求职',   role: 'demand',  detailLevel: 'brief',  bizKey: 'talent' },
    'agency-demand':     { cat: '服务商', role: 'demand', detailLevel: 'brief', bizKey: 'agency' },
    'investment-supply': { cat: '资金投资', role: 'supply', detailLevel: 'detail', bizKey: 'investment' },
    'investment-demand': { cat: '资金投资', role: 'demand', detailLevel: 'brief', bizKey: 'investment' }
  };
  /* 旧 bizKey + 方向/深度 → typeKey 反查表（用于存量记录兜底，不臆造新定位） */
  var BIZ_TO_TYPE = {
    'material|supply|detail': 'material-supply', 'material|demand|brief': 'material-demand',
    'labor|supply|detail': 'labor-supply', 'labor|demand|brief': 'labor-demand',
    'equipment|supply|detail': 'equipment-supply', 'equipment|demand|brief': 'equipment-demand',
    'transport|supply|detail': 'transport-supply', 'transport|demand|brief': 'transport-demand',
    'franchise|supply|detail': 'franchise-supply', 'franchise|demand|brief': 'franchise-demand',
    'trade|supply|detail': 'trade-supply', 'trade|demand|brief': 'trade-demand',
    'personnel|demand|detail': 'personnel-demand',
    'agency|supply|detail': 'agency-supply', 'agency|demand|brief': 'agency-demand',
    'talent|demand|brief': 'talent-supply',
    'investment|supply|detail': 'investment-supply', 'investment|demand|brief': 'investment-demand'
  };
  /* resolveType(rec)：返回 {typeKey,cat,role,detailLevel,bizKey}；无法识别返回 null。
     只读，不修改入参。 */
  function resolveType(rec) {
    if (!rec || typeof rec !== 'object') return null;
    var tk = rec.typeKey || rec.pubType || '';
    if (tk && TYPE_MAP[tk]) {
      var m = TYPE_MAP[tk];
      return { typeKey: tk, cat: m.cat, role: m.role, detailLevel: m.detailLevel, bizKey: m.bizKey };
    }
    /* 回退：旧 bizKey + role/dir + detailLevel 反查 */
    var biz = rec.bizKey || '';
    var role = rec.role || rec.dir || rec.type || '';
    var dl = rec.detailLevel || '';
    var key = biz + '|' + role + '|' + dl;
    if (BIZ_TO_TYPE[key]) {
      var m2 = TYPE_MAP[BIZ_TO_TYPE[key]];
      return { typeKey: BIZ_TO_TYPE[key], cat: m2.cat, role: m2.role, detailLevel: m2.detailLevel, bizKey: m2.bizKey };
    }
    return null;
  }
  /* normalizeRecord(rec)：只读层补定位键（不覆盖自带值），供 getListing/getRecord 输出。 */
  function normalizeRecord(rec) {
    if (!rec || typeof rec !== 'object') return rec;
    var out = Object.assign({}, rec);
    var r = resolveType(out);
    if (r) {
      if (!out.typeKey) out.typeKey = r.typeKey;
      if (!out.bizKey) out.bizKey = r.bizKey;
      if (!out.role) out.role = r.role;
      if (!out.detailLevel) out.detailLevel = r.detailLevel;
      if (!out.cat) out.cat = r.cat;
    }
    /* 标题兜底：旧记录 / 异常缺 title 时，按简介 / 描述 / 正文顺序回落，避免详情 Hero 与列表卡出现空标题 */
    if (!String(out.title || '').trim()) {
      out.title = out.intro || out.description || out.desc || out.detail || '';
    }
    /* 简要类详情无顶层 fields 键值参数表：归一化时剥离，避免简要模板 / 列表卡渲染遗留参数表。
       详细类记录（detailLevel !== 'brief'）的顶层 fields 由对应专业渲染器保留，不在此剥离。 */
    if (out.detailLevel === 'brief' && out.fields) delete out.fields;
    return out;
  }

  /* ---- 内存缓存（v2.0：减少 JSON.parse） ---- */
  var _dbCache = {};
  function _cacheGet(key) { return _dbCache.hasOwnProperty(key) ? _dbCache[key] : undefined; }
  function _cacheSet(key, val) { _dbCache[key] = val; }
  function _cacheClear(key) { if (key) delete _dbCache[key]; else _dbCache = {}; }

  /* ---- 预置 8 类用户画像（v2.0 双线并行身份模型） ----
     identity = { personal: 'none'|'verified'|'professional', enterprise: 'none'|'verified'|'resident', entryTypes: [] }
     auth.qual 已拆分为 auth.personalQual（个人资质）+ auth.enterpriseQual（企业资质），旧 auth.qual 保留兼容
     旧 u.status / u.entry.type 保留为兼容别名，新代码应使用 u.identity */
  function seedUsers() {
    return [
      { id:'u1', name:'陈建国', company:'四川省蜀建第九建筑工程有限公司', account:'chenjianguo@engchain.cn', pwd:'demo8888',
        mobile:'13800001234', avatar:'陈', tag:'入驻企业 · 建筑', status:'resident',
        identity:{ personal:'verified', enterprise:'resident', entryTypes:['construction'] },
        auth:{ realname:{ok:true,ts:now-DAY*30,name:'陈建国',idNo:'510107199003151232',mobile:'138****1234',idMask:'5101**********1232'}, enterprise:{ok:true,expireAt:now+YEAR,co:'四川省蜀建第九建筑工程有限公司',code:'91510107MA6C9LKD1X',legal:'陈建国',shortName:'蜀建九建',nameBasis:'tradeName',nameProof:[],region:'四川省·成都市',registeredAddress:'成都市武侯区天府大道北段1700号蜀建大厦15楼',address:'成都市武侯区天府大道北段1700号蜀建大厦15楼',contactName:'陈建国',contactPhone:'13800001234',contactWechat:'cj_franchise',founded:'2008-03-18',capital:'5000万元',staffSize:'101-500人',industry:'房屋建筑业',scope:'房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 机电设备安装工程 · 建筑幕墙工程 · 钢结构工程 · 地基基础工程 · 环保工程 · 城市及道路照明工程 · 特种工程（结构补强）施工；建筑材料销售',website:'https://www.shujian9.example.com',dimensions:{business:{status:'approved',submittedAt:now-DAY*60,files:[{name:'营业执照'}]},legal:{status:'approved',submittedAt:now-DAY*58,files:[{name:'法定代表人身份证'}]},qualification:{status:'approved',submittedAt:now-DAY*55,files:[{name:'建筑工程施工总承包贰级证书'},{name:'市政公用工程施工总承包叁级证书'}]},bank:{status:'approved',submittedAt:now-DAY*50,files:[{name:'开户许可证'}]},office:{status:'approved',submittedAt:now-DAY*48,files:[{name:'办公场所证明'}]}}}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:true,list:['建筑业企业资质 · 建筑工程施工总承包贰级']}, qual:{ok:true,list:['建筑业企业资质 · 建筑工程施工总承包贰级']}, payment:{ok:true,ts:now-DAY*60} },
        entry:{ type:'construction', types:['construction'], orderId:'EN20260601001', status:'active', active:true, paidAt:now-DAY*60, expireAt:now+YEAR, fee:2998, contact:'陈建国', tel:'13800001234', scope:'房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 机电设备安装工程 · 建筑幕墙工程 · 钢结构工程 · 地基基础工程 · 环保工程 · 城市及道路照明工程 · 特种工程（结构补强）', qualifications:[{name:'建筑工程施工总承包',level:'贰级',no:'D251107193',expireAt:'2027-12-31',image:''},{name:'市政公用工程施工总承包',level:'叁级',no:'D351107194',expireAt:'2028-06-30',image:''}], intro:{founded:'2008',capital:'5000',staffSize:'101-500人',desc:'四川省蜀建第九建筑工程有限公司成立于2008年，是一家集房屋建筑、市政公用、装饰装修、机电安装于一体的综合性建筑施工企业。公司注册资本5000万元，拥有建筑工程施工总承包贰级、市政公用工程施工总承包叁级等多项资质。现有员工300余人，其中高级工程师20人，一级注册建造师15人，二级注册建造师30人。公司先后承建了成都天府新区多个重点项目，累计施工面积超过200万平方米，工程合格率100%，多次获得"四川省优质工程奖"、"成都市安全文明工地"等荣誉。公司秉承"质量第一、信誉至上"的经营理念，致力于为客户提供优质、高效、安全的建筑服务。'}, cases:[{name:'成都天府新区锦澜商业中心项目',type:'房屋建筑',amount:'32000',startDate:'2023-03-01',endDate:'2025-06-30',desc:'项目位于成都天府新区核心商务区，总建筑面积约18万平方米，包含两栋甲级写字楼、一栋商业裙楼及地下三层车库。我司承担总承包施工，涵盖基坑支护、主体结构、机电安装、装饰装修全流程。项目采用BIM技术进行全过程管理，荣获2024年度四川省建设工程"天府杯"银奖。施工期间实现零安全事故，主体结构提前45天封顶。',images:[]},{name:'成都市武侯区科华路道路改造工程',type:'市政公用',amount:'8600',startDate:'2022-05-01',endDate:'2023-11-30',desc:'项目对成都市武侯区三条主干道进行综合改造，道路总长4.2公里，包含路面翻新、雨污管网分流、绿化景观提升、照明系统更新及交通设施完善。施工期间采用半幅通行方案，最大限度减少对市民出行的影响。项目竣工验收评定为优良工程。',images:[]}], address:{province:'四川省',city:'成都市',district:'武侯区',detail:'天府大道北段1700号蜀建大厦15楼'}, website:'https://www.shujian9.example.com', attachments:[] },
        balance:{ balance:1286.50, frozen:200, totalIn:13486.50 },
        credits:{ balance:2350 }, member:{ tier:'svip', billing:'year' } },
      { id:'u2', name:'李雅', company:'四川蓉信工程服务有限公司', account:'liya@engchain.cn', pwd:'demo8888',
        mobile:'13700002345', avatar:'李', tag:'入驻企业 · 服务商', status:'resident',
        identity:{ personal:'verified', enterprise:'resident', entryTypes:['agency'] },
        auth:{ realname:{ok:true,ts:now-DAY*45,name:'李雅',idNo:'510108198807102243',mobile:'137****2345',idMask:'5101**********2243'}, enterprise:{ok:true,expireAt:now+DAY*18,co:'四川蓉信工程服务有限公司',code:'91510100MA6C7R882Q',legal:'李雅',shortName:'蓉信工程',nameBasis:'tradeName',nameProof:[],region:'四川省·成都市',registeredAddress:'成都高新区天府三街69号新希望国际B座1806',address:'成都高新区天府三街69号新希望国际B座1806',contactName:'李雅',contactPhone:'13700002345',contactWechat:'liya_rongxin',founded:'2015-06-09',capital:'200万元',staffSize:'11-50人',industry:'专业技术服务业',scope:'工程造价咨询 · 招标代理 · 工程管理服务 · 房地产经纪 · 政府采购代理',website:'https://www.rongxin-gc.example.com',dimensions:{business:{status:'approved',submittedAt:now-DAY*70,files:[{name:'营业执照'}]},legal:{status:'approved',submittedAt:now-DAY*68,files:[{name:'法定代表人身份证'}]},qualification:{status:'approved',submittedAt:now-DAY*66,files:[{name:'工程造价咨询乙级资质证书'},{name:'房地产经纪机构备案证明'}]},bank:{status:'approved',submittedAt:now-DAY*64,files:[{name:'开户许可证'}]},office:{status:'approved',submittedAt:now-DAY*62,files:[{name:'办公场所租赁合同'}]}}}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:true,list:['房地产经纪机构备案','工程造价咨询乙级']}, qual:{ok:true,list:['房地产经纪机构备案','工程造价咨询乙级']}, payment:{ok:true,ts:now-DAY*40} },
        entry:{ type:'agency', types:['agency'], orderId:'EN20260615001', status:'active', active:true, paidAt:now-DAY*40, expireAt:now+YEAR, fee:2998, contact:'李雅', tel:'13700002345', scope:'工程造价咨询 · 招标代理 · 工程管理服务 · 房地产经纪', qualifications:[{name:'工程造价咨询',level:'乙级',no:'乙2023051',expireAt:'2027-09-30',image:''},{name:'房地产经纪机构备案',level:'备案',no:'川房经备〔2023〕0517号',expireAt:'2028-05-31',image:''}], intro:{founded:'2015',capital:'200',staffSize:'11-50人',desc:'四川蓉信工程服务有限公司成立于2015年，专注工程造价咨询、招标代理与工程管理服务，累计服务建筑企业60余家，承接咨询项目300余个，2025年营业收入1800万元。公司拥有工程造价咨询乙级资质与房地产经纪机构备案，团队中一级造价工程师6人、高级工程师4人。'}, cases:[{name:'成都高新区新川科技园二期造价咨询项目',type:'造价咨询',amount:'68',startDate:'2024-03-01',endDate:'2025-09-30',desc:'为总建筑面积26万平方米的科技园二期提供全过程造价咨询，涵盖投资估算、招标控制价编制、施工阶段造价控制与结算审核，累计核减工程造价1.2亿元。',images:[]},{name:'成都天府新区锦澜商业中心招标代理服务',type:'招标代理',amount:'120',startDate:'2023-01-10',endDate:'2023-12-20',desc:'承担项目施工总承包、监理、机电安装等8个标段的招标代理，编制招标文件与评标办法，完成8个标段定标，平均节资率6.8%。',images:[]}], address:{province:'四川省',city:'成都市',district:'高新区',detail:'天府三街69号新希望国际B座1806'}, website:'https://www.rongxin-gc.example.com', attachments:[] },
        balance:{ balance:8600, frozen:1200, totalIn:51200 },
        credits:{ balance:1200 }, member:{ tier:'svip', billing:'year' } },
      { id:'u3', name:'王强', company:'成都鼎信建设工程有限公司', account:'wangqiang@engchain.cn', pwd:'demo8888',
        mobile:'13600003456', avatar:'王', tag:'企业认证', status:'enterprise',
        identity:{ personal:'verified', enterprise:'verified', entryTypes:[] },
        auth:{ realname:{ok:true,ts:now-DAY*20,name:'王强',idNo:'510105198511203310',mobile:'136****3456',idMask:'5101**********3310'}, enterprise:{ok:true,expireAt:now+YEAR,co:'成都鼎信建设工程有限公司',code:'91510100MA5A1B2C3D',legal:'王强',shortName:'鼎信建设',nameBasis:'tradeName',nameProof:[],region:'四川省·成都市',registeredAddress:'成都市青羊区西御街3号百扬大厦A座12楼',address:'成都市青羊区西御街3号百扬大厦A座12楼',contactName:'王强',contactPhone:'13600003456',contactWechat:'dx_wangqiang',founded:'2012-09-20',capital:'300万元',staffSize:'11-50人',industry:'房屋建筑业',scope:'房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 地基基础工程',website:'https://www.dingxin-js.example.com',dimensions:{business:{status:'approved',submittedAt:now-DAY*30,files:[{name:'营业执照'}]},legal:{status:'approved',submittedAt:now-DAY*28,files:[{name:'法定代表人身份证'}]}}}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:false,list:[]}, qual:{ok:false,list:[]}, payment:{ok:false,ts:0} },
        entry:{ type:'construction', types:['construction'], orderId:'EN20261115001', status:'pending', active:false, paidAt:now-DAY*2, expireAt:0, fee:2998, submittedAt:now-DAY*2, contact:'王强', tel:'13600003456', scope:'房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 地基基础工程', qualifications:[{name:'建筑工程施工总承包',level:'叁级',no:'D351107196',expireAt:'2029-05-31',image:''}], intro:{founded:'2012',capital:'300',staffSize:'11-50人',desc:'成都鼎信建设工程有限公司成立于2012年，注册资本300万元，主营房屋建筑、市政公用与建筑装修装饰工程，现有员工40余人，具备建筑工程施工总承包叁级资质。'}, cases:[], address:{province:'四川省',city:'成都市',district:'青羊区',detail:'西御街3号百扬大厦A座12楼'}, website:'https://www.dingxin-js.example.com', attachments:[] },
        balance:{ balance:320, frozen:0, totalIn:1320 },
        credits:{ balance:300 } },
      { id:'u4', name:'张敏', company:'', account:'zhangmin@engchain.cn', pwd:'demo8888',
        mobile:'13900005678', avatar:'张', tag:'个人专业入驻', status:'pro',
        identity:{ personal:'professional', enterprise:'none', entryTypes:[] },
        auth:{ realname:{ok:true,ts:now-DAY*60,name:'张敏',idNo:'510107199006122023',mobile:'139****5678',idMask:'5101**********2023'}, enterprise:{ok:false,expireAt:0}, personalQual:{ok:true,list:['一级注册建造师 · 建筑工程','注册安全工程师']}, personalEntry:{ok:true,status:'approved',note:'',submittedAt:now-DAY*50,list:[{name:'一级注册建造师（建筑工程）',no:'川151201801237',level:'一级',expireAt:'2027-08-31',image:''},{name:'注册安全工程师',no:'202002100145',level:'中级',expireAt:'2026-11-10',image:''}],certs:[{name:'一级注册建造师注册证书',no:'川151201801237',level:'一级',expireAt:'2027-08-31',image:''},{name:'注册安全工程师执业证',no:'202002100145',level:'中级',expireAt:'2026-11-10',image:''}],profile:{basic:{gender:'女',birth:'1990-06',location:'四川省成都市高新区',jobStatus:'在职-考虑机会',mobile:'13900005678'},education:[{school:'四川大学',major:'土木工程',degree:'本科',start:'2008-09',end:'2012-06',certFile:''},{school:'西南交通大学',major:'建筑与土木工程',degree:'硕士',start:'2012-09',end:'2015-06',certFile:''}],work:[{company:'四川省蜀建第九建筑工程有限公司',position:'项目技术负责人',start:'2015-07',end:'2022-08',desc:'负责房建项目现场技术管理，参与3个总承包项目的施工组织设计编制与现场协调，管理施工班组约80人，累计完成产值约4.2亿元。'},{company:'成都锦澜置业有限公司',position:'工程主管',start:'2022-09',end:'至今',desc:'负责地产项目工程管理，统筹总包、监理、分包单位，管控进度、质量、安全，累计管理项目面积约25万平方米。'}],project:[{name:'成都天府新区锦澜国际社区项目',role:'现场技术负责人',time:'2017-2020',desc:'26万㎡住宅社区项目，负责主体结构施工技术管理，解决深基坑、高支模等技术难题。'},{name:'成都锦澜·云庭住宅项目',role:'工程主管',time:'2022-2025',desc:'30万㎡住宅开发项目，统筹工程全流程管理，实现按期交付，业主满意度95%。'}],skills:['一级注册建造师','注册安全工程师','BIM建模','项目管理','施工组织设计','质量管控','安全管理'],jobIntent:{position:'工程项目经理',salary:'25-35K',location:'成都',workType:'全职'},intro:'10年建筑行业从业经验，拥有一级注册建造师（建筑工程）和注册安全工程师双证。熟悉房建项目全流程管理，具备丰富的现场技术管理和团队协调经验。曾参与多个大型商业综合体和住宅项目建设，累计管理面积超50万平方米。工作认真负责，具备良好的沟通协调能力和抗压能力。',resumeFile:'张敏-个人简历.pdf'}}, enterpriseQual:{ok:false,list:[]}, qual:{ok:true,list:['一级注册建造师 · 建筑工程','注册安全工程师']}, payment:{ok:false,ts:0} },
        entry:{ type:null, types:[], orderId:null, status:null, active:false, paidAt:0, expireAt:0, note:'' },
        balance:{ balance:150, frozen:0, totalIn:650 },
        credits:{ balance:800 }, member:{ tier:'vip', billing:'year' } },
      { id:'u5', name:'赵磊', company:'', account:'zhaolei@engchain.cn', pwd:'demo8888',
        mobile:'13500004567', avatar:'赵', tag:'个人认证', status:'realname',
        identity:{ personal:'verified', enterprise:'none', entryTypes:[] },
        auth:{ realname:{ok:true,ts:now-DAY*10,name:'赵磊',idNo:'510104199408072314',mobile:'135****4567',idMask:'5101**********2314'}, enterprise:{ok:false,expireAt:0,status:'pending',submittedAt:now-DAY*3,co:'成都锦程建设工程有限公司',shortName:'锦程建设',code:'91510100MA6C8T5R2Q',legal:'赵磊',region:'四川省·成都市',registeredAddress:'成都市青羊区人民中路二段29号泰丰国际广场18楼',address:'成都市青羊区人民中路二段29号泰丰国际广场18楼',contactName:'赵磊',contactPhone:'13500004567',founded:'2019-07-16',capital:'800万元',staffSize:'11-50人',industry:'房屋建筑业',scope:'房屋建筑工程 · 建筑装修装饰工程 · 市政公用工程',website:'https://www.jincheng-js.example.com'}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:false,list:[]}, qual:{ok:false,list:[]}, payment:{ok:false,ts:0} },
        entry:{ type:null, types:[], orderId:null, status:null, active:false, paidAt:0, expireAt:0, note:'' },
        balance:{ balance:0, frozen:0, totalIn:500 },
        credits:{ balance:500 } },
      { id:'u6', name:'刘洋', company:'', account:'liuyang@engchain.cn', pwd:'demo8888',
        mobile:'13400005678', avatar:'刘', tag:'注册会员', status:'registered',
        identity:{ personal:'none', enterprise:'none', entryTypes:[] },
        auth:{ realname:{ok:false,ts:0}, enterprise:{ok:false,expireAt:0}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:false,list:[]}, qual:{ok:false,list:[]}, payment:{ok:false,ts:0} },
        entry:{ type:null, types:[], orderId:null, status:null, active:false, paidAt:0, expireAt:0, note:'' },
        balance:{ balance:0, frozen:0, totalIn:0 },
        credits:{ balance:100 } },
      { id:'u7', name:'游客', company:'', account:'', pwd:'', avatar:'游', tag:'游客 · 未登录', status:'guest',
        identity:{ personal:'none', enterprise:'none', entryTypes:[] },
        auth:{ realname:{ok:false,ts:0}, enterprise:{ok:false,expireAt:0}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:false,list:[]}, qual:{ok:false,list:[]}, payment:{ok:false,ts:0} },
        entry:{ type:null, types:[], orderId:null, status:null, active:false, paidAt:0, expireAt:0, note:'' },
        balance:{ balance:0, frozen:0, totalIn:0 },
        credits:{ balance:0 } },
      /* [M4-4] u8 旧企业合伙人（resident_partner）定点清零：旧合伙人企业下线，回退为实名普通注册用户，
         不再注入 resident 身份/partner 入驻与企业资质；账号保留可登录，无旧返佣资格。
         独立合伙人 u9、平台运营 u10、base/limited/franchise 均不动。 */
      { id:'u8', name:'周航', company:'', account:'zhouhang@engchain.cn', pwd:'demo8888',
        mobile:'13300008901', avatar:'周', tag:'实名用户', status:'verified',
        identity:{ personal:'verified', enterprise:'none', entryTypes:[] },
        auth:{ realname:{ok:true,ts:now-DAY*90,name:'周航',idNo:'510116199205093313',mobile:'133****8901',idMask:'5101**********3313'}, enterprise:{ok:false,expireAt:0}, personalQual:{ok:false,list:[]}, enterpriseQual:{ok:false,list:[]}, qual:{ok:false,list:[]}, payment:{ok:false,ts:0} },
        entry:{ type:null, types:[], orderId:null, status:null, active:false, paidAt:0, expireAt:0, note:'' },
        balance:{ balance:0, frozen:0, totalIn:0 },
        credits:{ balance:0 } },
      { id:'u9', name:'孙小美', company:'', account:'sunxiaomei@engchain.cn', pwd:'demo8888',
        mobile:'13200009012', avatar:'孙', tag:'独立合伙人', status:'partner',
        identity:{ personal:'partner', partner:true, enterprise:'none', identities:['realname','partner'], entryTypes:[] },
        auth:{ realname:{ok:true,ts:now-DAY*15,name:'孙小美',idNo:'510107199509162027',mobile:'132****9012',idMask:'5101**********2027'},
          enterprise:{ok:false,expireAt:0}, personalQual:{ok:false,list:[]},
          personalEntry:{ok:false,status:'',list:[],certs:[],profile:{basic:{},education:[],work:[],project:[],skills:[],jobIntent:{},intro:'',resumeFile:'',regStatus:null,socialSecurity:null}},
          enterpriseQual:{ok:false,list:[]},
          partner:{ok:true,status:'approved',note:'',submittedAt:now-DAY*10,approvedAt:now-DAY*8,
            channel:['朋友圈','社群','短视频'], intent:'两者兼有',
            intro:'建筑行业5年从业经验，拥有丰富的行业人脉资源，擅长通过社群和短视频进行推广。',
            experience:'曾担任某建材公司区域经理，负责渠道拓展和客户维护，年销售额超500万。', profitConfig:{} },
          qual:{ok:false,list:[]}, payment:{ok:false,ts:0} },
        entry:{ type:null, types:[], orderId:null, status:null, active:false, paidAt:0, expireAt:0, note:'' },
        balance:{ balance:2680, frozen:0, totalIn:5680 },
        credits:{ balance:1200 } },
      /* u10：平台内部运营账号（与 C/B 端用户正交，五轨道全点亮，拥有全部功能权限） */
      { id:'u10', name:'周平台', company:'成都工程链数字科技有限公司', account:'platform@engchain.cn', pwd:'demo8888',
        mobile:'13000000000', avatar:'周', tag:'平台内部 · 运营', status:'resident',
        isPlatformStaff:true,
        identity:{ personal:'verified', enterprise:'resident', entryTypes:['construction','agency'], identities:['realname','personal-entry','enterprise','entry'] },
        auth:{ realname:{ok:true,ts:now-DAY*365,name:'周平台',idNo:'510107198002032317',mobile:'130****0000',idMask:'5101**********2317'},
          enterprise:{ok:true,expireAt:now+YEAR,co:'成都工程链数字科技有限公司',code:'91510100MA6P4T2K8L',legal:'周平台',shortName:'工程链科技',nameBasis:'tradeName',nameProof:[],region:'四川省·成都市',registeredAddress:'成都市高新区天府五街200号菁蓉汇7号楼6层',address:'成都市高新区天府五街200号菁蓉汇7号楼6层',contactName:'周平台',contactPhone:'13000000000',contactWechat:'engchain_ops',founded:'2023-11-08',capital:'1000万元',staffSize:'51-100人',industry:'软件和信息技术服务业',scope:'软件开发 · 信息技术服务 · 平台运营管理 · 企业服务',website:'https://www.engchain.example.com',dimensions:{business:{status:'approved',submittedAt:now-DAY*370,files:[{name:'营业执照'}]},legal:{status:'approved',submittedAt:now-DAY*368,files:[{name:'法定代表人身份证'}]},qualification:{status:'approved',submittedAt:now-DAY*366,files:[{name:'软件企业认定证书'}]},bank:{status:'approved',submittedAt:now-DAY*364,files:[{name:'开户许可证'}]},office:{status:'approved',submittedAt:now-DAY*362,files:[{name:'办公场所证明'}]}}},
          personalQual:{ok:true,list:['平台运营管理员资质']},
          personalEntry:{ok:true,status:'approved',list:[{name:'平台运营管理员',no:'PT2026001',image:''}],certs:[],profile:{basic:{},education:[],work:[],project:[],skills:[],jobIntent:{},intro:'',resumeFile:''}},
          /* [M4 收口] u10 平台运营不携带旧企业合伙人 partner 标记（回归纯内部全功能账号，isPlatformStaff 保留） */
          enterpriseQual:{ok:true,list:['平台运营资质']},
          qual:{ok:true,list:['平台运营管理员资质']},
          payment:{ok:true,ts:now-DAY*365} },
        entry:{ type:'construction', types:['construction'], orderId:'EN20260118001', status:'active', active:true, paidAt:now-DAY*365, expireAt:now+YEAR, fee:0, contact:'周平台', tel:'13000000000', scope:'平台运营治理 · 供需撮合管理 · 认证与入驻审核', qualifications:[], intro:{founded:'2023',capital:'1000',staffSize:'51-100人',desc:'成都工程链数字科技有限公司成立于2023年，是工程链平台的运营主体，负责平台产品研发、供需撮合治理、企业认证与入驻审核、结算与风控等业务，现有员工68人。'}, cases:[], address:{province:'四川省',city:'成都市',district:'高新区',detail:'天府五街200号菁蓉汇7号楼6层'}, website:'https://www.engchain.example.com', attachments:[] },
        balance:{ balance:0, frozen:0, totalIn:0 },
        credits:{ balance:0 } }
    ];
  }

  /* ---- 用户表读写 ---- */
  /* 用户表结构迁移（Phase 3）：兼容 Phase 1/2 旧 profile。
     仅补缺失字段；已有 entry.type / banned / payment 一律不动，不破坏用户已进行的状态。 */
  function migrateSeedIfNeeded() {
    var a = [];
    try { a = JSON.parse(LS.getItem(USERS_KEY) || '[]'); } catch (e) { return; }
    if (!Array.isArray(a) || !a.length) return;
    var dirty = false;
    /* [Bug C 修复] 移除历史 entryMap 假注入（原逻辑每次加载都给 u3/u4/u5/u6 凭空写入入驻 pending，
       导致后台入驻待办长期挂 4 条、且 u5/u6 连入驻门槛都不满足）。seedUsers 已给每个用户完整 entry，
       入驻待审只能来自真实 entryApply 或演示场景工厂。此处仅保留 mobile/payment/空 entry 兜底。 */
    /* 演示手机号（明文，供"手机号搜索邀请"匹配；auth.realname.mobile 保留脱敏展示） */
    var mobileMap = { u1: '13800001234', u2: '13700002345', u3: '13600003456', u4: '13900005678', u5: '13500004567', u6: '13400005678', u8: '13300008901', u9: '13200009012', u10: '13000000000' };
    /* [演示数据 · 有效期校准] 让"审核中 / 即将到期 / 已过期"在存量浏览器缓存里同样可见：
       u2 企业工商认证年审 18 天后到期；u4 个人专业入驻的注册安全工程师证已过期；
       u3 企业入驻待审、u5 企业工商认证待审。带版本戳只跑一次，不覆盖用户后续真实操作。 */
    var DEMO_VER = '20261213-single-entry';
    var verPending = false;
    try { verPending = (LS.getItem('engchain-demo-ver') !== DEMO_VER); } catch (e) { verPending = false; }
    a.forEach(function (u) {
      if (!u.auth) u.auth = {};
      if (!u.mobile && mobileMap[u.id] && u.status !== 'guest') { u.mobile = mobileMap[u.id]; dirty = true; }
      if (u.auth.payment === undefined) {
        u.auth.payment = (u.status === 'guest')
          ? { ok: false, ts: 0 }
          : { ok: !!(u.auth.enterprise && u.auth.enterprise.ok), ts: 0 };
        dirty = true;
      }
      if (!u.entry) { u.entry = { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' }; dirty = true; }
      /* [单选·一生一单] 存量缓存收敛：入驻大类只保留主类型 entry.type，剥离残留并行旧类；
         企业经营多标签 entTypes 为合法多选，不在此收敛。 */
      if (u.entry && u.entry.type && Array.isArray(u.entry.types) &&
          (u.entry.types.length !== 1 || u.entry.types[0] !== u.entry.type)) {
        u.entry.types = [u.entry.type]; dirty = true;
      }
      if (verPending) {
        if (u.id === 'u2' && u.auth.enterprise && u.auth.enterprise.ok) {
          u.auth.enterprise.expireAt = Date.now() + 18 * 864e5; dirty = true;
        }
        if (u.id === 'u4' && u.auth.personalEntry && u.auth.personalEntry.ok) {
          var pe = u.auth.personalEntry;
          var seedCerts = [
            { name: '一级注册建造师注册证书', no: '川151201801237', level: '一级', expireAt: '2027-08-31', image: '' },
            { name: '注册安全工程师执业证', no: '202002100145', level: '中级', expireAt: '2026-11-10', image: '' }
          ];
          if (!pe.list || !pe.list.length || !pe.list[0].expireAt) { pe.list = seedCerts.slice(); dirty = true; }
          if (!pe.certs || !pe.certs.length || !pe.certs[0].expireAt) { pe.certs = seedCerts.slice(); dirty = true; }
        }
        /* u3：企业专业入驻待审（建筑企业，两级审核队列） */
        if (u.id === 'u3' && (!u.entry || !u.entry.status)) {
          var t3 = Date.now();
          u.entry = { type: 'construction', types: ['construction'], orderId: 'EN20261115001', status: 'pending', active: false,
            paidAt: t3 - 2 * 864e5, expireAt: 0, fee: 2998, submittedAt: t3 - 2 * 864e5, contact: '王强', tel: '13600003456', note: '',
            scope: '房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 地基基础工程',
            qualifications: [{ name: '建筑工程施工总承包', level: '叁级', no: 'D351107196', expireAt: '2029-05-31', image: '' }],
            intro: { founded: '2012', capital: '300', staffSize: '11-50人', desc: '成都鼎信建设工程有限公司成立于2012年，注册资本300万元，主营房屋建筑、市政公用与建筑装修装饰工程，现有员工40余人，具备建筑工程施工总承包叁级资质。' },
            cases: [], address: { province: '四川省', city: '成都市', district: '青羊区', detail: '西御街3号百扬大厦A座12楼' },
            website: 'https://www.dingxin-js.example.com', attachments: [] };
          dirty = true;
        }
        /* u5：企业工商认证待审（成都锦程建设工程有限公司） */
        if (u.id === 'u5' && u.auth.enterprise && !u.auth.enterprise.status) {
          var e5 = u.auth.enterprise;
          e5.status = 'pending'; e5.submittedAt = Date.now() - 3 * 864e5;
          e5.co = '成都锦程建设工程有限公司'; e5.shortName = '锦程建设'; e5.code = '91510100MA6C8T5R2Q';
          e5.legal = '赵磊'; e5.region = '四川省·成都市';
          e5.registeredAddress = '成都市青羊区人民中路二段29号泰丰国际广场18楼';
          e5.address = e5.registeredAddress;
          e5.contactName = '赵磊'; e5.contactPhone = '13500004567';
          e5.founded = '2019-07-16'; e5.capital = '800万元'; e5.staffSize = '11-50人';
          e5.industry = '房屋建筑业';
          e5.scope = '房屋建筑工程 · 建筑装修装饰工程 · 市政公用工程';
          e5.website = 'https://www.jincheng-js.example.com';
          dirty = true;
        }
      }
    });
    if (verPending) { try { LS.setItem('engchain-demo-ver', DEMO_VER); } catch (e) {} }
    if (dirty) { try { LS.setItem(USERS_KEY, JSON.stringify(a)); } catch (e) {} }
  }

  function loadUsers() {
    var _c = _cacheGet('users'); if (_c !== undefined) return _c;
    var a = [];
    try {
      if (LS.getItem(USERS_KEY) === null) {
        a = seedUsers(); saveUsers(a);
        if (LS.getItem(HIST_KEY) === null) saveHistory(['u1']); /* 默认历史登录：陈建国 */
        return a;
      }
      a = JSON.parse(LS.getItem(USERS_KEY) || '[]');
    } catch (e) { a = []; }
    migrateSeedIfNeeded();
    var _r = Array.isArray(a) && a.length ? a : seedUsers(); _cacheSet('users', _r); return _r;
  }
  function saveUsers(a) { try { LS.setItem(USERS_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('users', a); return a; }
  function byId(id) {
    var a = loadUsers(), i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  /* 按手机号精确匹配用户（供企业成员"手机号搜索邀请"） */
  function byMobile(phone) {
    var p = String(phone || '').replace(/\s+/g, '');
    if (!p) return null;
    var a = loadUsers(), i;
    for (i = 0; i < a.length; i++) if (a[i].mobile === p) return a[i];
    return null;
  }

  /* ---- 登录历史 ---- */
  function history() { var h = []; try { h = JSON.parse(LS.getItem(HIST_KEY) || '[]'); } catch (e) {} return Array.isArray(h) ? h : []; }
  function saveHistory(h) { try { LS.setItem(HIST_KEY, JSON.stringify(h)); } catch (e) {} _cacheSet('history', h); return h; }

  /* ---- [S5 FIX] 统一游客判断口径：loggedIn===false 或 status==='guest' ---- */
  function isGuest() {
    var st = (window.UI && UI.state) ? UI.state.get() : {};
    return (st.loggedIn === false) || (st.status === 'guest');
  }
  /* ---- 当前登录用户：engchain-state.account 匹配用户表；显式登出 → 游客；无匹配回退默认 u1 ---- */
  function current() {
    var st = (window.UI && UI.state) ? UI.state.get() : {};
    if (isGuest()) return byId('u7') || null;
    var acct = st.account || '';
    var a = loadUsers(), i;
    for (i = 0; i < a.length; i++) if (a[i].account === acct) return a[i];
    return byId('u1') || null;
  }

  /* ---- 登录：目标用户快照整体写入各 store（完整联动：身份/认证/入驻/余额/积分全端派生） ---- */
  function login(id) {
    var u = byId(id);
    if (!u) return null;
    if (window.AuthStore) AuthStore.write(JSON.parse(JSON.stringify(u.auth || {})));
    if (window.EntryStore) EntryStore.write(JSON.parse(JSON.stringify(u.entry || {})));
    /* [健壮性修复] 种子/快照的 balance、credits 往往不含 logs（种子余额只有数字字段）。
       整体 write 会使 Store 缓存的 logs 变为 undefined，随后任何真实扣费/退款/积分变动
       执行 logs.unshift 即抛 TypeError。写入前兜底 logs。 */
    var balSnap = JSON.parse(JSON.stringify(u.balance || { balance: 0, frozen: 0, totalIn: 0 }));
    if (!Array.isArray(balSnap.logs)) balSnap.logs = [];
    if (window.BalanceStore) BalanceStore.write(balSnap);
    var crSnap = JSON.parse(JSON.stringify(u.credits || { balance: 0 }));
    if (!Array.isArray(crSnap.logs)) crSnap.logs = [];
    if (window.CreditStore) CreditStore.write(crSnap);
    /* 会员演示档按种子注入：种子带 tier 则恢复对应 VIP/SVIP，否则复位，避免上一账号会员态残留 */
    try { if (window.MemberStore) MemberStore.restore(u.member); } catch (e) {}
    if (window.UI && UI.state) {
      UI.state.set({
        user: u.name, company: u.company || '', account: u.account || '',
        loggedIn: u.status !== 'guest', status: u.status === 'guest' ? 'guest' : u.status,
        member: (u.status === 'pro' || u.status === 'enterprise' || u.status === 'resident'),
        /* v2：切换账号/演示场景，外显署名一律回到“个人”，不自动代表任何企业；清旧投影残留 */
        displayOrgId: null, currentOrgId: null, orgRole: '', orgName: '',
        demoOverride: undefined /* 真实登录：清除 preview 演示状态覆盖标记（JSON 序列化后键被移除） */
      });
    }
    /* 切换账号：注销快照归属校验，异账号清掉旧注销态 */
    try {
      if (window.CloseStore) {
        var _cs = CloseStore.read();
        if (_cs.status !== 'none' && _cs.uid && _cs.uid !== u.id) CloseStore.reset();
      }
    } catch (e) {}
    /* 登录历史：去重置顶，限 5 条 */
    var h = history().filter(function (x) { return x !== id; });
    h.unshift(id);
    saveHistory(h.slice(0, 5));
    /* 付费墙按新身份重估 */
    try { LS.removeItem('engchain-unlocked'); } catch (e) {}
    window.dispatchEvent(new CustomEvent('engchain:login', { detail: { id: id, user: u } }));
    window.dispatchEvent(new CustomEvent('engchain:state', { detail: (window.UI ? UI.state.get() : {}) }));
    audit('登录', '账号', u.name, '切换账号：' + u.tag);
    return u;
  }

  /* ---- 退出（游客态） ----
     [S2 FIX] 退出时清空 L2 业务 Store（认证/入驻/余额/积分），并清 demoOverride/currentOrgId，
     避免残留数据污染下次登录（原只设 loggedIn=false，Store 残留导致身份跳变）。 */
  function logout() {
    try { if (window.AuthStore && AuthStore.reset) AuthStore.reset(); } catch (e) {}
    try { if (window.EntryStore && EntryStore.reset) EntryStore.reset(); } catch (e) {}
    try { if (window.BalanceStore && BalanceStore.reset) BalanceStore.reset(); } catch (e) {}
    try { if (window.CreditStore && CreditStore.reset) CreditStore.reset(); } catch (e) {}
    /* 会员态一并复位：避免退出后残留 active 影响下一账号的折扣与促销资格判定 */
    try { if (window.MemberStore && MemberStore.reset) MemberStore.reset(); } catch (e) {}
    if (window.UI && UI.state) UI.state.set({ loggedIn: false, status: 'guest', member: false, demoOverride: null, displayOrgId: null, currentOrgId: null, orgRole: '', orgName: '', company: '' });
    try { LS.removeItem('engchain-unlocked'); } catch (e) {}
    clearWorkbenchStack();   /* 切走即重置：退出登录同样丢弃工作台场景键/状态机/回声 */
    window.dispatchEvent(new CustomEvent('engchain:login', { detail: { id: 'u7' } }));
    audit('退出登录', '账号', '', '当前账号已登出');
    return true;
  }

  /* =====================================================================
     账号注销链路（engchain-close）
     状态机：none → pending（冷静期+复核中）→ approved（复核通过待冷静期满）/ rejected（驳回）→ closed
     ===================================================================== */
  function closeRequest() { return window.CloseStore ? CloseStore.read() : { status: 'none', issues: [], notes: [] }; }
  function isClosing() { return !!(window.CloseStore && CloseStore.isActive()); }

  /* 未结事项检测：余额/冻结、待结算佣金、未到期/审核中入驻、在架/待审供求、未结案违规 */
  function detectCloseIssues() {
    var issues = [];
    if (isGuest()) return issues;
    var u = current();
    if (!u) return issues;
    var uid = u.id;
    try {
      var bal = window.BalanceStore ? BalanceStore.read() : {};
      var avail = Math.round(((bal.balance || 0) - (bal.frozen || 0)) * 100) / 100;
      if ((bal.balance || 0) > 0 || (bal.frozen || 0) > 0) {
        issues.push({ key: 'balance', label: '钱包余额 / 冻结资金', detail: '可用 ¥' + avail.toFixed(2) + '，冻结 ¥' + (bal.frozen || 0).toFixed(2), href: '../wallet/index.html' });
      }
    } catch (e) {}
    try {
      var flows = loadDistFlows() || [];
      var pending = flows.filter(function (f) { return String(f.uid) === String(uid) && (f.status === 'pending' || f.status === 'first_ok'); });
      if (pending.length) issues.push({ key: 'commission', label: '待结算推广佣金', detail: '共 ' + pending.length + ' 笔待结算', href: '../distribution/earnings.html' });
    } catch (e) {}
    try {
      var es = window.EntryStore ? EntryStore.read() : {};
      if (es && es.active && es.expireAt && es.expireAt > Date.now()) {
        issues.push({ key: 'entry', label: '未到期入驻服务', detail: '服务有效期至 ' + new Date(es.expireAt).toLocaleDateString(), href: 'entry.html' });
      } else if (es && (es.status === 'pending' || es.status === 'first_ok')) {
        issues.push({ key: 'entry-pending', label: '入驻申请审核中', detail: '资料提交后待平台审核', href: 'entry.html' });
      }
    } catch (e) {}
    try {
      var mineActive = (window.SupplyStore ? SupplyStore.listActive() : []).filter(function (i) { return String(i.publisher) === String(uid) || String(i.owner) === String(uid); });
      var minePending = window.SupplyStore ? SupplyStore.listMinePending(uid) : [];
      if (mineActive.length) issues.push({ key: 'supply-active', label: '在架供求信息', detail: '共 ' + mineActive.length + ' 条展示中', href: '../supply/list.html' });
      if (minePending.length) issues.push({ key: 'supply-pending', label: '待审核供求信息', detail: '共 ' + minePending.length + ' 条审核中', href: '../supply/list.html' });
    } catch (e) {}
    try {
      var viols = loadViolations().filter(function (v) { return String(v.uid) === String(uid) && v.status === 'open'; });
      if (viols.length) issues.push({ key: 'violation', label: '未处理违规记录', detail: '共 ' + viols.length + ' 条待处理，请先联系客服', href: 'contact.html' });
    } catch (e) {}
    return issues;
  }

  /* 提交注销申请（issues 由弹窗检测后回传快照） */
  function requestClose(issues) {
    if (isGuest()) return { ok: false, msg: '未登录' };
    var u = current();
    if (!u) return { ok: false, msg: '未登录' };
    var now = Date.now();
    CloseStore.write({
      status: 'pending',
      uid: u.id, account: u.account || '', name: u.name || '', identity: u.tag || '', mobile: u.mobile || '',
      submittedAt: now, reviewDueAt: now + CloseStore.REVIEW_WINDOW, closeDueAt: now + CloseStore.COOLING_PERIOD,
      reviewedAt: 0, reviewer: '', rejectReason: '',
      issues: issues || detectCloseIssues(),
      notes: []
    });
    CloseStore.addNote('注销申请已提交', '平台将在 48 小时内完成复核，7 天冷静期内可随时撤销注销。');
    try { pushDirectMessage(u.id, '注销申请已提交', '平台将在 48 小时内完成复核，7 天冷静期内可随时撤销注销。'); } catch (e) {}
    window.dispatchEvent(new CustomEvent('engchain:close', { detail: CloseStore.read() }));
    audit('提交注销', '账号', u.name, '进入注销审核中');
    return { ok: true };
  }

  /* 撤销注销（冷静期内可随时撤回） */
  function revokeClose() {
    var s = closeRequest();
    if (s.status !== 'pending' && s.status !== 'approved') return { ok: false, msg: '当前状态不可撤销' };
    var uid = s.uid;
    CloseStore.reset();
    try { if (uid) pushDirectMessage(uid, '注销申请已撤销', '账号已恢复正常使用，全部功能权限保留。'); } catch (e) {}
    window.dispatchEvent(new CustomEvent('engchain:close', { detail: CloseStore.read() }));
    audit('撤销注销', '账号', s.name || '', '注销申请已撤回');
    return { ok: true };
  }

  /* admin 复核回写：action = approve / reject */
  function reviewClose(action, reason, reviewer) {
    var s = closeRequest();
    if (s.status !== 'pending') return { ok: false, msg: '当前状态不可复核' };
    var now = Date.now();
    if (action === 'approve') {
      s.status = 'approved'; s.reviewedAt = now; s.reviewer = reviewer || '平台管理员'; s.rejectReason = '';
      CloseStore.write(s);
      CloseStore.addNote('复核已通过', '账号将在冷静期满后完成注销，届时个人资料与发布内容将被清除。');
      try { if (s.uid) pushDirectMessage(s.uid, '注销申请已通过复核', '账号将在冷静期满后完成注销，届时个人资料与发布内容将被清除。'); } catch (e) {}
    } else {
      s.status = 'rejected'; s.reviewedAt = now; s.reviewer = reviewer || '平台管理员'; s.rejectReason = reason || '';
      CloseStore.write(s);
      CloseStore.addNote('复核未通过', reason ? '驳回原因：' + reason : '账号已恢复正常使用。');
      try { if (s.uid) pushDirectMessage(s.uid, '注销申请未通过', reason ? '驳回原因：' + reason : '账号已恢复正常使用。'); } catch (e) {}
    }
    window.dispatchEvent(new CustomEvent('engchain:close', { detail: CloseStore.read() }));
    return { ok: true };
  }

  /* 驳回结果知悉后清除快照，账号回到 normal */
  function dismissCloseResult() {
    var s = closeRequest();
    if (s.status !== 'rejected') return { ok: false };
    CloseStore.reset();
    window.dispatchEvent(new CustomEvent('engchain:close', { detail: CloseStore.read() }));
    return { ok: true };
  }

  /* 真实注销：全量清空个人业务数据，转游客态 */
  function finalizeClose() {
    logout();
    /* engchain-state 保留：清完业务键后显式写回游客态，避免重载后回退默认登录账号 */
    var KEEP = ['engchain-theme', 'engchain-sidenav', 'engchain-state'];
    try {
      var keys = [];
      for (var i = 0; i < LS.length; i++) {
        var k = LS.key(i);
        if (!k) continue;
        /* 兼容连字符 engchain-、冒号 engchain:、下划线 engchain_ 三种命名前缀 */
        var isDemoKey = k.indexOf('engchain-') === 0 || k.indexOf('engchain:') === 0 || k.indexOf('engchain_') === 0;
        if (isDemoKey && KEEP.indexOf(k) < 0) keys.push(k);
      }
      keys.forEach(function (k) { LS.removeItem(k); });
    } catch (e) {}
    var guestState = {
      loggedIn: false, status: 'guest', member: false,
      user: '', company: '', account: '', mobile: '',
      demoOverride: null, displayOrgId: null, currentOrgId: null, orgRole: '', orgName: ''
    };
    try { LS.setItem('engchain-state', JSON.stringify(guestState)); } catch (e) {}
    if (window.UI && UI.state) UI.state.set(guestState);
    window.dispatchEvent(new CustomEvent('engchain:close', { detail: { status: 'closed' } }));
    audit('账号注销', '账号', '', '复核通过，个人数据已清空，转为游客态');
    return true;
  }

  /* ---- 全局重置：恢复所有用户数据到预设初始状态（仅业务数据，不动 UI 偏好） ---- */
  /* 重置范围：用户表/登录历史/认证/入驻/余额/积分/订单/供需/消息/提现/发票/团队/资质/违规/模式/解锁记录/收藏/角色/审计
     不重置：engchain-theme（主题偏好）、engchain-sidenav（后台侧边栏折叠状态） */
  function resetAll() {
    var KEEP = ['engchain-theme', 'engchain-sidenav'];
    var removed = [];
    try {
      var keys = [];
      for (var i = 0; i < LS.length; i++) {
        var k = LS.key(i);
        if (!k) continue;
        /* 业务键同时存在 `engchain-`（Store 主存）与 `engchain:`（促销/事件种子等冒号命名空间）两种前缀，
           二者都属演示数据；只清连字符前缀会漏掉 engchain:promo-start / promo-preview / promo-used，
           导致重置后 24h 窗口与已核销记录残留，首单限时凭证不再出现。 */
        var isDemoKey = k.indexOf('engchain-') === 0 || k.indexOf('engchain:') === 0;
        if (isDemoKey && KEEP.indexOf(k) === -1) keys.push(k);
      }
      keys.forEach(function (k) { LS.removeItem(k); removed.push(k); });
    } catch (e) {}
    /* 重新 seed 用户表（必须最先，后续业务数据依赖用户 ID） */
    var users = seedUsers(); saveUsers(users);
    /* 恢复默认登录历史：陈建国(u1)置顶 */
    saveHistory(['u1']);
    /* 各业务 Store 自动 seed（load 函数检测 key 为 null 时自动 seed） */
    try { loadSupply(); } catch (e) {}
    try { loadOrders(); } catch (e) {}
    try { loadMessages(); } catch (e) {}
    try { loadWithdrawals(); } catch (e) {}
    try { loadInvoices(); } catch (e) {}
    try { loadCommission(); } catch (e) {}
    try { loadViolations(); } catch (e) {}
    try { loadQualifications(); } catch (e) {}
    try { loadDistTeam(); } catch (e) {}
    try { loadDistFlows(); } catch (e) {}
    /* 当前状态设为游客 */
    /* [SIDEBAR FIX] 同时清空四个当前身份 Store 的内存缓存与存储态（与 logout 同构）。
       否则本窗口点"重置"时 storage 事件不触发，第二修的 L2 缓存仍返回上一账号快照，
       造成主身份已是游客、但五轨道徽章/余额行仍串号显示上一账号。 */
    try { if (window.AuthStore && AuthStore.reset) AuthStore.reset(); } catch (e) {}
    try { if (window.EntryStore && EntryStore.reset) EntryStore.reset(); } catch (e) {}
    try { if (window.BalanceStore && BalanceStore.reset) BalanceStore.reset(); } catch (e) {}
    try { if (window.CreditStore && CreditStore.reset) CreditStore.reset(); } catch (e) {}
    /* 会员态随业务数据一并复位：否则 engchain-member 残留 active 会影响下一账号的折扣与促销资格判定 */
    try { if (window.MemberStore && MemberStore.reset) MemberStore.reset(); } catch (e) {}
    if (window.UI && UI.state) {
      UI.state.set({ user: '', company: '', account: '', status: 'guest', loggedIn: false, member: false, demoOverride: null, displayOrgId: null, currentOrgId: null, orgRole: '', orgName: '' });
    }
    /* 清除付费墙解锁记录 */
    try { LS.removeItem('engchain-unlocked'); LS.removeItem('engchain-personal-unlocks'); } catch (e) {}
    /* 全局事件通知：所有页面刷新 */
    window.dispatchEvent(new CustomEvent('engchain:reset', { detail: { removed: removed.length, keys: removed } }));
    audit('全局重置', '系统', '', '清除 ' + removed.length + ' 项业务数据，恢复 8 用户初始状态');
    return { removed: removed.length, users: users.length };
  }

  /* ---- 操作日志（后台留痕 / 登录审计，engchain-audit） ---- */
  function audit(action, module, target, extra) {
    var a = [];
    try { a = JSON.parse(LS.getItem(AUDIT_KEY) || '[]'); } catch (e) {}
    var op = '';
    try { var st = (window.UI && UI.state) ? UI.state.get() : {}; op = st.user || 'system'; } catch (e) {}
    a.unshift({ ts: Date.now(), operator: op, action: action || '', module: module || '', target: target || '', extra: extra || '' });
    if (a.length > 200) a = a.slice(0, 200);
    try { LS.setItem(AUDIT_KEY, JSON.stringify(a)); } catch (e) {}
    window.dispatchEvent(new CustomEvent('engchain:audit', { detail: a[0] }));
    return a[0];
  }

  /* ---- 后台审批后同步用户表（保持用户表 = 最新业务状态） ---- */
  function syncUser(id) {
    var u = byId(id); if (!u) return null;
    if (window.AuthStore) u.auth = JSON.parse(JSON.stringify(AuthStore.read()));
    if (window.EntryStore) u.entry = JSON.parse(JSON.stringify(EntryStore.read()));
    if (window.BalanceStore) { var b = BalanceStore.read(); u.balance = { balance: b.balance, frozen: b.frozen, totalIn: b.totalIn, totalRebate: b.totalRebate || 0, logs: (b.logs || []).slice(0, 50) }; }
    if (window.CreditStore) { var c = CreditStore.read(); u.credits = { balance: c.balance, logs: (c.logs || []).slice(0, 50) }; }
    var a = loadUsers();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) { a[i] = u; break; }
    saveUsers(a);
    return u;
  }

  /* ---- 后台主动赠分辅助：省代 active 判定（直读 engchain-province-agents，不依赖当前登录） ---- */
  function _agentActive(uid) {
    try {
      var pa = JSON.parse(LS.getItem('engchain-province-agents') || '[]');
      if (Array.isArray(pa)) for (var i = 0; i < pa.length; i++) {
        if (pa[i].uid === uid && (pa[i].status === 'active' || pa[i].status === 'suspended')) return true;
      }
    } catch (e) {}
    return false;
  }
  /* ---- 后台主动赠分辅助：入驻类型是否含指定档（identity.entryTypes 优先，回退 entry.type） ---- */
  function _hasEntryType(u, t) {
    var types = (u.identity && u.identity.entryTypes) || (u.entry && u.entry.type ? [u.entry.type] : []) || [];
    return types.indexOf(t) >= 0;
  }
  /* 后台赠予单可撤回周期：入账起 30 天（超期不可撤回） */
  var GRANT_REVOKE_DAYS = 30;
  function _grantId(prefix) { return prefix + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  /* 后台赠予命中匹配（user 精确 / role 身份 / feature 会员档位·归属省），赠分与赠现金共用 */
  function _grantMatch(u, mode, target) {
    if (mode === 'user') return u.id === target;
    if (mode === 'role') {
      var st = statusOf(u);
      if (target === 'agent') return _agentActive(u.id);
      if (target === 'construction') return st === 'resident' && _hasEntryType(u, 'construction');
      if (target === 'agency') return st === 'resident' && _hasEntryType(u, 'agency');
      return st === target;
    }
    if (mode === 'feature') {
      var f = target || {};
      if (f.tier) { var mt = (u.member && u.member.tier) || 'none'; if (mt !== f.tier) return false; }
      if (f.province) {
        var prov = (u.identity && u.identity.region && u.identity.region.province) || (u.region && u.region.province) || '';
        if (prov.indexOf(f.province) < 0) return false;
      }
      return true;
    }
    return false;
  }

  /* ---- 后台主动赠分（admin grant）：按 指定用户 / 指定身份 / 指定用户特征 向命中用户赠送指定数值积分。
     opts: { mode:'user'|'role'|'feature', target, amount, note }
       mode=user    target=用户 id（精确单个）
       mode=role    target=身份键 guest/registered/realname/pro/partner/enterprise/construction/agency/agent（批量）
       mode=feature target={ tier?:''|'vip'|'svip', province?:'' }（会员档位 / 归属省，可组合）
     命中用户 credits.balance 加分、追加 admin_grant 流水、写回用户表；当前登录命中则同步本地 CreditStore；写审计。 */
  function grantCredits(opts) {
    opts = opts || {};
    var rawAmount = Number(opts.amount);
    if (!Number.isInteger(rawAmount) || rawAmount <= 0) return { ok: false, error: '积分数值须为 >0 整数', hits: [] };
    var amount = rawAmount;
    var mode = opts.mode || 'user';
    var target = opts.target;
    var note = opts.note || '';
    var all = loadUsers();
    var hits = [];
    var now = Date.now();

    function match(u) {
      if (mode === 'user') return u.id === target;
      if (mode === 'role') {
        var st = statusOf(u);
        if (target === 'agent') return _agentActive(u.id);
        if (target === 'construction') return st === 'resident' && _hasEntryType(u, 'construction');
        if (target === 'agency') return st === 'resident' && _hasEntryType(u, 'agency');
        return st === target;
      }
      if (mode === 'feature') {
        var f = target || {};
        if (f.tier) { var mt = (u.member && u.member.tier) || 'none'; if (mt !== f.tier) return false; }
        if (f.province) {
          var prov = (u.identity && u.identity.region && u.identity.region.province) || (u.region && u.region.province) || '';
          if (prov.indexOf(f.province) < 0) return false;
        }
        return true;
      }
      return false;
    }

    all.forEach(function (u) {
      if (!match(u)) return;
      u.credits = u.credits || { balance: 0, logs: [] };
      if (!Array.isArray(u.credits.logs)) u.credits.logs = [];
      u.credits.balance = (u.credits.balance || 0) + amount;
      var gId = _grantId('AG');
      u.credits.logs.unshift({ id: gId, type: 'admin_grant', credits: amount, reason: note || '后台赠分', ts: now, status: 'success', operator: '平台运营台', mode: mode, target: String(target) });
      hits.push({ id: u.id, name: u.name || '', account: u.account || '', balance: u.credits.balance, grantId: gId });
    });
    saveUsers(all);

    /* 当前登录用户命中：同步本地 CreditStore 余额与流水（复用同一单号，便于撤回回标） */
    var cur = current();
    if (cur && window.CreditStore && hits.some(function (h) { return h.id === cur.id; })) {
      var c = CreditStore.read();
      c.balance = (c.balance || 0) + amount;
      c.logs = c.logs || [];
      var hit = hits.filter(function (h) { return h.id === cur.id; })[0];
      c.logs.unshift({ id: hit ? hit.grantId : _grantId('AG'), type: 'admin_grant', credits: amount, reason: note || '后台赠分', ts: now, status: 'success' });
      CreditStore.write(c);
    }
    audit('后台赠分', '平台运营台', mode + ' 命中 ' + hits.length + ' 人', '+' + amount + ' 积分' + (note ? ' · ' + note : ''));
    return { ok: true, amount: amount, hits: hits };
  }

  /* ---- 后台提交现金（admin grant cash）：按 指定用户 / 指定身份 / 指定用户特征 向命中用户赠送现金，入账可用余额。
       opts: { mode:'user'|'role'|'feature', target, amount(元·两位小数), note }；金额 >0、最多两位小数；当前登录命中同步本地 BalanceStore；写审计。 */
  function grantCash(opts) {
    opts = opts || {};
    var raw = Number(opts.amount);
    if (!(raw > 0)) return { ok: false, error: '现金金额须为 >0 数值', hits: [] };
    var amt = Math.round(raw * 100) / 100;
    var mode = opts.mode || 'user';
    var target = opts.target;
    var note = opts.note || '';
    var all = loadUsers();
    var hits = [];
    var now = Date.now();

    all.forEach(function (u) {
      if (!_grantMatch(u, mode, target)) return;
      u.balance = u.balance || { balance: 0, frozen: 0, totalIn: 0, totalRebate: 0, logs: [] };
      if (!Array.isArray(u.balance.logs)) u.balance.logs = [];
      u.balance.balance = Math.round(((u.balance.balance || 0) + amt) * 100) / 100;
      var gId = _grantId('CG');
      u.balance.logs.unshift({ id: gId, type: 'admin_grant_cash', amount: amt, reason: note || '后台提交现金', ts: now, status: 'success', operator: '平台运营台', mode: mode, target: String(target) });
      hits.push({ id: u.id, name: u.name || '', account: u.account || '', balance: u.balance.balance, grantId: gId });
    });
    saveUsers(all);

    var cur = current();
    if (cur && window.BalanceStore && hits.some(function (h) { return h.id === cur.id; })) {
      var b = BalanceStore.read();
      b.balance = Math.round(((b.balance || 0) + amt) * 100) / 100;
      b.logs = b.logs || [];
      var hit = hits.filter(function (h) { return h.id === cur.id; })[0];
      b.logs.unshift({ id: hit ? hit.grantId : _grantId('CG'), type: 'admin_grant_cash', amount: amt, reason: note || '后台提交现金', ts: now, status: 'success' });
      BalanceStore.write(b);
    }
    audit('后台提交现金', '平台运营台', mode + ' 命中 ' + hits.length + ' 人', '+' + amt + ' 元' + (note ? ' · ' + note : ''));
    return { ok: true, amount: amt, hits: hits };
  }

  /* ---- 撤回后台赠予（积分 admin_grant / 现金 admin_grant_cash）：
       30 天可撤回周期；允许余额扣成负数（后续入账优先抵扣）；原单标记 recalled，追加负向撤回流水，写审计。
       opts: { kind:'credits'|'cash', targetUid, logId, note(必填) } */
  function revokeGrant(opts) {
    opts = opts || {};
    var kind = opts.kind;
    var uid = opts.targetUid;
    var logId = opts.logId;
    var note = (opts.note || '').trim();
    if (!note) return { ok: false, error: '撤回备注必填' };
    if (kind !== 'credits' && kind !== 'cash') return { ok: false, error: '未知赠予类型' };
    var u = byId(uid);
    if (!u) return { ok: false, error: '目标用户不存在' };
    var bucket = kind === 'credits'
      ? (u.credits = u.credits || { balance: 0, logs: [] })
      : (u.balance = u.balance || { balance: 0, logs: [] });
    if (!Array.isArray(bucket.logs)) bucket.logs = [];

    var rec = null;
    for (var i = 0; i < bucket.logs.length; i++) {
      var l = bucket.logs[i];
      var matchType = kind === 'credits' ? l.type === 'admin_grant' : l.type === 'admin_grant_cash';
      if (l.id === logId && matchType) { rec = l; break; }
    }
    if (!rec) return { ok: false, error: '未找到对应赠予单' };
    if (rec.status === 'recalled') return { ok: false, error: '该赠予单已撤回' };
    var now = Date.now();
    if (now - (rec.ts || 0) > GRANT_REVOKE_DAYS * 24 * 3600 * 1000) return { ok: false, error: '已超过 30 天可撤回期限' };

    var amt = Number(rec.amount != null ? rec.amount : rec.credits) || 0;
    bucket.balance = Math.round(((bucket.balance || 0) - amt) * 100) / 100;
    rec.status = 'recalled';
    rec.recalledAt = now;
    rec.recalledBy = '平台运营台';
    rec.revokeNote = note;
    var _rvEntry = { id: _grantId('RV'), type: 'admin_revoke', kind: kind, reason: note, refLogId: logId, ts: now, status: 'success', operator: '平台运营台' };
    if (kind === 'credits') _rvEntry.credits = -amt; else _rvEntry.amount = -amt;
    bucket.logs.unshift(_rvEntry);
    saveUsers(loadUsers());

    var cur = current();
    if (cur && cur.id === uid) {
      if (kind === 'credits' && window.CreditStore) {
        var c = CreditStore.read();
        c.balance = Math.round(((c.balance || 0) - amt) * 100) / 100;
        c.logs = c.logs || [];
        var localC = c.logs.filter(function (x) { return x.id === logId && x.type === 'admin_grant'; })[0];
        if (localC) { localC.status = 'recalled'; localC.recalledAt = now; localC.recalledBy = '平台运营台'; localC.revokeNote = note; }
        c.logs.unshift({ type: 'admin_revoke', kind: kind, credits: -amt, reason: note, refLogId: logId, ts: now, status: 'success' });
        CreditStore.write(c);
      }
      if (kind === 'cash' && window.BalanceStore) {
        var b2 = BalanceStore.read();
        b2.balance = Math.round(((b2.balance || 0) - amt) * 100) / 100;
        b2.logs = b2.logs || [];
        var localB = b2.logs.filter(function (x) { return x.id === logId && x.type === 'admin_grant_cash'; })[0];
        if (localB) { localB.status = 'recalled'; localB.recalledAt = now; localB.recalledBy = '平台运营台'; localB.revokeNote = note; }
        b2.logs.unshift({ id: _grantId('RV'), type: 'admin_revoke', kind: kind, amount: -amt, reason: note, refLogId: logId, ts: now, status: 'success' });
        BalanceStore.write(b2);
      }
    }
    audit('撤回后台赠予', '平台运营台', kind + ' · ' + uid, '-' + amt + (kind === 'cash' ? ' 元' : ' 积分') + ' · ' + note);
    return { ok: true, balance: bucket.balance };
  }

  /* ---- 平台统计（后台数据总览 KPI / 运营看板用） ---- */
  /* ---- Phase 3 用户与认证中心 API ----
     权威：用户表 engchain-users（后台审批直接写用户表）；
     联动：被审用户若为当前登录账号 → 同步 AuthStore/EntryStore 快照 + UI.state + 事件广播，
           App 端（同源 iframe）经 storage 事件 / preview refreshAll 即时派生；非当前登录仅写用户表，
           下次登录 login(id) 时自然读到新状态。 */
  var ENTRYFEE_KEY = 'engchain-entry-fees';
  /* [M4-4] 旧企业合伙人 partner 已摘除；TYPE_LABEL 仅保留建筑/服务商（独立合伙人走 auth.partner，不在此表） */
  var TYPE_LABEL = { construction: '建筑企业', agency: '服务商企业' };
  function statusOf(u) {
    if (u.banned) return 'banned';
    /* v3.0：优先使用 identity 结构化字段，回退旧字段兼容 */
    if (u.identity) {
      if (u.identity.enterprise === 'resident') return 'resident';
      if (u.identity.enterprise === 'verified') return 'enterprise';
      /* v3.0：独立合伙人优先级高于持证个人入驻 */
      if (u.identity.partner) return 'partner';
      if (u.identity.personal === 'professional' || u.identity.personal === 'full') return 'pro';
      if (u.identity.personal === 'verified') return 'realname';
      return (u.status === 'guest') ? 'guest' : 'registered';
    }
    if (u.entry && u.entry.type && u.entry.active && u.entry.status === 'active') return 'resident';
    if (u.auth && u.auth.enterprise && u.auth.enterprise.ok) return 'enterprise';
    if (u.auth && u.auth.partner && u.auth.partner.ok) return 'partner';
    if (u.auth && u.auth.qual && u.auth.qual.ok) return 'pro';
    if (u.auth && u.auth.realname && u.auth.realname.ok) return 'realname';
    return (u.status === 'guest') ? 'guest' : 'registered';
  }
  function tagOf(u) {
    if (u.banned) return '已封禁';
    var st2 = statusOf(u);
    if (st2 === 'resident') {
      var et = (u.identity && u.identity.entryTypes && u.identity.entryTypes.length) ? u.identity.entryTypes[0] : (u.entry && u.entry.type);
      return '企业入驻 · ' + (TYPE_LABEL[et] || '');
    }
    if (st2 === 'enterprise') return '企业认证';
    if (st2 === 'partner') return '独立合伙人';
    if (st2 === 'pro') return '持证个人入驻';
    if (st2 === 'realname') return '个人认证';
    if (st2 === 'guest') return '游客 · 未登录';
    return '注册会员';
  }
  function entryFeeOf(type) {
    /* 入驻费：优先 FeeConfigStore 后台覆盖，回落 entryTypes[type].fee；破冰期减免已取消。 */
    if (window.FeeConfigStore) { var e = FeeConfigStore.entry(type); if (typeof e.fee === 'number') return e.fee; }
    var cfg = (window.MOCK && MOCK.business) ? MOCK.business : {};
    return (cfg.entryTypes && cfg.entryTypes[type]) ? cfg.entryTypes[type].fee : 0;
  }
  function entryLabel(type) { return TYPE_LABEL[type] || type; }
  /* 认证域中文标签（仅用于认证审批/提交的审计日志；入驻三类仍用 entryLabel，避免 partner 语义混淆） */
  var AUTH_LABEL = { realname: '实名认证', qual: '个人资质认证', personalQual: '个人资质认证', enterprise: '企业认证', payment: '资金账户认证', partner: '独立合伙人认证' };
  function authLabel(type) { return AUTH_LABEL[type] || (entryLabel(type) + '认证'); }
  /* 按 auth/entry 权威字段重算 u.identity（与 stores.deriveIdentity 同口径 v3.0），保证后台列表与状态一致 */
  function recomputeIdentity(u) {
    if (!u) return;
    var a = u.auth || {}, e = u.entry || {};
    var realnameOk = !!(a.realname && a.realname.ok);
    /* personalEntry 优先（v3.0），回退 personalQual / qual */
    var pe = a.personalEntry || a.personalQual || a.qual || { ok: false, list: [] };
    var proOk = !!(pe.ok && pe.list && pe.list.length);
    var partnerOk = !!(a.partner && a.partner.ok);
    var personal = 'none';
    if (proOk && partnerOk) personal = 'full';
    else if (partnerOk) personal = 'partner';
    else if (proOk) personal = 'professional';
    else if (realnameOk) personal = 'verified';
    var identities = [];
    if (realnameOk) identities.push('realname');
    if (proOk) identities.push('pro');
    if (partnerOk) identities.push('partner');
    var types = (e.types && e.types.length) ? e.types : (e.type ? [e.type] : []);
    var enterprise = 'none';
    if (types.length && e.active && e.status === 'active') enterprise = 'resident';
    else if (a.enterprise && a.enterprise.ok && a.enterprise.expireAt > Date.now()) enterprise = 'verified';
    if (enterprise === 'verified') identities.push('enterprise');
    if (enterprise === 'resident') identities.push('resident');
    /* 企业多标签分类：优先 entry.entTypes；旧记录回退 L1（L2/L3 留空，D5 兜底） */
    var entTypes = (window.ENTERPRISE_TAXONOMY)
      ? window.ENTERPRISE_TAXONOMY.entTypesFromEntry(e)
      : ((e.entTypes && e.entTypes.length) ? e.entTypes : types.map(function (t) { return { l1: t, l2: '', l3: '' }; }));
    u.identity = { personal: personal, partner: partnerOk, enterprise: enterprise, identities: identities, entryTypes: enterprise === 'resident' ? types : [], entTypes: entTypes };
    /* [身份对齐 2026-12-05] 与 stores.deriveIdentity 同口径透出会员等级 / 代理角色 / 归属区域 */
    u.identity.memberTier = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : 'none';
    u.identity.agentRole = (u.identity.agent && u.identity.agent.active) ? 'leader' : null;
    u.identity.region = { province: (e.address && e.address.province) || '', city: (e.address && e.address.city) || '' };
  }
  /* 被审用户若为当前登录 → 同步快照 + 状态，App 端即时派生 */
  function syncSnapshotIfCurrent(u) {
    var cu = current();
    if (!cu || cu.id !== u.id) return false;
    if (window.AuthStore) {
      var snapAuth = JSON.parse(JSON.stringify(u.auth || {}));
      /* qual 通过时镜像到 personalQual，保证 deriveIdentity 个人线识别为 professional */
      if (snapAuth.qual && snapAuth.qual.ok && !(snapAuth.personalQual && snapAuth.personalQual.ok)) {
        snapAuth.personalQual = JSON.parse(JSON.stringify(snapAuth.qual));
      }
      AuthStore.write(snapAuth);
    }
    if (window.EntryStore) EntryStore.write(JSON.parse(JSON.stringify(u.entry || {})));
    /* [FIX BM-004] 修复：原 BalanceStore.write(整个 u.balance 快照) 会用用户表快照覆盖 logs，
       导致充值后钱包历史流水被清空。改为增量 merge：只同步 balance/frozen/totalIn/totalRebate，
       保留 BalanceStore 自身 logs 数组不被覆盖。 */
    if (window.BalanceStore && u.balance) {
      var bsNow = BalanceStore.read();
      bsNow.balance = Math.round((u.balance.balance || 0) * 100) / 100;
      bsNow.frozen = Math.round((u.balance.frozen || 0) * 100) / 100;
      bsNow.totalIn = Math.round((u.balance.totalIn || 0) * 100) / 100;
      if (typeof u.balance.totalRebate === 'number') bsNow.totalRebate = Math.round(u.balance.totalRebate * 100) / 100;
      if (!bsNow.logs || !Array.isArray(bsNow.logs)) bsNow.logs = [];
      BalanceStore.write(bsNow);
    }
    if (window.UI && UI.state) {
      var st2 = statusOf(u);
      UI.state.set({ status: st2, member: (st2 === 'resident' || st2 === 'enterprise' || st2 === 'pro') });
    }
    window.dispatchEvent(new CustomEvent('engchain:auth', { detail: u.auth }));
    window.dispatchEvent(new CustomEvent('engchain:entry', { detail: u.entry }));
    return true;
  }
  function saveUsersPatch(u) {
    var a = loadUsers();
    for (var i = 0; i < a.length; i++) if (a[i].id === u.id) { a[i] = u; break; }
    saveUsers(a);
  }
  /* 认证审批（type: realname / enterprise / qual / payment / partner） */
  function authApprove(id, type, note) {
    var u = byId(id); if (!u) return null;
    /* [Bug A 修复] 后台"个人资质"tab 传 personalQual，归一到 qual 轨道，
       复用下方 qual 分支对 qual/personalQual/personalEntry 的三写，保证持证个人入驻身份正确晋升为 pro。 */
    if (type === 'personalQual') type = 'qual';
    var t = Date.now();
    if (type === 'payment') {
      if (!u.auth) u.auth = {};
      u.auth.payment = { ok: true, ts: t };
    } else if (u.auth && u.auth[type]) {
      u.auth[type].ok = true;
      u.auth[type].ts = t;
      u.auth[type].status = 'approved';
      if (type === 'enterprise') u.auth[type].expireAt = t + YEAR;
      if (type === 'partner') u.auth[type].approvedAt = t;
      if (type === 'qual') {
        if (!u.auth.qual.list || !u.auth.qual.list.length) u.auth.qual.list = ['平台资质核验通过'];
        u.auth.personalQual = JSON.parse(JSON.stringify(u.auth.qual));
        /* v3.0：同步 personalEntry */
        if (!u.auth.personalEntry) u.auth.personalEntry = { ok: true, status: 'approved', note: '', submittedAt: t, list: u.auth.qual.list, certs: u.auth.qual.certs || [],
          profile: { basic: {}, education: [], work: [], project: [], skills: [], jobIntent: {}, intro: '', resumeFile: '', regStatus: null, socialSecurity: null } };
        u.auth.personalEntry.ok = true; u.auth.personalEntry.status = 'approved';
        u.auth.personalEntry.list = u.auth.qual.list; u.auth.personalEntry.certs = u.auth.qual.certs || [];
        /* 阶段一：qual 审核通过 → 激活对应用户的人才条目（pending_review → active） */
        try {
          if (window.SupplyStore && u.auth.personalEntry.userType === 'jobseeker' && u.auth.personalEntry.resumeComplete) {
            var tid = 'talent-u' + (u.account || u.id || '');
            var item = SupplyStore.byId(tid);
            if (item) {
              item.status = 'active';
              item.verified = true;
              SupplyStore.remove(tid);
              SupplyStore.add(item);
            }
          }
        } catch (eTalent) { console.warn('activate talent item error', eTalent); }
      }
    } else return null;
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    var synced = syncSnapshotIfCurrent(u);
    audit('认证通过', '认证审核', u.name, authLabel(type) + (synced ? '（已同步当前账号）' : ''));
    return u;
  }
  function authReject(id, type, note) {
    var u = byId(id); if (!u) return null;
    /* [Bug A 修复] 与 authApprove 同口径：personalQual 归一到 qual，保证持证个人入驻驳回三写一致 */
    if (type === 'personalQual') type = 'qual';
    if (type === 'payment') { if (u.auth) u.auth.payment = { ok: false, ts: 0, note: note || '资料不齐' }; }
    else if (u.auth && u.auth[type]) { u.auth[type].ok = false; u.auth[type].status = 'rejected'; u.auth[type].note = note || '资料不齐';
      if (type === 'qual') {
        u.auth.personalQual = JSON.parse(JSON.stringify(u.auth.qual));
        /* [Bug A 修复] deriveIdentity / auth.html 优先读 personalEntry，必须同步驳回态，
           否则 App 持证个人入驻会一直卡在"审核中"而不是显示驳回原因 */
        if (u.auth.personalEntry) {
          u.auth.personalEntry.ok = false;
          u.auth.personalEntry.status = 'rejected';
          u.auth.personalEntry.note = note || '资料不齐';
        }
      }
    }
    else return null;
    /* [FIX BM-003] 修复：原企业认证驳回不退费（提交即扣，驳回仅置状态）。
       企业认证且费用>0 且尚未退款时，退回 BalanceStore 并写退款流水。 */
    if (type === 'enterprise' && u.auth.enterprise && u.auth.enterprise.fee > 0 && !u.auth.enterprise.feeRefunded) {
      var refundFee = Math.round(u.auth.enterprise.fee * 100) / 100;
      try {
        if (window.BalanceStore) {
          BalanceStore.refund(refundFee, '企业认证驳回退款', { method: u.auth.enterprise.payMethod || 'balance' });
          var bs2 = BalanceStore.read();
          if (u.balance) { u.balance.balance = bs2.balance; u.balance.frozen = bs2.frozen; u.balance.totalIn = bs2.totalIn; }
        } else if (u.balance) {
          u.balance.balance = Math.round((u.balance.balance + refundFee) * 100) / 100;
        }
      } catch (eRefund) { console.warn('authReject refund error', eRefund); }
      u.auth.enterprise.feeRefunded = true;
    }
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit('认证驳回', '认证审核', u.name, authLabel(type) + '：' + (note || '资料不齐'));
    return u;
  }
  /* ===== 入驻两级审批（任务 2-3）：pending(待初审) → first_ok(初审通过·待终审) → active(终审通过·入驻生效) ===== */
  function entryFirstApprove(id, type, note) {
    var u = byId(id); if (!u) return null;
    if (!u.entry || u.entry.type !== type || u.entry.status !== 'pending') return null;
    u.entry.status = 'first_ok';
    u.entry.firstBy = '运营初审';
    u.entry.firstAt = Date.now();
    u.entry.firstNote = note || '';
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit('入驻初审通过', '入驻审核', u.name, entryLabel(type) + ' → 待终审');
    window.dispatchEvent(new CustomEvent('engchain:entry', { detail: u.entry }));
    return u;
  }
  function entryFinalApprove(id, type, note) {
    var u = byId(id); if (!u) return null;
    if (!u.entry || u.entry.type !== type) return null;
    if (u.entry.status !== 'first_ok' && u.entry.status !== 'pending') return null;
    var fee = entryFeeOf(type);
    var t = Date.now();
    var orderId = 'EN2026' + String(t).slice(-5);
    var prevE = u.entry || {};
    /* [单选·一生一单] 终审生效即唯一类型，不再保留历史/并行类型。 */
    var types = [type];
    /* 入驻不产生冻结：终审只确认入驻生效，不产生冻结、划转或流水。 */
    u.entry = { type: type, types: types, orderId: orderId, status: 'active', active: true, paidAt: t, expireAt: t + YEAR, auditPass: type === 'partner', firstBy: prevE.firstBy || '', firstAt: prevE.firstAt || 0, submittedAt: prevE.submittedAt || 0, contact: prevE.contact || '', tel: prevE.tel || '', scope: prevE.scope || '', fee: prevE.fee || fee };
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    var fees = [];
    try { fees = JSON.parse(LS.getItem(ENTRYFEE_KEY) || '[]'); } catch (e) {}
    fees.unshift({ orderId: orderId, uid: id, userName: u.name, type: type, typeLabel: entryLabel(type), fee: fee, cycle: 'once', status: 'paid', ts: t });
    try { LS.setItem(ENTRYFEE_KEY, JSON.stringify(fees)); } catch (e) {}
    var synced = syncSnapshotIfCurrent(u);
    window.dispatchEvent(new CustomEvent('engchain:entry', { detail: u.entry }));
    audit('入驻终审通过', '入驻审核', u.name, entryLabel(type) + ' 入驻费 ¥' + fee + (synced ? '（已同步当前账号）' : ''));
    return u;
  }
  /* 入驻审批（type: construction / agency / partner）——兼容单级直通（两级页面请用 First/Final） */
  function entryApprove(id, type) {
    var u = byId(id); if (!u) return null;
    var fee = entryFeeOf(type);
    var t = Date.now();
    var orderId = 'EN2026' + String(t).slice(-5);
    var prevE2 = u.entry || {};
    /* [单选·一生一单] 直通生效即唯一类型，不保留历史/并行类型。 */
    var types2 = [type];
    /* 单级直通审批同样不涉及冻结。 */
    u.entry = { type: type, types: types2, orderId: orderId, status: 'active', active: true, paidAt: t, expireAt: t + YEAR, auditPass: type === 'partner', submittedAt: prevE2.submittedAt || 0, contact: prevE2.contact || '', tel: prevE2.tel || '', scope: prevE2.scope || '', fee: prevE2.fee || fee };
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    var fees = [];
    try { fees = JSON.parse(LS.getItem(ENTRYFEE_KEY) || '[]'); } catch (e) {}
    fees.unshift({ orderId: orderId, uid: id, userName: u.name, type: type, typeLabel: entryLabel(type), fee: fee, cycle: 'once', status: 'paid', ts: t });
    try { LS.setItem(ENTRYFEE_KEY, JSON.stringify(fees)); } catch (e) {}
    var synced = syncSnapshotIfCurrent(u);
    window.dispatchEvent(new CustomEvent('engchain:entry', { detail: u.entry }));
    audit('入驻通过', '入驻审核', u.name, entryLabel(type) + ' 入驻费 ¥' + fee + (synced ? '（已同步当前账号）' : ''));
    return u;
  }
  function entryReject(id, type, note, level) {
    var u = byId(id); if (!u) return null;
    u.entry = u.entry || {};
    var prevStatus = u.entry.status;
    u.entry.status = 'rejected'; u.entry.note = note || '资料不齐，请补充后重新提交'; u.entry.active = false;
    u.entry.rejectLevel = level || (prevStatus === 'first_ok' ? 'final' : 'first');
    u.entry.rejectedAt = Date.now();
    /* [FIX BM-006] 修复：原入驻驳回不退费。已支付入驻费且未退款时退回 BalanceStore。
       入驻不产生冻结，驳回只需退入驻费。 */
    if (!u.entry.feeRefunded) {
      var entryFee = Math.round((u.entry.fee || 0) * 100) / 100;
      if (entryFee > 0) {
        try {
          if (window.BalanceStore) {
            BalanceStore.refund(entryFee, '入驻驳回退款', { method: 'balance' });
            var bsE = BalanceStore.read();
            if (u.balance) { u.balance.balance = bsE.balance; u.balance.frozen = bsE.frozen; }
          } else if (u.balance) {
            u.balance.balance = Math.round((u.balance.balance + entryFee) * 100) / 100;
          }
        } catch (eEntryRef) { console.warn('entryReject fee refund error', eEntryRef); }
        u.entry.feeRefunded = true;
      }
    }
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    var act = level === 'final' ? '入驻终审驳回' : (level === 'first' ? '入驻初审驳回' : '入驻驳回');
    audit(act, '入驻审核', u.name, entryLabel(type) + '：' + (note || ''));
    return u;
  }
  /* ===== App 端 → 后台：认证申请（app↔后台连通） =====
     realname：二要素+活体自动核验即时通过；enterprise/qual：入后台认证审核队列（pending，由后台通过/驳回）
     权威写用户表并同步当前账号快照；fee 非 0 时从用户余额扣减 */
  /* [FIX BM-001/BM-002/BM-005/BM-009] authApply 新增第 4 参 payMethod：
     'balance'|'wechat'|'alipay'|'corp'。企业认证收费统一经 BalanceStore.consume 扣减并写 logs，
     logs.method 记录所选方式；非余额通道标注"模拟支付"。选对公转账(corp)不扣款，生成 CorpPay 待审记录。 */
  function authApply(type, payload, fee, payMethod) {
    if (isClosing()) return { error: '账号注销审核中，暂不可提交认证资料' };
    payload = payload || {};
    var u = current();
    if (!u) return { error: '未登录' };
    if (!u.auth) u.auth = {};
    var t = Date.now();
    if (type === 'realname') {
      var idNo = payload.idNo || '';
      u.auth.realname = { ok: true, ts: t, name: payload.name || u.name,
        idMask: idNo ? (idNo.slice(0, 4) + '**********' + idNo.slice(-4)) : '',
        mobile: payload.mobile || '', auto: true };
    } else if (type === 'enterprise') {
      if (u.auth.enterprise && u.auth.enterprise.ok) return { error: '已通过企业认证，无需重复提交' };
      /* 驳回后重新提交不重复收取认证费（审核通过前仅收一次） */
      var paidBefore = u.auth.enterprise && u.auth.enterprise.fee && !u.auth.enterprise.ok && !u.auth.enterprise.feeRefunded;
      var charge = paidBefore ? 0 : (fee || 0);
      payMethod = payMethod || (payload.payMethod || 'balance');
      /* [FIX BM-009] 余额判断统一用 BalanceStore.available()（=balance-frozen），排除冻结资金 */
      if (charge && payMethod !== 'corp' && window.BalanceStore && BalanceStore.available() < charge) {
        return { error: '余额不足，请先充值后再支付认证费' };
      }
      u.auth.enterprise = { ok: false, expireAt: 0, status: 'pending', submittedAt: t,
        co: payload.co || '', code: payload.code || '', legal: payload.legal || '',
        shortName: payload.shortName || '', nameBasis: payload.nameBasis || '', nameProof: payload.nameProof || [],
        contactName: payload.contactName || '', contactPhone: payload.contactPhone || '',
        registeredAddress: payload.registeredAddress || '', address: payload.address || '',
        businessLicense: payload.businessLicense || '营业执照（已上传）',
        authLetter: payload.authLetter || null,
        fee: (u.auth.enterprise && u.auth.enterprise.fee) || fee || 0, note: '', resubmit: !!paidBefore,
        payMethod: payMethod };
      if (charge) {
        if (payMethod === 'corp') {
          /* [FIX BM-002] 对公转账：不扣款，生成待审 CorpPay 记录，后台审批通过后入账/扣费 */
          try {
            if (window.CorpPay) {
              var corpRec = CorpPay.create({
                amount: charge, status: 'pending', bizType: 'enterprise_cert', uid: u.id,
                remark: '企业认证服务费 · ' + (payload.co || u.name),
                appliedAt: t
              });
              u.auth.enterprise.corpPayId = corpRec.id;
            }
          } catch (eCorp) { console.warn('enterprise corp pay create error', eCorp); }
          u.auth.enterprise.awaitingCorp = true;
        } else {
          /* [FIX BM-001/BM-005] 统一走 BalanceStore.consume 扣减并写 logs；非余额通道标注模拟支付 */
          var simMark = (payMethod === 'wechat' || payMethod === 'alipay') ? '(模拟支付)' : '';
          var r = null;
          if (window.BalanceStore) {
            r = BalanceStore.consume(charge, 'certification', { method: payMethod, remark: '企业认证服务费' + simMark });
          } else if (u.balance) {
            u.balance.balance = Math.round((u.balance.balance - charge) * 100) / 100;
          }
          if (!r && window.BalanceStore) return { error: '余额不足，请先充值后再支付认证费' };
          /* 回写用户表 u.balance */
          try { if (window.BalanceStore) { var bs3 = BalanceStore.read(); u.balance = u.balance || {}; u.balance.balance = bs3.balance; u.balance.frozen = bs3.frozen; u.balance.totalIn = bs3.totalIn; } } catch (eSyncB) {}
        }
      }
    } else if (type === 'qual') {
      var certs = (payload.list || []).map(function (x) {
        return (typeof x === 'string') ? { name: x, no: '' } : x;
      });
      var q = { ok: false, status: 'pending', submittedAt: t,
        list: certs.map(function (x) { return x.name; }), certs: certs, note: '' };
      u.auth.qual = q;
      u.auth.personalQual = JSON.parse(JSON.stringify(q));
      /* v3.0：同步写入 personalEntry（持证个人入驻新结构，含 profile 占位） */
      if (!u.auth.personalEntry) u.auth.personalEntry = { ok: false, status: '', note: '', submittedAt: 0, list: [], certs: [],
        profile: { basic: {}, education: [], work: [], project: [], skills: [], jobIntent: {}, intro: '', resumeFile: '' } };
      u.auth.personalEntry.ok = false; u.auth.personalEntry.status = 'pending'; u.auth.personalEntry.note = '';
      u.auth.personalEntry.submittedAt = t; u.auth.personalEntry.list = q.list;
      u.auth.personalEntry.certs = certs;
    } else if (type === 'partner') {
      /* v3.0：独立合伙人申请（与企业入驻 partner 类型分离） */
      /* [Q3] 省代负责人，以及省代组织全部成员（owner 负责人 / admin 管理员 / member 普通成员）
         的线索与业绩已统一归集省代单盘，禁止另行申请独立合伙人。 */
      var _paBlocked = false;
      /* [Q3] 直读 localStorage 自包含判定（申请页未必加载 agent-store.js / orgs.js，
         不能依赖 window.AgentStore / window.OrgsStore 挂载）：
         ① 省代负责人：engchain-province-agents 中 uid 命中且 status active/suspended；
         ② 省代组织成员：engchain-orgs 中 province_agent 组织的 active 成员（owner/admin/member）。 */
      try {
        var _paList = JSON.parse(localStorage.getItem('engchain-province-agents') || '[]');
        for (var _pi = 0; _pi < _paList.length; _pi++) {
          if (_paList[_pi] && _paList[_pi].uid === u.id && (_paList[_pi].status === 'active' || _paList[_pi].status === 'suspended')) { _paBlocked = true; break; }
        }
      } catch (e) {}
      if (!_paBlocked) { try { var _b = (window.AgentStore && typeof window.AgentStore.bitsFor === 'function') ? window.AgentStore.bitsFor(u.id) : null; if (_b && _b.isProvinceAgent) _paBlocked = true; } catch (e) {} }
      if (!_paBlocked) {
        try {
          var _orgList = JSON.parse(localStorage.getItem('engchain-orgs') || '[]');
          for (var _oi = 0; _oi < _orgList.length; _oi++) {
            if ((_orgList[_oi].entryTypes || []).indexOf('province_agent') < 0) continue;
            var _ms = _orgList[_oi].members || [];
            for (var _mj = 0; _mj < _ms.length; _mj++) {
              if (_ms[_mj] && _ms[_mj].uid === u.id && _ms[_mj].status === 'active') { _paBlocked = true; break; }
            }
            if (_paBlocked) break;
          }
        } catch (e) {}
      }
      if (!_paBlocked) { try { if (window.OrgsStore && typeof window.OrgsStore.isProvinceAgentMember === 'function' && window.OrgsStore.isProvinceAgentMember(u.id)) _paBlocked = true; } catch (e) {} }
      if (_paBlocked) return { error: '省代团队成员的线索与业绩统一归集省代单盘，不可另行申请独立合伙人' };
      if (u.auth.partner && u.auth.partner.ok) return { error: '已通过独立合伙人认证，无需重复提交' };
      u.auth.partner = { ok: false, status: 'pending', note: '', submittedAt: t, approvedAt: 0,
        channel: payload.channel || [], intent: payload.intent || '',
        intro: payload.intro || '', experience: payload.experience || '', profitConfig: {} };
    } else return { error: '未知认证类型' };
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit(type === 'realname' ? '实名认证（自动核验）' : '提交认证申请', '认证审核', u.name,
      authLabel(type) + (type === 'realname' ? ' · 人脸与二要素核验通过' : ' · 待后台审核'));
    return { ok: true, pending: type !== 'realname', user: u };
  }
  /* 企业认证续费：已认证用户支付后即时延长一年 */
  function authRenew(fee) {
    var u = current();
    if (!u) return { error: '未登录' };
    if (!(u.auth && u.auth.enterprise && u.auth.enterprise.ok)) return { error: '请先完成企业认证' };
    if (fee && !(u.balance && u.balance.balance >= fee)) return { error: '余额不足，请先充值' };
    var base = Math.max(u.auth.enterprise.expireAt || 0, Date.now());
    u.auth.enterprise.expireAt = base + YEAR;
    u.auth.enterprise.renewedAt = Date.now();
    if (fee) {
      /* [FIX] 年审扣费统一走 BalanceStore.consume 扣减并写流水日志，不再直接减余额 */
      var renewRec = window.BalanceStore
        ? BalanceStore.consume(fee, 'renew', { method: 'balance', remark: '企业认证年审费' })
        : null;
      if (!renewRec) return { error: '余额不足，请先充值' };
      try { var bsRenew = BalanceStore.read(); u.balance = u.balance || {}; u.balance.balance = bsRenew.balance; u.balance.frozen = bsRenew.frozen; u.balance.totalIn = bsRenew.totalIn; } catch (eRenew) {}
    }
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit('企业认证续费', '认证审核', u.name, '有效期至 ' + new Date(u.auth.enterprise.expireAt).toISOString().slice(0, 10));
    return { ok: true, expireAt: u.auth.enterprise.expireAt };
  }
  /* 个人资料 · 所在地区当前生效值（企业认证 region 优先，回退个人入驻基础信息 location） */
  function effectiveLocationOf(u) {
    var ent = (u.auth && u.auth.enterprise) || {};
    var basic = (u.auth && u.auth.personalEntry && u.auth.personalEntry.profile && u.auth.personalEntry.profile.basic) || {};
    return ent.region || basic.location || '';
  }
  /* 个人资料 · 所在地区变更：提交后台运营审核（pending；通过后写回正式地区，驳回保留原值） */
  function applyRegionChange(payload) {
    if (isClosing()) return { error: '账号注销审核中，暂不可修改地区' };
    var u = current();
    if (!u) return { error: '未登录' };
    if (!u.auth) u.auth = {};
    payload = payload || {};
    var t = Date.now();
    var prev = (u.auth.region && u.auth.region.status === 'pending') ? u.auth.region.location : effectiveLocationOf(u);
    u.auth.region = {
      ok: false, status: 'pending', submittedAt: t,
      province: payload.province || '', city: payload.city || '', district: payload.district || '',
      location: payload.location || '', prevLocation: prev,
      reviewedAt: 0, reviewer: '', note: '', rejectReason: ''
    };
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit('提交地区变更', '认证审核', u.name, '地区：' + (prev || '未设置') + ' → ' + (payload.location || '') + ' · 待后台审核');
    return { ok: true, pending: true, region: u.auth.region };
  }
  /* App 端 → 后台：入驻申请（三类统一进入后台两级审核队列；partner 免费审核制）。
     入驻为一次性按次收费，无年度订阅/按年续费；cycle 仅作兼容位，恒为 once。 */
  function entryApply(type, payload, fee, payMethod) {
    if (isClosing()) return { error: '账号注销审核中，暂不可提交入驻申请' };
    payload = payload || {};
    var u = current();
    if (!u) return { error: '未登录' };
    if (u.entry && (u.entry.status === 'pending' || u.entry.status === 'first_ok')) return { error: '已有入驻申请正在审核中' };
    /* [单选·一生一单] 企业入驻大类（建筑 construction / 服务商 agency）同一主体只可持有一个，
       已生效入驻后不可重复申请或更换类型；独立合伙人 partner 与企业线并行叠加，不受此限制。 */
    if ((type === 'construction' || type === 'agency') &&
        u.entry && u.entry.active && u.entry.status === 'active' &&
        (u.entry.type === 'construction' || u.entry.type === 'agency')) {
      return { error: '已完成' + entryLabel(u.entry.type) + '入驻，企业入驻类型一生一单，不可重复申请或更换' };
    }
    var method = payMethod || 'balance';
    var t = Date.now();
    /* [FIX BM-009] 余额判断统一用 BalanceStore.available()（=balance-frozen），排除冻结资金；仅余额方式校验足额 */
    if (fee && window.BalanceStore) {
      if (method === 'balance') {
        if (BalanceStore.available() < fee) return { error: '余额不足，请先充值后再支付入驻费' };
        /* [FIX BM-008] 入驻费经 BalanceStore.consume 扣减并写 logs type='entry' */
        var consumeR = BalanceStore.consume(fee, 'entry', { method: 'balance', remark: '入驻费 · ' + entryLabel(type) });
        if (!consumeR) return { error: '余额不足，请先充值后再支付入驻费' };
      } else {
        /* 微信/支付宝为保底方式，不校验余额；写人民币模拟流水，不计积分账本 */
        var es = BalanceStore.read();
        es.balance = Math.round((es.balance - fee) * 100) / 100;
        es.logs.unshift({ type: 'entry_sim_pay', amount: -fee, method: method, reason: '入驻费（模拟）· ' + entryLabel(type), ts: Date.now() });
        es.logs.unshift({ type: 'platform_income', amount: fee, method: method, reason: '入驻费平台收入（模拟）', ts: Date.now() });
        BalanceStore.write(es);
      }
      var bsE2 = BalanceStore.read();
      u.balance = u.balance || {}; u.balance.balance = bsE2.balance; u.balance.frozen = bsE2.frozen; u.balance.totalIn = bsE2.totalIn;
    } else if (fee && u.balance) {
      u.balance.balance = Math.round((u.balance.balance - fee) * 100) / 100;
    }
    /* [单选·一生一单] 入驻大类不累积历史类型：本次申请即唯一类型，驳回重提亦覆盖，不再保留并行/旧类。 */
    var types = [type];
    /* 企业多标签分类：保留历史 entTypes，并入本次提交；去重并剔除非法编码 */
    var prevEnt = (u.entry && u.entry.entTypes) ? u.entry.entTypes.slice() : [];
    var payloadEnt = Array.isArray(payload.entTypes) ? payload.entTypes : [];
    var entTypes = prevEnt.concat(payloadEnt);
    if (window.ENTERPRISE_TAXONOMY) entTypes = window.ENTERPRISE_TAXONOMY.normalizeEntTypes(entTypes);
    else {
      var seenEnt = {};
      entTypes = entTypes.filter(function (it) { if (!it || !it.l1) return false; var k = it.l1 + '|' + (it.l2 || '') + '|' + (it.l3 || ''); if (seenEnt[k]) return false; seenEnt[k] = true; return true; });
    }
    u.entry = { type: type, types: types, entTypes: entTypes, orderId: null, status: 'pending', active: false,
      paidAt: (type === 'partner') ? 0 : t, fee: fee || 0,
      contact: payload.contact || '', tel: payload.tel || '', scope: payload.scope || '',
      industry: payload.industry || '',
      controller: payload.controller || { name: '', title: '', shareRatio: '', phone: '', wechat: '' },
      qualifications: payload.qualifications || [],
      intro: payload.intro || { founded: '', capital: '', staffSize: '', desc: '' },
      cases: payload.cases || [],
      address: payload.address || { province: '', city: '', district: '', detail: '' },
      website: payload.website || '', attachments: payload.attachments || [],
      /* 入驻一次性按次收费，无年度订阅；cycle 仅兼容位，恒为 once */
      cycle: 'once',
      submittedAt: t, note: '' };
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit('提交入驻申请', '入驻审核', u.name, entryLabel(type) + (fee ? ' · 入驻费 ¥' + fee : ' · 后台审核制'));
    return { ok: true, entry: u.entry };
  }
  /* [FIX BM-033] 封禁时冻结全部可用余额并写 logs，解封时恢复；
     isBanned(uid) 供前台数据层门控查询。 */
  function isBanned(uid) {
    var u = byId(uid);
    return !!(u && u.banned);
  }
  function toggleBan(id) {
    var u = byId(id); if (!u || u.status === 'guest') return null;
    u.banned = !u.banned;
    try {
      if (window.BalanceStore) {
        if (u.banned) {
          var availNow = BalanceStore.available();
          if (availNow > 0) {
            var bsB = BalanceStore.read();
            bsB.frozen = Math.round((bsB.frozen + availNow) * 100) / 100;
            bsB.logs.unshift({ type: 'freeze', amount: -availNow, method: 'ban', reason: '风控封禁 · 全额冻结', ts: Date.now() });
            BalanceStore.write(bsB);
          }
        } else {
          /* 解封：将封禁期间冻结的可用部分解冻（保守地解冻当前 frozen 中非提现占用的部分，
             原型单钱包：直接将全部 frozen 释放回可用） */
          var bsU = BalanceStore.read();
          if (bsU.frozen > 0) {
            bsU.logs.unshift({ type: 'unfreeze', amount: bsU.frozen, method: 'ban', reason: '解除封禁 · 解冻冻结资金', ts: Date.now() });
            bsU.frozen = 0;
            BalanceStore.write(bsU);
          }
        }
        if (current() && current().id === u.id) {
          var bsSync = BalanceStore.read();
          u.balance = u.balance || {}; u.balance.balance = bsSync.balance; u.balance.frozen = bsSync.frozen; u.balance.totalIn = bsSync.totalIn;
        }
      }
    } catch (eBan) { console.warn('toggleBan balance error', eBan); }
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    audit(u.banned ? '封禁账号' : '解除封禁', '用户管理', u.name, u.banned ? '已封禁 · 资金冻结' : '已解锁 · 资金解冻');
    return u;
  }
  function loadEntryFees() { var c = _cacheGet('entryFees'); if (c !== undefined) return c; var a = []; try { a = JSON.parse(LS.getItem(ENTRYFEE_KEY) || '[]'); } catch (e) {} var r = Array.isArray(a) ? a : []; _cacheSet('entryFees', r); return r; }


  function stats() {
    var users = loadUsers();
    var resident = 0, enterprise = 0, realname = 0, i;
    for (i = 0; i < users.length; i++) {
      if (users[i].entry && users[i].entry.active && users[i].entry.status === 'active') resident++;
      if (users[i].auth && users[i].auth.enterprise && users[i].auth.enterprise.ok) enterprise++;
      if (users[i].auth && users[i].auth.realname && users[i].auth.realname.ok) realname++;
    }
    var corp = (window.CorpPay ? CorpPay.list() : []);
    var corpPending = 0;
    for (i = 0; i < corp.length; i++) if (corp[i].status === 'pending' || corp[i].status === 'submitted') corpPending++;
  
  return {
      users: Math.max(0, users.length - 1),   /* 游客不计注册 */
      realname: realname, enterprise: enterprise, resident: resident,
      corpPending: corpPending, feeTotal: 0, feeCount: 0   /* 平台不抽佣，交易类手续费恒为 0 */
    };
  }

  /* ---- 供需内容审核 Store（Phase 2 运营中心 · 供需管理） ----
     基线：9 类供需演示条目；状态机：pending(待审核)→on(上架)/rejected(已驳回)；on↔off(下架)
     后台审核动作写回本层并广播 engchain:supply，App 供需列表可监听同步。 */
  var SUPPLY_KEY = 'engchain-supply';
  function seedSupply() {
    var t = function (d) { return new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); };
    return [
      { id:'SU001', cat:'材料', dir:'demand', title:'成都天府新区商业综合体 急需商品混凝土 C30/C40', company:'四川中建建设有限公司', location:'成都·天府新区', amount:'¥1,350,000', publisher:'u1', status:'on', ts:t(1), note:'' },
      { id:'SU002', cat:'材料', dir:'supply', title:'供应 P.O42.5 散装水泥/商品砂浆 厂家直发 成都仓', company:'成都宏建建材供应有限公司', location:'成都·双流', amount:'¥860,000', publisher:'u3', status:'on', ts:t(2), note:'' },
      { id:'SU003', cat:'设备', dir:'demand', title:'重庆江津 河道治理工程 急租 塔吊 QTZ63', company:'重庆江津水利工程有限公司', location:'重庆·江津', amount:'¥420,000', publisher:'u5', status:'pending', ts:t(0), note:'' },
      { id:'SU004', cat:'设备', dir:'supply', title:'供应 塔吊/施工电梯 整机租赁 成都辐射西南', company:'成都宏远机械租赁有限公司', location:'成都·高新区', amount:'¥260,000', publisher:'u1', status:'on', ts:t(3), note:'' },
      { id:'SU005', cat:'劳务', dir:'demand', title:'贵阳乌当区老旧小区改造 防水项目分包', company:'贵阳乌当建设有限公司', location:'贵阳·乌当', amount:'¥180,000', publisher:'u3', status:'pending', ts:t(0), note:'' },
      { id:'SU006', cat:'劳务', dir:'supply', title:'供应 钢筋工/木工/混凝土工 劳务班组 可进场', company:'四川宏泰劳务分包有限公司', location:'成都·青白江', amount:'按工日', publisher:'u1', status:'on', ts:t(2), note:'' },
      { id:'SU007', cat:'资质招商', dir:'supply', title:'大型公建 EPC 联合体联营 寻求设计+施工伙伴', company:'中建西南建筑设计院', location:'成都·锦江', amount:'面议', publisher:'u3', status:'on', ts:t(4), note:'' },
      { id:'SU008', cat:'劳务', dir:'demand', title:'市政道路项目 劳务分包合作 长期稳定需求', company:'成都温江市政工程有限公司', location:'成都·温江', amount:'¥950,000', publisher:'u5', status:'pending', ts:t(0), note:'' },
      { id:'SU009', cat:'服务商', dir:'supply', title:'建筑资质升级代办 施工总承包二升一 全程服务', company:'四川蓉信工程服务有限公司', location:'成都·高新', amount:'¥68,000', publisher:'u2', status:'on', ts:t(1), note:'' },
      { id:'SU010', cat:'服务商', dir:'supply', title:'安许代办/资质分立 西南区域 承诺制办理', company:'四川中天企业管理咨询有限公司', location:'成都·武侯', amount:'¥25,000', publisher:'u2', status:'rejected', ts:t(6), note:'材料真实性存疑，请补充安许有效期证明' },
      { id:'SU011', cat:'资质招商', dir:'supply', title:'电力工程施工总承包一级 寻分公司合作', company:'贵州黔电电力工程有限公司', location:'贵阳·观山湖', amount:'10-30万/年', publisher:'u1', status:'on', ts:t(2), note:'' },
      { id:'SU012', cat:'资质招商', dir:'supply', title:'建筑工程施工总承包一级 联营/分公司合作', company:'四川宏图建设集团有限公司', location:'成都·青羊', amount:'面议', publisher:'u3', status:'on', ts:t(5), note:'' },
      { id:'SU013', cat:'建企买卖', dir:'supply', title:'公路工程施工总承包二级 建企整体转让', company:'四川蜀通路桥工程有限公司', location:'成都·双流', amount:'¥580,000', publisher:'u1', status:'on', ts:t(3), note:'' },
      { id:'SU014', cat:'建企买卖', dir:'demand', title:'收购 水利水电施工总承包三级 带安许 川内', company:'成都成华投资有限公司', location:'成都·成华', amount:'¥300,000', publisher:'u5', status:'pending', ts:t(0), note:'' },
      { id:'SU015', cat:'招聘', dir:'demand', title:'招聘 一级注册建造师（建筑工程） 成都 全职', company:'四川宏达建设有限公司', location:'成都·高新', amount:'薪资面议', publisher:'u1', status:'on', ts:t(1), note:'' },
      { id:'SU016', cat:'求职', dir:'supply', title:'一级注册建造师（建筑+市政双证） 寻求全职/顾问', company:'张×（个人）', location:'成都', amount:'面议', publisher:'u4', status:'on', ts:t(2), note:'' },
      { id:'SU017', cat:'材料', dir:'demand', title:'西安浐灞项目 急需 级配碎石/砂石料 采购询价', company:'西安浐灞建设集团有限公司', location:'西安·浐灞', amount:'¥750,000', publisher:'u5', status:'pending', ts:t(0), note:'' },
      { id:'SU018', cat:'设备', dir:'supply', title:'供应 挖掘机/装载机 台班出租 带司机', company:'成都新都工程机械有限公司', location:'成都·新都', amount:'按台班', publisher:'u1', status:'off', ts:t(8), note:'季节性调整下架' },
      { id:'SU019', cat:'劳务', dir:'supply', title:'供应 水电安装班组 持证上岗 可全国进场', company:'四川金牛水电安装有限公司', location:'成都·金牛', amount:'按工日', publisher:'u3', status:'on', ts:t(1), note:'' },
      { id:'SU020', cat:'资质招商', dir:'supply', title:'建材供应链招商加盟 区域独家授权', company:'成都龙泉供应链管理有限公司', location:'成都·龙泉驿', amount:'¥120,000', publisher:'u8', status:'pending', ts:t(0), note:'' },
      { id:'SU021', cat:'服务商', dir:'supply', title:'工商注册/变更 建筑类公司 加急代办', company:'成都锦程企业管理服务有限公司', location:'成都·锦江', amount:'¥8,800', publisher:'u2', status:'on', ts:t(2), note:'' },
      { id:'SU022', cat:'资质招商', dir:'supply', title:'水利水电施工总承包二级 资质联营合作', company:'绵阳涪城水利水电工程有限公司', location:'绵阳·涪城', amount:'面议', publisher:'u3', status:'on', ts:t(4), note:'' },
      { id:'SU023', cat:'建企买卖', dir:'supply', title:'机电安装专业承包一级 带安许 转让', company:'德阳旌阳机电安装有限公司', location:'德阳·旌阳', amount:'¥420,000', publisher:'u1', status:'off', ts:t(9), note:'资料更新中，暂下架' },
      { id:'SU024', cat:'求职', dir:'supply', title:'一级造价工程师 10 年经验 全职/项目制', company:'李×（个人）', location:'成都·天府新区', amount:'面议', publisher:'u4', status:'pending', ts:t(0), note:'' },
      { id:'SU025', cat:'运输', dir:'demand', title:'成都双流物流园项目 需 混凝土罐车 6 台 租赁或承包均可', company:'成都双流物流园区建设有限公司', location:'成都·双流', amount:'按台班', publisher:'u5', status:'pending', ts:t(0), note:'' },
      { id:'SU026', cat:'运输', dir:'supply', title:'供应 砂石/土方运输车队 自有车辆 全国调度 可开票', company:'四川新津运输服务有限公司', location:'成都·新津', amount:'按车次', publisher:'u1', status:'on', ts:t(3), note:'' },
      { id:'SU027', cat:'资质招商', dir:'demand', title:'寻 建筑工程施工总承包一级 分公司加盟/项目合作', company:'成都武侯工程项目管理有限公司', location:'成都·武侯', amount:'面议', publisher:'u3', status:'pending', ts:t(0), note:'' },
      { id:'SU028', cat:'服务商', dir:'demand', title:'需 建筑资质新办/安许代办 服务商 川内企业', company:'成都青羊建设工程有限公司', location:'成都·青羊', amount:'面议', publisher:'u5', status:'pending', ts:t(0), note:'' },
      { id:'SU029', cat:'材料', dir:'supply', title:'供应 预拌砂浆/加气砌块 厂家直供 成都周边配送', company:'成都锦城建材有限公司', location:'成都·龙泉', amount:'¥96,000', publisher:'u1', status:'rejected', ts:t(7), note:'报价材料不完整，请补充产品规格与供货周期后重新提交' }
    ];
  }
  /* 演示池版本：seed 内容更新时递增，旧 localStorage 数据按 id 去重合并新条目（不覆盖用户发布） */
  var SEED_SUPPLY_V = 'v7';
  /* cat + dir → 定位键兜底（种子 thin 池无 bizKey/detailLevel，按注册表补，不臆造专属块） */
  var SEED_CAT_MAP = {
    '材料':   { supply: { typeKey: 'material-supply', bizKey: 'material', detailLevel: 'detail' }, demand: { typeKey: 'material-demand', bizKey: 'material', detailLevel: 'brief' } },
    '劳务':   { supply: { typeKey: 'labor-supply', bizKey: 'labor', detailLevel: 'detail' }, demand: { typeKey: 'labor-demand', bizKey: 'labor', detailLevel: 'brief' } },
    '设备':   { supply: { typeKey: 'equipment-supply', bizKey: 'equipment', detailLevel: 'detail' }, demand: { typeKey: 'equipment-demand', bizKey: 'equipment', detailLevel: 'brief' } },
    '运输':   { supply: { typeKey: 'transport-supply', bizKey: 'transport', detailLevel: 'detail' }, demand: { typeKey: 'transport-demand', bizKey: 'transport', detailLevel: 'brief' } },
    '资质招商': { supply: { typeKey: 'franchise-supply', bizKey: 'franchise', detailLevel: 'detail' }, demand: { typeKey: 'franchise-demand', bizKey: 'franchise', detailLevel: 'brief' } },
    '建企买卖': { supply: { typeKey: 'trade-supply', bizKey: 'trade', detailLevel: 'detail' }, demand: { typeKey: 'trade-demand', bizKey: 'trade', detailLevel: 'brief' } },
    '招聘':   { demand: { typeKey: 'personnel-demand', bizKey: 'personnel', detailLevel: 'detail' } },
    '服务商': { supply: { typeKey: 'agency-supply', bizKey: 'agency', detailLevel: 'detail' }, demand: { typeKey: 'agency-demand', bizKey: 'agency', detailLevel: 'brief' } },
    '求职':   { demand: { typeKey: 'talent-supply', bizKey: 'talent', detailLevel: 'brief' } },
    '资金投资': { supply: { typeKey: 'investment-supply', bizKey: 'investment', detailLevel: 'detail' }, demand: { typeKey: 'investment-demand', bizKey: 'investment', detailLevel: 'brief' } }
  };
  function cleanPlaceholder(s) { return String(s == null ? '' : s).split('××').join(''); }
  function mergeSeed(items) {
    var seed = seedSupply();
    var have = {};
    (items || []).forEach(function (x) { have[x.id] = 1; });
    var out = (items || []).slice();
    seed.forEach(function (x) {
      if (have[x.id]) return;
      var st = x.status;
      if (st === 'on') st = 'active';
      else if (st === 'pending') st = 'pending_review';
      var role = x.dir === 'supply' ? 'supply' : (x.dir === 'demand' ? 'demand' : '');
      var backfill = (SEED_CAT_MAP[x.cat] && SEED_CAT_MAP[x.cat][role]) || {};
      out.push(Object.assign({}, x, {
        status: st,
        role: role,
        cat: x.cat,
        typeKey: backfill.typeKey || '',
        bizKey: backfill.bizKey || '',
        detailLevel: backfill.detailLevel || '',
        source: x.source || 'migrated_publish'
      }, {
        /* 清除历史占位符 ××（P1-04），不写假公司名 */
        company: cleanPlaceholder(x.company),
        note: cleanPlaceholder(x.note)
      }));
    });
    return out;
  }
  function loadSupply() {
    /* L1：统一从 SupplyStore（engchain-supply {items:[]}）读取，兼容旧数组格式；空时自动 seed（resetAll 后恢复） */
    if (window.SupplyStore) {
      var items = SupplyStore.read().items || [];
      var cur = LS.getItem('engchain-seed-v');
      if (!items.length || cur !== SEED_SUPPLY_V) {
        items = mergeSeed(items);
        var s2 = SupplyStore.read(); s2.items = items; SupplyStore.write(s2);
        try { LS.setItem('engchain-seed-v', SEED_SUPPLY_V); } catch (e) {}
      }
      return items;
    }
    var a = [];
    try {
      var raw = JSON.parse(LS.getItem(SUPPLY_KEY) || 'null');
      a = Array.isArray(raw) ? raw : (raw && raw.items ? raw.items : []);
    } catch (e) { a = []; }
    return Array.isArray(a) ? a : [];
  }
  /* 确保 SupplyStore 有种子数据（resetAll 清除后自动恢复；首次加载为空时 seed） */
  (function ensureSupplySeed() {
    if (!window.SupplyStore) return;
    var s = SupplyStore.read();
    var cur = LS.getItem('engchain-seed-v');
    if (!s.items || !s.items.length || cur !== SEED_SUPPLY_V) {
      s.items = mergeSeed(s.items || []);
      SupplyStore.write(s);
      try { LS.setItem('engchain-seed-v', SEED_SUPPLY_V); } catch (e) {}
    }
  })();
  function saveSupply(a) {
    if (window.SupplyStore) { var s = SupplyStore.read(); s.items = a; SupplyStore.write(s); return a; }
    try { LS.setItem(SUPPLY_KEY, JSON.stringify(a)); } catch (e) {}
    return a;
  }
  function supplyAudit(id, action, note) {
    if (!window.SupplyStore) return null;
    var it = SupplyStore.byId(id);
    if (!it) return null;
    var s = SupplyStore.read();
    s.items.forEach(function (x) {
      if (x.id === id) {
        if (action === 'approve' || action === 'on') x.status = 'active';
        else if (action === 'reject') { x.status = 'rejected'; x.note = note || '内容不符合发布规范'; }
        else if (action === 'off') { x.status = 'off'; x.note = note || '主动下架'; }
        x.auditTs = Date.now();
      }
    });
    SupplyStore.write(s);
    var updated = SupplyStore.byId(id);
    window.dispatchEvent(new CustomEvent('engchain:supply', { detail: { id: id, status: updated ? updated.status : it.status } }));
    return updated;
  }

  /* ---- L1 统一供需发布/审核 API（publish/* → DataBus → SupplyStore → 后台审核 → App 可见） ---- */
  function publishSupply(payload) {
    if (isClosing()) return { error: '账号注销审核中，暂不可发布供求' };
    if (!window.SupplyStore) return null;
    /* [身份对齐 2026-12-05] 类型闸口：身份 × 会员等级 → 可发类型集合，越权拦截。 */
    var _idy = (typeof window.deriveIdentity === 'function') ? window.deriveIdentity() : {};
    var _typeKey = (payload && (payload.typeKey || payload.pubType)) || '';
    if (window.publishGate && typeof window.publishGate.canPublishType === 'function'
        && !window.publishGate.canPublishType(_idy, _typeKey)) {
      var _br = window.publishGate.blockReason(_idy, _typeKey);
      return { error: _br.reason };
    }
    /* [三维矩阵] 详细类八子类型身份/会员/分销矩阵校验（替代旧经营范围），越权拦截 */
    if (window.canPublishType && typeof window.canPublishType === 'function') {
      var _mc = window.canPublishType(_typeKey, { identity: _idy });
      if (!_mc.ok) return { error: _mc.reason };
    }
    /* 每订阅月发布条数校验：全类型合计，T0=首次实名通过、30天订阅月切分，周期到期清零不结转；草稿/在售不限。
       月定额 = 身份基线 + 会员加成 + 按条加量额度（相加）；-1 为不限；按条加量批次额度并入本周期。 */
    if (window.OpsStore && typeof window.OpsStore.canPublishToday === 'function') {
      var chk = window.OpsStore.canPublishToday();
      if (!chk.ok) {
        return { error: '本订阅月发布已达 ' + chk.limit + ' 条上限，下一订阅月恢复；可在会员中心购买按条加量提升本周期额度。' };
      }
    }
    var item = payload || {};
    /* 入口信封透传兜底：typeKey/pubType 互为缺省（权威补齐在发布页），不臆造其他定位键 */
    if (!item.typeKey) item.typeKey = item.pubType || '';
    if (!item.pubType) item.pubType = item.typeKey || '';
    var saved = SupplyStore.add(item);
    audit('发布供需', '运营', '供需管理', saved.title + '（待审核）');
    if (window.OpsStore && typeof window.OpsStore.consumeDailyPublish === 'function') {
      window.OpsStore.consumeDailyPublish();
    }
    return saved;
  }
  function supplyApprove(id) {
    if (!window.SupplyStore) return;
    SupplyStore.approve(id);
    audit('供需上架', '运营', '供需管理', id);
    window.dispatchEvent(new CustomEvent('engchain:supply', { detail: { id: id, status: 'active' } }));
  }
  function supplyReject(id, note) {
    if (!window.SupplyStore) return;
    SupplyStore.reject(id, note);
    audit('供需驳回', '运营', '供需管理', id + ': ' + note);
    window.dispatchEvent(new CustomEvent('engchain:supply', { detail: { id: id, status: 'rejected' } }));
  }
  function supplyList(status) {
    if (!window.SupplyStore) return [];
    if (status === 'active') return SupplyStore.listActive();
    if (status === 'pending') return SupplyStore.listPending();
    return SupplyStore.read().items || [];
  }

  /* ---- [分片D P0-05] 统一目录聚合 / 统一查找链 ----
     getListing({scope,ownerId,includePending})：
       MOCK.catalog ∪ SupplyStore.listActive() ∪ 本人 listMinePending() ∪ PublishStore 正式项，
       按 id/sourceId 去重；输出经 normalizeRecord 补定位键，不改原对象。
       scope='mine'（或 includePending=true）才并入本人 pending_review；他人视角只看 active。 */
  function getListing(opts) {
    opts = opts || {};
    var out = [], seen = {};
    function push(r) {
      if (!r) return;
      var k = String(r.id);
      if (!k || seen[k]) return;
      seen[k] = 1;
      out.push(normalizeRecord(r));
    }
    if (window.MOCK && MOCK.catalog) (MOCK.catalog || []).forEach(push);
    if (window.SupplyStore && SupplyStore.listActive) (SupplyStore.listActive() || []).forEach(push);
    if (opts.scope === 'mine' || opts.includePending) {
      if (window.SupplyStore && SupplyStore.listMinePending) (SupplyStore.listMinePending(opts.ownerId) || []).forEach(push);
    }
    if (window.PublishStore) {
      var recs = (PublishStore.get() && PublishStore.get().records) || [];
      recs.forEach(function (r) {
        if (r.sourceId != null && window.MOCK && MOCK.listingById) {
          var src = MOCK.listingById(r.sourceId);
          if (src) { push(src); return; }
        }
        push(r);
      });
    }
    return out;
  }

  /* getRecord(id)：MOCK.listingById → SupplyStore.byId → PublishStore.getRecordById；
     PublishStore 项若 sourceId 命中 MOCK 目录则回丰富目录记录（保留专属块，不强制 publish 降级）；
     未命中返回 null。 */
  function getRecord(id) {
    if (id == null) return null;
    var r = (window.MOCK && MOCK.listingById) ? MOCK.listingById(id) : null;
    if (r) return normalizeRecord(r);
    if (window.SupplyStore && SupplyStore.byId) { r = SupplyStore.byId(id); if (r) return normalizeRecord(r); }
    if (window.PublishStore && PublishStore.getRecordById) {
      r = PublishStore.getRecordById(id);
      if (r) {
        var src = (r.sourceId != null && window.MOCK && MOCK.listingById) ? MOCK.listingById(r.sourceId) : null;
        return normalizeRecord(src || r);
      }
    }
    return null;
  }

  /* ---- 订单生命周期 Store（Phase 2 运营中心 · 订单管理） ----
     类型：供方承接 / 需求匹配 / 服务商撮合 / 建企买卖 / 资质招商
     状态机：pending(待支付)→serving(服务中)→await_accept(待验收)→settled(已结算)；→cancelled(已取消)
     平台不抽佣、不做里程碑结算与资金托管：订单只记录金额与状态，不派生费率、手续费与分期节点。 */
  var ORDERS_KEY = 'engchain-orders';
  function seedOrders() {
    var t = function (d) { return new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); };
    function mk(id, type, title, amount, owner, counterparty, counterpartyId, status, day, ms, supplyId) {
      var milestones = [], fee = 0, rate = 0;
      return { id:id, type:type, title:title, amount:amount, owner:owner, payer:owner, counterparty:counterparty, counterpartyId:counterpartyId || '',
               status:status, ts:t(day), milestones:milestones, fee:fee, rate:rate, note:'', supplyId: supplyId || '',
               contactPhone: '13' + String(80000000 + (id.charCodeAt(id.length-2) * 137 + id.charCodeAt(id.length-1) * 911) % 90000000).slice(0,9) };
    }
    /* 信息解锁单演示种子：三态（active / expired / terminated）+ 永久 / 7 天 TTL 覆盖 */
    function unlockSeed(id, supplyId, bizKey, detailLevel, title, counterparty, location, credits, status, day, ttlDays) {
      var createdAt = Date.now() - day * 864e5;
      return { id:id, type:'unlock', title:title, amount:0, owner:'u1', payer:'u1', counterparty:counterparty, counterpartyId:'',
               status:status, ts:t(day), milestones:[], fee:0, rate:0, note:'', supplyId:supplyId,
               srcTitle:title.replace(/^解锁 · /, ''), srcPath:'../supply/detail.html?id=' + supplyId, location:location,
               payMethod:'credit', payLabel:'积分解锁', credits:credits, contactPhone:'',
               createdAt:createdAt, paidAt:createdAt, detailLevel:detailLevel, ttlDays:ttlDays,
               expireAt: ttlDays > 0 ? createdAt + ttlDays * 864e5 : 0 };
    }
    return [
      mk('EN20260904001','supply','商品混凝土供应承接 · 天府新区综合体', 320000, 'u1', '四川中建建设有限公司', 'u2', 'settled', 1, true, '1001'),
      mk('EN20260903058','need','塔吊租赁需求匹配 · 重庆江津河道治理', 86000, 'u5', '成都宏远机械租赁有限公司', 'u1', 'serving', 2, true),
      mk('EN20260903021','agency','服务商撮合 · 资质升级代办（二升一）', 500000, 'u2', '四川宏图建设集团有限公司', 'u1', 'await_accept', 3, true),
      mk('EN20260902094','supply','劳务班组供应承接 · 贵阳旧改防水分包', 45200, 'u1', '贵阳乌当建设有限公司', 'u3', 'serving', 4, false, '1004'),
      mk('EN20260902012','need','砂石料采购匹配 · 西安浐灞项目', 12800, 'u5', '西安浐灞建设集团有限公司', 'u2', 'cancelled', 5, false),
      mk('EN20260901077','transfer','建企买卖 · 公路二级整体转让', 580000, 'u1', '四川蜀通路桥工程有限公司', 'u5', 'serving', 6, true),
      mk('EN20260901033','qual','资质招商 · 电力一级分公司合作', 200000, 'u1', '贵州黔电电力工程有限公司', 'u3', 'pending', 6, true),
      mk('EN20260831009','agency','服务商撮合 · 安许代办承诺制', 25000, 'u2', '四川中天企业管理咨询有限公司', 'u3', 'settled', 8, false),
      mk('EN20260831021','supply','水泥供应承接 · 成都双流仓', 96000, 'u3', '成都宏建建材供应有限公司', 'u1', 'serving', 8, true, '1009'),
      mk('EN20260830055','need','汽车吊租赁匹配 · 西安泾河项目', 54000, 'u5', '成都新都工程机械有限公司', 'u2', 'await_accept', 9, true),
      mk('EN20260830018','transfer','建企买卖 · 机电一级带安许转让', 420000, 'u1', '德阳旌阳机电安装有限公司', 'u5', 'pending', 9, true),
      mk('EN20260829003','qual','资质招商 · 水利二级联营合作', 0, 'u3', '绵阳涪城水利水电工程有限公司', 'u2', 'cancelled', 10, true),
      mk('EN20260828044','supply','水电班组承接 · 成都金牛项目', 61000, 'u3', '四川金牛水电安装有限公司', 'u1', 'serving', 11, true),
      mk('EN20260828007','agency','服务商撮合 · 工商注册加急代办', 8800, 'u2', '成都锦程企业管理服务有限公司', 'u5', 'settled', 11, false),
      mk('EN20260827019','need','防水分包匹配 · 西安浐灞旧改', 33200, 'u5', '陕西浐灞防水工程有限公司', 'u3', 'settled', 12, false),
      mk('EN20260827031','supply','塔吊整机租赁承接 · 成都辐射西南', 158000, 'u1', '四川宏图建设集团有限公司', 'u2', 'pending', 12, true, '1003'),
      /* 信息解锁单三态演示：active 永久 / active 7 天内 / expired 7 天已过期 / terminated 退款关闭 */
      unlockSeed('UN20261125001','1003','equipment','detail','解锁 · 盘扣式脚手架/钢管租赁 西南地区自有周转料','四川租赁有限公司','成都市·青白江', 60, 'active', 2, -1),
      unlockSeed('UN20261126002','1001','material','brief','解锁 · 天府新区商业综合体 商品混凝土采购需求','四川中建建设有限公司','成都市·天府新区', 120, 'active', 1, 7),
      unlockSeed('UN20261119003','talent1','talent','brief','解锁 · 一级注册建造师（建筑工程）求职简历','个人 · 一级注册建造师','四川成都', 200, 'active', 8, 7),
      unlockSeed('UN20261122004','1006','material','detail','解锁 · 珍珠岩保温板/保温砂浆 厂家直发','云南建材科技有限公司','昆明市·官渡', 90, 'refunded', 5, -1)
    ];
  }
  function loadOrders() {
    var _c = _cacheGet('orders'); if (_c !== undefined) return _c;
    var a = [];
    try {
      if (LS.getItem(ORDERS_KEY) === null) { a = seedOrders(); saveOrders(a); return a; }
      a = JSON.parse(LS.getItem(ORDERS_KEY) || '[]');
    } catch (e) { a = []; }
    var _r = Array.isArray(a) && a.length ? a : seedOrders(); _cacheSet('orders', _r); return _r;
  }
  function saveOrders(a) { try { LS.setItem(ORDERS_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('orders', a); return a; }
  /* [FEAT 购买记录] 新增订单——此前 saveOrders 只被「种子初始化 / 状态流转 / 节点推进」调用，
     没有任何创建入口，导致付费解锁等购买行为无单可查。这里补上唯一写入口。
     幂等：同一 user + 同一 supplyId + 5 秒内重复提交只保留一条（防双击重复下单）。 */
  function addOrder(payload) {
    if (isClosing()) return { error: '账号注销审核中，暂不可下单或支付' };
    var p = payload || {};
    var a = loadOrders();
    var now = Date.now();
    var sid = p.supplyId || '';
    for (var i = 0; i < a.length; i++) {
      var e = a[i];
      if (e && e.owner === p.owner && (e.supplyId || '') === sid && now - (e.createdAt || 0) < 5000) return e;
    }
    var d = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var id = 'UN' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + p2(Math.floor(Math.random() * 100));
    var _isUnlock = (p.type || 'unlock') === 'unlock';
    /* 信息解锁有效期快照：TTL 与 UnlockStore 同源；永久单 expireAt=0。
       detailLevel 缺省时按 supplyId 回查记录兜底。 */
    var _detailLevel = p.detailLevel || '';
    if (_isUnlock && !_detailLevel && sid && window.DataBus && DataBus.getRecord) {
      var _rec = null; try { _rec = DataBus.getRecord(sid); } catch (eR) { _rec = null; }
      if (_rec) _detailLevel = _rec.detailLevel || '';
    }
    var _ttl = unlockTtlDays(p.bizKey || '', _detailLevel);
    var it = {
      id: id,
      type: p.type || 'unlock',
      title: p.title || '',
      amount: Number(p.amount) || 0,
      owner: p.owner || '',
      /* 付款人：默认与下单人一致；后续若出现代付 / 企业代付，由写入口显式传入 */
      payer: p.payer || p.owner || '',
      counterparty: p.counterparty || '',
      counterpartyId: p.counterpartyId || '',
      /* 信息解锁单新口径默认 active（服务中）；撮合类订单沿用 settled 默认 */
      status: p.status || (_isUnlock ? 'active' : 'settled'),
      ts: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()),
      milestones: Array.isArray(p.milestones) ? p.milestones : [],
      fee: Number(p.fee) || 0,
      rate: Number(p.rate) || 0,
      note: p.note || '',
      /* 购买记录附加字段（解锁类）：来源信息 / 支付通道 / 消耗积分 / 回跳路径 */
      supplyId: sid,
      srcTitle: p.srcTitle || '',
      srcPath: p.srcPath || '',
      location: p.location || '',
      payMethod: p.payMethod || '',
      payLabel: p.payLabel || '',
      credits: Number(p.credits) || 0,
      createdAt: now,
      /* 信息解锁有效期：支付时间 / TTL 档位 / 过期时间戳（永久为 0） */
      paidAt: now,
      detailLevel: _detailLevel,
      ttlDays: _ttl,
      expireAt: _ttl > 0 ? now + _ttl * 864e5 : 0
    };
    a.unshift(it);
    saveOrders(a);
    window.dispatchEvent(new CustomEvent('engchain:orders', { detail: { id: it.id, created: true } }));
    return it;
  }
  /* 信息解锁有效期（天）：与 UnlockStore._ttlDays 同口径；-1 永久。
     talent 7 天；简要类（detailLevel=brief）7 天；其余永久。 */
  function unlockTtlDays(bizKey, detailLevel) {
    if (bizKey === 'talent') return 7;
    if (detailLevel === 'brief') return 7;
    return -1;
  }
  /* 信息解锁单三态归一化：active 服务中 / expired 已过期 / terminated 已终止。
     撮合类订单原样返回原状态。纯读判定，不落库；过期回写由调用方按需触发。 */
  function unlockOrderState(o) {
    if (!o) return 'active';
    if (o.type !== 'unlock') return o.status;
    var s = o.status;
    if (s === 'terminated' || s === 'refunded' || s === 'partial_refund' || s === 'cancelled') return 'terminated';
    var ttl = Number(o.ttlDays);
    var expAt = Number(o.expireAt) || 0;
    if (ttl > 0 && expAt && Date.now() > expAt) return 'expired';
    return 'active';
  }
  /* 平台不抽佣：保留同名接口供旧调用方读取，费率与手续费恒为 0、不产生里程碑节点 */
  function orderCalc(amount) {
    return { rate: 0, fee: 0, milestone: false, items: [] };
  }
  function orderTransition(id, next, patch) {
    var a = loadOrders(), i, it = null;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { it = a[i]; break; }
    if (!it) return null;
    var allow = { pending: ['serving','cancelled'], serving: ['await_accept','cancelled'], await_accept: ['settled','cancelled'], settled: [], cancelled: [] };
    var can = (allow[it.status] || []).indexOf(next) >= 0;
    if (!can) return { error: '非法状态迁移: ' + it.status + ' → ' + next };
    it.status = next;
    if (patch) for (var k in patch) if (patch.hasOwnProperty(k)) it[k] = patch[k];
    it.updatedAt = Date.now();
    saveOrders(a);
    window.dispatchEvent(new CustomEvent('engchain:orders', { detail: { id: id, status: it.status } }));
    return it;
  }
  /* [FEAT 退款结算] 退款结论落库（订单侧）：把订单置为 refunded 并写回退款元数据。
     资金侧由调用方按通道结算：余额 → BalanceStore.refund；微信/支付宝 → 渠道原路退回（演示仅标记）；
     积分 → CreditStore 退回（审核通过后）。 */
  function markOrderRefunded(id, patch) {
    var a = loadOrders(), i, it = null;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { it = a[i]; break; }
    if (!it) return null;
    it.status = 'refunded';
    it.refundAt = Date.now();
    if (patch) for (var k in patch) if (patch.hasOwnProperty(k)) it[k] = patch[k];
    saveOrders(a);
    window.dispatchEvent(new CustomEvent('engchain:orders', { detail: { id: id, status: it.status } }));
    return it;
  }
  /* 兼容旧调用方：平台不设节点结算，推进动作只做 serving → await_accept 的状态流转 */
  function orderAdvanceMilestone(id) {
    var it = orderTransition(id, 'await_accept');
    return it;
  }

  /* ---- 消息中心 Store（Phase 2 运营中心 · 消息中心） ----
     系统公告/消息发布 → 写回本层并广播 engchain:messages，App 消息入口可监听同步 */
  var MSG_KEY = 'engchain-messages';
  var MSG_SEED_VER_KEY = 'engchain-messages-seed-ver';
  var MSG_SEED_VER = 2;
  function seedMessages() {
    var t = function (d) { return new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); };
    return [
      { id:'MSG1004', type:'系统', title:'对公转账入账优化', body:'对公转账审批通过后将自动入账至钱包余额，无需手动确认。', target:'入驻企业', ts:t(2), action:{ label:'查看钱包', href:'../wallet/index.html' } },
      { id:'MSG1005', type:'资金', title:'购买名额到期未用，已退回余额', body:'您此前购买的信息置顶 / 定向推送 / 按条加量名额到期后仍有未使用次数，未用部分已自动退回钱包余额，可在收支明细查看。', target:'全部用户', ts:t(1), action:{ label:'查看钱包', href:'../wallet/index.html' } },
      { id:'MSG1003', type:'风控', title:'防跳单治理规则提醒', body:'平台将对线下跳单行为实施警告、禁聊、罚款直至清退处罚，请遵守撮合规则。', target:'全部用户', ts:t(4) },
      { id:'MSG1001', type:'系统', title:'平台例行维护通知', body:'本周六 02:00-04:00 系统例行维护，期间部分功能暂不可用，敬请谅解。', target:'全部用户', ts:t(8) }
    ];
  }
  function loadMessages() {
    var _c = _cacheGet('messages'); if (_c !== undefined) return _c;
    var a = [];
    try {
      if (LS.getItem(MSG_KEY) === null) { a = seedMessages(); saveMessages(a); }
      else { a = JSON.parse(LS.getItem(MSG_KEY) || '[]'); }
    } catch (e) { a = []; }
    if (!Array.isArray(a) || !a.length) a = seedMessages();
    /* 种子版本升级：按 id 去重补入新增演示通知，不覆盖用户已收发 / 已读消息 */
    try {
      if (Number(LS.getItem(MSG_SEED_VER_KEY) || 0) < MSG_SEED_VER) {
        seedMessages().forEach(function (m) {
          if (!a.some(function (x) { return x.id === m.id; })) a.unshift(m);
        });
        saveMessages(a);
        LS.setItem(MSG_SEED_VER_KEY, String(MSG_SEED_VER));
      }
    } catch (e) {}
    return a;
  }
  function saveMessages(a) { try { LS.setItem(MSG_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('messages', a); return a; }
  function publishMessage(m) {
    var a = loadMessages();
    a.unshift({ id: 'MSG' + String(Date.now()).slice(-5), type: m.type || '公告', title: m.title || '', body: m.body || '', target: m.target || '全部用户', ts: new Date().toISOString().slice(0, 10), admin: true, action: m.action || null, detail: m.detail || null });
    saveMessages(a);
    window.dispatchEvent(new CustomEvent('engchain:messages', { detail: a[0] }));
    return a[0];
  }
  /* 定向站内消息：仅指定用户可见（消息中心按 targetUid 过滤） */
  function pushDirectMessage(uid, title, body) {
    var a = loadMessages();
    var msg = { id: 'MSG' + String(Date.now()).slice(-5) + '-' + String(uid), type: '系统', title: title || '', body: body || '', target: '仅本人', targetUid: uid, ts: new Date().toISOString(), direct: true };
    a.unshift(msg);
    saveMessages(a);
    window.dispatchEvent(new CustomEvent('engchain:messages', { detail: msg }));
    return msg;
  }

  /* ---- 定向推送任务（原型预留）：对自己发布的信息按画像特征圈人，定时经消息页以系统通知卡片下发。
     画像批量匹配与定时调度为后端能力；原型阶段仅落任务记录 + 给发起人写一条系统通知卡片，targetUids 预留。 */
  var PUSH_TASK_KEY = 'engchain-push-tasks';
  function loadPushTasks() {
    try { var a = JSON.parse(LS.getItem(PUSH_TASK_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function savePushTasks(a) { try { LS.setItem(PUSH_TASK_KEY, JSON.stringify(a)); } catch (e) {} }
  function enqueuePushTask(opts) {
    opts = opts || {};
    var me = current();
    var audience = opts.audience || {};
    var summary = Object.keys(audience).map(function (k) { return (audience[k] || []).join('、'); }).filter(Boolean).join('；');
    var slotMap = { immediate: '立即发送', am: '上午 9–12 点', pm: '下午 12–18 点', evening: '晚间 18–22 点' };
    var when = opts.when || '';
    var slot = slotMap[opts.slot] || '立即发送';
    var task = {
      id: 'PT' + String(Date.now()).slice(-9),
      uid: me ? me.id : '',
      postId: opts.postId || '',
      audience: audience,
      audienceSummary: summary,
      when: when, slot: slot,
      source: opts.source || 'purchase',
      status: 'scheduled',
      targetUids: [],
      createdAt: new Date().toISOString(),
      left: opts.left != null ? opts.left : 0
    };
    var tasks = loadPushTasks(); tasks.unshift(task); savePushTasks(tasks);
    var msgBody = '信息 #' + task.postId + ' 已按画像人群排期' + (when ? '（' + when + ' ' + slot + '）' : '（' + slot + '）') + '：' + summary + '。';
    if (me && me.id) pushDirectMessage(me.id, '定向推送已排期', msgBody);
    return task;
  }
  function listPushTasks() { return loadPushTasks(); }


  /* ---- Phase 4 资金中心 API ----
     余额账 = BalanceStore（engchain-balance）、积分 = CreditStore（engchain-credits）、
     对公审批记录 = CorpPay（engchain-corp-pays，common.js 定义）——全部同源复用；
     本层新增：提现申请审批流（engchain-withdrawals：申请冻结→通过打款/驳回解冻）、
     发票（engchain-invoices）、防跳单违规处罚。 */
  var WDL_KEY = 'engchain-withdrawals';
  var INV_KEY = 'engchain-invoices';

  function seedWithdrawals() {
    var now = Date.now();
    return [
      { id: 'WD20260904001', uid: 'u1', userName: '陈建国', amount: 500, method: 'bank', bank: '招商银行 · 尾号 1234', status: 'pending', appliedAt: now - 2 * 3600e3, note: '' },
      { id: 'WD20260904002', uid: 'u5', userName: '赵磊', amount: 300, method: 'alipay', bank: '支付宝 · 赵*磊', status: 'pending', appliedAt: now - 5 * 3600e3, note: '' },
      { id: 'WD20260903011', uid: 'u1', userName: '陈建国', amount: 400, method: 'bank', bank: '招商银行 · 尾号 1234', status: 'paid', appliedAt: now - 26 * 3600e3, paidAt: now - 25 * 3600e3, note: '' },
      { id: 'WD20260902018', uid: 'u6', userName: '刘洋', amount: 600, method: 'bank', bank: '工商银行 · 尾号 8899', status: 'rejected', appliedAt: now - 3 * 864e5, note: '到账信息不完整' }
    ];
  }
  function saveWithdrawals(a) { try { LS.setItem(WDL_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('withdrawals', a); return a; }
  function loadWithdrawals() {
    var _c = _cacheGet('withdrawals'); if (_c !== undefined) return _c;
    var a = [];
    try { a = JSON.parse(LS.getItem(WDL_KEY) || '[]'); } catch (e) {}
    if (!Array.isArray(a) || !a.length) {
      a = seedWithdrawals();
      /* 先持久化申请列表（防 BalanceStore.write 广播回环：engchain:balance → 页面 render → 再 loadWithdrawals） */
      saveWithdrawals(a);
      /* 首次 seed：pending 申请冻结可用余额（幂等——仅本分支执行一次） */
      if (window.BalanceStore) {
        var fr = a.reduce(function (s, w) { return s + (w.status === 'pending' ? w.amount : 0); }, 0);
        if (fr > 0) { var bs = BalanceStore.read(); bs.frozen = Math.round((bs.frozen + fr) * 100) / 100; BalanceStore.write(bs); }
      }
    }
    return a;
  }
  /* 冻结合计（pending 提现占用） */
  function withdrawalFrozen() {
    return loadWithdrawals().reduce(function (s, w) { return s + ((w.status === 'pending' || w.status === 'first_ok') ? w.amount : 0); }, 0);
  }
  /* 提现申请：冻结可用余额，后台审批驱动后续（App 通道可调用） */
  /* 提现冻结/解冻/打款后，把 BalanceStore 权威余额回写用户表快照，
     避免重新登录（login 会用 u.balance 覆盖 BalanceStore）时丢失冻结态、可用余额虚高 */
  function syncBalanceToUser(uid) {
    try {
      var a = loadUsers(), i, changed = false;
      var s = BalanceStore.read();
      for (i = 0; i < a.length; i++) if (a[i].id === uid) {
        a[i].balance = Object.assign({}, a[i].balance, { balance: s.balance, frozen: s.frozen, totalIn: s.totalIn });
        changed = true; break;
      }
      if (changed) saveUsers(a);
    } catch (e) {}
  }
  /* [FIX BM-035] 修复：原"每日2次"仅展示文案，提交不校验次数。
     现增加 dailyMax 次数校验（localStorage 记录当日次数），校验在冻结资金之前执行。 */
  var WDL_DAILY_KEY = 'engchain-withdraw-daily-count';
  function wdlTodayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function wdlDailyCount() {
    var dailyMax = (MOCK.business.withdraw && MOCK.business.withdraw.dailyMax) || 2;
    var rec = { date: wdlTodayKey(), count: 0 };
    try {
      var raw = JSON.parse(LS.getItem(WDL_DAILY_KEY) || 'null');
      if (raw && raw.date === rec.date) rec.count = raw.count || 0;
    } catch (e) {}
    return { count: rec.count, dailyMax: dailyMax };
  }
  function wdlDailyIncr() {
    var rec = { date: wdlTodayKey(), count: 0 };
    try {
      var raw = JSON.parse(LS.getItem(WDL_DAILY_KEY) || 'null');
      if (raw && raw.date === rec.date) rec.count = raw.count || 0;
    } catch (e) {}
    rec.count += 1;
    try { LS.setItem(WDL_DAILY_KEY, JSON.stringify(rec)); } catch (e) {}
    return rec.count;
  }
  function withdrawalApply(uid, amount, method, extra) {
    if (isClosing()) return { error: '账号注销审核中，暂不可申请提现' };
    var amt = Math.round(amount * 100) / 100;
    if (amt <= 0 || !window.BalanceStore) return null;
    /* [FIX BM-035] 先校验当日提现次数，再冻结资金 */
    var dc = wdlDailyCount();
    if (dc.count >= dc.dailyMax) return { error: '今日提现次数已达上限（每日' + dc.dailyMax + '次）' };
    if (BalanceStore.available() < amt) return { error: '可用余额不足' };
    var s = BalanceStore.read();
    s.frozen = Math.round((s.frozen + amt) * 100) / 100;
    BalanceStore.write(s);
    syncBalanceToUser(uid);
    wdlDailyIncr();
    var u = byId(uid);
    var w = { id: 'WD' + String(Date.now()).slice(-9), uid: uid, userName: u ? u.name : uid,
              amount: amt, method: method || 'bank', bank: (extra && extra.bank) || '银行 · 尾号 ****',
              type: (extra && extra.type) || 'balance', status: 'pending', appliedAt: Date.now(), note: '' };
    var a = loadWithdrawals(); a.unshift(w); saveWithdrawals(a);
    audit('提现申请', '提现审批', w.userName, '¥' + amt + ' 已冻结（今日第 ' + (dc.count + 1) + ' 次）');
    return w;
  }
  /* ===== 提现两级审批（任务 2-3）：pending(待初审) → first_ok(初审通过·待终审) → paid(终审通过·打款) ===== */
  function withdrawalFirstApprove(id, note) {
    var a = loadWithdrawals(), w = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { w = a[i]; break; }
    if (!w || w.status !== 'pending') return null;
    w.status = 'first_ok'; w.firstAt = Date.now(); w.firstNote = note || '运营初审通过';
    saveWithdrawals(a);
    syncBalanceToUser(w.uid);
    audit('提现初审通过', '提现审批', w.userName, '¥' + w.amount + ' → 待终审（资金保持冻结）');
    window.dispatchEvent(new CustomEvent('engchain:withdrawals', { detail: w }));
    return w;
  }
  function withdrawalFinalApprove(id, note) {
    var a = loadWithdrawals(), w = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { w = a[i]; break; }
    if (!w || (w.status !== 'first_ok' && w.status !== 'pending')) return null;
    w.status = 'paid'; w.paidAt = Date.now(); w.finalNote = note || '';
    saveWithdrawals(a);
    var s = BalanceStore.read();
    s.frozen = Math.max(0, Math.round((s.frozen - w.amount) * 100) / 100);
    BalanceStore.write(s);
    var r = BalanceStore.withdraw(w.amount, w.method, { remark: '提现终审通过 · 已到账', wdId: w.id });
    if (!r) return null;
    syncBalanceToUser(w.uid);
    audit('提现终审通过', '提现审批', w.userName, '¥' + w.amount + ' 已打款');
    window.dispatchEvent(new CustomEvent('engchain:withdrawals', { detail: w }));
    return w;
  }
  /* 审批通过（兼容单级直通）：解冻该笔 → BalanceStore.withdraw 扣减入账 */
  function withdrawalApprove(id) {
    var a = loadWithdrawals(), w = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { w = a[i]; break; }
    if (!w || w.status !== 'pending') return null;
    w.status = 'paid'; w.paidAt = Date.now();
    saveWithdrawals(a);
    var s = BalanceStore.read();
    s.frozen = Math.max(0, Math.round((s.frozen - w.amount) * 100) / 100);
    BalanceStore.write(s);
    var r = BalanceStore.withdraw(w.amount, w.method, { remark: '提现审批通过 · 已到账', wdId: w.id });
    if (!r) return null;
    syncBalanceToUser(w.uid);
    audit('提现通过', '提现审批', w.userName, '¥' + w.amount + ' 已打款');
    window.dispatchEvent(new CustomEvent('engchain:withdrawals', { detail: w }));
    return w;
  }
  /* 审批驳回：解冻该笔，余额不变（可用余额回升）；pending / first_ok 均可驳回 */
  function withdrawalReject(id, note) {
    var a = loadWithdrawals(), w = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { w = a[i]; break; }
    if (!w || (w.status !== 'pending' && w.status !== 'first_ok')) return null;
    var prevSt = w.status;
    w.status = 'rejected'; w.note = note || '资料不完整'; w.rejectedAt = Date.now();
    w.rejectLevel = prevSt === 'first_ok' ? 'final' : 'first';
    saveWithdrawals(a);
    var s = BalanceStore.read();
    s.frozen = Math.max(0, Math.round((s.frozen - w.amount) * 100) / 100);
    BalanceStore.write(s);
    syncBalanceToUser(w.uid);
    audit('提现驳回', '提现审批', w.userName, '¥' + w.amount + ' 已解冻');
    window.dispatchEvent(new CustomEvent('engchain:withdrawals', { detail: w }));
    return w;
  }

  /* 用户主动撤销提现申请：pending→cancelled，解冻 frozen；与审批驳回的区别是这是用户自己操作 */
  function withdrawalCancel(id) {
    var a = loadWithdrawals(), w = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { w = a[i]; break; }
    if (!w || w.status !== 'pending') return null;
    w.status = 'cancelled'; w.cancelledAt = Date.now();
    saveWithdrawals(a);
    var s = BalanceStore.read();
    s.frozen = Math.max(0, Math.round((s.frozen - w.amount) * 100) / 100);
    BalanceStore.write(s);
    syncBalanceToUser(w.uid);
    window.dispatchEvent(new CustomEvent('engchain:withdrawals', { detail: w }));
    return w;
  }

  /* [v1.4 收支明细统一] 提现种子补全：给当前演示账号补齐「初审通过 / 已驳回 / 已撤销」三种状态，
     与既有「待审核 / 已到账」一起覆盖全部流程节点，供「收支明细」逐条点开查看状态与流程。
     幂等：按固定 id 判断。first_ok 会占用冻结额，同步等额补足 balance，保证可提现余额不被演示数据拉低。 */
  function ensureDemoWithdrawals() {
    var a = loadWithdrawals();
    var changed = false, freeze = 0;
    var T = function (s) { return new Date(String(s).replace(/-/g, '/')).getTime(); };
    var demo = [
      { id: 'WD20261120001', uid: 'u1', userName: '陈建国', amount: 620, method: 'bank', bank: '招商银行 · 尾号 1234',
        type: 'balance', status: 'first_ok', appliedAt: T('2026-11-20 09:12'), firstAt: T('2026-11-20 10:05'),
        firstNote: '资料齐全，账户信息无误，初审通过', note: '' },
      { id: 'WD20261119002', uid: 'u1', userName: '陈建国', amount: 300, method: 'bank', bank: '招商银行 · 尾号 1234',
        type: 'balance', status: 'rejected', appliedAt: T('2026-11-19 16:20'), rejectedAt: T('2026-11-19 18:02'),
        rejectLevel: 'first', note: '收款银行卡与实名信息不一致，请更换本人名下银行卡' },
      { id: 'WD20261118003', uid: 'u1', userName: '陈建国', amount: 800, method: 'bank', bank: '招商银行 · 尾号 1234',
        type: 'balance', status: 'cancelled', appliedAt: T('2026-11-18 11:40'), cancelledAt: T('2026-11-18 11:58'),
        note: '用户主动撤销，资金已解冻' }
    ];
    demo.forEach(function (d) {
      if (a.some(function (x) { return x.id === d.id; })) return;
      a.push(d); changed = true;
      if (d.status === 'first_ok') freeze += d.amount;
    });
    if (!changed) return a;
    saveWithdrawals(a);
    if (freeze > 0 && window.BalanceStore) {
      var bs = BalanceStore.read();
      bs.frozen = Math.round((bs.frozen + freeze) * 100) / 100;
      bs.balance = Math.round((bs.balance + freeze) * 100) / 100;
      BalanceStore.write(bs);
    }
    return a;
  }

  /* ---- 发票（engchain-invoices）：复用 App 发票页字段（抬头/税号/类型/金额/状态） ----
     种子须覆盖发票页四个分页（全部 / 待审核 / 已开票 / 已驳回），字段按 InvoiceStore 契约
     { id,title,tax,type,amount,email,orderId,status,ts,applyAt,issuedAt,rejectNote,invoiceNo } 补全。
     状态只用 pending / issued / rejected；旧种子的 shipped / void 由 loadInvoices() 升级。 */
  /* 开票抬头（engchain-invoice-titles）：首次进入开票相关页时播种企业专票 + 个人普票两条，
     仅当该键从未创建（null）时写入；用户新增/编辑/全部删除后不会被覆盖。
     抬头是页面级 localStorage 键（与改造前一致，不区分用户）。 */
  var INV_TITLE_KEY = 'engchain-invoice-titles';
  function ensureInvoiceTitles() {
    try {
      if (LS.getItem(INV_TITLE_KEY) !== null) return false;
      var seed = [
        { name: '四川省蜀建第九建筑工程有限公司', tax: '91510100MA6C9LKD1X', titleType: 'enterprise',
          invoiceType: '增值税专用发票', address: '成都市武侯区天府大道北段1700号', phone: '028-85001234',
          bank: '招商银行成都分行营业部', bankAccount: '6214 8300 0000 0001',
          email: 'finance@scjianshe.example.com', isDefault: true },
        { name: '陈建国', tax: '510104199001011234', titleType: 'personal',
          invoiceType: '增值税普通发票', address: '', phone: '', bank: '', bankAccount: '',
          email: 'chenjianguo@engchain.cn', isDefault: false }
      ];
      LS.setItem(INV_TITLE_KEY, JSON.stringify(seed));
      return true;
    } catch (e) { return false; }
  }
  var INV_SEED_VER_KEY = 'engchain-invoices-seed-ver';
  var INV_SEED_VER = 2;
  var INV_LEGACY_SEED_IDS = ['INV20260904001', 'INV20260903012', 'INV20260902007', 'INV20260901005'];
  function seedInvoices() {
    var now = Date.now();
    var t = function (d) { return new Date(now - d * 864e5).toISOString().slice(0, 10); };
    return [
      { id: 'INV20260904001', title: '四川省蜀建第九建筑工程有限公司', tax: '91510100MA6C9LKD1X', type: '增值税专用发票',
        amount: 8600, status: 'pending', ts: now - 0.5 * 864e5, applyAt: t(0),
        email: 'finance@scjianshe.example.com', orderId: '', issuedAt: 0, invoiceNo: '',
        rejectNote: '', note: '' },
      { id: 'INV20260903012', title: '成都鼎信建设工程有限公司', tax: '91510100MA5A1B2C3D', type: '增值税专用发票',
        amount: 5000, status: 'issued', ts: now - 1.5 * 864e5, applyAt: t(1),
        email: 'finance@gczx.example.com', orderId: '', issuedAt: now - 1.2 * 864e5, invoiceNo: 'FP20260903001256',
        rejectNote: '', note: '' },
      { id: 'INV20260902007', title: '四川宏远机械租赁有限公司', tax: '91510100MA6B2C3D4E', type: '增值税普通发票',
        amount: 1280, status: 'rejected', ts: now - 2.5 * 864e5, applyAt: t(2),
        email: 'finance@scjixie.example.com', orderId: '', issuedAt: 0, invoiceNo: '',
        rejectNote: '抬头与纳税人识别号不一致，请核对后重新提交',
        note: '抬头与纳税人识别号不一致，请核对后重新提交' },
      { id: 'INV20260901005', title: '成都宏建建材供应有限公司', tax: '91510100MA7C3D4E5F', type: '增值税普通发票',
        amount: 960, status: 'issued', ts: now - 3.5 * 864e5, applyAt: t(3),
        email: 'finance@cdjiancai.example.com', orderId: '', issuedAt: now - 3.2 * 864e5, invoiceNo: 'FP20260901000987',
        rejectNote: '', note: '' }
    ];
  }
  function saveInvoices(a) {
    /* L3：优先通过 InvoiceStore 统一写入（{items:[]} 格式），保证新旧 API 同源 */
    if (window.InvoiceStore) {
      var s = InvoiceStore.read();
      s.items = Array.isArray(a) ? a : [];
      InvoiceStore.write(s);
      return a;
    }
    try { LS.setItem(INV_KEY, JSON.stringify(a)); } catch (e) {} return a;
  }
  /* 旧演示种子识别：仅当四条记录恰好是旧种子 ID 且都不属于任何用户时才升级，
     用户在演示中新增/处理过的发票不会被覆盖。 */
  function isLegacyInvoiceSeed(a) {
    if (!Array.isArray(a) || a.length !== INV_LEGACY_SEED_IDS.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (!a[i] || a[i].id !== INV_LEGACY_SEED_IDS[i] || a[i].uid) return false;
    }
    return true;
  }
  function invoiceSeedVerGet() {
    try { return Number(LS.getItem(INV_SEED_VER_KEY) || 0) || 0; } catch (e) { return 0; }
  }
  function invoiceSeedVerSet() {
    try { LS.setItem(INV_SEED_VER_KEY, String(INV_SEED_VER)); } catch (e) {}
  }
  function loadInvoices() {
    /* L3：优先从 InvoiceStore 读取，兼容旧数组格式 */
    if (window.InvoiceStore) {
      var list = InvoiceStore.list();
      if (list && list.length) {
        /* v1 种子的 shipped/void 在页面里既无标签也进不了任何筛选页，且没有已驳回记录；
           升级到 v2 完整种子（pending / issued / rejected 全覆盖） */
        if (invoiceSeedVerGet() < INV_SEED_VER && isLegacyInvoiceSeed(list)) {
          var upgraded = seedInvoices();
          saveInvoices(upgraded);
          invoiceSeedVerSet();
          return upgraded;
        }
        return list;
      }
    }
    var a = [];
    try {
      var raw = JSON.parse(LS.getItem(INV_KEY) || 'null');
      if (Array.isArray(raw)) a = raw;
      else if (raw && Array.isArray(raw.items)) a = raw.items;
    } catch (e) {}
    if (!Array.isArray(a) || !a.length) {
      a = seedInvoices();
      invoiceSeedVerSet();
      saveInvoices(a);
    }
    return a;
  }
  var INV_ACT = { pending: '开票', issued: '已开票', shipped: '寄出', void: '作废' };
  function invoiceUpdate(id, status, note) {
    var a = loadInvoices(), it = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { it = a[i]; break; }
    if (!it) return null;
    it.status = status;
    if (note) it.note = note;
    saveInvoices(a);
    audit('发票' + (INV_ACT[status] || status), '发票管理', it.title, '¥' + it.amount);
    return it;
  }
  /* ---- 发票全链路（L3）：通过 InvoiceStore 统一读写，与旧 engchain-invoices 数组兼容 ---- */
  function invoiceApply(payload) {
    if (isClosing()) return { error: '账号注销审核中，暂不可申请开票' };
    if (!window.InvoiceStore) return { error: 'InvoiceStore 未加载' };
    var u = current();
    var item = InvoiceStore.apply(Object.assign({
      uid: u ? u.id : '', userName: u ? u.name : '',
      title: '', tax: '', type: '增值税普通发票', amount: 0, email: '', orderId: ''
    }, payload || {}));
    audit('申请开票', '发票管理', item.title, '¥' + item.amount + ' · 待审核');
    window.dispatchEvent(new CustomEvent('engchain:invoice', { detail: item }));
    return item;
  }
  function invoiceApprove(id) {
    if (!window.InvoiceStore) return null;
    InvoiceStore.approve(id);
    var list = InvoiceStore.list(), it = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { it = list[i]; break; }
    if (it) {
      audit('开票通过', '发票管理', it.title, '¥' + it.amount + ' · 已开票');
    }
    window.dispatchEvent(new CustomEvent('engchain:invoice', { detail: { id: id, status: 'issued' } }));
    return it;
  }
  function invoiceReject(id, note) {
    if (!window.InvoiceStore) return null;
    InvoiceStore.reject(id, note);
    var list = InvoiceStore.list(), it = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { it = list[i]; break; }
    if (it) {
      audit('开票驳回', '发票管理', it.title, '¥' + it.amount + ' · ' + (note || '资料不完整'));
    }
    window.dispatchEvent(new CustomEvent('engchain:invoice', { detail: { id: id, status: 'rejected' } }));
    return it;
  }
  function invoiceList() {
    /* 优先走 loadInvoices（含首次 seed 逻辑），保证空库时自动加载演示数据 */
    return loadInvoices();
  }

  function seedViolations() {
    var now = Date.now();
    var t = function (d) { return new Date(now - d * 864e5).toISOString().slice(0, 10); };
    return [
      { id: 'VIO001', uid: 'u5', userName: '赵磊', company: '成都宏远机械租赁有限公司', level: 'warn', desc: '撮合后绕开平台线下交易（订单 EN20260903058 疑似跳单）', ts: t(2), status: 'open', note: '' },
      { id: 'VIO002', uid: 'u3', userName: '王强', company: '成都鼎信建设工程有限公司', level: 'serious', desc: '多次线下接单规避平台规则', ts: t(5), status: 'open', note: '' }
    ];
  }
  function loadViolations() {
    if (!window.ViolationStore) return [];
    var s = ViolationStore.read();
    if (!s.violations || !s.violations.length) { s.violations = seedViolations(); ViolationStore.write(s); }
    return s.violations;
  }
  function violationPunish(id, action) {
    if (!window.ViolationStore) return null;
    /* 先确保 seed（loadViolations 首次调用写入预置违规） */
    var list = loadViolations();
    var v = null;
    list.forEach(function (x) { if (x.id === id) v = x; });
    if (!v || v.status === 'done') return null;
    v.status = 'done'; v.note = action || '已处理';
    v.punish = { action: action || '警告', at: Date.now(), operator: '平台管理员' };
    /* 必须基于同一数组写回（read() 重读会丢失内存改动） */
    var s = ViolationStore.read();
    s.violations = list;
    ViolationStore.write(s);
    audit('违规处罚 · ' + (action || '已处理'), '风控合规', v.userName + ' · ' + v.desc, '已完成处置');
    window.dispatchEvent(new CustomEvent('engchain:violations', { detail: v }));
    return v;
  }



  /* ---- Phase 6 风控合规中心 API ----
     资质核验（engchain-quals：平台内已提交并审核通过的企业资质材料）；
     违规处罚升级：5 档处置（警告→禁聊7天→二次禁聊30天→罚款5000→停号15天→二次清退），记录 punish 明细 + 审计。 */
  var QUAL_KEY = 'engchain-quals';

  function seedQualifications() {
    var now = Date.now();
    var t = function (d) { return new Date(now - d * 864e5).toISOString().slice(0, 10); };
    return [
      { id: 'QUA001', uid: 'u1', company: '四川省蜀建第九建筑工程有限公司', license: '91510107MA6C9LKD1X', quals: ['建筑业企业资质 · 建筑工程施工总承包贰级'], source: '平台内材料核验', status: 'verified', ts: t(28) },
      { id: 'QUA002', uid: 'u2', company: '四川蓉信工程服务有限公司', license: '91510100MA6C7R882Q', quals: ['房地产经纪机构备案', '工程造价咨询乙级'], source: '平台内材料核验', status: 'verified', ts: t(24) },
      { id: 'QUA003', uid: 'u8', company: '四川宏图建设集团有限公司', license: '91510100MA6K8L7M6N', quals: ['建筑业企业资质 · 市政公用工程施工总承包壹级'], source: '平台内材料核验', status: 'verified', ts: t(15) }
    ];
  }
  function saveQualifications(a) { try { LS.setItem(QUAL_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('qualifications', a); return a; }
  function loadQualifications() {
    var _c = _cacheGet('qualifications'); if (_c !== undefined) return _c;
    var a = [];
    try { a = JSON.parse(LS.getItem(QUAL_KEY) || '[]'); } catch (e) {}
    if (!Array.isArray(a) || !a.length) { a = seedQualifications(); saveQualifications(a); }
    return a;
  }

  /* 5 档处罚动作（防跳单）：警告 → 禁聊 7 天 → 二次禁聊 30 天 → 罚款 ¥5,000 → 停号 15 天 → 二次清退 */
  var PUNISH_STEPS = [
    { id: 'warn', label: '警告' },
    { id: 'ban7', label: '禁聊 7 天' },
    { id: 'ban30', label: '二次禁聊 30 天' },
    { id: 'fine', label: '罚款 ¥5,000' },
    { id: 'freeze15', label: '停号 15 天' },
    { id: 'remove', label: '二次清退' }
  ];

  /* ---- Phase 5 分销中心 API ----
     档位派生复用 stores.js entryAccess（注册基础档12/8 / 独立合伙人30/5 / 省代同省50·省外12·二级8，省代优先）；
     [M4-3/M4-4] 旧企业合伙人完整二级(full)已摘除；充值不计入返佣基数。
     本层：分销团队（engchain-dist-team）、返佣流水（engchain-dist-flows：订单/入驻，状态机 pending→settled→paid）。 */
  var DIST_TEAM_KEY = 'engchain-dist-team';
  var DIST_FLOW_KEY = 'engchain-dist-flows';

  function seedDistTeam() {
    var now = Date.now();
    var t = function (d) { return new Date(now - d * 864e5).toISOString().slice(0, 10); };
    return [
      { id: 'T1', uid: 'u2', name: '李雅', company: '四川蓉信工程服务有限公司', level: 1, active: true, joinedAt: t(42), orders: 6, credit: 12000, note: '' },
      { id: 'T2', uid: 'u5', name: '赵磊', company: '', level: 1, active: true, joinedAt: t(30), orders: 4, credit: 8600, note: '' },
      { id: 'T3', uid: 'u3', name: '王强', company: '成都鼎信建设工程有限公司', level: 1, active: true, joinedAt: t(21), orders: 3, credit: 5200, note: '' },
      { id: 'T4', uid: 'u6', name: '刘洋', company: '', level: 1, active: false, joinedAt: t(15), orders: 1, credit: 1200, note: '30 天未活跃' },
      { id: 'T5', uid: 'u4', name: '张敏', company: '成都锦澜置业有限公司', level: 2, uplineId: 'T1', active: true, joinedAt: t(12), orders: 2, credit: 3400, note: '' }
      /* [M4-7] T6 原误挂 uid=u7(游客)，已移除；游客不计分销团队 */
    ];
  }
  function saveDistTeam(a) { try { LS.setItem(DIST_TEAM_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('distTeam', a); return a; }
  function loadDistTeam() {
    var _c = _cacheGet('distTeam'); if (_c !== undefined) return _c;
    var a = [];
    try { a = JSON.parse(LS.getItem(DIST_TEAM_KEY) || '[]'); } catch (e) {}
    if (!Array.isArray(a) || !a.length) { a = seedDistTeam(); saveDistTeam(a); }
    return a;
  }

  function seedDistFlows() {
    var now = Date.now();
    var t = function (d, h) { return new Date(now - d * 864e5).toISOString().slice(0, 10) + ' ' + (h || '10:00'); };
    /* [M4-6] 充值不计入返佣基数，移除 recharge 来源流水（DF001/DF004） */
    return [
      { id: 'DF002', tier: 't2', source: 'order', member: '赵磊', uid: 'u5', amount: 1533, fee: 46, rate: 0.03, status: 'settled', ts: t(6, '08:41'), note: '二级分销 | 订单返佣' },
      { id: 'DF003', tier: 't1', source: 'entry', member: '王强', uid: 'u3', amount: 4167, fee: 500, rate: 0.12, status: 'pending', ts: t(7, '16:05'), note: '一级分销 | 入驻返佣' },
      { id: 'DF005', tier: 't2', source: 'order', member: '张敏', uid: 'u4', amount: 2200, fee: 66, rate: 0.03, status: 'pending', ts: t(11, '09:15'), note: '二级分销 | 订单返佣' }
    ];
  }
  function saveDistFlows(a) { try { LS.setItem(DIST_FLOW_KEY, JSON.stringify(a)); } catch (e) {} _cacheSet('distFlows', a); return a; }
  /* Rebate 引擎记录 → 后台分销流水结构映射 */
  function rebateToFlow(rb) {
    var member = '';
    try { var u = byId(rb.beneficiaryId); if (u) member = u.name || u.company || rb.beneficiaryId; } catch(e) {}
    var statusMap = { frozen: 'pending', settled: 'settled', paid: 'paid', clawback: 'clawback' };
    var srcLabel = { order: '订单返佣', entry: '入驻返佣' }[rb.sourceType] || rb.sourceType;
    return {
      id: rb.id, tier: rb.tier || ('t' + rb.level), source: rb.sourceType,
      member: member, uid: rb.beneficiaryId, amount: rb.baseAmount,
      fee: rb.fee, rate: rb.rate ? rb.rate / 100 : 0,
      status: statusMap[rb.status] || rb.status,
      ts: rb.createdAt ? new Date(rb.createdAt).toISOString().slice(0, 10) : '',
      note: (rb.level === 1 ? '一级分销' : '二级分销') + ' | ' + srcLabel
    };
  }
  function loadDistFlows() {
    var _c = _cacheGet('distFlows'); if (_c !== undefined) return _c;
    var a = [];
    /* [P1 修复] 优先读真实 Rebate 引擎产生的返佣单，替代写死的种子假数据；
       Rebate 为空时再 fallback 到本地存储/种子（首次进入演示页时）。 */
    try {
      if (window.Rebate) {
        var rbs = Rebate.all();
        if (rbs && rbs.length) a = rbs.map(rebateToFlow);
      }
    } catch (e) {}
    if (!a.length) {
      try { a = JSON.parse(LS.getItem(DIST_FLOW_KEY) || '[]'); } catch (e) {}
    }
    if (!Array.isArray(a) || !a.length) { a = seedDistFlows(); saveDistFlows(a); }
    _cacheSet('distFlows', a); return a;
  }
  /* 分销统计：团队规模 / 有效伙伴 / 一级·二级返佣合计 */
  function distStat() {
    var team = loadDistTeam();
    var flows = loadDistFlows();
    var st = { team: team.length, active: 0, t1Fee: 0, t2Fee: 0, pending: 0, settled: 0, paid: 0 };
    team.forEach(function (m) { if (m.active) st.active++; });
    flows.forEach(function (f) {
      if (f.tier === 't1') st.t1Fee += (f.fee || 0); else st.t2Fee += (f.fee || 0);
      if (f.status === 'pending') st.pending++; else if (f.status === 'settled') st.settled++; else if (f.status === 'paid') st.paid++;
    });
    st.t1Fee = Math.round(st.t1Fee * 100) / 100;
    st.t2Fee = Math.round(st.t2Fee * 100) / 100;
    return st;
  }
  /* 结算（pending→settled）：T+1 结算单 */
  function distSettle(id) {
    var a = loadDistFlows(), f = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { f = a[i]; break; }
    if (!f || f.status !== 'pending') return null;
    f.status = 'settled'; f.settledAt = Date.now();
    saveDistFlows(a);
    audit('返佣结算', '分销中心', f.member + ' · ' + f.note, '¥' + f.fee);
    window.dispatchEvent(new CustomEvent('engchain:dist-flows', { detail: f }));
    return f;
  }
  /* 发放（settled→paid）：打款至收款方钱包（BalanceStore 入账 + 用户表同步 + engchain:balance 广播） */
  function distPay(id) {
    var a = loadDistFlows(), f = null, i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { f = a[i]; break; }
    if (!f || f.status !== 'settled') return null;
    f.status = 'paid'; f.paidAt = Date.now();
    saveDistFlows(a);
    /* 返佣入账：受益人余额 +fee（当前登录用户同步 BalanceStore，否则仅写用户表） */
    var amt = Math.round((f.fee || 0) * 100) / 100;
    if (amt > 0) {
      var users = loadUsers(), j, cur = current();
      for (j = 0; j < users.length; j++) if (users[j].id === f.uid) {
        users[j].balance = users[j].balance || { balance: 0, frozen: 0, totalIn: 0 };
        users[j].balance.balance = Math.round((users[j].balance.balance + amt) * 100) / 100;
        users[j].balance.totalIn = Math.round((users[j].balance.totalIn + amt) * 100) / 100;
        break;
      }
      saveUsers(users);
      if (cur && cur.id === f.uid && window.BalanceStore) {
        var b = BalanceStore.read();
        b.balance = Math.round((b.balance + amt) * 100) / 100;
        b.totalIn = Math.round((b.totalIn + amt) * 100) / 100;
        b.logs.unshift({ type: 'dist_pay', amount: amt, method: 'platform', reason: '返佣发放 · ' + (f.note || f.id), ts: Date.now() });
        BalanceStore.write(b);
      }
      window.dispatchEvent(new CustomEvent('engchain:balance', { detail: { uid: f.uid, amount: amt } }));
    }
    audit('返佣发放', '分销中心', f.member + ' · ' + f.note, '¥' + f.fee + ' 已入钱包');
    window.dispatchEvent(new CustomEvent('engchain:dist-flows', { detail: f }));
    return f;
  }

  /* ---- v3.1：简历投递门控（持证个人入驻两类用户区分 + 简历完成状态 + 条目级可投递能力） ----
     返回 { can, reason, userType, type }；读取 AuthStore.personalEntry 判断；
     rec 可选：提供时先做条目级能力判定（rec.applyable 显式字段，缺省用 status 推断），
     条目不支持投递时优先于用户状态拦截（该状态与用户行为无关，不应引导"去完善简历"）。 */
  function canDeliverResume(rec) {
    /* ① 条目级能力：该条信息是否开放投递（数据源优先） */
    if (rec) {
      var applyable = rec.applyable;
      if (applyable === undefined && rec.status) {
        applyable = !/^(closed|expired|offline|ended|已截止|已下线|已结束|已招满|暂停)$/i.test(String(rec.status));
      }
      if (applyable === false) {
        return { can: false, reason: '该信息暂不支持在线投递', userType: '', type: 'unsupported' };
      }
    }
    var pe = (window.AuthStore && AuthStore.read) ? AuthStore.read().personalEntry : null;
    if (!pe || !pe.ok) {
      return { can: false, reason: '请先完成持证个人入驻', userType: '', type: 'entry' };
    }
    var ut = pe.userType || 'jobseeker';
    if (ut === 'standard') {
      return { can: false, reason: '您当前为标准入驻用户，暂不支持简历投递。升级为求职者入驻后即可投递', userType: 'standard', type: 'standard' };
    }
    if (ut === 'jobseeker' && !pe.resumeComplete) {
      return { can: false, reason: '请先完成简历详情编辑', userType: 'jobseeker', type: 'resume' };
    }
    return { can: true, reason: '', userType: 'jobseeker', type: 'ok' };
  }

  /* ============================================================================
     演示场景工厂（仅用于 preview 调试面板 / 自动化演示，不参与正常 App 业务提交）
     - resetUserToSeed(id)：单用户还原 seed 干净基线 + 清其入驻费台账残留；当前账号则 login 同步
     - applyDemoScenario(key)：先还原干净基线并登录 → 再进入终态/审核中/驳回；
       硬约束：全程余额/冻结保持该用户种子值（认证传 fee=0；入驻待审走 0 费 0 冻结直写）
     ============================================================================ */
  function _seedById(id) {
    var seeds = seedUsers();
    for (var i = 0; i < seeds.length; i++) if (seeds[i].id === id) return JSON.parse(JSON.stringify(seeds[i]));
    return null;
  }
  function _overwriteUser(u) {
    var a = loadUsers();
    var hit = false;
    for (var i = 0; i < a.length; i++) if (a[i].id === u.id) { a[i] = u; hit = true; break; }
    if (!hit) a.push(u);   /* 非种子账号（演示代理 u11）未命中时追加，不丢失 */
    saveUsers(a);
  }
  /* 清除某 uid 的入驻费台账残留（终审会写台账但不扣款；反复演示不应虚增收入） */
  function _removeEntryFeesFor(uid) {
    var fees = [];
    try { fees = JSON.parse(LS.getItem(ENTRYFEE_KEY) || '[]'); } catch (e) {}
    if (Array.isArray(fees) && fees.length) {
      var kept = fees.filter(function (f) { return f.uid !== uid; });
      if (kept.length !== fees.length) { try { LS.setItem(ENTRYFEE_KEY, JSON.stringify(kept)); } catch (e2) {} }
    }
  }
  function resetUserToSeed(id) {
    var seed = _seedById(id);
    if (!seed) return null;
    _overwriteUser(seed);
    _removeEntryFeesFor(id);
    var cu = current();
    if (cu && cu.id === id) login(id);   /* 当前登录即该用户：login 同步全量 Store（余额也回种子） */
    return seed;
  }

  /* 演示代理账号（u11）注入：仅 DEMO_SCENARIOS 使用，把不在 9 个种子账号内的代理演示身份
     补进用户表（余额恒 0、不扣不冻），供 login() 同步会话；不写入任何费率/结算，生产路径不调用。 */
  function _ensureDemoAgentUser(uid, meta) {
    meta = meta || {};
    var existing = byId(uid);
    if (existing) {
      /* [Q3] 省代负责人及组织成员（owner/admin/member）不叠加独立合伙人身份。
         旧快照可能残留 R-15 兼任的 partner.ok=true，此处强制清除、统一置未通过，
         不得沿用旧兼任标记。 */
      if (existing.auth) {
        existing.auth.partner = { ok: false, status: '', submittedAt: 0 };
        _overwriteUser(existing);
      }
      return existing;
    }
    var DEMO_IDS = {
      u11: { idNo: '510107197505121237', idMask: '5101**********1237' }
    };
    var did = DEMO_IDS[uid] || { idNo: meta.idNo || '', idMask: meta.idMask || '' };
    var u = {
      id: uid, name: meta.name || '演示代理', company: meta.company || '',
      account: meta.account || (uid + '@engchain.demo'), pwd: 'demo8888',
      mobile: meta.mobile || '', avatar: (meta.name || '代').slice(0, 1),
      tag: meta.tag || '代理演示', status: meta.status || 'realname',
      identity: { personal: 'verified', enterprise: 'none', entryTypes: [] },
      auth: {
        realname: { ok: true, ts: Date.now(), name: meta.name || '演示代理', idNo: did.idNo, mobile: meta.mobile || '', idMask: did.idMask },
        enterprise: { ok: false, expireAt: 0 }, personalQual: { ok: false, list: [] },
        enterpriseQual: { ok: false, list: [] }, qual: { ok: false, list: [] }, payment: { ok: false, ts: 0 },
        /* [Q3] 省代负责人 u11 不再兼任独立合伙人；演示代理账号一律不持 partner，
           省代线索与业绩统一归集省代单盘，不叠加分销身份。 */
        partner: { ok: false, status: '', submittedAt: 0 }
      },
      entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
      balance: { balance: 0, frozen: 0, totalIn: 0 },
      credits: { balance: 0 }
    };
    _overwriteUser(u);
    return u;
  }

  /* 入驻待审演示直写：在"不扣入驻费、不冻余额（余额恒定）"前提下，造出与 entryApply 同构的
     pending / first_ok 记录，随后由后台走真实两级审批（entryFirstApprove/entryFinalApprove/entryReject）。
     仅演示工厂使用；正常 App 提交仍走 entryApply 全资金链路。 */
  function _demoEntryUnderReview(uid, type, stage) {
    var u = byId(uid); if (!u) return null;
    var t = Date.now();
    /* [单选·一生一单] 演示直写同样只持当前类型，不累积历史/并行类型。 */
    var prevTypes = [type];
    var ent = (u.auth && u.auth.enterprise) || {};
    var co = ent.co || u.company || '';
    var founded = String(ent.founded || '2012-09-20').slice(0, 4);
    u.entry = {
      type: type, types: prevTypes, orderId: null,
      status: stage === 'first_ok' ? 'first_ok' : 'pending', active: false,
      paidAt: 0, expireAt: 0,
      fee: 0,
      contact: u.name || ent.contactName || '', tel: u.mobile || ent.contactPhone || '',
      scope: ent.scope || '工程造价咨询 · 招标代理 · 工程管理服务 · 房地产经纪',
      submittedAt: t, note: '',
      intro: { founded: founded, capital: String(ent.capital || '300万元').replace(/[^\d.]/g, ''), staffSize: ent.staffSize || '11-50人', desc: (co || '申请企业') + '成立于' + founded + '年，主营' + (ent.scope || '工程造价咨询与招标代理服务') + '。本次提交企业入驻申请，营业执照、资质证书与办公场所材料已随附，待平台审核。' },
      cases: [], address: { province: '四川省', city: '成都市', district: '青羊区', detail: '西御街3号百扬大厦A座12楼' },
      website: ent.website || '', attachments: [], qualifications: [], cycle: 'once'
    };
    if (stage === 'first_ok') { u.entry.firstBy = '运营初审'; u.entry.firstAt = t; u.entry.firstNote = '资料初审通过'; }
    recomputeIdentity(u); u.status = statusOf(u); u.tag = tagOf(u);
    saveUsersPatch(u);
    syncSnapshotIfCurrent(u);
    window.dispatchEvent(new CustomEvent('engchain:entry', { detail: u.entry }));
    return u;
  }

  /* 场景表：group = start(起点终态) / review(审核中) / reject(已驳回) */
  var DEMO_SCENARIOS = {
    /* A 起点身份（终态） */
    guest: { label: '游客（未登录）', group: 'start', base: 'u7' },
    registered: { label: '注册会员', group: 'start', base: 'u6' },
    realname: { label: '个人认证（实名）', group: 'start', base: 'u5' },
    pro: { label: '持证个人入驻（专业人才）', group: 'start', base: 'u4' },
    partner: { label: '独立合伙人', group: 'start', base: 'u9' },
    enterprise: { label: '企业工商认证（未入驻）', group: 'start', base: 'u3' },
    resident_construction: { label: '企业入驻 · 建筑企业', group: 'start', base: 'u1' },
    resident_agency: { label: '企业入驻 · 服务商', group: 'start', base: 'u2' },
    /* [M4-4] 旧企业合伙人 resident_partner 场景已摘除（u8 回退为实名普通用户）；独立合伙人 partner 场景保留 */

    /* ---- 省级代理体系终态（数据走 AgentDemo.seed() 真实播种：省代单盘/T+7/税列/团队，余额不动） ---- */
    province_agent_active: { label: '省级总代 · 已开通（四川）', group: 'start', base: 'u11', workbench: 'active',
      ensure: { name: '林振华', company: '四川华建工程管理有限公司', mobile: '13900000011', tag: '省级总代 · 已开通' },
      build: function () {
        if (window.AgentDemo) AgentDemo.seed();
      } },
    province_agent_suspended: { label: '省级总代 · 已暂停（仅可查看）', group: 'start', base: 'u11', workbench: 'suspended',
      ensure: { name: '林振华', company: '四川华建工程管理有限公司', mobile: '13900000011', tag: '省级总代 · 已暂停' },
      build: function () {
        if (window.AgentDemo) AgentDemo.seed();
        var S = window.AgentStore;
        if (S) { var p = S.getProvince('pa-u11'); if (p) { p.status = 'suspended'; p.statusLog = p.statusLog || []; p.statusLog.push({ operator: 'admin', at: Date.now(), reason: '演示暂停', fromStatus: 'active', toStatus: 'suspended' }); S.saveProvince(p); } }
      } },
    /* 终止态不写工作台场景键：工作台侧没有 terminated 种子，且准入闸门按账号状态拒入，
       写 suspended 只会让面板把"终止"说成"暂停"（2026-11-10 修正） */
    province_agent_terminated: { label: '省级总代 · 已终止（工作台不可进入）', group: 'start', base: 'u11',
      ensure: { name: '林振华', company: '四川华建工程管理有限公司', mobile: '13900000011', tag: '省级总代 · 已终止' },
      build: function () {
        if (window.AgentDemo) AgentDemo.seed();
        var S = window.AgentStore;
        if (S) { var p = S.getProvince('pa-u11'); if (p) { p.status = 'terminated'; p.statusLog = p.statusLog || []; p.statusLog.push({ operator: 'admin', at: Date.now(), reason: '演示终止', fromStatus: 'active', toStatus: 'terminated' }); S.saveProvince(p); } }
      } },
    /* B 审核中 */
    rev_qual: { label: '持证个人入驻 · 审核中', group: 'review', base: 'u5', build: function (uid) {
      authApply('qual', { list: ['一级注册建造师（建筑工程）', '注册安全工程师'] }); } },
    rev_partner: { label: '独立合伙人 · 审核中', group: 'review', base: 'u5', build: function (uid) {
      authApply('partner', { channel: ['社群', '朋友圈'], intent: '两者兼有', intro: '擅长社群运营与短视频获客，累计触达建筑企业客户 200 余家', experience: '曾负责成都区域建材渠道拓展，年销售额超 500 万元' }); } },
    rev_enterprise: { label: '企业工商认证 · 审核中', group: 'review', base: 'u5', build: function (uid) {
      authApply('enterprise', { co: '成都锦程建设工程有限公司', code: '91510100MA6C8T5R2Q', legal: '赵磊', shortName: '锦程建设', nameBasis: 'tradeName', registeredAddress: '成都市成华区建设路9号万科大厦B座11楼', address: '成都市成华区建设路9号万科大厦B座11楼', region: '四川省·成都市', contactName: '赵磊', contactPhone: '13500004567' }, 0); } },
    entry_construction_pending: { label: '企业入驻·建筑 · 待初审', group: 'review', base: 'u3', build: function (uid) {
      _demoEntryUnderReview(uid, 'construction', 'pending'); } },
    entry_agency_pending: { label: '企业入驻·服务商 · 待初审', group: 'review', base: 'u3', build: function (uid) {
      _demoEntryUnderReview(uid, 'agency', 'pending'); } },
    /* [M4-4] 旧企业合伙人 entry_partner_pending 场景已摘除 */
    entry_construction_first: { label: '企业入驻·建筑 · 待终审', group: 'review', base: 'u3', build: function (uid) {
      _demoEntryUnderReview(uid, 'construction', 'pending'); entryFirstApprove(uid, 'construction', '资料初审通过'); } },
    /* ---- 省级代理体系审核中（零付费，不扣入驻费，余额恒定） ---- */
    rev_province_pending: { label: '省代申请 · 待初审（零付费）', group: 'review', base: 'u3',
      build: function (uid) {
        if (window.AgentDemo) AgentDemo.reset();
        var A = window.AgentApply;
        if (!A) return;
        A.submitProvinceApplication({ uid: uid, companyName: '成都鼎信建设工程有限公司', uscc: '91510100MA5A1B2C3D', license: '营业执照', legalRep: '王强', contact: '王强', province: '云南省' });
      } },
    rev_province_first: { label: '省代申请 · 待终审（初审通过）', group: 'review', base: 'u3',
      build: function (uid) {
        if (window.AgentDemo) AgentDemo.reset();
        var A = window.AgentApply, S = window.AgentStore;
        if (!A) return;
        var r = A.submitProvinceApplication({ uid: uid, companyName: '成都鼎信建设工程有限公司', uscc: '91510100MA5A1B2C3D', license: '营业执照', legalRep: '王强', contact: '王强', province: '云南省' });
        var rec = r && r.record;
        if (rec && S) { rec.firstBy = '运营初审'; rec.firstAt = Date.now(); rec.firstNote = '资料初审通过，待终审'; S.saveProvince(rec); }
      } },
    /* C 已驳回 */
    rej_qual: { label: '持证个人入驻 · 已驳回', group: 'reject', base: 'u5', build: function (uid) {
      authApply('qual', { list: ['一级注册建造师（建筑工程）'] });
      authReject(uid, 'qual', '证书编号无法核验，请补充原件照片'); } },
    rej_partner: { label: '独立合伙人 · 已驳回', group: 'reject', base: 'u5', build: function (uid) {
      authApply('partner', { channel: ['社群'], intent: '推广获客', intro: '擅长社群推广，累计触达建筑企业客户 80 余家', experience: '曾负责成都区域建材渠道拓展 2 年' });
      authReject(uid, 'partner', '推广渠道信息不完整，请补充有效资源说明'); } },
    rej_enterprise: { label: '企业工商认证 · 已驳回', group: 'reject', base: 'u5', build: function (uid) {
      authApply('enterprise', { co: '成都锦程建设工程有限公司', code: '91510100MA6C8T5R2Q', legal: '赵磊', shortName: '锦程建设', nameBasis: 'tradeName', registeredAddress: '成都市成华区建设路9号万科大厦B座11楼', address: '成都市成华区建设路9号万科大厦B座11楼', region: '四川省·成都市', contactName: '赵磊', contactPhone: '13500004567' }, 0);
      authReject(uid, 'enterprise', '营业执照信息与登记不一致，请核对后重新提交'); } },
    rej_entry: { label: '企业入驻·建筑 · 已驳回', group: 'reject', base: 'u3', build: function (uid) {
      _demoEntryUnderReview(uid, 'construction', 'pending');
      entryReject(uid, 'construction', '企业资质材料不齐全，请补充建筑业企业资质证书', 'first'); } },
    rej_province: { label: '省代申请 · 已驳回（可补资料重提）', group: 'reject', base: 'u3',
      build: function (uid) {
        if (window.AgentDemo) AgentDemo.reset();
        var A = window.AgentApply, B = window.AgentBridge, S = window.AgentStore;
        if (!A) return;
        var r = A.submitProvinceApplication({ uid: uid, companyName: '成都鼎信建设工程有限公司', uscc: '91510100MA5A1B2C3D', license: '营业执照', legalRep: '王强', contact: '王强', province: '云南省' });
        if (r && r.record && B) {
          B.applySeed(B.seedToText(B.buildSeed([{ op: 'province.reject', id: r.record.id, rejectReason: '公司资质材料不齐全，请补充营业执照与省级代理授权说明' }])));
        }
      } },
    /* D 平台内部（与 C/B 端用户正交：五轨道全点亮 + isPlatformStaff 标记） */
    staff_internal: { label: '平台内部人员（运营）', group: 'staff', base: 'u10' }
  };

  /* ---------------- 演示场景 ↔ 工作台联动（栈 A → 栈 B） ----------------
     账号层是【账号身份】的权威，工作台场景键是【工作台视图】的权威。
     正向：仅当该场景声明了 workbench（省代代理域演示）时，才写工作台场景键、
           清空工作台状态缓存并写默认身份回声，使其下次启动按新场景重新播种。
           账号身份类场景（游客/注册/认证/入驻/申请审核/驳回/平台内部）不触碰工作台键：
           它们与工作台无关，此前无条件写 active 会让面板把"游客"回声成"省代"，并顺带删掉
           工作台 85KB 业务状态（2026-11-10 修正）。
     反向：工作台侧在 boot 与切场景/身份时写 engchain-workbench-echo（带 uid），preview
           侧栏与 profile 身份胶囊读取回声；跨域切换的意图由 applyPendingWorkbench() 补应用。
     展示口径：面板的"工作台身份"不再直接信回声，而是由 UI.workbenchAccess()（与工作台页
           同一闸门）+ UI.pinWorkbenchScene() 派生，回声只提供身份后缀。 */
  var WB_SCENARIO_KEY = 'engchain-v3-demo-scenario';
  var WB_STATE_KEY = 'engchain-v3-demo-state-v1';
  var WB_ECHO_KEY = 'engchain-workbench-echo';
  var WB_INTENT_KEY = 'engchain-workbench-intent';

  /* 清空工作台栈（场景键 / 状态机 / 待办意图 / 回声）。
     [P0-1 → 口径修正 2026-11-10] 账号离开代理身份（选到非代理场景或退出登录）即重置：
     不把上一个代理身份的场景键、85KB 状态机和"最后一张身份卡"留给下一个账号。 */
  function clearWorkbenchStack() {
    try {
      localStorage.removeItem(WB_SCENARIO_KEY);
      localStorage.removeItem(WB_STATE_KEY);
      localStorage.removeItem(WB_INTENT_KEY);
      localStorage.removeItem(WB_ECHO_KEY);
    } catch (e) {}
  }

  function workbenchSceneOf(demoKey) {
    var sc = DEMO_SCENARIOS[demoKey];
    /* 未声明工作台域 → ''（不再兜底 'active'：兜底会让身份类场景伪造省代回声） */
    return (sc && sc.workbench) || '';
  }

  function syncWorkbench(demoKey) {
    var wb = workbenchSceneOf(demoKey);
    /* 与工作台无关的场景：不写键、不写回声，并清空工作台栈（切走即重置） */
    if (!wb) { clearWorkbenchStack(); return ''; }
    try {
      localStorage.setItem(WB_SCENARIO_KEY, wb);
      localStorage.removeItem(WB_STATE_KEY);   /* 重播：同一场景键也可能要求恢复干净基线 */
      localStorage.removeItem(WB_INTENT_KEY);  /* 账号层已自行应用，撤销待办意图 */
      localStorage.setItem(WB_ECHO_KEY, JSON.stringify({
        scene: wb, identity: 'admin',
        mode: 'province', uid: (DEMO_SCENARIOS[demoKey] || {}).base || '',
        at: Date.now()
      }));
    } catch (e) {}
    return wb;
  }

  /* 工作台侧发起的跨域切换意图：账号层启动时补应用对应演示场景（幂等，5 分钟有效） */
  function applyPendingWorkbench() {
    var raw = null;
    try { raw = localStorage.getItem(WB_INTENT_KEY); } catch (e) { return null; }
    if (!raw) return null;
    var it = null;
    try { it = JSON.parse(raw); } catch (e) { it = null; }
    try { localStorage.removeItem(WB_INTENT_KEY); } catch (e) {}
    if (!it || !it.demoKey || !DEMO_SCENARIOS[it.demoKey]) return null;
    if (!it.at || (Date.now() - it.at) > 5 * 60000) return null;
    var r = applyDemoScenario(it.demoKey);
    return r && r.ok ? r : null;
  }

  function applyDemoScenario(key) {
    var sc = DEMO_SCENARIOS[key];
    if (!sc) return { ok: false, error: '未知演示场景：' + key };
    var uid = sc.base;
    /* 1. 还原干净基线（幂等、不串状态，余额回种子）；确保以该账号登录 */
    resetUserToSeed(uid);
    /* v2：无论是否切换账号，应用预设场景都把“外显署名”无条件重置回个人，
       防止同账号重复应用场景时沿用上一次手动选择的企业外显。 */
    try { if (window.UI && UI.state) UI.state.set({ displayOrgId: null, currentOrgId: null, orgRole: '', orgName: '' }); } catch (e) {}
    var cu0 = current();
    if (!cu0 || cu0.id !== uid) login(uid);
    /* 代理演示账号（u11 等非种子账号）：先补进用户表并登录，再采余额基线，保证 build 不动余额 */
    if (sc.ensure && (!current() || current().id !== uid)) {
      _ensureDemoAgentUser(uid, sc.ensure);
      login(uid);
    }
    var balBefore = window.BalanceStore ? { balance: BalanceStore.read().balance, frozen: BalanceStore.read().frozen } : null;
    /* 2. 进入目标态（终态无需 build） */
    if (typeof sc.build === 'function') sc.build(uid);
    var balAfter = window.BalanceStore ? { balance: BalanceStore.read().balance, frozen: BalanceStore.read().frozen } : null;
    var result = {
      ok: true, key: key, label: sc.label, group: sc.group, uid: uid,
      balanceBefore: balBefore, balanceAfter: balAfter,
      balanceUnchanged: !!(balBefore && balAfter && balBefore.balance === balAfter.balance && balBefore.frozen === balAfter.frozen)
    };
    if (typeof window.deriveIdentityStates === 'function') result.states = window.deriveIdentityStates().states;
    /* 3. 同步工作台（栈 B）：场景域 + 默认身份 + 清除陈旧工作台状态 */
    result.workbench = syncWorkbench(key);
    /* 4. 落记忆：此时状态与工作台场景域都已定稿，签名才代表"这个场景落地后的样子" */
    markDemoScenario(key);
    audit('演示场景', '调试面板', sc.label, '切换至：' + sc.label + (result.balanceUnchanged ? '（余额未变）' : ''));
    return result;
  }
  function demoScenarioList() {
    return Object.keys(DEMO_SCENARIOS).map(function (k) {
      return { key: k, label: DEMO_SCENARIOS[k].label, group: DEMO_SCENARIOS[k].group, base: DEMO_SCENARIOS[k].base };
    });
  }

  /* ---- 演示场景记忆：preview 侧栏与「我的·演示设置」双向回显的唯一真源 ----
     旧做法是两处下拉框各自"从当前身份反推是哪个预设场景"，有三处硬伤：
       a) 反推表 START_SEED 只收了 9 个种子账号，代理演示账号（u11）根本没有条目；
       b) preview 记的 lastScenarioKey 只是内存变量，刷新即丢；
       c) profile 的弹窗干脆不做反推，恒定落在占位项。
     改为"应用时记账、读取时验签"：applyDemoScenario() 落 {key, sig, at}，
     读取时签名必须与当前状态一致才认——页面内/后台任何真实操作改动了身份、认证、
     入驻、或省代记录状态，记忆立即失效，不会把真实推进误标回某个预设场景。
     工作台视图（场景键/主题/团队身份）刻意不进签名：它不改变账号身份。
     重置会连这条记忆一起清掉（resetAll 删除全部 engchain-* 键）。 */
  var DEMO_KEY = 'engchain-demo-scenario';

  /* 代理记录读取（按 uid 精确匹配；只读，不写任何数据） */
  function agentRecord(key, uid) {
    if (!uid) return null;
    try {
      var l = JSON.parse(LS.getItem(key) || '[]');
      if (!Array.isArray(l)) return null;
      for (var i = 0; i < l.length; i++) {
        if (l[i] && l[i].uid === uid) return l[i];
      }
      return null;
    } catch (e) { return null; }
  }
  function agentRecordStatus(key, uid) {
    var r = agentRecord(key, uid);
    return r ? String(r.status || '') : '';
  }
  /* 候选场景必须属于当前账号：否则"认出"某个预设后再点它会把账号切到别人身上 */
  function scenarioBelongsTo(key, uid) {
    var sc = DEMO_SCENARIOS[key];
    return !!(sc && sc.base === uid);
  }

  /* 身份签名（preview 的 curIdentitySig 直接委托到这里，全站只此一份口径）。
     组成＝账号身份的全部可变化维度：uid + 五轨道 + 入驻类型/阶段 + 各认证域 status
           + 省代记录 status（按 uid 精确匹配）。
     刻意不含工作台场景键：场景键是【视图】，切主题/切身份/开工作台都只改视图，
     不能据此判定"演示场景变了"（2026-11-10 修正：此前含 wb，导致工作台一活动，
     审核中/驳回等无关预设的记忆就被作废）；反过来，后台改代理状态必须让记忆失效，
     否则暂停/终止后下拉仍显示"已开通"。 */
  function demoScenarioSig() {
    try {
      var cu = current();
      var st = {};
      if (typeof window.deriveIdentityStates === 'function') {
        var d = window.deriveIdentityStates();
        st = (d && d.states) || {};
      }
      var e = (window.EntryStore && window.EntryStore.read) ? (window.EntryStore.read() || {}) : {};
      var a = (window.AuthStore && window.AuthStore.read) ? (window.AuthStore.read() || {}) : {};
      function s(k) { return st[k] || 'locked'; }
      var uid = cu ? cu.id : '';
      return [ uid,
        s('realname'), s('personal-entry'), s('partner'), s('enterprise'), s('entry'),
        e.type || '', e.status || '',
        (a.personalEntry && a.personalEntry.status) || '',
        (a.partner && a.partner.status) || '',
        (a.enterprise && a.enterprise.status) || '',
        agentRecordStatus('engchain-province-agents', uid) ].join('|');
    } catch (err) { return ''; }
  }

  function markDemoScenario(key, sig) {
    try {
      LS.setItem(DEMO_KEY, JSON.stringify({ key: key, sig: sig || demoScenarioSig(), at: Date.now() }));
    } catch (e) {}
  }

  /* 返回当前仍然有效的预设场景 key；验签不过 / 场景已下线 → '' （调用方回落到占位项） */
  function currentDemoScenario() {
    var raw = null;
    try { raw = LS.getItem(DEMO_KEY); } catch (e) { return ''; }
    if (!raw) return '';
    var it = null;
    try { it = JSON.parse(raw); } catch (e) { it = null; }
    if (!it || !it.key || !DEMO_SCENARIOS[it.key]) return '';
    return it.sig === demoScenarioSig() ? it.key : '';
  }

  /* 种子起点态反推（记忆不可用时的兜底）：九个种子账号"没被动过的样子"。
     仅当五轨道无审核中/驳回、点亮集合与入驻类型都与种子一致才认出场景；
     任何真实推进一律返回 ''，宁可落到占位项也不猜错。
     这张表此前只存在于 preview.html 里，profile 因为没有它而永远显示占位项——现在归到数据层。 */
  var DEMO_SEED_SIG = {
    u7: { key: 'guest',                 done: [],                                  type: null },
    u6: { key: 'registered',            done: [],                                  type: null },
    u5: { key: 'realname',              done: ['realname'],                        type: null },
    u4: { key: 'pro',                   done: ['realname', 'personal-entry'],      type: null },
    u9: { key: 'partner',               done: ['realname', 'partner'],             type: null },
    u3: { key: 'enterprise',            done: ['realname', 'enterprise'],          type: null },
    u1: { key: 'resident_construction', done: ['realname', 'enterprise', 'entry'], type: 'construction' },
    u2: { key: 'resident_agency',       done: ['realname', 'enterprise', 'entry'], type: 'agency' },
    u8: { key: 'realname',              done: ['realname'],                        type: null }
  };
  var DEMO_TRACKS = ['realname', 'personal-entry', 'partner', 'enterprise', 'entry'];

  /* 代理域 / 省代申请态反推（2026-11-10 新增）：这些状态由代理记录 status 唯一确定，
     不依赖场景键，也不依赖记忆。只在状态唯一且候选场景的 base 就是当前账号时才返回。 */
  function inferByAgent(cu) {
    var uid = cu && cu.id;
    if (!uid) return '';
    var pa = agentRecord('engchain-province-agents', uid);
    var paStatus = pa ? String(pa.status || '') : '';
    if (paStatus === 'active') {
      if (scenarioBelongsTo('province_agent_active', uid)) return 'province_agent_active';
    }
    if (paStatus === 'suspended' && scenarioBelongsTo('province_agent_suspended', uid)) return 'province_agent_suspended';
    if (paStatus === 'terminated' && scenarioBelongsTo('province_agent_terminated', uid)) return 'province_agent_terminated';
    if (paStatus === 'pending') {
      var k = (pa && pa.firstBy) ? 'rev_province_first' : 'rev_province_pending';
      return scenarioBelongsTo(k, uid) ? k : '';
    }
    if (paStatus === 'rejected' && scenarioBelongsTo('rej_province', uid)) return 'rej_province';
    return '';
  }

  function inferDemoScenario() {
    if (typeof window.deriveIdentityStates !== 'function') return '';
    try {
      var cu = current();
      /* 1. 代理域/省代申请态：状态确定即可认，代理演示账号（u11）此前完全没有条目 */
      var agentKey = inferByAgent(cu);
      if (agentKey) return agentKey;
      /* 2. 干净种子起点态：九个种子账号"没被动过的样子"。
         候选场景的 base 必须就是当前账号（历史上 u8 会被认成 u5 的 realname 预设，
         点一下就会切走账号，属同一类"认错"） */
      var exp = cu && DEMO_SEED_SIG[cu.id];
      if (!exp || !scenarioBelongsTo(exp.key, cu.id)) return '';
      var st = (window.deriveIdentityStates() || {}).states || {};
      var e = (window.EntryStore && window.EntryStore.read) ? (window.EntryStore.read() || {}) : {};
      for (var i = 0; i < DEMO_TRACKS.length; i++) {
        var x = st[DEMO_TRACKS[i]];
        if (x === 'review' || x === 'reject') return '';
      }
      var doneNow = DEMO_TRACKS.filter(function (k) { return st[k] === 'done'; }).sort();
      var doneExp = exp.done.slice().sort();
      if (doneNow.length !== doneExp.length) return '';
      for (var j = 0; j < doneNow.length; j++) { if (doneNow[j] !== doneExp[j]) return ''; }
      if ((e.type || null) !== (exp.type || null)) return '';
      return exp.key;
    } catch (err) { return ''; }
  }

  /* 平台内部人员判定：当前登录账号带 isPlatformStaff 标记即为运营方（与 C/B 端身份正交）。
     纯只读判定，不写任何数据；供 IdentityPolicy / 运营台门控 / 全部功能页统一调用。 */
  function isPlatformStaff() {
    try { var cu = current(); return !!(cu && cu.isPlatformStaff); } catch (e) { return false; }
  }

  /* ---- 启动一致性：业务 Store 与用户表对齐（修复"我的"等页身份误降级为注册会员） ----
     权威：用户表 engchain-users；login()/authApply/entryApply 均维护"stores == 当前用户快照"。
     破坏该不变量的历史路径：
       1) preview.html alignOnLoad 在 Store 为空时按 rawState().status 盲写基线（旧默认 registered）
       2) login.html 手动登录 fallback 硬编码 status:'registered'（未匹配用户表即降级且无法恢复）
       3) 全新/重置后 Store 为空，无任何身份初始化
     规则：Store 无任何认证/入驻 且 非显式退出 且 无演示覆盖标记 时，
           以用户表当前账号（DataBus.current()）快照补齐 Store 与 state.status。
           不覆盖：显式退出、已有身份数据、preview 演示状态选择器（demoOverride 标记）。 */
  function ensureCurrentSynced() {
    try {
      if (!window.UI || !UI.state || !window.AuthStore || !window.EntryStore) return;
      var st = UI.state.get();
      if (isGuest()) return;                          /* [S5] 统一游客判断 */
      if (st.demoOverride) return;                    /* 历史演示标记残留 → 尊重 */
      var u = current();
      if (!u || u.status === 'guest') return;         /* 游客 → 不写身份 */
      /* 会员演示档首屏同步：种子带 tier 且当前会员未激活 → 按种子恢复；无种子不动。
         与 login() 注入同口径，避免刷新/直达页面丢失演示会员档。 */
      try {
        if (window.MemberStore && u.member && u.member.tier && u.member.tier !== 'none' && !MemberStore.isActive()) {
          MemberStore.restore(u.member);
        }
      } catch (e) {}
      var a = AuthStore.read(), e = EntryStore.read();
      var snapA = u.auth || {}, snapE = u.entry || {};
      /* [S4 FIX] 一致性校验：L2 Store 与 L1 用户表快照关键字段不一致 → 重对齐 */
      var authMatch = (!!(a && a.enterprise && a.enterprise.ok)) === (!!(snapA.enterprise && snapA.enterprise.ok))
        && (!!(a && a.realname && a.realname.ok)) === (!!(snapA.realname && snapA.realname.ok))
        && (!!(a && a.partner && a.partner.ok)) === (!!(snapA.partner && snapA.partner.ok))
        && (!!(a && (a.qual && a.qual.ok || a.personalQual && a.personalQual.ok || a.personalEntry && a.personalEntry.ok)))
        === (!!(snapA && (snapA.qual && snapA.qual.ok || snapA.personalQual && snapA.personalQual.ok || snapA.personalEntry && snapA.personalEntry.ok)));
      var entryMatch = (!!(e && e.active && e.status === 'active')) === (!!(snapE.active && snapE.status === 'active'));
      if (authMatch && entryMatch) return;            /* 一致 → 尊重，不覆盖 */
      /* [Q3] 对齐前不再为 u11 补写 partner 兼任标记；省代负责人不叠加独立合伙人，
         尊重 L1 用户表快照中的 partner 状态（默认未通过）。 */
      /* 不一致 → 按 L1 用户表重对齐 L2 */
      var st2 = statusOf(u);
      AuthStore.write(JSON.parse(JSON.stringify(snapA)));
      EntryStore.write(JSON.parse(JSON.stringify(snapE)));
      UI.state.set({
        user: u.name, company: u.company || '', account: u.account || '',
        loggedIn: true, status: st2,
        member: (st2 === 'resident' || st2 === 'enterprise' || st2 === 'pro' || st2 === 'partner')
      });
    } catch (err) { /* 对齐失败不阻塞页面 */ }
  }

  /* 模块加载即对齐一次：每个页面加载 databus 时执行，保证"我的"等页延续用户表真实身份 */
  ensureCurrentSynced();

  return {
    USERS_KEY: USERS_KEY, HIST_KEY: HIST_KEY, AUDIT_KEY: AUDIT_KEY,
    users: loadUsers, byId: byId, byMobile: byMobile, current: current, history: history,
    login: login, logout: logout, resetAll: resetAll, audit: audit, syncUser: syncUser, grantCredits: grantCredits, grantCash: grantCash, revokeGrant: revokeGrant, stats: stats, isGuest: isGuest,
    ensureCurrentSynced: ensureCurrentSynced,
    /* 账号注销链路 */
    closeRequest: closeRequest, isClosing: isClosing, detectCloseIssues: detectCloseIssues,
    requestClose: requestClose, revokeClose: revokeClose, reviewClose: reviewClose,
    dismissCloseResult: dismissCloseResult, finalizeClose: finalizeClose,
    seed: seedUsers,
    /* Phase 2 运营中心 */
    SUPPLY_KEY: SUPPLY_KEY, supply: loadSupply, supplyAudit: supplyAudit,
    /* L1 统一供需发布/审核 */
    publishSupply: publishSupply, supplyApprove: supplyApprove, supplyReject: supplyReject, supplyList: supplyList,
    /* [分片D P0-02/P0-05] 类型注册表 + 统一目录/查找 API（C/X/N 分片稳定签名，勿再变） */
    TYPE_MAP: TYPE_MAP, resolveType: resolveType, getListing: getListing, getRecord: getRecord,
    ORDERS_KEY: ORDERS_KEY, orders: loadOrders, orderCalc: orderCalc,
    orderTransition: orderTransition, orderAdvanceMilestone: orderAdvanceMilestone, addOrder: addOrder,
    markOrderRefunded: markOrderRefunded,
    unlockTtlDays: unlockTtlDays, unlockOrderState: unlockOrderState,
    MSG_KEY: MSG_KEY, messages: loadMessages, publishMessage: publishMessage, pushDirectMessage: pushDirectMessage,
    enqueuePushTask: enqueuePushTask, listPushTasks: listPushTasks,
    /* Phase 3 用户与认证中心 */
    TYPE_LABEL: TYPE_LABEL,
    statusOf: statusOf, tagOf: tagOf, entryFeeOf: entryFeeOf,
    authApprove: authApprove, authReject: authReject,
    authApply: authApply, authRenew: authRenew,
    applyRegionChange: applyRegionChange,
    entryApply: entryApply,
    entryApprove: entryApprove, entryReject: entryReject,
    entryFirstApprove: entryFirstApprove, entryFinalApprove: entryFinalApprove,
    toggleBan: toggleBan, isBanned: isBanned, entryFees: loadEntryFees, ENTRYFEE_KEY: ENTRYFEE_KEY,
    /* Phase 4 资金中心 */
    WDL_KEY: WDL_KEY, INV_KEY: INV_KEY,
    withdrawals: loadWithdrawals, withdrawalFrozen: withdrawalFrozen,
    withdrawalApply: withdrawalApply, withdrawalApprove: withdrawalApprove, withdrawalReject: withdrawalReject, withdrawalCancel: withdrawalCancel,
    withdrawalFirstApprove: withdrawalFirstApprove, withdrawalFinalApprove: withdrawalFinalApprove,
    ensureDemoWithdrawals: ensureDemoWithdrawals,
    invoices: loadInvoices, invoiceUpdate: invoiceUpdate, ensureInvoiceTitles: ensureInvoiceTitles,
    invoiceApply: invoiceApply, invoiceApprove: invoiceApprove, invoiceReject: invoiceReject, invoiceList: invoiceList,
    violations: loadViolations, violationPunish: violationPunish,
    violations: loadViolations, violationPunish: violationPunish,
    /* Phase 5 分销中心 */
    DIST_TEAM_KEY: DIST_TEAM_KEY, DIST_FLOW_KEY: DIST_FLOW_KEY,
    distTeam: loadDistTeam, distFlows: loadDistFlows, distStat: distStat,
    distSettle: distSettle, distPay: distPay,
    /* Phase 6 风控合规中心 */
    QUAL_KEY: QUAL_KEY, qualifications: loadQualifications,
    PUNISH_STEPS: PUNISH_STEPS,
    /* v3.1：简历投递门控 */
    canDeliverResume: canDeliverResume,
    /* 演示场景工厂（preview 调试面板 / 自动化） */
    resetUserToSeed: resetUserToSeed,
    applyDemoScenario: applyDemoScenario,
    demoScenarioList: demoScenarioList,
    /* 场景记忆读取（preview 侧栏 / 「我的·演示设置」共用） */
    currentDemoScenario: currentDemoScenario,
    inferDemoScenario: inferDemoScenario,
    demoScenarioSig: demoScenarioSig,
    /* 演示场景 ↔ 工作台联动（预览侧栏 / 个人中心读取回声与补应用意图） */
    applyPendingWorkbench: applyPendingWorkbench,
    workbenchSceneOf: workbenchSceneOf,
    clearWorkbenchStack: clearWorkbenchStack,
    WB_ECHO_KEY: WB_ECHO_KEY, WB_SCENARIO_KEY: WB_SCENARIO_KEY,
    isPlatformStaff: isPlatformStaff,
    /* v2.0：内存缓存管理 */
    invalidateCache: function (key) { _cacheClear(key); }
  };

  /* [Bug D 数据层根治] 跨文档联动：其它标签页/文档写入 engchain-* 业务数据后，
     本页 DataBus 的 users/orders/entryFees 等读穿内存缓存若不清，会一直渲染旧数据
     （如总览首页停留时，后台审批/调试面板改了用户状态，KPI 与待办不刷新）。
     在数据层统一监听 storage：业务键变更即清空本页 DataBus 缓存，下次读取自动重建；
     主题/侧栏等偏好键与纯 UI 解锁键不涉及 DataBus 缓存，跳过。
     这样所有后台页/App 页无需各自再写一遍失效逻辑，杜绝遗漏。 */
  try {
    if (typeof window !== 'undefined' && window.addEventListener) {
      var _SKIP_CACHE_KEYS = { 'engchain-theme': 1, 'engchain-sidenav': 1, 'engchain-unlocked': 1, 'engchain-personal-unlocks': 1 };
      window.addEventListener('storage', function (e) {
        if (!e || !e.key) return;
        if (String(e.key).indexOf('engchain-') !== 0) return;
        if (_SKIP_CACHE_KEYS[e.key]) return;
        _cacheClear();   /* 全量失效，读穿时按最新 localStorage 重建，简单且不会漏键 */
      });
    }
  } catch (eStorageBind) { /* 无 storage 环境（如 Node 桩）静默跳过 */ }
})();
