/**
 * Scroll engine for the sideways story.
 *
 * Everything is a function of one number, `p`: how far the reader has scrolled
 * through the pinned track (0 at his desk, 1 on the closing view). That keeps
 * the story reversible and safe to resize.
 *
 * Three scenes sit in a row (see story.module.css). Positions here are in
 * "row" pixels: the desk scene is the stage itself, the Tayo scene is one
 * stage to the right, and her office is two stages to the right and 0.62 of a
 * stage up. The camera is the point of the row that sits in the middle of the
 * stage, and a zoom. The page and the envelope are drawn above the row, so
 * the engine works out where they are in the row and then where that is on
 * the stage.
 */

/** Both pictures are this size. Points in them are in these pixels. */
const IMG_W = 2752;
/** The sheet is 16em wide. */
const RATIO = 22.5263 / 16;
const ENV_RATIO = 11.6 / 24;
const PERSPECTIVE = 1500;
/** How far a fold closes. Just short of flat, so the layers never fight. */
const FOLD = 177;

/** Mirrored in story.module.css: the gap between scenes, and how high the third sits. */
const GAP = 0.06;
const OFFICE_UP = 0.62;

// Points in the desk picture.
/**
 * A page lying in the printer's tray, as the picture sees it: its top-left,
 * top-right, bottom-right and bottom-left corners. The top of the page is the
 * end that leaves the printer last.
 */
const TRAY_PAGE: Point[] = [
  { x: 2224, y: 1091 },
  { x: 2300, y: 1143 },
  { x: 2102, y: 1133 },
  { x: 2024, y: 1089 },
];
/** How far back along the tray the same page starts, out of sight in the printer. */
const FEED = { x: 314, y: 6 };
/** The envelope lying on his desk: its middle and its width. */
const REST = { x: 1884, y: 1142, w: 336 };
/** The printer's body, drawn again over the page while it comes out. */
const PRINTER = { x: 2180, y: 872, w: 572 };
/** His laptop, where the news arrives at the end. */
const LAPTOP = { x: 2090, y: 800 };
/** The page on his laptop screen: top-left, top-right, bottom-right, bottom-left. */
const LAPTOP_PAGE: Point[] = [
  { x: 2080, y: 762 },
  { x: 2162, y: 776 },
  { x: 2097, y: 1000 },
  { x: 2019, y: 966 },
];
// Points in the office picture.
/** The middle of her screen, and how wide the page is when it lands there. */
const MONITOR = { x: 1204, y: 782, w: 120 };
/** The page on her monitor, same order. */
const MONITOR_PAGE: Point[] = [
  { x: 1130, y: 586 },
  { x: 1201, y: 592 },
  { x: 1278, y: 968 },
  { x: 1216, y: 995 },
];
/** The size the two on-screen pages are laid out at. Mirrored in story.module.css. */
const ON_SCREEN = { w: 100, h: 141 };

export const BEATS = {
  print: [0.02, 0.055],
  lift: [0.055, 0.086],
  fold: [0.096, 0.15],
  tuck: [0.155, 0.188],
  seal: [0.188, 0.206],
  send: [0.212, 0.3],
  open: [0.3, 0.338],
  scan: [0.346, 0.38],
  agentsStart: 0.386,
  agentStep: 0.05,
  picks: [0.44, 0.458],
  wipe: [0.458, 0.482],
  leave: [0.646, 0.75],
  arrive: [0.75, 0.774],
  show: [0.776, 0.81],
  read: [0.82, 0.886],
  select: [0.894, 0.926],
  hit: 0.915,
  pull: [0.95, 0.995],
} as const;

export type Phase =
  | "desk"
  | "print"
  | "fold"
  | "seal"
  | "send"
  | "agents"
  | "leave"
  | "open"
  | "read"
  | "select"
  | "selected"
  | "wide";

export function phaseAt(p: number): Phase {
  if (p < BEATS.print[0]) return "desk";
  if (p < BEATS.fold[0]) return "print";
  if (p < BEATS.tuck[0]) return "fold";
  if (p < BEATS.send[0]) return "seal";
  if (p < BEATS.open[0]) return "send";
  if (p < BEATS.leave[0]) return "agents";
  if (p < BEATS.arrive[0]) return "leave";
  if (p < BEATS.read[0]) return "open";
  if (p < BEATS.select[0]) return "read";
  if (p < BEATS.hit) return "select";
  if (p < BEATS.pull[0]) return "selected";
  return "wide";
}

/** Which copy is on screen. Each entry is [chapter, from, to). */
const CHAPTERS: [string, number, number][] = [
  ["hero", -1, 0.016],
  ["print", 0.024, 0.09],
  ["fold", 0.098, 0.15],
  ["seal", 0.156, 0.208],
  ["send", 0.214, 0.268],
  ["agents", 0.292, 0.656],
  ["aloft", 0.664, 0.724],
  ["desk", 0.752, 0.89],
  ["selected", 0.905, 2],
];

/**
 * Clips that are played once, and the loop each hands over to when it ends:
 * his joy at the news gives way to work, and so does her pleasure at choosing.
 */
const ONCE: Record<string, string> = { news: "typing", pleased: "working" };

/** The desks in the room, in the order the agents take their turns. */
const deskOrder = ["research", "resume", "outreach", "scheduler", "prep"];

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };

/**
 * The transform that lays a w × h box over four points (top-left, top-right,
 * bottom-right, bottom-left), so a flat piece of HTML sits on a screen that is
 * seen at an angle.
 */
