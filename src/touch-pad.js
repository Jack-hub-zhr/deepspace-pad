// [deepspace-pad] Touch controls for tablets.
// Emulates a Standard Gamepad so the game's own controller support
// (src/gamepad.js + src/pad-bindings.js) drives everything: sticks, triggers,
// the quick wheel (LB), star map (VIEW), pause (MENU). No game code is patched.
// Disable with ?notouch=1. Toggle the overlay with the chip in the corner.
(() => {
  const agent = navigator.userAgent;
  const tablet = /iPad/i.test(agent)
    || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
    || (/Android/i.test(agent) && !/Mobi/i.test(agent));
  if (!tablet || navigator.maxTouchPoints < 1) return;
  if (new URLSearchParams(location.search).has('notouch')) return;

  const NB = 17; // Standard Gamepad: A B X Y LB RB LT RT VIEW MENU LS RS UP DOWN LEFT RIGHT HOME
  const buttons = Array.from({ length: NB }, () => ({ pressed: false, touched: false, value: 0 }));
  const axes = [0, 0, 0, 0];
  const pad = {
    id: 'Deep Space Touch (STANDARD GAMEPAD)',
    mapping: 'standard', index: 0, connected: true,
    timestamp: performance.now(), axes, buttons, hapticActuators: [],
    vibrationActuator: {
      playEffect: () => Promise.resolve('complete'),
      reset: () => Promise.resolve('complete'),
    },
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
  const setBtn = (i, v) => {
    const b = buttons[i]; b.value = v; b.pressed = v > 0.5; b.touched = v > 0; stamp(); announce();
  };
  const setAxis = (i, v) => { axes[i] = Math.max(-1, Math.min(1, v)); stamp(); announce(); };

  const build = () => {
    const css = document.createElement('style');
    css.textContent = `
      #tp-root{position:fixed;inset:0;pointer-events:none;z-index:2147483000;
        font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
        -webkit-user-select:none;user-select:none}
      #tp-root .tp-el{pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent}
      #tp-look{position:fixed;left:45%;right:0;top:14%;bottom:0;z-index:30;
        pointer-events:auto;touch-action:none}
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
      #tp-root.tp-hidden #tp-look{display:none}
    `;
    document.head.appendChild(css);
    const root = document.createElement('div');
    root.id = 'tp-root';
    document.body.appendChild(root);

    const look = document.createElement('div');
    look.id = 'tp-look';
    root.appendChild(look);

    const mkBtn = (label, i, style, hold = true) => {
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
    // Triggers (hold): RT throttle / LT reverse — analog full-on, like any button.
    mkBtn('推进', 7, { css: S(84, { right: '22px', bottom: '24px' }) });
    mkBtn('倒退', 6, { css: S(60, { right: '118px', bottom: '30px' }) });
    // Face diamond: A interact·jump / B view·crouch / X land·reload / Y pulse·jump.
    mkBtn('A', 0, { css: S(56, { right: '238px', bottom: '26px' }) });
    mkBtn('B', 1, { css: S(56, { right: '182px', bottom: '82px' }) });
    mkBtn('X', 2, { css: S(56, { right: '294px', bottom: '82px' }) });
    mkBtn('Y', 3, { css: S(56, { right: '238px', bottom: '138px' }) });
    // Top row: pause / star map / quick wheel / cruise·sprint.
    mkBtn('⏸', 9, { pill: true, css: S(44, { right: '12px', top: '12px' }) });
    mkBtn('星图', 8, { pill: true, css: { width: '58px', height: '44px', right: '64px', top: '12px' } });
    mkBtn('轮盘', 4, { pill: true, css: { width: '58px', height: '44px', right: '130px', top: '12px' } });
    mkBtn('巡航', 10, { pill: true, css: { width: '58px', height: '44px', right: '196px', top: '12px' } });

    // Left stick: walk / strafe (axes 0,1).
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
    const stickEnd = e => {
      if (e.pointerId !== sid) return; sid = null;
      knob.style.transform = ''; setAxis(0, 0); setAxis(1, 0);
    };
    stick.addEventListener('pointerup', stickEnd);
    stick.addEventListener('pointercancel', stickEnd);

    // Look zone: drag to turn (axes 2,3), rate-based with a short glide.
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

    // Toggle chip: hide the overlay while using menus / the star map.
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
