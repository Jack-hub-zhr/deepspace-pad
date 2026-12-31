// [deepspace-pad] Tablet layer: engine guardian + lite default + virtual gamepad.
// Recovery preview: ?crashtest=1 · full materials: ?full=1 · controls off: ?notouch=1
(() => {
  'use strict';
  const agent = navigator.userAgent;
  const tablet = /iPad/i.test(agent)
    || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
    || (/Android/i.test(agent) && !/Mobi/i.test(agent));
  if (!tablet || navigator.maxTouchPoints < 1) return;
  const params = new URLSearchParams(location.search);

  // Tablets default to the 8 GB-safe lite mode; ?full=1 opts back into scans.
  if (!params.has('lite') && !params.has('full') && !params.has('mobilegate')) {
    params.set('lite', '1');
    location.replace(location.pathname + '?' + params + location.hash);
    return;
  }

  // ---- Engine guardian -----------------------------------------------------
  const TEST = params.has('crashtest');
  const KEY = 'deepspace-pad.crash.v1';
  const GPU_ERR = /InvalidStateError|GPUCommandEncoder|GPUDevice|Unable to (?:make command encoder|finish)|device (?:is )?lost/i;
  let fired = false, deviceCount = 0, hits = [];
  const readAttempts = () => { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return 0; } };
  const bumpAttempts = () => { try { sessionStorage.setItem(KEY, String(readAttempts() + 1)); } catch {} };
  setTimeout(() => { if (!fired) { try { sessionStorage.removeItem(KEY); } catch {} } }, 60000);

  function note(msg) {
    if (fired || !GPU_ERR.test(String(msg || ''))) return;
    const now = performance.now();
    hits.push(now);
    while (hits.length && now - hits[0] > 3000) hits.shift();
    if (hits.length >= 6) trigger('flood', '渲染指令连续失败');
  }
  addEventListener('error', e => note(e.message || (e.error && e.error.message)));
  addEventListener('unhandledrejection', e => note(e.reason && (e.reason.message || e.reason)));

  // Watch the device the renderer actually holds (three calls adapter.requestDevice).
  function watchDevice(device) {
    const mine = ++deviceCount;
    try {
      device.lost.then(info => {
        if (fired) return;
        const reason = (info && info.reason) || 'unknown';
        const label = reason === 'destroyed' ? 'GPU 设备被销毁' : 'GPU 设备丢失（内存压力）';
        if (reason === 'destroyed') {
          setTimeout(() => { if (!fired && deviceCount === mine) trigger('lost', label); }, 1600);
        } else if (document.hidden) {
          const back = () => { if (!document.hidden) { removeEventListener('visibilitychange', back); trigger('lost', label); } };
          addEventListener('visibilitychange', back);
        } else trigger('lost', label);
      });
    } catch {}
    return device;
  }
  if (typeof GPUAdapter !== 'undefined' && GPUAdapter.prototype && GPUAdapter.prototype.requestDevice) {
    const orig = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = function (...a) { return orig.apply(this, a).then(watchDevice); };
  } else if (navigator.gpu && navigator.gpu.requestDevice) {
    const orig = navigator.gpu.requestDevice.bind(navigator.gpu);
    navigator.gpu.requestDevice = (...a) => orig(...a).then(watchDevice);
  }

  // The game prints its own error wall; catch it even when it never throws.
  let domHits = 0, domWindow = 0;
  function domNote(text) {
    if (fired || !GPU_ERR.test(text)) return;
    const now = performance.now();
    if (now - domWindow > 4000) { domHits = 0; domWindow = now; }
    if (++domHits >= 4) trigger('flood', '渲染指令连续失败');
  }
  const mo = new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      const t = n.textContent || '';
      if (t.length && t.length < 6000) domNote(t);
    }
  });
  const startWatch = () => {
    mo.observe(document.body, { childList: true, subtree: true });
    const boot = (document.body.textContent || '').match(/InvalidStateError/g);
    if (boot && boot.length >= 6) trigger('flood', '渲染指令连续失败');
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', startWatch);
  else startWatch();

  function restart(lite) {
    bumpAttempts();
    const p = new URLSearchParams(location.search);
    p.delete('crashtest');
    if (lite) { p.set('lite', '1'); p.set('quality', 'performance'); }
    location.replace(location.pathname + '?' + p.toString() + location.hash);
  }

  function trigger(kind, label) {
    if (fired) return;
    fired = true;
    window.requestAnimationFrame = () => 0; // device is gone; stop the throwing loop
    try { mo.disconnect(); } catch {}
    try {
      document.querySelectorAll('pre, [id*="error" i], [class*="error" i]').forEach(el => {
        if ((el.textContent || '').includes('InvalidStateError')) el.style.display = 'none';
      });
    } catch {}
    mount(kind, label);
  }

  function mount(kind, label) {
    const attempts = readAttempts();
    const auto = !TEST && attempts < 2;
    const st = document.createElement('style');
    st.textContent = `
      #cg{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:20px;
        background:#05070f;color:#eaf2ff;overflow:hidden;
        font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;
        -webkit-user-select:none;user-select:none}
      #cg .cg-nebula{position:absolute;inset:-20%;pointer-events:none;
        background:radial-gradient(900px 620px at 78% -8%,#1a2a52 0%,transparent 62%),
          radial-gradient(700px 520px at 8% 108%,#241a4d 0%,transparent 60%),
          radial-gradient(420px 300px at 50% 55%,rgba(45,212,191,.06) 0%,transparent 70%);
        animation:cg-breathe 14s ease-in-out infinite alternate}
      #cg .cg-stars{position:absolute;inset:-60px;pointer-events:none;opacity:.9;
        background-image:
          radial-gradient(1px 1px at 22px 34px,rgba(255,255,255,.85) 50%,transparent 51%),
          radial-gradient(1px 1px at 180px 120px,rgba(255,255,255,.5) 50%,transparent 51%),
          radial-gradient(1.5px 1.5px at 320px 60px,rgba(190,215,255,.8) 50%,transparent 51%),
          radial-gradient(1px 1px at 430px 210px,rgba(255,255,255,.55) 50%,transparent 51%),
          radial-gradient(1px 1px at 90px 300px,rgba(255,255,255,.45) 50%,transparent 51%),
          radial-gradient(1.5px 1.5px at 260px 380px,rgba(190,215,255,.6) 50%,transparent 51%),
          radial-gradient(1px 1px at 470px 330px,rgba(255,255,255,.5) 50%,transparent 51%);
        background-size:520px 420px;animation:cg-drift 90s linear infinite alternate}
      @keyframes cg-drift{to{transform:translate3d(46px,28px,0)}}
      @keyframes cg-breathe{to{transform:scale(1.05)}}
      @keyframes cg-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
      @keyframes cg-pulse{50%{opacity:.35}}
      #cg .cg-panel{position:relative;width:min(620px,100%);max-height:calc(100dvh - 40px);overflow:auto;
        padding:32px 28px 22px;border-radius:22px;background:rgba(13,20,38,.96);
        border:1px solid rgba(148,180,255,.18);box-shadow:0 24px 80px rgba(0,0,0,.6);
        animation:cg-in .45s cubic-bezier(.2,.9,.25,1) both;scrollbar-width:thin;scrollbar-color:#33507e transparent}
      #cg .cg-panel::-webkit-scrollbar{width:8px}
      #cg .cg-panel::-webkit-scrollbar-thumb{background:#33507e;border-radius:4px}
      #cg .cg-panel::-webkit-scrollbar-thumb:hover{background:#4f8dff}
      #cg .cg-panel::-webkit-scrollbar-track{background:transparent}
      #cg .cg-eyebrow{display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.22em;color:#93a7cc}
      #cg .cg-dot{width:8px;height:8px;border-radius:50%;background:#ff6b6b;box-shadow:0 0 12px #ff6b6b;animation:cg-pulse 1.6s infinite}
      #cg h1{margin:10px 0 8px;font-size:29px;font-weight:700;letter-spacing:.06em;
        background:linear-gradient(100deg,#eaf2ff,#9db8ff 55%,#c4b5fd);-webkit-background-clip:text;background-clip:text;color:transparent}
      #cg .cg-lead{font-size:14px;line-height:1.8;color:#b9c8e8}
      #cg .cg-lead b{color:#3ddc97;font-weight:600}
      #cg .cg-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0 12px}
      #cg .cg-stat{padding:10px 12px;border-radius:12px;background:rgba(79,141,255,.07);border:1px solid rgba(148,180,255,.14)}
      #cg .cg-stat span{display:block;font-size:11px;color:#93a7cc;letter-spacing:.08em}
      #cg .cg-stat b{font-size:14px;font-weight:600}
      #cg .ok{color:#3ddc97}#cg .warn{color:#f0b429}#cg .bad{color:#ff6b6b}#cg .info{color:#7fb0ff}
      #cg .cg-reason{font-size:12.5px;color:#ff9d9d;margin-bottom:16px}
      #cg button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
      #cg .cg-primary{display:flex;align-items:center;gap:14px;width:100%;min-height:60px;padding:12px 18px;
        border-radius:16px;background:linear-gradient(135deg,#3b82f6,#8b5cf6);text-align:left;
        box-shadow:0 10px 30px rgba(90,120,255,.35);transition:transform .12s ease}
      #cg .cg-primary:active{transform:scale(.97)}
      #cg .cg-btn-txt b{display:block;font-size:16.5px}
      #cg .cg-btn-txt small{font-size:12px;opacity:.85}
      #cg .cg-ring{width:36px;height:36px;flex:none}
      #cg .cg-ring circle{fill:none;stroke-width:3}
      #cg .cg-ring-bg{stroke:rgba(255,255,255,.25)}
      #cg .cg-ring-fg{stroke:#fff;stroke-linecap:round;stroke-dasharray:94.25;transform:rotate(-90deg);transform-origin:center;transition:stroke-dashoffset .1s linear}
      #cg .cg-row{display:flex;gap:10px;margin-top:10px}
      #cg .cg-second,#cg .cg-ghost{flex:1;min-height:50px;border-radius:14px;font-size:14.5px;transition:transform .12s ease}
      #cg .cg-second{background:rgba(148,180,255,.12);border:1px solid rgba(148,180,255,.25)}
      #cg .cg-ghost{background:transparent;border:1px solid rgba(148,180,255,.16);color:#93a7cc}
      #cg .cg-second:active,#cg .cg-ghost:active{transform:scale(.97)}
      #cg .cg-tips{margin:18px 0 6px;padding-left:18px;font-size:12.5px;line-height:2;color:#93a7cc}
      #cg .cg-cloud{display:inline-block;margin-top:6px;font-size:13px;color:#7fb0ff;text-decoration:none;border-bottom:1px solid rgba(127,176,255,.4)}
      #cg footer{margin-top:16px;font-size:11.5px;color:#67789a}
      #cg footer a{color:#93a7cc}
      @media (max-height:560px){#cg h1{font-size:24px}#cg .cg-panel{padding:22px 20px 16px}}`;
    document.head.appendChild(st);
    const root = document.createElement('div');
    root.id = 'cg';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML = `
      <div class="cg-nebula"></div><div class="cg-stars"></div>
      <section class="cg-panel">
        <p class="cg-eyebrow"><span class="cg-dot"></span>DEEP SPACE · 引擎监护</p>
        <h1>图形引擎失速</h1>
        <p class="cg-lead">宇宙已完整下载并缓存，但这台 iPad 的显存不足以继续渲染，WebGPU 设备被系统回收。<b>重启不会重新下载。</b></p>
        <div class="cg-stats">
          <div class="cg-stat"><span>磁盘缓存</span><b id="cg-cache" class="info">检测中…</b></div>
          <div class="cg-stat"><span>WEBGPU</span><b class="${navigator.gpu ? 'ok' : 'bad'}">${navigator.gpu ? '可用' : '不可用'}</b></div>
          <div class="cg-stat"><span>画质</span><b class="info">${(params.get('quality') || '自动').toUpperCase()}</b></div>
          <div class="cg-stat"><span>已自动重启</span><b class="${attempts ? 'warn' : 'ok'}">${attempts} 次</b></div>
        </div>
        <p class="cg-reason">◈ ${label}${kind === 'test' ? '（预览模式）' : ''}</p>
        <button type="button" id="cg-lite" class="cg-primary">
          <svg viewBox="0 0 36 36" class="cg-ring" aria-hidden="true"><circle cx="18" cy="18" r="15" class="cg-ring-bg"/><circle cx="18" cy="18" r="15" class="cg-ring-fg" id="cg-ring"/></svg>
          <span class="cg-btn-txt"><b>重新启动 · 轻量模式</b><small id="cg-sub">${auto ? '10 秒后自动重启' : '点按立即重启'}</small></span>
        </button>
        <div class="cg-row">
          <button type="button" id="cg-asis" class="cg-second">原样重试</button>
          <button type="button" id="cg-stay" class="cg-ghost">留在此页</button>
        </div>
        <ul class="cg-tips">
          <li>重启前关闭其他 App 与 Safari 标签页，给显存腾出空间</li>
          <li>保持横屏、屏幕常亮；切后台会冻结加载</li>
          <li>若连续失速，8GB 内存已到物理极限——云端串流可秒进且本机零负担</li>
        </ul>
        <a class="cg-cloud" href="https://github.com/Jack-hub-zhr/deepspace/blob/main/gpu-host/README.md" target="_blank" rel="noopener">云端秒进方案 ↗</a>
        <footer>基于 <a href="https://github.com/Eray114514/Deep-Space" target="_blank" rel="noopener">Eray114514 的 深空 Deep Space</a></footer>
      </section>`;
    document.body.appendChild(root);
    document.documentElement.style.overflow = 'hidden';

    const cacheEl = root.querySelector('#cg-cache');
    if (self.caches) {
      caches.keys().then(ks => {
        const ok = ks.some(k => k.startsWith('deepspace-pad-'));
        cacheEl.textContent = ok ? '已建立 · 免下载' : '未建立';
        cacheEl.className = ok ? 'ok' : 'warn';
      }).catch(() => { cacheEl.textContent = '未知'; cacheEl.className = 'warn'; });
    } else { cacheEl.textContent = '不支持'; cacheEl.className = 'warn'; }

    root.querySelector('#cg-lite').addEventListener('click', () => restart(true));
    root.querySelector('#cg-asis').addEventListener('click', () => restart(false));
    const ring = root.querySelector('#cg-ring'), sub = root.querySelector('#cg-sub');
    let timer = null;
    const stopAuto = () => { if (timer) { clearInterval(timer); timer = null; } ring.style.display = 'none'; };
    root.querySelector('#cg-stay').addEventListener('click', () => { stopAuto(); sub.textContent = '已取消自动重启'; });
    if (auto) {
      let left = 10;
      timer = setInterval(() => {
        left -= 0.1;
        ring.style.strokeDashoffset = String(94.25 * (1 - Math.max(left, 0) / 10));
        sub.textContent = `${Math.ceil(Math.max(left, 0))} 秒后自动重启`;
        if (left <= 0) { clearInterval(timer); restart(true); }
      }, 100);
    } else {
      ring.style.display = 'none';
      if (attempts >= 2) sub.textContent = '已自动重启 2 次仍失速，建议关闭其他 App 或改用云端';
    }
  }

  if (TEST) {
    const preview = () => setTimeout(() => trigger('test', '引擎监护预览'), 900);
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', preview);
    else preview();
  }

  // ---- Virtual gamepad ------------------------------------------------------
  if (params.has('notouch')) return;
  const NB = 17;
  const buttons = Array.from({ length: NB }, () => ({ pressed: false, touched: false, value: 0 }));
  const axes = [0, 0, 0, 0];
  const pad = {
    id: 'Deep Space Touch (STANDARD GAMEPAD)',
    mapping: 'standard', index: 0, connected: true,
    timestamp: performance.now(), axes, buttons, hapticActuators: [],
    vibrationActuator: { playEffect: () => Promise.resolve('complete'), reset: () => Promise.resolve('complete') },
  };
  const stamp = () => { pad.timestamp = performance.now(); };
  const real = navigator.getGamepads ? navigator.getGamepads.bind(navigator) : () => [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => { const list = Array.from(real() || []); list[0] = pad; return list; },
  });
  let announced = false;
  const announce = () => {
    if (announced) return; announced = true;
    try { window.dispatchEvent(new GamepadEvent('gamepadconnected', { gamepad: pad })); }
    catch { const e = new Event('gamepadconnected'); e.gamepad = pad; window.dispatchEvent(e); }
  };
  const setBtn = (i, v) => { const b = buttons[i]; b.value = v; b.pressed = v > 0.5; b.touched = v > 0; stamp(); announce(); };
  const setAxis = (i, v) => { axes[i] = Math.max(-1, Math.min(1, v)); stamp(); announce(); };

  const build = () => {
    const css = document.createElement('style');
    css.textContent = `
      #tp-root{position:fixed;inset:0;pointer-events:none;z-index:2147483000;
        font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
        -webkit-user-select:none;user-select:none}
      #tp-root .tp-el{pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent}
      #tp-look{position:fixed;left:45%;right:0;top:14%;bottom:0;z-index:30;pointer-events:auto;touch-action:none}
      .tp-btn{position:fixed;display:flex;align-items:center;justify-content:center;
        border-radius:50%;background:rgba(10,16,28,.55);border:1px solid rgba(255,255,255,.28);
        color:#eaf2ff;font-weight:600;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
      .tp-btn.on{background:rgba(90,140,255,.75)}
      .tp-pill{border-radius:22px;font-size:13px}
      #tp-stick{position:fixed;left:26px;bottom:26px;width:132px;height:132px;border-radius:50%;
        background:rgba(10,16,28,.45);border:1px solid rgba(255,255,255,.25)}
      #tp-knob{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px 0 0 -28px;
        border-radius:50%;background:rgba(160,190,255,.85)}
      #tp-chip{position:fixed;left:12px;top:12px;width:44px;height:44px;font-size:20px;z-index:2147483001}
      #tp-root.tp-hidden .tp-el:not(#tp-chip){display:none}
      #tp-root.tp-hidden #tp-look{display:none}`;
    document.head.appendChild(css);
    const root = document.createElement('div');
    root.id = 'tp-root';
    document.body.appendChild(root);
    const look = document.createElement('div');
    look.id = 'tp-look';
    root.appendChild(look);

    const mkBtn = (label, i, style) => {
      const el = document.createElement('div');
      el.className = 'tp-btn tp-el' + (style.pill ? ' tp-pill' : '');
      el.textContent = label;
      el.setAttribute('role', 'button');
      Object.assign(el.style, style.css);
      const down = e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); el.classList.add('on'); setBtn(i, 1); };
      const up = e => { e.preventDefault(); el.classList.remove('on'); setBtn(i, 0); };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      root.appendChild(el);
      return el;
    };
    const S = (w, extra) => ({ width: w + 'px', height: w + 'px', fontSize: Math.round(w * 0.32) + 'px', ...extra });
    mkBtn('推进', 7, { css: S(84, { right: '22px', bottom: '24px' }) });
    mkBtn('倒退', 6, { css: S(60, { right: '118px', bottom: '30px' }) });
    mkBtn('A', 0, { css: S(56, { right: '238px', bottom: '26px' }) });
    mkBtn('B', 1, { css: S(56, { right: '182px', bottom: '82px' }) });
    mkBtn('X', 2, { css: S(56, { right: '294px', bottom: '82px' }) });
    mkBtn('Y', 3, { css: S(56, { right: '238px', bottom: '138px' }) });
    mkBtn('⏸', 9, { pill: true, css: S(44, { right: '12px', top: '12px' }) });
    mkBtn('星图', 8, { pill: true, css: { width: '58px', height: '44px', right: '64px', top: '12px' } });
    mkBtn('轮盘', 4, { pill: true, css: { width: '58px', height: '44px', right: '130px', top: '12px' } });
    mkBtn('巡航', 10, { pill: true, css: { width: '58px', height: '44px', right: '196px', top: '12px' } });

    const stick = document.createElement('div');
    stick.id = 'tp-stick'; stick.className = 'tp-el';
    const knob = document.createElement('div');
    knob.id = 'tp-knob'; stick.appendChild(knob);
    root.appendChild(stick);
    let sid = null;
    const stickMove = e => {
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const m = Math.hypot(dx, dy), max = 52;
      if (m > max) { dx = dx / m * max; dy = dy / m * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      setAxis(0, dx / max); setAxis(1, dy / max);
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); sid = e.pointerId; stick.setPointerCapture(sid); stickMove(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === sid) stickMove(e); });
    const stickEnd = e => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; setAxis(0, 0); setAxis(1, 0); };
    stick.addEventListener('pointerup', stickEnd);
    stick.addEventListener('pointercancel', stickEnd);

    let lid = null, lx = 0, ly = 0, ax = 0, ay = 0;
    look.addEventListener('pointerdown', e => { e.preventDefault(); lid = e.pointerId; look.setPointerCapture(lid); lx = e.clientX; ly = e.clientY; announce(); });
    look.addEventListener('pointermove', e => {
      if (e.pointerId !== lid) return;
      ax += (e.clientX - lx) / 11; ay += (e.clientY - ly) / 11;
      lx = e.clientX; ly = e.clientY;
    });
    const lookEnd = e => { if (e.pointerId === lid) { lid = null; ax = ay = 0; setAxis(2, 0); setAxis(3, 0); } };
    look.addEventListener('pointerup', lookEnd);
    look.addEventListener('pointercancel', lookEnd);
    const frame = () => {
      requestAnimationFrame(frame);
      if (lid !== null || Math.abs(ax) > 0.001 || Math.abs(ay) > 0.001) {
        setAxis(2, ax); setAxis(3, ay);
        ax *= 0.55; ay *= 0.55;
      }
    };
    requestAnimationFrame(frame);

    const chip = document.createElement('div');
    chip.id = 'tp-chip'; chip.className = 'tp-btn tp-el'; chip.textContent = '🎮';
    chip.addEventListener('pointerdown', e => {
      e.preventDefault(); root.classList.toggle('tp-hidden');
      chip.classList.toggle('on', !root.classList.contains('tp-hidden'));
    });
    root.appendChild(chip);
    document.addEventListener('contextmenu', e => { if (root.contains(e.target) || e.target === look) e.preventDefault(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
