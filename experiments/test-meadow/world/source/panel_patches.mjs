// panel_patches.mjs: Experiment (panel, Dec 8, 2026): the test panel's small hooks in COPIES of Coven's witch files.
// Christopher approved the step: "Yes, let's continue with the next step" (a test panel in the meadow page: tap the corner
// numbers and a small hidden panel lets you switch pieces off one at a time).
//
// Coven of the Moon Faire's own files are never written. build.mjs reads the copies in /home/claude/work/meadow/coven/
// (and this folder's own kore_face_veil.js) as text, and these few changes are made to that text while bundling, after
// the glide patches. Each piece of text must be found exactly once, or the build stops. Each is marked "Experiment (panel):".
//
// What they add, and nothing else:
//   - a stopwatch round each costly piece of the witches' own thinking, added up in window.__PT (milliseconds), which the
//     panel reads: Kore's cloth, Kore's springs (horns, pompoms, bell), Kore's face veil, Io's hair, skirt and sleeves
//   - a switch to freeze Kore's cloth and Io's hair, skirt and sleeves: window.__PF.cloth / window.__PF.chains (false = frozen)
// With the panel closed these switches are never touched, so the witches move exactly as before.
const PRE = 'const __PT = window.__PT || (window.__PT = { cloth: 0, springs: 0, veil: 0, chains: 0 }), __PF = window.__PF || (window.__PF = { cloth: true, chains: true }); ';
const PATCHES = [
  // Kore (jester_kit.js): her cloth (the great veil, tiers, falls, apron, skirt) and her springs
  ['jester_kit.js', '    stepCloth(dt, t);\n    if (typeof updateFx',
    '    { /* Experiment (panel): timed, and frozen when the panel says so */ ' + PRE + 'const __t = performance.now(); if (__PF.cloth) stepCloth(dt, t); __PT.cloth += performance.now() - __t; }\n    if (typeof updateFx'],
  ['jester_kit.js', '    for (const c of chains) c.update(dt);\n    root.updateMatrixWorld(true);',
    '    { /* Experiment (panel): timed */ ' + PRE + 'const __t = performance.now(); for (const c of chains) c.update(dt); __PT.springs += performance.now() - __t; }\n    root.updateMatrixWorld(true);'],
  // Io (io_plus.js): her hair, skirt and sleeve chains
  ['io_plus.js', '    sync(); softTick(dt);\n    return { eyes, mouth, emo };',
    '    sync(); { /* Experiment (panel): timed, and frozen when the panel says so */ ' + PRE + 'const __t = performance.now(); if (__PF.chains) softTick(dt); __PT.chains += performance.now() - __t; }\n    return { eyes, mouth, emo };'],
  // Kore's face veil (this folder's own kore_face_veil.js): timed (the panel turns it off with its own switch, veil.on)
  ['kore_face_veil.js', 'const r = animate0.call(J, phase, wb, t, dt, rb); step(dt > 0 ? Math.min(dt, 0.05) : 0, t, wb || 0, rb || 0); return r;',
    'const r = animate0.call(J, phase, wb, t, dt, rb); /* Experiment (panel): timed */ ' + PRE + 'const __t = performance.now(); step(dt > 0 ? Math.min(dt, 0.05) : 0, t, wb || 0, rb || 0); __PT.veil += performance.now() - __t; return r;'],
];
export function patchPanel(file, text) {
  for (const [f, from, to] of PATCHES) {
    if (f !== file) continue;
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error('panel_patches: ' + file + ': expected once, found ' + n + ': ' + from.slice(0, 70));
    text = text.replace(from, () => to);
  }
  return text;
}
