// The five depths of the sunken temple, and the three ways to brave them.
// Each depth is bigger, darker and better guarded than the last, and the
// ember keys you must carry to the door multiply with the dark.

export const LEVELS = [
  { name: "The Drowned Steps", cols: 17, rows: 12, keys: 1, wraiths: 0, shards: 6, oil: 2, braid: 0.45, dark: 0.25, par: 55 },
  { name: "Galleries of Salt", cols: 20, rows: 14, keys: 2, wraiths: 1, shards: 8, oil: 2, braid: 0.38, dark: 0.42, par: 95 },
  { name: "The Bell Vault", cols: 24, rows: 17, keys: 2, wraiths: 2, shards: 10, oil: 3, braid: 0.34, dark: 0.55, par: 140 },
  { name: "Where the Tide Sleeps", cols: 27, rows: 19, keys: 3, wraiths: 3, shards: 12, oil: 3, braid: 0.30, dark: 0.66, par: 195 },
  { name: "The Sunken Lantern", cols: 31, rows: 22, keys: 3, wraiths: 4, shards: 14, oil: 4, braid: 0.27, dark: 0.76, par: 260 },
];

export const DIFFICULTIES = [
  { id: "story", label: "Story", blurb: "5 hearts · slow wraiths · wide lantern", hearts: 5, wraithSpeed: 1.55, lantern: 3.4, penalty: 6 },
  { id: "standard", label: "Standard", blurb: "3 hearts · wraiths hunt · true dark", hearts: 3, wraithSpeed: 2.05, lantern: 2.9, penalty: 10 },
  { id: "deep", label: "The Deep", blurb: "2 hearts · fast wraiths · a candle's glow", hearts: 2, wraithSpeed: 2.5, lantern: 2.45, penalty: 15 },
];

export const levelAt = (index) => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
export const difficultyById = (id) => DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];
