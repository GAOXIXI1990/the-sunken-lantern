// One run of The Sunken Lantern: state, movement, the wraiths that hunt by
// shortest path, pickups, and the clock that prices every wrong turn.
// DOM-free apart from the audio callbacks the caller injects, so the Node
// tests can play whole runs headlessly.

import { generateMaze, findPath, placeSpread, collideCircle, distancesFrom } from "./maze.js";
import { levelAt, difficultyById, LEVELS } from "./levels.js";

export const PLAYER_RADIUS = 0.30;
const WALK_SPEED = 4.6;        // cells per second
const SPRINT_SPEED = 6.9;
const WRAITH_SIGHT = 7;        // path distance at which a wraith starts hunting

export function createRun({ levelIndex = 0, difficultyId = "standard", seed = null, audio = null } = {}) {
  const level = levelAt(levelIndex);
  const difficulty = difficultyById(difficultyId);
  const mazeSeed = seed ?? `lantern-${levelIndex}-${Math.floor(Math.random() * 1e9)}`;
  const maze = generateMaze(level.cols, level.rows, mazeSeed, level.braid);

  const keyCells = placeSpread(maze, level.keys, `${mazeSeed}-keys`);
  const oilCells = placeSpread(maze, level.oil, `${mazeSeed}-oil`, keyCells);
  const shardCells = placeSpread(maze, level.shards, `${mazeSeed}-shards`, [...keyCells, ...oilCells]);
  const wraithCells = placeSpread(maze, level.wraiths, `${mazeSeed}-wraiths`, keyCells);

  const run = {
    level, levelIndex, difficulty, maze, seed: mazeSeed, audio,
    phase: "playing",            // playing | won | lost
    time: 0, steps: 0, score: 0, penaltyTime: 0,
    hearts: difficulty.hearts,
    keysHeld: 0, keysTotal: level.keys, shardsHeld: 0,
    lantern: difficulty.lantern, lanternBoost: 0,
    stamina: 1, invulnerable: 0, message: "", messageUntil: 0,
    explored: new Uint8Array(maze.cols * maze.rows),
    exploredCount: 0,
    player: { x: maze.start.x + 0.5, y: maze.start.y + 0.5, cellX: maze.start.x, cellY: maze.start.y, facing: 1, moving: false, sprinting: false, stepPhase: 0 },
    path: [],                    // click-to-walk waypoints (cells)
    hoverPath: [],
    keys: keyCells.map((c) => ({ ...c, taken: false })),
    oils: oilCells.map((c) => ({ ...c, taken: false })),
    shards: shardCells.map((c) => ({ ...c, taken: false })),
    wraiths: wraithCells.map((c, i) => ({
      x: c.x + 0.5, y: c.y + 0.5, cellX: c.x, cellY: c.y,
      home: { ...c }, path: [], repath: i * 0.23, hunting: false, phase: i * 1.7,
    })),
    events: [],
  };
  markExplored(run);
  say(run, level.keys > 1
    ? `Find ${level.keys} ember keys, then reach the golden door.`
    : "Find the ember key, then reach the golden door.", 5);
  return run;
}

export function say(run, text, seconds = 3.5) {
  run.message = text;
  run.messageUntil = run.time + seconds;
}

function emit(run, name) {
  run.events.push(name);
  if (run.audio && typeof run.audio[name] === "function") run.audio[name]();
}

export function exploredShare(run) {
  return run.exploredCount / (run.maze.cols * run.maze.rows);
}

function markExplored(run) {
  const { maze, player } = run;
  const sight = (run.lantern + run.lanternBoost) * 0.68;
  const r = Math.ceil(sight);
  for (let y = player.cellY - r; y <= player.cellY + r; y++) {
    for (let x = player.cellX - r; x <= player.cellX + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const d = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
      const i = y * maze.cols + x;
      if (d <= sight + 0.3 && !run.explored[i]) {
        run.explored[i] = 1;
        run.exploredCount++;
      }
    }
  }
}

