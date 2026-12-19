/* ══════════════════════════════════════════════════════════
   js/pay-password.js —— 支付密码（交易密码）账本 + 支付闸门 + 6 位密码键盘组件
   适用范围：仅「现金余额(balance)」「积分余额(credit)」站内支付前置核验；
             微信支付 / 支付宝 / 对公转账走外部通道自有验证，本闸门不拦截。
   忘记密码：实名门控（未实名拦截并引导先认证）→ 短信验证码 / 人脸核验二选一
             → 核验通过后复用设置流程重置 6 位新密码。
   依赖：common.js（UI.sheet / UI.dialog / UI.toast）；stores.js（AuthStore 实名）、
         databus.js（当前用户）；无其他强依赖。
   存储键：engchain-pay-pwd
   ⚠️ 原型说明：本文件内的 hash 仅为 demo 占位散列，不具备安全强度；
      生产化必须替换为服务端加盐 KDF（SHA-256 / Argon2），加密存储，禁止明文落库，
      校验在服务端完成，前端只提交口令与校验结果。
   ⚠️ 演示占位：短信通用码 123456、人脸为本地模拟活体扫描，均不真实发送/采集；
      生产化须接真实短信服务商、持牌活体比对与服务端核验。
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
      '@keyframes ppShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}' +
      /* ---- 忘记密码 · 身份核验 ---- */
      '.pp-idcard{display:flex;align-items:center;gap:10px;background:var(--bg-card-2);border:1px solid var(--line);border-radius:var(--r-m);padding:12px 14px;margin:0 0 16px;}' +
      '.pp-idcard .pp-avatar{width:38px;height:38px;border-radius:50%;background:var(--primary-soft);color:var(--primary-dim);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600;flex:none;}' +
      '.pp-idcard .pp-id-body{flex:1;min-width:0;}' +
      '.pp-id-name{font-size:14px;font-weight:600;color:var(--text-1);}' +
      '.pp-id-mobile{font-size:12px;color:var(--text-3);margin-top:2px;letter-spacing:.4px;}' +
      '.pp-method-list{display:flex;flex-direction:column;gap:12px;}' +
      '.pp-method{display:flex;align-items:center;gap:12px;background:var(--bg-card-2);border:1px solid var(--line);border-radius:var(--r-m);padding:15px 14px;cursor:pointer;}' +
      '.pp-method:active{background:var(--primary-soft);}' +
      '.pp-method-icon{width:40px;height:40px;border-radius:12px;background:var(--primary-soft);color:var(--primary-dim);display:flex;align-items:center;justify-content:center;flex:none;}' +
      '.pp-method-icon svg{width:20px;height:20px;}' +
      '.pp-method-body{flex:1;min-width:0;}' +
      '.pp-method-label{font-size:14px;font-weight:600;color:var(--text-1);}' +
      '.pp-method-desc{font-size:11.5px;color:var(--text-3);margin-top:3px;line-height:1.5;}' +
      '.pp-method-arrow{color:var(--text-3);flex:none;}' +
      '.pp-method-arrow svg{width:18px;height:18px;}' +
      '.pp-sms-row{display:flex;align-items:center;gap:10px;margin-bottom:14px;}' +
      '.pp-code-input{flex:1;min-width:0;height:46px;padding:0 14px;border:1px solid var(--line);border-radius:var(--r-m);background:var(--bg-card-2);font-family:var(--font-num);font-size:18px;letter-spacing:6px;color:var(--text-1);outline:none;}' +
      '.pp-code-input:focus{border-color:var(--primary-dim);}' +
      '.pp-code-input::placeholder{letter-spacing:2px;color:var(--text-3);}' +
      '.pp-send{flex:none;height:46px;padding:0 14px;border:1px solid var(--primary-dim);background:transparent;color:var(--primary-dim);border-radius:var(--r-m);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;}' +
      '.pp-send:disabled{color:var(--text-3);border-color:var(--line);cursor:default;}' +
      '.pp-hint{font-size:11.5px;color:var(--text-3);line-height:1.6;margin-top:10px;}' +
      '.pp-hint b{color:var(--primary-dim);}' +
      '.pp-face{display:flex;flex-direction:column;align-items:center;}' +
      '.pp-face-frame{position:relative;width:150px;height:190px;border-radius:24px;border:1.5px solid var(--line);background:var(--bg-card-2);display:flex;align-items:center;justify-content:center;overflow:hidden;}' +
      '.pp-face-frame svg{width:86px;height:86px;color:var(--text-3);}' +
      '.pp-face-frame.ok{border-color:var(--success);}' +
      '.pp-face-scan{position:absolute;left:10%;right:10%;height:2px;background:var(--primary-dim);box-shadow:0 0 8px var(--primary-dim);opacity:0;}' +
      '.pp-face.scanning .pp-face-scan{opacity:1;animation:ppScan 1.1s ease-in-out infinite;}' +
      '@keyframes ppScan{0%{top:14%;}50%{top:84%;}100%{top:14%;}}' +
      '.pp-face-check{position:absolute;inset:0;display:none;align-items:center;justify-content:center;}' +
      '.pp-face-frame.ok .pp-face-check{display:flex;}' +
      '.pp-face-check svg{width:56px;height:56px;color:var(--success);}' +
      '.pp-face-status{font-size:13px;color:var(--text-2);margin:14px 0 4px;text-align:center;}' +
      '.pp-face-note{font-size:11px;color:var(--text-3);text-align:center;line-height:1.6;}' +
      '.pp-switch{margin-top:16px;text-align:center;}' +
      '.pp-switch button{background:none;border:none;color:var(--primary-dim);font-size:13px;cursor:pointer;padding:6px;}' +
      '.pp-link{display:block;text-align:center;margin-top:12px;font-size:13px;color:var(--text-3);background:none;border:none;cursor:pointer;}' +
      '.pp-link:active{color:var(--primary-dim);}';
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

  /* ---------- 当前实名信息读取（门控与核验展示） ---------- */
  function maskMobile(m) {
    m = String(m || '');
    return m.length >= 7 ? m.slice(0, 3) + '****' + m.slice(-4) : m;
  }
  function currentRealname() {
    var rn = {};
    if (window.AuthStore && AuthStore.read) { rn = (AuthStore.read().realname) || {}; }
    var u = null;
    if (window.DataBus && DataBus.current) { try { u = DataBus.current(); } catch (e) { u = null; } }
    var mobileFull = (u && u.mobile) || '';
    return {
      ok: !!rn.ok,
      name: rn.name || (u && u.name) || '',
      mobile: rn.mobile || maskMobile(mobileFull),
      mobileFull: mobileFull
    };
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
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

    if (mode === 'verify') {
      var linkBtn = document.createElement('button');
      linkBtn.type = 'button'; linkBtn.className = 'pp-link'; linkBtn.textContent = '忘记密码？';
      linkBtn.addEventListener('click', function () { close(); opts.onForgot && opts.onForgot(); });
      body.appendChild(linkBtn);
    }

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

  /* ================= 忘记密码 · 身份核验 ================= */
  var DEMO_SMS_CODE = '123456';

  /* 方式选择：短信 / 人脸 二选一 */
  function openMethodSheet(opts) {
    opts = opts || {};
    injectStyle();
    var rn = currentRealname();
    var sheet = UI.sheet();
    sheet.setText('验证身份');
    var body = sheet.body();
    body.innerHTML =
      '<div class="pp-wrap">' +
      '<div class="pp-sub">重置支付密码前，需先核验你的本人身份</div>' +
      '<div class="pp-idcard">' +
      '<div class="pp-avatar">' + esc(rn.name.charAt(0) || '*') + '</div>' +
      '<div class="pp-id-body"><div class="pp-id-name">' + esc(rn.name || '未实名') + '</div>' +
      '<div class="pp-id-mobile">' + esc(rn.mobile || '—') + '</div></div>' +
      '</div>' +
      '<div class="pp-method-list">' +
      '<div class="pp-method" data-m="sms">' +
      '<div class="pp-method-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg></div>' +
      '<div class="pp-method-body"><div class="pp-method-label">短信验证码</div><div class="pp-method-desc">发送至 ' + esc(rn.mobile) + '</div></div>' +
      '<span class="pp-method-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></span>' +
      '</div>' +
      '<div class="pp-method" data-m="face">' +
      '<div class="pp-method-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.2c1.3-3.2 4.3-4.8 7.5-4.8s6.2 1.6 7.5 4.8"/></svg></div>' +
      '<div class="pp-method-body"><div class="pp-method-label">人脸核验</div><div class="pp-method-desc">活体比对实名信息</div></div>' +
      '<span class="pp-method-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></span>' +
      '</div>' +
      '</div></div>';

    function close() { sheet.close(); opts.onCancel && opts.onCancel(); }
    body.querySelectorAll('.pp-method').forEach(function (el) {
      el.addEventListener('click', function () {
        var m = el.getAttribute('data-m');
        if (m === 'sms') openSmsSheet({ onVerified: opts.onVerified, onCancel: opts.onCancel });
        else if (m === 'face') openFaceSheet({ onVerified: opts.onVerified, onCancel: opts.onCancel });
      });
    });
    sheet.show();
    return sheet;
  }

  /* 短信验证码核验（演示通用码 123456） */
  function openSmsSheet(opts) {
    opts = opts || {};
    injectStyle();
    var rn = currentRealname();
    var sheet = UI.sheet();
    sheet.setText('短信验证码');
    var body = sheet.body();
    var remain = 5, sent = false, timer = null, seconds = 0;
    body.innerHTML =
      '<div class="pp-wrap">' +
      '<div class="pp-sub">验证码将发送至 ' + esc(rn.mobile) + '</div>' +
      '<div class="pp-sms-row">' +
      '<input class="pp-code-input" id="pp-sms-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位验证码" autocomplete="off">' +
      '<button type="button" class="pp-send" id="pp-sms-send">获取验证码</button>' +
      '</div>' +
      '<div class="pp-err" id="pp-sms-err"></div>' +
      '<div class="pp-hint">演示环境通用验证码：<b>123456</b>（不真实发送短信）</div>' +
      '<div class="pp-switch"><button type="button" id="pp-sms-face">使用人脸核验</button></div>' +
      '</div>';

    var input = body.querySelector('#pp-sms-code');
    var sendBtn = body.querySelector('#pp-sms-send');
    var errEl = body.querySelector('#pp-sms-err');

    function clearTimer() { if (timer) { clearInterval(timer); timer = null; } }
    function countdown() {
      seconds = 60; sendBtn.disabled = true;
      sendBtn.textContent = seconds + 's 后重发';
      timer = setInterval(function () {
        seconds--;
        if (seconds <= 0) { clearTimer(); sendBtn.disabled = false; sendBtn.textContent = '获取验证码'; }
        else sendBtn.textContent = seconds + 's 后重发';
      }, 1000);
    }
    function showErr(m) { errEl.textContent = m || ''; }
    sendBtn.addEventListener('click', function () {
      if (sendBtn.disabled) return;
      remain = 5; sent = true; countdown(); showErr('');
      input.focus();
    });
    function submit() {
      var code = (input.value || '').trim();
      if (!sent) { showErr('请先获取验证码'); return; }
      if (code !== DEMO_SMS_CODE) {
        remain--;
        if (remain <= 0) {
          showErr('错误次数过多，请重新获取验证码');
          sent = false; clearTimer(); sendBtn.disabled = false; sendBtn.textContent = '获取验证码'; input.value = '';
        } else {
          showErr('验证码错误，还可输入 ' + remain + ' 次');
        }
        return;
      }
      clearTimer(); close();
      opts.onVerified && opts.onVerified();
    }
    input.addEventListener('input', function () { input.value = input.value.replace(/\D/g, ''); showErr(''); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    body.querySelector('#pp-sms-face').addEventListener('click', function () {
      clearTimer(); openFaceSheet({ onVerified: opts.onVerified, onCancel: opts.onCancel });
    });
    function close() { sheet.close(); }
    sheet.show();
    return sheet;
  }

  /* 人脸核验（演示模拟活体，2s 后自动通过，不采集人脸） */
  function openFaceSheet(opts) {
    opts = opts || {};
    injectStyle();
    var sheet = UI.sheet();
    sheet.setText('人脸核验');
    var body = sheet.body();
    var busy = false, doneTimer = null, okTimer = null;
    body.innerHTML =
      '<div class="pp-wrap pp-face">' +
      '<div class="pp-face-frame" id="pp-face-frame">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.2c1.3-3.2 4.3-4.8 7.5-4.8s6.2 1.6 7.5 4.8"/></svg>' +
      '<div class="pp-face-scan"></div>' +
      '<div class="pp-face-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>' +
      '</div>' +
      '<div class="pp-face-status" id="pp-face-status">请正对镜头，保持面部清晰可见</div>' +
      '<div class="pp-face-note">演示环境模拟活体检测，不采集、不上传人脸信息</div>' +
      '<button type="button" class="btn btn-primary btn-block" id="pp-face-start" style="margin-top:18px;height:46px;">开始核验</button>' +
      '<div class="pp-switch"><button type="button" id="pp-face-sms">使用短信验证码</button></div>' +
      '</div>';

    var frame = body.querySelector('#pp-face-frame');
    var status = body.querySelector('#pp-face-status');
    var startBtn = body.querySelector('#pp-face-start');
    startBtn.addEventListener('click', function () {
      if (busy) return;
      busy = true; frame.classList.add('scanning'); startBtn.disabled = true;
      status.textContent = '正在检测活体，请保持注视…';
      doneTimer = setTimeout(function () {
        frame.classList.remove('scanning'); frame.classList.add('ok');
        status.textContent = '核验通过'; startBtn.style.display = 'none';
        okTimer = setTimeout(function () { close(); opts.onVerified && opts.onVerified(); }, 600);
      }, 2000);
    });
    body.querySelector('#pp-face-sms').addEventListener('click', function () {
      clearTimeout(doneTimer); clearTimeout(okTimer);
      openSmsSheet({ onVerified: opts.onVerified, onCancel: opts.onCancel });
    });
    function close() { sheet.close(); }
    sheet.show();
    return sheet;
  }

  /* 忘记密码编排：实名门控 → 选择核验方式 → 核验通过 → 重置新密码 */
  function startForgot(opts) {
    opts = opts || {};
    var rn = currentRealname();
    if (!rn.ok) {
      UI.dialog({
        title: '需先完成实名认证',
        text: '重置支付密码前需核验实名身份。当前账号尚未完成实名认证，请先完成认证后再重置。',
        ok: '去实名认证', cancel: '取消',
        onOk: function () { location.href = 'auth-personal.html'; },
        onCancel: opts.onCancel
      });
      return;
    }
    openMethodSheet({
      onVerified: function () {
        openPwdSheet({
          mode: 'setup', title: '重置支付密码',
          subtitle: '已通过身份核验，请设置 6 位数字新支付密码',
          onDone: function () { opts.onResetDone && opts.onResetDone(); },
          onCancel: opts.onCancel
        });
      },
      onCancel: opts.onCancel
    });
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
        onPass: opts.onPass, onCancel: opts.onCancel, onFail: opts.onFail,
        onForgot: function () { startForgot({}); }
      });
    },
    /* 供管理页直接调用：打开设置/重置流程 */
    startSetup: function (opts) { openPwdSheet(Object.assign({ mode: 'setup' }, opts || {})); },
    /* 供管理页直接调用：打开校验流程 */
    startVerify: function (opts) { openPwdSheet(Object.assign({ mode: 'verify' }, opts || {})); },
    /* 忘记密码：实名门控 → 身份核验 → 重置新密码 */
    startForgot: function (opts) { startForgot(opts || {}); },
    store: Store
  };

  window.PayPwdStore = Store;
  window.PayPwdGate = Gate;
})();
