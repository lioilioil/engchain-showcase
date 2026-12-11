/* ============================================================================
   G6 全局弱网 / 断网提示组件 · 原型 Mock
   - 监听 online/offline；URL 参数 ?net=offline 可强制演示离线态（验收用）。
   - 离线：顶部提示条 + 重试/关闭；body 挂 data-offline，暴露 isOffline() 供写操作判断。
   - 恢复：成功短条自动消失；不强制刷新当前页，已失败的写操作由用户主动重试。
   - 不接真实网络监测服务；样式见 css/network-banner.css。
   ============================================================================ */
(function () {
  if (window.EngchainNetworkBanner) return;

  var banner = null;
  var recoveredTimer = null;

  var ICON_OFFLINE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"/><circle cx="12" cy="16.5" r="1.1" fill="currentColor" stroke="none"/><path d="M10.3 3.8 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/></svg>';
  var ICON_RECOVERED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.3 6.3l5.4 5.4M11.7 6.3l-5.4 5.4"/></svg>';

  function forcedOffline() {
    try { return new URLSearchParams(location.search).get('net') === 'offline'; }
    catch (e) { return false; }
  }

  function isOffline() {
    if (forcedOffline()) return true;
    return navigator.onLine === false;
  }

  function host() {
    return document.querySelector('.phone') || document.body;
  }

  function build() {
    if (banner) return banner;
    banner = document.createElement('div');
    banner.className = 'nb-banner nb-offline';
    banner.setAttribute('role', 'status');
    banner.innerHTML =
      '<span class="nb-ic" data-ic></span>' +
      '<span class="nb-body"><span class="nb-t" data-t></span><span class="nb-d" data-d></span></span>' +
      '<span class="nb-act">' +
        '<button class="nb-btn" type="button" data-act="retry">重试</button>' +
        '<button class="nb-close" type="button" data-act="close" aria-label="关闭">' + ICON_CLOSE + '</button>' +
      '</span>';
    /* 插入锚点：状态栏保持最顶，弱网条紧随状态栏之后；无状态栏则置于容器首位。 */
    var bar = host().querySelector('.status-bar');
    if (bar) bar.insertAdjacentElement('afterend', banner);
    else host().insertAdjacentElement('afterbegin', banner);
    banner.querySelector('[data-act="retry"]').addEventListener('click', retry);
    banner.querySelector('[data-act="close"]').addEventListener('click', function () { banner.style.display = 'none'; });
    return banner;
  }

  function setContent(kind, title, desc) {
    var b = build();
    b.classList.toggle('nb-recovered', kind === 'recovered');
    b.classList.toggle('nb-offline', kind === 'offline');
    b.querySelector('[data-ic]').innerHTML = kind === 'recovered' ? ICON_RECOVERED : ICON_OFFLINE;
    b.querySelector('[data-t]').textContent = title;
    b.querySelector('[data-d]').textContent = desc;
    b.style.display = 'flex';
  }

  function showOffline() {
    setContent('offline', '网络已断开', '请检查网络设置，浏览可继续；提交、办理等操作需恢复后进行。');
  }

  function showRecovered() {
    setContent('recovered', '网络已恢复', '之前未提交的操作，可重新尝试。');
    clearTimeout(recoveredTimer);
    recoveredTimer = setTimeout(function () { if (banner) banner.style.display = 'none'; }, 2400);
  }

  function retry() {
    if (isOffline()) {
      if (window.UI && typeof UI.toast === 'function') UI.toast('网络仍未连接，请稍后重试', 'warn');
      return;
    }
    location.reload();
  }

  function apply() {
    var off = isOffline();
    if (off) document.body.setAttribute('data-offline', '1');
    else document.body.removeAttribute('data-offline');
    if (off) showOffline();
    else if (banner) banner.style.display = 'none';
  }

  function init() {
    apply();
    window.addEventListener('online', function () {
      apply();
      if (!isOffline()) showRecovered();
    });
    window.addEventListener('offline', apply);
  }

  window.EngchainNetworkBanner = { init: init, isOffline: isOffline };
})();
