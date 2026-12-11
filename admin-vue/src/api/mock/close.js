/**
 * 账号注销审核队列 mock
 * - 种子两条待复核（u1 入驻企业 / u4 个人专业入驻）
 * - 合并主端 localStorage(engchain-close) 提交记录，同浏览器闭环演示
 * - 审核结果回写 localStorage，主端刷新后读取同键状态
 */

const now = Date.now()
const H = 3600 * 1000
const DAY = 864e5

const seedCloseRequests = [
  {
    id: 'CR-u1', uid: 'u1', name: '陈建国', company: '四川省蜀建第九建筑工程有限公司',
    identity: '入驻企业 · 建筑', mobile: '138****1234', status: 'pending',
    submittedAt: now - 2 * H, reviewDueAt: now + 46 * H, closeDueAt: now + 7 * DAY - 2 * H,
    reviewedAt: 0, reviewer: '', rejectReason: '', source: 'seed',
    issues: [
      { key: 'balance', label: '钱包余额 / 冻结资金', detail: '可用 ¥1,086.50，冻结 ¥200.00' },
      { key: 'entry', label: '未到期入驻服务', detail: '服务仍在有效期内' }
    ]
  },
  {
    id: 'CR-u4', uid: 'u4', name: '张敏', company: '个人专业入驻',
    identity: '个人专业入驻', mobile: '139****5678', status: 'pending',
    submittedAt: now - 5 * H, reviewDueAt: now + 43 * H, closeDueAt: now + 7 * DAY - 5 * H,
    reviewedAt: 0, reviewer: '', rejectReason: '', source: 'seed',
    issues: [
      { key: 'commission', label: '待结算推广佣金', detail: '共 1 笔待结算' }
    ]
  }
]

const LS_KEY = 'engchain-close'

function readAppClose() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const obj = JSON.parse(raw)
    return obj && obj.status ? obj : null
  } catch {
    return null
  }
}

function writeAppClose(obj) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(obj)) } catch { /* 忽略写入失败 */ }
}

let _cache = null

/** 注销审核队列：种子为基底，并入主端提交记录 */
export function list() {
  if (!_cache) _cache = JSON.parse(JSON.stringify(seedCloseRequests))
  const app = readAppClose()
  if (app && ['pending', 'approved', 'rejected'].includes(app.status)) {
    const row = {
      id: 'CR-' + app.uid, uid: app.uid, name: app.name || '', company: app.identity || '',
      identity: app.identity || '', mobile: app.mobile || '', status: app.status,
      submittedAt: app.submittedAt || 0, reviewDueAt: app.reviewDueAt || 0, closeDueAt: app.closeDueAt || 0,
      reviewedAt: app.reviewedAt || 0, reviewer: app.reviewer || '', rejectReason: app.rejectReason || '',
      source: 'app', issues: app.issues || []
    }
    const idx = _cache.findIndex(r => r.uid === app.uid)
    if (idx >= 0) _cache[idx] = row
    else _cache.unshift(row)
  }
  return _cache
}

/** 复核：action = approve / reject；驳回原因必填由视图层校验 */
export function review(id, action, reason, reviewer) {
  const row = list().find(r => r.id === id)
  if (!row) return { ok: false, msg: '记录不存在' }
  row.status = action === 'approve' ? 'approved' : 'rejected'
  row.reviewer = reviewer || '平台管理员'
  row.rejectReason = action === 'reject' ? (reason || '') : ''
  row.reviewedAt = Date.now()
  const app = readAppClose()
  if (app && app.uid === row.uid) {
    app.status = row.status
    app.reviewer = row.reviewer
    app.rejectReason = row.rejectReason
    app.reviewedAt = row.reviewedAt
    writeAppClose(app)
  }
  return { ok: true, row }
}

export function resetCache() { _cache = null }
