/* ============================================================
   Engchain3.0 Deck · 交互与动效 v3.1
   ============================================================ */

// ---------- Reveal 初始化 ----------
Reveal.initialize({
  hash: true,
  slideNumber: 'c/t',
  transition: 'slide',
  transitionSpeed: 'default',
  touch: true,
  width: 1920,
  height: 1080,
  margin: 0.04,
});

// ---------- 1. 文字逐词进场 ----------
function splitWords(el) {
  if (el.dataset.splitDone) return;
  const text = el.textContent.trim();
  el.textContent = '';
  const words = text.split(/(\s+)/);
  let i = 0;
  words.forEach(w => {
    if (/^\s+$/.test(w)) {
      el.appendChild(document.createTextNode(w));
    } else {
      const span = document.createElement('span');
      span.className = 'word';
      span.style.transitionDelay = (i * 45) + 'ms';
      span.textContent = w;
      el.appendChild(span);
      i++;
    }
  });
  el.dataset.splitDone = '1';
  // 下一帧触发动画
  requestAnimationFrame(() => {
    el.querySelectorAll('.word').forEach(w => w.classList.add('in'));
  });
}

// ---------- 2. 数字计数 ----------
function animateCount(el) {
  if (el.dataset.counted) return;
  const target = parseFloat(el.dataset.count);
  const decimals = parseInt(el.dataset.decimals || '0');
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  const duration = 1400;
  const start = performance.now();

  function frame(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const val = target * eased;
    const formatted = decimals > 0
      ? val.toFixed(decimals)
      : Math.round(val).toLocaleString('en-US');
    el.textContent = prefix + formatted + suffix;
    if (t < 1) requestAnimationFrame(frame);
    else el.dataset.counted = '1';
  }
  requestAnimationFrame(frame);
}

// ---------- 3. Tab ----------
function initTabs() {
  document.querySelectorAll('.tabs').forEach(tabs => {
    tabs.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const group = tabs.dataset.group;
        tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll(`.tab-panel[data-group="${group}"]`).forEach(p => p.classList.remove('active'));
        const panel = document.querySelector(`.tab-panel[data-group="${group}"][data-tab="${tab.dataset.tab}"]`);
        if (panel) {
          panel.classList.add('active');
          panel.querySelectorAll('[data-count]').forEach(el => {
            delete el.dataset.counted;
            animateCount(el);
          });
        }
      });
    });
  });
}

// ---------- 4. Tour ----------
let tourState = { playing: false, step: 0, timer: null, box: null, tip: null, dots: [] };

function setupTour(slideEl) {
  const configName = slideEl.dataset.tour;
  if (!configName || !window.TOURS || !TOURS[configName]) return;
  const config = TOURS[configName];

  // 找 ip-screen 作为定位参考
  const ref = slideEl.querySelector('.ip-screen') || slideEl.querySelector('.iphone-screen') || slideEl.querySelector('.monitor-screen');
  if (!ref) return;

  let overlay = slideEl.querySelector('.tour-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'tour-overlay';
    slideEl.appendChild(overlay);
  }
  overlay.innerHTML = `
    <div class="tour-box"></div>
    <div class="tour-tip"></div>
    <div class="tour-progress"></div>
  `;

  let btn = slideEl.querySelector('.tour-launch');
  if (!btn) {
    btn = document.createElement('button');
    btn.className = 'tour-launch';
    btn.textContent = '▶ 自动巡游';
    slideEl.appendChild(btn);
  }
  btn.onclick = () => startTour(slideEl, config, ref);

  const progress = overlay.querySelector('.tour-progress');
  config.steps.forEach(() => {
    const d = document.createElement('div');
    d.className = 'tour-dot';
    progress.appendChild(d);
  });
}

