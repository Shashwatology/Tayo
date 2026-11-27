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

/**
 * Head and breath are soft bones on the picture (puppet.ts). The arms need to
 * travel further than a soft bone can carry them, so each is cut out as
 * jointed parts that turn about these points. Mirrored in journey.module.css.
 */
const BOY: Rig = {
  rect: [100, 80, 350, 350],
  // His eye, his brow, the corner of his mouth, his head, his breath.
  bones: [
    { a: [234.2, 171.3], b: [234.2, 171.3], ra: 2.3, rb: 2.3, feather: 1.6, pivot: [234.2, 171.3] },
    { a: [227, 163.5], b: [240, 166.2], ra: 2.4, rb: 2.4, feather: 2.6, pivot: [233, 165] },
    { a: [237.5, 187.5], b: [237.5, 187.5], ra: 2.8, rb: 2.8, feather: 4.5, pivot: [237.5, 187.5] },
    { a: [214, 160], b: [214, 160], ra: 46, rb: 46, feather: 16, pivot: [214, 204] },
    { a: [205, 160], b: [210, 320], ra: 62, rb: 62, feather: 34, pivot: [208, 240] },
  ],
  eyes: [{ at: [232.3, 171.3], rx: 5, ry: 3.3, skin: 6, tone: 0.8 }],
};
const READER: Rig = {
  rect: [520, 1100, 410, 300],
  // The fingers of her other hand on the desk, her two eyes, her two brows,
  // the corner of her mouth, her head, her breath.
  bones: [
    { a: [735, 1327], b: [714, 1333], ra: 5, rb: 4.5, feather: 3, pivot: [739, 1326] },
    { a: [800, 1167.2], b: [800, 1167.2], ra: 2.6, rb: 2.6, feather: 1.8, pivot: [800, 1167.2] },
    { a: [781.6, 1160.6], b: [781.6, 1160.6], ra: 2, rb: 2, feather: 1.5, pivot: [781.6, 1160.6] },
    { a: [791, 1155.5], b: [808, 1161], ra: 2.8, rb: 2.8, feather: 3.2, pivot: [800, 1158] },
    { a: [779.5, 1151], b: [788.5, 1152.2], ra: 2.2, rb: 2.2, feather: 2.6, pivot: [784, 1151.5] },
    { a: [790, 1189], b: [790, 1189], ra: 3.2, rb: 3.2, feather: 5, pivot: [790, 1189] },
    { a: [815, 1172], b: [815, 1172], ra: 50, rb: 50, feather: 16, pivot: [804, 1226] },
    { a: [812, 1170], b: [800, 1300], ra: 64, rb: 64, feather: 30, pivot: [806, 1240] },
  ],
  eyes: [
    { at: [800, 1167.3], rx: 7.2, ry: 4.6, skin: 7, tone: 0.9 },
    { at: [781.5, 1160.7], rx: 4.4, ry: 4, skin: 6.2, tone: 0.9 },
  ],
};
const BOY_SHOULDER: [number, number] = [248, 241];
const BOY_ELBOW: [number, number] = [318, 252];
const BOY_THUMB: [number, number] = [375, 245.5];
const READER_ELBOW: [number, number] = [697, 1285];
const READER_WRIST: [number, number] = [620, 1236];
const READER_THUMB: [number, number] = [606, 1213];
const BOY_HEAD = { x: 214, y: 162 };
const READER_HEAD = { x: 815, y: 1175 };
/** Top-left corners of the two thumb cut-outs. Mirrored in journey.module.css. */
const BOY_THUMB_AT = { x: 367, y: 234 };
const READER_THUMB_AT = { x: 575, y: 1199 };
/** How far her elbow and wrist turn to bring her open hand down onto the desk. */
const REACH = { elbow: -70, wrist: 24 };
/** How the sheet lies on the desk. */
const LYING = { s: 1, rx: 76, ry: 0, rz: -8 };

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
/**
 * How far a point of the sheet is from the sheet's centre once the sheet is
 * turned, in world units. `u` and `v` run from -0.5 to 0.5 across and down
 * the page. Follows the transform the sheet is drawn with.
 */
