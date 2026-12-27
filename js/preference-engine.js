/* ============================================================================
   preference-engine.js — 工程链 匹配偏好画像与排序引擎（v2.0）
   ----------------------------------------------------------------------------
   职责：
     1. 读取用户显式偏好（品类 / 细分 / 方向 / 地区），叠加身份、归属地区、
        已发布标签与正向行为信号（收藏 / 投递 / 解锁），派生用户画像；
     2. 对信息条目打分（score）与排序（rank），供首页、三频道首页、详情页同类
        推荐等位置统一调用，保证排序口径单一来源；
     3. 负反馈（不感兴趣）降权、探索位混排、偏好按账号隔离、指标本地采集、
        画像依据汇总与一键清空；
     4. 偏好提交 / 引导弹窗状态（是否已设置、是否已弹过引导）。

   信号优先级：显式勾选 > 解锁行为（付费意向，权重最高）> 投递 > 收藏；
   未勾选的维度才用行为信号补位，避免一次误点长期带偏结果。
   ============================================================================ */
(function (w, d) {
  'use strict';

  /* 平台十大信息品类（bizKey → 可见标签 / 归一化别名 / 是否按方向过滤），
     与发布类型注册表口径一致；dirFree=true 的品类不参与供需方向过滤 */
  var CATS = [
    { v: 'material',    label: '材料',     dirFree: false, cats: ['材料'] },
    { v: 'equipment',   label: '设备',     dirFree: false, cats: ['设备'] },
    { v: 'labor',       label: '劳务',     dirFree: false, cats: ['劳务'] },
    { v: 'agency',      label: '服务商',   dirFree: false, cats: ['服务商', '中介', '中介服务'] },
    { v: 'transport',   label: '运输',     dirFree: false, cats: ['运输'] },
    { v: 'investment',  label: '资金投资', dirFree: false, cats: ['资金投资'] },
    { v: 'franchise',   label: '资质招商', dirFree: true,  cats: ['资质招商', '招商', '加盟'] },
    { v: 'trade',       label: '建企买卖', dirFree: true,  cats: ['建企买卖', '买卖'] },
    { v: 'personnel',   label: '企业招聘', dirFree: true,  cats: ['招聘', '人才招聘'] },
    { v: 'talent',      label: '求职人才', dirFree: true,  cats: ['求职', '人才'] }
  ];
  var CAT_KEYS = CATS.map(function (c) { return c.v; });

  /* 方向用户语言口径：供方=有资源/服务找客户；需方=找采购/合作 */
  var DIR_LABELS = {
    supply: '有资源/服务，找客户',
    demand: '找采购/合作'
  };
  var DIR_SHORT = { supply: '供方', demand: '需方' };

  /* 探索位占比：信息流中保留约 15% 相邻品类 / 热门新发布探索位，避免偏好窄化 */
  var EXPLORE_RATIO = 0.15;
  /* 行为信号权重：解锁（付费意向）> 投递 > 收藏 */
  var BEHAVIOR_W = { unlock: 3, apply: 2, favorite: 1 };

  /* ---------- 账号隔离存储（Demo 层：localStorage 按当前账号键隔离） ---------- */
  var PREF_KEY = 'engchain-prefs';

  function currentUid() {
    try {
      if (w.DataBus && typeof w.DataBus.current === 'function') {
        var u = w.DataBus.current() || {};
        if (u.id) return 'u-' + u.id;
      }
    } catch (e) {}
    return 'guest';
  }

  function readSide() {
    try { return JSON.parse(w.localStorage.getItem(PREF_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function writeSide(o) {
    try { w.localStorage.setItem(PREF_KEY, JSON.stringify(o)); } catch (e) {}
  }
  function accountBox() {
    var s = readSide();
    var uid = currentUid();
    if (!s[uid] || typeof s[uid] !== 'object') s[uid] = {};
    s[uid].prefs = s[uid].prefs || {};
    s[uid].neg = Array.isArray(s[uid].neg) ? s[uid].neg : [];
    s[uid].events = Array.isArray(s[uid].events) ? s[uid].events : [];
    return s;
  }
  function saveAccountBox(s) { writeSide(s); return s; }

  /* ---------- 基础读取 ---------- */
  function matchStore() { return w.MatchStore || null; }

  function sanitizePrefs(raw) {
    var p = raw || {};
    var cats = (Array.isArray(p.cats) ? p.cats : []).filter(function (v) { return CAT_KEYS.indexOf(v) >= 0; });
    var subs = Array.isArray(p.subs) ? p.subs.filter(Boolean) : [];
    var dir = (['', 'supply', 'demand'].indexOf(p.dir || '') >= 0) ? (p.dir || '') : '';
    var location = typeof p.location === 'string' ? p.location : '';
    return {
      cats: cats,
      subs: subs,
      dir: dir,
      location: location,
      submitted: !!p.submitted,
      updatedAt: p.updatedAt || 0
    };
  }

  function readPrefs() {
    var side = accountBox();
    var uid = currentUid();
    var sidePrefs = side[uid] && side[uid].prefs;
    var m = matchStore();
    var legacy = (m && m.read && m.read().preferences) || {};
    /* 优先账号隔离偏好；缺省回退旧 MatchStore 偏好（兼容已落地的本地数据） */
    var merged = Object.assign({}, legacy, sidePrefs || {});
    return sanitizePrefs(merged);
  }

  function configured() { return readPrefs().submitted; }

  function normCat(item) {
    if (w.MatchStore && w.MatchStore.normCat) return w.MatchStore.normCat(item.cat || item.category || '');
    return item.cat || '';
  }

  function catMeta(v) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].v === v) return CATS[i];
    return null;
  }

  /* 解析条目所属品类 bizKey：bizKey 等值 → 标签归一化等值 → typeKey 前缀 */
  function resolveBizKey(item) {
    if (!item) return '';
    if (item.bizKey && CAT_KEYS.indexOf(item.bizKey) >= 0) return item.bizKey;
    for (var i = 0; i < CATS.length; i++) {
      var meta = CATS[i];
      if (meta.cats.indexOf(normCat(item)) >= 0) return meta.v;
      if (item.typeKey && (item.typeKey === meta.v || item.typeKey.indexOf(meta.v + '-') === 0)) return meta.v;
    }
    return item.bizKey || '';
  }

  function catHit(item, v) {
    if (!item) return false;
    return resolveBizKey(item) === v;
  }

  function isDirFree(item) {
    var meta = catMeta(resolveBizKey(item));
    return !!(meta && meta.dirFree);
  }

  function effDir(item) {
    if (w.MatchStore && w.MatchStore.effDir) return w.MatchStore.effDir(item);
    var d = item.dir || item.type || item.role || '';
    return d === 'demand' ? 'demand' : 'supply';
  }

  function cityOf(item) {
    if (w.MatchStore && w.MatchStore.cityOf) return w.MatchStore.cityOf(item);
    return item.city || String(item.location || '').split('·')[0];
  }

  function pool() {
    var m = matchStore();
    try { return (m && m.pool && m.pool()) || []; } catch (e) { return []; }
  }

  /* ---------- 选项统计（偏好页 / 引导弹窗共用） ---------- */
  function catStats() {
    var out = {};
    CATS.forEach(function (c) { out[c.v] = 0; });
    pool().forEach(function (it) {
      var bk = resolveBizKey(it);
      if (out[bk] != null) out[bk] += 1;
    });
    return out;
  }

  function subOptionsOf(selectedCats) {
    var opts = [], parents = {}, seen = {};
    (selectedCats || []).forEach(function (cv) {
      pool().forEach(function (it) {
        if (resolveBizKey(it) !== cv) return;
        var sub = it.sub || it.subType || it.subCate || '';
        if (!sub) return;
        if (!seen[sub]) { seen[sub] = 1; opts.push(sub); parents[sub] = []; }
        if (parents[sub].indexOf(cv) < 0) parents[sub].push(cv);
      });
    });
    return { opts: opts, parents: parents };
  }
  function subStats(selectedCats) { return subOptionsOf(selectedCats); }

  function locStats() {
    var m = {};
    pool().forEach(function (it) {
      var c = cityOf(it);
      if (c) m[c] = (m[c] || 0) + 1;
    });
    var arr = Object.keys(m).map(function (k) { return { v: k, n: m[k] }; });
    arr.sort(function (a, b) { return (b.n - a.n) || (a.v.localeCompare(b.v, 'zh')); });
    return arr;
  }

  /* ---------- 正向行为信号（收藏 1 / 投递 2 / 解锁 3） ---------- */
  function addSignal(sig, it, bk, dir, loc, wgt) {
    if (bk && CAT_KEYS.indexOf(bk) >= 0) sig.cats[bk] = (sig.cats[bk] || 0) + wgt;
    if (dir === 'supply' || dir === 'demand') sig.dirs[dir] = (sig.dirs[dir] || 0) + wgt;
    var c = cityOf(it || { location: loc, city: loc });
    if (c) sig.locs[c] = (sig.locs[c] || 0) + wgt;
    var sub = it && (it.sub || it.subType || it.subCate);
    if (sub) sig.subs[sub] = (sig.subs[sub] || 0) + wgt;
  }

  function behavior() {
    var sig = { cats: {}, dirs: {}, locs: {}, subs: {}, counts: { favorite: 0, apply: 0, unlock: 0 } };
    var idx = {};
    pool().forEach(function (it) { idx[String(it.id)] = it; });

    /* 收藏：权重 1 */
    try {
      if (w.FavoriteStore && FavoriteStore.list) {
        FavoriteStore.list().forEach(function (f) {
          var it = idx[String(f.id)] || f;
          addSignal(sig, it, f.bizKey || resolveBizKey(it), f.dir || effDir(it), f.location || it.location, BEHAVIOR_W.favorite);
          sig.counts.favorite += 1;
        });
      }
    } catch (e) {}

    /* 投递：权重 2（投递对象为招聘岗位，反推 personnel 方向） */
    try {
      if (w.ApplyStore && ApplyStore.list) {
        ApplyStore.list().forEach(function (a) {
          var it = idx[String(a.jobId)] || null;
          var bk = it ? resolveBizKey(it) : 'personnel';
          addSignal(sig, it, bk, it ? effDir(it) : 'demand', it ? cityOf(it) : '', BEHAVIOR_W.apply);
          sig.counts.apply += 1;
        });
      }
    } catch (e) {}

    /* 解锁：权重 3（付费意向，最高） */
    try {
      if (w.DataBus && typeof w.DataBus.orders === 'function') {
        var me = (w.DataBus.current && w.DataBus.current()) || {};
        (w.DataBus.orders() || []).forEach(function (o) {
          if (o.type !== 'unlock') return;
          if (me.id && o.owner && o.owner !== me.id) return;
          var it = idx[String(o.supplyId)] || null;
          addSignal(sig, it, o.bizKey || (it ? resolveBizKey(it) : ''), it ? effDir(it) : '', o.location || (it ? cityOf(it) : ''), BEHAVIOR_W.unlock);
          sig.counts.unlock += 1;
        });
      }
    } catch (e) {}

    return sig;
  }

  /* ---------- 画像派生（显式偏好 + 身份 + 行为信号） ---------- */
  function profile() {
    var prof = { role: '', city: '', inferredDir: '', tags: {}, interest: null, behavior: null };
    var idy = {};
    try { if (w.deriveIdentity) idy = w.deriveIdentity() || {}; } catch (e) {}
    prof.role = idy.primary || 'guest';

    /* 归属城市：企业入驻地址 → 个人资料居住地 → 求职意向城市 */
    var entry = {}, auth = {};
    try { if (w.EntryStore) entry = w.EntryStore.read() || {}; } catch (e) {}
    try { if (w.AuthStore) auth = w.AuthStore.read() || {}; } catch (e) {}
    var city = (entry.address && entry.address.city) || '';
    var pe = auth.personalEntry || {};
    var profBasic = (pe.profile && pe.profile.basic) || {};
    if (!city) city = profBasic.location || '';
    if (!city && pe.profile && pe.profile.jobIntent) city = pe.profile.jobIntent.location || '';
    prof.city = city.replace(/市$/, '');

    /* 身份推导方向：企业入驻 / 服务商 / 合伙人 → 供方；求职身份 → 需方（互补撮合用） */
    if (['resident', 'enterprise', 'partner', 'pro'].indexOf(idy.primary) >= 0) prof.inferredDir = 'supply';
    else if (idy.personalEntryUserType === 'jobseeker') prof.inferredDir = 'demand';

    /* 已发布条目标签作为隐式兴趣信号 */
    try {
      if (w.SupplyStore) SupplyStore.listActive().forEach(function (s) {
        (s.tags || []).forEach(function (t) { if (t) prof.tags[t] = true; });
      });
    } catch (e) {}

    var beh = behavior();
    prof.behavior = beh;
    prof.interest = beh;
    return prof;
  }

  /* ---------- 负反馈（不感兴趣） ---------- */
  function negIds() { return accountBox()[currentUid()].neg; }
  function notInterested(id) {
    var k = String(id == null ? '' : id);
    return negIds().some(function (n) { return String(n.id) === k; });
  }
  function markNotInterested(item) {
    if (!item) return false;
    var s = accountBox();
    var uid = currentUid();
    var id = String(item.id || '');
    if (!id) return false;
    if (!s[uid].neg.some(function (n) { return String(n.id) === id; })) {
      s[uid].neg.push({ id: id, bizKey: item.bizKey || resolveBizKey(item), ts: Date.now() });
      saveAccountBox(s);
    }
    track('negative', item);
    return true;
  }
  function clearNegatives() {
    var s = accountBox();
    s[currentUid()].neg = [];
    saveAccountBox(s);
  }

  /* ---------- 指标本地采集（Demo 基线：事件留痕，供后续校准权重） ---------- */
  function track(event, item) {
    var s = accountBox();
    var uid = currentUid();
    var rec = {
      event: event,
      itemId: item && (item.id || ''),
      bizKey: item ? (item.bizKey || resolveBizKey(item)) : '',
      loc: item ? cityOf(item) : '',
      ts: Date.now()
    };
    s[uid].events.push(rec);
    if (s[uid].events.length > 200) s[uid].events = s[uid].events.slice(-200);
    saveAccountBox(s);
  }
  function metrics() {
    var evs = accountBox()[currentUid()].events || [];
    var out = { impressions: 0, clicks: 0, favorites: 0, applies: 0, unlocks: 0, negatives: 0, total: evs.length };
    evs.forEach(function (e) {
      if (e.event === 'impression') out.impressions += 1;
      else if (e.event === 'click') out.clicks += 1;
      else if (e.event === 'favorite') out.favorites += 1;
      else if (e.event === 'apply') out.applies += 1;
      else if (e.event === 'unlock') out.unlocks += 1;
      else if (e.event === 'negative') out.negatives += 1;
    });
    return out;
  }

  /* ---------- 打分 ---------- */
  function bonus(item) {
    var b = 0;
    if (item.verified) b += 5;
    if (item.hot) b += 5;
    if (item.ts) {
      try { if ((Date.now() - Date.parse(item.ts)) / 864e5 <= 7) b += 5; } catch (e) {}
    }
    return b;
  }

  function score(item, opts) {
    var p = readPrefs();
    opts = opts || {};

    /* 负反馈条目压到最底 */
    if (notInterested(item.id)) return -100;

    var prof = opts.profile || profile();
    var beh = prof.behavior || { cats: {}, dirs: {}, locs: {}, subs: {} };
    var bk = resolveBizKey(item);
    var ed = effDir(item);
    var c = cityOf(item);
    var sub = item.sub || item.subType || item.subCate || '';

    var hasExplicit = !!(p.cats.length || p.subs.length || p.dir || p.location);
    var s = 0;

    /* 显式偏好（优先） */
    var catExplicit = p.cats.length && p.cats.indexOf(bk) >= 0;
    if (catExplicit) s += 35;
    var subExplicit = p.subs.length && sub && p.subs.indexOf(sub) >= 0;
    if (subExplicit) s += 20;
    var dirExplicit = p.dir && !isDirFree(item) && ed === p.dir;
    if (dirExplicit) s += 15;
    var locExplicit = p.location && c && (c === p.location || String(item.location || '').indexOf(p.location) >= 0);
    if (locExplicit) s += 20;

    /* 行为信号补位：显式未命中的维度才补，权重低于显式 */
    if (!catExplicit && beh.cats[bk]) s += Math.min(18, 6 * beh.cats[bk]);
    if (!subExplicit && sub && beh.subs[sub]) s += Math.min(10, 4 * beh.subs[sub]);
    if (!dirExplicit && beh.dirs[ed]) s += Math.min(8, 3 * beh.dirs[ed]);
    if (!locExplicit && c && beh.locs[c]) s += Math.min(10, 3 * beh.locs[c]);

    /* 互补撮合：身份方向相反的条目给予加成（供方身份推需方，反之亦然） */
    if (prof.inferredDir && ed !== prof.inferredDir) s += 10;

    s += bonus(item);

    if (!hasExplicit && !beh.cats[bk] && !beh.dirs[ed]) return 30 + bonus(item);
    return Math.max(0, Math.min(100, Math.round(s)));
  }

  function freshCmp(a, b) {
    var ta = a.ts ? (Date.parse(a.ts) || 0) : 0;
    var tb = b.ts ? (Date.parse(b.ts) || 0) : 0;
    return tb - ta;
  }

  /* 排序：已配置偏好 → 匹配度优先 + 探索位混排；未配置 → 保持原始顺序 */
  function rank(list, opts) {
    var arr = (list || []).slice();
    if (!configured() || !arr.length) return arr;
    var prof = profile();
    var scored = arr.map(function (it) { return { it: it, s: score(it, { profile: prof }) }; });
    scored.sort(function (a, b) {
      var d = b.s - a.s;
      if (d !== 0) return d;
      return freshCmp(a.it, b.it) || ((b.it.views || 0) - (a.it.views || 0));
    });

    var matched = scored.filter(function (x) { return x.s > 0; });
    var explore = scored.filter(function (x) { return x.s <= 0; });
    var out = [], mi = 0, ei = 0;
    matched.forEach(function (x, i) {
      out.push(x);
      /* 每 7 条插入 1 个探索位（约 15%）：相邻品类 / 热门新发布 */
      if (explore.length && (i + 1) % 7 === 0 && ei < explore.length) out.push(explore[ei++]);
    });
    while (ei < explore.length) out.push(explore[ei++]);
    return out.map(function (x) { return x.it; });
  }

  /* ---------- 提交偏好 ---------- */
  function savePrefs(prefs) {
    var clean = sanitizePrefs(Object.assign({}, prefs, { submitted: true, updatedAt: Date.now() }));
    var side = accountBox();
    side[currentUid()].prefs = clean;
    saveAccountBox(side);

    var m = matchStore();
    if (m && m.setPreferences) m.setPreferences(clean);
    if (m && m.generate) { try { m.generate(); } catch (e) {} }
    w.dispatchEvent(new CustomEvent('engchain:preferences', { detail: clean }));
    return clean;
  }

  /* 清空显式偏好与负反馈记录（行为信号由历史动作沉淀，不在此处清除） */
  function clearAll() {
    var s = accountBox();
    var uid = currentUid();
    s[uid].prefs = { cats: [], subs: [], dir: '', location: '', submitted: false, updatedAt: 0 };
    s[uid].neg = [];
    saveAccountBox(s);
    var m = matchStore();
    if (m && m.setPreferences) m.setPreferences(s[uid].prefs);
    w.dispatchEvent(new CustomEvent('engchain:preferences', { detail: s[uid].prefs }));
  }

  /* ---------- 画像依据汇总（偏好页透明展示用） ---------- */
  function catLabel(v) { var m = catMeta(v); return m ? m.label : v; }
  function dirLabel(v) { return DIR_SHORT[v] || v; }

  function behaviorSummary() {
    var prof = profile();
    var beh = prof.behavior || { cats: {}, dirs: {}, locs: {}, counts: {} };
    var topCats = Object.keys(beh.cats || {}).sort(function (a, b) { return beh.cats[b] - beh.cats[a]; }).slice(0, 5);
    var topLocs = Object.keys(beh.locs || {}).sort(function (a, b) { return beh.locs[b] - beh.locs[a]; }).slice(0, 3);
    return {
      counts: beh.counts || {},
      cats: topCats.map(catLabel),
      dirs: Object.keys(beh.dirs || {}).map(dirLabel),
      locs: topLocs,
      role: prof.role,
      city: prof.city,
      inferredDir: prof.inferredDir
    };
  }

  /* ---------- 引导弹窗状态 ---------- */
  var ONBOARD_KEY = 'engchain-pref-onboard-shown';

  function onboardShown() { try { return w.localStorage.getItem(ONBOARD_KEY) === '1'; } catch (e) { return false; } }
  function markOnboardShown() { try { w.localStorage.setItem(ONBOARD_KEY, '1'); } catch (e) {} }

  function isGuest() {
    try { if (w.DataBus && typeof w.DataBus.isGuest === 'function') return w.DataBus.isGuest(); } catch (e) {}
    var st = (w.UI && w.UI.state) ? w.UI.state.get() : {};
    return st.loggedIn === false || st.status === 'guest';
  }

  function shouldShowOnboard() { return !isGuest() && !onboardShown(); }
  /* 未登录且未设置 → 首页再触达入口可见 */
  function needsSetup() { return !isGuest() && !configured(); }

  w.PreferenceEngine = {
    CATS: CATS,
    CAT_KEYS: CAT_KEYS,
    DIR_LABELS: DIR_LABELS,
    DIR_SHORT: DIR_SHORT,
    readPrefs: readPrefs,
    configured: configured,
    needsSetup: needsSetup,
    catStats: catStats,
    subStats: subStats,
    subOptionsOf: subOptionsOf,
    locStats: locStats,
    profile: profile,
    behaviorSummary: behaviorSummary,
    score: score,
    rank: rank,
    savePrefs: savePrefs,
    clearAll: clearAll,
    catHit: catHit,
    resolveBizKey: resolveBizKey,
    catLabel: catLabel,
    isDirFree: isDirFree,
    cityOf: cityOf,
    effDir: effDir,
    notInterested: notInterested,
    markNotInterested: markNotInterested,
    clearNegatives: clearNegatives,
    track: track,
    metrics: metrics,
    onboardShown: onboardShown,
    markOnboardShown: markOnboardShown,
    shouldShowOnboard: shouldShowOnboard,
    isGuest: isGuest
  };
})(window, document);
