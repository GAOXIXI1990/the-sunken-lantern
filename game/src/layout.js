// Shared screen geometry: where the maze, the map panel and the HUD live on
// the 1280x800 canvas, so rendering and mouse input agree to the pixel.

export const VIEW = { width: 1280, height: 800 };
export const MAZE_BOX = { x: 26, y: 82, w: 868, h: 630 };
export const PANEL = { x: 912, y: 82, w: 342, h: 630 };
export const MAP_BOX = { x: 932, y: 138, w: 302, h: 252 };

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  const w = cell * maze.cols, h = cell * maze.rows;
  return {
    cell, w, h,
    x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2,
    y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2,
  };
}

export function cellToScreen(geo, cx, cy) {
  return { x: geo.x + (cx + 0.5) * geo.cell, y: geo.y + (cy + 0.5) * geo.cell };
}

export function screenToCell(geo, maze, px, py) {
  const cx = Math.floor((px - geo.x) / geo.cell);
  const cy = Math.floor((py - geo.y) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return null;
  return { x: cx, y: cy };
}

export function mapGeometry(maze) {
  const cell = Math.min(MAP_BOX.w / maze.cols, MAP_BOX.h / maze.rows);
  const w = cell * maze.cols, h = cell * maze.rows;
  return { cell, w, h, x: MAP_BOX.x + (MAP_BOX.w - w) / 2, y: MAP_BOX.y + (MAP_BOX.h - h) / 2 };
}
