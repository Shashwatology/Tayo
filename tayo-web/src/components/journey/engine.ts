/**
 * Scroll engine for the illustrated journey.
 *
 * Where everything is comes from one number: `p`, the scroll progress through
 * the pinned track (0 on the student's balcony, 1 on the closing wide shot).
 * That keeps the story reversible and resize-safe. On top of it sits a small
 * amount of real time: the sheet bows, leans and ripples on springs fed by how
 * fast it is moving, so it settles like paper instead of stopping like a box.
 *
 * Coordinates: "world" units are pixels of the 1024 × 1536 artwork. The camera
 * maps world to stage pixels as `screen = world * z + (tx, ty)`.
 */

import {
  carry,
  createPuppet,
  type Puppet,
  type Rig,
} from "./puppet";

const W = 1024;
const H = 1536;
/** Sheet size in world units. Mirrored in journey.module.css (.sheet). */
const SW = 76;
const SH = 107;
/** One em on the sheet, in world units, before it is enlarged for drawing. */
const EM = 4.75;
const PERSPECTIVE = 640;

/**
 * Sheet centre while the student holds it, pinched by its lower-left corner:
 * his thumb in front of the page, his fingers behind. Mirrored in journey.module.css.
 */
const HOLD = { x: 415.7, y: 197.4, rx: 4, ry: -14, rz: -5 };
/** Sheet centre lying on the desk. */
const DESK = { x: 560, y: 1353 };
/** Where the interviewer pinches the sheet's lower-right corner. */
const GRIP = { x: 601, y: 1224 };
/**
 * A sheet held by one corner leans to its free side. `cx`/`cy` take the centre
 * back from the pinched corner and `left`/`up` are how far the sheet reaches,
 * all per unit of scale. Mirrored in journey.module.css (.sheetRead).
 */
const HELD = { rz: -3, cx: 40.75, cy: 51.44, left: 81.5, up: 106.9 };
/** Where the calendar note appears beside the student in the closing shot. */
const NOTE = { x: 300, y: 150 };

/** The student from the waist up: his thumb, his outstretched arm, his head, and his breath. */
const BOY: Rig = {
  rect: [100, 80, 350, 350],
  bones: [
    { a: [380, 243], b: [397, 240.5], ra: 4.5, rb: 3.5, feather: 2.5, pivot: [375, 245.5] },
    { a: [262, 238], b: [408, 250], ra: 20, rb: 16, feather: 12, pivot: [242, 230] },
    { a: [214, 160], b: [214, 160], ra: 46, rb: 46, feather: 16, pivot: [214, 204] },
    { a: [205, 160], b: [210, 320], ra: 62, rb: 62, feather: 34, pivot: [208, 240] },
  ],
};
/** The interviewer: her thumb, her raised hand, its forearm, her head, and her breath. */
const READER: Rig = {
  rect: [520, 1100, 410, 300],
  bones: [
    { a: [603, 1211.5], b: [581, 1204.5], ra: 5.5, rb: 4, feather: 2.5, pivot: [606, 1213] },
    { a: [583, 1222], b: [583, 1222], ra: 38, rb: 38, feather: 12, pivot: [622, 1241] },
    { a: [690, 1276], b: [585, 1224], ra: 14, rb: 24, feather: 10, pivot: [712, 1282] },
    { a: [815, 1172], b: [815, 1172], ra: 50, rb: 50, feather: 16, pivot: [804, 1226] },
    { a: [812, 1170], b: [800, 1300], ra: 64, rb: 64, feather: 30, pivot: [806, 1240] },
  ],
};
const [BOY_THUMB, BOY_ARM] = BOY.bones;
const [READER_THUMB, READER_HAND, READER_ARM] = READER.bones;
const BOY_HEAD = { x: 214, y: 162 };
const READER_HEAD = { x: 815, y: 1175 };
/** Top-left corners of the two thumb cut-outs. Mirrored in journey.module.css. */
const BOY_THUMB_AT = { x: 358, y: 230 };
const READER_THUMB_AT = { x: 544, y: 1194 };

/** What each of them says when hovered or tapped, by how far the story has got. */
const LINES: Record<"boy" | "reader", [number, string[]][]> = {
  boy: [
    [
      0.012,
      [
        "I’ve rewritten it nine times.",
        "What if nobody reads it?",
        "Okay. Letting go.",
      ],
    ],
    [0.95, ["Go well."]],
    [2, ["Tuesday. I’ll be there."]],
  ],
  reader: [
    [0.745, ["Next one, please."]],
    [0.915, ["Hm. Third line."]],
    [2, ["I’d like to meet this one."]],
  ],
};

export const BEATS = {
  lift: [0.01, 0.05],
  flightIn: [0.05, 0.18],
  pin: [0.18, 0.2],
  scan: [0.205, 0.245],
  agentsStart: 0.25,
  agentStep: 0.058,
  picks: [0.308, 0.336],
  wipe: [0.336, 0.366],
  descent: [0.565, 0.715],
  pick: [0.745, 0.805],
  read: [0.815, 0.875],
  stamp: [0.895, 0.935],
  hit: 0.915,
  pull: [0.95, 0.995],
} as const;

type Cam = { z: number; tx: number; ty: number };
type Point = { x: number; y: number };
type Pose = Point & {
  s: number;
  rx: number;
  ry: number;
  rz: number;
  /** Height above the surface behind it, in world units. Drives the cast shadow. */
  alt: number;
  /** 0 when held or pinned, 1 in free flight. Scales the paper's own movement. */
  loose: number;
  /** How far a sheet held by one corner bows under its own weight, in degrees. */
  hang?: number;
};

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (p: number, from: number, to: number) =>
  clamp((p - from) / (to - from));
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  z: lerp(a.z, b.z, t),
  tx: lerp(a.tx, b.tx, t),
  ty: lerp(a.ty, b.ty, t),
});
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

