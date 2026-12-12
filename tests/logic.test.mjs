// Headless logic tests: node tests/logic.test.mjs
// Plays real runs through state.js — no DOM, no mocks of the game itself.

import assert from "node:assert/strict";
import { generateMaze, findPath, distancesFrom, collideCircle, hasWall, NORTH } from "../game/src/maze.js";
import { createRun, updateRun, walkTo, exploredShare } from "../game/src/state.js";
import { LEVELS } from "../game/src/levels.js";

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log("ok -", name); };

check("every depth generates a fully connected maze", () => {
  for (const [i, level] of LEVELS.entries()) {
    const maze = generateMaze(level.cols, level.rows, `test-${i}`, level.braid);
    const dist = distancesFrom(maze, maze.start.x, maze.start.y);
    assert.ok([...dist].every((d) => d >= 0), `depth ${i + 1} has unreachable cells`);
    assert.ok(maze.solutionLength >= level.cols, "exit is a real journey away");
    assert.notDeepEqual(maze.exit, maze.start);
  }
});

check("same seed, same maze; different seed, different maze", () => {
  const a = generateMaze(21, 13, "lantern-seed", 0.35);
  const b = generateMaze(21, 13, "lantern-seed", 0.35);
  const c = generateMaze(21, 13, "other-seed", 0.35);
  assert.deepEqual([...a.walls], [...b.walls]);
  assert.notDeepEqual([...a.walls], [...c.walls]);
});

check("findPath walks only through open walls", () => {
  const maze = generateMaze(25, 15, "path-test", 0.3);
  const path = findPath(maze, maze.start, maze.exit);
  assert.ok(path.length > 10);
  for (let i = 1; i < path.length; i++) {
    const step = Math.abs(path[i].x - path[i - 1].x) + Math.abs(path[i].y - path[i - 1].y);
    assert.equal(step, 1, "path steps are adjacent");
  }
  assert.deepEqual(findPath(maze, maze.start, maze.start), [maze.start]);
});

check("circle collision never lets the keeper through a wall", () => {
  const maze = generateMaze(17, 11, "wall-test", 0.4);
  // Push hard north from every cell centre; the keeper stays in her cell row
  // whenever a north wall stands.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const pos = collideCircle(maze, x + 0.5, y + 0.5 - 0.45, 0.30);
    if (hasWall(maze, x, y, NORTH)) assert.ok(pos.y >= y + 0.29, `leaked north at ${x},${y}`);
  }
});

function walkUntil(run, cell, maxSeconds = 90) {
  walkTo(run, cell.x, cell.y);
  const step = 1 / 30;
  for (let t = 0; t < maxSeconds && run.phase === "playing" && run.path.length; t += step) {
    updateRun(run, step, {});
  }
}

check("a full run: keys, door, win, stars, score", () => {
  const run = createRun({ levelIndex: 0, difficultyId: "story", seed: "win-test" });
  assert.equal(run.keysTotal, 1);
  walkUntil(run, run.maze.exit);
  assert.equal(run.phase, "playing", "locked door does not end the run");
  walkUntil(run, run.keys[0]);
  assert.equal(run.keysHeld, 1);
  walkUntil(run, run.maze.exit);
  assert.equal(run.phase, "won");
  assert.ok(run.steps > 10 && run.time > 1, "run was timed and counted");
  assert.ok(run.score > 300 && run.result.stars >= 1 && run.result.stars <= 3);
  assert.ok(exploredShare(run) > 0.15, "map filled as she walked");
});

check("keyboard movement moves, walls stop, steps count", () => {
  const run = createRun({ levelIndex: 0, difficultyId: "standard", seed: "keys-test" });
  const startX = run.player.x;
  for (let i = 0; i < 90; i++) updateRun(run, 1 / 30, { dx: 1, dy: 0 });
  for (let i = 0; i < 90; i++) updateRun(run, 1 / 30, { dx: 0, dy: -1 });
  assert.ok(run.player.x !== startX || run.steps > 0);
  assert.ok(run.player.x >= 0.29 && run.player.y >= 0.29, "stays inside the temple");
  assert.ok(run.player.x <= run.maze.cols - 0.29 && run.player.y <= run.maze.rows - 0.29);
});

check("wraiths hunt and a catch costs a heart plus penalty time", () => {
  const run = createRun({ levelIndex: 2, difficultyId: "standard", seed: "wraith-test" });
  assert.equal(run.wraiths.length, 2);
  const hearts = run.hearts;
  // Stand next to a wraith and wait to be caught.
  const w = run.wraiths[0];
  run.player.x = w.x + 0.4; run.player.y = w.y;
  run.player.cellX = Math.floor(run.player.x); run.player.cellY = Math.floor(run.player.y);
  for (let i = 0; i < 60 && run.hearts === hearts; i++) updateRun(run, 1 / 30, {});
  assert.equal(run.hearts, hearts - 1);
  assert.ok(run.penaltyTime > 0);
  assert.deepEqual([run.player.cellX, run.player.cellY], [run.maze.start.x, run.maze.start.y]);
});

check("losing the last heart ends the run", () => {
  const run = createRun({ levelIndex: 4, difficultyId: "deep", seed: "lose-test" });
  run.hearts = 1;
  const w = run.wraiths[0];
  run.player.x = w.x; run.player.y = w.y;
  run.player.cellX = w.cellX; run.player.cellY = w.cellY;
  for (let i = 0; i < 30 && run.phase === "playing"; i++) updateRun(run, 1 / 30, {});
  assert.equal(run.phase, "lost");
});

check("pickups: shards and oil register on their cells", () => {
  const run = createRun({ levelIndex: 1, difficultyId: "story", seed: "pickup-test" });
  run.invulnerable = 9999;   // this check is about pickups, not the wraith
  walkUntil(run, run.shards[0]);
  assert.ok(run.shardsHeld >= 1 && run.score >= 25);
  const boostBefore = run.lanternBoost;
  walkUntil(run, run.oils[0]);
  assert.ok(run.oils[0].taken && run.lanternBoost >= boostBefore);
});

console.log(`\n${passed} checks passed`);
