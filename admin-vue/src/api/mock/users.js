/**
 * 用户数据模块
 * 数据来源：旧版 databus.js seedUsers()
 * 共 10 个用户画像，覆盖六级身份 × 三类入驻 × 差异权益
 */

const now = Date.now()
const DAY = 864e5
const YEAR = 365 * DAY

// 用户种子数据（与旧版完全一致）
const seedUsers = [
  {
    id: 'u1', name: '陈建国', company: '四川省蜀建第九建筑工程有限公司', account: 'chenjianguo@engchain.cn', pwd: 'demo8888',
    mobile: '13800001234', avatar: '陈', tag: '入驻企业 · 建筑', status: 'resident',
    identity: { personal: 'verified', enterprise: 'resident', entryTypes: ['construction'] },
    auth: {
      realname: { ok: true, ts: now - DAY * 30, name: '陈建国', idNo: '510107199003151232', mobile: '138****1234', idMask: '5101**********1232' },
      enterprise: { ok: true, expireAt: now + YEAR, co: '四川省蜀建第九建筑工程有限公司', code: '91510107MA6C9LKD1X', legal: '陈建国', shortName: '蜀建九建', nameBasis: 'tradeName', nameProof: [], region: '四川省·成都市', registeredAddress: '成都市武侯区天府大道北段1700号蜀建大厦15楼', address: '成都市武侯区天府大道北段1700号蜀建大厦15楼', contactName: '陈建国', contactPhone: '13800001234', contactWechat: 'cj_franchise', founded: '2008-03-18', capital: '5000万元', staffSize: '101-500人', industry: '房屋建筑业', scope: '房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 机电设备安装工程 · 建筑幕墙工程 · 钢结构工程 · 地基基础工程 · 环保工程 · 城市及道路照明工程 · 特种工程（结构补强）施工；建筑材料销售', website: 'https://www.shujian9.example.com' },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: true, list: ['建筑业企业资质 · 建筑工程施工总承包贰级'] },
      qual: { ok: true, list: ['建筑业企业资质 · 建筑工程施工总承包贰级'] },
      payment: { ok: true, ts: now - DAY * 60 }
    },
    entry: {
      type: 'construction', types: ['construction'], orderId: 'EN20260601001', status: 'active', active: true,
      paidAt: now - DAY * 60, expireAt: now + YEAR, fee: 2998,
      co: '四川省蜀建第九建筑工程有限公司', creditCode: '91510107MA6C9LKD1X',
      contact: '陈建国', tel: '13800001234',
      scope: '房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 机电设备安装工程 · 建筑幕墙工程 · 钢结构工程 · 地基基础工程 · 环保工程 · 城市及道路照明工程 · 特种工程（结构补强）',
      qualifications: [
        { name: '建筑工程施工总承包', level: '贰级', no: 'D251107193', expireAt: '2027-12-31', image: '' },
        { name: '市政公用工程施工总承包', level: '叁级', no: 'D351107194', expireAt: '2028-06-30', image: '' }
      ],
      intro: {
        founded: '2008', capital: '5000', staffSize: '101-500人',
        desc: '四川省蜀建第九建筑工程有限公司成立于2008年，是一家集房屋建筑、市政公用、装饰装修、机电安装于一体的综合性建筑施工企业。公司注册资本5000万元，拥有建筑工程施工总承包贰级、市政公用工程施工总承包叁级等多项资质。现有员工300余人，其中高级工程师20人，一级建造师15人，二级建造师30人。公司先后承建了成都天府新区多个重点项目，累计施工面积超过200万平方米，工程合格率100%，多次获得"四川省优质工程奖"、"成都市安全文明工地"等荣誉。公司秉承"质量第一、信誉至上"的经营理念，致力于为客户提供优质、高效、安全的建筑服务。'
      },
      cases: [
        { name: '成都天府新区锦澜商业中心项目', type: '房屋建筑', amount: '32000', startDate: '2023-03-01', endDate: '2025-06-30', desc: '项目位于成都天府新区核心商务区，总建筑面积约18万平方米，包含两栋甲级写字楼、一栋商业裙楼及地下三层车库。我司承担总承包施工，涵盖基坑支护、主体结构、机电安装、装饰装修全流程。项目采用BIM技术进行全过程管理，荣获2024年度四川省建设工程"天府杯"银奖。施工期间实现零安全事故，主体结构提前45天封顶。', images: [] },
        { name: '成都市武侯区科华路道路改造工程', type: '市政公用', amount: '8600', startDate: '2022-05-01', endDate: '2023-11-30', desc: '项目对成都市武侯区三条主干道进行综合改造，道路总长4.2公里，包含路面翻新、雨污管网分流、绿化景观提升、照明系统更新及交通设施完善。施工期间采用半幅通行方案，最大限度减少对市民出行的影响。项目竣工验收评定为优良工程。', images: [] }
      ],
      address: { province: '四川省', city: '成都市', district: '武侯区', detail: '天府大道北段1700号蜀建大厦15楼' },
      website: 'https://www.shujian9.example.com', attachments: []
    },
    balance: { balance: 1286.50, frozen: 200, totalIn: 13486.50 },
    credits: { balance: 2350 }
  },
  {
    id: 'u2', name: '李雅', company: '四川蓉信工程服务有限公司', account: 'liya@engchain.cn', pwd: 'demo8888',
    mobile: '13700002345', avatar: '李', tag: '入驻企业 · 服务商', status: 'resident',
    identity: { personal: 'verified', enterprise: 'resident', entryTypes: ['agency'] },
    auth: {
      realname: { ok: true, ts: now - DAY * 45, name: '李雅', idNo: '510108198807102243', mobile: '137****2345', idMask: '5101**********2243' },
      enterprise: { ok: true, expireAt: now + YEAR, co: '四川蓉信工程服务有限公司', code: '91510100MA6C7R882Q', legal: '李雅', shortName: '蓉信工程', nameBasis: 'tradeName', nameProof: [], region: '四川省·成都市', registeredAddress: '成都高新区天府三街69号新希望国际B座1806', address: '成都高新区天府三街69号新希望国际B座1806', contactName: '李雅', contactPhone: '13700002345', contactWechat: 'liya_rongxin', founded: '2015-06-09', capital: '200万元', staffSize: '11-50人', industry: '专业技术服务业', scope: '工程造价咨询 · 招标代理 · 工程管理服务 · 房地产经纪 · 政府采购代理', website: 'https://www.rongxin-gc.example.com' },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: true, list: ['房地产经纪机构备案', '工程造价咨询乙级'] },
      qual: { ok: true, list: ['房地产经纪机构备案', '工程造价咨询乙级'] },
      payment: { ok: true, ts: now - DAY * 40 }
    },
    entry: {
      type: 'agency', types: ['agency'], orderId: 'EN20260615001', status: 'active', active: true,
      paidAt: now - DAY * 40, expireAt: now + YEAR, fee: 2998, co: '四川蓉信工程服务有限公司', creditCode: '91510100MA6C7R882Q', contact: '李雅', tel: '13700002345',
      scope: '工程造价咨询 · 招标代理 · 工程管理服务 · 房地产经纪',
      qualifications: [
        { name: '工程造价咨询', level: '乙级', no: '乙2023051', expireAt: '2027-09-30', image: '' },
        { name: '房地产经纪机构备案', level: '备案', no: '川房经备〔2023〕0517号', expireAt: '2028-05-31', image: '' }
      ],
      intro: {
        founded: '2015', capital: '200', staffSize: '11-50人',
        desc: '四川蓉信工程服务有限公司成立于2015年，专注工程造价咨询、招标代理与工程管理服务，累计服务建筑企业60余家，承接咨询项目300余个。'
      },
      cases: [
        { name: '成都高新区新川科技园二期造价咨询项目', type: '造价咨询', amount: '68', startDate: '2024-03-01', endDate: '2025-09-30', desc: '为总建筑面积26万平方米的科技园二期提供全过程造价咨询，累计核减工程造价1.2亿元。', images: [] },
        { name: '成都天府新区锦澜商业中心招标代理服务', type: '招标代理', amount: '120', startDate: '2023-01-10', endDate: '2023-12-20', desc: '承担项目8个标段的招标代理，平均节资率6.8%。', images: [] }
      ],
      address: { province: '四川省', city: '成都市', district: '高新区', detail: '天府三街69号新希望国际B座1806' },
      website: 'https://www.rongxin-gc.example.com', attachments: []
    },
    balance: { balance: 8600, frozen: 1200, totalIn: 51200 },
    credits: { balance: 1200 }
  },
  {
    id: 'u3', name: '王强', company: '成都鼎信建设工程有限公司', account: 'wangqiang@engchain.cn', pwd: 'demo8888',
    mobile: '13600003456', avatar: '王', tag: '企业认证', status: 'enterprise',
    identity: { personal: 'verified', enterprise: 'verified', entryTypes: [] },
    auth: {
      realname: { ok: true, ts: now - DAY * 20, name: '王强', idNo: '510105198511203310', mobile: '136****3456', idMask: '5101**********3310' },
      enterprise: { ok: true, expireAt: now + YEAR, co: '成都鼎信建设工程有限公司', code: '91510100MA5A1B2C3D', legal: '王强', shortName: '鼎信建设', nameBasis: 'tradeName', nameProof: [], region: '四川省·成都市', registeredAddress: '成都市青羊区西御街3号百扬大厦A座12楼', address: '成都市青羊区西御街3号百扬大厦A座12楼', contactName: '王强', contactPhone: '13600003456', contactWechat: 'dx_wangqiang', founded: '2012-09-20', capital: '300万元', staffSize: '11-50人', industry: '房屋建筑业', scope: '房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 地基基础工程', website: 'https://www.dingxin-js.example.com' },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: false, list: [] },
      qual: { ok: false, list: [] },
      payment: { ok: false, ts: 0 }
    },
    entry: {
      type: 'construction', types: ['construction'], orderId: null,
      status: 'pending', active: false, paidAt: 0, expireAt: now + YEAR, fee: 0,
      co: '成都鼎信建设工程有限公司', creditCode: '91510100MA5A1B2C3D',
      contact: '王强', tel: '13600003456', submittedAt: now - DAY * 2,
      scope: '房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 地基基础工程',
      qualifications: [
        { name: '建筑工程施工总承包', level: '叁级', no: 'D351107196', expireAt: '2028-09-30', image: '' }
      ],
      intro: {
        founded: '2012', capital: '300', staffSize: '11-50人',
        desc: '成都鼎信建设工程有限公司成立于2012年，注册于成都市青羊区，主营房屋建筑、市政公用与建筑装修装饰工程。公司注册资本300万元，现有员工86人，其中注册建造师8人、中级以上职称技术人员21人。近三年累计完成施工产值约3.2亿元，承建项目包括青羊区社区综合体改造、温江区市政道路提升等，工程一次性验收合格率100%。'
      },
      cases: [
        { name: '成都市青羊区社区综合体改造工程', type: '房屋建筑', amount: '4200', startDate: '2024-03-01', endDate: '2025-08-30', desc: '总建筑面积约3.2万平方米，涵盖既有建筑结构加固、外立面改造、室内装修及机电安装，采用装配式工艺缩短工期40天。', images: [] },
        { name: '成都市温江区市政道路提升工程', type: '市政公用', amount: '2600', startDate: '2023-06-01', endDate: '2024-05-30', desc: '改造道路总长3.6公里，含路面翻新、雨污分流管网、照明与绿化配套，施工期间分段落半幅通行，未影响周边居民出行。', images: [] }
      ],
      address: { province: '四川省', city: '成都市', district: '青羊区', detail: '西御街3号百扬大厦A座12楼' },
      website: 'https://www.dingxin-js.example.com',
      attachments: ['营业执照', '建筑工程施工总承包叁级证书', '安全生产许可证', '办公场所租赁合同']
    },
    balance: { balance: 320, frozen: 0, totalIn: 1320 },
    credits: { balance: 300 }
  },
  {
    id: 'u4', name: '张敏', company: '', account: 'zhangmin@engchain.cn', pwd: 'demo8888',
    mobile: '13900005678', avatar: '张', tag: '个人专业入驻', status: 'pro',
    identity: { personal: 'professional', enterprise: 'none', entryTypes: [] },
    auth: {
      realname: { ok: true, ts: now - DAY * 60, name: '张敏', idNo: '510107199006122023', mobile: '139****5678', idMask: '5101**********2023' },
      enterprise: { ok: false, expireAt: 0 },
      personalQual: { ok: true, list: ['一级建造师 · 建筑工程', '注册安全工程师'] },
      personalEntry: {
        ok: true, status: 'approved', note: '', submittedAt: now - DAY * 50,
        list: [{ name: '一级建造师（建筑工程）', no: '川151201801237', image: '' }, { name: '注册安全工程师', no: '202002100145', image: '' }],
        certs: [],
        profile: {
          basic: { gender: '女', birth: '1990-06', location: '四川省成都市高新区', jobStatus: '在职-考虑机会', mobile: '13900005678' },
          education: [
            { school: '四川大学', major: '土木工程', degree: '本科', start: '2008-09', end: '2012-06', certFile: '' },
            { school: '西南交通大学', major: '建筑与土木工程', degree: '硕士', start: '2012-09', end: '2015-06', certFile: '' }
          ],
          work: [
            { company: '四川省蜀建第九建筑工程有限公司', position: '项目技术负责人', start: '2015-07', end: '2022-08', desc: '负责房建项目现场技术管理，参与3个总承包项目的施工组织设计编制与现场协调，管理施工班组约80人，累计完成产值约4.2亿元。' },
            { company: '成都锦澜置业有限公司', position: '工程主管', start: '2022-09', end: '至今', desc: '负责地产项目工程管理，统筹总包、监理、分包单位，管控进度、质量、安全，累计管理项目面积约25万平方米。' }
          ],
          project: [
            { name: '成都天府新区锦澜国际社区项目', role: '现场技术负责人', time: '2017-2020', desc: '26万㎡住宅社区项目，负责主体结构施工技术管理，解决深基坑、高支模等技术难题。' },
            { name: '成都锦澜·云庭住宅项目', role: '工程主管', time: '2022-2025', desc: '30万㎡住宅开发项目，统筹工程全流程管理，实现按期交付，业主满意度95%。' }
          ],
          skills: ['一级建造师', '注册安全工程师', 'BIM建模', '项目管理', '施工组织设计', '质量管控', '安全管理'],
          jobIntent: { position: '工程项目经理', salary: '25-35K', location: '成都', workType: '全职' },
          intro: '10年建筑行业从业经验，拥有一级建造师（建筑工程）和注册安全工程师双证。熟悉房建项目全流程管理，具备丰富的现场技术管理和团队协调经验。曾参与多个大型商业综合体和住宅项目建设，累计管理面积超50万平方米。工作认真负责，具备良好的沟通协调能力和抗压能力。',
          resumeFile: '张敏-个人简历.pdf'
        }
      },
      enterpriseQual: { ok: false, list: [] },
      qual: { ok: true, list: ['一级建造师 · 建筑工程', '注册安全工程师'] },
      payment: { ok: false, ts: 0 }
    },
    entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
    balance: { balance: 150, frozen: 0, totalIn: 650 },
    credits: { balance: 800 }
  },
  {
    id: 'u5', name: '赵磊', company: '', account: 'zhaolei@engchain.cn', pwd: 'demo8888',
    mobile: '13500004567', avatar: '赵', tag: '个人认证', status: 'realname',
    identity: { personal: 'verified', enterprise: 'none', entryTypes: [] },
    auth: {
      realname: { ok: true, ts: now - DAY * 10, name: '赵磊', idNo: '510104199408072314', mobile: '135****4567', idMask: '5101**********2314' },
      enterprise: {
        ok: false, expireAt: 0, status: 'pending', submittedAt: now - DAY * 3,
        co: '成都锦程建设工程有限公司', code: '91510100MA6C8T5R2Q', legal: '赵磊', shortName: '锦程建设',
        nameBasis: 'tradeName', nameProof: [], region: '四川省·成都市',
        registeredAddress: '成都市成华区建设路9号万科大厦B座11楼', address: '成都市成华区建设路9号万科大厦B座11楼',
        contactName: '赵磊', contactPhone: '13500004567', contactWechat: 'zhaolei_jc',
        founded: '2017-04-11', capital: '1000万元', staffSize: '51-100人', industry: '房屋建筑业',
        scope: '房屋建筑工程 · 市政公用工程 · 建筑装修装饰工程 · 地基基础工程 · 消防设施工程',
        website: 'https://www.jincheng-js.example.com',
        attachments: ['营业执照', '建筑工程施工总承包贰级证书', '开户许可证']
      },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: false, list: [] },
      qual: { ok: false, list: [] },
      payment: { ok: false, ts: 0 }
    },
    entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
    balance: { balance: 0, frozen: 0, totalIn: 500 },
    credits: { balance: 500 }
  },
  {
    id: 'u6', name: '刘洋', company: '', account: 'liuyang@engchain.cn', pwd: 'demo8888',
    mobile: '13400005678', avatar: '刘', tag: '注册会员', status: 'registered',
    identity: { personal: 'none', enterprise: 'none', entryTypes: [] },
    auth: {
      realname: { ok: false, ts: 0 },
      enterprise: { ok: false, expireAt: 0 },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: false, list: [] },
      qual: { ok: false, list: [] },
      payment: { ok: false, ts: 0 }
    },
    entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
    balance: { balance: 0, frozen: 0, totalIn: 0 },
    credits: { balance: 100 }
  },
  {
    id: 'u7', name: '游客', company: '', account: '', pwd: '', avatar: '游', tag: '游客 · 未登录', status: 'guest',
    identity: { personal: 'none', enterprise: 'none', entryTypes: [] },
    auth: {
      realname: { ok: false, ts: 0 },
      enterprise: { ok: false, expireAt: 0 },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: false, list: [] },
      qual: { ok: false, list: [] },
      payment: { ok: false, ts: 0 }
    },
    entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
    balance: { balance: 0, frozen: 0, totalIn: 0 },
    credits: { balance: 0 }
  },
  {
    /* [M4-4] u8 旧企业合伙人定点清零：回退为实名普通用户，移除 resident/partner 入驻与押金冻结 */
    id: 'u8', name: '周航', company: '', account: 'zhouhang@engchain.cn', pwd: 'demo8888',
    mobile: '13300008901', avatar: '周', tag: '实名用户', status: 'verified',
    identity: { personal: 'verified', enterprise: 'none', entryTypes: [] },
    auth: {
      realname: { ok: true, ts: now - DAY * 90, name: '周航', idNo: '510116199205093313', mobile: '133****8901', idMask: '5101**********3313' },
      enterprise: { ok: false, expireAt: 0 },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: false, list: [] },
      qual: { ok: false, list: [] },
      payment: { ok: false, ts: 0 }
    },
    entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
    balance: { balance: 0, frozen: 0, totalIn: 0 },
    credits: { balance: 0 }
  },
  {
    id: 'u9', name: '孙小美', company: '', account: 'sunxiaomei@engchain.cn', pwd: 'demo8888',
    mobile: '13200009012', avatar: '孙', tag: '独立合伙人', status: 'partner',
    identity: { personal: 'partner', partner: true, enterprise: 'none', identities: ['realname', 'partner'], entryTypes: [] },
    auth: {
      realname: { ok: true, ts: now - DAY * 15, name: '孙小美', idNo: '510107199509162027', mobile: '132****9012', idMask: '5101**********2027' },
      enterprise: { ok: false, expireAt: 0 },
      personalQual: { ok: false, list: [] },
      personalEntry: { ok: false, status: '', list: [], certs: [], profile: { basic: {}, education: [], work: [], project: [], skills: [], jobIntent: {}, intro: '', resumeFile: '', regStatus: null, socialSecurity: null } },
      enterpriseQual: { ok: false, list: [] },
      partner: {
        ok: true, status: 'approved', note: '', submittedAt: now - DAY * 10, approvedAt: now - DAY * 8,
        channel: ['朋友圈', '社群', '短视频'], intent: '两者兼有',
        intro: '建筑行业5年从业经验，拥有丰富的行业人脉资源，擅长通过社群和短视频进行推广。',
        experience: '曾担任某建材公司区域经理，负责渠道拓展和客户维护，年销售额超500万。', profitConfig: {}
      },
      qual: { ok: false, list: [] },
      payment: { ok: false, ts: 0 }
    },
    entry: { type: null, types: [], orderId: null, status: null, active: false, paidAt: 0, expireAt: 0, note: '' },
    balance: { balance: 2680, frozen: 0, totalIn: 5680 },
    credits: { balance: 1200 }
  },
  {
    id: 'u10', name: '周平台', company: '成都工程链数字科技有限公司', account: 'platform@engchain.cn', pwd: 'demo8888',
    mobile: '13000000000', avatar: '周', tag: '平台内部 · 运营', status: 'resident',
    isPlatformStaff: true,
    identity: { personal: 'verified', enterprise: 'resident', entryTypes: ['construction', 'agency'], identities: ['realname', 'personal-entry', 'enterprise', 'entry'] },
    auth: {
      realname: { ok: true, ts: now - DAY * 365, name: '周平台', idNo: '510107198002032317', mobile: '130****0000', idMask: '5101**********2317' },
      enterprise: { ok: true, expireAt: now + YEAR, co: '成都工程链数字科技有限公司', code: '91510100MA6P4T2K8L', legal: '周平台', shortName: '工程链科技', nameBasis: 'tradeName', nameProof: [], region: '四川省·成都市', registeredAddress: '成都市高新区天府五街200号菁蓉汇7号楼6层', address: '成都市高新区天府五街200号菁蓉汇7号楼6层', contactName: '周平台', contactPhone: '13000000000', contactWechat: 'engchain_ops', founded: '2023-11-08', capital: '1000万元', staffSize: '51-100人', industry: '软件和信息技术服务业', scope: '软件开发 · 信息技术服务 · 平台运营管理 · 企业服务', website: 'https://www.engchain.example.com' },
      personalQual: { ok: true, list: ['平台运营管理员资质'] },
      personalEntry: { ok: true, status: 'approved', list: [{ name: '平台运营管理员', no: 'PT2026001', image: '' }], certs: [], profile: { basic: {}, education: [], work: [], project: [], skills: [], jobIntent: {}, intro: '', resumeFile: '' } },
      /* [M4 收口] u10 平台运营不携带旧企业合伙人 partner 标记（isPlatformStaff/全量视角保留） */
      enterpriseQual: { ok: true, list: ['平台运营资质'] },
      qual: { ok: true, list: ['平台运营管理员资质'] },
      payment: { ok: true, ts: now - DAY * 365 }
    },
    entry: { type: 'construction', types: ['construction', 'agency'], orderId: 'EN20260118001', status: 'active', active: true, paidAt: now - DAY * 365, expireAt: now + YEAR, fee: 0, co: '成都工程链数字科技有限公司', creditCode: '91510100MA6P4T2K8L', contact: '周平台', tel: '13000000000', scope: '平台运营治理 · 供需撮合管理 · 认证与入驻审核', qualifications: [], intro: { founded: '2023', capital: '1000', staffSize: '51-100人', desc: '成都工程链数字科技有限公司是工程链平台的运营主体，负责平台产品研发、供需撮合治理、企业认证与入驻审核、结算与风控等业务，现有员工68人。' }, cases: [], address: { province: '四川省', city: '成都市', district: '高新区', detail: '天府五街200号菁蓉汇7号楼6层' }, website: 'https://www.engchain.example.com', attachments: [] },
    balance: { balance: 0, frozen: 0, totalIn: 0 },
    credits: { balance: 0 }
  },
  {
    id: 'u13', name: '何文彬', company: '四川恒信工程造价咨询有限公司', account: 'hewenbin@engchain.cn', pwd: 'demo8888',
    mobile: '13300007890', avatar: '何', tag: '企业认证 · 待入驻', status: 'enterprise',
    identity: { personal: 'verified', enterprise: 'verified', entryTypes: ['agency'] },
    auth: {
      realname: { ok: true, ts: now - DAY * 12, name: '何文彬', idNo: '510108198706152518', mobile: '133****7890', idMask: '5101**********2518' },
      enterprise: {
        ok: true, expireAt: now + YEAR, co: '四川恒信工程造价咨询有限公司', code: '91510100MA6K7B9C4D', legal: '何文彬', shortName: '恒信造价',
        nameBasis: 'tradeName', nameProof: [], region: '四川省·成都市',
        registeredAddress: '成都市高新区交子大道300号悠方购物中心T2座19楼', address: '成都市高新区交子大道300号悠方购物中心T2座19楼',
        contactName: '何文彬', contactPhone: '13300007890', contactWechat: 'hwb_hengxin',
        founded: '2009-11-05', capital: '500万元', staffSize: '51-100人', industry: '专业技术服务业',
        scope: '工程造价咨询 · 招标代理 · 工程管理服务 · 政府采购代理 · 工程咨询（可行性研究）',
        website: 'https://www.hengxin-cost.example.com', attachments: []
      },
      personalQual: { ok: false, list: [] },
      enterpriseQual: { ok: true, list: ['工程造价咨询企业资质 · 甲级'] },
      qual: { ok: true, list: ['工程造价咨询企业资质 · 甲级'] },
      payment: { ok: true, ts: now - DAY * 90 }
    },
    entry: {
      type: 'agency', types: ['agency'], orderId: null,
      status: 'pending', active: false, paidAt: 0, expireAt: now + YEAR, fee: 0,
      co: '四川恒信工程造价咨询有限公司', creditCode: '91510100MA6K7B9C4D',
      contact: '何文彬', tel: '13300007890', submittedAt: now - DAY * 1,
      scope: '工程造价咨询 · 招标代理 · 工程管理服务 · 政府采购代理',
      qualifications: [
        { name: '工程造价咨询企业资质', level: '甲级', no: '乙001510000123', expireAt: '2028-12-31', image: '' }
      ],
      intro: {
        founded: '2009', capital: '500', staffSize: '51-100人',
        desc: '四川恒信工程造价咨询有限公司成立于2009年，专业从事工程造价咨询、招标代理与工程管理服务。公司现有注册造价工程师18人、高级工程师9人，累计完成各类造价咨询项目1200余个，服务合同额超15亿元，覆盖房建、市政、轨道交通等领域，连续五年获评四川省工程造价咨询信用AAA级。'
      },
      cases: [
        { name: '成都轨道交通19号线一期工程造价咨询', type: '市政公用', amount: '980', startDate: '2022-03-01', endDate: '2024-12-31', desc: '为线路土建与机电标段提供全过程造价咨询，含清单编制、进度计量审核与结算审核，累计核减工程款约1.2亿元。', images: [] },
        { name: '成都天府国际生物城标准厂房招标代理', type: '房屋建筑', amount: '460', startDate: '2023-05-01', endDate: '2024-06-30', desc: '承担项目施工、监理、设备采购共11个标段的招标代理，编制招标文件并组织开评标，平均节约工期12天。', images: [] }
      ],
      address: { province: '四川省', city: '成都市', district: '高新区', detail: '交子大道300号悠方购物中心T2座19楼' },
      website: 'https://www.hengxin-cost.example.com',
      attachments: ['营业执照', '工程造价咨询企业甲级资质证书', '开户许可证', '办公场所租赁合同']
    },
    balance: { balance: 0, frozen: 0, totalIn: 3200 },
    credits: { balance: 800 }
  }
]

