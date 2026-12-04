// hold.js: put a weapon from assets/3d/weapons/ into a hero's hand. ES module; three.js is passed in, so this file has no imports.
//
// Each weapon file has an empty node 'grip' where the hand closes. Its turn is the hand bone's own axes as seen from the
// weapon, so holding it is: parent the weapon to the hand bone, undo the grip's turn, and set it at the palm.
// The weapon is in metres; the heroes' bones are in their model units, so it is scaled by the hero's own scale
// (assets/3d/anims/<Hero>.anims.json 'scale'). All three numbers are in the weapon's root node extras ('hold').
//   bones: { name: Object3D } of the hero (hand_R, hand_L)    weapon: the loaded glTF scene
//   returns the holder group (remove it from its parent to let go)
export function holdWeapon(THREE, bones, weapon, opts = {}) {
  let root = null, grip = null;
  weapon.traverse((x) => { if (x.userData && x.userData.hold && !root) root = x; if (x.name === 'grip') grip = x; });
  const hold = root.userData.hold, hand = opts.hand || root.userData.hand, bone = bones[hand];
  const holder = new THREE.Group(); holder.name = 'held:' + root.name; holder.userData.hand = hand;
  const gq = grip.quaternion.clone().invert();
  holder.quaternion.copy(gq);
  holder.scale.setScalar(opts.scale ?? hold.scale);
  // the grip node may sit off the weapon's origin: move so it lands on the palm
  const off = grip.position.clone().applyQuaternion(gq).multiplyScalar(holder.scale.x);
  holder.position.set(hold.palm[0], hold.palm[1], hold.palm[2]).sub(off);
  holder.add(weapon); bone.add(holder);
  return holder;
}
