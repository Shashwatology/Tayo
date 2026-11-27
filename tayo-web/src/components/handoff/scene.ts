import {
  blend,
  drawPaper,
  mix,
  paperTexture,
  ramp,
  type Point,
  type Quad,
} from "./paper";

const urls = {
  student: "/handoff/plates/student.webp",
  studentFingers: "/handoff/plates/student-fingers.webp",
  reader: "/handoff/plates/reader-base.webp",
  leftArm: "/handoff/plates/reader-left-arm.webp",
  rightArm: "/handoff/plates/reader-right-arm.webp",
  leftGrip: "/handoff/plates/reader-left-grip.webp",
  rightGrip: "/handoff/plates/reader-right-grip.webp",
  desk: "/handoff/plates/desk.webp",
  deskHold: "/handoff/plates/desk-hold.webp",
  stamp: "/handoff/plates/stamp-hand.webp",
};
type Images = { [K in keyof typeof urls]: HTMLImageElement };
let assets: Promise<Images> | undefined;
export function loadPhotos() {
  assets ??= Promise.all(
    Object.entries(urls).map(async ([key, url]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return [key, img];
    }),
  )
    .then(Object.fromEntries)
    .catch((error) => {
      assets = undefined;
      throw error;
    });
  return assets;
}

function photoFrame(w: number, h: number, focus: number) {
  const scale = Math.max(w / 1672, h / 941),
    width = 1672 * scale,
    height = 941 * scale;
  const x = Math.min(0, Math.max(w - width, w * 0.5 - width * focus)),
    y = (h - height) * 0.5;
  return {
    x,
    y,
    width,
    height,
    at: (u: number, v: number) => ({ x: x + width * u, y: y + height * v }),
  };
}
type Frame = ReturnType<typeof photoFrame>;
function aligned(frame: Frame, points: number[][]): Quad {
  return points.map(([u, v]) => frame.at(u, v)) as Quad;
}
function floatPose(
  x: number,
  y: number,
  width: number,
  rx: number,
  ry: number,
  rz: number,
): Quad {
  const focal = width * 3.5,
    height = width * Math.SQRT2;
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => {
    const px = a * width * 0.5,
      py = b * height * 0.5;
    const z = py * Math.sin(rx) * Math.cos(ry) - px * Math.sin(ry);
    const xx = px * Math.cos(ry) + py * Math.sin(rx) * Math.sin(ry),
      yy = py * Math.cos(rx);
    const s = focal / (focal - z);
    return {
      x: x + s * (xx * Math.cos(rz) - yy * Math.sin(rz)),
      y: y + s * (xx * Math.sin(rz) + yy * Math.cos(rz)),
    };
  }) as Quad;
}
function polygon(
  c: CanvasRenderingContext2D,
  points: number[][],
  color: string | CanvasGradient,
) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function round(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function machine(c: CanvasRenderingContext2D, w: number, h: number) {
  const s = Math.min(w / 660, h / 570),
    cx = w * 0.5,
    slot = h * 0.59;
  const bg = c.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#c9c9af");
  bg.addColorStop(0.53, "#e8e4ce");
  bg.addColorStop(1, "#c9c5ad");
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(cx, slot);
  c.scale(s, s);
  c.save();
  c.shadowBlur = 30 * s;
  c.shadowColor = "rgba(41,49,31,.35)";
  c.fillStyle = "rgba(59,62,41,.23)";
  c.beginPath();
  c.ellipse(15, 93, 194, 23, 0.06, 0, Math.PI * 2);
  c.fill();
  c.restore();
  const top = c.createLinearGradient(0, -72, 0, 9);
  top.addColorStop(0, "#9da28a");
  top.addColorStop(0.94, "#747e64");
  top.addColorStop(1, "#4d5846");
  polygon(
    c,
    [
      [-161, -68],
      [164, -68],
      [194, 14],
      [-194, 14],
    ],
    top,
  );
  // Feed rollers behind the throat, on the sloped top of the housing.
  for (let i = 0; i < 5; i++) {
    const yy = -52 + i * 6;
    polygon(
      c,
      [
        [-130, yy],
        [132, yy],
        [133, yy + 1],
        [-131, yy + 1],
      ],
      "#626e59",
    );
  }
  round(c, -142, -4, 284, 10, 5, "#29312a");
  round(c, -139, -2, 278, 5, 2, "#171f1b");
  const front = c.createLinearGradient(0, 11, 0, 88);
  front.addColorStop(0, "#58634d");
  front.addColorStop(0.05, "#485642");
  front.addColorStop(1, "#344436");
  round(c, -194, 11, 388, 77, 6, front);
  c.fillStyle = "#b7bca0";
  c.fillRect(-191, 13, 382, 1.4);
  round(c, -178, 87, 36, 7, 2, "#30362b");
  round(c, 144, 87, 36, 7, 2, "#30362b");
  c.fillStyle = "#eee9cb";
  c.font = "italic 33px Georgia";
  c.fillText("Tayo", -160, 63);
  c.font = "9px Arial";
  c.fillStyle = "#ced1bc";
  c.fillText("RÉSUMÉ STUDIO", -79, 60);
  for (let i = 0; i < 11; i++)
    round(c, 70 + i * 7, 39, 3.2, 22, 1.5, "#28372a");
  c.fillStyle = "#ddd9ac";
  c.beginPath();
  c.arc(164, 51, 3, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function createScene(canvas: HTMLCanvasElement, photos: Images) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas unavailable");
  const c = ctx;
  const rough = paperTexture(false),
    designed = paperTexture(true);
  // At the overhead camera angle the ink can be registered in desk space.
  let w = 1,
    h = 1,
    dpr = 1;
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    w = Math.max(1, bounds.width);
    h = Math.max(1, bounds.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  function overlay(image: HTMLImageElement, frame: Frame, alpha = 1) {
    if (alpha <= 0) return;
    c.save();
    c.globalAlpha = alpha;
    c.drawImage(image, frame.x, frame.y, frame.width, frame.height);
    c.restore();
  }
  function draw(p: number) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const student = photoFrame(w, h, 0.295),
      reader = photoFrame(w, h, 0.579),
      top = photoFrame(w, h, 0.52);
    const input = ramp(p, 0.152, 0.206),
      arrival = ramp(p, 0.605, 0.667),
      closeup = ramp(p, 0.872, 0.927);
    const pickup = ramp(p, 0.749, 0.837);
    const reach = ramp(p, 0.707, 0.749);
    const leftAngle = (mix(-53, -74, reach) * (1 - pickup) * Math.PI) / 180;
    const rightAngle = (mix(-17, -28, reach) * (1 - pickup) * Math.PI) / 180;
    const leftPivot = reader.at(765 / 1672, 745 / 941),
      rightPivot = reader.at(1348 / 1672, 765 / 941);
    const rotate = (point: Point, pivot: Point, angle: number): Point => {
      const dx = point.x - pivot.x,
        dy = point.y - pivot.y;
      return {
        x: pivot.x + dx * Math.cos(angle) - dy * Math.sin(angle),
        y: pivot.y + dx * Math.sin(angle) + dy * Math.cos(angle),
      };
    };
    const arm = (image: HTMLImageElement, pivot: Point, angle: number) => {
      c.save();
      c.translate(pivot.x, pivot.y);
      c.rotate(angle);
      c.translate(-pivot.x, -pivot.y);
      overlay(image, reader, arrival * (1 - closeup));
      c.restore();
    };
    if (input < 1) overlay(photos.student, student);
    if (input > 0 && arrival < 1) {
      c.save();
      c.globalAlpha = input;
      machine(c, w, h);
      c.restore();
    }
    if (arrival > 0 && closeup < 1) {
      overlay(photos.reader, reader, arrival);
      arm(photos.leftArm, leftPivot, leftAngle);
      arm(photos.rightArm, rightPivot, rightAngle);
    }
    if (closeup > 0) overlay(photos.desk, top, closeup);

    const scale = Math.min(w / 660, h / 570),
      slot = h * 0.59;
    const natural = Math.min(w * 0.39, h * 0.48);
    const hand = aligned(student, [
      [0.275, 0.37],
      [0.405, 0.381],
      [0.369, 0.624],
      [0.243, 0.624],
    ]);
    const above = floatPose(
      w * 0.5,
      slot - natural * 0.65,
      natural * 0.8,
      0.22,
      -0.08,
      -0.035,
    );
    const inside = floatPose(
      w * 0.5,
      slot + natural * 0.61,
      natural * 0.78,
      0.2,
      0,
      0,
    );
    const rest = aligned(reader, [
      [573 / 1672, 801 / 941],
      [915 / 1672, 804 / 941],
      [939 / 1672, 881 / 941],
      [538 / 1672, 877 / 941],
    ]);
    const held = aligned(reader, [
      [477 / 1672, 351 / 941],
      [769 / 1672, 327 / 941],
      [953 / 1672, 721 / 941],
      [688 / 1672, 716 / 941],
    ]);
    const final = aligned(top, [
      [0.25, 0.113],
      [0.612, 0.058],
      [0.722, 0.891],
      [0.312, 0.954],
    ]);
    const poses: [number, Quad, number, number, number][] = [
      [0.022, hand, 0, 0, 0],
      [
        0.128,
        floatPose(w * 0.58, h * 0.43, natural * 0.8, -0.34, 0.56, -0.25),
        0.54,
        0.19,
        1,
      ],
      [
        0.217,
        floatPose(w * 0.54, h * 0.32, natural * 0.77, -0.46, -0.43, 0.18),
        -0.28,
        0.46,
        1,
      ],
      [0.278, above, 0.13, 0.07, 0.65],
      [0.371, inside, 0.06, 0.03, 0],
      [0.408, inside, 0.06, 0.03, 0],
      [0.482, above, 0.15, -0.1, 0.5],
      [
        0.535,
        floatPose(
          w * 0.5,
          h * 0.43,
          Math.min(w * 0.52, h * 0.56),
          -0.1,
          -0.16,
          -0.07,
        ),
        0.09,
        0.1,
        0.65,
      ],
      [
        0.621,
        floatPose(w * 0.64, h * 0.34, natural * 0.85, -0.62, 0.49, 0.15),
        -0.37,
        0.3,
        1,
      ],
      [
        0.681,
        floatPose(w * 0.5, h * 0.51, natural * 0.76, -0.79, -0.22, -0.14),
        0.3,
        -0.29,
        0.75,
      ],
      [0.731, rest, 0, 0, 0],
      [0.749, rest, 0, 0, 0],
      [0.837, held, 0, 0, 0.02],
      [0.863, held, 0, 0, 0.02],
      [0.925, final, 0, 0, 0],
    ];
    let i = 1;
    while (i < poses.length - 1 && p > poses[i][0]) i++;
    const a = poses[i - 1],
      b = poses[i],
      t = ramp(p, a[0], b[0]);
    const quad = blend(a[1], b[1], t);
    if (p > 0.749 && p < 0.837) {
      // Bind each side of the lifting sheet to the rotating fingertips.
      for (const [upper, lower, fraction, source, pivot, angle] of [
        [0, 3, 0.62, reader.at(607 / 1672, 578 / 941), leftPivot, leftAngle],
        [1, 2, 0.86, reader.at(927 / 1672, 665 / 941), rightPivot, rightAngle],
      ] as const) {
        const grip = rotate(source, pivot, angle);
        const dx = grip.x - mix(quad[upper].x, quad[lower].x, fraction);
        const dy = grip.y - mix(quad[upper].y, quad[lower].y, fraction);
        quad[upper].x += dx;
        quad[lower].x += dx;
        quad[upper].y += dy;
        quad[lower].y += dy;
      }
    }
    c.save();
    if (p >= 0.262 && p <= 0.494) {
      // Only the material above the mouth of the machine is visible.
      c.beginPath();
      c.rect(0, 0, w, slot + 1 * scale);
      c.clip();
    }
    if (p < 0.37 || p > 0.409)
      drawPaper(
        c,
        quad,
        p < 0.39 ? rough : designed,
        mix(a[2], b[2], t),
        mix(a[3], b[3], t),
        mix(a[4], b[4], t),
      );
    c.restore();
    if (p < 0.07)
      overlay(photos.studentFingers, student, 1 - ramp(p, 0.022, 0.065));
    if (arrival > 0 && closeup < 1) {
      arm(photos.leftGrip, leftPivot, leftAngle);
      arm(photos.rightGrip, rightPivot, rightAngle);
    }
    if (closeup > 0) {
      const down = ramp(p, 0.928, 0.966),
        release = ramp(p, 0.973, 1);
      // Match the wrist to the shoulder while the pad meets the lower sheet.
      const home = top.at(1170 / 1672, 625 / 941),
        contact = top.at(0.531, 0.767);
      const position: Point = {
        x: mix(home.x, contact.x, down - release * 0.95),
        y: mix(home.y, contact.y, down - release * 0.95),
      };
      if (p >= 0.965) {
        c.save();
        c.globalAlpha = closeup;
        c.translate(contact.x, contact.y);
        c.rotate(-0.11);
        const unit = top.width / 1672;
        c.scale(unit, unit);
        c.strokeStyle = "#a73827";
        c.fillStyle = "#a73827";
        c.lineWidth = 5;
        c.strokeRect(-106, -27, 212, 54);
        c.font = "bold 37px Georgia";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("SELECTED", 0, 3);
        c.restore();
      }
      c.save();
      c.translate(position.x, position.y);
      c.rotate(-0.65 * (down - release * 0.59));
      c.translate(-home.x, -home.y);
      overlay(photos.stamp, top, closeup);
      c.restore();
      overlay(photos.deskHold, top, closeup);
    }
    canvas.dataset.progress = p.toFixed(4);
    canvas.dataset.stamped = String(p >= 0.965);
    canvas.dataset.paper =
      p < 0.371 ? "first-draft" : p < 0.409 ? "inside" : "designed";
  }
  resize();
  return { resize, draw };
}
