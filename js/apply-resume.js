/* ══════════════════════════════════════════════════════════
   投递简历弹层 + 解锁流程共享模块（ApplyResume）
   被企业侧「我的招聘」(my-jobs.html) 与「投递列表」(apply-list.html)
   共同引用。简历来源档案渲染、快照回退、脱敏守卫、身份门控、
   定价/支付方式/协议勾选/扣费下单均在此集中实现。
   依赖：data.js(MOCK)、common.js(UI)、stores.js(ApplyStore/CreditStore/BalanceStore)、
         databus.js(DataBus)、unlock-pricing.js、unlock-core.js(UnlockCore)；
         MemberStore 可选。
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var currentOnChanged = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function findApply(id) {
    var ap = null;
    try { ApplyStore.list().forEach(function (i) { if (i.id === id) ap = i; }); } catch (e) { }
    return ap;
  }

  function srcById(id) {
    try { var t = (MOCK.talents || []); for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i]; } catch (e) { }
    return null;
  }

  function findSource(ap) {
    if (!ap) return null;
    if (ap.sourceId) {
      var t = srcById(ap.sourceId);
      if (t) return t;
      if (window.SupplyStore) { var s = SupplyStore.byId(ap.sourceId); if (s) return s; }
    }
    var nm = (ap.resumeSnapshot || {}).name;
    if (nm) { try { var pool = MOCK.talents || []; for (var i = 0; i < pool.length; i++) if (pool[i].name === nm) return pool[i]; } catch (e) { } }
    return null;
  }

  function unlockRec(ap, src) {
    if (!ap) return { bizKey: (src && src.bizKey) || 'talent', id: '', title: '应聘者' };
    var bk = (src && src.bizKey) || 'talent';
    return { bizKey: bk, id: ap.sourceId || ap.id, title: (ap.resumeSnapshot || {}).name || '应聘者' };
  }

  function isUnlocked(ap, src) {
    try { return UnlockCore.store.isUnlocked(unlockRec(ap, src)); } catch (e) { return false; }
  }

  function applyMeta(s) {
    return {
      pending: { t: '待处理', c: 'st-pending' },
      viewed: { t: '已查看', c: 'st-viewed' },
      interested: { t: '感兴趣', c: 'st-interested' },
      rejected: { t: '不合适', c: 'st-rejected' }
    }[s] || { t: '待处理', c: 'st-pending' };
  }

  function vMask(plain, masked) { if (masked) return masked; if (plain) return plain.charAt(0) + '××'; return '未填写'; }
  function resRow(label, valHtml) { return '<div class="mj-res-row"><span>' + label + '</span><b>' + valHtml + '</b></div>'; }
  function lockVal(text) {
    return '<span class="mj-lockval"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> ' + esc(text || '解锁后可见') + '</span>';
  }

  /* 来源档案正文：逐段做空值守卫，缺省字段不渲染空行/空标题 */
  function sourceBody(ap, src, rs, unlocked) {
    var h = '';
    var es = src.expectedSalary || {};
    var basic = [];
    if (src.workYears || src.experience) basic.push(resRow('工作年限', esc(src.workYears || src.experience)));
    if (es.salaryRange || src.salaryRange) basic.push(resRow('期望薪资', esc(es.salaryRange || src.salaryRange)));
    if (es.minAcceptable) basic.push(resRow('可接受底线', unlocked ? esc(es.minAcceptable) : lockVal('解锁后可见')));
    if (src.location || src.city) basic.push(resRow('所在地', esc(src.location || src.city)));
    if (src.arrivalTime || es.arrivalTime) basic.push(resRow('到岗时间', esc(src.arrivalTime || es.arrivalTime)));
    if (src.currentStatus) basic.push(resRow('当前状态', esc(src.currentStatus)));
    if (src.gender) basic.push(resRow('性别', esc(src.gender)));
    if (basic.length) h += '<div class="mj-rsec"><div class="mj-rsec-t">基本信息</div>' + basic.join('') + '</div>';

    var certs = src.certPack || [];
    if (certs.length) {
      var certHtml = '<div class="mj-res-certs">' + certs.map(function (c) {
        return '<span class="am-chip">' + esc((c.certType || '') + (c.certMajor && c.certMajor !== '—' ? '·' + c.certMajor : '')) + '</span>';
      }).join('') + '</div>';
      var reg = src.registerStatus;
      if (reg && reg.status) certHtml += resRow('注册状态', esc(reg.status) + (reg.registerMajor ? ' · ' + esc(reg.registerMajor) : ''));
      var ss = src.socialSecurity;
      if (ss && ss.status) certHtml += resRow('社保状态', esc(ss.status));
      h += '<div class="mj-rsec"><div class="mj-rsec-t">证书资质<span class="cnt">' + certs.length + '</span></div>' + certHtml + '</div>';
    }

    var wh = src.workHistory || [];
    if (wh.length) {
      h += '<div class="mj-rsec"><div class="mj-rsec-t">工作履历<span class="cnt">' + wh.length + '</span></div><div class="mj-tl">' + wh.map(function (w) {
        var org = unlocked ? (w.company || '') : (w.companyMasked || vMask(w.company, ''));
        var meta = [w.startDate, w.endDate].filter(Boolean).join(' ~ ') + (w.industry ? ' · ' + w.industry : '');
        var desc = unlocked ? (w.detail || w.summary || '') : (w.summary || '具体业绩与项目数据解锁后可见');
        return '<div class="mj-tl-item"><div class="mj-tl-pos">' + esc(w.position || '') + '</div>' +
          '<div class="mj-tl-org">' + esc(org) + '</div>' +
          (meta ? '<div class="mj-tl-meta">' + esc(meta) + '</div>' : '') +
          (desc ? '<div class="mj-tl-desc">' + esc(desc) + '</div>' : '') + '</div>';
      }).join('') + '</div></div>';
    }

    var pe = src.projectExperience || [];
    if (pe.length) {
      h += '<div class="mj-rsec"><div class="mj-rsec-t">项目经验<span class="cnt">' + pe.length + '</span></div><div class="mj-tl">' + pe.map(function (p) {
        var pn = unlocked ? (p.projectName || '') : (p.projectNameMasked || vMask(p.projectName, ''));
        var meta = [p.role, p.projectScale, [p.startDate, p.endDate].filter(Boolean).join(' ~ ')].filter(Boolean).join(' · ');
        var desc = unlocked ? (p.detail || p.description || '') : (p.description || '具体业绩、合同金额与团队规模解锁后可见');
        return '<div class="mj-tl-item"><div class="mj-tl-pos">' + esc(pn) + '</div>' +
          '<div class="mj-tl-org">' + esc(p.projectType || '') + '</div>' +
          (meta ? '<div class="mj-tl-meta">' + esc(meta) + '</div>' : '') +
          (desc ? '<div class="mj-tl-desc">' + esc(desc) + '</div>' : '') + '</div>';
      }).join('') + '</div></div>';
    }

    var ed = src.education;
    if (ed && (ed.level || ed.school || ed.major)) {
      var school = unlocked ? (ed.school || '') : (ed.schoolMasked || vMask(ed.school, ''));
      var eduMeta = [ed.level, ed.major, ed.graduateYear].filter(Boolean).join(' · ');
      h += '<div class="mj-rsec"><div class="mj-rsec-t">教育背景</div><div class="mj-edu"><span class="sc">' + esc(school) + '</span><span class="mj-tl-meta">' + esc(eduMeta) + '</span></div></div>';
    }

    if (src.selfEvaluation) h += '<div class="mj-rsec"><div class="mj-rsec-t">自我评价</div><div class="mj-self">' + esc(src.selfEvaluation) + '</div></div>';

    h += contactBlock(src.contact || {}, rs, unlocked);
    return h;
  }

  /* 无来源回退：仅投递快照字段，缺省不渲染 */
  function snapshotBody(ap, rs, unlocked) {
    var h = '';
    var basic = [];
    if (rs.experience) basic.push(resRow('工作年限', esc(rs.experience)));
    if (rs.expectSalary) basic.push(resRow('期望薪资', esc(rs.expectSalary)));
    if (rs.location) basic.push(resRow('所在地', esc(rs.location)));
    if (basic.length) h += '<div class="mj-rsec"><div class="mj-rsec-t">投递快照</div>' + basic.join('') + '</div>';
    var certs = rs.certs || [];
    if (certs.length) h += '<div class="mj-res-certs">' + certs.map(function (c) { return '<span class="am-chip">' + esc(c) + '</span>'; }).join('') + '</div>';
    if (ap.applyMsg) h += '<div class="mj-res-msg"><b style="display:block;margin-bottom:4px;">应聘留言</b>' + esc(ap.applyMsg) + '</div>';
    h += contactBlock({}, rs, unlocked);
    return h;
  }

  function contactBlock(ct, rs, unlocked) {
    var phone = unlocked ? (ct.phone || rs.phone || '') : (ct.phoneMasked || UnlockCore.maskPhone(rs.phone));
    var wechat = unlocked ? (ct.wechat || '') : (ct.wechatMasked || '');
    var rows = resRow('电话', phone ? esc(phone) : lockVal('未留电话'));
    if (wechat) rows += resRow('微信', esc(wechat));
    return '<div class="mj-contact">' + rows + '</div>';
  }

  /* 惰性写入已查看时间戳：首次打开简历时落库；后续标记意向不清除、不改写 */
  function stampViewed(applyId) {
    try {
      var s = ApplyStore.read();
      var hit = false;
      s.items.forEach(function (i) { if (i.id === applyId && !i.viewedAt) { i.viewedAt = Date.now(); hit = true; } });
      if (hit) ApplyStore.write(s);
    } catch (e) { }
  }

  /* 是否已查看：以 viewedAt 为准；历史无戳的 viewed/interested/rejected 记录按状态派生兜底 */
  function isViewed(ap) {
    if (!ap) return false;
    return !!(ap.viewedAt || ap.status === 'viewed' || ap.status === 'interested' || ap.status === 'rejected');
  }

  /* 投递意向标记（免费、不解锁联系方式） */
  function setApplyStatus(applyId, status) {
    var ap = findApply(applyId);
    if (!ap) return;
    try { ApplyStore.updateStatus(applyId, status); } catch (e) { }
    if (status === 'viewed') stampViewed(applyId);
    if (status === 'interested') UI.toast('已标记感兴趣，可在简历中解锁联系方式与完整档案', 'ok');
    else if (status === 'rejected') UI.toast('已标记不合适', 'info');
    else UI.toast('已标记已查看', 'info');
  }

  /* 意向标记入口（供弹层按钮 onclick）：写状态机 + toast 后，以最新记录重建本弹层；
     保留外部 onChanged 回调；意向不扣费 / 不解锁 / 不弹协议 / 不改脱敏 */
  function markIntent(applyId, status) {
    var ap = findApply(applyId);
    if (!ap) return;
    setApplyStatus(applyId, status);
    var latest = findApply(applyId) || ap;
    UI.closeSheet();
    openResumeSheet(latest, { onChanged: currentOnChanged });
  }

  /* 弹层意向按钮行：内容流末尾、解锁 CTA 上方；终态选中 + 禁用，不可二次改判 */
  function intentRow(ap) {
    var st = ap.status;
    var interestedBtn, rejectBtn;
    if (st === 'interested') {
      interestedBtn = '<button class="mj-intent-btn is-on-success is-disabled" disabled>感兴趣</button>';
      rejectBtn = '<button class="mj-intent-btn is-disabled" disabled>不感兴趣</button>';
    } else if (st === 'rejected') {
      interestedBtn = '<button class="mj-intent-btn is-disabled" disabled>感兴趣</button>';
      rejectBtn = '<button class="mj-intent-btn is-on-reject is-disabled" disabled>不感兴趣</button>';
    } else {
      interestedBtn = '<button class="mj-intent-btn" onclick="ApplyResume.markIntent(\'' + ap.id + '\',\'interested\')">感兴趣</button>';
      rejectBtn = '<button class="mj-intent-btn" onclick="ApplyResume.markIntent(\'' + ap.id + '\',\'rejected\')">不感兴趣</button>';
    }
    return '<div class="mj-intent-row">' + interestedBtn + rejectBtn + '</div>';
  }

  function afterUnlock(ap, res) {
    UI.closeSheet();
    var msg = res && res.method === 'free' ? '已免费开放完整信息'
      : res && res.credits ? ('已扣 ' + res.credits + ' 积分解锁')
      : res && res.amount ? ('已扣 ¥' + Number(res.amount).toFixed(2) + ' 解锁') : '解锁成功';
    UI.toast(msg, 'ok');
    if (typeof currentOnChanged === 'function') currentOnChanged();
    openResumeSheet(ap, { onChanged: currentOnChanged });
  }

  function openUnlock(applyId) {
    var ap = findApply(applyId);
    if (!ap) return;
    var src = findSource(ap);
    var rec = unlockRec(ap, src);
    var g = UnlockCore.gate();
    if (!g.pass) {
      if (g.isGuest) {
        /* P0-4：游客点解锁 → GuestGate overlay 统一登录引导（四项卖点 + 组件自动附 redirect 回流）；
           未引入 guest-gate 时回退原 dialog，保向后兼容。 */
        if (window.GuestGate) {
          GuestGate.open({
            mode: 'overlay',
            title: '登录后查看完整信息',
            note: '注册 / 登录即可解锁联系方式与报价，发布供需、查看企业资质。',
            benefits: ['解锁联系方式与报价', '发布供需', '邀请返佣 / 发布激励赚收益', '查看企业资质'],
            btnText: '登录 / 注册',
            btnHref: '../auth/login.html',
            altText: '再看看'
          });
        } else {
          UI.dialog({
            title: '登录后查看完整信息',
            text: '注册登录后可浏览公开投递；完成实名认证后即可解锁完整联系方式与档案。',
            ok: '去登录 / 注册', cancel: '再看看',
            onOk: function () { location.href = '../auth/login.html'; }
          });
        }
      } else {
        UI.dialog({
          title: '完成实名认证后解锁',
          text: '<b>实名认证免费</b>，完成后即可解锁完整信息；也可使用积分解锁。',
          ok: '去实名认证', cancel: '再看看',
          onOk: function () { location.href = 'auth.html'; }
        });
      }
      return;
    }
    var up = UnlockCore.priceOf(rec);
    if (up.mode === 'free') { UnlockCore.store.mark(rec); UnlockCore.recordOrder(rec, { method: 'free' }); afterUnlock(ap, { method: 'free' }); return; }
    if (UnlockCore.counter.isReached(rec)) { UI.toast('该简历已达解锁上限', 'warn'); return; }
    /* 会员不免费：仅享解锁折扣（VIP 7折 / SVIP 5折），与非会员统一进入下方支付面板选支付方式扣费。 */

    /* 基数 = 划线价 original（空回退原价 price）；结果价 = round(基数 × 折扣比例)；会员/入驻折扣按身份替换、不相乘。 */
    var basePrice = (up.original != null) ? up.original : up.price;
    var costCredit = Math.round(basePrice * UnlockCore.discount());
    var rmb = Math.round(costCredit * UnlockCore.cnyRate());
    var balCredit = window.CreditStore ? CreditStore.read().balance : 0;
    var balCash = window.BalanceStore ? BalanceStore.available() : 0;
    var ICON = {
      credit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg>',
      balance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>',
      wechat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9 8.5 8.5 0 0 1 7.6 4.7z"/></svg>',
      alipay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>'
    };
    var methods = [
      { id: 'credit', name: '积分支付', color: '#D2B169', ok: balCredit >= costCredit, desc: balCredit >= costCredit ? ('余额 ' + balCredit + ' 积分') : ('差 ' + (costCredit - balCredit) + ' 积分') },
      { id: 'balance', name: '余额支付', color: '#B08A3C', ok: balCash >= rmb, desc: balCash >= rmb ? ('可用 ¥' + balCash.toFixed(2)) : ('差 ¥' + (rmb - balCash).toFixed(2)) },
      { id: 'wechat', name: '微信支付', color: '#07C160', ok: true, desc: '单次 ¥' + rmb.toFixed(2) },
      { id: 'alipay', name: '支付宝', color: '#1677FF', ok: true, desc: '单次 ¥' + rmb.toFixed(2) }
    ];
    var usable = methods.filter(function (m) { return m.ok; });
    var current = (usable[0] || methods[0]).id;

    var sh = UI.sheet();
    sh.setText('解锁联系方式与完整档案');
    var _isMember = !!(window.MemberStore && MemberStore.isActive() && up.mode === 'credit');
    var discBadge = UnlockCore.discount() < 1 ? `<span class="disc">${_isMember ? '会员' : '入驻'} ${Math.round(UnlockCore.discount() * 10)} 折</span>` : '';
    var methodHtml = methods.map(function (m) {
      var dis = m.ok ? '' : ' is-disabled';
      var warn = m.ok ? '' : '<span class="pm-warn">不足</span>';
      var tip = m.ok ? '' : ` aria-disabled="true" data-tip="${esc(m.desc)}"`;
      return `<div class="pm-item${dis}${m.id === current ? ' selected' : ''}" data-pay="${m.id}"${tip}>` +
        `<div class="pm-icon" style="background:${m.color}15;color:${m.color};">${ICON[m.id]}</div>` +
        `<div class="pm-body"><div class="pm-name">${m.name}${warn}</div><div class="pm-desc">${esc(m.desc)}</div></div>` +
        `<div class="pm-radio"></div></div>`;
    }).join('');
    sh.html(
      `<div class="mj-unlock-price"><span class="amt">${costCredit}</span><span class="unit">积分</span>${discBadge}` +
      `<span class="orig">¥${rmb.toFixed(2)}</span></div>` +
      `<div class="mj-unlock-sub">1 积分 = ¥1 · 解锁后 7 天内可再次查看该人才档案</div>` +
      `<ul class="mj-unlock-list">` +
      `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>完整电话与微信联系方式</li>` +
      `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>任职单位 / 院校 / 项目名称等完整履历</li>` +
      `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>可接受薪资底线与项目业绩细节</li>` +
      `</ul>` +
      `<div class="unlock-paymethods"><div class="pm-label">选择支付方式</div><div class="pm-grid">${methodHtml}</div></div>` +
      `<div class="mj-pay-foot"><label class="pay-agree" id="ar-unlock-agree" style="margin:0 0 10px;"><span class="pa-box"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></span><span>我已阅读并同意<a href="../agreement/user.html#credits">《信息解锁服务协议》</a></span></label>` +
      `<button class="btn btn-primary btn-block btn-lg" id="ar-pay-go">立即解锁</button></div>`
    );
    sh.show();
    sh.body().querySelectorAll('.pm-item').forEach(function (item) {
      item.addEventListener('click', function () {
        if (item.classList.contains('is-disabled')) { UI.toast(item.getAttribute('data-tip') || '该方式余额不足，请选择其他方式', 'warn'); return; }
        sh.body().querySelectorAll('.pm-item').forEach(function (i) { i.classList.remove('selected'); });
        item.classList.add('selected');
        current = item.getAttribute('data-pay');
      });
    });
    var agreed = false;
    var agreeRow = document.getElementById('ar-unlock-agree');
    if (agreeRow) {
      agreeRow.addEventListener('click', function (e) {
        if (e.target.tagName === 'A') {
          e.preventDefault();
          UI.agreementModal({
            title: '信息解锁服务协议', items: [{ anchor: 'credits', title: '信息解锁服务协议' }], okText: '同意', agreeRow: agreeRow,
            onAgree: function () { agreed = true; agreeRow.classList.add('on'); },
            onReject: function () { agreed = false; agreeRow.classList.remove('on'); }
          });
          return;
        }
        e.preventDefault();
        agreed = !agreed;
        agreeRow.classList.toggle('on', agreed);
      });
    }
    var payBtn = document.getElementById('ar-pay-go');
    var paying = false;
    function doPay() {
      if (paying) return;
      /* 余额/积分支付前置支付密码闸门；微信/支付宝放行不拦 */
      PayPwdGate.check({
        method: current,
        onPass: function () {
          if (paying) return;
          paying = true;
          var res = UnlockCore.pay(rec, current, { costCredit: costCredit });
          if (!res.ok) {
            paying = false;
            if (res.reason === 'credit') {
              UI.dialog({ title: '积分不足', text: '当前余额 ' + balCredit + ' 积分，本次解锁需 ' + costCredit + ' 积分。充值后立即可用。', ok: '去充值', cancel: '再看看', onOk: function () { location.href = '../wallet/credits.html'; } });
            } else if (res.reason === 'balance') {
              UI.dialog({ title: '余额不足', text: '本次解锁需 ¥' + rmb.toFixed(2) + '，当前可用余额 ¥' + balCash.toFixed(2) + '。充值后可继续支付。', ok: '去充值', cancel: '再看看', onOk: function () { location.href = '../wallet/recharge.html'; } });
            } else { UI.toast('支付方式暂不可用，请重试', 'err'); }
            return;
          }
          afterUnlock(ap, res);
        },
        onCancel: function () { /* 取消校验：停留当前页，不扣费、不解锁 */ }
      });
    }
    if (payBtn) payBtn.addEventListener('click', function () {
      if (!agreed) {
        var dlg = UI.dialog({ title: '确认协议', text: '请确认您已阅读并同意<a href="../agreement/user.html#credits">《信息解锁服务协议》</a>', ok: '确认并继续支付', cancel: '取消', onOk: function () {
          agreed = true;
          if (agreeRow) agreeRow.classList.add('on');
          doPay();
        } });
        var dlgLink = dlg.querySelector('.d-text a');
        if (dlgLink) dlgLink.addEventListener('click', function (ev) {
          ev.preventDefault();
          UI.agreementModal({
            title: '信息解锁服务协议', items: [{ anchor: 'credits', title: '信息解锁服务协议' }], okText: '确认并继续支付', agreeRow: agreeRow,
            onAgree: function () { agreed = true; agreeRow.classList.add('on'); dlg.close(); doPay(); }
          });
        });
        return;
      }
      doPay();
    });
  }

  /* 简历弹层：来源档案完整渲染；无来源回退投递快照；未解锁保持脱敏 */
  function openResumeSheet(ap, opts) {
    opts = opts || {};
    currentOnChanged = typeof opts.onChanged === 'function' ? opts.onChanged : null;
    var src = findSource(ap);
    var rec = unlockRec(ap, src);
    var unlocked = isUnlocked(ap, src);
    var rs = ap.resumeSnapshot || {};
    var body = src ? sourceBody(ap, src, rs, unlocked) : snapshotBody(ap, rs, unlocked);
    var up = UnlockCore.priceOf(rec);
    var reached = UnlockCore.counter.isReached(rec);
    var foot = '';
    if (unlocked) {
      foot = '<div class="mj-res-tip">已解锁完整联系方式与档案，人才档案 7 天内可再次查看。</div>';
    } else if (reached) {
      foot = '<div class="mj-res-tip">该简历已达平台解锁上限，暂不可查看完整联系方式。</div>';
    } else {
      var ctaLabel = up.mode === 'free' ? '免费解锁完整档案' : '解锁';
      foot = '<div class="mj-pay-foot"><button class="btn btn-primary btn-block" onclick="ApplyResume.openUnlock(\'' + ap.id + '\')">' + esc(ctaLabel) + '</button></div>';
    }
    var sh = UI.sheet();
    sh.setText('简历详情');
    var am = applyMeta(ap.status);
    sh.html(
      '<div class="mj-rhead"><div class="am-avatar">' + esc((src && src.avatar) || (src ? src.name : rs.name || '?').charAt(0)) + '</div>' +
      '<div class="mj-rname"><div class="nm">' + esc(src ? src.name : (rs.name || '应聘者')) + '</div>' +
      (src && src.title ? '<div class="tt">' + esc(src.title) + '</div>' : '') +
      '<span class="am-status ' + am.c + '">' + am.t + '</span></div></div>' +
      '<div class="mj-srcbadge' + (src ? '' : ' snap') + '">' + (src ? '人才档案 · 来源已匹配' : '信息来自投递快照') + '</div>' +
      body + intentRow(ap) + foot
    );
    sh.show();
  }

  window.ApplyResume = {
    openResumeSheet: openResumeSheet,
    openUnlock: openUnlock,
    setApplyStatus: setApplyStatus,
    markIntent: markIntent,
    findApply: findApply,
    findSource: findSource,
    isUnlocked: isUnlocked,
    applyMeta: applyMeta,
    isViewed: isViewed,
    esc: esc
  };
})();
