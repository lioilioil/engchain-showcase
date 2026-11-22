/* ============================================================================
   对公转账 · 凭证与审批状态（底部弹层）
   —— 原独立页 pages/wallet/corp-pay.html 的职责并入此处，避免与「收支明细」里
      的对公记录重复：明细行本身就是入口，点开就地完成「上传回单 / 查看审批 /
      重新提交」，不再跳一个只放同一份信息的页面。
   入口：pages/wallet/index.html（收支明细行）、pages/wallet/recharge.html（选对公转账后）
   依赖：common.js（UI.sheet / UI.toast / UI.money）、common.js 的 CorpPay、stores.js 的 BalanceStore
   ========================================================================== */
window.CorpSheet = (function () {
  if (!window.UI || !window.CorpPay) return null;

  var STEPS = ['复制信息', '确认支付', '上传凭证', '等待确认', '已完成'];
  var sh = null, rec = null, uploaded = false, onDone = null;

  function money(n) { return UI.money(Number(n) || 0); }
  /* 本弹层会渲染用户填写的付款单位/开户银行，必须转义后再拼 HTML */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function ts(t) {
    if (!t) return '—';
    var d = new Date(t);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function copyText(txt, label) {
    function done() { UI.toast('已复制' + (label || ''), 'ok'); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta); done();
      } catch (e) { UI.toast('复制失败，请长按手动复制', 'warn'); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, fallback);
        return;
      }
    } catch (e) { /* 走兜底 */ }
    fallback();
  }

  function flow(cur) {
    var h = '<div class="cs-flow">';
    for (var i = 0; i < STEPS.length; i++) {
      var cls = '';
      if (i + 1 < cur) cls = ' done';
      if (i + 1 === cur) cls = ' active';
      h += '<div class="cs-step' + cls + '"><div class="cs-dot">' + (i + 1) + '</div><div class="cs-label">' + STEPS[i] + '</div></div>';
    }
    return h + '</div>';
  }

  function rowsHtml() {
    var acct = rec.account || CorpPay.BANK;
    function row(k, key, v, mono) {
      return '<div class="cs-row"><span class="k">' + k + '</span>' +
        '<span class="v' + (mono ? ' mono' : '') + '">' + esc(v) + '</span>' +
        '<button type="button" class="cs-copy" data-k="' + key + '">复制</button></div>';
    }
    return '<div class="cs-card">' +
      /* 付款编号置顶：转账时照抄进银行附言，也是多笔对公互相区分的唯一凭据 */
      row('付款编号', 'payNo', rec.payNo || '—', true) +
      row('收款户名', 'name', acct.name, false) +
      row('开户银行', 'bank', acct.bank, false) +
      row('收款账号', 'acct', acct.acct, true) +
      row('转账备注', 'remark', rec.remark || '工程链对公付款', false) +
      '</div>' +
      payerHtml();
  }

  /* 付款方信息：仅在「对公转账付款」页（pages/wallet/corp-transfer.html）登记过的记录才有 */
  function payerHtml() {
    if (!rec || !(rec.payerName || rec.payerAcct || rec.payerBank)) return '';
    function g4(v) { return String(v || '').replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim(); }
    function d10(v) { return String(v || '').replace(/-/g, '/'); }
    function row(k, key, v, mono) {
      return '<div class="cs-row"><span class="k">' + k + '</span>' +
        '<span class="v' + (mono ? ' mono' : '') + '">' + esc(v || '—') + '</span>' +
        '<button type="button" class="cs-copy" data-k="' + key + '">复制</button></div>';
    }
    return '<div class="cs-card" style="margin-top:8px;">' +
      row('付款单位', 'payerName', rec.payerName, false) +
      row('付款账号', 'payerAcct', g4(rec.payerAcct), true) +
      row('付款银行', 'payerBank', rec.payerBank, false) +
      (rec.paidAt ? '<div class="cs-row"><span class="k">计划转账日期</span><span class="v">' + esc(d10(rec.paidAt)) + '</span></div>' : '') +
      (rec.serial ? row('转账流水号', 'serial', rec.serial, true) : '') +
      '</div>';
  }

  /* 已提交 / 已入账：一条卡片三行——付款编号、收款、付款，压到最短又保证每笔可核对 */
  function miniHtml() {
    var acct = rec.account || CorpPay.BANK;
    var tail = String(acct.acct || '').replace(/\s/g, '').slice(-4);
    var pTail = String(rec.payerAcct || '').replace(/\D/g, '').slice(-4);
    var lines = '<span class="n">付款编号 ' + esc(rec.payNo || '—') + '</span>' +
      '<span class="s">收款 ' + esc(acct.name) + ' · ' + esc(acct.bank) + ' · 尾号 ' + esc(tail) + '</span>';
    if (rec.payerName || rec.payerAcct) {
      lines += '<span class="s">付款 ' + esc(rec.payerName || '—') + ' · ' + esc(rec.payerBank || '') + (pTail ? ' · 尾号 ' + esc(pTail) : '') + '</span>';
    }
    return '<div class="cs-mini">' + lines + '</div>';
  }

  function uploadHtml() {
    return '<div class="cs-upload' + (uploaded ? ' on' : '') + '" id="cs-upload">' +
      '<svg class="ic"><use href="' + (uploaded ? '#i-check' : '#i-clip') + '"/></svg>' +
      '<div class="ub-title">' + (uploaded ? '转账回单.png 已附' : '点击上传转账回单 / 截图') + '</div>' +
      '<div class="ub-sub">' + (uploaded ? '点击可重新选择' : '支持 jpg · png，确保金额与户名清晰') + '</div>' +
      '</div>';
  }

  function bodyHtml() {
    var st = rec.status || 'pending';
    var cur = st === 'approved' ? 5 : (st === 'submitted' ? 4 : 3);
    var head = '<div class="cs-head"><div class="cs-head-l">' + (st === 'approved' ? '已入账金额' : '转账金额') + '</div>' +
      '<div class="cs-head-v">' + money(rec.amount) + '</div></div>' + flow(cur) +
      /* 待上传 / 已驳回：要重新转账，完整收款信息（可逐行复制）常驻；
         已提交 / 已入账：这一步只看状态，收款信息压成一行，避免正文太长把状态与按钮挤到折叠线外 */
      ((st === 'pending' || st === 'rejected') ? rowsHtml() : miniHtml());

    var tail = '';
    if (st === 'pending') {
      var planDay = String(rec.paidAt || '').replace(/-/g, '/');
      tail = '<div class="cs-note"><svg class="ic"><use href="#i-info"/></svg><div>' +
          (planDay ? '请于 <b>' + esc(planDay) + '</b> 前完成银行转账，' : '请先完成银行转账，') +
          '附言填写付款编号 <b class="mono">' + esc(rec.payNo || '—') + '</b>；' +
          '转账完成后在本页上传回单，财务核验不超过 <b>24 小时</b>，通过后自动计入余额。</div></div>' +
        uploadHtml() +
        '<div class="cs-note cs-note--quiet"><svg class="ic"><use href="#i-shield"/></svg><div>凭证仅用于财务核验，平台严格保护您的隐私信息。</div></div>';
    } else if (st === 'submitted') {
      tail = '<div class="cs-done"><div class="cs-done-ic"><svg class="ic"><use href="#i-clock"/></svg></div>' +
        '<div class="cs-done-t">凭证已提交 · 等待核验</div>' +
        '<div class="cs-done-s">财务将在 <b>24 小时内</b> 完成核验，通过后自动计入您的余额。</div>' +
        '<div class="cs-done-tip">提交时间 ' + ts(rec.submittedAt) + '</div></div>' +
        '<div class="cs-demo"><div class="cs-demo-t">财务核验 · 原型演示</div>' +
        '<div class="cs-demo-btns"><button type="button" class="btn btn-primary" data-act="approve">审批通过 · 入账</button>' +
        '<button type="button" class="btn btn-ghost" data-act="reject">驳回</button></div></div>';
    } else if (st === 'approved') {
      tail = '<div class="cs-done"><div class="cs-done-ic"><svg class="ic"><use href="#i-check"/></svg></div>' +
        '<div class="cs-done-t">已入账</div>' +
        '<div class="cs-done-s"><b>' + money(rec.amount) + '</b> 已计入余额<br>入账时间 ' + ts(rec.approvedAt) + '</div></div>';
    } else if (st === 'rejected') {
      /* 驳回：不铺一张大结果图，压成一条警示 + 直接给上传入口，让「核对 → 重传」一屏可完成 */
      tail = '<div class="cs-note cs-note--warn"><svg class="ic"><use href="#i-x"/></svg>' +
        '<div><b>本次转账已被驳回</b><br>核验未通过：' + esc(rec.rejectReason || '凭证信息有误') + '。金额未入账，请核对转账回单后重新提交。</div></div>' +
        uploadHtml() +
        '<div class="cs-note cs-note--quiet"><svg class="ic"><use href="#i-shield"/></svg><div>凭证仅用于财务核验，平台严格保护您的隐私信息。</div></div>';
    }

    return head + tail + footHtml(st);
  }

  /* 底部主按钮：先作为正文末尾节点渲染，再由 lift() 提升到 .sheet-foot 常驻置底 */
  function footHtml(st) {
    var cta = ctaOf(st);
    return '<div class="cs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="cs-cta" data-act="' + cta.act + '">' + cta.text + '</button></div>';
  }

  function ctaOf(st) {
    if (st === 'pending') return { text: '提交凭证', act: 'submit' };
    if (st === 'rejected') return { text: '重新提交', act: 'resubmit' };
    return { text: '完成', act: 'close' };
  }

  /* 把 CTA 固定在弹层底部（正文上滚时按钮不动；重渲染后整体替换，避免叠加旧按钮） */
  function lift() {
    var foot = sh.querySelector('.sheet-foot');
    var btn = sh.querySelector('#cs-cta');
    if (!foot || !btn) return;
    foot.innerHTML = '<div class="sheet-foot-inner"></div>';
    foot.firstChild.appendChild(btn);
    foot.style.display = 'block';
    sh.body().style.paddingBottom = 'calc(var(--sp-5) + 78px)';
  }

  function paint() {
    var st = rec.status || 'pending';
    sh.setText('对公转账 · ' + (CorpPay.STATUS[st] || '待上传凭证'));
    sh.body().innerHTML = bodyHtml();
    sh.body().scrollTop = 0;
    bind();
    lift();
  }

  function bind() {
    var body = sh.body();
    /* 复制收款信息 */
    Array.prototype.forEach.call(body.querySelectorAll('.cs-copy'), function (b) {
      b.onclick = function () {
        var acct = rec.account || CorpPay.BANK;
        var key = b.getAttribute('data-k');
        var v = key === 'remark' ? (rec.remark || '工程链对公付款')
          : key === 'payNo' ? (rec.payNo || '—')
            : key === 'serial' ? (rec.serial || '—')
              : (key.indexOf('payer') === 0 ? rec[key] : acct[key]);
        copyText(v, '「' + (b.parentNode.querySelector('.k') ? b.parentNode.querySelector('.k').textContent : '') + '」');
      };
    });
    /* 上传回单：统一图片来源选择弹窗；「本机图片」演示上传后视为已附 */
    var up = body.querySelector('#cs-upload');
    if (up) up.onclick = function () {
      function markAttached() {
        uploaded = true;
        paint();
        UI.toast('已附转账回单', 'ok');
      }
      if (window.ImageSourceSheet) {
        ImageSourceSheet.open({
          title: '上传转账回单',
          note: '支持 <b>JPG / PNG</b> 格式，单张不超过 <b>10MB</b>；请确保回单中金额、收款户名与账号清晰可辨。',
          namePrefix: '转账回单', source: '对公转账', sourceKey: 'corp-receipt',
          onLocal: function () { markAttached(); }
        });
      } else {
        markAttached();
      }
    };
    /* 原型审批 */
    Array.prototype.forEach.call(body.querySelectorAll('.cs-demo [data-act]'), function (b) {
      b.onclick = function () {
        var act = b.getAttribute('data-act');
        if (act === 'approve') {
          rec = CorpPay.update(rec.id, { status: 'approved', approvedAt: Date.now() });
          try { BalanceStore.settleCorp(rec.id, rec.amount); } catch (e) {}
          paint();
          notify();
          UI.toast('审批通过 · 已入账', 'ok');
        } else {
          rec = CorpPay.update(rec.id, { status: 'rejected', rejectedAt: Date.now(), rejectReason: '凭证信息有误' });
          paint();
          notify();
          UI.toast('已驳回', 'warn');
        }
      };
    });
    /* 底部主按钮 */
    var cta = sh.querySelector('#cs-cta');
    if (cta) cta.onclick = function () {
      var act = cta.getAttribute('data-act');
      if (act === 'close') { sh.close(); return; }
      if (act === 'resubmit') {
        uploaded = false;
        rec = CorpPay.update(rec.id, { status: 'pending', submittedAt: 0, rejectReason: '' });
        paint();
        UI.toast('请重新上传凭证', 'warn');
        return;
      }
      /* submit */
      if (!uploaded) { UI.toast('请先上传转账回单', 'warn'); return; }
      rec = CorpPay.update(rec.id, { status: 'submitted', submittedAt: Date.now(), receipt: '转账回单.png' });
      paint();
      notify();
      UI.toast('已提交，财务 24 小时内确认入账', 'ok');
    };
  }

  /* 记录变更后通知外部页面重渲染（钱包明细、充值页余额） */
  function notify() {
    try { window.dispatchEvent(new Event('engchain:store-change')); } catch (e) {}
    if (typeof onDone === 'function') { try { onDone(rec); } catch (e) {} }
  }

  function open(id, opts) {
    opts = opts || {};
    var r = id ? CorpPay.get(id) : null;
    if (!r) { UI.toast('对公转账记录不存在或已被清理', 'warn'); return; }
    rec = r; uploaded = false; onDone = opts.onDone || null;
    if (sh) { try { sh.close(); } catch (e) {} sh = null; }
    sh = UI.sheet();
    sh.classList.add('cs-sheet');
    /* 钱包页启用了液态玻璃：底部弹层默认半透明。这里是填表 + 核对账号，必须实底可读，
       用内联 !important 压过液态玻璃注入的样式（该样式在构建样式表里，普通选择器优先级不够） */
    sh.style.setProperty('background', 'var(--bg-elev)', 'important');
    sh.style.setProperty('background-image', 'none', 'important');
    sh.style.setProperty('backdrop-filter', 'none', 'important');
    sh.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
    sh.setText('对公转账 · ' + (CorpPay.STATUS[rec.status] || '待上传凭证'));
    paint();
    sh.show();
    lift();
    return sh;
  }

  return { open: open };
})();
