// camera-pre.js: how big each move's effect gets, measured in this page (tests/camera_test.py; written by tests/make_pre.py).
// The staged camera (coven-changes/screen.js, "STAGED") starts each move's wide shot from these, so it does not have to
// back out as the effect grows. For each move: r, how many metres the effect reaches in eight directions round whoever it
// lands on (or whoever makes it, when it lands on nobody), the first along the line from the party to the foes and the
// rest in turn round toward the audience's side; h, how high it reaches. 0.3 m is added to each as a margin.
// `tall` is measured on an upright phone (412 x 892), `wide` on a wide screen (1280 x 720): some effects stand where the
// camera looks from (Curtain Call's black moon rises beyond Kore as the camera sees her).
// A move left out is still held whole: the camera measures every effect as it plays and backs out to hold it.
window.ARENA_CAMERA_PRE = {
  tall: {
    'attack': { r: [0.6, 0.5, 0.3, 1.8, 2.3, 1.9, 1.0, 0.7], h: 2.1 },
    'briars': { r: [1.6, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6], h: 1.7 },
    'charge': { r: [3.6, 3.7, 3.6, 3.5, 3.4, 3.5, 3.6, 3.7], h: 3.7 },
    'cling': { r: [8.7, 7.2, 0.3, 0.3, 0.3, 0.3, 0.3, 4.2], h: 2.7 },
    'crescent': { r: [1.1, 1.4, 1.5, 1.2, 9.1, 1.2, 1.5, 1.1], h: 4.2 },
    'curtain': { r: [7.5, 10.4, 10.6, 18.2, 19.0, 14.1, 11.3, 8.8], h: 16.8 },
    'envoi': { r: [0.3, 1.7, 6.4, 9.7, 8.7, 7.4, 0.8, 0.3], h: 8.4 },
    'flame': { r: [1.9, 2.2, 2.2, 1.9, 5.4, 1.9, 2.2, 2.2], h: 2.4 },
    'garden': { r: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 3.9, 3.7], h: 1.4 },
    'guardian': { r: [1.5, 1.4, 1.6, 4.1, 4.4, 2.3, 1.5, 1.5], h: 3.5 },
    'harvest': { r: [0.3, 2.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], h: 1.4 },
    'hheal': { r: [5.7, 5.7, 5.7, 5.7, 5.7, 5.7, 5.7, 5.7], h: 6.3 },
    'jab': { r: [4.8, 4.8, 4.8, 7.4, 7.7, 6.9, 4.8, 4.8], h: 4.2 },
    'lunara': { r: [16.4, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 17.9], h: 12.2 },
    'moonlight': { r: [3.7, 3.7, 3.7, 3.5, 3.5, 3.5, 3.7, 3.7], h: 12.2 },
    'moonsteel': { r: [0.3, 2.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], h: 1.4 },
    'rebuke': { r: [0.9, 1.1, 1.2, 0.9, 5.6, 0.9, 1.1, 0.9], h: 2.2 },
    'salve': { r: [2.1, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], h: 1.1 },
    'seal': { r: [0.3, 3.2, 5.1, 6.8, 8.8, 6.8, 0.3, 3.3], h: 4.0 },
    'strike-lunara': { r: [8.4, 8.1, 8.4, 8.4, 8.4, 8.4, 8.6, 9.1], h: 14.2 },
    'thorn': { r: [0.8, 1.1, 0.5, 1.0, 9.0, 1.9, 0.9, 1.2], h: 2.2 },
    'trance-io': { r: [3.5, 3.7, 0.3, 3.8, 3.8, 3.7, 3.8, 3.5], h: 10.5 },
    'trance-jester': { r: [3.8, 3.7, 3.8, 3.7, 3.5, 3.7, 0.3, 3.7], h: 10.5 },
    'waxing': { r: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 1.5, 0.3], h: 3.6 }
  },
  wide: {
    'attack': { r: [0.8, 0.5, 0.3, 1.8, 2.3, 1.9, 0.8, 0.6], h: 2.0 },
    'bolts': { r: [9.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 5.0], h: 2.2 },
    'briars': { r: [1.6, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6], h: 1.8 },
    'charge': { r: [3.7, 3.7, 3.7, 3.6, 3.3, 3.6, 3.7, 3.7], h: 4.1 },
    'crescent': { r: [0.7, 0.5, 0.8, 1.3, 9.1, 1.2, 0.8, 0.6], h: 2.2 },
    'curtain': { r: [7.2, 5.9, 7.8, 18.3, 19.1, 16.2, 11.7, 6.1], h: 17.6 },
    'envoi': { r: [0.3, 1.7, 6.4, 9.7, 8.6, 7.5, 0.8, 0.3], h: 8.3 },
    'flame': { r: [1.9, 2.2, 2.2, 1.9, 5.5, 1.9, 2.2, 2.2], h: 2.3 },
    'flicker': { r: [7.8, 6.4, 0.3, 0.3, 0.3, 0.3, 0.3, 4.7], h: 2.1 },
    'garden': { r: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 3.9, 3.7], h: 1.6 },
    'guardian': { r: [1.4, 1.3, 1.5, 3.4, 4.4, 2.3, 1.0, 1.0], h: 3.5 },
    'harvest': { r: [0.3, 2.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], h: 1.4 },
    'hheal': { r: [5.7, 5.7, 5.7, 5.7, 5.7, 5.7, 5.7, 5.7], h: 6.3 },
    'jab': { r: [4.8, 4.8, 4.8, 7.4, 7.7, 6.9, 4.8, 4.8], h: 4.5 },
    'lunara': { r: [16.4, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 17.9], h: 12.2 },
    'moonlight': { r: [3.7, 3.7, 3.7, 3.5, 3.5, 3.5, 3.7, 3.7], h: 12.2 },
    'moonsteel': { r: [0.3, 2.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], h: 1.4 },
    'rebuke': { r: [0.9, 1.2, 1.3, 0.9, 5.6, 1.2, 0.9, 0.9], h: 2.2 },
    'salve': { r: [2.1, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], h: 1.1 },
    'seal': { r: [0.3, 3.4, 5.3, 6.7, 9.2, 7.0, 2.0, 3.3], h: 4.2 },
    'strike-lunara': { r: [8.4, 8.1, 8.4, 8.4, 8.4, 8.4, 8.6, 9.1], h: 14.2 },
    'thorn': { r: [1.2, 1.1, 0.6, 0.9, 9.0, 1.9, 0.8, 1.0], h: 2.2 },
    'trance-io': { r: [3.5, 3.7, 0.3, 3.8, 3.8, 3.7, 3.8, 3.5], h: 10.5 },
    'trance-jester': { r: [3.8, 3.7, 3.8, 3.7, 3.5, 3.7, 0.3, 3.7], h: 10.5 },
    'waxing': { r: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 1.5, 0.3], h: 3.6 }
  }
};
