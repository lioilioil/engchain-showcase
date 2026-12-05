/* ============================================================================
   ec-search-state.js · v1.4.1 (2026-11-23)
   「首页内蒙版搜索态」统一组件（window.ECSearchState），可被首页 / 发现页 /
   四个垂直频道页等多页复用。

   口径（归档定稿 PRD-搜索状态页定稿.md / UI-搜索状态页视觉规范.md）：
   - 蒙版态内容仅：搜索输入行 / 最近搜索 / 热门搜索 / 实时结果 / 查看全部；
   - 不包含分类直达、范围条（全部/资源/供需/服务），组件内不出现相关 DOM/类/数据；
   - 遮罩复用既有 --lgp-* 令牌与 z-index 栈（scrim 55 / panel 58）；
   - 关闭路径：取消 / 点蒙版空白 / 系统后退(popstate) / Esc；关闭还原原滚动位置；
   - 深链：?<triggerParam>=1[&<queryParam>=词] 打开；关闭时清掉参数。

   对外 API：
     ECSearchState.open(config)        打开搜索态（config 见下）
     ECSearchState.close()             关闭搜索态
     ECSearchState.isOpen()            当前是否打开
     ECSearchState.initFromUrl(config) 页面加载时：URL 带 triggerParam=1 则就地打开
     ECSearchState.bindTrigger(sel, config) 给入口元素绑点击打开（链式可复用于多页）

   config（全部可选，缺省值见 DEFAULTS）：
     dataSource   Array | function() -> Array   数据源（归一化前的原始条目）
     match        (item, kw) => boolean         关键词过滤，默认 ECSearch.match
     score        (item, kw) => number          可选：结果排序权重
     placeholder  string                       输入框占位文案
     emptyTitle   string                        空结果标题（支持 {kw} 占位）
     emptyDesc    string                        空结果副文案
     hotWords     Array<string | [word, flag]>  热门词（可带角标）
     historyKey   string                        最近搜索 localStorage key
     historyMax   number                        最近搜索条数（默认 8）
     renderCard   (list) => html                结果卡渲染，默认 Cards.renderHome
     onMore       (kw) => void                  「查看全部结果」回调
     triggerParam string                        打开态 URL 参数名（默认 'search'）
     queryParam   string                        关键词 URL 参数名（默认 'q'）
     scroller     selector | Element             需要记录/还原滚动位置的滚动容器
     mount        selector | Element            蒙版挂载容器（默认 .phone）
     resultListId string                        结果列表容器 id（复用 #list 卡片样式）
     maxResults   number                        结果条数上限（默认 30）
     debounce     number                        输入去抖 ms（默认 200）
     countSuffix  string | object                结果计数名词：字符串直接用；对象配合
                                                 countSuffixKey 按当前页签取值（如招聘/人才双值）
     countSuffixKey () => string                 countSuffix 为对象时返回当前键的函数
     panelNote    string                        无历史时面板底部说明文案
     moreText     string                        查看全部按钮文案
     onStateChange (open:boolean) => void       打开/关闭回调
   ============================================================================ */
