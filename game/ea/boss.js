// The three Spires that anchor the curse, and the Hollow Star above the Rift.
import * as THREE from 'three';
import { U, SPIRES } from './world.js';
import { COL } from './magic.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function spireGeo() {
  const levels = 40, sides = 5, H = 24, pos = [], idx = [];
  for (let l = 0; l <= levels; l++) {
    const t = l / levels, r = (1 - t) * 2.6 + 0.08 + Math.sin(t * 18) * 0.12 * (1 - t), tw = t * 2.4;
    for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2 + tw; pos.push(Math.cos(a) * r, t * H, Math.sin(a) * r); }
  }
  for (let l = 0; l < levels; l++) for (let s = 0; s < sides; s++) { const a = l * (sides + 1) + s, b = a + sides + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng;
}

export class Spires {
  constructor(scene, world, parts) {
    this.list = SPIRES.map((s, i) => {
      const y = world.h(s.x, s.z);
      const grp = new THREE.Group(); grp.position.set(s.x, y, s.z); scene.add(grp);
      const mat = new THREE.MeshStandardMaterial({ color: '#140a1c', roughness: 0.25, metalness: 0.4, emissive: '#a018d8', emissiveIntensity: 0.5, flatShading: true });
      const m = new THREE.Mesh(spireGeo(), mat); grp.add(m);
      const shards = [];
      const sg = new THREE.OctahedronGeometry(0.8, 0);
      for (let k = 0; k < 9; k++) { const sh = new THREE.Mesh(sg, mat); sh.scale.set(0.6, 1.6, 0.6); grp.add(sh); shards.push(sh); }
      const light = new THREE.PointLight('#c040ff', 30, 40, 1.6); light.position.y = 14; grp.add(light);
      const o = { ...s, i, y, grp, mat, shards, light, curse: 420, max: 420, cleansed: false, radius: 4, heal: 0 };
      o.alive = () => !o.cleansed;
      o.point = () => V3(s.x, y + 9, s.z);
      return o;
    });
    this.parts = parts;
  }
  hit(o, power) {
    if (o.cleansed) return false;
    o.curse -= power; o.flash = 0.25;
    if (o.curse <= 0) {
      o.cleansed = true; o.heal = 0.001;
      o.mat.color.set('#e8e0f0'); o.mat.emissive.set('#ffcf70'); o.mat.emissiveIntensity = 0.35; o.mat.metalness = 0.1;
      o.light.color.set('#ffd890'); o.light.intensity = 60;
      const p = o.point();
      this.parts.burst(p, COL.free, 220, 16, 0.8, 2.2, 3);
      this.parts.burst(p, COL.curseB, 120, 10, 0.7, 1.5, 6);
      return true;
    }
    return false;
  }
  update(dt, t) {
    for (const o of this.list) {
      o.shards.forEach((sh, k) => {
        const a = t * (o.cleansed ? 0.25 : 0.6) + k / 9 * 6.283, r = 5 + Math.sin(t + k) * 0.5;
        sh.position.set(Math.cos(a) * r, 6 + k * 1.8 + Math.sin(t * 1.5 + k) * 0.6 + (o.cleansed ? Math.min(30, o.heal * 0.15) : 0), Math.sin(a) * r);
        sh.rotation.y = a * 2;
      });
      o.flash = Math.max(0, (o.flash || 0) - dt);
      if (!o.cleansed) {
        o.mat.emissiveIntensity = 0.45 + 0.25 * Math.sin(t * 2.4 + o.i) + o.flash * 4;
        if (Math.random() < dt * 25) { const a = Math.random() * 6.28, r = 2 + Math.random() * 6; this.parts.emit(o.x + Math.cos(a) * r, o.y + 0.5, o.z + Math.sin(a) * r, 0, 2 + Math.random() * 3, 0, Math.random() < 0.5 ? COL.curse : COL.curseB, 0.7, 2.5, 0.3); }
      } else {
        // the healing wave rolls outward
        if (o.heal < 400) { o.heal += dt * 55; U.uSpire.value[o.i].z = o.heal; if (o.heal >= 400) U.uSpire.value[o.i].w = 0; }
        if (Math.random() < dt * 10) this.parts.emit(o.x + (Math.random() - 0.5) * 6, o.y + Math.random() * 20, o.z + (Math.random() - 0.5) * 6, 0, 1.5, 0, COL.free, 0.5, 2.5, 0.4);
      }
    }
  }
  get cleansedCount() { return this.list.filter(o => o.cleansed).length; }
}