// 内存缓存
let _userCache = null

/* Demo 桥接：前端 App 提交的认证申请写入 localStorage 的 engchain-users（与前端 DataBus 同键），
   后台读取时按 id 合并，使「前端提交 → 后台可见 → 通过/驳回」在同一浏览器闭环。 */
const LS_KEY = 'engchain-users'

function readLS() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : null
  } catch {
    return null
  }
}

function writeLS(arr) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(arr)) } catch { /* 忽略写入失败 */ }
}

/**
 * 前端快照与后台种子的合并规则：
 * 前端 localStorage（App 真实操作结果）优先；但若前端记录里"入驻申请/企业认证"从未提交
 * （status 为空），而后台种子带有待审记录，则保留种子的待审状态——否则 App 种子一进 localStorage，
 * 后台「认证审核 / 入驻审核 / 企业主审核」的演示队列就会被清空。前端一旦真的提交/审核，
 * status 非空即以前端为准，闭环不受影响。
 */
function mergeUser(seedU, lsU) {
  const m = { ...seedU, ...lsU }
  const lsEntry = lsU.entry || {}
  if (!lsEntry.status && seedU.entry && (seedU.entry.status === 'pending' || seedU.entry.status === 'first_ok')) {
    m.entry = seedU.entry
  }
  const lsEnt = (lsU.auth && lsU.auth.enterprise) || {}
  if (!lsEnt.status && seedU.auth && seedU.auth.enterprise && seedU.auth.enterprise.status) {
    m.auth = { ...seedU.auth, ...(lsU.auth || {}), enterprise: seedU.auth.enterprise }
  }
  /* 前端企业认证快照若缺 code/法人/地址等工商字段，用种子补全 */
  const seedEnt = (seedU.auth && seedU.auth.enterprise) || {}
  if (seedEnt.code) {
    m.auth = { ...(m.auth || {}), enterprise: { ...seedEnt, ...((m.auth && m.auth.enterprise) || {}), code: seedEnt.code } }
  }
  /* 企业主核对行的企业主体信息（co/creditCode）在种子里有、前端快照里没有时保留种子，避免列表缺企业名 */
  if (seedU.entry && seedU.entry.co && (!m.entry || !m.entry.co)) {
    m.entry = { ...(m.entry || {}), co: seedU.entry.co, creditCode: m.entry?.creditCode || seedU.entry.creditCode }
  }
  return m
}

