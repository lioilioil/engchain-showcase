import { useWecomStore } from '@/store/wecom.js'

// 卡片点击：新开独立浏览器窗口，固定比例手机壳承载落地视图（不在当前页切换）
// 透传当前会话/客资归属，供落地页回执（浏览/点击/留资/确认/收藏/分享）回写主会话；群播报/朋友圈无单聊归属时留空
export function openLanding(card) {
  const store = useWecomStore()
  const conv = store.currentConv
  const convId = conv?.id || ''
  const leadId = conv?.leadId || ''
  const title = card.title || ''
  const meta = card.summary || ''

  // 代录确认卡：跳小程序静态确认页（C-03），仅一对一链路
  if (card.type === 'draft-confirm') {
    const d = card.draft || {}
    const q = new URLSearchParams({
      card: card.id || '', conv_id: convId, lead_id: leadId, title, meta,
      ptype: d.ptype || '', ptypeLabel: d.ptypeLabel || '',
      region: d.region || '', cat: d.cat || '', work: d.work || '',
      scale: d.scale || '', deadline: d.deadline || '', note: d.note || '',
      dt: d.title || ''
    })
    const url = `../pages/mp/draft-confirm.html?${q.toString()}`
    window.open(url, '_blank', 'width=412,height=866,noopener,menubar=no,toolbar=no')
    return
  }
  const id = card.id || card.cardId || ''
  const query = new URLSearchParams({
    id,
    card_id: id,
    src: card.src || '',
    type: card.type || '',
    title,
    summary: card.summary || '',
    scene: card.scene || '',
    channel: card.src || '',
    cat: card.cat2 || card.cat1 || card.match || '',
    region: card.region || '',
    conv_id: convId,
    lead_id: leadId,
    meta
  })
  if (card.trace) query.set('trace', card.trace)
  const url = `${location.pathname}${location.search}#/wecom/landing?${query.toString()}`
  window.open(url, '_blank', 'width=412,height=866,noopener,menubar=no,toolbar=no')
}