function pinTo(w: number, h: number, to: Point[]): string {
  const from = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  // Eight equations in the eight unknowns of the projection.
  const rows: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i];
    const { x: u, y: v } = to[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let col = 0; col < 8; col++) {
    let best = col;
    for (let row = col + 1; row < 8; row++)
      if (Math.abs(rows[row][col]) > Math.abs(rows[best][col])) best = row;
    [rows[col], rows[best]] = [rows[best], rows[col]];
    const lead = rows[col][col] || 1e-9;
    for (let k = col; k < 9; k++) rows[col][k] /= lead;
    for (let row = 0; row < 8; row++) {
      if (row === col) continue;
      const factor = rows[row][col];
      for (let k = col; k < 9; k++) rows[row][k] -= factor * rows[col][k];
    }
  }
  const [a, b, c, d, e, f, g, i] = rows.map((row) => row[8]);
  return (
    "matrix3d(" +
    [a, d, 0, g, b, e, 0, i, 0, 0, 1, 0, c, f, 0, 1]
      .map((value) => Number(value.toFixed(7)))
      .join(",") +
    ")"
  );
}
type Cam = Point & { k: number };
type Pose = Point & {
  /** Width in row pixels. */
  w: number;
  rx: number;
  ry: number;
  rz: number;
  /** The two folds, 0 open to 1 closed: first the bottom third, then the rest. */
  f1: number;
  f2: number;
  /** Height above what is behind it. Drives the shadow. */
  alt: number;
  opacity: number;
  /**
   * Its four corners in the row, when it is seen at an angle no single tilt
   * describes: lying in the tray, and on its way up from it.
   */
  quad?: Point[];
};

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (p: number, from: number, to: number) =>
  clamp((p - from) / (to - from));
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const mix = (a: Point, b: Point, t: number): Point => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
});
const middleOf = (quad: Point[]): Point => ({
  x: (quad[0].x + quad[1].x + quad[2].x + quad[3].x) / 4,
  y: (quad[0].y + quad[1].y + quad[2].y + quad[3].y) / 4,
});
/**
 * One four-cornered shape turning into another: the middle travels, and each
 * corner swings round it the short way. `lift` raises the middle on the way.
 */
function morph(from: Point[], to: Point[], t: number, lift = 0): Point[] {
  const a = middleOf(from);
  const b = middleOf(to);
  const centre = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - lift };
  return from.map((corner, index) => {
    const start = Math.atan2(corner.y - a.y, corner.x - a.x);
    let turn = Math.atan2(to[index].y - b.y, to[index].x - b.x) - start;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    const reach = lerp(
      Math.hypot(corner.x - a.x, corner.y - a.y),
      Math.hypot(to[index].x - b.x, to[index].y - b.y),
      t,
    );
    const angle = start + turn * t;
    return {
      x: centre.x + Math.cos(angle) * reach,
      y: centre.y + Math.sin(angle) * reach,
    };
  });
}
/** A curve from a to d that leaves towards b and arrives from c. */
const cubic = (a: Point, b: Point, c: Point, d: Point, t: number): Point => {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return {
    x: a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3,
    y: a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3,
  };
};

