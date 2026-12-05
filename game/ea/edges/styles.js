// How the wind at a region's edge looks. Each region names one style (see README.md, "Each place").
// parts: what streams in the wind. kind 0 = a small tumbling leaf or petal, 1 = a soft puff of mist, 2 = a streak
// (snow, sand, spray) drawn long along the wind. share: its part of the particles; size: metres; alpha: how solid.
// veil: the colour of the band of streaming mist over the edge (seen from the ground and from afar); veilA its strength.
export const STYLES = {
  leaves: { // the home valley: Moonwood leaves and lilac petals, with mist over the rim
    label: 'streaming leaves, lilac petals and mist',
    parts: [
      { kind: 0, share: 0.72, size: [0.2, 0.42], alpha: 1.0, cols: ['#6f9a5c', '#8fb86a', '#9a7cc8', '#d2b8f0', '#e6d4ff', '#b49ae0'] },
      { kind: 1, share: 0.28, size: [7, 16], alpha: 0.11, cols: ['#8f88bd', '#7b76a8'] },
    ], veil: '#b4acdf', veilA: 0.55,
  },
  needles: { // Northwood, Mirrormere: pine needles, torn twigs, cold mist
    label: 'pine needles and cold mist',
    parts: [
      { kind: 2, share: 0.55, size: [0.05, 0.5], alpha: 0.9, cols: ['#2b4a35', '#3c5e40', '#5d6a3a'] },
      { kind: 0, share: 0.15, size: [0.12, 0.2], alpha: 0.9, cols: ['#4a3a2a', '#5a4a30'] },
      { kind: 1, share: 0.30, size: [8, 18], alpha: 0.12, cols: ['#8fa0b4', '#7d8ea6'] },
    ], veil: '#a8b8cc', veilA: 0.36,
  },
  mist: { // Bogmire Fen, the Heartwood: mostly mist, a few drifting seeds
    label: 'rolling mist and drifting seeds',
    parts: [
      { kind: 1, share: 0.7, size: [8, 22], alpha: 0.16, cols: ['#9aa69a', '#8a9a8e', '#a4a8b8'] },
      { kind: 0, share: 0.3, size: [0.05, 0.1], alpha: 0.8, cols: ['#d8e0c0', '#c0c8a8'] },
    ], veil: '#b0bcae', veilA: 0.42,
  },
  chaff: { // Harvest Downs: straw, chaff and seed heads blowing off the fields
    label: 'blowing straw and chaff',
    parts: [
      { kind: 2, share: 0.45, size: [0.04, 0.45], alpha: 0.9, cols: ['#c8a860', '#b09048', '#d8c080'] },
      { kind: 0, share: 0.35, size: [0.08, 0.16], alpha: 0.9, cols: ['#a88848', '#c0a060', '#7a8a40'] },
      { kind: 1, share: 0.20, size: [8, 16], alpha: 0.08, cols: ['#b8a890'] },
    ], veil: '#c8b898', veilA: 0.26,
  },
  spray: { // the Stormwall, the Heartisle: sea spray and salt mist off the waves
    label: 'sea spray and salt mist',
    parts: [
      { kind: 2, share: 0.55, size: [0.05, 0.7], alpha: 0.7, cols: ['#d8e8f0', '#b8d0e0', '#ffffff'] },
      { kind: 1, share: 0.45, size: [8, 20], alpha: 0.15, cols: ['#a8bccc', '#c0d0dc'] },
    ], veil: '#c4d4e0', veilA: 0.4,
  },
  snow: { // Frostcrown Peaks: driving snow; the whiteout
    label: 'driving snow',
    parts: [
      { kind: 2, share: 0.7, size: [0.05, 0.9], alpha: 0.95, cols: ['#ffffff', '#e8f0ff', '#d0dcf0'] },
      { kind: 1, share: 0.3, size: [10, 24], alpha: 0.2, cols: ['#dfe6f2', '#c8d2e4'] },
    ], veil: '#eef2fa', veilA: 0.55,
  },
  dust: { // Red Mesas: red dust off the canyon rims
    label: 'red dust',
    parts: [
      { kind: 2, share: 0.55, size: [0.04, 0.6], alpha: 0.75, cols: ['#c8704a', '#b0603c', '#d88a60'] },
      { kind: 1, share: 0.45, size: [9, 20], alpha: 0.15, cols: ['#b07058', '#a06850'] },
    ], veil: '#c88a6a', veilA: 0.4,
  },
  sand: { // Glass Desert: the sandstorm, sand and glinting glass grit
    label: 'sand and glass grit',
    parts: [
      { kind: 2, share: 0.6, size: [0.04, 0.8], alpha: 0.85, cols: ['#d8c08a', '#c8ac70', '#f0e6c8'] },
      { kind: 1, share: 0.4, size: [10, 24], alpha: 0.2, cols: ['#c8b080', '#b8a074'] },
    ], veil: '#d8c498', veilA: 0.55,
  },
};
