/* ============================================================================
   工程链 ENGCHAIN — 通用脚本 (common.js)
   Toast / 半屏弹窗 / 居中对话框 / 返回 / iPhone 状态栏 / 支付墙解锁
   ============================================================================ */
/* ---- [弹窗液态玻璃] 注入 css/liquid-popup.css ----
   与底部主 tabbar 的液态玻璃（css/liquid-dock.css，源 artifacts/tabbar-redesign/lg/dock.css）
   同源联动：所有自下而上弹窗 / 页面居中弹窗按同一套玻璃材质参数整体更换视觉，
   布局 / 内容 / 交互零改动。此处仅注入样式表链接，不触碰任何弹窗逻辑。
   用 document.currentScript 定位 js/common.js 自身，推导同级的 css/ 目录，
   不依赖 window.__ROOT__（其在 common.js 之后才由页面设置）。 */
(function () {
  try {
    var href = null;
    var cs = document.currentScript;
    if (cs && cs.src) {
      href = cs.src.replace(/[?#].*$/, '').replace(/js\/common\.js[^/]*$/, 'css/liquid-popup.css');
    } else {
      var p = location.pathname, q = p.indexOf('?') > -1 ? p.slice(0, p.indexOf('?')) : p;
      href = q.slice(0, q.lastIndexOf('/') + 1) + 'css/liquid-popup.css';
    }
    if (!href || document.querySelector('link[data-lgp="1"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-lgp', '1');
    document.head.appendChild(link);
  } catch (e) {}
})();

/* [S0 §3] 全局成功反馈 Toast：已存在则不重复定义；独立挂到 body，2.2s 自动移除。
   样式由 css/state.css 的 body > .toast(.show) 提供，不影响 .toast-wrap 内的 UI.toast。 */
if (typeof window.showToast !== 'function') {
  window.showToast = function (msg) {
    try {
      document.body.querySelectorAll('body > .toast.show').forEach(function (n) { n.remove(); });
      var t = document.createElement('div');
      t.className = 'toast';
      t.setAttribute('role', 'status');
      var ic = document.createElement('span');
      ic.className = 'toast-ic';
      ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
      var txt = document.createElement('span');
      txt.textContent = (msg == null ? '' : String(msg));
      t.appendChild(ic);
      t.appendChild(txt);
      document.body.appendChild(t);
      requestAnimationFrame(function () { t.classList.add('show'); });
      setTimeout(function () {
        t.classList.remove('show');
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 300);
      }, 2200);
    } catch (e) {}
  };
}

/* 小程序副本环境判定与路径分流：副本内根相对路径映射到 pages/mp/ 副本；母版环境保持不变。 */
window.__mpEnv = /\/pages\/mp\//.test(location.pathname);
window.__mpRel = function (rel) {
  if (!window.__mpEnv) return rel;
  if (rel === 'home.html') return 'pages/mp/home/index.html';
  return rel.replace(/^pages\//, 'pages/mp/');
};

window.UI = (function () {
  /* ---- 页面相对路径基准：页面位于 pages/xx/ 目录时与根目录的差价 ---- */
  function base(depth) {
    // depth = 页面距离根的层数(0=根, 1=pages/xx/)
    return depth === 0 ? '' : '../'.repeat(depth);
  }

  let lastSheet = null; // 最近打开的 sheet，供 closeSheet() 关闭 (模块级，避免在 IIFE 内引用尚未赋值的 window.UI)

  /* ---- Toast ---- */
  const toastWrap = createToastWrap();
  function createToastWrap() {
    let el = document.querySelector('.toast-wrap');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast-wrap';
      document.body.appendChild(el);
    }
    return el;
  }
  function toast(text, kind) {
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    const badgeMap = { ok: '成功', warn: '提示', err: '错误' };
    if (kind && badgeMap[kind]) {
      const badge = document.createElement('span');
      badge.className = 'toast-badge';
      badge.textContent = badgeMap[kind];
      t.appendChild(badge);
    }
    const txt = document.createElement('span');
    txt.className = 'toast-text';
    txt.textContent = text;
    t.appendChild(txt);
    toastWrap.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity .3s, transform .3s';
      t.style.opacity = '0';
      t.style.transform = 'translateY(-8px)';
      setTimeout(() => t.remove(), 300);
    }, 1800);
  }
  toast.ok = (t) => toast(t, 'ok');
  toast.warn = (t) => toast(t, 'warn');
  toast.err = (t) => toast(t, 'err');

  /* ---- 半屏弹窗 (bottom sheet) ---- */
  function sheet() {
    // 动态创建 sheet 容器
    const wrap = document.createElement('div');
    wrap.className = 'sheet';
    wrap.innerHTML = '<div class="sheet-grabzone"><div class="grab"></div></div><div class="sheet-inner"><div class="sheet-head"><div class="fs-17 fw-600"></div><button class="icon-btn sheet-close"><svg class="ic"><use href="#i-x"/></svg></button></div><div class="sheet-body"></div></div><div class="sheet-foot"></div>';
    document.body.appendChild(wrap);
    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', () => { if (wrap._closable !== false) close(); });
    wrap.querySelector('.sheet-close').addEventListener('click', () => { if (wrap._closable !== false) close(); });
    wrap.show = () => {
      /* 兼容后台/无头环境 RAF 被冻结：强制重排后同步挂上显隐态（与 kefu 弹窗同一兜底策略），
         不再依赖 rAF 回调；过渡动画由初始隐藏位 → show 位自然播放 */
      wrap.getBoundingClientRect();
      overlay.style.opacity = '1'; overlay.style.visibility = 'visible';
      wrap.classList.add('show');
      document.body.style.overflow = 'hidden';
      boostStickyFoot(); bindDrag();
    };
    wrap.setText = (title) => { wrap.querySelector('.sheet-head .fs-17').textContent = title; };
    wrap.body = () => wrap.querySelector('.sheet-body');
    wrap.html = (c) => { wrap.querySelector('.sheet-body').innerHTML = c; return wrap; };
    /* setClosable(false): hide close btn and block overlay/X close; wrap.close()/UI.closeSheet() still work for primary action buttons */
    wrap.setClosable = (closable) => {
      wrap._closable = closable;
      const btn = wrap.querySelector('.sheet-close');
      if (btn) btn.style.display = (closable === false) ? 'none' : '';
    };
    lastSheet = wrap;
    function close() {
      overlay.style.opacity = '0'; overlay.style.visibility = 'hidden'; wrap.classList.remove('show');
      setTimeout(() => { wrap.remove(); overlay.remove(); document.body.style.overflow = ''; }, 300);
    }
    wrap.close = close;
    /* ---------- 通用拖拽动效（所有 bottom sheet 生效） ----------
       横线拖拽区向上拖 → 展开至 80vh；向下拖 → 回弹或收起；
       foot 置底按钮提升后保持不动，inner（头部+正文）整体跟随上划/下滑 */
    const inner = wrap.querySelector('.sheet-inner');
    const grab = wrap.querySelector('.sheet-grabzone');
    const foot = wrap.querySelector('.sheet-foot');
    let _expanded = false;
    let _baseH = 0;
    const _drag = { on: false, startY: 0, dy: 0, vy: 0, lastY: 0, lastT: 0 };
    function vh() { return (window.innerHeight || 800); }
    function isExpanded() { return _expanded || wrap.classList.contains('sheet-expanded') || wrap.classList.contains('city-sheet'); }
    function setExpanded(on) {
      _expanded = on;
      wrap.classList.toggle('sheet-expanded', on);
      wrap.style.height = on ? (Math.round(vh() * 0.8) + 'px') : '';
    }
    function boostStickyFoot() {
      if (!foot) return;
      /* 页面已自定义底部操作栏（data-static）：不扫描正文按钮、不提升、不隐藏 */
      if (foot.hasAttribute('data-static')) return;
      const body = wrap.querySelector('.sheet-body');
      if (!body) return;
      let last = null;
      const blocks = body.querySelectorAll('.btn-block');
      if (blocks.length) {
        last = blocks[blocks.length - 1];
      } else {
        /* 兜底：sheet-body 最后一个直接子节点若含【可见的】块级按钮，视为置底操作区。
           必须排除 display:none / offsetParent 为空的按钮——否则内容包裹层里隐藏的
           编辑态按钮（如信息卡备注行的"取消/保存"）会让整张内容卡被误抬进 foot、正文塌缩。 */
        const kids = body.children;
        if (kids.length) {
          const lastKid = kids[kids.length - 1];
          if (lastKid.querySelectorAll && Array.prototype.some.call(lastKid.querySelectorAll('.btn'), function (b) {
            return !!(b.offsetParent || b.getClientRects().length);
          })) last = lastKid;
        }
      }
      if (!last) { foot.style.display = 'none'; return; }
      const group = [];
      let cur = last;
      while (cur) {
        group.unshift(cur);
        cur = cur.previousElementSibling;
        if (!cur || !cur.classList || !cur.classList.contains('btn-block')) break;
      }
      const grp = document.createElement('div');
      grp.className = 'sheet-foot-inner';
      group.forEach(function (n) { grp.appendChild(n); });
      foot.innerHTML = '';
      foot.appendChild(grp);
      foot.style.display = 'block';
      body.style.paddingBottom = 'calc(var(--sp-5) + 78px)';
    }
    function dragOn() {
      if (_drag.on) return;
      _drag.on = true;
      _drag.dy = 0; _drag.vy = 0; _drag.lastY = 0; _drag.lastT = 0;
      _baseH = wrap.getBoundingClientRect().height;
      wrap.classList.add('dragging');
      inner.style.transition = 'none';
      wrap.style.transition = 'none';
    }
    function dragMove(y) {
      if (!_drag.on) return;
      const now = Date.now();
      const dy = y - _drag.startY;
      if (_drag.lastT) _drag.vy = (y - _drag.lastY) / Math.max(now - _drag.lastT, 1);
      _drag.lastY = y; _drag.lastT = now; _drag.dy = dy;
      const h = vh();
      inner.style.transform = '';
      if (isExpanded()) {
        /* 展开态向下拖：整块弹窗本体（含白色背景板）向下收起 */
        wrap.style.transform = 'translateX(-50%) translateY(' + Math.max(dy, 0) + 'px)';
      } else if (dy < 0) {
        /* 未展开向上拖：本体高度增加，背景板顶边上移 */
        const nh = Math.min(_baseH - dy, h * 0.8);
        wrap.style.height = nh + 'px';
        wrap.style.transform = 'translateX(-50%) translateY(0)';
      } else {
        /* 未展开向下拖：整块弹窗本体向下收起 */
        wrap.style.transform = 'translateX(-50%) translateY(' + Math.min(dy, h * 0.8) + 'px)';
      }
    }
    function dragOff() {
      if (!_drag.on) return;
      _drag.on = false;
      wrap.classList.remove('dragging');
      inner.style.transition = '';
      wrap.style.transition = '';
    }
    function dragEnd() {
      if (!_drag.on) return;
      const dy = _drag.dy, sp = _drag.vy;
      const h = vh();
      const wasExpanded = isExpanded();
      dragOff();
      const fastDown = sp > 0.8 && dy > 30;   /* 快速下甩（含小位移）→ 视为收起意图 */
      const fastUp = sp < -0.7;               /* 快速上甩 → 视为展开意图 */
      if (!wasExpanded && (dy < -60 || fastUp)) {
        setExpanded(true);
        wrap.style.transform = '';
      } else if (dy > 0 || fastDown) {
        if (wasExpanded) {
          if (dy > h * 0.22 || fastDown) close();
          else { wrap.style.transform = ''; setExpanded(true); }
        } else {
          if (dy > 70 || fastDown) close();
          else { wrap.style.transform = ''; wrap.style.height = _baseH + 'px'; }
        }
      } else {
        wrap.style.transform = '';
        if (!wasExpanded) wrap.style.height = _baseH + 'px';
      }
    }
    function bindDrag() {
      const target = grab || inner;
      function yOf(e) { return e.touches ? e.touches[0].clientY : e.clientY; }
      function onStart(e) { _drag.startY = yOf(e); _drag.lastY = yOf(e); _drag.lastT = Date.now(); _drag.dy = 0; _drag.vy = 0; dragOn(); }
      function onMove(e) { if (_drag.on) { e.preventDefault(); dragMove(yOf(e)); } }
      function onEnd() { dragEnd(); }
      target.addEventListener('touchstart', onStart, { passive: false });
      target.addEventListener('touchmove', onMove, { passive: false });
      target.addEventListener('touchend', onEnd);
      target.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        onStart(e);
        const mm = function (ev) { onMove(ev); };
        const mu = function () { window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); onEnd(); };
        window.addEventListener('mousemove', mm);
        window.addEventListener('mouseup', mu);
      });
    }
    return wrap;
  }

  /* ------------------------------------------------------------------
     页面自建 bottom sheet 的通用拖拽（全局委托）
     用法：弹窗容器加 [data-sheet-box]，其顶部横线/头部加 [data-sheet-drag]
     → 自动获得与 UI.sheet 相同的拖拽动效：
       向上拖 → 展开至视口高 80%；向下拖 → 伴随收起（松手判断回弹或关闭）
     ------------------------------------------------------------------ */
  function bindCustomSheetDrag(box) {
    const handle = box.querySelector('[data-sheet-drag]') || box;
    const inner = box.querySelector('[data-sheet-inner]') || null;
    const UP_TRIGGER = 48, DOWN_CLOSE = 72;
    let st = null;
    function expandedH() { return Math.round((window.innerHeight || 800) * 0.8); }
    function closeBox() {
      box.classList.remove('show', 'sheet-expanded', 'dragging');
      box.style.height = ''; box.style.transform = '';
      const maskSel = box.getAttribute('data-sheet-mask');
      let mask = maskSel ? document.querySelector(maskSel) : null;
      if (!mask && box.id) {
        /* [FIX] 遮罩名推断兼容「panel / sheet / box / modal」结尾：
           之前只处理 xxxSheet→xxxMask，preview-panel / city-panel 会 getElementById 到面板自身，
           导致拖动收起后遮罩残留（黑幕挡住页面）。
           命名约定：fooSheet→fooMask（历史）、foo-panel/fooPanel/foo-box→foo-mask */
        const _m = box.id
          .replace(/Sheet$/i, 'Mask')
          .replace(/[-]?Panel$/i, '-mask')
          .replace(/[-]?Box$/i, '-mask')
          .replace(/[-]?Modal$/i, '-mask');
        const cand = document.getElementById(_m);
        if (cand) mask = cand;
      }
      if (mask) mask.classList.remove('show');
      const ov = box.closest ? box.closest('.filter-overlay, [data-sheet-overlay]') : null;
      if (ov && ov.classList) { ov.classList.remove('active'); ov.classList.remove('show'); }
      document.body.style.overflow = '';
    }
    function start(e) {
      if (box._customActive) return;
      box._customActive = true;
      st = { startY: e.clientY, endY: e.clientY, baseH: box.offsetHeight || 360, expanded: box.classList.contains('sheet-expanded') || box.classList.contains('city-sheet') };
      box.style.height = st.baseH + 'px';
      box.classList.add('dragging');
      e.preventDefault();
    }
    function move(e) {
      if (!st) return;
      st.endY = e.clientY;
      const dy = e.clientY - st.startY;
      const maxH = expandedH();
      const targetH = Math.min(Math.max(st.baseH - dy, 96), maxH);
      box.style.height = targetH + 'px';
      if (inner && inner !== box) {
        inner.style.transform = 'translateY(' + Math.max(Math.min(dy, window.innerHeight * 0.6), 0) + 'px)';
      } else if (dy > 0) {
        box.style.transform = 'translateY(' + Math.min(dy, window.innerHeight * 0.6) + 'px)';
      } else if (box.style.transform) {
        box.style.transform = '';
      }
    }
    function end() {
      if (!st) return;
      const dy = st.endY - st.startY;
      const wasExpanded = st.expanded;
      const baseH = st.baseH, maxH = expandedH();
      st = null; box._customActive = false;
      box.classList.remove('dragging');
      box.style.transform = '';
      if (inner && inner !== box) inner.style.transform = '';
      if (dy < -UP_TRIGGER) {
        box.classList.add('sheet-expanded');
        box.style.height = maxH + 'px';
      } else if (dy > 0) {
        if (wasExpanded) {
          if (dy > maxH * 0.35) closeBox();
          else { box.classList.add('sheet-expanded'); box.style.height = maxH + 'px'; }
        } else {
          if (dy > DOWN_CLOSE) closeBox();
          else box.style.height = baseH + 'px';
        }
      } else {
        box.style.height = (wasExpanded ? maxH : baseH) + 'px';
      }
    }
    function startFrom(e) {
      if (box._customActive) return;
      start(e);
      const moveType = (e.type === 'mousedown') ? 'mousemove' : 'pointermove';
      const upType = (e.type === 'mousedown') ? 'mouseup' : 'pointerup';
      const mm = function (ev) { move(ev); };
      const mu = function () { window.removeEventListener(moveType, mm); window.removeEventListener(upType, mu); end(); };
      window.addEventListener(moveType, mm);
      window.addEventListener(upType, mu);
    }
    box._customStart = startFrom;
    handle.addEventListener('pointerdown', startFrom);
    handle.addEventListener('mousedown', startFrom);
  }
  function customSheetDelegate(e) {
    const h = e.target && e.target.closest ? e.target.closest('[data-sheet-drag]') : null;
    if (!h) return;
    const box = (h.closest && h.closest('[data-sheet-box]')) || h.parentElement;
    if (!box || box.classList.contains('sheet')) return;
    if (!box._customDrag) { box._customDrag = true; bindCustomSheetDrag(box); }
    if (box._customStart && !box._customActive) box._customStart(e);
  }
  document.addEventListener('pointerdown', customSheetDelegate, true);
  document.addEventListener('mousedown', customSheetDelegate, true);

  /* ---- 浮层下拉 (智能定位) ----
     自动判断向上/向下展开；默认与触发器等宽，不超出屏幕边距；
     点击外部关闭；滚动/resize 时实时跟随定位。 */
  let _lastDropdown = null;
  function dropdown(opts) {
    const o = { trigger: null, items: [], value: null, onChange: null, ...opts };
    if (!o.trigger) return;
    if (_lastDropdown) _lastDropdown.close();

    const dd = document.createElement('div');
    dd.className = 'ui-dropdown';
    dd.innerHTML = '<div class="ud-list"></div>';
    document.body.appendChild(dd);

    const listEl = dd.querySelector('.ud-list');
    listEl.innerHTML = o.items.map(function (item) {
      return '<div class="ud-item' + (item.value === o.value ? ' on' : '') + '" data-val="' + item.value + '">' +
        '<span class="udi-label">' + item.label + '</span>' +
        (item.desc ? '<span class="udi-desc">' + item.desc + '</span>' : '') +
        '<span class="udi-check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></span>' +
        '</div>';
    }).join('');

    function position() {
      const rect = o.trigger.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 16;

      let w = rect.width;
      w = Math.max(w, 140);
      w = Math.min(w, vw - margin * 2);
      dd.style.width = w + 'px';

      let left = rect.left;
      if (left + w > vw - margin) left = vw - margin - w;
      left = Math.max(margin, left);

      const spaceBelow = vh - rect.bottom;
      const spaceAbove = rect.top;
      const ddH = dd.offsetHeight;
      let top, dropUp = false;

      if (spaceBelow >= ddH || spaceBelow >= spaceAbove) {
        top = rect.bottom + 6;
      } else {
        top = rect.top - ddH - 6;
        dropUp = true;
      }

      dd.style.left = left + 'px';
      dd.style.top = top + 'px';
      dd.classList.toggle('drop-up', dropUp);
    }

    requestAnimationFrame(function () {
      position();
      dd.classList.add('show');
      o.trigger.classList.add('open');
    });

    function close() {
      dd.classList.remove('show');
      o.trigger.classList.remove('open');
      setTimeout(function () { dd.remove(); }, 200);
      document.removeEventListener('pointerdown', onDocDown, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      _lastDropdown = null;
    }

    function onDocDown(e) {
      if (!dd.contains(e.target) && !o.trigger.contains(e.target)) close();
    }

    listEl.addEventListener('click', function (e) {
      const item = e.target.closest('.ud-item');
      if (!item) return;
      const val = item.dataset.val;
      const itemData = o.items.filter(function (x) { return x.value === val; })[0];
      if (o.onChange) o.onChange(val, itemData);
      close();
    });

    document.addEventListener('pointerdown', onDocDown, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);

    dd.close = close;
    _lastDropdown = dd;
    return dd;
  }

  /* ---- 通用底部弹层单选选择器（App 风格，替代 PC 原生 select） ---- */
  var _opCssEnsured = false;
  function optionPickerCSS() {
    if (_opCssEnsured || document.getElementById('op-style')) return;
    var css =
      '.op-list{max-height:62vh;overflow-y:auto;padding:4px 0;}' +
      '.op-item{display:flex;align-items:center;gap:12px;padding:14px 4px;border-bottom:1px solid var(--line);cursor:pointer;}' +
      '.op-item:last-child{border-bottom:0;}' +
      '.op-item:active{background:var(--bg-card-2);border-radius:10px;}' +
      '.op-radio{flex:none;width:18px;height:18px;border-radius:50%;border:1.5px solid var(--line);display:flex;align-items:center;justify-content:center;transition:all .2s;}' +
      '.op-radio::after{content:"";width:8px;height:8px;border-radius:50%;background:var(--primary);transform:scale(0);transition:transform .2s;}' +
      '.op-item.on .op-radio{border-color:var(--primary);}' +
      '.op-item.on .op-radio::after{transform:scale(1);}' +
      '.op-body{flex:1;min-width:0;}' +
      '.op-label{display:block;font-size:14px;color:var(--text-1);overflow-wrap:break-word;}' +
      '.op-desc{display:block;font-size:11px;color:var(--text-3);margin-top:2px;line-height:1.5;overflow-wrap:break-word;}' +
      '.op-check{flex:none;width:18px;height:18px;color:var(--primary);opacity:0;transition:opacity .2s;}' +
      '.op-check svg{width:18px;height:18px;}' +
      '.op-item.on .op-check{opacity:1;}';
    var style = document.createElement('style');
    style.id = 'op-style';
    style.textContent = css;
    document.head.appendChild(style);
    _opCssEnsured = true;
  }
  function optionPicker(opts) {
    var o = Object.assign({ title: '请选择', placeholder: null, items: [], value: null, onChange: null, onCancel: null }, opts || {});
    function escStr(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]; }); }
    optionPickerCSS();
    var sh = sheet();
    sh.setText(o.title);
    var rows = '';
    if (o.placeholder != null) {
      rows += '<div class="op-item' + (!o.value ? ' on' : '') + '" data-val="">' +
        '<span class="op-radio"></span><span class="op-body"><span class="op-label">' + escStr(o.placeholder) + '</span></span>' +
        '<span class="op-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></span></div>';
    }
    o.items.forEach(function (it) {
      var val = it.value, label = it.label != null ? it.label : it.value, desc = it.desc || '';
      rows += '<div class="op-item' + (String(val) === String(o.value) ? ' on' : '') + '" data-val="' + escStr(val) + '">' +
        '<span class="op-radio"></span>' +
        '<span class="op-body"><span class="op-label">' + escStr(label) + '</span>' + (desc ? '<span class="op-desc">' + escStr(desc) + '</span>' : '') + '</span>' +
        '<span class="op-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></span></div>';
    });
    sh.html('<div class="op-list">' + rows + '</div>');
    sh.show();
    sh.body().addEventListener('click', function (e) {
      var row = e.target.closest('.op-item');
      if (!row) return;
      var v = row.getAttribute('data-val');
      var item = o.items.filter(function (x) { return String(x.value) === v; })[0];
      sh.close();
      if (typeof o.onChange === 'function') o.onChange(v, item);
    });
    return sh;
  }

  /* ---- 居中对话框 ---- */
  function dialog(opts) {
    const o = { title: '', text: '', ok: '确定', cancel: '取消', onOk: null, onCancel: null, danger: false, agree: false, agreeHref: '', agreeText: '我已阅读并同意', agreeName: '服务协议', ...opts };
    const ov = document.createElement('div');
    ov.className = 'modal-overlay show';
    ov.innerHTML = `<div class="dialog">
      <div class="d-head"><div class="d-title"></div><button class="icon-btn d-close" aria-label="关闭"><svg class="ic"><use href="#i-x"/></svg></button></div>
      <div class="d-text"></div>
      <div class="d-agree" style="display:none;"></div>
      <div class="d-actions">
        <button class="btn btn-ghost d-cancel"></button>
        <button class="btn d-ok"></button>
      </div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('.d-title').textContent = o.title;
    ov.querySelector('.d-text').innerHTML = o.text;
    ov.querySelector('.d-ok').textContent = o.ok;
    ov.querySelector('.d-ok').className = 'btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + ' d-ok';
    const cancelBtn = ov.querySelector('.d-cancel');
    if (o.cancel == null || o.cancel === '') { cancelBtn.style.display = 'none'; }
    else { cancelBtn.textContent = o.cancel; }
    function close() { ov.remove(); document.body.style.overflow = ''; }
    ov.querySelector('.d-close').addEventListener('click', () => close());
    var agreed = false;
    if (o.agree) {
      var ag = ov.querySelector('.d-agree'); ag.style.display = '';
      var link = o.agreeHref ? '<a href="' + o.agreeHref + '">《' + o.agreeName + '》</a>' : '《' + o.agreeName + '》';
      ag.innerHTML = '<label class="pay-agree"><span class="pa-box"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></span><span>' + o.agreeText + link + '</span></label>';
      ag.querySelector('.pay-agree').addEventListener('click', function (e) {
        if (e.target.tagName === 'A') { e.preventDefault(); if (o.agreeHref) location.href = o.agreeHref; return; }
        agreed = !agreed;
        this.classList.toggle('on', agreed);
      });
    }

    ov.querySelector('.d-ok').addEventListener('click', () => {
      if (o.agree && !agreed) {
        UI.dialog({ title: '确认协议', text: '请确认您已阅读并同意《' + o.agreeName + '》', ok: '确认并继续支付', cancel: '取消', onOk: function () {
          agreed = true;
          var pa = ov.querySelector('.pay-agree'); if (pa) pa.classList.add('on');
          o.onOk && o.onOk(); close();
        }});
        return;
      }
      o.onOk && o.onOk(); close();
    });
    ov.querySelector('.d-cancel').addEventListener('click', () => { o.onCancel && o.onCancel(); close(); });
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    ov.close = close;
    return ov;
  }

  /* =====================================================================
     协议详情居中弹窗（全站统一）
     - items: [{ anchor: 'credits', title: '信息解锁服务协议' }]，顺序即 tab 顺序
     - okText: 右侧主按钮文案（沿用各场景原文案）
     - checkbox / agreeRow: 同意时勾选 / 点亮，拒绝时取消
     - onAgree / onReject: 同意 / 拒绝回调
     - 正文一次性抓取协议中心页面并缓存；抓取或章节缺失时兜底跳转协议中心锚点页
     ===================================================================== */
  var AGREEMENT_PANEL = {
    service: 'p-service', privacy: 'p-privacy', minor: 'p-minor', collect: 'p-collect', share: 'p-share', operator: 'p-operator',
    recharge: 'p-recharge', credits: 'p-credits', trade: 'p-trade', auth: 'p-auth', franchise: 'p-franchise',
    publish: 'p-publish', communication: 'p-communication', activity: 'p-activity', credit: 'p-credit', disclaimer: 'p-disclaimer',
    entrust: 'p-entrust', 'refund-rules': 'p-refund-rules', 'enterprise-auth': 'p-enterprise-auth', entry: 'p-entry'
  };
  var _agreementDocCache = null;

  function agreementCenterUrl() {
    var root = window.__ROOT__ || '';
    return root + window.__mpRel('pages/agreement/user.html');
  }
  function agreementAnchorOf(href) {
    if (!href) return '';
    var i = href.indexOf('#');
    return i >= 0 ? href.slice(i + 1) : '';
  }
  function _loadAgreementDoc(cb) {
    if (_agreementDocCache) { cb(_agreementDocCache); return; }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', agreementCenterUrl(), true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          var doc = new DOMParser().parseFromString(xhr.responseText, 'text/html');
          _agreementDocCache = doc;
          cb(doc);
        } catch (e) { cb(null); }
      } else { cb(null); }
    };
    xhr.onerror = function () { cb(null); };
    xhr.send();
  }

  function agreementModal(opts) {
    var o = Object.assign({
      title: '协议详情',
      items: [],
      okText: '同意',
      rejectText: '拒绝',
      checkbox: null,
      agreeRow: null,
      onAgree: null,
      onReject: null
    }, opts || {});
    if (!o.items || !o.items.length) return null;

    var ov = document.createElement('div');
    ov.className = 'modal-overlay show agreement-modal';
    ov.innerHTML =
      '<div class="dialog agm-dialog" role="dialog" aria-modal="true">' +
        '<div class="agm-head"><div class="agm-title"></div>' +
        '<button type="button" class="icon-btn agm-close" aria-label="关闭"><svg class="ic"><use href="#i-x"/></svg></button></div>' +
        '<div class="agm-tabs" style="display:none;"></div>' +
        '<div class="agm-body"></div>' +
        '<div class="agm-foot">' +
          '<button type="button" class="agm-reject">拒绝</button>' +
          '<button type="button" class="btn btn-primary agm-ok"></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';

    var titleEl = ov.querySelector('.agm-title');
    var tabsEl = ov.querySelector('.agm-tabs');
    var bodyEl = ov.querySelector('.agm-body');
    var okBtn = ov.querySelector('.agm-ok');
    var rejectBtn = ov.querySelector('.agm-reject');
    titleEl.textContent = o.title;
    okBtn.textContent = o.okText;
    rejectBtn.textContent = o.rejectText;

    var closed = false;
    var fallbackDone = false;
    function close() {
      if (closed) return; closed = true;
      ov.remove();
      document.body.style.overflow = '';
    }
    function goFallback() {
      if (fallbackDone) return; fallbackDone = true;
      close();
      var hash = o.items[0] && o.items[0].anchor;
      if (window.UI && UI.toast) UI.toast('协议内容加载中，请在协议中心查看', 'warn');
      location.href = agreementCenterUrl() + (hash ? '#' + hash : '');
    }
    function reject() {
      if (o.checkbox) o.checkbox.checked = false;
      if (o.agreeRow) o.agreeRow.classList.remove('on');
      close();
      o.onReject && o.onReject();
    }
    function agree() {
      if (o.checkbox) o.checkbox.checked = true;
      if (o.agreeRow) o.agreeRow.classList.add('on');
      close();
      o.onAgree && o.onAgree();
    }

    ov.querySelector('.agm-close').addEventListener('click', reject);
    ov.addEventListener('click', function (e) { if (e.target === ov) reject(); });
    rejectBtn.addEventListener('click', reject);
    okBtn.addEventListener('click', agree);

    var active = o.activeIndex || 0;
    function renderTab(i, doc) {
      active = i;
      Array.prototype.forEach.call(tabsEl.children, function (t, k) { t.classList.toggle('on', k === i); });
      var item = o.items[i];
      var panel = doc && doc.getElementById(AGREEMENT_PANEL[item.anchor]);
      if (!panel) { goFallback(); return; }
      var clone = panel.cloneNode(true);
      clone.classList.add('on');
      clone.style.display = 'block';
      Array.prototype.forEach.call(clone.querySelectorAll('.clause'), function (c) { c.classList.add('in'); });
      var chips = clone.querySelector('.ap-chips'); if (chips) chips.remove();
      bodyEl.innerHTML = '';
      bodyEl.appendChild(clone);
      bodyEl.scrollTop = 0;
    }

    if (o.items.length > 1) {
      o.items.forEach(function (item, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'agm-tab';
        b.textContent = item.title;
        b.addEventListener('click', function () { renderTab(i, _agreementDocCache); });
        tabsEl.appendChild(b);
      });
      tabsEl.style.display = '';
    }

    _loadAgreementDoc(function (doc) {
      if (closed) return;
      if (!doc) { goFallback(); return; }
      renderTab(active, doc);
    });

    return { close: close, el: ov };
  }

  /* ---- 返回上一页 ---- */
  function back(fallback) {
    if (history.length > 1) history.back();
    else location.href = (window.__ROOT__ || '') + window.__mpRel('home.html') + (fallback ? fallback : '');
  }

  /* ---- 渲染 iPhone 状态栏 (每页顶部) ---- */
  function statusBar() {
    const d = new Date();
    const hh = d.getHours().toString().padStart(2, '0');
    const mm = d.getMinutes().toString().padStart(2, '0');
    return `
      <div class="status-bar">
        <span>${hh}:${mm}</span>
        <span class="sb-right">
          <svg width="17" height="12" viewBox="0 0 17 12" fill="none"><rect x="0" y="7" width="3" height="5" rx="1" fill="currentColor"/><rect x="4.5" y="5" width="3" height="7" rx="1" fill="currentColor"/><rect x="9" y="2.5" width="3" height="9.5" rx="1" fill="currentColor"/><rect x="13.5" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
          <svg width="16" height="12" viewBox="0 0 16 12" fill="none"><path d="M8 9.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" fill="currentColor"/><path d="M8 6c1.8 0 3.4.7 4.6 1.9l-1.6 1.6A4.4 4.4 0 0 0 8 8.2c-1.2 0-2.3.5-3 1.3l-1.6-1.6A6.4 6.4 0 0 1 8 6Z" fill="currentColor" opacity=".9"/><path d="M8 2.5c2.9 0 5.5 1.2 7.4 3.1l-1.6 1.6A8.2 8.2 0 0 0 8 4.7c-2.2 0-4.3.9-5.8 2.5L.6 5.6A10.4 10.4 0 0 1 8 2.5Z" fill="currentColor" opacity=".6"/></svg>
          <svg width="25" height="12" viewBox="0 0 25 12" fill="none"><rect x=".5" y=".5" width="21" height="11" rx="3.5" stroke="currentColor"/><rect x="2" y="2" width="18" height="8" rx="2.5" fill="currentColor"/><path d="M22.5 4v4a2 2 0 0 0 0-4Z" fill="currentColor"/><path d="M2 4v4" stroke="#F4F2EE" stroke-width="1.5" stroke-linecap="round"/></svg>
        </span>
      </div>`;
  }

  /* ---- 灵动岛 ---- */
  function dynamicIsland() { return `<div class="dynamic-island"></div>`; }

  /* ---- 金额格式化 ---- */
  /* 负数按「-¥1,320」输出（原实现会拼成「¥-1,320」）；配 .val-neg 走警示红 */
  function money(n) {
    var v = Number(n) || 0;
    var neg = v < 0;
    var body = Math.abs(v).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return (neg ? '-¥' : '¥') + body;
  }

  /* ---- HTML 转义 ---- */
  function esc(s) { return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

  /* ---- 企业/机构名掩码（未解锁防识别）：保留组织形式后缀，专名前缀打码；无后缀整体打码 ---- */
  function companyMaskText(name) {
    name = String(name == null ? '' : name).trim();
    if (!name) return '';
    var m = name.match(/(股份有限公司|有限责任公司|集团有限公司|有限公司|集团|工程局|建工局|建设局)$/);
    return m ? '***' + m[1] : '***';
  }
  /* 企业名双份渲染：未解锁显掩码+锁标，.phone.is-unlocked 下原地还原明文（复用 .pwp/.pwp-mask/.pwp-real 显隐规则） */
  function pwpCompany(name, locked) {
    var plain = esc(name);
    if (!locked) return plain;
    var mask = esc(companyMaskText(name));
    return '<span class="pwp"><span class="pw-val pwp-mask">' + mask +
      '<span class="pw-lock-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg></span></span>' +
      '<span class="pwp-real">' + plain + '</span></span>';
  }

  /* 姓名掩码（对齐详情页 G4 / A-25 收严口径，纯文本）：
     - 剥离尾部部门/岗位括注；带称呼后缀（工/经理/总/师傅/顾问/负责人/主管/总监/主任/老板/队长/会计）保留「姓+*+后缀」；
     - 全名 / 女士·先生一律「姓+*」，不留名字末字。 */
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
  /* 证件 / 信用代码部分掩码（纯文本）：前 4 后 4，中间 *；短串整体打码。 */
  function codeMaskText(raw) {
    raw = String(raw == null ? '' : raw);
    if (!raw) return '';
    if (raw.length <= 8) return '****';
    return raw.slice(0, 4) + '****' + raw.slice(-4);
  }

  /* 主题切换（明/暗）。默认明色（对齐参考 V3.3），尊重系统偏好与本地记忆 */
  const theme = {
    get() { return document.documentElement.dataset.theme || 'light'; },
    set(t) {
      if (t === 'dark') document.documentElement.dataset.theme = 'dark';
      else delete document.documentElement.dataset.theme;
      try { localStorage.setItem('engchain-theme', t); } catch (e) {}
    },
    toggle() { this.set(this.get() === 'dark' ? 'light' : 'dark'); return this.get(); },
  };

  /* 账单/演示状态 —— 存于 localStorage，跨页保留，用于模拟「登录账号 + 会员」。
     注意：用户是「供需综合体」——一个用户/企业可同时是供方与需方，因此不设身份切换。 */
  const stateStore = (function () {
    const KEY = 'engchain-state';
    const def = { user: '陈建国', company: '四川省蜀建第九建筑工程有限公司', member: false, account: 'demo@engchain.cn', mobile: '13800138000' };
    function load() { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {} return Object.assign({}, def, s); }
    function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} window.dispatchEvent(new CustomEvent('engchain:state', { detail: s })); return s; }
    return {
      KEY,
      get: load,
      set(part) { return save(Object.assign(load(), part)); },
      reset() { try { localStorage.removeItem(KEY); } catch (e) {} return save(def); },
    };
  })();

  /* 关闭最近打开的 sheet */
  function closeSheet() { if (lastSheet) { lastSheet.close(); } }

  /* ---- 底部悬浮导航栏 (统一渲染，替换各页手写底栏的冗余) ---- */
  // active: home | discover | message | me；root: 页面到仓库根的相对路径
  function tabbar(active, root) {
    root = root || window.__ROOT__ || '';
    const TABS = [
      /* 图标：Tabler Icons（MIT）outline，24×24 网格，stroke 1（细笔画），全部闭口轮廓。
         带 data-f="1" 的 path 是「可填充面」：选中时只填这些闭合面（房身/罗盘外环/气泡/头像外环），
         细节笔画（门、指针、人像）保持空心，避免整枚图标糊成一块实心色。 */
      { key: 'home',     label: '首页', href: root + window.__mpRel('home.html'),                          icon: '<path d="M5 12l-2 0l9 -9l9 9l-2 0"/><path data-f="1" d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7"/><path data-f="1" d="M10 12h4v4h-4l0 -4"/>' },
      { key: 'discover', label: '供需', href: root + window.__mpRel('pages/supply/list.html'),               icon: '<path d="M8 16l2 -6l6 -2l-2 6l-6 2"/><path data-f="1" d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/>' },
      { key: 'message',  label: '消息', href: root + window.__mpRel('pages/message/index.html'),             icon: '<path data-f="1" d="M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1"/>' },
      { key: 'me',       label: '我的', href: root + window.__mpRel('pages/profile/index.html'),             icon: '<path data-f="1" d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M9 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M6.168 18.849a4 4 0 0 1 3.832 -2.849h4a4 4 0 0 1 3.834 2.855"/>' },
    ];
    /* [E3 FIX] 消息badge动态化：优先读消息页写入的 engchain-msg-badge（P0/P1 未读口径）；
       读不到该键时以系统通知未读数兜底（站内私信会话已下线，不再统计会话未读）。 */
    var _msgBadge = 0;
    try {
      var _badgeStored = localStorage.getItem('engchain-msg-badge');
      if (_badgeStored != null && _badgeStored !== '') {
        _msgBadge = parseInt(_badgeStored, 10) || 0;
      } else if (window.MOCK && MOCK.systemMessages) {
        for (var _mi=0;_mi<MOCK.systemMessages.length;_mi++) { if (MOCK.systemMessages[_mi].unread) _msgBadge += 1; }
      }
    } catch(_e){}
    if (_msgBadge > 0) TABS[2].badge = _msgBadge > 99 ? '99+' : _msgBadge;
    var tabs = '<nav class="app-tabbar" aria-label="主导航">' +
      TABS.map(function (t) {
      return '<a href="' + t.href + '" class="app-tab' + (active === t.key ? ' active' : '') + '" data-key="' + t.key + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">' + t.icon + '</svg>' +
        '<span class="tab-label">' + t.label + '</span>' +
        (t.badge ? '<span class="badge">' + t.badge + '</span>' : '') +
        '</a>';
    }).join('') + '</nav>';
    var orbActive = active === 'workbench';
    var orb = '<a class="ai-orb-entry' + (orbActive ? ' active' : '') + '" data-orb-entry href="' + root + window.__mpRel('pages/publish/index.html') + '" aria-label="信息工作台" title="信息工作台">' +
      '<span class="glass-orb" aria-hidden="true">' +
        '<svg class="glass-orb-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
      '</span></a>';
    return '<div class="app-nav-shell">' + tabs + orb + '</div>';
  }

  /* ---- 页面过渡管理器（Tab 切换淡出/淡入 + 预加载 + 进度条）---- */
  var pageTransition = {
    _progressEl: null,

    // 开始跳转过渡：当前页面淡出 + 显示进度条 + 延迟跳转
    start: function (href) {
      // 防止重复触发
      if (document.body.classList.contains('page-leaving')) return;
      document.body.classList.add('page-leaving');
      this._showProgress();
      // 等待淡出动画完成（300ms）后跳转
      setTimeout(function () {
        window.location.href = href;
      }, 300);
    },

    // 显示顶部加载进度条
    _showProgress: function () {
      if (!this._progressEl) {
        this._progressEl = document.createElement('div');
        this._progressEl.className = 'page-progress';
        document.body.appendChild(this._progressEl);
      }
      this._progressEl.classList.add('active');
    },

    // 预加载其他 Tab 页面（浏览器空闲时预取 HTML，加速后续跳转）
    prefetch: function () {
      // UX-FIX：后台（/admin/）页面不引入 App 端 Tab 导航，预取 App 路由会解析成 /admin/... 全部 404，直接跳过。
      try { if (location.pathname.indexOf('/admin/') !== -1) return; } catch (e) {}
      var root = window.__ROOT__ || '';
      var pages = [
        'home.html',
        'pages/supply/list.html',
        'pages/message/index.html',
        'pages/profile/index.html'
      ];
      pages.forEach(function (url) {
        // 跳过当前页
        if (location.href.indexOf(url) !== -1) return;
        try {
          var link = document.createElement('link');
          link.rel = 'prefetch';
          link.href = root + window.__mpRel(url);
          link.as = 'document';
          document.head.appendChild(link);
        } catch (e) {}
      });
    }
  };

  /* ---- 图标：全局 SVG sprite（只允许 SVG，禁用 emoji/字符图标）----
     注入一个隐藏 <svg>，内含参考系统同款 24×24 描边 symbol；页面用
     <svg class="ic"><use href="#i-NAME"/></svg> 引用。 */
  const SPRITE = {
    'check':    '<path d="M20 6L9 17l-5-5"/>',
    'chev-r':   '<path d="M9 18l6-6-6-6"/>',
    'company':  '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01"/>',
    'buil':     '<path d="M3 21h18M5 21V7l7-4 7 4v14"/>',
    'lock':     '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'unlock':   '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1.6L21 4l2 2-4.1 4.1A5 5 0 0 1 17 11"/>',
    'shield':   '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    'edit':     '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    'doc':      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    'pin':      '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    'chat':     '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    'bell':     '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    'eye':      '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'recruit':  '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    /* —— 扩展：参考系统未收录的图标，维持 Feather 风格、stroke 1.8 —— */
    'gear':     '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    'star':     '<path d="M12 3l2.9 6.1 6.6.7-4.9 4.5 1.3 6.6L12 17.8 6.2 20.9l1.3-6.6L2.5 9.8l6.6-.7z"/>',
    'bolt':     '<path d="M13 2L3 14h7l-1 8 10-12h-7z"/>',
    'headset':  '<path d="M3 18v-2a9 9 0 0 1 18 0v2"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    'box':      '<path d="M21 16v-8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05"/><path d="M12 22.08V12"/>',
    'wallet':   '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    'share':    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    'fav':      '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    'feedback': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
    'help':     '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .3c0 1.7-2.5 2-2.5 3.7"/><path d="M12 17h.01"/>',
    'info':     '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    'logout':   '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    'upload':   '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>',
    'mail':     '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>',
    'sparkle':  '<path d="M12 3c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6z"/><path d="M19 15c.3 1.6.9 2.3 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.2 2.2-.9 2.5-2.5z"/>',
    'mic':      '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><path d="M12 18v4"/>',
    'search':   '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
    'tag':      '<path d="M20.6 13.4l-7.9-7.9a2 2 0 0 0-1.4-.6H5a2 2 0 0 0-2 2v6.3c0 .5.2 1 .6 1.4l7.9 7.9a2 2 0 0 0 2.8 0l6.3-6.3a2 2 0 0 0 0-2.8z"/><circle cx="7.5" cy="7.5" r=".5"/>',
    'tool':     '<path d="M14.7 6.3a4 4 0 0 1 5 0l-2 2 1.5 1.5 2-2a4 4 0 0 1-6.5 4.5L7.2 19.8a2 2 0 0 1-2.8-2.8l7.5-7.5a4 4 0 0 1 2.8-3.2z"/>',
    'user':     '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
    'truck':    '<path d="M1 6h13v9H1z"/><path d="M14 9h4l3 3v3h-7z"/><circle cx="6" cy="18" r="1.7"/><circle cx="17" cy="18" r="1.7"/>',
    'form':     '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v8"/>',
    'scaffold': '<path d="M4 21V4M12 21V4M20 21V4M2 8h20M2 14h20"/>',
    'clock':    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'bank':     '<path d="M3 21h18M5 21v-7M9 21v-7M15 21v-7M19 21v-7M2 10l10-7 10 7z"/>',
    'card':     '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    'folder':   '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'briefcase':'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
    'clip':     '<path d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3L15 7.5"/>',
    'external': '<path d="M7 17L17 7M9 7h8v8"/>',
    'fire':     '<path d="M12 2c1 3 3.5 4.3 4 6.2a5 5 0 0 1-8 3.8C7 13 9 12 9 9.5 6.5 10.5 6 12.6 6 13a6 6 0 0 0 12 0C18 5 12 8 12 2z"/>',
    'x':        '<path d="M18 6L6 18M6 6l12 12"/>',
    'phone':    '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    /* —— 补充：我的页面等使用的 Feather 风格图标 —— */
    'shield':   '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    'award':    '<circle cx="12" cy="8" r="6"/><path d="M15.5 13.5L17 22l-5-3-5 3 1.5-8.5"/>',
    'upload':   '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    'file':     '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    'box':      '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    /* —— 首页金刚区：五大频道 —— */
    'badge':    '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76z"/><path d="m9 12 2 2 4-4"/>',
    'swap':     '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    'users':    '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'wrench':   '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    'compass':  '<circle cx="12" cy="12" r="9"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    /* 全部功能/更多：九宫格 */
    'grid':     '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
    /* 投诉 / 举报场景 */
    'alert':    '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    'flag':     '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>'
  };
  function injectSprite() {
    if (document.getElementById('engchain-sprite')) return;
    const ns = '<svg id="engchain-sprite" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">' +
      Object.keys(SPRITE).map(k => '<symbol id="i-' + k + '" viewBox="0 0 24 24">' + SPRITE[k] + '</symbol>').join('') +
      '</svg>';
    (document.head || document.documentElement).insertAdjacentHTML('beforeend', ns);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectSprite);
  else injectSprite();
  // 返回一段可复用的图标 markup；cls 用于着色/缩放（如 .accent）
  function icon(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }
  // 「分类 → 参考图标名」映射（最近浏览/分类缩略图）：分类文本归一到 SVG sprite 图标名
  const CAT_ICON = { 混凝土: 'box', 材料: 'box', 人工: 'user', 劳务: 'user', 设备: 'tool', 机械: 'gear', 运输: 'truck', 模板: 'form', 脚手架: 'scaffold', default: 'doc' };
  function catIcon(t) { for (const k in CAT_ICON) { if ((t || '').indexOf(k) > -1) return CAT_ICON[k]; } return CAT_ICON.default; }

  // 「企业认证卡片 V4.0 · Tab 分段切换」渲染：c = MOCK.companyById(id)
  // opts.home = 企业主页 href；opts.compact=true 返回详情页完整卡(页内Tab，无弹窗)；默认返回折叠卡(全局 .cert-toggle 委托)
  // V4.0 变更：移除弹窗、移除与详情页重复的企业基本信息、新增 Tab 分段(认证概览/资质清单/评分明细)、新增状态摘要行
  const DIM_ICON = { 资质: 'shield', 经营: 'buil', 信用: 'star', 服务: 'sparkle' };
  function dimIcon(k) { for (const key in DIM_ICON) { if ((k || '').indexOf(key) > -1) return DIM_ICON[key]; } return 'check'; }
  /* [阶段3] 平台综合评分：企业/个人统一走 CompositeScore，无有效信号返回 null（不出默认分） */
  function scoreOf(c, type) {
    try {
      if (!window.CompositeScore) return null;
      return type === 'person' ? CompositeScore.ofPerson(c || {}) : CompositeScore.ofCompany(c || {});
    } catch (e) { return null; }
  }
  /* 引擎信号 → 展示名 */
  function signalLabel(s) {
    if (!s) return '平台评分';
    if (s.count != null && s.summary) return '平台口碑';
    if (s.items != null && s.notes) return '资质完备度';
    if (s.standard != null) return '认证完备度';
    if (s.filled != null) return '简历完整度';
    if (s.count != null) return '信息完整度';
    return '平台评分';
  }
  // —— 共享片段构建器 ——
  function certHeader(c, opts) {
    opts = opts || {};
    var goldV = opts.goldV ? '<span class="cert-goldv-badge">金V</span>' : '';
    /* [掩码优化 G1] 未解锁企业全称就近打码（保留组织形式后缀），且不挂企业主页跳转，避免绕过；解锁后原地还原并恢复链接 */
    var rawName = c.name || '平台认证企业';
    var nameHtml = pwpCompany(rawName, opts.locked);
    if (c.id && !opts.noLink && !opts.locked) {
      var url = homeUrl(c.id);
      nameHtml = '<span class="cert-name-link" data-home-url="' + url + '" style="cursor:pointer;">' + nameHtml + '</span>';
    }
    /* [阶段3] locked：隐藏平台评分/等级块（评分数值不进锁定态 DOM）；分数取自引擎，无信号不占位 */
    var _agg = opts.locked ? null : scoreOf(c, opts.type);
    var scoreHtml = _agg
      ? '<div class="cert-score"><div class="cert-score-row"><span class="cert-score-num">' + _agg.score.toFixed(1) + '</span><span class="cert-score-max">/100</span></div>' +
        '<div class="cert-score-label">平台综合评分</div>' +
        '<div class="cert-score-grade">✦ ' + _agg.level + '</div></div>'
      : '';
    return '<div class="cert-header">' +
      '<div class="cert-badge-wrap"><div class="cert-seal">' + icon('shield', '') + '</div>' +
        '<div class="cert-badge-text"><div class="cert-badge-title">' + nameHtml +
          '<svg class="verified-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg></div>' +
        '<div class="cert-badge-sub">ENGCHAIN 平台认证 · 材料平台内留存</div>' +
        '<div class="cert-badge-meta">' + (c.industry || '工程服务') + (c.address ? ' · ' + c.address : '') + '</div></div></div>' +
      scoreHtml +
    '</div>';
  }
  /* [P0-1] 锁定态就近解锁胶囊（与 detail.js Lock.inline 同构；点击行为由宿主页面/详情页委托绑定） */
  function certLockInline() {
    return '<div class="pw-inline" data-pw-unlock><div class="pw-inline-l"><div class="pw-inline-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-lock"/></svg></div><div><div class="pw-inline-t">解锁查看完整认证档案</div><div class="pw-inline-s">资质清单 · 评分明细 · 材料留存</div></div></div></div>';
  }
  function certTags(c, locked) {
    const tags = c.tags || [];
    /* 企业评价条数：取已通过评价聚合数；锁定态与无评价均不展示，不回退静态 reviewCount */
    var _rvc = (!locked && window.ReviewStore && c.id) ? (window.ReviewStore.companySummary(c.id).count || 0) : 0;
    return '<div class="cert-tags">' + tags.map(t => '<span class="cert-tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-' + (t.ic || 'check') + '"/></svg>' + t.t + '</span>').join('') +
      (_rvc ? '<span class="cert-tag review">' + _rvc + '条企业评价</span>' : '') + '</div>';
  }
  // V4.0 状态摘要行：一行传达核心信任信号（已认证项数/最高资质/信用档位）
  // [P0-1] locked：隐藏已认证项数/信用档位等数值摘要
  function certSummary(c, opts) {
    if (opts && opts.locked) return '';
    const certs = c.certs || [];
    const topQual = c.emphasis || (c.tags && c.tags.length ? c.tags[0].t : '');
    var summaryHtml = '<div class="cert-summary">' +
      '<span class="cert-summary-item cs-highlight"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>已认证 <span class="cs-num">' + certs.length + '</span> 项</span>';
    if (topQual) summaryHtml += '<span class="cert-summary-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>' + topQual + '</span>';
    if (c.status) summaryHtml += '<span class="cert-summary-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' + c.status + '</span>';
    return summaryHtml + '</div>';
  }
  // V4.0 概览维度网格（替代原 .cert-mid）
  // [P0-1] locked：隐藏分项数值与进度条
  function certOverviewDims(c, opts) {
    if (opts && opts.locked) return '';
    const agg = scoreOf(c, opts && opts.type);
    if (!agg || !agg.signals || !agg.signals.length) return '<div class="cert-score-note" style="padding:8px 2px;">暂未形成平台评分</div>';
    return '<div class="cert-overview-dims">' +
      agg.signals.map(function (s) {
        return '<div class="cert-dim"><div class="cert-dim-top"><span class="cert-dim-name"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="#i-' + dimIcon(signalLabel(s)) + '"/></svg>' + signalLabel(s) + '</span><span class="cert-dim-val">' + Number(s.value).toFixed(0) + '</span></div>' +
          '<div class="cert-dim-bar"><div class="cert-dim-fill" style="width:' + Number(s.value) + '%"></div></div></div>';
      }).join('') + '</div>';
  }
  // V4.0 Tab 栏
  function certTabs() {
    return '<div class="cert-tabs">' +
      '<button class="cert-tab active" data-panel="overview"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>认证概览</button>' +
      '<button class="cert-tab" data-panel="certs"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>资质清单</button>' +
      '<button class="cert-tab" data-panel="score"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>评分明细</button>' +
    '</div>';
  }
  // V4.0 Tab 面板集合（移除企业基本信息，避免与详情页重复）
  // [P0-1] locked：整块隐藏（资质清单条目、评分公式/权重/数值均不进 DOM）
  function certPanels(c, opts) {
    if (opts && opts.locked) return '';
    const certs = c.certs || [];
    const agg = scoreOf(c, opts && opts.type);
    var scorePanel;
    if (agg) {
      scorePanel = '<div class="cert-panel" data-panel="score">' +
        '<div class="cert-score-formula"><p class="cert-score-result">综合分 <strong>' + agg.score.toFixed(1) + '</strong>（' + agg.level + '）</p>' +
        '<p class="cert-score-note">基于平台内认证材料与用户评价计算，仅供参考</p></div>' +
        '<div class="cert-score-dims">' +
          agg.signals.map(function (s) {
            return '<div class="cert-score-dim"><div class="cert-score-dim-top"><span class="cert-score-dim-name">' + signalLabel(s) + '</span><span class="cert-score-dim-weight">权重 ' + Math.round(s.weight) + '%</span><span class="cert-score-dim-val">' + Number(s.value).toFixed(1) + '</span></div><div class="cert-score-dim-bar"><div class="cert-score-dim-fill" style="width:' + Number(s.value) + '%"></div></div></div>';
          }).join('') +
        '</div>' +
      '</div>';
    } else {
      scorePanel = '<div class="cert-panel" data-panel="score"><div class="cert-score-formula"><p class="cert-score-note">暂未形成平台评分：待认证材料与发布信息积累后计算</p></div></div>';
    }
    return '<div class="cert-panels">' +
      '<div class="cert-panel active" data-panel="overview">' + certSummary(c, opts) + certOverviewDims(c, opts) + '</div>' +
      '<div class="cert-panel" data-panel="certs"><div class="cert-cert-list">' +
        certs.map(function (ct) { return '<div class="cert-cert-item"><span class="cci-icon">✓</span><span class="cci-name">' + ct.name + '</span><span class="cci-date">' + ct.date + '</span></div>'; }).join('') +
      '</div></div>' +
      scorePanel +
    '</div>';
  }
  function certFooter(c, opts) {
    /* [阶段3] 不再宣称区块链存证/在线可验证；locked 隐藏 certId 编号 */
    return '<div class="cert-footer">' +
      '<div class="cert-verify">' + icon('shield', '') + '平台认证 · 信息以平台内材料为准</div>' +
      (opts && opts.home ? '<a class="cert-home" href="' + opts.home + '">企业主页 ›</a>' : ((opts && opts.locked) ? '' : '<div class="cert-id">' + (c.certId || '') + '</div>')) +
    '</div>';
  }
  // opts.compact=true → 详情页完整卡(页内Tab，无弹窗)；opts.home=true → 主页精简卡(无Header/Tags，纯Tab内容)；默认 → 企业主页折叠卡
  function certCard(c, opts) {
    opts = opts || {};
    c = c || {};
    /* [P0-1] locked：不渲染 Tab 栏/资质清单/评分明细，尾部追加解锁胶囊 */
    var panelsHtml = opts.locked ? '' : (certTabs() + certPanels(c, opts));
    var lockHtml = opts.locked ? certLockInline() : '';
    if (opts.compact) {
      return '<div class="cert-card cert-card--compact">' + certHeader(c, opts) + panelsHtml + certFooter(c, opts) + lockHtml + '</div>';
    }
    if (opts.home) {
      return '<div class="cert-card cert-card--home">' + panelsHtml + certFooter(c, opts) + lockHtml + '</div>';
    }
    return '<div class="cert-card fold-0">' + certHeader(c, opts) + certTags(c, opts.locked) + panelsHtml + certFooter(c, opts) + lockHtml +
      (opts.locked ? '' : '<div class="cert-toggle"><span>展开认证详情</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></div>') +
    '</div>';
  }
  function certFull(c, opts) {
    opts = opts || {};
    c = c || {};
    /* [P0-1] 同步支持 locked（deprecated 保留兼容，不改签名） */
    var panelsHtml = opts.locked ? '' : (certTabs() + certPanels(c, opts));
    return '<div class="cert-card cert-card--full">' + certHeader(c, opts) + certTags(c, opts.locked) + panelsHtml + certFooter(c, opts) + (opts.locked ? certLockInline() : '') + '</div>';
  }

  /* ============================================================================
     认证档案卡 V3.1 · 非对称高端风格（Asymmetric Luxury Archive Card）
     头像64px + 平台评分内嵌横向条 + 摘要2+1布局 + 胶囊Tab + 装饰细节
  ============================================================================ */
  function certArchive(c, opts) {
    opts = opts || {};
    c = c || {};
    var type = opts.type || 'company';
    var isPerson = type === 'person';
    var certs = c.certs || [];
    var agg = scoreOf(c, type);
    var topQual = c.emphasis || (c.tags && c.tags.length ? c.tags[0].t : '');
    var avatarChar = isPerson ? (c.avatar || '个') : (c.avatar || '企');
    var verifyLabel = isPerson ? '实名认证' : '官方认证';
    var statusLabel = isPerson ? ('在职 · ' + (c.experience || '')) : (c.status || '');
    /* 星级可视化：平台评分 0–100 映射 5 星；无信号不出星 */
    var starCount = agg ? agg.stars : 0;
    var starsHtml = '';
    for (var si = 0; si < 5; si++) {
      starsHtml += '<svg class="' + (si < starCount ? 'filled' : 'empty') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
    }
    var _ic = {
      verify: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>',
      award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="8" r="6"/><path d="M15.5 13.5L17 22l-5-3-5 3 1.5-8.5"/></svg>',
      star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
      pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
      card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>',
      shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>'
    };
    /* 头部：非对称布局（头像 + 信息区 + 平台评分内嵌横向条） */
    var header = '<div class="ca-header">' +
      '<div class="ca-header-top">' +
        '<div class="ca-avatar">' + avatarChar + '</div>' +
        '<div class="ca-info">' +
          '<div class="ca-name">' + (function() {
            var nm = c.name || (isPerson ? '平台认证用户' : '平台认证企业');
            var locked = !!opts.locked;
            /* [掩码优化 G1] 企业主体未解锁就近打码且不挂主页跳转；人才姓名分支不在此打码 */
            var inner = isPerson ? esc(nm) : pwpCompany(nm, locked);
            if (c.id && !opts.noLink && !locked) {
              return '<span class="ca-name-link" data-home-url="' + homeUrl(c.id) + '" style="cursor:pointer;">' + inner + '</span>';
            }
            return inner;
          })() + '</div>' +
          '<div class="ca-name-line"></div>' +
          '<div class="ca-tags">' +
            '<span class="ca-tag verify">' + _ic.verify + verifyLabel + '</span>' +
            '<span class="ca-tag industry">' + (c.industry || '工程服务') + '</span>' +
            (statusLabel ? '<span class="ca-tag status">' + statusLabel + '</span>' : '') +
          '</div>' +
          '<div class="ca-meta">' +
            '<span class="ca-meta-item">' + _ic.pin + (c.location || '') + '</span>' +
            '<span class="ca-meta-item">' + _ic.card + (c.mainBusiness || c.industry || '') + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ca-geo-inline">' +
        '<div class="cgi-score-group"><span class="cgi-score">' + (agg ? agg.score.toFixed(1) : '—') + '</span><span class="cgi-max">/100</span></div>' +
        '<div class="cgi-divider"></div>' +
        '<div class="cgi-info">' +
          '<div class="cgi-label">平台评分</div>' +
          '<div class="cgi-grade">' + _ic.star + (agg ? agg.level : '暂未评分') + '</div>' +
        '</div>' +
        '<div class="cgi-badge">' + verifyLabel + '</div>' +
      '</div>' +
    '</div>';
    /* 认证摘要区：2+1 非对称布局 */
    var awardRow = (isPerson || topQual)
      ? '<div class="csl-row">' +
          '<div class="csl-icon award">' + _ic.award + '</div>' +
          '<div class="csl-text">' +
            '<div class="csl-value">' + (isPerson ? (certs.length + ' 项执业资格') : topQual) + '</div>' +
            '<div class="csl-label">' + (isPerson ? '执业资格' : '最高资质') + '</div>' +
          '</div>' +
        '</div>' : '';
    var summary = '<div class="ca-summary">' +
      '<div class="ca-summary-left">' +
        '<div class="csl-row">' +
          '<div class="csl-icon verify">' + _ic.verify + '</div>' +
          '<div class="csl-text">' +
            '<div class="csl-value">' + (isPerson ? '已认证' : certs.length + ' 项') + '</div>' +
            '<div class="csl-label">' + (isPerson ? '实名认证' : '已认证') + '</div>' +
          '</div>' +
        '</div>' +
        awardRow +
      '</div>' +
      '<div class="ca-summary-right">' +
        '<div class="csr-value">' + (agg ? agg.level : '—') + '</div>' +
        '<div class="csr-label">平台等级</div>' +
        '<div class="ca-stars">' + starsHtml + '</div>' +
      '</div>' +
    '</div>';
    /* 胶囊式 Tab 分段控制器 */
    var tabs = '<div class="ca-tabs">' +
      '<button class="ca-tab active" data-panel="overview"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>认证概览</button>' +
      '<button class="ca-tab" data-panel="certs"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>资质清单</button>' +
      '<button class="ca-tab" data-panel="score"><svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>评分明细</button>' +
    '</div>';
    var footer = '<div class="ca-footer">' +
      '<div class="ca-verify">' + _ic.shield + '平台认证 · 信息以平台内材料为准</div>' +
      '<div class="ca-id">' + (c.certId || '') + '</div>' +
    '</div>';
    return '<div class="cert-archive"><div class="ca-corner"></div>' + header + summary + tabs + certPanels(c, opts) + footer + '</div>';
  }
  // 企业/个人主页「展开式」认证：不折叠成详情页紧凑卡，把认证内容直接展开显示
  function certExpanded(c, opts) {
    opts = opts || {}; c = c || {};
    var o = Object.assign({}, opts, { noLink: true });
    /* [P0-1] locked：仅展示名称+官方认证徽章+标签，隐藏状态摘要数值/分项数值/资质清单/评分明细/certId，尾部解锁胶囊 */
    if (opts.locked) {
      return '<div class="cert-card cert-card--expanded">' +
        certHeader(c, o) + certTags(c, o.locked) + certLockInline() + certFooter(c, o) +
      '</div>';
    }
    var certs = c.certs || [];
    var agg = scoreOf(c, o.type);
    var html = '<div class="cert-card cert-card--expanded">' +
      certHeader(c, o) +
      certSummary(c, o) +
      certTags(c, o.locked) +
      certOverviewDims(c, o);
    if (certs.length) {
      html += '<div class="cert-panel-title">资质清单</div><div class="cert-cert-list">' +
        certs.map(function(ct){ return '<div class="cert-cert-item"><span class="cci-icon">✓</span><span class="cci-name">' + ct.name + '</span><span class="cci-date">' + ct.date + '</span></div>'; }).join('') +
        '</div>';
    }
    html += '<div class="cert-panel-title">评分明细</div>';
    if (agg) {
      html += '<div class="cert-score-formula"><p class="cert-score-result">综合分 <strong>' + agg.score.toFixed(1) + '</strong>（' + agg.level + '）</p><p class="cert-score-note">基于平台内认证材料与用户评价计算，仅供参考</p></div>' +
        '<div class="cert-score-dims">' +
          agg.signals.map(function(s){ return '<div class="cert-score-dim"><div class="cert-score-dim-top"><span class="cert-score-dim-name">' + signalLabel(s) + '</span><span class="cert-score-dim-weight">权重 ' + Math.round(s.weight) + '%</span><span class="cert-score-dim-val">' + Number(s.value).toFixed(1) + '</span></div><div class="cert-score-dim-bar"><div class="cert-score-dim-fill" style="width:' + Number(s.value) + '%"></div></div></div>'; }).join('') +
        '</div>';
    } else {
      html += '<div class="cert-score-formula"><p class="cert-score-note">暂未形成平台评分：待认证材料与发布信息积累后计算</p></div>';
    }
    html += certFooter(c, o) + '</div>';
    return html;
  }
  // [DEPRECATED V4.0] 企业认证档案 · 弹窗 — 已由页内 Tab 替代，保留仅为向后兼容
  function certModal(c, opts) {
    const o = opts || {};
    const ov = document.createElement('div');
    ov.className = 'cert-modal-overlay';
    ov.innerHTML =
      '<div class="cert-modal" role="dialog" aria-modal="true" aria-label="企业认证档案">' +
        '<div class="cert-modal-head"><span>企业认证档案</span><button class="cert-modal-close" aria-label="关闭">×</button></div>' +
        '<div class="cert-modal-scroll">' + certFull(c, o) + '</div>' +
      '</div>';
    document.body.appendChild(ov);
    function close() {
      ov.classList.remove('show');
      setTimeout(function () { ov.remove(); document.body.style.overflow = ''; }, 240);
    }
    ov.querySelector('.cert-modal-close').addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    requestAnimationFrame(function () { ov.classList.add('show'); document.body.style.overflow = 'hidden'; });
    return { close: close };
  }

  /* ---- 城市选择数据：大陆 31 省级行政区 + 港澳台 + 地级市/州/盟 ---- */
  const HOT_CITIES = ['北京', '上海', '广州', '深圳', '成都', '杭州', '重庆', '西安', '武汉', '南京', '天津', '苏州'];
  const CITY_DATA = [
    ['北京', ['北京']], ['天津', ['天津']], ['上海', ['上海']], ['重庆', ['重庆']],
    ['河北', ['石家庄', '唐山', '秦皇岛', '邯郸', '邢台', '保定', '张家口', '承德', '沧州', '廊坊', '衡水']],
    ['山西', ['太原', '大同', '阳泉', '长治', '晋城', '朔州', '晋中', '运城', '忻州', '临汾', '吕梁']],
    ['辽宁', ['沈阳', '大连', '鞍山', '抚顺', '本溪', '丹东', '锦州', '营口', '阜新', '辽阳', '盘锦', '铁岭', '朝阳', '葫芦岛']],
    ['吉林', ['长春', '吉林', '四平', '辽源', '通化', '白山', '松原', '白城', '延边']],
    ['黑龙江', ['哈尔滨', '齐齐哈尔', '鸡西', '鹤岗', '双鸭山', '大庆', '伊春', '佳木斯', '七台河', '牡丹江', '黑河', '绥化', '大兴安岭']],
    ['江苏', ['南京', '无锡', '徐州', '常州', '苏州', '南通', '连云港', '淮安', '盐城', '扬州', '镇江', '泰州', '宿迁']],
    ['浙江', ['杭州', '宁波', '温州', '嘉兴', '湖州', '绍兴', '金华', '衢州', '舟山', '台州', '丽水']],
    ['安徽', ['合肥', '芜湖', '蚌埠', '淮南', '马鞍山', '淮北', '铜陵', '安庆', '黄山', '滁州', '阜阳', '宿州', '六安', '亳州', '池州', '宣城']],
    ['福建', ['福州', '厦门', '莆田', '三明', '泉州', '漳州', '南平', '龙岩', '宁德']],
    ['江西', ['南昌', '景德镇', '萍乡', '九江', '新余', '鹰潭', '赣州', '吉安', '宜春', '抚州', '上饶']],
    ['山东', ['济南', '青岛', '淄博', '枣庄', '东营', '烟台', '潍坊', '济宁', '泰安', '威海', '日照', '临沂', '德州', '聊城', '滨州', '菏泽']],
    ['河南', ['郑州', '开封', '洛阳', '平顶山', '安阳', '鹤壁', '新乡', '焦作', '濮阳', '许昌', '漯河', '三门峡', '南阳', '商丘', '信阳', '周口', '驻马店', '济源']],
    ['湖北', ['武汉', '黄石', '十堰', '宜昌', '襄阳', '鄂州', '荆门', '孝感', '荆州', '黄冈', '咸宁', '随州', '恩施']],
    ['湖南', ['长沙', '株洲', '湘潭', '衡阳', '邵阳', '岳阳', '常德', '张家界', '益阳', '郴州', '永州', '怀化', '娄底', '湘西']],
    ['广东', ['广州', '韶关', '深圳', '珠海', '汕头', '佛山', '江门', '湛江', '茂名', '肇庆', '惠州', '梅州', '汕尾', '河源', '阳江', '清远', '东莞', '中山', '潮州', '揭阳', '云浮']],
    ['海南', ['海口', '三亚', '三沙', '儋州']],
    ['四川', ['成都', '自贡', '攀枝花', '泸州', '德阳', '绵阳', '广元', '遂宁', '内江', '乐山', '南充', '眉山', '宜宾', '广安', '达州', '雅安', '巴中', '资阳', '阿坝', '甘孜', '凉山']],
    ['贵州', ['贵阳', '六盘水', '遵义', '安顺', '毕节', '铜仁', '黔西南', '黔东南', '黔南']],
    ['云南', ['昆明', '曲靖', '玉溪', '保山', '昭通', '丽江', '普洱', '临沧', '楚雄', '红河', '文山', '西双版纳', '大理', '德宏', '怒江', '迪庆']],
    ['陕西', ['西安', '铜川', '宝鸡', '咸阳', '渭南', '延安', '汉中', '榆林', '安康', '商洛']],
    ['甘肃', ['兰州', '嘉峪关', '金昌', '白银', '天水', '武威', '张掖', '平凉', '酒泉', '庆阳', '定西', '陇南', '临夏', '甘南']],
    ['青海', ['西宁', '海东', '海北', '黄南', '海南', '果洛', '玉树', '海西']],
    ['内蒙古', ['呼和浩特', '包头', '乌海', '赤峰', '通辽', '鄂尔多斯', '呼伦贝尔', '巴彦淖尔', '乌兰察布', '兴安', '锡林郭勒', '阿拉善']],
    ['广西', ['南宁', '柳州', '桂林', '梧州', '北海', '防城港', '钦州', '贵港', '玉林', '百色', '贺州', '河池', '来宾', '崇左']],
    ['西藏', ['拉萨', '日喀则', '昌都', '林芝', '山南', '那曲', '阿里']],
    ['宁夏', ['银川', '石嘴山', '吴忠', '固原', '中卫']],
    ['新疆', ['乌鲁木齐', '克拉玛依', '吐鲁番', '哈密', '昌吉', '博尔塔拉', '巴音郭楞', '阿克苏', '克孜勒苏', '喀什', '和田', '伊犁', '塔城', '阿勒泰']],
    /* 港澳台：港澳全区即一个城市级单位，与直辖市同构；台湾按县市列（同名的新竹/嘉义市与县合并为一条，
       金门、连江马祖按大陆区划属福建，故不并入台湾）。
       注意：省级代理配额体系（agent-rules.js EXCLUDED_PROVINCES / agent-apply.js PROVINCE_LIST）本期仍不含港澳台，
       这里的补录只作用于「选择城市」与地域解析，不影响代理开通校验。 */
    ['香港', ['香港']],
    ['澳门', ['澳门']],
    ['台湾', ['台北', '新北', '桃园', '台中', '台南', '高雄', '基隆', '新竹', '嘉义', '苗栗', '彰化', '南投', '云林', '屏东', '宜兰', '花莲', '台东', '澎湖']]
  ];
  const ALL_CITIES = (function () { const m = {}; CITY_DATA.forEach(function (g) { g[1].forEach(function (c) { m[c] = g[0]; }); }); return m; })();

  /* 省份全拼：仅用于「按省份选择」的 A–Z 分组与排序（按字面排序会把重庆排到青海前面）。
     新增省份必须同步补录，漏录的会被兜底落到 '#' 组并排在最后。 */
  const PROV_PY = {
    '安徽': 'anhui', '澳门': 'aomen', '北京': 'beijing', '重庆': 'chongqing', '福建': 'fujian',
    '甘肃': 'gansu', '广东': 'guangdong', '广西': 'guangxi', '贵州': 'guizhou', '海南': 'hainan',
    '河北': 'hebei', '河南': 'henan', '黑龙江': 'heilongjiang', '湖北': 'hubei', '湖南': 'hunan',
    '吉林': 'jilin', '江苏': 'jiangsu', '江西': 'jiangxi', '辽宁': 'liaoning', '内蒙古': 'neimenggu',
    '宁夏': 'ningxia', '青海': 'qinghai', '山东': 'shandong', '山西': 'shanxi', '陕西': 'shaanxi',
    '上海': 'shanghai', '四川': 'sichuan', '台湾': 'taiwan', '天津': 'tianjin', '香港': 'xianggang',
    '西藏': 'xizang', '新疆': 'xinjiang', '云南': 'yunnan', '浙江': 'zhejiang'
  };
  /* 省份 A–Z 分组：先按全拼排序，再按首字母切组 */
  const PROV_ALPHA = (function () {
    const arr = CITY_DATA.map(function (g) { return { name: g[0], cities: g[1], py: PROV_PY[g[0]] || '' }; })
      .sort(function (a, b) {
        if (!a.py) return 1;              /* 未补录拼音的省份兜底排到最后 */
        if (!b.py) return -1;
        return a.py < b.py ? -1 : (a.py > b.py ? 1 : 0);
      });
    const out = [];
    arr.forEach(function (p) {
      const L = (p.py.charAt(0) || '#').toUpperCase();
      const last = out[out.length - 1];
      if (last && last.L === L) last.list.push(p);
      else out.push({ L: L, list: [p] });
    });
    return out;
  })();

  /* ---- 城市选择 Bottom Sheet（80% 高度，自下而上）：当前定位 + 搜索 + 热门 + 省份 A–Z 列表。opts={current,onSelect} ---- */
  function cityPicker(opts) {
    opts = opts || {};
    const sh = sheet();
    sh.classList.add('city-sheet');
    sh.setText('选择城市');
    const body = sh.body();
    body.innerHTML =
      '<div class="city-loc"><span class="cl-label">当前定位</span>' +
        '<button type="button" class="cl-current" data-city="成都"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-5.2-7-11a7 7 0 1 1 14 0c0 5.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>成都</button></div>' +
      '<div class="city-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg><input type="text" id="city-kw" placeholder="搜索城市名" autocomplete="off"></div>' +
      '<div class="city-sec" data-sec="hot"><div class="cs-title">热门城市</div><div class="cs-grid" id="cs-hot"></div></div>' +
      '<div class="city-sec" data-sec="prov"><div class="cs-title">按省份选择<span class="cs-title-hint">拼音首字母</span></div><div class="cs-alpha" id="cs-alpha"></div></div>' +
      '<div class="city-sec" data-sec="search" hidden><div class="cs-title">搜索结果</div><div class="cs-grid" id="cs-search"></div></div>';
    /* 字母索引条挂在 .sheet 上而非 .sheet-body，避免跟着列表一起滚走 */
    const barBox = document.createElement('div');
    barBox.className = 'cs-alpha-bar';
    barBox.innerHTML = PROV_ALPHA.map(function (g) {
      return '<button type="button" data-l="' + g.L + '">' + g.L + '</button>';
    }).join('');
    sh.appendChild(barBox);

    function gridHtml(list) {
      return list.map(function (c) { return '<button type="button" class="cs-cell" data-city="' + c + '">' + c + '</button>'; }).join('');
    }
    document.getElementById('cs-hot').innerHTML = gridHtml(HOT_CITIES);

    const alphaBox = document.getElementById('cs-alpha');
    alphaBox.innerHTML = PROV_ALPHA.map(function (grp) {
      return '<div class="cs-alpha-group" data-l="' + grp.L + '">' +
        '<div class="cs-alpha-hd">' + grp.L + '</div>' +
        grp.list.map(function (p) {
          return '<div class="cs-alpha-item" data-p="' + p.name + '">' +
            '<button type="button" class="cs-prov" aria-expanded="false">' +
              '<span class="cs-prov-name">' + p.name + '</span>' +
              '<span class="cs-prov-n">' + p.cities.length + '</span>' +
              '<svg class="cs-prov-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>' +
            '</button>' +
            '<div class="cs-prov-cities" hidden>' + gridHtml(p.cities) + '</div>' +
          '</div>';
        }).join('') +
      '</div>';
    }).join('');

    /* 展开/收起：同一时间只展开一个省，避免长列表越滚越长 */
    function collapseAll() {
      alphaBox.querySelectorAll('.cs-alpha-item.open').forEach(function (x) {
        x.classList.remove('open');
        const c = x.querySelector('.cs-prov-cities'); if (c) c.hidden = true;
        const b = x.querySelector('.cs-prov'); if (b) b.setAttribute('aria-expanded', 'false');
      });
    }
    function openProv(item, scrollIntoViewMode) {
      collapseAll();
      item.classList.add('open');
      const cities = item.querySelector('.cs-prov-cities');
      const btn = item.querySelector('.cs-prov');
      if (cities) cities.hidden = false;
      if (btn) btn.setAttribute('aria-expanded', 'true');
      if (scrollIntoViewMode) {
        requestAnimationFrame(function () {
          const bRect = body.getBoundingClientRect();
          const r = item.getBoundingClientRect();
          if (r.bottom <= bRect.bottom) return;
          /* 展开后放得下就把底部带进来，放不下就把该省标题顶到可视区顶部 */
          const fits = r.height < bRect.height - 24;
          body.scrollTop += fits ? (r.bottom - bRect.bottom + 12) : (r.top - bRect.top + 26);
        });
      }
    }
    alphaBox.addEventListener('click', function (e) {
      const btn = e.target.closest('.cs-prov'); if (!btn) return;
      const item = btn.parentElement;
      if (item.classList.contains('open')) { item.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); item.querySelector('.cs-prov-cities').hidden = true; return; }
      openProv(item, true);
    });

    /* 右侧字母索引：按住/拖动时水滴气泡跟手显示字母，松手后列表平滑滚到该字母。
       不用 click —— 拖动过程中不会触发 click，且松手瞬间的瞬时滚动会和气泡时序打架；
       Pointer 事件同时覆盖鼠标与触摸，另保留 keyboard 回车（detail === 0）。 */
    const bubble = document.createElement('div');
    bubble.className = 'cs-alpha-bubble';
    bubble.setAttribute('aria-hidden', 'true');
    bubble.innerHTML = '<svg viewBox="0 0 60 40"><path d="M34 6.1A16 16 0 1 0 34 33.9L54 20Z"/></svg><span class="cs-alpha-bubble-l"></span>';
    sh.appendChild(bubble);
    const bubbleL = bubble.querySelector('.cs-alpha-bubble-l');
    function barBtns() { return Array.prototype.slice.call(barBox.querySelectorAll('button')); }
    function markActive(btn) { barBtns().forEach(function (x) { x.classList.toggle('active', x === btn); }); }

    /* 触点 Y → 字母：用首末按钮的实际位置反推步长，按在字母之间的空隙里也算命中 */
    function letterAtY(y) {
      const btns = barBtns();
      if (!btns.length) return null;
      const first = btns[0].getBoundingClientRect();
      const last = btns[btns.length - 1].getBoundingClientRect();
      const step = (last.bottom - first.top) / btns.length || 1;
      const i = Math.floor((y - first.top) / step);
      return btns[Math.max(0, Math.min(btns.length - 1, i))];
    }
    function showBubble(btn, y) {
      bubbleL.textContent = btn.dataset.l;
      const r = sh.getBoundingClientRect();
      const half = (bubble.offsetHeight || 40) / 2;
      /* 贴着触点走，但不许顶出 sheet 上下边 */
      bubble.style.top = Math.min(Math.max(y - r.top, half + 4), r.height - half - 4) + 'px';
      bubble.classList.add('show');
      markActive(btn);
    }
    function jumpToLetter(L) {
      const grp = alphaBox.querySelector('.cs-alpha-group[data-l="' + L + '"]');
      if (!grp) return;
      const top = body.scrollTop + grp.getBoundingClientRect().top - body.getBoundingClientRect().top;
      /* 减弱动效（系统偏好或 preview 的「交互特效」开关）时直接落位，不做平滑滚动 */
      const still = document.documentElement.classList.contains('motion-off') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (!still && typeof body.scrollTo === 'function') body.scrollTo({ top: top, behavior: 'smooth' });
      else body.scrollTop = top;
    }

    let barDragging = false, barLetter = '';
    barBox.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const btn = letterAtY(e.clientY);
      if (!btn) return;
      barDragging = true;
      barLetter = btn.dataset.l;
      try { barBox.setPointerCapture(e.pointerId); } catch (err) {}   /* 手指/鼠标滑出 15px 宽的条也能继续跟踪 */
      showBubble(btn, e.clientY);
      e.preventDefault();
    });
    barBox.addEventListener('pointermove', function (e) {
      if (!barDragging) return;
      const btn = letterAtY(e.clientY);
      if (!btn) return;
      if (btn.dataset.l !== barLetter) { barLetter = btn.dataset.l; haptic('light'); }
      showBubble(btn, e.clientY);
      e.preventDefault();
    });
    function endBarDrag(e) {
      if (!barDragging) return;
      barDragging = false;
      try { barBox.releasePointerCapture(e.pointerId); } catch (err) {}
      bubble.classList.remove('show');
      jumpToLetter(barLetter);
    }
    barBox.addEventListener('pointerup', endBarDrag);
    barBox.addEventListener('pointercancel', endBarDrag);
    /* 松手后浏览器会在原地补发 click（detail >= 1），已由 pointerup 处理，忽略；只剩键盘回车走这里 */
    barBox.addEventListener('click', function (e) {
      if (e.detail !== 0) return;
      const b = e.target.closest('button[data-l]'); if (!b) return;
      markActive(b);
      jumpToLetter(b.dataset.l);
    });

    /* 初始态：把当前城市所属省份展开并标记该城市（首页/地区输入框都会传 current）。
       页面没传或传的不是已知城市（如首页未设置城市时传的「设置城市」）就保持全部收起。 */
    (function preselect() {
      const cur = String(opts.current || '');
      if (!cur) return;
      let best = '';
      Object.keys(ALL_CITIES).forEach(function (c) { if (cur.indexOf(c) > -1 && c.length > best.length) best = c; });
      const prov = best ? ALL_CITIES[best] : '';
      if (!prov) return;
      const item = alphaBox.querySelector('.cs-alpha-item[data-p="' + prov + '"]');
      if (item) openProv(item, false);
      const cell = alphaBox.querySelector('.cs-cell[data-city="' + best + '"]');
      if (cell) cell.classList.add('is-cur');
    })();

    const kw = document.getElementById('city-kw');
    kw.addEventListener('input', function () {
      const v = kw.value.trim();
      const secs = body.querySelectorAll('[data-sec]');
      barBox.style.display = v ? 'none' : '';  /* 搜索态下索引条无意义 */
      sh.classList.toggle('is-search', !!v);    /* 搜索态收起高度，避免下方留一大片空玻璃 */
      body.scrollTop = 0;
      if (!v) { secs.forEach(function (s) { s.hidden = (s.dataset.sec === 'search'); }); return; }
      /* 城市名或所属省名命中都算：搜「台湾」「广东」这类省名也要出结果，否则只会提示未找到 */
      const hit = Object.keys(ALL_CITIES).filter(function (c) { return c.indexOf(v) > -1 || ALL_CITIES[c].indexOf(v) > -1; });
      document.getElementById('cs-search').innerHTML = hit.length ? gridHtml(hit) : '<div class="cs-empty">未找到「' + esc(v) + '」相关城市</div>';
      secs.forEach(function (s) { s.hidden = (s.dataset.sec !== 'search'); });
    });
    body.addEventListener('click', function (e) {
      const cell = e.target.closest('[data-city]');
      if (!cell) return;
      if (opts.onSelect) opts.onSelect(cell.dataset.city);
      sh.close();
    });
    sh.show();
    return sh;
  }

  /* ---- 当前用户ID管理（用于"只有自己可查看"逻辑） ---- */
  var CURRENT_USER_KEY = 'engchain-current-user-id';
  function currentUserId(id) {
    if (id !== undefined) {
      try { localStorage.setItem(CURRENT_USER_KEY, id); } catch (e) {}
      return id;
    }
    try { return localStorage.getItem(CURRENT_USER_KEY) || ''; } catch (e) { return ''; }
  }
  function isOwner(id) {
    if (!id) return false;
    var cur = currentUserId();
    return cur === id;
  }
  /* 根据ID前缀判断主体类型并生成主页链接 */
  function homeUrl(id) {
    if (!id) return '#';
    if (id.indexOf('c-') === 0) return window.__mpRel('pages/company/index.html') + '?id=' + id;
    if (id.indexOf('p-') === 0) return window.__mpRel('pages/personal/index.html') + '?id=' + id;
    return '#';
  }

  /* 认证卡名称点击跳转（事件委托） */
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('.cert-name-link, .ca-name-link');
    if (!link) return;
    var url = link.dataset.homeUrl;
    if (url && url !== '#') {
      e.preventDefault();
      e.stopPropagation();
      window.location.href = url;
    }
  });

  /* ================================================================
     联系客服弹窗（全站统一 · 基准样式见 wallet/index.html 客服中心弹窗）
     —— 双轨客服（2026-11：按拍板结论拆成两条线，不再各自写号码）——
     A 轨 用户客服：400-888-6688，解决障碍（账号/资金/材料/签章/发布/售后）
     B 轨 商务顾问：400-880-6688 分机，承接生意（入驻/会员/招商/代理/经纪）
     口径只在这里改：页面传 scene（场景）与 agent（顾问），不传号码。
     ================================================================ */
  var KEFU_HOTLINE = '400-888-6688';
  var KEFU_HOURS = '周一至周日 9:00–21:00';
  var KEFU_WECOM_LINK = 'https://work.weixin.qq.com/kf/0000-demo-engchain'; /* [模拟] 企业微信加好友链接占位 */
  var BIZ_HOTLINE = '400-880-6688';
  /* 分机按身份路由：1 企业 / 2 个人 / 3 服务商 / 0 区域代理 / 4 招商 */
  var BIZ_EXT = { enterprise: '1', personal: '2', service: '3', agent: '0', franchise: '4' };
  /* [模拟] 招商商务经理：按拍板结论匿名展示——只出职务与服务时段，不露个人姓名与手机号；
     生产环境由后台按省与业务线分配，前端只读展示 */
  var BIZ_MANAGER = {
    title: '省代招商 · 商务经理',
    short: '商务经理',
    role: 'franchise',
    hours: KEFU_HOURS,
    sla: '2 小时内响应',
    banner: '<b>省级总代（省代）招商</b>：一省独家授权，名额、分成与开通流程由商务经理一对一说明。'
  };
  /* 场景键 → 提示条文案。页面只传键，文案不各写一套 */
  var KEFU_SCENE = {
    pay:      { t: '支付与充值', s: '充值未到账、重复扣款、发票信息填错，可直接联系客服核对流水。' },
    withdraw: { t: '提现到账', s: '提现超过 3 个工作日未到账、到账金额不符，请提供提现单号由客服核查。' },
    auth:     { t: '实名与认证', s: '认证被驳回、材料不符、审核长时间无进度，客服可代为查询审核节点。' },
    refund:   { t: '退款与售后', s: '退款被驳回、退款金额与订单不符，请带上订单号联系客服。' },
    publish:  { t: '发布协助', s: '发布不通过、类目受限、内容被下架，客服可协助核对驳回原因。' },
    message:  { t: '沟通与举报', s: '会话异常、投诉与举报受理进度，可联系客服查询处理记录。' },
    invoice:  { t: '发票重发', s: '同一张发票的重发次数已达上限，客服可协助核对接收邮箱或手工补发。' }
  };
  /* A 轨顶栏常驻入口的投放范围：只投「卡点域」页面，不按页面总数铺 */
  var KEFU_ENTRY_PREFIX = ['wallet/', 'order/', 'refund/', 'auth/', 'profile/auth', 'profile/entry', 'publish/', 'message/', 'vendor/'];
  var KEFU_ENTRY_SKIP = ['profile/index.html', 'message/index.html', 'home.html', 'supply/list.html'];
  /* B 轨页面：同样给顶栏常驻入口，但点击直达商务顾问，而不是客服中心 */
  var KEFU_BIZ_PAGES = ['profile/entry.html', 'franchise/index.html', 'trade/broker.html', 'distribution/index.html'];
  /* 顶栏图标注入在另一个 IIFE 里执行，这里把「该不该投 / 投哪条轨」的判断挂到 window 上 */
  window.__kefuEntryTrack = function () {
    var seg = '';
    try {
      var p = (location.pathname || '').replace(/\\/g, '/');
      seg = (p.indexOf('/pages/') >= 0) ? p.split('/pages/')[1] : p.split('/').slice(-2).join('/');
    } catch (e) { return null; }
    if (!seg) return null;
    if (KEFU_BIZ_PAGES.indexOf(seg) >= 0) return 'biz';
    for (var i = 0; i < KEFU_ENTRY_SKIP.length; i++) { if (seg === KEFU_ENTRY_SKIP[i]) return null; }
    for (var j = 0; j < KEFU_ENTRY_PREFIX.length; j++) { if (seg.indexOf(KEFU_ENTRY_PREFIX[j]) === 0) return 'user'; }
    return null;
  };
  window.__kefuShouldInject = function () { return !!window.__kefuEntryTrack(); };
  window.__kefuEnsureStyle = function () { try { injectKefuStyle(); } catch (e) {} };

  var KEFU_STYLE_ID = 'engchain-kefu-style';
  var KEFU_CSS = '' +
    '.dg-handoff { padding: 6px 0 2px; }' +
    '.dg-handoff-card { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; padding: 12px; background: var(--bg-card); border: 1px solid var(--line); border-radius: var(--r-m); }' +
    '.dg-handoff-card-head { display: flex; align-items: center; gap: 10px; width: 100%; }' +
    '.dg-handoff-card-ic { flex: none; width: 40px; height: 40px; border-radius: 12px; background: var(--primary-soft); color: var(--primary-dim); display: flex; align-items: center; justify-content: center; }' +
    '.dg-handoff-card-ic svg { width: 20px; height: 20px; }' +
    '.dg-handoff-card-body { flex: 1; min-width: 0; }' +
    '.dg-handoff-card-label { font-size: 10.5px; color: var(--text-3); }' +
    '.dg-handoff-card-val { font-size: 15px; font-weight: 800; color: var(--text-1); font-family: var(--font-num, inherit); }' +
    '.dg-handoff-btn { flex: none; height: 34px; padding: 0 16px; border-radius: 999px; border: none; background: linear-gradient(135deg, var(--primary), var(--primary-dim)); color: var(--text-inv); font-size: 12px; font-weight: 700; cursor: pointer; }' +
    '.dg-handoff-btn:active { transform: scale(.96); }' +
    '.dg-handoff-btn.ghost { background: var(--primary-soft); color: var(--primary-dim); border: 1px solid var(--accent-line); }' +
    '.dg-handoff-wecom { flex-direction: column; align-items: stretch; }' +
    '.dg-wecom-main { display: flex; gap: 12px; margin-top: 12px; align-items: center; }' +
    '.dg-qr-box { flex: none; width: 128px; padding: 4px; text-align: center; background: #fff; border-radius: 10px; }' +
    '.dg-qr-box canvas { width: 120px; height: 120px; display: block; border-radius: 6px; }' +
    '.dg-qr-tip { font-size: 9.5px; color: var(--text-3); margin-top: 4px; }' +
    '.dg-wecom-side { flex: 1; min-width: 0; }' +
    '.dg-wecom-tip { font-size: 11px; color: var(--text-3); line-height: 1.6; margin-bottom: 10px; }' +
    '.dg-wecom-side .dg-handoff-btn { width: 100%; margin-bottom: 8px; height: 40px; }' +
    '.dg-handoff-note { font-size: 10.5px; color: var(--text-3); text-align: center; margin: 10px 0 14px; }' +
    '.kefu-modal { width: min(calc(100% - var(--page-pad) * 2), calc(var(--phone-w) - var(--page-pad) * 2)); max-height: 82vh; overflow-y: auto; background: var(--bg-elev); border: 1px solid var(--glass-border); border-radius: var(--r-xl); padding: var(--sp-6) var(--sp-5) var(--sp-5); box-shadow: var(--shadow-xl); text-align: left; transform: scale(.92); opacity: 0; transition: transform var(--d-norm) var(--e-spring), opacity var(--d-norm); }' +
    '.modal-overlay.show .kefu-modal { transform: scale(1); opacity: 1; }' +
    '.kefu-head { position: relative; margin-bottom: var(--sp-3); }' +
    '.kefu-title { font-size: var(--fs-title); font-weight: 600; text-align: center; }' +
    '.kefu-close { position: absolute; right: 0; top: 50%; transform: translateY(-50%); width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: var(--r-full); color: var(--text-3); background: transparent; border: none; }' +
    '.kefu-close svg { width: 16px; height: 16px; }' +
    '.kefu-banner { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 14px; padding: 10px 12px; border-radius: var(--r-m); background: linear-gradient(135deg, var(--primary-soft), rgba(176, 138, 60, .14)); border: 1px solid var(--accent-line); font-size: 11.5px; line-height: 1.7; color: var(--text-1); }' +
    '.kefu-banner svg { flex: none; width: 15px; height: 15px; margin-top: 2px; color: var(--primary-dim); }' +
    '[data-theme="dark"] .kefu-banner { background: linear-gradient(135deg, rgba(201, 164, 92, .22), rgba(201, 164, 92, .08)); }';

  /* 双轨新增样式：顶栏常驻图标、副标、互跳脚注、复制按钮、预约表单 */
  var KEFU_CSS2 = '' +
    '.kefu-nav-btn { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; border: none; background: transparent; color: var(--text-2); border-radius: 50%; padding: 0; cursor: pointer; flex: none; }' +
    '.kefu-nav-btn:active { transform: scale(.94); background: var(--primary-soft); }' +
    '.kefu-nav-btn.biz { color: #6B4E86; }' +
    '.kefu-nav-btn svg { width: 20px; height: 20px; }' +
    '.kefu-role { font-size: 10.5px; font-weight: 700; letter-spacing: .04em; color: var(--primary-dim); text-align: center; margin: -2px 0 8px; }' +
    '.kefu-role.biz { color: #6B4E86; }' +
    '.kefu-sub { font-size: 11px; color: var(--text-3); text-align: center; line-height: 1.5; margin-top: 2px; }' +
    '.kefu-act { margin: 10px 0 0; }' +
    '.kefu-act-btn { display: flex; align-items: center; justify-content: center; gap: 7px; width: 100%; height: 42px; border-radius: 12px; border: 1px solid var(--line); background: var(--bg-card); font-size: 12.5px; font-weight: 600; color: var(--text-1); cursor: pointer; }' +
    '.kefu-act-btn svg { width: 16px; height: 16px; color: var(--primary-dim); }' +
    '.kefu-act-btn:active { transform: scale(.98); }' +
    '.kefu-jump { display: flex; align-items: center; justify-content: center; gap: 5px; width: 100%; margin: 12px 0 8px; padding: 6px 0 8px; border: none; background: none; font-size: 11.5px; color: var(--primary-dim); cursor: pointer; }' +
    '.kefu-jump b { font-weight: 700; }' +
    '.kefu-copy { flex: none; height: 34px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--accent-line); background: transparent; color: var(--primary-dim); font-size: 11.5px; font-weight: 700; cursor: pointer; }' +
    '.kefu-copy:active { transform: scale(.96); }' +
    '.kefu-form-t { font-size: 12px; font-weight: 600; color: var(--text-1); margin: 14px 0 8px; }' +
    '.kefu-chips { display: flex; flex-wrap: wrap; gap: 8px; }' +
    '.kefu-chip { height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--line); background: var(--bg-card); font-size: 12px; color: var(--text-2); cursor: pointer; }' +
    '.kefu-chip.on { border-color: var(--accent-line); background: var(--primary-soft); color: var(--primary-dim); font-weight: 700; }' +
    '.kefu-input { width: 100%; height: 44px; border-radius: 12px; border: 1px solid var(--line); background: var(--bg-card); padding: 0 12px; font-size: 14px; color: var(--text-1); box-sizing: border-box; }' +
    '.kefu-form-note { font-size: 11px; color: var(--text-3); line-height: 1.6; margin-top: 8px; }' +
    /* 场景内联提示片（第 3 批落位用，统一一个类，避免各页手写间距） */
    '.kefu-inline { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: var(--primary-dim); background: none; border: none; padding: 6px 0; cursor: pointer; }' +
    '.kefu-inline svg { width: 15px; height: 15px; }';


  function injectKefuStyle() {
    if (document.getElementById(KEFU_STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = KEFU_STYLE_ID;
    st.textContent = KEFU_CSS + KEFU_CSS2;
    document.head.appendChild(st);
  }

  function paintKefuQr(canvas, seed) {
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var size = canvas.width || 120;
    var n = 25, cell = size / n;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
    var h = 0; seed = String(seed == null ? 'kefu-engchain' : seed);
    for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    function rnd() { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; }
    ctx.fillStyle = '#20232a';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var inFinder = (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
        if (inFinder) continue;
        if (rnd() > 0.52) ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
      }
    }
    function finder(x, y) {
      ctx.fillStyle = '#20232a';
      ctx.fillRect(x * cell, y * cell, cell * 7, cell * 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x * cell + cell, y * cell + cell, cell * 5, cell * 5);
      ctx.fillStyle = '#20232a';
      ctx.fillRect(x * cell + cell * 2, y * cell + cell * 2, cell * 3, cell * 3);
    }
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  }

  function closeKefu(ov) {
    ov.classList.remove('show');
    setTimeout(function () { ov.remove(); document.body.style.overflow = ''; }, 260);
  }
  function helpDial(num) { /* [模拟] 真实环境跳转系统拨号：location.href = 'tel:' + 号码 */ toast('正在拨打 ' + (num || KEFU_HOTLINE), 'ok'); }
  function helpAddWecom() { /* [模拟] 真实环境唤起企业微信加好友页（KEFU_WECOM_LINK / 长按识别） */ toast('已唤起企业微信添加好友（演示）', 'ok'); }
  function helpCopyWecom() { /* [模拟] 真实环境为企业微信加好友链接，可复制分享 */ try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(KEFU_WECOM_LINK); } catch (e) {} toast('企业微信链接已复制', 'ok'); }

  /* —— 双轨路由辅助 —— */
  function kefuRoot() { return (window.__ROOT__ || ''); }
  function kefuExt(who) {
    if (who && who.ext) return String(who.ext);
    if (who && who.role && BIZ_EXT[who.role]) return BIZ_EXT[who.role];
    if (who && who.phone) { var m = String(who.phone).match(/转\s?(\d)/); if (m) return m[1]; }
    return '';
  }
  function kefuNumber(isBiz, who) {
    if (!isBiz) return KEFU_HOTLINE;
    var ext = kefuExt(who);
    return ext ? (BIZ_HOTLINE + ' 转 ' + ext) : BIZ_HOTLINE;
  }
  /* 复制号码：PC 演示点 tel: 无效，复制是唯一能闭环的动作 */
  function kefuCopy(text, tip) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        try { ta.setSelectionRange(0, text.length); } catch (e2) {}
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast(tip || ('已复制 ' + text), 'ok');
      } catch (e) { toast('复制失败，请长按号码手动复制', 'err'); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast(tip || ('已复制 ' + text), 'ok'); }, fallback);
        return;
      }
    } catch (e) {}
    fallback();
  }
  window.kefuCopy = kefuCopy;

  /* 按身份分组取专属顾问（姓名/职务/时段/SLA/分机）；分组数据缺失时回退 BIZ_MANAGER 兜底 */
  function kefuAgent(groupKey) {
    try {
      var g = window.MOCK && MOCK.opsPackages && MOCK.opsPackages.groups && MOCK.opsPackages.groups[groupKey];
      return (g && g.manager) ? g.manager : null;
    } catch (e) { return null; }
  }

  var KEFU_SLOTS = ['上午 9:00–12:00', '下午 13:00–18:00', '晚间 18:00–21:00'];
  var KEFU_TOPICS = ['入驻与认证', '会员与权益', '省级招商', '区域代理', '建企买卖经纪'];

  /* B 轨预约回电（替代在线留言：商务沟通靠电话，留言只会拉长成交周期） */
  function openKefuAppointment(who) {
    who = who || BIZ_MANAGER;
    var s = sheet();
    s.setText('预约回电');
    var slot = KEFU_SLOTS[0], topic = KEFU_TOPICS[0];
    var chips = function (arr, key, on) {
      return arr.map(function (v) {
        return '<button type="button" class="kefu-chip' + (v === on ? ' on' : '') + '" data-k="' + key + '" data-v="' + esc(v) + '">' + esc(v) + '</button>';
      }).join('');
    };
    s.html(
      '<div class="kefu-form-t">希望顾问什么时候联系你</div>' +
      '<div class="kefu-chips">' + chips(KEFU_SLOTS, 'slot', slot) + '</div>' +
      '<div class="kefu-form-t">想聊的事由</div>' +
      '<div class="kefu-chips">' + chips(KEFU_TOPICS, 'topic', topic) + '</div>' +
      '<div class="kefu-form-t">联系电话</div>' +
      '<input class="kefu-input" id="kefuApptPhone" type="tel" inputmode="tel" placeholder="顾问回电时联系你" />' +
      '<div class="kefu-form-note">' + esc(who.title || '商务顾问') + ' · ' + esc(who.hours || KEFU_HOURS) + ' · ' + esc(who.sla || '2 小时内响应') + '</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="kefuApptOk" style="height:46px;margin-top:14px;">提交预约</button>'
    );
    var body = s.body();
    body.addEventListener('click', function (e) {
      var chip = e.target && e.target.closest ? e.target.closest('.kefu-chip') : null;
      if (!chip) return;
      var k = chip.getAttribute('data-k'), v = chip.getAttribute('data-v');
      if (k === 'slot') slot = v; else topic = v;
      Array.prototype.forEach.call(body.querySelectorAll('.kefu-chip[data-k="' + k + '"]'), function (c) { c.classList.toggle('on', c === chip); });
    });
    var okBtn = body.querySelector('#kefuApptOk');
    if (okBtn) okBtn.addEventListener('click', function () {
      var pe = body.querySelector('#kefuApptPhone');
      var phone = pe ? String(pe.value).replace(/\s/g, '') : '';
      if (phone.length < 7) { toast('请填写可回拨的手机号', 'err'); if (pe) pe.focus(); return; }
      try {
        var KEY = 'engchain-kefu-appts';
        var arr = JSON.parse(localStorage.getItem(KEY) || '[]');
        if (!Array.isArray(arr)) arr = [];
        arr.unshift({ id: 'A' + Date.now().toString(36), slot: slot, topic: topic, phone: phone, to: who.title || '商务顾问', at: Date.now(), status: '待回电' });
        localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 20)));
      } catch (e) {}
      s.close();
      toast('已预约 · ' + slot + ' 由' + (who.short || who.name || '商务经理') + '回电', 'ok');
    });
    s.show();
    return s;
  }

  /* 全站统一联系弹窗（双轨）：
     openKefu()                         → 客服中心（A 轨 · 问题求助）
     openKefu({scene:'withdraw'})       → 客服中心 + 场景提示条（文案见 KEFU_SCENE）
     openKefu({track:'biz'})            → 商务顾问（B 轨 · 默认省代招商，匿名）
     openKefu({track:'biz',agent:{…}})  → 指定顾问（取 data.js 的 manager：name/title/hours/sla/phone）
     openKefu({role:'manager'})         → 兼容旧调用，等价于 track:'biz' */
  function openKefu(cfg) {
    /* 兼容被当作事件处理器直接传入（Event 对象）——非对象一律回落客服口径 */
    cfg = (cfg && typeof cfg === 'object' && !cfg.nativeEvent) ? cfg : {};
    var isBiz = !!(cfg.track === 'biz' || cfg.track === 'manager' || cfg.role === 'manager' || cfg.role === 'biz');
    var scene = KEFU_SCENE[cfg.scene || ''] || null;
    var who = Object.assign({}, BIZ_MANAGER, kefuAgent(cfg.group || cfg.role) || {}, cfg.agent || {});
    var title = isBiz ? (who.name ? ('专属顾问 · ' + who.name) : who.title) : '客服中心';
    var roleLine = isBiz
      ? ('商业合作 · ' + (who.hours || KEFU_HOURS) + ' · ' + (who.sla || '2 小时内响应'))
      : ('常规客服' + (scene ? ' · ' + scene.t : '') + ' · 问题求助');
    var banner = isBiz
      ? (cfg.banner || who.banner || '')
      : (scene ? scene.s : ('7×12 小时人工服务（' + KEFU_HOURS + '），电话咨询与微信留言均可获得平台顾问的及时响应。'));
    var bizExt = isBiz ? kefuExt(who) : '';
    var lineLabel = isBiz
      ? ('顾问专线' + (bizExt ? (' · 分机 ' + bizExt) : ' · 直通'))
      : '客服热线 · 人工接听';
    var lineVal = isBiz ? BIZ_HOTLINE : KEFU_HOTLINE;
    var lineCopy = (isBiz && bizExt) ? (BIZ_HOTLINE + ' 转 ' + bizExt) : lineVal;
    var wecomLabel = isBiz ? ('企业微信 · ' + (who.name || '商务经理')) : '客服微信 · 企业微信';
    var wecomVal = isBiz ? '扫码添加 · 商务经理一对一' : '扫码添加 · 微信私聊咨询';
    var wecomTip = isBiz
      ? '扫码添加商务经理企业微信，索取省级名额测算表与授权协议范本'
      : '扫码添加专属客服微信，随时私聊咨询平台业务与问题反馈';
    var note = isBiz
      ? '如当前不便通话，可直接预约回电时间，商务经理优先回拨。'
      : '如遇忙线，请添加客服微信留言，顾问将优先处理。';
    /* 单例改为「替换式」：互跳时要能换成另一条轨，不能静默吞掉请求 */
    var oldModal = document.querySelector('.kefu-modal');
    if (oldModal) {
      var oldOv = oldModal.closest ? oldModal.closest('.modal-overlay') : null;
      if (oldOv && oldOv.parentNode) oldOv.parentNode.removeChild(oldOv);
      document.body.style.overflow = '';
    }
    injectKefuStyle();
    var actHtml = isBiz
      ? '<button type="button" class="kefu-act-btn" data-kefu-appt="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>预约回电 · 选个时间让顾问打给你</button>'
      : '<button type="button" class="kefu-act-btn" data-kefu-msg="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>在线留言 · 附上截图更快处理</button>';
    var jumpHtml = isBiz
      ? '<button type="button" class="kefu-jump" data-kefu-jump="user">账号、资金、签章问题？<b>走客服中心 →</b></button>'
      : '<button type="button" class="kefu-jump" data-kefu-jump="biz">想入驻、办会员或做区域代理？<b>找商务顾问 →</b></button>';
    var ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML =
      '<div class="kefu-modal">' +
        '<div class="kefu-head"><div class="kefu-title">' + esc(title) + '</div><button type="button" class="kefu-close" id="kefuCloseBtn" aria-label="关闭"><svg class="ic"><use href="#i-x"/></svg></button></div>' +
        '<div class="kefu-role' + (isBiz ? ' biz' : '') + '">' + esc(roleLine) + '</div>' +
        '<div class="kefu-banner"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg><div>' + banner + '</div></div>' +
        '<div class="dg-handoff-card">' +
          '<div class="dg-handoff-card-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg></div>' +
          '<div class="dg-handoff-card-body">' +
            '<div class="dg-handoff-card-label">' + esc(lineLabel) + '</div>' +
            '<div class="dg-handoff-card-val">' + esc(lineVal) + '</div>' +
          '</div>' +
          '<button type="button" class="kefu-copy" data-kefu-copy="' + esc(lineCopy) + '">复制</button>' +
          '<button type="button" class="dg-handoff-btn" onclick="helpDial(\'' + esc(lineVal) + '\')">拨打</button>' +
        '</div>' +
        '<div class="dg-handoff-card dg-handoff-wecom">' +
          '<div class="dg-handoff-card-head">' +
            '<div class="dg-handoff-card-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.2 0-2.4-.25-3.4-.7L4 20l1-4.2A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 10.5h.01M12.5 10.5h.01M16.5 10.5h.01"/></svg></div>' +
            '<div class="dg-handoff-card-body">' +
              '<div class="dg-handoff-card-label">' + esc(wecomLabel) + '</div>' +
              '<div class="dg-handoff-card-val">' + esc(wecomVal) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="dg-wecom-main">' +
            '<div class="dg-qr-box"><canvas id="kefuWecomQr" width="120" height="120"></canvas><div class="dg-qr-tip">长按识别二维码添加好友</div></div>' +
            '<div class="dg-wecom-side">' +
              '<div class="dg-wecom-tip">' + esc(wecomTip) + '</div>' +
              '<button type="button" class="dg-handoff-btn" onclick="helpAddWecom()">' + (isBiz ? '添加商务经理微信' : '添加客服微信') + '</button>' +
              '<button type="button" class="dg-handoff-btn ghost" onclick="helpCopyWecom()">复制链接</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="kefu-act">' + actHtml + '</div>' +
        jumpHtml +
        (isBiz ? '' : ('<div class="dg-handoff-note">' + esc(note) + '</div>')) +
        '<button type="button" class="btn btn-primary btn-block" style="height:46px;" id="kefuBackBtn">返回</button>' +
      '</div>';
    document.body.appendChild(ov);
    /* 强制重排后立即显示：不依赖 requestAnimationFrame（后台标签页 RAF 冻结会导致弹窗不出现） */
    ov.getBoundingClientRect();
    ov.classList.add('show');
    document.body.style.overflow = 'hidden';
    ov.addEventListener('click', function (e) { if (e.target === ov) closeKefu(ov); });
    var backBtn = ov.querySelector('#kefuBackBtn');
    if (backBtn) backBtn.addEventListener('click', function () { closeKefu(ov); });
    var closeBtn = ov.querySelector('#kefuCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeKefu(ov); });
    var qr = ov.querySelector('#kefuWecomQr');
    if (qr) paintKefuQr(qr, isBiz ? 'kefu-manager' : 'kefu-engchain');
    /* 复制号码 */
    Array.prototype.forEach.call(ov.querySelectorAll('[data-kefu-copy]'), function (btn) {
      btn.addEventListener('click', function () { kefuCopy(btn.getAttribute('data-kefu-copy')); });
    });
    /* A 轨在线留言：带场景跳到意见反馈，留言里能对上问题 */
    var msgBtn = ov.querySelector('[data-kefu-msg]');
    if (msgBtn) msgBtn.addEventListener('click', function () {
      var url = kefuRoot() + window.__mpRel('pages/help/feedback.html');
      var q = [];
      if (cfg.scene) q.push('scene=' + encodeURIComponent(cfg.scene));
      try { q.push('from=' + encodeURIComponent((location.pathname || '').split('/').slice(-2).join('/'))); } catch (e) {}
      closeKefu(ov);
      location.href = url + (q.length ? ('?' + q.join('&')) : '');
    });
    /* B 轨预约回电 */
    var apptBtn = ov.querySelector('[data-kefu-appt]');
    if (apptBtn) apptBtn.addEventListener('click', function () { closeKefu(ov); setTimeout(function () { openKefuAppointment(who); }, 200); });
    /* 两轨互跳：脚注一行，不做并列按钮 */
    var jumpBtn = ov.querySelector('[data-kefu-jump]');
    if (jumpBtn) jumpBtn.addEventListener('click', function () {
      closeKefu(ov);
      setTimeout(function () { openKefu({ track: jumpBtn.getAttribute('data-kefu-jump') === 'biz' ? 'biz' : 'user' }); }, 200);
    });
  }
  window.openKefu = openKefu;
  /* 页面上的 B 轨入口统一用这个：openKefuBiz({agent:{…}}) */
  window.openKefuBiz = function (o) {
    o = (o && typeof o === 'object') ? o : {};
    o.track = 'biz';
    return openKefu(o);
  };
  window.helpDial = helpDial;
  window.helpAddWecom = helpAddWecom;
  window.helpCopyWecom = helpCopyWecom;

  /* ---- 数字滚动 Count-up（v1.1 交互升级 · M1-⑫）
     基于 easeOutCubic 缓动抽为公共方法，
     供钱包余额 / 分销收益 / 积分 / KPI 等业务数字页使用。
     约定：进入视口触发一次；reduced-motion 直接置终值；opts.format 支持千分位。 ---- */
  function countUp(el, target, opts) {
    opts = opts || {};
    if (!el) return;
    var dur = opts.duration || 900;
    var formatter = opts.format || null;
    var done = opts.done || null;
    var reduce = false;
    try { reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    function setVal(v) { el.textContent = formatter ? formatter(v) : v; }
    if (reduce) { setVal(target); if (done) done(); return; }
    var start = null;
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - p, 3); /* easeOutCubic */
      setVal(Math.round(target * e));
      if (p < 1) requestAnimationFrame(frame);
      else { setVal(target); if (done) done(); }
    }
    requestAnimationFrame(frame);
  }

  /* ---- 触觉反馈 Haptics（v1.1 交互升级 · M1-⑲）
     关键操作触发 navigator.vibrate：light=15ms（成功）/ mid=30ms（解锁）/ err=40ms×2（错误）。
     桌面或无 vibrate 环境无感降级；移动端真机演示有效。
     v1.1-M3：html.motion-off（preview 控制台「交互特效」关闭）时静默，与视觉特效同步降级。 ---- */
  function haptic(kind) {
    try {
      if (!navigator.vibrate) return;
      if (document.documentElement.classList.contains('motion-off')) return;
      var m = { light: 15, mid: 30, err: [40, 60, 40] };
      navigator.vibrate(m[kind] || 15);
    } catch (e) {}
  }
  haptic.ok = function () { haptic('light'); };
  haptic.unlock = function () { haptic('mid'); };
  haptic.err = function () { haptic('err'); };

  /* ---- 交互特效总开关（v1.1-M3 · preview 控制台）
     双通道：①初始化读同源 localStorage 的 pv-motion-default（preview「设置默认」体系）；
     ②preview 实时 postMessage 下发 {type:'engchain:motion', enabled}。
     关闭时挂 html.motion-off → app.css 全局关闭动画/过渡（状态逻辑照常）。 ---- */
  (function () {
    function applyMotion(enabled) {
      document.documentElement.classList.toggle('motion-off', enabled === false);
    }
    try {
      var _mRaw = localStorage.getItem('pv-motion-default');
      if (_mRaw) {
        var _mD = JSON.parse(_mRaw);
        if (_mD && typeof _mD === 'object' && typeof _mD.enabled === 'boolean') applyMotion(_mD.enabled);
      }
    } catch (e) {}
    window.addEventListener('message', function (ev) {
      if (ev && ev.data && ev.data.type === 'engchain:motion') applyMotion(ev.data.enabled !== false);
    });
    window.addEventListener('storage', function (ev) {
      if (ev && ev.key === 'pv-motion-default') {
        try {
          var _d = JSON.parse(ev.newValue || '{}');
          if (_d && typeof _d.enabled === 'boolean') applyMotion(_d.enabled);
        } catch (e2) {}
      }
    });
  })();

  /* ---- 工作台准入（栈 A 权威） ----------------------------------------------------------
     工作台只认账号身份：engchain-state.account → engchain-users（精确匹配，绝不回退 u1）
     → engchain-province-agents。工作台场景键（栈 B）只决定视角与数据，
     不再具备准入效力。状态白名单与 AgentStore.bitsFor 严格同口径：
       省代 active|suspended。
     其余（pending / rejected / terminated / revoked / 无记录 / 游客）一律拒绝进入。 */
  var WB_ENTER_PROVINCE = { active: 1, suspended: 1 };
  function wbRead(key, def) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : def; } catch (e) { return def; }
  }
  function wbSceneMode(key) { return 'province'; }
  function workbenchAccess() {
    var st = stateStore.get();
    var out = { ok: false, uid: '', name: st.user || '', account: st.account || '',
      canProvince: false, provinceStatus: '', reason: 'none' };
    if (st.loggedIn === false || st.status === 'guest') { out.reason = 'guest'; return out; }
    var acct = String(st.account || '').trim();
    if (!acct) { out.reason = 'nologin'; return out; }
    var users = wbRead('engchain-users', []);
    if (!Array.isArray(users)) users = [];
    var u = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i] && String(users[i].account || '') === acct) { u = users[i]; break; }
    }
    if (!u) { out.reason = 'nouser'; return out; }
    out.uid = u.id || ''; out.name = u.name || out.name; out.account = acct;
    var pa = wbRead('engchain-province-agents', []);
    var paStatus = '';
    if (Array.isArray(pa)) for (var j = 0; j < pa.length; j++) {
      if (pa[j] && pa[j].uid === u.id) { paStatus = String(pa[j].status || ''); break; }
    }
    out.provinceStatus = paStatus;
    out.canProvince = !!WB_ENTER_PROVINCE[paStatus];
    if (out.canProvince) { out.ok = true; return out; }
    var states = [paStatus];
    var byReason = ['pending', 'rejected', 'terminated', 'revoked'];
    for (var r = 0; r < byReason.length; r++) {
      if (states.indexOf(byReason[r]) > -1) {
        out.reason = byReason[r];
        /* 终止是终态：后台把状态改成 terminated 后，即便用户没动过演示面板，也立刻丢弃该账号
           的工作台场景键/状态机(85KB)/待办意图/回声（2026-11-10「后台终止也立即清」）。
           冻结在这里而不是 recheckAccess，是因为所有页面（预览/我的/工作台）都经由本函数
           判定准入；且 pending/rejected 阶段不触发，boot 播种过程的中间态不会被误清。 */
        if (out.reason === 'terminated') {
          try { if (window.DataBus && DataBus.clearWorkbenchStack) DataBus.clearWorkbenchStack(); } catch (err) {}
        }
        return out;
      }
    }
    return out;
  }
  /* 场景收敛：把 URL/残留场景键锁到省代域；暂停/终止强制只读场景，
     防止 ?scenario=active 绕过只读。 */
  function pinWorkbenchScene(access, requestedKey) {
    access = access || workbenchAccess();
    var req = String(requestedKey || '');
    var key = req || 'active';
    var status = access.provinceStatus;
    if (status === 'suspended' || status === 'terminated') key = 'suspended';
    return key;
  }

  /* ---- 工作台入口 URL（全站唯一实现 · 身份联动权威） ----------------------------------
     背景：工作台（pages/province-agent/uni/pages/home.html）有独立的身份栈
     （engchain-v3-demo-scenario / engchain-v3-demo-state-v1），与账号/演示场景栈
     （engchain-state）并行。历史做法是在各页用 ?role= 字面量硬编码角色，
     会导致身份被从其他入口静默改回默认管理员。
     决策优先级：①账号实际拥有的层级（栈 A，最高权威）
                → ②工作台回声（仅当账号确实拥有回声所属身份时采用）
                → ③调用方默认管理员身份。
     opts.base   工作台页相对路径（缺省为 pages/ 下一层的 ../province-agent/...）
     返回值可直接拼接 hash（如 + '#/home'）。 */
  function workbenchHref(opts) {
    opts = opts || {};
    var access = workbenchAccess();
    var echo = wbRead('engchain-workbench-echo', null);
    var echoScene = (echo && echo.scene) ? String(echo.scene) : '';
    /* 回声必须属于当前账号（writeEcho 会带 uid）；旧版无 uid 的回声按"不可信"处理，
       回落到账号默认身份，避免把上一个账号的法代/员工后缀带进新账号。 */
    var echoAllowed = !!(echoScene && access.ok && access.canProvince
      && String(echo.uid || '') === String(access.uid || ''));
    var scene = 'active';
    var role = 'admin';
    if (echoAllowed && echoScene) {
      scene = echoScene;
      if (echo.identity) role = echo.identity;
    }
    var status = access.provinceStatus;
    if (access.ok && (status === 'suspended' || status === 'terminated')) {
      scene = 'suspended';
      role = 'admin';
    }
    var base = opts.base || '../province-agent/uni/pages/home.html';
    return base + '?scenario=' + encodeURIComponent(scene) + '&role=' + encodeURIComponent(role);
  }

  /* ---- 单位/推荐面板公共视口定位（UNIT-FIX 公共化）：
     fixed 面板、水平左对齐 input 左缘（右缘放不下右对齐、左缘贴 8px）、垂直默认下方（放不下翻上方 .above）；
     面板宽=max(input 宽,240px)、max-height=min(320px, vh-24)；
     箭头 --arrow-x 按 input 水平中心相对面板左缘计算（16~panelW-16 钳制），随对齐方向自动指向 input。 */
  /* ③ 视口变化（resize/软键盘弹起/旋转）时面板仍打开则防抖重算定位与箭头；
     120ms 防抖等布局落定，避免 resize 连发中用瞬时 rect 计算 */
  var __unitTrack = null, __unitResizeBound = false, __unitTimer = 0;
  function __unitViewportRecalc() {
    if (!__unitTrack) return;
    if (!__unitTrack.panel.classList.contains('show')) return;
    /* 静默窗：视口变化引发重流的 scroll 事件不触发「页面滚动即关闭」，由重算接管（editor scroll-close 守卫读取） */
    stateStore.__unitQuietUntil = Date.now() + 350;
    if (__unitTimer) clearTimeout(__unitTimer);
    __unitTimer = setTimeout(function () {
      __unitTimer = 0;
      if (__unitTrack && __unitTrack.panel.classList.contains('show')) positionUnitPanel(__unitTrack.input, __unitTrack.panel);
    }, 120);
  }
  function positionUnitPanel(inputEl, panelEl) {
    var rect = inputEl.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var panelW = Math.max(rect.width, 240);
    var maxH = Math.min(320, vh - 24);
    /* D-1 修复：右对齐改用 style.right 绝对定位（避免 left 计算受 border/盒模型影响产生 ~13px 偏差） */
    var alignRight = (rect.left + panelW > vw - 8);
    var x = alignRight ? (rect.right - panelW) : rect.left;
    if (!alignRight && x < 8) x = 8;
    var below = (rect.bottom + 8 + maxH) < vh;
    var y = below ? (rect.bottom + 8) : Math.max(8, rect.top - maxH - 8);
    if (alignRight) {
      panelEl.style.right = (vw - rect.right) + 'px';
      panelEl.style.left = 'auto';
    } else {
      panelEl.style.left = x + 'px';
      panelEl.style.right = 'auto';
    }
    panelEl.style.top = y + 'px';
    panelEl.style.width = panelW + 'px';
    panelEl.style.maxHeight = maxH + 'px';
    panelEl.classList.toggle('above', !below);
    var arrowX = Math.max(16, Math.min(panelW - 16, rect.left - x + rect.width / 2));
    panelEl.style.setProperty('--arrow-x', arrowX + 'px');
    /* ③ 登记跟踪并绑定视口变化监听（仅绑一次；关闭后 handler 自检 .show 跳过） */
    __unitTrack = { input: inputEl, panel: panelEl };
    if (!__unitResizeBound) {
      window.addEventListener('resize', __unitViewportRecalc);
      window.addEventListener('orientationchange', __unitViewportRecalc);
      __unitResizeBound = true;
    }
  }

  return { base, toast, sheet, dialog, agreementModal: agreementModal, agreementAnchorOf: agreementAnchorOf, dropdown, optionPicker, openKefu, back, statusBar, dynamicIsland, money, esc, theme, state: stateStore, closeSheet, tabbar, pageTransition, icon, catIcon, certCard, certArchive, certExpanded, certModal, cityPicker, cityData: CITY_DATA, cityLookup: ALL_CITIES, currentUserId, isOwner, homeUrl, countUp, haptic, workbenchAccess, pinWorkbenchScene, workbenchHref, positionUnitPanel: positionUnitPanel, companyMaskText: companyMaskText, pwpCompany: pwpCompany, nameMaskText: nameMaskText, codeMaskText: codeMaskText };
})();

/* ============================================================================
   对公转账记录 (CorpPay) —— localStorage 持久化，余额充值 / 钱包收支明细 / 对公确认支付 共用
   status: pending(待上传凭证) → submitted(待确认入账) → approved(已入账) / rejected(已驳回)
   payNo: 付款编号，GC + 年月日 + 当日 3 位序号（GC20261121001）。
          用户在转账时把它写进银行附言，财务按编号核销到账；收支明细逐条显示，避免多笔对公混淆。
   ============================================================================ */
const CorpPay = (function () {
  const KEY = 'engchain-corp-pays';
  const BANK = { name: '四川成链信息科技有限公司', bank: '中国建设银行成都高新支行', acct: '5100 0000 0000 0000 0000' };
  const STATUS = { pending: '待上传凭证', submitted: '待确认入账', approved: '已入账', rejected: '已驳回' };
  const MAX_AMOUNT = 50000;                 /* 对公转账单笔上限：5 万元 */
  const REMARK_PREFIX = '工程链对公付款';     /* 转账备注固定前缀，后接付款编号 */
  const NO_PREFIX = 'GC';
  function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pad2(n) { return ('0' + n).slice(-2); }
  function pad3(n) { return ('00' + n).slice(-3); }
  function ymd(ts) { const d = new Date(ts || Date.now()); return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
  /* 按「当天已有编号的最大序号 +1」生成，保证编号全局唯一且不跳号 */
  function nextNo(list, ts) {
    const head = NO_PREFIX + ymd(ts);
    let seq = 0;
    (list || []).forEach(function (r) {
      if (!r || !r.payNo || String(r.payNo).indexOf(head) !== 0) return;
      const n = parseInt(String(r.payNo).slice(head.length), 10);
      if (n > seq) seq = n;
    });
    return head + pad3(seq + 1);
  }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} return a; }
  function read() {
    let a = [];
    try {
      if (localStorage.getItem(KEY) === null) return seed(); // 从未初始化 → 写入演示记录
      a = JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch (e) { return []; }
    return Array.isArray(a) ? a : [];
  }
  /* 读取即补编号：早期记录没有 payNo，一次性回填并落盘，保证收支明细里每条对公记录都能凭编号区分 */
  function load() {
    const a = read();
    let changed = false;
    a.forEach(function (r) {
      if (r && !r.payNo) { r.payNo = nextNo(a, r.createdAt || Date.now()); changed = true; }
    });
    if (changed) save(a);
    return a;
  }
  // 首次初始化：预置「待上传凭证 + 待确认入账」两条演示记录，让钱包收支明细默认展示两个状态并完整可跳转
  function seed() {
    const now = Date.now();
    const a = [
      { id: genId(), amount: 800, status: 'pending', createdAt: now - 60 * 60 * 1000, account: BANK },
      { id: genId(), amount: 1500, status: 'submitted', createdAt: now - 24 * 60 * 60 * 1000, submittedAt: now - 23 * 60 * 60 * 1000, account: BANK }
    ];
    a.forEach(function (r) { r.payNo = nextNo(a, r.createdAt); r.remark = REMARK_PREFIX + ' ' + r.payNo; });
    return save(a);
  }
  return {
    KEY, BANK, STATUS, MAX_AMOUNT, REMARK_PREFIX, seed,
    list: load,
    get(id) { return load().find(r => String(r.id) === String(id)) || null; },
    nextPayNo(ts) { return nextNo(load(), ts); },
    create(rec) {
      const a = load();
      const r = Object.assign({ id: genId(), createdAt: Date.now(), status: 'pending' }, rec);
      const taken = a.some(function (x) { return x.payNo === r.payNo; });
      if (!r.payNo || taken) r.payNo = nextNo(a, r.createdAt);
      if (!r.remark) r.remark = REMARK_PREFIX + ' ' + r.payNo;
      a.unshift(r); save(a); return r;
    },
    update(id, patch) {
      const a = load(); const i = a.findIndex(r => String(r.id) === String(id));
      if (i > -1) { a[i] = Object.assign({}, a[i], patch); save(a); return a[i]; }
      return null;
    }
  };
})();
window.CorpPay = CorpPay;

/* ============================================================================
   浏览历史 (ViewHistory) —— localStorage 持久化，仅保留 1 个月内记录
   个人中心「最近浏览」/「浏览历史」页共用；详情页查看时自动记录
   ============================================================================ */
const ViewHistory = (function () {
  const KEY = 'engchain-view-history';
  const MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 1 个月
  const MAX_ITEMS = 100; // 上限防止无限增长
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} return a; }
  function load() {
    let a = [];
    try { a = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
    if (!Array.isArray(a)) return [];
    // 过滤超过 1 个月的记录
    const now = Date.now();
    a = a.filter(function (r) { return r.viewedAt && (now - r.viewedAt) <= MAX_AGE; });
    return a;
  }
  return {
    KEY, MAX_AGE,
    list: load,
    /* 添加浏览记录：同 id 去重并移到最前，更新浏览时间 */
    add(item) {
      if (!item || !item.id) return null;
      const a = load();
      const idx = a.findIndex(function (r) { return String(r.id) === String(item.id); });
      const rec = Object.assign({ viewedAt: Date.now() }, item);
      if (idx > -1) a.splice(idx, 1); // 移除旧记录
      a.unshift(rec); // 插入到最前
      if (a.length > MAX_ITEMS) a.length = MAX_ITEMS;
      save(a);
      window.dispatchEvent(new CustomEvent('engchain:view-history', { detail: rec }));
      return rec;
    },
    /* 清空全部浏览历史 */
    clear() { save([]); window.dispatchEvent(new CustomEvent('engchain:view-history-clear')); },
    /* 获取最近 N 条（用于个人中心横向滚动展示） */
    recent(n) { return load().slice(0, n || 4); }
  };
})();
window.ViewHistory = ViewHistory;

/* ============================================================================
   信息工作台入口 · 首次引导气泡（OrbGuideTip）
   ----------------------------------------------------------------------------
   仅在首页（body[data-tab="home"]）且用户从未看过时，于右侧玻璃球入口上方
   挂一句说明气泡，告知该入口作用。四种退出路径：点入口 / 点 × / 点空白 /
   静置 6s；任一触发即写入本地键，后续进入不再出现。
   - 气泡容器 pointer-events:none，仅关闭按钮可点，不遮挡导航；
   - preview 精简模式、orb 不可见（含 pura 侧边栏展开态）时不挂载；
   - prefers-reduced-motion 的动效降级由 CSS 负责。
   ============================================================================ */
var OrbGuideTip = (function () {
  var KEY = 'engchain-orb-tip-seen';
  var TEXT = '点这里发布供需信息，跟进对接进展';
  var ENTER_DELAY = 450;   // 等 Dock 注入与页面过渡稳定后再入场
  var AUTO_HIDE = 6000;    // 静置自动消失时长
  var LEAVE_MS = 200;

  var tipEl = null;
  var orbEl = null;
  var hideTimer = null;
  var enterTimer = null;
  var booted = false;

  function hasSeen() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function markSeen() {
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
  }

  function orbVisible() {
    if (!orbEl) return false;
    var cs = window.getComputedStyle(orbEl);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
    return true;
  }

  function eligible() {
    if (hasSeen()) return false;
    if (document.body && document.body.dataset.tab !== 'home') return false;
    if (document.documentElement.classList.contains('engchain-preview')) return false;
    orbEl = document.querySelector('[data-orb-entry]');
    return orbVisible();
  }

  function onDocClick(e) {
    if (!tipEl) return;
    if (!e.isTrusted) return; // 忽略页面初始化期间的程序化合成事件
    if (tipEl.contains(e.target)) return; // 关闭按钮内部自行处理
    close('blank');
  }

  function close(reason) {
    if (!tipEl) return;
    markSeen();
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    var el = tipEl;
    tipEl = null;
    if (orbEl) orbEl.classList.remove('orb-tip-active');
    document.removeEventListener('click', onDocClick, true);
    el.classList.add('is-leaving');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, LEAVE_MS);
  }

  /* 布局复查：pura 侧边栏等布局在 init 之后才把 orb 隐藏；
     若 orb 已不可见，说明用户并未看到气泡，直接移除且不写已看标记。 */
  function recheckVisible() {
    if (!tipEl) return;
    if (orbVisible()) return;
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null; }
    var el = tipEl;
    tipEl = null;
    if (orbEl) orbEl.classList.remove('orb-tip-active');
    document.removeEventListener('click', onDocClick, true);
    if (el.parentNode) el.parentNode.removeChild(el);
  }

  function build() {
    var el = document.createElement('div');
    el.className = 'orb-guide-tip';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', TEXT);
    el.innerHTML =
      '<span class="ogt-badge" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M6 11l6-6 6 6"/></svg>' +
      '</span>' +
      '<span class="ogt-text">点这里发布供需信息，<br>跟进对接进展</span>' +
      '<button type="button" class="ogt-close" aria-label="关闭提示">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</button>' +
      '<span class="ogt-tail" aria-hidden="true"></span>';
    return el;
  }

  function init() {
    if (booted) return;
    booted = true;
    if (!eligible()) return;

    tipEl = build();
    orbEl.appendChild(tipEl);
    orbEl.classList.add('orb-tip-active');

    tipEl.querySelector('.ogt-close').addEventListener('click', function (e) {
      e.preventDefault();   // 按钮嵌在 <a> 内：阻止链接默认导航，仅关闭气泡
      e.stopPropagation();
      close('close-btn');
    });
    // 点入口跳转前先落键，避免跳转中断导致状态未持久化
    orbEl.addEventListener('click', function (e) { if (e.isTrusted) markSeen(); }, true);
    document.addEventListener('click', onDocClick, true);

    enterTimer = setTimeout(function () {
      if (!tipEl) return;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { if (tipEl) tipEl.classList.add('is-in'); });
      });
    }, ENTER_DELAY);

    hideTimer = setTimeout(function () { close('timeout'); }, AUTO_HIDE);
    // 等 pura 侧边栏等布局稳定后复查 orb 可见性
    setTimeout(recheckVisible, 300);
  }

  return { init: init, close: close };
})();
window.OrbGuideTip = OrbGuideTip;

/* ---- 自动引导：注入状态栏 + 灵动岛，补齐 __ROOT__ ---- */
(function autoBootstrap() {
  // 页面过渡：判断是否为同域 Tab 切换跳转，若是则先隐藏内容等待淡入
  try {
    var _ref = document.referrer;
    var _isInternalNav = _ref && _ref.indexOf(location.origin) === 0 && _ref !== location.href;
    if (_isInternalNav && document.body) {
      document.body.classList.add('page-loading');
    }
  } catch (e) {}
  if (!window.__ROOT__) {
    // 计算页面距仓库根的深度：pages/profile/index.html → 2 → ../../（autoBootstrap 兜底，供 back() 回退使用）
    window.__ROOT__ = location.pathname.includes('/pages/') ? '../'.repeat(location.pathname.split('/pages/')[1].split('/').length) : '';
  }
  document.addEventListener('DOMContentLoaded', function () {
    // 主题：默认明色（对齐参考 V3.3）；仅当用户显式选择暗色，或系统偏好暗色时切暗
    let t;
    try { t = localStorage.getItem('engchain-theme'); } catch (e) {}
    if (!t) t = 'light';
    UI.theme.set(t === 'dark' ? 'dark' : 'light');
    // 接收 preview.html 等宿主经 postMessage 实时下发的主题（仅切风格，不重载/不触发导航）
    window.addEventListener('message', function (e) {
      const d = e.data;
      if (d && d.type === 'engchain:theme') UI.theme.set(d.theme === 'dark' ? 'dark' : 'light');
      // 通知预览精简模式：消息页预览弹窗在跨源 iframe（如 file://）无法直写样式时，
      // 由父页 postMessage 触发本类；仅作用于被嵌入的预览文档，正常浏览不受影响
      else if (d && d.type === 'engchain:preview-mode') {
        document.documentElement.classList.add('engchain-preview');
        // 回信告知父页已进入精简模式（仅被嵌入预览时可达，正常浏览不影响）
        try { window.parent.postMessage({ type: 'engchain:preview-mode-ok' }, '*'); } catch (e) {}
      }
    });

    // 向 preview.html 宿主上报当前页 URL：file:// 下 iframe 是跨源，父页读不到 location，
    // 只能由页面主动 postMessage（parent 是预览框架时的监听，用于侧栏目录高亮/垂直居中）
    const reportNav = function () {
      if (window.parent === window) return; // 顶层窗口（如 preview 自身）不广播
      try { window.parent.postMessage({ type: 'engchain:nav', href: location.href }, '*'); } catch (e) {}
    };
    reportNav();
    window.addEventListener('popstate', reportNav);
    window.addEventListener('hashchange', reportNav);

    // 演示状态 → 反映到 body 属性，供页面/样式读取（用户为供需综合体，不再有 data-identity）
    const st = UI.state.get();
    document.body.setAttribute('data-user', st.user);

    const phone = document.querySelector('.phone');
    if (phone && !phone.querySelector('.status-bar')) {
      phone.insertAdjacentHTML('afterbegin', UI.statusBar() + UI.dynamicIsland());
    }
    // 顶部「返回 | 首页」组合：在每个含 .nav-back 的二级全屏页，于返回按钮右侧自动注入竖线分隔符 + 首页icon。
    // 主 Tab 页（home/message/profile/publish）本身无 .nav-back，自动跳过；弹窗/sheet 为动态浮层不经过此处。
    try {
      var _navBack = document.querySelector('.navbar .nav-back, .editor-navbar .nav-back, .wb-top .nav-back');
      if (_navBack && !document.querySelector('.nav-home')) {
        var _divider = document.createElement('span');
        _divider.className = 'nav-divider';
        _divider.setAttribute('aria-hidden', 'true');
        var _homeBtn = document.createElement('button');
        _homeBtn.type = 'button';
        _homeBtn.className = 'nav-back nav-home';
        _homeBtn.setAttribute('aria-label', '返回首页');
        _homeBtn.addEventListener('click', function () { location.href = (window.__ROOT__ || '') + window.__mpRel('home.html'); });
        _homeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>';
        _navBack.parentNode.insertBefore(_divider, _navBack.nextSibling);
        _navBack.parentNode.insertBefore(_homeBtn, _divider.nextSibling);
      }
    } catch (e) {}
    /* 顶栏常驻联系入口：卡点页投「客服中心」，B 轨页投「商务顾问」；页面已有 3 个以上右上角动作时不挤占 */
    try {
      var _track = (window.__kefuEntryTrack ? window.__kefuEntryTrack() : null);
      if (_track && !document.querySelector('.kefu-nav-btn')) {
        if (window.__kefuEnsureStyle) window.__kefuEnsureStyle();
        var _navR = document.querySelector('.navbar .nav-right, .editor-navbar .nav-right, .wb-top .nav-right');
        if (_navR && _navR.children.length < 3) {
          var _isBizEntry = (_track === 'biz');
          var _kefuBtn = document.createElement('button');
          _kefuBtn.type = 'button';
          _kefuBtn.className = 'kefu-nav-btn' + (_isBizEntry ? ' biz' : '');
          _kefuBtn.title = _isBizEntry ? '联系商务顾问' : '联系客服';
          _kefuBtn.setAttribute('aria-label', _kefuBtn.title);
          _kefuBtn.innerHTML = _isBizEntry
            ? '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.6" y="7" width="18.8" height="12.6" rx="2.4"/><path d="M9 7V5.4A1.6 1.6 0 0 1 10.6 3.8h2.8A1.6 1.6 0 0 1 15 5.4V7"/><path d="M2.6 12.4h18.8"/></svg>'
            : '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 14v-2.2a8.5 8.5 0 0 1 17 0V14"/><rect x="2.4" y="12.6" width="3.6" height="7.2" rx="1.7"/><rect x="18" y="12.6" width="3.6" height="7.2" rx="1.7"/></svg>';
          _kefuBtn.addEventListener('click', function () {
            try {
              if (window.openKefuBiz && _isBizEntry) window.openKefuBiz();
              else if (window.UI && window.UI.openKefu) window.UI.openKefu();
              else if (window.openKefu) window.openKefu();
            } catch (e) { if (window.openKefu) window.openKefu(); }
          });
          _navR.appendChild(_kefuBtn);
        }
      }
    } catch (e) {}
    // 底部悬浮导航栏：页面 <body data-tab="home|discover|publish|message|me"> 时统一注入
    const tab = document.body.dataset.tab;
    if (tab && phone && !phone.querySelector('.app-tabbar')) {
      phone.insertAdjacentHTML('beforeend', UI.tabbar(tab, window.__ROOT__));
    }
    // 首页首次进入：信息工作台入口引导气泡（仅未看过、orb 可见时挂载）
    try { if (window.OrbGuideTip) OrbGuideTip.init(); } catch (e) {}
    /* Dock 材质统一（20261122）：凡是有 Dock 的页面，都必须挂上同一份 Dock 样式表。
       此前只有 home / message / profile / publish / supply 五个页面手写了
       <link href="css/liquid-dock.css">，其余上百个 tab 页仍吃 css/app.css 里的旧白药丸，
       于是同一个 Dock 在不同页面呈现两套完全不同的玻璃 —— 这是跨页不一致的第一层根因。
       这里按 root 动态补一条 <link>，避免逐个改 HTML（且页面已手写时自动跳过）。 */
    if (tab && phone && !document.querySelector('link[href*="liquid-dock.css"]')) {
      const dockCss = document.createElement('link');
      dockCss.rel = 'stylesheet';
      dockCss.href = (window.__ROOT__ || '') + 'css/liquid-dock.css';
      document.head.appendChild(dockCss);
    }

    // G6 弱网/断网提示组件：全量页面统一挂载（样式 + 脚本按需动态注入，避免逐页改 HTML）
    try {
      if (!document.querySelector('link[href*="network-banner.css"]')) {
        const netCss = document.createElement('link');
        netCss.rel = 'stylesheet';
        netCss.href = (window.__ROOT__ || '') + 'css/network-banner.css?v=20261210a';
        document.head.appendChild(netCss);
      }
      if (!window.EngchainNetworkBanner) {
        const netJs = document.createElement('script');
        netJs.src = (window.__ROOT__ || '') + 'js/network-banner.js?v=20261210a';
        netJs.addEventListener('load', function () {
          if (window.EngchainNetworkBanner && typeof window.EngchainNetworkBanner.init === 'function') {
            window.EngchainNetworkBanner.init();
          }
        });
        document.body.appendChild(netJs);
      } else if (typeof window.EngchainNetworkBanner.init === 'function') {
        window.EngchainNetworkBanner.init();
      }
    } catch (e) {}

    /* ---- Pura X View 侧边栏布局（短屏触发，resize 时也检查，支持运行中切换视口高度） ---- */
    function ensurePuraSidebar() {
      if (!phone) return;
      var _hasSidebar = !!phone.querySelector('.pura-sidebar');
      if (window.innerHeight <= 720) {
        if (!_hasSidebar) {
      (function initPuraSidebar() {
        var root = window.__ROOT__ || '';
        var activeTab = document.body.dataset.tab || 'home';
        var SIDEBAR_TABS = [
          { key: 'home',     label: '首页', href: root + window.__mpRel('home.html'),                    icon: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6h-6v6H3Z"/>' },
          { key: 'discover', label: '供需', href: root + window.__mpRel('pages/supply/list.html'),       icon: '<path d="M4 7h16M4 12h16M4 17h16"/>' },
          { key: 'message',  label: '消息', href: root + window.__mpRel('pages/message/index.html'),     icon: '<path d="M21 12a8 8 0 1 0-3.2 6.4L21 21l-.6-3.2A8 8 0 0 0 21 12Z"/>' },
          { key: 'me',       label: '我的', href: root + window.__mpRel('pages/profile/index.html'),     icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>' }
        ];

        /* 消息badge动态化：优先读 engchain-msg-badge；读不到以系统通知未读数兜底，与底部tabbar一致 */
        var _sidebarMsgBadge = 0;
        try {
          var _sbBadgeStored = localStorage.getItem('engchain-msg-badge');
          if (_sbBadgeStored != null && _sbBadgeStored !== '') {
            _sidebarMsgBadge = parseInt(_sbBadgeStored, 10) || 0;
          } else if (window.MOCK && MOCK.systemMessages) {
            for (var _smi=0;_smi<MOCK.systemMessages.length;_smi++) { if (MOCK.systemMessages[_smi].unread) _sidebarMsgBadge += 1; }
          }
        } catch(_se){}
        if (_sidebarMsgBadge > 0) SIDEBAR_TABS[2].badge = _sidebarMsgBadge > 99 ? '99+' : _sidebarMsgBadge;

        /* 读取持久化状态：默认展开 */
        var collapsed = false;
        try { collapsed = localStorage.getItem('engchain-pura-sidebar') === 'collapsed'; } catch(e) {}

        /* 构建侧边栏 HTML（含收起按钮） */
        var sidebarHTML = '<nav class="pura-sidebar active" aria-label="主导航">' +
          '<div class="ps-tabs">' +
          SIDEBAR_TABS.map(function(t) {
            return '<button class="ps-tab' + (activeTab === t.key ? ' active' : '') + '" data-href="' + t.href + '" data-key="' + t.key + '" title="' + t.label + '">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">' + t.icon + '</svg>' +
              (t.badge ? '<span class="ps-badge">' + t.badge + '</span>' : '') +
            '</button>';
          }).join('') +
          '<button class="ps-fab" data-href="' + root + window.__mpRel('pages/publish/index.html') + '" title="发布">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
          '</button>' +
          '</div>' +
          '<div class="ps-bottom">' +
            '<button class="ps-theme" id="ps-theme" title="切换主题">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>' +
            '</button>' +
            '<button class="ps-switch" id="ps-switch" title="切换到另一侧">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>' +
            '</button>' +
            '<button class="ps-collapse" id="ps-collapse" title="收起侧边栏">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>' +
            '</button>' +
          '</div>' +
        '</nav>';

        /* 展开把手（收起态显示在屏幕左侧边缘） */
        var expandHandleHTML = '<button class="ps-expand-handle" id="ps-expand-handle" title="展开侧边栏" style="display:none;">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>' +
        '</button>';

        /* 创建内容区包裹层，将 phone 原有子元素移入 */
        var content = document.createElement('div');
        content.className = 'pura-content';
        while (phone.firstChild) {
          content.appendChild(phone.firstChild);
        }

        /* 插入侧边栏、展开把手和内容区 */
        phone.insertAdjacentHTML('afterbegin', sidebarHTML + expandHandleHTML);
        phone.appendChild(content);
        phone.classList.add('has-pura-sidebar');

        /* 状态栏/灵动岛移到 phone 直接子元素，确保全宽绝对定位相对于 phone（而非 content） */
        var sb = content.querySelector('.status-bar');
        if (sb) phone.insertBefore(sb, phone.firstChild);
        var di = content.querySelector('.dynamic-island');
        if (di) phone.insertBefore(di, phone.firstChild);

        /* 底部 Tab Bar 移到 phone 直接子元素，不被内容区缩放，保持原始大小和相对窗口侧边位置 */
        var nav = content.querySelector('.app-nav-shell');
        if (nav) phone.appendChild(nav);

        /* 收起/展开切换函数 */
        function setSidebarCollapsed(collapse) {
          collapsed = collapse;
          try { localStorage.setItem('engchain-pura-sidebar', collapse ? 'collapsed' : 'expanded'); } catch(e) {}
          phone.classList.toggle('sidebar-collapsed', collapse);
          var handle = document.getElementById('ps-expand-handle');
          if (handle) handle.style.display = collapse ? 'flex' : 'none';
        }

        /* 左右切换函数 */
        var sidebarSide = 'left';
        try { sidebarSide = localStorage.getItem('engchain-pura-sidebar-side') || 'left'; } catch(e) {}
        function setSidebarSide(side) {
          sidebarSide = side;
          try { localStorage.setItem('engchain-pura-sidebar-side', side); } catch(e) {}
          phone.classList.toggle('sidebar-right', side === 'right');
        }

        /* 绑定 Tab 点击 */
        phone.querySelectorAll('.ps-tab, .ps-fab').forEach(function(btn) {
          btn.addEventListener('click', function(e) {
            e.preventDefault();
            var href = this.getAttribute('data-href');
            if (href) {
              if (window.UI && UI.pageTransition) {
                UI.pageTransition.start(href);
              } else {
                window.location.href = href;
              }
            }
          });
        });


        /* 主题切换 */
        var psTheme = document.getElementById('ps-theme');
        if (psTheme) {
          psTheme.addEventListener('click', function() {
            var cur = document.documentElement.getAttribute('data-theme') || 'light';
            var next = cur === 'dark' ? 'light' : 'dark';
            if (window.UI && UI.theme) UI.theme.set(next);
          });
        }

        /* 收起按钮 */
        var psCollapse = document.getElementById('ps-collapse');
        if (psCollapse) {
          psCollapse.addEventListener('click', function() { setSidebarCollapsed(true); });
        }

        /* 左右切换按钮 */
        var psSwitch = document.getElementById('ps-switch');
        if (psSwitch) {
          psSwitch.addEventListener('click', function() {
            setSidebarSide(sidebarSide === 'left' ? 'right' : 'left');
          });
        }

        /* 展开把手 */
        var psExpand = document.getElementById('ps-expand-handle');
        if (psExpand) {
          psExpand.addEventListener('click', function() { setSidebarCollapsed(false); });
        }

        /* 初始化状态 */
        setSidebarCollapsed(collapsed);
        setSidebarSide(sidebarSide);
      })();
        }
      } else {
        if (_hasSidebar) removePuraSidebar();
      }
    }
    function removePuraSidebar() {
      var _content = phone.querySelector('.pura-content');
      var _sidebar = phone.querySelector('.pura-sidebar');
      var _handle = document.getElementById('ps-expand-handle');
      if (_content) { while (_content.firstChild) phone.appendChild(_content.firstChild); _content.remove(); }
      if (_sidebar) _sidebar.remove();
      if (_handle) _handle.remove();
      phone.classList.remove('has-pura-sidebar', 'sidebar-collapsed', 'sidebar-right');
    }
    ensurePuraSidebar();
    var _puraSidebarResizeTimer = null;
    window.addEventListener('resize', function () {
      if (_puraSidebarResizeTimer) clearTimeout(_puraSidebarResizeTimer);
      _puraSidebarResizeTimer = setTimeout(ensurePuraSidebar, 150);
    });

    // 付费墙字段（contact-grid 内由详情页自行唤起付费墙，避免与全局提示重复）
    document.querySelectorAll('.obscured').forEach(function (el) {
      if (el.closest('.contact-grid')) return;
      el.addEventListener('click', function () { UI.toast('解锁会员后可见', 'warn'); });
    });
    // V4.0 认证卡片 · 折叠展开（折叠态隐藏面板，展开态显示 Tab 面板）
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('.cert-toggle');
      if (!t) return;
      var card = t.closest('.cert-card');
      if (!card) return;
      var expanded = card.classList.contains('fold-1');
      card.classList.toggle('fold-1', !expanded);
      card.classList.remove('fold-2');
      var lbl = t.querySelector('span');
      if (lbl) lbl.textContent = expanded ? '展开认证详情' : '收起认证详情';
      var arrow = t.querySelector('svg');
      if (arrow) arrow.style.transform = expanded ? '' : 'rotate(180deg)';
    });
    // V4.0 认证卡片 · Tab 分段切换（认证概览 / 资质清单 / 评分明细）
    // V3.0 同时支持浅色高端认证档案卡 .cert-archive / .ca-tab
    document.addEventListener('click', function (e) {
      var tab = e.target.closest && e.target.closest('.cert-tab, .ca-tab');
      if (!tab) return;
      var card = tab.closest('.cert-card, .cert-archive');
      if (!card) return;
      var panelKey = tab.getAttribute('data-panel');
      card.querySelectorAll('.cert-tab, .ca-tab').forEach(function (t) { t.classList.toggle('active', t === tab); });
      card.querySelectorAll('.cert-panel').forEach(function (p) {
        p.classList.toggle('active', p.getAttribute('data-panel') === panelKey);
      });
    });

    // 页面过渡：内容就绪后触发淡入动画
    if (document.body.classList.contains('page-loading')) {
      // 延迟一帧，确保 DOM 渲染完成后再淡入
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          document.body.classList.remove('page-loading');
          document.body.classList.add('page-ready');
          setTimeout(function () { document.body.classList.remove('page-ready'); }, 600);
        });
      });
    }
    // 预加载其他 Tab 页面资源（空闲时执行，加速后续切换）
    if (window.requestIdleCallback) {
      requestIdleCallback(function () { UI.pageTransition.prefetch(); });
    } else {
      setTimeout(function () { UI.pageTransition.prefetch(); }, 800);
    }
  });
})();

/* ============================================================================
   工程链 ENGCHAIN — 统一分类卡片 (Cards)
   首页 / 资源页 / 发现页共用：按 bizKey 输出对应卡片模板
   资质招商 / 建企买卖 / 企业招聘 / 人才求职 / 材料 / 设备 / 劳务 / 服务商
   ============================================================================ */
window.Cards = (function () {
  function esc(s) { return String(s == null ? '' : s); }

  function fieldsOf(s, keys) {
    var out = [];
    (s.fields || []).forEach(function (f) { if (keys.indexOf(f.k) !== -1) out.push(f.v); });
    return out;
  }

  /* [分片C P2-07] 统一角标体系：方向(供应墨/需求蓝) · 详细/简要 · 认证 · 急/热 · 审核中 · 匹配 pill。
     同时保留旧 tag 类名，供未加载 supply-list.css 的页面（home/search/personnel）维持原样。 */
  function head(s, ctx) {
    ctx = ctx || {};
    var role = ctx.role || s.role || s.dir || s.type || '';
    var out = '';
    var bk = (ctx.meta && ctx.meta.bizKey) || s.bizKey || '';
    /* [S0 §1] 角标改用统一 badge/b-* 类；同时保留旧 tag/sc-* 类供未引入 state.css 的页面维持原样 */
    if (bk === 'investment') {
      /* 资金投资：挂牌=投资（金），融资意向=融资（蓝） */
      out += role === 'demand'
        ? '<span class="tag tag-demand badge b-finance sc-badge sc-dir-demand">融资</span>'
        : '<span class="tag tag-supply badge b-invest sc-badge sc-dir-supply">投资</span>';
    } else if (role === 'demand') out += '<span class="tag tag-demand badge b-demand sc-badge sc-dir-demand">需求</span>';
    else if (role === 'supply') out += '<span class="tag tag-supply badge b-supply sc-badge sc-dir-supply">供应</span>';
    /* 详细 / 简要属发布入口类型，前端不展示：detailLevel 数据保留供详情分流/筛选，此处不再渲染角标 */
    if (s.verified) out += '<span class="tag tag-gold badge b-verified sc-badge sc-verify">✓已认证</span>';
    if (s.urgent) out += '<span class="badge b-urgent sc-badge sc-urgent">急</span>';
    if (s.hot) out += '<span class="tag tag-red badge b-hot sc-badge sc-hot">热点</span>';
    if (s.blazing) out += '<span class="badge b-blazing sc-badge sc-blazing">🔥火爆</span>';
    /* 运营支持标签：置顶 / 官方推荐（独立字段，可与热度标签并存） */
    if (s.pinned) out += '<span class="badge b-pin sc-badge sc-pin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="width:10px;height:10px;"><path d="M12 17v5"/><path d="M9 3h6l-1 7 2 3H8l2-3-1-7z"/></svg>置顶</span>';
    if (s.official) out += '<span class="badge b-official sc-badge sc-official"><svg viewBox="0 0 24 24" fill="currentColor" stroke="none" style="width:10px;height:10px;"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.8 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z"/></svg>官方推荐</span>';
    /* [P0-01] 本人 pending_review：审核中灰角标（.sc-pending 由 state.css 纳入体系），卡片可点进只读预览 */
    if (s.status === 'pending_review') out += '<span class="sc-pending">审核中</span>';
    /* AI 匹配度已下线（无 AI 分析数据源）：不再渲染匹配度胶囊（match-pill），避免展示无依据的百分比 */
    /* 无任何角标时不输出空壳包裹行，避免 .sc-badges 的 margin-bottom 形成孤立空隙（纯视觉） */
    if (!out) return '';
    return '<div class="sc-badges jc-tags">' + out + '</div>';
  }

  /* agency 服务类目 chips（P1-07）：serviceCats 优先，回退顶层 cats（D 层已同步） */
  function serviceCatsOf(s) {
    var arr = s.serviceCats || s.cats || s.serveCats || [];
    if (!Array.isArray(arr)) return [];
    return arr.filter(Boolean);
  }

  /* 列表缩略：封面图优先；无封面时取图文内容首图；旧记录再回退 images[0]。
     只做纯文降级，不补假图。 */
  function thumbHtml(s) {
    var img = s.coverUrl || '';
    if (!img && Array.isArray(s.contentBlocks)) {
      for (var i = 0; i < s.contentBlocks.length && !img; i++) {
        var b = s.contentBlocks[i] || {};
        var list = Array.isArray(b.images) ? b.images : [];
        if (list.length) img = (list[0] && list[0].url) || (typeof list[0] === 'string' ? list[0] : '');
      }
    }
    if (!img) img = (s.images && s.images[0]) || '';
    if (!img) return '';
    return '<div class="sc-thumb"><img src="' + esc(img) + '" alt="" loading="lazy" ' +
      'onerror="this.parentNode.classList.add(\'is-empty\');this.remove();">' +
      '<div class="sc-thumb-ph" aria-hidden="true">图</div></div>';
  }

  /* [P1-06] meta 行：city + cat·subCate·prodName；空段隐藏不造假值 */
  function metaParts(s, ctx) {
    var parts = [];
    var city = s.city || s.location || '';
    if (city) parts.push(esc(city));
    var cat = (ctx.meta && ctx.meta.cat) || s.cat || s.category || '';
    var sub = s.subCate || s.sub || s.subType || s.subNorm || '';
    var prod = s.prodName || s.subOrigin || '';
    var chain = [cat, sub, prod].filter(Boolean).join('·');
    if (chain) parts.push(esc(chain));
    return parts.join('<span class="dot"></span>');
  }

  /* [§3.2] 价格位：price/budget + unit；面议显「面议」；无价不占位 */
  function priceOf(s) {
    var p = s.price || s.budget || '';
    var unit = s.unit || s.priceUnit || '';
    if (!p) return { text: '', unit: '' };
    return { text: esc(p), unit: esc(unit) };
  }

  /* brief 类 AI 抽取要点 chips（aiAnalysis.tags: [{k,v}]），最多 n 个 */
  function aiChips(s, n) {
    var tags = (s.aiAnalysis && s.aiAnalysis.tags) || [];
    var list = tags.filter(function (t) { return t && t.v; }).slice(0, n == null ? 3 : n)
      .map(function (t) { return (t.k ? t.k + ' ' : '') + t.v; });
    return list.length ? chips(list, n) : '';
  }

  /* 发布方：companyId→companies.avatar/short；无则隐藏（§3.4 空字段隐藏） */
  function companyLine(s) {
    var M = window.MOCK || {};
    var co = (M.companyById ? M.companyById(s.companyId) : null) || {};
    var name = co.short || s.company || '';
    if (!name) return '';
    return '<div class="jc-company"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 21V8l6-3v16M9 21V5l9-2v18M3 21h18"/></svg>' + esc(name) + '</div>';
  }

  function chips(arr, n) {
    var list = (arr || []).filter(Boolean).slice(0, n == null ? 3 : n);
    if (!list.length) return '';
    return '<div class="jc-tags" style="margin-bottom:10px;">' + list.map(function (t) { return '<span class="jc-tag">' + esc(t) + '</span>'; }).join('') + '</div>';
  }

  function statRow(items) {
    return '<div style="display:flex;border-top:1px solid var(--line);padding:9px 0 8px;margin:9px 0 4px;">' + items.map(function (it) {
      return '<div style="flex:1;min-width:0;text-align:center;"><div style="font-family:var(--font-num);font-size:14.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + (it[2] ? 'color:' + it[2] + ';' : 'color:var(--primary-dim);') + '">' + esc(it[0]) + '</div><div style="font-size:9.5px;color:var(--text-3);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(it[1]) + '</div></div>';
    }).join('') + '</div>';
  }

  function company(s) {
    var M = window.MOCK || {};
    var co = (M.companyById ? M.companyById(s.companyId) : null) || {};
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 21V8l6-3v16M9 21V5l9-2v18M3 21h18"/></svg>' + (co.short || s.company || '');
  }

  /* 企业标识单字：通过 companyId 关联 companies.avatar，无则取 short 首字 */
  function companyAvatar(s) {
    var M = window.MOCK || {};
    var co = (M.companyById ? M.companyById(s.companyId) : null) || {};
    if (co.avatar) return co.avatar;
    if (co.short) return String(co.short).charAt(0);
    return '';
  }

  /* 价格/发布方底行：价格空则不占位（§3.4），右侧发布方空则隐藏 */
  function foot(price, unit, right) {
    var priceHtml = price
      ? '<div class="jc-price">' + price + (unit ? '<span class="unit">' + esc(unit) + '</span>' : '') + '</div>'
      : '';
    var inner = priceHtml + (right || '');
    /* 价格与发布方均空时不输出空壳底行，避免 margin-top 形成孤立空隙（纯视觉） */
    return inner ? '<div class="sc-foot-row">' + inner + '</div>' : '';
  }

  /* 标题+meta 主区，右侧可选首图（P1-05） */
  function textBlock(s, ctx, titleHtml, metaHtml) {
    var defMeta = metaParts(s, ctx);
    /* meta 为空时不输出空壳 .jc-meta 包裹，避免其 margin 形成孤立空隙（纯视觉） */
    var meta = metaHtml != null ? metaHtml
      : (defMeta ? '<div class="jc-meta">' + defMeta + '</div>' : '');
    return '<div class="sc-main"><div class="sc-text">' +
      (titleHtml || '<div class="jc-title">' + esc(s.title || s.name || '') + '</div>') +
      meta +
      '</div>' + thumbHtml(s) + '</div>';
  }

  /* ---- 资质招商：供应态(franchise-supply) / 需求态(franchise-demand 项目合作意向) ---- */
  function franchise(s, ctx) {
    var isDemand = ctx && ctx.role === 'demand';
    if (isDemand) {
      /* P0-03 需求态：AI 摘要 + 期望要点，面议 */
      var summary = (s.aiAnalysis && s.aiAnalysis.summary) || s.desc || s.detail || '';
      var body = head(s, ctx) + textBlock(s, ctx) + aiChips(s, 3);
      if (summary) body += '<div class="sc-ai-summary">' + esc(summary) + '</div>';
      return body + foot('面议', '', companyLine(s));
    }
    var name = s.name || s.title;
    var q = ((s.qualCategory || '') + (s.qualLevel || '')).trim();
    var m = esc(s.region || s.location || s.city || '');
    if (s.mode) m += ' · ' + esc(s.mode);
    var price = (s.unlockPrice ? '¥' + s.unlockPrice : (s.budget || '面议'));
    if (s.originalPrice) price += '<span class="o" style="font-size:11px;color:var(--text-3);text-decoration:line-through;font-weight:400;margin-left:5px;">¥' + s.originalPrice + '</span>';
    var unit = s.unlockPrice ? '解锁价' : (s.unit || '');
    var body = head(s, ctx) + textBlock(s, ctx,
      '<div class="jc-title">' + esc(name) + (q ? ' · ' + esc(q) : '') + '</div>',
      '<div class="jc-meta">' + m + '</div>') + chips(s.tags, 3);
    if (s.regions && s.regions.length) {
      body += statRow([
        [s.branchCount || 0, '已加盟'],
        [s.annualProjects || 0, '年中标'],
        [(s.regions || []).filter(function (r) { return r.status !== 'full'; }).length, '区域空缺', 'var(--error)']
      ]);
    } else {
      var fr = fieldsOf(s, ['首批名额', '分成']);
      if (fr.length) body += statRow([
        [fr[0], '首批/分成'],
        [fieldsOf(s, ['开放区域', '开放城市'])[0] || '—', '开放'],
        [s.budget ? s.budget + '万' : '面议', '费用']
      ]);
    }
    return body + foot(price, unit, companyLine(s));
  }

  /* ---- 资金投资：出资挂牌(investment-supply) / 融资意向(investment-demand)；字段结构复用 franchise ---- */
  function investLike(s, ctx) {
    var isDemand = ctx && ctx.role === 'demand';
    /* 预计回报率：两个数值区间（稳健 / 进取，%），发布方测算口径 */
    var returnRow = (s.expectReturn && s.expectReturn.stable && s.expectReturn.growth)
      ? statRow([[s.expectReturn.stable, '稳健回报'], [s.expectReturn.growth, '进取回报']]) : '';
    if (isDemand) {
      var summary = (s.aiAnalysis && s.aiAnalysis.summary) || s.desc || s.detail || '';
      var body = head(s, ctx) + textBlock(s, ctx) + aiChips(s, 3) + returnRow;
      if (summary) body += '<div class="sc-ai-summary">' + esc(summary) + '</div>';
      return body + foot(s.budget || '面议', '融资额', companyLine(s));
    }
    var name = s.name || s.title;
    var m = esc(s.location || s.city || '');
    if (s.sub) m += ' · ' + esc(s.sub);
    var price = (s.unlockPrice ? '¥' + s.unlockPrice : (s.budget || '面议'));
    var unit = s.unlockPrice ? '解锁价' : (s.unit || '投资额');
    var body = head(s, ctx) + textBlock(s, ctx,
      '<div class="jc-title">' + esc(name) + '</div>',
      '<div class="jc-meta">' + m + '</div>') + chips(s.tags, 3) + returnRow;
    return body + foot(price, unit, companyLine(s));
  }

  /* ---- 建企买卖：转让态(trade-supply) / 收购态(trade-demand) ---- */
  function trade(s, ctx) {
    var isDemand = ctx && ctx.role === 'demand';
    if (isDemand) {
      /* P0-04 收购态：收购意向 AI 要点，面议；出口 openDelegate=1 由详情/专题页负责 */
      var summary = (s.aiAnalysis && s.aiAnalysis.summary) || s.desc || s.detail || '';
      var body = head(s, ctx) + textBlock(s, ctx) + aiChips(s, 3);
      if (summary) body += '<div class="sc-ai-summary">' + esc(summary) + '</div>';
      return body + foot('面议', '收购意向', companyLine(s));
    }
    var metaHtml = '<div class="jc-meta">' + esc(s.location || s.city || '') +
      (s.transferMethod ? '<span class="dot"></span>' + esc(s.transferMethod) : '') + '</div>';
    return head(s, ctx) +
      textBlock(s, ctx, '<div class="jc-title">' + esc(s.maskedName || s.title) + '</div>', metaHtml) +
      chips(s.tags, 3) +
      foot(s.price ? s.price + '万' : '面议', s.price ? '100%转让' : '', companyLine(s));
  }

  /* ---- 企业招聘 personnel-demand ---- */
  function personnel(s, ctx) {
    var kv = [];
    if (s.hireCount) kv.push(esc('招 ' + s.hireCount));
    if (s.jobType) kv.push(esc(s.jobType));
    if (!kv.length) kv = fieldsOf(s, ['需求人数', '社保要求']);
    var m = esc(s.city || '');
    if (kv.length) m = kv.join('<span class="dot"></span>') + '<span class="dot"></span>' + m;
    var av = companyAvatar(s);
    var avatarHtml = av ? '<div class="jc-avatar">' + esc(av) + '</div>' : '';
    return head(s, ctx) +
      '<div class="jc-head">' + avatarHtml + '<div class="jc-title">' + esc(s.title) + '</div></div>' +
      '<div class="jc-meta">' + m + '</div>' + chips(s.tags, 3) +
      foot(s.budget || '', s.unit || '', companyLine(s));
  }

  /* ---- 人才求职 talent-supply ---- */
  function talent(s, ctx) {
    var av = esc(s.avatar || (s.nameMasked ? String(s.nameMasked).charAt(0) : ''));
    var avatarHtml = av ? '<div class="jc-avatar">' + av + '</div>' : '';
    var regTxt = s.registerStatus && typeof s.registerStatus === 'object' ? s.registerStatus.status : s.registerStatus;
    var ssTxt = s.socialSecurity && typeof s.socialSecurity === 'object' ? s.socialSecurity.status : s.socialSecurity;
    var salTxt = (s.expectedSalary && s.expectedSalary.salaryRange) ? s.expectedSalary.salaryRange : (s.salaryRange || '面议');
    return head(s, ctx) +
      '<div class="jc-head">' + avatarHtml + '<div class="jc-title">' + esc(s.nameMasked || s.name || '') + ' · ' + esc(s.title || '') + '</div></div>' +
      '<div class="jc-meta">' + esc(s.location || s.city || '') + '<span class="dot"></span>' + esc(s.experience || '') + '<span class="dot"></span>' + esc(s.expectedPosition || '') + '</div>' +
      chips([regTxt, ssTxt, s.workArea, s.arrivalTime ? s.arrivalTime + '到岗' : ''], 3) +
      foot(esc(salTxt), '期望年薪', '<div class="jc-company">' + esc(s.nameMasked || s.name || '') + '</div>');
  }

  /* ---- 运输 transportLike：车队/车型速览（P0-08），供应/需求两态 ---- */
  function transportLike(s, ctx) {
    var chipsHtml = '';
    var t = s.transport || {};
    if (ctx.role === 'supply' && t.overview) {
      var ov = t.overview;
      var quick = [ov.fleet, ov.capacity, ov.dispatch].filter(Boolean);
      (t.vehicles || []).slice(0, 3).forEach(function (v) { if (v && v.k) quick.push(v.k + (v.v ? ' ' + v.v : '')); });
      chipsHtml = chips(quick, 4);
    } else {
      /* 需求态：AI 抽取要点 */
      chipsHtml = aiChips(s, 3) || chips(s.tags, 3);
    }
    var body = head(s, ctx) + textBlock(s, ctx) + chipsHtml;
    var p = priceOf(s);
    return body + foot(p.text || '面议', p.unit, companyLine(s));
  }

  /* ---- 服务商供应 agencyLike：serviceCats chips 直上（P1-07），由 supplyLike 派生 ---- */
  function agencyLike(s, ctx) {
    var sc = serviceCatsOf(s);
    var scRow = sc.length ? '<div class="sc-svcats">' + sc.map(function (c) { return '<span class="sc-chip sc-svcat">' + esc(c) + '</span>'; }).join('') + '</div>' : '';
    return head(s, ctx) + scRow + textBlock(s, ctx) + chips(s.tags, 3) +
      foot(priceOf(s).text || '', priceOf(s).unit, companyLine(s));
  }

  /* ---- 通用供需卡：材料/设备/劳务/各类需求（supplyLike） ---- */
  function supplyLike(s, ctx) {
    var p = priceOf(s);
    return head(s, ctx) + textBlock(s, ctx) + chips(s.tags, 3) +
      foot(p.text, p.unit, companyLine(s));
  }

  /* ---- 保守通用卡：未识别类型（resolveType=null 且无旧 bizKey）只做纯文展示，不丢弃、不张冠李戴 ---- */
  function generic(s, ctx) {
    return head(s, ctx) + textBlock(s, ctx) + chips(s.tags, 3) + foot('', '', companyLine(s));
  }

  /* typeKey → 卡片变体（C3 §3.1）；分发在 render() 内完成 */
  var VARIANT_BY_TYPE = {
    'material-supply': 'supplyLike', 'material-demand': 'supplyLike',
    'labor-supply': 'supplyLike', 'labor-demand': 'supplyLike',
    'equipment-supply': 'supplyLike', 'equipment-demand': 'supplyLike',
    'transport-supply': 'transportLike', 'transport-demand': 'transportLike',
    'franchise-supply': 'franchise', 'franchise-demand': 'franchise',
    'trade-supply': 'trade', 'trade-demand': 'trade',
    'personnel-demand': 'personnel', 'talent-supply': 'talent',
    'agency-supply': 'agencyLike', 'agency-demand': 'supplyLike',
    'investment-supply': 'investLike', 'investment-demand': 'investLike'
  };

  var BUILDERS = {
    franchise: franchise, trade: trade, personnel: personnel, talent: talent,
    transportLike: transportLike, agencyLike: agencyLike, investLike: investLike,
    supplyLike: supplyLike, generic: generic,
    /* 旧 bizKey 回退（legacy 记录） */
    material: supplyLike, equipment: supplyLike, labor: supplyLike, agency: supplyLike,
    transport: transportLike
  };

  /* resolve：优先 DataBus.resolveType(s).typeKey → 变体；回退旧 bizKey；未识别→generic */
  function resolveCtx(s) {
    var meta = (window.DataBus && DataBus.resolveType) ? DataBus.resolveType(s) : null;
    /* [V2] 记录自带 typeKey 优先，缺失才回退 resolveType，避免反查覆盖 */
    var typeKey = s.typeKey || s.pubType || (meta ? meta.typeKey : '');
    var variant = (typeKey && VARIANT_BY_TYPE[typeKey]) || '';
    if (!variant) {
      var bk = s.bizKey || '';
      if (BUILDERS[bk] && bk !== 'generic') variant = bk;
    }
    /* [cosmetic] resolveType=null 且无旧 bizKey 时，仅按中文品类/服务类目选保守 builder，
       不回填 typeKey、不参与数据分发，避免丰富 legacy 记录掉进纯文通用卡。 */
    if (!variant && !meta) {
      var ctxt = String(s.cat || '') + ' ' + (Array.isArray(s.cats) ? s.cats.join(' ') : '');
      if (/服务商|agency|服务代办/i.test(ctxt)) variant = 'agencyLike';
    }
    if (!variant) variant = 'generic';
    /* [V2 回修 V-P1-01] 记录自带 role/detailLevel/typeKey 优先，仅缺失时才用 resolveType
       (TYPE_MAP) 回填，避免把已是 detail 的记录反查覆盖成 brief。 */
    return {
      meta: meta,
      typeKey: typeKey,
      variant: variant,
      role: s.role || s.dir || s.type || (meta ? meta.role : ''),
      detailLevel: s.detailLevel || (meta ? meta.detailLevel : '')
    };
  }

  /* 渲染一列卡片：list=条目数组；href=详情前缀（默认按 __ROOT__ 推算）。
     [P0-02] 分发：resolveType(s).typeKey → VARIANT_BY_TYPE；回退旧 bizKey；未识别→generic 保守卡（不丢弃）。
     [§3.3] 跳转 URL 带 typeKey：detail.html?id={id}&typeKey={typeKey}。 */
  function render(list, href) {
    href = href || (window.__ROOT__ || '') + window.__mpRel('pages/supply/detail.html?id=');
    return (list || []).map(function (s) {
      try {
        if (!s || typeof s !== 'object') return '';
        var ctx = resolveCtx(s);
        var fn = BUILDERS[ctx.variant] || generic;
        /* 方向类名：供左上角弥散渐变标识（明亮模式）；角色回退 dir/type */
        var role = ctx.role || s.role || s.dir || s.type || '';
        var dirCls = role === 'demand' ? ' is-demand' : (role === 'supply' ? ' is-supply' : '');
        var pendingCls = s.status === 'pending_review' ? ' is-pending' : '';
        /* 付费置地位广告标识（合规要求：付费结果必须标注） */
        var adBadge = s._sponsored
          ? '<div class="sc-ad">广告</div>'
          : '';
        /* 地域标签（同城/省内/跨省，由 list.html 排序时注入） */
        var geoBadge = s.distance && /^(同城|省内|跨省)$/.test(s.distance)
          ? '<div class="sc-geo sc-geo-' + s.distance + '">' + esc(s.distance) + '</div>'
          : '';
        var qs = ctx.typeKey ? '&typeKey=' + encodeURIComponent(ctx.typeKey) : '';
        /* [收尾项1] legacy 存量补 typeKey：MOCK catalog 已按 bizType 注入 bizKey；
           bizKey==='trade'（企业买卖/股权转让/资产转让，trades 存量供应侧）归 trade-supply。
           无注册表/resolveType 证据的记录保持 qs 为空，不臆造定位。 */
        if (!qs && s.bizKey === 'trade') qs = '&typeKey=trade-supply';
        return '<a href="' + href + s.id + qs + '" class="job-card' + dirCls + pendingCls + '">' +
          adBadge + fn(s, ctx) + geoBadge +
          '<div class="sc-card-foot"><span class="sc-foot-hint">联系方式查看详情后可见</span>' +
          '<span class="sc-foot-cta">查看详情 ›</span></div></a>';
      } catch (e) {
        console.error('Cards.render: single card render error, skipped', e, s);
        return '';
      }
    }).join('');
  }

  /* ==================== 首页信息卡 V3（5:1 封面） ====================
     仅首页调用 Cards.renderHome()，不改动 render() 共享模板：列表页/详情页零影响。
     结构：顶行（方向角标 + 发布方）→ 标题 2 行 → 城市·要点 + 价格 → 5:1 封面 → 数据/标签 → AI 摘要。
     规则：整卡唯一链接、无内嵌可聚焦控件；无封面不渲染图位；缺失字段不造假值；超宽一律省略号。 */
  function shortCompany(n) {
    var t = String(n || '').trim();
    if (!t) return '';
    t = t.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '');
    t = t.replace(/(集团)?(股份)?有限责任公司$/, '').replace(/(集团)?有限公司$/, '').replace(/公司$/, '');
    return t.length > 8 ? t.slice(0, 8) : t;
  }
  function cityOf(s) {
    var c = s.city || String(s.location || '').split('·')[0] || '';
    return String(c).replace(/^[\s·]+|[\s·]+$/g, '');
  }
  function publisherHtml(s, variant) {
    var M = window.MOCK || {};
    if (variant === 'talent') {
      var nm = s.nameMasked || s.name || '';
      if (!nm) return '';
      return '<div class="hc-pub is-person"><span class="hc-pav">' + esc(String(nm).charAt(0)) + '</span>' +
        '<span class="hc-pname">' + esc(nm) + '</span></div>';
    }
    var co = (M.companyById ? M.companyById(s.companyId) : null) || {};
    var name = shortCompany(co.short || s.company || '');
    if (!name) return '';
    return '<div class="hc-pub"><span class="hc-cav">' + esc(co.avatar || String(name).charAt(0)) + '</span>' +
      '<span class="hc-pname">' + esc(name) + '</span></div>';
  }
  function aiList(s, n) {
    var tags = (s.aiAnalysis && s.aiAnalysis.tags) || [];
    return tags.filter(function (t) { return t && t.v; }).slice(0, n == null ? 3 : n)
      .map(function (t) { return (t.k ? t.k + ' ' : '') + t.v; });
  }
  /* 语义化价格：前缀（解锁/总价/预算/月薪/年薪/期望年薪/运费）+ 主值 + 单位。
     目的：不同口径的金额不在同一行被横向比价；面议单独弱化。 */
  function priceView(s, variant, role) {
    var unlock = s.unlockPrice;
    var unlockTxt = (typeof unlock === 'number' || (typeof unlock === 'string' && /^\d/.test(unlock))) ? String(unlock) : '';
    var raw = '';
    if (variant === 'talent') raw = (s.expectedSalary && s.expectedSalary.salaryRange) || s.salaryRange || '';
    if (!raw) raw = unlockTxt ? '¥' + unlockTxt : (s.price || s.budget || '');
    if (!raw || typeof raw !== 'string') raw = String(raw || '');
    if (!raw) return null;
    raw = raw.replace(/\s+/g, ' ').trim();
    var unit = String(s.unit || s.priceUnit || '').trim();
    var pre = '', val = raw, suffix = '', preForce = '';
    /* 招商方缺价格字段、只在 unit 里写「10-30万」时，把它还原成投资额，避免显示成「解锁 ¥49 10-30万」 */
    if (variant === 'franchise' && role !== 'demand' && !s.budget && !s.price &&
        /\d\s*[–—~-]\s*\d/.test(unit) && /万|亿/.test(unit)) {
      val = unit; unit = ''; suffix = ''; unlockTxt = ''; preForce = '投资额';
    }
    var slash = val.match(/^(.+?)\s*\/\s*(.+)$/);
    if (slash) { val = slash[1].trim(); suffix = slash[2].trim(); }
    if (/^(万|亿)/.test(unit)) {
      val += unit.charAt(0);
      unit = unit.slice(1).replace(/^[\s·]+/, '');
      if (/^元/.test(unit)) unit = unit.replace(/^元/, '').replace(/^[\s·]+/, '');
      /* 「万元 · 一价全包」这类营销说明不是计价单位，只在确有计量口径时保留 */
      if (unit && !/\//.test(unit) && !/(年|月|天|人|证|笔|标|吨|台|套|次|起)/.test(unit)) unit = '';
    }
    if (!suffix && unit) suffix = unit;
    suffix = suffix.replace(/^\/+\s*/, '').trim();
    /* 单位里「· 按担保额」这类计价说明不是单位本身，过长的尾段剔除，避免价格行被截断 */
    if (suffix && suffix.indexOf('·') !== -1) {
      var segs = suffix.split('·');
      if (segs[segs.length - 1].trim().length >= 3) suffix = segs.slice(0, -1).join('·').trim();
    }
    var nego = /面议/.test(val) || /面议/.test(suffix);
    if (nego) { val = '面议'; suffix = ''; }
    if (/^\d/.test(val)) val = '¥' + val;
    /* 薪资区间「¥20万–¥30万」压成「¥20–30万」，避免在窄卡片里被截断 */
    val = val.replace(/(¥\d+(?:\.\d+)?)万\s*[–—~-]\s*¥?(\d+(?:\.\d+)?)万/g, '$1–$2万');
    if (nego) {
      /* 面议不参与比价：按信息类型给语义前缀，避免「年薪 面议」这类错配 */
      pre = (role === 'demand' || variant === 'personnel') ? '预算' : '';
      if (variant === 'trade') pre = '总价';
      else if (variant === 'franchise') pre = role === 'demand' ? '预算' : '投资额';
      else if (variant === 'investLike') pre = role === 'demand' ? '融资额' : '投资额';
      else if (variant === 'transportLike') pre = role === 'demand' ? '预算' : '运费';
    } else if (preForce) { pre = preForce; }
    else if (variant === 'talent') { pre = '期望'; suffix = ''; }
    else if (unlockTxt) { pre = '解锁'; }
    else if (variant === 'trade') { pre = '总价'; suffix = ''; }
    else if (variant === 'franchise' && role !== 'demand') { pre = '投资额'; suffix = ''; }
    else if (variant === 'investLike') { pre = role === 'demand' ? '融资额' : '投资额'; }
    else if (variant === 'personnel') {
      if (/(年|年薪)/.test(suffix || unit)) { pre = '年薪'; suffix = suffix.replace(/^年薪?\s*[\/·]?\s*/, ''); }
      else { pre = '月薪'; suffix = suffix.replace(/^元\/月$/, ''); }
    }
    else if (role === 'demand') { pre = '预算'; }
    else if (variant === 'transportLike') { pre = '运费'; }
    /* 单个时间/计量单位补上斜杠，避免出现「¥39万 年」这种悬空后缀 */
    if (suffix && !/^[/按]/.test(suffix) && suffix.indexOf('/') === -1) suffix = '/' + suffix;
    var cls = 'hc-price' + (nego ? ' is-nego' : '') + (val.length >= 8 ? ' is-long' : '');
    return '<div class="' + cls + '">' +
      (pre ? '<span class="hc-pre' + (pre === '解锁' ? ' is-unlock' : '') + '">' + esc(pre) + '</span>' : '') +
      '<span class="hc-val">' + esc(val) + '</span>' +
      (suffix ? '<span class="hc-unit">' + esc(suffix) + '</span>' : '') + '</div>';
  }
  function briefTag(t) {
    return String(t == null ? '' : t).replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
  }
  function metaLine(city, parts) {
    var c = String(city || '').replace(/^[\s·]+|[\s·]+$/g, '');
    var ps = (parts || []).filter(Boolean);
    var out = '';
    if (c) out += '<span class="hc-city">' + esc(c) + '</span>';
    ps.forEach(function (p) {
      out += (out ? '<span class="hc-dot">·</span>' : '') + '<span class="hc-mp">' + esc(p) + '</span>';
    });
    return out ? '<div class="hc-meta">' + out + '</div>' : '';
  }
  function coverHtml(s) {
    var u = s.coverUrl || '';
    if (!u) return '';
    var pos = Number(s.coverPos); if (isNaN(pos)) pos = 48;
    pos = Math.max(0, Math.min(100, pos));
    return '<div class="hc-cover"><img src="' + esc(u) + '" alt="" loading="lazy" decoding="async" ' +
      'style="object-position:50% ' + pos + '%" ' +
      'onerror="this.parentNode.classList.add(\'is-empty\');this.remove();"></div>';
  }
  /* 兜底图：图文内容首图 → 旧 images[0]；无图返回空串，不补假图。 */
  function firstContentImage(s) {
    if (Array.isArray(s.contentBlocks)) {
      for (var i = 0; i < s.contentBlocks.length; i++) {
        var b = s.contentBlocks[i] || {};
        var list = Array.isArray(b.images) ? b.images : [];
        if (list.length) return (list[0] && list[0].url) || (typeof list[0] === 'string' ? list[0] : '');
      }
    }
    if (s.images && s.images[0]) return s.images[0];
    return '';
  }
  /* 右图缩略：按 preferKeys 顺序取封面，未命中再走图文首图兜底。 */
  function pickSideImage(s, preferKeys) {
    for (var i = 0; i < preferKeys.length; i++) {
      var v = s[preferKeys[i]];
      if (v) return v;
    }
    return firstContentImage(s);
  }
  function sideThumbHtml(u) {
    if (!u) return '';
    return '<div class="hc-side-thumb"><img src="' + esc(u) + '" alt="" loading="lazy" decoding="async" ' +
      'onerror="this.parentNode.remove();"></div>';
  }
  function chipRow(list, n, svcCls) {
    var arr = (list || []).filter(Boolean).slice(0, n == null ? 3 : n);
    if (!arr.length) return '';
    return '<div class="hc-tags">' + arr.map(function (t, i) {
      return '<span class="hc-tag' + (svcCls && i < 2 ? ' is-svc' : '') + '">' + esc(t) + '</span>';
    }).join('') + '</div>';
  }
  function statStrip(items) {
    return '<div class="hc-stats">' + items.map(function (it) {
      return '<div><span class="hc-stat-v">' + esc(it[0]) + '</span><span class="hc-stat-k">' + esc(it[1]) + '</span></div>';
    }).join('') + '</div>';
  }

  function homeCard(s, opts) {
    opts = opts || {};
    var ctx = resolveCtx(s);
    var v = ctx.variant;
    var role = ctx.role || s.role || s.dir || s.type || '';
    var tk = String(ctx.typeKey || '');
    if (!tk && s.bizKey === 'trade') tk = 'trade-supply';
    /* 存量记录常缺 role 或角色值反转：以 typeKey 后缀为准（人才=供应、招聘=需求、买卖供应=供应） */
    if (/-demand$/.test(tk)) role = 'demand';
    else if (/-supply$/.test(tk) || role === 'supply' || role === 'opportunity' || !role) {
      if (v !== 'generic') role = 'supply';
    }
    ctx.role = role;
    var title = s.title || s.name || '';
    var city = cityOf(s);
    var parts = [], chipsList = [], stats = '', summary = '';

    if (v === 'investLike') {
      if (role === 'demand') {
        title = s.title || s.name || '';
        parts = ['资金投资', s.sub || '融资意向'];
        summary = (s.aiAnalysis && s.aiAnalysis.summary) || s.desc || '';
        var aiI = aiList(s, 3);
        chipsList = aiI.length ? aiI : (s.tags || []);
      } else {
        title = s.name || s.title || '';
        parts = ['资金投资', s.sub || '出资挂牌'];
        chipsList = s.tags || [];
        summary = s.desc || '';
      }
      /* 预计回报率：两个数值区间（稳健 / 进取，%），发布方测算口径 */
      if (s.expectReturn && s.expectReturn.stable && s.expectReturn.growth) {
        stats = statStrip([
          [s.expectReturn.stable, '稳健回报'],
          [s.expectReturn.growth, '进取回报']
        ]);
      }
    } else if (v === 'franchise') {
      if (role === 'demand') {
        title = s.title || s.name || '';
        parts = ['资质招商', '项目合作'];
        summary = (s.aiAnalysis && s.aiAnalysis.summary) || s.desc || '';
        var ai = aiList(s, 3);
        chipsList = ai.length ? ai : (s.tags || []);
        city = city || s.region || '';
      } else {
        var q = ((s.qualCategory || '') + (s.qualLevel || '')).trim();
        title = (s.name || s.title || '') + (q ? ' · ' + q : '');
        parts = ['资质招商', s.mode || '区域加盟'];
        chipsList = s.tags || [];
        city = city || s.region || '';
        if (s.regions && s.regions.length) {
          stats = statStrip([
            [s.branchCount || 0, '已加盟'],
            [s.annualProjects || 0, '年中标'],
            [(s.regions || []).filter(function (r) { return r.status !== 'full'; }).length, '区域空缺']
          ]);
        }
      }
    } else if (v === 'trade') {
      if (role === 'demand') {
        title = s.title || '';
        parts = ['建企买卖', '收购意向'];
        summary = (s.aiAnalysis && s.aiAnalysis.summary) || s.desc || '';
        var at = aiList(s, 3);
        chipsList = at.length ? at : (s.tags || []);
      } else {
        title = s.maskedName || s.title || '';
        parts = ['建企买卖', s.transferMethod || '股权转让'];
        chipsList = s.tags || [];
      }
    } else if (v === 'personnel') {
      title = s.title || '';
      if (s.jobType) parts.push(briefTag(s.jobType));
      if (s.hireCount) parts.push('招 ' + s.hireCount);
      chipsList = s.tags || [];
    } else if (v === 'talent') {
      title = s.title || '';
      if (s.expectedPosition) parts.push(s.expectedPosition);
      if (s.experience) parts.push(s.experience);
      var reg = s.registerStatus && typeof s.registerStatus === 'object' ? s.registerStatus.status : s.registerStatus;
      var ss = s.socialSecurity && typeof s.socialSecurity === 'object' ? s.socialSecurity.status : s.socialSecurity;
      chipsList = [briefTag(reg), briefTag(ss), briefTag(s.workArea), s.arrivalTime ? briefTag(s.arrivalTime) + '到岗' : ''];
    } else if (v === 'transportLike') {
      title = s.title || '';
      parts = ['运输', s.sub || s.subCate || '整车货运'];
      var tr = s.transport || {};
      if (role === 'supply' && tr.overview) {
        chipsList = [tr.overview.fleet, tr.overview.capacity, tr.overview.dispatch].filter(Boolean);
      } else {
        var ai2 = aiList(s, 3);
        chipsList = ai2.length ? ai2 : (s.tags || []);
      }
    } else if (v === 'agencyLike') {
      title = s.title || '';
      var sc = serviceCatsOf(s);
      /* 「服务商」本身不携带信息，meta 位改为具体服务类目，便于扫读 */
      parts = [sc[0] || s.cat || '服务商'];
      chipsList = sc.slice(1, 3).concat((s.tags || []).slice(0, 2));
    } else {
      title = s.title || s.name || '';
      var cat = s.cat || s.category || '';
      var sub = s.subCate || s.sub || s.subType || '';
      if (cat) parts.push(cat);
      if (sub) parts.push(sub);
      chipsList = s.tags || [];
    }

    var hb = head(s, ctx);
    var pub = publisherHtml(s, v);
    var top = (hb || pub)
      ? '<div class="hc-top">' + (hb ? '<div class="hc-badges">' + hb + '</div>' : '') + pub + '</div>'
      : '';
    var meta = metaLine(city, parts);
    var price = priceView(s, v, role);
    var row = '<div class="hc-row">' + (meta || '<div class="hc-meta"></div>') + (price || '') + '</div>';
    var roleCls = role === 'demand' ? ' is-demand' : (role === 'supply' ? ' is-supply' : '');
    var pending = s.status === 'pending_review' ? ' is-pending' : '';
    var ad = s._sponsored ? '<div class="sc-ad">广告</div>' : '';
    var qs = ctx.typeKey ? '&typeKey=' + encodeURIComponent(ctx.typeKey) : '';
    if (!qs && s.bizKey === 'trade') qs = '&typeKey=trade-supply';
    var href = (window.__ROOT__ || '') + window.__mpRel('pages/supply/detail.html?id=' + encodeURIComponent(s.id)) + qs;
    var svcFirst = v === 'agencyLike';
    /* noImage：纯文本简化卡，不渲染横幅封面与侧图缩略（发现列表页使用）；首页/服务广场/搜索态默认仍带图 */
    var noImage = !!opts.noImage;
    var banner = noImage ? '' : coverHtml(s);
    var layout = opts.layout || 'banner';
    var sideImg = '';
    if (!noImage) {
      if (layout === 'side') {
        /* 发现页：优先矩形封面 coverUrl1，其次水平封面 coverUrl，再走图文首图兜底 */
        sideImg = sideThumbHtml(pickSideImage(s, ['coverUrl1', 'coverUrl']));
      } else if (!banner) {
        /* 首页：无水平横幅时，矩形封面（或图文首图）走右图变体 */
        sideImg = sideThumbHtml(pickSideImage(s, ['coverUrl1']));
      }
    }
    var sideCls = sideImg ? ' hc-card--side' : '';
    var titleHtml = '<div class="jc-title hc-title">' + esc(title) + '</div>';
    var chipsHtml = chipRow(chipsList, svcFirst ? 3 : 4, svcFirst);
    var sumHtml = summary ? '<div class="hc-sum">' + esc(summary) + '</div>' : '';
    var inner;
    if (sideImg) {
      /* 侧图变体：顶部徽章行跨全宽；封面仅对齐标题两行 + meta 行右侧；统计/标签/摘要在封面下方跨全宽 */
      inner = top
        + '<div class="hc-main"><div class="hc-main-left">' + titleHtml + row + '</div>' + sideImg + '</div>'
        + stats + chipsHtml + sumHtml;
    } else {
      inner = top + titleHtml + row + banner + stats + chipsHtml + sumHtml;
    }
    return '<a href="' + href + '" class="job-card hc-card' + roleCls + pending + sideCls + '">' + ad + inner + '</a>';
  }

  function renderHome(list, opts) {
    return (list || []).map(function (s) {
      try {
        if (!s || typeof s !== 'object') return '';
        return homeCard(s, opts);
      } catch (e) {
        console.error('Cards.renderHome: single card render error, skipped', e, s);
        return '';
      }
    }).join('');
  }

  return { render: render, renderHome: renderHome, esc: esc };
})();

/* ===== 通用列表底部组件（List Footer）===== */
window.ListFooter = (function () {
  function esc(s) { return String(s == null ? '' : s); }

  function render(config) {
    var buttons = (config.buttons || []).map(function (b, i) {
      return '<button type="button" class="lf-btn lf-btn-' + (b.style || 'outline') + '" data-lf-btn="' + i + '">' + esc(b.text) + '</button>';
    }).join('');
    var html = '<div class="list-footer">' +
      (config.icon ? '<div class="lf-icon">' + config.icon + '</div>' : '') +
      (config.title ? '<div class="lf-title">' + esc(config.title) + '</div>' : '') +
      (config.desc ? '<div class="lf-desc">' + esc(config.desc) + '</div>' : '') +
      (buttons ? '<div class="lf-buttons">' + buttons + '</div>' : '') +
    '</div>';
    if (config.buttons && config.buttons.length) {
      setTimeout(function () {
        config.buttons.forEach(function (b, i) {
          var btn = document.querySelector('.list-footer [data-lf-btn="' + i + '"]');
          if (btn && b.onClick) btn.addEventListener('click', b.onClick);
        });
      }, 0);
    }
    return html;
  }

  return { render: render };
})();

/* ============================================================================
   跨 tab 数据变更桥接器：监听 storage 事件，派发同文档 CustomEvent
   使已监听 engchain:* 事件的页面自动获得跨 tab 重渲染能力
   ============================================================================ */
(function () {
  var KEY_TO_EVENT = {
    'engchain-mode': 'engchain:mode',
    'engchain-users': 'engchain:entry',
    'engchain-entry': 'engchain:entry',
    'engchain-auth': 'engchain:auth',
    'engchain-state': 'engchain:state',
    'engchain-balance': 'engchain:balance',
    'engchain-credits': 'engchain:credits',
    'engchain-favorites': 'engchain:favorite',
    'engchain-orders': 'engchain:orders',
    'engchain-supply': 'engchain:supply',
    'engchain-withdrawals': 'engchain:withdrawals',
    'engchain-messages': 'engchain:messages'
  };
  var debounceTimers = {};
  window.addEventListener('storage', function (e) {
    if (!e.key) return;
    /* 跨页面缓存失效：其他页面修改 localStorage 后，清除当前页面的内存缓存 */
    try { if (typeof window.invalidateAllStoreCaches === 'function') window.invalidateAllStoreCaches(); } catch (err) {}
    try { if (window.DataBus && typeof window.DataBus.invalidateCache === 'function') window.DataBus.invalidateCache(); } catch (err) {}
    var evtName = KEY_TO_EVENT[e.key];
    if (!evtName) return;
    /* 派发通用变更事件 */
    window.dispatchEvent(new CustomEvent('engchain:store-change', { detail: { key: e.key, newValue: e.newValue, oldValue: e.oldValue } }));
    /* 派发专用事件（100ms 防抖，避免连续 storage 事件导致重复渲染） */
    if (debounceTimers[evtName]) clearTimeout(debounceTimers[evtName]);
    debounceTimers[evtName] = setTimeout(function () {
      window.dispatchEvent(new CustomEvent(evtName, { detail: { source: 'storage', key: e.key } }));
    }, 100);
  });
})();

/* ============================================================================
   [E0-02 FIX] 封禁状态全局横幅：检测当前用户 banned 状态，注入顶部封禁横幅
   登录后自动检测，身份变化时重新检测
   ============================================================================ */
(function () {
  function isCurrentBanned() {
    try {
      if (window.DataBus && DataBus.current) {
        var u = DataBus.current();
        return !!(u && u.banned);
      }
    } catch (e) {}
    return false;
  }
  function injectBannedBanner() {
    if (!isCurrentBanned()) return;
    var phone = document.querySelector('.phone');
    if (!phone) return;
    if (phone.querySelector('.banned-banner')) return;
    var banner = document.createElement('div');
    banner.className = 'banned-banner';
    banner.style.cssText = 'position:relative;z-index:100;background:linear-gradient(135deg,#dc3545,#c0392b);color:#fff;padding:8px 16px;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:8px;';
    banner.innerHTML = '<span style="display:flex;align-items:center;gap:6px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>账号已封禁 · 资金已冻结</span><a href="banned.html" style="color:#fff;text-decoration:underline;font-size:11px;flex-shrink:0;">查看详情/申诉 ›</a>';
    /* 插入到 status-bar 之后、内容之前 */
    var sb = phone.querySelector('.status-bar');
    if (sb) sb.insertAdjacentElement('afterend', banner);
    else phone.insertBefore(banner, phone.firstChild);
  }
  function checkAndRedirect() {
    if (!isCurrentBanned()) return;
    /* 已在封禁页则不跳转 */
    if (location.pathname.indexOf('banned.html') >= 0) return;
    /* 登录页不跳转（让登录流程完成） */
    if (location.pathname.indexOf('login.html') >= 0) return;
    injectBannedBanner();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkAndRedirect);
  } else {
    checkAndRedirect();
  }
  window.addEventListener('engchain:auth', checkAndRedirect);
  window.addEventListener('engchain:state', checkAndRedirect);
  window.addEventListener('engchain:store-change', checkAndRedirect);
})();

/* ================= 窄视口 / Pura 侧边栏自动等比缩放（全局适配） =================
   两种场景统一处理：
   1. Pura 侧边栏模式（.phone.has-pura-sidebar）：侧边栏占 56px，内容区 .pura-content
      布局宽保持 390px（设计稿，内部不换行），transform:scale 视觉缩小到 334px 填满内容区；
      侧边栏保持原始大小不缩放。
   2. 无边栏窄视口（innerWidth < 390）：.phone 布局宽保持 390x844，transform:scale 缩小到视口。
   用 MutationObserver 监听 .phone 的 class 变化（侧边栏收起/展开/左右切换），实时重算。 */
(function () {
  var DESIGN_W = 390;
  var DESIGN_H = 844;
  var SIDEBAR_W = 56;

  var phone = null;
  var observer = null;
  var timer = null;

  function clearPhoneStyles(p) {
    p.style.maxWidth = '';
    p.style.maxHeight = '';
    p.style.width = '';
    p.style.height = '';
    p.style.transformOrigin = '';
    p.style.marginLeft = '';
    p.style.marginRight = '';
  }

  function clearContentStyles(c) {
    c.style.width = '';
    c.style.flex = '';
    c.style.transform = '';
    c.style.transformOrigin = '';
    c.style.height = '';
  }

  function apply() {
    phone = document.querySelector('.phone');
    var root = document.documentElement;
    if (!phone || !root) return;

    var content = phone.querySelector('.pura-content');
    var hasSidebar = phone.classList.contains('has-pura-sidebar');
    var sidebarCollapsed = phone.classList.contains('sidebar-collapsed');
    var sidebarRight = phone.classList.contains('sidebar-right');

    if (hasSidebar && content) {
      /* ---- 侧边栏模式：对 .pura-content 做等比缩放 ---- */
      clearPhoneStyles(phone);
      root.style.setProperty('--fit-scale', '1');

      var availableW = sidebarCollapsed ? DESIGN_W : (DESIGN_W - SIDEBAR_W);
      var scale = availableW / DESIGN_W;

      content.style.width = DESIGN_W + 'px';
      content.style.flex = 'none';
      content.style.transform = 'scale(' + scale.toFixed(4) + ')';
      content.style.transformOrigin = 'left top';
      /* 高度自适应：布局高 = 视口高 / scale，scale 后视觉高 = 视口高，填满无上下留白 */
      if (scale < 1) {
        content.style.height = (window.innerHeight / scale).toFixed(1) + 'px';
      } else {
        content.style.height = '';
      }
    } else {
      /* ---- 无边栏模式：对 .phone 做等比缩放 ---- */
      if (content) clearContentStyles(content);

      var vw = window.innerWidth || 0;
      var scale = vw ? Math.min(1, vw / DESIGN_W) : 1;

      if (scale < 1) {
        phone.style.maxWidth = 'none';
        phone.style.maxHeight = 'none';
        phone.style.width = DESIGN_W + 'px';
        phone.style.height = DESIGN_H + 'px';
        phone.style.transformOrigin = 'top center';
        phone.style.marginLeft = 'calc((100% - ' + DESIGN_W + 'px) / 2)';
        phone.style.marginRight = 'calc((100% - ' + DESIGN_W + 'px) / 2)';
        root.style.setProperty('--fit-scale', scale.toFixed(4));
      } else {
        clearPhoneStyles(phone);
        root.style.setProperty('--fit-scale', '1');
      }
    }
  }

  /* 监听 .phone 的 class 变化（侧边栏收起/展开/左右切换） */
  function observePhone() {
    if (observer) observer.disconnect();
    phone = document.querySelector('.phone');
    if (!phone) return;
    observer = new MutationObserver(function () {
      if (timer) clearTimeout(timer);
      timer = setTimeout(apply, 50);
    });
    observer.observe(phone, { attributes: true, attributeFilter: ['class'] });
  }

  function debounced() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(apply, 100);
  }

  function init() {
    apply();
    observePhone();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('resize', debounced);
  window.addEventListener('orientationchange', debounced);
})();

/* 动态加载营销活动卡片模块（所有引入 common.js 的页面通用） */
(function () {
  function loadPromoCards() {
    if (window.PromoCards) return;
    var root = window.__ROOT__ || '';
    var s = document.createElement('script');
    s.src = root + 'js/promo-cards.js?v=20261228b';
    s.async = true;
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadPromoCards);
  } else {
    loadPromoCards();
  }
})();
/* ============================================================================
   身份视觉徽章系统 IdBadge
   蓝V(建筑企业) / 金V(服务商) / 专属(合伙人) / 独立合伙人
   用法：IdBadge.render('construction', 'md') → HTML字符串
        IdBadge.html('bluev', '蓝V', 'lg') → 自定义
   ============================================================================ */
(function(){
  var ICONS = {
    /* V字盾牌 - 蓝V/金V通用 */
    vshield: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 1.2L2.5 3v4.8c0 3.2 2.3 5.6 5.5 6.5 3.2-.9 5.5-3.3 5.5-6.5V3L8 1.2z" fill="currentColor" opacity="0.28"/><path d="M5.2 6.2l2.3 3.2 2.3-3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    /* 皇冠 - 专属合伙人 */
    crown: '<svg viewBox="0 0 16 16" fill="none"><path d="M2.5 11.5l1.3-4.2L8 9l4.2-1.7 1.3 4.2h-11z" fill="currentColor"/><path d="M2.5 12.5h11v1a1 1 0 01-1 1h-9a1 1 0 01-1-1v-1z" fill="currentColor" opacity="0.65"/><circle cx="3.5" cy="5.5" r="1" fill="currentColor"/><circle cx="8" cy="4" r="1" fill="currentColor"/><circle cx="12.5" cy="5.5" r="1" fill="currentColor"/></svg>',
    /* 人物握手 - 独立合伙人 */
    partner: '<svg viewBox="0 0 16 16" fill="none"><circle cx="5.5" cy="4" r="2" fill="currentColor"/><circle cx="10.5" cy="4" r="2" fill="currentColor" opacity="0.7"/><path d="M2 13c0-2 1.5-3.5 3.5-3.5s3.5 1.5 3.5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/><path d="M14 13c0-2-1.5-3.5-3.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none" opacity="0.7"/></svg>'
  };

  var TYPE_MAP = {
    construction: { cls: 'bluev', text: '蓝V', icon: 'vshield' },
    agency:       { cls: 'goldv', text: '金V', icon: 'vshield' },
    province:     { cls: 'redv',  text: '红V', icon: 'vshield' },
    partner:      { cls: 'exclusive', text: '专属', icon: 'crown' },
    individual:   { cls: 'individual', text: '独立合伙人', icon: 'partner' }
  };

  function render(type, size) {
    var cfg = TYPE_MAP[type];
    if (!cfg) return '';
    var sizeCls = size && size !== 'md' ? ' id-badge-' + size : '';
    return '<span class="id-badge id-badge-' + cfg.cls + sizeCls + '">' +
      '<span class="id-badge-icon">' + ICONS[cfg.icon] + '</span>' +
      '<span class="id-badge-text">' + cfg.text + '</span>' +
    '</span>';
  }

  /* 自定义：传入class名、文字、图标名 */
  function html(cls, text, icon, size) {
    var sizeCls = size && size !== 'md' ? ' id-badge-' + size : '';
    var iconHtml = icon ? '<span class="id-badge-icon">' + (ICONS[icon] || icon) + '</span>' : '';
    return '<span class="id-badge id-badge-' + cls + sizeCls + '">' + iconHtml +
      '<span class="id-badge-text">' + text + '</span></span>';
  }

  /* [身份对齐 2026-12-05] 会员权益标签（VIP/SVIP）。
     权益标签与身份 V 分离：身份徽标在前，权益标签在后同行并列；个人买会员不变蓝V。
     tier: vip / svip；非会员返回空串。 */
  function memberTag(tier, size) {
    if (tier !== 'vip' && tier !== 'svip') return '';
    var sizeCls = size && size !== 'md' ? ' id-badge-' + size : '';
    var cls = tier === 'svip' ? 'member-tag-svip' : 'member-tag-vip';
    var text = tier === 'svip' ? 'SVIP' : 'VIP';
    return '<span class="id-badge member-tag ' + cls + sizeCls + '">' +
      '<span class="id-badge-text">' + text + '</span></span>';
  }

  /* [身份对齐 2026-12-05] 统一身份徽标收口：根据派生身份对象返回身份徽标串。
     优先级：省代红V > 企业蓝/金V（多资质并列）> 独立合伙人专属/独立合伙人；无V 不渲染。
     idy 为 deriveIdentity() 结果；返回 HTML 字符串。 */
  function identityBadges(idy) {
    if (!idy) return '';
    var out = [];
    /* 省代（含负责人/成员）红V + 文字角标 */
    if (idy.agent && idy.agent.active) {
      var roleText = idy.agentRole === 'staff' ? '省代成员' : '省代负责人';
      out.push(render('province') + '<span class="id-badge-role">' + roleText + '</span>');
      return out.join('');
    }
    var types = idy.entryTypes || [];
    if (idy.enterprise === 'resident') {
      if (types.indexOf('agency') >= 0) out.push(render('agency'));
      if (types.indexOf('construction') >= 0) out.push(render('construction'));
    }
    if (idy.partner && idy.identities && idy.identities.indexOf('partner') >= 0) {
      out.push(render('individual'));
    }
    return out.join('');
  }

  /* 组合徽标：身份徽标在前，会员权益标签在后。返回 { identity, member, html } */
  function badges(idy, size) {
    var identity = identityBadges(idy);
    var member = memberTag(idy && idy.memberTier, size);
    return { identity: identity, member: member, html: (identity + (member ? ' ' + member : '')) };
  }

  window.IdBadge = { render: render, html: html, ICONS: ICONS, TYPE_MAP: TYPE_MAP,
    memberTag: memberTag, identityBadges: identityBadges, badges: badges };
})();
/* ============================================================================
   入驻档位系统 EntryTier
   系统根据企业信息自动判断档位，非用户选择
   建筑企业：标准建企/成长建企/规模建企/龙头建企
   服务商：基础服务/专业服务/深度服务/尊享服务
   合伙人：初级合伙/中级合伙/高级合伙/战略合伙
   ============================================================================ */
(function(){
  var TIERS = {
    construction: [
      { level:1, name:'标准建企', desc:'基础入驻，资质齐全', color:'#5b9bd5' },
      { level:2, name:'成长建企', desc:'稳步发展，项目递增', color:'#3a82cc' },
      { level:3, name:'规模建企', desc:'规模运营，实力雄厚', color:'#1f66b8' },
      { level:4, name:'龙头建企', desc:'行业龙头，领军企业', color:'#0d4a96' }
    ],
    agency: [
      { level:1, name:'基础服务', desc:'基础发布，标准服务', color:'#E0C083' },
      { level:2, name:'专业服务', desc:'专业运营，稳定成交', color:'#c4a45c' },
      { level:3, name:'深度服务', desc:'深度服务，优先匹配', color:'#8A6A28' },
      { level:4, name:'尊享服务', desc:'专属顾问，定制方案', color:'#7A5C1E' }
    ],
    partner: [
      { level:1, name:'初级合伙', desc:'入门分销，基础权益', color:'#a78bfa' },
      { level:2, name:'中级合伙', desc:'稳定分销，进阶权益', color:'#8b5cf6' },
      { level:3, name:'高级合伙', desc:'核心贡献，高级权益', color:'#7c3aed' },
      { level:4, name:'战略合伙', desc:'战略共建，顶级权益', color:'#5b21b6' }
    ]
  };

  /* 获取企业统计数据（系统自动采集） */
  function getStats(type) {
    try {
      var u = (window.DataBus && DataBus.current) ? DataBus.current() : null;
      if (!u) return null;
      /* 建筑企业：从企业档案获取资质/项目/分公司数据 */
      if (type === 'construction') {
        var cid = u.companyId || u.enterpriseId;
        if (cid && window.MOCK && MOCK.companies) {
          var c = null;
          for (var i=0;i<MOCK.companies.length;i++){if(MOCK.companies[i].id===cid){c=MOCK.companies[i];break;}}
          if (c) return { qualLevel:c.qualLevel||'', annualProjects:c.annualProjects||0, branchCount:c.branchCount||0, capital:c.capital||'', years:c.years||0 };
        }
        /* 降级：从用户扩展字段读取 */
        if (u.enterprise) return u.enterprise;
      }
      /* 服务商/合伙人：从用户统计字段读取 */
      if (u.stats) return u.stats;
      if (u.agencyStats) return u.agencyStats;
      if (u.partnerStats) return u.partnerStats;
    } catch(e) {}
    return null;
  }

  /* 系统自动判断档位（非用户选择） */
  function evaluate(type) {
    var stats = getStats(type);
    if (type === 'construction') {
      if (stats) {
        if (stats.qualLevel === '特级') return 4;
        if (stats.qualLevel === '一级' || (stats.annualProjects >= 50 && stats.branchCount >= 10)) return 3;
        if (stats.qualLevel === '二级' || stats.annualProjects >= 20) return 2;
      }
      return 1;
    }
    if (type === 'agency') {
      if (stats) {
        if (stats.orderCount >= 50 && stats.rating >= 95) return 4;
        if (stats.orderCount >= 20 || stats.rating >= 90) return 3;
        if (stats.orderCount >= 10) return 2;
      }
      return 1;
    }
    if (type === 'partner') {
      if (stats) {
        if (stats.commission >= 50000 || stats.teamSize >= 20) return 4;
        if (stats.commission >= 20000 || stats.teamSize >= 10) return 3;
        if (stats.commission >= 5000 || stats.inviteCount >= 5) return 2;
      }
      return 1;
    }
    return 1;
  }

  /* 获取当前用户入驻类型+档位（系统自动判定） */
  function current() {
    try {
      var acc = (typeof entryAccess === 'function') ? entryAccess() : null;
      if (!acc || !acc.isResident) return null;
      var types = acc.types || [];
      var type = types[0] || 'construction';
      if (acc.isIndividualPartner) type = 'partner';
      return { type: type, level: evaluate(type) };
    } catch(e) {}
    return null;
  }

  function getTier(type, level) {
    var tiers = TIERS[type];
    if (!tiers) return null;
    return tiers[Math.max(0, Math.min(3, level - 1))];
  }

  /* 渲染档位徽章 */
  function render(type, level) {
    var t = getTier(type, level);
    if (!t) return '';
    return '<span class="et-tier-badge et-tier-l' + t.level + '" data-type="' + type + '">' +
      '<span class="et-tier-lv">档' + t.level + '</span>' +
      '<span class="et-tier-name">' + t.name + '</span>' +
    '</span>';
  }

  /* 渲染档位进度条（含距下一档提示） */
  function renderProgress(type, level) {
    var t = getTier(type, level);
    var next = getTier(type, level + 1);
    if (!t) return '';
    var pct = Math.round((level / 4) * 100);
    var hint = next ? getNextHint(type, level) : '已达最高档位';
    return '<div class="et-tier-progress">' +
      '<div class="etp-track"><div class="etp-fill" style="width:' + pct + '%;background:' + t.color + '"></div>' +
      '<span class="etp-labels"><span>档1</span><span>档2</span><span>档3</span><span>档4</span></span></div>' +
      '<div class="etp-info"><span class="etp-cur" style="color:' + t.color + '">' + t.name + '</span>' +
      '<span class="etp-hint">' + hint + '</span></div>' +
    '</div>';
  }

  function getNextHint(type, level) {
    var h = {
      construction: ['年项目≥20 或 二级资质','年项目≥50 或 一级资质','特级资质 或 年项目≥100','已达最高档位'],
      agency: ['成交订单≥10','成交订单≥20 或 好评率≥90%','成交订单≥50 且 好评率≥95%','已达最高档位'],
      partner: ['累计返佣≥5000 或 邀请≥5人','累计返佣≥20000 或 团队≥10人','累计返佣≥50000 或 团队≥20人','已达最高档位']
    };
    return (h[type] && h[type][level-1]) ? h[type][level-1] : '继续提升';
  }

  window.EntryTier = { TIERS:TIERS, evaluate:evaluate, current:current, getTier:getTier, render:render, renderProgress:renderProgress };
})();

/* ============================================================================
   全局「回到顶部」玻璃按钮（BackToTop）
   - 所有引入 common.js 的页面通用：手机壳 demo（.phone 内滚动）与桌面端（窗口滚动）自动适配
   - 样式与逻辑在 js/back-to-top.js（幂等，重复加载无害）
   ============================================================================ */
(function () {
  function loadBackToTop() {
    if (window.EngchainBackTop) return;
    /* 以 common.js 自身路径定位 js/ 目录，确保子目录页（pages/xx/、admin/）也能加载 */
    var src = '';
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      var s = scripts[i].src || '';
      if (s.indexOf('common.js') > -1) { src = s; break; }
    }
    var dir = '';
    if (src) {
      var idx = src.lastIndexOf('/');
      if (idx > -1) dir = src.slice(0, idx + 1);
    }
    if (!dir) dir = (window.__ROOT__ || '') + 'js/';
    var el = document.createElement('script');
    /* v1.1-M2-⑳ 进度环升级：追加版本参数避免旧缓存（与项目 ?v= 惯例一致） */
    el.src = dir + 'back-to-top.js?v=2026100310';
    el.async = true;
    document.head.appendChild(el);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadBackToTop);
  } else {
    loadBackToTop();
  }
})();


/* ============================================================================
   通用底部弹窗拖拽交互（drag handle 上下滑动关闭）
   用法：给底部弹窗加 .sheet-draggable 类，并在顶部加 <div class="sheet-drag-handle"></div>
   ============================================================================ */
(function () {
  function initDrag(sheet) {
    if (sheet._dragInit) return;
    sheet._dragInit = true;
    var handle = sheet.querySelector('.sheet-drag-handle');
    if (!handle) return;
    var startY = 0, currentY = 0, dragging = false;

    handle.addEventListener('touchstart', function (e) {
      dragging = true;
      startY = e.touches[0].clientY;
      currentY = startY;
      sheet.classList.add('sheet-dragging');
    }, { passive: true });

    handle.addEventListener('touchmove', function (e) {
      if (!dragging) return;
      currentY = e.touches[0].clientY;
      var dy = currentY - startY;
      if (dy > 0) {
        sheet.style.transform = 'translateY(' + dy + 'px)';
      }
    }, { passive: true });

    handle.addEventListener('touchend', function (e) {
      if (!dragging) return;
      dragging = false;
      sheet.classList.remove('sheet-dragging');
      var dy = e.changedTouches[0].clientY - startY;
      if (dy > 80) {
        // 下滑超过阈值，关闭弹窗
        var closeBtn = sheet.closest('.sheet-overlay, .modal-overlay, .report-modal, .filter-modal') || sheet.parentElement;
        if (closeBtn && closeBtn.classList.contains('show')) closeBtn.classList.remove('show');
        else if (sheet.classList.contains('show')) sheet.classList.remove('show');
        sheet.style.transform = '';
      } else {
        // 回弹
        sheet.style.transform = '';
      }
    }, { passive: true });

    // 点击 handle 也关闭（PC 端）
    handle.addEventListener('click', function () {
      var overlay = sheet.closest('.sheet-overlay, .modal-overlay, .report-modal, .filter-modal') || sheet.parentElement;
      if (overlay && overlay.classList.contains('show')) overlay.classList.remove('show');
    });
  }

  function initAll() {
    document.querySelectorAll('.sheet-draggable').forEach(initDrag);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  // 暴露给外部手动调用
  window.SheetDrag = { init: initDrag, initAll: initAll };

})();

/* ============================================================================
   [Tabbar 参数联动] preview.html 侧边栏「Tabbar 几何 / Tabbar 折射」面板
   通道：postMessage（跨源实时）+ localStorage（持久化 / storage 事件同源同步）
   作用：把参数写入 :root 的 --lg-* CSS 变量（liquid-dock.css 变量，
         Dock 高度/圆角/宽度/内边距/球间距/按压缩放 + 折射外扩/透镜折射/
         透镜内缩/透镜圆角/按下不透 即时生效）
   注意：只动 CSS 变量，不触碰 .app-nav-shell / .ai-orb-entry 位置逻辑。
   ============================================================================ */
(function () {
  var GROUPS = [
    { key: 'engchain-tabbar-cfg', type: 'engchain:tabbar-cfg',
      vars: { h: '--lg-h', r: '--lg-r', w: '--lg-w', padX: '--lg-pad-x', orbGap: '--lg-orb-gap', pressScale: '--lg-press-scale' } },
    { key: 'engchain-tabbar-refract', type: 'engchain:tabbar-refract',
      vars: { bleed: '--lg-bleed', lensBleed: '--lg-lens-bleed', lensInset: '--lg-lens-inset', lensR: '--lg-lens-r', pressBoost: '--lg-press-boost' } }
  ];
  function apply(cfg, vars) {
    if (!cfg) return;
    var root = document.documentElement;
    Object.keys(vars).forEach(function (k) {
      var v = Number(cfg[k]);
      if (isNaN(v)) return;
      root.style.setProperty(vars[k], k === 'pressScale' || k === 'pressBoost' ? String(v) : v + 'px');
    });
  }
  function load() {
    GROUPS.forEach(function (g) {
      try {
        var raw = localStorage.getItem(g.key);
        if (raw) apply(JSON.parse(raw), g.vars);
      } catch (e) {}
    });
  }
  window.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!d) return;
    GROUPS.forEach(function (g) { if (d.type === g.type) apply(d, g.vars); });
  });
  window.addEventListener('storage', function (e) {
    if (!e.key) return;
    GROUPS.forEach(function (g) {
      if (e.key === g.key) {
        try { apply(e.newValue ? JSON.parse(e.newValue) : null, g.vars); } catch (err) {}
      }
    });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();

/* ============================================================================
   图片加载全局兜底（P0-03）
   捕获阶段监听 <img> 的 error 事件（资源错误不冒泡，但会经过捕获阶段），
   统一替换为内联 SVG 占位图：弱网/断链/设备性能问题导致加载失败时，
   页面不再出现破图图标或空白，保持演示观感完整。
   - data-fb 防重复替换；data-origin-src 保留原地址供诊断。
   ============================================================================ */
(function () {
  'use strict';
  var FB_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">' +
    '<rect width="200" height="120" rx="12" fill="#f0ead9"/>' +
    '<g fill="none" stroke="#b3a381" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="58" y="34" width="84" height="56" rx="6"/>' +
    '<path d="M58 76l20-18 15 12 17-16 32 24"/>' +
    '<circle cx="86" cy="52" r="5.5"/>' +
    '</g></svg>');
  function onImgError(e) {
    var t = e && e.target;
    if (!t || t.tagName !== 'IMG') return;
    if (t.getAttribute('data-fb') === '1') return;
    if (t.src === FB_SVG) return;
    try { t.setAttribute('data-origin-src', t.currentSrc || t.src); } catch (err) {}
    t.setAttribute('data-fb', '1');
    t.src = FB_SVG;
  }
  document.addEventListener('error', onImgError, true);
})();

/* ============================================================================
   频道内搜索 ECSearch（2026-11-21）
   搜索不再走独立「搜索中心」页，改为各频道列表页就地搜索：
   - bind：绑定输入框，去抖 220ms，回车立即生效，清空/ESC 复位，URL ?q= 同步；
   - match：对列表项的所有字符串字段做归一化包含判断（空格分词，全部命中）；
   - query：读取 URL 上的 q，用于深链进入时直接落到搜索态。
   只做「过滤 + 反馈」，不做跨频道跳转；列表渲染仍由各页面自身负责。
   ============================================================================ */
window.ECSearch = (function () {
  'use strict';

  function norm(s) {
    return String(s == null ? '' : s).replace(/[\s\u3000]+/g, ' ').trim().toLowerCase();
  }

  /* 递归取字符串值，跳过内部字段（_xxx）与图片/头像字段，避免误命中文件名 */
  function collect(v, out, depth) {
    if (v == null || depth > 3) return;
    var t = typeof v;
    if (t === 'string' || t === 'number') {
      var s = String(v);
      if (s && s.length <= 200) out.push(s);
      return;
    }
    if (Array.isArray(v)) {
      for (var i = 0; i < v.length; i++) collect(v[i], out, depth + 1);
      return;
    }
    if (t === 'object') {
      for (var k in v) {
        if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
        if (k.charAt(0) === '_' || k === 'img' || k === 'icon' || k === 'avatar') continue;
        collect(v[k], out, depth + 1);
      }
    }
  }

  function textOf(item) {
    var out = [];
    collect(item, out, 0);
    return norm(out.join(' '));
  }

  function tokens(kw) {
    var n = norm(kw);
    return n ? n.split(' ').filter(Boolean) : [];
  }

  function match(item, kw) {
    var ts = tokens(kw);
    if (!ts.length) return true;
    var text = textOf(item);
    for (var i = 0; i < ts.length; i++) {
      if (text.indexOf(ts[i]) === -1) return false;
    }
    return true;
  }

  function query() {
    try { return norm(new URLSearchParams(location.search).get('q') || ''); } catch (e) { return ''; }
  }

  /* opts: { input, clear, initial, onQuery(kw), syncUrl } */
  function bind(opts) {
    opts = opts || {};
    var input = typeof opts.input === 'string' ? document.getElementById(opts.input) : opts.input;
    if (!input) return null;
    var clearBtn = typeof opts.clear === 'string' ? document.getElementById(opts.clear) : opts.clear;
    var timer = null;
    var last = norm(opts.initial || '');

    function syncUrl(kw) {
      if (!opts.syncUrl) return;
      try {
        var u = new URL(location.href);
        if (kw) u.searchParams.set('q', kw); else u.searchParams.delete('q');
        history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
      } catch (e) {}
    }

    function toggleClear() {
      if (clearBtn) clearBtn.classList.toggle('show', !!input.value);
    }

    function commit() {
      if (timer) { clearTimeout(timer); timer = null; }
      var kw = norm(input.value);
      toggleClear();
      if (kw === last) return;
      last = kw;
      syncUrl(kw);
      try { opts.onQuery && opts.onQuery(kw); } catch (e) {}
    }

    input.addEventListener('input', function () {
      toggleClear();
      if (timer) clearTimeout(timer);
      timer = setTimeout(commit, 220);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); input.blur(); }
      else if (e.key === 'Escape') { input.value = ''; commit(); }
    });
    if (clearBtn) {
      clearBtn.addEventListener('click', function (e) {
        e.preventDefault();
        input.value = '';
        commit();
        input.focus();
      });
    }

    if (opts.initial) {
      input.value = opts.initial;
      toggleClear();
    }

    return {
      input: input,
      value: function () { return norm(input.value); },
      set: function (v) { input.value = v || ''; commit(); },
      clear: function () { input.value = ''; commit(); },
      focus: function () {
        try {
          input.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (e) {}
        try { input.focus({ preventScroll: true }); } catch (e2) { input.focus(); }
      }
    };
  }

  return { match: match, textOf: textOf, tokens: tokens, bind: bind, query: query, norm: norm };
})();

/* ================= 扣款顺序（PayOrder）=================
   统一口径：
   1) 款项支持积分支付时，积分支付恒为第一且默认选中（积分优先于任何现金方式）；
   2) 其次为「支付方式」页设定的优先扣款方式（localStorage: engchain-pay-priority，默认 balance）；
   3) 其余方式按原顺序排在下方。
   变更优先项会派发 window 事件 'engchain:pay-priority'，供各支付弹层即时重排。 */
window.PayOrder = (function () {
  var KEY = 'engchain-pay-priority';
  var VALID = ['balance', 'wechat', 'alipay', 'corp'];
  var LABEL = { balance: '余额支付', wechat: '微信支付', alipay: '支付宝', corp: '对公转账', credit: '积分支付' };

  function get() {
    var v = '';
    try { v = localStorage.getItem(KEY) || ''; } catch (e) {}
    return VALID.indexOf(v) >= 0 ? v : 'balance';
  }
  function set(id) {
    if (VALID.indexOf(id) < 0) return false;
    try { localStorage.setItem(KEY, id); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('engchain:pay-priority', { detail: { id: id } })); } catch (e) {}
    return true;
  }
  /* methods: [{id|key, ...}]，返回同结构新数组（不改原数组） */
  function sort(methods) {
    var list = (methods || []).slice();
    var pid = get();
    var credit = [], pri = [], rest = [];
    list.forEach(function (m) {
      var id = m.id != null ? m.id : m.key;
      if (id === 'credit') credit.push(m);
      else if (id === pid) pri.push(m);
      else rest.push(m);
    });
    return credit.concat(pri, rest);
  }
  /* 默认选中的方式：积分（若支持且可用）→ 优先项 → 列表第一条 */
  function defaultId(methods, opts) {
    var o = opts || {};
    var list = methods || [];
    var hasCredit = list.some(function (m) { return (m.id != null ? m.id : m.key) === 'credit'; });
    if (hasCredit && o.creditOk !== false) return 'credit';
    var pid = get();
    var hit = list.filter(function (m) { return (m.id != null ? m.id : m.key) === pid; })[0];
    if (hit) return pid;
    var first = list[0];
    return first ? (first.id != null ? first.id : first.key) : '';
  }
  return { KEY: KEY, LABEL: LABEL, get: get, set: set, sort: sort, defaultId: defaultId };
})();

/* ================= 账号注销审核中 · 全局只读锁标记 =================
   pending / approved 状态下，给 body 挂 data-closing-lock，供各页面视觉置灰与守卫判断；
   游客、normal、rejected、closed 均不挂锁。事件驱动同步，避免跨页面残留。 */
(function () {
  function sync() {
    if (!document.body) return;
    var closing = !!(window.DataBus && typeof DataBus.isClosing === 'function' && DataBus.isClosing());
    var st = (window.UI && UI.state) ? UI.state.get() : {};
    var isGuest = st.loggedIn === false || st.status === 'guest';
    document.body.toggleAttribute('data-closing-lock', closing && !isGuest);
  }
  function boot() {
    sync();
    ['engchain:close', 'engchain:login', 'engchain:state', 'engchain:store-change'].forEach(function (ev) {
      window.addEventListener(ev, sync);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();