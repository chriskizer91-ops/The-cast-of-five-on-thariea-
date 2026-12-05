// controls.js (3D lands): one thumb stick, one action button, and a drag to turn the camera. Nothing else on screen.
// No imports. Built from game/room/controls.js (the painted rooms), with the right side of the screen turning the camera.
//   - Left half: the stick appears where the left thumb lands and follows it.
//   - Right half: drag to turn the camera (and tilt it up and down). Both thumbs can work at once.
//   - The one button sits lower right; it glows when there is something to do.
//   - Laptop: WASD or the arrows walk (Shift walks slowly), the mouse drags the camera, Space, Enter or E is the button.
//   const c = makeControls(document.body, { onAction }); each frame: c.poll() -> { x, y (screen directions, y down), m (0..1) },
//   c.takeLook() -> { dx, dy } pixels dragged since the last call; c.lookAge: seconds since the camera was last dragged
export function makeControls(parent, { onAction } = {}) {
  const css = `
.wc-layer{position:fixed;inset:0;touch-action:none;-webkit-user-select:none;user-select:none;z-index:5}
.wc-base{position:fixed;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:2px solid rgba(243,232,214,.32);
  background:radial-gradient(circle,rgba(29,22,38,.10),rgba(29,22,38,.32));pointer-events:none;opacity:0;transition:opacity .15s;z-index:6}
.wc-base.on{opacity:1}
.wc-knob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;
  background:radial-gradient(circle at 40% 35%,rgba(243,232,214,.75),rgba(231,185,106,.45));box-shadow:0 0 12px rgba(231,185,106,.35)}
.wc-hint{position:fixed;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(26px + env(safe-area-inset-bottom,0px));width:76px;height:76px;
  border-radius:50%;border:2px dashed rgba(243,232,214,.22);pointer-events:none;z-index:6;transition:opacity .4s}
.wc-btn{position:fixed;right:calc(22px + env(safe-area-inset-right,0px));bottom:calc(30px + env(safe-area-inset-bottom,0px));width:76px;height:76px;
  border-radius:50%;border:2px solid rgba(243,232,214,.38);background:radial-gradient(circle at 40% 35%,rgba(70,55,90,.55),rgba(29,22,38,.55));
  z-index:7;touch-action:none;display:flex;align-items:center;justify-content:center;transition:border-color .2s, box-shadow .2s, transform .08s}
.wc-btn i{display:block;width:22px;height:22px;border-radius:50%;border:2px solid rgba(243,232,214,.55)}
.wc-btn.ready{border-color:#e7b96a;box-shadow:0 0 18px rgba(231,185,106,.55)}
.wc-btn.ready i{border-color:#e7b96a;background:rgba(231,185,106,.35)}
.wc-btn.down{transform:scale(.92)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const layer = document.createElement('div'); layer.className = 'wc-layer';
  const base = document.createElement('div'); base.className = 'wc-base'; base.innerHTML = '<div class="wc-knob"></div>';
  const hint = document.createElement('div'); hint.className = 'wc-hint';
  const btn = document.createElement('div'); btn.className = 'wc-btn'; btn.innerHTML = '<i></i>'; btn.setAttribute('aria-label', 'Action');
  parent.append(layer, base, hint, btn);
  const knob = base.firstChild, R = 52;
  const stick = { x: 0, y: 0, m: 0 };
  const look = { dx: 0, dy: 0 };
  let sid = null, ox = 0, oy = 0, lid = null, lx = 0, ly = 0, lookT = 0, enabled = true;

  function setStick(dx, dy) {
    const L = Math.hypot(dx, dy), k = L > R ? R / L : 1;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    const m = Math.min(1, L / R); stick.m = m < 0.08 ? 0 : m; stick.x = L ? dx / L : 0; stick.y = L ? dy / L : 0;
  }
  const cap = (e) => { try { layer.setPointerCapture(e.pointerId); } catch (err) { /* some browsers refuse capture for touches; moves still arrive */ } };
  layer.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    if (e.clientX < innerWidth * 0.5) {
      if (sid !== null) return;
      sid = e.pointerId; ox = e.clientX; oy = e.clientY;
      base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on'); hint.style.opacity = 0;
      cap(e); setStick(0, 0);
    } else {
      if (lid !== null) return;
      lid = e.pointerId; lx = e.clientX; ly = e.clientY; cap(e);
    }
    e.preventDefault();
  });
  layer.addEventListener('pointermove', (e) => {
    if (e.pointerId === sid) { setStick(e.clientX - ox, e.clientY - oy); e.preventDefault(); }
    else if (e.pointerId === lid) { look.dx += e.clientX - lx; look.dy += e.clientY - ly; lx = e.clientX; ly = e.clientY; lookT = 0; e.preventDefault(); }
  });
  const up = (e) => {
    if (e.pointerId === sid) { sid = null; base.classList.remove('on'); setStick(0, 0); }
    if (e.pointerId === lid) lid = null;
  };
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
  function poll(dt = 0) {
    lookT += dt;
    if (!enabled) { stick.x = stick.y = stick.m = 0; return stick; }
    if (sid === null && keys.size) {
      const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      const L = Math.hypot(x, y);
      stick.x = L ? x / L : 0; stick.y = L ? y / L : 0; stick.m = L ? (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.5 : 1) : 0;
    } else if (sid === null) { stick.x = stick.y = stick.m = 0; }
    return stick;
  }
  function takeLook() { const o = { dx: look.dx, dy: look.dy }; look.dx = look.dy = 0; return o; }
  return {
    stick, poll, press, takeLook,
    get lookAge() { return lid !== null ? 0 : lookT; },
    set ready(v) { btn.classList.toggle('ready', !!v); },
    set enabled(v) { enabled = !!v; if (!v && sid !== null) { sid = null; base.classList.remove('on'); setStick(0, 0); } },
    get enabled() { return enabled; },
    layer, button: btn
  };
}
