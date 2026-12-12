// The frame around the maze: clock, steps, hearts and keys along the top; the
// temple map that fills as you walk on the right; and the title, pause and
// result panels. Button rectangles are computed here so clicks land true.

import { NORTH, WEST, hasWall } from "./maze.js";
import { PANEL, MAP_BOX, mapGeometry, VIEW } from "./layout.js";
import { PALETTE, roundRect } from "./render.js";
import { formatTime, exploredShare } from "./state.js";
import { LEVELS, DIFFICULTIES } from "./levels.js";

const SERIF = "Georgia, 'Times New Roman', serif";

function text(ctx, str, x, y, { size = 16, colour = PALETTE.text, weight = 400, align = "left" } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${SERIF}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function panelBox(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = "rgba(13,22,42,0.92)"; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}

export function drawTopBar(ctx, run, muted) {
  panelBox(ctx, 18, 14, VIEW.width - 36, 54);
  text(ctx, "THE SUNKEN LANTERN", 38, 34, { size: 19, weight: 800, colour: PALETTE.gold });
  text(ctx, `Depth ${run.levelIndex + 1} · ${run.level.name}`, 38, 56, { size: 13.5, colour: PALETTE.dim });

  const stat = (x, label, value, colour = PALETTE.text) => {
    text(ctx, label, x, 30, { size: 11, weight: 700, colour: PALETTE.dim });
    text(ctx, value, x, 53, { size: 21, weight: 800, colour });
  };
  stat(430, "TIME", formatTime(run.time + run.penaltyTime), run.penaltyTime ? "#ffb3a0" : PALETTE.text);
  stat(545, "STEPS", String(run.steps));
  stat(655, "SCORE", String(run.score), PALETTE.teal);
  stat(775, "MAPPED", `${Math.round(exploredShare(run) * 100)}%`);

  // Ember keys
  text(ctx, "EMBER KEYS", 905, 30, { size: 11, weight: 700, colour: PALETTE.dim });
  for (let i = 0; i < run.keysTotal; i++) {
    drawKeyIcon(ctx, 922 + i * 34, 53, 13, i < run.keysHeld);
  }
  // Hearts
  text(ctx, "HEARTS", 1045, 30, { size: 11, weight: 700, colour: PALETTE.dim });
  for (let i = 0; i < run.difficulty.hearts; i++) {
    drawHeart(ctx, 1062 + i * 30, 53, 11, i < run.hearts);
  }
  text(ctx, muted ? "M · sound off" : "M · sound on", 1246, 42, { size: 12.5, colour: PALETTE.dim, align: "right" });
}

function drawKeyIcon(ctx, x, y, s, held) {
  ctx.strokeStyle = held ? PALETTE.ember : "rgba(147,165,196,0.45)";
  ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(x - s * 0.35, y - s * 0.3, s * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.05, y);
  ctx.lineTo(x + s * 0.75, y + s * 0.7);
  ctx.moveTo(x + s * 0.45, y + s * 0.42); ctx.lineTo(x + s * 0.78, y + s * 0.22);
  ctx.stroke();
}

function drawHeart(ctx, x, y, s, full) {
  ctx.fillStyle = full ? PALETTE.rose : "rgba(147,165,196,0.30)";
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.62, y - s * 0.95, x, y - s * 0.32);
  ctx.bezierCurveTo(x + s * 0.62, y - s * 0.95, x + s * 1.25, y - s * 0.05, x, y + s * 0.85);
  ctx.fill();
}

export function drawSidePanel(ctx, run, now) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  text(ctx, "TEMPLE MAP", PANEL.x + 20, PANEL.y + 26, { size: 16, weight: 800, colour: PALETTE.gold });
  text(ctx, "fills as you walk", PANEL.x + PANEL.w - 20, PANEL.y + 26, { size: 12.5, colour: PALETTE.dim, align: "right" });
  drawMinimap(ctx, run, now);

  let y = MAP_BOX.y + MAP_BOX.h + 34;
  text(ctx, "THE WAY OUT", PANEL.x + 20, y, { size: 12, weight: 800, colour: PALETTE.dim });
  y += 26;
  const need = run.keysTotal - run.keysHeld;
  const objective = run.phase === "won" ? "You are out. Morning air at last."
    : need > 0 ? `Carry ${need} more ember key${need === 1 ? "" : "s"} to the golden EXIT door.`
    : "Every key is yours — reach the golden EXIT door!";
  wrapText(ctx, objective, PANEL.x + 20, y, PANEL.w - 40, 20, { size: 15.5 });
  y += 52;
  text(ctx, `Shards ${run.shardsHeld}/${run.shards.length}   ·   Par ${formatTime(run.level.par)}   ·   ${run.difficulty.label}`,
    PANEL.x + 20, y, { size: 13.5, colour: PALETTE.dim });
  y += 30;
  text(ctx, "SPRINT", PANEL.x + 20, y, { size: 11, weight: 800, colour: PALETTE.dim });
  roundRect(ctx, PANEL.x + 86, y - 6, PANEL.w - 106, 12, 6);
  ctx.fillStyle = "rgba(147,165,196,0.22)"; ctx.fill();
  roundRect(ctx, PANEL.x + 86, y - 6, (PANEL.w - 106) * run.stamina, 12, 6);
  ctx.fillStyle = run.stamina > 0.25 ? PALETTE.teal : PALETTE.rose; ctx.fill();

  y += 38;
  const legend = [
    [PALETTE.gold, "EXIT — the golden door"],
    [PALETTE.ember, "ember key — the door's price"],
    [PALETTE.teal, "shard +25 · oil widens your light"],
    ["#e8ecff", "wraith — caught: a heart and time"],
  ];
  for (const [colour, label] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(PANEL.x + 28, y, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, PANEL.x + 44, y, { size: 13.5, colour: PALETTE.text });
    y += 24;
  }
}

