/* ══════════════════════════════════════════════════════════
   js/pay-password.js —— 支付密码（交易密码）账本 + 支付闸门 + 6 位密码键盘组件
   适用范围：仅「现金余额(balance)」「积分余额(credit)」站内支付前置核验；
             微信支付 / 支付宝 / 对公转账走外部通道自有验证，本闸门不拦截。
   依赖：common.js（UI.sheet / UI.dialog / UI.toast）；无其他强依赖。
   存储键：engchain-pay-pwd
   ⚠️ 原型说明：本文件内的 hash 仅为 demo 占位散列，不具备安全强度；
      生产化必须替换为服务端加盐 KDF（SHA-256 / Argon2），加密存储，禁止明文落库，
      校验在服务端完成，前端只提交口令与校验结果。
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var KEY = 'engchain-pay-pwd';
  var PWD_LEN = 6;        // 6 位纯数字交易密码
  var MAX_FAIL = 5;       // 连续失败上限
  var LOCK_MS = 5 * 60 * 1000; // 达上限后临时锁定 5 分钟

  /* ---------- 样式注入（幂等，沿用 app.css 设计令牌） ---------- */
  function injectStyle() {
    if (document.getElementById('pp-style')) return;
    var st = document.createElement('style');
    st.id = 'pp-style';
    st.textContent =
      '.pp-wrap{padding:4px 4px calc(var(--sp-4) + 14px);}' +
      '.pp-sub{text-align:center;font-size:12.5px;color:var(--text-3);line-height:1.6;margin:2px 0 18px;padding:0 10px;}' +
      '.pp-dots{display:flex;justify-content:center;gap:14px;margin-bottom:14px;}' +
      '.pp-dot{width:13px;height:13px;border-radius:50%;border:1.5px solid var(--line);background:transparent;transition:background .15s,border-color .15s;}' +
      '.pp-dot.on{background:var(--primary);border-color:var(--primary);}' +
      '.pp-dot.err{border-color:var(--error);background:var(--error-soft);}' +
      '.pp-err{text-align:center;font-size:12px;color:var(--error);min-height:18px;margin-bottom:10px;}' +
      '.pp-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;max-width:300px;margin:0 auto;}' +
      '.pp-key{height:54px;border:none;border-radius:var(--r-m);background:var(--bg-card-2);font-family:var(--font-num);font-size:22px;font-weight:600;color:var(--text-1);cursor:pointer;display:flex;align-items:center;justify-content:center;}' +
      '.pp-key:active{background:var(--primary-soft);}' +
      '.pp-key.fn{background:transparent;color:var(--text-2);}' +
      '.pp-shake{animation:ppShake .32s;}' +
      '@keyframes ppShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}';
    document.head.appendChild(st);
  }

  /* ---------- 占位散列（demo 专用，见文件头 ⚠️ 说明） ---------- */
  function demoHash(pwd) {
    var h = 5381;
    for (var i = 0; i < pwd.length; i++) {
      h = ((h << 5) + h) ^ pwd.charCodeAt(i);
      h = h >>> 0;
    }
    return 'demo$' + h.toString(36) + '$' + pwd.length;
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { }
  }

  /* ---------- 账本 ---------- */
  var Store = {
    has: function () { var s = load(); return !!(s && s.hash); },
    isLocked: function () { var s = load(); return !!(s && s.lockedUntil && Date.now() < s.lockedUntil); },
    remainAttempts: function () { var s = load(); return Math.max(0, MAX_FAIL - (s ? (s.failCount || 0) : 0)); },
    status: function () {
      var s = load();
      return { has: !!(s && s.hash), locked: this.isLocked(), remain: this.remainAttempts(), setAt: s ? s.setAt : 0 };
    },
    verify: function (pwd) {
      var s = load();
      if (!s || !s.hash) return { ok: false, locked: false, remain: MAX_FAIL };
      if (s.lockedUntil && Date.now() < s.lockedUntil) return { ok: false, locked: true, remain: 0 };
      if (demoHash(pwd) === s.hash) {
        s.failCount = 0; s.lastUsedAt = Date.now(); s.lockedUntil = 0; save(s);
        return { ok: true };
      }
      s.failCount = (s.failCount || 0) + 1;
      if (s.failCount >= MAX_FAIL) s.lockedUntil = Date.now() + LOCK_MS;
      save(s);
      return { ok: false, locked: !!(s.lockedUntil && Date.now() < s.lockedUntil), remain: Math.max(0, MAX_FAIL - s.failCount) };
    },
    set: function (pwd) {
      save({ hash: demoHash(pwd), setAt: Date.now(), lastUsedAt: 0, failCount: 0, lockedUntil: 0 });
    },
    change: function (oldPwd, newPwd) {
      var v = this.verify(oldPwd);
      if (!v.ok) return v;
      this.set(newPwd);
      return { ok: true };
    },
    clear: function () { try { localStorage.removeItem(KEY); } catch (e) { } }
  };

  /* ---------- 6 位密码键盘 sheet ---------- */
  function openPwdSheet(opts) {
    opts = opts || {};
    var mode = opts.mode === 'setup' ? 'setup' : 'verify';
    injectStyle();

    var sheet = UI.sheet();
    sheet.setText(opts.title || (mode === 'setup' ? '设置支付密码' : '验证支付密码'));

    var digits = [];
    var step = 1;
    var first = '';
    var closed = false;

    var body = sheet.body();
    body.innerHTML =
      '<div class="pp-wrap">' +
        '<div class="pp-sub">' + (opts.subtitle || (mode === 'setup' ? '设置 6 位数字支付密码，用于余额与积分支付核验' : '请输入支付密码完成本次支付')) + '</div>' +
        '<div class="pp-dots">' +
          Array.from({ length: PWD_LEN }, function () { return '<span class="pp-dot"></span>'; }).join('') +
        '</div>' +
        '<div class="pp-err"></div>' +
        '<div class="pp-pad">' +
          '<button type="button" class="pp-key" data-k="1">1</button>' +
          '<button type="button" class="pp-key" data-k="2">2</button>' +
          '<button type="button" class="pp-key" data-k="3">3</button>' +
          '<button type="button" class="pp-key" data-k="4">4</button>' +
          '<button type="button" class="pp-key" data-k="5">5</button>' +
          '<button type="button" class="pp-key" data-k="6">6</button>' +
          '<button type="button" class="pp-key" data-k="7">7</button>' +
          '<button type="button" class="pp-key" data-k="8">8</button>' +
          '<button type="button" class="pp-key" data-k="9">9</button>' +
          '<button type="button" class="pp-key fn" data-k="del" aria-label="删除">' +
            '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 5H9l-5 7 5 7h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z"/><path d="m12 9 6 6M18 9l-6 6"/></svg>' +
          '</button>' +
          '<button type="button" class="pp-key" data-k="0">0</button>' +
          '<button type="button" class="pp-key fn" data-k="nil"></button>' +
        '</div>' +
      '</div>';

    var dots = body.querySelectorAll('.pp-dot');
    var errEl = body.querySelector('.pp-err');
    var subEl = body.querySelector('.pp-sub');

    function render() {
      Array.prototype.forEach.call(dots, function (d, i) {
        d.classList.toggle('on', i < digits.length);
        d.classList.remove('err');
      });
    }
    function showErr(msg) {
      errEl.textContent = msg || '';
      if (msg) {
        body.classList.add('pp-shake');
        setTimeout(function () { body.classList.remove('pp-shake'); }, 340);
      }
    }
    function push(d) {
      if (digits.length >= PWD_LEN) return;
      digits.push(d); render();
      if (digits.length === PWD_LEN) setTimeout(fill, 120);
    }
    function pop() { digits.pop(); render(); }

    function fill() {
      var pwd = digits.join('');
      if (mode === 'setup') {
        if (step === 1) {
          first = pwd; step = 2; digits = []; render();
          subEl.textContent = '再次输入支付密码';
          return;
        }
        if (pwd === first) {
          Store.set(pwd);
          close();
          opts.onDone && opts.onDone(pwd);
        } else {
          showErr('两次输入不一致，请重新输入');
          step = 1; first = ''; digits = []; render();
          subEl.textContent = '设置 6 位数字支付密码，用于余额与积分支付核验';
        }
      } else {
        var v = Store.verify(pwd);
        if (v.ok) { close(); opts.onPass && opts.onPass(); }
        else if (v.locked) { showErr('密码错误次数过多，已临时锁定'); digits = []; render(); close(); opts.onCancel && opts.onCancel(); }
        else { showErr('密码错误，还可输入 ' + v.remain + ' 次'); digits = []; render(); opts.onFail && opts.onFail(v.remain); }
      }
    }

    function onKey(e) {
      if (/^[0-9]$/.test(e.key)) { push(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { pop(); e.preventDefault(); }
      else if (e.key === 'Escape') { cancel(); }
    }
    document.addEventListener('keydown', onKey);

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      sheet.close();
    }
    function cancel() { close(); opts.onCancel && opts.onCancel(); }

    body.querySelectorAll('.pp-key').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-k');
        if (k === 'del') pop();
        else if (k === 'nil') { /* 占位空键 */ }
        else push(k);
      });
    });

    var origClose = sheet.close;
    sheet.close = function () { document.removeEventListener('keydown', onKey); origClose(); };
    sheet._cancel = cancel;

    sheet.show();
    return sheet;
  }

  /* ---------- 支付闸门 ---------- */
  var Gate = {
    needsCheck: function (method) { return method === 'balance' || method === 'credit'; },
    /*
     * check(opts)
     * opts: { method, detail(verify 副标题/金额事项), onPass, onCancel, onFail }
     * 非余额/积分方式直接放行；未设置 → 先走设置流程，完成后 onPass；已设置 → 校验通过 onPass。
     */
    check: function (opts) {
      opts = opts || {};
      if (!Gate.needsCheck(opts.method)) { opts.onPass && opts.onPass(); return; }

      if (Store.isLocked()) {
        UI.dialog({
          title: '支付密码已锁定',
          text: '连续输错次数过多，支付密码已临时锁定，请稍后再试。',
          ok: '我知道了', cancel: '取消',
          onOk: function () { opts.onCancel && opts.onCancel(); },
          onCancel: function () { opts.onCancel && opts.onCancel(); }
        });
        return;
      }
      if (!Store.has()) {
        openPwdSheet({
          mode: 'setup', title: '设置支付密码',
          subtitle: '设置 6 位数字支付密码，用于余额与积分支付核验',
          onDone: function () { opts.onPass && opts.onPass(); },
          onCancel: opts.onCancel
        });
        return;
      }
      openPwdSheet({
        mode: 'verify', title: '验证支付密码',
        subtitle: opts.detail || '请输入支付密码完成本次支付',
        onPass: opts.onPass, onCancel: opts.onCancel, onFail: opts.onFail
      });
    },
    /* 供管理页直接调用：打开设置/重置流程 */
    startSetup: function (opts) { openPwdSheet(Object.assign({ mode: 'setup' }, opts || {})); },
    /* 供管理页直接调用：打开校验流程 */
    startVerify: function (opts) { openPwdSheet(Object.assign({ mode: 'verify' }, opts || {})); },
    store: Store
  };

  window.PayPwdStore = Store;
  window.PayPwdGate = Gate;
})();
