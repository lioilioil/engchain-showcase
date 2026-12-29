/* ============================================================
   顶部电商价格条幅 · 跨页共用组件
   供 supply/detail、personal、company 等信息详情页挂载。
   价格 / 折扣 / 免费 / 已解锁 / 游客等口径由调用方按本页规则算好传入，
   组件只负责模板组装、指标派生与首单促销卡挂接。
   ============================================================ */
(function () {
  function numId(rec) { return Number(rec && rec.id) || 0; }

  function seed(rec) {
    var n = numId(rec);
    var realViews = Number(rec && rec.views) || 0;
    return { views: realViews > 0 ? realViews : (800 + (n % 1200)), unlockBase: 36 + (n % 60) };
  }

  function localCount(rec) {
    try {
      if (window.UnlockCounter && typeof UnlockCounter.count === 'function') return UnlockCounter.count(rec) || 0;
    } catch (e) {}
    return 0;
  }

  function discText(disc) { return Math.round(disc * 10) / 10; }

  function priceBlock(rec, opts) {
    var disc = (typeof opts.disc === 'number') ? opts.disc : 1;
    var price = opts.price;

    if (opts.free) {
      return { html: '<div class="tpc-price-row tpc-free"><span class="tpc-price"><span class="tpc-amt">免费</span></span><span class="tpc-price-sub">留资即开放联系方式</span></div>', promo: null };
    }

    /* 已解锁：到手价 + 已解锁标识，不再叠加划线 / 折扣 / 促销 */
    if (opts.unlocked) {
      return { html: '<div class="tpc-price-row tpc-unlocked"><span class="tpc-price"><span class="tpc-cur">¥</span><span class="tpc-amt">' + price + '</span></span><span class="tpc-unit">元</span><span class="tpc-badge">已解锁</span></div>', promo: null };
    }

    /* 首单限时促销 */
    var promo = opts.promo;
    if (promo && promo.eligible && typeof window.PromoCard !== 'undefined' && PromoCard.priceHtml) {
      var promoHtml = PromoCard.priceHtml({
        scene: 'unlock', mode: 'cash', regular: promo.regular, cost: promo.cost,
        original: promo.original || null, cashCost: promo.cashCost, cashRegular: promo.cashRegular, cny: promo.cashCost
      });
      return { html: promoHtml, promo: promo };
    }

    var origHtml = (opts.original != null) ? '<span class="tpc-orig">¥' + opts.original + '</span>' : '';
    var discBadge = (disc < 1) ? '<span class="tpc-disc">' + (opts.discWho ? opts.discWho : '') + discText(disc) + '折</span>' : '';
    return {
      html: '<div class="tpc-price-row"><span class="tpc-price"><span class="tpc-cur">¥</span><span class="tpc-amt">' + price + '</span></span><span class="tpc-unit">元</span>' + origHtml + discBadge + '</div>',
      promo: null
    };
  }

  function metaItems(opts) {
    if (opts.free) return ['免费咨询', '留资即开放'];
    return ['未对接可退', '即时解锁'];
  }

  function mount(container, rec, opts) {
    if (!container) return;
    opts = opts || {};

    /* 游客态：不泄露价格与计数，降级登录占位 */
    if (opts.isGuest) {
      container.innerHTML = '<div class="tpc-card tpc-guest"><div class="tpc-guest-price">登录后查看价格</div><div class="tpc-guest-sub">注册 / 登录即可解锁联系方式与报价</div></div>';
      return;
    }

    var s = seed(rec);
    var unlockTotal = s.unlockBase + localCount(rec);
    var block = priceBlock(rec, opts);
    var items = (opts.metaItems && opts.metaItems.length ? opts.metaItems : metaItems(opts))
      .map(function (t) { return '<span class="tpc-meta-item">' + t + '</span>'; }).join('<span class="tpc-meta-dot"></span>');
    var html = '<div class="tpc-card">' +
      '<div class="tpc-main">' + block.html + '</div>' +
      '<div class="tpc-meta"><span class="tpc-views">浏览 <b class="tpc-num">' + s.views + '</b></span><span class="tpc-meta-dot"></span>' +
      '<span class="tpc-sales">已解锁 <b class="tpc-num">' + unlockTotal + '</b> 人</span><span class="tpc-meta-dot"></span>' + items + '</div>' +
    '</div>';
    container.innerHTML = html;

    if (block.promo && typeof PromoCard !== 'undefined' && PromoCard.mount) {
      var root = container.querySelector('[data-promo-root]');
      if (root) {
        PromoCard.mount(root, {
          remain: PromoCard.remain, original: block.promo.original,
          regular: block.promo.regular, cost: block.promo.cost, mode: 'cash',
          cashCost: block.promo.cashCost, cashRegular: block.promo.cashRegular
        });
      }
    }
  }

  window.TopPriceBanner = { mount: mount };
})();
