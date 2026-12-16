/* ============================================================================
   工程链 ENGCHAIN — 前端转化埋点 Track（P0-6 · 仅前端 console + 本地计数，无后端看板）
   ----------------------------------------------------------------------------
   · 目的：为后续注册漏斗留口径（曝光 → 点击 → 登录/注册成功 → 回流重试）；
   · 本期不建后端报表、不上报服务器，仅 console.info 打印 + localStorage 本地累计；
   · 事件口径：
       gate_impress    登录引导弹窗 / 底部引导条曝光
       gate_click      点「登录 / 注册」主按钮
       login_success   登录成功（老号命中 / 演示回退 / 一键登录）
       register_success 新号注册成功（验证码新号落表）
       back_retry      登录成功按 redirect 回流来源页
   · 容错：localStorage / console 不可用时静默，不影响业务。
   依赖：无。
   ============================================================================ */
(function (w) {
  'use strict';

  var KEY = 'engchain-track';
  var MAX_LOG = 200;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 静默 */ }
  }

  /* 记录一次事件：累计计数 + 最近时间戳 + 环形日志（上限 MAX_LOG） */
  function event(name, payload) {
    var d = load();
    d.count = d.count || {};
    d.count[name] = (d.count[name] || 0) + 1;
    d.last = d.last || {};
    d.last[name] = Date.now();
    d.log = d.log || [];
    d.log.push({ n: name, t: Date.now(), p: payload || {} });
    if (d.log.length > MAX_LOG) d.log = d.log.slice(-MAX_LOG);
    save(d);
    try {
      console.info('%c[track]%c ' + name, 'color:#2563eb;font-weight:700', 'color:#777', payload || {});
    } catch (e) { /* 静默 */ }
  }

  /* 读取全部本地计数 / 日志，便于控制台排查（Track.stats()） */
  function stats() { return load(); }

  w.Track = { event: event, stats: stats };
})(window);
