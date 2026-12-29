/* admin-fa 壳脚本：菜单树渲染、addtabs 多标签、iframe 路由、菜单搜索（静态原型，不接真实鉴权） */
(function () {
  var MENU_URL = 'mock/menu.json';
  var state = { openGroups: {}, tabs: [], activeKey: null, currentRole: 'platform' };

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  async function loadMenu() {
    var res = await fetch(MENU_URL);
    return await res.json();
  }

  function renderMenu(menu) {
    var menuBox = document.getElementById('fa-menu');
    menuBox.innerHTML = '';
    menu.groups.forEach(function (g, gi) {
      var visible = g.children.filter(function (c) { return !c.roles || c.roles.indexOf(state.currentRole) >= 0; });
      if (!visible.length) return;
      var li = el('li');
      var group = el('div', 'menu-group');
      group.innerHTML = '<span class="fa-ico">' + g.icon + '</span><span class="g-label">' + g.title + '</span><span class="arrow">▶</span>';
      group.addEventListener('click', function () {
        state.openGroups[g.key] = !state.openGroups[g.key];
        li.classList.toggle('open', state.openGroups[g.key]);
      });
      var sub = el('ul', 'fa-submenu');
      visible.forEach(function (c) {
        var sLi = el('li');
        var a = el('a');
        a.href = c.url;
        a.dataset.key = c.key;
        a.innerHTML = '<span>' + c.title + '</span><span class="perm">' + (c.perm || '') + '</span>';
        a.addEventListener('click', function (ev) {
          ev.preventDefault();
          openPage(c);
        });
        sLi.appendChild(a);
        sub.appendChild(sLi);
      });
      li.appendChild(group);
      li.appendChild(sub);
      menuBox.appendChild(li);
      if (gi === 0 || state.openGroups[g.key]) { state.openGroups[g.key] = true; li.classList.add('open'); }
    });
  }

  function renderTabs() {
    var box = document.getElementById('fa-tabs');
    box.innerHTML = '';
    state.tabs.forEach(function (t) {
      var tab = el('div', 'fa-tab' + (t.key === state.activeKey ? ' active' : ''));
      tab.innerHTML = '<span>' + t.title + '</span><span class="close">×</span>';
      tab.addEventListener('click', function (ev) {
        if (ev.target.classList.contains('close')) { closeTab(t.key); } else { activateTab(t.key); }
      });
      box.appendChild(tab);
    });
  }

  function openPage(item) {
    if (!state.tabs.find(function (t) { return t.key === item.key; })) {
      state.tabs.push({ key: item.key, title: item.title, url: item.url });
    }
    state.activeKey = item.key;
    var frame = document.getElementById('fa-frame');
    frame.src = item.url;
    setBreadcrumb(item);
    highlightMenu(item.key);
    renderTabs();
  }

  function activateTab(key) {
    var t = state.tabs.find(function (x) { return x.key === key; });
    if (!t) return;
    state.activeKey = key;
    document.getElementById('fa-frame').src = t.url;
    highlightMenu(key);
    renderTabs();
  }

  function closeTab(key) {
    var idx = state.tabs.findIndex(function (x) { return x.key === key; });
    if (idx < 0) return;
    state.tabs.splice(idx, 1);
    if (state.activeKey === key) {
      var next = state.tabs[idx] || state.tabs[idx - 1];
      if (next) activateTab(next.key);
      else { state.activeKey = null; document.getElementById('fa-frame').src = 'about:blank'; var bc = document.getElementById('fa-breadcrumb'); if (bc) bc.innerHTML = '<li>首页</li>'; }
    }
    renderTabs();
  }

  function highlightMenu(key) {
    document.querySelectorAll('.fa-submenu a').forEach(function (a) {
      a.classList.toggle('active', a.dataset.key === key);
    });
  }

  function setBreadcrumb(item) {
    var bc = document.getElementById('fa-breadcrumb');
    var group = menuData.groups.find(function (g) { return g.children.some(function (c) { return c.key === item.key; }); });
    bc.innerHTML = '<li>首页</li>' + (group ? '<li>' + group.title + '</li>' : '') + '<li class="cur">' + item.title + '</li>';
  }

  var menuData = { groups: [] };

  function bindSearch() {
    var input = document.getElementById('fa-menu-search');
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      document.querySelectorAll('.fa-menu > li').forEach(function (li) {
        var match = false;
        li.querySelectorAll('.fa-submenu a').forEach(function (a) {
          var ok = !q || a.textContent.toLowerCase().indexOf(q) >= 0;
          a.style.display = ok ? '' : 'none';
          if (ok) match = true;
        });
        li.style.display = (!q || match) ? '' : 'none';
        if (q) li.classList.add('open');
      });
    });
  }

  function bindSidebarToggle() {
    var toggle = document.querySelector('.fa-toggle');
    var wrapper = document.querySelector('.fa-wrapper');
    if (!toggle || !wrapper) return;
    toggle.addEventListener('click', function () {
      wrapper.classList.toggle('collapsed');
    });
  }

  function bindRoleSwitch() {
    var sw = document.getElementById('fa-role-switch');
    if (!sw) return;
    sw.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.currentRole = b.dataset.role;
        window.FA_ROLE = state.currentRole;
        sw.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
        // 静态原型：角色可见范围按 roles 过滤菜单；数据范围投影在看板页内完成
        document.getElementById('fa-role-name').textContent = b.textContent;
        renderMenu(menuData);
      });
    });
  }

  async function init() {
    menuData = await loadMenu();
    window.FA_ROLE = state.currentRole;
    renderMenu(menuData);
    bindSearch();
    bindSidebarToggle();
    bindRoleSwitch();
    // 默认打开第一个业务页
    var first = menuData.groups[0] && menuData.groups[0].children[0];
    if (first) openPage(first);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