export type Phase =
  | "hold"
  | "flight"
  | "agents"
  | "descent"
  | "desk"
  | "pickup"
  | "read"
  | "stamp"
  | "selected"
  | "wide";

export function phaseAt(p: number): Phase {
  if (p < BEATS.lift[0]) return "hold";
  if (p < BEATS.pin[0]) return "flight";
  if (p < BEATS.descent[0]) return "agents";
  if (p < BEATS.descent[1]) return "descent";
  if (p < BEATS.pick[0]) return "desk";
  if (p < BEATS.read[0]) return "pickup";
  if (p < BEATS.stamp[0]) return "read";
  if (p < BEATS.hit) return "stamp";
  if (p < BEATS.pull[0]) return "selected";
  return "wide";
}

/** Which copy is on screen. Each entry is [chapter, from, to). */
const CHAPTERS: [string, number, number][] = [
  ["hero", -1, 0.016],
  ["letgo", 0.03, 0.095],
  ["agents", 0.165, 0.585],
  ["aloft", 0.6, 0.7],
  ["desk", 0.715, 0.885],
  ["selected", 0.905, 2],
];

export function createJourney(root: HTMLElement): () => void {
  const pick = (name: string) =>
    root.querySelector<HTMLElement>('[data-j="' + name + '"]');
  const all = (name: string) =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-j="' + name + '"]'));

  const found = {
    track: pick("track"),
    stage: pick("stage"),
    world: pick("world"),
    actors: pick("actors"),
    sheet: pick("sheet"),
    slot: pick("slot"),
    hub: pick("hub"),
  };
  for (const node of Object.values(found)) if (!node) return () => {};
  const { track, stage, world, actors, sheet, slot, hub } = found as Record<
    keyof typeof found,
    HTMLElement
  >;

  const strips = all("strip");
  const cast = pick("cast");
  const stamper = pick("stamper");
  const thumbStudent = pick("thumb-student");
  const thumbReader = pick("thumb-hr");
  const shadow = pick("shadow");
  const wash = pick("wash");
  const sideCard = pick("sidecard");
  const agentList = pick("agents");
  const agentCards = all("agent");
  const artifacts = all("art");
  const status = pick("status");
  const progress = pick("progress");
  const trail = root.querySelector<SVGElement>('[data-j="trail"]');
  const ping = pick("ping");
  const picture = world.querySelector("img");
  const canvases = {
    boy: root.querySelector<HTMLCanvasElement>('[data-j="puppet-boy"]'),
    reader: root.querySelector<HTMLCanvasElement>('[data-j="puppet-reader"]'),
  };
  const puppets: Record<"boy" | "reader", Puppet | null> = {
    boy: canvases.boy
      ? createPuppet(canvases.boy, BOY, () => wake())
      : null,
    reader: canvases.reader
      ? createPuppet(canvases.reader, READER, () => wake())
      : null,
  };
  const bubbles = { boy: pick("say-boy"), reader: pick("say-reader") };
  const chapters = Array.from(root.querySelectorAll<HTMLElement>("[data-ch]"));
  const statusLines = (status?.dataset.lines ?? "").split("|");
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
  function flag(node: HTMLElement, name: string, value: string | null) {
    if (value === null) {
      if (node.hasAttribute(name)) node.removeAttribute(name);
    } else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  }

  let sw = 0;
  let sh = 0;
  let z0 = 1;
  let tx0 = 0;
  let stickyTop = 0;
  let portrait = false;
  let camHero: Cam = { z: 1, tx: 0, ty: 0 };
  let camAgents: Cam = camHero;
  let camDesk: Cam = camHero;
  let camWide: Cam = camHero;
  let bench: Point & { width: number } = { x: 0, y: 0, width: 200 };
  let stamperWidth = 40;
  let stamperHeight = 50;
  let readScale = 2.3;
  /**
   * How much larger than life the sheet is laid out. It follows the reading
   * size, so the page is drawn one-to-one when it is held up or pinned.
   */
  let draw = 3;

  function measure() {
    sw = stage.clientWidth;
    sh = stage.clientHeight;
    z0 = world.offsetWidth / W || 1;
    tx0 = world.offsetLeft;
    stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    portrait = portraitQuery.matches;
    const stageBox = stage.getBoundingClientRect();

    camHero = { z: z0, tx: tx0, ty: 0 };
    camAgents = {
      z: z0,
      tx: clamp(sw / 2 - 597 * z0, sw - W * z0, 0),
      ty: clamp(sh * 0.5 - 612 * z0, sh - H * z0, 0),
    };
    // On tall screens pull back at the desk so the reader and the sheet both fit.
    const zDesk = Math.max(
      sw / W,
      sh / H,
      portrait ? Math.min(z0, sw / 600) : z0,
    );
    camDesk = {
      z: zDesk,
      tx: clamp(sw * 0.5 - (portrait ? 615 : 640) * zDesk, sw - W * zDesk, 0),
      ty: sh - H * zDesk,
    };

    // On wide screens the flowchart sits on the blank wall, clear of the copy card.
    if (sw >= 900) {
      const wallCentre = camAgents.tx + 597 * z0;
      const cardRight = sideCard
        ? sideCard.getBoundingClientRect().right - stageBox.left
        : 0;
      let width = Math.min(Math.max(505 * z0 - 24, 700), 860);
      const left = Math.max(cardRight + 18, wallCentre - width / 2);
      width = Math.min(width, sw - 24 - left);
      stage.style.setProperty("--flow-x", left.toFixed(1) + "px");
      stage.style.setProperty("--flow-w", width.toFixed(1) + "px");
    } else {
      stage.style.removeProperty("--flow-x");
      stage.style.removeProperty("--flow-w");
    }
    const slotBox = slot.getBoundingClientRect();
    bench = {
      x: slotBox.left - stageBox.left + slotBox.width / 2,
      y: slotBox.top - stageBox.top + slotBox.height / 2,
      width: slotBox.width || 160,
    };
    if (stamper) {
      stamperWidth = stamper.offsetWidth;
      stamperHeight = stamper.offsetHeight;
    }
    const detail = clamp(
      Math.max(camHero.z, camDesk.z) * Math.min(window.devicePixelRatio || 1, 2),
      1,
      2.5,
    );
    for (const puppet of Object.values(puppets)) {
      puppet?.resize(detail);
      if (picture) puppet?.load(picture);
    }

    // Reading size: big enough to read, inside the stage, and clear of the copy
    // card that sits above it on tall screens and beside it on wide ones.
    const visibleTop = -camDesk.ty / camDesk.z;
    let room = (GRIP.y - (visibleTop + 14 / camDesk.z)) / HELD.up;
    let cardBottom = 0;
    for (const card of chapters) {
      if (card.dataset.ch !== "desk" && card.dataset.ch !== "selected") continue;
      const box = card.getBoundingClientRect();
      cardBottom = Math.max(cardBottom, box.bottom - stageBox.top);
      room = Math.min(
        room,
        portrait
          ? (GRIP.y -
              (box.bottom - stageBox.top + 16 - camDesk.ty) / camDesk.z) /
              HELD.up
          : (GRIP.x -
              (box.right - stageBox.left + 14 - camDesk.tx) / camDesk.z) /
              HELD.left,
      );
    }
    const wanted = portrait
      ? Math.min(0.4 * sw, 250) / (SW * camDesk.z)
      : 2.3;
    readScale = Math.max(1.3, Math.min(wanted, room));
    draw = readScale;
    const em = (EM * draw * z0).toFixed(3) + "px";
    put(sheet, "fontSize", em);
    put(cast, "fontSize", em);

    // Closing shot: the whole building, with room left for the last card.
    if (portrait) {
      const z = Math.min((sh - cardBottom - 28) / H, (sw * 0.94) / W);
      camWide = { z, tx: (sw - W * z) / 2, ty: sh - H * z - 12 };
    } else {
      const z = Math.min((sh * 0.92) / H, z0);
      camWide = { z, tx: sw * 0.67 - 512 * z, ty: (sh - H * z) / 2 };
    }
  }

  function camAt(p: number): Cam {
    if (p <= 0.045) return camHero;
    if (p < 0.175)
      return mixCam(camHero, camAgents, easeInOut(seg(p, 0.045, 0.175)));
    if (p <= 0.575) return camAgents;
    if (p < BEATS.descent[1])
      return mixCam(
        camAgents,
        camDesk,
        easeInOut(seg(p, 0.575, BEATS.descent[1])),
      );
    if (p <= BEATS.pull[0]) return camDesk;
    return mixCam(
      camDesk,
      camWide,
      easeInOut(seg(p, BEATS.pull[0], BEATS.pull[1])),
    );
  }

  const toWorld = (point: Point, cam: Cam): Point => ({
    x: (point.x - cam.tx) / cam.z,
    y: (point.y - cam.ty) / cam.z,
  });
  const toScreen = (point: Point, cam: Cam): Point => ({
    x: point.x * cam.z + cam.tx,
    y: point.y * cam.z + cam.ty,
  });

  function readPose(): Pose {
    return {
      x: GRIP.x - HELD.cx * readScale,
      y: GRIP.y - HELD.cy * readScale,
      s: readScale,
      rx: 0,
      ry: 0,
      rz: HELD.rz,
      alt: 26,
      loose: 0.04,
      hang: 4,
    };
  }

  function poseAt(p: number, cam: Cam): Pose {
    const lifted = { x: HOLD.x + 14, y: HOLD.y - 15.5, rx: 12, ry: -26, rz: 4 };

    if (p < BEATS.flightIn[0]) {
      // A breath before it goes: the sheet sinks a little, then lifts.
      const t = seg(p, BEATS.lift[0], BEATS.lift[1]);
      const sink = Math.sin(clamp(t / 0.42) * Math.PI);
      const up = easeOut(seg(t, 0.3, 1));
      return {
        x: lerp(HOLD.x, lifted.x, up) + sink * 1.5,
        y: lerp(HOLD.y, lifted.y, up) + sink * 5,
        s: 1,
        rx: lerp(HOLD.rx, lifted.rx, up) + sink * 7,
        ry: lerp(HOLD.ry, lifted.ry, up),
        rz: lerp(HOLD.rz, lifted.rz, up) - sink * 5,
        alt: lerp(22, 34, up),
        loose: lerp(0.1, 1, up),
        hang: 5 * (1 - up),
      };
    }

    // On the agents' wall the sheet fills the slot the flowchart leaves for it.
    const pinned = toWorld(bench, cam);
    const pinnedScale = bench.width / (SW * cam.z);

    if (p < BEATS.pin[0]) {
      const raw = seg(p, BEATS.flightIn[0], BEATS.flightIn[1]);
      const t = easeInOut(raw);
      // Plotted on screen: out across the lit wall, then back in to the wall.
      const released = toScreen(lifted, camHero);
      const at = toWorld(
        cubic(
          toScreen(lifted, cam),
          { x: released.x + 0.36 * sw, y: released.y + 0.08 * sh },
          { x: bench.x - 0.22 * sw, y: bench.y - 0.34 * sh },
          bench,
          t,
        ),
        cam,
      );
      const settle = easeInOut(seg(raw, 0.55, 1));
      const free = 1 - raw;
      return {
        ...at,
        s: lerp(1, pinnedScale, easeInOut(seg(raw, 0.4, 1))),
        rx: lerp(lifted.rx, 0, settle) + Math.sin(raw * Math.PI * 2) * 16 * free,
        ry: lerp(lifted.ry, 0, settle) - Math.sin(raw * Math.PI) * 34,
        rz:
          lerp(lifted.rz, 0, settle) +
          Math.sin(raw * Math.PI * 2.4) * 9 * free,
        alt: lerp(34, 5, raw) + Math.sin(raw * Math.PI) * 48,
        loose: 1 - seg(raw, 0.78, 1),
      };
    }

    if (p < BEATS.descent[0]) {
      // Pressed to the wall with a small give.
      const tap = seg(p, BEATS.pin[0], BEATS.pin[1]);
      return {
        ...pinned,
        s: pinnedScale * (1 + Math.sin(tap * Math.PI) * 0.045 * (1 - tap)),
        rx: 0,
        ry: 0,
        rz: 0,
        alt: lerp(5, 2.5, tap),
        loose: 0,
      };
    }

    if (p < BEATS.descent[1]) {
      const raw = seg(p, BEATS.descent[0], BEATS.descent[1]);
      const t = easeInOut(raw);
      // Plotted on screen so the sheet stays in view while the building scrolls past.
      const landing = toScreen(DESK, camDesk);
      const at = toWorld(
        cubic(
          bench,
          { x: bench.x + 0.1 * sw, y: bench.y - 0.07 * sh },
          { x: landing.x - 0.12 * sw, y: landing.y - 0.42 * sh },
          toScreen(DESK, cam),
          t,
        ),
        cam,
      );
      const drift = 1 - raw;
      return {
        ...at,
        s: lerp(pinnedScale, 1, easeInOut(seg(raw, 0.04, 0.62))),
        rx:
          lerp(0, 76, easeInOut(seg(raw, 0.58, 1))) +
          Math.sin(raw * Math.PI * 2.6) * 10 * drift,
        ry: Math.sin(raw * Math.PI * 1.7) * 22 * drift,
        rz: lerp(0, -8, t) + Math.sin(raw * Math.PI * 2.2) * 11 * drift,
        alt: Math.sin(clamp(raw / 0.9) * Math.PI) * 58,
        loose: Math.min(seg(raw, 0, 0.12), 1 - seg(raw, 0.8, 1)),
      };
    }

    const lying: Pose = {
      ...DESK,
      s: 1,
      rx: 76,
      ry: 0,
      rz: -8,
      alt: 0,
      loose: 0,
    };
    if (p < BEATS.pick[0]) return lying;

    const held = readPose();
    if (p < BEATS.pick[1]) {
      const raw = seg(p, BEATS.pick[0], BEATS.pick[1]);
      const t = easeInOut(raw);
      return {
        x: lerp(lying.x, held.x, t),
        y: lerp(lying.y, held.y, easeOut(raw)),
        s: lerp(1, held.s, t),
        rx: lerp(lying.rx, 0, easeOut(raw)),
        ry: Math.sin(t * Math.PI) * 10,
        rz: lerp(lying.rz, held.rz, t),
        alt: lerp(0, held.alt, t),
        loose: Math.sin(raw * Math.PI) * 0.4 + held.loose,
      };
    }

    // A small jolt when the stamp lands.
    const thud = Math.sin(seg(p, BEATS.hit, BEATS.hit + 0.014) * Math.PI);
    return { ...held, y: held.y + thud * 1.8, rz: held.rz - thud * 0.7 };
  }

  // The paper's own movement, in real time.
  const paper = {
    bend: 0,
    bendSpeed: 0,
    bendGoal: 0,
    lean: 0,
    leanSpeed: 0,
    leanGoal: 0,
    ripple: 0,
    phase: 0,
    x: 0,
    y: 0,
    known: false,
  };
  function stepPaper(pose: Pose, seconds: number) {
    let vx = 0;
    let vy = 0;
    if (paper.known && seconds > 0) {
      vx = (pose.x - paper.x) / seconds;
      vy = (pose.y - paper.y) / seconds;
    }
    paper.x = pose.x;
    paper.y = pose.y;
    paper.known = true;
    if (seconds <= 0) return;
    const pace = clamp(Math.hypot(vx, vy) / 520);
    // Falling paper bows against the air; sideways movement makes it lean.
    const bendTarget =
      (clamp(vy / 16, -30, 30) + 9) * pose.loose + (pose.hang ?? 0);
    const leanTarget = clamp(vx / 22, -15, 15) * pose.loose;
    paper.bendGoal = bendTarget;
    paper.leanGoal = leanTarget;
    const stiffness = 90;
    const damping = 8;
    paper.bendSpeed +=
      (stiffness * (bendTarget - paper.bend) - damping * paper.bendSpeed) *
      seconds;
    paper.bend += paper.bendSpeed * seconds;
    paper.leanSpeed +=
      (stiffness * (leanTarget - paper.lean) - damping * paper.leanSpeed) *
      seconds;
    paper.lean += paper.leanSpeed * seconds;
    const rippleTarget = pose.loose * (0.3 + 0.7 * pace);
    paper.ripple +=
      (rippleTarget - paper.ripple) * (1 - Math.exp(-seconds * 5));
    paper.phase += seconds * (6.5 + pace * 7);
  }
  const paperMoving = () =>
    Math.abs(paper.bend - paper.bendGoal) > 0.05 ||
    Math.abs(paper.bendSpeed) > 0.4 ||
    Math.abs(paper.lean - paper.leanGoal) > 0.05 ||
    Math.abs(paper.leanSpeed) > 0.4 ||
    paper.ripple > 0.015;

  let lastPhase = "";
  let lastStatus = -1;
  let lastProgress = 0;
  let hitTimer = 0;
  let clock = 0;

  // The two people. Their joints ease towards where the story, the pointer
  // or a tap wants them, so nothing snaps.
  type Joint = { value: number; speed: number };
  const joint = (): Joint => ({ value: 0, speed: 0 });
  const ease = (j: Joint, to: number, seconds: number) => {
    j.speed += (70 * (to - j.value) - 13 * j.speed) * seconds;
    j.value += j.speed * seconds;
  };
  const boy = { thumb: joint(), arm: joint(), head: joint() };
  const reader = {
    thumb: joint(),
    hand: joint(),
    arm: joint(),
    head: joint(),
  };
  let marksSeen = 0;
  let ticked = -10;
  const greeted = { boy: -10, reader: -10 };
  const said = { boy: -10, reader: -10 };
  const bubbleWidth = { boy: 0, reader: 0 };
  /** Which part of the story each line belongs to, so it goes when the story moves on. */
  const saidIn = { boy: -1, reader: -1 };
  const partOf = (who: "boy" | "reader", p: number) =>
    LINES[who].findIndex(([until]) => p < until);
  const turn = { boy: 0, reader: 0 };
  let waved = -10;
  let nodded = -10;
  let pointer: (Point & { until: number }) | null = null;
  let stageSeen = true;
  let castSeen = true;
  /** 0 → 1 → 0 over `span` seconds after `since`. */
  const bump = (since: number, span: number) =>
    Math.sin(clamp((clock - since) / span) * Math.PI);
  /** A few decaying swings after `since`. */
  const swing = (since: number) => {
    const t = clock - since;
    return t < 0 || t > 2.6 ? 0 : Math.sin(t * 9.5) * Math.exp(-t * 1.5);
  };

  function render(p: number, seconds: number): Pose {
    clock += seconds;
    const cam = camAt(p);
    const plane =
      "translate3d(" +
      (cam.tx - tx0).toFixed(2) +
      "px," +
      cam.ty.toFixed(2) +
      "px,0) scale(" +
      (cam.z / z0).toFixed(5) +
      ")";
    put(world, "transform", plane);
    put(actors, "transform", plane);

    const pose = poseAt(p, cam);

    // ---- The two people ----
    // A head tips towards the pointer when it is near, otherwise towards the sheet.
    const lookAt = (head: Point, facing: 1 | -1, otherwise: Point | null) => {
      const to =
        pointer && clock < pointer.until ? toWorld(pointer, cam) : otherwise;
      if (!to) return 0;
      const ahead = (to.x - head.x) * facing > -40 ? 1 : 0.35;
      return clamp((to.y - head.y) / 190, -1, 1) * 3 * ahead * facing;
    };
    const liftBy = seg(p, BEATS.lift[0], BEATS.lift[1]);
    // His thumb presses the page to his fingers, opens to let it go, then rests.
    const opened = easeOut(seg(liftBy, 0.2, 0.55));
    const rested = seg(p, 0.06, 0.1);
    ease(
      boy.thumb,
      5 * (1 - opened) - 16 * opened * (1 - rested) - 3 * rested,
      seconds,
    );
    // His arm sinks with the weight, follows the sheet up as it leaves, then relaxes.
    ease(
      boy.arm,
      Math.sin(clamp(liftBy / 0.42) * Math.PI) * 3.5 -
        easeOut(seg(liftBy, 0.35, 0.85)) * 7 * (1 - seg(p, 0.05, 0.085)) +
        easeInOut(seg(p, 0.085, 0.15)) *
          5 *
          (1 - seg(p, BEATS.pull[0] - 0.02, BEATS.pull[0] + 0.01)) -
        bump(greeted.boy, 0.7) * 6 -
        swing(waved) * 9,
      seconds,
    );
    // Before he lets go, the hand holding the page is not quite steady.
    const boyArm =
      boy.arm.value +
      (p < BEATS.lift[0]
        ? Math.sin(clock * 7.1) * 0.3 + Math.sin(clock * 11.7 + 1) * 0.18
        : 0);
    ease(
      boy.head,
      lookAt(BOY_HEAD, 1, p > 0.045 && p < 0.2 ? pose : null) -
        bump(greeted.boy, 0.7) * 1.5,
      seconds,
    );
    // Her arm waits a little lower, dips to the desk for the page and comes back up with it.
    const waiting = 1 - seg(p, 0.7, BEATS.pick[0]);
    const reach = Math.sin(seg(p, BEATS.pick[0], 0.795) * Math.PI);
    const knock = bump(nodded, 0.45);
    // Her thumb is open until the page is in her hand, then closes on it.
    const gripped = seg(p, 0.785, 0.805);
    ease(reader.thumb, 10 * (1 - gripped) - 5 * gripped, seconds);
    // She reads down the page, and each mark she makes comes with a small nod.
    const reading = seg(p, BEATS.read[0], BEATS.read[1]);
    const marks = Math.floor(reading * 3 + 0.001);
    if (marks > marksSeen) ticked = clock;
    marksSeen = marks;
    const decided = seg(p, BEATS.hit + 0.012, BEATS.hit + 0.03);
    // With the page in her hand she only shifts it a little when greeted.
    const hello =
      bump(greeted.reader, 0.7) * (1 - 0.6 * seg(p, 0.775, 0.805));
    // Once she has decided she lifts the page a little and looks up.
    ease(
      reader.arm,
      -4 * waiting - 7 * reach + hello * 4 - knock * 2 + decided * 2.5,
      seconds,
    );
    ease(
      reader.hand,
      -8 * waiting -
        12 * reach +
        seg(p, 0.785, 0.805) * 5 * (1 - seg(p, 0.805, 0.83)) +
        hello * 9,
      seconds,
    );
    ease(
      reader.head,
      lookAt(
        READER_HEAD,
        -1,
        p >= 0.7 && p < BEATS.pick[0] + 0.02
          ? DESK
          : decided > 0
            ? { x: READER_HEAD.x - 300, y: READER_HEAD.y - 600 }
            : p >= BEATS.pick[0]
              ? { x: pose.x, y: pose.y + (reading * 0.34 - 0.1) * SH * pose.s }
              : null,
      ) -
        knock * 3.5 -
        bump(ticked, 0.38) * 1.7,
      seconds,
    );
    const seen = (rig: Rig) =>
      (rig.rect[1] + rig.rect[3]) * cam.z + cam.ty > 0 &&
      rig.rect[1] * cam.z + cam.ty < sh;
    const boySeen = seen(BOY);
    const readerSeen = seen(READER);
    castSeen = boySeen || readerSeen;
    if (boySeen)
      puppets.boy?.draw([
        { angle: boy.thumb.value },
        { angle: boyArm },
        { angle: boy.head.value },
        // A deeper breath just before he lets go.
        {
          y:
            -Math.sin(clock * 1.55) *
            (1.1 + 1.3 * Math.sin(clamp(liftBy / 0.4) * Math.PI)),
        },
      ]);
    if (readerSeen)
      puppets.reader?.draw([
        { angle: reader.thumb.value },
        { angle: reader.hand.value },
        { angle: reader.arm.value },
        { angle: reader.head.value },
        { y: -Math.sin(clock * 1.4 + 1.3) },
      ]);
    // What is in a hand moves with the hand.
    const boyHolds = 1 - seg(p, BEATS.lift[0], 0.04);
    if (boyHolds > 0) {
      const turnBy = boyArm * boyHolds;
      Object.assign(
        pose,
        carry(pose, [{ pivot: BOY_ARM.pivot, angle: turnBy }]),
      );
      pose.rz += turnBy;
    }
    const readerHolds = seg(p, 0.775, 0.805);
    const readerSteps = [
      { pivot: READER_HAND.pivot, angle: reader.hand.value * readerHolds },
      { pivot: READER_ARM.pivot, angle: reader.arm.value * readerHolds },
    ];
    if (readerHolds > 0) {
      Object.assign(pose, carry(pose, readerSteps));
      pose.rz += readerSteps[0].angle + readerSteps[1].angle;
    }
    for (const who of ["boy", "reader"] as const) {
      const bubble = bubbles[who];
      if (!bubble) continue;
      const head = who === "boy" ? BOY_HEAD : READER_HEAD;
      const at = toScreen(
        { x: head.x + (who === "boy" ? 24 : -28), y: head.y - 44 },
        cam,
      );
      // His opens to the right of the point, hers to the left: keep both on screen.
      const wide = bubbleWidth[who] + 10;
      const x =
        who === "boy"
          ? clamp(at.x, 10, Math.max(10, sw - wide))
          : clamp(at.x, Math.min(sw - 10, wide), sw - 10);
      put(
        bubble,
        "transform",
        "translate3d(" + x.toFixed(1) + "px," + at.y.toFixed(1) + "px,0)",
      );
      flag(
        bubble,
        "data-on",
        clock - said[who] < 2.8 && saidIn[who] === partOf(who, p) ? "" : null,
      );
    }

    // ---- The sheet ----
    stepPaper(pose, seconds);
    const hinges = Math.max(1, strips.length - 1);
    const bend = paper.bend;
    const rootTilt = pose.rx - bend / 2;
    put(
      sheet,
      "transform",
      "translate3d(" +
        ((pose.x - (SW * draw) / 2) * z0).toFixed(2) +
        "px," +
        ((pose.y - (SH * draw) / 2) * z0).toFixed(2) +
        "px,0) perspective(" +
        (PERSPECTIVE * z0).toFixed(0) +
        "px) rotateX(" +
        rootTilt.toFixed(2) +
        "deg) rotateY(" +
        pose.ry.toFixed(2) +
        "deg) rotateZ(" +
        (pose.rz + paper.lean).toFixed(2) +
        "deg) scale(" +
        (pose.s / draw).toFixed(4) +
        ")",
    );
    let turned = rootTilt;
    strips.forEach((strip, index) => {
      const hinge =
        index === 0
          ? 0
          : bend / hinges +
            paper.ripple * 5.5 * Math.sin(paper.phase - index * 0.9);
      turned += hinge;
      if (index > 0)
        put(strip, "transform", "rotateX(" + hinge.toFixed(2) + "deg)");
      // Strips turned away from the light above go a little darker.
      put(
        strip,
        "--shade",
        clamp(-Math.sin(rad(turned)) * 0.34, 0, 0.3).toFixed(3),
      );
    });

    if (cast) {
      const flat = Math.max(0.05, Math.abs(Math.cos(rad(rootTilt))));
      const narrow = Math.max(0.2, Math.abs(Math.cos(rad(pose.ry))));
      put(
        cast,
        "transform",
        "translate3d(" +
          ((pose.x + pose.alt * 0.5 - (SW * draw) / 2) * z0).toFixed(2) +
          "px," +
          ((pose.y + pose.alt * 0.85 - (SH * draw) / 2) * z0).toFixed(2) +
          "px,0) rotateZ(" +
          (pose.rz + paper.lean).toFixed(2) +
          "deg) scale(" +
          ((pose.s / draw) * narrow).toFixed(4) +
          "," +
          ((pose.s / draw) * flat).toFixed(4) +
          ")",
      );
      put(
        cast,
        "filter",
        "blur(" +
          (((1.4 + pose.alt * 0.17) * draw) / pose.s).toFixed(1) +
          "px)",
      );
      put(
        cast,
        "opacity",
        (clamp(0.36 - pose.alt * 0.0032, 0.1, 0.36) * flat).toFixed(3),
      );
    }

    // What the agents do to the page.
    const scan = seg(p, BEATS.scan[0], BEATS.scan[1]);
    put(sheet, "--scan", scan.toFixed(3));
    put(sheet, "--scan-on", scan > 0 && scan < 1 ? "1" : "0");
    put(
      sheet,
      "--pick",
      (seg(p, BEATS.picks[0], BEATS.picks[1]) * 3).toFixed(3),
    );
    const wipe = easeInOut(seg(p, BEATS.wipe[0], BEATS.wipe[1]));
    put(sheet, "--wipe", wipe.toFixed(4));
    put(sheet, "--wipe-on", wipe > 0 && wipe < 1 ? "1" : "0");
    // What the interviewer does to it.
    put(
      sheet,
      "--read",
      (seg(p, BEATS.read[0], BEATS.read[1]) * 3).toFixed(3),
    );
    put(sheet, "--stamp", seg(p, BEATS.hit, BEATS.hit + 0.005).toFixed(3));
    put(
      sheet,
      "--stamp-s",
      lerp(1.3, 1, easeOut(seg(p, BEATS.hit, BEATS.hit + 0.018))).toFixed(4),
    );

    // A thumb is drawn again in front of the sheet while the sheet is under
    // it, so the page reads as pinched: thumb in front, fingers behind. Each
    // copy turns about the same joints as the thumb in the picture.
    {
      const about = (corner: Point, pivot: [number, number], angle: number) => {
        const x = ((pivot[0] - corner.x) * z0).toFixed(2);
        const y = ((pivot[1] - corner.y) * z0).toFixed(2);
        return (
          "translate(" + x + "px," + y + "px) rotate(" + angle.toFixed(2) +
          "deg) translate(" + -x + "px," + -y + "px)"
        );
      };
      put(thumbStudent, "opacity", (1 - seg(p, 0.024, 0.04)).toFixed(3));
      put(
        thumbStudent,
        "transform",
        about(BOY_THUMB_AT, BOY_ARM.pivot, boyArm) +
          " " +
          about(BOY_THUMB_AT, BOY_THUMB.pivot, boy.thumb.value),
      );
      put(thumbReader, "opacity", seg(p, 0.785, 0.8).toFixed(3));
      put(
        thumbReader,
        "transform",
        about(READER_THUMB_AT, READER_ARM.pivot, reader.arm.value) +
          " " +
          about(READER_THUMB_AT, READER_HAND.pivot, reader.hand.value) +
          " " +
          about(READER_THUMB_AT, READER_THUMB.pivot, reader.thumb.value),
      );
    }
    if (shadow) {
      const landed = seg(p, 0.66, BEATS.descent[1]);
      put(
        shadow,
        "opacity",
        (landed * (1 - seg(p, 0.745, 0.78)) * 0.55).toFixed(3),
      );
      put(
        shadow,
        "transform",
        "translate3d(" +
          (DESK.x * z0).toFixed(1) +
          "px," +
          ((DESK.y + 6) * z0).toFixed(1) +
          "px,0) translate(-50%,-50%) scale(" +
          lerp(1.7, 1, landed).toFixed(3) +
          ")",
      );
    }

    // The stamp: a tool that comes down, and the mark it leaves.
    if (stamper) {
      const held = readPose();
      const mark = {
        x: held.x + 0.14 * SW * held.s,
        y: held.y + 0.43 * SH * held.s,
      };
      const t = seg(p, BEATS.stamp[0], BEATS.stamp[1]);
      const down = easeInOut(seg(t, 0, 0.5));
      const up = easeInOut(seg(t, 0.56, 1));
      const reach = held.s / 2.3;
      const squash = 1 - Math.sin(seg(t, 0.44, 0.6) * Math.PI) * 0.12;
      const size = (0.64 * SW * held.s * z0) / (stamperWidth || 1);
      put(
        stamper,
        "opacity",
        (seg(t, 0, 0.16) * (1 - seg(t, 0.82, 1))).toFixed(3),
      );
      put(
        stamper,
        "transform",
        "translate3d(" +
          (
            (mark.x + (lerp(72, 0, down) + up * 54) * reach) * z0 -
            stamperWidth / 2
          ).toFixed(2) +
          "px," +
          (
            (mark.y + (lerp(-128, 0, down) - up * 112) * reach) * z0 -
            stamperHeight
          ).toFixed(2) +
          "px,0) rotate(" +
          (lerp(16, -6, down) + up * 14).toFixed(2) +
          "deg) scale(" +
          size.toFixed(4) +
          "," +
          (size * squash).toFixed(4) +
          ")",
      );
    }
    // The moment it lands, the whole frame takes the knock.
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
      nodded = clock;
    }
    lastProgress = p;

    // ---- Copy ----
    for (const chapter of chapters) {
      const range = CHAPTERS.find((entry) => entry[0] === chapter.dataset.ch);
      flag(
        chapter,
        "data-on",
        range && p >= range[1] && p < range[2] ? "" : null,
      );
    }
    put(wash, "opacity", (1 - seg(p, 0.016, 0.06)).toFixed(3));

    // ---- Flowchart ----
    const step = (p - BEATS.agentsStart) / BEATS.agentStep;
    flag(
      hub,
      "data-state",
      p < BEATS.pin[1] ? "idle" : step < agentCards.length ? "busy" : "done",
    );
    agentCards.forEach((card, index) =>
      flag(
        card,
        "data-state",
        step < index ? "idle" : step < index + 1 ? "active" : "done",
      ),
    );
    for (const item of artifacts)
      flag(
        item,
        "data-state",
        step >= Number(item.dataset.art) ? "on" : "idle",
      );
    if (agentList) {
      const last = Math.max(1, agentCards.length - 1);
      put(agentList, "--in", clamp(step / last).toFixed(3));
      put(agentList, "--out", clamp((step - 1) / last).toFixed(3));
    }
    if (status && statusLines.length > 1) {
      const count = agentCards.length;
      const index =
        p < BEATS.pin[1]
          ? 0
          : step < 0
            ? 1
            : step < count
              ? 2 + Math.floor(step)
              : 2 + count;
      if (index !== lastStatus && statusLines[index]) {
        lastStatus = index;
        status.textContent = statusLines[index];
      }
    }

    // ---- Closing shot ----
    const pulled = seg(p, BEATS.pull[0], BEATS.pull[1]);
    put(trail, "--trail", easeInOut(seg(pulled, 0.25, 1)).toFixed(4));
    put(trail, "opacity", seg(pulled, 0.15, 0.4).toFixed(3));
    if (ping) {
      const at = toScreen(NOTE, cam);
      put(
        ping,
        "transform",
        "translate3d(" + at.x.toFixed(1) + "px," + at.y.toFixed(1) + "px,0)",
      );
      if (pulled > 0.82 && !ping.hasAttribute("data-on")) waved = clock;
      flag(ping, "data-on", pulled > 0.82 ? "" : null);
    }

    put(progress, "transform", "scaleX(" + p.toFixed(4) + ")");
    const phase = phaseAt(p);
    if (phase !== lastPhase) {
      lastPhase = phase;
      root.dataset.phase = phase;
    }
    return pose;
  }

  let target = 0;
  let current = 0;
  let raf = 0;
  let lastTime = 0;
  let lastPose: Pose | null = null;

  const trackLength = () => track.offsetHeight - stage.offsetHeight;
  function readTarget() {
    const length = trackLength();
    target =
      length > 0
        ? clamp((stickyTop - track.getBoundingClientRect().top) / length)
        : 0;
  }
  /** Keep drawing while the scroll is catching up or the paper is still moving. */
  const restless = () =>
    current !== target ||
    paperMoving() ||
    (lastPose !== null && lastPose.loose > 0.05) ||
    (stageSeen && (castSeen || current < BEATS.lift[0]));
  function frame(now: number) {
    raf = 0;
    const elapsed = Math.min(64, Math.max(1, now - lastTime));
    lastTime = now;
    current =
      Math.abs(target - current) < 0.0004
        ? target
        : current + (target - current) * (1 - Math.exp(-elapsed / 70));
    lastPose = render(current, elapsed / 1000);
    if (restless() && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (raf) return;
    lastTime = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function onScroll() {
    readTarget();
    wake();
  }
  function refresh() {
    measure();
    readTarget();
    current = target;
    paper.known = false;
    lastPose = render(current, 0);
    wake();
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

  function onPointer(event: PointerEvent) {
    const box = stage.getBoundingClientRect();
    pointer = {
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      until: clock + 2.5,
    };
    wake();
  }
  function onLeave() {
    pointer = null;
  }
  /** A hover or a tap: a small gesture and a line of what they are thinking. */
  function greet(who: "boy" | "reader") {
    if (clock - greeted[who] < 0.9) return;
    greeted[who] = clock;
    const part = partOf(who, current);
    const lines = LINES[who][part]?.[1] ?? [];
    const bubble = bubbles[who]?.firstElementChild;
    if (bubble instanceof HTMLElement && lines.length) {
      bubble.textContent = lines[turn[who]++ % lines.length];
      bubbleWidth[who] = bubble.offsetWidth;
      said[who] = clock;
      saidIn[who] = part;
    }
    wake();
  }
  const greetBoy = () => greet("boy");
  const greetReader = () => greet("reader");
  const onPicture = () => refresh();
  const watcher = new IntersectionObserver(([entry]) => {
    stageSeen = entry.isIntersecting;
    if (stageSeen) wake();
  });
  watcher.observe(stage);
  stage.addEventListener("pointermove", onPointer, { passive: true });
  stage.addEventListener("pointerleave", onLeave);
  for (const type of ["pointerenter", "click"] as const) {
    canvases.boy?.addEventListener(type, greetBoy);
    canvases.reader?.addEventListener(type, greetReader);
  }
  picture?.addEventListener("load", onPicture);

  const observer = new ResizeObserver(refresh);
  observer.observe(stage);
  observer.observe(slot);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", wake);
  root.addEventListener("focusin", onFocus);
  portraitQuery.addEventListener("change", refresh);
  document.fonts?.ready.then(refresh).catch(() => {});
  refresh();

  return () => {
    observer.disconnect();
    watcher.disconnect();
    stage.removeEventListener("pointermove", onPointer);
    stage.removeEventListener("pointerleave", onLeave);
    for (const type of ["pointerenter", "click"] as const) {
      canvases.boy?.removeEventListener(type, greetBoy);
      canvases.reader?.removeEventListener(type, greetReader);
    }
    picture?.removeEventListener("load", onPicture);
    for (const puppet of Object.values(puppets)) puppet?.dispose();
    for (const bubble of Object.values(bubbles))
      bubble?.removeAttribute("data-on");
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", wake);
    root.removeEventListener("focusin", onFocus);
    portraitQuery.removeEventListener("change", refresh);
    window.clearTimeout(hitTimer);
    if (raf) cancelAnimationFrame(raf);
    for (const node of styled) node.removeAttribute("style");
    stage.style.removeProperty("--flow-x");
    stage.style.removeProperty("--flow-w");
    for (const node of [hub, ...agentCards]) node.dataset.state = "done";
    for (const item of artifacts) item.dataset.state = "on";
    for (const chapter of chapters)
      flag(chapter, "data-on", chapter.dataset.ch === "hero" ? "" : null);
    if (ping) ping.removeAttribute("data-on");
    if (status && statusLines.length)
      status.textContent = statusLines.at(-1) ?? "";
    root.removeAttribute("data-hit");
    delete root.dataset.phase;
  };
}
