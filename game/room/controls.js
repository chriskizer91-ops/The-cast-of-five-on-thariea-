// controls.js: one thumb stick and one action button, and nothing else on the screen. No imports.
// The stick appears where the thumb lands on the lower left of the screen and follows it; the button sits lower right.
// A keyboard works too (arrows or WASD to walk, Shift to walk slowly, Space, Enter or E for the button), and a mouse
// can drag the stick, so the room can be played on a laptop.
//   const c = makeControls(document.body, { onAction }); each frame: c.stick -> { x, y (screen directions, y down), m (0..1) }
export function makeControls(parent, { onAction } = {}) {
  const css = `
.rc-layer{position:fixed;inset:0;touch-action:none;-webkit-user-select:none;user-select:none;z-index:5}
.rc-base{position:fixed;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:2px solid rgba(243,232,214,.32);
  background:radial-gradient(circle,rgba(29,22,38,.10),rgba(29,22,38,.32));pointer-events:none;opacity:0;transition:opacity .15s;z-index:6}
.rc-base.on{opacity:1}
.rc-knob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;
  background:radial-gradient(circle at 40% 35%,rgba(243,232,214,.75),rgba(231,185,106,.45));box-shadow:0 0 12px rgba(231,185,106,.35)}
.rc-hint{position:fixed;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(26px + env(safe-area-inset-bottom,0px));width:76px;height:76px;
  border-radius:50%;border:2px dashed rgba(243,232,214,.22);pointer-events:none;z-index:6;transition:opacity .4s}
.rc-btn{position:fixed;right:calc(22px + env(safe-area-inset-right,0px));bottom:calc(30px + env(safe-area-inset-bottom,0px));width:76px;height:76px;
  border-radius:50%;border:2px solid rgba(243,232,214,.38);background:radial-gradient(circle at 40% 35%,rgba(70,55,90,.55),rgba(29,22,38,.55));
  z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:border-color .2s, box-shadow .2s, transform .08s}
.rc-btn i{display:block;width:22px;height:22px;border-radius:50%;border:2px solid rgba(243,232,214,.55)}
.rc-btn.ready{border-color:#e7b96a;box-shadow:0 0 18px rgba(231,185,106,.55)}
.rc-btn.ready i{border-color:#e7b96a;background:rgba(231,185,106,.35)}
.rc-btn.down{transform:scale(.92)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const layer = document.createElement('div'); layer.className = 'rc-layer';
  const base = document.createElement('div'); base.className = 'rc-base'; base.innerHTML = '<div class="rc-knob"></div>';
  const hint = document.createElement('div'); hint.className = 'rc-hint';
  const btn = document.createElement('div'); btn.className = 'rc-btn'; btn.innerHTML = '<i></i>'; btn.setAttribute('aria-label', 'Action');
  parent.append(layer, base, hint, btn);
  const knob = base.firstChild, R = 52;
  const stick = { x: 0, y: 0, m: 0 };
  let sid = null, ox = 0, oy = 0, enabled = true;

  function setStick(dx, dy) {
    const L = Math.hypot(dx, dy), k = L > R ? R / L : 1;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    const m = Math.min(1, L / R); stick.m = m < 0.08 ? 0 : m; stick.x = L ? dx / L : 0; stick.y = L ? dy / L : 0;
  }
  layer.addEventListener('pointerdown', (e) => {
    if (sid !== null || !enabled) return;
    if (e.clientX > innerWidth * 0.62) { press(e); return; }      // a tap on the right side counts as the button
    sid = e.pointerId; ox = e.clientX; oy = e.clientY;
    base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on'); hint.style.opacity = 0;
    try { layer.setPointerCapture(e.pointerId); } catch (err) { /* some browsers refuse capture for touches; moves still arrive */ }
    setStick(0, 0); e.preventDefault();
  });
  layer.addEventListener('pointermove', (e) => { if (e.pointerId === sid) { setStick(e.clientX - ox, e.clientY - oy); e.preventDefault(); } });
  const up = (e) => { if (e.pointerId === sid) { sid = null; base.classList.remove('on'); setStick(0, 0); } };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  function press(e) { if (e) e.preventDefault(); btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 110); if (onAction) onAction(); }
  btn.addEventListener('pointerdown', press);

  const keys = new Set();
  addEventListener('keydown', (e) => {
    if (['Space', 'Enter', 'KeyE', 'NumpadEnter'].includes(e.code)) { if (!e.repeat) press(); e.preventDefault(); return; }
    keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // each frame: the keyboard, if it is in use, speaks for the stick
  function poll() {
    if (!enabled) { stick.x = stick.y = stick.m = 0; return stick; }
    if (sid === null && keys.size) {
      const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      const L = Math.hypot(x, y);
      stick.x = L ? x / L : 0; stick.y = L ? y / L : 0; stick.m = L ? (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.5 : 1) : 0;
    } else if (sid === null) { stick.x = stick.y = stick.m = 0; }
    return stick;
  }
  return {
    stick, poll, press,
    set ready(v) { btn.classList.toggle('ready', !!v); },
    set enabled(v) { enabled = !!v; if (!v && sid !== null) { sid = null; base.classList.remove('on'); setStick(0, 0); } },
    get enabled() { return enabled; },
    layer, button: btn
  };
}
