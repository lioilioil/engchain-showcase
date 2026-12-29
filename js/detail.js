/* 工程链 · 单一供需详情引擎 (按业务场景分发，复用统一 shell) */
window.DETAIL = (function () {
  function icon(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-' + name + '"/></svg>'; }
  function mt(iconName, txt) { return icon(iconName) + txt; }
  /* ---- 信息行操作icon（拨打/复制/导航） ---- */
  var _ccIcons = {
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    nav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>'
  };
  function ccAction(type, value, locked) {
    var ic = _ccIcons[type] || _ccIcons.copy;
    var lockCls = locked ? ' is-locked' : '';
    return '<span class="cc-action' + lockCls + '" data-cc-action="' + type + '" data-cc-value="' + (value || '').replace(/"/g, '&quot;') + '">' + ic + '</span>';
  }
  /* 信息行操作icon点击事件（事件委托） */
  document.addEventListener('click', function (e) {
    var neg = e.target.closest && e.target.closest('.rel-neg');
    if (neg) {
      var nid = neg.dataset.id || '';
      if (window.PreferenceEngine && PreferenceEngine.markNotInterested) {
        PreferenceEngine.markNotInterested({ id: nid, bizKey: '' });
      }
      var item = neg.closest('.rel-item');
      if (item) item.classList.add('is-hidden');
      if (window.UI && UI.toast) UI.toast.ok('已减少同类推荐');
      return;
    }
    var btn = e.target.closest && e.target.closest('.cc-action');
    if (!btn || btn.classList.contains('is-locked')) return;
    var type = btn.dataset.ccAction;
    var value = btn.dataset.ccValue || '';
    if (type === 'phone') {
      if (value) { try { window.location.href = 'tel:' + value.replace(/\D/g, ''); } catch (err) { UI.toast('拨号功能暂不可用', 'warn'); } }
    } else if (type === 'copy' || type === 'contact') {
      if (value) {
        var done = function () { UI.toast('已复制：' + value, 'ok'); };
        var fail = function () { UI.toast('复制失败，请手动复制', 'warn'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(done).catch(fail);
        } else {
          var ta = document.createElement('textarea');
          ta.value = value; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (err) { fail(); }
          document.body.removeChild(ta);
        }
      }
    } else if (type === 'nav') {
      if (value) {
        var url = 'https://uri.amap.com/marker?name=' + encodeURIComponent(value) + '&src=engchain&coordinate=gaode&callnative=1';
        try { window.open(url, '_blank'); } catch (err) { UI.toast('导航功能暂不可用', 'warn'); }
      }
    }
  });
  /* 相对图片路径归一化：data.js 兜底封面以 assets/... 相对根目录给出，
     详情页位于 pages/supply/，需补 ../../ 前缀；协议/绝对/..//data: 等原样保留。 */
  function relImg(u) {
    if (!u || typeof u !== 'string') return u;
    if (/^(data:|https?:|\/\/|\/|blob:|\.\.\/)/.test(u)) return u;
    return '../../' + u;
  }
  /* ---- Markdown 轻量渲染（标题/段落/列表/引用/加粗/链接） ---- */
  function inlineMd(text) {
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    text = text.replace(/`(.+?)`/g, '<code>$1</code>');
    return text;
  }
  function renderMarkdown(md) {
    if (!md) return '';
    var lines = md.split('\n');
    var html = '', inList = false, listType = '';
    function closeList() { if (inList) { html += '</' + listType + '>'; inList = false; } }
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim();
      if (!t) { closeList(); continue; }
      if (t.match(/^###\s+/)) { closeList(); html += '<h3>' + inlineMd(t.replace(/^###\s+/, '')) + '</h3>'; continue; }
      if (t.match(/^##\s+/)) { closeList(); html += '<h2>' + inlineMd(t.replace(/^##\s+/, '')) + '</h2>'; continue; }
      if (t.match(/^#\s+/)) { closeList(); html += '<h1>' + inlineMd(t.replace(/^#\s+/, '')) + '</h1>'; continue; }
      if (t.match(/^>\s?/)) { closeList(); html += '<blockquote>' + inlineMd(t.replace(/^>\s?/, '')) + '</blockquote>'; continue; }
      if (t.match(/^[-*]\s+/)) {
        if (!inList || listType !== 'ul') { closeList(); html += '<ul>'; inList = true; listType = 'ul'; }
        html += '<li>' + inlineMd(t.replace(/^[-*]\s+/, '')) + '</li>'; continue;
      }
      if (t.match(/^\d+\.\s+/)) {
        if (!inList || listType !== 'ol') { closeList(); html += '<ol>'; inList = true; listType = 'ol'; }
        html += '<li>' + inlineMd(t.replace(/^\d+\.\s+/, '')) + '</li>'; continue;
      }
      closeList();
      html += '<p>' + inlineMd(t) + '</p>';
    }
    closeList();
    return html;
  }
  function dirTag(dir) {
    if (dir === 'demand') return { cls: 'tag-blue', txt: '需求' };
    if (dir === 'supply') return { cls: 'tag-primary', txt: '供应' };
    return { cls: 'tag-gold', txt: '机会' };
  }
  function heroPrice(r) { if (r.price) return r.price; return r.budget || ''; }
  function cfgText(s) {
    if (s == null) return '';
    if (typeof s === 'object') return ''; /* 防止对象被渲染成 [object Object]（强类型字段错配兜底） */
    return String(s);
  }
  /* 详情页内嵌 HTML 转义（子类/品名/原文为用户或词库文本，渲染前必须转义） */
  function escHtml(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]; });
  }
  /* 正文脱敏兜底：Sanitize 未加载时降级为纯转义，不阻断渲染 */
  function sanitizeInline(t, locked, opts) {
    return (window.Sanitize && Sanitize.inline) ? Sanitize.inline(t, locked, opts) : escHtml(t);
  }
  function sanitizeMdText(t, locked, opts) {
    return (window.Sanitize && Sanitize.sanitizeMd) ? Sanitize.sanitizeMd(t, locked, opts) : t;
  }
  /* 发布主体全称（公司名自指打码用）：优先记录自身名，其次公司档案名 */
  function selfNameOf(r, c) {
    return r.name || r.company || (c && c.name) || '';
  }
  /* 品类 → 搜索页业务 key（与编辑器 bizMap 口径一致） */
  var ENGCHAIN_BIZ = { '材料': 'material', '设备': 'equipment', '劳务': 'labor', '运输': 'transport', '服务商': 'agency', '资质招商': 'franchise', '建企买卖': 'trade', '招聘': 'personnel', '求职': 'talent', '资金投资': 'investment' };
  /* 统一取联系人姓名：contact 可能是对象 {name,...} 或历史字符串 */
  function contactName(r) {
    if (!r) return '';
    var c = r.contact;
    if (c && typeof c === 'object') return c.name || r.contactName || '';
    return (typeof c === 'string' ? c : '') || r.contactName || '';
  }
  /* 统一联系方式解析：与各品类正文联系卡同源取值，保证底部 CTA 弹层号码/微信与正文一致，不另造数据。
     建企买卖本条不带本地联系方式，主体取认证企业 c.contact；其余品类以本条（嵌套块 / r.contact）为准，企业档案仅兜底。 */
  function resolveContact(r, c) {
    var nested = (r.mat && r.mat.contact) || (r.equip && r.equip.contact) ||
      (r.labor && r.labor.contact) || (r.transport && r.transport.contact) ||
      (r.fc && r.fc.contact) || {};
    var cc = (c && c.contact && typeof c.contact === 'object') ? c.contact : {};
    var ac = (r.contact && typeof r.contact === 'object') ? r.contact : {};
    var trade = r.bizKey === 'trade';
    function pick(a, b, d) { return a || b || d || ''; }
    var name, title, phone, wechat, addr;
    if (trade) {
      name = pick(cc.name, nested.name, ac.name || contactName(r));
      title = pick(cc.title, nested.title, ac.title);
      phone = pick(cc.phone, nested.phone, ac.phone || r.phone);
      wechat = pick(cc.wechat, nested.wechat, ac.wechat || r.wechat);
      addr = pick(cc.addr, nested.addr, ac.addr || r.fullAddress || r.address || r.location);
    } else {
      name = pick(nested.name, ac.name || cc.name, contactName(r));
      title = pick(nested.title, ac.title, '');
      phone = pick(nested.phone, ac.phone || cc.phone, r.phone);
      wechat = pick(nested.wechat, ac.wechat || cc.wechat, r.wechat);
      addr = pick(nested.addr, ac.addr || cc.addr, r.fullAddress || r.address || r.location);
    }
    return {
      name: String(name),
      title: String(title),
      phone: String(phone),
      wechat: String(wechat),
      addr: String(addr)
    };
  }
  function dHero(o) {
    /* [付费墙 H1] 精确价格统一走 Lock.price；o.priceLocked===false 的设计公开线（franchise 招商费 / agency 预算）保持原样；
       o.locked=true（未解锁）时占位+锁标，locked=false/缺省时 Lock.price 返回明文（已解锁零回归） */
    var priceHtml = (o.priceLocked === false)
      ? o.price
      : Lock.price(o.price, !!o.locked, '精确价格待解锁');
    return '<div class="detail-hero ' + (o.dark ? 'detail-hero--dark' : '') + '" style="padding:22px 24px 18px;">' +
      '<div class="dh-tag">' + cfgText(o.tag) + (o.verifiedHint ? ' · ' + o.verifiedHint : '') + '</div>' +
      '<div class="dh-title">' + cfgText(o.title) + '</div>' +
      (o.price ? '<div class="dh-price-row"><span class="dh-price">' + priceHtml + '</span><span class="dh-price-unit">' + cfgText(o.priceUnit || o.unit) + '</span></div>' : '') +
      (o.meta && o.meta.length ? '<div class="dh-meta">' + o.meta.map(function (m) { return '<span class="dh-meta-item">' + m + '</span>'; }).join('') + '</div>' : '') +
      '</div>';
  }
  /* 匹配度与浏览量均已下线：无对应录入与计数闭环，仅保留地点标签 */
  function matchMeta(r) { return [mt('pin', r.location)]; }
  function oppMeta(r) { return [mt('pin', r.location)]; }
  /* ---- 解锁状态 / 人次计数：共享核心 UnlockCore（js/unlock-core.js），与企业招聘管理页共用 ---- */
  var UnlockStore = window.UnlockCore ? UnlockCore.store : null;
  var UnlockCounter = window.UnlockCore ? UnlockCore.counter : null;
  window.UnlockCounter = UnlockCounter;
  /* ---- 就近打码 helper（P0）：locked 时按粒度输出打码 HTML，解锁后输出明文；配合 app.css .pw-* 组件 ---- */
  /* [E3-9] 付费墙类名与设计文档对应关系（仅注释对齐，不修改 CSS 类名）：
     .pw-blur   -> Lock.full()   整值模糊（文案/描述段落整段遮罩）
     .pwp/.pw-val/.pwp-mask/.pwp-real -> Lock.partial()/Lock.price()  部分掩码（手机号/价格，明文同帧渲染原地解锁）
     .pw-file/.pw-file-veil -> Lock.file()  文件卡磨砂锁层 */
  var Lock = {
    lockIc: '<span class="pw-lock-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg></span>',
    partialPhone: function (s) { s = String(s == null ? '' : s); if (s.length < 7) return '****'; return s.slice(0, 3) + '****' + s.slice(-4); },
    /* ① 整值模糊：未解锁整段模糊，点击唤起解锁 */
    full: function (plain, locked) {
      plain = cfgText(plain);
      return locked ? '<span class="pw-blur" data-pw>' + plain + '</span>' : plain;
    },
    /* ② 部分掩码：未解锁显示掩码文本（默认手机号规则）+ 小锁标；明文同帧渲染、由 .is-unlocked 切换显隐，保证原地解锁 */
    partial: function (plain, locked, masked) {
      plain = cfgText(plain);
      if (!locked) return plain;
      var mask = cfgText(masked || this.partialPhone(plain));
      return '<span class="pwp"><span class="pw-val pwp-mask">' + mask + this.lockIc + '</span><span class="pwp-real">' + plain + '</span></span>';
    },
    /* ③ 价格/数值区间：未解锁显示占位 + 小锁标，解锁原地展开精确值（明文同帧渲染） */
    price: function (plain, locked, placeholder) {
      plain = cfgText(plain);
      if (!locked) return plain;
      return '<span class="pwp"><span class="pw-val pwp-mask">' + cfgText(placeholder || '价格待解锁') + this.lockIc + '</span><span class="pwp-real">' + plain + '</span></span>';
    },
    /* ④ 文件：未解锁在文件卡上覆盖磨砂锁层 */
    file: function (innerHtml, locked, label) {
      if (!locked) return innerHtml;
      return '<div class="pw-file">' + innerHtml + '<div class="pw-file-veil" data-pw><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg><span>' + cfgText(label || '解锁查看文件') + '</span></div></div>';
    },
    /* 信息卡内就近解锁胶囊（与底部全局 CTA 唤起同一个解锁 Sheet）；已解锁返回空串 */
    inline: function (locked, title, sub, priceText) {
      if (!locked) return '';
      return '<div class="pw-inline" data-pw-unlock><div class="pw-inline-l"><div class="pw-inline-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg></div><div><div class="pw-inline-t">' + cfgText(title || '解锁查看完整信息') + '</div>' +
        (sub ? '<div class="pw-inline-s">' + cfgText(sub) + '</div>' : '') + '</div></div>' +
        (priceText ? '<div class="pw-inline-price">' + cfgText(priceText) + '</div>' : '') + '</div>';
    }
  };
  /* 联系人姓名就近打码（[掩码优化 G4] 收严对齐 A-25）：
     - 剥离尾部部门/岗位括注（括注仅解锁后随明文展开）；
     - 带称呼后缀（工/经理/总/师傅/顾问/负责人/主管/总监/主任/老板/队长/会计）：保留姓氏首字 + * + 称呼后缀；
     - 女士/先生/小姐、全名：一律「姓+*」，不再保留名字末字；解锁原地展开明文。 */
  function nameMaskText(plain) {
    plain = String(plain == null ? '' : plain).trim();
    if (!plain) return '';
    var core = plain.replace(/[（(].*?[）)]/g, '').trim();
    var suffix = core.match(/(负责人|经理|师傅|顾问|主管|总监|主任|老板|队长|会计|工|总)$/);
    if (suffix) {
      var pre = core.slice(0, core.length - suffix[1].length);
      return (pre ? pre.slice(0, 1) : '') + '*' + suffix[1];
    }
    return core.slice(0, 1) + '*';
  }
  function namePartial(plain, locked, masked) {
    return Lock.partial(plain, locked, masked || nameMaskText(plain));
  }
  /* [FEAT 取消冻结机制] 建企买卖旧冻结机制（冻结台账 / 30 天解冻 / 成交转为平台收入）已整体下线，
     该业务线与本平台其他供需一致：积分解锁（支持时积分优先，其次余额 / 微信 / 支付宝）。 */
  /* 锁区价签统一从 MOCK.business.credits.consume 读取，文案为「N 积分 / 次」；免费类显示「免费咨询」 */
  function unlockCreditText(rec) {
    try {
      var up = unlockPriceOf(rec);
      if (up.mode === 'free') return '免费咨询';
      return '¥' + up.price + ' / 次';
    } catch (e) { return '¥19 / 次'; }
  }
  /* 键值信息表（方案B）：与 matKVTable 同构，统一为 spec-table 卡片样式（标签固定列宽 + 值左对齐自适应）。
     行级锁定：f.lock=true → Lock.full 整值模糊；f.lock='price' → Lock.price 占位+锁标；f.suffix 为锁定值后公开拼接文本（如有效期）；第二参 locked 透传，缺省/已解锁返回明文。 */
  function dList(fields, locked) {
    var rows = fields.filter(function (f) {
      /* 锁定行保留占位；普通行无填写值则整行隐藏，避免空行冒充信息 */
      if (f.lock) return true;
      return f.v !== '' && f.v != null;
    });
    if (!rows.length) return '<div class="spec-table"></div>';
    return '<div class="spec-table">' + rows.map(function (f) {
      var v;
      if (f.lock === 'company') v = UI.pwpCompany(f.v, locked) + (f.suffix || '');
      else if (f.lock === 'price') v = Lock.price(f.v, locked, f.placeholder || '价格待解锁') + (f.suffix || '');
      else if (f.lock) v = Lock.full(f.v, locked) + (f.suffix || '');
      else v = cfgText(f.v);
      return '<div class="spt-row"><span class="spt-k">' + cfgText(f.k) + '</span><span class="spt-v">' + v + '</span></div>';
    }).join('') + '</div>';
  }
  function sec(label, inner) { return '<div class="detail-section"><div class="ds-label">' + label + '</div>' + inner + '</div>'; }
  /* 标签：本条录入的检索/展示标签，详细类详情正文顶部独立标签区；无标签不渲染空区块 */
  function tagsSec(r) {
    var tags = (r.tags || []).map(function (x) { return cfgText(x); }).filter(function (x) { return x; });
    if (!tags.length) return '';
    return sec('标签', '<div class="qual-chips">' + tags.map(function (x) { return '<span class="tag tag-primary">' + x + '</span>'; }).join('') + '</div>');
  }
  /* 交易速览：材料/劳务/设备/运输四类供应录入的「数量/规格/交付」在正文的统一落点；
     招聘、服务商、招商、建企买卖不注入。标签与编辑器分类型文案一致；空值不渲染空行，整段为空不输出区块。 */
  var PARAM_LABELS = {
    material:  { qty: '数量 / 规模',         spec: '规格 / 参数',             delivery: '交付 / 工期' },
    labor:     { qty: '人数 / 班组规模',    spec: '工种与技能构成',         delivery: '进场时间 / 可承接工期' },
    equipment: { qty: '设备台数 / 周转规模', spec: '型号 / 成色 / 来源',    delivery: '进场时间 / 档期' },
    transport: { qty: '运力 / 车辆规模',    spec: '车型 / 载重 / 适配货种', delivery: '调度时效 / 服务范围' }
  };
  function paramsSec(r, key) {
    var lb = PARAM_LABELS[key];
    if (!lb) return '';
    var rows = [];
    var qty = String(r.qty || '').trim();
    if (qty) rows.push({ k: lb.qty, v: qty + (r.unit ? ' ' + cfgText(r.unit) : '') });
    var spec = String(r.spec || '').trim();
    if (spec) rows.push({ k: lb.spec, v: cfgText(spec) });
    var delivery = String(r.delivery || '').trim();
    if (delivery) rows.push({ k: lb.delivery, v: cfgText(delivery) });
    if (!rows.length) return '';
    return sec('交易速览', dList(rows));
  }
  /* 附件大小（字符串）→ KB 数值，供 FileDownload 进度环使用 */
  function fileSizeKb(size) {
    var kb = 2048, m = String(size || '').match(/([\d.]+)\s*(KB|MB|GB|B)/i);
    if (m) { var n = parseFloat(m[1]); var u = (m[2] || '').toUpperCase(); kb = u === 'GB' ? n * 1048576 : u === 'MB' ? n * 1024 : u === 'KB' ? n : n; }
    return kb;
  }
  /* 统一「相关附件」区块：真实上传原件 r.files[]；FileDownload 文件卡支持在线浏览 / 下载，未解锁由 Lock.file 磨砂层遮挡，解锁后可打开。无 files 时整段不渲染。 */
  function attachFilesSec(r, locked) {
    /* 兼容旧版单文件字段 file（字符串）：归一为文件列表；不补造大小/摘要，无文件即不渲染 */
    var files = Array.isArray(r.files) ? r.files.slice() : [];
    if (!files.length && r.file) files = [{ name: r.file, size: '', summary: '' }];
    if (!files.length) return '';
    var html = '<div class="fd-list">';
    files.forEach(function (f, idx) {
      var fid = 'att_' + (r.id || 'rec') + '_' + idx;
      var inner = window.FileDownload.renderInnerRing({ id: fid, name: f.name, size: fileSizeKb(f.size), sub: f.size || '附件' });
      html += Lock.file(inner, locked, '解锁查看文件');
    });
    html += '</div>';
    return sec('相关附件', html);
  }
  /* 简介/说明文本统一取值：新键 intro → 旧键 desc → detail；可选嵌套对象回退。
     CB 正文汇总(description)不混入简介，避免图文分区与顶部说明重复。 */
  function introText(r, nestedKey) {
    var t = (r && (r.intro || r.desc || r.detail)) || '';
    if (!t && nestedKey && r && r[nestedKey]) t = r[nestedKey].intro || r[nestedKey].desc || '';
    return String(t || '').trim();
  }
  /* ---- 图文内容（内容标题 + 内容正文 / 图片素材）----
     编辑器产出的 contentBlocks 统一在这里渲染：每组标题 + 纯文本正文 + 图片；
     图片纵向排列、图与图之间零间距、左右全宽出血；正文不做 Markdown 解析。 */
  function contentBlocksOf(r) {
    var raw = (r && r.contentBlocks) || [];
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (b) {
      if (!b || typeof b !== 'object') return;
      var title = String(b.title || '').trim();
      var body = String(b.body || '');
      var imgs = (Array.isArray(b.images) ? b.images : []).map(function (im) {
        if (typeof im === 'string') return { url: relImg(im), name: '' };
        return im && im.url ? { url: relImg(String(im.url)), name: String(im.name || '') } : null;
      }).filter(Boolean);
      if (title || body.trim() || imgs.length) out.push({ title: title, body: body, images: imgs });
    });
    /* 兼容已下线的「图片展示」旧数据：并入图文详情，避免历史记录图片在详情页消失 */
    var legacy = (Array.isArray(r && r.images) ? r.images : []).map(function (src) {
      var url = typeof src === 'string' ? src : (src && src.url);
      return url ? { url: relImg(String(url)), name: String((src && src.name) || '') } : null;
    }).filter(Boolean);
    if (legacy.length) {
      var known = {};
      out.forEach(function (b) { b.images.forEach(function (im) { known[im.url] = 1; }); });
      var remain = legacy.filter(function (im) { return !known[im.url]; });
      if (remain.length) {
        if (out.length < 5) {
          var t = '图片展示', n = 2;
          while (out.some(function (b) { return b.title === t; })) t = '图片展示 ' + (n++);
          out.push({ title: t, body: '', images: remain.slice(0, 6) });
        } else {
          var last = out[out.length - 1];
          last.images = last.images.slice(0, 6);
          remain.slice(0, Math.max(0, 6 - last.images.length)).forEach(function (im) { last.images.push(im); });
        }
      }
    }
    return out;
  }
  function contentBlocksSec(r, typeKey) {
    var list = contentBlocksOf(r);
    if (!list.length) return '';
    var kick = '实拍 · 细节 · 交付';
    if (/personnel|talent/.test(typeKey || '')) kick = '实拍 · 细节 · 岗位';
    else if (/^trade/.test(typeKey || '')) kick = '实拍 · 细节 · 交易';
    else if (/^agency/.test(typeKey || '')) kick = '实拍 · 细节 · 服务';
    else if (/^franchise/.test(typeKey || '')) kick = '实拍 · 细节 · 合作';
    var h = '<div class="detail-section cb-detail-section cb-detail-top"><div class="ds-label">图文详情<span class="cb-detail-kicker">' + kick + '</span></div><div class="cb-detail-list">';
    function imgBox(images) {
      if (!images.length) return '';
      return '<div class="cb-detail-imgs">' + images.map(function (im) {
        return '<img src="' + escHtml(im.url) + '" alt="' + escHtml(im.name || '图片素材') + '" loading="lazy" decoding="async">';
      }).join('') + '</div>';
    }
    list.forEach(function (b) {
      var title = escHtml(b.title || '内容详情');
      var text = b.body.trim() ? '<div class="cb-detail-text">' + escHtml(b.body).replace(/\n/g, '<br>') + '</div>' : '';
      /* 各组统一按编辑器「标题 → 正文 → 图片素材」顺序渲染：标题独占标题行，不压在图片上 */
      h += '<article class="cb-detail-block">' +
        '<header class="cb-detail-head">' +
        '<h3 class="cb-detail-title">' + title + '</h3></header>' +
        text + imgBox(b.images) +
        '</article>';
    });
    return h + '</div></div>';
  }
  /* ---- 供需匹配 4 类：共用结构，仅字段标签/文案不同 ---- */  var MATCH = {
    material:    { label: '材料采购',          contactLabel: '采购方', addrLabel: '交货地址',   fileLabel: '招标采购文件', fileDefault: '招标清单（联系获取）', cta: '联系采购方', secTitle: '采购说明', supplyTitle: '供应说明', fieldsTitle: '关键参数', qualTitle: '供应商要求', supplyQualTitle: '我方资质' },
    labor:       { label: '劳务用工',          contactLabel: '用工方', addrLabel: '项目地址',   fileLabel: '上岗材料',    fileDefault: '上岗清单（联系获取）', cta: '联系用工方', secTitle: '用工说明', supplyTitle: '班组介绍', fieldsTitle: '用工需求', qualTitle: '用工要求', supplyQualTitle: '班组资质与合规' },
    equipment:   { label: '设备租赁',          contactLabel: '出租方', addrLabel: '设备/仓库地址', fileLabel: '设备清单',   fileDefault: '设备清单（联系获取）', cta: '联系出租方', secTitle: '设备说明', supplyTitle: '设备说明', fieldsTitle: '设备参数与租赁条款', qualTitle: '设备与服务要求', supplyQualTitle: '设备与资质' },
  };
  function matchBody(r, cfg) {
    var h = '';
    var locked = !UnlockStore.isUnlocked(r);
    var introTitle = r.dir === 'demand' ? cfg.secTitle : (cfg.supplyTitle || cfg.secTitle);
    var _intro0 = introText(r);
    if (_intro0) h += sec(introTitle, '<div class="ds-text">' + sanitizeInline(_intro0, locked, { selfName: selfNameOf(r) }) + '</div>');
    if (r.fields && r.fields.length) h += sec(cfg.fieldsTitle || '关键信息', dList(r.fields));
    if (r.qual) {
      var _qt = r.dir === 'demand' ? cfg.qualTitle : (cfg.supplyQualTitle || '我方资质');
      h += sec(_qt, '<div class="ds-text">' + r.qual + '</div>');
    }
    return h;
  }
  /* ---- 通用：扶持/权益卡网格（条目格式「标题：描述」） ---- */
  function benefitGrid(benefits) {
    var icons = ['shield', 'doc', 'user', 'wallet', 'tool', 'star'];
    return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
      benefits.map(function (b, i) {
        var parts = b.split('：');
        var title = parts[0] || b;
        var desc = parts[1] || '';
        return '<div style="padding:10px 12px;border-radius:10px;background:var(--bg-card);border:1px solid var(--line);">' +
          '<div style="display:flex;align-items:center;gap:6px;margin-bottom:5px;">' +
          '<div style="width:22px;height:22px;border-radius:6px;background:var(--primary-soft);display:flex;align-items:center;justify-content:center;flex:none;color:var(--primary-dim);">' + icon(icons[i % icons.length]) + '</div>' +
          '<span style="font-size:12px;font-weight:700;color:var(--text-1);">' + title + '</span></div>' +
          (desc ? '<div style="font-size:10.5px;color:var(--text-3);line-height:1.5;padding-left:28px;">' + desc + '</div>' : '') +
          '</div>';
      }).join('') + '</div>';
  }
  /* ---- 通用：Zigzag之字形时间线（中间竖线+左右交替，经典流畅蛇形布局） ---- */
  function stepTimeline(steps) {
    var html = '<div class="zz-flow">';
    steps.forEach(function (p, i) {
      var isLeft = (i % 2 === 0);
      var side = isLeft ? 'left' : 'right';
      html += '<div class="zz-step zz-' + side + '">' +
        '<div class="zz-dot">' + p.step + '</div>' +
        '<div class="zz-content">' +
          '<div class="zz-title">' + p.title + '</div>' +
          (p.desc ? '<div class="zz-desc">' + p.desc + '</div>' : '') +
        '</div></div>';
    });
    return html + '</div>';
  }
  /* ---- 通用：平台保障（按业务类型差异化，人才/招聘自带保障则跳过） ---- */
  var GUARANTEE = {
    material: ['平台质检先行样，到货验收合格再结算', '货款第三方资金监管，按节点放款', '不合格材料无条件退换', '违约逾期，平台先行赔付'],
    equipment: ['设备进场联合验收，状态留痕', '押金平台监管，到期原路退回', '故障 48 小时内换机，误工可协商减免', '租金担保结算，纠纷平台介入调解'],
    labor: ['工人实名制核验，三级安全教育留档', '工资专户代发，按月足额到账', '全员工伤意外险覆盖', '完工结算担保，欠薪平台先行垫付'],
    transport: ['车辆营运资质平台核验，人车证照留档', '运输全程轨迹留痕，货损平台先行赔付', '计价与结算条款平台备案，超时可申诉', '运费担保结算，纠纷平台介入调解'],
    franchise: ['总部资质与授权真实性平台核验', '加盟/代理资金分阶段担保', '合同模板与区域保护条款备案', '经营纠纷平台介入，违规可投诉赔付'],
    trade: ['交易资金第三方监管，变更完成再放款', '股权/资质变更全程代办指引', '标准买卖合同模板与法务咨询', '交接纠纷平台调解，欺诈先行赔付'],
    agency: ['服务不过按约退款，条款写入合同', '企业材料加密保密，办结即销毁', '服务进度线上可视，节点主动通知', '投诉 24 小时响应，违规机构下架'],
    personnel: ['企业资质与招聘信息平台内核验', '人才免费投递，企业付费查看，不向求职者收费', '投递后企业 24 小时内反馈，超时平台提醒', '虚假招聘可举报，核实后下架并协助维权'],
    talent: ['证书材料经平台审核，状态以平台留存信息为准', '人才实名认证，简历信息平台审核', '解锁后 7 天内可查看并联系，失效可退', '虚假简历可举报，核实后全额退款', '人才免费发布，企业付费查看'],
    publish: ['信息真实性平台核验，违规下架并协助维权', '沟通与交易全程留痕，纠纷平台介入调解', '认证主体实名核验，杜绝虚假信息', '对接信息加密存储，杜绝泄露']
  };
  var GUARANTEE_TITLE = { agency: '服务承诺' };
  function guaranteeSec(rec) {
    var items = GUARANTEE[rec.bizKey];
    if (!items || !items.length) return '';
    var gtIcons = ['shield', 'wallet', 'doc', 'check'];
    var rows = items.map(function (x, i) {
      return '<div class="gt-card"><div class="gt-ic">' + icon(gtIcons[i % gtIcons.length]) + '</div><div class="gt-tx">' + x + '</div></div>';
    }).join('');
    var gtTitle = GUARANTEE_TITLE[rec.bizKey] || '平台保障';
    return sec(gtTitle, '<div class="gt-wrap">' +
      '<div class="gt-head">' + icon('shield') + '<div><div class="gt-head-t">' + gtTitle + ' · 交易全流程安心护航</div><div class="gt-head-s">工程链平台为每笔交易提供全链路保障</div><div class="gt-head-note" style="margin-top:4px;font-size:11px;color:var(--text-3);">平台通用保障规则，非本条发布者单独承诺</div></div></div>' +
      '<div class="gt-grid">' + rows + '</div>' +
      '</div>');
  }
  /* ---- 通用：相关推荐（同业务类型，同子类/同城优先，人才/招聘各自有推荐则跳过） ---- */
  /* 同子类判定：受控值等值优先；无受控值时用词库对品名做近似匹配，仍无则退回旧 sub 等值 */
  function sameSubCate(x, rec) {
    if (!x || !rec) return false;
    var xc = x.subCate || '', rc = rec.subCate || '';
    if (xc && rc) return xc === rc;
    if (window.EngchainCatalog && x.category && (x.subType || x.sub) && (rec.subType || rec.sub)) {
      try {
        if (EngchainCatalog.matchSubCate(x.category, x.subType || x.sub, rec.subType || rec.sub)) return true;
      } catch (e) {}
    }
    return !!((x.sub && rec.sub) && x.sub === rec.sub);
  }
  var RELATED_LABEL = { material: '材料', equipment: '设备', labor: '劳务', franchise: '资质招商', trade: '转让', agency: '服务', personnel: '招聘', investment: '资金投资' };
  function relatedSec(rec) {
    if (!MOCK.byBizType) return '';
    if (rec.bizKey === 'talent') return '';
    var mockPool = MOCK.byBizType(rec.bizKey).filter(function (x) { return String(x.id) !== String(rec.id); });
    var pool = mockPool.slice();
    /* mergedList 同源：混入 SupplyStore 中同 bizKey 的用户发布条目 */
    try {
      if (window.SupplyStore) {
        SupplyStore.listActive().forEach(function (x) {
          if (x.bizKey === rec.bizKey && String(x.id) !== String(rec.id) && !pool.some(function (y) { return String(y.id) === String(x.id); })) {
            pool.push(x);
          }
        });
      }
    } catch (e) {}
    if (!pool.length) return '';
    /* 已标记「不感兴趣」的条目不再出现在同类推荐 */
    if (window.PreferenceEngine && PreferenceEngine.notInterested) {
      pool = pool.filter(function (x) { return !PreferenceEngine.notInterested(x.id); });
    }
    if (!pool.length) return '';
    function prefScore(x) {
      try { return (window.PreferenceEngine && PreferenceEngine.score) ? PreferenceEngine.score(x, {}) : 0; } catch (e) { return 0; }
    }
    pool.sort(function (a, b) {
      /* 第一层：同子类优先（受控 subCate 等值，或词库近似匹配）；
         同子类内：偏好匹配度主排序，同城次级；跨子类：偏好分回补，同城次级 */
      var aSub = sameSubCate(a, rec), bSub = sameSubCate(b, rec);
      if (aSub !== bSub) return bSub ? 1 : -1;
      var aCity = a.city === rec.city, bCity = b.city === rec.city;
      var pa = prefScore(a), pb = prefScore(b);
      if (pb !== pa) return pb - pa;
      if (aCity !== bCity) return bCity ? 1 : -1;
      return 0;
    });
    var rel = pool.slice(0, 3);
    var label = RELATED_LABEL[rec.bizKey] || '相关';
    var relHtml = rel.map(function (x) {
      var card = window.Cards ? Cards.render([x], 'detail.html?id=') : '<a class="job-card" href="detail.html?id=' + x.id + '">' + (x.title || x.name) + '</a>';
      return '<div class="rel-item" data-id="' + escHtml(x.id) + '">' + card +
        '<button type="button" class="rel-neg" data-id="' + escHtml(x.id) + '">不感兴趣</button></div>';
    }).join('');
    /* [需求确认] 同类推荐卡片包 .rel-list：JS 初始化后默认半透明(0.45)，卡片中心越过视口中线逐张点亮（见 initRecommendDim） */
    return sec('同类' + label + '推荐', '<div class="rel-list">' + relHtml + '</div>');
  }

  /* ===== 企业口碑（v4.0）：企业维度聚合，仅 approved 展示；样本门槛灰态由概览层判定 ===== */
  var REVIEW_PAGE_SIZE = 5;
  var _reviewRecent = [];

  function reviewStarIcons(score, size) {
    var s = Number(score) || 0, h = size || 14, out = '';
    for (var i = 1; i <= 5; i++) {
      out += '<svg viewBox="0 0 24 24" width="' + h + '" height="' + h + '" style="opacity:' + (i <= Math.round(s) ? '1' : '.25') + ';fill:currentColor;"><path d="M12 2.5l2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.3l-5.8 3.05 1.1-6.47L2.6 9.35l6.5-.95z"/></svg>';
    }
    return out;
  }
  function reviewFmtTs(ts) {
    if (!ts) return '';
    try {
      var d = (typeof ts === 'number') ? new Date(ts) : new Date(String(ts).replace(/-/g, '/'));
      return isNaN(d.getTime()) ? '' : d.toLocaleDateString('zh-CN');
    } catch (e) { return ''; }
  }

  /* 评论者头像：按 reviewerId 关联 demo 用户种子取头像；图片路径走 <img>，单字回退文字圆头像；
     种子未命中时回退评论昵称首字 */
  function reviewerAvatarHtml(r) {
    var u = null;
    try { if (window.DataBus && DataBus.byId) u = DataBus.byId(r.reviewerId); } catch (e) { u = null; }
    var seedAv = (u && u.avatar) ? String(u.avatar) : '';
    var name = r.reviewerName || '匿名用户';
    if (seedAv && seedAv.indexOf('.jpg') > -1) {
      var _avRoot = (function(){ try { var pp = location.pathname, ii = pp.indexOf('/pages/'); return ii < 0 ? '' : '../'.repeat(pp.slice(ii + 6).split('/').filter(Boolean).length); } catch (e) { return '../../'; } })();
      var src = seedAv.indexOf('../../') === 0 ? seedAv : (_avRoot + 'assets/me/avatars/' + seedAv);
      return '<div class="rvd-avatar"><img src="' + src + '" alt="' + escHtml(name) + '"></div>';
    }
    return '<div class="rvd-avatar">' + escHtml(seedAv || String(name).charAt(0)) + '</div>';
  }

  function reviewOverview(sum) {
    if (sum.count >= 3) {
      var dimRows = ReviewStore.DIMS.map(function (d) {
        var v = sum.dimAvg[d.key] || 0;
        return '<div class="rvd-dim"><span class="rvd-dim-label">' + escHtml(d.label) + '</span>' +
          '<span class="rvd-dim-bar"><i style="width:' + (v / 5 * 100).toFixed(0) + '%"></i></span>' +
          '<span class="rvd-dim-val">' + v.toFixed(1) + '</span></div>';
      }).join('');
      return '<div class="rvd-head">' +
        '<div class="rvd-score-num">' + sum.score.toFixed(1) + '</div>' +
        '<div class="rvd-head-right"><div class="rvd-stars">' + reviewStarIcons(sum.score, 16) + '</div>' +
        '<div class="rvd-count">共 ' + sum.count + ' 条评价</div></div>' +
      '</div>' +
      '<div class="rvd-dims">' + dimRows + '</div>';
    }
    /* 1–2 条：灰态，不显精确分与分项 */
    return '<div class="rvd-soon">已攒 ' + sum.count + ' 条评价，满 3 条后展示综合评分与分项</div>';
  }

  function reviewCard(r) {
    var tags = (r.tags || []).map(function (t) { return '<span class="rvd-tag">' + escHtml(t) + '</span>'; }).join('');
    var comment = r.comment ? '<div class="rvd-comment">' + escHtml(r.comment) + '</div>' : '';
    var name = escHtml(r.reviewerName || '匿名用户');
    var side = '<div class="rvd-item-side">' +
      '<span class="rvd-stars">' + reviewStarIcons(r.score, 12) + '</span>' +
      '<span class="rvd-item-date">' + reviewFmtTs(r.createdAt) + '</span>' +
      '<span class="rvd-item-score">' + Number(r.score).toFixed(1) + '</span></div>';
    return '<div class="rvd-item">' +
      '<div class="rvd-item-head">' + reviewerAvatarHtml(r) +
      '<div class="rvd-item-main"><div class="rvd-item-name">' + name + '</div></div>' + side + '</div>' +
      (tags ? '<div class="rvd-tags">' + tags + '</div>' : '') + comment +
    '</div>';
  }

  /* 聚合口碑分（企业口径）：count≥3 才返回精确分；不足 3 条或无样本返回 null，不回退静态 Mock 分 */
  function aggReviewOf(rec, c) {
    if (!window.ReviewStore) return null;
    var cid = (c && c.id) || rec.companyId || '';
    if (!cid) return null;
    var sum = ReviewStore.companySummary(cid);
    if (!sum || sum.count < 3) return null;
    return { score: sum.score, count: sum.count };
  }

  /* 本人可见的待审评价：仅提交本人能在信息页看到自己已提交的内容；
     rejected 所有人不可见；approved 已计入公开聚合，此处不重复取。 */
  function reviewMineVisible(cid, meId) {
    if (!meId) return [];
    return ReviewStore.byCompany(cid, 'pending').filter(function (r) {
      return String(r.reviewerId) === String(meId);
    });
  }

  function reviewSec(rec, c) {
    if (!window.ReviewStore) return '';
    if (rec.bizKey === 'talent') return '';
    var cid = (c && c.id) || rec.companyId || '';
    if (!cid) return '';
    var sum = ReviewStore.companySummary(cid);   /* 聚合分仅统计 approved */
    var me = null;
    try { me = (window.DataBus && DataBus.current) ? DataBus.current() : null; } catch (e) { me = null; }
    var mine = reviewMineVisible(cid, me && me.id);
    if (!sum.count && !mine.length) return '';   /* 无公开评价且本人无可见评价，不占位（不回退 Mock 分） */
    /* 本人待审评价置顶、仅本人可见；不计入样本数与综合分 */
    _reviewRecent = mine.concat(sum.recent || []);
    var overview = sum.count ? reviewOverview(sum) : '';
    var head = _reviewRecent.slice(0, REVIEW_PAGE_SIZE).map(reviewCard).join('');
    var more = _reviewRecent.length > REVIEW_PAGE_SIZE
      ? '<a class="rvd-more-link" data-rvd-all>查看更多（' + (_reviewRecent.length - REVIEW_PAGE_SIZE) + ' 条）</a>' : '';
    return sec('企业口碑', overview + '<div class="rvd-list" data-rvd-list>' + head + '</div>' + more);
  }

  /* 「查看全部评价」：自下而上弹窗展示全部评论记录，复用同一张紧凑卡片排版 */
  function openReviewAllSheet() {
    if (!window.UI || !UI.sheet) return;
    var sheet = UI.sheet();
    sheet.setText('全部评价（' + _reviewRecent.length + '）');
    sheet.html('<div class="rvd-list" style="margin-top:0;">' + _reviewRecent.map(reviewCard).join('') + '</div>');
    sheet.show();
    if (UI && UI.haptic) UI.haptic();
  }

  /* 解锁后「联系对方」底部弹层：电话拨打 / 微信复制 / 地址导航；字段缺失逐级兜底，不做空转 */
  function openContactSheet(rec, c) {
    if (!window.UI || !UI.sheet) return;
    var ct = resolveContact(rec, c);
    var hasPhone = !!ct.phone;
    var hasWx = !!ct.wechat;
    var hasAddr = !!ct.addr;

    /* 兜底：既无电话也无微信 → 直接由平台顾问承接（可拨号/留言/加企微），不再静默 toast */
    if (!hasPhone && !hasWx) {
      if (typeof window.openKefu === 'function') window.openKefu();
      else UI.toast('联系方式将由平台对接专员协助提供', 'warn');
      return;
    }

    function row(k, v, action) {
      return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>';
    }
    var ePhone = escHtml(ct.phone), eWx = escHtml(ct.wechat), eAddr = escHtml(ct.addr);
    var telPhone = ct.phone.replace(/\D/g, '');
    var maskedPhone = hasPhone && /\*/.test(ct.phone);
    var dialable = hasPhone && !maskedPhone;
    var rows = '';
    /* 掩码号码不可拨：仅展示掩码并标注完整号码由顾问对接后提供，不提供复制星号 */
    if (hasPhone) rows += row('联系电话', dialable ? ePhone : ePhone + '<span class="v-note">（完整号码由顾问对接后提供）</span>', dialable ? ccAction('phone', telPhone, false) : '');
    if (hasWx) rows += row('微信号', eWx, ccAction('copy', ct.wechat, false));
    if (hasAddr) rows += row('地址', eAddr, ccAction('nav', ct.addr, false));

    var headName = ct.name || rec.company || rec.publisherName || '发布方';
    var headTitle = ct.title ? (' · ' + escHtml(ct.title)) : '';
    var bodyHtml =
      '<div class="cs-head"><div class="cs-name">' + escHtml(headName) + headTitle + '</div>' +
      '<div class="cs-sub">信息已解锁 · 联系方式平台内留存，仅供本次对接</div></div>' +
      '<div class="contact-card" style="margin-top:12px;"><div class="cc-list">' + rows + '</div></div>';

    var sheet = UI.sheet();
    sheet.setText('与' + headName + '对接');
    sheet.html(bodyHtml);

    /* 主行动：明文可拨优先拨打（桌面端 tel: 可能无响应，同步复制号码兜底）；有微信则复制微信；
       号码仍打码且无微信时不复制星号，转平台顾问承接、对接后提供完整号码 */
    var primary = document.createElement('button');
    primary.className = 'btn btn-primary btn-block btn-lg';
    function copyText(txt, okMsg) {
      if (window.kefuCopy) kefuCopy(txt, okMsg);
      else UI.toast('复制失败，请手动复制：' + txt, 'warn');
    }
    if (dialable) {
      primary.textContent = '拨打 ' + ct.phone;
      primary.addEventListener('click', function () {
        try { window.location.href = 'tel:' + telPhone; } catch (err) {}
        copyText(ct.phone, '正在呼叫，号码已复制');
      });
    } else if (hasWx) {
      primary.textContent = '复制微信号';
      primary.addEventListener('click', function () { copyText(ct.wechat, '微信号已复制'); });
    } else {
      /* 掩码电话且无微信：禁止复制星号，关闭本弹层后由平台顾问承接，对接后提供完整号码 */
      primary.textContent = '联系顾问获取完整号码';
      primary.addEventListener('click', function () {
        if (typeof window.openKefu === 'function') {
          try { sheet.close(); } catch (e) {}
          window.openKefu();
        } else {
          UI.toast('请联系平台顾问获取联系方式', 'warn');
        }
      });
    }
    sheet.body().appendChild(primary);
    sheet.show();
    if (UI && UI.haptic) UI.haptic();
  }

  /* 口碑「查看更多」：首屏 5 条，点击弹出全部；body 重渲染后由 initReviewSection 重新绑定 */
  function initReviewSection() {
    var body = document.getElementById('body');
    if (!body) return;
    var link = body.querySelector('[data-rvd-all]');
    if (link) link.addEventListener('click', openReviewAllSheet);
  }

  function matchLock(r, c, cfg) {
    return [
      { k: cfg.contactLabel, v: c.name },
      { k: '联系人', v: contactName(r) || c.contact.name },
      { k: '联系电话', v: r.phone || c.contact.phone },
      { k: '微信号', v: r.wechat || (c.short + '· 对接') },
      { k: cfg.addrLabel, v: r.address || r.location },
      { k: cfg.fileLabel, v: r.file || cfg.fileDefault }
    ];
  }
  /* ================= 材料采购/供应（material）：真实市场信息结构 + 就近打码 ================= */
  function matIsDemand(r) { return (r.type || r.dir) === 'demand'; }
  /* 核心参数 / 交易结算 两列键值表（行级就近打码） */
  function matKVTable(rows, locked) {
    return '<div class="spec-table">' + rows.map(function (x) {
      var v = x.lock ? Lock.full(x.v, locked) : cfgText(x.v);
      return '<div class="spt-row"><span class="spt-k">' + cfgText(x.k) + '</span><span class="spt-v">' + v + '</span></div>';
    }).join('') + '</div>';
  }
  /* 核心等级 chip 行（强度等级/牌号/防火等级等，免费） */
  function matGrade(g) {
    if (!g || !g.chips || !g.chips.length) return '';
    return '<div class="grade-chips"><span class="gc-label">' + cfgText(g.label) + '</span><div class="gc-list">' +
      g.chips.map(function (x) { return '<span class="tag tag-gold">' + cfgText(x) + '</span>'; }).join('') + '</div></div>';
  }
  /* 价格区间条：区间免费，精确成交价/计价依据付费 */
  function matPriceBar(p, locked) {
    if (!p) return '';
    var u = p.unit ? ' ' + cfgText(p.unit) : '';
    var real = '<b>' + cfgText(p.exact) + u + '</b><span class="pb-basis">' + cfgText(p.basis) + '</span>';
    var exact = Lock.price(real, locked, '精确成交价 · 计价依据待解锁');
    return '<div class="price-bar">' +
      '<div class="pb-top"><span class="pb-range">' + cfgText(p.range) + u + '</span><span class="pb-free">市场区间 · 免费可见</span></div>' +
      '<div class="pb-track"><div class="pb-fill"></div><div class="pb-dot"></div></div>' +
      '<div class="pb-exact' + (locked ? ' is-locked' : '') + '">' + exact + '</div></div>';
  }
  /* 配送/供应能力卡（左半径示意 + 右键值，配送费用行可打码） */
  function matDelivery(d, locked) {
    if (!d) return '';
    var cost = d.costLock ? Lock.full(d.cost, locked) : cfgText(d.cost);
    function line(k, v) { return '<div class="ds-line"><span class="k">' + k + '</span><b>' + v + '</b></div>'; }
    return '<div class="delivery-scope">' +
      '<div class="ds-visual"><div class="ds-ring"></div><div class="ds-ring ds-ring--in"></div><div class="ds-core">' + icon('pin') + '</div></div>' +
      '<div class="ds-info">' +
        line('覆盖半径', cfgText(d.radius)) +
        line('供应能力', cfgText(d.capacity)) +
        line('交货时效', cfgText(d.eta)) +
        line('配送费用', cost) +
      '</div></div>';
  }
  /* 资质与检测文件：编号可打码，文件可预览、全文/下载加锁层 */
  function matDocs(docs, locked) {
    if (!docs || !docs.length) return '';
    return '<div class="mat-docs">' + docs.map(function (d) {
      var inner = '<div class="md-ic">' + icon('doc') + '</div>' +
        '<div class="md-body"><div class="md-name">' + cfgText(d.n || d.k) + '</div>' +
        '<div class="md-sub">' + (d.file ? '附件 · 可预览首页，全文需解锁' : (d.lock && locked ? '完整信息待解锁' : cfgText(d.v || '已核验'))) + '</div></div>' +
        (d.file ? '<div class="md-go">' + icon('doc') + '</div>' : '');
      if (d.file) return Lock.file('<div class="mat-doc is-file">' + inner + '</div>', locked, '解锁查看 / 下载文件');
      var sub = d.lock ? Lock.partial(d.v || '完整编号待解锁', locked, '编号待解锁') : cfgText(d.v);
      return '<div class="mat-doc"><div class="md-ic">' + icon('doc') + '</div><div class="md-body"><div class="md-name">' + cfgText(d.n || d.k) + '</div><div class="md-sub">' + sub + '</div></div></div>';
    }).join('') + '</div>';
  }
  /* 联系与对接卡：主体免费，电话/微信/门牌就近打码 + 卡内就近解锁胶囊 */
  function matContact(r, c, m, locked) {
    var demand = matIsDemand(r);
    var mc = m.contact || {};
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    var phoneFull = mc.phone || r.phone || '';
    var wechatFull = mc.wechat || r.wechat || '';
    var addrFull = mc.addr || r.address || r.location || '';
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('联系人', namePartial(mc.name || contactName(r), locked), ccAction('contact', mc.name || contactName(r), locked)) +
        row('联系电话', Lock.partial(phoneFull, locked), ccAction('phone', phoneFull, locked)) +
        row('微信号', Lock.full(wechatFull, locked), ccAction('copy', wechatFull, locked)) +
        row(demand ? '项目/交货地址' : '发货/仓库地址', Lock.partial(addrFull, locked, cfgText(r.location) + ' · 精确门牌付费可见'), ccAction('nav', addrFull, locked)) +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', '电话 · 微信 · 精确单价 · 资质文件', unlockCreditText(r)) + /* [FIX BM-012/BM-013] 价签改积分，文案改「沟通权限」 */
      '</div>';
  }
  function materialBody(r, c) {
    var m = r.mat || {};
    var locked = !UnlockStore.isUnlocked(r);
    var demand = matIsDemand(r);
    var h = '';
    var _introM = introText(r);
    if (_introM) h += sec(demand ? '采购说明' : '供应说明', '<div class="ds-text">' + sanitizeInline(_introM, locked, { selfName: selfNameOf(r) }) + '</div>');
    h += paramsSec(r, 'material');
    /* 等级 chips 已在 Hero 速览条展示，核心参数区直接从参数表开始，避免重复 */
    var specInner = (m.spec && m.spec.length) ? matKVTable(m.spec, locked) : (r.fields && r.fields.length ? dList(r.fields) : '');
    if (specInner) h += sec('核心参数', specInner);
    if (m.price) h += sec('价格与计价', matPriceBar(m.price, locked));
    if (m.trade && m.trade.length) h += sec('交易 · 结算 · 交付', matKVTable(m.trade, locked));
    if (m.delivery) h += sec(demand ? '交付与供应要求' : '供应与配送能力', matDelivery(m.delivery, locked));
    var qualInner = (m.quals && m.quals.length
      ? '<div class="qual-chips">' + m.quals.map(function (q) { return '<span class="tag tag-primary">' + cfgText(q) + '</span>'; }).join('') + '</div>'
      : '') + (m.docs && m.docs.length ? matDocs(m.docs, locked) : '');
    if (qualInner) h += sec('资质与合规', qualInner);
    if (m.warranty) h += sec('质量与售后承诺', '<div class="warranty-text">' + icon('shield') + '<span>' + cfgText(m.warranty) + '</span></div>');
    h += sec(demand ? '采购方联系方式' : '供应商联系方式', matContact(r, c, m, locked));
    h += attachFilesSec(r, locked);
    if (m.flow && m.flow.length) h += sec('交易流程（' + m.flow.length + ' 步）', stepTimeline(m.flow));
    return h;
  }
  /* ================= 设备租赁（equipment）：真实市场信息结构 + 3 个新组件 + 就近打码 ================= */
  function equipIsDemand(r) { return (r.type || r.dir) === 'demand'; }
  /* ① 设备参数卡：核心技术参数 2 列网格，关键参数强调 */
  function equipSpecCard(specs) {
    if (!specs || !specs.length) return '';
    return '<div class="equip-spec-card"><div class="esc-grid">' + specs.map(function (x) {
      return '<div class="esc-item' + (x.strong ? ' is-strong' : '') + '"><div class="esc-k">' + cfgText(x.k) + '</div><div class="esc-v">' + cfgText(x.v) + '</div></div>';
    }).join('') + '</div></div>';
  }
  /* ② 费用明细表：区间免费，各费用项明细付费（原地展开），合计行强调 */
  function equipFee(fee, locked) {
    if (!fee) return '';
    var u = fee.unit ? ' ' + cfgText(fee.unit) : '';
    var rows = fee.rows.map(function (x) {
      var v = x.lock ? Lock.price(x.v, locked, '费用明细待解锁') : cfgText(x.v);
      return '<div class="fb-row"><span class="fb-k">' + cfgText(x.k) + '</span><span class="fb-v">' + v + '</span></div>';
    }).join('');
    return '<div class="fee-breakdown">' +
      '<div class="fb-range"><span class="fb-range-v">' + cfgText(fee.range) + u + '</span><span class="fb-free">费用区间 · 免费可见</span></div>' +
      '<div class="fb-rows">' + rows + '</div>' +
      (fee.total ? '<div class="fb-total"><span>合计参考</span><b>' + Lock.price(fee.total, locked, '合计月租待解锁') + u + '</b></div>' : '') +
      '</div>';
  }
  /* 风险与服务承诺（免费） */
  function equipPromise(list) {
    if (!list || !list.length) return '';
    return '<div class="equip-promise">' + list.map(function (x) {
      return '<div class="ep-row"><div class="ep-k">' + icon('shield') + '<span>' + cfgText(x.k) + '</span></div><div class="ep-v">' + cfgText(x.v) + '</div></div>';
    }).join('') + '</div>';
  }
  /* ③ 设备履历时间线：已完成实心、计划空心，侧重设备生命周期 */
  function equipHistory(history) {
    if (!history || !history.length) return '';
    return '<div class="timeline-equip">' + history.map(function (x, i) {
      var last = i === history.length - 1;
      return '<div class="te-item te-' + (x.state || 'done') + '">' +
        '<div class="te-rail"><span class="te-dot"></span>' + (last ? '' : '<span class="te-line"></span>') + '</div>' +
        '<div class="te-body"><div class="te-head"><span class="te-date">' + cfgText(x.date) + '</span><span class="te-title">' + cfgText(x.title) + '</span></div>' +
        (x.desc ? '<div class="te-desc">' + cfgText(x.desc) + '</div>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  /* 出租方/承租方联系卡：主体免费，电话/微信/精确场地就近打码 */
  function equipContact(r, c, e, locked) {
    var demand = equipIsDemand(r);
    var ec = (e && e.contact) || {};
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    var phoneFull = ec.phone || r.phone || '';
    var wechatFull = ec.wechat || r.wechat || '';
    var addrFull = ec.addr || r.address || r.location || '';
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('联系人', namePartial(ec.name || contactName(r), locked), ccAction('contact', ec.name || contactName(r), locked)) +
        row('联系电话', Lock.partial(phoneFull, locked), ccAction('phone', phoneFull, locked)) +
        row('微信号', Lock.full(wechatFull, locked), ccAction('copy', wechatFull, locked)) +
        row(demand ? '项目/工地地址' : '设备/仓库地址', Lock.partial(addrFull, locked, cfgText(r.location) + ' · 精确场地付费可见'), ccAction('nav', addrFull, locked)) +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', '电话 · 微信 · 费用明细 · 资质文件', unlockCreditText(r)) + /* [FIX BM-012/BM-013] 价签改积分，文案改「沟通权限」 */
      '</div>';
  }
  function equipHero(r, c) {
    var d = dirTag(r.type || r.dir);
    var locked = !UnlockStore.isUnlocked(r);
    var base = dHero({ tag: d.txt + ' · ' + r.sub, verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: locked, meta: matchMeta(r) });
    /* 设备速览统一取自编辑器录入的 specs，不再读旧 overview 结构 */
    var chips = ((r.equip && r.equip.specs) || []).map(function (s) { return s && s.v; }).filter(Boolean);
    var quick = chips.length ? '<div class="hero-grade"><span class="hg-label">设备速览</span><div class="hg-list">' +
      chips.map(function (x) { return '<span class="tag tag-gold">' + cfgText(x) + '</span>'; }).join('') +
      '</div></div>' : '';
    return base + quick;
  }
  function equipmentBody(r, c) {
    var e = r.equip || {};
    var locked = !UnlockStore.isUnlocked(r);
    var demand = equipIsDemand(r);
    var h = '';
    var _introE = introText(r);
    if (_introE) h += sec(demand ? '求租说明' : '设备说明', '<div class="ds-text">' + sanitizeInline(_introE, locked, { selfName: selfNameOf(r) }) + '</div>');
    h += paramsSec(r, 'equipment');
    if (e.specs && e.specs.length) h += sec('核心技术参数', equipSpecCard(e.specs));
    if (e.fee) h += sec('费用与计价', equipFee(e.fee, locked));
    if (e.trade && e.trade.length) h += sec('交易 · 结算 · 租期', matKVTable(e.trade, locked));
    var qualInner = (e.quals && e.quals.length
      ? '<div class="qual-chips">' + e.quals.map(function (q) { return '<span class="tag tag-primary">' + cfgText(q) + '</span>'; }).join('') + '</div>'
      : '') + (e.docs && e.docs.length ? matDocs(e.docs, locked) : '');
    if (qualInner) h += sec('资质与合规', qualInner);
    if (e.promise && e.promise.length) h += sec('风险与服务承诺', equipPromise(e.promise));
    if (e.history && e.history.length) h += sec('设备履历', equipHistory(e.history));
    h += sec(demand ? '承租方联系方式' : '出租方联系方式', equipContact(r, c, e, locked));
    h += attachFilesSec(r, locked);
    if (e.flow && e.flow.length) h += sec('租赁流程（' + e.flow.length + ' 步）', stepTimeline(e.flow));
    return h;
  }
  /* ================= 劳务用工（labor）：真实市场信息结构 + 4 个新组件 + 就近打码 ================= */
  function laborIsDemand(r) { return (r.type || r.dir) === 'demand'; }
  /* ① 工种人数矩阵：每工种一卡，含总人数 + 高/中/初级技能分布条 */
  function laborWorkforce(wf) {
    if (!wf || !wf.length) return '';
    return '<div class="workforce-grid">' + wf.map(function (w) {
      var total = (w.lv || []).reduce(function (a, x) { return a + x.v; }, 0);
      var levels = (w.lv || []).map(function (x) {
        var pct = total ? Math.round(x.v / total * 100) : 0;
        return '<div class="wf-lv lv-' + x.c + '"><span class="wfl-name">' + cfgText(x.n) + '</span>' +
          '<div class="wfl-track"><div class="wfl-fill" style="width:' + pct + '%"></div></div><span class="wfl-n">' + x.v + '</span></div>';
      }).join('');
      return '<div class="wf-card"><div class="wf-head"><span class="wf-name">' + cfgText(w.work) + '</span>' +
        '<span class="wf-count"><b>' + cfgText(w.count) + '</b><i>人</i></span></div><div class="wf-levels">' + levels + '</div></div>';
    }).join('') + '</div>';
  }
  /* ② 工资结构卡：计价方式 + 区间免费 + 精确工资付费 + 结算/工资专户 */
  function laborWage(wage, locked) {
    if (!wage) return '';
    var types = (wage.types || []).map(function (t) { return '<span class="tag tag-gold">' + cfgText(t) + '</span>'; }).join('');
    var rows = (wage.rows || []).map(function (x) {
      return '<div class="ws-row"><span class="ws-k">' + cfgText(x.k) + '</span><span class="ws-v">' + Lock.price(x.v, locked, '精确工资待解锁') + '</span></div>';
    }).join('');
    return '<div class="wage-structure">' +
      (types ? '<div class="ws-types">' + types + '</div>' : '') +
      '<div class="ws-range"><b>' + cfgText(wage.range) + (wage.unit ? ' ' + cfgText(wage.unit) : '') + '</b><span>工资区间 · 免费可见</span></div>' +
      '<div class="ws-rows">' + rows + '</div>' +
      '<div class="ws-foot"><span class="ws-settle">结算：' + cfgText(wage.settle) + '</span>' +
      '<span class="ws-account">' + icon('check') + cfgText(wage.account) + '</span></div></div>';
  }
  /* ③ 合规徽章行：实名制/工伤/教育/工资专户/资质，完成绿勾、缺失灰问号 */
  function laborCompliance(comp) {
    if (!comp || !comp.length) return '';
    return '<div class="compliance-badge-row">' + comp.map(function (x) {
      return '<div class="cb-badge ' + (x.ok ? 'is-ok' : 'is-no') + '"><span class="cb-ic">' + (x.ok ? icon('check') : '?') + '</span>' +
        '<span class="cb-text"><b>' + cfgText(x.label) + '</b><small>' + cfgText(x.desc) + '</small></span></div>';
    }).join('') + '</div>';
  }
  /* ④ 班组长 / 用工对接人履历卡：头像 + 姓名(供应锁/需求公开) + 擅长 + 履历 + 历史项目时间线 */
  function laborForeman(f, locked, demand) {
    if (!f) return '';
    var name = f.lockName ? Lock.partial(f.fullName, locked, f.freeName) : cfgText(f.freeName);
    var goodAt = (f.goodAt || []).map(function (g) { return '<span class="tag tag-primary">' + cfgText(g) + '</span>'; }).join('');
    var exp = '<div class="fp-exp">' + cfgText(f.expFree);
    if (f.expFull) exp += ' ' + Lock.full(f.expFull, demand ? false : locked);
    exp += '</div>';
    var projects = (f.projects && f.projects.length)
      ? '<div class="fp-projects"><div class="fpp-label">' + (demand ? '用工方同类业绩' : '带班历史项目') + '</div><div class="timeline-equip">' + f.projects.map(function (x, i) {
        var last = i === f.projects.length - 1;
        var desc = x.desc ? (x.lockDesc ? Lock.full(x.desc, locked) : cfgText(x.desc)) : '';
        return '<div class="te-item te-' + (x.state || 'done') + '"><div class="te-rail"><span class="te-dot"></span>' + (last ? '' : '<span class="te-line"></span>') + '</div>' +
          '<div class="te-body"><div class="te-head"><span class="te-date">' + cfgText(x.date) + '</span><span class="te-title">' + cfgText(x.title) + '</span></div>' +
          (desc ? '<div class="te-desc">' + desc + '</div>' : '') + '</div></div>';
      }).join('') + '</div></div>' : '';
    var stab = f.stability ? '<div class="fp-stability"><span class="fps-k">人员稳定性</span><span class="fps-v">' + Lock.full(f.stability, demand ? false : locked) + '</span></div>' : '';
    return '<div class="foreman-profile">' +
      '<div class="fp-head"><div class="fp-avatar">' + cfgText(f.surname) + '</div><div class="fp-id">' +
        '<div class="fp-name">' + name + '</div><div class="fp-years">' + cfgText(f.years) + '</div>' +
        (goodAt ? '<div class="fp-tags">' + goodAt + '</div>' : '') + '</div></div>' +
      exp + projects + stab + '</div>';
  }
  /* 班组 / 用工方联系卡：需求侧联系信息从企业档案兜底；供应侧未解锁时联系人与班组长一致只显示「X 师傅」 */
  function laborContact(r, c, l, locked, demand) {
    var lc = (l && l.contact) || {};
    var cc = c.contact || {};
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    var rawName = lc.name || cc.name || contactName(r) || '';
    /* 供应侧联系人即班组长：未解锁显示占位称呼 / 姓+*，解锁原地展开全名（Lock.partial 双份随 is-unlocked 切换） */
    var foremanMask = (!demand && l.foreman && l.foreman.freeName) ? l.foreman.freeName + ' · 劳务负责人' : '';
    var name = namePartial(rawName, locked, foremanMask || undefined);
    var phone = lc.phone || cc.phone || r.phone || '';
    var wechat = lc.wechat || r.wechat || '';
    var addr = lc.addr || r.address || r.location || '';
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('联系人', cfgText(name), ccAction('contact', rawName, locked)) +
        row('联系电话', Lock.partial(phone, locked), ccAction('phone', phone, locked)) +
        (wechat ? row('微信号', Lock.full(wechat, locked), ccAction('copy', wechat, locked)) : '') +
        row(demand ? '项目部地址' : '班组驻地', Lock.partial(addr, locked, cfgText(r.location) + ' · 精确地址付费可见'), ccAction('nav', addr, locked)) +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', '电话 · 微信 · 精确工资 · 证书业绩', unlockCreditText(r)) + /* [FIX BM-012/BM-013] 价签改积分，文案改「沟通权限」 */
      '</div>';
  }
  function laborHero(r, c) {
    var d = dirTag(r.type || r.dir);
    var locked = !UnlockStore.isUnlocked(r);
    var base = dHero({ tag: d.txt + ' · ' + r.sub, verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: locked, meta: matchMeta(r) });
    var chips = [];
    var quick = chips.length ? '<div class="hero-grade"><span class="hg-label">' + (laborIsDemand(r) ? '用工速览' : '班组速览') + '</span><div class="hg-list">' +
      chips.map(function (x) { return '<span class="tag tag-gold">' + cfgText(x) + '</span>'; }).join('') + '</div></div>' : '';
    return base + quick;
  }
  function laborBody(r, c) {
    var l = r.labor || {};
    var locked = !UnlockStore.isUnlocked(r);
    var demand = laborIsDemand(r);
    var h = '';
    var _introL = introText(r);
    if (_introL) h += sec(demand ? '用工需求说明' : '班组介绍', '<div class="ds-text">' + sanitizeInline(_introL, locked, { selfName: selfNameOf(r) }) + '</div>');
    h += paramsSec(r, 'labor');
    /* 班组速览：总人数 / 当前可派 / 常驻地区（labor.overview 空值整段隐藏） */
    /* 班组速览：总人数 / 进场时效 / 年龄结构 / 常驻地区（labor.overview 空值整段隐藏） */
    /* 注：total 种子值已含“人”单位，不再二次拼接；available 为进场时效短语，非人数，不再拼“人” */
    var _ov = l.overview || {};
    var _ovRows = [];
    if (_ov.total) _ovRows.push({ k: '班组总人数', v: _ov.total });
    if (_ov.available) _ovRows.push({ k: '进场时效', v: _ov.available });
    if (_ov.age) _ovRows.push({ k: '人员年龄结构', v: _ov.age });
    if (_ov.area) _ovRows.push({ k: '常驻 / 可服务地区', v: _ov.area });
    if (_ovRows.length) h += sec('班组速览', dList(_ovRows, locked));
    if (l.workforce && l.workforce.length) h += sec(demand ? '工种需求明细' : '班组工种与人数', laborWorkforce(l.workforce));
    if (l.wage) h += sec('工资与计价', laborWage(l.wage, locked));
    if (l.trade && l.trade.length) h += sec('合同 · 结算 · 考勤', matKVTable(l.trade, locked));
    var compInner = (l.compliance && l.compliance.length ? laborCompliance(l.compliance) : '') +
      (l.quals && l.quals.length ? '<div class="qual-chips">' + l.quals.map(function (q) { return '<span class="tag tag-primary">' + cfgText(q) + '</span>'; }).join('') + '</div>' : '') +
      (l.docs && l.docs.length ? matDocs(l.docs, locked) : '');
    if (compInner) h += sec('合规与资质保障', compInner);
    if (l.foreman) h += sec(demand ? '项目用工对接人' : '班组长履历', laborForeman(l.foreman, locked, demand));
    if (l.promise && l.promise.length) h += sec(demand ? '用工方承诺' : '质量 · 工期 · 安全承诺', equipPromise(l.promise));
    h += sec(demand ? '用工方联系方式' : '班组联系方式', laborContact(r, c, l, locked, demand));
    h += attachFilesSec(r, locked);
    if (l.flow && l.flow.length) h += sec((demand ? '用工流程（' : '劳务流程（') + l.flow.length + ' 步）', stepTimeline(l.flow));
    return h;
  }
  /* ---- 资质招商：深化组件（资质包卡 / 费用结构卡 / 人员配置 / 留资联系卡） ---- */
  function franchLevelCls(lv) {
    if (/特级|一级|甲级/.test(lv || '')) return 'lv1';
    if (/二级|乙级/.test(lv || '')) return 'lv2';
    return 'lv3';
  }
  function franchParseLv(q) { if (typeof q === 'string') { var mm = q.match(/特级|一级|二级|三级|甲级|乙级|丙级/); return mm ? mm[0] : ''; } return ''; }
  function franchMonthsLeft(expiry) {
    if (!expiry || expiry.indexOf('长期') >= 0) return null;
    var end = new Date(String(expiry).replace(/\./g, '-'));
    if (isNaN(end.getTime())) return null;
    return Math.round((end.getTime() - Date.now()) / 2592e6);
  }
  /* ① 资质包卡：等级徽章 + 有效期进度（剩余≤6个月警示，已到期标红） */
  function franchQualPack(fc, fallback) {
    var list = (fc && fc.qualPack) || fallback || [];
    if (!list.length) return '';
    var rows = list.map(function (q) {
      var name = (typeof q === 'string') ? q.replace(/特级|一级|二级|三级|甲级|乙级|丙级$/, '') : q.name;
      var lv = (typeof q === 'string') ? franchParseLv(q) : q.level;
      var expiry = (typeof q === 'string') ? '' : q.expiry;
      var m = franchMonthsLeft(expiry);
      var pct = 100, remainTxt = '长期有效', flag = '', fillCls = 'bar-ok';
      if (m !== null) {
        if (m < 0) { pct = 4; remainTxt = '已到期'; flag = '<span class="qpc-flag is-exp">已到期</span>'; fillCls = 'bar-exp'; }
        else {
          pct = Math.max(8, Math.min(100, Math.round(m / 60 * 100)));
          remainTxt = '剩余约 ' + (m >= 12 ? Math.floor(m / 12) + ' 年' + (m % 12 ? (m % 12) + ' 个月' : '') : m + ' 个月');
          if (m <= 6) { flag = '<span class="qpc-flag is-warn">即将到期</span>'; fillCls = 'bar-warn'; }
        }
      }
      return '<div class="qpc-item">' +
        '<div class="qpc-top"><span class="qpc-name">' + cfgText(name) + '</span>' + (lv ? '<span class="qpc-lv ' + franchLevelCls(lv) + '">' + lv + '</span>' : '') + '</div>' +
        (expiry ? '<div class="qpc-exp"><span class="qpc-date">有效期至 ' + expiry + '</span>' + flag + '</div>' : '<div class="qpc-exp"><span class="qpc-date">长期有效</span></div>') +
        '<div class="qpc-track"><div class="qpc-fill ' + fillCls + '" style="width:' + pct + '%"></div></div>' +
        '<div class="qpc-remain">' + remainTxt + '</div>' +
      '</div>';
    }).join('');
    return '<div class="qual-pack-card">' + rows + '</div>';
  }
  /* ② 费用结构卡：加盟费 / 管理费 两段式（招商透明展示，全部免费可见；平台不代收） */
  function franchFee(fc) {
    var f = fc && fc.fee;
    if (!f) return '';
    function col(label, main, sub) {
      return '<div class="fsc-col"><div class="fsc-label">' + label + '</div><div class="fsc-main">' + cfgText(main || '—') + '</div>' + (sub ? '<div class="fsc-sub">' + cfgText(sub) + '</div>' : '') + '</div>';
    }
    var html = '<div class="fee-structure-card">' +
      col('加盟费 / 开办费', f.join, f.cycle || '') +
      col('管理费 / 分成', f.mgmt, f.bill || '') +
      '</div>';
    return html;
  }
  /* ③ 注册人员配置数量网格（数量免费可见，具体人员名册留资后由顾问提供） */
  function franchStaff(fc) {
    var st = fc && fc.staff;
    if (!st || !st.length) return '';
    return '<div class="franch-staff">' + st.map(function (s) {
      return '<div class="fs-cell"><div class="fs-n">' + cfgText(s.v) + '</div><div class="fs-k">' + cfgText(s.k) + '</div></div>';
    }).join('') + '<div class="fs-note">注册人员满足资质维护与投标需要，具体人员名册与证书编号留资后由招商顾问提供</div></div>';
  }
  /* ④ 招商联系卡：经营信息全免费公开；revealPublic=true（资质招商企业详情）时仅联系人姓名/电话保留解锁，
     微信/详细地址等其余信息明文可见；老版机会条目（未传 revealPublic）维持原打码口径 */
  function franchContact(r, c, locked, revealPublic) {
    var fc = r.fc || {};
    var lc = fc.contact || {};
    var cc = c.contact || {};
    var rawName = lc.name || cc.name || '';
    var title = lc.title || cc.title || '招商顾问';
    var phone = lc.phone || cc.phone || '';
    var wx = lc.wechat || '';
    var addr = lc.addr || r.location || '';
    var freeName = rawName.charAt(0) + '顾问';
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    /* 微信：公开则明文可复制，否则整值模糊 */
    var wxHtml = revealPublic
      ? row('微信号', cfgText(wx), ccAction('copy', wx, false))
      : (wx ? row('微信号', Lock.full(wx, locked), ccAction('copy', wx, locked)) : '');
    /* 地址：公开则明文可导航，否则就近掩码 */
    var addrHtml = revealPublic
      ? row('总部 / 对接地址', cfgText(addr), ccAction('nav', addr, false))
      : row('总部 / 对接地址', Lock.partial(addr, locked, cfgText(r.location) + ' · 详细地址留资可见'), ccAction('nav', addr, locked));
    var inlineSub = revealPublic ? '招商顾问 1 对 1 · 完整联系电话' : '招商顾问 1 对 1 · 电话 / 微信 / 详细地址';
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('招商顾问', Lock.partial(rawName + ' · ' + title, locked, freeName + ' · ' + title), ccAction('contact', rawName, locked)) +
        row('联系电话', Lock.partial(phone, locked), ccAction('phone', phone, locked)) +
        wxHtml +
        addrHtml +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', inlineSub, unlockCreditText(r)) +
      '</div>';
  }
  /* ---- 招商加盟 ---- */
  function qualFranchiseBody(r, c) {
    var locked = !UnlockStore.isUnlocked(r);
    var fc = r.fc || {};
    var h = '';
    /* 企业基本信息：关键数据卡片 + 详细信息 */
    /* C片：MOCK 富字段（成立年限/注册资本/年中标/分公司数）缺键时不渲染 '—' 假卡片；
       统计卡与详细行全部为空时整段隐藏，不冒充平台预置企业档案 */
    var keyStats = [
      { label: '成立年限', value: r.years ? r.years + '年' : '', sub: r.founded || '' },
      { label: '注册资本', value: r.capital || '', sub: '实缴资本' },
      { label: '年中标项目', value: r.annualProjects ? r.annualProjects + '个' : '', sub: '近3年平均' },
      { label: '已加盟分公司', value: r.branchCount ? r.branchCount + '家' : '', sub: '全国分布' }
    ].filter(function (s) { return !!s.value; });
    /* [解除遮挡·qualification] 企业名称等经营信息公开明文，不再 pwpCompany 打码；仅联系人姓名/电话保留解锁 */
    var detailInfo = [
      { k: '企业名称', v: r.name || '' },
      { k: '注册地区', v: r.registeredArea || '' }
    ];
    /* [解除遮挡·qualification] 自定义身份行（法人/股东/信用代码/账户等）随经营信息一并公开明文，不再整段模糊；
       与上方关键数据卡/名称/地区重复的键不再列出 */
    var _shownKeys = { '企业名称': 1, '注册地区': 1, '注册资本': 1, '注册资金': 1, '成立时间': 1, '成立': 1 };
    ((fc && fc.companyInfo) || []).forEach(function (row) {
      if (!row || typeof row !== 'object') return;
      var kk = String(row.k || '').trim(), vv = String(row.v || '').trim();
      if (!kk || !vv || _shownKeys[kk]) return;
      detailInfo.push({ k: kk, v: vv });
    });
    var detailRows = detailInfo.filter(function (x) { return x.v; });
    if (keyStats.length || detailRows.length) {
      var basicHtml = '';
      if (keyStats.length) basicHtml = '<div class="fbi-grid">' +
        keyStats.map(function (s) {
          return '<div class="fbi-card">' +
            '<div class="fbi-l"><div class="fbi-label">' + s.label + '</div>' + (s.sub ? '<div class="fbi-sub">' + s.sub + '</div>' : '') + '</div>' +
            '<div class="fbi-value">' + s.value + '</div>' +
            '</div>';
        }).join('') + '</div>';
      basicHtml += dList(detailRows, false);
      h += sec('企业基本信息', basicHtml);
    }
    var qualList = (fc && fc.qualPack) || r.qualPack || [];
    if (qualList.length) {
      var qualRows = [];
      if (fc.safety) qualRows.push({ k: '安全生产许可 / 管理体系', v: fc.safety.no, suffix: ' · 有效期至 ' + cfgText(fc.safety.expiry) });
      if (fc.safety && fc.safety.note) qualRows.push({ k: '备注说明', v: cfgText(fc.safety.note) });
      h += sec('资质与证照', tradeQualPack(qualList, false) + (qualRows.length ? '<div class="qual-extra-table">' + dList(qualRows, false) + '</div>' : ''));
    }
    /* 已移除：原此处把发布者自填的 r.qual 文本包装成「✓ 平台核验·资质与证照已核验」徽章，
       属用户自填内容冒充平台背书。核验状态只能来自真实企业认证（qualPack 权威源，见上方「资质与证照」），不再渲染该自填核验条。 */
    /* 资质证照图（带水印） */
    if (r.certImages && r.certImages.length) {
      var certHtml = '<div class="cert-gallery">';
      r.certImages.forEach(function (c) {
        var cname = c.name.replace(/'/g, "\\'");
        certHtml += '<div class="cert-item" onclick="DETAIL.viewCert(\'' + cname + '\',\'' + c.no + '\',\'' + c.date + '\',\'' + c.expire + '\')">';
        certHtml += '<div class="ci-expire">有效至 ' + c.expire + '</div>';
        certHtml += '<div class="ci-img"><div class="ci-seal">资质<br>证书</div><div class="ci-title-sm">' + c.name + '</div></div>';
        certHtml += '<div class="ci-info"><div class="ci-name">' + c.name + '</div><div class="ci-no">编号：' + cfgText(c.no) + '</div></div>';
        certHtml += '</div>';
      });
      certHtml += '</div>';
      h += sec('资质证照', certHtml);
    }
    /* 合作模式与核心条件 */
    var coreRows = [];
    if (fc.mode || r.mode) coreRows.push({ k: '合作模式', v: fc.mode || r.mode });
    if (fc.term || r.contractTerm) coreRows.push({ k: '合同期限', v: fc.term || r.contractTerm });
    if (fc.protect) coreRows.push({ k: '区域保护', v: fc.protect });
    if (fc.account) coreRows.push({ k: '独立银行账户', v: fc.account });
    if (fc.share) coreRows.push({ k: '业绩共享', v: fc.share });
    if (coreRows.length) h += sec('合作模式与核心条件', dList(coreRows));
    /* 费用结构：加盟费 / 管理费 两段式（招商透明公开，两段式费用） */
    var feeBlock = franchFee(fc);
    if (feeBlock) h += sec('费用结构（透明公开）', feeBlock);
    /* 注册人员配置数量 */
    var staffBlock = franchStaff(fc);
    if (staffBlock) h += sec('注册人员配置', staffBlock);
    if (r.benefits && r.benefits.length) h += sec('扶持权益', benefitGrid(r.benefits));
    if (r.regions && r.regions.length) {
      var rh = '<div class="section"><div class="section-title"><div class="st-left">区域名额状态</div>';
      if (r.nationalRegions && r.nationalRegions.length) {
        rh += '<div class="region-view-all" onclick="DETAIL.openRegionMap()">查看全部<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style="width:12px;height:12px;"><path d="M9 18l6-6-6-6"/></svg></div>';
      }
      rh += '</div>';
      rh += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
      r.regions.forEach(function (rg) {
        var color, label;
        if (rg.status === 'full') { color = 'var(--text-3)'; label = '已满'; }
        else if (rg.status === 'limited') { color = 'var(--accent)'; label = (rg.seats > 0 ? '仅剩' + rg.seats + '席' : '仅剩席位'); }
        else { color = 'var(--success)'; label = '空缺'; }
        rh += '<div style="padding:10px 12px;border-radius:8px;background:var(--bg-card-2);display:flex;align-items:center;justify-content:space-between;">' +
          '<span style="font-size:12.5px;font-weight:600;color:var(--text-1);">' + rg.city + '</span>' +
          '<span style="font-size:11px;font-weight:600;color:' + color + ';">' + label + '</span></div>';
      });
      rh += '</div></div>';
      h += rh;
    }
    if (r.branches && r.branches.length) {
      h += sec('已有分公司案例',
        '<div style="display:flex;flex-direction:column;gap:6px;">' +
        r.branches.map(function (b) {
          return '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--bg-card);border:1px solid var(--line);">' +
            '<div style="width:34px;height:34px;border-radius:9px;background:linear-gradient(135deg,var(--primary),var(--primary-dim));display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;flex:none;box-shadow:0 2px 6px -1px var(--primary-dim);">' + b.area.charAt(0) + '</div>' +
            '<div style="flex:1;min-width:0;">' +
            '<div style="font-size:12.5px;font-weight:600;color:var(--text-1);">' + b.area + '</div>' +
            '<div style="font-size:10px;color:var(--text-3);margin-top:1px;">' + b.year + '年加盟 · 运营中</div>' +
            '</div>' +
            '<div style="text-align:right;flex:none;">' +
            '<div style="font-size:15px;font-weight:700;color:var(--primary-dim);font-family:var(--font-num);line-height:1.1;">' + b.projects + '</div>' +
            '<div style="font-size:9px;color:var(--text-3);margin-top:1px;">年中标/个</div>' +
            '</div></div>';
        }).join('') + '</div>');
    }
    /* 已有分公司案例（编辑器 kvlist 兼容：cases:[{k,v}]，如 成都·天府新区 → 20 个中标项目） */
    var caseList = (fc && fc.cases) || [];
    if (caseList.length) {
      h += sec('已有分公司案例',
        '<div style="display:flex;flex-direction:column;gap:6px;">' +
        caseList.map(function (c) {
          return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:var(--bg-card);border:1px solid var(--line);">' +
            '<div style="width:34px;height:34px;border-radius:9px;background:linear-gradient(135deg,var(--primary),var(--primary-dim));display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;flex:none;box-shadow:0 2px 6px -1px var(--primary-dim);">' + (cfgText(c.k).charAt(0) || '案') + '</div>' +
            '<span style="flex:1;font-size:12.5px;font-weight:600;color:var(--text-1);min-width:0;">' + cfgText(c.k) + '</span>' +
            '<span style="font-size:11px;color:var(--text-2);text-align:right;">' + cfgText(c.v) + '</span></div>';
        }).join('') + '</div>');
    }
    var _introTrade = r.descMd ? r.descMd : introText(r, 'tradeDetail');
    if (_introTrade) {
      var introHtml = r.descMd
        ? '<div class="md-content">' + renderMarkdown(sanitizeMdText(r.descMd, false, { selfName: selfNameOf(r, c) })) + '</div>'
        : '<div class="ds-text">' + sanitizeInline(_introTrade, false, { selfName: selfNameOf(r, c) }) + '</div>';
      h += sec('企业介绍', introHtml);
    }
    /* 可提供宣传资料：仅为“资料名称声明”（编辑器 taglist），不伪装成已上传 PDF */
    var declFiles = (r.pdfFiles || []).map(function (p) {
      return typeof p === 'string' ? p : (p && p.name) || '';
    }).filter(Boolean);
    if (declFiles.length) {
      h += sec('可提供宣传资料',
        '<div class="qual-chips">' + declFiles.map(function (n) {
          return '<span class="tag tag-primary">' + cfgText(n) + '</span>';
        }).join('') + '</div>' +
        '<div class="ds-text" style="margin-top:8px;color:var(--text-2);">发布方声明可提供以上资料，完整原件见下方附件或联系后索取。</div>');
    }
    /* 真实上传的原件：来源于发布时专业分页「附件资料」(r.files)；qualification 经营信息公开，去除磨砂锁层 */
    h += attachFilesSec(r, false);
    /* 招商联系方式（仅联系人姓名/电话保留解锁；微信/详细地址等其余信息公开）+ 加盟流程 */
    h += sec('招商联系方式', franchContact(r, c, locked, true));
    if (fc.flow && fc.flow.length) h += sec('加盟流程（' + fc.flow.length + ' 步）', stepTimeline(fc.flow));
    return h;
  }
  function franchiseLock(r, c) {
    /* 开放区域：多城市（regions[{city}]）优先，单城市回退 region/location */
    function openRegionsTxt() {
      if (r.regions && r.regions.length) return r.regions.map(function (x) { return x.city; }).join('、');
      return r.region || r.location || '';
    }
    if (r.type === 'qualification') {
      return [
        { k: '企业名称', v: r.name || c.name },
        { k: '招商负责人', v: c.contact.name + ' · ' + c.contact.title },
        { k: '联系电话', v: c.contact.phone },
        { k: '微信号', v: c.short + '· 加盟咨询' },
        { k: '开放区域', v: openRegionsTxt() },
        { k: '加盟模式', v: r.mode || '' }
      ];
    }
    return [
      { k: '品牌方', v: c.name },
      { k: '招商经理', v: c.contact.name + ' · ' + c.contact.title },
      { k: '联系电话', v: c.contact.phone },
      { k: '微信号', v: c.short + '· 加盟咨询' },
      { k: '开放区域', v: openRegionsTxt() },
      { k: '加盟政策', v: '品牌授权 + 区域保护' }
    ];
  }
  /* ================= 服务商（agency）：15 字段 + 4 组件 + 全免费咨询转化 ================= */
  /* ① 报价明细卡 */
  function agencyQuoteCard(q) {
    if (!q) return '';
    var items = (q.items || []).map(function (x) {
      return '<div class="aq-row"><div class="aq-k">' + cfgText(x.k) + (x.note ? '<span class="aq-note">' + cfgText(x.note) + '</span>' : '') + '</div>' +
        '<div class="aq-v">' + cfgText(x.v) + '</div></div>';
    }).join('');
    var stages = (q.payStages || []).map(function (x) {
      return '<div class="aq-stage"><span class="aq-stage-p">' + cfgText(x.pct) + '</span>' +
        '<div class="aq-stage-b"><b>' + cfgText(x.stage) + '</b><span>' + cfgText(x.when) + '</span></div></div>';
    }).join('');
    function col(title, arr, cls) {
      return '<div class="aq-col"><div class="aq-col-t ' + cls + '">' + title + '</div>' +
        (arr || []).map(function (x) { return '<div class="aq-col-i">' + (cls === 'is-in' ? icon('check') : icon('x')) + '<span>' + cfgText(x) + '</span></div>'; }).join('') + '</div>';
    }
    return '<div class="ag-quote">' +
      '<div class="aq-head"><div class="aq-total">' + cfgText(q.total) + '</div>' +
        '<div class="aq-range">' + cfgText(q.range) + '</div></div>' +
      (items ? '<div class="aq-items">' + items + '</div>' : '') +
      (q.govFee ? '<div class="aq-gov">' + icon('info') + '<span>' + cfgText(q.govFee) + '</span></div>' : '') +
      (stages ? '<div class="aq-stages-t">付款节点</div><div class="aq-stages">' + stages + '</div>' : '') +
      '<div class="aq-inc">' + col('费用包含', q.include, 'is-in') + col('费用不含', q.exclude, 'is-ex') + '</div>' +
    '</div>';
  }
  /* ② 成功案例卡 */
  function agencyCaseCard(cases, locked) {
    if (!cases || !cases.length) return '';
    return '<div class="ag-cases">' + cases.map(function (x) {
      /* [掩码优化 G6] 案例客户企业名未解锁就近打码兜底；解锁原地还原 */
      var caseCompany = x.caseCompanyMasked || x.caseCompany;
      return '<div class="ag-case">' +
        '<div class="ac-head"><span class="ac-company">' + icon('briefcase') + UI.pwpCompany(caseCompany, locked) + '</span>' +
          '<span class="ac-level">' + cfgText(x.caseLevel) + '</span></div>' +
        '<div class="ac-grid">' +
          '<div class="ac-gi"><span>资质事项</span><b>' + cfgText(x.caseQual) + '</b></div>' +
          '<div class="ac-gi"><span>办理周期</span><b>' + cfgText(x.caseCycle) + '</b></div>' +
          '<div class="ac-gi"><span>办结时间</span><b>' + cfgText(x.caseDate) + '</b></div>' +
        '</div>' +
        '<div class="ac-result">' + icon('check') + cfgText(x.caseResult) + '</div>' +
        (x.verifyUrl ? '<div class="ac-verify">' + icon('shield') + '可核验：' + cfgText(x.verifyUrl) + '</div>' : '') +
      '</div>';
    }).join('') + '</div>';
  }
  /* ③ 所需材料清单 */
  function agencyMaterials(mats) {
    if (!mats || !mats.length) return '';
    return '<div class="ag-materials">' + mats.map(function (x) {
      var must = cfgText(x.required) === '必须';
      return '<div class="amt-row">' +
        '<div class="amt-name">' + icon('doc') + '<span>' + cfgText(x.name) + '</span>' +
          '<span class="amt-req ' + (must ? 'is-must' : 'is-opt') + '">' + cfgText(x.required) + '</span></div>' +
        '<div class="amt-meta"><span class="amt-who">' + cfgText(x.who) + '</span>' +
          (x.note ? '<span class="amt-note">' + cfgText(x.note) + '</span>' : '') + '</div>' +
      '</div>';
    }).join('') + '</div>';
  }
  /* ④ 退款承诺徽章（成功率/评分/退款/超期） */
  function agencyRefundBadge(r, c) {
    var stats = '';
    /* 办理成功率依赖订单/履约闭环，本期无平台内来源，不展示静态成功率 */
    var agg = aggReviewOf(r, c);
    if (agg) stats += '<div class="arf-stat"><b>' + Number(agg.score).toFixed(1) + '</b><span>用户评分</span></div>';
    return '<div class="ag-refund">' +
      '<div class="arf-top">' + stats +
        '<div class="arf-badge">' + icon('shield') + '不过退款</div></div>' +
      (r.refundPolicy ? '<div class="arf-line"><span class="arf-k">退款政策</span><span class="arf-v">' + cfgText(r.refundPolicy) + '</span></div>' : '') +
      (r.overdueClause ? '<div class="arf-line"><span class="arf-k">超期条款</span><span class="arf-v">' + cfgText(r.overdueClause) + '</span></div>' : '') +
    '</div>';
  }
  /* 服务流程（含周期 + 客户配合动作） */
  function agencyProcess(steps) {
    if (!steps || !steps.length) return '';
    return '<div class="ag-process">' + steps.map(function (p, i) {
      var last = i === steps.length - 1;
      return '<div class="ap-item"><div class="ap-rail"><div class="ap-num">' + p.step + '</div>' + (last ? '' : '<div class="ap-line"></div>') + '</div>' +
        '<div class="ap-body"><div class="ap-head"><b>' + cfgText(p.title) + '</b>' + (p.duration ? '<span class="ap-dur">' + cfgText(p.duration) + '</span>' : '') + '</div>' +
          (p.desc ? '<div class="ap-desc">' + cfgText(p.desc) + '</div>' : '') +
          (p.customerAction ? '<div class="ap-action">' + icon('user') + '<span>您需配合：' + cfgText(p.customerAction) + '</span></div>' : '') +
        '</div></div>';
    }).join('') + '</div>';
  }
  /* 机构联系卡：比价信息免费，联系方式积分解锁后原地开放（[PHASE 0] 纯信息撮合） */
  function agencyContact(r, c, locked) {
    var ac = r.contact || {};
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('服务顾问', namePartial(ac.name || '专属顾问', locked), ccAction('contact', ac.name || '', locked)) +
        row('咨询电话', locked ? (Lock.partialPhone(ac.phone || '') + ' <span style="font-size:10px;color:var(--text-4)">解锁后可见完整号码</span>') : ac.phone, ccAction('phone', ac.phone || '', locked)) +
        row('微信号', locked ? '<span style="color:var(--text-3)">解锁后获取</span>' : ac.wechat, ccAction('copy', ac.wechat || '', locked)) +
        row('机构地址', locked ? (cfgText(r.location) + ' · <span style="font-size:10px;color:var(--text-4)">解锁后可见详细地址</span>') : (ac.addr || r.location), ccAction('nav', ac.addr || r.location || '', locked)) +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', '电话 · 微信 · 详细地址 · 一对一办理方案', unlockCreditText(r)) + /* [PHASE 0] 积分解锁联系方式（与主板块一致）；报价卡设计透明公开，声明不再含「报价单」 */
      '</div>';
  }
  function agencyBody(r, c) {
    var locked = !UnlockStore.isUnlocked(r);
    var h = '';
    var _introA = introText(r, 'agencyDetail');
    if (_introA) h += sec('服务介绍', '<div class="ds-text">' + sanitizeInline(_introA, locked, { selfName: selfNameOf(r, c) }) + '</div>' + agencyRefundBadge(r, c));
    /* [分片X P1-07] serviceCats 服务类目标签（兼容顶层与 agencyDetail 嵌套，空则整段不渲染） */
    var _svcCats = (r.serviceCats || (r.agencyDetail && r.agencyDetail.serviceCats) || r.cats || []).filter(function (x) { return x; });
    if (_svcCats.length) h += sec('服务类目', '<div class="qual-chips">' + _svcCats.map(function (q) { return '<span class="tag tag-primary">' + cfgText(q) + '</span>'; }).join('') + '</div>');
    /* C片：空键不渲染空表格，逐行过滤后无内容则整段隐藏（MOCK 富记录字段齐全不受影响） */
    var _agTypeRows = [
      { k: '服务类型', v: r.serveType },
      { k: '目标资质等级', v: r.targetQualLevel },
      { k: '目标资质专业', v: r.targetQualMajor }
    ].filter(function (x) { return x.v; });
    if (_agTypeRows.length) h += sec('服务类型与办理目标', dList(_agTypeRows));
    if (r.quote) h += sec('报价明细（透明公开）', agencyQuoteCard(r.quote) + dList([
      { k: '报价包含', v: r.priceInclude },
      { k: '官方费用说明', v: r.govFeeNote },
      { k: '发票类型', v: r.invoiceType },
      { k: '付款方式', v: r.paymentTerms }
    ]));
    if (r.serveProcess && r.serveProcess.length) h += sec('办理周期与流程（' + r.serveProcess.length + ' 步）',
      (r.handleCycle ? '<div class="ag-cycle">' + icon('clock') + '<span>预计办理周期：<b>' + cfgText(r.handleCycle) + '</b></span></div>' : '') +
      agencyProcess(r.serveProcess));
    if (r.requiredMaterials && r.requiredMaterials.length) h += sec('所需材料清单', agencyMaterials(r.requiredMaterials));
    var _agPolicyRows = [
      { k: '人员配置要求', v: r.personnelReq },
      { k: '政策依据', v: r.policyBasis }
    ].filter(function (x) { return x.v; });
    if (_agPolicyRows.length) h += sec('人员配置与政策依据', dList(_agPolicyRows));
    if (r.cases && r.cases.length) h += sec('真实成功案例（' + r.cases.length + '）', agencyCaseCard(r.cases, locked));
    /* 我方机构资质：专业页 orgQuals 标签（供应方自身经营资质）；兼容嵌套 agencyDetail 与历史 r.qual 文本 */
    var _oqs = (r.orgQuals || (r.agencyDetail && r.agencyDetail.orgQuals) || []).filter(function (x) { return x; });
    if (_oqs.length) h += sec('我方机构资质', '<div class="qual-chips">' + _oqs.map(function (q) { return '<span class="tag tag-primary">' + cfgText(q) + '</span>'; }).join('') + '</div>');
    else if (r.qual) h += sec('机构资质', '<div class="ds-text">' + r.qual + '</div>');
    if (r.refundPolicy) h += sec('退款保障', '<div class="ds-text">' + r.refundPolicy + '</div>');
    if (r.overdueClause) h += sec('超期赔付', '<div class="ds-text">' + r.overdueClause + '</div>');
    h += sec('机构联系方式', agencyContact(r, c, locked));
    h += attachFilesSec(r, locked);
    return h;
  }
  /* ---- 企业买卖·资产：平台综合评分卡（CompositeScore 引擎，无有效信号整卡不渲染） ---- */
  function scoreSignalLabel(s) {
    if (!s) return '平台评分';
    if (s.count != null && s.summary) return '平台口碑';
    if (s.standard != null) return '认证完备度';
    if (s.filled != null) return '简历完整度';
    if (s.count != null) return '信息完整度';
    return '平台评分';
  }
  function platformScoreCard(agg, locked) {
    var bars = (agg.signals || []).map(function (s) {
      return { k: scoreSignalLabel(s), v: Number(s.value).toFixed(0), w: Number(s.value), c: 'var(--accent)' };
    });
    /* [付费墙 H13] 未解锁整卡模糊（总分/等级/分项分值全隐藏），保留卡片结构；已解锁原样输出 */
    var inner = '<div style="margin-top:12px;padding:14px;border-radius:12px;background:var(--bg-elevated);box-shadow:0 0 0 0.5px rgba(22,22,22,0.035),0 1px 2px rgba(22,22,22,0.04),0 2px 8px rgba(22,22,22,0.04);">' +
      '<div style="display:flex;align-items:center;gap:16px;">' +
        '<div style="text-align:center;flex:none;">' +
          '<div style="display:inline-flex;align-items:baseline;gap:2px;"><span style="font-family:var(--font-num);font-size:32px;font-weight:700;color:var(--accent);line-height:1;">' + agg.score.toFixed(1) + '</span><span style="font-size:12px;color:var(--ink-tertiary);">/100</span></div>' +
          '<div style="font-size:10px;color:var(--ink-tertiary);margin-top:2px;">平台综合评分</div>' +
          '<div style="display:inline-flex;align-items:center;gap:3px;margin-top:6px;padding:2px 8px;border-radius:20px;background:linear-gradient(135deg,var(--accent),var(--accent-light));"><svg viewBox="0 0 24 24" fill="currentColor" style="width:8px;height:8px;color:var(--text-inv,#fff);"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg><span style="font-size:9px;font-weight:700;color:var(--text-inv,#fff);">' + agg.level + '</span></div>' +
        '</div>' +
        '<div style="flex:1;display:flex;flex-direction:column;gap:6px;">' + bars.map(function (b) {
          return '<div><div style="display:flex;justify-content:space-between;margin-bottom:2px;"><span style="font-size:9px;color:var(--ink-secondary);">' + b.k + '</span><span style="font-size:9px;font-weight:600;font-family:var(--font-num);">' + b.v + '</span></div><div style="height:3px;border-radius:2px;background:rgba(22,22,22,0.06);"><div style="height:3px;border-radius:2px;background:' + b.c + ';width:' + b.w + '%;"></div></div></div>';
        }).join('') + '</div>' +
      '</div></div>';
    return locked ? Lock.full(inner, true) : inner;
  }
  /* 近3年营收：平滑曲线图（SVG）—— 渐变面积 + 曲线 + 数据点 + 刻度网格，随主题变量自适应 */
  var revSeq = 0;
  function revenueSection(revenue, locked) {
    if (!revenue || !revenue.length) return sec('近3年营收', '<div class="ds-text">暂无营收数据。</div>');
    var values = revenue.map(function (x) { return x.v; });
    var rawMax = Math.max.apply(null, values) || 1;
    /* 取整齐的坐标上限（1/2/2.5/5/10 × 10ⁿ），让刻度值更干净 */
    var pow = Math.pow(10, Math.floor(Math.log(rawMax) / Math.LN10));
    var ratio = rawMax / pow;
    var axisMax = (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 2.5 ? 2.5 : ratio <= 5 ? 5 : 10) * pow;

    var W = 328, H = 130, L = 30, R = 18, T = 18, B = 106; /* 绘图区 [L, W-R] × [T, B] */
    var plotW = W - L - R;
    var n = revenue.length;
    var pts = revenue.map(function (d, i) {
      var x = L + plotW * (n === 1 ? 0.5 : i / (n - 1));
      var y = T + (axisMax - d.v) / axisMax * (B - T);
      return [x, y];
    });
    /* Catmull-Rom → 三次贝塞尔平滑曲线 */
    function smoothD(pts) {
      if (pts.length < 3) return 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
      var d = 'M' + pts[0][0] + ' ' + pts[0][1];
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
      }
      return d;
    }
    var lineD = smoothD(pts);
    var areaD = lineD + ' L' + pts[n - 1][0].toFixed(1) + ' ' + B + ' L' + pts[0][0].toFixed(1) + ' ' + B + ' Z';

    /* 水平网格：0 / ½max / max；[付费墙 H12] 未解锁隐藏刻度数值（保留网格线与曲线形状，不暴露营收量级） */
    var ticks = [0, axisMax / 2, axisMax];
    var grid = ticks.map(function (t, ti) {
      var y = T + (axisMax - t) / axisMax * (B - T);
      var tickLabel = locked ? '' : Math.round(t);
      return '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" style="stroke:var(--line);' + (ti === 0 ? 'stroke-opacity:.55;' : 'stroke-dasharray:2 3;') + '"/>' +
        '<text x="' + (L - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" style="font-family:var(--font-num);font-size:8.5px;fill:var(--ink-tertiary);">' + tickLabel + '</text>';
    }).join('');

    /* 数据点：末点高亮（成功绿 + 光晕），其余品牌金；数值在上、年份在下 */
    var marks = pts.map(function (p, i) {
      var last = i === n - 1;
      var stroke = last ? 'var(--success)' : 'var(--accent)';
      return (last ? '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="7" style="fill:var(--success);fill-opacity:.12;"/>' : '') +
        '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (last ? 4 : 3.2) + '" style="fill:var(--bg);stroke:' + stroke + ';stroke-width:' + (last ? 2 : 1.6) + ';"/>' +
        '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] - 11).toFixed(1) + '" text-anchor="middle" style="font-family:var(--font-num);font-size:9.5px;font-weight:' + (last ? 700 : 600) + ';fill:' + (last ? 'var(--success)' : 'var(--ink-secondary)') + ';">' + (locked ? '待解锁' : revenue[i].v.toLocaleString()) + '</text>' +
        '<text x="' + p[0].toFixed(1) + '" y="' + (B + 15) + '" text-anchor="middle" style="font-size:9px;fill:var(--ink-tertiary);">' + revenue[i].year + '</text>';
    }).join('');

    var gid = 'rev-area-' + (++revSeq);
    return sec('近3年营收（万元）',
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="display:block;width:100%;height:auto;margin-top:6px;" role="img" aria-label="近3年营收曲线图">' +
        '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" style="stop-color:var(--accent);stop-opacity:.22;"/>' +
          '<stop offset="1" style="stop-color:var(--accent);stop-opacity:0;"/>' +
        '</linearGradient></defs>' +
        grid +
        '<path d="' + areaD + '" fill="url(#' + gid + ')"/>' +
        '<path d="' + lineD + '" fill="none" style="stroke:var(--accent);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;"/>' +
        marks +
      '</svg>');
  }
  /* ---- 转让流程模块（线上4步） ---- */
  function transferProcessSection(process) {
    var html = '<div class="tp-section">';
    process.forEach(function (p, i) {
      var isLast = i === process.length - 1;
      html += '<div class="tp-step">' +
        '<div class="tp-step-left">' +
        '<div class="tp-num">' + p.step + '</div>' +
        (!isLast ? '<div class="tp-line"></div>' : '') +
        '</div>' +
        '<div class="tp-step-body">' +
        '<div class="tp-title">' + p.title + '</div>' +
        '<div class="tp-desc">' + p.desc + '</div>' +
        '</div>' +
        '</div>';
    });
    html += '<div class="tp-notice">线上流程结束后，后续签约、工商变更、资质变更、交接等由买卖双方自行协商，平台接收双方反馈并协助调解。</div>';
    html += '</div>';
    return sec('转让流程（线上）', html);
  }

  /* ================= 第5类 建企买卖：风险雷达 / 尽调摘要卡 / 涉诉时间线 / 资质包 / 付款条款 ================= */
  /* 六维风险雷达（SVG，0-100 分，分数越低风险越小；叠加行业安全基线虚线）；[付费墙 H14] 未解锁整卡模糊，保留雷达卡结构 */
  function riskRadarChart(radar, locked) {
    if (!radar || !radar.scores) return '';
    var dims = [
      { k: '司法涉诉', key: 'litigation' },
      { k: '对外担保', key: 'guarantee' },
      { k: '股权质押', key: 'pledge' },
      { k: '税务欠缴', key: 'tax' },
      { k: '社保欠缴', key: 'socialSecurity' },
      { k: '在建工程', key: 'project' }
    ];
    var N = dims.length, W = 300, H = 250, cx = W / 2, cy = H / 2 - 5, R = 88;
    var scores = radar.scores || {};
    var lv = radar.level || '低';
    var lvColor = lv === '高' ? '#B3261E' : (lv === '中' ? '#D97706' : 'var(--success)');
    function pt(i, frac) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / N;
      return [cx + R * frac * Math.cos(a), cy + R * frac * Math.sin(a)];
    }
    function poly(p, style) {
      return '<polygon points="' + p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '" style="' + style + '"/>';
    }
    var h = '<div class="risk-radar">';
    /* 综合评级条（上移，避免与雷达网格重叠） */
    var avgScore = 0;
    dims.forEach(function (d) { avgScore += Number(scores[d.key]) || 0; });
    avgScore = Math.round(avgScore / N);
    h += '<div class="rr-summary">' +
      '<div class="rrs-col"><span class="rrs-label">综合风险等级</span><span class="rrs-level" style="color:' + lvColor + '">' + lv + '风险</span></div>' +
      '<div class="rrs-col rrs-right"><span class="rrs-label">六维均分</span><span class="rrs-score">' + avgScore + '<span>/100</span></span></div>' +
      '</div>';
    h += '<svg viewBox="0 0 ' + W + ' ' + H + '" class="rr-svg">';
    /* 网格环 25/50/75/100 */
    [100, 75, 50, 25].forEach(function (pct) {
      var pts = [];
      for (var i = 0; i < N; i++) pts.push(pt(i, pct / 100));
      h += poly(pts, 'fill:none;stroke:var(--line-strong);stroke-width:1');
    });
    /* 轴辐线 */
    for (var i = 0; i < N; i++) {
      var p = pt(i, 1);
      h += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" style="stroke:var(--line);stroke-width:1"/>';
    }
    /* 行业安全基线（30 分虚线） */
    var base = [];
    for (var i = 0; i < N; i++) base.push(pt(i, 0.30));
    h += poly(base, 'fill:rgba(217,119,6,.05);stroke:var(--warning);stroke-width:1.2;stroke-dasharray:4 3');
    /* 公司得分多边形（v1.1-M2-⑭ 描线入场：rr-plot） */
    var cp = [];
    for (var i = 0; i < N; i++) {
      var sc = Math.max(0, Math.min(100, Number(scores[dims[i].key]) || 0));
      cp.push([pt(i, sc / 100), sc]);
    }
    h += '<polygon class="rr-plot" points="' + cp.map(function (x) { return x[0][0].toFixed(1) + ',' + x[0][1].toFixed(1); }).join(' ') + '" style="fill:var(--success-soft);stroke:var(--success);stroke-width:2;stroke-linejoin:round"/>';
    /* 顶点：高风险(>70) 橙色描点 + 分值（rr-vert 逐点 stagger 入场） */
    cp.forEach(function (q, vi) {
      var hi = q[1] > 70;
      h += '<circle class="rr-vert" cx="' + q[0][0].toFixed(1) + '" cy="' + q[0][1].toFixed(1) + '" r="' + (hi ? 4 : 3) + '" style="fill:' + (hi ? 'var(--warning)' : 'var(--success)') + ';stroke:#fff;stroke-width:1;animation-delay:' + (0.18 + vi * 0.09).toFixed(2) + 's"/>';
      if (hi) h += '<text class="rr-vert" x="' + q[0][0].toFixed(1) + '" y="' + (q[0][1].toFixed(1) - 7) + '" text-anchor="middle" style="font-size:9px;font-weight:700;fill:var(--warning);animation-delay:' + (0.22 + vi * 0.09).toFixed(2) + 's">' + q[1] + '</text>';
    });
    /* 轴标签 */
    for (var i = 0; i < N; i++) {
      var lp = pt(i, 1.22);
      var ang = -Math.PI / 2 + i * 2 * Math.PI / N;
      var anchor = Math.abs(Math.cos(ang)) < 0.3 ? 'middle' : (Math.cos(ang) > 0 ? 'start' : 'end');
      h += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1].toFixed(1) + 3) + '" text-anchor="' + anchor + '" style="font-size:10px;fill:var(--ink-secondary)">' + dims[i].k + '</text>';
    }
    /* 圆心留空：综合评级已上移至顶部评级条，避免与网格/多边形重叠 */
    h += '</svg>';
    /* 六维计数（免费可见） */
    var counts = radar.counts || {};
    h += '<div class="rr-dims">' + dims.map(function (d) {
      return '<div class="rrd-item"><div class="rrd-k">' + d.k + '</div><div class="rrd-v">' + (counts[d.key] || '—') + '</div></div>';
    }).join('') + '</div>';
    h += '<div class="rr-note">评分 0-100，分数越低风险越小；虚线为行业安全基线（30 分）。解锁后可查看完整风险明细。</div>';
    h += '</div>';
    return locked ? Lock.full(h, true) : h;
  }
  /* 涉诉时间线：倒序案件列表，被告/被执行橙点、原告/胜诉绿点；判决结果付费锁定 */
  function litigationTimeline(lit, locked) {
    if (!lit) return '';
    var list = (lit.list || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    if (!list.length) {
      return '<div class="litigation-timeline"><div class="lt-empty">' + icon('shield') + '<span>近三年无司法涉诉记录，风险状态良好</span></div></div>';
    }
    var h = '<div class="litigation-timeline">';
    h += '<div class="lt-summary">累计 <b>' + (lit.count || list.length) + '</b> 件 · 被告/被执行 <b>' + (lit.asDefendant || 0) + '</b> 件 · 原告/胜诉 <b>' + (lit.asPlaintiff || 0) + '</b> 件</div>';
    list.forEach(function (x, i) {
      var last = i === list.length - 1;
      var isD = /被告|被执行/.test(x.type || '');
      var dotColor = isD ? 'var(--warning)' : 'var(--success)';
      var stCls = x.status === '已结案' ? 'ok' : (x.status === '执行中' ? 'warn' : 'risk');
      h += '<div class="lt-item">' +
        '<div class="lt-rail"><span class="lt-dot" style="background:' + dotColor + ';"></span>' + (last ? '' : '<span class="lt-line"></span>') + '</div>' +
        '<div class="lt-body">' +
          '<div class="lt-head"><span class="lt-date">' + x.date + '</span><span class="lt-type" style="color:' + dotColor + ';">' + x.type + '</span><span class="lt-status lt-status-' + stCls + '">' + x.status + '</span></div>' +
          '<div class="lt-cause">' + Lock.full(x.cause, locked) + '</div>' +
          '<div class="lt-amount">标的额：<b>' + Lock.full(x.amount, locked) + '</b></div>' +
          (x.result ? '<div class="lt-result">' + Lock.full(x.result, locked) + '</div>' : '') +
        '</div></div>';
    });
    h += '<div class="lt-note">以下为平台内登记的涉诉信息摘要；解锁后可查看完整说明。</div>';
    h += '</div>';
    return h;
  }
  /* 资质包（结构化：名称 / 等级 / 有效期 / 证书编号，进度条复用 qpc 样式） */
  function tradeQualPack(qp, locked) {
    if (!qp || !qp.length) return '';
    return '<div class="qual-pack-card">' + qp.map(function (q) {
      var name = (typeof q === 'string') ? q : (q.name || q.k);
      var lv = (typeof q === 'string') ? franchParseLv(q) : (q.level || q.v);
      var expiry = (typeof q === 'string') ? '' : q.expiry;
      var certNo = (typeof q === 'string') ? '' : q.certNo;
      var m = franchMonthsLeft(expiry);
      var pct = 100, remain = '长期有效', flag = '', fillCls = 'bar-ok';
      if (m !== null) {
        if (m < 0) { pct = 6; remain = '已到期，需延续'; flag = '<span class="qpc-flag is-exp">已到期</span>'; fillCls = 'bar-exp'; }
        else {
          pct = Math.max(8, Math.min(100, Math.round(m / 60 * 100)));
          remain = '剩余约 ' + (m >= 12 ? (Math.floor(m / 12) + ' 年' + (m % 12 ? (m % 12) + ' 个月' : '')) : m + ' 个月');
          if (m <= 6) { flag = '<span class="qpc-flag is-warn">即将到期</span>'; fillCls = 'bar-warn'; }
        }
      }
      var metaHtml = '<div class="qpc-meta">';
      if (certNo) metaHtml += '<span class="qpc-meta-item">证书编号 <b>' + Lock.full(certNo, locked) + '</b></span><span class="qpc-sep">·</span>';
      if (expiry) metaHtml += '<span class="qpc-meta-item">有效期至 ' + expiry + '</span><span class="qpc-sep">·</span>';
      else metaHtml += '<span class="qpc-meta-item">长期有效</span><span class="qpc-sep">·</span>';
      metaHtml += '<span class="qpc-meta-item qpc-remain">' + remain + '</span>';
      if (flag) metaHtml += flag;
      metaHtml += '</div>';
      return '<div class="qpc-item">' +
        '<div class="qpc-top"><span class="qpc-name">' + cfgText(name) + '</span>' + (lv ? '<span class="qpc-lv ' + franchLevelCls(lv) + '">' + lv + '</span>' : '') + '</div>' +
        metaHtml +
        '<div class="qpc-track"><div class="qpc-fill ' + fillCls + '" style="width:' + pct + '%;"></div></div>' +
      '</div>';
    }).join('') + '</div>';
  }
  /* 付款方式分期（分期比例免费可见，精确金额付费锁定） */
  function tradePayment(pt, locked) {
    if (!pt || !pt.length) return '';
    var h = '<div class="pay-terms">';
    h += '<div class="pt-bar">' + pt.map(function (x) {
      return '<div class="ptb-seg" style="flex:' + (parseInt(x.ratio) || 1) + ';"><span>' + x.ratio + '</span></div>';
    }).join('') + '</div>';
    h += '<div class="pt-rows">' + pt.map(function (x) {
      var amt = x.amount ? Lock.price(x.amount, locked, '精确金额待解锁') : '';
      return '<div class="pt-row"><div class="pt-stage"><span class="pts-n">' + x.stage + '</span><span class="pts-ratio">' + x.ratio + '</span></div>' +
        '<div class="pt-amt">' + amt + (x.note ? '<span class="pt-note">' + x.note + '</span>' : '') + '</div></div>';
    }).join('') + '</div>';
    h += '<div class="pt-free">分期比例免费可见，精确金额解锁后可见</div>';
    h += '</div>';
    return h;
  }
  /* 注册人员配置 */
  function tradeStaff(st) {
    if (!st || !st.list || !st.list.length) return '';
    return '<div class="franch-staff">' + st.list.map(function (x) {
      return '<div class="fs-cell"><div class="fs-n">' + x.v + '</div><div class="fs-k">' + x.k + '</div></div>';
    }).join('') + (st.note ? '<div class="fs-note">' + st.note + '</div>' : '') + '</div>';
  }
  /* 尽调报告 PDF 文件列表（含类型标签；未解锁整卡磨砂锁定） */
  function ddPdfList(files, locked) {
    if (!files || !files.length) return '';
    var h = '<div class="dd-pdf-list">';
    files.forEach(function (p) {
      var pname = String(p.name).replace(/'/g, "\\'");
      var tail = p.real
        ? '<div class="dpf-dl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></div>'
        : '<span class="dpf-type" style="background:transparent;color:var(--text-3);border:1px dashed var(--line);">可提供</span>';
      var body = '<div class="dpf-item"' + (p.real ? ' onclick="DETAIL.viewPdf(\'' + pname + '\')"' : ' style="cursor:default;"') + '>' +
        '<div class="dpf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>' +
        '<div class="dpf-body"><div class="dpf-name">' + p.name + '</div>' +
        '<div class="dpf-meta"><span class="dpf-type">' + (p.type || '资料') + '</span>' + (p.size ? '<span>' + p.size + '</span>' : '') + (p.pages ? '<span>' + p.pages + '页</span>' : '') + (p.uploadTime ? '<span>' + p.uploadTime + '</span>' : '') + '</div></div>' +
        tail + '</div>';
      h += (p.real || !locked) ? body : Lock.file(body, true, '解锁查看完整尽调资料');
    });
    h += '</div>';
    return h;
  }
  /* 隐性债务承诺卡 */
  function commitmentCard(txt, locked) {
    return '<div class="commit-card">' + icon('shield') +
      '<div class="cm-tx"><div class="cm-title">隐性债务承诺</div>' +
      '<div class="cm-desc">' + (locked ? Lock.full(txt, true) : txt) + '</div></div>' +
      '<div class="cm-tag">原股东连带责任</div></div>';
  }
  function tradeBody(r, c) {
    var locked = !UnlockStore.isUnlocked(r);
    /* 收购要求（demand）：付款交割 / 风险容忍 / 尽调资料 / 尽调要求 / 经营底线 */
    var _pay = r.buyPayment || {}, _risk = r.buyRisk || {}, _biz = r.buyBiz || {};
    var _buyRows = [];
    if (_pay.payWay) _buyRows.push({ k: '可接受付款方式', v: _pay.payWay });
    if (_pay.custodyReq) _buyRows.push({ k: '资金共管要求', v: _pay.custodyReq });
    if (_pay.cycleReq) _buyRows.push({ k: '期望交割周期', v: _pay.cycleReq });
    if (_risk.maxRisk) _buyRows.push({ k: '可接受最高风险等级', v: _risk.maxRisk });
    if (_risk.litigationAccept) _buyRows.push({ k: '涉诉接受度', v: _risk.litigationAccept });
    if (_risk.dishonestForbid) _buyRows.push({ k: '失信/限高要求', v: _risk.dishonestForbid });
    if (_risk.debtTolerance) _buyRows.push({ k: '隐性债务容忍度', v: _risk.debtTolerance });
    if (_biz.minRevenue) _buyRows.push({ k: '最低年营收', v: _biz.minRevenue });
    if (_biz.profitReq) _buyRows.push({ k: '盈利要求', v: _biz.profitReq });
    if (_biz.taxCreditReq) _buyRows.push({ k: '纳税信用要求', v: _biz.taxCreditReq });
    if (r.siteVisitReq) _buyRows.push({ k: '现场尽调要求', v: r.siteVisitReq });
    var _buyInner = _buyRows.length ? dList(_buyRows, locked) : '';
    if (r.buyDocs && r.buyDocs.length) _buyInner += '<div class="qual-chips">' + r.buyDocs.map(function (x) { return '<span class="tag tag-primary">' + cfgText(x) + '</span>'; }).join('') + '</div>';
    /* C片：平台综合分取自 CompositeScore；无有效信号整卡不渲染，不出默认分 */
    var agg = (window.CompositeScore && c) ? CompositeScore.ofCompany(c) : null;
    var radar = r.riskRadar || {};
    var h = agg ? platformScoreCard(agg, locked) : '';
    if (_buyInner && (r.dir || r.role) === 'demand') h += sec('收购要求', _buyInner);
    /* 风险等级速览（联动雷达） */
    if (radar.level) {
      var lvCls = radar.level === '高' ? 'high' : (radar.level === '中' ? 'mid' : 'low');
      var dimsQuick = [
        { k: '司法涉诉', key: 'litigation' }, { k: '对外担保', key: 'guarantee' }, { k: '股权质押', key: 'pledge' },
        { k: '税务', key: 'tax' }, { k: '社保', key: 'socialSecurity' }, { k: '在建', key: 'project' }
      ];
      h += '<div class="trade-risk-sum">' +
        '<div class="trs-lv"><span class="risk-level risk-level-' + lvCls + '">' + radar.level + '风险</span><span class="trs-lv-label">综合风险等级</span></div>' +
        '<div class="trs-dims">' + dimsQuick.map(function (d) {
          return '<span class="trs-chip"><b>' + d.k + '</b>' + ((radar.counts || {})[d.key] || '—') + '</span>';
        }).join('') + '</div></div>';
    }
    if (h) h = sec('交易概况', h);
    /* 风险等级速览保留在「交易概况」；六维自评雷达整块已移除（等级与六维明细不在正文重复渲染） */
    /* 企业概况：注册资本/成立日期为工商公开信息明文；股权结构/股权质押/info[]（含法定代表人等股东身份）未解锁 Lock.full（H7 虚假锁修正） */
    var baseRows = [];
    if (r.registeredCapital) baseRows.push({ k: '注册资本', v: r.registeredCapital });
    if (r.establishmentDate) baseRows.push({ k: '成立日期', v: r.establishmentDate });
    if (r.equityStructure) baseRows.push({ k: '股权结构', v: r.equityStructure, lock: true });
    if (r.equityPledge) baseRows.push({ k: '股权质押 / 冻结', v: r.equityPledge, lock: true });
    if (r.info && r.info.length) baseRows = baseRows.concat(r.info.map(function (x) { return { k: x.k, v: x.v, lock: true }; }));
    /* C片：baseRows 全空时不渲染空「企业概况」表格 */
    if (baseRows.length) h += sec('企业概况', dList(baseRows, locked));
    if (r.staffConfig && r.staffConfig.list) h += sec('注册人员配置', tradeStaff(r.staffConfig));
    /* 资质与证照 */
    if (r.qualPack && r.qualPack.length) {
      var qualRows = [];
      if (r.safetyLicense) qualRows.push({ k: '安全生产许可证', v: r.safetyLicense.no, lock: true, suffix: ' · 有效期至 ' + cfgText(r.safetyLicense.expiry) });
      if (r.qualExpiry) qualRows.push({ k: '主资质有效期', v: r.qualExpiry });
      if (r.businessAbnormal) qualRows.push({ k: '经营合规', v: r.businessAbnormal });
      h += sec('资质与证照', tradeQualPack(r.qualPack, locked) + (qualRows.length ? '<div class="qual-extra-table">' + dList(qualRows, locked) + '</div>' : ''));
    } else if (r.spec) {
      /* 未完善资质证照包时，回退展示发布页轻字段「核心资质（标的）」 */
      h += sec('资质与证照', dList([{ k: '核心资质（标的）', v: r.spec }]));
    }
    /* 交易 · 结算 · 交付：转让方式/变更周期/转让原因公开；降价幅度/原价属价格敏感，Lock.price（H9） */
    var dealRows = [];
    if (r.transferMethod) dealRows.push({ k: '转让方式', v: r.transferMethod });
    else if (r.qty) dealRows.push({ k: '转让标的 / 股权比例', v: r.qty });
    if (r.changeCycle) dealRows.push({ k: '变更周期', v: r.changeCycle });
    else if (r.delivery) dealRows.push({ k: '变更周期与交接', v: r.delivery });
    if (r.urgentReason) dealRows.push({ k: '转让原因', v: r.urgentReason });
    if (r.priceDrop) dealRows.push({ k: '降价幅度', v: r.priceDrop, lock: 'price', placeholder: '降价幅度待解锁' });
    if (r.fundCustody) dealRows.push({ k: '资金监管安排', v: r.fundCustody, lock: true });
    if (r.originalPrice) dealRows.push({ k: '挂牌原价', v: r.originalPrice, lock: 'price', placeholder: '原价待解锁' });
    if (dealRows.length) h += sec('交易 · 结算 · 交付', dList(dealRows, locked) + tradePayment(r.paymentTerms, locked));
    /* 股权 · 税务 · 社保 · 账户：税务/社保清缴状态公开；银行账户（开户行）/对外担保（金额）/在建工程（名称·金额·进度）未解锁 Lock.full（H8 虚假锁修正） */
    var finRows = [];
    if (r.taxStatus) finRows.push({ k: '税务清缴', v: r.taxStatus });
    if (r.socialSecurity) finRows.push({ k: '社保缴纳', v: r.socialSecurity });
    if (r.bankAccount) {
      var ba = r.bankAccount;
      finRows.push({ k: '银行账户', v: (typeof ba === 'object') ? ((ba.status ? ba.status + ' · ' : '') + (ba.detail || '')) : ba, lock: true });
    }
    if (r.externalGuarantee) {
      var eg = r.externalGuarantee;
      finRows.push({ k: '对外担保', v: (typeof eg === 'object') ? (eg.detail + '（' + eg.amount + '）') : eg, lock: true });
    }
    if (r.ongoingProjects && r.ongoingProjects.length) {
      finRows.push({ k: '在建工程', v: r.ongoingProjects.map(function (p) { return p.name + '（' + p.amount + ' · ' + p.progress + ' · ' + p.payment + '）'; }).join('；'), lock: true });
    }
    if (r.ongoingHandover) finRows.push({ k: '在建工程处置安排', v: r.ongoingHandover, lock: true });
    if (finRows.length) h += sec('股权 · 税务 · 社保 · 账户', dList(finRows, locked));
    /* 司法涉诉 */
    if (r.litigation) h += sec('司法涉诉', litigationTimeline(r.litigation, locked));
    /* 尽调档案：声明项（可提供哪些尽调/审计/评估资料，pdfFiles）；真实上传原件 r.files 统一进「相关附件」区块 */
    var ddDecl = (r.pdfFiles || []).map(function (p) { return { name: p.name, type: p.type || '资料', real: false }; });
    var ddInner = ddPdfList(ddDecl, locked);
    if (r.siteVisit) ddInner += dList([{ k: '现场尽调安排', v: r.siteVisit, lock: true }], locked);
    if (ddDecl.length || r.siteVisit) h += sec('尽调档案', ddInner);
    h += attachFilesSec(r, locked);
    /* 风险与承诺 */
    if (r.hiddenDebtCommitment) h += sec('风险与承诺', commitmentCard(r.hiddenDebtCommitment, locked));
    /* 近3年营收 */
    if (r.revenue && r.revenue.length) h += revenueSection(r.revenue, locked);
    /* 转让流程 */
    if (r.transferProcess && r.transferProcess.length) h += transferProcessSection(r.transferProcess);
    /* 转让方联系方式：就近打码，解锁后原地明文（与其他业务线联系方式卡同构，不含重复认证信息） */
    h += sec('转让方联系方式', tradeContact(r, c, locked));
    h += Lock.inline(locked, '解锁查看完整信息', '完整尽调 · 风险明细 · 转让方联系方式', unlockCreditText(r));
    return h;
  }
  /* 转让方联系卡：建企买卖缺联系方式模块（此前 inlineLock 且正文无联系卡），补齐并与 6 类联系卡同构；
     删除头像/公司名/认证标签（与认证卡重复），仅保留联系方式明细 + 就近打码 */
  function tradeContact(r, c, locked) {
    var tc = c.contact || {};
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    var phoneFull = tc.phone || r.phone || '';
    var wechatFull = tc.wechat || r.wechat || '';
    var addrFull = tc.addr || r.fullAddress || r.address || r.location || '';
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('联系人', namePartial(tc.name || contactName(r) || '转让方', locked), ccAction('contact', tc.name || contactName(r) || '', locked)) +
        row('联系电话', Lock.partial(phoneFull, locked), ccAction('phone', phoneFull, locked)) +
        (wechatFull ? row('微信号', Lock.full(wechatFull, locked), ccAction('copy', wechatFull, locked)) : '') +
        row('详细地址', Lock.partial(addrFull, locked, cfgText(r.location || '') + ' · 详细地址解锁后可见'), ccAction('nav', addrFull, locked)) +
      '</div>' +
    '</div>';
  }
  function tradeLock(r, c) {
    return [
      { k: '完整公司名称', v: c.name },
      { k: '统一社会信用代码', v: r.creditCode || '—' },
      { k: '详细注册地址', v: r.fullAddress || '—' },
      { k: '法定代表人', v: r.legalRep || '—' },
      { k: '股东身份信息', v: r.shareholders || '—' },
      { k: '银行账户（开户行/账号）', v: (r.bankAccount && typeof r.bankAccount === 'object' && r.bankAccount.detail) ? r.bankAccount.detail : (r.bankAccount || '—') },
      { k: '精确可谈底价', v: (r.price || '—') + '（议价空间待解锁）' },
      { k: '风险案件明细', v: '诉讼 / 担保 / 在建工程完整清单' },
      { k: '注册人员名册', v: '全部注册人员名单及社保状态' },
      { k: '尽调报告 PDF', v: '尽调报告 · 审计报告 · 评估报告' },
      { k: '隐性债务承诺条款', v: '完整条款与担保函' },
      { k: '转让方联系人', v: (c.contact ? (c.contact.name || '—') + ' · ' + (c.contact.phone || '—') : '—') }
    ];
  }
  var byType = {};
  Object.keys(MATCH).forEach(function (k) {
    var cfg = MATCH[k];
    byType[k] = {
      label: cfg.label, cta: '立即咨询', verified: '已认证',
      hero: function (r, c) { var d = dirTag(r.dir); return dHero({ tag: d.txt + ' · ' + r.sub, verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: !UnlockStore.isUnlocked(r), meta: matchMeta(r) }); },
      sections: function (r, c) { return matchBody(r, cfg); },
      lockRows: function (r, c) { return matchLock(r, c, cfg); }
    };
  });
  /* 材料类：单独覆盖为「真实市场信息结构 + 就近打码」，不再使用底部集中锁定区 */
  byType.material = {
    label: '材料采购', verified: '已认证', inlineLock: true,
    ctaText: function (r) { return matIsDemand(r) ? '联系采购方' : '联系供应商'; },
    hero: function (r, c) {
      var d = dirTag(r.type || r.dir);
      var base = dHero({ tag: d.txt + ' · ' + r.sub, verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: !UnlockStore.isUnlocked(r), meta: matchMeta(r) });
      var g = r.mat && r.mat.grade;
      var quick = g ? '<div class="hero-grade"><span class="hg-label">' + cfgText(g.label) + '</span><div class="hg-list">' +
        g.chips.map(function (x) { return '<span class="tag tag-gold">' + cfgText(x) + '</span>'; }).join('') + '</div></div>' : '';
      return base + quick;
    },
    sections: function (r, c) { return materialBody(r, c); },
    lockRows: function () { return []; },
    unlockItems: function () { return ['完整联系电话', '微信号', '精确成交价 / 计价依据', '详细结算账期', '精确门牌地址', '资质与检测文件']; }
  };
  /* 设备类：单独覆盖为「真实市场信息结构 + 3 新组件 + 就近打码」，不再使用底部集中锁定区 */
  byType.equipment = {
    label: '设备租赁', verified: '已认证', inlineLock: true,
    ctaText: function (r) { return equipIsDemand(r) ? '联系承租方' : '联系出租方'; },
    hero: function (r, c) { return equipHero(r, c); },
    sections: function (r, c) { return equipmentBody(r, c); },
    lockRows: function () { return []; },
    unlockItems: function () { return ['完整联系电话', '微信号', '精确租金 / 台班与费用明细', '进出场 / 安拆 / 检测费', '押金与闲置计费规则', '设备资质与检测文件', '精确停放场地']; }
  };
  /* 劳务类：单独覆盖为「真实市场信息结构 + 4 新组件 + 就近打码」，不再使用底部集中锁定区 */
  byType.labor = {
    label: '劳务用工', verified: '已认证', inlineLock: true,
    ctaText: function (r) { return laborIsDemand(r) ? '联系用工方' : '联系班组长'; },
    hero: function (r, c) { return laborHero(r, c); },
    sections: function (r, c) { return laborBody(r, c); },
    lockRows: function () { return []; },
    unlockItems: function () { return ['班组长完整姓名与带班履历', '精确计件 / 日工 / 月工资', '详细结算与节点条款', '生活费预支与工资专户信息', '完整联系电话 / 微信', '资质证书与项目业绩全文', '班组精确驻地']; }
  };
  /* 运输类（transport）：运力速览 + 车辆配置 + 计价 + 保障 + 就近打码 */
  function transportIsDemand(r) { return (r.type || r.dir) === 'demand'; }
  function transportContact(r, c, locked) {
    var demand = transportIsDemand(r);
    var tc = (r.transport && r.transport.contact) || {};
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    var phoneFull = tc.phone || r.phone || '';
    var wechatFull = tc.wechat || r.wechat || '';
    var addrFull = tc.addr || r.address || r.location || '';
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('对接人', namePartial(tc.name || contactName(r), locked), ccAction('contact', tc.name || contactName(r), locked)) +
        row('联系电话', Lock.partial(phoneFull, locked), ccAction('phone', phoneFull, locked)) +
        row('微信号', Lock.full(wechatFull, locked), ccAction('copy', wechatFull, locked)) +
        row(demand ? '卸货/项目地址' : '车场/调度地址', Lock.partial(addrFull, locked, cfgText(r.location) + ' · 精确门牌付费可见'), ccAction('nav', addrFull, locked)) +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', '电话 · 微信 · 精确计价 · 运力证明', unlockCreditText(r)) +
      '</div>';
  }
  function transportBody(r, c) {
    var tp = r.transport || {};
    var locked = !UnlockStore.isUnlocked(r);
    var h = '';
    var _introT = introText(r);
    if (_introT) h += sec(transportIsDemand(r) ? '用车说明' : '服务说明', '<div class="ds-text">' + sanitizeInline(_introT, locked, { selfName: selfNameOf(r, c) }) + '</div>');
    h += paramsSec(r, 'transport');
    /* 运力速览：仅保留车队规模 / 运力说明；车型明细归「车辆运力」，线路/调度/车次等已在结构化块呈现，避免四处重复 */
    var _tpOv = tp.overview || {};
    var _tpOvRows = [];
    if (_tpOv.fleet) _tpOvRows.push({ k: '车队规模', v: _tpOv.fleet });
    if (_tpOv.capacity) _tpOvRows.push({ k: '运力说明', v: _tpOv.capacity });
    if (_tpOvRows.length) h += sec('运力速览', dList(_tpOvRows, locked));
    /* [付费墙 M3] fields 中计价/费率/单价/结算/账期/运距类行未解锁 Lock.full：优先数据 lock 标记，代码侧关键词启发式兜底；
       同时剔除已被结构化「车辆运力 / 运力速览」覆盖的车辆、线路、调度类行，避免重复 */
    var _FIELD_DUP = /运力配置|车辆|车型|台数|车队|服务线路|线路|调度能力|运力说明|车次/;
    if (r.fields && r.fields.length) {
      var _tf = r.fields.map(function (f) {
        var _fk = String(f.k || '');
        var _fLock = !!f.lock || /计价|费率|单价|结算|账期|运距|运价|月租|包干/.test(_fk);
        return { k: f.k, v: f.v, lock: _fLock };
      }).filter(function (f) { return !_FIELD_DUP.test(f.k); });
      if (_tf.length) h += sec('运输信息', dList(_tf, locked));
    }
    if (tp.vehicles && tp.vehicles.length) {
      /* [V-P2-04] 空车辆项不输出、空部件不拼空分隔符；空 note 不产生悬空「；」 */
      var _vc = tp.vehicles.map(function (v) {
        /* [V2-01] 记录车辆项实际存 k(车型)/v(完整文案)/count；旧 type/spec 作兜底；count 仅作数字兜底，不再只输出裸计数 */
        var label = cfgText(v.k) || cfgText(v.type) || '';
        var full = cfgText(v.v) || '';
        var num = cfgText(v.count) ? cfgText(v.count) + ' 台' : '';
        var parts = [label, full || num, cfgText(v.spec)].filter(Boolean);
        return parts.length ? '<span class="tag tag-gold">' + parts.join(' · ') + '</span>' : '';
      }).filter(Boolean);
      var _vn = tp.vehicles.map(function (v) { return cfgText(v.note); }).filter(Boolean);
      var _vb = '<div class="hero-grade"><div class="hg-list">' + _vc.join('') + '</div>';
      if (_vn.length) _vb += '<div class="ds-text" style="margin-top:8px;color:var(--text-2);">' + _vn.join('；') + '</div>';
      _vb += '</div>';
      h += sec('车辆运力', _vb);
    }
    if (tp.pricing && tp.pricing.length) {
      h += sec('计价方式', '<div class="kv-table">' + tp.pricing.map(function (x) {
        return '<div class="kv-row"><span class="k">' + cfgText(x.k) + '</span><span class="v">' + Lock.full(x.v, locked) + '</span></div>';
      }).join('') + '</div>');
    }
    if (tp.settle) h += sec('结算与开票', '<div class="ds-text">' + Lock.full(tp.settle, locked) + '</div>');
    /* 服务保障：剔除与运力速览重复的“运力保证/车次”类承诺行，仅留时效、安全等承诺 */
    var _gt = (tp.guarantee || []).filter(function (g) { return !/运力保证|车队|车次|运力/.test(String(g.k || '') + String(g.v || '')); });
    if (_gt.length) h += sec('服务保障', dList(_gt));
    /* 我方营运资质：专业页 qualTags 标签（车队自身许可/保险/从业资格）；兼容历史 r.qual 文本，且供应方不再用采购视角“资质要求”标题 */
    var _tqs = ((tp && tp.qualTags) || []).filter(function (x) { return x; });
    if (_tqs.length) h += sec('我方营运资质', '<div class="qual-chips">' + _tqs.map(function (q) { return '<span class="tag tag-primary">' + cfgText(q) + '</span>'; }).join('') + '</div>');
    else if (r.qual) h += sec(transportIsDemand(r) ? '资质要求' : '我方营运资质', '<div class="ds-text">' + r.qual + '</div>');
    h += sec(transportIsDemand(r) ? '用车方联系方式' : '运输联系方式', transportContact(r, c, locked));
    h += attachFilesSec(r, locked);
    if (tp.flow && tp.flow.length) h += sec('合作流程（' + tp.flow.length + ' 步）', stepTimeline(tp.flow));
    return h;
  }
  byType.transport = {
    label: '运输服务', verified: '已认证', inlineLock: true,
    ctaText: function (r) { return transportIsDemand(r) ? '联系用车方' : '联系运输方'; },
    hero: function (r, c) {
      var d = dirTag(r.type || r.dir);
      var base = dHero({ tag: d.txt + ' · ' + r.sub, verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: !UnlockStore.isUnlocked(r), meta: matchMeta(r) });
      var chips = [];
      return base + (chips.length ? '<div class="hero-grade"><span class="hg-label">运力速览</span><div class="hg-list">' +
        chips.map(function (x) { return '<span class="tag tag-gold">' + cfgText(x) + '</span>'; }).join('') + '</div></div>' : '');
    },
    sections: function (r, c) { return transportBody(r, c); },
    lockRows: function () { return []; },
    unlockItems: function () { return ['完整联系电话 / 微信', '精确计价与运距费率', '调度/车场精确地址', '运力与保险证明']; }
  };
  /* ---- 资金投资：出资挂牌(investment-supply) 详细结构；融资意向(investment-demand) 走 briefTemplate ---- */
  function investContact(r, c, locked) {
    var fc = r.fc || {};
    var lc = fc.contact || {};
    var cc = c.contact || {};
    var rawName = lc.name || cc.name || '';
    var title = lc.title || cc.title || '投资对接人';
    var phone = lc.phone || cc.phone || '';
    var wx = lc.wechat || '';
    var addr = lc.addr || r.location || '';
    var freeName = rawName.charAt(0) + '对接人';
    function row(k, v, action) { return '<div class="cc-row"><span class="k">' + k + '</span><span class="v">' + v + '</span>' + (action || '') + '</div>'; }
    return '<div class="contact-card">' +
      '<div class="cc-list">' +
        row('对接人', Lock.partial(rawName + ' · ' + title, locked, freeName + ' · ' + title), ccAction('contact', rawName, locked)) +
        row('联系电话', Lock.partial(phone, locked), ccAction('phone', phone, locked)) +
        (wx ? row('微信号', Lock.full(wx, locked), ccAction('copy', wx, locked)) : '') +
        row('对接地址', Lock.partial(addr, locked, cfgText(r.location) + ' · 详细地址解锁可见'), ccAction('nav', addr, locked)) +
      '</div>' +
      Lock.inline(locked, '解锁与对方沟通权限', '电话 · 微信 · 资质与资金证明 · 详细地址', unlockCreditText(r)) +
      '</div>';
  }
  /* 预计回报率：两个数值区间（稳健 / 进取，%），发布方测算口径，非平台承诺 */
  function investReturnHtml(r) {
    var er = r.expectReturn;
    if (!er || !er.stable || !er.growth) return '';
    function col(label, main, sub) {
      return '<div class="fsc-col"><div class="fsc-label">' + label + '</div><div class="fsc-main">' + cfgText(main) + '</div>' + (sub ? '<div class="fsc-sub">' + cfgText(sub) + '</div>' : '') + '</div>';
    }
    return sec('预计回报率（发布方测算）',
      '<div class="fee-structure-card">' +
        col('稳健区间', er.stable, (er.horizon ? er.horizon + ' · ' : '') + '基准预期') +
        col('进取区间', er.growth, (er.horizon ? er.horizon + ' · ' : '') + '乐观参考') +
      '</div>' +
      '<div class="ds-text" style="margin-top:8px;font-size:11px;color:var(--text-3);line-height:1.6;">以上区间为发布方自行测算或自述，不构成平台收益承诺，实际收益受项目经营、市场波动等影响，详见文末「平台免责声明」。</div>');
  }
  /* 平台视角免责声明：投资 / 融资详情页文末统一挂载，平台不募资、不托管、不担保、不承诺收益 */
  function investDisclaimerHtml(rec) {
    var tk = rec.typeKey || '';
    var isInv = rec.bizKey === 'investment' || tk === 'investment-supply' || tk === 'investment-demand';
    if (!isInv) return '';
    return sec('平台免责声明 · 风险提示',
      '<div class="ds-text" style="line-height:1.75;">' +
      '<p style="margin:0 0 9px;"><b>一、平台角色：</b>工程链仅提供信息发布、展示与形式核验服务，不参与资金募集、托管、担保或代偿，不构成投资要约、招募说明书或任何形式的收益承诺。</p>' +
      '<p style="margin:0 0 9px;"><b>二、回报率口径：</b>页面所列预计回报率 / 收益区间均为发布方自行测算或自述，可能因项目实际经营、市场波动、政策变化而偏离，平台不对其准确性、完整性或实现程度作保证。</p>' +
      '<p style="margin:0 0 9px;"><b>三、风险自担：</b>投资有风险，出资 / 融资双方应自行完成尽职调查、资信核验与合同审查，独立决策并自担风险；平台不介入双方资金往来，亦不对履约结果作担保。</p>' +
      '<p style="margin:0;"><b>四、尽调建议：</b>交易前请核实对方主体资质、资金实力与项目真实性，必要时咨询专业法律与财务意见。</p>' +
      '</div>');
  }
  function investBody(r, c) {
    var locked = !UnlockStore.isUnlocked(r);
    var fc = r.fc || {};
    var h = '';
    var _intro = introText(r, 'fc');
    if (_intro) h += sec('项目介绍', '<div class="ds-text">' + sanitizeInline(_intro, locked, { selfName: selfNameOf(r, c) }) + '</div>');
    var coreRows = [];
    if (fc.mode) coreRows.push({ k: '投资方式', v: fc.mode });
    if (fc.protect) coreRows.push({ k: '意向区域', v: fc.protect });
    if (fc.term) coreRows.push({ k: '合作期限', v: fc.term });
    if (fc.account) coreRows.push({ k: '资金共管方式', v: fc.account });
    if (coreRows.length) h += sec('投资方式与条件', dList(coreRows));
    var fee = fc.fee || {};
    if (fee.join || fee.mgmt) {
      function col(label, main, sub) {
        return '<div class="fsc-col"><div class="fsc-label">' + label + '</div><div class="fsc-main">' + cfgText(main || '—') + '</div>' + (sub ? '<div class="fsc-sub">' + cfgText(sub) + '</div>' : '') + '</div>';
      }
      h += sec('出资与收益安排', '<div class="fee-structure-card">' +
        col('出资比例 / 额度', fee.join, fee.cycle || '') +
        col('收益分配方式', fee.mgmt, fee.bill || '') + '</div>');
    }
    h += investReturnHtml(r);
    if (r.fields && r.fields.length) h += sec('投资信息', dList(r.fields));
    if (r.benefits && r.benefits.length) h += sec('出资条件与权益', benefitGrid(r.benefits));
    if (r.qual) h += sec('出资方资质', '<div class="ds-text">' + r.qual + '</div>');
    h += sec('对接联系方式', investContact(r, c, locked));
    if (r.joinProcess && r.joinProcess.length) h += sec('对接流程（' + r.joinProcess.length + '步）', stepTimeline(r.joinProcess));
    return h;
  }
  byType.investment = {
    label: '资金投资', inlineLock: true, verified: '企业已认证',
    hero: function (r, c) {
      var tag = '投资机会 · ' + (r.sub || r.subCate || '');
      var vh = r.verified ? '企业已认证' : '';
      var base = dHero({ tag: tag, verifiedHint: vh, title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, priceLocked: false, meta: oppMeta(r) });
      var er = r.expectReturn;
      if (er && er.stable && er.growth) {
        var horizon = er.horizon ? er.horizon + ' ' : '';
        return base + '<div class="hero-grade"><span class="hg-label">预计回报（测算）</span><div class="hg-list">' +
          '<span class="tag tag-gold">稳健 ' + horizon + er.stable + '</span>' +
          '<span class="tag tag-gold">进取 ' + horizon + er.growth + '</span></div></div>';
      }
      return base;
    },
    sections: function (r, c) { return investBody(r, c); },
    ctaText: function (r, unlocked) {
      var isDemand = (r.role === 'demand' || r.dir === 'demand' || r.typeKey === 'investment-demand');
      return isDemand ? (unlocked ? '联系融资方' : '解锁联系方式') : (unlocked ? '联系投资方' : '解锁与对方沟通权限');
    },
    unlockItems: function () { return ['完整联系电话', '微信号', '出资 / 融资方资质与资金证明', '精确对接地址']; },
    lockRows: function () { return []; }
  };
  byType.franchise = {
    /* [FIX FRANCHISE-PAYWALL] 「免费咨询 · 加盟意向登记」留资弹窗已整体下线：
       资质招商与其他付费品类一致走「解锁与对方沟通权限」付费弹窗（积分解锁 49/39/29），
       此前 consultMode 会在 CTA/就近胶囊点击时抢先弹出留资表单，阻断付费解锁链路 */
    label: '招商加盟', inlineLock: true, verified: '企业已认证',
    hero: function (r, c) {
      var tag = r.type === 'qualification' ? ('资质招商 · ' + (r.qualLevel || '') + '·' + (r.qualType || '')) : ('机会 · ' + r.sub);
      var vh = r.type === 'qualification' ? (r.verified ? '企业已认证' : '') : (r.verified ? '品牌已认证' : '');
      return dHero({ tag: tag, verifiedHint: vh, title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, priceLocked: false, meta: oppMeta(r) });
    },
    sections: function (r, c) {
      if (r.type === 'qualification') return qualFranchiseBody(r, c);
      var locked = !UnlockStore.isUnlocked(r);
      var fc = r.fc || {};
      var h = '';
      var _introF = introText(r, 'fc');
      if (_introF) h += sec('项目介绍', '<div class="ds-text">' + sanitizeInline(_introF, locked, { selfName: selfNameOf(r, c) }) + '</div>');
      var coreRows = [];
      if (fc.mode) coreRows.push({ k: '合作模式', v: fc.mode });
      if (fc.term) coreRows.push({ k: '合作期限', v: fc.term });
      if (fc.protect) coreRows.push({ k: '区域保护', v: fc.protect });
      if (fc.account) coreRows.push({ k: '结算方式', v: fc.account });
      if (coreRows.length) h += sec('合作方式', dList(coreRows));
      var fb = franchFee(fc);
      if (fb) h += sec('费用结构（透明公开）', fb);
      if (r.fields && r.fields.length) h += sec('加盟信息', dList(r.fields));
      if (r.benefits && r.benefits.length) h += sec('扶持权益', benefitGrid(r.benefits));
      if (r.qual) h += sec('品牌实力', '<div class="ds-text">' + r.qual + '</div>');
      h += sec('招商联系方式', franchContact(r, c, locked));
      if (r.joinProcess && r.joinProcess.length) h += sec('加盟流程（' + r.joinProcess.length + '步）', stepTimeline(r.joinProcess));
      return h;
    },
    ctaText: function (r, unlocked) { return unlocked ? '电话咨询招商顾问' : '解锁与对方沟通权限'; },
    unlockItems: function () { return ['招商顾问完整电话与微信', '总部 / 对接详细地址', '一对一加盟方案与费用测算', '加盟手册与合同模板']; },
    lockRows: function () { return []; }
  };
  byType.trade = {
    label: '企业买卖·资产', cta: '解锁查看详情', ctaLocked: '解锁查看详情', verified: '已认证',
    inlineLock: true,
    ctaText: function (r, unlocked) { return unlocked ? '联系转让方 · 信息已解锁' : '解锁查看详情'; },
    hero: function (r, c) {
      var base = dHero({ tag: '机会 · ' + r.sub, verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: !UnlockStore.isUnlocked(r), meta: oppMeta(r) });
      var radar = r.riskRadar || {};
      var chips = [];
      if (radar.level) chips.push(radar.level + '风险');
      if (r.transferMethod) chips.push(r.transferMethod);
      return base + '<div class="hero-grade"><span class="hg-label">转让速览</span><div class="hg-list">' +
        chips.map(function (x) { return '<span class="tag tag-gold">' + x + '</span>'; }).join('') + '</div></div>';
    },
    sections: function (r, c) { return tradeBody(r, c); },
    lockRows: function (r, c) { return tradeLock(r, c); },
    unlockItems: function () { return ['完整公司名称', '统一社会信用代码', '详细注册地址', '法定代表人', '股东身份信息', '银行账户（开户行/账号）', '精确可谈底价', '风险案件明细', '注册人员名册', '尽调报告 PDF', '隐性债务承诺条款', '转让方联系人']; }
  };
  byType.agency = {
    label: '服务商', cta: '解锁联系方式', ctaLocked: '解锁联系方式', inlineLock: true, verified: '机构已认证',
    hero: function (r, c) {
      var d = dirTag(r.dir);
      var base = dHero({ tag: d.txt + ' · ' + r.sub, verifiedHint: (r.verified ? '机构已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, priceLocked: false, meta: oppMeta(r) });
      var chips = [];
      /* WP4 服务商信用分：详情页服务速览展示 */
      try {
        if (window.svcCreditOf && (r.uid || r.sellerId)) {
          var cr = svcCreditOf(r.uid || r.sellerId, r.id);
          if (cr) chips.push('信用 ' + cr.score + ' · ' + cr.level);
        }
      } catch (e) {}
      /* 办理成功率依赖订单闭环，本期无平台内来源，不出静态成功率 */
      var _agg = aggReviewOf(r, c);
      if (_agg) chips.push('评分 ' + Number(_agg.score).toFixed(1));
      chips.push('解锁后联系');
      return base + '<div class="hero-grade"><span class="hg-label">服务速览</span><div class="hg-list">' +
        chips.map(function (x) { return '<span class="tag tag-gold">' + x + '</span>'; }).join('') + '</div></div>';
    },
    sections: function (r, c) { return agencyBody(r, c); },
    /* [PHASE 0] 撮合模式：统一积分解锁联系方式（比价免费，解锁微支付；平台不参与交易） */
    ctaText: function (r, unlocked) { return unlocked ? '联系服务商 · 信息已解锁' : '解锁联系方式 · 查看报价单'; },
    unlockItems: function () { return ['服务顾问完整电话与微信', '机构详细地址', '一对一办理方案', '材料模板与合同范本']; },
    lockRows: function () { return []; }
  };
  /* ===== 第二批·第8类 personnel 组件渲染器 ===== */
  /* 组件1：证书要求条 cert-req-bar */
  function personCertBar(r) {
    var cq = r.certReq; if (!cq) return '';
    var h = '<div class="p-certbar">';
    (cq.main || []).forEach(function (m) {
      h += '<div class="pcb-main">' +
        '<div class="pcb-cert"><span class="pcb-name">' + cfgText(m.name) + '</span>' +
          (m.major ? '<span class="pcb-major">' + cfgText(m.major) + '</span>' : '') + '</div>' +
        '<span class="pcb-must">' + (m.required || '必须') + '</span></div>';
    });
    var chips = [];
    if (cq.title) chips.push('<span class="pcb-chip is-title">' + icon('star') + cfgText(cq.title) + '</span>');
    if (cq.bCert) chips.push('<span class="pcb-chip is-b">' + icon('shield') + cfgText(cq.bCert) + '</span>');
    (cq.others || []).forEach(function (o) { chips.push('<span class="pcb-chip">' + icon('check') + cfgText(o) + '</span>'); });
    if (chips.length) h += '<div class="pcb-chips">' + chips.join('') + '</div>';
    h += '</div>';
    return h;
  }
  /* 组件2：薪资结构卡 salary-breakdown-card */
  function personSalaryCard(r) {
    var ss = r.salaryStructure; if (!ss) return '';
    var rows = [
      { k: '基本工资', v: ss.base, w: 58, c: 'var(--primary-dim)' },
      { k: '证书补贴', v: ss.certSubsidy, w: 24, c: 'var(--success)' },
      { k: '项目奖金', v: ss.projectBonus, w: 12, c: 'var(--warning)' },
      { k: '年终绩效', v: ss.annualBonus, w: 6, c: 'var(--info, #2563EB)' }
    ];
    var h = '<div class="p-salary">' +
      '<div class="ps-head"><div><div class="ps-total">' + cfgText(ss.total) + '</div><div class="ps-sub">薪资范围（全职）</div></div>' +
      '<span class="ps-free">' + icon('check') + '投递免费</span></div>';
    rows.forEach(function (rw) {
      if (!rw.v) return;
      h += '<div class="ps-row"><div class="ps-row-t"><span>' + rw.k + '</span><b>' + cfgText(rw.v) + '</b></div>' +
        '<div class="ps-track"><div class="ps-fill" style="width:' + rw.w + '%;background:' + rw.c + ';"></div></div></div>';
    });
    if (ss.note) h += '<div class="ps-note">' + icon('info') + '<span>' + cfgText(ss.note) + '</span></div>';
    h += '</div>';
    return h;
  }
  /* 组件3：项目信息卡 project-info-card */
  function personProjectCard(pi) {
    if (!pi) return '';
    var cells = [
      { k: '项目类型', v: pi.projectType }, { k: '担任角色', v: pi.projectRole },
      { k: '项目规模', v: pi.scale }, { k: '项目地点', v: pi.projectLocation || pi.site },
      { k: '项目周期', v: pi.period }
    ];
    var h = '<div class="p-proj">' +
      '<div class="ppj-head">' + icon('scaffold') + '<div><div class="ppj-name">' + cfgText(pi.name) + '</div>' +
      (pi.projectPhase ? '<div class="ppj-phase">' + cfgText(pi.projectPhase) + '</div>' : '') + '</div></div>' +
      '<div class="ppj-grid">';
    cells.forEach(function (c) { if (c.v) h += '<div class="ppj-gi"><span>' + c.k + '</span><b>' + cfgText(c.v) + '</b></div>'; });
    h += '</div></div>';
    return h;
  }
  /* 组件4：投递流程时间线 apply-timeline */
  function personApplyTimeline(steps) {
    if (!steps || !steps.length) return '';
    var h = '<div class="p-apply">';
    h += '<div class="pa-track">';
    steps.forEach(function (p, i) {
      var last = i === steps.length - 1;
      h += '<div class="pa-item"><div class="pa-rail"><div class="pa-num">' + p.step + '</div>' +
        (last ? '' : '<div class="pa-line"></div>') + '</div>' +
        '<div class="pa-body' + (last ? ' is-last' : '') + '"><div class="pa-head"><b>' + p.title + '</b>' +
        (p.duration ? '<span class="pa-dur">' + p.duration + '</span>' : '') + '</div>' +
        '<div class="pa-desc">' + p.desc + '</div></div></div>';
    });
    h += '</div></div>';
    return h;
  }
  /* 福利 chips */
  function personBenefits(arr) {
    if (!arr || !arr.length) return '';
    return '<div class="p-benefits">' + arr.map(function (b) {
      return '<span class="pbn">' + icon('check') + cfgText(b) + '</span>';
    }).join('') + '</div>';
  }
  byType.personnel = {
    label: '企业招聘·需求详情', cta: '立即投递', verified: '已认证',
    hero: function (r, c) { return dHero({ tag: '需求 · ' + r.sub, verifiedHint: (r.verified ? '企业已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, meta: matchMeta(r) }); },
    sections: function (r, c) {
      var h = '';
      /* 岗位说明 + 证书要求条 */
      /* C片：desc 与 certReq 均缺时整段隐藏，不渲染空标题区 */
      var _pLocked = !UnlockStore.isUnlocked(r);
      var _introP = introText(r, 'personnelDetail');
      var intro = (_introP ? '<div class="ds-text">' + sanitizeInline(_introP, _pLocked, { selfName: selfNameOf(r, c) }) + '</div>' : '') + personCertBar(r);
      if (intro) h += sec('岗位说明与证书要求', intro);
      /* 薪资结构卡 */
      if (r.salaryStructure) h += sec('薪资结构（透明拆解）', personSalaryCard(r));
      /* 岗位与任职要求：空键过滤后整段隐藏 */
      var _pJobRows = [
        { k: '岗位类型', v: r.jobType },
        { k: '招聘人数', v: r.hireCount },
        { k: '到岗时间', v: r.arrivalTime },
        { k: '学历要求', v: r.educationReq },
        { k: '经验要求', v: r.experienceReq },
        { k: '注册状态要求', v: r.registerStatusReq },
        { k: '社保要求', v: r.socialSecurityReq }
      ].filter(function (x) { return x.v; });
      if (_pJobRows.length) h += sec('岗位与任职要求', dList(_pJobRows));
      /* 项目信息卡 */
      if (r.projectInfo) h += sec('入职项目信息', personProjectCard(r.projectInfo));
      /* 注册与继续教育：空键过滤后整段隐藏 */
      var _pRegRows = [
        { k: '注册协办', v: r.registerHandler },
        { k: '注册周期', v: r.registerCycle },
        { k: '继续教育', v: r.continuingEdu }
      ].filter(function (x) { return x.v; });
      if (_pRegRows.length) h += sec('注册办理与继续教育', dList(_pRegRows));
      /* 企业实力与福利：资质/规模行 + benefits 均空时整段隐藏 */
      var _pCompRows = [
        { k: '企业资质', v: r.companyQual },
        { k: '企业规模', v: r.companyScale }
      ].filter(function (x) { return x.v; });
      var _pBenefit = personBenefits(r.benefits);
      if (_pCompRows.length || _pBenefit) {
        var comp = (_pCompRows.length ? dList(_pCompRows) : '') + _pBenefit;
        h += sec('企业实力与福利待遇', comp);
      }
      /* 招聘流程时间线（免费） */
      if (r.hireProcess && r.hireProcess.length) h += sec('投递与招聘流程', personApplyTimeline(r.hireProcess));
      /* 该企业在招职位 */
      if (r.companyId && MOCK.personnelsByCompany) {
        var otherJobs = MOCK.personnelsByCompany(r.companyId).filter(function (x) { return x.id !== r.id; });
        if (otherJobs.length) {
          var jobsHtml = '<div class="p-otherjobs">';
          otherJobs.forEach(function (jb) {
            jobsHtml += '<a class="poj" href="detail.html?id=' + jb.id + '"><div class="poj-t">' + jb.title + '</div>' +
              '<div class="poj-m">' + jb.location + ' · ' + (jb.budget || '面议') + ' · ' + (jb.registerStatus || '可转注册') + '</div></a>';
          });
          jobsHtml += '</div>';
          h += sec('该企业在招职位（' + otherJobs.length + '）', jobsHtml);
        }
      }
      /* 平台保障由主流程 guaranteeSec 统一追加，此处不重复渲染 */
      /* 投递说明 */
      if (r.applyHtml) h += sec('投递说明', '<div class="p-applynote">' + icon('shield') + '<span>' + r.applyHtml + '</span></div>');
      h += attachFilesSec(r, _pLocked);
      return h;
    },
    lockRows: function (r, c) { return []; }
  };
  /* ===== 第二批·第9类 talent 组件渲染器 ===== */
  /* 打码对：明文 + 免费掩码（未解锁显示掩码，解锁原地揭示明文） */
  function tPair(plain, locked, masked) { return Lock.partial(plain, locked, masked); }
  /* 组件1：证书包网格 cert-pack-grid */
  function talentCertGrid(r, locked) {
    var list = r.certPack || [];
    if (!list.length) return '';
    var h = '<div class="t-certs">';
    list.forEach(function (c) {
      var pending = /初始|待注册|资格证/.test(c.registerStatus);
      var regCls = pending ? 'is-pending' : 'is-reg';
      var fullNo = (r.certNo || '').replace(/\*+/, '2019');
      h += '<div class="t-cert">' +
        '<div class="tc-top"><span class="tc-level">' + cfgText(c.certLevel) + '</span>' +
        (c.hasBCert ? '<span class="tc-b" title="带安全生产考核B证">B</span>' : '') +
        '<span class="tc-reg ' + regCls + '">' + cfgText(c.registerStatus) + '</span></div>' +
        '<div class="tc-name">' + cfgText(c.certType) + '</div>' +
        (c.certMajor && c.certMajor !== '—' ? '<div class="tc-major">专业：' + cfgText(c.certMajor) + '</div>' : '') +
        '<div class="tc-foot">' +
          (c.issueDate ? '<span>' + icon('doc') + '取得 ' + c.issueDate + '</span>' : '') +
          '<span class="tc-no">编号 ' + tPair(fullNo || ('证书' + c.certNoSuffix), locked, '尾号 ' + c.certNoSuffix) + '</span></div>' +
        '</div>';
    });
    h += '</div>';
    return h;
  }
  /* 组件2：注册状态卡 register-status-card */
  function talentRegCard(r, locked) {
    var rs = r.registerStatus; if (!rs) return '';
    var ok = /已注册/.test(rs.status);
    var rem = null, m = /(\d{4})-/.exec(rs.expireDate || '');
    if (m) rem = Math.max(0, Math.min(3, parseInt(m[1], 10) - 2026 + 1));
    var w = rem == null ? 0 : Math.round(rem / 3 * 100);
    var expireText = rs.expireDate ? (rs.expireDate + (rem != null ? '（剩余约 ' + rem + ' 年）' : '')) : '';
    return '<div class="t-reg ' + (ok ? 'is-ok' : 'is-pend') + '">' +
      '<div class="trs-status">' + icon(ok ? 'shield' : 'clock') + '<b>' + cfgText(rs.status) + '</b>' +
      '<span class="trs-major">' + cfgText(rs.registerMajor) + '</span></div>' +
      dList([
        { k: '注册单位', v: tPair(rs.registerUnit, locked, rs.registerUnitMasked) },
        { k: '注册日期', v: rs.registerDate },
        { k: '有效期至', v: expireText },
        { k: '注册专业', v: rs.registerMajor }
      ]) +
      '<div class="trs-bar"><div class="trs-fill" style="width:' + w + '%"></div></div>' +
      '<div class="trs-link">' + icon('external') + '证书材料已上传平台 · 编号留存备查</div>' +
      '</div>';
  }
  /* 组件3：社保情况卡 social-security-card */
  function talentSsCard(r, locked) {
    var ss = r.socialSecurity; if (!ss) return '';
    return '<div class="t-ss">' +
      '<div class="tss-head"><b>' + icon('shield') + cfgText(ss.status) + '</b><span>最近缴纳 ' + ss.lastPayMonth + '</span></div>' +
      dList([
        { k: '缴纳单位', v: tPair(ss.payUnit, locked, ss.payUnitMasked) },
        { k: '社保转移', v: ss.canTransfer ? '可转出，配合转入单位办理' : '暂不可转' },
        { k: '唯一社保', v: ss.uniqueSocial ? '承诺唯一社保，无多头参保' : '需进一步核实' }
      ]) +
      '<div class="tss-badges">' +
        (ss.uniqueSocial ? '<span class="is-uq">' + icon('check') + '唯一社保</span>' : '') +
        (ss.canTransfer ? '<span class="is-tr">' + icon('chev-r') + '可转社保</span>' : '') +
      '</div></div>';
  }
  /* 组件4：解锁价格面板 unlock-price-panel */
  function talentPricePanel(r) {
    var up = unlockPriceOf(r);
    if (up.mode === 'free') return '';
    /* 四要素：原价 P=price / 划线价 L=original(可空) / 折扣 d / 结果价 C=round((L??P)×d)，与详情锁区、付费Sheet同口径 */
    var P = up.price, L = (up.original != null) ? up.original : null;
    var d = creditDiscountRate();
    var B = (L != null) ? L : P;
    var C = Math.round(B * (d < 1 ? d : 1));
    var _discNum = Math.round(d * 100) / 10;
    var _isMember = !!(window.MemberStore && MemberStore.isActive() && up.mode === 'credit');
    var _idy = window.deriveIdentity ? deriveIdentity() : {};
    var _who = '';
    if (_isMember) {
      var _t = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : '';
      _who = (_t === 'svip' ? 'SVIP' : 'VIP');
    } else if (d < 1) {
      _who = _idy.partner ? '合伙人' : ((_idy.enterprise === 'resident' || (_idy.entryTypes && _idy.entryTypes.length)) ? '入驻' : '');
    }
    var origHtml = (L != null)
      ? '<span class="orig" style="text-decoration:line-through;">¥' + P + '</span>'
      : '<span class="orig">原价 ¥' + P + '</span>';
    var lineHtml = (L != null) ? '<span class="orig" style="font-size:12px;color:var(--text-2);margin-left:6px;">划线价 ¥' + L + '</span>' : '';
    var badge = (d < 1) ? '<span style="font-size:11px;color:var(--primary-dim);font-weight:600;margin-left:6px;">' + (_who ? _who + ' ' : '') + _discNum + '折</span>' : '';
    return '<div class="t-unlock">' +
      '<div class="tup-top"><div class="tup-price"><span class="cur">¥</span><span class="amt">' + C + '</span>' + origHtml + lineHtml + badge + '</div>' +
      '<span class="tup-tag">单条解锁 · 7天有效</span></div>' +
      '<button class="tup-btn" data-pw-unlock>' + icon('lock') + '立即解锁 · 查看完整简历与联系方式</button>' +
      '<div class="tup-foot">安全支付 · 未对接可退 · 企业端付费，人才免费发布</div>' +
      '</div>';
  }
  /* 组件5：工作履历时间线 work-history-timeline */
  function talentWorkTimeline(r, locked) {
    var list = r.workHistory || [];
    if (!list.length) return '';
    var h = '<div class="t-work">';
    list.forEach(function (w, i) {
      var last = i === list.length - 1;
      h += '<div class="tw-item"><div class="tw-rail"><div class="tw-dot"></div>' + (last ? '' : '<div class="tw-line"></div>') + '</div>' +
        '<div class="tw-body' + (last ? ' is-last' : '') + '">' +
          '<div class="tw-top"><b>' + tPair(w.company, locked, w.companyMasked) + '</b><span class="tw-pos">' + cfgText(w.position) + '</span></div>' +
          '<div class="tw-time">' + w.startDate + ' — ' + w.endDate + ' · ' + cfgText(w.industry) + '</div>' +
          '<div class="tw-sum">' + cfgText(w.summary) + '</div>' +
          '<div class="tw-detail">' + Lock.full(w.detail, locked) + '</div>' +
        '</div></div>';
    });
    return h + '</div>';
  }
  /* 项目经验（项目名/详情打码） */
  function talentProjects(r, locked) {
    var list = r.projectExperience || [];
    if (!list.length) return '';
    var h = '<div class="t-projexp">';
    list.forEach(function (x) {
      h += '<div class="tpe-item">' +
        '<div class="tpe-head"><b>' + tPair(x.projectName, locked, x.projectNameMasked) + '</b><span class="tpe-role">' + cfgText(x.role) + '</span></div>' +
        '<div class="tpe-meta">' + cfgText(x.projectType) + ' · ' + cfgText(x.projectScale) + ' · ' + x.startDate + '—' + x.endDate + '</div>' +
        '<div class="tpe-free">' + cfgText(x.description) + '</div>' +
        '<div class="tpe-detail">' + Lock.full(x.detail, locked) + '</div>' +
      '</div>';
    });
    return h + '</div>';
  }
    function talentHero(r) {
    var es = r.expectedSalary || {};
    var _lv = r.certLevel || '';
    var _lvDup = (_lv === '一级' || _lv === '二级' || _lv === '中级' || _lv === '高级') && r.certType && r.certType.indexOf(_lv) === 0;
    var certLabel = cfgText((_lv && _lv !== '不分等级' && _lv !== '—' && !_lvDup ? _lv : '') + (r.certType || ''));
    var isLeft = (r.currentStatus || '').indexOf('离职') > -1;

    /* 顶部认证行 */
    var statusRow = '<div class="th2-status">';
    if (r.verified) {
      statusRow += '<span class="th2-verified"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>证书已核验</span>';
    }
    statusRow += '</div>';

    /* 主体行：头像 + 信息 */
    var mainRow = '<div class="th2-main">' +
      '<div class="th2-avatar">' + (r.avatar || '') + '</div>' +
      '<div class="th2-info">' +
        '<div class="th2-name-row">' +
          '<span class="th2-name">' + r.nameMasked + '</span>' +
          '<span class="th2-lock">姓名付费可见</span>' +
        '</div>' +
        '<div class="th2-title">' + cfgText(r.title) + '</div>' +
        '<div class="th2-badges">' +
          '<span class="th2-cert-gold">' + certLabel + '</span>' +
          (r.titleLevel ? '<span class="th2-cert-sub">' + cfgText(r.titleLevel) + '</span>' : '') +
        '</div>' +
      '</div>' +
    '</div>';

    /* 关键数据三栏 */
    var stats = [];
    if (r.workYears || r.experience) stats.push({ label: '工作年限', value: (r.workYears || r.experience) });
    if (r.location) stats.push({ label: '所在城市', value: r.location });
    if (es.salaryRange) stats.push({ label: '期望年薪', value: es.salaryRange });
    var statsHtml = stats.map(function (s, i) {
      var divider = i > 0 ? '<div class="th2-divider"></div>' : '';
      return divider + '<div class="th2-stat">' +
        '<div class="th2-stat-val">' + s.value + '</div>' +
        '<div class="th2-stat-label">' + s.label + '</div>' +
      '</div>';
    }).join('');

    /* 底部状态条 */
    var footRow = '<div class="th2-foot">' +
      '<span class="th2-foot-dot ' + (isLeft ? 'is-left' : 'is-active') + '"></span>' +
      '<span class="th2-foot-text">' + cfgText(r.currentStatus) + '</span>' +
    '</div>';

    return '<div class="talent-hero th2">' +
      '<div class="th2-bg"></div>' +
      '<div class="th2-inner">' +
        statusRow + mainRow +
        '<div class="th2-stats">' + statsHtml + '</div>' +
        footRow +
      '</div>' +
    '</div>';
  }
  function talentBody(r, c) {
    var locked = !UnlockStore.isUnlocked(r);
    var h = '';
    /* 求职意向与自我评价 */
    var _introTal = introText(r, 'talentDetail');
    var intent = (_introTal ? '<div class="ds-text">' + sanitizeInline(_introTal, locked, { selfName: selfNameOf(r, c) }) + '</div>' : '') +
      dList([
        { k: '求职状态', v: r.currentStatus }, { k: '期望岗位', v: r.expectedPosition },
        { k: '到岗时间', v: (r.expectedSalary || {}).arrivalTime || r.arrivalTime },
        { k: '可工作地区', v: r.workArea }, { k: '语言能力', v: r.languageSkill }
      ]) +
      (r.selfEvaluation ? '<div class="t-self">' + icon('info') + '<span>' + r.selfEvaluation + '</span></div>' : '');
    h += sec('求职意向与自我评价', intent);
    /* 证书包 */
    h += sec('持有证书（' + (r.certPack || []).length + ' 本）', talentCertGrid(r, locked));
    /* 期望薪资 */
    var es = r.expectedSalary || {};
    h += sec('期望薪资', dList([
      { k: '期望范围', v: es.salaryRange, highlight: true },
      { k: '最低可接受', v: es.minAcceptable, lock: 'price', placeholder: '解锁查看底价' },
      { k: '证书补贴期望', v: es.certSubsidyExpect, lock: 'price', placeholder: '解锁查看' },
      { k: '到岗时间', v: es.arrivalTime }
    ], locked));
    /* 注册状态 */
    h += sec('注册状态', talentRegCard(r, locked));
    /* 社保情况 */
    h += sec('社保情况', talentSsCard(r, locked));
    /* 工作履历 */
    h += sec('工作履历（概要免费）', talentWorkTimeline(r, locked));
    /* 项目经验 */
    h += sec('项目经验（概要免费）', talentProjects(r, locked));
    /* 教育背景 */
    var edu = r.education || {};
    var eduRows = [
      { k: '学历层次', v: edu.level },
      { k: '毕业院校', v: tPair(edu.school + ' ' + edu.major, locked, edu.schoolMasked) },
      { k: '所学专业', v: edu.major }, { k: '毕业年份', v: edu.graduateYear }
    ].filter(function (f) { return f.v !== '' && f.v != null; });
    if (eduRows.length) h += sec('教育背景', dList(eduRows, locked));
    /* 联系方式（核心付费区） */
    var ct = r.contact || {};
    var _up = unlockPriceOf(r);
    h += sec('联系方式（付费解锁）', '<div class="t-contact">' +
      dList([
        { k: '姓名', v: tPair(r.name, locked, r.nameMasked) },
        { k: '联系电话', v: tPair(ct.phone, locked, ct.phoneMasked) },
        { k: '微信号', v: tPair(ct.wechat, locked, ct.wechatMasked) },
        { k: '居住区域', v: cfgText(r.address) },
        { k: '详细地址', v: Lock.price(r.addressDetail, locked, '解锁查看详细地址') }
      ]) + Lock.inline(locked, '解锁与对方沟通权限', '单条 ¥' + _up.price + ' · 7天有效 · 未对接可退', '¥' + _up.price) + '</div>');
    /* 基本信息 */
    h += sec('基本信息', dList([
      { k: '工作年限', v: r.workYears }, { k: '年龄范围', v: r.ageRange }, { k: '性别', v: r.gender },
      { k: '所在地区', v: r.location }
    ], locked));
    h += attachFilesSec(r, locked);
    /* 解锁价格面板 */
    h += sec('解锁完整简历', talentPricePanel(r));
    /* 相似人才推荐 */
    if (MOCK.byBizType) {
      /* 相似人才同样过隐私护栏：推荐位会渲染姓名 + 详情直链，是第二条展示通道 */
      var _simPool = MOCK.byBizType('talent').filter(function (x) { return x.id !== r.id; });
      if (window.PrivacyGuard && PrivacyGuard.filterTalents) {
        try { _simPool = PrivacyGuard.filterTalents(_simPool); } catch (eSim) {}
      }
      var similar = _simPool.filter(function (x) { return x.certType === r.certType; }).slice(0, 2);
      if (!similar.length) similar = _simPool.slice(0, 2);
      if (similar.length) {
        var simHtml = '<div class="t-similar">';
        similar.forEach(function (x) {
          var xp = x.expectedSalary || {};
          simHtml += '<a class="tsim" href="detail.html?id=' + x.id + '">' +
            '<div class="tsim-av">' + (x.avatar || '') + '</div>' +
            '<div class="tsim-b"><div class="tsim-t">' + (x.nameMasked || x.name) + ' · ' + x.title + '</div>' +
            '<div class="tsim-m">' + x.location + ' · ' + (x.workYears || x.experience) + '经验 · ' + (xp.salaryRange || '面议') + '</div></div>' +
            '</a>';
        });
        simHtml += '</div>';
        h += sec('相似人才推荐', simHtml);
      }
    }
    return h;
  }
  byType.talent = {
    label: '人才简历详情', cta: '立即解锁', verified: '证书已核验', inlineLock: true,
    ctaText: function (r, unlocked) { return unlocked ? '查看联系方式' : payGoLabel(unlockPriceOf(r)); }, /* 动作型 CTA：已解锁引导查看联系方式 */
    hero: talentHero,
    sections: function (r, c) { return talentBody(r, c); },
    unlockItems: function () { return ['真实姓名', '手机号', '微信号', '注册单位全称', '完整工作履历', '项目详情', '学历院校']; },
    lockRows: function () { return []; }
  };
  /* ---- 联系方式锁定区 (统一 · 单次价格解锁) ---- */
  /* [定价重构 2026-11-26] 价格来源：系统规则表 js/unlock-pricing.js（UnlockPricing.resolve），
     按 详略 × 品类 × 类型 × 品名 逐级命中；单条审核改价挂在 rec.unlock 覆盖层，优先于系统规则。
     返回结构兼容旧消费方：{ price, original, tiered, mode, unlockLimit, system }。
     price 单位人民币元；积分支付按 1:1 等额扣减。price=0 → free。 */
  /* 定价 / 折扣 / 折算：委托共享核心 UnlockCore（与企业招聘管理页同一口径） */
  function unlockPriceOf(rec) { return UnlockCore.priceOf(rec); }
  function creditDiscountRate() { return UnlockCore.discount(); }
  function creditToCnyRate() { return UnlockCore.cnyRate(); }

  /* ===== 顶部电商价格卡（仅母版 App；__mpEnv 小程序副本不渲染） =====
     价格口径与解锁弹窗 openPay 一致：到手价 / 原价 / 划线价 / 折扣徽章；
     计算过程与活动明细留在弹窗与锁区，顶部只保留强价格信号，压低卡片高度。
     指标：已解锁数（Mock 基数 + 本地解锁人次）、浏览量（记录 views 优先，否则按 id 派生 Mock）。 */
  function tpcSeed(rec) {
    var n = Number(rec && rec.id) || 0;
    var realViews = Number(rec && rec.views) || 0;
    return { views: realViews > 0 ? realViews : (800 + (n % 1200)), unlockBase: 36 + (n % 60) };
  }
  function tpcPriceBlock(rec, up, unlocked) {
    if (up.mode === 'free') {
      return { html: '<div class="tpc-price-row tpc-free"><span class="tpc-price"><span class="tpc-amt">免费</span></span><span class="tpc-price-sub">留资即开放联系方式</span></div>', promo: null };
    }
    var disc = creditDiscountRate();
    var P = up.price, L = (up.original != null) ? up.original : null;
    var base = (L != null) ? L : P;
    var regularCost = Math.round(base * (up.mode === 'credit' ? disc : 1));
    var isMember = !!(window.MemberStore && MemberStore.isActive() && up.mode === 'credit');
    var idy = window.deriveIdentity ? deriveIdentity() : {};
    var discWho = '';
    if (isMember) {
      var _tier = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : '';
      discWho = (_tier === 'svip' ? 'SVIP' : 'VIP');
    } else if (disc < 1) {
      discWho = idy.partner ? '合伙人' : ((idy.enterprise === 'resident' || (idy.entryTypes && idy.entryTypes.length)) ? '入驻' : '');
    }
    var promoAvail = (typeof PromoCard !== 'undefined' && PromoCard.eligible);
    var catKey = promoAvail ? PromoCard.categoryOf(rec) : 'default';
    var baseUser = !isMember && !idy.partner && !(idy.enterprise === 'resident' || (idy.entryTypes && idy.entryTypes.length)) && !(idy.enterprise === 'verified');
    var promoOn = promoAvail && PromoCard.eligible({ scene: 'unlock', mode: up.mode, regular: regularCost, categoryKey: catKey, memberActive: isMember, baseUser: baseUser });

    /* 已解锁：到手价 + 已解锁标识，不再叠加划线 / 折扣 / 促销 */
    if (unlocked) {
      return { html: '<div class="tpc-price-row tpc-unlocked"><span class="tpc-price"><span class="tpc-cur">¥</span><span class="tpc-amt">' + regularCost + '</span></span><span class="tpc-unit">元</span><span class="tpc-badge">已解锁</span></div>', promo: null };
    }

    if (promoOn) {
      var promoCharged = PromoCard.remain() > 0;
      var cost = promoCharged ? PromoCard.promoCost({ mode: 'credit', regular: regularCost, scene: 'unlock' }) : regularCost;
      var promoRestore = up.original || null;
      var cashCost = Math.round(cost * creditToCnyRate());
      var cashReg = Math.round(regularCost * creditToCnyRate());
      var promoHtml = PromoCard.priceHtml({ scene: 'unlock', mode: 'cash', regular: regularCost, cost: cost, original: promoRestore, cashCost: cashCost, cashRegular: cashReg, cny: cashCost });
      return { html: promoHtml, promo: { regular: regularCost, cost: cost, original: promoRestore, cashCost: cashCost, cashRegular: cashReg } };
    }

    var cost = regularCost;
    var _discNum = Math.round(disc * 10) / 10;
    var origHtml = (L != null)
      ? '<span class="tpc-orig">¥' + P + '</span>'
      : '<span class="tpc-orig">¥' + P + '</span>';
    var discBadge = (disc < 1) ? '<span class="tpc-disc">' + (discWho ? discWho : '') + _discNum + '折</span>' : '';
    return {
      html: '<div class="tpc-price-row"><span class="tpc-price"><span class="tpc-cur">¥</span><span class="tpc-amt">' + cost + '</span></span><span class="tpc-unit">元</span>' + origHtml + discBadge + '</div>',
      promo: null
    };
  }
  function tpcMetaItems(up) {
    if (up.mode === 'free') return ['免费咨询', '留资即开放'];
    return ['未对接可退', '即时解锁'];
  }
  function tpcCardHtml(rec, up, unlocked) {
    var seed = tpcSeed(rec);
    var localCount = (UnlockCounter && UnlockCounter.count) ? UnlockCounter.count(rec) : 0;
    var unlockTotal = seed.unlockBase + localCount;
    var block = tpcPriceBlock(rec, up, unlocked);
    var metaItems = tpcMetaItems(up).map(function (t) { return '<span class="tpc-meta-item">' + t + '</span>'; }).join('<span class="tpc-meta-dot"></span>');
    var html = '<div class="tpc-card">' +
      '<div class="tpc-main">' + block.html + '</div>' +
      '<div class="tpc-meta"><span class="tpc-views">浏览 <b class="tpc-num">' + seed.views + '</b></span><span class="tpc-meta-dot"></span>' +
        '<span class="tpc-sales">已解锁 <b class="tpc-num">' + unlockTotal + '</b> 人</span><span class="tpc-meta-dot"></span>' + metaItems + '</div>' +
    '</div>';
    return { html: html, promo: block.promo };
  }
  /* ===== 首单限时价：已下沉至 js/pay-promo.js（window.PromoCard），本文件只保留调用点 ===== */
  /* 转化漏斗前置门（手册§8.2）：游客→登录/注册；注册未实名→免费实名认证；实名及以上直接放行 */
  /* 身份门控：委托共享核心 UnlockCore.gate()（游客→登录；未实名→实名；实名及以上放行） */
  function identityGate() { return UnlockCore.gate(); }
  function gateAct(g) {
    if (g.pass) return true;
    if (g.isGuest) {
      /* P0-2：游客受控位点击 → GuestGate overlay 登录引导（四项卖点 + 回流）；
         未引入 guest-gate 时回退原 dialog，保向后兼容。 */
      if (window.GuestGate) {
        /* P0-3：redirect 由组件 withRedirect 自动附完整来源 href，此处不手动拼接 pathname（避免 file 协议头缺失）。 */
        GuestGate.open({
          mode: 'overlay',
          title: '登录后查看完整信息',
          note: '注册 / 登录即可解锁联系方式与报价，发布供需、查看企业资质。',
          benefits: ['解锁联系方式与报价', '发布供需', '邀请返佣 / 发布激励赚收益', '查看企业资质'],
          btnText: '登录 / 注册',
          btnHref: '../../pages/auth/login.html',
          altText: '再看看'
        });
      } else {
        UI.dialog({
          title: '登录后查看完整信息',
          text: '注册登录后可浏览公开详情、收藏与限量发布；完成<b>实名认证</b>后可解锁完整信息。',
          ok: '去登录 / 注册', cancel: '再看看',
          onOk: function () { location.href = '../../pages/auth/login.html'; }
        });
      }
    } else {
      UI.dialog({
        title: '完成实名认证后解锁',
        text: '<b>实名认证免费</b>，完成后即可解锁完整信息；也可使用积分解锁。',
        ok: '去实名认证', cancel: '再看看',
        onOk: function () { location.href = '../../pages/profile/auth.html'; }
      });
    }
    return false;
  }
  function payGoLabel(up) {
    if (up.mode === 'free') return '免费解锁';
    /* 会员仅享解锁折扣（VIP 7折 / SVIP 5折），不免费，按钮统一为「立即解锁」，折后价在付费 Sheet 体现 */
    /* 付费态固定文案：价格与余额差额在弹窗内体现，按钮不再随余额切换 */
    return '立即解锁';
  }
  function lockHtml(rows, rec) {
    var cur = '元'; /* 标价单位人民币元；积分仅为支付方式 */
    var up = unlockPriceOf(rec);
    var price = up.price.toLocaleString();
    var badge = '<span class="la-badge">' + rows.length + ' 项</span>';
    var label = '<div class="la-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg>核心信息<span class="unlocked-badge">· 已解锁</span></div>';
    var rowsHtml = rows.map(function (x) { return '<div class="la-row"><span class="k">' + x.k + '</span><span class="v masked">' + x.v + '</span></div>'; }).join('');
    /* 四要素定价：原价 P=price(必有) / 划线价 L=original(可空, L<P) / 折扣比例 d(身份替换不叠加) / 结果价 C。
       基数 B = 有划线价取 L，无则取原价 P；C = round(B × d)。
       有 L：原价 P 划线、另展示划线价 L；无 L：原价 P 作基础单价不划线、不出现划线价项。 */
    var P = up.price;
    var L = (up.original != null) ? up.original : null;
    var _disc = creditDiscountRate();
    var _discNum = Math.round(_disc * 100) / 10;
    var _isMember = !!(window.MemberStore && MemberStore.isActive() && up.mode === 'credit');
    var _baseP = (L != null) ? L : P;
    var _priceShow = Math.round(_baseP * (_disc < 1 ? _disc : 1));
    var price = _priceShow.toLocaleString();
    /* 折扣身份：会员 Active 覆盖入驻/合伙人；否则区分合伙人/入驻 */
    var _idy = window.deriveIdentity ? deriveIdentity() : {};
    var _discWho = '';
    if (_isMember) {
      var _tier = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : '';
      _discWho = (_tier === 'svip' ? 'SVIP' : 'VIP');
    } else if (_disc < 1) {
      _discWho = _idy.partner ? '合伙人' : ((_idy.enterprise === 'resident' || (_idy.entryTypes && _idy.entryTypes.length)) ? '入驻' : '');
    }
    var priceBadge = (_disc < 1) ? '<span style="font-size:11px;color:var(--primary-dim);font-weight:600;margin-left:6px;">' + (_discWho ? _discWho + ' ' : '') + _discNum + '折</span>' : '';
    /* 原价 P：有划线价→划线；无划线价→基础单价不划线 */
    var origHtml = (L != null)
      ? '<span style="font-size:12px;color:var(--text-3);text-decoration:line-through;margin-left:6px;">¥' + P + '</span>'
      : '<span style="font-size:12px;color:var(--text-3);margin-left:6px;">原价 ¥' + P + '</span>';
    /* 划线价 L：仅有划线价时展示 */
    var lineHtml = (L != null) ? '<span style="font-size:12px;color:var(--text-2);margin-left:6px;">划线价 ¥' + L + '</span>' : '';
    /* 计算行：原价 →〔划线价〕→〔折扣〕→ 结果价；d=1 且无划线时不显示 */
    var _calcSeg = '原价 ¥' + P;
    if (L != null) _calcSeg += ' → 划线价 ¥' + L;
    if (_disc < 1) _calcSeg += ' → ' + (_discWho ? _discWho + ' ' : '') + _discNum + '折';
    var calcLine = (L != null || _disc < 1) ? '<div style="font-size:10px;color:var(--text-3);margin-top:2px;">' + _calcSeg + ' → ¥' + _priceShow + '</div>' : '';
    var breakNote = (window.ModeStore && ModeStore.isBreakIn() && up.price) ? '<div style="font-size:10px;color:var(--accent);margin-top:2px;">限时优惠 · 正式期恢复原价 ¥' + up.price + '</div>' : '';
    var _uc = 0; try { _uc = Object.keys(UnlockStore._read()).length; } catch (e) {}
    var socialText = _uc > 0 ? ('已有 ' + _uc + ' 位同行解锁') : '已有多位同行解锁';
    /* [S0 §2.6] 叠加 lock-gate 视觉皮肤，既有 #lock-area 解锁逻辑/打码机制不变 */
    return '<div class="lock-area lock-gate" id="lock-area">' +
      '<div class="la-head">' + label + badge + '</div>' +
      '<div class="la-body">' + rowsHtml + '</div>' +
      '<div class="la-paywall" id="paywall">' +
        '<div class="lp-head"><div class="lp-head-left"><div class="lp-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg></div><div class="lp-text"><div class="lp-title">解锁查看全部核心信息</div><div class="lp-subtitle">已隐藏 ' + rows.length + ' 项核心信息 · 解锁后完全公开</div></div></div>' +
        '<div class="lp-price"><span class="lp-currency">' + cur + '</span><span class="lp-amount">' + price + '</span>' + origHtml + lineHtml + priceBadge + '</div>' + calcLine + breakNote + '</div></div>' +
        '<div class="lp-benefits"><span class="lp-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-check"/></svg>即时解锁</span><span class="lp-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-check"/></svg>安全支付</span><span class="lp-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-check"/></svg>未对接可退</span></div>' +
        '<div class="lp-foot"><div class="lp-social">' + socialText + '</div><div class="lp-trust"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-shield"/></svg>安全加密</div></div>' +
      '</div></div>';
  }
  /* ---- 投递引导区 (企业招聘详情 · 替代付费墙) ---- */
  function applyHtml(rec) {
    return '<div class="apply-area" id="apply-area">' +
      '<div class="aa-head">' +
        '<div class="aa-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg></div>' +
        '<div class="aa-text"><div class="aa-title">投递简历后可查看联系方式</div><div class="aa-subtitle">为保护双方隐私，企业确认感兴趣后由平台对接</div></div>' +
      '</div>' +
      '<div class="aa-steps">' +
        '<div class="aa-step"><div class="aa-step-num">1</div><div class="aa-step-text">填写基本信息与证书情况</div></div>' +
        '<div class="aa-step-arrow"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></div>' +
        '<div class="aa-step"><div class="aa-step-num">2</div><div class="aa-step-text">企业24小时内查看并反馈</div></div>' +
        '<div class="aa-step-arrow"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></div>' +
        '<div class="aa-step"><div class="aa-step-num">3</div><div class="aa-step-text">双方感兴趣后平台对接</div></div>' +
      '</div>' +
      '<div class="aa-trust"><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>平台担保</span><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>隐私保护</span><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>免费投递</span></div>' +
    '</div>';
  }
  function actionbarHtml(cta) {
    var bookmark = '<button class="dab-icon" data-act="fav"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-fav"/></svg></button>';
    var share = '<button class="dab-icon" data-act="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-share"/></svg></button>';
    var ctaBtn = '<button class="dab-cta" id="cta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' + cta + '</button>';
    return bookmark + share + ctaBtn;
  }
  /* [S0 §2.7] 错误 / 404 / 网络失败：统一 .st-error 区块（墨色重试主按钮 + 幽灵返回） */
  function notFoundHtml() {
    return '<div class="st-block st-error">' +
      '<div class="st-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg></div>' +
      '<div class="st-title">页面不存在</div>' +
      '<div class="st-desc">该信息可能已下架，或链接地址有误</div>' +
      '<div class="st-actions">' +
        '<button type="button" class="st-primary" onclick="location.reload()">重试</button>' +
        '<button type="button" class="btn btn-ghost" onclick="history.back()">返回</button>' +
      '</div>' +
    '</div>';
  }

  /* [S0 §2] 状态区块图标（内联，不依赖 sprite 加载顺序） */
  var ST_ICON = {
    reviewing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    rejected: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>'
  };
  /* [S0 §2] 渲染状态区块并隐藏底部操作栏（只读，不进入渲染器分发） */
  function renderStatusBlock(cls, icon, title, desc, actionsHtml) {
    var nt = document.getElementById('nav-title'); if (nt) nt.textContent = '提示';
    var ab = document.getElementById('actionbar'); if (ab) ab.style.display = 'none';
    var box = document.querySelector('.scroll');
    if (box) box.innerHTML =
      '<div class="st-block ' + cls + '">' +
        '<div class="st-icon">' + icon + '</div>' +
        '<div class="st-title">' + title + '</div>' +
        (desc ? '<div class="st-desc">' + desc + '</div>' : '') +
        (actionsHtml ? '<div class="st-actions">' + actionsHtml + '</div>' : '') +
      '</div>';
  }
  var BACK_ACTION = '<button type="button" class="btn btn-ghost" onclick="history.back()">返回</button>';
  /* ---- 组装 + 交互 ---- */
  /* UX-FIX：企业认证卡按本条发布方解析，避免张冠李戴到示例企业 c-znzjs。
     - franchise(资质招商)/trade(建企买卖)：本条即标的企业本体，用本条自报企业名覆盖代发机构；
     - talent(个人求职)：由 talentCertHtml 渲染个人卡，不复用企业认证模板。 */
  function resolveCertCompany(rec) {
    var base = MOCK.companyById(rec.companyId) || {};
    if (rec.bizKey === 'franchise' && rec.name) {
      return Object.assign({}, base, { name: rec.name, short: rec.short || rec.name, industry: rec.qualCategory || rec.qualType || '建筑施工', regCapital: rec.capital || base.regCapital, founded: rec.founded || base.founded });
    }
    if (rec.bizKey === 'trade' && (rec.maskedName || rec.title)) {
      var nm = rec.maskedName || rec.title;
      return Object.assign({}, base, { name: nm, short: nm.slice(0, 6), industry: rec.sub || '股权转让' });
    }
    return base;
  }
  function talentCertHtml(rec, locked) {
    /* [付费墙 M4] 兜底禁止 masked||raw 无锁回退：未解锁时真实姓名 Lock.full 模糊，已解锁/有 masked 时按原逻辑 */
    var nm = locked ? Lock.full(rec.name || '', true) : (rec.nameMasked || rec.name || '持证人才');
    var meta = [rec.certLevel, rec.certMajor].filter(Boolean).join(' · ');
    var certPack = rec.certPack || [];
    var regStatus = rec.registerStatus || {};
    var ss = rec.socialSecurity || {};
    // 人才专属维度
    var dims = [
      { k: '证书核验', v: rec.verified ? '已核验' : '待核验', s: rec.verified ? 95 : 40 },
      { k: '注册状态', v: (regStatus.status || '未知').substring(0, 6), s: regStatus.status ? 90 : 50 },
      { k: '社保唯一', v: ss.uniqueSocial ? '唯一社保' : '非唯一', s: ss.uniqueSocial ? 95 : 60 },
      { k: '从业年限', v: (rec.experience || rec.workYears || '—'), s: Math.min(100, (rec.experienceNum || 5) * 8) }
    ];
    // Tab 栏
    var tabs = '<div class="cert-tabs">' +
      '<button class="cert-tab active" data-panel="overview"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>认证概览</button>' +
      '<button class="cert-tab" data-panel="certs"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>证书清单</button>' +
      '<button class="cert-tab" data-panel="reg"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>注册社保</button>' +
    '</div>';
    // 状态摘要
    var summary = '<div class="cert-summary">' +
      '<span class="cert-summary-item cs-highlight"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>持证 <span class="cs-num">' + certPack.length + '</span> 本</span>' +
      '<span class="cert-summary-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>' + (rec.certType || rec.sub || '执业资格') + '</span>' +
      '<span class="cert-summary-item' + (ss.uniqueSocial ? ' cs-highlight' : '') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>' + (ss.uniqueSocial ? '唯一社保' : '社保在缴') + '</span>' +
      '<span class="cert-summary-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' + (rec.experience || rec.workYears || '—') + '</span>' +
    '</div>';
    // 概览维度
    var overviewDims = '<div class="cert-overview-dims">' +
      dims.map(function (d) {
        return '<div class="cert-dim"><div class="cert-dim-top"><span class="cert-dim-name">' + d.k + '</span><span class="cert-dim-val">' + d.v + '</span></div>' +
          '<div class="cert-dim-bar"><div class="cert-dim-fill" style="width:' + d.s + '%"></div></div></div>';
      }).join('') + '</div>';
    // 证书清单
    var certList = '<div class="cert-cert-list">' +
      certPack.map(function (ct) {
        var _lv2 = ct.certLevel || '';
        var _dup2 = (_lv2 === '一级' || _lv2 === '二级' || _lv2 === '中级' || _lv2 === '高级') && ct.certType && ct.certType.indexOf(_lv2) === 0;
        var label = ct.certType + (_lv2 && _lv2 !== '不分等级' && _lv2 !== '—' && !_dup2 ? '·' + _lv2 : '');
        return '<div class="cert-cert-item"><span class="cci-icon">✓</span><span class="cci-name">' + label + (ct.certMajor && ct.certMajor !== '—' ? '（' + ct.certMajor + '）' : '') + '</span><span class="cci-date">' + (ct.issueDate || '') + '</span></div>';
      }).join('') + '</div>';
    // 注册与社保
    var regHtml = '<div style="display:flex;flex-direction:column;gap:10px;">' +
      '<div style="padding:10px 12px;border-radius:8px;background:var(--bg-card-2);border:0.5px solid var(--line);">' +
        '<div style="font-size:10px;font-weight:700;color:var(--primary-dim);margin-bottom:6px;letter-spacing:0.03em;">注册状态</div>' +
        '<div style="font-size:10px;color:var(--text-2);line-height:1.6;">' +
          '<div>状态：' + (regStatus.status || '—') + '</div>' +
          '<div>注册单位：' + (locked ? Lock.full(regStatus.registerUnit || '', true) : (regStatus.registerUnitMasked || regStatus.registerUnit || '—')) + '</div>' +
          '<div>注册专业：' + (regStatus.registerMajor || '—') + '</div>' +
          '<div>有效期至：' + (regStatus.expireDate || '—') + '</div>' +
        '</div></div>' +
      '<div style="padding:10px 12px;border-radius:8px;background:rgba(127,212,168,0.06);border:0.5px solid rgba(127,212,168,0.15);">' +
        '<div style="font-size:10px;font-weight:700;color:var(--success);margin-bottom:6px;letter-spacing:0.03em;">社保状态</div>' +
        '<div style="font-size:10px;color:var(--text-2);line-height:1.6;">' +
          '<div>状态：' + (ss.status || '—') + '</div>' +
          '<div>缴纳单位：' + (locked ? Lock.full(ss.payUnit || '', true) : (ss.payUnitMasked || ss.payUnit || '—')) + '</div>' +
          '<div>唯一社保：' + (ss.uniqueSocial ? '是 ✓' : '否') + '</div>' +
          '<div>最近缴纳：' + (ss.lastPayMonth || '—') + '</div>' +
        '</div></div>' +
    '</div>';
    // 头部（名称可点击 → 个人主页）
    var header = '<div class="cert-header">' +
      '<div class="cert-badge-wrap"><div class="cert-seal">' + UI.icon('award', '') + '</div>' +
        '<div class="cert-badge-text"><div class="cert-badge-title"><span class="cert-name-link" data-home-url="../personal/index.html?id=' + rec.id + '" style="cursor:pointer;">' + (locked ? nm : UI.esc(nm)) +
          '<svg class="verified-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg></span></div>' +
        '<div class="cert-badge-sub">个人持证人才 · 简历材料平台内留存</div>' +
        '<div class="cert-badge-meta">' + UI.esc(meta || rec.title || '') + '</div></div></div>' +
      /* AI 匹配度已下线（无 AI 分析数据源）：移除证书卡「匹配度 X%」分数，仅保留资质等级徽章 */
      '<div class="cert-score">' +
        '<div class="cert-score-grade" style="background:var(--primary-soft);border-color:var(--accent-line);color:var(--primary);">✦ ' + (rec.certLevel || '持证') + '</div></div>' +
    '</div>';
    // 底部
    var footer = '<div class="cert-footer">' +
      '<div class="cert-verify">' + UI.icon('shield', '') + (rec.certVerified || '材料平台内留存') + '</div>' +
      '<div class="cert-id">' + (rec.certNo ? '证书 ' + (locked ? Lock.full(rec.certNo, true) : rec.certNo) : '') + '</div>' +
    '</div>';
    return '<div class="cert-card cert-card--compact">' + header + tabs +
      '<div class="cert-panels">' +
        '<div class="cert-panel active" data-panel="overview">' + summary + overviewDims + '</div>' +
        '<div class="cert-panel" data-panel="certs">' + certList + '</div>' +
        '<div class="cert-panel" data-panel="reg">' + regHtml + '</div>' +
      '</div>' + footer + '</div>';
  }
  /* ================= 简要类（brief）：一句话 + AI 分析 + 简版账号 + 就近打码 ================= */
  /* 简要类判定：detailLevel=brief 且无完整详情子对象（存量详细形态数据保留完整展示） */
  /* [分片X P0-06] talent 丰富块识别：命中任一 rich 键即走 talentBody，不再被 briefTemplate 跳过 */
  function talentRich(rec) {
    if (!rec) return false;
    return !!(rec.registerStatus || rec.socialSecurity || rec.expectedSalary ||
      rec.education || rec.experience || rec.expectedPosition ||
      rec.workArea || rec.arrivalTime || rec.certPack);
  }
  /* [分片X P0-02] typeKey → 专业渲染器解析；brief 类型返回 null（交由 briefTemplate） */
  function resolveRendererByType(typeKey, bt) {
    switch (typeKey) {
      case 'material-supply': return bt.material;
      case 'labor-supply': return bt.labor;
      case 'equipment-supply': return bt.equipment;
      case 'transport-supply': return bt.transport;
      case 'franchise-supply': return bt.franchise;
      case 'investment-supply': return bt.investment;
      case 'trade-supply': return bt.trade;
      case 'personnel-demand': return bt.personnel;
      case 'agency-supply': return bt.agency;
      default: return null; /* 8 类 brief → briefTemplate */
    }
  }
  function isBriefSimple(rec) {
    if (!rec || rec.detailLevel !== 'brief') return false;
    /* 详细负载信号：嵌套详情子对象，或顶层遗留键值参数表(fields)。
       命中任一即不按简版模板渲染，交由对应专业渲染器；简要类种子已在数据层剥离 fields。 */
    var detailKeys = ['mat', 'labor', 'equip', 'transport', 'fc', 'tradeDetail', 'agencyDetail', 'personnelDetail', 'talentDetail', 'fields'];
    for (var i = 0; i < detailKeys.length; i++) if (rec[detailKeys[i]]) return false;
    return true;
  }
  function briefAccountHtml(rec, c) {
    var locked = !UnlockStore.isUnlocked(rec);
    var pub = null;
    try { pub = (window.DataBus && DataBus.byId) ? DataBus.byId(rec.publisher) : null; } catch (ePub) { pub = null; }
    /* 企业判定以记录自身 company 字段为准：档案查询未匹配会回退首条企业，不能据此把个人主体误判为企业 */
    var _isOrg = !!rec.company;
    var name = rec.company || (rec.contact && rec.contact.name) || (pub && pub.name) || rec.publisherName || '发布方';
    /* 认证标识按真实证据取值：企业需记录 verified 或档案企业认证通过；个人需档案实名通过；
       证据不足时给中性标签，不主张“认证/实名”，避免无据标识 */
    var entOk = !!(rec.verified || (pub && pub.auth && pub.auth.enterprise && pub.auth.enterprise.ok));
    var realOk = !!(pub && pub.auth && pub.auth.realname && pub.auth.realname.ok);
    var verified = _isOrg ? entOk : realOk;
    var flag = _isOrg ? (entOk ? '企业认证' : '企业主体 · 待认证') : (realOk ? '个人 · 已实名' : '个人发布');
    var phoneFull = (rec.contact && rec.contact.phone) || rec.phone || '';
    var wechatFull = (rec.contact && rec.contact.wechat) || rec.wechat || '';
    /* [掩码优化 G2] 未解锁发布主体就近打码：企业主体走企业名掩码，个人主体走姓名掩码；解锁原地还原 */
    var nameHtml = _isOrg ? UI.pwpCompany(name, locked) : namePartial(name, locked);
    var avatarChar = String(name || '发').charAt(0);
    /* 渠道行：渠道图标 + 标签/值 + 动作按钮 */
    function channelRow(type, label, value, action) {
      return '<div class="ba-row">' +
        '<span class="ba-ic">' + (_ccIcons[type] || _ccIcons.copy) + '</span>' +
        '<span class="ba-meta"><span class="ba-label">' + label + '</span><span class="ba-value">' + value + '</span></span>' +
        action + '</div>';
    }
    /* C片 G-P5 配套：contact 为空（账号档案未带电话/微信）时隐藏对应行，不留空白占位、不写假号码 */
    var rows = '';
    if (phoneFull) rows += channelRow('phone', '联系电话', Lock.partial(phoneFull, locked), ccAction('phone', phoneFull, locked));
    if (wechatFull) rows += channelRow('copy', '微信号', Lock.full(wechatFull, locked), ccAction('copy', wechatFull, locked));
    var badge = verified
      ? '<span class="cc-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><use href="#i-check"/></svg>' + flag + '</span>'
      : '';
    var subHtml = verified ? '' : '<div class="cc-sub">' + flag + '</div>';
    /* 解锁条只列本条实际存在的联系方式/附件；无任何渠道时不渲染解锁条，避免暗示不存在的信息 */
    var _ch = [];
    if (phoneFull) _ch.push('电话');
    if (wechatFull) _ch.push('微信');
    if (rec.files && rec.files.length) _ch.push('完整文件');
    else if (rec.file) _ch.push('完整文件');
    var _strip = _ch.length ? Lock.inline(locked, '解锁与对方沟通权限', _ch.join(' · '), unlockCreditText(rec)) : '';
    return '<div class="contact-card brief-account">' +
      '<div class="cc-head">' +
        '<div class="cc-avatar">' + avatarChar + '</div>' +
        '<div class="cc-id"><div class="cc-name">' + nameHtml + '</div>' + subHtml + '</div>' +
        badge +
      '</div>' +
      '<div class="cc-list ba-list">' + rows + '</div>' + _strip +
      '</div>';
  }
  function briefTemplate(rec) {
    var t0 = byType[rec.bizKey] || byType.material;
    return {
      label: t0.label, verified: '已认证', inlineLock: true,
      ctaText: function (r, unlocked) {
        if (r.bizKey === 'investment' || r.typeKey === 'investment-demand') return unlocked ? '联系融资方' : '解锁联系方式';
        return unlocked ? '查看联系方式' : '解锁联系方式';
      },
      hero: function (r, c) {
        var d = dirTag(r.type || r.dir);
        var base = dHero({ tag: d.txt + ' · ' + (r.cat || t0.label), verifiedHint: (r.verified ? '已认证' : ''), title: r.title, price: heroPrice(r), unit: r.unit, priceUnit: r.priceUnit, locked: !UnlockStore.isUnlocked(r), meta: matchMeta(r) });
        var ai = r.aiAnalysis || {};
        var chips = (ai.tags || []).slice(0, 5).map(function (x) { return cfgText(x.k) + ' ' + cfgText(x.v); });
        if (r.expectReturn && r.expectReturn.stable && r.expectReturn.growth) {
          var _hr = r.expectReturn.horizon ? r.expectReturn.horizon + ' ' : '';
          chips.push('预计回报 稳健 ' + _hr + r.expectReturn.stable + ' / 进取 ' + _hr + r.expectReturn.growth);
        }
        /* AI 匹配数量已随匹配度一并下线（无 AI 分析数据源），不再展示「匹配 N 位」 */
        return base + (chips.length ? '<div class="hero-grade"><span class="hg-label">结构化速览</span><div class="hg-list">' +
          chips.map(function (x) { return '<span class="tag tag-gold">' + x + '</span>'; }).join('') + '</div></div>' : '');
      },
      sections: function (r, c) {
        var locked = !UnlockStore.isUnlocked(r);
        var h = '';
        /* 简要类不展示信息要点表：结构化信息仅以 Hero「结构化速览」标签呈现；
           城市/预算/数量/工期等若无对应结构化字段，不补空行或占位，避免无据要点 */
        var _introB = introText(r);
        if (_introB) h += sec('信息说明', '<div class="ds-text">' + sanitizeInline(_introB, locked, { selfName: selfNameOf(r, c) }) + '</div>');
        /* 简要类不渲染顶层 fields 键值参数表：结构化参数只保留在详细类专业渲染器；
           简要记录的必要信息已并入一句话描述（信息说明）。 */
        var _hasFile = (r.files && r.files.length) || !!r.file;
        if (_hasFile) {
          /* C片 01§4①：files[].summary 文件摘要文本公开可见，逐文件渲染（无摘要的文件只显示名称，不补假说明） */
          var fileSummaries = (r.files || []).filter(function (f) { return f.summary; }).map(function (f) {
            return '<div class="ds-text" style="margin-top:6px;color:var(--text-2);">' + cfgText(f.name) + '：' + cfgText(f.summary) + '</div>';
          }).join('');
          h += attachFilesSec(r, locked);
          if (fileSummaries) h += sec('文件摘要', fileSummaries);
        }
        return h;
      },
      lockRows: function () { return []; },
      unlockItems: function (r) { return (r && (r.bizKey === 'investment' || r.typeKey === 'investment-demand')) ? ['完整联系电话', '微信号', '融资方资质与资金证明', '精确对接地址'] : ['完整联系电话 / 微信', '提交文件全文', '发布方账号信息']; }
    };
  }
  /* [需求确认] 「同类X推荐」卡片滚动点亮动效：
     JS 初始化后给 .rel-list 加 .is-dim → 卡片默认半透明(0.45)；卡片中心越过滚动容器视口中线后
     点亮(is-lit)并保持；未越过的仍半透明；滚动至视口内全为推荐卡时全部恢复正常，动效自然结束。
     监听实际滚动容器（.scroll 详情页 / 预览抽屉滚动区），rAF 节流；JS 缺失时不降级可读性。 */
  function initRecommendDim() {
    var body = document.getElementById('body');
    var list = body ? body.querySelector('.rel-list') : null;
    if (!list) return;
    var cards = Array.prototype.slice.call(list.querySelectorAll('.job-card'));
    if (!cards.length) return;
    /* 最近的可滚动祖先：详情页为 .scroll，发布预览为 sheet-body 等滚动区；兜底 .scroll / documentElement */
    var box = null;
    var node = list.parentElement;
    while (node && node !== document.documentElement && node !== document.body) {
      var cs = window.getComputedStyle ? getComputedStyle(node) : null;
      if (cs && /(auto|scroll|overlay)/.test(cs.overflowY)) { box = node; break; }
      node = node.parentElement;
    }
    if (!box) box = document.querySelector('.scroll') || document.documentElement;
    var ticking = false;
    function lit() {
      ticking = false;
      /* 到底部（视口内已全为推荐卡）→ 全部点亮，动效自然结束 */
      var atBottom = box.scrollHeight - box.scrollTop - box.clientHeight <= 2;
      var mid = box.getBoundingClientRect().top + box.clientHeight / 2;
      for (var i = 0; i < cards.length; i++) {
        var r = cards[i].getBoundingClientRect();
        cards[i].classList.toggle('is-lit', atBottom || (r.top + r.height / 2) <= mid);
      }
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      if (window.requestAnimationFrame) requestAnimationFrame(lit); else lit();
    }
    list.classList.add('is-dim');
    box.addEventListener('scroll', onScroll, { passive: true });
    lit();
  }

  function attach(rec) {

    /* 隐私护栏：人才条目的可见性判定，早于状态门与渲染器分发，
       覆盖「列表点进来」与「详情直达 URL」两条路径。
       屏蔽企业 / 简历未公开 / 仅认证企业可见 → 按下架处理，不泄露任何字段。 */
    if (rec && rec.bizKey === 'talent' && window.PrivacyGuard && PrivacyGuard.checkTalent) {
      var _pv = null;
      try { _pv = PrivacyGuard.checkTalent(rec); } catch (ePv) { _pv = null; }
      if (_pv && _pv.hidden) {
        if (_pv.reason === 'blocked') {
          renderStatusBlock('st-off', ST_ICON.off, '该简历暂不可查看', '发布者对该企业设置了隐私屏蔽，仅展示已公开的信息', BACK_ACTION);
        } else {
          renderStatusBlock('st-off', ST_ICON.off, '该简历已停止公开', '发布者已关闭简历公开，暂不可查看', BACK_ACTION);
        }
        return;
      }
    }

    /* [S0 §2.3/2.4/2.5] 状态门：rejected / off / pending_review 只读预览，直接渲染 S0 状态区块，
       不进入 16 类渲染器分发，不动解锁/冻结/actionbar 行为。 */
    var _st = rec && rec.status;
    if (_st === 'rejected' || _st === 'off' || _st === 'pending_review') {
      var _me = null;
      try { _me = (window.DataBus && DataBus.current) ? DataBus.current() : null; } catch (eMe) { _me = null; }
      var _isOwner = false;
      if (_me) {
        var _cand = [rec.publisher, rec.publisherId, rec.owner, rec.publisherName].map(String);
        var _mine = [_me.id, _me.account, _me.name, _me.mobile || _me.phone].filter(Boolean).map(String);
        _isOwner = _cand.some(function (c) { return c && _mine.indexOf(c) >= 0; });
      }
      if (_st === 'rejected') {
        var _note = rec.rejectNote || rec.note || '平台审核未通过，可修改后重新提交';
        renderStatusBlock('st-rejected', ST_ICON.rejected, '内容未通过审核', cfgText(_note), BACK_ACTION);
        return;
      }
      if (_st === 'off') {
        renderStatusBlock('st-off', ST_ICON.off, '该信息已下架', '内容已被发布者或平台下架，暂不可查看', BACK_ACTION);
        return;
      }
      /* pending_review：本人只读预览；非本人不可见（按下架处理） */
      if (_isOwner) {
        renderStatusBlock('st-reviewing', ST_ICON.reviewing, '审核中', '发布者本人可见，审核通过后对公开展示', BACK_ACTION);
      } else {
        renderStatusBlock('st-off', ST_ICON.off, '该信息已下架', '内容已被发布者或平台下架，暂不可查看', BACK_ACTION);
      }
      return;
    }

    /* 图文内容：有内容组时，内容组承担分区图文；顶部简介纯文本位(intro/desc/detail)独立保留展示。
       仅清空旧 Markdown 长文(descMd)与 CB 正文汇总(description)，避免与图文详情重复；原记录不被改写。 */
    var _cbList = contentBlocksOf(rec);
    if (Array.isArray(rec.contentBlocks) && rec.contentBlocks.length && _cbList.length) {
      rec = Object.assign({}, rec, { contentBlocks: _cbList, descMd: '', description: '' });
    }

    /* [分片X P0-02] 分发：优先 resolveType(rec).typeKey → 专业渲染器；回退旧 bizKey；
       resolveType 为 null 的 legacy 记录（f1/f2/t1-t6/p1 等）继续走旧 bizKey 渲染器，不直接空态。 */
    var resolved = (window.DataBus && DataBus.resolveType) ? DataBus.resolveType(rec) : null;
    var t = null;
    if (resolved) t = resolveRendererByType(resolved.typeKey, byType);
    if (!t) t = byType[rec.bizKey];
    /* 简要类（无完整详情子对象）→ 简版模板：AI 分析 + 一句话 + 简版账号 + 就近打码；
       talent rich 块优先走 talentBody（P0-06），不被 briefTemplate 覆盖。 */
    var briefMode = isBriefSimple(rec);
    var skipBrief = (rec.bizKey === 'talent' && talentRich(rec));
    if (briefMode && !skipBrief) t = briefTemplate(rec);
    if (!t) {
      /* P0：bizKey 异常时不张冠李戴到其他类别（历史上会错误回退到材料详情），直接空状态 */
      var ntNf = document.getElementById('nav-title'); if (ntNf) ntNf.textContent = '内容不存在';
      var abNf = document.getElementById('actionbar'); if (abNf) abNf.style.display = 'none';
      var bxNf = document.querySelector('.scroll'); if (bxNf) bxNf.innerHTML = notFoundHtml();
      return;
    }
    /* 人才详情：派生求职状态（数据层未定义时按索引/到岗时间推断） */
    if (rec.bizKey === 'talent' && !rec.jobStatus) {
      var talentIdx = (MOCK.talents || []).findIndex(function (x) { return x.id === rec.id; });
      var statuses = ['在职·考虑机会', '离职·立即到岗', '在职·考虑机会', '在职·暂不考虑', '离职·立即到岗', '在职·考虑机会'];
      rec.jobStatus = talentIdx >= 0 ? statuses[talentIdx % statuses.length] : '在职·考虑机会';
    }
    var c = resolveCertCompany(rec);
    var $ = function (id) { return document.getElementById(id); };
    DETAIL._currentRec = rec;
    /* P0：从持久化恢复解锁态，并由 .phone.is-unlocked 驱动全页就近打码去码 */
    var unlocked = UnlockStore.isUnlocked(rec);
    /* 定价重构：是否已达系统解锁上限（达限整条下架，不再提供解锁入口） */
    var offlineReached = UnlockCounter.isReached(rec);
    var phoneEl = document.querySelector('.phone');
    if (phoneEl) phoneEl.classList.toggle('is-unlocked', !!unlocked);
    if ($('nav-title')) $('nav-title').textContent = t.label;
    if ($('hero')) $('hero').innerHTML = t.hero(rec, c);
    /* 顶部电商价格卡（仅母版 App；mp 副本无此容器，__mpEnv 再做双保险） */
    if (!window.__mpEnv && $('topPriceCard')) {
      var upTpc = unlockPriceOf(rec);
      var tpc = tpcCardHtml(rec, upTpc, unlocked);
      $('topPriceCard').innerHTML = tpc.html;
      if (tpc.promo && typeof PromoCard !== 'undefined' && PromoCard.mount) {
        var tpcPromoRoot = $('topPriceCard').querySelector('[data-promo-root]');
        if (tpcPromoRoot) {
          PromoCard.mount(tpcPromoRoot, {
            remain: PromoCard.remain, original: tpc.promo.original,
            regular: tpc.promo.regular, cost: tpc.promo.cost, mode: 'cash',
            cashCost: tpc.promo.cashCost, cashRegular: tpc.promo.cashRegular
          });
        }
      }
    }
    /* [分片X P1-06/P2-05] Hero 后处理：subCate 副标题、有效期角标
       图片统一走下方「图文详情」的内容组，不再保留独立的图片画廊 */
    try {
      var heroEl = $('hero');
      if (heroEl) {
        var heroBadges = '';
        if (rec.subCate) heroBadges += '<span class="dh-subcate">' + cfgText(rec.subCate) + '</span>';
        /* 简要类只有 TTL 配置（expireDays）、无真实到期时间戳，不再展示“剩余 N 天”角标，避免误导 */
        if (!briefMode && rec.expireDays) heroBadges += '<span class="dh-badge dh-badge--expire">有效期剩余 ' + cfgText(rec.expireDays) + ' 天</span>';
        if (heroBadges) {
          var dhTag = heroEl.querySelector('.dh-tag');
          if (dhTag) dhTag.insertAdjacentHTML('afterend', '<div class="dh-badges">' + heroBadges + '</div>');
        }
      }
    } catch (eHero) {}
    var certHtml = '';
    if ($('cert')) {
      var home = (rec.bizKey === 'talent' || rec.bizKey === 'franchise' || rec.bizKey === 'trade') ? null : ('../company/index.html?id=' + c.id);
      var isAgency = rec.bizKey === 'agency';
      /* [解除遮挡·qualification] 资质招商企业详情的平台认证卡：企业名与认证档案公开明文，不再打码/解锁胶囊；其他品类维持付费墙 */
      var certLocked = !unlocked;
      if (rec.type === 'qualification') certLocked = false;
      /* 简要类：账号信息用简版组件（基础认证标识 + 联系方式），不渲染企业完整认证卡 */
      certHtml = briefMode ? briefAccountHtml(rec, c)
        : (rec.bizKey === 'talent' ? talentCertHtml(rec, !unlocked) : UI.certCard(c, { home: home, compact: true, goldV: isAgency, locked: certLocked }));
      // V4.0: 认证卡已改为页内 Tab 结构，无需弹窗点击事件
      // V4.1: 认证卡位移至「用户提交信息（业务正文）」与「平台信息（平台保障）」之间
      $('cert').style.display = 'none';
    }
    /* [分片X P0-03/P0-04] 需求态专属小节：trade-demand 挂收购意向说明 + openDelegate=1 出口；
       franchise-demand 提供配对出口提示。纯展示与出口，不新增费用副作用。 */
    var __demandExtras = '';
    if (resolved && resolved.typeKey === 'trade-demand') {
      __demandExtras = sec('收购意向说明',
        '<div class="ds-text">本项为收购方发布的收购 / 控股建筑企业意向登记，不构成要约。解锁后可查看发布方联系方式并与转让经纪对接；平台仅提供撮合与信息核验，不参与具体交易。</div>' +
        '<a class="demand-export-btn" href="../trade/index.html?openDelegate=1">联系转让经纪 · 了解收购流程</a>');
    } else if (resolved && resolved.typeKey === 'franchise-demand') {
      __demandExtras = sec('合作模式说明',
        '<div class="ds-text">本项为个人/项目方的项目合作意向，平台按区域与资质等级撮合匹配，对接前请核实对方主体资质与合同条款。</div>' +
        '<a class="demand-export-btn" href="../franchise/index.html">查看可合作招商方</a>');
    }
    var __bodyHtml = contentBlocksSec(rec, (resolved && resolved.typeKey) || rec.bizKey) + __demandExtras + (briefMode ? '' : tagsSec(rec)) + t.sections(rec, c) + certHtml + reviewSec(rec, c) + guaranteeSec(rec) + relatedSec(rec) + investDisclaimerHtml(rec);
    if ($('body')) $('body').innerHTML = __bodyHtml;
    /* [需求确认] 同类推荐卡片滚动点亮：渲染完成后初始化默认半透明 + 视口中线点亮 */
    initRecommendDim();
    initReviewSection();
    /* [FIX HOME-NAV] 认证卡名称跳转主页：homeUrl 生成的是相对根路径，在详情页 base(pages/supply/) 下会解析错误，
       统一重写为相对本页的正确路径（c- → ../company/，其他 → ../personal/） */
    try {
      var _bodyZone = $('body');
      if (_bodyZone) {
        _bodyZone.querySelectorAll('.cert-name-link, .ca-name-link').forEach(function (lnk) {
          var _u = lnk.getAttribute('data-home-url') || '';
          var _m = /[?&]id=([^&]+)/.exec(_u);
          if (!_m) return;
          var _id = decodeURIComponent(_m[1]);
          lnk.setAttribute('data-home-url', (_id.indexOf('c-') === 0 ? '../company/' : '../personal/') + 'index.html?id=' + _id);
        });
      }
    } catch (e) {}
    if ($('lock')) {
      /* 达解锁上限：整条已下架，锁区以下线提示替代付费墙 */
      if (offlineReached && !unlocked) {
        $('lock').innerHTML = '<div class="lock-area lock-gate" id="lock-area">' +
          '<div class="la-head"><div class="la-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg>线索已下线</div></div>' +
          '<div class="la-body"><div style="padding:4px 0;color:var(--text-3);font-size:13px;line-height:1.7;">该线索已达解锁上限，内容已自动下线，暂不可查看联系方式。</div></div></div>';
      } else {
        /* [FIX E1-06] applyHtml 仅招聘类(personnel/talent)渲染，其余 7 类不渲染，避免遮挡解锁 CTA */
        var _RECRUIT_BIZ = { personnel: 1, talent: 1 };
        if (_RECRUIT_BIZ[rec.bizKey]) {
          $('lock').innerHTML = applyHtml(rec);
        } else if (t.inlineLock) {
          /* 就近打码类：联系方式已嵌入信息卡，页面不再出现底部集中锁定区 */
          $('lock').innerHTML = '';
        } else {
          $('lock').innerHTML = lockHtml(t.lockRows(rec, c), rec);
        }
      }
    }
    /* P0：已解锁（含刷新后从持久化恢复）时，初始化即展开集中锁定区，保证已解锁用户看到明文 */
    if (unlocked) {
      var __la = $('lock-area');
      if (__la) {
        __la.classList.add('unlocked');
        var __lb = __la.querySelector('.la-body');
        if (__lb) { __lb.style.transition = 'none'; __lb.style.maxHeight = Math.max(__lb.scrollHeight, 200) + 'px'; __lb.style.opacity = '1'; __lb.style.overflow = 'visible'; }
      }
    }
    var payw = MOCK.business.unlock;
    var up = unlockPriceOf(rec);
    var price = up.price.toLocaleString();
    /* 底部主按钮文案：付费/积分类对游客与未实名用户先做登录/实名引导；就近打码类未解锁显示「立即解锁 ¥XX」，解锁后切换为对接动作；免费留资/投递类沿用原 CTA */
    var gate = identityGate();
    var needGate = !unlocked && rec.bizKey !== 'personnel' && rec.bizKey !== 'agency';
    /* P1-1：游客主体全打码 —— 标题可见，主体参数/描述/联系方式全部遮罩 + 登录引导 CTA（无游客免费样例通路） */
    var isMatureGuest = !unlocked && gate.isGuest;
    if (isMatureGuest) {
      /* 顶部价格卡：游客态不泄露价格与计数，降级为登录占位 */
      if ($('topPriceCard')) {
        $('topPriceCard').innerHTML = '<div class="tpc-card tpc-guest"><div class="tpc-guest-price">登录后查看价格</div><div class="tpc-guest-sub">注册 / 登录即可解锁联系方式与报价</div></div>';
      }
      /* ① Hero 区：标题保留可见，预算/价格、位置/城市打码为"登录后查看" */
      if ($('hero')) {
        var priceRow = $('hero').querySelector('.dh-price-row');
        if (priceRow) priceRow.innerHTML = '<span class="dh-price" style="color:var(--text-3);">登录后查看</span>';
        var metaEl = $('hero').querySelector('.dh-meta');
        if (metaEl) {
          var metaItems = metaEl.querySelectorAll('.dh-meta-item');
          metaItems.forEach(function (mi) {
            if (mi.textContent.indexOf('浏览') < 0 && mi.textContent.indexOf('匹配') < 0) {
              mi.innerHTML = '<span style="color:var(--text-3);">登录后查看</span>';
            }
          });
        }
      }
      /* ② Body 区：整体模糊遮罩 + 登录引导 */
      if ($('body')) {
        var __mgBody = $('body');
        var __mgOrig = __mgBody.innerHTML;
        var __mgRegCredits = (((MOCK.business.credits || {}).rewards) || {}).register || 50;
        __mgBody.innerHTML =
          '<div style="position:relative;overflow:hidden;border-radius:12px;">' +
            '<div style="filter:blur(7px);-webkit-filter:blur(7px);pointer-events:none;user-select:none;-webkit-user-select:none;opacity:.5;transform:scale(1.02);">' + __mgOrig + '</div>' +
            '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:14px;padding:40px 24px 36px;text-align:center;background:linear-gradient(180deg,rgba(20,24,30,.62) 0%,rgba(20,24,30,.46) 42%,rgba(20,24,30,.55) 100%);border-radius:12px;">' +
              '<div style="width:54px;height:54px;border-radius:15px;background:rgba(201,164,92,.15);border:1px solid rgba(201,164,92,.3);display:flex;align-items:center;justify-content:center;">' +
                '<svg class="ic" style="width:24px;height:24px;color:var(--primary);"><use href="#i-lock"/></svg>' +
              '</div>' +
              '<div class="fw-700 fs-16" style="color:#F5F1E8;">登录后查看完整信息</div>' +
              '<div class="fs-12" style="color:rgba(245,241,232,.7);line-height:1.8;">预算 · 位置 · 联系方式 · 详细描述<br>等主体信息需登录后查看</div>' +
              '<button class="btn btn-primary" style="padding:10px 36px;font-size:14px;" onclick="location.href=\'../../pages/auth/login.html\'">登录 / 注册</button>' +
              '<div class="fs-11" style="color:rgba(245,241,232,.5);">注册即送 ' + __mgRegCredits + ' 积分</div>' +
            '</div>' +
          '</div>';
      }
      /* ③ Lock 区：隐藏底部解锁区（成熟期游客不可用任何解锁入口） */
      if ($('lock')) $('lock').style.display = 'none';
    }
    /* P1-3：personnel CTA 按身份状态前置提示，避免点击后才拦截 */
    function personnelCta() {
      try {
        if (gate.isGuest) return '登录后投递';
        if (window.DataBus && DataBus.canDeliverResume) {
          var r = DataBus.canDeliverResume(rec);
          if (r.can) return '立即投递';
          if (r.type === 'resume') return '完善简历后投递';
          if (r.type === 'unsupported') return '暂不支持投递';
          return '完成入驻后投递';
        }
      } catch (e) {}
      return '立即投递';
    }
    /* P1-3：personnel 始终走动态 CTA（isFree已解锁不等于可投递，需单独检查投递权限） */
    var ctaText = offlineReached
      ? '该线索已达解锁上限 · 已下架'
      : (rec.bizKey === 'personnel')
      ? personnelCta()
      : (unlocked
          ? (t.ctaText ? t.ctaText(rec, true) : (t.cta || '联系TA'))
          : (needGate && !gate.pass
              ? gate.label
              : (t.inlineLock ? (t.ctaLocked || payGoLabel(up)) : t.cta)));
    if ($('actionbar')) $('actionbar').innerHTML = actionbarHtml(ctaText);
    /* [FIX BM-043] 已解锁（含刷新恢复）时 CTA 立即变绿；并监听解锁事件实时切换底色
       [FIX] 只注册一次全局监听（读取 DETAIL._currentRec 当前记录）：
       预览复用 attach 反复调用，此前每次新增匿名监听会累积泄漏 */
    var __ctaEl = $('cta'); if (__ctaEl && unlocked) __ctaEl.classList.add('is-unlocked');
    if (!window.__ENGCHAIN_UNLOCK_CHANGED_BOUND) {
      window.__ENGCHAIN_UNLOCK_CHANGED_BOUND = true;
      window.addEventListener('engchain-unlock-changed', function () {
        var c = document.getElementById('cta');
        var cr = window.DETAIL && DETAIL._currentRec;
        if (c && cr) c.classList.toggle('is-unlocked', UnlockStore.isUnlocked(cr));
      });
    }
    /* [FIX BM-016] 向 FileDownload 注入解锁态校验：未解锁的打码文件禁止直接下载，唤起付费 Sheet */
    if (window.FileDownload) {
      window.FileDownload.checkUnlock = function () { return UnlockStore.isFree(rec) || UnlockStore.isUnlocked(rec); };
      window.FileDownload.onUnlockRequired = function () { tryUnlock(); };
      window.FileDownload.onView = function (rec) { if (rec && rec.name) DETAIL.viewPdf(rec.name); };
    }
    var origLine = up.tiered ? '<span style="font-size:13px;color:var(--text-3);text-decoration:line-through;margin-left:8px;">¥' + up.original + '</span>' : ''; /* 划线价人民币元（本变量未引用，保留备查） */

    /* ============================================================================
       V2.0 付费弹窗辅助函数：价值标签/核心卖点条/统一流程/信任背书/解锁清单
    ============================================================================ */
    /* SVG 图标内联（避免依赖 sprite 加载顺序） */
    var _IC = {
      doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
      phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
      shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>',
      clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
      check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="20 6 9 17 4 12"/></svg>',
      star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
      users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>',
      wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>',
      briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
      fileText: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>',
      building: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/></svg>'
    };
    /* V2.0: 核心卖点条（SVG图标+保障承诺） */
    function valueBarHtml(rec, up) {
      var bk = rec.bizKey;
      var items = [];
      if (up.mode === 'free') {
        items.push({ icon: _IC.check, text: '免费咨询' });
        items.push({ icon: _IC.shield, text: '材料平台内留存' });
        items.push({ icon: _IC.phone, text: '留资即开放联系方式' });
      } else {
        items.push({ icon: _IC.shield, text: '材料平台内留存' });
        items.push({ icon: _IC.wallet, text: '未对接可退' });
        items.push({ icon: _IC.clock, text: '即时解锁' });
      }
      var html = '<div class="us-value-bar">';
      items.forEach(function (it, i) {
        if (i > 0) html += '<span class="vb-sep"></span>';
        html += '<span class="vb-item">' + it.icon + it.text + '</span>';
      });
      html += '</div>';
      return html;
    }
    /* V2.1 解锁内容清单：资质招商升级为「价值清单卡」——每项给出价值说明，点击展开该项包含的具体内容 */
    var UNLOCK_ITEM_META = {
      '招商顾问完整电话与微信': { desc: '直连招商经理 · 跳过转接', detail: '含招商经理手机号、微信号与职务，解锁后可直接拨打或一键复制。' },
      '总部 / 对接详细地址': { desc: '总部与区域对接点', detail: '含总部办公地址、区域对接人地址与门牌号，解锁后可一键导航。' },
      '一对一加盟方案与费用测算': { desc: '按区域与资质定制', detail: '结合所选区域剩余名额、资质等级与人员配置，给出加盟费 / 管理费测算与分成方案。' },
      '加盟手册与合同模板': { desc: '授权书 · 协议模板', detail: '含分公司加盟手册、资质授权书与合作协议模板，解锁后可下载留档。' },
      /* 简要类资质招商（B-FD-*）的 3 项通用清单，同样给出价值说明，避免重复的空话描述 */
      '完整联系电话 / 微信': { desc: '直连发布方本人 · 跳过转接', detail: '含发布方手机号与微信号，解锁后可直接拨打、一键复制，无需再加好友验证。' },
      '提交文件全文': { desc: '资质 / 业绩原件', detail: '含提交的资质证书、业绩合同与检测文件全文，可在线预览并下载留档。' },
      '发布方账号信息': { desc: '主体与认证状态', detail: '含发布方账号名称、实名主体与认证状态，便于核对身份后再决定对接。' }
    };
    /* [需求确认] 解锁内容清单：直接展开显示（移除折叠/展开箭头与点击切换）；
       [V2.1] 资质招商改为价值清单卡：行内“名称 + 价值说明”常显，点击行展开“包含什么”，不隐藏关键信息 */
    function unlockListHtml(rec, t, lockRows) {
      var itemNames = (t.inlineLock && t.unlockItems) ? t.unlockItems(rec) : lockRows.map(function (x) { return x.k; });
      if (!itemNames || !itemNames.length) return '';
      if (rec.bizKey !== 'franchise') {
        /* 其他品类维持既有胶囊清单，视觉效果与交互零回归 */
        var chipsHtml = itemNames.map(function (name) {
          return '<span class="us-unlock-item">' + _IC.check + name + '</span>';
        }).join('');
        return '<div class="us-section us-unlock-section">' +
          '<div class="section-title">' + _IC.fileText + '解锁内容清单（' + itemNames.length + '项）</div>' +
          '<div class="us-unlock-list">' + chipsHtml + '</div>' +
          '</div>';
      }
      var chev = '<svg class="ulp-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>';
      var rows = itemNames.map(function (name, i) {
        var meta = UNLOCK_ITEM_META[name] || { desc: '解锁后立即可见', detail: '该项在支付完成后即时展示，7 天内可反复查看。' };
        return '<div class="ulp-row" role="button" tabindex="0" aria-expanded="false" data-ulp="' + i + '">' +
          '<div class="ulp-main">' +
            '<span class="ulp-check">' + _IC.check + '</span>' +
            '<span class="ulp-t"><span class="ulp-name">' + escHtml(name) + '</span><span class="ulp-desc">' + escHtml(meta.desc) + '</span></span>' +
            chev +
          '</div>' +
          '<div class="ulp-detail"><div class="ulp-detail-t">' + escHtml(meta.detail) + '</div></div>' +
          '</div>';
      }).join('');
      return '<div class="us-unlock-pro">' +
        '<div class="ulp-head">' +
          '<span class="ulp-ic">' + _IC.fileText + '</span>' +
          '<div class="ulp-head-t">' +
            '<div class="ulp-title">解锁后立即可得</div>' +
            '<div class="ulp-sub">支付完成即时展示，无需等待顾问回电</div>' +
          '</div>' +
          '<span class="ulp-count">' + itemNames.length + ' 项</span>' +
        '</div>' +
        '<div class="ulp-body">' + rows + '</div>' +
        '<div class="ulp-foot">' + _IC.shield + '解锁后可随时查看 · 未对接可退</div>' +
        '</div>';
    }
    function openPay() {
      var lockRows = t.lockRows(rec, c);
      /* V2.0: 核心卖点条 */
      var valueBar = valueBarHtml(rec, up);
      /* V2.0: 解锁内容清单（分组展示） */
      var unlockList = unlockListHtml(rec, t, lockRows);
      var sheet = UI.sheet();
      sheet.setText('解锁与对方沟通权限'); /* [FIX BM-013] 付费 Sheet 标题统一为「沟通权限」；[FEAT 取消冻结机制] 建企买卖不再有冻结标题 */
      var discM3 = creditDiscountRate();
      /* 基数 = 划线价 original（空回退原价 price）；结果价 = round(基数 × 折扣比例)；会员/入驻折扣按身份替换、不相乘。 */
      var _baseM3 = (up.original != null) ? up.original : up.price;
      var regularCostM3 = Math.round(_baseM3 * (up.mode === 'credit' ? discM3 : 1));
      var costM3 = regularCostM3;
      var balM3 = window.CreditStore ? CreditStore.read().balance : 0;
      var creditEnough = balM3 >= costM3;
      var isFree = up.mode === 'free';
      var catKeyM3 = PromoCard.categoryOf(rec);
      /* 价格显示 */
      var priceHtml = '';
      var promoOn = false, promoRestore = 0, promoCharged = false;
      if (isFree) {
        priceHtml = '<div class="unlock-price free"><span class="up-amt">免费</span><div class="up-sub">免费咨询 · 留资即开放联系方式</div></div>';
      } else {
        /* [FIX E1-16/E2-20] 解锁 Sheet 价格区：折扣价 + 计算过程 + 会员折扣标识 + 入驻折扣提示 */
        var _isMember = !!(window.MemberStore && MemberStore.isActive() && up.mode === 'credit');
        var _discNum = Math.round(discM3 * 100) / 10; /* 0.8 -> 8 折 */
        var P3 = up.price, L3 = (up.original != null) ? up.original : null;
        /* 折扣身份：会员 Active 覆盖入驻/合伙人；否则区分合伙人/入驻 */
        var _idyM3 = window.deriveIdentity ? deriveIdentity() : {};
        var _discWho3 = '';
        if (_isMember) {
          var _tier3 = (window.MemberStore && typeof MemberStore.tier === 'function') ? MemberStore.tier() : '';
          _discWho3 = (_tier3 === 'svip' ? 'SVIP' : 'VIP');
        } else if (discM3 < 1) {
          _discWho3 = _idyM3.partner ? '合伙人' : ((_idyM3.enterprise === 'resident' || (_idyM3.entryTypes && _idyM3.entryTypes.length)) ? '入驻' : '');
        }
        var _discBadge = (discM3 < 1) ? '<span class="up-disc">' + (_discWho3 ? _discWho3 + ' ' : '') + _discNum + ' 折</span>' : '';
        /* 首单限时价仅面向游客/注册/实名三类基础用户（排除会员/合伙人/入驻/企业认证） */
        var _baseUserM3 = !_isMember && !_idyM3.partner && !(_idyM3.enterprise === 'resident' || (_idyM3.entryTypes && _idyM3.entryTypes.length)) && !(_idyM3.enterprise === 'verified');
        /* 原价 P：有划线价→划线；无划线价→基础单价不划线；划线价 L 仅有线时展示 */
        var _origShow = P3;
        var _origHtml3 = (L3 != null)
          ? '<span class="up-orig" style="text-decoration:line-through;">¥' + P3 + '</span>'
          : '<span class="up-orig">原价 ¥' + P3 + '</span>';
        var _lineHtml3 = (L3 != null) ? '<span class="up-line" style="font-size:12px;color:var(--text-2);margin-left:6px;">划线价 ¥' + L3 + '</span>' : '';
        var _calcSeg3 = '原价 ¥' + P3;
        if (L3 != null) _calcSeg3 += ' → 划线价 ¥' + L3;
        if (discM3 < 1) _calcSeg3 += ' → ' + (_discWho3 ? _discWho3 + ' ' : '') + _discNum + ' 折';
        var _calcLine = (L3 != null || discM3 < 1) ? '<div style="font-size:10px;color:var(--text-3);margin-top:2px;">' + _calcSeg3 + ' → ¥' + costM3 + '</div>' : '';
        var _freeHint = '账户余额 ' + balM3 + ' 积分' + (creditEnough ? '' : '，积分不足');
        /* [V4.0 首单限时价] 有新营销态时走“限时凭证”，否则保持原价格块（零回归） */
        promoOn = PromoCard.eligible({ scene: 'unlock', mode: up.mode, regular: regularCostM3, categoryKey: catKeyM3, memberActive: _isMember, baseUser: _baseUserM3 });
        if (promoOn) {
          /* 活动仍在 24h 内才按首单价扣费；expired 预览只做视觉收束，不享受首单价 */
          promoCharged = PromoCard.remain() > 0;
          costM3 = promoCharged ? PromoCard.promoCost({ mode: 'credit', regular: regularCostM3, scene: 'unlock' }) : regularCostM3;
          creditEnough = balM3 >= costM3;
          promoRestore = up.original || null;
          var _cashCostM3 = Math.round(costM3 * creditToCnyRate());
          var _cashRegM3 = Math.round(regularCostM3 * creditToCnyRate());
          priceHtml = PromoCard.priceHtml({ scene: 'unlock', mode: 'cash', regular: regularCostM3, cost: costM3, original: promoRestore, cashCost: _cashCostM3, cashRegular: _cashRegM3, cny: _cashCostM3 });
        } else {
          /* [FIX E3-8] 破冰/限时价旁标注正式期恢复原价 */
          var _breakNote = (window.ModeStore && ModeStore.isBreakIn() && _origShow) ? '<div style="font-size:10px;color:var(--accent);margin-top:2px;">限时优惠 · 正式期恢复原价 ¥' + _origShow + '</div>' : '';
          var _endedNote = (typeof PromoCard !== 'undefined' && PromoCard.ended && PromoCard.ended({ scene: 'unlock', categoryKey: catKeyM3, memberActive: _isMember, baseUser: _baseUserM3 })) ? '<div style="font-size:10px;color:var(--text-3);margin-top:2px;">限时活动已结束，当前为常规价</div>' : '';
          priceHtml = '<div class="unlock-price credit"><span class="up-amt">¥' + costM3 + '</span><span class="up-unit">元</span>' +
            _origHtml3 + _lineHtml3 +
            _discBadge +
            '<div class="up-sub">' + _freeHint + '</div>' + _calcLine + _breakNote + _endedNote + '</div>';
        }
      }
      /* 支付方式选择：统一扣款顺序 —— 支持积分则积分恒为第一；其次为「支付方式」页设定的优先项；其余依次排下
         【V2.2 余额/积分不足置灰】不足的方式灰度显示、不可选中，默认落到第一个可用方式 */
      var payMethodHtml = '';
      var payDefault = 'free';
      var _rmbM3 = 0;
      var _labelOf = function (id) {
        /* 付费态按钮固定文案：金额 / 方式名 / 首单括注仅出现在顶部促销卡与方式行，按钮不再拼接 */
        return '立即解锁';
      };
      if (!isFree) {
        _rmbM3 = Math.round(costM3 * creditToCnyRate()); /* 现金直付按 creditToCnyRate() 1:1 折算 */
        var _balCash = (window.BalanceStore ? BalanceStore.available() : 0);
        var _creditGap = Math.max(0, costM3 - balM3);
        var _balanceGap = Math.max(0, _rmbM3 - _balCash);
        var baseMethods = [
          { id:'credit', name:'积分支付', icon:'i-star', color:'#D2B169', ok: creditEnough,
            desc: creditEnough ? ('余额 ' + balM3 + ' 积分') : ('差 ' + _creditGap + ' 积分'), gap: '',
            tip: '积分不足，还需 ' + _creditGap + ' 积分，可改用其他方式' },
          { id:'balance', name:'余额支付', icon:'i-wallet', color:'#B08A3C', ok: _balCash >= _rmbM3,
            desc: _balCash >= _rmbM3 ? ('可用 ' + UI.money(_balCash)) : ('差 ' + UI.money(_balanceGap)), gap: '',
            tip: '可用余额不足，还需 ' + UI.money(_balanceGap) + '，请先充值或改用其他方式' },
          { id:'wechat', name:'微信支付', icon:'i-chat', color:'#07C160', ok: true, desc:'单次 ¥' + _rmbM3 },
          { id:'alipay', name:'支付宝', icon:'i-box', color:'#1677FF', ok: true, desc:'单次 ¥' + _rmbM3 }
        ];
        var methods = (window.PayOrder ? PayOrder.sort(baseMethods) : baseMethods);
        var _usableM = methods.filter(function (m) { return m.ok; });
        payDefault = (_usableM[0] || methods[0]).id;
        payMethodHtml = '<div class="unlock-paymethods"><div class="pm-label">选择支付方式</div><div class="pm-grid">' +
          methods.map(function (pm) {
            var dis = pm.ok ? '' : ' is-disabled';
            return '<div class="pm-item' + dis + (pm.id === payDefault ? ' selected' : '') + '" data-pay="' + pm.id + '"' +
                (pm.ok ? '' : ' aria-disabled="true" data-tip="' + pm.tip + '"') + '>' +
              '<div class="pm-icon" style="background:' + pm.color + '15;color:' + pm.color + ';"><svg class="ic"><use href="#' + pm.icon + '"/></svg></div>' +
              '<div class="pm-body"><div class="pm-name">' + pm.name + (pm.ok ? '' : '<span class="pm-warn">不足</span>') + '</div>' +
                '<div class="pm-desc">' + pm.desc + (pm.gap ? ' · ' + pm.gap : '') + '</div></div>' +
              '<div class="pm-radio"></div>' +
            '</div>';
          }).join('') + '</div></div>';
      }
      var hintHtml = '<div style="font-size:11px;color:var(--text-3);margin:2px 0 0;">解锁内容：完整联系方式 · 精确成交价 · 资质检测文件</div>';
      sheet.body().innerHTML =
        '<div class="unlock-sheet">' +
          /* ===== 核心决策区（一屏可见） ===== */
          '<div class="us-header">' +
          priceHtml +
          '</div>' +
            hintHtml +
          payMethodHtml +
          /* ===== 补充信息区（可滚动浏览） ===== */
          '<div class="us-supplement">' +
            valueBar +
            unlockList +
          '</div>' +
          /* ===== 底部固定支付区 ===== */
          '<div class="us-footer">' +
            '<label class="pay-agree" id="unlockAgree" style="margin:0 0 10px;"><span class="pa-box"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></span><span>我已阅读并同意<a href="../agreement/user.html#credits">《信息解锁服务协议》</a></span></label>' +
            '<button class="btn btn-primary btn-block btn-lg" id="pay-go">' + (isFree ? '免费解锁' : '立即解锁') + '</button>' +
            '<div class="us-secure"><svg class="ic"><use href="#i-shield"/></svg>材料平台内留存 · 未对接可退 · 即时解锁</div>' +
          '</div>' +
        '</div>';
      /* 支付方式切换（不足项为禁用态：点击只提示差额，不改变选中态） */
      var currentPay = isFree ? 'free' : payDefault;
      var _payBtnEl = document.getElementById('pay-go') || sheet.body().querySelector('#pay-go');
      if (_payBtnEl && !isFree) _payBtnEl.textContent = _labelOf(currentPay);
      sheet.body().querySelectorAll('.pm-item').forEach(function (item) {
        var isDis = item.classList.contains('is-disabled');
        item.addEventListener('click', function () {
          if (isDis) {
            UI.toast(item.getAttribute('data-tip') || '该支付方式余额不足，请选择其他方式', 'warn');
            return;
          }
          sheet.body().querySelectorAll('.pm-item').forEach(function (i) { i.classList.remove('selected'); });
          item.classList.add('selected');
          currentPay = item.dataset.pay;
          /* 顶部促销卡金额/单位随支付方式联动：积分 → 积分数额；余额/微信/支付宝 → 现金额 */
          if (stopPromo && stopPromo.setMode) stopPromo.setMode(currentPay === 'credit' ? 'credit' : 'cash');
          /* [FIX] UI.sheet 会把 .us-footer 提升到 sheet 底部容器，绑定后再在 body 内查找会得到 null，
             导致切换支付方式时按钮文案不更新且抛错；改为全局查找兜底 */
          var btn = document.getElementById('pay-go') || sheet.body().querySelector('#pay-go');
          if (!btn) return;
          btn.textContent = _labelOf(currentPay);
        });
      });
      /* V2.1 价值清单卡交互：点击行展开该项“包含什么”，再次点击收起；支持键盘回车/空格 */
      sheet.body().querySelectorAll('.ulp-row').forEach(function (row) {
        var toggle = function () {
          var open = row.classList.toggle('is-open');
          row.setAttribute('aria-expanded', open ? 'true' : 'false');
          if (open && UI.haptic) UI.haptic('light');
        };
        row.addEventListener('click', toggle);
        row.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
        });
      });
      /* [需求确认] 解锁内容清单已直接展开显示，移除原折叠/展开点击逻辑 */
      /* 协议勾选切换 */
      var agreeRow = sheet.body().querySelector('#unlockAgree');
      var agreed = false;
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
      /* 确认支付 */
      var payBtn = sheet.body().querySelector('#pay-go');
      function doPay() {
        if (payBtn.disabled) return;
        var method = currentPay;
        /* 余额/积分支付前置支付密码闸门；微信/支付宝/免费类别放行不拦 */
        PayPwdGate.check({
          method: method,
          detail: method === 'credit' ? ('本次支付 · ' + costM3 + ' 积分') : ('本次支付 · ¥' + (_rmbM3 || 0).toFixed(2)),
          onPass: function () {
            if (payBtn.disabled) return;
            var _origBtnText = payBtn.textContent;
            payBtn.disabled = true;
            payBtn.textContent = '支付中...';
            setTimeout(function () {
              payBtn.disabled = false;
              payBtn.textContent = _origBtnText;
              sheet.close();
              if (method === 'credit' || method === 'free') {
                payGo(rec, up, costM3, promoCharged ? catKeyM3 : null);
              } else {
                simulatePayUnlock(rec, up, method, costM3, promoCharged ? { catKey: catKeyM3 } : null);
              }
            }, 600);
          },
          onCancel: function () { /* 取消校验：停留支付面板，不扣费、不解锁 */ }
        });
      }
      payBtn.addEventListener('click', function () {
        if (!agreed) {
          var dlg = UI.dialog({ title: '确认协议', text: '请确认您已阅读并同意<a href="../agreement/user.html#credits">《信息解锁服务协议》</a>', ok: '确认并继续支付', cancel: '取消', onOk: function () {
            agreed = true;
            if (agreeRow) agreeRow.classList.add('on');
            doPay();
          }});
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
      sheet.show();
      /* [V4.0 首单限时价] 仅当价格块渲染为限时凭证时挂载；关闭 sheet 或节点移除后自动清理 */
      if (promoOn) {
        var promoRoot = sheet.body().querySelector('[data-promo-root]');
        var _promoMode = payDefault === 'credit' ? 'credit' : 'cash';
        var stopPromo = promoRoot ? PromoCard.mount(promoRoot, {
          remain: PromoCard.remain,
          original: promoRestore,
          regular: regularCostM3,
          cost: costM3,
          mode: _promoMode,
          cashCost: Math.round(costM3 * creditToCnyRate()),
          cashRegular: Math.round(regularCostM3 * creditToCnyRate()),
          onExpire: promoCharged ? function () { if (UI.toast) UI.toast('首单限时价已结束，按常规价 ¥' + regularCostM3 + ' 解锁', 'warn'); } : null
        }) : null;
        var _origSheetClose = sheet.close;
        sheet.close = function () { if (stopPromo) stopPromo.stop(); _origSheetClose(); };
      }
      /* [FIX] 将协议行 + 安全提示移入底部 foot 区，与按钮在一起 */
      setTimeout(function(){
        var footInner=document.querySelector('.sheet-foot-inner');
        var agree=document.getElementById('unlockAgree');
        var secure=document.querySelector('.us-secure');
        if(footInner){
          if(agree) footInner.insertBefore(agree, footInner.firstChild);
          if(secure) footInner.appendChild(secure);
        }
        var uf=document.querySelector('.us-footer');
        if(uf) uf.style.display='none';
      },50);
    }
    /* v3.1: 简历投递门控（动态文案+按钮+跳转） */
    /* 根据 canDeliverResume 返回的 reason 判断拦截类型，返回完整的弹窗配置 */
    function resolveDeliverBlocked(reason, userType, rtype) {
      var r = (reason || '').toString();
      var t = (rtype || '').toString();
      /* 类型0：条目/平台不支持投递（与用户状态无关；不提供"去完善"误导按钮） */
      if (t === 'unsupported') {
        return {
          type: 'unsupported',
          title: '该信息暂不支持在线投递',
          desc: '该岗位暂不支持简历投递，您可以浏览其他在招岗位，或联系平台客服获取更多机会。',
          btnText: '知道了',
          btnHref: '',
          iconColor: 'var(--danger)'
        };
      }
      /* 类型1：未完成持证个人入驻 */
      if (t === 'entry' || r.indexOf('持证个人入驻') >= 0 || r.indexOf('入驻') >= 0 && r.indexOf('标准') < 0 && r.indexOf('简历') < 0) {
        return {
          type: 'entry',
          title: '需要持证个人入驻',
          desc: '完成求职者持证个人入驻后，即可向企业投递简历。入驻流程约2分钟，认证后享受优先推荐。',
          btnText: '去入驻',
          btnHref: '../profile/auth.html?tab=personal',
          iconColor: 'var(--primary)'
        };
      }
      /* 类型2：标准入驻用户（不支持投递） */
      if (r.indexOf('标准') >= 0 || userType === 'standard') {
        return {
          type: 'standard',
          title: '升级为求职者入驻',
          desc: '您当前为标准入驻用户，暂不支持简历投递。升级为求职者入驻后，可完善简历并向企业投递。',
          btnText: '了解升级',
          btnHref: '../profile/auth-qualification.html?mode=edit&upgrade=1',
          iconColor: 'var(--warning)'
        };
      }
      /* 类型3：求职者但简历未完成 */
      if (t === 'resume' || r.indexOf('简历') >= 0) {
        return {
          type: 'resume',
          title: '完善简历信息',
          desc: '请先完成简历详情编辑（基本信息、工作经历、持有证书等），完善后即可向企业投递。',
          btnText: '去完善简历',
          btnHref: '../profile/auth-qualification.html?mode=edit',
          iconColor: 'var(--primary)'
        };
      }
      /* 兜底：未知原因（不再引导"去完善"，避免平台不支持时误导用户） */
      return {
        type: 'unknown',
        title: '暂时无法投递',
        desc: r || '当前暂不支持简历投递，如有疑问请联系平台客服。',
        btnText: '联系客服',
        btnHref: '../help/index.html',
        iconColor: 'var(--danger)'
      };
    }
    /* 当前弹窗配置（用于按钮跳转） */
    var _currentDeliverConfig = null;
    function openDeliverBlocked(reason, userType, rtype) {
      var cfg = resolveDeliverBlocked(reason, userType, rtype);
      _currentDeliverConfig = cfg;
      /* 动态设置标题 */
      var titleEl = document.getElementById('deliverModalTitle');
      if (titleEl) titleEl.textContent = cfg.title;
      /* 动态设置描述 */
      var descEl = document.getElementById('deliverModalDesc');
      if (descEl) descEl.textContent = cfg.desc;
      /* 动态设置解锁提示条 */
      var noticeEl = document.getElementById('deliverModalNoticeText');
      if (noticeEl) {
        noticeEl.textContent = cfg.type === 'resume' ? '补全简历信息后即可投递目标岗位'
          : cfg.type === 'standard' ? '完成求职者入驻后，即可在线应聘投递'
          : cfg.type === 'entry' ? '完成个人专业入驻后，即可浏览并投递平台岗位'
          : '如有疑问，可联系平台客服协助处理';
      }
      /* 动态设置按钮文案 */
      var goBtn = document.getElementById('deliverGoEdit');
      if (goBtn) goBtn.textContent = cfg.btnText;
      /* 动态设置图标颜色 */
      var iconEl = document.getElementById('deliverModalIcon');
      if (iconEl) {
        iconEl.style.color = cfg.iconColor;
        if (cfg.type === 'entry' || cfg.type === 'resume') {
          iconEl.style.background = 'linear-gradient(135deg,rgba(43,107,79,.15),rgba(43,107,79,.05))';
        } else if (cfg.type === 'standard') {
          iconEl.style.background = 'linear-gradient(135deg,rgba(214,158,46,.15),rgba(214,158,46,.05))';
        } else {
          iconEl.style.background = 'linear-gradient(135deg,rgba(212,76,71,.15),rgba(212,76,71,.05))';
        }
      }
      /* 平台不支持/未知原因：只保留单个确认按钮，隐藏"取消"按钮 */
      var cancelBtn = document.getElementById('deliverCancel');
      if (cancelBtn) cancelBtn.style.display = (cfg.type === 'unsupported' || cfg.type === 'unknown') ? 'none' : '';
      var mask = document.getElementById('deliverMask');
      var modal = document.getElementById('deliverModal');
      if (mask) mask.classList.add('show');
      if (modal) modal.classList.add('show');
    }
    function closeDeliverBlocked() {
      var mask = document.getElementById('deliverMask');
      var modal = document.getElementById('deliverModal');
      if (mask) mask.classList.remove('show');
      if (modal) modal.classList.remove('show');
    }
    function checkDeliverPermission(rec, c) {
      var can = true, reason = '', userType = '', rtype = 'unknown';
      try {
        if (window.DataBus && DataBus.canDeliverResume) {
          var r = DataBus.canDeliverResume(rec);
          can = r.can; reason = r.reason; userType = r.userType; rtype = r.type || 'unknown';
        }
      } catch (e) { console.warn('canDeliverResume error', e); }
      if (can) {
        openApply(rec, c);
      } else {
        openDeliverBlocked(reason, userType, rtype);
      }
    }
    /* 绑定弹窗关闭事件（只绑定一次） */
    var _deliverEventsBound = false;
    function bindDeliverModalEvents() {
      if (_deliverEventsBound) return;
      _deliverEventsBound = true;
      var mask = document.getElementById('deliverMask');
      var cancelBtn = document.getElementById('deliverCancel');
      var goBtn = document.getElementById('deliverGoEdit');
      if (mask) mask.addEventListener('click', closeDeliverBlocked);
      if (cancelBtn) cancelBtn.addEventListener('click', closeDeliverBlocked);
      if (goBtn) goBtn.addEventListener('click', function () {
        var cfg = _currentDeliverConfig;
        closeDeliverBlocked();
        /* 只有明确跳转目标才跳转（"知道了/联系客服"仅关闭弹窗，不再误跳去完善简历） */
        if (cfg && cfg.btnHref) {
          location.href = cfg.btnHref;
        }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' || e.keyCode === 27) {
          var modal = document.getElementById('deliverModal');
          if (modal && modal.classList.contains('show')) closeDeliverBlocked();
        }
      });
    }
    function openApply(rec, c) {
      /* 统一走共享投递弹窗（EngApplySheet）：列表卡片与详情 CTA 同一组件、同一字段与记录形状；
         成功后的页面态更新通过 onApplied 回调交还详情页自身处理 */
      EngApplySheet.open(rec, {
        onApplied: function () {
          var applyArea = document.getElementById('apply-area');
          if (applyArea) {
            applyArea.innerHTML = '<div class="aa-applied">' +
              '<div class="aa-applied-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>' +
              '<div class="aa-applied-text"><div class="aa-applied-title">投递成功，等待企业回复</div><div class="aa-applied-desc">企业将在24小时内查看您的投递，感兴趣后平台将为您对接联系方式</div></div>' +
              '<div class="aa-applied-status"><span class="aas-dot"></span>待回复</div>' +
            '</div>';
          }
          var ctaBtn = document.getElementById('cta');
          if (ctaBtn) {
            ctaBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>查看投递状态';
          }
        }
      });
    }
    /* [FEAT 购买记录] 解锁成功 → 写一条 type='unlock' 购买订单，使「我的订单」可查。
       口径：只记支付面板内确认完成的解锁（积分/余额/微信/支付宝；会员按折扣走积分，不单独成单）；
       personnel 免费类、游客破冰示例不产生记录（非购买行为）。 */
    var UNLOCK_PAY_LABEL = {
      wechat: '微信支付', alipay: '支付宝', credit: '积分解锁', balance: '余额支付'
    };
    function recordUnlockOrder(rec, pay) {
      try {
        if (!window.DataBus || typeof DataBus.addOrder !== 'function' || !rec) return null;
        var me = (DataBus.current && DataBus.current()) || {};
        if (!me.id) return null;
        var m = pay || {};
        var isCreditPay = (m.method === 'credit');
        var p = String(location.pathname || ''), i = p.indexOf('/pages/');
        return DataBus.addOrder({
          type: 'unlock',
          title: '解锁 · ' + String(rec.title || rec.name || '供需信息'),
          srcTitle: String(rec.title || rec.name || '供需信息'),
          /* 金额与积分必须分开：积分单不产生人民币金额，只记消耗积分；
             现金单（微信 / 支付宝 / 余额）才写 amount。避免积分单被当成 ¥ 退款。 */
          amount: isCreditPay ? 0 : (Number(m.amount) || 0),
          credits: Number(m.credits) || 0,
          owner: me.id,
          payer: me.id,
          counterparty: String(rec.company || rec.publisherName || '平台'),
          counterpartyId: String(rec.sellerId || rec.publisher || ''),
          supplyId: String(rec.id || ''),
          /* [FEAT 退款回收权益] 记录业务线，退款结算时据此精确回收解锁权益（bizKey + supplyId 拼解锁 key） */
          bizKey: String(rec.bizKey || ''),
          srcPath: i >= 0 ? p.slice(i + 1) : '',
          location: String(rec.location || rec.city || ''),
          payMethod: String(m.method || ''),
          payLabel: UNLOCK_PAY_LABEL[m.method] || String(m.label || '解锁')
        });
      } catch (e) { return null; }
    }
    /* M3：积分解锁执行（会员按折扣扣积分 → 不足去充值）；[FEAT 取消冻结机制] 建企买卖同走此通路。会员不免费，折扣由 creditDiscountRate() 折算。 */
    function payGo(rec, up, payCost, promoCat) {
      if (up.mode === 'free') { unlock('已开放沟通权限'); return; } /* [FIX BM-013] 文案统一沟通权限 */
      var _baseG = (up.original != null) ? up.original : up.price; /* 基数=划线价original，空回退原价price；结果价=round(基数×折扣) */
      var costG = (typeof payCost === 'number' && payCost > 0) ? payCost : Math.round(_baseG * creditDiscountRate());
      if (window.CreditStore && CreditStore.read().balance >= costG) {
        CreditStore.consume(costG, '解锁' + ((rec.title || rec.name || '') + '').slice(0, 12));
        recordUnlockOrder(rec, { method: 'credit', credits: costG });
        if (promoCat) PromoCard.markUsed(promoCat);
        UI.toast('已扣 ' + costG + ' 积分解锁', 'ok'); unlock(); return;
      }
      /* P2-6：积分不足时先展示积分包选项，再引导充值 */
      var pkgs = (MOCK.business.credits && MOCK.business.credits.packages) || [];
      var pkgHtml = pkgs.map(function(p) {
        return '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--bg-card-2);border-radius:8px;margin-bottom:6px;"><span style="font-size:12.5px;font-weight:600;color:var(--text-1);">' + p.credits + ' 积分</span><span style="font-size:13px;font-weight:700;color:var(--primary-dim);font-family:var(--font-num);">¥' + p.price + '</span></div>';
      }).join('');
      UI.dialog({
        title: '积分不足',
        text: '当前余额 <b>' + (window.CreditStore ? CreditStore.read().balance : 0) + '</b> 积分，本次解锁需 <b>' + costG + '</b> 积分。充值后立即可用：<br><br>' + pkgHtml,
        ok: '去充值', cancel: '再看看',
        onOk: function () { location.href = '../../pages/wallet/credits.html'; }
      });
    }
    /* [FEAT 取消冻结机制] 原 payGoDeposit（冻结 + 30 天台账解冻）已整体下线：
       建企买卖走与普通供需一致的 payGo / simulatePayUnlock 通路。 */
    /* [FIX BM-011 / E1-09] 单次解锁：微信/支付宝只走人民币流水(unlock_sim_pay/unlock_cny_pay)→平台收入台账，不再双扣积分；积分支付走上面 credit 分支只扣积分 */
    function simulatePayUnlock(rec, up, method, payCost, promoMeta) {
      var rate = creditToCnyRate();
      var _baseC = (up.original != null) ? up.original : up.price; /* 基数=划线价original，空回退原价price；结果价=round(基数×折扣) */
      var costCredit = (typeof payCost === 'number' && payCost > 0) ? payCost : Math.round(_baseC * (up.mode === 'credit' ? creditDiscountRate() : 1));
      var rmb = Math.round(costCredit * rate);
      var markPromo = function () { if (promoMeta && promoMeta.catKey) PromoCard.markUsed(promoMeta.catKey); };
      var payName = method === 'alipay' ? '支付宝' : (method === 'balance' ? '余额支付' : (method === 'credit' ? '积分支付' : '微信支付'));
      /* [FEAT 余额支付进解锁] 余额支付：走平台内账户结算（BalanceStore.consume 单笔记一笔支出流水），
         不写微信/支付宝的两笔模拟流水、不计平台收入，保证钱包余额与流水净额一致；
         余额不足时前置拦截并引导充值（不扣款、不解锁、不写入任何记录）。 */
      if (method === 'balance') {
        if (!window.BalanceStore) { UI.toast('余额账户暂不可用', 'err'); return; }
        var _payBalOk = BalanceStore.consume(rmb, 'unlock', { method: 'balance', remark: '余额支付 · 信息解锁 · ' + ((rec.title || rec.name || '') + '').slice(0, 16) });
        if (!_payBalOk) {
          UI.dialog({
            title: '余额不足',
            text: '本次解锁需 <b>¥' + rmb.toFixed(2) + '</b>，当前可用余额 <b>¥' + BalanceStore.available().toFixed(2) + '</b>（可用余额 = 账户余额 − 冻结金额）。充值后可继续支付。',
            ok: '去充值', cancel: '再看看',
            onOk: function () { location.href = '../../pages/wallet/recharge.html'; }
          });
          return;
        }
        UnlockStore.mark(rec);
        markPromo();
        recordUnlockOrder(rec, { method: 'balance', amount: rmb });
        UI.toast('余额支付成功，已扣 ¥' + rmb.toFixed(2), 'ok');
        unlock();
        return;
      }
      /* [FIX E1-09] 支付方式二选一，严禁双扣费：微信/支付宝只扣人民币余额，绝不调 CreditStore.consume；积分支付只扣积分，绝不碰 BalanceStore */
      if (method === 'credit') {
        if (window.CreditStore) {
          var consumeResult = CreditStore.consume(costCredit, '解锁沟通权限 · ' + ((rec.title || rec.name || '') + '').slice(0, 12), { method: method });
          if (consumeResult === null) { UI.toast('积分不足，请先充值积分', 'warn'); return; }
        }
        UnlockStore.mark(rec);
        markPromo();
        recordUnlockOrder(rec, { method: 'credit', credits: costCredit });
        UI.toast('已扣 ' + costCredit + ' 积分', 'ok');
        unlock();
        return;
      }
      /* 微信/支付宝为保底方式：是否可选与钱包余额足额无关（余额足额仅用于判定「余额支付」），
         此处不再前置拦截余额；模拟环境写入人民币模拟流水与平台收入台账，不调用积分账本（不双扣）。 */
      if (window.BalanceStore) {
        var s = BalanceStore.read();
        s.balance = Math.round((s.balance - rmb) * 100) / 100;
        s.logs.unshift({ type: 'unlock_sim_pay', amount: -rmb, method: method, reason: payName + ' · 单次解锁模拟支付', ts: Date.now(), ref: rec.id });
        s.logs.unshift({ type: 'unlock_cny_pay', amount: -rmb, method: method, reason: payName + '扣款 · 单次解锁', ts: Date.now(), ref: rec.id });
        s.logs.unshift({ type: 'platform_income', amount: rmb, method: method, reason: '单次解锁平台收入（模拟）', ts: Date.now(), ref: rec.id });
        BalanceStore.write(s);
      }
      UnlockStore.mark(rec);
      markPromo();
      recordUnlockOrder(rec, { method: method, amount: rmb });
      UI.toast(payName + '成功，已扣 ¥' + rmb, 'ok');
      unlock();
    }
    /* 达限整条下架：回写持久化副本（SupplyStore→off），种子/内存记录打标供前端展示下线态 */
    function lockRecOffline(rec, cnt) {
      try {
        var reason = '已达解锁上限（' + cnt + ' 人次），内容自动下线';
        rec._limitReached = true;
        rec.offlineReason = reason;
        if (window.SupplyStore && SupplyStore.byId && SupplyStore.byId(rec.id)) {
          var s = SupplyStore.read();
          s.items.forEach(function (x) { if (x.id === rec.id) { x.status = 'off'; x.note = reason; x.limitReachedAt = Date.now(); } });
          SupplyStore.write(s);
        }
        window.dispatchEvent(new CustomEvent('engchain:supply', { detail: { id: rec.id, status: 'off', reason: reason } }));
      } catch (e) { }
    }
    function tryUnlock() {
      if (unlocked) { UI.toast('信息已解锁，可直接对接', 'ok'); return; }
      /* 达解锁上限：整条已下架，不再提供解锁入口 */
      if (UnlockCounter.isReached(rec)) { UI.toast('该线索已达解锁上限，已下线', 'warn'); return; }
      /* [FIX FRANCHISE-PAYWALL] 资质招商不再插入留资表单，与其他付费品类同走付费解锁弹窗 */
      if (!gateAct(gate)) return; /* 游客/未实名：引导登录或实名，不进入支付 */
      openPay();
    }
    function unlock(okMsg) {
      /* v1.1-M1-⑮ 解锁揭示动画：打码层从触点擦除 + 明文金色高亮（reduced-motion 直切） */
      var reduceOk = false;
      try { reduceOk = !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduceOk = true; }
      var rx = 50, ry = 92;
      var ctaEl = $('cta');
      if (ctaEl) {
        try {
          var cr = ctaEl.getBoundingClientRect();
          rx = Math.min(96, Math.max(4, Math.round((cr.left + cr.width / 2) / (document.documentElement.clientWidth || 390) * 100)));
          ry = Math.min(96, Math.max(4, Math.round((cr.top + cr.height / 2) / (window.innerHeight || 800) * 100)));
        } catch (e) {}
      }
      var phoneBox = document.querySelector('.phone');
      var masks = document.querySelectorAll('.pwp-mask');
      var reals = document.querySelectorAll('.pwp-real');
      var veils = document.querySelectorAll('.pw-file-veil');
      if (reduceOk) {
        if (phoneBox) phoneBox.classList.add('unlock-anim');
        masks.forEach(function (m) { m.style.setProperty('--rx', rx + '%'); m.style.setProperty('--ry', ry + '%'); m.classList.add('reveal-mask'); void m.offsetWidth; m.classList.add('off'); });
        veils.forEach(function (v) { void v.offsetWidth; v.classList.add('off'); });
        setTimeout(function () {
          if (phoneBox) phoneBox.classList.remove('unlock-anim');
          reals.forEach(function (r2) { r2.classList.add('reveal-flash'); });
          if (UI.haptic) UI.haptic('unlock');
        }, 340);
        setTimeout(function () {
          reals.forEach(function (r2) { r2.classList.remove('reveal-flash'); });
        }, 800);
      } else {
        masks.forEach(function (m) { m.style.display = 'none'; });
      }
      var lockArea = $('lock-area');
      if (lockArea) {
        lockArea.classList.add('unlocked');
        var laBody = lockArea.querySelector('.la-body');
        if (laBody) {
          /* 禁用 CSS transition（部分环境 transition 不生效），用 JS 直接设置最终值 */
          laBody.style.transition = 'none';
          laBody.style.webkitTransition = 'none';
          laBody.style.maxHeight = Math.max(laBody.scrollHeight, 200) + 'px';
          laBody.style.opacity = '1';
          laBody.style.overflow = 'visible';
          /* 移除联系方式的模糊效果 */
          laBody.querySelectorAll('.v.masked').forEach(function (v) {
            v.style.transition = 'none';
            v.style.webkitTransition = 'none';
            v.style.filter = 'none';
            v.style.webkitFilter = 'none';
          });
        }
      }
      if ($('cta')) { $('cta').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' + (t.ctaText ? t.ctaText(rec, true) : '联系TA'); $('cta').classList.add('is-unlocked'); $('cta').style.animation = 'morph-pop .42s cubic-bezier(.34,1.56,.64,1)'; setTimeout(function () { if ($('cta')) $('cta').style.animation = ''; }, 460); } /* [FIX BM-043] 解锁后 CTA 由橙变绿 */
      unlocked = true;
      UnlockStore.mark(rec);
      if (window.PreferenceEngine && PreferenceEngine.track) PreferenceEngine.track('unlock', rec);
      /* 定价重构：付费解锁累计人次（免费类不计数）；达系统上限后整条自动下线 */
      if (!UnlockStore.isFree(rec)) {
        var _cnt = UnlockCounter.increment(rec);
        if (UnlockCounter.isReached(rec)) lockRecOffline(rec, _cnt);
      }
      if (phoneEl) phoneEl.classList.add('is-unlocked');
      UI.toast(okMsg || '解锁成功', 'ok');
    }
    if ($('lock') && rec.bizKey !== 'personnel') $('lock').addEventListener('click', function (e) { if (e.target.closest('.la-paywall')) tryUnlock(); });
    /* P0：信息卡内就近打码元素（模糊值/文件锁层/就近解锁胶囊）点击 → 唤起同一个解锁 Sheet */
    var scrollEl = document.querySelector('.scroll');
    if (scrollEl && rec.bizKey !== 'personnel') {
      scrollEl.addEventListener('click', function (e) {
        if (unlocked) return;
        var hit = e.target.closest && e.target.closest('[data-pw],[data-pw-unlock]');
        if (hit) { e.preventDefault(); tryUnlock(); }
      });
    }
    /* 阶段三：personnel 回显投递状态 */
    if (rec.bizKey === 'personnel' && window.ApplyStore && ApplyStore.hasApplied(rec.id)) {
      var _aa = document.getElementById('apply-area');
      if (_aa) _aa.innerHTML = '<div class="aa-applied"><div class="aa-applied-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div><div class="aa-applied-text"><div class="aa-applied-title">投递成功，等待企业回复</div><div class="aa-applied-desc">企业将在24小时内查看您的投递</div></div><div class="aa-applied-status"><span class="aas-dot"></span>待回复</div></div>';
      var _cb = $('cta');
      if (_cb) _cb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>查看投递状态';
    }
    if ($('cta')) $('cta').addEventListener('click', function () {
      if (rec.bizKey === 'personnel') { if (window.ApplyStore && ApplyStore.hasApplied(rec.id)) { location.href = '../profile/my-applies.html'; return; } bindDeliverModalEvents(); checkDeliverPermission(rec, c); }
      else if (!unlocked) { tryUnlock(); }
      else { openContactSheet(rec, c); }
    });
    if ($('actionbar')) $('actionbar').addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      if (el.dataset.act === 'fav') {
        var favItem = { id: rec.id, bizKey: rec.bizKey || 'supply', title: rec.title || rec.name || '收藏条目', type: rec.type || '', dir: rec.dir || '', location: rec.city || rec.location || '', amount: rec.price || rec.budget || '' };
        var isFav = window.FavoriteStore ? FavoriteStore.toggle(favItem) : false;
        el.classList.toggle('active', isFav);
        if (isFav && window.PreferenceEngine && PreferenceEngine.track) PreferenceEngine.track('favorite', rec);
        UI.toast(isFav ? '已收藏' : '已取消收藏', 'ok');
      }
      else if (el.dataset.act === 'share') {
        /* [FIX E2-07] 真实写入剪贴板，不再假复制；降级用 execCommand 兜底 */
        var shareUrl = location.href;
        var fallbackCopy = function (txt) {
          try {
            var ta = document.createElement('textarea');
            ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            var okCopy = document.execCommand('copy');
            document.body.removeChild(ta);
            UI.toast(okCopy ? '链接已复制' : '复制失败，请手动复制地址', okCopy ? 'ok' : 'warn');
          } catch (e) { UI.toast('复制失败，请手动复制地址', 'warn'); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(function () { UI.toast('链接已复制', 'ok'); }).catch(function () { fallbackCopy(shareUrl); });
        } else { fallbackCopy(shareUrl); }
      }
    });
    /* 初始化收藏按钮状态：从 FavoriteStore 读取当前条是否已收藏 */
    if ($('actionbar') && window.FavoriteStore) {
      var favBtn = $('actionbar').querySelector('[data-act="fav"]');
      if (favBtn && FavoriteStore.has(rec.id)) favBtn.classList.add('active');
    }
  }
  /* ---- 资质证照大图查看（带水印） ---- */
  function viewCert(name, no, date, expire) {
    /* [付费墙 H4] 按当前记录解锁态门控编号：未解锁弹窗内编号打码并提示，不阻止打开弹窗 */
    var _cur = window.DETAIL && DETAIL._currentRec;
    var locked = !(_cur && UnlockStore.isUnlocked(_cur));
    var noHtml = Lock.full(no, locked);
    var unlockHint = locked ? '<div style="font-size:10px;color:var(--accent);margin-top:4px;">解锁后可见完整编号</div>' : '';
    var html = '<div style="padding:16px;">' +
      '<div style="text-align:center;margin-bottom:12px;"><div style="font-size:14px;font-weight:700;color:var(--text-1);">' + name + '</div>' +
      '<div style="font-size:11px;color:var(--text-3);margin-top:4px;">证书编号：' + noHtml + ' · 发证：' + date + ' · 有效期至：' + expire + '</div>' + unlockHint + '</div>' +
      '<div style="position:relative;width:100%;aspect-ratio:4/3;background:linear-gradient(135deg,var(--bg-card),var(--bg-alp));border-radius:12px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;">' +
      '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(-30deg);font-size:20px;font-weight:700;color:rgba(201,164,92,.15);letter-spacing:.15em;white-space:nowrap;pointer-events:none;">ENGCHAIN · 工程链 · 仅供核验</div>' +
      '<div style="width:66px;height:66px;border-radius:50%;border:3px solid rgba(201,164,92,.4);display:flex;align-items:center;justify-content:center;color:rgba(201,164,92,.6);font-size:13px;font-weight:700;text-align:center;line-height:1.3;margin-bottom:10px;z-index:1;">资质<br>证书</div>' +
      '<div style="font-size:14px;font-weight:700;color:var(--text-1);z-index:1;padding:0 20px;text-align:center;">' + name + '</div>' +
      '<div style="font-size:10.5px;color:var(--text-3);margin-top:6px;z-index:1;">证书编号：' + noHtml + '</div>' +
      '</div>' +
      '<div style="text-align:center;margin-top:12px;font-size:10.5px;color:var(--text-3);">本证书图片仅供参考，实际以平台内留存材料为准</div>' +
      '</div>';
    UI.sheet({ title: '资质证照', body: html, cta: '关闭' });
  }
  /* ---- PDF 浏览 ---- */
  function viewPdf(name) {
    var fid = 'pdf_' + name.replace(/[^a-zA-Z0-9]/g, '_');
    if (window.FileDownload) {
      var rec = window.FileDownload.get(fid);
      if (rec && rec.status === 'completed') {
        /* 已缓存：直接打开预览 */
      } else if (rec && rec.status === 'downloading') {
        UI.toast('文件下载中，请稍候', 'info');
        return;
      } else {
        /* 未下载：先开始下载再预览 */
        window.FileDownload.start(fid, name, 2048);
      }
    }

    var html = '<div style="padding:16px;">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">' +
      '<div style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,#e74c3c,#c0392b);display:flex;align-items:center;justify-content:center;color:#fff;flex:none;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style="width:20px;height:20px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>' +
      '<div style="min-width:0;"><div style="font-size:13px;font-weight:700;color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + name + '</div>' +
      '<div style="font-size:10.5px;color:var(--text-3);margin-top:2px;">PDF 在线预览 · 工程链</div></div></div>' +
      '<div style="width:100%;aspect-ratio:3/4;background:var(--bg-card);border:1px solid var(--line);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="var(--text-3)" style="width:40px;height:40px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>' +
      '<div style="font-size:12px;color:var(--text-3);">PDF 预览区域</div>' +
      '<div style="font-size:10px;color:var(--text-4);">（原型演示 · 实际环境嵌入 PDF.js 渲染）</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:14px;">' +
      '<button onclick="UI.toast(\'下载中...\',\'ok\')" style="flex:1;padding:11px;border-radius:10px;border:none;background:var(--primary);color:var(--text-inv);font-size:13px;font-weight:600;cursor:pointer;">下载 PDF</button>' +
      '<button onclick="UI.closeSheet()" style="flex:1;padding:11px;border-radius:10px;border:1px solid var(--line);background:var(--bg-card);color:var(--text-2);font-size:13px;font-weight:600;cursor:pointer;">关闭</button>' +
      '</div></div>';
    UI.sheet({ title: '文件预览', body: html });
  }
  /* ---- PDF 下载 / 上传 ---- */
  function downloadPdf(name) {
    var id = 'pdf_' + name.replace(/[^a-zA-Z0-9]/g, '_');
    if (window.FileDownload) {
      var rec = window.FileDownload.get(id);
      if (rec && rec.status === 'completed') {
        UI.toast('文件已缓存，直接查看', 'ok');
        return;
      }
      window.FileDownload.start(id, name, 2048);
      UI.toast('开始下载：' + name, 'ok');
    } else {
      UI.toast('正在下载：' + name, 'ok');
    }
  }
  /* uploadPdf 已移除（信息浏览页不提供上传入口） */
  /* ---- 全国招商区域地图弹窗 ---- */
  var _mapRec = null;
  /* 原全国地图城市坐标已移除（弹窗改为区域明细列表） */
  function openRegionMap() {
    _mapRec = DETAIL._currentRec;
    if (!_mapRec || !_mapRec.nationalRegions) { UI.toast('暂无全国区域数据', 'err'); return; }
    var nr = _mapRec.nationalRegions;
    var vacant = 0, limited = 0, full = 0;
    nr.forEach(function (r) { if (r.status === 'full') full++; else if (r.status === 'limited') limited++; else vacant++; });
    var modalId = 'regionMapModal';
    var existing = document.getElementById(modalId);
    if (existing) existing.remove();
    var modal = document.createElement('div');
    modal.id = modalId;
    modal.className = 'map-modal';
    function badge(r) {
      if (r.status === 'full') return '<span class="rm-badge is-full">已满</span>';
      if (r.status === 'limited') return '<span class="rm-badge is-limited">仅剩' + (r.count || 1) + '席</span>';
      return '<span class="rm-badge is-vacant">空缺</span>';
    }
    function cityStatus(c) {
      if (c.status === 'full') return 'is-full';
      if (c.status === 'limited') return 'is-limited';
      return 'is-vacant';
    }
    function cityLabel(c) {
      if (c.status === 'full') return '已满';
      if (c.status === 'limited') return (c.seats > 0 ? '仅剩' + c.seats + '席' : '仅剩席位');
      return '空缺';
    }
    /* 城市明细列表行（关键样式内联，规避样式表缓存错配导致文字不可见） */
    function cityRows(r) {
      if (!r.cities || !r.cities.length) {
        return '<div class="rm-city-empty" style="padding:8px 10px;font-size:10.5px;color:var(--text-3);text-align:center;">暂无城市明细，可直接咨询总部</div>';
      }
      return r.cities.map(function (c) {
        var s = cityStatus(c);
        var dotC = s === 'is-vacant' ? '#2b6b4f' : (s === 'is-limited' ? '#d48806' : '#c4cad4');
        var stC = s === 'is-vacant' ? '#0f7b55' : (s === 'is-limited' ? '#c07c10' : 'var(--text-3)');
        return '<div class="rm-city-row" style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:var(--bg-card-2);">' +
          '<span class="rc-dot ' + s + '" style="width:6px;height:6px;border-radius:50%;flex:none;background:' + dotC + ';"></span>' +
          '<span class="rc-name" style="flex:1;min-width:0;font-size:12.5px;font-weight:600;color:var(--text-1);">' + c.name + '</span>' +
          '<span class="rc-status ' + s + '" style="flex:none;font-size:11px;font-weight:600;color:' + stC + ';">' + cityLabel(c) + '</span>' +
          '</div>';
      }).join('');
    }
    /* 搜索关键词：省份名 + 全部城市名 */
    function provKey(r) {
      var keys = [r.province].concat((r.cities || []).map(function (c) { return c.name; }));
      return keys.join(' ');
    }
    modal.innerHTML = '<div class="mm-panel">' +
      '<div class="mm-head"><div class="mm-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style="width:16px;height:16px;color:var(--primary-dim);"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>全国招商区域明细</div>' +
      '<button class="mm-close" onclick="DETAIL.closeRegionMap()">×</button></div>' +
      '<div class="mm-stats">' +
      '<div class="ms-item"><div class="ms-num">' + nr.length + '</div><div class="ms-label">覆盖省份</div></div>' +
      '<div class="ms-item"><div class="ms-num green">' + vacant + '</div><div class="ms-label">空缺可加盟</div></div>' +
      '<div class="ms-item"><div class="ms-num orange">' + limited + '</div><div class="ms-label">仅剩席位</div></div>' +
      '</div>' +
      '<div class="rm-search">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '<input class="rm-search-input" type="text" placeholder="搜索省份 / 城市" autocomplete="off" />' +
      '<button class="rm-search-clear" type="button">×</button>' +
      '</div>' +
      '<div class="rm-list" id="rmList">' + nr.map(function (r) {
        return '<div class="rm-group" data-k="' + provKey(r).replace(/"/g, '&quot;') + '">' +
          '<div class="rm-group-head">' +
          '<span class="rm-prov-name">' + r.province + '</span>' +
          (r.count ? '<span class="rm-count">可开放 ' + r.count + ' 席</span>' : '') +
          badge(r) + '</div>' +
          '<div class="rm-group-city">' + cityRows(r) + '</div>' +
          '</div>';
      }).join('') +
      '<div class="rm-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><b>未找到匹配的区域</b><span>换个省份或城市关键词试试</span></div>' +
      '</div>' +
      '<div class="rm-foot">区域数据由总部招商中心维护 · 实时更新</div></div>';
    document.body.appendChild(modal);
    requestAnimationFrame(function () { modal.classList.add('open'); });
    modal.addEventListener('click', function (e) { if (e.target === modal) DETAIL.closeRegionMap(); });
    /* 搜索：模糊匹配省份/城市，输入即过滤，空结果显示占位 */
    var input = modal.querySelector('.rm-search-input');
    var clearBtn = modal.querySelector('.rm-search-clear');
    var emptyEl = modal.querySelector('.rm-empty');
    var groupEls = modal.querySelectorAll('.rm-group');
    function applyFilter() {
      var q = (input.value || '').trim().toLowerCase();
      var hit = 0;
      groupEls.forEach(function (el) {
        var ok = !q || (el.getAttribute('data-k') || '').toLowerCase().indexOf(q) !== -1;
        el.style.display = ok ? '' : 'none';
        if (ok) hit++;
      });
      clearBtn.classList.toggle('show', !!q);
      emptyEl.classList.toggle('show', !!q && hit === 0);
    }
    input.addEventListener('input', applyFilter);
    clearBtn.addEventListener('click', function () { input.value = ''; applyFilter(); input.focus(); });
  }

  function closeRegionMap() {
    var modal = document.getElementById('regionMapModal');
    if (modal) { modal.classList.remove('open'); setTimeout(function () { if (modal.parentNode) modal.remove(); }, 300); }
  }
  /* _mapZoom 已随地图组件移除 */
  /* ================= 发布信息（publish）：信息工作台发布项的通用详情渲染器 ================= */
  /* 发布者自持信息（isFree 已放行），完整结构化字段 → 关键参数/描述/联系/发布主体/流程/保障 */
  /* 编辑器动态字段组中文标题映射（trade/talent 等走通用渲染器时的「业务专属信息」区块） */
  var _DYN_TITLES = {
    'spec':'核心参数','priceRange':'价格与计价','priceBasis':'计价依据','trade':'交易·结算条款','deliveryRadius':'交付与配送','deliveryCapacity':'供应能力','deliveryEta':'交货时效','deliveryCost':'配送费用','quals':'资质标签','docs':'可提供质量证明','warranty':'质量与售后承诺','flow':'流程',
    'specs':'核心技术参数','feeRange':'费用区间','feeRows':'费用明细','feeTotal':'合计参考','promise':'服务承诺','history':'设备履历',
    'workforce':'工种需求明细','wage':'工资与计价','compliance':'合规保障','foremanName':'班组长/对接人',
    'fleet':'运力速览','capacity':'运力说明','dispatch':'调度响应','vehicles':'车辆配置','pricing':'计价方式','settle':'结算与开票','guarantee':'服务保障',
    'companyInfo':'企业基本信息','qualPack':'资质与证照','coopTerms':'合作模式与核心条件','feeStructure':'费用结构','staffConfig':'注册人员配置','benefits':'扶持权益','cases':'已有案例','pdfFiles':'可提供宣传资料','joinProcess':'加盟流程',
    'companyProfile':'企业概况','dealTerms':'交易条款','paymentTerms':'付款条款','finInfo':'财务税务信息','litigation':'司法涉诉','radar':'风险自评雷达','hiddenDebtCommitment':'风险与承诺',
    'intent':'求职意向','basicInfo':'基本信息','certPack':'持有证书','expectedSalary':'期望薪资','regStatus':'注册状态','socialSecurity':'社保情况','workHistory':'工作履历','projectExp':'项目经验','education':'教育背景',
    'jobDesc':'岗位说明','salaryStructure':'薪资结构','requirements':'任职要求','projectInfo':'项目信息','regContinuing':'注册与培训','applyHtml':'投递说明','hireProcess':'招聘流程',
    'serveType':'服务类型','quote':'报价明细','serveProcess':'办理流程','requiredMaterials':'所需材料清单','staffPolicy':'人员与政策','refundPolicy':'退款保障','overdueClause':'超期赔付','serviceCats':'服务类目'
  };
  /* 动态字段组内身份敏感键（与 G3 招商信息表同口径）：未解锁整段模糊 */
  var _DYN_IDENTITY = /法定代表人|法人|股东|股权|信用代码|社会信用|银行|账户|开户行|账号|联系人|姓名|电话|手机|微信|QQ|官网|网址|邮箱|详细地址|住址/;
  /* 编辑器动态字段组 → 详情「业务专属信息」区块（kvlist/标签/流程/文本四种形态） */
  function renderDynFieldsBlock(df, locked) {
    if (!df || typeof df !== 'object') return '';
    var out = '';
    Object.keys(df).forEach(function (k) {
      var v = df[k];
      if (v === undefined || v === null || v === '') return;
      var title = _DYN_TITLES[k] || k;
      var inner = '';
      if (Array.isArray(v)) {
        if (!v.length) return;
        if (typeof v[0] === 'string') {
          inner = '<div class="qual-chips">' + v.map(function (s) { return '<span class="tag tag-primary">' + cfgText(s) + '</span>'; }).join('') + '</div>';
        } else if (v[0] && typeof v[0] === 'object') {
          if (v[0].k !== undefined) {
            inner = dList(v.map(function (x) { return { k: cfgText(x.k), v: cfgText(x.v), lock: _DYN_IDENTITY.test(x.k) ? true : undefined }; }), locked);
          } else if (v[0].name !== undefined) {
            inner = '<div class="qual-chips">' + v.map(function (x) { return '<span class="tag tag-primary">' + cfgText(x.name) + (x.level ? ' · ' + cfgText(x.level) : '') + '</span>'; }).join('') + '</div>';
          } else if (v[0].step !== undefined) {
            inner = '<div style="display:flex;flex-direction:column;gap:8px;">' + v.map(function (x, i) {
              return '<div style="display:flex;gap:9px;align-items:flex-start;"><span style="flex:none;width:22px;height:22px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--primary-dim));color:var(--text-inv);font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">' + (i + 1) + '</span>' +
                '<div style="flex:1;min-width:0;"><div style="font-size:12.5px;font-weight:600;color:var(--text-1);">' + cfgText(x.title || x.step) + '</div>' +
                (x.duration ? '<div style="font-size:10.5px;color:var(--text-3);margin-top:1px;">' + cfgText(x.duration) + '</div>' : '') +
                (x.desc ? '<div style="font-size:11px;color:var(--text-3);margin-top:2px;line-height:1.5;">' + cfgText(x.desc) + '</div>' : '') + '</div></div>';
            }).join('') + '</div>';
          } else {
            inner = dList(v.map(function (x) { return { k: cfgText(x.title || x.date || ''), v: cfgText(x.desc || x.company || x.name || ''), lock: _DYN_IDENTITY.test(x.title || '') ? true : undefined }; }), locked);
          }
        }
      } else {
        inner = '<div class="ds-text">' + cfgText(String(v)) + '</div>';
      }
      if (inner) {
        out += '<div style="margin-bottom:12px;"><div style="font-size:12px;font-weight:700;color:var(--text-1);margin-bottom:6px;display:flex;align-items:center;gap:6px;"><span style="width:3px;height:12px;border-radius:2px;background:linear-gradient(180deg,var(--primary),var(--primary-dim));"></span>' + title + '</div>' + inner + '</div>';
      }
    });
    return out;
  }
  function publishMeta(r) {
    var meta = [];
    if (r.location) meta.push(mt('pin', r.location));
    return meta;
  }
  function publishHero(r, c) {
    var d = dirTag(r.role || r.dir);
    var price = r.price ? (r.price + (r.unit ? ' ' + r.unit : '')) : '';
    return dHero({ tag: d.txt + ' · ' + (r.category || '发布'), verifiedHint: (r.company ? '已认证 · ' + r.company : '已认证'), title: r.title, price: price, unit: '', meta: publishMeta(r) });
  }
  function publishBody(r, c) {
    var locked = !UnlockStore.isUnlocked(r);
    var h = '';
    var params = [];
    var _isTrade = r.category === '建企买卖';
    var _isFranchise = r.category === '资质招商';
    var _tradeSupply = _isTrade && ((r.role || r.dir) === 'supply');
    if (r.category) params.push({ k: '品类', v: r.category });
    /* 子类 / 品名：三段式权威展示块（品类行保留在参数表内；子类可点击 → 搜索页；品名带来源徽标；自定义保留提交原文溯源） */
    var _subBlock = '';
    if (r.subCate || r.subType || r.subNorm || r.subRaw) {
      var _subCate = r.subCate || '';
      var _subName = r.subNorm || r.subType || '';
      var _subOrigin = r.subOrigin || '';
      var _subRaw = r.subRaw || '';
      /* 旧数据兜底：仅有品名（subType/sub）而无受控子类时，按词库对品名/标题做归类猜测 */
      if (!_subCate && _subName && window.EngchainCatalog && EngchainCatalog.guessRecord) {
        try {
          var _g = EngchainCatalog.guessRecord({ category: r.category || r.cat, subType: _subName, title: r.title });
          if (_g && _g.subCate) { _subCate = _g.subCate; if (!_subOrigin) _subOrigin = ''; }
        } catch (e) {}
      }
      var _subRows = '';
      if (_subCate) {
        var _bizKey = ENGCHAIN_BIZ[r.category] || r.bizKey || '';
        /* 搜索已下沉到各频道：子类链接直达对应频道页并带入关键词（原「搜索中心」页已下线） */
        var _searchHref;
        if (_bizKey === 'franchise') {
          _searchHref = '../franchise/index.html?q=' + encodeURIComponent(_subCate);
        } else if (_bizKey === 'trade') {
          _searchHref = '../trade/index.html?q=' + encodeURIComponent(_subCate);
        } else if (_bizKey === 'personnel' || _bizKey === 'talent') {
          _searchHref = '../personnel/index.html?q=' + encodeURIComponent(_subCate);
        } else if (_bizKey === 'agency') {
          _searchHref = '../agency/index.html?q=' + encodeURIComponent(_subCate);
        } else {
          _searchHref = '../supply/list.html?q=' + encodeURIComponent(_subCate);
        }
        _subRows += '<div class="spt-row"><span class="spt-k">子类</span><span class="spt-v"><a class="sub-cate-link" href="' + _searchHref + '">' + escHtml(_subCate) + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" class="sub-cate-arrow"><path d="M7 17L17 7M8 7h9v9"/></svg></a></span></div>';
      } else {
        _subRows += '<div class="spt-row"><span class="spt-k">子类</span><span class="spt-v"><span class="sub-cate-link sub-cate-link--none">未分类</span></span></div>';
      }
      /* 品名：标准品名绿标 / 自定义灰标；提交原文与标准名不一致时降级展示 */
      if (_subName && _subName !== _subCate) {
        var _badge = _subOrigin === 'standard'
          ? '<span class="sub-badge sub-badge--std">标准品名</span>'
          : (_subOrigin === 'custom' ? '<span class="sub-badge sub-badge--cus">自定义 · 待核验</span>' : '');
        _subRows += '<div class="spt-row"><span class="spt-k">品名</span><span class="spt-v"><span class="sub-name">' + escHtml(_subName) + '</span>' + _badge + '</span></div>';
        if (_subRaw && _subRaw !== _subName && _subOrigin === 'custom') {
          _subRows += '<div class="spt-row sub-raw-row"><span class="spt-k">提交原文</span><span class="spt-v"><span class="sub-raw">' + escHtml(_subRaw) + '</span></span></div>';
        }
      }
      if (_subRows) _subBlock = '<div class="spec-table sub-triple-table">' + _subRows + '</div>';
    }
    if (r.qty) params.push({ k: _isTrade ? '转让标的 / 股权比例' : '数量 / 规模', v: r.qty });
    /* spec 标签按品类语义：建企买卖=核心资质（标的）；资质招商=总部资质包（认证只读）；其余=规格/参数 */
    if (r.spec) params.push({ k: _isTrade ? '核心资质（标的）' : (_isFranchise ? '总部资质包' : '规格 / 参数'), v: r.spec });
    var _pl = _isTrade
      ? (_tradeSupply ? '转让价' : '意向预算')
      : ({ '招聘': '薪资范围', '求职': '期望薪资', '资质招商': '意向费用' }[r.category]);
    if (r.price) params.push({ k: _pl || (r.role === 'supply' ? '报价单价' : '预算区间'), v: r.price + (r.unit ? ' ' + r.unit : '') });
    if (r.delivery) params.push({ k: _isTrade ? '变更周期与交接' : '交付 / 工期', v: r.delivery });
    /* 通用资质行（仅历史数据可能有值，新数据该字段恒空）：按发布方向正名——
       供应方自填的是“我方资质”，需求/采购方才是对对方的“资质要求”；建企买卖不渲染（见专业资质区） */
    var _isSupply = (r.role || r.dir) === 'supply';
    if (r.qualification && !_isTrade) params.push({ k: _isSupply ? '我方资质' : '资质要求', v: r.qualification });
    /* 建企买卖收购需求：标的四要素（标的/负债/人员/税务） */
    if (r.tradeInfo) {
      var _ti = r.tradeInfo;
      if (_ti.qualCat) params.push({ k: '目标资质', v: _ti.qualCat + (_ti.level ? ' · ' + _ti.level : '') + (_ti.anxu ? ' · ' + _ti.anxu : '') });
      if (_ti.region) params.push({ k: '目标区域', v: _ti.region });
      if (_ti.debt) params.push({ k: '负债要求', v: _ti.debt });
      if (_ti.staff) params.push({ k: '人员要求', v: _ti.staff });
      if (_ti.tax) params.push({ k: '税务要求', v: _ti.tax });
    }
    if (r.tags && r.tags.length) params.push({ k: '标签', v: r.tags.join(' · ') });
    if (params.length) h += sec('关键参数', _subBlock + dList(params));
    else if (_subBlock) h += sec('关键参数', _subBlock);
    /* 业务专属信息：编辑器动态字段组（trade/talent 等走通用渲染器时的完整业务数据展示） */
    var dynBlock = renderDynFieldsBlock(r.dynFields, locked);
    if (dynBlock) h += sec('业务专属信息', dynBlock);
    if (r.description) h += sec('详细描述', '<div class="ds-text">' + renderMarkdown(sanitizeMdText(r.description, locked, { selfName: selfNameOf(r, c) })) + '</div>');
    var cc = r.contact || {};
    var contactRows = [];
    if (cc.name) contactRows.push({ k: '联系人', v: cc.name });
    if (cc.phone) contactRows.push({ k: '联系电话', v: Lock.partial(cc.phone, locked) });
    if (cc.wechat) contactRows.push({ k: '微信号', v: Lock.full(cc.wechat, locked) });
    if (r.address) contactRows.push({ k: '联系地址', v: Lock.full(r.address, locked) });
    if (contactRows.length) h += sec('联系方式', dList(contactRows));
    var subject = [];
    if (r.company) subject.push({ k: '发布主体', v: r.company });
    if (r.address) subject.push({ k: '主体地址', v: r.address });
    if (subject.length) h += sec('发布主体', dList(subject));
    h += sec('对接流程', '<div class="ds-text"><div style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--text-2);line-height:1.6;">' +
      '<div style="display:flex;align-items:center;gap:6px;"><span style="color:var(--primary-dim);font-family:var(--font-num);font-weight:700;">1</span>平台核验信息真实性，双方实名认证</div>' +
      '<div style="display:flex;align-items:center;gap:6px;"><span style="color:var(--primary-dim);font-family:var(--font-num);font-weight:700;">2</span>线上沟通留痕，确认需求 / 报价与交付细节</div>' +
      '<div style="display:flex;align-items:center;gap:6px;"><span style="color:var(--primary-dim);font-family:var(--font-num);font-weight:700;">3</span>签订标准合同，节点资金第三方监管</div>' +
      '<div style="display:flex;align-items:center;gap:6px;"><span style="color:var(--primary-dim);font-family:var(--font-num);font-weight:700;">4</span>验收结算，纠纷平台介入调解</div></div></div>');
    h += Lock.inline(locked, '解锁联系方式，直接对接发布方', '完整电话 · 微信 · 成交确认', unlockCreditText(r));
    return h;
  }
  byType.publish = {
    label: '发布信息', verified: '已认证', inlineLock: true,
    ctaText: function (r, unlocked) { return unlocked ? '联系发布方 · 信息已解锁' : '解锁联系方式'; },
    ctaLocked: '解锁联系方式',
    hero: function (r, c) { return publishHero(r, c); },
    sections: function (r, c) { return publishBody(r, c); },
    lockRows: function () { return []; },
    unlockItems: function () { return ['发布方完整联系电话', '微信号', '精确联系地址', '成交 / 报价明细', '资质与证明文件']; }
  };
  /* 跨 tab 自动重渲染：收藏状态变更后同步按钮 */
  function syncFavBtn() {
    try {
      if (!_currentRec) return;
      var favBtn = document.querySelector('[data-act="fav"], .action-fav, [data-action="fav"], .fav-btn');
      if (!favBtn) {
        var btns = document.querySelectorAll('.actionbar button, .bar-actions button, .detail-actionbar button');
        for (var i = 0; i < btns.length; i++) {
          if (btns[i].dataset && (btns[i].dataset.act === 'fav' || btns[i].dataset.action === 'fav')) { favBtn = btns[i]; break; }
          if (btns[i].querySelector && btns[i].querySelector('use[href="#i-fav"]')) { favBtn = btns[i]; break; }
        }
      }
      if (favBtn && window.FavoriteStore) {
        if (FavoriteStore.has(_currentRec.id)) favBtn.classList.add('active');
        else favBtn.classList.remove('active');
      }
    } catch (e) { console.warn('syncFavBtn failed:', e); }
  }
  var _detailRerender = null;
  function _detailRefresh() { if (_detailRerender) clearTimeout(_detailRerender); _detailRerender = setTimeout(syncFavBtn, 100); }
  window.addEventListener('storage', function (e) { if (e.key === 'engchain-favorites') _detailRefresh(); });
  window.addEventListener('engchain:favorite', _detailRefresh);
  window.addEventListener('engchain:store-change', function (e) { if (e && e.detail && e.detail.key === 'engchain-favorites') _detailRefresh(); });
  /* [FEAT 退款回收权益] 退款结算在其他页面/标签回收了解锁记录后，本页若仍展示着已解锁内容，
     立刻回退为锁定态（避免「钱已退、页面还开着联系方式」的错觉） */
  window.addEventListener('engchain-unlock-changed', function () {
    try {
      var rec = DETAIL._currentRec;
      if (!rec) return;
      if (UnlockStore.isUnlocked(rec)) return;
      var cta = document.getElementById('cta');
      var la = document.getElementById('lock-area');
      var showingUnlocked = (cta && /已解锁|已开通/.test(cta.textContent || '')) || (la && la.classList.contains('unlocked'));
      if (showingUnlocked) location.reload();
    } catch (e) { }
  });
  /* 设计验收预览专用：?openpay=1 自动点开解锁弹窗，方便截图比对，不参与业务判断 */
  try {
    if (/(^|[?&])openpay=1(&|$)/.test(location.search)) {
      setTimeout(function () {
        try {
          var cta = document.getElementById('cta');
          if (cta) cta.click();
        } catch (e) { console.warn('preview openPay failed:', e); }
      }, 450);
    }
  } catch (e) { }
  return { byType: byType, attach: attach, viewCert: viewCert, viewPdf: viewPdf, downloadPdf: downloadPdf, openRegionMap: openRegionMap, closeRegionMap: closeRegionMap, _currentRec: null, syncFavBtn: syncFavBtn, UnlockStore: UnlockStore }; /* [FIX BM-014/BM-016] 对外暴露 UnlockStore 供跨页/跨脚本访问 */
})();

