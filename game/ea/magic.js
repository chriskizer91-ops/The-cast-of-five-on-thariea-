// Particles + spell projectiles. Spells don't hurt anything: they unweave curses.
import * as THREE from 'three';

export class Particles {
  constructor(scene, n = 9000) {
    this.n = n; this.head = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.size = new Float32Array(n); this.sz0 = new Float32Array(n); this.drag = new Float32Array(n); this.grav = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.sa = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pa); g.setAttribute('pc', this.ca); g.setAttribute('ps', this.sa);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 pc; attribute float ps; uniform float uScale; varying vec4 vC;
        void main(){ vC=pc; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(ps*uScale/max(-mv.z,0.1),90.); gl_Position=projectionMatrix*mv; if(ps<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,d); a*=a; gl_FragColor=vec4(vC.rgb*a*vC.a*2.5,1.); }`,
    });
    const p = new THREE.Points(g, this.mat); p.frustumCulled = false; p.renderOrder = 5; scene.add(p);
  }
  emit(x, y, z, vx, vy, vz, c, size, life, drag = 1.5, grav = 0) {
    const i = this.head; this.head = (this.head + 1) % this.n;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    this.col.set([c[0], c[1], c[2], 1], i * 4); this.size[i] = this.sz0[i] = size; this.life[i] = this.max[i] = life; this.drag[i] = drag; this.grav[i] = grav;
  }
  burst(p, c, n, speed, size, life, up = 0) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1), s = speed * (0.3 + Math.random() * 0.7);
      this.emit(p.x, p.y, p.z, Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s + up, Math.sin(b) * Math.sin(a) * s, c, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6));
    }
  }
  ring(p, c, n, r, speed, size, life) {
    for (let k = 0; k < n; k++) { const a = k / n * 6.283; this.emit(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, Math.cos(a) * speed, 0.5, Math.sin(a) * speed, c, size, life, 0.8); }
  }
  update(dt) {
    const P = this.pos, V = this.vel;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { if (this.size[i] !== 0) this.size[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.exp(-this.drag[i] * dt);
      V[i * 3] *= k; V[i * 3 + 1] = V[i * 3 + 1] * k - this.grav[i] * dt; V[i * 3 + 2] *= k;
      P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      const f = Math.max(0, this.life[i] / this.max[i]);
      this.col[i * 4 + 3] = Math.min(1, f * 2.5);
      this.size[i] = this.life[i] > 0 ? this.sz0[i] * (0.4 + 0.6 * f) : 0;
    }
    this.pa.needsUpdate = this.ca.needsUpdate = this.sa.needsUpdate = true;
  }
}

export const COL = {
  io: [1.0, 0.62, 0.3], ioB: [1.0, 0.85, 0.55], kore: [1.0, 0.35, 0.85], koreB: [0.4, 0.95, 1.0],
  curse: [0.55, 0.05, 0.75], curseB: [1, 0.15, 0.8], free: [1.0, 0.9, 0.5], heal: [0.5, 1, 0.6], void: [0.45, 0.1, 1.0],
};

// Projectiles: homing motes of unweaving light (or void motes from the Hollow Star)
export class Bolts {
  constructor(parts) { this.parts = parts; this.list = []; }
  fire(o) { this.list.push({ life: 2.4, speed: 30, turn: 7, power: 18, radius: 0.9, ...o, pos: o.pos.clone(), vel: o.dir.clone().multiplyScalar(o.speed ?? 30) }); }
  update(dt, targetsFor, onHit, groundH) {
    const tmp = new THREE.Vector3();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.life -= dt;
      if (b.target && b.target.alive && b.target.alive()) {
        tmp.copy(b.target.point()).sub(b.pos).normalize().multiplyScalar(b.speed);
        b.vel.lerp(tmp, Math.min(1, b.turn * dt));
        b.vel.setLength(b.speed);
      }
      b.pos.addScaledVector(b.vel, dt);
      const c = b.color, c2 = b.color2;
      for (let k = 0; k < 3; k++) this.parts.emit(b.pos.x + (Math.random() - 0.5) * 0.2, b.pos.y + (Math.random() - 0.5) * 0.2, b.pos.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5), (Math.random() - 0.5) + 0.4, (Math.random() - 0.5), Math.random() < 0.5 ? c : c2, b.void ? 0.5 : 0.3, 0.55);
      this.parts.emit(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, c2, b.void ? 1.6 : 0.9, 0.08);
      let hit = null;
      for (const t of targetsFor(b)) { if (t.alive() && t.point().distanceTo(b.pos) < t.radius + b.radius) { hit = t; break; } }
      const gh = groundH(b.pos.x, b.pos.z);
      if (hit || b.life <= 0 || b.pos.y < gh) {
        this.parts.burst(b.pos, c, hit ? 26 : 10, hit ? 6 : 3, 0.35, 0.7);
        if (hit) onHit(b, hit);
        this.list.splice(i, 1);
      }
    }
  }
}