function drawMinimap(ctx, run, now) {
  const { maze } = run;
  const geo = mapGeometry(maze);
  roundRect(ctx, MAP_BOX.x - 6, MAP_BOX.y - 6, MAP_BOX.w + 12, MAP_BOX.h + 12, 10);
  ctx.fillStyle = "#070d1a"; ctx.fill();
  ctx.strokeStyle = "rgba(90,120,175,0.5)"; ctx.lineWidth = 1; ctx.stroke();

  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!run.explored[y * maze.cols + x]) continue;
    ctx.fillStyle = (x + y) % 2 ? "#33477a" : "#3a5089";
    ctx.fillRect(geo.x + x * geo.cell, geo.y + y * geo.cell, geo.cell + 0.5, geo.cell + 0.5);
  }
  ctx.strokeStyle = "#93aede";
  ctx.lineWidth = Math.max(1.2, geo.cell * 0.22);
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!run.explored[y * maze.cols + x]) continue;
    const px = geo.x + x * geo.cell, py = geo.y + y * geo.cell;
    if (hasWall(maze, x, y, NORTH)) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + geo.cell, py); ctx.stroke(); }
    if (hasWall(maze, x, y, WEST)) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + geo.cell); ctx.stroke(); }
  }
  const dot = (cx, cy, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(geo.x + (cx + 0.5) * geo.cell, geo.y + (cy + 0.5) * geo.cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of run.keys) if (!key.taken && run.explored[key.y * maze.cols + key.x]) dot(key.x, key.y, PALETTE.ember, Math.max(2.5, geo.cell * 0.3));
  for (const w of run.wraiths) if (run.explored[w.cellY * maze.cols + w.cellX]) dot(w.cellX, w.cellY, w.hunting ? PALETTE.rose : "#c3cffb", Math.max(2.5, geo.cell * 0.3));
  // The exit is always marked: a pulsing gold diamond, seen or not.
  const ex = geo.x + (run.maze.exit.x + 0.5) * geo.cell;
  const ey = geo.y + (run.maze.exit.y + 0.5) * geo.cell;
  const r = Math.max(4, geo.cell * 0.48) * (1 + Math.sin(now * 3.2) * 0.14);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.gold; ctx.shadowColor = PALETTE.gold; ctx.shadowBlur = 8;
  ctx.fillRect(-r / 1.5, -r / 1.5, r * 1.34, r * 1.34);
  ctx.restore();
  dot(run.player.cellX, run.player.cellY, "#ffffff", Math.max(3, geo.cell * 0.34));
  ctx.strokeStyle = PALETTE.ember; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(geo.x + (run.player.cellX + 0.5) * geo.cell, geo.y + (run.player.cellY + 0.5) * geo.cell,
    Math.max(4.5, geo.cell * 0.52), 0, Math.PI * 2);
  ctx.stroke();
}

export function drawBottomBar(ctx, run, now) {
  panelBox(ctx, 18, VIEW.height - 72, VIEW.width - 36, 56);
  const fresh = run.time < run.messageUntil && run.message;
  if (fresh) {
    text(ctx, run.message, 38, VIEW.height - 44, { size: 17.5, weight: 700, colour: "#ffe2a8" });
  } else {
    text(ctx, "WASD / arrows walk · Shift sprint · click a corridor to walk there · P pause · R restart · H help",
      38, VIEW.height - 44, { size: 15.5, colour: PALETTE.dim });
  }
  if (run.wraiths.some((w) => w.hunting) && run.phase === "playing") {
    const a = 0.65 + Math.sin(now * 7) * 0.35;
    ctx.globalAlpha = a;
    text(ctx, "A WRAITH HUNTS YOU", VIEW.width - 38, VIEW.height - 44,
      { size: 16, weight: 800, colour: PALETTE.rose, align: "right" });
    ctx.globalAlpha = 1;
  }
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts) {
  const words = str.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    ctx.font = `${opts.weight || 400} ${opts.size}px ${SERIF}`;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, yy, opts); line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, opts);
  return yy;
}

