// Drawing the temple: stone walls you can read at a glance, floors that warm
// where you have walked, a lantern that pushes back the dark, and a golden
// door that is always findable. Everything is canvas paths — no image files.

import { NORTH, WEST, SOUTH, EAST, hasWall } from "./maze.js";
import { mazeGeometry, cellToScreen, MAZE_BOX, VIEW } from "./layout.js";

export const PALETTE = {
  ink: "#0a1120", panel: "#101b30", panelEdge: "#2b4066",
  floor: "#16233d", floorAlt: "#182747", floorSeen: "#2b3350", floorSeenAlt: "#303a5c",
  wall: "#7d94bd", wallDark: "#42557c", wallTop: "#a9bede",
  gold: "#ffc94d", ember: "#ff9a3d", teal: "#3fd9c0", rose: "#ff6b81",
  text: "#e8eefb", dim: "#93a5c4",
};

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, "#0d1830");
  g.addColorStop(0.55, "#081020");
  g.addColorStop(1, "#05080f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow drifting motes of temple dust.
  ctx.fillStyle = "rgba(180,205,255,0.16)";
  for (let i = 0; i < 46; i++) {
    const x = (i * 173.3 + Math.sin(now * 0.12 + i) * 14) % VIEW.width;
    const y = (i * 97.7 + now * 6 * (0.4 + (i % 5) / 6)) % VIEW.height;
    ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  roundRect(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 16);
  ctx.fillStyle = "rgba(10,18,36,0.88)"; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}

export function drawMaze(ctx, run, now) {
  const { maze } = run;
  const geo = mazeGeometry(maze);
  drawFloors(ctx, run, geo);
  drawPathPreview(ctx, run, geo);
  drawWalls(ctx, run, geo);
  drawStartAndDoor(ctx, run, geo, now);
  drawPickups(ctx, run, geo, now);
  for (const w of run.wraiths) drawWraith(ctx, w, geo, now);
  drawKeeper(ctx, run, geo, now);
  drawDarkness(ctx, run, geo);
  return geo;
}

function drawFloors(ctx, run, geo) {
  const { maze } = run;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const seen = run.explored[y * maze.cols + x];
    const alt = (x + y) % 2 === 0;
    ctx.fillStyle = seen ? (alt ? PALETTE.floorSeen : PALETTE.floorSeenAlt)
                         : (alt ? PALETTE.floor : PALETTE.floorAlt);
    ctx.fillRect(geo.x + x * geo.cell, geo.y + y * geo.cell, geo.cell + 0.5, geo.cell + 0.5);
  }
  // Faint carved rings on explored stone, so the walked map feels earned.
  ctx.strokeStyle = "rgba(255,201,77,0.10)";
  ctx.lineWidth = 1;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!run.explored[y * maze.cols + x] || (x * 7 + y * 13) % 5 !== 0) continue;
    const c = cellToScreen(geo, x, y);
    ctx.beginPath(); ctx.arc(c.x, c.y, geo.cell * 0.30, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawPathPreview(ctx, run, geo) {
  const draw = (path, colour, radius) => {
    if (!path || !path.length) return;
    ctx.fillStyle = colour;
    for (const cell of path) {
      const c = cellToScreen(geo, cell.x, cell.y);
      ctx.beginPath(); ctx.arc(c.x, c.y, radius, 0, Math.PI * 2); ctx.fill();
    }
  };
  draw(run.hoverPath, "rgba(63,217,192,0.30)", Math.max(2, geo.cell * 0.08));
  draw(run.path, "rgba(255,201,77,0.60)", Math.max(2.5, geo.cell * 0.10));
}

function drawStartAndDoor(ctx, run, geo, now) {
  const start = cellToScreen(geo, run.maze.start.x, run.maze.start.y);
  ctx.fillStyle = "rgba(63,217,192,0.20)";
  roundRect(ctx, start.x - geo.cell * 0.42, start.y - geo.cell * 0.42, geo.cell * 0.84, geo.cell * 0.84, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.font = `700 ${Math.max(9, geo.cell * 0.30)}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("IN", start.x, start.y + geo.cell * 0.02);

  const exit = run.maze.exit;
  const door = cellToScreen(geo, exit.x, exit.y);
  const open = run.keysHeld >= run.keysTotal;
  const pulse = 0.75 + Math.sin(now * 2.6) * 0.25;
  const glow = ctx.createRadialGradient(door.x, door.y, 2, door.x, door.y, geo.cell * 1.7);
  glow.addColorStop(0, `rgba(255,201,77,${0.55 * pulse})`);
  glow.addColorStop(1, "rgba(255,201,77,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(door.x, door.y, geo.cell * 1.7, 0, Math.PI * 2); ctx.fill();

  const w = geo.cell * 0.92, h = geo.cell * 1.02;
  const x = door.x - w / 2, y = door.y - h / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.34);
  ctx.quadraticCurveTo(door.x, y - h * 0.16, x + w, y + h * 0.34);
  ctx.lineTo(x + w, y + h); ctx.closePath();
  const dg = ctx.createLinearGradient(x, y, x, y + h);
  dg.addColorStop(0, open ? "#fff3c4" : "#f0b84a");
  dg.addColorStop(1, open ? "#ffb84d" : "#b57a24");
  ctx.fillStyle = dg; ctx.fill();
  ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "rgba(90,55,10,0.75)"; ctx.lineWidth = Math.max(1.5, geo.cell * 0.05);
  ctx.beginPath(); ctx.moveTo(door.x, y + h * 0.16); ctx.lineTo(door.x, y + h); ctx.stroke();
  if (!open) {
    // The keyholes still sleeping in the door.
    for (let i = 0; i < run.keysTotal; i++) {
      const kx = door.x + (i - (run.keysTotal - 1) / 2) * geo.cell * 0.26;
      const ky = door.y + geo.cell * 0.08;
      ctx.fillStyle = i < run.keysHeld ? "#fff7dd" : "#4a2f08";
      ctx.beginPath(); ctx.arc(kx, ky, geo.cell * 0.085, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(kx - geo.cell * 0.035, ky, geo.cell * 0.07, geo.cell * 0.16);
    }
  }
  ctx.fillStyle = "#1a1206";
  ctx.font = `800 ${Math.max(9, geo.cell * 0.30)}px Georgia, serif`;
  ctx.fillText("EXIT", door.x, y + h * 0.30);
}

function drawPickups(ctx, run, geo, now) {
  for (const shard of run.shards) {
    if (shard.taken) continue;
    const c = cellToScreen(geo, shard.x, shard.y);
    const bob = Math.sin(now * 3 + shard.x * 1.3 + shard.y) * geo.cell * 0.05;
    const r = geo.cell * 0.16;
    ctx.save(); ctx.translate(c.x, c.y + bob); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.teal;
    ctx.shadowColor = PALETTE.teal; ctx.shadowBlur = 9;
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
    ctx.restore();
  }
  for (const oil of run.oils) {
    if (oil.taken) continue;
    const c = cellToScreen(geo, oil.x, oil.y);
    const s = geo.cell;
    ctx.fillStyle = "#7a4a1f";
    roundRect(ctx, c.x - s * 0.15, c.y - s * 0.08, s * 0.30, s * 0.34, s * 0.09); ctx.fill();
    ctx.fillStyle = "#ffb84d";
    ctx.fillRect(c.x - s * 0.07, c.y - s * 0.24, s * 0.14, s * 0.17);
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(c.x, c.y + s * 0.09, s * 0.075, 0, Math.PI * 2); ctx.fill();
  }
  for (const key of run.keys) {
    if (key.taken) continue;
    const c = cellToScreen(geo, key.x, key.y);
    const bob = Math.sin(now * 2.4 + key.x) * geo.cell * 0.06;
    const s = geo.cell;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, s * 0.85);
    glow.addColorStop(0, "rgba(255,154,61,0.65)"); glow.addColorStop(1, "rgba(255,154,61,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, s * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.ember; ctx.lineWidth = Math.max(2.5, s * 0.10); ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(c.x - s * 0.14, c.y + bob - s * 0.10, s * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - s * 0.03, c.y + bob + s * 0.01);
    ctx.lineTo(c.x + s * 0.26, c.y + bob + s * 0.24);
    ctx.moveTo(c.x + s * 0.16, c.y + bob + s * 0.14); ctx.lineTo(c.x + s * 0.26, c.y + bob + s * 0.08);
    ctx.moveTo(c.x + s * 0.24, c.y + bob + s * 0.22); ctx.lineTo(c.x + s * 0.34, c.y + bob + s * 0.16);
    ctx.stroke();
  }
}

function drawWalls(ctx, run, geo) {
  const { maze } = run;
  const seg = (x1, y1, x2, y2) => {
    ctx.beginPath();
    ctx.moveTo(geo.x + x1 * geo.cell, geo.y + y1 * geo.cell);
    ctx.lineTo(geo.x + x2 * geo.cell, geo.y + y2 * geo.cell);
    ctx.stroke();
  };
  ctx.lineCap = "round";
  // Deep shadow pass, then stone, then a lit top edge: walls read instantly.
  for (const [colour, width, dy] of [
    ["rgba(2,5,12,0.85)", geo.cell * 0.30, geo.cell * 0.07],
    [PALETTE.wallDark, geo.cell * 0.27, 0],
    [PALETTE.wall, geo.cell * 0.19, -geo.cell * 0.02],
    [PALETTE.wallTop, geo.cell * 0.07, -geo.cell * 0.055],
  ]) {
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(2, width);
    ctx.save(); ctx.translate(0, dy);
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      if (hasWall(maze, x, y, NORTH)) seg(x, y, x + 1, y);
      if (hasWall(maze, x, y, WEST)) seg(x, y, x, y + 1);
      if (y === maze.rows - 1 && hasWall(maze, x, y, SOUTH)) seg(x, y + 1, x + 1, y + 1);
      if (x === maze.cols - 1 && hasWall(maze, x, y, EAST)) seg(x + 1, y, x + 1, y + 1);
    }
    ctx.restore();
  }
}

function drawWraith(ctx, w, geo, now) {
  const x = geo.x + w.x * geo.cell;
  const y = geo.y + w.y * geo.cell + Math.sin(w.phase * 2.1) * geo.cell * 0.05;
  const s = geo.cell;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, s * 0.95);
  glow.addColorStop(0, w.hunting ? "rgba(255,80,110,0.45)" : "rgba(150,170,255,0.30)");
  glow.addColorStop(1, "rgba(120,140,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, s * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = w.hunting ? "#e8ecff" : "#c3cffb";
  ctx.beginPath();
  ctx.arc(x, y - s * 0.08, s * 0.27, Math.PI, 0);
  ctx.lineTo(x + s * 0.27, y + s * 0.30);
  for (let i = 0; i < 4; i++) {
    const fx = x + s * 0.27 - (i + 0.5) * s * 0.135;
    ctx.lineTo(fx, y + s * (0.30 - (i % 2 ? 0.13 : 0)));
  }
  ctx.lineTo(x - s * 0.27, y + s * 0.30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = w.hunting ? "#c81e3a" : "#26355e";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(x + side * s * 0.11, y - s * 0.10, s * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.06, s * 0.06, s * (w.hunting ? 0.10 : 0.05), 0, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, run, geo, now) {
  const p = run.player;
  const x = geo.x + p.x * geo.cell;
  const y = geo.y + p.y * geo.cell;
  const s = geo.cell;
  if (run.invulnerable > 0 && Math.floor(now * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lantern light first, so the keeper stands inside her own glow.
  const lightR = (run.lantern + run.lanternBoost) * s;
  const flicker = 1 + Math.sin(now * 11) * 0.02 + Math.sin(now * 23.7) * 0.015;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, lightR * flicker);
  glow.addColorStop(0, "rgba(255,196,92,0.42)");
  glow.addColorStop(0.55, "rgba(255,160,60,0.16)");
  glow.addColorStop(1, "rgba(255,150,50,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, lightR * flicker, 0, Math.PI * 2); ctx.fill();

  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase * Math.PI * 2)) * s * 0.05 : Math.sin(now * 2) * s * 0.015;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.34, s * 0.26, s * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  const cg = ctx.createLinearGradient(x, y - s * 0.4, x, y + s * 0.36);
  cg.addColorStop(0, "#2f7f78"); cg.addColorStop(1, "#174a4e");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.42 - bob);
  ctx.quadraticCurveTo(x + s * 0.30, y - s * 0.18 - bob, x + s * 0.27, y + s * 0.34);
  ctx.quadraticCurveTo(x, y + s * 0.24, x - s * 0.27, y + s * 0.34);
  ctx.quadraticCurveTo(x - s * 0.30, y - s * 0.18 - bob, x, y - s * 0.42 - bob);
  ctx.fill();
  ctx.strokeStyle = "#0d2f33"; ctx.lineWidth = 1.5; ctx.stroke();
  // Hood and face
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath(); ctx.arc(x, y - s * 0.20 - bob, s * 0.165, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1d5c57";
  ctx.beginPath(); ctx.arc(x, y - s * 0.24 - bob, s * 0.21, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = "#26303f";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(x + side * s * 0.06 + p.facing * s * 0.02, y - s * 0.19 - bob, s * 0.022, 0, Math.PI * 2); ctx.fill();
  }
  // The lantern itself, swung out to her facing side.
  const lx = x + p.facing * s * 0.34;
  const ly = y + s * 0.02 - bob + Math.sin(now * 3.1) * s * 0.02;
  ctx.strokeStyle = "#5a3d16"; ctx.lineWidth = Math.max(1.5, s * 0.045);
  ctx.beginPath(); ctx.moveTo(x + p.facing * s * 0.16, y - s * 0.05 - bob); ctx.lineTo(lx, ly - s * 0.16); ctx.stroke();
  ctx.fillStyle = "#3a2a12";
  roundRect(ctx, lx - s * 0.11, ly - s * 0.16, s * 0.22, s * 0.30, s * 0.05); ctx.fill();
  ctx.fillStyle = "#ffd98a";
  roundRect(ctx, lx - s * 0.075, ly - s * 0.11, s * 0.15, s * 0.20, s * 0.04); ctx.fill();
  ctx.fillStyle = "#fff6da";
  ctx.beginPath(); ctx.arc(lx, ly - s * 0.01, s * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, run, geo) {
  const p = run.player;
  const x = geo.x + p.x * geo.cell;
  const y = geo.y + p.y * geo.cell;
  const inner = (run.lantern + run.lanternBoost) * geo.cell * 0.72;
  const outer = Math.max(geo.w, geo.h) * 0.85;
  const g = ctx.createRadialGradient(x, y, inner, x, y, outer);
  g.addColorStop(0, "rgba(3,6,14,0)");
  g.addColorStop(1, `rgba(3,6,14,${0.28 + run.level.dark * 0.42})`);
  ctx.save();
  roundRect(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 16);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16);
  ctx.restore();
}
