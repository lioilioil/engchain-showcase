/* ============================================================================
   统一图片来源选择弹窗（自下而上底部弹层）
   —— 全站所有「图片上传入口」共用同一套来源选择：
        本机图片 · 拍摄上传 · 历史图片 · 微信聊天记录
      弹层顶部展示图片注意事项 / 格式要求；「本机图片」走演示上传流程。
   依赖：common.js（UI.sheet / UI.toast / UI.closeSheet / UI.esc）；
         stores.js（FileStore，可选，用于历史图片与回收入库）。
   用法：
     ImageSourceSheet.open({
       title: '上传图片',
       note: '支持 JPG / PNG …',                 // 可选，覆盖默认格式说明
       namePrefix: '图片',
       source: '发布编辑',                        // 记入 FileStore 的来源标签
       onLocal: function (meta) { 演示上传 → 回填本页预览 },
       onCamera: function (meta) { 可选：自定义拍摄演示 },
       onHistory: function (file) { 可选：选中历史图片后的回填 }
     });
   ========================================================================== */
window.ImageSourceSheet = (function () {
  if (!window.UI) return null;

  var ENSURED = false;
  var IMG_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'];

  var ICONS = {
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  };

  function esc(s) { return UI.esc ? UI.esc(s) : String(s == null ? '' : s); }

  function ensureCSS() {
    if (ENSURED || document.getElementById('iss-style')) return;
    var css =
      '.iss-tip{font-size:11px;color:var(--text-3);line-height:1.75;background:var(--bg-card-2);border:1px dashed var(--line);border-radius:10px;padding:11px 13px;margin-bottom:6px;}' +
      '.iss-tip b{color:var(--text-2);}' +
      '.iss-pick{display:flex;flex-direction:column;margin:2px 0 4px;}' +
      '.iss-pick-item{display:flex;align-items:center;gap:12px;padding:13px 2px;border-bottom:1px solid var(--line);cursor:pointer;}' +
      '.iss-pick-item:last-child{border-bottom:0;}' +
      '.iss-pick-item:active{background:var(--bg-card-2);border-radius:10px;}' +
      '.iss-pick-ic{flex:none;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;}' +
      '.iss-pick-ic svg{width:19px;height:19px;}' +
      '.iss-pick-t{font-size:13.5px;font-weight:600;color:var(--text-1);overflow-wrap:break-word;}' +
      '.iss-pick-s{font-size:10.5px;color:var(--text-3);margin-top:2px;line-height:1.5;overflow-wrap:break-word;}' +
      '.iss-chev{width:15px;height:15px;color:var(--text-3);flex:none;}' +
      '.iss-tint-d{background:var(--warning-soft);color:var(--warning-ink);}' +
      '.iss-tint-a{background:var(--primary-soft);color:var(--primary-dim);}' +
      '.iss-tint-b{background:rgba(37,99,235,.10);color:var(--blue);}' +
      '.iss-tint-c{background:rgba(139,123,181,.13);color:#8B7BB5;}' +
      '.iss-empty{padding:26px 6px;text-align:center;color:var(--text-3);font-size:12px;line-height:1.9;}' +
      '.iss-empty small{font-size:10.5px;}';
    var style = document.createElement('style');
    style.id = 'iss-style';
    style.textContent = css;
    document.head.appendChild(style);
    ENSURED = true;
  }

  function chev() {
    return '<svg class="iss-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>';
  }

  function extOf(name) {
    var i = String(name || '').lastIndexOf('.');
    return i > -1 ? String(name).slice(i + 1).toLowerCase() : '';
  }

  /* 记入历史文件（历史图片来源回读）；同名去重置新由 FileStore.add 内部处理 */
  function record(meta, opts) {
    try {
      if (!window.FileStore || meta.recorded) return;
      FileStore.add({
        name: meta.name,
        ext: extOf(meta.name).toUpperCase() || 'JPG',
        size: meta.size || '—',
        source: opts.source || '图片上传',
        sourceKey: opts.sourceKey || 'image-local',
        note: opts.note || '用户上传图片'
      });
      meta.recorded = true;
    } catch (e) { /* 存储不可用时不阻断演示流程 */ }
  }

  function defaultNote() {
    return '支持 <b>JPG / PNG / WebP / GIF / BMP</b> 格式，单张不超过 <b>10MB</b>；请保证图片清晰、完整，无反光、遮挡与裁切。';
  }

  /* 拍摄上传：默认演示引导（真机环境调起系统相机；演示环境回退本机图片） */
  function openCameraGuide(opts, meta) {
    var sh = UI.sheet();
    sh.setText('拍摄上传');
    sh.html(
      '<div class="iss-tip">真机环境将调起系统相机拍摄照片；当前为<b>原型演示环境</b>，无法直接调用相机，可改用「本机图片」选择演示图片。</div>' +
      '<div style="height:12px;"></div>' +
      '<button type="button" class="btn btn-block" id="iss-cam-local">去选本机图片</button>'
    );
    sh.show();
    document.getElementById('iss-cam-local').addEventListener('click', function () {
      UI.closeSheet();
      setTimeout(function () { runLocal(opts, { via: 'camera' }); }, 260);
    });
  }

  /* 微信聊天记录：隐私引导（与全站既有口径一致） */
  function openWechatGuide(opts) {
    var sh = UI.sheet();
    sh.setText('微信聊天记录');
    sh.html(
      '<div class="iss-tip">出于隐私保护，本平台<b>无法直接读取</b>您的微信聊天记录与其中的图片。请在微信中先将图片保存到本机（长按 → 保存到手机/电脑，或发送到「文件传输助手」），再回到这里从本机图片中选择。</div>' +
      '<div style="height:12px;"></div>' +
      '<button type="button" class="btn btn-block" id="iss-wx-local">去选本机图片</button>'
    );
    sh.show();
    document.getElementById('iss-wx-local').addEventListener('click', function () {
      UI.closeSheet();
      setTimeout(function () { runLocal(opts, { via: 'wechat' }); }, 260);
    });
  }

  function openHistory(opts) {
    var items = [];
    try {
      items = (window.FileStore ? FileStore.list() : []).filter(function (it) {
        return IMG_EXTS.indexOf(extOf(it.name)) > -1;
      });
    } catch (e) {}
    var sh = UI.sheet();
    sh.setText('历史图片 · 选择添加');
    if (!items.length) {
      sh.html('<div class="iss-empty">暂无历史图片<br><small>从「本机图片」添加过的图片会自动存入历史图片</small></div>');
      sh.show();
      return;
    }
    sh.html('<div class="iss-pick">' + items.slice(0, 30).map(function (it) {
      return '<div class="iss-pick-item" data-iss-hi="' + esc(it.id) + '">' +
        '<div class="iss-pick-ic iss-tint-a">' + ICONS.image + '</div>' +
        '<div style="flex:1;min-width:0;"><div class="iss-pick-t">' + esc(it.name) + '</div>' +
        '<div class="iss-pick-s">' + esc(it.size || '') + ' · ' + esc(it.source || '') + '</div></div>' + chev() + '</div>';
    }).join('') + '</div>');
    sh.show();
    sh.body().addEventListener('click', function (e) {
      var row = e.target.closest('[data-iss-hi]');
      if (!row) return;
      var f = null, id = row.getAttribute('data-iss-hi');
      items.forEach(function (x) { if (x.id === id) f = x; });
      if (!f) return;
      UI.closeSheet();
      if (typeof opts.onHistory === 'function') {
        opts.onHistory(f);
      } else {
        runLocal(opts, { via: 'history', name: f.name, historyFile: f });
      }
    });
  }

  function runLocal(opts, extra) {
    extra = extra || {};
    var count = 0;
    try { count = opts._localCount = (opts._localCount || 0) + 1; } catch (e) { count = 1; }
    var name = extra.name || (opts.namePrefix || '图片') + count + '.jpg';
    var meta = { name: name, via: extra.via || 'local', historyFile: extra.historyFile || null };
    if (opts.record !== false) record(meta, opts);
    if (typeof opts.onLocal === 'function') opts.onLocal(meta);
  }

  function open(opts) {
    opts = opts || {};
    if (typeof opts.onLocal !== 'function') {
      if (window.UI && UI.toast) UI.toast('未配置本机图片回调', 'warn');
      return;
    }
    ensureCSS();
    var note = opts.note || defaultNote();
    var sh = UI.sheet();
    sh.setText(opts.title || '上传图片');
    sh.html(
      '<div class="iss-tip">' + note + '</div>' +
      '<div class="iss-pick">' +
        '<div class="iss-pick-item" id="iss-local"><div class="iss-pick-ic iss-tint-d">' + ICONS.folder + '</div><div style="flex:1;min-width:0;"><div class="iss-pick-t">本机图片</div><div class="iss-pick-s">从本机相册 / 文件中选择图片</div></div>' + chev() + '</div>' +
        '<div class="iss-pick-item" id="iss-camera"><div class="iss-pick-ic iss-tint-a">' + ICONS.camera + '</div><div style="flex:1;min-width:0;"><div class="iss-pick-t">拍摄上传</div><div class="iss-pick-s">调用相机现场拍摄照片</div></div>' + chev() + '</div>' +
        '<div class="iss-pick-item" id="iss-history"><div class="iss-pick-ic iss-tint-b">' + ICONS.image + '</div><div style="flex:1;min-width:0;"><div class="iss-pick-t">历史图片</div><div class="iss-pick-s">本 App 中已上传过的图片</div></div>' + chev() + '</div>' +
        '<div class="iss-pick-item" id="iss-wechat"><div class="iss-pick-ic iss-tint-c">' + ICONS.chat + '</div><div style="flex:1;min-width:0;"><div class="iss-pick-t">微信聊天记录</div><div class="iss-pick-s">微信会话中保存过的图片</div></div>' + chev() + '</div>' +
      '</div>'
    );
    sh.show();
    sh.body().addEventListener('click', function (e) {
      var row = e.target.closest('[id]');
      if (!row) return;
      if (row.id === 'iss-local') {
        UI.closeSheet();
        setTimeout(function () { runLocal(opts, {}); }, 260);
      } else if (row.id === 'iss-camera') {
        UI.closeSheet();
        setTimeout(function () {
          if (typeof opts.onCamera === 'function') opts.onCamera({ name: (opts.namePrefix || '图片') + (opts._localCount || 1) + '.jpg' });
          else openCameraGuide(opts, {});
        }, 260);
      } else if (row.id === 'iss-history') {
        UI.closeSheet();
        setTimeout(function () { openHistory(opts); }, 260);
      } else if (row.id === 'iss-wechat') {
        UI.closeSheet();
        setTimeout(function () { openWechatGuide(opts); }, 260);
      }
    });
  }

  return { open: open, icons: ICONS, exts: IMG_EXTS };
})();
