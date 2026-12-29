// The glass jar of the games with falling sweets. Units are those of physics.ts.

const WALL = 0.01;

export class Jar {
  readonly ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private height: number;
  private above: number;

  /** `above` is the visible space over the rim. */
  constructor(canvas: HTMLCanvasElement, height: number, above: number) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.height = height;
    this.above = above;
  }

  private layout(): { scale: number; x: number; y: number } {
    const view = { left: -0.025, top: -this.above, width: 1.05, height: this.height + this.above + 0.025 };
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const scale = Math.max(1, Math.min(w / view.width, h / view.height));
    return { scale, x: (w - view.width * scale) / 2 - view.left * scale, y: (h - view.height * scale) / 2 - view.top * scale };
  }

  toPage(b: { x: number; y: number }): { x: number; y: number; scale: number } {
    const box = this.canvas.getBoundingClientRect();
    const v = this.layout();
    return { x: box.x + v.x + b.x * v.scale, y: box.y + v.y + b.y * v.scale, scale: v.scale };
  }

  /** Horizontal position in the jar of a point on the page. */
  fromPage(clientX: number): number {
    const origin = this.toPage({ x: 0, y: 0 });
    return (clientX - origin.x) / origin.scale;
  }

  /** Clear the canvas and draw the empty jar. The context is left in jar units. */
  draw(): void {
    const { canvas, ctx, height } = this;
    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const v = this.layout();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(v.scale * dpr, 0, 0, v.scale * dpr, v.x * dpr, v.y * dpr);
    ctx.beginPath();
    ctx.moveTo(-WALL, 0);
    ctx.lineTo(-WALL, height - 0.03);
    ctx.quadraticCurveTo(-WALL, height + WALL, 0.03, height + WALL);
    ctx.lineTo(0.97, height + WALL);
    ctx.quadraticCurveTo(1 + WALL, height + WALL, 1 + WALL, height - 0.03);
    ctx.lineTo(1 + WALL, 0);
    ctx.fillStyle = 'rgb(255 255 255 / .4)';
    ctx.fill();
    ctx.lineWidth = 0.014;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fffdf8';
    ctx.stroke();
  }
}
