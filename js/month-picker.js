/* ============================================================================
   统一月份选择器（移动端底部弹层）
   —— 替代原生 <input type="month/date"> 的系统控件，沿用 demo 玻璃 sheet 骨架。
   依赖：common.js（UI.sheet / UI.closeSheet / UI.esc）。
   用法：
     MonthPicker.open({
       value: '2024-06',          // 可选，回显已有值（YYYY-MM / YYYY-MM-DD / YYYY.MM）
       title: '选择出生年月',      // 可选标题
       minYear: 1950, maxYear: 2036,
       onSelect: function (ym) {  // 确定回调，回传 'YYYY-MM'
         input.value = ym;
       }
     });
   网格范式参照城市选择器 .cs-grid/.cs-cell：3 列网格、选中主色浅底加粗。
   ============================================================================ */
window.MonthPicker = (function () {
  if (!window.UI) return null;

  var ENSURED = false;
  var MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

  function ensureCSS() {
    if (ENSURED || document.getElementById('mp-style')) return;
    var css =
      '.mp-field{cursor:pointer;}' +
      '.mp-field[readonly]{color:var(--text-1);}' +
      '.mp-field[readonly]::placeholder{color:var(--text-3);}' +
      '.mp-nav{display:flex;align-items:center;justify-content:space-between;padding:4px 2px 14px;}' +
      '.mp-nav-btn{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);background:var(--bg-card);color:var(--text-2);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s,transform .15s;}' +
      '.mp-nav-btn:active{background:var(--bg-card-2);transform:scale(.94);}' +
      '.mp-nav-btn svg{width:16px;height:16px;}' +
      '.mp-nav-year{font-size:16px;font-weight:700;color:var(--text-1);letter-spacing:.3px;}' +
      '.mp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;}' +
      '.mp-cell{height:42px;border-radius:10px;border:1px solid var(--line);background:var(--bg-card);font-size:13px;color:var(--text-1);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s,border-color .15s,color .15s;}' +
      '.mp-cell:active{background:var(--primary-soft);}' +
      '.mp-cell.is-cur{background:var(--primary-soft);border-color:var(--accent-line,var(--primary-dim));color:var(--primary-dim);font-weight:600;}' +
      '.mp-foot{display:flex;gap:10px;width:100%;}' +
      '.mp-foot .mp-btn{flex:1;height:44px;border-radius:11px;font-size:14px;font-weight:600;cursor:pointer;border:none;transition:opacity .15s,transform .15s;}' +
      '.mp-foot .mp-btn:active{transform:scale(.97);opacity:.88;}' +
      '.mp-btn.cancel{background:var(--bg-card-2);color:var(--text-2);}' +
      '.mp-btn.confirm{background:linear-gradient(180deg,#B08A3C,#8A6A28);color:#fff;}';
    var style = document.createElement('style');
    style.id = 'mp-style';
    style.textContent = css;
    document.head.appendChild(style);
    ENSURED = true;
  }

  function parseMonth(v) {
    if (!v) return null;
    var m = String(v).match(/(\d{4})[-/.](\d{1,2})/);
    if (!m) return null;
    return { year: parseInt(m[1], 10), month: parseInt(m[2], 10) };
  }

  function fmt(year, month) {
    return year + '-' + String(month).padStart(2, '0');
  }

  function open(opts) {
    opts = opts || {};
    ensureCSS();

    var now = new Date();
    var picked = parseMonth(opts.value);
    var selYear = picked ? picked.year : now.getFullYear();
    var selMonth = picked ? picked.month : now.getMonth() + 1;
    var minYear = opts.minYear || 1950;
    var maxYear = opts.maxYear || now.getFullYear() + 10;

    var sh = UI.sheet();
    sh.setText(opts.title || '选择月份');

    function renderGrid() {
      var body = sh.body();
      if (!body) return;
      var cells = MONTHS.map(function (label, i) {
        var m = i + 1;
        var cls = 'mp-cell' + (m === selMonth ? ' is-cur' : '');
        return '<button type="button" class="' + cls + '" data-month="' + m + '">' + label + '</button>';
      }).join('');
      body.innerHTML =
        '<div class="mp-nav">' +
          '<button type="button" class="mp-nav-btn" id="mp-prev" aria-label="上一年">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>' +
          '</button>' +
          '<div class="mp-nav-year">' + selYear + ' 年</div>' +
          '<button type="button" class="mp-nav-btn" id="mp-next" aria-label="下一年">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="mp-grid">' + cells + '</div>';

      body.querySelectorAll('.mp-cell').forEach(function (cell) {
        cell.addEventListener('click', function () {
          selMonth = parseInt(cell.getAttribute('data-month'), 10);
          body.querySelectorAll('.mp-cell').forEach(function (c) { c.classList.remove('is-cur'); });
          cell.classList.add('is-cur');
        });
      });
      var prev = document.getElementById('mp-prev');
      var next = document.getElementById('mp-next');
      if (prev) prev.addEventListener('click', function () { if (selYear > minYear) { selYear--; renderGrid(); } });
      if (next) next.addEventListener('click', function () { if (selYear < maxYear) { selYear++; renderGrid(); } });
    }

    renderGrid();

    /* 底部置底操作栏（data-static：不参与正文按钮提升扫描） */
    var foot = sh.querySelector('.sheet-foot');
    if (foot) {
      foot.setAttribute('data-static', '');
      foot.style.display = 'block';
      foot.innerHTML =
        '<div class="sheet-foot-inner">' +
          '<div class="mp-foot">' +
            '<button type="button" class="mp-btn cancel" id="mp-cancel">取消</button>' +
            '<button type="button" class="mp-btn confirm" id="mp-ok">确定</button>' +
          '</div>' +
        '</div>';
      document.getElementById('mp-cancel').addEventListener('click', function () { sh.close(); });
      document.getElementById('mp-ok').addEventListener('click', function () {
        if (typeof opts.onSelect === 'function') opts.onSelect(fmt(selYear, selMonth));
        sh.close();
      });
    }

    sh.show();
    return sh;
  }

  return { open: open };
})();