function startTour(slideEl, config, ref) {
  if (tourState.playing) return;
  tourState.playing = true;
  tourState.step = 0;
  tourState.box = slideEl.querySelector('.tour-box');
  tourState.tip = slideEl.querySelector('.tour-tip');
  tourState.dots = slideEl.querySelectorAll('.tour-dot');

  function showStep() {
    if (tourState.step >= config.steps.length) { stopTour(); return; }
    const step = config.steps[tourState.step];
    const refRect = ref.getBoundingClientRect();
    const slideRect = slideEl.getBoundingClientRect();

    const x = refRect.left - slideRect.left + refRect.width * (step.x / 100);
    const y = refRect.top - slideRect.top + refRect.height * (step.y / 100);
    const w = refRect.width * (step.w / 100);
    const h = refRect.height * (step.h / 100);

    tourState.box.style.left = x + 'px';
    tourState.box.style.top = y + 'px';
    tourState.box.style.width = w + 'px';
    tourState.box.style.height = h + 'px';
    tourState.box.classList.add('active');

    tourState.tip.textContent = step.tip;
    // 气泡放在框右侧，如果超出则放左侧
    const tipX = x + w + 24;
    tourState.tip.style.left = Math.min(tipX, slideRect.width - 360) + 'px';
    tourState.tip.style.top = Math.max(y, 20) + 'px';
    tourState.tip.classList.add('active');

    tourState.dots.forEach((d, i) => d.classList.toggle('active', i === tourState.step));

    tourState.step++;
    tourState.timer = setTimeout(showStep, step.dur);
  }
  showStep();
}

function stopTour() {
  tourState.playing = false;
  if (tourState.timer) clearTimeout(tourState.timer);
  if (tourState.box) tourState.box.classList.remove('active');
  if (tourState.tip) tourState.tip.classList.remove('active');
  tourState.dots.forEach(d => d.classList.remove('active'));
}

// ---------- 5. iframe 懒加载 + 强制填满 ----------
function forceFill(iframe) {
  let attempts = 0;
  const timer = setInterval(() => {
    attempts++;
    try {
      const doc = iframe.contentDocument;
      if (doc && doc.readyState === 'complete' && doc.body) {
        if (!doc.getElementById('deck-fill-style')) {
          const css = `
            html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;background:#fff!important;overflow:hidden;}
            .phone{width:100%!important;height:100%!important;margin:0!important;border-radius:0!important;box-shadow:none!important;max-width:100%!important;max-height:100%!important;transform:none!important;}
          `;
          const style = doc.createElement('style');
          style.id = 'deck-fill-style';
          style.textContent = css;
          doc.head.appendChild(style);
        }
        clearInterval(timer);
      }
    } catch(e) {}
    if (attempts > 30) clearInterval(timer);
  }, 100);
}

function initLazyIframes() {
  const iframes = document.querySelectorAll('iframe[data-src]');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const iframe = entry.target;
        forceFill(iframe);
        if (!iframe.src || iframe.src === 'about:blank') iframe.src = iframe.dataset.src;
        observer.unobserve(iframe);
      }
    });
  }, { rootMargin: '200px' });
  iframes.forEach(f => observer.observe(f));
}

// ---------- 6. slide 进入时触发 ----------
function activateSlide(slideEl) {
  // 拆词
  slideEl.querySelectorAll('.split-words').forEach(splitWords);
  // 计数
  slideEl.querySelectorAll('[data-count]').forEach(animateCount);
  // tour
  setupTour(slideEl);
}

Reveal.on('slidechanged', (event) => {
  stopTour();
  activateSlide(event.currentSlide);
});
Reveal.on('ready', (event) => {
  activateSlide(event.currentSlide);
});

// ---------- 7. 键盘 ----------
document.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '9' && !e.metaKey && !e.ctrlKey) {
    const chapter = parseInt(e.key);
    const slides = document.querySelectorAll('.slide[data-chapter]');
    for (const s of slides) {
      if (parseInt(s.dataset.chapter) === chapter) { Reveal.slide(s); break; }
    }
  }
  if (e.key === '.') {
    if (tourState.playing) stopTour();
    else { const cur = Reveal.getCurrentSlide(); if (cur) setupTour(cur); }
  }
});

// ---------- init ----------
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initLazyIframes();
  // 对所有已加载的 iframe 强制填满（包括直接 src 的）
  document.querySelectorAll('iframe').forEach(f => forceFill(f));
});