// ---------------- The Hollow Star ----------------
export class HollowStar {
  constructor(scene, world, parts, bolts) {
    this.parts = parts; this.bolts = bolts; this.world = world;
    this.phase = 0; // 0 sealed, 1 open (vulnerable), 2 unbinding, 3 gone
    this.curse = 1400; this.max = 1400; this.y = 78; this.fire = 3; this.summon = 12; this.unbind = 0;
    const g = this.grp = new THREE.Group(); g.position.set(0, this.y, 0); scene.add(g);
    this.U = { uFree: { value: 0 }, uOpen: { value: 0 }, uTime: U.uTime };
    this.coreMat = new THREE.ShaderMaterial({
      uniforms: this.U,
      vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vP=position; vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float uTime,uFree; varying vec3 vN; varying vec3 vP; varying vec3 vV;
        float h(vec3 p){ p=fract(p*0.3183+.1)*17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){ float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.5);
          vec3 d=normalize(vP); float sw=sin(d.x*6.+uTime*0.7)*sin(d.y*5.-uTime*0.5)*sin(d.z*7.+uTime*0.3);
          vec3 c=mix(vec3(0.01,0.,0.03),vec3(0.25,0.03,0.4),0.5+0.5*sw);
          float st=step(0.985,h(floor(d*60.)))*(0.5+0.5*sin(uTime*3.+h(floor(d*60.))*40.)); c+=st*vec3(1.,0.8,1.)*2.;
          c+=fr*mix(vec3(0.9,0.1,1.),vec3(0.3,0.5,1.),0.5+0.5*sin(uTime))*2.5;
          c=mix(c,vec3(1.6,1.3,0.9)*(0.6+fr),uFree);
          gl_FragColor=vec4(c,1.); }`,
    });
    this.core = new THREE.Mesh(new THREE.SphereGeometry(9, 64, 40), this.coreMat); g.add(this.core);
    // the eye
    this.eye = new THREE.Group(); g.add(this.eye);
    this.eyeMat = new THREE.ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uTime,uOpen,uFree; varying vec2 vU;
        void main(){ float r=length(vU); if(r>1.) discard; float lid=smoothstep(0.02,0.0,abs(vU.y)-mix(0.06,0.62,uOpen)*sqrt(max(0.,1.-vU.x*vU.x))); if(lid<=0.) discard;
          float a=atan(vU.y,vU.x); vec3 iris=mix(vec3(1.,0.75,0.2),vec3(0.8,0.1,1.),smoothstep(0.1,0.7,r))*(0.7+0.3*sin(a*24.+uTime));
          float pupil=smoothstep(0.08,0.05,abs(vU.x)*(1.+uOpen))*smoothstep(0.7,0.6,abs(vU.y)); vec3 c=iris*2.2*(1.-pupil);
          c=mix(c,vec3(2.,1.8,1.2),uFree); gl_FragColor=vec4(c,lid*smoothstep(1.,0.9,r)); }`,
    });
    const em = new THREE.Mesh(new THREE.CircleGeometry(5.5, 48), this.eyeMat); em.position.z = 9.2; this.eye.add(em);
    // shell (sealed while the spires stand)
    const shellG = new THREE.IcosahedronGeometry(13, 1);
    this.shell = new THREE.Group(); g.add(this.shell);
    this.shellMat = new THREE.MeshStandardMaterial({ color: '#0c0612', emissive: '#6010a0', emissiveIntensity: 0.4, flatShading: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    this.shell.add(new THREE.Mesh(shellG, this.shellMat));
    this.shell.add(new THREE.LineSegments(new THREE.EdgesGeometry(shellG), new THREE.LineBasicMaterial({ color: '#d050ff' })));
    // orbiting shards
    this.shards = []; const sg = new THREE.OctahedronGeometry(2.2, 0);
    this.shardMat = new THREE.MeshStandardMaterial({ color: '#160a20', emissive: '#8020c0', emissiveIntensity: 0.6, flatShading: true });
    for (let k = 0; k < 14; k++) { const s = new THREE.Mesh(sg, this.shardMat); s.scale.set(0.6, 1.8, 0.6); g.add(s); this.shards.push(s); }
    // halo
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(26, 0.35, 8, 120), new THREE.MeshBasicMaterial({ color: '#c060ff' })); this.halo.rotation.x = 1.2; g.add(this.halo);
    // tentacles reaching into the rift
    this.tMat = new THREE.ShaderMaterial({
      uniforms: { ...this.U, uLen: { value: 1 } },
      vertexShader: `uniform float uTime,uLen; attribute float seed; varying float vU; varying float vS;
        void main(){ vec3 p=position; float u=uv.x; vU=u; vS=seed;
          p.x+=sin(uTime*1.1+u*7.+seed*4.)*3.5*u; p.z+=cos(uTime*0.9+u*6.+seed*3.)*3.5*u; p*=mix(0.2,1.,uLen);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uTime,uFree; varying float vU; varying float vS;
        void main(){ float band=pow(0.5+0.5*sin(vU*40.-uTime*5.+vS*6.),6.); vec3 c=vec3(0.05,0.0,0.08)+vec3(0.9,0.15,1.)*band*1.8;
          c=mix(c,vec3(1.4,1.1,0.6)*band+0.2,uFree); gl_FragColor=vec4(c,1.); }`,
    });
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 6.283, end = V3(Math.cos(a) * 60, -this.y + 2, Math.sin(a) * 60);
      const curve = new THREE.CatmullRomCurve3([V3(0, -6, 0), V3(Math.cos(a) * 18, -this.y * 0.35, Math.sin(a) * 18), V3(Math.cos(a) * 45, -this.y * 0.8, Math.sin(a) * 45), end]);
      const tg = new THREE.TubeGeometry(curve, 80, 1.6, 10, false);
      const p = tg.attributes.position, uv = tg.attributes.uv, v = V3(0, 0, 0);
      for (let i = 0; i <= 80; i++) { const c = curve.getPointAt(i / 80), sc = 1 - i / 80 * 0.75; for (let j = 0; j <= 10; j++) { const id = i * 11 + j; v.fromBufferAttribute(p, id).sub(c).multiplyScalar(sc).add(c); p.setXYZ(id, v.x, v.y, v.z); } }
      tg.setAttribute('seed', new THREE.Float32BufferAttribute(new Array(p.count).fill(k * 0.37), 1));
      const m = new THREE.Mesh(tg, this.tMat); m.frustumCulled = false; g.add(m);
    }
    this.light = new THREE.PointLight('#b040ff', 400, 260, 1.4); g.add(this.light);
    this.radius = 11; this.target = this;
    this.alive = () => this.phase === 1;
    this.point = () => this.grp.position.clone();
    g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  }
  open() {
    if (this.phase !== 0) return;
    this.phase = 1; this.opening = 0;
    this.parts.burst(this.grp.position, COL.curseB, 300, 30, 1.4, 2.5);
  }
  hit(power) {
    if (this.phase === 0) { this.shellMat.emissiveIntensity = 2; return 'sealed'; }
    if (this.phase !== 1) return false;
    this.curse -= power; this.flash = 0.2;
    if (this.curse <= 0) { this.phase = 2; this.unbind = 0; this.parts.burst(this.grp.position, COL.free, 400, 40, 1.6, 3); return 'unbound'; }
    return true;
  }
  update(dt, t, ctx) {
    const g = this.grp, U2 = this.U;
    g.rotation.y += dt * 0.05;
    this.shards.forEach((s, k) => {
      const a = t * 0.3 + k / 14 * 6.283, r = 22 + Math.sin(t * 0.7 + k) * 2;
      s.position.set(Math.cos(a) * r, Math.sin(a * 2 + k) * 4, Math.sin(a) * r); s.rotation.set(t + k, a, 0);
    });
    this.halo.rotation.z += dt * 0.1;
    const pp = ctx.player.pos;
    const look = V3(pp.x, pp.y + 1, pp.z);
    // keep eye world facing: compensate for group spin
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(look, g.position, V3(0, 1, 0)));
    this.eye.quaternion.copy(g.quaternion.clone().invert().multiply(q));
    this.shellMat.emissiveIntensity = Math.max(0.4 + 0.2 * Math.sin(t * 2), this.shellMat.emissiveIntensity - dt * 4);
    if (this.phase === 0) { U2.uOpen.value = 0.15 + 0.1 * Math.sin(t * 0.5); }
    if (this.phase === 1) {
      this.opening = Math.min(1, this.opening + dt * 0.4);
      this.shell.scale.setScalar(1 + this.opening * 2); this.shellMat.opacity = 0.55 * (1 - this.opening); this.shell.visible = this.opening < 1;
      U2.uOpen.value = 0.3 + 0.7 * this.opening;
      this.y += (34 - this.y) * dt * 0.3; g.position.y = this.y;
      const d = Math.hypot(pp.x, pp.z);
      if (d < 170 && ctx.player.light > 0) {
        this.fire -= dt;
        const rage = 1 - this.curse / this.max;
        if (this.fire <= 0) {
          this.fire = 2.6 - rage * 1.2;
          const n = 3 + Math.round(rage * 3);
          for (let k = 0; k < n; k++) {
            const dir = V3(Math.random() - 0.5, -0.2 - Math.random() * 0.3, Math.random() - 0.5).normalize();
            const start = g.position.clone().addScaledVector(dir, 11);
            this.bolts.fire({ pos: start, dir, speed: 8 + rage * 3, turn: 1.6, power: 16, life: 7, void: true, color: COL.void, color2: COL.curseB, radius: 0.9, hostile: true, target: ctx.player.asTarget });
          }
        }
        this.summon -= dt;
        if (this.summon <= 0) { this.summon = 16; ctx.summon(); }
      }
      this.light.intensity = 400 + (this.flash > 0 ? 800 : 0); this.flash = (this.flash || 0) - dt;
    }
    if (this.phase === 2) {
      this.unbind += dt;
      const k = Math.min(1, this.unbind / 6);
      U2.uFree.value = k; this.tMat.uniforms.uLen.value = 1 - k;
      this.shardMat.emissive.set('#ffcf70'); this.shardMat.color.set('#f0e8ff');
      this.light.color.set('#ffe0a0');
      U.uRift.value = 1 - k;
      if (this.unbind > 5) { this.y += dt * (this.unbind - 5) * 12; g.position.y = this.y; }
      if (Math.random() < dt * 40) this.parts.emit(g.position.x + (Math.random() - 0.5) * 30, g.position.y + (Math.random() - 0.5) * 30, g.position.z + (Math.random() - 0.5) * 30, 0, 4, 0, COL.free, 1.2, 3, 0.2);
      if (this.unbind > 14) { this.phase = 3; g.visible = false; ctx.won(); }
    }
  }
}
