/**
 * 通讯录 Mock 数据模块
 * 边界：A 演示层 Mock，不接真实接口。
 * - 平台内部运营团队：另建 Mock 成员（含 u10 平台员工）
 * - 入驻成员：复用现有用户种子，游客种子不进通讯录
 */

// 组织架构树：两级（根分组 → 部门）
export const DEPT_TREE = [
  {
    key: 'internal', label: '工程链平台', children: [
      { key: 'ops', label: '运营中心' },
      { key: 'service', label: '客服接待' },
      { key: 'review', label: '认证审核' },
      { key: 'product', label: '产品研发' }
    ]
  },
  {
    key: 'tenant', label: '入驻企业与个人', children: [
      { key: 'construction', label: '房屋建筑企业' },
      { key: 'agency', label: '咨询服务企业' },
      { key: 'pro', label: '持证个人' }
    ]
  }
]

// 平台内部成员（另建 Mock；u10 复用现有平台员工种子）
// bindState: bound 已绑定后台员工账号 / pending 待绑定；userId 为企微成员 UserId（掩码，区别于外部联系人 ExternalUserId）
// customerCount 为名下归属客户数；inherit 为离职/调岗继承口径标注
const INTERNAL = [
  { id: 'u10', name: '周平台', avatar: '周', color: '#3a3f47', position: '运营负责人', dept: 'ops', phone: '130****0000', tag: '平台内部', kind: 'internal',
    bindState: 'bound', userId: 'UserID: zhou.p****', customerCount: 0,
    inherit: '负责人调岗 / 离职时，名下客户与会话由运营负责人按规则重新分配，历史记录沿用。' },
  { id: 'in1', name: '林顾问', avatar: '林', color: '#267EF0', position: '客服接待顾问', dept: 'service', phone: '138****2201', tag: '平台内部', kind: 'internal',
    bindState: 'bound', userId: 'UserID: lin.c****', customerCount: 11,
    inherit: '顾问离职 / 转岗时，名下客户、会话与跟进记录继承给同组接待顾问，档案不另建、历史不删除。' },
  { id: 'in2', name: '张运营', avatar: '张', color: '#5B8DEF', position: '供需运营', dept: 'ops', phone: '138****2202', tag: '平台内部', kind: 'internal',
    bindState: 'bound', userId: 'UserID: zhang.o****', customerCount: 0,
    inherit: '运营归属的供需线索随账号移交，会话归属与操作记录一并留痕。' },
  { id: 'in3', name: '王审核', avatar: '王', color: '#6E84A8', position: '认证审核专员', dept: 'review', phone: '138****2203', tag: '平台内部', kind: 'internal',
    bindState: 'bound', userId: 'UserID: wang.r****', customerCount: 0,
    inherit: '审核账号不直接归属外部客户；交接时未结审批件由同组审核专员承接。' },
  { id: 'in4', name: '李产品', avatar: '李', color: '#9A86C9', position: '产品经理', dept: 'product', phone: '138****2204', tag: '平台内部', kind: 'internal',
    bindState: 'pending', userId: '', customerCount: 0,
    inherit: '待先完成企微成员身份与后台账号绑定，名下客户与会话方可归属到该员工。' },
  { id: 'in5', name: '赵客服', avatar: '赵', color: '#57B97C', position: '客服接待', dept: 'service', phone: '138****2205', tag: '平台内部', kind: 'internal',
    bindState: 'pending', userId: '', customerCount: 0,
    inherit: '待绑定后承接客户；解绑前名下在跟客户先由组内兜底接待，避免无人应答。' }
]

function tenantDept(u) {
  const t = u.entry?.type
  if (t === 'construction') return 'construction'
  if (t === 'agency') return 'agency'
  return 'pro'
}

function positionOf(u) {
  const qual = u.auth?.qual?.list?.[0]
  if (qual) return qual
  if (u.entry?.type === 'construction') return '房屋建筑工程'
  if (u.entry?.type === 'agency') return '工程咨询服务'
  return '持证个人'
}

// 入驻成员：复用用户种子，排除游客
export function tenantMembers(users) {
  return users
    .filter(u => u.status !== 'guest' && !u.isPlatformStaff)
    .map(u => ({
      id: u.id,
      name: u.name,
      avatar: u.avatar || u.name.slice(0, 1),
      color: '#6E84A8',
      company: u.company || '个人用户',
      position: positionOf(u),
      dept: tenantDept(u),
      phone: u.auth?.realname?.mobile || u.mobile?.slice(0, 3) + '****' + u.mobile?.slice(-4),
      tag: '',
      kind: 'tenant',
      entryType: u.entry?.type || 'pro'
    }))
}

export function internalMembers() {
  return INTERNAL.map(m => ({ ...m }))
}

// 按部门 key 返回成员；root key 为分组时返回其下全部部门成员
export function deptMembers(deptKey, users) {
  const all = [...internalMembers(), ...tenantMembers(users)]
  const node = DEPT_TREE.find(g => g.key === deptKey)
  if (node) {
    const childKeys = node.children.map(c => c.key)
    return all.filter(m => childKeys.includes(m.dept))
  }
  return all.filter(m => m.dept === deptKey)
}
