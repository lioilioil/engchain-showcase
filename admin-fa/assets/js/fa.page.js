/* admin-fa 页面通用脚本：轻量表格、抽屉、toast、手机号掩码、状态标签（静态原型） */
window.FA = (function () {
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  function maskPhone(mobile) {
    if (!mobile) return '—';
    var s = String(mobile).replace(/\s+/g, '');
    if (s.length < 7) return s;
    return s.slice(0, 3) + '****' + s.slice(-4);
  }

  function toast(msg, type) {
    var t = el('div', 'fa-toast');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:300;background:#333f4b;color:#fff;padding:9px 16px;border-radius:4px;font-size:12.5px;box-shadow:0 4px 12px rgba(0,0,0,.2)';
    if (type === 'success') t.style.background = '#2e8b57';
    if (type === 'warning') t.style.background = '#e0a23c';
    if (type === 'danger') t.style.background = '#d9534f';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  var STATUS_BADGE = {
    approved: ['已通过', 'success'], pending: ['待审核', 'warning'], rejected: ['已驳回', 'danger'], draft: ['草稿', 'default'],
    normal: ['正常', 'success'], hidden: ['隐藏', 'default'],
    sent: ['已发送', 'success'], scheduled: ['定时发送', 'warning']
  };

  function badge(code, map) {
    map = map || STATUS_BADGE;
    var it = map[code];
    var label, type;
    if (Array.isArray(it)) { label = it[0]; type = it[1]; }
    else if (typeof it === 'string') { label = it; type = 'default'; }
    else if (it && typeof it === 'object') { label = it.label; type = it.type || 'default'; }
    else { label = code; type = 'default'; }
    return '<span class="badge badge-' + type + '">' + label + '</span>';
  }

  function fmt(row, col) {
    if (col.formatter) return col.formatter(row);
    var v = row[col.prop];
    return v === undefined || v === null || v === '' ? '—' : v;
  }

  /**
   * 渲染轻量表格
   * opts: { el, columns, data, rowKey, pageSize(>0 启用本地切片分页), emptyText,
   *         emptyAction:{label,onClick}, actions:[{label,action,hide?(row)}],
   *         onAction(action,row), onRow(row) }
   */
  function table(opts) {
    var box = typeof opts.el === 'string' ? document.querySelector(opts.el) : opts.el;
    if (!box) return;
    var size = opts.pageSize || 10;
    var all = opts.data || [];
    var rowKey = opts.rowKey || 'id';
    var pages = size > 0 ? Math.max(1, Math.ceil(all.length / size)) : 1;
    var page = box._faPage || 1;
    if (page > pages) page = pages;
    if (!box._faSelected) box._faSelected = {};
    var selected = box._faSelected;

    function selectedRows() { return all.filter(function (r) { return selected[r[rowKey]]; }); }

    function render() {
      box.innerHTML = '';
      var wrap = el('div', 'table-wrap');
      var tbl = el('table', 'table');
      var thead = el('thead');
      var hr = el('tr');
      if (opts.selectable) {
        var thChk = el('th', '', '');
        thChk.style.width = '36px';
        var headChk = el('input');
        headChk.type = 'checkbox';
        headChk.addEventListener('change', function () {
          var view = size > 0 ? all.slice((page - 1) * size, page * size) : all;
          view.forEach(function (r) { selected[r[rowKey]] = headChk.checked; });
          render();
          if (opts.onSelectionChange) opts.onSelectionChange(selectedRows(), all);
        });
        thChk.appendChild(headChk);
        hr.appendChild(thChk);
      }
      opts.columns.forEach(function (c) {
        var th = el('th');
        th.textContent = c.label;
        if (c.width) th.style.width = c.width;
        hr.appendChild(th);
      });
      if (opts.actions && opts.actions.length) hr.appendChild(el('th', '', '操作'));
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      var view = size > 0 ? all.slice((page - 1) * size, page * size) : all;
      var noData = all.length === 0;
      var filteredOut = !noData && opts.filteredOut;
      if (noData || !view.length) {
        var tr = el('tr');
        var td = el('td', 'empty');
        td.colSpan = opts.columns.length + (opts.actions ? 1 : 0) + (opts.selectable ? 1 : 0);
        var emptyText = filteredOut ? (opts.emptyFilterText || '暂无符合条件的数据，试试调整筛选条件') : (opts.emptyText || '暂无业务数据');
        td.innerHTML = '<div class="empty">' + emptyText + '</div>';
        var guide = noData ? opts.emptyGuide : opts.emptyAction;
        if (guide) {
          var btn = el('button', 'btn btn-sm ' + (noData ? 'btn-primary' : ''));
          btn.textContent = guide.label;
          btn.addEventListener('click', function () { if (guide.onClick) guide.onClick(); });
          td.appendChild(btn);
        }
        tr.appendChild(td);
        tbody.appendChild(tr);
      } else {
        view.forEach(function (row) {
          var tr = el('tr');
          if (opts.selectable) {
            var tdChk = el('td');
            var chk = el('input');
            chk.type = 'checkbox';
            chk.checked = !!selected[row[rowKey]];
            chk.addEventListener('change', function () {
              if (chk.checked) selected[row[rowKey]] = true; else delete selected[row[rowKey]];
              if (opts.onSelectionChange) opts.onSelectionChange(selectedRows(), all);
            });
            tdChk.appendChild(chk);
            tr.appendChild(tdChk);
          }
          opts.columns.forEach(function (c) {
            var td = el('td');
            td.innerHTML = fmt(row, c);
            tr.appendChild(td);
          });
          if (opts.actions && opts.actions.length) {
            var tdOp = el('td', 'operate');
            opts.actions.forEach(function (a) {
              if (a.hide && a.hide(row)) return;
              var link = el('a');
              link.textContent = a.label;
              link.addEventListener('click', function (ev) {
                ev.stopPropagation();
                if (opts.onAction) opts.onAction(a.action, row);
              });
              tdOp.appendChild(link);
            });
            tr.appendChild(tdOp);
          }
          if (opts.onRow) tr.addEventListener('click', function () { opts.onRow(row); });
          tbody.appendChild(tr);
        });
      }
      tbl.appendChild(tbody);
      wrap.appendChild(tbl);
      box.appendChild(wrap);

      if (size > 0 && all.length > size) {
        var pagerBox = el('div', 'pager');
        box.appendChild(pagerBox);
        pager({ el: pagerBox, total: all.length, page: page, pageSize: size, onChange: function (n) {
          box._faPage = n; page = n; render();
        } });
      }
    }
    render();
    if (opts.onSelectionChange) opts.onSelectionChange(selectedRows(), all);
  }

  /** 抽屉：fields: [{label, prop, formatter, full}] */
  function drawer(opts) {
    var mask = document.getElementById('fa-drawer-mask');
    var panel = document.getElementById('fa-drawer');
    if (!mask || !panel) return;
    document.getElementById('fa-drawer-title').textContent = opts.title || '详情';
    var body = document.getElementById('fa-drawer-body');
    body.innerHTML = '';
    var grid = el('div', 'field-grid');
    opts.fields.forEach(function (f) {
      var val = f.formatter ? f.formatter(opts.row) : (opts.row[f.prop] === undefined ? '—' : opts.row[f.prop]);
      var d = el('div', 'field' + (f.full ? ' full' : ''));
      d.innerHTML = '<div class="fl">' + f.label + '</div><div class="fv">' + (val === '' || val === undefined ? '—' : val) + '</div>';
      grid.appendChild(d);
    });
    body.appendChild(grid);
    if (opts.extra) opts.extra(body, opts.row);
    mask.classList.add('show');
    panel.classList.add('show');
    mask.onclick = close;
    panel.querySelector('.fa-drawer-close').onclick = close;
    function close() { mask.classList.remove('show'); panel.classList.remove('show'); }
  }

  function closeDrawer() {
    var mask = document.getElementById('fa-drawer-mask');
    var panel = document.getElementById('fa-drawer');
    if (mask) mask.classList.remove('show');
    if (panel) panel.classList.remove('show');
  }

  /* ============ 居中弹窗（Layer 风格） ============ */
  /**
   * FA.modal(opts)
   * opts: { title, content(html 字符串或 DOM), confirmText, cancelText, showCancel,
   *         danger, width, onConfirm(close), onCancel() }
   * 返回 close()
   */
  function modal(opts) {
    opts = opts || {};
    var mask = el('div', 'fa-modal-mask');
    var box = el('div', 'fa-modal');
    if (opts.width) box.style.width = opts.width + 'px';

    var head = el('div', 'fa-modal-head');
    head.innerHTML = '<span class="t"></span>';
    head.querySelector('.t').textContent = opts.title || '提示';
    var closeBtn = el('button', 'fa-modal-close');
    closeBtn.textContent = '×';
    head.appendChild(closeBtn);

    var body = el('div', 'fa-modal-body');
    if (typeof opts.content === 'string') body.innerHTML = opts.content;
    else if (opts.content) body.appendChild(opts.content);

    var foot = el('div', 'fa-modal-foot');
    var cancelBtn = null;
    if (opts.showCancel !== false) {
      cancelBtn = el('button', 'btn');
      cancelBtn.textContent = opts.cancelText || '取消';
      foot.appendChild(cancelBtn);
    }
    var confirmBtn = el('button', 'btn' + (opts.danger ? ' btn-danger' : ' btn-primary'));
    confirmBtn.textContent = opts.confirmText || '确定';
    foot.appendChild(confirmBtn);

    box.appendChild(head);
    box.appendChild(body);
    if (opts.showCancel !== false) box.appendChild(foot);
    mask.appendChild(box);
    document.body.appendChild(mask);

    function close() { if (mask.parentNode) mask.parentNode.removeChild(mask); }
    confirmBtn.addEventListener('click', function () {
      if (opts.onConfirm) opts.onConfirm(close); else close();
    });
    if (cancelBtn) cancelBtn.addEventListener('click', function () { if (opts.onCancel) opts.onCancel(); close(); });
    closeBtn.addEventListener('click', function () { if (opts.onCancel) opts.onCancel(); close(); });
    mask.addEventListener('mousedown', function (ev) { if (ev.target === mask) { if (opts.onCancel) opts.onCancel(); close(); } });
    return close;
  }

  /* ============ 分页控件 ============ */
  /**
   * FA.pager(opts)：{ el, total, page, pageSize, onChange }
   */
  function pager(opts) {
    var box = typeof opts.el === 'string' ? document.querySelector(opts.el) : opts.el;
    if (!box) return;
    var total = opts.total || 0;
    var page = opts.page || 1;
    var size = opts.pageSize || 10;
    var pages = Math.max(1, Math.ceil(total / size));
    if (page > pages) page = pages;
    box.innerHTML = '';

    var left = el('span', 'pager-total');
    left.textContent = '共 ' + total + ' 条';
    box.appendChild(left);

    var nav = el('div', 'pager-nav');
    var prev = el('button', 'btn btn-sm pager-btn');
    prev.innerHTML = '‹';
    prev.disabled = page <= 1;
    prev.addEventListener('click', function () { if (page > 1 && opts.onChange) opts.onChange(page - 1); });
    nav.appendChild(prev);

    var win = 2;
    var start = Math.max(1, page - win);
    var end = Math.min(pages, page + win);
    if (start > 1) nav.appendChild(pageNum(1, page, opts.onChange));
    if (start > 2) nav.appendChild(el('span', 'pager-ellipsis', '…'));
    for (var i = start; i <= end; i++) nav.appendChild(pageNum(i, page, opts.onChange));
    if (end < pages - 1) nav.appendChild(el('span', 'pager-ellipsis', '…'));
    if (end < pages) nav.appendChild(pageNum(pages, page, opts.onChange));

    var next = el('button', 'btn btn-sm pager-btn');
    next.innerHTML = '›';
    next.disabled = page >= pages;
    next.addEventListener('click', function () { if (page < pages && opts.onChange) opts.onChange(page + 1); });
    nav.appendChild(next);
    box.appendChild(nav);

    function pageNum(n, cur, cb) {
      var b = el('button', 'btn btn-sm pager-num' + (n === cur ? ' active' : ''));
      b.textContent = n;
      b.addEventListener('click', function () { if (cb) cb(n); });
      return b;
    }
  }

  /* ============ 信用分 / 评分条 ============ */
  /** score 0–100；无评价返回占位 */
  function scoreBar(score) {
    if (score === null || score === undefined) return '<span class="badge badge-default">暂无评价</span>';
    var v = Math.max(0, Math.min(100, Number(score)));
    var color = v >= 85 ? 'success' : v >= 75 ? 'primary' : v >= 65 ? 'warning' : 'danger';
    return '<span class="score-wrap"><span class="score-bar"><i class="score-' + color + '" style="width:' + v + '%"></i></span><span class="score-num">' + v + '</span></span>';
  }

  /** avg 0–5 五维星评；无打分返回占位 */
  function stars(avg) {
    if (avg === null || avg === undefined) return '<span class="badge badge-default">未评分</span>';
    var full = Math.floor(avg);
    var half = avg - full >= 0.5;
    var html = '<span class="stars">';
    for (var i = 1; i <= 5; i++) {
      if (i <= full) html += '<i class="star on">★</i>';
      else if (i === full + 1 && half) html += '<i class="star half">★</i>';
      else html += '<i class="star">☆</i>';
    }
    html += '<span class="stars-avg">' + Number(avg).toFixed(1) + '</span></span>';
    return html;
  }

  /* ============ 骨架 / 加载态 ============ */
  function skeleton(box, rows) {
    box = typeof box === 'string' ? document.querySelector(box) : box;
    if (!box) return;
    rows = rows || 5;
    var html = '<div class="skeleton">';
    for (var i = 0; i < rows; i++) html += '<div class="sk-row"><span class="sk-line w40"></span><span class="sk-line w25"></span><span class="sk-line w30"></span></div>';
    html += '</div>';
    box.innerHTML = html;
  }

  /** 读取 mock JSON */
  async function load(url) {
    var res = await fetch(url);
    return await res.json();
  }

  /** 读取 mock JSON，失败时在容器内渲染错误兜底 + 重试 */
  async function loadSafe(url, box, onError) {
    var target = typeof box === 'string' ? document.querySelector(box) : box;
    try {
      return await load(url);
    } catch (err) {
      if (target) {
        target.innerHTML = '<div class="empty"><div style="margin-bottom:10px">数据加载失败（Mock 演示）</div></div>';
        var rb = el('button', 'btn btn-sm');
        rb.textContent = '重试';
        rb.addEventListener('click', function () { location.reload(); });
        target.appendChild(rb);
      }
      if (onError) onError(err);
      return null;
    }
  }

  /** 读取当前 URL 查询参数 */
  function params() {
    return new URLSearchParams(location.search);
  }

  /** 无权限只读兜底块（G9-3）：box 容器，opts { title, desc } */
  function permBlock(box, opts) {
    var target = typeof box === 'string' ? document.querySelector(box) : box;
    if (!target) return;
    opts = opts || {};
    target.innerHTML =
      '<div class="perm-block">' +
        '<div class="perm-code">403</div>' +
        '<div class="perm-title">' + (opts.title || '当前角色无访问权限') + '</div>' +
        '<div class="perm-desc">' + (opts.desc || '该节点为受限功能，本视图仅作只读兜底展示；如需操作请切换对应角色（静态原型，不做真实鉴权）。') + '</div>' +
      '</div>';
  }

  /** 读取壳当前角色（iframe 内同源访问 parent） */
  function currentRole() {
    try { return (window.parent && window.parent.FA_ROLE) || window.FA_ROLE || 'platform'; }
    catch (e) { return 'platform'; }
  }
  function isSuper() { return currentRole() === 'super'; }

  /** 超管专属页防御：非超管在容器内渲染兜底块，返回 true 表示已拦截 */
  function requireSuper(box, opts) {
    if (isSuper()) return false;
    permBlock(box, opts || { title: '该配置仅超管可操作', desc: '当前角色无此节点权限，本视图仅作只读兜底展示；切换为超管角色后可见完整配置（静态原型，不做真实鉴权）。' });
    return true;
  }

  function csvCell(s) {
    s = (s === undefined || s === null) ? '' : String(s);
    s = s.replace(/"/g, '""');
    return /[",\r\n]/.test(s) ? '"' + s + '"' : s;
  }

  /** 导出当前行为 CSV（前端生成，带 BOM 防中文乱码）；columns: [{prop,label}] */
  function exportCsv(filename, rows, columns) {
    if (!rows || !rows.length) { toast('当前没有可导出的数据', 'warning'); return; }
    var head = columns.map(function (c) { return csvCell(c.label); }).join(',');
    var lines = rows.map(function (r) {
      return columns.map(function (c) {
        var v = r[c.prop];
        return csvCell(v === undefined || v === null ? '' : v);
      }).join(',');
    });
    var csv = '﻿' + [head].concat(lines).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = el('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
    toast('已导出 ' + rows.length + ' 条记录（演示文件）', 'success');
  }

  /** 抽屉内下钻明细小列表：items 行数组，cols [{prop,label,formatter}] */
  function drawerList(body, title, items, cols) {
    var wrap = el('div', 'field full');
    var head = el('div', 'fl');
    head.textContent = title;
    wrap.appendChild(head);
    if (!items || !items.length) {
      var empty = el('div', 'fv');
      empty.style.cssText = 'color:#7c8a97;margin-top:4px';
      empty.textContent = '暂无明细';
      wrap.appendChild(empty);
      body.appendChild(wrap);
      return;
    }
    var list = el('div', 'drill-list');
    items.forEach(function (it) {
      var row = el('div', 'drill-row');
      cols.forEach(function (c) {
        var v = c.formatter ? c.formatter(it) : (it[c.prop] === undefined || it[c.prop] === null ? '—' : it[c.prop]);
        row.insertAdjacentHTML('beforeend', '<div class="drill-col">' + v + '</div>');
      });
      list.appendChild(row);
    });
    wrap.appendChild(list);
    body.appendChild(wrap);
  }

  return { table: table, drawer: drawer, closeDrawer: closeDrawer, toast: toast, maskPhone: maskPhone, badge: badge, load: load,
    modal: modal, pager: pager, scoreBar: scoreBar, stars: stars, skeleton: skeleton,
    loadSafe: loadSafe, params: params, permBlock: permBlock, currentRole: currentRole, isSuper: isSuper,
    requireSuper: requireSuper, exportCsv: exportCsv, drawerList: drawerList };
})();