/** Ask the keeper to walk to a cell (mouse). Returns the path, or []. */
export function walkTo(run, cellX, cellY) {
  if (run.phase !== "playing") return [];
  const path = findPath(run.maze, { x: run.player.cellX, y: run.player.cellY }, { x: cellX, y: cellY });
  run.path = path ? path.slice(1) : [];
  return run.path;
}

export function previewPath(run, cellX, cellY) {
  const path = findPath(run.maze, { x: run.player.cellX, y: run.player.cellY }, { x: cellX, y: cellY });
  run.hoverPath = path ? path.slice(1) : [];
  return run.hoverPath;
}

/**
 * Advance the run. input: {dx, dy, sprint} from keys; when no key is held the
 * keeper follows any click-to-walk path instead.
 */
export function updateRun(run, dt, input = {}) {
  run.events.length = 0;
  if (run.phase !== "playing" || dt <= 0) return run;
  dt = Math.min(dt, 0.05);
  run.time += dt;
  run.invulnerable = Math.max(0, run.invulnerable - dt);
  run.lanternBoost = Math.max(0, run.lanternBoost - dt * 0.03);

  movePlayer(run, dt, input);
  updateWraiths(run, dt);
  collectPickups(run);
  checkDoor(run);
  return run;
}

function movePlayer(run, dt, input) {
  const p = run.player;
  let dx = input.dx || 0, dy = input.dy || 0;
  const keyed = dx !== 0 || dy !== 0;
  if (keyed) run.path = [];

  if (!keyed && run.path.length) {
    const target = run.path[0];
    const tx = target.x + 0.5, ty = target.y + 0.5;
    const vx = tx - p.x, vy = ty - p.y;
    if (Math.hypot(vx, vy) < 0.08) run.path.shift();
    else { dx = vx; dy = vy; }
  }

  const len = Math.hypot(dx, dy);
  p.moving = len > 0.01;
  p.sprinting = Boolean(input.sprint && p.moving && run.stamina > 0.02);
  if (p.sprinting) run.stamina = Math.max(0, run.stamina - dt * 0.42);
  else run.stamina = Math.min(1, run.stamina + dt * 0.30);

  if (!p.moving) return;
  const speed = p.sprinting ? SPRINT_SPEED : WALK_SPEED;
  const stepX = (dx / len) * speed * dt;
  const stepY = (dy / len) * speed * dt;
  const beforeX = p.x, beforeY = p.y;
  let pos = collideCircle(run.maze, p.x + stepX, p.y, PLAYER_RADIUS);
  pos = collideCircle(run.maze, pos.x, p.y + stepY, PLAYER_RADIUS);
  p.x = pos.x; p.y = pos.y;
  if (Math.abs(dx) > 0.01) p.facing = dx > 0 ? 1 : -1;

  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  if (moved < speed * dt * 0.25 && keyed) emit(run, "bump");
  p.stepPhase += moved * 2.4;
  if (p.stepPhase >= 1) { p.stepPhase %= 1; if (run.audio) run.audio.step(p.sprinting); }

  const cellX = Math.floor(p.x), cellY = Math.floor(p.y);
  if (cellX !== p.cellX || cellY !== p.cellY) {
    p.cellX = cellX; p.cellY = cellY;
    run.steps++;
    markExplored(run);
  }
}

function updateWraiths(run, dt) {
  const p = run.player;
  for (const w of run.wraiths) {
    w.phase += dt * 2.2;
    w.repath -= dt;
    if (w.repath <= 0) {
      w.repath = 0.45;
      const dist = distancesFrom(run.maze, w.cellX, w.cellY);
      const toPlayer = dist[p.cellY * run.maze.cols + p.cellX];
      w.hunting = toPlayer >= 0 && toPlayer <= WRAITH_SIGHT;
      const goal = w.hunting ? { x: p.cellX, y: p.cellY } : w.home;
      const path = findPath(run.maze, { x: w.cellX, y: w.cellY }, goal);
      w.path = path ? path.slice(1) : [];
      if (!w.hunting && w.path.length === 0) {
        // Drift to a neighbouring corridor so the patrol never looks frozen.
        const near = placeSpread(run.maze, 1, `${run.seed}-drift-${Math.floor(run.time)}-${w.home.x}`);
        if (near.length) { const pth = findPath(run.maze, { x: w.cellX, y: w.cellY }, near[0]); w.path = pth ? pth.slice(1, 4) : []; }
      }
    }
    if (w.path.length) {
      const target = w.path[0];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const vx = tx - w.x, vy = ty - w.y;
      const d = Math.hypot(vx, vy);
      const speed = run.difficulty.wraithSpeed * (w.hunting ? 1 : 0.55);
      if (d < 0.06) { w.path.shift(); }
      else { w.x += (vx / d) * speed * dt; w.y += (vy / d) * speed * dt; }
      w.cellX = Math.floor(w.x); w.cellY = Math.floor(w.y);
    }
    if (run.invulnerable <= 0 && Math.hypot(w.x - p.x, w.y - p.y) < 0.52) {
      catchPlayer(run);
      if (run.phase !== "playing") return;
    }
  }
}

