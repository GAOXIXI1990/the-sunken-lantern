// Keyboard and mouse, translated into intentions the game understands:
// a walk vector, sprint, and clicks in canvas coordinates.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: -1, y: -1, inside: false };
    this.onClick = null;
    this.onKey = null;

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
      if (!e.repeat && this.onKey) this.onKey(key, e);
      this.keys.add(key);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.keys.clear());

    canvas.addEventListener("mousemove", (e) => {
      const p = this.toCanvas(e);
      this.mouse = { ...p, inside: true };
    });
    canvas.addEventListener("mouseleave", () => { this.mouse.inside = false; });
    canvas.addEventListener("click", (e) => {
      const p = this.toCanvas(e);
      if (this.onClick) this.onClick(p.x, p.y);
    });
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  walkVector() {
    const k = this.keys;
    return {
      dx: (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0),
      dy: (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0),
      sprint: k.has("shift"),
    };
  }
}

export function buttonAt(buttons, x, y) {
  return buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}
