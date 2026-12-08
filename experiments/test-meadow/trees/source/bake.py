"""Bake: draw parts of the detailed sculpt into pictures, with headless Chrome and three.js (r187, the meadow's own).
Each job draws some meshes (each optionally placed many times) with an orthographic camera and returns the picture
with its see-through background (RGBA). Colours are drawn exactly as given (the sculpt's painted colours): no light.
"""
import base64, json, io
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

THREE = '/home/claude/work/meadow/node_modules/three/build/'
PAGE = r"""<!DOCTYPE html><html><body style="margin:0;background:#000">
<script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script>
<script type="module">
import * as THREE from 'three';
const r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: false});
r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0x000000, 0);
document.body.appendChild(r.domElement);
const bin = async (u, T) => new T(await (await fetch(u)).arrayBuffer());
window.go = async (job) => {
  const scene = new THREE.Scene();
  for (const m of job.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(await bin(m.V, Float32Array), 3));
    g.setAttribute('color', new THREE.BufferAttribute(await bin(m.C, Uint8Array), 3, true));
    g.setIndex(new THREE.BufferAttribute(await bin(m.F, Uint32Array), 1));
    const mat = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide});
    if (m.I) {
      const I = await bin(m.I, Float32Array), n = I.length / 16, mesh = new THREE.InstancedMesh(g, mat, n);
      for (let i = 0; i < n; i++) mesh.setMatrixAt(i, new THREE.Matrix4().fromArray(I, i * 16));
      mesh.frustumCulled = false; scene.add(mesh);
    } else { const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; scene.add(mesh); }
  }
  const out = [];
  for (const v of job.views) {
    r.setSize(v.w, v.h, false);
    const cam = new THREE.OrthographicCamera(-v.hw, v.hw, v.hh, -v.hh, 0.01, 200);
    const c = new THREE.Vector3(...v.c), d = new THREE.Vector3(...v.dir).normalize();
    cam.position.copy(c).addScaledVector(d, -60); cam.up.set(...v.up); cam.lookAt(c); cam.updateProjectionMatrix();
    r.render(scene, cam);
    out.push(r.domElement.toDataURL('image/png'));
  }
  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return out;
};
window.ready = true;
</script></body></html>"""


class Baker:
    """with Baker() as b: imgs = b.run(meshes, views) -> list of RGBA float arrays (0..1)"""
    def __enter__(self):
        self.pw = sync_playwright().start()
        self.b = self.pw.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
                                         args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        self.pg = self.b.new_page(viewport={'width': 512, 'height': 512})
        self.pg.set_default_timeout(110000)
        self.blobs = {}
        def route(rt):
            u = rt.request.url.split('http://x', 1)[1]
            if u == '/': rt.fulfill(body=PAGE, content_type='text/html')
            elif u.startswith('/three/'): rt.fulfill(path=THREE + u[7:], content_type='text/javascript')
            elif u.startswith('/b/'): rt.fulfill(body=self.blobs[u], content_type='application/octet-stream')
            else: rt.fulfill(status=404, body='')
        self.pg.route('http://x/**', route)
        self.pg.goto('http://x/'); self.pg.wait_for_function('window.ready === true')
        return self

    def __exit__(self, *a):
        self.b.close(); self.pw.stop()

    def run(self, meshes, views, ss=2):
        self.blobs = {}; jm = []
        for i, m in enumerate(meshes):
            e = {}
            for k, arr, dt in (('V', m['V'], np.float32), ('C', m['C'], np.uint8), ('F', m['F'], np.uint32), ('I', m.get('I'), np.float32)):
                if arr is None: continue
                if k == 'C' and arr.dtype != np.uint8: arr = np.clip(arr * 255 + 0.5, 0, 255)
                u = '/b/%d%s' % (i, k); self.blobs[u] = np.ascontiguousarray(arr, dt).tobytes(); e[k] = u
            jm.append(e)
        vv = [dict(v, w=v['w'] * ss, h=v['h'] * ss) for v in views]
        res = self.pg.evaluate('(j) => window.go(j)', {'meshes': jm, 'views': vv})
        out = []
        for d, v in zip(res, views):
            im = Image.open(io.BytesIO(base64.b64decode(d.split(',', 1)[1]))).convert('RGBA')
            a = np.asarray(im).astype(np.float32) / 255
            if ss > 1:   # average down, colours weighted by coverage
                h, w = v['h'], v['w']
                pm = a[..., :3] * a[..., 3:4]
                pm = pm.reshape(h, ss, w, ss, 3).mean((1, 3)); al = a[..., 3].reshape(h, ss, w, ss).mean((1, 3))
                a = np.concatenate([pm / np.maximum(al[..., None], 1e-6), al[..., None]], -1)
            out.append(a)
        return out


def dilate(rgba, it=8):
    """fill the see-through parts' colour from the nearest painted colour (no dark rims when the picture is shrunk)"""
    a = rgba[..., 3:4]; c = rgba[..., :3] * (a > 0.02)
    w = (a > 0.02).astype(np.float32)
    import cv2
    acc_c, acc_w = c.copy(), w.copy()
    k = np.ones((3, 3), np.float32)
    for _ in range(it * 4):
        nc = cv2.filter2D(acc_c, -1, k, borderType=cv2.BORDER_REFLECT); nw = cv2.filter2D(acc_w[..., 0], -1, k, borderType=cv2.BORDER_REFLECT)[..., None]
        fill = (acc_w == 0) & (nw > 0)
        acc_c = np.where(fill, nc / np.maximum(nw, 1e-6), acc_c); acc_w = np.where(fill, 1.0, acc_w)
    rest = acc_w[..., 0] == 0
    if rest.any(): acc_c[rest] = c[~rest[..., None].repeat(3, -1)].reshape(-1, 3).mean(0) if (~rest).any() else 0
    return np.concatenate([acc_c, a], -1)


def to_img(rgba):
    return Image.fromarray(np.clip(rgba * 255 + 0.5, 0, 255).astype(np.uint8), 'RGBA')