function catchPlayer(run) {
  run.hearts--;
  run.penaltyTime += run.difficulty.penalty;
  run.path = [];
  emit(run, "sting");
  if (run.hearts <= 0) {
    run.phase = "lost";
    say(run, "The lantern goes out. The temple keeps its keeper.", 99);
    emit(run, "lose");
    return;
  }
  const start = run.maze.start;
  run.player.x = start.x + 0.5;
  run.player.y = start.y + 0.5;
  run.player.cellX = start.x;
  run.player.cellY = start.y;
  run.invulnerable = 2.5;
  markExplored(run);
  say(run, `A wraith caught you! Back to the steps, +${run.difficulty.penalty}s. ${run.hearts} heart${run.hearts === 1 ? "" : "s"} left.`, 4.5);
}

function collectPickups(run) {
  const p = run.player;
  for (const key of run.keys) {
    if (!key.taken && key.x === p.cellX && key.y === p.cellY) {
      key.taken = true;
      run.keysHeld++;
      run.score += 150;
      emit(run, "key");
      say(run, run.keysHeld >= run.keysTotal
        ? "Every ember key is yours — the golden door will open!"
        : `Ember key ${run.keysHeld} of ${run.keysTotal}. The door still sleeps.`, 4);
    }
  }
  for (const oil of run.oils) {
    if (!oil.taken && oil.x === p.cellX && oil.y === p.cellY) {
      oil.taken = true;
      run.lanternBoost = Math.min(1.6, run.lanternBoost + 0.9);
      run.score += 40;
      emit(run, "oil");
      say(run, "Lantern oil: your light reaches farther for a while.", 3);
      markExplored(run);
    }
  }
  for (const shard of run.shards) {
    if (!shard.taken && shard.x === p.cellX && shard.y === p.cellY) {
      shard.taken = true;
      run.shardsHeld++;
      run.score += 25;
      emit(run, "shard");
    }
  }
}

function checkDoor(run) {
  const p = run.player;
  const exit = run.maze.exit;
  if (p.cellX !== exit.x || p.cellY !== exit.y) { run.doorWarned = false; return; }
  if (run.keysHeld < run.keysTotal) {
    if (!run.doorWarned) {
      run.doorWarned = true;
      emit(run, "locked");
      say(run, `The golden door needs ${run.keysTotal - run.keysHeld} more ember key${run.keysTotal - run.keysHeld === 1 ? "" : "s"}.`, 4);
    }
    return;
  }
  run.phase = "won";
  const total = run.time + run.penaltyTime;
  const timeBonus = Math.max(0, Math.round((run.level.par * 1.6 - total) * 4));
  const heartBonus = run.hearts * 100;
  const exploreBonus = Math.round(exploredShare(run) * 200);
  run.score += 300 + timeBonus + heartBonus + exploreBonus;
  run.result = {
    totalTime: total, timeBonus, heartBonus, exploreBonus,
    stars: total <= run.level.par ? 3 : total <= run.level.par * 1.5 ? 2 : 1,
    isFinalLevel: run.levelIndex >= LEVELS.length - 1,
  };
  emit(run, "doorOpen");
  emit(run, "win");
  say(run, "The door opens on morning air. You are out!", 99);
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
