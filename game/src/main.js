// Boot and the frame loop: screens (title, playing, pause, help, result),
// wiring input to the run, and asking render/hud to draw each frame.

import { createRun, updateRun, walkTo, previewPath } from "./state.js";
import { drawBackdrop, drawMaze } from "./render.js";
import {
  drawTopBar, drawSidePanel, drawBottomBar, drawTitle, drawPause, drawHelp,
  drawResult, titleButtons, resultButtons, pauseButtons,
} from "./hud.js";
import { mazeGeometry, screenToCell } from "./layout.js";
import { Input, buttonAt } from "./input.js";
import { LanternAudio } from "./audio.js";
import { applyShotScene } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new LanternAudio();
const input = new Input(canvas);

const params = new URLSearchParams(location.search);
let shot = params.get("shot");   // a staged screenshot scene; cleared once play begins
const seedParam = params.get("seed");

const chosen = {
  levelIndex: Math.max(0, Math.min(4, Number(params.get("level") || 1))),
  difficultyId: params.get("difficulty") || "standard",
};
let screen = shot === "title" ? "title" : "playing";
let run = freshRun();

function freshRun() {
  const seed = seedParam ? `shot-${seedParam}-depth-${chosen.levelIndex}` : null;
  const r = createRun({ levelIndex: chosen.levelIndex, difficultyId: chosen.difficultyId, seed, audio });
  if (shot && shot !== "title") applyShotScene(r, shot);
  return r;
}

function startRun(levelIndex = chosen.levelIndex) {
  chosen.levelIndex = Math.max(0, Math.min(4, levelIndex));
  shot = null;
  run = freshRun();
  screen = "playing";
  audio.ensure();
}

function activeButtons() {
  if (screen === "title") return titleButtons();
  if (screen === "paused") return pauseButtons();
  if (screen === "playing" && run.phase !== "playing") return resultButtons(run);
  return [];
}

function pressButton(id) {
  audio.ensure();
  if (id.startsWith("difficulty:")) { chosen.difficultyId = id.slice(11); run = freshRun(); }
  else if (id.startsWith("level:")) { chosen.levelIndex = Number(id.slice(6)); run = freshRun(); }
  else if (id === "start" || id === "replay") startRun();
  else if (id === "next") startRun(chosen.levelIndex + 1);
  else if (id === "resume") screen = "playing";
  else if (id === "title") { screen = "title"; run = freshRun(); }
}

input.onClick = (x, y) => {
  audio.ensure();
  const button = buttonAt(activeButtons(), x, y);
  if (button) { pressButton(button.id); return; }
  if (screen !== "playing" || run.phase !== "playing") return;
  const cell = screenToCell(mazeGeometry(run.maze), run.maze, x, y);
  if (cell) walkTo(run, cell.x, cell.y);
};

input.onKey = (key) => {
  if (key === "m") { audio.ensure(); audio.toggleMute(); return; }
  if (screen === "title") {
    if (key === "enter" || key === " ") startRun();
    if (key >= "1" && key <= "5") { chosen.levelIndex = Number(key) - 1; run = freshRun(); }
    return;
  }
  if (key === "h") { screen = screen === "help" ? "playing" : "help"; return; }
  if (screen === "help" && key === "escape") { screen = "playing"; return; }
  if (key === "p" || key === "escape") {
    if (screen === "playing" && run.phase === "playing") screen = "paused";
    else if (screen === "paused") screen = "playing";
    return;
  }
  if (key === "r" && screen !== "help") { startRun(); return; }
  if (key === "enter" && run.phase !== "playing") {
    if (run.phase === "won" && !run.result.isFinalLevel) startRun(chosen.levelIndex + 1);
    else startRun();
  }
};

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;

  if (screen === "playing" && run.phase === "playing" && !shot) {
    updateRun(run, dt, input.walkVector());
    if (input.mouse.inside) {
      const cell = screenToCell(mazeGeometry(run.maze), run.maze, input.mouse.x, input.mouse.y);
      if (cell) previewPath(run, cell.x, cell.y);
      else run.hoverPath = [];
    }
  }

  drawBackdrop(ctx, now);
  drawMaze(ctx, run, now);
  drawTopBar(ctx, run, audio.muted);
  drawSidePanel(ctx, run, now);
  drawBottomBar(ctx, run, now);

  const hover = input.mouse.inside ? buttonAt(activeButtons(), input.mouse.x, input.mouse.y) : null;
  if (screen === "title") drawTitle(ctx, run, chosen, hover?.id, now);
  else if (screen === "paused") drawPause(ctx, hover?.id);
  else if (screen === "help") drawHelp(ctx);
  else if (run.phase !== "playing") drawResult(ctx, run, hover?.id);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A handle for automated play-tests in a real browser; harmless in play.
window.__sunkenLantern = { get run() { return run; }, get screen() { return screen; }, startRun, walkTo };
