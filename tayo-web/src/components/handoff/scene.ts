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
  intake: "/handoff/plates/intake.webp",
  student: "/handoff/plates/student.webp",
  studentFingers: "/handoff/plates/student-fingers.webp",
  wideDesk: "/handoff/assets/desk-place.webp",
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
// The slot is measured on the square intake photograph. Fit its housing
// across the frame, extending only the wall and desk on unusually tall screens.
function intakeFrame(width: number, height: number) {
  const size = Math.max(width, Math.min(height, width * 1.12));
  const x = (width - size) / 2;
  const slot = height * 0.615;
  return { size, x, y: slot - size * 0.638, slot, center: x + size * 0.4964 };
}

type Pose = [
  time: number,
  corners: Quad,
  bend: number,
  twist: number,
  lift: number,
];

// Carry velocity through the airborne poses. Hands, the intake rollers and
// the reading pose keep their exact registered positions and stop times.
function airborneQuad(poses: Pose[], i: number, p: number): Quad {
  const [a, b] = [poses[i - 1], poses[i]];
  const duration = b[0] - a[0];
  const t = Math.max(0, Math.min(1, (p - a[0]) / duration));
  const corners = blend(a[1], b[1], t * t * (3 - 2 * t));
  for (const [index, weight] of [
    [i - 1, t * (1 - t) * (1 - t)],
    [i, t * t * (t - 1)],
  ]) {
    const time = poses[index][0];
    if (!(
      (time > 0.022 && time < 0.371) ||
      (time > 0.408 && time < 0.535) ||
      (time > 0.535 && time < 0.699)
    ))
      continue;
    const prev = poses[index - 1],
      next = poses[index + 1];
    const factor = (weight * duration) / (next[0] - prev[0]);
    for (let corner = 0; corner < 4; corner++) {
      corners[corner].x += (next[1][corner].x - prev[1][corner].x) * factor;
      corners[corner].y += (next[1][corner].y - prev[1][corner].y) * factor;
    }
  }
  return corners;
}

function stampImpression() {
  const texture = document.createElement("canvas");
  texture.width = 436;
  texture.height = 120;
  const ink = texture.getContext("2d")!;
  ink.lineWidth = 8;
  ink.strokeStyle = ink.fillStyle = "#933420";
  ink.strokeRect(6, 8, 424, 104);
  ink.font = "bold 73px Georgia, serif";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText("SELECTED", 218, 64);
  const pixels = ink.getImageData(0, 0, texture.width, texture.height);
  // Dry spots remain in exactly the same place when the film is rewound.
  let seed = 761;
  for (let i = 3; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = seed / 4294967296;
    pixels.data[i] *= grain < 0.12 ? 0.18 : 0.75 + 0.25 * grain;
  }
  ink.putImageData(pixels, 0, 0);
  return texture;
}

