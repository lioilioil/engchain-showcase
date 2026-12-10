// 卡片点击：新开独立浏览器窗口，固定比例手机壳承载落地视图（不在当前页切换）
export function openLanding(card) {
  const query = `id=${encodeURIComponent(card.id || '')}&src=${encodeURIComponent(card.src || '')}`
  const url = `${location.pathname}${location.search}#/wecom/landing?${query}`
  window.open(url, '_blank', 'width=412,height=866,noopener,menubar=no,toolbar=no')
}
