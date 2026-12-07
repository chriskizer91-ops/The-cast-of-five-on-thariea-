// arena-words.js: every word the arena page shows (Altars of Thariea's test meadow, step 2, Dec 7, 2026).
// Words live here, not in code, so they are easy to change. NONE OF THIS IS LORE: the creatures' names are Coven of the
// Moon Faire's stand-ins (their Aethermoor M7 names), and every line is a placeholder until Christopher says otherwise.
window.ARENA_WORDS = {
  title: 'The arena',
  lead: 'A test fight: Io and Kore against the beasties.',
  pickHint: 'Choose a fight',
  starting: 'The fight is starting…',
  results: { won: 'Won', lost: 'Lost', fled: 'Ran away' },
  last: 'Last fight: {name}, {result}.',
  noStart: 'The fight could not start here: {why}',
  // the three fights. name and note: the choice screen; the rest: the fight's own lines (Coven's battle shows them)
  fights: {
    pair: {
      name: 'Two Glowcaps', note: 'A pair of lesser beasties',
      intro: 'Two Glowcaps wake in the grass.', attack: 'The Glowcaps close in!',
      win: 'The Glowcaps go still.', lose: 'Io and Kore fall.', fled: 'Io and Kore slip away.',
    },
    mixed: {
      name: 'A mixed group', note: 'A Glowcap, a wisp and a wraith',
      intro: 'Something stirs at the edge of the meadow.', attack: 'They close in!',
      win: 'The meadow is quiet again.', lose: 'Io and Kore fall.', fled: 'Io and Kore slip away.',
    },
    tough: {
      name: 'The Rotwarden', note: 'One tough foe, standing in for a sub-boss',
      intro: 'The ground shifts. Something old stands up out of the roots.', attack: 'The Rotwarden attacks!',
      win: 'The Rotwarden sinks back into the roots.', lose: 'Io and Kore fall.', fled: 'Io and Kore slip away.',
    },
  },
};