export function createScene(canvas: HTMLCanvasElement, photos: Images) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas unavailable");
  const c = ctx;
  const rough = paperTexture(false),
    designed = paperTexture(true);
  const impression = stampImpression();
  // The reader sees the printed face. From across the desk, the lifted
  // sheet shows only the ink that transmits through the stock.
  const verso = document.createElement("canvas");
  verso.width = designed.width;
  verso.height = designed.height;
  const back = verso.getContext("2d")!;
  back.fillStyle = "#ece6d7";
  back.fillRect(0, 0, verso.width, verso.height);
  back.globalAlpha = 0.13;
  back.drawImage(designed, 0, 0);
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
      wide = photoFrame(w, h, 0.555),
      reader = photoFrame(w, h, mix(0.508, 0.579, ramp(w / h, 0.95, 1.3))),
      top = photoFrame(w, h, 0.52);
    const intake = intakeFrame(w, h);
    const input = ramp(p, 0.152, 0.206),
      arrival = p >= 0.608 ? 1 : 0;
    const atReader = p >= 0.742 && p < 0.922;
    const overhead = p >= 0.922;
    const lower = ramp(p, 0.865, 0.912);
    const readingTilt = ramp(p, 0.821, 0.843) * (1 - ramp(p, 0.851, 0.869));
    const leftLift = ramp(p, 0.764, 0.819) * (1 - lower) - 0.019 * readingTilt;
    const rightLift = ramp(p, 0.772, 0.825) * (1 - lower) - 0.009 * readingTilt;
    const leftReach = ramp(p, 0.742, 0.763) - ramp(p, 0.914, 0.932);
    const rightReach = ramp(p, 0.746, 0.772) - ramp(p, 0.913, 0.929);
    const leftAngle =
      (mix(-60, -75, leftReach) * (1 - leftLift) * Math.PI) / 180;
    const rightAngle =
      (mix(-20, -27, rightReach) * (1 - rightLift) * Math.PI) / 180;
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
      overlay(image, reader);
      c.restore();
    };
    if (input < 1) overlay(photos.student, student);
    if (input > 0 && arrival < 1) {
      c.save();
      c.globalAlpha = input;
      const { x, y, size } = intake;
      const image = photos.intake;
      if (y > 0) c.drawImage(image, 0, 0, image.width, 1, x, 0, size, y + 1);
      if (y + size < h)
        c.drawImage(
          image,
          0,
          image.height - 1,
          image.width,
          1,
          x,
          y + size - 1,
          size,
          h - y - size + 1,
        );
      c.drawImage(image, x, y, size, size);
      c.restore();
    }
    if (arrival > 0 && !atReader && !overhead)
      overlay(photos.wideDesk, wide, arrival);
    if (atReader) {
      overlay(photos.reader, reader);
      arm(photos.leftArm, leftPivot, leftAngle);
      arm(photos.rightArm, rightPivot, rightAngle);
    }
    if (overhead) overlay(photos.desk, top);

    const slot = intake.slot;
    const natural = Math.min(w * 0.39, h * 0.48);
    const hand = aligned(student, [
      [0.275, 0.37],
      [0.405, 0.381],
      [0.369, 0.624],
      [0.243, 0.624],
    ]);
    const above = floatPose(
      intake.center,
      slot - natural * 0.65,
      natural * 0.8,
      0.22,
      -0.08,
      -0.035,
    );
    const inside = floatPose(
      intake.center,
      slot + natural * 0.61,
      natural * 0.78,
      0.2,
      0,
      0,
    );
    // Page coordinates run from the printed heading to the foot of the
    // résumé. The heading lands towards the camera, facing the reviewer.
    const rest = aligned(wide, [
      [0.576, 0.811],
      [0.378, 0.754],
      [0.457, 0.643],
      [0.632, 0.687],
    ]);
    const approach = 0.677;
    const landing = (time: number) => {
      const decay = (end: number, power: number) =>
        Math.pow(
          Math.max(0, Math.min(1, (end - time) / (end - approach))),
          power,
        );
      const unit = wide.width / 1672;
      const slide = decay(0.722, 1.8);
      const floor = rest.map(({ x, y }) => ({
        x: x - 69 * unit * slide,
        y: y - 18 * unit * slide,
      })) as Quad;
      // The near corner touches, the leading edge follows, then the last
      // two corners unroll. A grounded corner has zero clearance throughout
      // the remaining slide, in both playback directions.
      const gap = [
        55 * decay(0.699, 1.48),
        76 * decay(0.705, 1.44),
        85 * decay(0.719, 1.66),
        68 * decay(0.714, 1.57),
      ];
      const surface = floor.map(({ x, y }, j) => ({
        x: x - 0.15 * unit * gap[j],
        y: y - unit * gap[j],
      })) as Quad;
      return { floor, gap, surface };
    };
    const landingNow = landing(p);
    const final = aligned(top, [
      [0.25, 0.113],
      [0.612, 0.058],
      [0.722, 0.891],
      [0.312, 0.954],
    ]);
    const poses: Pose[] = [
      [0.022, hand, 0, 0, 0],
      [
        0.128,
        floatPose(w * 0.67, h * 0.44, natural * 0.68, -0.34, 0.56, -0.22),
        0.38,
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
        0.594,
        floatPose(w * 0.38, h * 0.36, natural * 0.71, -0.73, 0.52, -0.65),
        -0.18,
        0.16,
        1,
      ],
      [
        0.641,
        floatPose(w * 0.33, h * 0.49, natural * 0.72, -0.99, -0.25, -1.97),
        0.17,
        -0.15,
        0.81,
      ],
      [approach, landing(approach).surface, 0.1, -0.09, 0.38],
      [0.699, landing(0.699).surface, 0.085, -0.05, 0.11],
      [0.722, rest, 0, 0, 0],
    ];
    let i = 1;
    while (i < poses.length - 1 && p > poses[i][0]) i++;
    const a = poses[i - 1],
      b = poses[i],
      t = ramp(p, a[0], b[0]);
    const quad = overhead
      ? final
      : p >= approach
        ? landingNow.surface
        : airborneQuad(poses, i, p);
    let bend = mix(a[2], b[2], t);
    let twist = mix(a[3], b[3], t);
    let lift = mix(a[4], b[4], t);
    if (atReader) {
      // Each edge waits on the wood until its own fingertips arrive.
      // Through pickup AND set-down its material grip point stays pinned.
      const unit = reader.width / 1672;
      for (const [
        upper,
        foot,
        fraction,
        source,
        pivot,
        flatAngle,
        raised,
        endX,
        endY,
        flatX,
      ] of [
        [
          1,
          2,
          0.62,
          reader.at(607 / 1672, 578 / 941),
          leftPivot,
          -75,
          leftLift,
          211,
          365,
          30,
        ],
        [
          0,
          3,
          0.86,
          reader.at(927 / 1672, 665 / 941),
          rightPivot,
          -27,
          rightLift,
          184,
          394,
          23,
        ],
      ] as const) {
        const grip = rotate(
          source,
          pivot,
          (flatAngle * (1 - raised) * Math.PI) / 180,
        );
        const angle = (raised * Math.PI) / 2;
        const dx = unit * (flatX * Math.cos(angle) + endX * Math.sin(angle));
        const dy = unit * (-61 * Math.cos(angle) + endY * Math.sin(angle));
        quad[upper] = { x: grip.x - fraction * dx, y: grip.y - fraction * dy };
        quad[foot] = {
          x: grip.x + (1 - fraction) * dx,
          y: grip.y + (1 - fraction) * dy,
        };
      }
      lift = (leftLift + rightLift) / 2;
      bend = 0.09 * Math.sin(lift * Math.PI) + 0.022 * lift;
      twist = 0.16 * (leftLift - rightLift);
    }
    if (arrival > 0 && !atReader && !overhead) {
      // Project the shadow onto the tabletop, independent of the airborne
      // silhouette. As the air gap closes, each shadow edge meets its corner.
      const approachGap = 1 - ramp(p, 0.611, approach);
      const gap = approachGap + Math.max(...landingNow.gap) / 290;
      const projected = landingNow.floor.map((point, j) => ({
        x:
          point.x +
          wide.width *
            (0.0007 - 0.09 * approachGap + landingNow.gap[j] * 0.00019),
        y:
          point.y +
          wide.height *
            (0.0015 - 0.052 * approachGap + landingNow.gap[j] * 0.00012),
      }));
      c.save();
      c.globalAlpha = arrival * (0.17 + 0.11 * (1 - gap));
      c.filter = `blur(${dpr * wide.width * (0.0009 + gap * 0.012)}px)`;
      c.fillStyle = "#372012";
      c.beginPath();
      projected.forEach(({ x, y }, j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
      c.restore();
    }
    c.save();
    if (p >= 0.262 && p <= 0.494) {
      // Only the material above the mouth of the machine is visible.
      c.beginPath();
      c.rect(0, 0, w, slot + intake.size * 0.003);
      c.clip();
    }
    if (p < 0.37 || p > 0.409)
      drawPaper(
        c,
        quad,
        p < 0.39
          ? rough
          : atReader && quad[2].y + quad[3].y > quad[0].y + quad[1].y
            ? verso
            : designed,
        bend,
        twist,
        lift,
        atReader,
        !atReader && !overhead && arrival === 1,
      );
    c.restore();
    if (p < 0.07)
      overlay(photos.studentFingers, student, 1 - ramp(p, 0.022, 0.065));
    if (atReader) {
      arm(photos.leftGrip, leftPivot, leftAngle);
      arm(photos.rightGrip, rightPivot, rightAngle);
    }
    if (overhead) {
      const carry = ramp(p, 0.924, 0.947),
        press = ramp(p, 0.949, 0.965),
        liftPad = ramp(p, 0.974, 0.985),
        retreat = ramp(p, 0.982, 0.997);
      // Match the wrist to the shoulder while the pad meets the lower sheet.
      const home = top.at(1170 / 1672, 625 / 941),
        contact = top.at(0.531, 0.767);
      const travel = carry * (1 - retreat);
      const clearance = 37 * carry * (1 - press + liftPad) * (1 - retreat);
      const unit = top.width / 1672;
      const position = {
        x: mix(home.x, contact.x, travel),
        y: mix(home.y, contact.y, travel) - clearance * unit,
      };
      if (p >= 0.965) {
        c.save();
        c.translate(contact.x - 10 * unit, contact.y - 18 * unit);
        c.rotate(-0.11);
        c.scale(unit, unit);
        c.drawImage(impression, -94, -22, 188, 44);
        c.restore();
      }
      c.save();
      c.translate(position.x + 4 * unit, position.y + (clearance + 5) * unit);
      c.rotate(-0.11);
      c.fillStyle = `rgba(51,32,16,${0.13 + 0.16 * press * (1 - liftPad)})`;
      c.filter = `blur(${dpr * unit * (3 + clearance * 0.2)}px)`;
      c.fillRect(-61 * unit, -16 * unit, 122 * unit, 32 * unit);
      c.restore();
      c.save();
      c.translate(position.x, position.y);
      const pressure = ramp(p, 0.961, 0.969) * (1 - liftPad);
      c.scale(1, 1 - pressure * 0.035);
      c.rotate(-0.65 * travel);
      c.translate(-home.x, -home.y);
      overlay(photos.stamp, top);
      c.restore();
      overlay(photos.deskHold, top);
    }
    canvas.dataset.progress = p.toFixed(4);
    canvas.dataset.stamped = String(p >= 0.965);
    canvas.dataset.paper =
      p < 0.371 ? "first-draft" : p < 0.409 ? "inside" : "designed";
  }
  resize();
  return { resize, draw };
}