function reachOf(
  pose: { s: number; rx: number; ry: number; rz: number },
  u: number,
  v: number,
): Point {
  let x = u * SW * pose.s;
  let y = v * SH * pose.s;
  let z = 0;
  const rz = rad(pose.rz);
  [x, y] = [
    x * Math.cos(rz) - y * Math.sin(rz),
    x * Math.sin(rz) + y * Math.cos(rz),
  ];
  const ry = rad(pose.ry);
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  const rx = rad(pose.rx);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  const depth = PERSPECTIVE / (PERSPECTIVE - z);
  return { x: x * depth, y: y * depth };
}
/**
 * Sheet centre lying on the desk: where the middle of its right edge meets
 * her pinch when her hand is all the way down.
 */
const DESK = (() => {
  const pinch = carry(GRIP, [
    { pivot: READER_WRIST, angle: REACH.wrist },
    { pivot: READER_ELBOW, angle: REACH.elbow },
  ]);
  const edge = reachOf(LYING, 0.5, 0);
  return { x: pinch.x - edge.x, y: pinch.y - edge.y };
})();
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
  const limbs = { boy: pick("limbs-boy"), reader: pick("limbs-reader") };
  const armStudent = pick("arm-student");
  const forearmStudent = pick("forearm-student");
  const armReader = pick("arm-hr");
  const handReader = pick("hand-hr");
  const reachShadow = pick("reach-shadow");
  const shadow = pick("shadow");
  const wash = pick("wash");
  const sideCard = pick("sidecard");
  const flow = pick("flow");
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
          lerp(0, LYING.rx, easeInOut(seg(raw, 0.58, 1))) +
          Math.sin(raw * Math.PI * 2.6) * 10 * drift,
        ry: Math.sin(raw * Math.PI * 1.7) * 22 * drift,
        rz: lerp(0, LYING.rz, t) + Math.sin(raw * Math.PI * 2.2) * 11 * drift,
        alt: Math.sin(clamp(raw / 0.9) * Math.PI) * 58,
        loose: Math.min(seg(raw, 0, 0.12), 1 - seg(raw, 0.8, 1)),
      };
    }

    // On the desk it lies still. What happens next is in her hands: see render().
    return { ...DESK, ...LYING, alt: 0, loose: 0 };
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
  const boy = {
    shoulder: joint(),
    elbow: joint(),
    thumb: joint(),
    head: joint(),
  };
  const reader = {
    elbow: joint(),
    wrist: joint(),
    thumb: joint(),
    head: joint(),
  };
  // The cut-out arms only take over once every part of them has loaded.
  const rigged = { boy: false, reader: false };
  // Each of them blinks in their own time, and at moments in the story.
  const blinks = {
    boy: { at: -10, next: 1.6 },
    reader: { at: -10, next: 2.4 },
  };
  const blinkOf = (who: "boy" | "reader") => {
    const one = blinks[who];
    if (clock > one.next) {
      one.at = clock;
      // Now and then two in a row.
      one.next = clock + (Math.random() < 0.18 ? 0.34 : 2.4 + Math.random() * 3.8);
    }
    const t = clock - one.at;
    return t < 0 || t > 0.18 ? 0 : t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.12;
  };
  const blinkNow = (who: "boy" | "reader", after = 0) => {
    blinks[who].at = clock + after;
    blinks[who].next = clock + after + 2.6 + Math.random() * 3;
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
    // He breathes; a deeper breath just before he lets go.
    const boyBreath =
      -Math.sin(clock * 1.55) *
      (1.1 + 1.3 * Math.sin(clamp(liftBy / 0.4) * Math.PI));
    const readerBreath = -Math.sin(clock * 1.4 + 1.3);

    // His arm sinks with the weight of the page and follows it up as it leaves.
    // Then he lets it come down until his hand rests on the railing, and it
    // stays there until the news arrives, when he lifts it again to wave.
    const sink = Math.sin(clamp(liftBy / 0.42) * Math.PI) * 3.5;
    const follow =
      easeOut(seg(liftBy, 0.35, 0.85)) * 7 * (1 - seg(p, 0.05, 0.085));
    const lowered = rigged.boy ? easeInOut(seg(p, 0.068, 0.15)) : 0;
    const sinceWave = clock - waved;
    const waving =
      lowered * clamp(sinceWave / 0.4) * (1 - clamp((sinceWave - 2.7) / 0.9));
    const hey = bump(greeted.boy, 0.9);
    ease(
      boy.shoulder,
      rigged.boy
        ? sink -
            follow +
            lowered * lerp(60, -16, waving) -
            hey * lerp(5, 10, lowered) * (1 - waving)
        : 0,
      seconds,
    );
    ease(
      boy.elbow,
      -lowered *
        (lerp(32, 72, waving) +
          Math.sin(sinceWave * 9.5) * 22 * waving +
          hey * 30 * (1 - waving)),
      seconds,
    );
    // His thumb presses the page to his fingers until it goes.
    ease(boy.thumb, 5 * (1 - easeOut(seg(liftBy, 0.2, 0.55))), seconds);
    // Before he lets go, the hand holding the page is not quite steady.
    const boyShoulder =
      boy.shoulder.value +
      (rigged.boy && p < BEATS.lift[0]
        ? Math.sin(clock * 7.1) * 0.3 + Math.sin(clock * 11.7 + 1) * 0.18
        : 0);

    // Her open hand waits, comes down to the desk and slides under the page,
    // her thumb closes on it, and she brings it up to read.
    const reachDown = easeInOut(seg(p, BEATS.pick[0], 0.771));
    const liftUp = easeInOut(seg(p, 0.778, BEATS.pick[1] + 0.003));
    const knock = bump(nodded, 0.45);
    // She reads down the page, and each mark she makes comes with a small nod.
    const reading = seg(p, BEATS.read[0], BEATS.read[1]);
    const marks = Math.floor(reading * 3 + 0.001);
    if (marks > marksSeen) ticked = clock;
    marksSeen = marks;
    const decided = seg(p, BEATS.hit + 0.012, BEATS.hit + 0.03);
    const hello = bump(greeted.reader, 0.8);
    const sway = Math.sin(clock * 0.8) * 1.1;
    if (rigged.reader) {
      ease(
        reader.elbow,
        lerp(-9 + sway + hello * 7, REACH.elbow, reachDown) * (1 - liftUp) +
          // Once she has decided she lifts the page a little and looks up.
          (hello * 3 - knock * 2 + decided * 2.5 + sway * 0.4 * (1 - reading)) *
            liftUp,
        seconds,
      );
      ease(
        reader.wrist,
        lerp(-5 + hello * 9, REACH.wrist, reachDown) * (1 - liftUp) +
          // Reading, she tips the page a little towards herself.
          (hello * 5 + 2.5 * Math.sin(reading * Math.PI) - knock * 1.5) *
            liftUp,
        seconds,
      );
    } else {
      ease(reader.elbow, 0, seconds);
      ease(reader.wrist, 0, seconds);
    }
    // Her thumb is open until the page is under it, then closes on it.
    ease(reader.thumb, lerp(8, -3, seg(p, 0.771, 0.777)), seconds);
    const readerSteps = [
      { pivot: READER_WRIST, angle: reader.wrist.value },
      { pivot: READER_ELBOW, angle: reader.elbow.value },
    ];

    // What is in a hand goes where the hand goes.
    const boyHolds = 1 - seg(p, BEATS.lift[0], 0.04);
    if (boyHolds > 0) {
      const turnBy = (boy.elbow.value + boyShoulder) * boyHolds;
      Object.assign(
        pose,
        carry(pose, [
          { pivot: BOY_ELBOW, angle: boy.elbow.value * boyHolds },
          { pivot: BOY_SHOULDER, angle: boyShoulder * boyHolds },
        ]),
      );
      pose.rz += turnBy;
      pose.y += boyBreath * boyHolds;
    }
    // In her hand the page is pinched by its right edge: it lies flat while
    // her hand is on the desk and stands up as she raises it, and the pinch
    // slides down to the corner she reads it by.
    const taken = rigged.reader
      ? seg(p, 0.772, 0.777)
      : easeInOut(seg(p, BEATS.pick[0], 0.79));
    if (taken > 0) {
      const up = rigged.reader
        ? 1 - clamp((-reader.elbow.value - 4) / (-REACH.elbow - 4))
        : easeInOut(seg(p, 0.76, BEATS.pick[1]));
      const pinch = carry(GRIP, readerSteps);
      // A small jolt when the stamp lands.
      const thud = Math.sin(seg(p, BEATS.hit, BEATS.hit + 0.014) * Math.PI);
      const held = {
        s: lerp(LYING.s, readScale, easeInOut(up)),
        rx: lerp(LYING.rx, 0, easeOut(up)),
        ry: Math.sin(up * Math.PI) * 9,
        rz:
          lerp(LYING.rz, HELD.rz + reader.wrist.value + reader.elbow.value, up) -
          thud * 0.7,
        alt: lerp(0, 26, up),
        loose: 0.04 + Math.sin(up * Math.PI) * 0.1,
        hang: 4 * up,
      };
      const edge = reachOf(held, 0.5, 0.5 * easeInOut(up));
      const to = { x: pinch.x - edge.x, y: pinch.y - edge.y + thud * 1.8 };
      pose.x = lerp(pose.x, to.x, taken);
      pose.y = lerp(pose.y, to.y, taken);
      pose.s = lerp(pose.s, held.s, taken);
      pose.rx = lerp(pose.rx, held.rx, taken);
      pose.ry = lerp(pose.ry, held.ry, taken);
      pose.rz = lerp(pose.rz, held.rz, taken);
      pose.alt = lerp(pose.alt, held.alt, taken);
      pose.loose = lerp(pose.loose, held.loose, taken);
      pose.hang = held.hang * taken;
    }

    ease(
      boy.head,
      lookAt(BOY_HEAD, 1, p > 0.045 && p < 0.2 ? pose : null) - hey * 1.5,
      seconds,
    );
    // ---- Faces ----
    // A pointer close by draws a glance.
    const glance = (head: Point) => {
      if (!pointer || clock >= pointer.until) return { x: 0, y: 0 };
      const to = toWorld(pointer, cam);
      const far = Math.hypot(to.x - head.x, to.y - head.y) || 1;
      const pull = clamp(1.4 - far / 260) * 0.8;
      return { x: ((to.x - head.x) / far) * pull, y: ((to.y - head.y) / far) * pull };
    };
    const boyGlance = glance(BOY_HEAD);
    const readerGlance = glance(READER_HEAD);
    // He shuts his eyes for the breath before he lets go, then watches it leave.
    const breathIn = Math.sin(clamp(liftBy / 0.36) * Math.PI);
    const watching = seg(p, 0.03, 0.06) * (1 - seg(p, 0.15, 0.2));
    const boyFace = {
      lid: Math.max(blinkOf("boy"), breathIn * 0.92),
      eye: {
        x: 0.5 * watching + boyGlance.x * (1 - watching),
        y: -0.9 * watching + boyGlance.y * (1 - watching),
      },
      brow: hey * 1.2 + waving * 1.6 - breathIn * 0.6,
      smile: waving * 1.3 + lowered * 0.5 * (1 - waving) + hey * 0.5,
    };
    // Her eyes go down to the page on the desk, come up with it, then move
    // along each line as she reads. A mark lifts her brows; the decision
    // brings the smile.
    const eyesDown = rigged.reader
      ? easeInOut(seg(p, 0.705, 0.74)) * (1 - easeInOut(seg(p, 0.779, 0.802)))
      : 0;
    const atPage = seg(p, 0.812, 0.822) * (1 - seg(p, 0.884, 0.896));
    const line = (clock * 1.15) % 1;
    const along = line / 0.82;
    const across =
      line < 0.82
        ? (Math.floor(along * 4) +
            easeInOut(clamp((((along * 4) % 1) - 0.7) / 0.3))) /
          4
        : 1 - easeInOut((line - 0.82) / 0.18);
    const noticed = bump(ticked, 0.5);
    // Waiting, the fingers of her other hand drum on the desk: two taps, a pause.
    const beat = clock % 2.9;
    const tap = (from: number) => Math.sin(clamp((beat - from) / 0.17) * Math.PI);
    const drumming =
      (tap(0.2) + tap(0.44)) *
      (seg(p, 0.62, 0.68) * (1 - seg(p, 0.74, 0.75)) + atPage * 0.45 * (beat < 0.4 ? 1 : 0));
    const readerFace = {
      lid: Math.max(
        blinkOf("reader"),
        eyesDown * 0.6 + atPage * lerp(0.05, 0.2, reading),
      ),
      eye: {
        x:
          -0.35 * eyesDown +
          lerp(-0.75, 0.75, across) * atPage +
          readerGlance.x * (1 - eyesDown) * (1 - atPage),
        y:
          1.25 * eyesDown +
          lerp(-0.45, 0.55, reading) * atPage +
          readerGlance.y * (1 - eyesDown) * (1 - atPage),
      },
      brow: noticed * 1.1 + decided * 1.9 + hello * 1.2 - eyesDown * 0.5,
      smile: decided * 1.7 + noticed * 0.5 + hello * 0.7,
    };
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
        bump(ticked, 0.38) * 1.7 -
        eyesDown * 3,
      seconds,
    );
    const seen = (rig: Rig) =>
      (rig.rect[1] + rig.rect[3]) * cam.z + cam.ty > 0 &&
      rig.rect[1] * cam.z + cam.ty < sh;
    const boySeen = seen(BOY);
    const readerSeen = seen(READER);
    castSeen = boySeen || readerSeen;
    if (boySeen)
      puppets.boy?.draw(
        [
          boyFace.eye,
          { y: -boyFace.brow },
          // He faces right, so the corner of his mouth goes back and up.
          { x: -0.8 * boyFace.smile, y: -boyFace.smile },
          { angle: boy.head.value },
          { y: boyBreath },
        ],
        [boyFace.lid],
      );
    if (readerSeen)
      puppets.reader?.draw(
        [
          { angle: drumming * 4.5 },
          readerFace.eye,
          { x: readerFace.eye.x * 0.8, y: readerFace.eye.y * 0.8 },
          { y: -readerFace.brow },
          { y: -readerFace.brow * 0.8 },
          // She faces left: her smile lifts the corner on our side.
          { x: 0.8 * readerFace.smile, y: -readerFace.smile },
          { angle: reader.head.value },
          { y: readerBreath },
        ],
        [readerFace.lid, readerFace.lid],
      );
    // The cut-out arms turn about their joints; his rides on his breath.
    const turn = (angle: number) => "rotate(" + angle.toFixed(2) + "deg)";
    put(
      armStudent,
      "transform",
      "translate3d(0," + (boyBreath * z0).toFixed(2) + "px,0) " + turn(boyShoulder),
    );
    put(forearmStudent, "transform", turn(boy.elbow.value));
    put(armReader, "transform", turn(reader.elbow.value));
    put(handReader, "transform", turn(reader.wrist.value));
    if (reachShadow) {
      // A soft shadow where her hand comes down on the desk.
      const palm = carry({ x: 592, y: 1229 }, readerSteps);
      const low = clamp((-reader.elbow.value - 34) / 30);
      put(reachShadow, "opacity", (low * 0.5).toFixed(3));
      put(
        reachShadow,
        "transform",
        "translate3d(" +
          (palm.x * z0).toFixed(1) +
          "px," +
          ((palm.y + 7) * z0).toFixed(1) +
          "px,0) translate(-50%,-50%)",
      );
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
        "translate3d(0," +
          (boyBreath * z0).toFixed(2) +
          "px,0) " +
          about(BOY_THUMB_AT, BOY_SHOULDER, boyShoulder) +
          " " +
          about(BOY_THUMB_AT, BOY_ELBOW, boy.elbow.value) +
          " " +
          about(BOY_THUMB_AT, BOY_THUMB, boy.thumb.value),
      );
      put(thumbReader, "opacity", seg(p, 0.7715, 0.7755).toFixed(3));
      put(
        thumbReader,
        "transform",
        about(READER_THUMB_AT, READER_ELBOW, reader.elbow.value) +
          " " +
          about(READER_THUMB_AT, READER_WRIST, reader.wrist.value) +
          " " +
          about(READER_THUMB_AT, READER_THUMB, reader.thumb.value),
      );
    }
    if (shadow) {
      const landed = seg(p, 0.66, BEATS.descent[1]);
      put(
        shadow,
        "opacity",
        (landed * (1 - seg(p, 0.777, 0.79)) * 0.55).toFixed(3),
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
      blinkNow("reader", 0.03);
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
  // The arms' parts: show them, and let the arms move, once all have arrived.
  const parts = (who: "boy" | "reader") =>
    Array.from(limbs[who]?.querySelectorAll("img") ?? []);
  function rigCheck() {
    for (const who of ["boy", "reader"] as const) {
      const group = limbs[who];
      const images = parts(who);
      if (!group || rigged[who] || !images.length) continue;
      if (images.every((image) => image.complete && image.naturalWidth > 0)) {
        rigged[who] = true;
        flag(group, "data-on", "");
        wake();
      }
    }
  }
  const lazyParts = [...parts("boy"), ...parts("reader"), thumbReader].filter(
    (node): node is HTMLImageElement => node instanceof HTMLImageElement,
  );
  for (const image of lazyParts) image.addEventListener("load", rigCheck);
  // Her parts are far down the page: fetch them once the first screen is settled.
  const fetchParts = window.setTimeout(() => {
    for (const image of lazyParts) image.loading = "eager";
  }, 1200);
  rigCheck();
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
    window.clearTimeout(fetchParts);
    for (const image of lazyParts) image.removeEventListener("load", rigCheck);
    for (const group of Object.values(limbs)) group?.removeAttribute("data-on");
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