window.ECSearchState = (function () {
  'use strict';

  var VERSION = '1.4.1';

  /* 全站唯一全局热词表（产品终稿 2026-11-23）：前 3 条带「热」角标，
     八条均经真实数据实测 ≥3 命中；首页 / 发现页默认使用，四频道回退同表。
     六页共用此一份，各页 config 不得另写第二套热词。 */
  var GLOBAL_HOT_WORDS = [
    ['招商', '热'], ['租赁', '热'], ['一级注册建造师', '热'],
    '转让', '资质代办', '车队', '砂石', '劳务班组'
  ];

  var DEFAULTS = {
    dataSource: null,
    match: null,
    score: null,
    placeholder: '搜索资源、供需、服务商',
    emptyTitle: '没有找到「{kw}」',
    emptyDesc: '换个说法试试',
    hotWords: GLOBAL_HOT_WORDS,
    historyKey: 'engchain-search-history',
    historyMax: 8,
    renderCard: null,
    onMore: null,
    triggerParam: 'search',
    queryParam: 'q',
    scroller: '.phone > .scroll',
    mount: '.phone',
    resultListId: 'list',
    maxResults: 30,
    debounce: 200,
    countSuffix: null,
    countSuffixKey: null,
    /* J 族：进入搜索态时输入框预填的种子词；string 或 {tabKey: word} 双值（J5：组件内不写业务词，由各页 cfg 传入） */
    seedWord: null,
    seedWordKey: null,
    /* H 族：面板内标题行文案（逐页，≤6 字不换行）；空串则不渲染标题行 */
    panelTitle: '',
    /* I 族：面板内业务介绍条 {image, title, sub}；null 则不渲染；图片失败自动收起 */
    intro: null,
    /* 首次进入是否自动聚焦输入框；移动端默认 false，避免自动弹键盘（J1） */
    autoFocus: false,
    panelNote: '支持标题、品类、城市、企业、标签等全字段匹配',
    moreText: '查看全部结果',
    onStateChange: null
  };

  var ICON = {
    search: '<svg class="ecss-si" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    clear: '✕',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
  };

  var state = null;

  /* ---------- 工具 ---------- */
  function norm(s) {
    if (window.ECSearch && ECSearch.norm) return ECSearch.norm(s);
    return String(s == null ? '' : s).replace(/[\s\u3000]+/g, ' ').trim().toLowerCase();
  }
  function $(sel, root) { return typeof sel === 'string' ? (root || document).querySelector(sel) : sel; }
  function resolveEl(sel, fallback) {
    if (sel == null) return fallback;
    var el = $(sel);
    return el || fallback;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function readHistory(key) {
    try {
      var raw = localStorage.getItem(key);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (x) { return norm(x); }) : [];
    } catch (e) { return []; }
  }
  function writeHistory(key, arr, max) {
    var lim = typeof max === 'number' && max > 0 ? max : DEFAULTS.historyMax;
    try { localStorage.setItem(key, JSON.stringify(arr.slice(0, lim))); } catch (e) {}
  }

  /* ---------- DOM 构建（仅一次） ---------- */
  function buildRoot(cfg) {
    var root = document.createElement('div');
    root.className = 'ecss-root';
    root.setAttribute('data-ecss', 'root');
    root.hidden = false;
    root.innerHTML =
      '<div class="ecss-scrim" data-ecss="scrim"></div>' +
      '<div class="ecss-panel" role="dialog" aria-label="全局搜索">' +
        (cfg.panelTitle ? '<div class="ecss-title">' + esc(cfg.panelTitle) + '</div>' : '') +
        '<div class="ecss-head">' +
          '<div class="ecss-field">' + ICON.search +
            '<input type="search" data-ecss="input" autocomplete="off" ' +
              'placeholder="' + esc(cfg.placeholder) + '" aria-label="搜索关键词">' +
            '<button type="button" class="ecss-clear" data-ecss="clear" aria-label="清空输入">' + ICON.clear + '</button>' +
          '</div>' +
          '<button type="button" class="ecss-cancel" data-ecss="cancel">取消</button>' +
        '</div>' +
        '<div class="ecss-body">' +
          '<div class="ecss-view" data-ecss="panel">' +
            (cfg.intro ?
              '<div class="ecss-intro" data-ecss="intro">' +
                '<img class="ecss-intro-media" data-ecss="intro-img" src="' + esc(cfg.intro.image) + '" alt=""' +
                  (cfg.intro.position ? ' style="object-position:' + esc(cfg.intro.position) + '"' : '') + '>' +
                '<div class="ecss-intro-mask"></div>' +
                '<div class="ecss-intro-body">' +
                  '<div class="ecss-intro-title">' + esc(cfg.intro.title) + '</div>' +
                  '<div class="ecss-intro-sub">' + esc(cfg.intro.sub) + '</div>' +
                '</div>' +
              '</div>' : '') +
            '<section class="ecss-sec" data-ecss="recent-sec" hidden>' +
              '<div class="ecss-sec-head">' +
                '<span class="ecss-sec-title">最近搜索</span>' +
                '<button type="button" class="ecss-sec-act" data-ecss="clear-hist">清空</button>' +
              '</div>' +
              '<div class="ecss-recent" data-ecss="recent"></div>' +
            '</section>' +
            '<section class="ecss-sec" data-ecss="hot-sec">' +
              '<div class="ecss-sec-head">' +
                '<span class="ecss-sec-title">热门搜索</span>' +
                '<span class="ecss-res-hint">本周工程链热搜</span>' +
              '</div>' +
              '<div class="ecss-hot" data-ecss="hot"></div>' +
            '</section>' +
            '<div class="ecss-note" data-ecss="note" hidden></div>' +
          '</div>' +
          '<div class="ecss-view" data-ecss="result" hidden>' +
            '<div class="ecss-res-head">' +
              '<span class="ecss-res-count" data-ecss="count"></span>' +
              '<span class="ecss-res-hint" data-ecss="hint"></span>' +
              '<button type="button" class="ecss-res-filter" data-ecss="filter" hidden></button>' +
            '</div>' +
            '<div class="ecss-list" data-ecss="list"></div>' +
            '<div class="ecss-more" data-ecss="more" hidden>' +
              '<button type="button" data-ecss="more-btn">' + esc(cfg.moreText) + ' <b data-ecss="more-n"></b> ›</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    $(cfg.mount).appendChild(root);
    var els = {
      root: root,
      scrim: root.querySelector('[data-ecss="scrim"]'),
      panelBox: root.querySelector('.ecss-panel'),
      field: root.querySelector('.ecss-field'),
      input: root.querySelector('[data-ecss="input"]'),
      clearBtn: root.querySelector('[data-ecss="clear"]'),
      cancelBtn: root.querySelector('[data-ecss="cancel"]'),
      panelView: root.querySelector('[data-ecss="panel"]'),
      resultView: root.querySelector('[data-ecss="result"]'),
      intro: root.querySelector('[data-ecss="intro"]'),
      introImg: root.querySelector('[data-ecss="intro-img"]'),
      recentSec: root.querySelector('[data-ecss="recent-sec"]'),
      recent: root.querySelector('[data-ecss="recent"]'),
      clearHist: root.querySelector('[data-ecss="clear-hist"]'),
      hot: root.querySelector('[data-ecss="hot"]'),
      note: root.querySelector('[data-ecss="note"]'),
      count: root.querySelector('[data-ecss="count"]'),
      list: root.querySelector('[data-ecss="list"]'),
      more: root.querySelector('[data-ecss="more"]'),
      moreBtn: root.querySelector('[data-ecss="more-btn"]'),
      moreN: root.querySelector('[data-ecss="more-n"]'),
      filter: root.querySelector('[data-ecss="filter"]')
    };
    els.list.id = cfg.resultListId;
    /* I3：图片加载失败收起介绍条，不保留空占位、不出现破图图标 */
    if (els.introImg) {
      els.introImg.addEventListener('error', function () {
        if (els.intro) els.intro.classList.add('is-failed');
      });
    }
    return els;
  }

  /* ---------- 数据 ---------- */
  function resolveItems(cfg) {
    var ds = cfg.dataSource;
    if (ds == null) return [];
    var arr = typeof ds === 'function' ? ds() : ds;
    return Array.isArray(arr) ? arr : [];
  }
  function filterItems(cfg, kw) {
    var m = cfg.match || (window.ECSearch && ECSearch.match) || function (item, k) {
      return String(item && (item.title || item.name || '')).toLowerCase().indexOf(k) >= 0;
    };
    var list = resolveItems(cfg).filter(function (item) { return m(item, kw); });
    if (typeof cfg.score === 'function') {
      list.sort(function (a, b) { return cfg.score(b, kw) - cfg.score(a, kw); });
    }
    return list;
  }

  /* ---------- 历史 ---------- */
  function remember(cfg, kw) {
    if (!kw) return;
    var hist = readHistory(cfg.historyKey).filter(function (x) { return norm(x) !== kw; });
    hist.unshift(kw);
    writeHistory(cfg.historyKey, hist, cfg.historyMax);
  }

  /* ---------- 渲染 ---------- */
  function renderRecent(cfg) {
    var hist = readHistory(cfg.historyKey);
    state.els.recentSec.hidden = hist.length === 0;
    if (!hist.length) return;
    state.els.recent.innerHTML = hist.map(function (w) {
      return '<button type="button" class="ecss-rc" data-ecss-word="' + esc(w) + '">' +
        ICON.clock + '<span>' + esc(w) + '</span></button>';
    }).join('');
  }

  function renderHot(cfg) {
    var words = cfg.hotWords || [];
    state.els.hot.innerHTML = words.map(function (entry, i) {
      var w = Array.isArray(entry) ? entry[0] : entry;
      var flag = Array.isArray(entry) ? entry[1] : '';
      var rank = i + 1;
      return '<button type="button" class="ecss-hot-item" data-ecss-word="' + esc(w) + '">' +
        '<span class="ecss-hot-rank' + (rank <= 3 ? ' is-top' : '') + '">' + rank + '</span>' +
        '<span class="ecss-hot-name">' + esc(w) + '</span>' +
        (flag ? '<span class="ecss-hot-flag">' + esc(flag) + '</span>' : '') +
      '</button>';
    }).join('');
  }

  function renderPanel(cfg) {
    renderRecent(cfg);
    renderHot(cfg);
    var hist = readHistory(cfg.historyKey);
    state.els.note.hidden = hist.length > 0;
    state.els.note.textContent = cfg.panelNote;
  }

  function renderEmpty(cfg, kw) {
    var title = String(cfg.emptyTitle).replace('{kw}', esc(kw));
    state.els.list.innerHTML =
      '<div class="ecss-empty"><div class="empty-state">' +
        '<div class="e-icon">' + ICON.empty + '</div>' +
        '<div class="e-title">' + title + '</div>' +
        '<div class="e-desc">' + esc(cfg.emptyDesc) + '</div>' +
      '</div></div>';
  }

  /* ---------- 计数名词 ---------- */
  function resolveSuffix(cfg) {
    var s = cfg.countSuffix;
    if (s == null) {
      try { console.warn('[ec-search-state] 未配置 countSuffix，回退通用「结果」；非首页应按 PM 口径传入本页名词'); } catch (e) {}
      return '结果';
    }
    if (typeof s === 'string') return s;
    if (typeof s === 'object') {
      var key = typeof cfg.countSuffixKey === 'function' ? cfg.countSuffixKey() : cfg.countSuffixKey;
      var hit = s[key];
      if (hit != null) return hit;
      var first = s[Object.keys(s)[0]];
      return first != null ? first : '结果';
    }
    return '结果';
  }

  /* J 族：解析本页种子词。string 直接返回；object 按 seedWordKey（缺省回退 countSuffixKey）取当前 tab 值；
     未配置或解析为空时返回 ''，调用方据此决定是否预填。 */
  function resolveSeedWord(cfg) {
    var s = cfg.seedWord;
    if (s == null) return '';
    if (typeof s === 'string') return s;
    if (typeof s === 'object') {
      var keyFn = typeof cfg.seedWordKey === 'function' ? cfg.seedWordKey
        : (typeof cfg.countSuffixKey === 'function' ? cfg.countSuffixKey : null);
      var key = keyFn ? keyFn() : cfg.seedWordKey;
      var hit = s[key];
      if (hit != null) return hit;
      var first = s[Object.keys(s)[0]];
      return first != null ? first : '';
    }
    return '';
  }

  function renderResults(cfg, kw) {
    var list = filterItems(cfg, kw);
    /* 外部筛选谓词：在关键词匹配结果上叠加 AND 过滤（各页复用自身 applyFilters 判定） */
    if (typeof cfg.filterPredicate === 'function') {
      list = list.filter(cfg.filterPredicate);
    }
    var shown = list.slice(0, cfg.maxResults);
    var render = cfg.renderCard || (window.Cards && Cards.renderHome) || function () { return ''; };
    state.els.count.innerHTML = '共找到 <b>' + list.length + '</b> 条' + esc(resolveSuffix(cfg));
    if (!list.length) {
      renderEmpty(cfg, kw);
      state.els.more.hidden = true;
      return;
    }
    state.els.list.innerHTML = render(shown);
    state.els.more.hidden = false;
    state.els.moreN.textContent = list.length;
  }

  function refreshView(cfg) {
    var kw = norm(state.els.input.value);
    if (!kw) {
      state.els.panelView.hidden = false;
      state.els.resultView.hidden = true;
      /* I2：面板态介绍条可见（结果态隐藏且不占位） */
      if (state.els.intro) state.els.intro.classList.remove('is-hidden');
      renderPanel(cfg);
    } else {
      state.els.panelView.hidden = true;
      state.els.resultView.hidden = false;
      if (state.els.intro) state.els.intro.classList.add('is-hidden');
      renderResults(cfg, kw);
    }
    state.els.clearBtn.classList.toggle('show', !!kw);
  }

  /* ---------- URL ---------- */
  function urlHasTrigger(cfg) {
    try { return new URLSearchParams(location.search).get(cfg.triggerParam) === '1'; } catch (e) { return false; }
  }
  function urlQuery(cfg) {
    try { return norm(new URLSearchParams(location.search).get(cfg.queryParam) || ''); } catch (e) { return ''; }
  }
  function writeUrl(cfg, kw, withTrigger) {
    try {
      var u = new URL(location.href);
      if (withTrigger) u.searchParams.set(cfg.triggerParam, '1'); else u.searchParams.delete(cfg.triggerParam);
      if (kw) u.searchParams.set(cfg.queryParam, kw); else u.searchParams.delete(cfg.queryParam);
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  function pushOpenUrl(cfg, kw) {
    try {
      var u = new URL(location.href);
      u.searchParams.set(cfg.triggerParam, '1');
      if (kw) u.searchParams.set(cfg.queryParam, kw); else u.searchParams.delete(cfg.queryParam);
      history.pushState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  /* ---------- 滚动 ---------- */
  function lockScroll(cfg) {
    var sc = $(cfg.scroller);
    if (!sc) return;
    state.savedScroll = sc.scrollTop;
    sc.classList.add('ecss-locked');
  }
  function unlockScroll(cfg, restore) {
    var sc = $(cfg.scroller);
    if (!sc) return;
    sc.classList.remove('ecss-locked');
    if (restore) {
      try { sc.scrollTop = state.savedScroll || 0; } catch (e) {}
    }
  }

  /* ---------- 事件绑定（仅一次） ---------- */
  function bindEvents(cfg) {
    var els = state.els;

    els.scrim.addEventListener('click', function () { close({ manual: true }); });
    els.cancelBtn.addEventListener('click', function () { close({ manual: true }); });

    /* 面板外层空白区（滚动体/视图背景）点按等同关闭；控件内点按不触发 */
    els.panelBox.addEventListener('click', function (e) {
      if (e.target.closest('button, a, input, .ecss-field, .ecss-rc, .ecss-hot-item')) return;
      close({ manual: true });
    });

    els.clearBtn.addEventListener('click', function (e) {
      e.preventDefault();
      els.input.value = '';
      scheduleCommit();
      els.input.focus();
    });

    els.input.addEventListener('input', function () { scheduleCommit(); });
    els.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit(true);
        try { els.input.blur(); } catch (err) {}
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close({ manual: true });
      }
    });

    els.clearHist.addEventListener('click', function () {
      try { localStorage.removeItem(cfg.historyKey); } catch (e) {}
      renderRecent(cfg);
      state.els.note.hidden = false;
      state.els.note.textContent = cfg.panelNote;
    });

    /* 最近 / 热门：点击即搜（事件委托） */
    [els.recent, els.hot].forEach(function (box) {
      box.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-ecss-word]');
        if (!btn) return;
        var w = btn.getAttribute('data-ecss-word');
        els.input.value = w;
        commit(true);
        try { els.input.blur(); } catch (err) {}
      });
    });

    els.moreBtn.addEventListener('click', function () {
      var kw = norm(els.input.value);
      if (typeof cfg.onMore === 'function') {
        try { cfg.onMore(kw); } catch (e) {}
      }
    });

    /* 结果头「筛选」入口：唤起各页自有筛选底部弹窗 */
    els.filter.addEventListener('click', function () {
      if (cfg.filterEntry && typeof cfg.filterEntry.onClick === 'function') {
        try { cfg.filterEntry.onClick(); } catch (e) {}
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state && state.open) close({ manual: true });
    });

    window.addEventListener('popstate', function () {
      if (state && state.open) close({ via: 'popstate' });
    });
  }

  var commitTimer = null;
  function scheduleCommit() {
    var cfg = state.cfg;
    if (commitTimer) { clearTimeout(commitTimer); commitTimer = null; }
    commitTimer = setTimeout(function () { commit(false); }, cfg.debounce);
  }
  function commit(rememberIt) {
    var cfg = state.cfg;
    if (commitTimer) { clearTimeout(commitTimer); commitTimer = null; }
    var kw = norm(state.els.input.value);
    if (rememberIt) remember(cfg, kw);
    writeUrl(cfg, kw, true);
    refreshView(cfg);
  }

  /* ---------- 对外 ---------- */
  function open(config, opts) {
    var cfg = {};
    var k;
    for (k in DEFAULTS) cfg[k] = DEFAULTS[k];
    if (config) for (k in config) cfg[k] = config[k];

    if (!state) {
      var mount = resolveEl(cfg.mount);
      if (!mount) return;
      state = { cfg: cfg, els: null, open: false, savedScroll: 0, pushed: false };
      state.els = buildRoot(cfg);
      bindEvents(cfg);
    } else {
      state.cfg = cfg;
      state.els.list.id = cfg.resultListId;
      state.els.input.placeholder = cfg.placeholder;
      state.els.moreBtn.childNodes[0].nodeValue = cfg.moreText + ' ';
    }

    /* 筛选入口：未配置则隐藏；配置后展示文案并唤起各页弹窗 */
    var fe = cfg.filterEntry;
    state.els.filter.hidden = !fe;
    state.els.filter.textContent = fe ? fe.text : '';

    if (state.open || state.morphing) return;
    state.open = true;
    state.pushed = !urlHasTrigger(cfg);

    lockScroll(cfg);

    var initialKw;
    if (opts && opts.initialKw != null) initialKw = opts.initialKw;
    else {
      var uq = urlQuery(cfg);
      /* 深链 q 优先；无 URL 词时预填本页种子词（J1：value 精确等于种子词，非 placeholder） */
      initialKw = uq || resolveSeedWord(cfg);
    }
    state.els.input.value = initialKw;
    refreshView(cfg);

    state.els.root.classList.add('is-open');
    document.body.classList.add('ecss-open');
    if (state.pushed) pushOpenUrl(cfg, initialKw);
    else writeUrl(cfg, initialKw, true);

    /* WP6：有入口元素时做共享元素 morph——field 在飞行期间隐藏（is-morphing），
       飞行层从入口飞到 field 几何，落位后移除隐藏类让真实 field 淡入，防跳变 */
    var entry = opts && opts.entry ? $(opts.entry) : null;
    state.entryEl = entry || null;
    if (entry) {
      state.morphing = true;
      state.els.root.classList.add('is-morphing');
      playOpenMorph(entry, initialKw).then(function () {
        if (!state) return;
        state.morphing = false;
        state.els.root.classList.remove('is-morphing');
      });
    }

    /* J1：默认不自动聚焦，避免移动端首次进入弹键盘；仅 cfg.autoFocus=true 时聚焦 */
    if (cfg.autoFocus) {
      setTimeout(function () {
        try { state.els.input.focus({ preventScroll: true }); } catch (e) { try { state.els.input.focus(); } catch (e2) {} }
      }, 60);
    }

    if (typeof cfg.onStateChange === 'function') { try { cfg.onStateChange(true); } catch (e) {} }
  }

  function close(opts) {
    if (!state || !state.open) return;
    var cfg = state.cfg;
    if (commitTimer) { clearTimeout(commitTimer); commitTimer = null; }

    /* URL / 历史处理（与视觉解耦，立即执行） */
    function finishUrl() {
      if (opts && opts.via === 'popstate') {
        /* 浏览器已回退到上一条记录；仅清参数做兜底 */
        writeUrl(cfg, '', false);
        state.pushed = false;
      } else if (state.pushed) {
        /* 手动关闭：回退掉打开时压入的历史条目，popstate 回调见 open 守卫 */
        state.pushed = false;
        writeUrl(cfg, '', false);
        try { history.back(); } catch (e) {}
      } else {
        writeUrl(cfg, '', false);
      }
    }

    var entry = state.entryEl;
    state.open = false;
    unlockScroll(cfg, true);
    finishUrl();

    if (entry) {
      /* WP6 反播：真实 field 隐藏，ghost 从 field 飞回入口；
         is-open 同步移除让 scrim/panel 淡出（ghost 是 .phone 直接子层，不受 panel 淡出影响） */
      state.morphing = true;
      state.els.root.classList.add('is-morphing');
      state.els.root.classList.remove('is-open');
      document.body.classList.remove('ecss-open');
      playCloseMorph(entry).then(function () {
        if (!state) return;
        state.morphing = false;
        state.els.root.classList.remove('is-morphing');
      });
    } else {
      /* 无入口（深链）/降级：直接收起蒙版 */
      state.els.root.classList.remove('is-open');
      document.body.classList.remove('ecss-open');
    }

    if (typeof cfg.onStateChange === 'function') { try { cfg.onStateChange(false); } catch (e) {} }
  }

  /* ==================== WP6：共享元素 morph（FLIP + 飞行层） ==================== */
  var OPEN_MS = 320, CLOSE_MS = 220;
  var E_EMPH = 'cubic-bezier(0.16,1,0.3,1)';
  var E_OUT = 'cubic-bezier(0,0,0.2,1)';

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function fitScaleNum() {
    try {
      var n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fit-scale'));
      return isFinite(n) && n > 0 ? n : 1;
    } catch (e) { return 1; }
  }
  function phoneNode() { return document.querySelector('.phone'); }
  /* 视口 rect → phone 本地坐标（反算 fit-scale；transform-origin top center） */
  function toLocal(rect) {
    var phone = phoneNode();
    var pr = phone.getBoundingClientRect();
    var s = fitScaleNum();
    return {
      left: (rect.left - pr.left) / s,
      top: (rect.top - pr.top) / s,
      width: rect.width / s,
      height: rect.height / s
    };
  }
  /* 入口是否仍在视口内；已滚出则不做起点位移（避免从屏幕外飞入） */
  function inViewport(rect) {
    return rect.bottom > 0 && rect.top < window.innerHeight &&
           rect.right > 0 && rect.left < window.innerWidth;
  }
  function waapiSupported() {
    return typeof Element.prototype.animate === 'function';
  }

  /* 构建飞行层：克隆入口（保留其外壳视觉作为起点），原内容包入 from 层，附加目标内容 to 层 */
  function buildGhost(entry, from, word) {
    var phone = phoneNode();
    var ghost = entry.cloneNode(true);
    ghost.classList.add('ecss-fly');
    ghost.removeAttribute('id');
    ghost.setAttribute('data-ecss', 'fly');
    /* 清除可能存在的内联几何，统一显式定位 */
    ghost.style.cssText = '';
    ghost.style.position = 'absolute';
    ghost.style.zIndex = '59';
    ghost.style.margin = '0';
    ghost.style.left = from.left + 'px';
    ghost.style.top = from.top + 'px';
    ghost.style.width = from.width + 'px';
    ghost.style.height = from.height + 'px';
    /* 原入口内容包入 from 层（用于飞行前段淡出） */
    var fromLayer = document.createElement('div');
    fromLayer.className = 'ecss-fly-from';
    while (ghost.firstChild) fromLayer.appendChild(ghost.firstChild);
    /* 目标内容 to 层：放大镜 + 种子词，对齐 field 内布局（飞行后段淡入） */
    var toLayer = document.createElement('div');
    toLayer.className = 'ecss-fly-to';
    toLayer.innerHTML = ICON.search +
      '<span class="ecss-fly-word">' + esc(word) + '</span>';
    ghost.appendChild(fromLayer);
    ghost.appendChild(toLayer);
    phone.appendChild(ghost);
    return { ghost: ghost, fromLayer: fromLayer, toLayer: toLayer };
  }

  /* 打开 morph：entry 起点 → field 终点；返回 Promise，结束时 ghost 已移除 */
  function playOpenMorph(entry, word) {
    return new Promise(function (resolve) {
      var field = state.els.field;
      var g;
      try {
        if (!waapiSupported() || reducedMotion()) return resolve(false);
        var entryRect = entry.getBoundingClientRect();
        if (!inViewport(entryRect)) return resolve(false);
        var from = toLocal(entryRect);
        var to = toLocal(field.getBoundingClientRect());
        var parts = buildGhost(entry, from, word);
        g = parts.ghost;
        var ecs = getComputedStyle(entry);
        var fcs = getComputedStyle(field);
        /* 容器几何 + 外壳视觉关键帧（不扭曲内容，直接插值盒模型） */
        var box = g.animate([
          { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px',
            backgroundColor: ecs.backgroundColor, borderRadius: ecs.borderRadius, boxShadow: ecs.boxShadow },
          { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px',
            backgroundColor: fcs.backgroundColor, borderRadius: fcs.borderRadius, boxShadow: fcs.boxShadow }
        ], { duration: OPEN_MS, easing: E_EMPH, fill: 'forwards' });
        /* 入口内容前段淡出，目标内容后段淡入（offset 区间留出交叉带） */
        parts.fromLayer.animate([
          { opacity: 1, offset: 0 }, { opacity: 0, offset: 0.55 }
        ], { duration: OPEN_MS, easing: 'linear', fill: 'forwards' });
        parts.toLayer.animate([
          { opacity: 0, offset: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 1, offset: 0.85 }
        ], { duration: OPEN_MS, easing: 'linear', fill: 'forwards' });
        box.finished.then(function () {
          g.remove();
          if (state) state.ghost = null;
          resolve(true);
        }).catch(function () { if (g && g.parentNode) g.remove(); resolve(false); });
        if (state) state.ghost = g;
      } catch (e) {
        if (g && g.parentNode) g.remove();
        resolve(false);
      }
    });
  }

  /* 关闭 morph：field 终点 → entry 起点反播 */
  function playCloseMorph(entry) {
    return new Promise(function (resolve) {
      var field = state.els.field;
      var g;
      try {
        if (!waapiSupported() || reducedMotion()) return resolve(false);
        var entryRect = entry.getBoundingClientRect();
        /* 入口已不在视口（滚动位置变化等）：直接淡出，不强行飞回 */
        if (!inViewport(entryRect)) return resolve(false);
        var to = toLocal(entryRect);
        var from = toLocal(field.getBoundingClientRect());
        var parts = buildGhost(entry, to, state.els.input.value);
        g = parts.ghost;
        /* 关闭方向：起点是 field 形态，终点是入口形态，故把 ghost 先摆到 field 几何 */
        g.style.left = from.left + 'px';
        g.style.top = from.top + 'px';
        g.style.width = from.width + 'px';
        g.style.height = from.height + 'px';
        var ecs = getComputedStyle(entry);
        var fcs = getComputedStyle(field);
        var box = g.animate([
          { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px',
            backgroundColor: fcs.backgroundColor, borderRadius: fcs.borderRadius, boxShadow: fcs.boxShadow },
          { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px',
            backgroundColor: ecs.backgroundColor, borderRadius: ecs.borderRadius, boxShadow: ecs.boxShadow }
        ], { duration: CLOSE_MS, easing: E_OUT, fill: 'forwards' });
        /* 关闭时目标内容（field 形态）先显示，飞回中淡出；入口内容后段淡入 */
        parts.fromLayer.animate([
          { opacity: 0, offset: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 1 }
        ], { duration: CLOSE_MS, easing: 'linear', fill: 'forwards' });
        parts.toLayer.animate([
          { opacity: 1, offset: 0 }, { opacity: 0, offset: 0.6 }
        ], { duration: CLOSE_MS, easing: 'linear', fill: 'forwards' });
        box.finished.then(function () {
          g.remove();
          if (state) state.ghost = null;
          resolve(true);
        }).catch(function () { if (g && g.parentNode) g.remove(); resolve(false); });
        if (state) state.ghost = g;
      } catch (e) {
        if (g && g.parentNode) g.remove();
        resolve(false);
      }
    });
  }

  /* 外部筛选条件变更后回刷面板：按当前输入词 + 最新谓词重算结果与计数，不重开面板 */
  function refresh() {
    if (!state || !state.open) return;
    refreshView(state.cfg);
  }

  function initFromUrl(config) {
    var cfg = {};
    var k;
    for (k in DEFAULTS) cfg[k] = DEFAULTS[k];
    if (config) for (k in config) cfg[k] = config[k];
    if (urlHasTrigger(cfg)) open(config, { initialKw: urlQuery(cfg) });
  }

  function bindTrigger(selector, config) {
    var el = $(selector);
    if (!el) return;
    el.addEventListener('click', function (e) {
      e.preventDefault();
      open(config, { entry: el });
    });
  }

  return {
    VERSION: VERSION,
    GLOBAL_HOT_WORDS: GLOBAL_HOT_WORDS,
    open: open,
    close: close,
    refresh: refresh,
    isOpen: function () { return !!(state && state.open); },
    initFromUrl: initFromUrl,
    bindTrigger: bindTrigger
  };
})();
