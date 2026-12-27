/* ============================================================================
   preference-onboard.js — 注册用户首次进入首页的匹配偏好引导弹窗（v1.0）
   ----------------------------------------------------------------------------
   规则：
     · 仅对登录注册用户弹出；游客不弹；
     · 无论「提交」还是「跳过」，本次之后都不再弹（本地标记，一次为限）；
     · 提交：把表单偏好写入画像存储并刷新推荐流；跳过：不写入偏好，设置页仍显示「未设置」；
     · 与既有运营弹窗互斥：已有遮罩弹窗在展示时，本轮不叠加；
     · 弹窗内选项与偏好设置页同源（PreferenceEngine），口径单一。
   ============================================================================ */
(function (w, d) {
  'use strict';

  var ONBOARD_MARK = 'engchain-pref-onboard-shown';
  var BLOCKING_SELECTOR = '.hpm-root, .deliver-modal, .modal-overlay, .kefu-modal, .po-root, .agreement-modal';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function injectStyle() {
    if (d.getElementById('po-style')) return;
    var css = ''
      + '.po-root{position:fixed;inset:0;z-index:var(--fa-z-pay,1200);display:flex;align-items:center;justify-content:center;padding:16px;}'
      + '.po-scrim{position:absolute;inset:0;background:rgba(15,15,15,.55);}'
      + '.po-dialog{position:relative;width:100%;max-width:420px;max-height:86vh;display:flex;flex-direction:column;background:var(--bg-card);border:1px solid var(--card-border,var(--line));border-radius:18px;overflow:hidden;box-shadow:0 24px 60px -20px rgba(0,0,0,.45);animation:po-in .28s var(--e-out,cubic-bezier(.16,1,.3,1)) both;}'
      + '@keyframes po-in{from{opacity:0;transform:translateY(14px) scale(.97);}to{opacity:1;transform:translateY(0) scale(1);}}'
      + '.po-head{padding:20px 18px 12px;}'
      + '.po-title{font-size:17px;font-weight:700;color:var(--text-1);line-height:1.4;}'
      + '.po-sub{font-size:12px;color:var(--text-3);margin-top:5px;line-height:1.6;}'
      + '.po-body{flex:1;overflow-y:auto;padding:4px 18px 12px;}'
      + '.po-group{margin-bottom:16px;}'
      + '.po-group-t{font-size:13px;font-weight:700;color:var(--text-1);margin-bottom:10px;}'
      + '.po-chips{display:flex;flex-wrap:wrap;gap:8px;}'
      + '.po-chip{padding:7px 13px;border-radius:999px;font-size:12px;cursor:pointer;border:1px solid var(--line);color:var(--text-2);background:var(--bg);transition:all .15s;user-select:none;-webkit-tap-highlight-color:transparent;}'
      + '.po-chip:active{transform:scale(.96);}'
      + '.po-chip.on{border-color:var(--primary);color:var(--primary-dim);background:var(--primary-soft);font-weight:600;}'
      + '.po-chip .cnt{font-size:10px;color:var(--text-3);margin-left:4px;font-family:var(--font-num);}'
      + '.po-chip.on .cnt{color:var(--primary-dim);opacity:.75;}'
      + '.po-note{font-size:10.5px;color:var(--text-3);line-height:1.6;margin-top:8px;}'
      + '.po-foot{display:flex;gap:10px;padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line);background:var(--bg-elev);}'
      + '.po-skip{flex:1;height:46px;border-radius:11px;border:1px solid var(--line);background:var(--bg-card);color:var(--text-2);font-size:14px;cursor:pointer;}'
      + '.po-submit{flex:2;height:46px;border-radius:11px;border:none;background:linear-gradient(180deg,var(--action),var(--action-deep));color:var(--on-action);font-size:15px;font-weight:600;cursor:pointer;box-shadow:var(--btn-lift);}'
      + '.po-submit:disabled{opacity:.6;}'
      + '[data-theme="dark"] .po-dialog{background:var(--bg-card);}';
    var st = d.createElement('style');
    st.id = 'po-style';
    st.textContent = css;
    d.head.appendChild(st);
  }

  var current = null;

  function hasBlockingModal() {
    return !!d.querySelector(BLOCKING_SELECTOR);
  }

  function build() {
    var E = w.PreferenceEngine;
    var saved = E.readPrefs();
    var draft = { cats: saved.cats.slice(), subs: saved.subs.slice(), dir: saved.dir || '', location: saved.location || '' };
    var CAT_STAT = E.catStats();
    var LOCS = E.locStats();

    var root = d.createElement('div');
    root.className = 'po-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '完善匹配偏好');

    function catLabel(v) {
      for (var i = 0; i < E.CATS.length; i++) if (E.CATS[i].v === v) return E.CATS[i].label;
      return v;
    }

    function catHtml() {
      return E.CATS.map(function (c) {
        var on = draft.cats.indexOf(c.v) >= 0;
        var n = CAT_STAT[c.v] || 0;
        return '<span class="po-chip' + (on ? ' on' : '') + '" data-v="' + c.v + '">' + c.label + '<span class="cnt">' + n + '</span></span>';
      }).join('');
    }

    function subHtml() {
      var so = E.subStats(draft.cats);
      if (!so.opts.length) return '';
      return so.opts.map(function (s) {
        var on = draft.subs.indexOf(s) >= 0;
        return '<span class="po-chip' + (on ? ' on' : '') + '" data-v="' + esc(s) + '">' + esc(s) + '</span>';
      }).join('');
    }

    function dirHtml() {
      return [['', '不限'], ['supply', '供方 · 有资源找客户'], ['demand', '需方 · 找采购合作']].map(function (o) {
        var on = draft.dir === o[0];
        return '<span class="po-chip' + (on ? ' on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</span>';
      }).join('');
    }

    function locHtml() {
      return '<span class="po-chip' + (draft.location === '' ? ' on' : '') + '" data-v="">不限</span>' +
        LOCS.map(function (l) {
          var on = draft.location === l.v;
          return '<span class="po-chip' + (on ? ' on' : '') + '" data-v="' + esc(l.v) + '">' + esc(l.v) + '<span class="cnt">' + l.n + '</span></span>';
        }).join('');
    }

    root.innerHTML =
      '<div class="po-scrim"></div>' +
      '<div class="po-dialog">' +
        '<div class="po-head">' +
          '<div class="po-title">完善匹配偏好</div>' +
          '<div class="po-sub">按你关注的品类、方向与地区，优先为你展示合适的供需与合作信息；可稍后在「设置 · 匹配偏好」中调整。</div>' +
        '</div>' +
        '<div class="po-body">' +
          '<div class="po-group"><div class="po-group-t">关注品类</div><div class="po-chips" data-g="cat">' + catHtml() + '</div></div>' +
          '<div class="po-group" id="po-sub-group" style="display:none;"><div class="po-group-t">品类细分</div><div class="po-chips" data-g="sub">' + subHtml() + '</div></div>' +
          '<div class="po-group"><div class="po-group-t">关注方向</div><div class="po-chips" data-g="dir">' + dirHtml() + '</div>' +
            '<div class="po-note">方向仅作用于材料、设备、劳务、服务商、运输、资金投资等供需资源类；资质招商、建企买卖、企业招聘、求职人才类信息不按方向过滤。</div></div>' +
          '<div class="po-group"><div class="po-group-t">关注地区</div><div class="po-chips" data-g="loc">' + locHtml() + '</div></div>' +
        '</div>' +
        '<div class="po-foot">' +
          '<button type="button" class="po-skip" id="po-skip">跳过</button>' +
          '<button type="button" class="po-submit" id="po-submit">提交并保存</button>' +
        '</div>' +
      '</div>';

    function refreshSub() {
      var g = root.querySelector('#po-sub-group');
      var box = root.querySelector('[data-g="sub"]');
      var so = E.subStats(draft.cats);
      if (!so.opts.length) { g.style.display = 'none'; return; }
      g.style.display = '';
      box.innerHTML = so.opts.map(function (s) {
        var on = draft.subs.indexOf(s) >= 0;
        return '<span class="po-chip' + (on ? ' on' : '') + '" data-v="' + esc(s) + '">' + esc(s) + '</span>';
      }).join('');
    }

    function bindChips(g, key, multi) {
      var box = root.querySelector('[data-g="' + g + '"]');
      box.addEventListener('click', function (e) {
        var chip = e.target.closest('.po-chip');
        if (!chip) return;
        var v = chip.dataset.v;
        if (multi) {
          var i = draft[key].indexOf(v);
          if (i >= 0) draft[key].splice(i, 1); else draft[key].push(v);
          /* 父品类取消时清理失效细分 */
          if (key === 'cats') {
            var so = E.subStats(draft.cats);
            draft.subs = draft.subs.filter(function (s) { return so.opts.indexOf(s) >= 0; });
          }
          refreshSub();
        } else {
          draft[key] = v;
        }
        box.querySelectorAll('.po-chip').forEach(function (c) {
          c.classList.toggle('on', multi ? draft[key].indexOf(c.dataset.v) >= 0 : c.dataset.v === draft[key]);
        });
      });
    }

    bindChips('cat', 'cats', true);
    bindChips('sub', 'subs', true);
    bindChips('dir', 'dir', false);
    bindChips('loc', 'location', false);

    function close() {
      if (root.parentNode) root.parentNode.removeChild(root);
      d.body.style.overflow = '';
      if (current && current.root === root) current = null;
    }

    root.querySelector('#po-skip').addEventListener('click', function () {
      E.markOnboardShown();
      close();
    });

    root.querySelector('#po-submit').addEventListener('click', function () {
      var btn = root.querySelector('#po-submit');
      if (btn) { btn.disabled = true; btn.textContent = '保存中…'; }
      try {
        var so = E.subStats(draft.cats);
        var validSubs = draft.subs.filter(function (s) { return so.opts.indexOf(s) >= 0; });
        E.savePrefs({ cats: draft.cats.slice(), subs: validSubs, dir: draft.dir, location: draft.location });
        E.markOnboardShown();
        close();
        if (w.UI && UI.toast) UI.toast.ok('偏好已保存，将按你的关注优先展示');
        w.dispatchEvent(new CustomEvent('engchain:preferences', { detail: { saved: true } }));
      } catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = '提交并保存'; }
        if (w.UI && UI.toast) UI.toast.err('保存失败，请重试');
      }
    });

    return { root: root, close: close, draft: draft };
  }

  function show() {
    if (w.PreferenceEngine && w.PreferenceEngine.onboardShown && w.PreferenceEngine.onboardShown()) return null;
    if (current) return null;
    if (hasBlockingModal()) return null;
    if (w.PreferenceEngine && !w.PreferenceEngine.shouldShowOnboard()) return null;

    injectStyle();
    current = build();
    (d.querySelector('.phone') || d.body).appendChild(current.root);
    d.body.style.overflow = 'hidden';
    return current;
  }

  function boot() {
    /* 已有协议 / 运营等阻塞弹窗时不叠加；轮询等待其关闭后再弹，本轮内最多等待 10 秒 */
    var waited = 0;
    var timer = w.setInterval(function () {
      waited += 500;
      if (w.PreferenceEngine && w.PreferenceEngine.onboardShown()) { clearInterval(timer); return; }
      if (!hasBlockingModal()) {
        clearInterval(timer);
        show();
      } else if (waited >= 10000) {
        clearInterval(timer);
      }
    }, 500);
    w.setTimeout(function () {
      if (!hasBlockingModal()) show();
    }, 450);
  }

  w.PreferenceOnboard = { show: show, close: function () { if (current) current.close(); }, isOpen: function () { return !!current; } };

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