export function createStory(root: HTMLElement): () => void {
  const pick = (name: string) =>
    root.querySelector<HTMLElement>('[data-j="' + name + '"]');
  const all = (name: string) =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-j="' + name + '"]'));

  const found = {
    track: pick("track"),
    stage: pick("stage"),
    row: pick("row"),
    sheet: pick("sheet"),
    slot: pick("slot"),
    hub: pick("hub"),
    deskShot: pick("shot-desk"),
    officeShot: pick("shot-office"),
    dock: pick("dock"),
  };
  for (const node of Object.values(found)) if (!node) return () => {};
  const { track, stage, row, sheet, slot, hub, deskShot, officeShot, dock } =
    found as Record<keyof typeof found, HTMLElement>;

  const strips = all("strip");
  const cast = pick("cast");
  const envBack = pick("env-back");
  const envFront = pick("env-front");
  const restEnvelope = pick("rest-envelope");
  const printer = pick("printer");
  const dim = pick("dim");
  const wash = pick("wash");
  const glow = pick("glow");
  const laptop = pick("laptop");
  const monitor = pick("monitor");
  // The two people: each has a few looping clips, one showing at a time.
  const personOf = (who: string) => {
    const clips = new Map<string, HTMLVideoElement>();
    root
      .querySelectorAll<HTMLVideoElement>(
        '[data-j="actor"][data-who="' + who + '"] video[data-clip]',
      )
      .forEach((video) => {
        video.muted = true;
        video.loop = !((video.dataset.clip ?? "") in ONCE);
        clips.set(video.dataset.clip ?? "", video);
      });
    const person = {
      clips,
      /** The clip on show, what the story last asked for, and a once-only clip that has run. */
      showing: "",
      asked: "",
      finished: "",
      settle: 0,
      onEnded(event: Event) {
        person.finished = (event.target as HTMLVideoElement).dataset.clip ?? "";
        wake();
      },
    };
    for (const video of clips.values())
      if (!video.loop) video.addEventListener("ended", person.onEnded);
    return person;
  };
  const people = { him: personOf("him"), her: personOf("her") };
  type Person = typeof people.him;
  const screen = pick("screen");
  const select = pick("select");
  const cursor = root.querySelector<SVGElement>('[data-j="cursor"]');
  const route = root.querySelector<SVGElement>('[data-j="route"]');
  const routeLines = Array.from(
    root.querySelectorAll<SVGPathElement>('[data-j="route-line"]'),
  );
  const routeMask = root.querySelector<SVGPathElement>('[data-j="route-mask"]');
  let routeLength = 0;
  const flow = pick("flow");
  const agentList = pick("agents");
  const agentCards = all("agent");
  const artifacts = all("art");
  /** Each agent's desk in the room, and the dotted line down to it. */
  const desks = [...all("station"), ...all("drop")];
  const statuses = all("status");
  const progress = pick("progress");
  const ping = pick("ping");
  const chapters = Array.from(root.querySelectorAll<HTMLElement>("[data-ch]"));
  /** The line said over the wall while the page is on its way to her. */
  const aloft = chapters.find((chapter) => chapter.dataset.ch === "aloft") ?? null;
  const aloftRange = CHAPTERS.find((entry) => entry[0] === "aloft");
  const statusLines = (
    statuses.find((node) => node.dataset.lines)?.dataset.lines ?? ""
  ).split("|");
  const portraitQuery = window.matchMedia("(max-aspect-ratio: 1/1)");

  // Everything the engine writes goes through these, so teardown can undo it
  // and unchanged values never touch the DOM.
  const styled = new Set<HTMLElement | SVGElement>();
  const written = new WeakMap<object, Map<string, string>>();
  function put(
    node: HTMLElement | SVGElement | null,
    name: string,
    value: string,
  ) {
    if (!node) return;
    let seen = written.get(node);
    if (!seen) written.set(node, (seen = new Map()));
    if (seen.get(name) === value) return;
    seen.set(name, value);
    styled.add(node);
    if (name.startsWith("--")) node.style.setProperty(name, value);
    else node.style[name as "opacity"] = value;
  }
  function flag(
    node: HTMLElement | SVGElement | null,
    name: string,
    value: string | null,
  ) {
    if (!node) return;
    if (value === null) {
      if (node.hasAttribute(name)) node.removeAttribute(name);
    } else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  }

  let sw = 0;
  let sh = 0;
  let stickyTop = 0;
  let portrait = false;
  /** What the engine measures: where things are in the row. */
  let desk: Box = { x: 0, y: 0, w: 1, h: 1 };
  let office: Box = desk;
  let bench: Box = desk;
  let hubAt: Point = desk;
  let dockBox: Box = desk;
  let selectAt: Point = desk;
  /** Where the line said over the wall stands on the stage. It does not move with the row. */
  let aloftBox: Box | null = null;
  /** The part of her office's picture that can be seen: what its frame does not cut off. */
  let officeSeen: Box = desk;
  /** Where the page is held up to be read and folded, and how wide it is there. */
  let present: Point & { w: number } = { x: 0, y: 0, w: 200 };
  /** The sheet is laid out at its largest size and scaled down from there. */
  let drawW = 300;
  let envW = 300;

  const inDesk = (point: Point): Point => ({
    x: desk.x + (point.x / IMG_W) * desk.w,
    y: desk.y + (point.y / IMG_W) * desk.w,
  });
  const inOffice = (point: Point): Point => ({
    x: office.x + (point.x / IMG_W) * office.w,
    y: office.y + (point.y / IMG_W) * office.w,
  });

  function measure() {
    sw = stage.clientWidth;
    sh = stage.clientHeight;
    stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    portrait = portraitQuery.matches;

    // Read everything with the row at rest, so boxes are in row pixels, and
    // with her screen open, which is how it is when the page sits on it.
    const before = row.style.transform;
    row.style.transform = "none";
    if (screen) {
      screen.style.transition = "none";
      screen.style.transform = "none";
    }
    const origin = row.getBoundingClientRect();
    const boxOf = (node: Element): Box => {
      const box = node.getBoundingClientRect();
      return {
        x: box.left - origin.left,
        y: box.top - origin.top,
        w: box.width,
        h: box.height,
      };
    };
    const middle = (box: Box): Point => ({
      x: box.x + box.w / 2,
      y: box.y + box.h / 2,
    });
    desk = boxOf(deskShot);
    office = boxOf(officeShot);
    bench = boxOf(slot);
    hubAt = middle(boxOf(hub));
    dockBox = boxOf(dock);
    selectAt = select ? middle(boxOf(select)) : middle(dockBox);
    aloftBox = aloft ? boxOf(aloft) : null;
    // The picture is wider than its frame on a stage that is not as wide as
    // the picture, and the frame hides what hangs over.
    const frameBox = officeShot.parentElement ? boxOf(officeShot.parentElement) : office;
    const seenLeft = Math.max(frameBox.x, office.x);
    const seenTop = Math.max(frameBox.y, office.y);
    officeSeen = {
      x: seenLeft,
      y: seenTop,
      w: Math.min(frameBox.x + frameBox.w, office.x + office.w) - seenLeft,
      h: Math.min(frameBox.y + frameBox.h, office.y + office.h) - seenTop,
    };
    row.style.transform = before;
    if (screen) {
      screen.style.transform = "";
      // Let the change settle before transitions are allowed again.
      void screen.offsetWidth;
      screen.style.transition = "";
    }

    // The page is held up over the right of his desk, or over the middle of
    // the picture on a tall screen.
    if (portrait) {
      const band = sh * 0.54;
      const height = Math.min(band * 0.86, sw * 0.62 * RATIO);
      present = { x: sw * 0.5, y: sh - band * 0.52, w: height / RATIO };
    } else {
      // Clear of his face, over the laptop and the printer.
      const height = Math.min(sh * 0.68, sw * 0.25 * RATIO);
      const width = height / RATIO;
      present = { x: sw * 0.955 - width * 0.57, y: sh * 0.46, w: width };
    }
    envW = present.w * 1.14;
    const fit = Math.min(dockBox.w, dockBox.h / RATIO);
    drawW = Math.max(present.w, bench.w, fit, 120);
    put(sheet, "fontSize", (drawW / 16).toFixed(3) + "px");
    put(cast, "fontSize", (drawW / 16).toFixed(3) + "px");
    put(envBack, "fontSize", (envW / 24).toFixed(3) + "px");
    put(envFront, "fontSize", (envW / 24).toFixed(3) + "px");
    // The two screens are seen at an angle: lay their pages over them.
    const onto = (quad: Point[], shot: Box) =>
      pinTo(
        ON_SCREEN.w,
        ON_SCREEN.h,
        quad.map((point) => ({
          x: (point.x / IMG_W) * shot.w,
          y: (point.y / IMG_W) * shot.w,
        })),
      );
    put(laptop, "transform", onto(LAPTOP_PAGE, desk));
    put(monitor, "transform", onto(MONITOR_PAGE, office));

    if (route && routeMask) {
      // The way the page went, for the closing view: off his desk, along the
      // belt through the sorting room, then up a riser to her office.
      const from = inDesk(REST);
      // The belt runs a sixteenth of the way up the room's picture, which is
      // as wide as the stage and stands on its bottom edge.
      const belt = sh - (sw / 1.79167) * 0.0625;
      const tayoRight = sw * (2 + GAP);
      const officeLeft = sw * (2 + GAP * 2);
      const riser = (tayoRight + officeLeft) / 2;
      const arrive = sh * (0.5 - OFFICE_UP) + sh * 0.3;
      const turn = sw * GAP * 0.42;
      const line = [
        "M", from.x, from.y,
        "C", from.x + sw * 0.1, from.y, sw * 0.9, belt, sw, belt,
        "L", riser - turn, belt,
        "Q", riser, belt, riser, belt - turn,
        "L", riser, arrive + turn,
        "Q", riser, arrive, riser + turn, arrive,
        "L", officeLeft + sw * 0.014, arrive,
      ]
        .map((part) => (typeof part === "number" ? part.toFixed(1) : part))
        .join(" ");
      for (const path of [...routeLines, routeMask]) path.setAttribute("d", line);
      routeLength = routeMask.getTotalLength();
      put(routeMask, "strokeDasharray", routeLength.toFixed(0));
    }
  }

  // ---- Camera ----
  function camAt(p: number): Cam {
    const a: Cam = { x: sw / 2, y: sh / 2, k: 1 };
    const b: Cam = { x: sw * (1.5 + GAP), y: sh / 2, k: 1 };
    const c: Cam = { x: sw * (2.5 + GAP * 2), y: sh * (0.5 - OFFICE_UP), k: 1 };
    const between = (from: Cam, to: Cam, t: number): Cam => ({
      x: lerp(from.x, to.x, t),
      y: lerp(from.y, to.y, t),
      k: lerp(from.k, to.k, t),
    });
    if (p < BEATS.send[0]) return a;
    if (p < BEATS.open[0])
      return between(a, b, easeInOut(seg(p, BEATS.send[0] + 0.004, 0.296)));
    if (p < BEATS.leave[0]) return b;
    if (p < BEATS.arrive[0])
      return between(b, c, easeInOut(seg(p, BEATS.leave[0] + 0.01, 0.746)));
    if (portrait || p <= BEATS.pull[0]) return c;
    // The closing view: all three scenes at once.
    const across = 3 + GAP * 2;
    const k = Math.min(1 / across / 1.04, 1 / (1 + OFFICE_UP) / 1.12);
    // A little low, so the last card has the top of the stage to itself.
    const wide: Cam = {
      x: (sw * across) / 2,
      y: sh * (0.5 - OFFICE_UP / 2) - (sh * 0.11) / k,
      k,
    };
    return between(c, wide, easeInOut(seg(p, BEATS.pull[0], BEATS.pull[1])));
  }

  /** The corners of an upright page, as the sheet's own tilt would draw them. */
  function cornersOf(
    at: Point & { w: number; rx: number; rz: number },
    height: number,
  ): Point[] {
    const turn = (at.rz * Math.PI) / 180;
    const tip = (at.rx * Math.PI) / 180;
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([sx, sy]) => {
      const x0 = (sx * at.w) / 2;
      const y0 = (sy * height) / 2;
      const x = x0 * Math.cos(turn) - y0 * Math.sin(turn);
      const y = x0 * Math.sin(turn) + y0 * Math.cos(turn);
      const near = PERSPECTIVE / (PERSPECTIVE - y * Math.sin(tip));
      return { x: at.x + x * near, y: at.y + y * Math.cos(tip) * near };
    });
  }

  // ---- Where the page is ----
  function poseAt(p: number): Pose {
    const flat = { ry: 0, f1: 0, f2: 0, opacity: 1 };
    const tray = TRAY_PAGE.map(inDesk);
    const trayW = Math.hypot(tray[1].x - tray[0].x, tray[1].y - tray[0].y);
    const height = present.w * RATIO;

    if (p < BEATS.lift[0]) {
      // Out of the printer along its tray, the foot of the page first.
      const back = 1 - easeInOut(seg(p, BEATS.print[0], BEATS.print[1]));
      const quad = tray.map((corner) => ({
        x: corner.x + (FEED.x / IMG_W) * desk.w * back,
        y: corner.y + (FEED.y / IMG_W) * desk.w * back,
      }));
      return {
        ...middleOf(quad),
        ...flat,
        w: trayW,
        rx: 62,
        rz: 0,
        alt: 0,
        quad,
      };
    }
    if (p < BEATS.fold[0]) {
      // Up off the tray and round to face us.
      const raw = seg(p, BEATS.lift[0], BEATS.lift[1]);
      const held = { x: present.x, y: present.y, w: present.w, rx: 3, rz: -1.5 };
      if (raw >= 1) return { ...held, ...flat, alt: 30 };
      const t = easeInOut(raw);
      const quad = morph(
        tray,
        cornersOf(held, height),
        t,
        Math.sin(raw * Math.PI) * sh * 0.05,
      );
      return {
        ...middleOf(quad),
        ...flat,
        w: lerp(trayW, present.w, t),
        rx: lerp(62, 3, t),
        rz: lerp(34, -1.5, t),
        alt: lerp(0, 30, t),
        quad,
      };
    }
    if (p < BEATS.tuck[0]) {
      // Folded in three: the bottom third up, then the rest up over the top.
      const raw = seg(p, BEATS.fold[0], BEATS.fold[1]);
      const f1 = easeInOut(seg(raw, 0.02, 0.5));
      const f2 = easeInOut(seg(raw, 0.5, 0.98));
      return {
        x: present.x,
        // The top third is the part that stays; keep the packet centred.
        y: present.y + ((f1 + f2) * height) / 6,
        ...flat,
        w: present.w,
        rx: 3 + Math.sin(raw * Math.PI) * 22,
        ry: Math.sin(raw * Math.PI * 2) * 5,
        rz: lerp(-1.5, 0, raw),
        f1,
        f2,
        alt: 30,
      };
    }
    const pocket = { x: present.x, y: present.y + height * 0.415 };
    if (p < BEATS.send[0]) {
      // Down into the envelope.
      const t = easeInOut(seg(p, BEATS.tuck[0], BEATS.tuck[1]));
      const width = lerp(present.w, envW * 0.9, t);
      return {
        x: pocket.x,
        y: lerp(present.y + height / 3, pocket.y + (width * RATIO) / 3 - envW * ENV_RATIO * 0.02, t),
        ...flat,
        w: width,
        rx: 3,
        rz: 0,
        f1: 1,
        f2: 1,
        alt: lerp(30, 6, t),
      };
    }

    const slotAt = { x: bench.x + bench.w / 2, y: bench.y + bench.h / 2 };
    if (p < BEATS.scan[0]) {
      // Out of the envelope at the lead agent, and open again on the board.
      const raw = seg(p, BEATS.open[0], BEATS.open[1]);
      const t = easeInOut(raw);
      const f2 = 1 - easeInOut(seg(raw, 0.3, 0.68));
      const f1 = 1 - easeInOut(seg(raw, 0.6, 1));
      const width = lerp(bench.w * 0.55, bench.w, t);
      const at = mix(hubAt, slotAt, t);
      return {
        x: at.x,
        y: at.y + ((f1 + f2) * width * RATIO) / 6 - (f1 * f2 * width * RATIO) / 3,
        ...flat,
        w: width,
        rx: Math.sin(raw * Math.PI) * 16,
        rz: 0,
        f1,
        f2,
        alt: lerp(14, 4, t),
        opacity: seg(raw, 0, 0.12),
      };
    }
    if (p < BEATS.leave[0])
      return { ...slotAt, ...flat, w: bench.w, rx: 0, rz: 0, alt: 3 };

    const monitor = inOffice(MONITOR);
    const landed = (MONITOR.w / IMG_W) * office.w;
    if (p < BEATS.show[0]) {
      // Off the board, up and across to her screen, and into it.
      const raw = seg(p, BEATS.leave[0], BEATS.leave[1]);
      const t = easeInOut(raw);
      const at = cubic(
        slotAt,
        { x: slotAt.x + sw * 0.34, y: slotAt.y - sh * 0.3 },
        { x: monitor.x - sw * 0.42, y: monitor.y + sh * 0.06 },
        monitor,
        t,
      );
      const into = easeInOut(seg(p, BEATS.arrive[0], BEATS.arrive[1]));
      return {
        ...at,
        ...flat,
        w: lerp(lerp(bench.w, landed * 1.6, easeInOut(seg(raw, 0.1, 1))), landed * 0.5, into),
        rx: Math.sin(raw * Math.PI) * 14,
        ry: Math.sin(raw * Math.PI) * -24,
        rz: Math.sin(raw * Math.PI * 1.5) * 8,
        alt: Math.sin(raw * Math.PI) * 40,
        opacity: 1 - into,
      };
    }
    // On her screen.
    const fit = Math.min(dockBox.w, dockBox.h / RATIO);
    const shown = easeOut(seg(p, BEATS.show[0], BEATS.show[1]));
    // A small jolt when she presses Select.
    const thud = Math.sin(seg(p, BEATS.hit, BEATS.hit + 0.012) * Math.PI);
    return {
      x: dockBox.x + dockBox.w / 2,
      y: dockBox.y + (fit * RATIO) / 2 + thud * 1.5,
      ...flat,
      w: fit * lerp(0.86, 1, shown),
      rx: 0,
      rz: 0,
      alt: 0,
      opacity: seg(p, BEATS.show[0], BEATS.show[0] + 0.012),
    };
  }

  let lastPhase = "";
  let lastStatus = -1;
  let lastProgress = 0;
  let hitTimer = 0;
  let stageSeen = true;

  /** Start fetching a clip that will be wanted soon. */
  function warm(video: HTMLVideoElement | undefined) {
    if (!video || video.preload === "auto") return;
    video.preload = "auto";
    video.load();
  }
  function rest(person: Person) {
    for (const video of person.clips.values()) if (!video.paused) video.pause();
  }
  /**
   * Have someone play the named clip, or nothing while they are out of sight.
   * A new clip starts from its first frame, which is the pose every clip
   * shares, and fades in over the one before it.
   */
  function act(person: Person, asked: string | null) {
    if (!asked) {
      rest(person);
      return;
    }
    // A once-only clip plays again each time the story comes back to it.
    if (asked !== person.asked) {
      person.asked = asked;
      person.finished = "";
    }
    const name = person.finished === asked ? (ONCE[asked] ?? asked) : asked;
    const wanted = person.clips.get(name);
    const current = person.clips.get(person.showing);
    if (!wanted) {
      // No such clip: whatever is showing carries on.
      if (current?.paused && !current.ended) current.play().catch(() => {});
      return;
    }
    if (person.showing === name) {
      if (wanted.paused && !wanted.ended) wanted.play().catch(() => {});
      return;
    }
    if (wanted.readyState < 3) {
      // Not here yet: ask for it, come back when it can play, and carry on
      // with what is showing.
      warm(wanted);
      if (!wanted.dataset.asked) {
        wanted.dataset.asked = "1";
        wanted.addEventListener("canplay", wake, { once: true });
      }
      if (current?.paused && !current.ended) current.play().catch(() => {});
      return;
    }
    try {
      wanted.currentTime = 0;
    } catch {
      // Some browsers refuse a seek this early; the clip plays from where it is.
    }
    wanted.play().catch(() => {});
    window.clearTimeout(person.settle);
    for (const video of person.clips.values()) {
      if (video === wanted) continue;
      video.removeAttribute("data-on");
      if (video === current) video.setAttribute("data-under", "");
      else {
        video.removeAttribute("data-under");
        video.pause();
      }
    }
    wanted.removeAttribute("data-under");
    wanted.setAttribute("data-on", "");
    if (current)
      person.settle = window.setTimeout(() => {
        current.removeAttribute("data-under");
        current.pause();
      }, 520);
    person.showing = name;
  }

  function render(p: number) {
    const cam = camAt(p);
    const toStage = (point: Point): Point => ({
      x: (point.x - cam.x) * cam.k + sw / 2,
      y: (point.y - cam.y) * cam.k + sh / 2,
    });
    const rowTransform =
      "translate3d(" +
      (sw / 2 - cam.x * cam.k).toFixed(2) +
      "px," +
      (sh / 2 - cam.y * cam.k).toFixed(2) +
      "px,0) scale(" +
      cam.k.toFixed(5) +
      ")";
    put(row, "transform", rowTransform);
    put(route, "transform", rowTransform);
    put(route, "transformOrigin", "0 0");

    // ---- The page ----
    const pose = poseAt(p);
    const at = toStage(pose);
    const drawH = drawW * RATIO;
    const inEnvelope = p >= BEATS.seal[1] - 0.002 && p < BEATS.open[0];
    put(
      sheet,
      "visibility",
      p < BEATS.print[0] - 0.003 || inEnvelope ? "hidden" : "visible",
    );
    put(sheet, "opacity", pose.opacity.toFixed(3));
    put(sheet, "zIndex", "2");
    put(
      sheet,
      "transform",
      pose.quad
        ? // Laid over its four corners. The sheet turns about its middle, so
          // the corners are given from there.
          "translate(" +
            (-drawW / 2).toFixed(2) +
            "px," +
            (-drawH / 2).toFixed(2) +
            "px) " +
            pinTo(drawW, drawH, pose.quad.map(toStage)) +
            " translate(" +
            (drawW / 2).toFixed(2) +
            "px," +
            (drawH / 2).toFixed(2) +
            "px)"
        : "translate3d(" +
        (at.x - drawW / 2).toFixed(2) +
        "px," +
        (at.y - drawH / 2).toFixed(2) +
        "px,0) perspective(" +
        PERSPECTIVE +
        "px) rotateX(" +
        pose.rx.toFixed(2) +
        "deg) rotateY(" +
        pose.ry.toFixed(2) +
        "deg) rotateZ(" +
        pose.rz.toFixed(2) +
        "deg) scale(" +
        ((pose.w * cam.k) / drawW).toFixed(4) +
        ")",
    );
    // The sheet folds at the two hinges that cut it into thirds.
    const third = Math.round(strips.length / 3);
    let turned = pose.rx;
    strips.forEach((strip, index) => {
      const hinge =
        index === third * 2
          ? pose.f1 * FOLD
          : index === third
            ? pose.f2 * FOLD
            : 0;
      turned += hinge;
      if (index > 0) put(strip, "transform", "rotateX(" + hinge.toFixed(2) + "deg)");
      // A part that is turning catches less light.
      const edge = Math.abs(Math.sin((turned * Math.PI) / 180));
      put(strip, "--shade", clamp(edge * 0.26, 0, 0.26).toFixed(3));
    });
    if (cast) {
      const seen = pose.alt > 0.5 && pose.opacity > 0.4 && !inEnvelope;
      const folded = 1 - ((pose.f1 + pose.f2) / 2) * 0.66;
      put(cast, "opacity", seen ? (0.3 - pose.alt * 0.0026).toFixed(3) : "0");
      put(
        cast,
        "transform",
        "translate3d(" +
          (at.x + pose.alt * 0.5 - drawW / 2).toFixed(2) +
          "px," +
          (at.y + pose.alt * 0.8 - drawH / 2).toFixed(2) +
          "px,0) rotateZ(" +
          pose.rz.toFixed(2) +
          "deg) scale(" +
          ((pose.w * cam.k) / drawW).toFixed(4) +
          "," +
          (((pose.w * cam.k) / drawW) * folded * Math.max(0.1, Math.cos((pose.rx * Math.PI) / 180))).toFixed(4) +
          ")",
      );
    }

    // What the agents do to the page.
    const scan = seg(p, BEATS.scan[0], BEATS.scan[1]);
    put(sheet, "--scan", scan.toFixed(3));
    put(sheet, "--scan-on", scan > 0 && scan < 1 ? "1" : "0");
    put(sheet, "--pick", (seg(p, BEATS.picks[0], BEATS.picks[1]) * 3).toFixed(3));
    const wipe = easeInOut(seg(p, BEATS.wipe[0], BEATS.wipe[1]));
    put(sheet, "--wipe", wipe.toFixed(4));
    put(sheet, "--wipe-on", wipe > 0 && wipe < 1 ? "1" : "0");
    // What she does to it.
    put(sheet, "--read", (seg(p, BEATS.read[0], BEATS.read[1]) * 3).toFixed(3));
    put(sheet, "--stamp", seg(p, BEATS.hit, BEATS.hit + 0.005).toFixed(3));
    put(
      sheet,
      "--stamp-s",
      lerp(1.3, 1, easeOut(seg(p, BEATS.hit, BEATS.hit + 0.018))).toFixed(4),
    );

    // ---- His desk ----
    const perPx = (desk.w / IMG_W) * cam.k;
    // The printer's body is drawn again over the page while it comes out.
    // Once the page lies in the tray none of it is behind the printer, so
    // the printer can step back the moment the page is picked up.
    const printing = p >= BEATS.print[0] - 0.004 && p < BEATS.lift[0];
    put(printer, "opacity", printing ? "1" : "0");
    if (printer && printing) {
      const corner = toStage(inDesk(PRINTER));
      put(
        printer,
        "transform",
        "translate3d(" +
          corner.x.toFixed(2) +
          "px," +
          corner.y.toFixed(2) +
          "px,0) scale(" +
          perPx.toFixed(5) +
          ")",
      );
      put(printer, "zIndex", "4");
    }
    // The scene steps back while the page is read, folded and sealed.
    const held = seg(p, BEATS.lift[0], BEATS.lift[1]) * (1 - seg(p, BEATS.send[0], BEATS.send[0] + 0.03));
    put(dim, "opacity", (held * 0.36).toFixed(3));
    put(wash, "opacity", (1 - seg(p, 0.016, 0.05)).toFixed(3));

    // ---- The envelope ----
    {
      const height = present.w * RATIO;
      const rest = inDesk(REST);
      const restW = (REST.w / IMG_W) * desk.w;
      const pocket = { x: present.x, y: present.y + height * 0.415 };
      // It comes up off the desk while the page is being folded.
      const up = easeInOut(seg(p, lerp(BEATS.fold[0], BEATS.fold[1], 0.42), BEATS.fold[1]));
      const closing = easeInOut(seg(p, BEATS.seal[0], BEATS.seal[1] - 0.006));
      const sealed = easeOut(seg(p, BEATS.seal[1] - 0.008, BEATS.seal[1]));
      const flying = seg(p, BEATS.send[0], BEATS.send[1]);
      const flight = easeInOut(flying);
      const received = seg(p, BEATS.send[1] - 0.012, BEATS.open[0] + 0.012);
      let where = mix(rest, pocket, up);
      where.y -= Math.sin(up * Math.PI) * sh * 0.04;
      let width = lerp(restW, envW, up);
      if (flying > 0) {
        where = cubic(
          pocket,
          { x: pocket.x + sw * 0.2, y: pocket.y - sh * 0.24 },
          { x: hubAt.x - sw * 0.3, y: hubAt.y - sh * 0.2 },
          hubAt,
          flight,
        );
        width = lerp(envW, envW * 0.34, easeInOut(seg(flying, 0.05, 1)));
      }
      const spot = toStage(where);
      const scale = (width * cam.k) / envW;
      const tilt = lerp(64, 0, easeOut(up));
      const lean = lerp(-11, 0, up) + Math.sin(flying * Math.PI) * -7;
      const shownEnvelope = up > 0 && received < 1;
      const transform =
        "translate3d(" +
        (spot.x - envW / 2).toFixed(2) +
        "px," +
        (spot.y - (envW * ENV_RATIO) / 2).toFixed(2) +
        "px,0) perspective(" +
        PERSPECTIVE +
        "px) rotateX(" +
        tilt.toFixed(2) +
        "deg) rotateY(" +
        (Math.sin(flying * Math.PI) * 18).toFixed(2) +
        "deg) rotateZ(" +
        lean.toFixed(2) +
        "deg) scale(" +
        scale.toFixed(4) +
        ")";
      const opacity = shownEnvelope ? (1 - received).toFixed(3) : "0";
      for (const part of [envBack, envFront]) {
        put(part, "transform", transform);
        put(part, "opacity", opacity);
      }
      put(envBack, "zIndex", "1");
      put(envFront, "zIndex", "3");
      // The flap stands open until the page is in.
      const flap = lerp(180, 0, closing);
      put(envFront, "--flap", flap.toFixed(1) + "deg");
      put(envBack, "--open", clamp((flap - 92) / 50).toFixed(3));
      put(envFront, "--seal", sealed.toFixed(3));
      // The one painted on his desk gives way to the one that moves.
      put(restEnvelope, "opacity", up > 0 ? "0" : "1");
    }

    // He is still typing the last lines until the story starts.
    const typing = p < BEATS.print[0] - 0.006;
    flag(laptop, "data-on", typing ? "" : null);

    // ---- The two people ----
    // He types until he sends it to the printer, then watches the page go;
    // at the very end the news reaches him. She works until it arrives,
    // reads it, and is pleased once she has chosen.
    // Whether the page is in front is left to the browser, which already
    // holds video back in a background tab: an embedded preview can say it is
    // hidden while someone is looking at it.
    const awake = stageSeen;
    const wideView = cam.k < 0.99;
    const himSeen = awake && (wideView || cam.x < sw * 1.45);
    const herSeen = awake && (wideView || cam.x > sw * 1.6);
    act(
      people.him,
      !himSeen
        ? null
        : typing
          ? "typing"
          : seg(p, BEATS.pull[0], BEATS.pull[1]) > 0.8
            ? "news"
            : "watching",
    );
    act(
      people.her,
      !herSeen
        ? null
        : p < BEATS.arrive[1]
          ? "working"
          : p < BEATS.hit
            ? "reading"
            : "pleased",
    );
    // Have the next clip on its way before it is needed.
    if (awake) {
      if (p > 0.003) warm(people.him.clips.get("watching"));
      if (p > BEATS.leave[0] - 0.05) {
        warm(people.her.clips.get("working"));
        warm(people.her.clips.get("reading"));
      }
      if (p > BEATS.read[0]) warm(people.her.clips.get("pleased"));
      if (p > BEATS.select[0]) warm(people.him.clips.get("news"));
    }

    // ---- Her office ----
    put(glow, "opacity", (seg(p, BEATS.arrive[0], BEATS.arrive[1]) * 0.9).toFixed(3));
    put(monitor, "opacity", seg(p, BEATS.arrive[0] + 0.012, BEATS.arrive[1] + 0.01).toFixed(3));
    flag(monitor, "data-chosen", p >= BEATS.hit ? "" : null);
    flag(screen, "data-on", p >= BEATS.show[0] - 0.004 ? "" : null);
    flag(screen, "data-chosen", p >= BEATS.hit ? "" : null);
    if (cursor) {
      // Her pointer follows the lines she reads, then goes to Select.
      const reading = seg(p, BEATS.read[0], BEATS.read[1]);
      const fit = Math.min(dockBox.w, dockBox.h / RATIO);
      const line = {
        x: dockBox.x + dockBox.w / 2 + fit * lerp(-0.2, 0.3, (reading * 3) % 1),
        y: dockBox.y + fit * RATIO * lerp(0.34, 0.62, reading),
      };
      const going = easeInOut(seg(p, BEATS.select[0], BEATS.hit - 0.003));
      const tip = toStage(mix(line, selectAt, going));
      put(cursor, "opacity", p >= BEATS.read[0] - 0.006 && p < BEATS.pull[0] ? "1" : "0");
      put(
        cursor,
        "transform",
        "translate3d(" + tip.x.toFixed(1) + "px," + tip.y.toFixed(1) + "px,0)",
      );
      put(cursor, "zIndex", "5");
      flag(cursor, "data-click", p >= BEATS.hit && p < BEATS.hit + 0.03 ? "" : null);
    }
    // The moment she chooses, the frame takes a small knock.
    if (
      lastProgress < BEATS.hit &&
      p >= BEATS.hit &&
      lastProgress > BEATS.hit - 0.06
    ) {
      window.clearTimeout(hitTimer);
      root.removeAttribute("data-hit");
      void root.offsetWidth;
      root.setAttribute("data-hit", "");
      hitTimer = window.setTimeout(() => root.removeAttribute("data-hit"), 700);
    }
    lastProgress = p;

    // ---- Copy ----
    const wide = !portrait && p > BEATS.pull[0] + 0.012;
    for (const chapter of chapters) {
      const name = chapter.dataset.ch;
      const range = CHAPTERS.find((entry) => entry[0] === name);
      flag(
        chapter,
        "data-on",
        (range && p >= range[1] && p < range[2]) || (wide && name === "agents")
          ? ""
          : null,
      );
    }
    // The line said over the wall stays where it is while her office slides
    // in under it. Tell it where that picture begins, so the words standing
    // on the dark wall can be drawn in paper. Where the picture is not behind
    // the whole height of the line, as on a tall screen, the line is left as
    // it is.
    if (
      aloft &&
      aloftBox &&
      aloftBox.w > 0 &&
      aloftRange &&
      p > aloftRange[1] - 0.03 &&
      p < aloftRange[2] + 0.06
    ) {
      const corner = toStage(officeSeen);
      const behind =
        corner.y <= aloftBox.y &&
        corner.y + officeSeen.h * cam.k >= aloftBox.y + aloftBox.h;
      put(
        aloft,
        "--wall",
        behind ? (corner.x - aloftBox.x).toFixed(1) + "px" : "99999px",
      );
    }

    // ---- Flowchart ----
    const step = (p - BEATS.agentsStart) / BEATS.agentStep;
    flag(
      hub,
      "data-state",
      p < BEATS.open[0] ? "idle" : step < agentCards.length ? "busy" : "done",
    );
    // `--step` counts through the five agents; each card and each note also
    // gets `--t`, its own turn from 0 to 1, for effects that follow the scroll.
    put(flow, "--step", clamp(step, -1, agentCards.length).toFixed(3));
    agentCards.forEach((card, index) => {
      flag(
        card,
        "data-state",
        step < index ? "idle" : step < index + 1 ? "active" : "done",
      );
      put(card, "--t", clamp(step - index).toFixed(3));
    });
    for (const node of desks) {
      const index = deskOrder.indexOf(node.dataset.station ?? "");
      flag(
        node,
        "data-state",
        index < 0 || step < index ? "idle" : step < index + 1 ? "active" : "done",
      );
    }
    for (const item of artifacts) {
      const from = Number(item.dataset.art);
      flag(item, "data-state", step >= from ? "on" : "idle");
      put(item, "--t", clamp(step - from).toFixed(3));
    }
    if (agentList) {
      const last = Math.max(1, agentCards.length - 1);
      put(agentList, "--in", clamp(step / last).toFixed(3));
      put(agentList, "--out", clamp((step - 1) / last).toFixed(3));
    }
    if (statuses.length && statusLines.length > 1) {
      const count = agentCards.length;
      const index =
        p < BEATS.open[0]
          ? 0
          : step < 0
            ? 1
            : step < count
              ? 2 + Math.floor(step)
              : 2 + count;
      if (index !== lastStatus && statusLines[index]) {
        lastStatus = index;
        for (const node of statuses) node.textContent = statusLines[index];
      }
    }

    // ---- Closing view ----
    const pulled = seg(p, BEATS.pull[0], BEATS.pull[1]);
    put(route, "opacity", portrait ? "0" : seg(pulled, 0.2, 0.4).toFixed(3));
    // The line is wound out from his desk as the view pulls back.
    put(
      routeMask,
      "strokeDashoffset",
      (routeLength * (1 - easeInOut(seg(pulled, 0.25, 0.92)))).toFixed(1),
    );
    if (ping) {
      // The news reaches him: over his laptop in the wide view, beside her
      // screen where there is no wide view.
      const spot = toStage(
        portrait ? { x: dockBox.x + 26, y: dockBox.y + 4 } : inDesk(LAPTOP),
      );
      put(
        ping,
        "transform",
        "translate3d(" + spot.x.toFixed(1) + "px," + spot.y.toFixed(1) + "px,0)",
      );
      flag(ping, "data-on", pulled > 0.82 ? "" : null);
    }

    put(progress, "transform", "scaleX(" + p.toFixed(4) + ")");
    const phase = phaseAt(p);
    if (phase !== lastPhase) {
      lastPhase = phase;
      root.dataset.phase = phase;
    }
  }

  let target = 0;
  let current = 0;
  let raf = 0;
  let lastTime = 0;

  const trackLength = () => track.offsetHeight - stage.offsetHeight;
  function readTarget() {
    const length = trackLength();
    target =
      length > 0
        ? clamp((stickyTop - track.getBoundingClientRect().top) / length)
        : 0;
  }
  let nudge = 0;
  function frame(now: number) {
    raf = 0;
    window.clearTimeout(nudge);
    const elapsed = Math.min(64, Math.max(1, now - lastTime));
    lastTime = now;
    current =
      Math.abs(target - current) < 0.0004
        ? target
        : current + (target - current) * (1 - Math.exp(-elapsed / 70));
    render(current);
    if (current !== target) wake();
  }
  /**
   * Ask for the next frame. A page that is not in front, or an embedded
   * preview that says it is not, gets few animation frames or none. The story
   * must never be left part of the way to where the scroll is, so when the
   * frame does not come a timer takes it straight there.
   */
  function wake() {
    if (raf) return;
    lastTime = performance.now();
    raf = requestAnimationFrame(frame);
    window.clearTimeout(nudge);
    nudge = window.setTimeout(() => {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      current = target;
      render(current);
    }, 180);
  }
  function onScroll() {
    readTarget();
    wake();
  }
  function refresh() {
    measure();
    readTarget();
    current = target;
    render(current);
  }
  // A link inside a chapter that is not on screen can still take keyboard
  // focus: bring its chapter on screen.
  function onFocus(event: FocusEvent) {
    const chapter =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>("[data-ch]")
        : null;
    const at = Number(chapter?.dataset.at);
    if (!chapter || !Number.isFinite(at) || chapter.hasAttribute("data-on"))
      return;
    window.scrollTo({
      top:
        window.scrollY +
        track.getBoundingClientRect().top -
        stickyTop +
        at * trackLength(),
    });
  }

  // Clips only play while the stage is on screen.
  const watcher = new IntersectionObserver(([entry]) => {
    stageSeen = entry.isIntersecting;
    if (stageSeen) wake();
    else for (const person of Object.values(people)) rest(person);
  });
  watcher.observe(stage);
  const observer = new ResizeObserver(refresh);
  observer.observe(stage);
  observer.observe(slot);
  observer.observe(dock);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", wake);
  root.addEventListener("focusin", onFocus);
  portraitQuery.addEventListener("change", refresh);
  document.fonts?.ready.then(refresh).catch(() => {});
  refresh();
  wake();

  return () => {
    observer.disconnect();
    watcher.disconnect();
    for (const person of Object.values(people)) {
      window.clearTimeout(person.settle);
      for (const video of person.clips.values()) {
        video.removeEventListener("canplay", wake);
        video.removeEventListener("ended", person.onEnded);
        video.pause();
        video.removeAttribute("data-on");
        video.removeAttribute("data-under");
        delete video.dataset.asked;
      }
      person.showing = "";
      person.asked = "";
      person.finished = "";
    }
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", wake);
    window.clearTimeout(nudge);
    root.removeEventListener("focusin", onFocus);
    portraitQuery.removeEventListener("change", refresh);
    window.clearTimeout(hitTimer);
    if (raf) cancelAnimationFrame(raf);
    for (const node of styled) node.removeAttribute("style");
    for (const chapter of chapters)
      flag(chapter, "data-on", chapter.dataset.ch === "hero" ? "" : null);
    for (const node of [screen, cursor, laptop, monitor]) {
      node?.removeAttribute("data-on");
      node?.removeAttribute("data-chosen");
      node?.removeAttribute("data-click");
    }
    hub.setAttribute("data-state", "done");
    for (const card of agentCards) card.setAttribute("data-state", "done");
    for (const item of artifacts) item.setAttribute("data-state", "on");
    for (const node of desks) node.removeAttribute("data-state");
    delete root.dataset.peek;
    ping?.removeAttribute("data-on");
    root.removeAttribute("data-hit");
    delete root.dataset.phase;
  };
}
