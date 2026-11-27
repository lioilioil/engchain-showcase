/**
 * 风控合规数据模块
 * 包含：资质核验、违规（与 finance.js 中的违规共享，此处为风控视角）
 * 数据来源：旧版 databus.js seedQualifications
 */

const now = Date.now()
const DAY = 864e5
const t = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10)

// ========== 资质核验数据 ==========
const seedQualifications = [
  { id: 'QUA001', uid: 'u1', company: '四川省蜀建第九建筑工程有限公司', license: '91510107MA6C9LKD1X', quals: ['建筑业企业资质 · 建筑工程施工总承包贰级'], source: '平台内材料核验', status: 'verified', ts: t(28) },
  { id: 'QUA002', uid: 'u2', company: '四川蓉信工程服务有限公司', license: '91510100MA6C7R882Q', quals: ['房地产经纪机构备案', '工程造价咨询乙级'], source: '平台内材料核验', status: 'verified', ts: t(24) },
  { id: 'QUA003', uid: 'u8', company: '四川宏图建设集团有限公司', license: '91510100MA6K8L7M6N', quals: ['建筑业企业资质 · 市政公用工程施工总承包壹级'], source: '平台内材料核验', status: 'verified', ts: t(15) }
]

// ========== 内存缓存 ==========
let _qualsCache = null

// ========== 资质核验 API ==========
export function listQualifications() {
  if (!_qualsCache) _qualsCache = JSON.parse(JSON.stringify(seedQualifications))
  return _qualsCache
}

export default { listQualifications }
