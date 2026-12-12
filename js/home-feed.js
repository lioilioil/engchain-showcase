/* ============================================================================
   工程链 ENGCHAIN — 首页「实时入驻/成交动态」播报栏目 HomeFeed（v1.0）
   ----------------------------------------------------------------------------
   位置：活动卡片轮播 #home-promo-carousel 下方、供需 Tabs #home-tabs 之前。
   形态：2.5 行可视、3.2s 停留、500ms 上移、无缝循环；纯社会证明流，无按钮/倒计时。
   数据：Demo MOCK 种子池（冻结 v1.0 §7）；真实环境由 /api/home/feed/snapshot 下发，
         结构与《批次A口径冻结 v1.0》FeedItem 一致，可被 window.HOME_FEED_SEED 覆盖。
   口径：游客可见；昵称/企业名打码；金额按万/元/分/积分；24h 优先、7 天回补、同类打散。
   ============================================================================ */
(function (w, d) {
  'use strict';

  /* ---------- 栏目配置（冻结 v1.0 §5，可被 window.HOME_FEED_CONFIG 覆盖） ---------- */
  var CONFIG = Object.assign({
    enabled: true,
    stayMs: 3200,
    windowHours: 24,
    fallbackDays: 7,
    autoRatio: 0.7,
    typeVisible: { register: true, verify: true, entry: true, unlock: true, rebate: true, deal: true }
  }, (w.HOME_FEED_CONFIG || {}));

  /* ---------- 种子池（冻结 v1.0 §7；ageMin = 距加载分钟数，保证落在 24h 主窗） ---------- */
  var SEED = (w.HOME_FEED_SEED || [
    { type:'deal',    kind:'signed', actor:'赵**', org:'中建**', region:'成都市·武侯区', cat:'房建总包',  title:'成功签约 · 房建总包',   amt:'¥126万',  age:12,  pin:true  },
    { type:'register',              actor:'王**', org:'',       region:'成都市·成华区', cat:'',       title:'完成注册并开通账号',   amt:'',        age:8   },
    { type:'unlock',   actor:'张**', org:'',       region:'成都市·天府新区', cat:'商混采购', title:'解锁「天府新区商混采购需求」联系方式', amt:'120 积分', age:15 },
    { type:'verify',   kind:'realname', actor:'李**', org:'', region:'绵阳市', cat:'', title:'完成实名认证 · 平台已核验', amt:'', age:35 },
    { type:'deal',    kind:'coop',   actor:'孙**', org:'华冶**', region:'成都市·金牛区', cat:'钢材供应', title:'达成合作 · 钢材供应', amt:'¥18.6万', age:45 },
    { type:'entry',  actor:'蜀建**', org:'蜀建**', region:'成都市', cat:'建筑工程类', title:'成功入驻平台 · 建筑工程类', amt:'', age:50 },
    { type:'rebate',  actor:'刘**', org:'',       region:'成都市·高新区', cat:'一级返佣', title:'获得一级推广佣金', amt:'¥86.40', age:66 },
    { type:'verify',  kind:'ent',    actor:'何**', org:'蓉信**', region:'成都市', cat:'', title:'企业认证通过', amt:'', age:108 },
    { type:'deal',    kind:'signed', actor:'钱**', org:'城投**', region:'成都市', cat:'市政分包', title:'成功签约 · 市政分包', amt:'¥42.8万', age:120 },
    { type:'entry',  actor:'蓉信**', org:'蓉信**', region:'成都市', cat:'工程咨询类', title:'成功入驻平台 · 工程咨询类', amt:'', age:144 },
    { type:'rebate',  actor:'曹**', org:'',       region:'德阳市', cat:'二级返佣', title:'获得二级推广佣金', amt:'¥32.50', age:300 },
    { type:'deal',    kind:'coop',   actor:'杨**', org:'锦里**', region:'成都市', cat:'监理服务', title:'达成合作 · 监理服务', amt:'¥6.8万', age:210 },
    { type:'register',              actor:'周**', org:'',       region:'绵阳市', cat:'', title:'完成注册并开通账号', amt:'', age:26 },
    { type:'verify',  kind:'realname', actor:'高**', org:'', region:'德阳市', cat:'', title:'完成实名认证 · 平台已核验', amt:'', age:240 },
    { type:'entry',  actor:'鼎信**', org:'鼎信**', region:'成都市·青羊区', cat:'地基基础类', title:'成功入驻平台 · 地基基础类', amt:'', age:360 },
    { type:'unlock',  actor:'许**', org:'',       region:'成都市', cat:'一级建造师简历', title:'解锁「一级注册建造师求职简历」联系方式', amt:'200 积分', age:180 },
    { type:'deal',    kind:'signed', actor:'朱**', org:'川交**', region:'成都市', cat:'道路养护', title:'成功签约 · 道路养护', amt:'¥57万', age:330 },
    { type:'deal',    kind:'coop',   actor:'沈**', org:'渝建**', region:'重庆市', cat:'混凝土供应', title:'达成合作 · 混凝土供应', amt:'¥9.2万', age:420 },
    { type:'register',              actor:'吴**', org:'',       region:'德阳市', cat:'', title:'完成注册并开通账号', amt:'', age:72 },
    { type:'register',              actor:'郑**', org:'',       region:'南充市', cat:'', title:'完成注册并开通账号', amt:'', age:2900 },
    { type:'verify',  kind:'ent',    actor:'罗**', org:'川装**', region:'成都市', cat:'', title:'企业认证通过', amt:'', age:4300 },
    { type:'entry',  actor:'川装**', org:'川装**', region:'成都市', cat:'装修装饰类', title:'成功入驻平台 · 装修装饰类', amt:'', age:6100 },
    { type:'unlock',  actor:'冯**', org:'',       region:'昆明市', cat:'脚手架租赁', title:'解锁「盘扣脚手架租赁资源」联系方式', amt:'60 积分', age:5600 },
    { type:'deal',    kind:'signed', actor:'韩**', org:'曙光**', region:'成都市', cat:'机电安装', title:'成功签约 · 机电安装', amt:'¥35万', age:8600 }
  ]);

  var TAG = { register:'新注册', verify:'已认证', entry:'已入驻', unlock:'已解锁', rebate:'推广收益', deal:'已签约' };
  var ROW_H = 56;

  /* ---------- 样式注入（scoped #home-feed，复用全局令牌，明暗自动继承） ---------- */
  function injectStyle() {
    if (d.getElementById('home-feed-style')) return;
    var css = ''
      + '#home-feed{margin:0 var(--page-pad) 12px;background:transparent;}'
      + '.hf-viewport{height:140px;overflow:hidden;position:relative;-webkit-mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 28px),transparent 100%);mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 28px),transparent 100%);}'
      + '.hf-track{transition:transform .5s cubic-bezier(.16,1,.3,1);will-change:transform;}'
      + '.hf-row{height:56px;display:flex;align-items:center;gap:11px;padding:0 14px;border-top:1px solid var(--line-hairline,rgba(22,22,22,.04));}'
      + '.hf-row:first-child{border-top:0;}'
      + '.hf-main{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:3px;}'
      + '.hf-av{width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex:none;}'
      + '.hf-l1{display:flex;align-items:center;gap:8px;font-size:13px;line-height:1.35;color:var(--text-1,#161616);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
      + '.hf-l1 b{font-weight:700;}'
      + '.hf-title-text{color:var(--text-3,#7A7A7A);}'
      + '.hf-l2{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--text-3,#7A7A7A);}'
      + '.hf-tag{font-size:10px;font-weight:600;line-height:1;padding:3px 8px;border-radius:999px;border:1px solid;white-space:nowrap;}'
      + '.hf-region{white-space:nowrap;}'
      /* 右区：固定宽右对齐；有金额=主金额+副时间，无金额=时间右锚 */
      + '.hf-side{flex:none;width:78px;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;gap:2px;text-align:right;}'
      + '.hf-amt{font-family:var(--font-num,\'Barlow\',sans-serif);font-size:15px;font-weight:700;color:var(--primary-dim,#7A5C1E);font-variant-numeric:tabular-nums;line-height:1.2;}'
      + '.hf-sub{font-size:11px;color:var(--text-3,#7A7A7A);line-height:1.2;}'
      + '.hf-side-time{font-size:12px;color:var(--text-3,#7A7A7A);line-height:1.2;}'
      /* 六类身份色板（冻结 v1.0 §6，明暗双档） */
      + '.c-register{--c:#1D4ED8;--cb:rgba(37,99,235,.10);--cborder:rgba(37,99,235,.28);}'
      + '.c-verify{--c:#1F563E;--cb:rgba(43,107,79,.12);--cborder:rgba(43,107,79,.28);}'
      + '.c-entry{--c:#7A5C1E;--cb:rgba(176,138,60,.12);--cborder:rgba(176,138,60,.30);}'
      + '.c-unlock{--c:#5B3FA0;--cb:rgba(124,91,189,.10);--cborder:rgba(124,91,189,.28);}'
      + '.c-rebate{--c:#A8321C;--cb:rgba(192,68,42,.12);--cborder:rgba(192,68,42,.28);}'
      + '.c-deal{--c:#6B5118;--cb:rgba(138,106,40,.14);--cborder:rgba(138,106,40,.30);}'
      + '[data-theme="dark"] .c-register{--c:#93B4FC;--cb:rgba(37,99,235,.18);}'
      + '[data-theme="dark"] .c-verify{--c:#7FC9A6;--cb:rgba(43,107,79,.20);}'
      + '[data-theme="dark"] .c-entry{--c:#E0BE80;--cb:rgba(176,138,60,.18);}'
      + '[data-theme="dark"] .c-unlock{--c:#B6A1E8;--cb:rgba(124,91,189,.18);}'
      + '[data-theme="dark"] .c-rebate{--c:#F0907A;--cb:rgba(192,68,42,.20);}'
      + '[data-theme="dark"] .c-deal{--c:#D2B169;--cb:rgba(138,106,40,.20);}'
      + '.hf-av{background:var(--cb);color:var(--c);}'
      + '.hf-tag{background:var(--cb);color:var(--c);border-color:var(--cborder);}';
    var style = d.createElement('style');
    style.id = 'home-feed-style';
    style.textContent = css;
    d.head.appendChild(style);
  }

  /* ---------- 相对时间（冻结 v1.0 §3.2） ---------- */
  function relTime(ageMin) {
    if (ageMin < 60) return ageMin + '分钟前';
    if (ageMin < 1440) return Math.floor(ageMin / 60) + '小时前';
    var dt = new Date(Date.now() - ageMin * 60000);
    return (dt.getMonth() + 1) + '月' + dt.getDate() + '日';
  }

  /* ---------- 筛排：类型可见 → 置顶 → 时间倒序 → 相邻同类打散 ----------
     贪心选取：每次取「与上一条不同类」的最新项；仅剩同类时兜底取最早未用项，
     保证入轨序列无相邻同类（克隆首项用于无缝归零，不参与打散）。 */
  function buildFeed() {
    var visible = SEED.filter(function (it) { return CONFIG.typeVisible[it.type] !== false; });
    var sorted = visible.slice().sort(function (a, b) {
      return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || a.age - b.age;
    });
    var out = [], used = {}, lastType = null, n = sorted.length;
    while (out.length < n) {
      var pick = -1, i;
      for (i = 0; i < n; i++) {
        if (!used[i] && sorted[i].type !== lastType) { pick = i; break; }
      }
      if (pick === -1) {
        for (i = 0; i < n; i++) { if (!used[i]) { pick = i; break; } }
      }
      used[pick] = true;
      out.push(sorted[pick]);
      lastType = sorted[pick].type;
    }
    /* 接缝修复：末条与克隆首条 out[0] 同类时，从尾部向前找异类项交换，
       且避开其左右邻居同类，保持时间倒序、不把旧项提到前部 */
    if (out.length > 2 && out[out.length - 1].type === out[0].type) {
      for (var j = out.length - 2; j > 0; j--) {
        if (out[j].type !== out[0].type &&
            out[j - 1].type !== out[out.length - 1].type &&
            out[j + 1].type !== out[out.length - 1].type) {
          var tmp = out[out.length - 1];
          out[out.length - 1] = out[j];
          out[j] = tmp;
          break;
        }
      }
    }
    return out;
  }

  function rowHtml(it) {
    var av = '<span class="hf-av c-' + it.type + '">' + (it.actor || '链')[0] + '</span>';
    var tag = (it.type === 'deal' && it.kind === 'coop') ? '达成合作' : TAG[it.type];
    var time = relTime(it.age);
    var side = it.amt
      ? '<div class="hf-side"><div class="hf-amt">' + it.amt + '</div><div class="hf-sub">' + time + '</div></div>'
      : '<div class="hf-side"><div class="hf-side-time">' + time + '</div></div>';
    return '<div class="hf-row">'
      + '<div class="hf-main">'
      +   '<div class="hf-l1">' + av + '<b>' + it.actor + '</b><span class="hf-title-text">' + it.title + '</span></div>'
      +   '<div class="hf-l2">'
      +     '<span class="hf-tag c-' + it.type + '">' + tag + '</span>'
      +     '<span class="hf-region">' + it.region + '</span>'
      +   '</div>'
      + '</div>'
      + side
      + '</div>';
  }

  function boot() {
    var mount = d.getElementById('home-feed');
    if (!mount || !CONFIG.enabled) return;
    var list = buildFeed();
    if (list.length < 2) { mount.style.display = 'none'; return; } /* 空态：整栏隐藏 */

    injectStyle();
    mount.innerHTML =
      '<div class="hf-viewport" id="hf-viewport"><div class="hf-track" id="hf-track"></div></div>';

    var track = d.getElementById('hf-track');
    track.innerHTML = list.map(rowHtml).join('');
    track.appendChild(track.children[0].cloneNode(true)); /* 末尾复制首项，无缝归零 */

    /* 无缝上滚：停留 stayMs，500ms 上移一行 */
    var idx = 0, timer = null, paused = false;
    function step() {
      var n = track.children.length - 1;
      idx++;
      track.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
      track.style.transform = 'translateY(' + (-idx * ROW_H) + 'px)';
      if (idx === n) {
        setTimeout(function () {
          track.style.transition = 'none';
          track.style.transform = 'translateY(0)';
          idx = 0;
        }, 520);
      }
    }
    function start() { if (timer) clearInterval(timer); timer = setInterval(step, CONFIG.stayMs); }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    d.addEventListener('visibilitychange', function () {
      if (d.hidden) stop(); else if (!paused) start();
    });

    var reduced = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) start();
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
