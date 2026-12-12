// Maze generation and graph queries. Pure logic, no DOM: the Node test suite
// imports this file directly. Walls are a bitmask per cell: N=1, E=2, S=4, W=8.

import { makeRng } from "./rng.js";

export const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
export const DIRS = [
  { bit: NORTH, opp: SOUTH, dx: 0, dy: -1, name: "north" },
  { bit: EAST, opp: WEST, dx: 1, dy: 0, name: "east" },
  { bit: SOUTH, opp: NORTH, dx: 0, dy: 1, name: "south" },
  { bit: WEST, opp: EAST, dx: -1, dy: 0, name: "west" },
];

export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
export const hasWall = (maze, x, y, bit) => (maze.walls[cellIndex(maze, x, y)] & bit) !== 0;

/** Open neighbours of a cell: [{x, y, dir}] with no wall between. */
export function openNeighbours(maze, x, y) {
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inBounds(maze, nx, ny) && !hasWall(maze, x, y, dir.bit)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

/**
 * Recursive-backtracker maze, then "braided": a share of dead ends are opened
 * into loops so a wrong turn is a detour with a price, not a dead stop, and so
 * the wraiths can cut you off. The exit is the cell farthest (by path) from
 * the entrance, so the run always crosses the whole maze.
 */
export function generateMaze(cols, rows, seed, braid = 0.35) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[cellIndex({ cols }, 0, rows - 1)] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
    walls[cur.y * cols + cur.x] &= ~dir.bit;
    walls[ny * cols + nx] &= ~dir.opp;
    visited[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  const maze = { cols, rows, walls, seed, start: { x: 0, y: rows - 1 }, exit: { x: cols - 1, y: 0 } };
  braidDeadEnds(maze, rng, braid);
  const dist = distancesFrom(maze, maze.start.x, maze.start.y);
  let best = -1;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = dist[y * cols + x];
    if (d > best) { best = d; maze.exit = { x, y }; }
  }
  maze.solutionLength = best;
  return maze;
}

function braidDeadEnds(maze, rng, share) {
  const dead = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (openNeighbours(maze, x, y).length === 1) dead.push({ x, y });
  }
  rng.shuffle(dead);
  const openCount = Math.floor(dead.length * share);
  for (let i = 0; i < openCount; i++) {
    const { x, y } = dead[i];
    const closed = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return inBounds(maze, nx, ny) && hasWall(maze, x, y, d.bit);
    });
    if (!closed.length) continue;
    const dir = rng.pick(closed);
    maze.walls[cellIndex(maze, x, y)] &= ~dir.bit;
    maze.walls[cellIndex(maze, x + dir.dx, y + dir.dy)] &= ~dir.opp;
  }
}

/** Breadth-first distances from one cell; -1 where unreachable. */
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = n.y * maze.cols + n.x;
      if (dist[i] === -1) { dist[i] = dist[cur.y * maze.cols + cur.x] + 1; queue.push(n); }
    }
  }
  return dist;
}

/** Shortest open path between two cells, inclusive of both ends, or null. */
export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: from.x, y: from.y }];
  prev[from.y * maze.cols + from.x] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = n.y * maze.cols + n.x;
      if (prev[i] !== -2) continue;
      prev[i] = cur.y * maze.cols + cur.x;
      if (n.x === to.x && n.y === to.y) {
        const path = [];
        let at = i;
        while (at !== -1) { path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) }); at = prev[at]; }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

/**
 * Pick spread-out cells for keys and pickups: far from the start, far from
 * each other, favouring dead ends so a key is worth the detour it costs.
 */
export function placeSpread(maze, count, seed, avoid = []) {
  const rng = makeRng(seed);
  const dist = distancesFrom(maze, maze.start.x, maze.start.y);
  const taken = new Set(avoid.map((c) => cellIndex(maze, c.x, c.y)));
  taken.add(cellIndex(maze, maze.start.x, maze.start.y));
  taken.add(cellIndex(maze, maze.exit.x, maze.exit.y));
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const i = cellIndex(maze, x, y);
    if (taken.has(i) || dist[i] < 4) continue;
    const deadEnd = openNeighbours(maze, x, y).length === 1;
    candidates.push({ x, y, score: dist[i] + (deadEnd ? 14 : 0) + rng.range(0, 9) });
  }
  candidates.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 5)) continue;
    chosen.push({ x: c.x, y: c.y });
  }
  // Small mazes may not have room for the spacing rule; top up greedily.
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.some((o) => o.x === c.x && o.y === c.y)) chosen.push({ x: c.x, y: c.y });
  }
  return chosen;
}

/** Wall segments around a cell, in cell coordinates, for circle collision. */
export function wallSegmentsNear(maze, cx, cy) {
  const segs = [];
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (!inBounds(maze, x, y)) continue;
    if (hasWall(maze, x, y, NORTH)) segs.push([x, y, x + 1, y]);
    if (hasWall(maze, x, y, WEST)) segs.push([x, y, x, y + 1]);
    if (y === maze.rows - 1 && hasWall(maze, x, y, SOUTH)) segs.push([x, y + 1, x + 1, y + 1]);
    if (x === maze.cols - 1 && hasWall(maze, x, y, EAST)) segs.push([x + 1, y, x + 1, y + 1]);
  }
  return segs;
}

/** Push a circle (centre x,y in cell units) out of every wall segment. */
export function collideCircle(maze, x, y, radius) {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const [x1, y1, x2, y2] of wallSegmentsNear(maze, Math.floor(x), Math.floor(y))) {
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy || 1;
      let t = ((x - x1) * dx + (y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = x1 + t * dx, py = y1 + t * dy;
      let ox = x - px, oy = y - py;
      const d2 = ox * ox + oy * oy;
      if (d2 >= radius * radius) continue;
      if (d2 < 1e-9) { ox = dy; oy = -dx; }
      const d = Math.sqrt(ox * ox + oy * oy) || 1;
      x = px + (ox / d) * radius;
      y = py + (oy / d) * radius;
      moved = true;
    }
    if (!moved) break;
  }
  return { x, y };
}
