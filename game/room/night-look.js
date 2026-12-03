// night-look.js: how a painted, unlit hero (the shading is painted into his texture) is made to sit in a night scene.
// ES module; three.js is passed in.
//   - a soft colour multiply that tints him to the night;
//   - a warm wash and a warm edge from the nearest lanterns (each facet turned toward a lantern catches it);
//   - a cool edge from the moon behind the scene;
//   - an optional perspective fix: a wide painting's camera stretches things near the picture's sides. The hero is drawn
//     as a camera turned toward him would see him, at the size the painting's camera gives him, so he never looks
//     sheared at the edge of the picture. His feet stay exactly where the painting's camera puts them.
// One shared set of uniforms (look.u) drives every material it is put on.
export function makeNightLook(THREE, opts = {}) {
  const L = 3;
  const u = {
    uTint: { value: new THREE.Color(opts.tint || '#a7a9cf') },
    uLampPos: { value: Array.from({ length: L }, () => new THREE.Vector3(0, 0, -1000)) },
    uLampCol: { value: Array.from({ length: L }, () => new THREE.Color(0, 0, 0)) },
    uLampR: { value: Array.from({ length: L }, () => 1) },
    uMoonDir: { value: new THREE.Vector3(0, 0.5, -1).normalize() },
    uMoonCol: { value: new THREE.Color(opts.moon || '#4d5f9a') },
  };
  // anchor: { value: Vector3 } in view space (the hero's feet) for the perspective fix, or none; flat: a cut-out with no facets;
  // mirror: the camera's height, to draw the hero upside down under the floor (his reflection on the wet stones), and
  // reflect: { value: strength } for how strongly that reflection shows (it fades with height above his feet)
  function apply(mat, { anchor = null, flat = false, mirror = 0, reflect = null } = {}) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uAnchor: anchor || { value: new THREE.Vector3(0, 0, -5) }, uFix: { value: anchor ? 1 : 0 }, uFlat: { value: flat ? 1 : 0 }, uReflect: reflect || { value: 0 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vVP; varying float vH; uniform vec3 uAnchor; uniform float uFix;`).replace('#include <project_vertex>', `#include <project_vertex>
vH = mvPosition.y + ${(+mirror).toFixed(4)};
${mirror ? `mvPosition.y = -mvPosition.y - ${(2 * mirror).toFixed(4)}; gl_Position = projectionMatrix * mvPosition;` : ''}
vVP = mvPosition.xyz;
if (uFix > 0.5) {
  vec3 A = uAnchor; float Dh = length(A.xz), ZA = -A.z;
  float cp = -A.z / Dh, sp = A.x / Dh;
  vec3 p = mvPosition.xyz;
  float xr = p.x * cp + p.z * sp, zr = -p.x * sp + p.z * cp;
  float k = (-p.z) / ZA * Dh / max(-zr, 1e-3);
  gl_Position = projectionMatrix * vec4((-p.z) / ZA * A.x + xr * k, p.y * k, p.z, 1.0);
}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vVP; varying float vH; uniform float uReflect;
uniform vec3 uTint; uniform vec3 uLampPos[${L}]; uniform vec3 uLampCol[${L}]; uniform float uLampR[${L}];
uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform float uFlat;`).replace('#include <opaque_fragment>', `{
  vec3 V = normalize(-vVP);
  vec3 N = normalize(cross(dFdx(vVP), dFdy(vVP)));
  if (dot(N, V) < 0.0) N = -N;
  if (uFlat > 0.5) N = V;
  vec3 base = outgoingLight, col = base * uTint;
  float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.0) * (1.0 - uFlat);
  for (int i = 0; i < ${L}; i++) {
    vec3 Lv = uLampPos[i] - vVP; float d = length(Lv); vec3 Ld = Lv / max(d, 1e-4);
    float att = 1.0 / (1.0 + d * d / (uLampR[i] * uLampR[i]));
    float nl = dot(N, Ld);
    col += base * uLampCol[i] * att * mix(clamp(nl * 0.6 + 0.4, 0.0, 1.0), 0.55, uFlat);
    col += uLampCol[i] * att * rim * clamp(nl, 0.0, 1.0) * 0.6;
  }
  col += uMoonCol * rim * clamp(dot(N, uMoonDir) + 0.2, 0.0, 1.0);
  outgoingLight = col;
  ${mirror ? 'diffuseColor.a = uReflect * clamp(1.0 - vH / 1.1, 0.0, 1.0);' : ''}
}
#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'night' + (anchor ? 'F' : '') + (flat ? 'L' : '') + (mirror ? 'M' : '');
    mat.needsUpdate = true;
  }
  // the nearest lanterns to a world point, in view space. lamps: [{ p: Vector3 world, color: Color (linear), power, r }]
  function setLamps(lamps, at, view, time = 0) {
    const near = lamps.map((l) => [l, l.p.distanceToSquared(at)]).sort((a, b) => a[1] - b[1]).slice(0, L);
    for (let i = 0; i < L; i++) {
      const n = near[i];
      if (!n) { u.uLampCol.value[i].setRGB(0, 0, 0); continue; }
      const l = n[0], flick = 1 + 0.06 * Math.sin(time * 9.1 + i * 2.3) + 0.04 * Math.sin(time * 23.7 + i);
      u.uLampPos.value[i].copy(l.p).applyMatrix4(view);
      u.uLampCol.value[i].copy(l.color).multiplyScalar(l.power * flick);
      u.uLampR.value[i] = l.r;
    }
  }
  function setMoon(dirWorld, view) { u.uMoonDir.value.copy(dirWorld).transformDirection(view); }
  return { u, apply, setLamps, setMoon };
}
