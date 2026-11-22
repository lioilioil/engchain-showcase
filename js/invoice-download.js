/* ============================================================================
   开票记录 · 下载发票（卡片内进度 + 缓存完成后的转发/下载提醒）
   —— 点「下载发票」不再只弹一句 toast：先在卡片里跑一条真实进度（连接 → 缓存 →
      校验），缓存完成后自下而上弹出「已就绪」，可转发到微信或下载到本地。
   入口：pages/wallet/invoice.html（已开票卡片的「下载发票」）
   依赖：common.js（UI.sheet / UI.toast）
   ========================================================================== */
window.InvDl = (function () {
  if (!window.UI) return null;

  var running = {}, cached = {}, sh = null, cur = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(n) { return UI.money ? UI.money(Number(n) || 0) : ('¥' + (Number(n) || 0).toFixed(2)); }
  function fileOf(rec) {
    return '电子发票_' + String(rec.invoiceNo || rec.id || '') + '.pdf';
  }
  function sizeOf(rec) {
    /* 演示文件大小：按金额粗算，稳定在同一张票上 */
    var kb = 96 + (Math.abs(Number(rec.amount) || 0) % 7) * 8;
    return kb + ' KB';
  }

  function blockHtml(pct, label, done) {
    return '<div class="inv-dl' + (done ? ' is-done' : '') + '" id="inv-dl-' + esc(cur.id) + '">' +
      '<div class="inv-dl-row"><span class="inv-dl-t">' + (done ? '已缓存 · 可转发或下载' : label) + '</span>' +
        '<span class="inv-dl-p">' + (done ? '100%' : pct + '%') + '</span></div>' +
      '<div class="inv-dl-bar"><i style="width:' + (done ? 100 : pct) + '%"></i></div></div>';
  }

  function ensureBlock(pct, label, done) {
    var card = document.querySelector('.inv-card[data-inv="' + cur.id + '"]');
    if (!card) return;
    var old = card.querySelector('.inv-dl');
    var html = blockHtml(pct, label, done);
    if (old) old.outerHTML = html; else {
      var host = card.querySelector('.inv-dl-host');
      if (host) host.insertAdjacentHTML('beforeend', html);
    }
  }

  /* 进度：0-28 连接发票服务 / 28-72 缓存文件 / 72-100 校验完整性 */
  function run(rec) {
    var pct = 0;
    running[rec.id] = true;
    ensureBlock(0, '正在连接发票服务…', false);
    var timer = setInterval(function () {
      pct = Math.min(100, pct + (pct < 30 ? 6 : (pct < 72 ? 9 : 5)));
      var label = pct < 28 ? '正在连接发票服务…' : (pct < 72 ? '正在缓存发票文件…' : (pct < 100 ? '正在校验文件完整性…' : '缓存完成'));
      ensureBlock(pct, label, pct >= 100);
      if (pct >= 100) {
        clearInterval(timer);
        running[rec.id] = false;
        cached[rec.id] = Date.now();
        setTimeout(function () { openSheet(rec); }, 420);
      }
    }, 110);
  }

  function bodyHtml(rec) {
    return '<div class="dl-ready"><div class="dl-ready-ic"><svg class="ic"><use href="#i-check"/></svg></div>' +
      '<div class="dl-ready-t">发票已缓存</div>' +
      '<div class="dl-ready-s">文件已校验，可转发给微信联系人，或保存到本地备用。</div></div>' +
      '<div class="dl-file"><div class="dl-file-ic"><svg class="ic"><use href="#i-doc"/></svg></div>' +
        '<div class="dl-file-m"><div class="dl-file-n">' + esc(fileOf(rec)) + '</div>' +
        '<div class="dl-file-s">' + sizeOf(rec) + ' · PDF · 已缓存</div></div>' +
      '</div>' +
      '<div class="dl-acts">' +
        '<button type="button" class="btn btn-ghost btn-block" id="dl-local" data-act="local">下载到本地</button>' +
      '</div>' +
      '<div class="dl-tip"><svg class="ic"><use href="#i-info"/></svg><div>转发会复制发票下载链接，打开微信粘贴给接收人；下载会保存到浏览器默认下载目录。</div></div>' +
      '<div class="dl-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="dl-wechat" data-act="wechat">转发到微信</button></div>';
  }

  /* 主按钮提升到吸底栏，避免被页面底部「申请开票」悬浮条压住 */
  function lift() {
    var foot = sh.querySelector('.sheet-foot');
    var btn = sh.querySelector('#dl-wechat');
    if (!foot || !btn) return;
    foot.innerHTML = '<div class="sheet-foot-inner"></div>';
    foot.firstChild.appendChild(btn);
    foot.style.display = 'block';
    sh.body().style.paddingBottom = 'calc(var(--sp-5) + 78px)';
  }

  function openSheet(rec) {
    if (sh) { try { sh.close(); } catch (e) {} sh = null; }
    sh = UI.sheet();
    sh.classList.add('dl-sheet');
    /* 该页有液态玻璃样式把 sheet 背景冲成透明：实底 + 去模糊，避免底部按钮与页面悬浮条叠影 */
    sh.style.setProperty('background', 'var(--bg-elev)', 'important');
    sh.style.setProperty('background-image', 'none', 'important');
    sh.style.setProperty('backdrop-filter', 'none', 'important');
    sh.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
    sh.setText('发票已就绪');
    sh.body().innerHTML = bodyHtml(rec);
    sh.show();
    lift();
    var we = sh.querySelector('#dl-wechat');
    if (we) we.onclick = function () {
      try {
        var link = 'https://invoice.engchain.cn/d/' + (rec.invoiceNo || rec.id);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link);
      } catch (e) {}
      UI.toast('已复制发票链接，打开微信粘贴给接收人', 'ok');
      we.setAttribute('data-act', 'wechat-done');
      we.textContent = '链接已复制 · 去微信粘贴';
      we.classList.remove('btn-primary'); we.classList.add('btn-ghost');
    };
    var lo = sh.querySelector('#dl-local');
    if (lo) lo.onclick = function () {
      /* 原型：不落真实 PDF，只演示「保存到本地」的完成反馈 */
      UI.toast('已保存到本地：' + fileOf(rec), 'ok');
      lo.setAttribute('data-act', 'local-done');
      lo.textContent = '已保存到本地';
      lo.disabled = true;
    };
    return sh;
  }

  function start(id, btn) {
    var list = (window.InvoiceStore && InvoiceStore.list()) || [];
    var rec = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { rec = list[i]; break; }
    if (!rec) { UI.toast('发票记录不存在或已被清理', 'warn'); return; }
    cur = rec;
    if (running[id]) { UI.toast('发票正在缓存中，请稍候', 'warn'); return; }
    if (cached[id]) { openSheet(rec); return; }
    run(rec);
  }

  return { start: start };
})();
