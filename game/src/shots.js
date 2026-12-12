// Deterministic screenshot scenes: ?shot=cover|hunt|title|won&seed=N puts the
// real game into a named moment — same code, same rendering, a fixed seed and
// a keeper who has genuinely walked part of the maze, so the map, clock and
// step counter show a run in progress. Normal play never takes this path.

import { findPath } from "./maze.js";
import { updateRun, walkTo } from "./state.js";

/** Walk the keeper along real corridors for a stretch of simulated seconds.
 *  She is uncatchable while staging, so the scene shows the moment intended
 *  rather than a respawn at the steps. */
function walkFor(run, targetCell, seconds) {
  run.invulnerable = 9999;
  walkTo(run, targetCell.x, targetCell.y);
  const step = 1 / 30;
  for (let t = 0; t < seconds && run.phase === "playing"; t += step) {
    updateRun(run, step, {});
    if (!run.path.length) break;
  }
}

export function applyShotScene(run, shot) {
  if (shot === "cover" || shot === "hunt") {
    // Head for the first ember key, then turn toward the door: the map fills,
    // the clock and steps count a real partial run, a key changes hands.
    const key = run.keys[0];
    if (key) walkFor(run, key, 40);
    const exit = run.maze.exit;
    const path = findPath(run.maze, { x: run.player.cellX, y: run.player.cellY }, exit);
    if (path && path.length > 4) {
      const midway = path[Math.floor(path.length * (shot === "cover" ? 0.45 : 0.7))];
      walkFor(run, midway, 40);
    }
    // One more leg so she is mid-corridor, lantern swinging, not parked.
    const next = findPath(run.maze, { x: run.player.cellX, y: run.player.cellY }, exit);
    if (next && next.length > 2) walkFor(run, next[Math.min(3, next.length - 1)], 0.55);
    // Leave the click-to-walk route to the door dotted in gold, as in play.
    walkTo(run, exit.x, exit.y);
    run.invulnerable = 0;
    run.message = run.keysHeld >= run.keysTotal
      ? "Every ember key is yours — the golden door will open!"
      : `${run.keysHeld} ember key${run.keysHeld === 1 ? "" : "s"} carried — ${run.keysTotal - run.keysHeld} still sleep${run.keysTotal - run.keysHeld === 1 ? "s" : ""} in the dark.`;
    run.messageUntil = run.time + 99;
  }
  if (shot === "won") {
    for (const key of run.keys) walkFor(run, key, 60);
    walkFor(run, run.maze.exit, 60);
    run.invulnerable = 0;
  }
  return run;
}
