import { sampleResume as cv } from "./sample";

export type Point = { x: number; y: number };
export type Quad = [Point, Point, Point, Point];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ramp(p: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export const lerpPoint = (a: Point, b: Point, t: number): Point => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
});
export function blend(a: Quad, b: Quad, t: number): Quad {
  return a.map((point, i) => lerpPoint(point, b[i], t)) as Quad;
}

export function paperTexture(finished: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 700;
  canvas.height = 990;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, 700, 990);
  const ink = "#25352e",
    accent = "#8a422f";
  const text = (
    value: string,
    x: number,
    y: number,
    font: string,
    color = ink,
  ) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const rule = (y: number) => {
    ctx.strokeStyle = "#bfc3b8";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(55, y);
    ctx.lineTo(645, y);
    ctx.stroke();
  };
  const paragraph = (value: string, y: number, width = 565) => {
    ctx.font = "18px Arial";
    ctx.fillStyle = ink;
    let line = "";
    for (const word of value.split(" ")) {
      if (line && ctx.measureText(line + " " + word).width > width) {
        ctx.fillText(line, 55, y);
        y += 27;
        line = word;
      } else line += (line ? " " : "") + word;
    }
    ctx.fillText(line, 55, y);
    return y + 27;
  };
  text(cv.name, 54, 112, "58px Georgia");
  text(
    finished ? cv.role : "Computer science student",
    55,
    151,
    "22px Arial",
    accent,
  );
  text(cv.location + "   /   " + cv.email, 55, 185, "17px Arial");
  rule(217);
  if (!finished) {
    text("Education", 55, 285, "bold 25px Georgia");
    text(cv.education, 55, 325, "20px Arial");
    text("Projects", 55, 426, "bold 25px Georgia");
    text(cv.roughLine, 55, 468, "20px Arial");
    return canvas;
  }
  text("PROFILE", 55, 268, "bold 17px Arial", accent);
  let y = paragraph(cv.summary, 306);
  rule(y + 4);
  y += 54;
  text("PROJECTS", 55, y, "bold 17px Arial", accent);
  y += 43;
  for (const project of cv.projects) {
    text(project.title, 55, y, "bold 26px Georgia");
    y += 32;
    for (const bullet of project.bullets) y = paragraph(bullet, y);
    y += 20;
  }
  rule(y - 6);
  text("EDUCATION", 55, y + 32, "bold 16px Arial", accent);
  text(cv.education + "   /   " + cv.years, 55, y + 66, "20px Georgia");
  text("SKILLS", 55, y + 121, "bold 16px Arial", accent);
  paragraph(cv.skills.join("   ·   "), y + 155);
  return canvas;
}