/**
 * 获取用户列表：种子为基底，localStorage(engchain-users) 中同 id 用户覆盖/并入
 */
export function list() {
  if (!_userCache) {
    _userCache = JSON.parse(JSON.stringify(seedUsers))
  }
  const ls = readLS()
  if (ls && ls.length) {
    const merged = new Map()
    _userCache.forEach(u => merged.set(u.id, u))
    ls.forEach(u => {
      if (!u || !u.id) return
      const base = merged.get(u.id)
      merged.set(u.id, base ? mergeUser(base, u) : u)
    })
    _userCache = [...merged.values()]
  }
  return _userCache
}

/**
 * 把内存用户表持久化到 localStorage（审批通过/驳回后调用，刷新不还原、前端可见结果）
 */
export function save() {
  writeLS(list())
  return list()
}

/**
 * 按 ID 获取用户
 */
export function byId(id) {
  const users = list()
  return users.find(u => u.id === id) || null
}

/**
 * 按手机号获取用户
 */
export function byMobile(phone) {
  const p = String(phone || '').replace(/\s+/g, '')
  if (!p) return null
  const users = list()
  return users.find(u => u.mobile === p) || null
}

/**
 * 创建用户（mock：追加到内存数组）
 */
export function create(data) {
  const users = list()
  const newUser = { id: 'u' + (users.length + 1), ...data }
  users.push(newUser)
  return newUser
}

