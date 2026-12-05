// Solid structures the witches can stand on and bump into: tower stairs, floating islands, the cave lid...
// Each structure hands in simple collision shapes (low-poly stand-ins for what is drawn). They are merged into one
// mesh with a bounding-volume tree, so finding the floor under a witch or a wall beside her takes a few microseconds.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const tmpV = new THREE.Vector3(), pTri = new THREE.Vector3(), pSeg = new THREE.Vector3(), nrm = new THREE.Vector3(), seg = new THREE.Line3(), box = new THREE.Box3();
const DOWN = new THREE.Vector3(0, -1, 0);

export class Solids {
  constructor() { this.parts = []; this.temps = []; this.bvh = null; this.ray = new THREE.Ray(); }
  // add a world-space geometry (any triangles); it is copied
  add(geo) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); this.parts.push(g); }
  build() {
    if (!this.parts.length) return;
    let n = 0; for (const g of this.parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3); let o = 0;
    for (const g of this.parts) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo = g; this.bvh = new MeshBVH(g, { maxLeafTris: 8 }); this.tris = n / 3; this.parts = [];
  }
  // the highest floor at or below y + up (null if none within reach)
  floor(x, y, z, up = 0.55, reach = 400) {
    let tb = null; // temporary floors (Threadbridge): level rectangles {x,z,y,yaw,len,w,grow}
    for (const b of this.temps) { const dx = x - b.x, dz = z - b.z, al = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw), sd = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw);
      if (Math.abs(al) < b.len / 2 * (b.grow ?? 1) && Math.abs(sd) < b.w / 2 && b.y <= y + up && b.y >= y + up - reach && (tb === null || b.y > tb)) tb = b.y; }
    const sb = this._floor(x, y, z, up, reach); return tb === null ? sb : sb === null ? tb : Math.max(sb, tb);
  }
  _floor(x, y, z, up, reach) {
    if (!this.bvh) return null;
    this.ray.origin.set(x, y + up, z); this.ray.direction.copy(DOWN);
    const hits = this.bvh.raycast(this.ray, THREE.DoubleSide, 0, up + reach); let best = null;
    for (const h of hits) { if (h.face && Math.abs(h.face.normal.y) < 0.5) continue; if (best === null || h.point.y > best) best = h.point.y; }
    return best;
  }
  // push an upright capsule (feet at p, radius r, height ht) out of walls and ceilings. Returns true if it hit a ceiling.
  push(p, r = 0.35, ht = 1.6) {
    if (!this.bvh) return false;
    let ceil = false;
    for (let pass = 0; pass < 3; pass++) {
      seg.start.set(p.x, p.y + r + 0.3, p.z); seg.end.set(p.x, p.y + ht - r, p.z);
      box.makeEmpty(); box.expandByPoint(seg.start); box.expandByPoint(seg.end); box.min.addScalar(-r); box.max.addScalar(r);
      let moved = false;
      this.bvh.shapecast({
        intersectsBounds: b => b.intersectsBox(box),
        intersectsTriangle: t => {
          const dist = t.closestPointToSegment(seg, pTri, pSeg); if (dist >= r) return false;
          t.getNormal(nrm);
          if (nrm.y > 0.6) return false;                       // floors are handled by floor()
          if (nrm.y < -0.5 && pSeg.y > pTri.y - 0.05) return false; // an overhang above is only a ceiling if the head reaches it
          if (nrm.y < -0.5) { ceil = true; p.y -= (r - dist) * 0.6; return false; }
          const dir = tmpV.subVectors(pSeg, pTri); dir.y = 0; if (dir.lengthSq() < 1e-8) dir.set(nrm.x, 0, nrm.z); if (dir.lengthSq() < 1e-8) return false; dir.normalize();
          p.x += dir.x * (r - dist + 0.002); p.z += dir.z * (r - dist + 0.002); moved = true; return false;
        },
      });
      if (!moved) break;
    }
    return ceil;
  }
  // how far a ray from a goes toward b before something solid is in the way (for the camera)
  clear(a, b) {
    if (!this.bvh) return 1;
    tmpV.subVectors(b, a); const L = tmpV.length(); if (L < 1e-4) return 1;
    this.ray.origin.copy(a); this.ray.direction.copy(tmpV).multiplyScalar(1 / L);
    const h = this.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, L);
    return h ? Math.max(0, (h.distance - 0.35) / L) : 1;
  }
}
