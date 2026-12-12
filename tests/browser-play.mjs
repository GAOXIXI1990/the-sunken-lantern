// Real-browser play test (needs puppeteer-core + a Chrome binary):
//   PUPPETEER_CORE=<path> CHROME=<path> node tests/browser-play.mjs
// Drives the actual page: title -> start, keyboard walk, click-to-walk,
// pause, help, restart, and a full click-driven win on depth 1.

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");

const base = process.env.GAME_URL || "http://localhost:18099";
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

const state = () => page.evaluate(() => {
  const g = window.__sunkenLantern;
  const r = g.run;
  return {
    screen: g.screen, phase: r.phase, steps: r.steps, time: r.time,
    keys: r.keysHeld, keysTotal: r.keysTotal, hearts: r.hearts,
    cell: [r.player.cellX, r.player.cellY], path: r.path.length,
    exit: [r.maze.exit.x, r.maze.exit.y],
    keyCells: r.keys.map((k) => [k.x, k.y, k.taken]),
  };
});
const waitFor = async (fn, label, timeout = 30000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (fn(s)) return s;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`timeout waiting for ${label}; last=${JSON.stringify(await state())}`);
};
const assert = (cond, label) => { if (!cond) throw new Error("FAIL " + label); console.log("ok -", label); };

// Title screen, then Enter to start.
await page.goto(`${base}/?shot=title&seed=7&level=0`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__sunkenLantern));
assert((await state()).screen === "title", "title screen shows");
await page.keyboard.press("Enter");
await waitFor((s) => s.screen === "playing", "playing after Enter");

// Keyboard walk: hold D then W; she must move or step.
const before = await state();
await page.keyboard.down("d"); await new Promise((r) => setTimeout(r, 700)); await page.keyboard.up("d");
await page.keyboard.down("w"); await new Promise((r) => setTimeout(r, 700)); await page.keyboard.up("w");
const afterKeys = await state();
assert(afterKeys.time > before.time, "clock runs while playing");
assert(afterKeys.steps > before.steps || afterKeys.cell.join() !== before.cell.join(), "keyboard moves the keeper");

// Pause and help overlays.
await page.keyboard.press("p");
assert((await state()).screen === "paused", "P pauses");
await page.keyboard.press("p");
assert((await state()).screen === "playing", "P resumes");
await page.keyboard.press("h");
assert((await state()).screen === "help", "H opens help");
await page.keyboard.press("Escape");
assert((await state()).screen === "playing", "Esc closes help");

// Click-to-walk to the key, then to the door: a full win through the mouse.
const clickCell = async (cx, cy) => {
  const pt = await page.evaluate(([x, y]) => {
    const r = window.__sunkenLantern.run;
    const cell = Math.min(868 / r.maze.cols, 630 / r.maze.rows);
    const ox = 26 + (868 - cell * r.maze.cols) / 2;
    const oy = 82 + (630 - cell * r.maze.rows) / 2;
    return { x: ox + (x + 0.5) * cell, y: oy + (y + 0.5) * cell };
  }, [cx, cy]);
  await page.mouse.click(pt.x, pt.y);
};
let s = await state();
await clickCell(s.keyCells[0][0], s.keyCells[0][1]);
s = await waitFor((v) => v.keys >= 1, "key collected by click-walk", 45000);
assert(s.keys === s.keysTotal, "ember key in hand");
await clickCell(s.exit[0], s.exit[1]);
s = await waitFor((v) => v.phase === "won", "door opens, run won", 45000);
assert(s.phase === "won", "full run won in the browser");

// Enter goes deeper; R restarts the depth.
await page.keyboard.press("Enter");
s = await waitFor((v) => v.phase === "playing" && v.keysTotal === 2, "depth 2 after Enter");
assert(s.keysTotal === 2, "depth 2 needs two keys");
await page.keyboard.press("r");
s = await state();
assert(s.phase === "playing" && s.steps === 0, "R restarts fresh");

assert(errors.length === 0, `no page errors (${errors.join("; ")})`);
await browser.close();
console.log("\nbrowser play test passed");