/**
 * 更新用户
 */
export function update(id, data) {
  const users = list()
  const idx = users.findIndex(u => u.id === id)
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...data }
    return users[idx]
  }
  return null
}

/**
 * 平台统计
 */
export function stats() {
  const users = list().filter(u => u.id !== 'u7') // 游客不计
  const resident = users.filter(u => u.entry?.active && u.entry?.status === 'active').length
  const enterprise = users.filter(u => u.auth?.enterprise?.ok).length
  const realname = users.filter(u => u.auth?.realname?.ok).length
  return {
    users: users.length,
    realname,
    enterprise,
    resident
  }
}

/**
 * 状态计算（与旧版 statusOf 同口径）
 */
export function statusOf(u) {
  if (u.banned) return 'banned'
  if (u.identity) {
    if (u.identity.enterprise === 'resident') return 'resident'
    if (u.identity.enterprise === 'verified') return 'enterprise'
    if (u.identity.partner) return 'partner'
    if (u.identity.personal === 'professional' || u.identity.personal === 'full') return 'pro'
    if (u.identity.personal === 'verified') return 'realname'
    return (u.status === 'guest') ? 'guest' : 'registered'
  }
  return u.status || 'registered'
}

/**
 * 标签计算（与旧版 tagOf 同口径）
 */
export function tagOf(u) {
  if (u.banned) return '已封禁'
  const st = statusOf(u)
  /* [M4-4] 旧企业合伙人 partner 标签已摘除；独立合伙人(st=partner)在下方单独映射 */
  const TYPE_LABEL = { construction: '建筑企业', agency: '服务商企业' }
  if (st === 'resident') {
    const et = u.identity?.entryTypes?.[0] || u.entry?.type
    return '企业入驻 · ' + (TYPE_LABEL[et] || '')
  }
  if (st === 'enterprise') return '企业认证'
  if (st === 'partner') return '独立合伙人'
  if (st === 'pro') return '持证个人入驻'
  if (st === 'realname') return '个人认证'
  if (st === 'guest') return '游客 · 未登录'
  return '注册会员'
}

export default { list, byId, byMobile, create, update, save, stats, statusOf, tagOf }
