/**
 * 企业口碑评价 · 后台审核数据模块（v4.0）
 * 方案 A：mock 种子演示，与前台 localStorage 不做跨端实时桥接；接口形态按未来可替换真实 API 设计。
 * 状态机：pending → approved / rejected（rejected 终态，不可重提、不可二次评价）。
 * 纳入企业综合分的仅 approved；pending / rejected 不计入聚合。
 */

const now = Date.now()
const DAY = 864e5
const HOUR = 3600e3

// 五维列项（与前台 ReviewStore.DIMS 口径一致）
export const REVIEW_DIMS = [
  { key: 'truth', label: '信息真实度' },
  { key: 'response', label: '响应及时性' },
  { key: 'professional', label: '沟通专业度' },
  { key: 'price', label: '条件合理性' },
  { key: 'willingness', label: '配合意愿' }
]

const LEGAL = { pending: ['approved', 'rejected'], approved: [], rejected: [] }

function round1(x) { return Math.round(x * 10) / 10 }
function itemScore(dims) {
  const vals = REVIEW_DIMS.map(d => Number(dims[d.key]) || 0)
  return round1(vals.reduce((a, b) => a + b, 0) / vals.length)
}

// ========== 种子数据 ==========
const seedReviews = [
  {
    id: 'RV-BK-001', orderId: 'ORD-SEED-101', reviewerId: 'u1', reviewerName: '陈建国',
    companyId: 'c-znzx', companyName: '四川中建咨询有限公司', supplyId: 'a1', bizKey: 'agency',
    srcTitle: '建筑资质升级 · 总承包二级升一级咨询代办',
    dims: { truth: 5, response: 4, professional: 5, price: 4, willingness: 5 },
    tags: ['信息真实'], comment: '（演示待审核评价）资质材料清单讲得比较清楚，对接及时。',
    status: 'pending', rejectReason: '', createdAt: now - 3 * HOUR, reviewedAt: 0, reviewer: '',
    timeline: [{ k: 'submit', ts: now - 3 * HOUR, title: '评价提交' }]
  },
  {
    id: 'RV-BK-002', orderId: 'ORD-SEED-102', reviewerId: 'u4', reviewerName: '张敏',
    companyId: 'c-gzlw', companyName: '贵州劳务有限公司', supplyId: '1004', bizKey: 'labor',
    srcTitle: '供应 劳务班组 钢筋工/木工/混凝土工 可进场',
    dims: { truth: 4, response: 4, professional: 3, price: 4, willingness: 4 },
    tags: ['回复及时'], comment: '报价和描述基本一致，沟通还算顺畅。',
    status: 'pending', rejectReason: '', createdAt: now - 6 * HOUR, reviewedAt: 0, reviewer: '',
    timeline: [{ k: 'submit', ts: now - 6 * HOUR, title: '评价提交' }]
  },
  {
    id: 'RV-BK-003', orderId: 'ORD-SEED-201', reviewerId: 'u2', reviewerName: '李雅',
    companyId: 'c-znzx', companyName: '四川中建咨询有限公司', supplyId: 'a1', bizKey: 'agency',
    srcTitle: '建筑资质升级 · 总承包二级升一级咨询代办',
    dims: { truth: 5, response: 5, professional: 5, price: 4, willingness: 5 },
    tags: ['信息真实', '回复及时', '沟通专业'], comment: '资质升级的材料清单讲得很细，对接人专业，报价一价全包没有隐形收费。',
    status: 'approved', rejectReason: '', createdAt: now - 6 * DAY, reviewedAt: now - 6 * DAY, reviewer: '风控审核',
    timeline: [{ k: 'submit', ts: now - 6 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 6 * DAY, title: '审核通过' }]
  },
  {
    id: 'RV-BK-004', orderId: 'ORD-SEED-202', reviewerId: 'u3', reviewerName: '王强',
    companyId: 'c-znzx', companyName: '四川中建咨询有限公司', supplyId: 'a2', bizKey: 'agency',
    srcTitle: '工商注册 · 公司设立与变更代办',
    dims: { truth: 5, response: 4, professional: 5, price: 5, willingness: 4 },
    tags: ['报价透明', '配合度高'], comment: '工商注册一条龙跟进及时，周期把控到位。',
    status: 'approved', rejectReason: '', createdAt: now - 4 * DAY, reviewedAt: now - 4 * DAY, reviewer: '风控审核',
    timeline: [{ k: 'submit', ts: now - 4 * DAY, title: '评价提交' }, { k: 'approve', ts: now - 4 * DAY, title: '审核通过' }]
  },
  {
    id: 'RV-BK-005', orderId: 'ORD-SEED-301', reviewerId: 'u5', reviewerName: '赵磊',
    companyId: 'c-cdrj', companyName: '成都润锦工程管理有限公司', supplyId: 'fc2', bizKey: 'franchise',
    srcTitle: '十局建工 · 市政公用工程施工总承包二级 · 全国开放',
    dims: { truth: 2, response: 3, professional: 3, price: 2, willingness: 3 },
    tags: ['信息有出入'], comment: '（演示被驳回评价）内容含站外联系方式。',
    status: 'rejected', rejectReason: '评价内容含联系方式/站外引流信息，按规则不予展示。',
    createdAt: now - 5 * DAY, reviewedAt: now - 5 * DAY, reviewer: '风控审核',
    timeline: [{ k: 'submit', ts: now - 5 * DAY, title: '评价提交' }, { k: 'reject', ts: now - 5 * DAY, title: '审核驳回', desc: '评价内容含站外引流信息' }]
  }
]

// ========== 内存缓存 ==========
let _cache = null

function ensureCache() {
  if (!_cache) _cache = JSON.parse(JSON.stringify(seedReviews))
  return _cache
}

// 派生本条均分（落库快照，避免后台重复计算口径漂移）
function decorate(item) {
  return { ...item, score: item.score ?? itemScore(item.dims || {}) }
}

// ========== API ==========
export function listReviews() {
  return ensureCache().map(decorate)
}

export function approveReview(id, reviewer) {
  const cache = ensureCache()
  const it = cache.find(x => String(x.id) === String(id))
  if (!it) return null
  if ((LEGAL[it.status] || []).indexOf('approved') < 0) {
    console.warn('[Review] 非法迁移', it.status, '-> approved', id)
    return null
  }
  it.status = 'approved'
  it.reviewedAt = Date.now()
  it.reviewer = reviewer || '风控审核'
  it.timeline.push({ k: 'approve', ts: Date.now(), title: '审核通过' })
  return decorate(it)
}

export function rejectReview(id, reason, reviewer) {
  const cache = ensureCache()
  const it = cache.find(x => String(x.id) === String(id))
  if (!it) return null
  if ((LEGAL[it.status] || []).indexOf('rejected') < 0) {
    console.warn('[Review] 非法迁移', it.status, '-> rejected', id)
    return null
  }
  it.status = 'rejected'
  it.rejectReason = reason || ''
  it.reviewedAt = Date.now()
  it.reviewer = reviewer || '风控审核'
  it.timeline.push({ k: 'reject', ts: Date.now(), title: '审核驳回', desc: reason || '' })
  return decorate(it)
}

export default { listReviews, approveReview, rejectReview, REVIEW_DIMS }
