/* ============================================================================
   dual-cta.js · 双 CTA 显隐联动（franchise / trade / personnel / agency）
   - 顶部静态组 .hero-cta 随内容流滚动；
   - 底部悬浮坞 .app-float-cta.dual-cta 默认 display:none；
   - 顶部组完全离开视口（bottom <= 阈值）后显示底部坞，回顶后隐藏。
   滚动容器优先取页面 .scroll，兜底 window；同步判定，避免 rAF/事件环境差异。
   ============================================================================ */
(function () {
  'use strict';

  function resolveScrollEl() {
    var el = document.querySelector('.scroll');
    return el || null;
  }

  function update() {
    var hero = document.querySelector('.hero-cta');
    var dock = document.querySelector('.app-float-cta.dual-cta');
    if (!dock) return;
    if (!hero) { dock.classList.remove('cta-show'); return; }

    var rect = hero.getBoundingClientRect();
    var outOfView = rect.bottom <= 8;
    dock.classList.toggle('cta-show', outOfView);
  }

  function onScroll() { update(); }

  function init() {
    var scroller = resolveScrollEl();
    if (scroller && scroller.addEventListener) {
      scroller.addEventListener('scroll', onScroll, { passive: true });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('orientationchange', onScroll, { passive: true });
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* 调试钩子：页面其他脚本需要强制刷新显隐时调用 */
  window.__dualCtaUpdate = update;
})();