type Vertex = Point & { u: number; v: number; z: number };
function triangle(
  ctx: CanvasRenderingContext2D,
  texture: HTMLCanvasElement,
  a: Vertex,
  b: Vertex,
  c: Vertex,
) {
  const u1 = b.u - a.u,
    u2 = c.u - a.u,
    v1 = b.v - a.v,
    v2 = c.v - a.v;
  const det = u1 * v2 - u2 * v1;
  const m11 = ((b.x - a.x) * v2 - (c.x - a.x) * v1) / det;
  const m12 = ((c.x - a.x) * u1 - (b.x - a.x) * u2) / det;
  const m21 = ((b.y - a.y) * v2 - (c.y - a.y) * v1) / det;
  const m22 = ((c.y - a.y) * u1 - (b.y - a.y) * u2) / det;
  if (Math.abs(m11 * m22 - m12 * m21) < 0.000001) return;
  const mx = (a.x + b.x + c.x) / 3,
    my = (a.y + b.y + c.y) / 3;
  ctx.save();
  ctx.beginPath();
  // Subpixel overlap prevents seams between the independently mapped facets.
  for (const [i, point] of [a, b, c].entries()) {
    const dx = point.x - mx,
      dy = point.y - my,
      len = Math.hypot(dx, dy) || 1;
    const x = point.x + (dx / len) * 0.65,
      y = point.y + (dy / len) * 0.65;
    if (!i) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(
    m11,
    m21,
    m12,
    m22,
    a.x - m11 * a.u - m12 * a.v,
    a.y - m21 * a.u - m22 * a.v,
  );
  ctx.drawImage(texture, 0, 0);
  ctx.restore();
}

// Project a subdivided sheet through a pinhole camera. Its four contact
// points come from the photo; the interior can curl out of the image plane.
export function drawPaper(
  ctx: CanvasRenderingContext2D,
  quad: Quad,
  texture: HTMLCanvasElement,
  bend: number,
  twist: number,
  lift: number,
  heldEdges = false,
  groundShadow = false,
) {
  const center = lerpPoint(
    lerpPoint(quad[0], quad[2], 0.5),
    lerpPoint(quad[1], quad[3], 0.5),
    0.5,
  );
  const size = Math.max(
    1,
    Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y),
  );
  const focal = Math.max(400, size * 4);
  const rows = 12,
    cols = 3;
  const grid: Vertex[][] = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows,
      left = lerpPoint(quad[0], quad[3], v),
      right = lerpPoint(quad[1], quad[2], v);
    grid[row] = [];
    for (let col = 0; col <= cols; col++) {
      const u = col / cols,
        point = lerpPoint(left, right, u);
      const edge = heldEdges ? Math.sin(u * Math.PI) : 1;
      const z =
        size * Math.sin(v * Math.PI) * (bend + twist * (u - 0.5)) * edge;
      const factor = focal / (focal - z);
      grid[row].push({
        x: center.x + (point.x - center.x + z * 0.32) * factor,
        y: center.y + (point.y - center.y - z * 0.22) * factor,
        z,
        u: u * texture.width,
        v: v * texture.height,
      });
    }
  }
  ctx.save();
  ctx.fillStyle = "#fffdf7";
  ctx.shadowColor = groundShadow ? "transparent" : "rgba(30,27,18,.4)";
  ctx.shadowBlur = 2 + lift * 11;
  ctx.shadowOffsetX = 1 + lift * 6;
  ctx.shadowOffsetY = 2 + lift * 10;
  const silhouette = new Path2D();
  for (let row = 0; row <= rows; row++) {
    const p = grid[row][0];
    if (!row) silhouette.moveTo(p.x, p.y);
    else silhouette.lineTo(p.x, p.y);
  }
  for (let row = rows; row >= 0; row--) {
    const p = grid[row][cols];
    silhouette.lineTo(p.x, p.y);
  }
  silhouette.closePath();
  ctx.fill(silhouette);
  ctx.restore();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = grid[row][col],
        b = grid[row][col + 1],
        c = grid[row + 1][col + 1],
        d = grid[row + 1][col];
      triangle(ctx, texture, a, b, d);
      triangle(ctx, texture, b, c, d);
    }
  }
  const start = lerpPoint(quad[0], quad[1], 0.5),
    end = lerpPoint(quad[3], quad[2], 0.5);
  const light = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
  for (let i = 0; i <= rows; i++) {
    const slope = Math.cos((Math.PI * i) / rows) * bend;
    light.addColorStop(
      i / rows,
      `rgba(54,48,31,${Math.min(0.27, 0.012 + Math.max(0, slope) * 0.32)})`,
    );
  }
  ctx.fillStyle = light;
  ctx.fill(silhouette);
}

// A concertina fold. Each hinged panel rotates in 3D about the preceding
// edge. The same perspective projection handles both visible faces.
export function drawFold(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
) {
  const angle = (1 - ramp(t, 0, 0.96)) * 1.36 + 0.06;
  const span = Math.min(width, height) * 0.24,
    panel = span * 0.54;
  const edge = (x: number, y: number, z: number): Point => {
    const rx = x * 0.93 + z * 0.37,
      rz = z * 0.93 - x * 0.37,
      ry = y * 0.91 - rz * 0.42;
    const scale = (span * 6) / (span * 6 - (rz * 0.91 + y * 0.42));
    return { x: width * 0.5 + rx * scale, y: height * 0.5 + ry * scale };
  };
  const sheets = [];
  for (let j = 0; j < 3; j++) {
    const y0 = (j - 1.5) * panel * Math.cos(angle),
      y1 = y0 + panel * Math.cos(angle);
    const z0 = (j % 2) * panel * Math.sin(angle),
      z1 = ((j + 1) % 2) * panel * Math.sin(angle);
    sheets.push([
      edge(-span * 0.53, y0, z0),
      edge(span * 0.53, y0, z0),
      edge(span * 0.53, y1, z1),
      edge(-span * 0.53, y1, z1),
    ]);
  }
  ctx.clearRect(0, 0, width, height);
  sheets.forEach((q, j) => {
    ctx.beginPath();
    q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle =
      j === 1
        ? `rgb(${212 + Math.round(32 * t)},${204 + Math.round(31 * t)},${186 + Math.round(28 * t)})`
        : "#fff9e8";
    ctx.fill();
    ctx.strokeStyle = "#b8b19d";
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}
