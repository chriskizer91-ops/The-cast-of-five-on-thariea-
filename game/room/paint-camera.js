// paint-camera.js: the camera a painting was made with, rebuilt so 3D things line up with what is painted.
// ES module; three.js is passed in.
//
// The camera is level (it does not tilt down), because the painter kept upright things upright; its lens is shifted
// instead, so the horizon sits on the row the painter put it. Distances are metres; places in the picture are painting
// pixels (u across from the left, v down from the top). The camera stands at (0, height, 0) and looks down -z.
//   cam: { w, h: the painting's size in pixels; f: focal length in pixels; cx: the picture's middle column;
//          horizon: the horizon's row; height: how high the camera stands, metres }
export function makePaintCamera(THREE, cam) {
  const fullW = 2 * Math.max(cam.cx, cam.w - cam.cx), padX = fullW / 2 - cam.cx;
  const fullH = 2 * Math.max(cam.horizon, cam.h - cam.horizon), padY = fullH / 2 - cam.horizon;
  const fov = 2 * Math.atan(fullH / 2 / cam.f) * 180 / Math.PI;
  const camera = new THREE.PerspectiveCamera(fov, fullW / fullH, 0.1, 400);
  camera.position.set(0, cam.height, 0);
  camera.updateMatrixWorld(true);

  // the part of the painting the screen shows (painting pixels); the camera itself never moves
  const win = { x: 0, y: 0, w: cam.w, h: cam.h };
  function setWindow(x, y, w, h) {
    win.x = x; win.y = y; win.w = w; win.h = h;
    camera.setViewOffset(fullW, fullH, x + padX, y + padY, w, h);
    camera.updateProjectionMatrix();
  }
  setWindow(0, 0, cam.w, cam.h);

  // a painting pixel on the floor (y = 0), or at a given height above it
  function floorAt(u, v, y = 0) {
    const d = cam.f * (cam.height - y) / (v - cam.horizon);
    return new THREE.Vector3((u - cam.cx) * d / cam.f, y, -d);
  }
  // the point a painting pixel shows at a given distance in front of the camera
  function atDepth(u, v, d) {
    return new THREE.Vector3((u - cam.cx) * d / cam.f, cam.height - (v - cam.horizon) * d / cam.f, -d);
  }
  // the point a painting pixel shows on an upright wall standing on the floor line a-b (THREE.Vector3s at y = 0)
  function onWall(u, v, a, b) {
    const dx = (u - cam.cx) / cam.f;                         // the pixel's ray, per metre of distance: (dx, ., -1)
    const ex = b.x - a.x, ez = b.z - a.z, nx = -ez, nz = ex; // the wall's normal on the floor
    const den = nx * dx - nz;
    const d = Math.abs(den) < 1e-6 ? -a.z : (nx * a.x + nz * a.z) / den;
    return atDepth(u, v, d);
  }
  // a world point to painting pixels, and its distance in front of the camera
  function toPx(p) {
    const d = -p.z;
    return { u: cam.cx + cam.f * p.x / d, v: cam.horizon - cam.f * (p.y - cam.height) / d, d };
  }
  // how many painting pixels one metre is at a given distance
  const pxPerM = (d) => cam.f / d;
  return { camera, cam, fullW, fullH, win, setWindow, floorAt, atDepth, onWall, toPx, pxPerM };
}

// The screen shows the painting's full height (phone held upright) or full width (sideways), and slides slowly to keep
// the hero in frame, as the old painted-background games did: no cuts, no free camera.
export function makeFollow(pc, opts = {}) {
  const cam = pc.cam, dead = opts.dead ?? 0.12, omega = opts.omega ?? 2.2;
  let ww = cam.w, wh = cam.h, x = 0, y = 0, vx = 0, vy = 0, gx = 0, gy = 0;
  function fit(aspect) {
    if (aspect < cam.w / cam.h) { wh = cam.h; ww = cam.h * aspect; } else { ww = cam.w; wh = cam.w / aspect; }
    x = Math.min(Math.max(x, 0), cam.w - ww); y = Math.min(Math.max(y, 0), cam.h - wh);
    pc.setWindow(x, y, ww, wh);
  }
  // the goal keeps the target inside a middle band of the screen; the window eases toward it (a soft, critically damped spring)
  function aim(tu, tv) {
    const bx = ww * dead, by = wh * dead;
    if (tu > gx + ww / 2 + bx) gx = tu - ww / 2 - bx; else if (tu < gx + ww / 2 - bx) gx = tu - ww / 2 + bx;
    if (tv > gy + wh / 2 + by) gy = tv - wh / 2 - by; else if (tv < gy + wh / 2 - by) gy = tv - wh / 2 + by;
    gx = Math.min(Math.max(gx, 0), cam.w - ww); gy = Math.min(Math.max(gy, 0), cam.h - wh);
  }
  function update(dt, tu, tv) {
    aim(tu, tv);
    const k = omega * omega, c = 2 * omega;
    for (let i = 0, n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n; i < n; i++) {
      vx += (k * (gx - x) - c * vx) * h; x += vx * h;
      vy += (k * (gy - y) - c * vy) * h; y += vy * h;
    }
    x = Math.min(Math.max(x, 0), cam.w - ww); y = Math.min(Math.max(y, 0), cam.h - wh);
    pc.setWindow(x, y, ww, wh);
  }
  function snap(tu, tv) { gx = tu - ww / 2; gy = tv - wh / 2; aim(tu, tv); x = gx; y = gy; vx = vy = 0; pc.setWindow(x, y, ww, wh); }
  return { fit, update, snap, get window() { return { x, y, w: ww, h: wh }; } };
}
