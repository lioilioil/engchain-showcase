/* ============================================================================
 * 工程链 · 共享简历投递弹窗
 * - 列表卡片「投递简历」与详情页「立即投递」调用同一组件，字段 / 校验 / 记录形状一致
 * - 持有证书：两级分组（类型 → 子类）多选；工作年限单选；自我介绍选填
 * - 词表优先取 EngchainCatalog（publish-catalog.js），缺失时走内置兜底，页面不报错
 * 依赖：common.js（UI.sheet / UI.toast）、stores.js（ApplyStore / AuthStore），其后加载
 * ============================================================================ */
window.EngApplySheet = (function () {

  /* 内置兜底词表（与 publish-catalog.js「求职」分组同构；catalog 缺失时使用） */
  var CAT_FALLBACK = [
    {
      label: 'A 准入类执业资格',
      items: ['一级注册建造师', '二级注册建造师', '一级注册建筑师', '二级注册建筑师',
        '一级注册结构工程师', '二级注册结构工程师', '注册土木工程师（岩土）',
        '注册公用设备工程师（给水排水）', '注册公用设备工程师（暖通空调）', '注册公用设备工程师（动力）',
        '注册电气工程师（供配电）', '注册电气工程师（发输变电）', '注册土木工程师（港口与航道）',
        '注册土木工程师（水利水电）', '注册土木工程师（道路工程）', '注册化工工程师',
        '注册环保工程师', '注册监理工程师', '一级造价工程师', '二级造价工程师', '注册安全工程师']
    },
    {
      label: 'B 职称（专业技术职务）',
      items: ['工程序列高级职称（正高/副高）', '工程序列中级职称', '工程经济类职称', '教学、研究系列职称']
    },
    {
      label: 'C 技能人员证书',
      items: ['住建行业技能人员证书（中级工及以上）', '职业技能等级证书（人社部门核发）', '职业培训合格证书']
    },
    {
      label: '其他岗位（非证书类）',
      items: ['项目经理', '技术负责人', '生产经理', '施工员', '质量员', '安全员', '资料员',
        '测量员', '材料员', '班组长', '普工', '技工', '司机', '文员']
    }
  ];

  var EXP_OPTIONS = ['1年以下', '1-3年', '3-5年', '5-10年', '10年以上'];

  /* ---------- 词表解析 ---------- */
  function resolveGroups() {
    try {
      if (window.EngchainCatalog && typeof EngchainCatalog.subCats === 'function') {
        var cats = EngchainCatalog.subCats('求职') || [];
        var groups = [];
        cats.forEach(function (g) {
          var names = (typeof EngchainCatalog.nameHints === 'function')
            ? (EngchainCatalog.nameHints('求职', g) || []) : [];
          if (names.length) groups.push({ label: g, items: names.slice() });
        });
        if (groups.length) return groups;
      }
    } catch (e) { console.warn('apply-sheet catalog error', e); }
    return CAT_FALLBACK.map(function (x) { return { label: x.label, items: x.items.slice() }; });
  }

  /* ---------- 实名预填 ---------- */
  function prefillContact() {
    var name = '', phone = '';
    try {
      var a = window.AuthStore && AuthStore.read ? AuthStore.read() : {};
      if (a.realname) {
        name = a.realname.name || '';
        phone = a.realname.mobile || '';
      }
      if (!phone && a.personalEntry && a.personalEntry.profile && a.personalEntry.profile.basic) {
        phone = a.personalEntry.profile.basic.mobile || '';
      }
    } catch (e) { /* 无实名资料则留空待填 */ }
    return { name: name, phone: phone };
  }

  function resolveCompany(rec) {
    if (!rec) return '';
    if (rec.company) return rec.company;
    if (rec.companyName) return rec.companyName;
    if (rec.companyId && window.MOCK && typeof MOCK.companyById === 'function') {
      var c = MOCK.companyById(rec.companyId);
      if (c && c.name) return c.name;
    }
    return '';
  }

  /* ---------- 作用域样式（仅注入一次，令牌驱动，暗色跟随主题） ---------- */
  var styleInjected = false;
  function injectStyle() {
    if (styleInjected || typeof document === 'undefined') return;
    styleInjected = true;
    var css = '' +
      '.aps-body{padding:4px 0 2px;}' +
      '.aps-summary{margin-bottom:14px;padding:10px 12px;border:1px solid var(--card-border,var(--line));border-radius:var(--r-m);background:var(--bg-subtle);}' +
      '.aps-summary-title{font-size:13px;font-weight:700;color:var(--text-1);line-height:1.45;}' +
      '.aps-summary-company{display:flex;align-items:center;gap:5px;margin-top:4px;font-size:11px;color:var(--text-3);}' +
      '.aps-summary-company::before{content:"";width:3px;height:3px;border-radius:50%;background:var(--line-strong,var(--text-3));flex:none;}' +
      '.aps-field{margin-bottom:14px;}' +
      '.aps-label{display:block;font-size:11.5px;font-weight:600;color:var(--text-1);margin-bottom:7px;}' +
      '.aps-label .req{color:var(--accent,var(--danger));margin-left:2px;}' +
      '.aps-input{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:var(--r-m);font-size:13px;color:var(--text-1);background:var(--bg-card);box-sizing:border-box;outline:none;transition:border-color var(--d-fast) var(--e-standard);}' +
      '.aps-input:focus{border-color:var(--primary);}' +
      '.aps-input::placeholder{color:var(--text-3);}' +
      '.aps-textarea{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:var(--r-m);font-size:12.5px;color:var(--text-1);background:var(--bg-card);box-sizing:border-box;outline:none;resize:none;font-family:inherit;line-height:1.55;transition:border-color var(--d-fast) var(--e-standard);}' +
      '.aps-textarea:focus{border-color:var(--primary);}' +
      '.aps-textarea::placeholder{color:var(--text-3);}' +
      '.aps-group{margin-bottom:13px;}' +
      '.aps-group-head{display:flex;align-items:center;justify-content:space-between;width:100%;padding:1px 0 7px;background:none;border:none;cursor:pointer;}' +
      '.aps-group-name{font-size:11.5px;font-weight:600;color:var(--text-2);}' +
      '.aps-group-count{font-size:10px;font-weight:600;color:var(--text-3);background:var(--bg-card-2);border-radius:var(--r-full);padding:2px 9px;transition:all var(--d-fast) var(--e-standard);}' +
      '.aps-group.is-active .aps-group-count{background:var(--primary-soft);color:var(--primary-dim);}' +
      '.aps-group.is-all .aps-group-name{color:var(--primary-dim);}' +
      '.aps-chips{display:flex;flex-wrap:wrap;gap:6px;}' +
      '.aps-chip{display:inline-flex;align-items:center;padding:6px 11px;border:1px solid var(--line);border-radius:var(--r-full);font-size:11.5px;color:var(--text-2);background:var(--bg-card);cursor:pointer;transition:all var(--d-fast) var(--e-standard);user-select:none;-webkit-user-select:none;}' +
      '.aps-chip:active{transform:scale(.96);}' +
      '.aps-chip.selected{background:var(--primary-soft);border-color:var(--primary);color:var(--primary-dim);font-weight:600;}' +
      '.aps-privacy{display:flex;gap:8px;padding:9px 11px;background:var(--success-soft);border:1px solid color-mix(in srgb,var(--success) 18%,transparent);border-radius:8px;margin-bottom:12px;font-size:10.5px;color:var(--text-2);line-height:1.5;}' +
      '.aps-privacy b{color:var(--success);}';
    var style = document.createElement('style');
    style.id = 'eng-apply-sheet-style';
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ---------- 分组选择器渲染 ---------- */
  function renderCertGroups(container, groups) {
    groups.forEach(function (group) {
      var groupEl = document.createElement('div');
      groupEl.className = 'aps-group';

      var head = document.createElement('button');
      head.type = 'button';
      head.className = 'aps-group-head';
      head.title = '点击全选 / 清空本组';

      var nameEl = document.createElement('span');
      nameEl.className = 'aps-group-name';
      nameEl.textContent = group.label;

      var countEl = document.createElement('span');
      countEl.className = 'aps-group-count';
      countEl.textContent = '已选 0';

      head.appendChild(nameEl);
      head.appendChild(countEl);

      var chipsBox = document.createElement('div');
      chipsBox.className = 'aps-chips';

      var chipEls = [];
      group.items.forEach(function (val) {
        var chip = document.createElement('span');
        chip.className = 'aps-chip';
        chip.setAttribute('data-val', val);
        chip.textContent = val;
        chipsBox.appendChild(chip);
        chipEls.push(chip);
      });

      function refreshCount() {
        var total = chipEls.length;
        var sel = 0;
        chipEls.forEach(function (c) { if (c.classList.contains('selected')) sel++; });
        countEl.textContent = sel === 0 ? '已选 0' : (sel === total ? '全选' : '已选 ' + sel);
        groupEl.classList.toggle('is-active', sel > 0);
        groupEl.classList.toggle('is-all', sel === total && total > 0);
      }

      chipEls.forEach(function (chip) {
        chip.addEventListener('click', function () {
          chip.classList.toggle('selected');
          refreshCount();
        });
      });

      /* 组头：整组全选 ↔ 清空 */
      head.addEventListener('click', function () {
        var allSelected = chipEls.length > 0 && chipEls.every(function (c) { return c.classList.contains('selected'); });
        chipEls.forEach(function (c) { c.classList.toggle('selected', !allSelected); });
        refreshCount();
      });

      groupEl.appendChild(head);
      groupEl.appendChild(chipsBox);
      container.appendChild(groupEl);
    });
  }

  function renderExpChips(container) {
    EXP_OPTIONS.forEach(function (val) {
      var chip = document.createElement('span');
      chip.className = 'aps-chip';
      chip.setAttribute('data-val', val);
      chip.textContent = val;
      container.appendChild(chip);
      chip.addEventListener('click', function () {
        container.querySelectorAll('.aps-chip.selected').forEach(function (c) { c.classList.remove('selected'); });
        chip.classList.add('selected');
      });
    });
  }

  /* ---------- 主入口 ---------- */
  function open(rec, opts) {
    opts = opts || {};
    rec = rec || {};
    var title = rec.title || rec.name || '';
    var company = resolveCompany(rec);
    var pre = prefillContact();
    var groups = resolveGroups();

    injectStyle();

    var sheet = UI.sheet();
    sheet.setText('投递简历 · ' + String(title).substring(0, 20));

    var body = document.createElement('div');
    body.className = 'aps-body';

    /* 岗位摘要条 */
    var summary = document.createElement('div');
    summary.className = 'aps-summary';
    var summaryTitle = document.createElement('div');
    summaryTitle.className = 'aps-summary-title';
    summaryTitle.textContent = title || '招聘岗位';
    summary.appendChild(summaryTitle);
    if (company) {
      var summaryCompany = document.createElement('div');
      summaryCompany.className = 'aps-summary-company';
      summaryCompany.textContent = company;
      summary.appendChild(summaryCompany);
    }
    body.appendChild(summary);

    /* 姓名 */
    var nameField = document.createElement('div');
    nameField.className = 'aps-field';
    nameField.innerHTML = '<label class="aps-label">姓名<span class="req">*</span></label>';
    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'aps-input';
    nameInput.placeholder = '请输入您的姓名';
    nameInput.value = pre.name || '';
    nameField.appendChild(nameInput);
    body.appendChild(nameField);

    /* 联系电话 */
    var phoneField = document.createElement('div');
    phoneField.className = 'aps-field';
    phoneField.innerHTML = '<label class="aps-label">联系电话<span class="req">*</span></label>';
    var phoneInput = document.createElement('input');
    phoneInput.type = 'tel';
    phoneInput.className = 'aps-input';
    phoneInput.placeholder = '请输入您的手机号';
    phoneInput.value = pre.phone || '';
    phoneInput.maxLength = 11;
    phoneField.appendChild(phoneInput);
    body.appendChild(phoneField);

    /* 持有证书（两级多选） */
    var certField = document.createElement('div');
    certField.className = 'aps-field';
    var certLabel = document.createElement('label');
    certLabel.className = 'aps-label';
    certLabel.textContent = '持有证书（可多选）';
    certField.appendChild(certLabel);
    var certBox = document.createElement('div');
    renderCertGroups(certBox, groups);
    certField.appendChild(certBox);
    body.appendChild(certField);

    /* 工作年限（单选） */
    var expField = document.createElement('div');
    expField.className = 'aps-field';
    var expLabel = document.createElement('label');
    expLabel.className = 'aps-label';
    expLabel.textContent = '工作年限';
    expField.appendChild(expLabel);
    var expBox = document.createElement('div');
    expBox.className = 'aps-chips';
    renderExpChips(expBox);
    expField.appendChild(expBox);
    body.appendChild(expField);

    /* 自我介绍 */
    var msgField = document.createElement('div');
    msgField.className = 'aps-field';
    var msgLabel = document.createElement('label');
    msgLabel.className = 'aps-label';
    msgLabel.textContent = '自我介绍（选填）';
    msgField.appendChild(msgLabel);
    var msgInput = document.createElement('textarea');
    msgInput.className = 'aps-textarea';
    msgInput.rows = 3;
    msgInput.placeholder = '简要介绍您的工作经历、项目经验和求职意向';
    msgField.appendChild(msgInput);
    body.appendChild(msgField);

    /* 隐私提示 */
    var privacy = document.createElement('div');
    privacy.className = 'aps-privacy';
    privacy.innerHTML = '<b>隐私保护：</b><span>您的联系方式仅在企业确认感兴趣后由平台对接，企业无法直接查看。</span>';
    body.appendChild(privacy);

    /* 提交按钮（.btn-block 由 sheet 自动抬入底部 foot 置底） */
    var submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'btn btn-primary btn-block btn-lg';
    submitBtn.style.marginTop = '4px';
    submitBtn.textContent = '提交投递';
    body.appendChild(submitBtn);

    sheet.body().appendChild(body);

    submitBtn.addEventListener('click', function () {
      var name = nameInput.value.trim();
      var phone = phoneInput.value.trim();
      if (!name) { UI.toast('请输入您的姓名', 'warn'); nameInput.focus(); return; }
      if (!phone || !/^1\d{10}$/.test(phone)) { UI.toast('请输入正确的手机号', 'warn'); phoneInput.focus(); return; }

      var certs = [];
      certBox.querySelectorAll('.aps-chip.selected').forEach(function (t) { certs.push(t.getAttribute('data-val')); });
      var expChip = expBox.querySelector('.aps-chip.selected');
      var exp = expChip ? expChip.getAttribute('data-val') : '';
      var msg = msgInput.value.trim();

      var snapshot = { name: name, phone: phone, certs: certs, experience: exp };
      var record = {
        jobId: rec.id,
        jobTitle: title,
        company: company,
        resumeSnapshot: snapshot,
        applyMsg: msg,
        certsSelected: certs,
        expSelected: exp,
        status: 'pending'
      };

      sheet.close();
      try {
        if (window.ApplyStore) ApplyStore.add(record);
        if (window.PreferenceEngine && PreferenceEngine.track) PreferenceEngine.track('apply', { id: record.jobId, bizKey: 'personnel', title: record.jobTitle });
      } catch (e) { console.warn('apply store error', e); }

      if (typeof opts.onApplied === 'function') {
        try { opts.onApplied(record, snapshot); } catch (e) { console.warn('onApplied error', e); }
      }
      UI.toast('投递成功，企业将尽快与您联系', 'ok');
    });

    sheet.show();
    return sheet;
  }

  return { open: open };
})();
