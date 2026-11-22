/* ============================================================================
   开票记录 · 重新发送发票弹层
   —— 点击「重新发送」自下而上弹出发送确认：目标邮箱 + 邮件内容预览 +
      「去垃圾邮件 / 广告邮件里找一下」的提醒；发送中 / 已发送 / 发送失败三态；
      失败时就地改邮箱，并同步写回发票设置（默认抬头的接收邮箱）。
   入口：pages/wallet/invoice.html（已开票卡片的「重新发送」）
   依赖：common.js（UI.sheet / UI.toast / UI.money）、stores.js（InvoiceStore）
   ========================================================================== */
window.InvResend = (function () {
  if (!window.UI || !window.InvoiceStore) return null;

  var TITLE_KEY = 'engchain-invoice-titles';
  var FROM = 'no-reply@engchain.cn';
  var MAX_RESEND = 2;
  var sh = null, rec = null, st = 'idle', reason = '', draft = '', editing = false, sentAt = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function money(n) { return UI.money ? UI.money(Number(n) || 0) : ('¥' + (Number(n) || 0).toFixed(2)); }
  function ts(t) {
    if (!t) return '—';
    var d = new Date(t);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function emailOk(v) { return /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(String(v || '').trim()); }

  /* ---- 记录读写：保持 InvoiceStore 结构，不另建存储 ---- */
  function findRec(id) {
    var list = InvoiceStore.list() || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  /* 已用重发次数：成功与退信都算，最多 MAX_RESEND 次 */
  function attempts() { return (rec && rec.resend && Number(rec.resend.count)) || 0; }
  function limitHtml() {
    return '<div class="rs-limit"><svg class="ic"><use href="#i-headset"/></svg>' +
      '<div>这张发票已重发 <b>' + MAX_RESEND + '</b> 次，达到上限。需要再次发送请联系客服协助处理。</div></div>' +
      '<button type="button" class="rs-kefu" id="rs-kefu">联系客服</button>';
  }
  function openKefu() {
    try {
      if (UI.openKefu) { UI.openKefu({ scene: 'invoice' }); return; }
      if (window.openKefu) window.openKefu({ scene: 'invoice' });
    } catch (e) {}
  }
  function saveRec(patch) {
    var s = InvoiceStore.read();
    var items = s.items || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === rec.id) { Object.assign(items[i], patch); rec = items[i]; break; }
    }
    s.items = items;
    InvoiceStore.write(s);
  }

  /* ---- 邮箱同步：写回「发票设置」= 开票信息里的默认抬头邮箱（与保存的抬头同名优先） ---- */
  function syncSettingEmail(email) {
    try {
      var titles = JSON.parse(localStorage.getItem(TITLE_KEY) || '[]');
      if (!Array.isArray(titles) || !titles.length) return 'none';
      var idx = -1;
      for (var i = 0; i < titles.length; i++) if (titles[i] && titles[i].name === rec.title) { idx = i; break; }
      if (idx < 0) for (var j = 0; j < titles.length; j++) if (titles[j] && titles[j].isDefault) { idx = j; break; }
      if (idx < 0) idx = 0;
      titles[idx].email = email;
      localStorage.setItem(TITLE_KEY, JSON.stringify(titles));
      try { window.dispatchEvent(new Event('engchain:store-change')); } catch (e) {}
      return 'ok';
    } catch (e) { return 'fail'; }
  }

  function subject() {
    return '电子发票（' + (rec.type || '增值税普通发票') + '）· ' + (rec.title || '');
  }

  function mailPreview() {
    return '<div class="rs-mail">' +
      '<div class="rs-mail-top"><span class="rs-from">' + esc(FROM) + '</span><span class="rs-dot">›</span><span>您</span></div>' +
      '<div class="rs-subj">' + esc(subject()) + '</div>' +
      '<div class="rs-mail-body">' +
        '<p>' + esc((rec.title || '') + ' 您好：') + '</p>' +
        '<p>您申请的电子发票已开具，请查收下载链接（<b>7 天内有效</b>）。</p>' +
        '<div class="rs-kv"><span>发票号码</span><b>' + esc(rec.invoiceNo || 'FP' + rec.id) + '</b></div>' +
        '<div class="rs-kv"><span>开票日期</span><b>' + esc(rec.issuedAt ? ts(rec.issuedAt).split(' ')[0] : '') + '</b></div>' +
        '<div class="rs-kv"><span>价税合计</span><b>' + money(rec.amount) + '</b></div>' +
        '<p class="rs-link">下载：https://invoice.engchain.cn/d/' + esc(rec.invoiceNo || rec.id) + '</p>' +
      '</div></div>';
  }

  function tipHtml() {
    return '<div class="rs-tip"><svg class="ic"><use href="#i-info"/></svg>' +
      '<div>收件箱里没看到？请依次查看<b>垃圾邮件、广告邮件、订阅邮件</b>等分类，或在邮箱里搜索发件人 <b>' + esc(FROM) + '</b>；也可将其加入白名单，避免后续发票被自动归档。</div></div>';
  }

  function editHtml() {
    return '<div class="rs-edit" id="rs-edit">' +
      '<label class="rs-edit-l">发票接收邮箱</label>' +
      '<input class="input" id="rs-email" type="email" inputmode="email" autocomplete="email" placeholder="name@company.com" value="' + esc(draft || rec.email || '') + '">' +
      '<div class="rs-edit-hint">修改后会同步更新到「发票设置 · 开票信息」中的接收邮箱，之后申请开票默认发往新地址。</div>' +
      '<div class="rs-edit-err" id="rs-edit-err"></div>' +
    '</div>';
  }

  function targetHtml() {
    return '<div class="rs-block">' +
      '<div class="rs-k">发送至</div>' +
      '<div class="rs-to"><svg class="ic"><use href="#i-mail"/></svg>' +
        '<div class="rs-addr" id="rs-addr">' + esc(editing ? (draft || '未设置邮箱') : (rec.email || '未设置邮箱')) + '</div>' +
        (st === 'failed' || attempts() >= MAX_RESEND ? '' : '<button type="button" class="rs-change" id="rs-change">' + (editing ? '收起' : '更换') + '</button>') +
      '</div>' + (editing && attempts() < MAX_RESEND ? editHtml() : '') + '</div>';
  }

  function failHtml() {
    return '<div class="rs-fail"><svg class="ic"><use href="#i-x"/></svg>' +
      '<div><b>发送失败</b><br>' + esc(reason || '邮件服务未响应') + '。请检查邮箱地址是否拼写正确，或更换一个邮箱后重发。</div></div>';
  }

  function sentHtml() {
    return '<div class="rs-success"><div class="rs-ok-ic"><svg class="ic"><use href="#i-check"/></svg></div>' +
      '<div class="rs-ok-t">发票已重新发送</div>' +
      '<div class="rs-ok-s">已发送至 <b>' + esc(rec.email || draft) + '</b><br>发送时间 ' + ts(sentAt || Date.now()) + '</div>' +
      (attempts() >= MAX_RESEND ? limitHtml() : '<button type="button" class="rs-again" id="rs-again">再次发送</button>') +
      '</div>' + tipHtml();
  }

  function bodyHtml() {
    if (st === 'sent') {
      return sentHtml() + '<div class="rs-mini"><span>' + esc(rec.title || '') + '</span><span>' + esc(rec.invoiceNo || '') + ' · ' + money(rec.amount) + '</span></div>' + footHtml();
    }
    var head = (st === 'failed' ? failHtml() : '') + targetHtml();
    var mailBlock = '<div class="rs-block"><div class="rs-k">邮件内容预览</div>' + mailPreview() + '</div>';
    var mailMini = '<div class="rs-mail-mini"><svg class="ic"><use href="#i-mail"/></svg><div><span>主题</span>' + esc(subject()) + '</div></div>';
    if (st === 'sending') {
      return head + '<div class="rs-sending"><span class="rs-spin"></span>正在通过邮件服务发送…</div>' + mailMini + footHtml();
    }
    if (st === 'failed') {
      /* 失败态优先让「原因 + 改邮箱 + 重发」一屏可完成；已到上限则直接转客服，不再给输入框 */
      return head + (attempts() >= MAX_RESEND ? '' : mailMini) + (attempts() >= MAX_RESEND ? limitHtml() : '') + footHtml();
    }
    return head + mailBlock + tipHtml() + footHtml();
  }

  function footHtml() {
    if (st === 'sent') return '<div class="rs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="rs-cta" data-act="close">完成</button></div>';
    if (st === 'sending') return '<div class="rs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="rs-cta" data-act="none" disabled>正在发送…</button></div>';
    if (attempts() >= MAX_RESEND) return '<div class="rs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="rs-cta" data-act="kefu">联系客服</button></div>';
    if (st === 'failed') return '<div class="rs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="rs-cta" data-act="retry">保存邮箱并重新发送</button></div>';
    if (editing) return '<div class="rs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="rs-cta" data-act="send">保存邮箱并发送</button></div>';
    return '<div class="rs-foot"><button type="button" class="btn btn-primary btn-block btn-lg" id="rs-cta" data-act="send">发送到该邮箱</button></div>';
  }

  function lift() {
    var foot = sh.querySelector('.sheet-foot');
    var btn = sh.querySelector('#rs-cta');
    if (!foot || !btn) return;
    foot.innerHTML = '<div class="sheet-foot-inner"></div>';
    foot.firstChild.appendChild(btn);
    foot.style.display = 'block';
    sh.body().style.paddingBottom = 'calc(var(--sp-5) + 78px)';
  }

  function paint() {
    if (!sh) return;
    var title = st === 'sent' ? '重新发送 · 已发送' : (st === 'sending' ? '重新发送 · 发送中' : (st === 'failed' ? '重新发送 · 发送失败' : '重新发送发票'));
    sh.setText(title);
    sh.body().innerHTML = bodyHtml();
    sh.body().scrollTop = 0;
    bind();
    lift();
  }

  function bind() {
    var body = sh.body();
    var chg = body.querySelector('#rs-change');
    if (chg) chg.onclick = function () {
      if (editing) {
        editing = false;
      } else {
        editing = true;
        draft = rec.email || '';
      }
      paint();
    };
    var em = body.querySelector('#rs-email');
    if (em) {
      em.oninput = function () { draft = em.value; };
      em.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); doSend(); } };
    }
    var again = body.querySelector('#rs-again');
    if (again) again.onclick = function () { st = 'idle'; reason = ''; editing = false; paint(); };
    var kefuBtn = body.querySelector('#rs-kefu');
    if (kefuBtn) kefuBtn.onclick = openKefu;
    var cta = sh.querySelector('#rs-cta');
    if (cta) cta.onclick = function () {
      var act = cta.getAttribute('data-act');
      if (act === 'close') { sh.close(); return; }
      if (act === 'kefu') { openKefu(); return; }
      if (act === 'send' || act === 'retry') doSend();
    };
  }

  /* 失败：原因落库成 resend.status='failed'；countIt=true 表示真的是发出去了被退回（计入次数） */
  function failState(msg, mail, countIt) {
    st = 'failed'; reason = msg; editing = true;
    if (mail) draft = mail;
    if (rec && rec.id) {
      var n = attempts() + (countIt ? 1 : 0);
      saveRec({ resend: { status: 'failed', to: mail || rec.email || '', at: Date.now(), reason: msg, count: n } });
      try { window.dispatchEvent(new Event('engchain:store-change')); } catch (e) {}
    }
    paint();
  }

  /* 发送：格式 → 存在性（演示用 invalid/test 域名模拟退信）→ 成功；结果落库成 resend 状态 */
  function doSend() {
    if (st === 'sending') return;
    if (attempts() >= MAX_RESEND) { openKefu(); return; }
    var mail = (draft || rec.email || '').trim();
    if (!mail) { failState('未填写接收邮箱'); return; }
    if (!emailOk(mail)) { failState('邮箱地址格式不正确（缺少 @ 或域名）', mail); return; }
    /* 演示退信口径：域名含 invalid / test → 邮箱不存在，方便验证失败态与改邮箱流程 */
    var domain = mail.split('@')[1] || '';
    if (/invalid|test|example\.invalid/i.test(domain)) {
      failState('该邮箱不存在或已停用（邮件服务返回 550）', mail, true); return;
    }
    st = 'sending'; reason = ''; paint();
    setTimeout(function () {
      var oldMail = rec.email || '';
      sentAt = Date.now();
      var n = attempts() + 1;
      saveRec({ email: mail, resend: { status: 'sent', to: mail, at: sentAt, count: n } });
      var synced = syncSettingEmail(mail);
      st = 'sent'; draft = mail; editing = false; paint();
      try { window.dispatchEvent(new Event('engchain:store-change')); } catch (e) {}
      UI.toast('已发送至 ' + mail + (mail !== oldMail && synced !== 'none' ? '，并已同步到发票设置' : ''), 'ok');
    }, 1200);
  }

  function open(id) {
    var r = findRec(id);
    if (!r) { UI.toast('发票记录不存在或已被清理', 'warn'); return; }
    rec = r;
    /* 已达重发上限：不再开弹层，直接转客服 */
    if (attempts() >= MAX_RESEND) { openKefu(); return; }
    var rs = r.resend || null;
    draft = r.email || ''; editing = false; reason = '';
    if (rs && rs.status === 'sent') { st = 'sent'; sentAt = rs.at || 0; }
    else if (rs && rs.status === 'failed') { st = 'failed'; reason = rs.reason || '邮件服务未响应'; editing = true; sentAt = rs.at || 0; }
    else { st = 'idle'; sentAt = 0; }
    if (sh) { try { sh.close(); } catch (e) {} sh = null; }
    sh = UI.sheet();
    sh.classList.add('rs-sheet');
    sh.setText('重新发送发票');
    paint();
    sh.show();
    lift();
    return sh;
  }

  /* 入口：卡片上「重新发送」点这里；次数用完就直接弹客服，不再进入发送流程 */
  function request(id) {
    var r = findRec(id);
    if (!r) { UI.toast('发票记录不存在或已被清理', 'warn'); return; }
    rec = r;
    if (attempts() >= MAX_RESEND) { openKefu(); return; }
    open(id);
  }

  return { open: open, request: request, max: MAX_RESEND };
})();