// ---- Panels and their buttons -------------------------------------------

export function titleButtons() {
  const buttons = [];
  DIFFICULTIES.forEach((d, i) => {
    buttons.push({ id: `difficulty:${d.id}`, x: 300 + i * 232, y: 452, w: 216, h: 74, label: d.label, sub: d.blurb });
  });
  LEVELS.forEach((l, i) => {
    buttons.push({ id: `level:${i}`, x: 300 + i * 140, y: 566, w: 124, h: 52, label: `Depth ${i + 1}`, sub: l.name });
  });
  buttons.push({ id: "start", x: 490, y: 648, w: 300, h: 62, label: "Light the lantern", sub: "Enter or click" });
  return buttons;
}

export function resultButtons(run) {
  if (run.phase === "won" && !run.result.isFinalLevel) {
    return [
      { id: "next", x: 390, y: 560, w: 230, h: 58, label: `Depth ${run.levelIndex + 2}`, sub: "go deeper" },
      { id: "replay", x: 640, y: 560, w: 230, h: 58, label: "Walk it again", sub: "new maze, same depth" },
    ];
  }
  return [
    { id: "replay", x: 390, y: 560, w: 230, h: 58, label: run.phase === "won" ? "Walk it again" : "Try again", sub: "a fresh maze" },
    { id: "title", x: 640, y: 560, w: 230, h: 58, label: "Title", sub: "choose depth & way" },
  ];
}

export function pauseButtons() {
  return [
    { id: "resume", x: 440, y: 420, w: 400, h: 56, label: "Keep walking", sub: "P or Esc" },
    { id: "replay", x: 440, y: 490, w: 400, h: 56, label: "Restart this depth", sub: "R" },
    { id: "title", x: 440, y: 560, w: 400, h: 56, label: "Back to title", sub: "" },
  ];
}

export function drawButtons(ctx, buttons, selectedIds, hoverId) {
  for (const b of buttons) {
    const selected = selectedIds.includes(b.id);
    const hover = hoverId === b.id;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = selected ? "rgba(255,154,61,0.30)" : hover ? "rgba(90,130,200,0.35)" : "rgba(20,34,60,0.92)";
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.ember : hover ? "#9db9e8" : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + (b.sub ? b.h / 2 - 11 : b.h / 2),
      { size: b.id === "start" ? 23 : 18, weight: 800, align: "center", colour: selected ? "#ffe2a8" : PALETTE.text });
    if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 15,
      { size: 12, align: "center", colour: PALETTE.dim });
  }
}

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4,7,14,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(ctx, run, chosen, hoverId, now) {
  dimScreen(ctx, 0.55);
  panelBox(ctx, 240, 96, 800, 640);
  const flicker = 0.85 + Math.sin(now * 9) * 0.1;
  ctx.globalAlpha = flicker;
  text(ctx, "✦", 640, 150, { size: 30, colour: PALETTE.gold, align: "center" });
  ctx.globalAlpha = 1;
  text(ctx, "THE SUNKEN LANTERN", 640, 198, { size: 46, weight: 800, colour: PALETTE.gold, align: "center" });
  text(ctx, "Five drowned depths. Ember keys in the dark. Wraiths that know the shortest way to you.",
    640, 240, { size: 16.5, colour: PALETTE.text, align: "center" });
  text(ctx, "Carry every key to the golden door. Your map fills as you walk; the clock prices every wrong turn.",
    640, 268, { size: 16.5, colour: PALETTE.dim, align: "center" });
  text(ctx, "WASD / arrows · Shift sprint · click a corridor to walk there · P pause · R restart · M sound",
    640, 308, { size: 15, colour: PALETTE.teal, align: "center" });
  text(ctx, "CHOOSE YOUR WAY", 300, 356, { size: 13, weight: 800, colour: PALETTE.dim });
  text(ctx, `Depth ${chosen.levelIndex + 1} — ${LEVELS[chosen.levelIndex].name}: ${LEVELS[chosen.levelIndex].cols}×${LEVELS[chosen.levelIndex].rows}, ` +
    `${LEVELS[chosen.levelIndex].keys} key${LEVELS[chosen.levelIndex].keys > 1 ? "s" : ""}, ${LEVELS[chosen.levelIndex].wraiths} wraith${LEVELS[chosen.levelIndex].wraiths === 1 ? "" : "s"}`,
    640, 388, { size: 15.5, colour: PALETTE.text, align: "center" });
  text(ctx, "the maze behind this panel is live — your lantern is already lit",
    640, 416, { size: 13.5, colour: PALETTE.dim, align: "center" });
  drawButtons(ctx, titleButtons(), [`difficulty:${chosen.difficultyId}`, `level:${chosen.levelIndex}`], hoverId);
}

export function drawPause(ctx, hoverId) {
  dimScreen(ctx, 0.6);
  panelBox(ctx, 390, 240, 500, 400);
  text(ctx, "The lantern rests", 640, 310, { size: 34, weight: 800, colour: PALETTE.gold, align: "center" });
  text(ctx, "The wraiths wait with you. Nothing moves while you breathe.",
    640, 352, { size: 15.5, colour: PALETTE.dim, align: "center" });
  drawButtons(ctx, pauseButtons(), [], hoverId);
}

export function drawHelp(ctx) {
  dimScreen(ctx, 0.66);
  panelBox(ctx, 330, 150, 620, 520);
  text(ctx, "How to keep the light", 640, 205, { size: 32, weight: 800, colour: PALETTE.gold, align: "center" });
  const lines = [
    ["Walk", "WASD or arrow keys — movement answers at once"],
    ["Sprint", "hold Shift; the teal bar is your breath"],
    ["Mouse", "click any corridor and she walks the shortest way"],
    ["Ember keys", "hidden at dead ends; the EXIT door needs them all"],
    ["Wraiths", "they hunt by shortest path when close — red eyes"],
    ["Caught", "lose a heart, gain penalty seconds, wake at IN"],
    ["Oil", "widens your lantern light for a while"],
    ["Shards", "+25 each; par time and hearts raise the score"],
    ["Map", "the temple map fills only where you have walked"],
    ["Keys", "P pause · R restart · M sound · H this page"],
  ];
  let y = 262;
  for (const [k, v] of lines) {
    text(ctx, k, 390, y, { size: 16, weight: 800, colour: PALETTE.teal });
    text(ctx, v, 520, y, { size: 15.5, colour: PALETTE.text });
    y += 36;
  }
  text(ctx, "Press H or Esc to return to the maze", 640, y + 14, { size: 14, colour: PALETTE.dim, align: "center" });
}

export function drawResult(ctx, run, hoverId) {
  dimScreen(ctx, 0.58);
  panelBox(ctx, 340, 170, 600, 470);
  if (run.phase === "won") {
    text(ctx, run.result.isFinalLevel ? "THE LANTERN IS HOME" : "THE DOOR OPENS", 640, 232,
      { size: 36, weight: 800, colour: PALETTE.gold, align: "center" });
    const stars = "★".repeat(run.result.stars) + "☆".repeat(3 - run.result.stars);
    text(ctx, stars, 640, 282, { size: 34, colour: PALETTE.gold, align: "center" });
    const rows = [
      ["Time (with penalties)", formatTime(run.result.totalTime)],
      ["Steps walked", String(run.steps)],
      ["Temple mapped", `${Math.round(exploredShare(run) * 100)}%`],
      ["Shards gathered", `${run.shardsHeld} of ${run.shards.length}`],
      ["Time bonus", `+${run.result.timeBonus}`],
      ["Hearts kept", `+${run.result.heartBonus}`],
      ["Final score", String(run.score)],
    ];
    let y = 330;
    for (const [k, v] of rows) {
      const last = k === "Final score";
      text(ctx, k, 430, y, { size: last ? 19 : 16, weight: last ? 800 : 400, colour: last ? PALETTE.gold : PALETTE.dim });
      text(ctx, v, 850, y, { size: last ? 22 : 17, weight: 800, align: "right", colour: last ? PALETTE.gold : PALETTE.text });
      y += 32;
    }
  } else {
    text(ctx, "THE LIGHT GOES OUT", 640, 250, { size: 36, weight: 800, colour: PALETTE.rose, align: "center" });
    text(ctx, `The wraiths of ${run.level.name} keep another keeper.`, 640, 300,
      { size: 16.5, colour: PALETTE.text, align: "center" });
    text(ctx, `You mapped ${Math.round(exploredShare(run) * 100)}% of the temple in ${formatTime(run.time + run.penaltyTime)} and ${run.steps} steps.`,
      640, 334, { size: 16, colour: PALETTE.dim, align: "center" });
    text(ctx, `Score ${run.score} · keys ${run.keysHeld} of ${run.keysTotal} · shards ${run.shardsHeld}`,
      640, 376, { size: 17, weight: 700, colour: PALETTE.teal, align: "center" });
    text(ctx, "Tip: sprint breaks a wraith's line; oil shows the dead ends coming.",
      640, 430, { size: 15, colour: PALETTE.dim, align: "center" });
  }
  drawButtons(ctx, resultButtons(run), [], hoverId);
}
