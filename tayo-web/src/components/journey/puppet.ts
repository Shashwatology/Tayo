/**
 * A small puppet warp for a still picture.
 *
 * A patch of the artwork is redrawn on a canvas with a few soft "bones". Each
 * bone carries the pixels inside its capsule around a pivot and fades to
 * nothing at the capsule's edge, so a head can tilt, a brow can lift or an
 * eye can glance a pixel or two without the figure being cut out of the
 * picture. Eyes can also close: a lid of the skin just under the eye comes
 * down over it. Where nothing moves, the patch is identical to the image
 * underneath it, and if WebGL is missing the canvas simply stays empty and
 * that image shows through.
 *
 * All positions are in artwork pixels (the 1024 × 1536 "world").
 */

export type Bone = {
  /** The capsule runs from a to b. */
  a: [number, number];
  b: [number, number];
  /** Radius at a and at b: everything inside is carried fully. */
  ra: number;
  rb: number;
  /** How far beyond the radius the pull fades out. */
  feather: number;
  pivot: [number, number];
};

/** Clockwise turn in degrees and a shift in artwork pixels. */
export type Move = { angle?: number; x?: number; y?: number };

export type Eye = {
  at: [number, number];
  /** Half the eye's width and height. */
  rx: number;
  ry: number;
  /** How far below the eye's centre the lid takes its colour from. */
  skin: number;
  /** How much darker than that skin the lid is: 1 is the same. */
  tone: number;
};

export type Rig = {
  /** The patch that is redrawn: left, top, width, height. */
  rect: [number, number, number, number];
  /** In the order they act on the figure: features before the head, the head before the body. */
  bones: Bone[];
  eyes?: Eye[];
};

export type Puppet = {
  /** Take the patch from an image that shows the whole artwork. */
  load(image: HTMLImageElement): void;
  /** Canvas pixels per artwork pixel. */
  resize(scale: number): void;
  /** `lids` says how far each eye is closed, 0 to 1. */
  draw(moves: Move[], lids?: number[]): void;
  dispose(): void;
};

const MAX_BONES = 8;
const MAX_EYES = 2;

const VERTEX = `
attribute vec2 aPos;
uniform vec2 uSize;
varying vec2 vAt;
void main() {
  vAt = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5) * uSize;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Each pixel asks where it came from: the moves are undone last to first.
const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vAt;
uniform sampler2D uTex;
uniform vec2 uSize;
uniform vec4 uSeg[${MAX_BONES}];
uniform vec3 uShape[${MAX_BONES}];
uniform vec2 uPivot[${MAX_BONES}];
uniform vec3 uMove[${MAX_BONES}];
uniform vec4 uEye[${MAX_EYES}];
uniform vec3 uLid[${MAX_EYES}];
float pull(vec2 p, vec4 seg, vec3 shape) {
  vec2 ab = seg.zw - seg.xy;
  float h = clamp(dot(p - seg.xy, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  float d = distance(p, seg.xy + ab * h);
  float r = mix(shape.x, shape.y, h);
  return 1.0 - smoothstep(r, r + shape.z, d);
}
void main() {
  vec2 s = vAt;
  for (int i = 0; i < ${MAX_BONES}; i++) {
    float w = pull(s, uSeg[i], uShape[i]);
    float a = -uMove[i].x * w;
    vec2 d = s - uPivot[i];
    float c = cos(a);
    float n = sin(a);
    s = uPivot[i] + vec2(d.x * c - d.y * n, d.x * n + d.y * c) - uMove[i].yz * w;
  }
  vec3 colour = texture2D(uTex, s / uSize).rgb;
  for (int i = 0; i < ${MAX_EYES}; i++) {
    float shut = uLid[i].x;
    if (shut > 0.004) {
      vec2 q = (s - uEye[i].xy) / uEye[i].zw;
      float inside = 1.0 - smoothstep(0.72, 1.1, length(q));
      // The lid comes down from the top of the eye, with the lashes on its
      // edge. Shut, the lashes rest a little above the lower lid.
      float lidEdge = mix(-1.05, 0.62, shut);
      float lid = inside * (1.0 - smoothstep(lidEdge - 0.2, lidEdge + 0.2, q.y));
      vec3 skin = texture2D(uTex, vec2(s.x, uEye[i].y + uLid[i].y) / uSize).rgb;
      // Darker under the brow, lighter where the lid bulges over the eye.
      colour = mix(colour, skin * uLid[i].z * (0.94 + 0.08 * q.y), lid);
      float lash = inside * (1.0 - smoothstep(0.0, 0.34, abs(q.y - lidEdge))) * smoothstep(0.04, 0.24, shut);
      colour = mix(colour, colour * 0.36, lash * 0.78);
    }
  }
  vec2 e = min(vAt, uSize - vAt);
  float edge = smoothstep(0.0, 9.0, min(e.x, e.y));
  gl_FragColor = vec4(colour * edge, edge);
}`;

export function createPuppet(
  canvas: HTMLCanvasElement,
  rig: Rig,
  onReady?: () => void,
): Puppet | null {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true });
  if (!gl || gl.isContextLost()) return null;
  // If the browser takes the context away, step aside and let the picture show.
  const onLost = () => {
    canvas.style.visibility = "hidden";
  };
  canvas.style.visibility = "";
  canvas.addEventListener("webglcontextlost", onLost);

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const [left, top, width, height] = rig.rect;
  const count = Math.min(rig.bones.length, MAX_BONES);
  // The shader undoes the moves, so it reads the bones last to first.
  const order = rig.bones.slice(0, count).reverse();
  const seg = new Float32Array(MAX_BONES * 4);
  const shape = new Float32Array(MAX_BONES * 3);
  const pivot = new Float32Array(MAX_BONES * 2);
  const move = new Float32Array(MAX_BONES * 3);
  for (let i = 0; i < MAX_BONES; i++) {
    const bone = order[i];
    // A bone that is not there has no reach.
    shape.set(bone ? [bone.ra, bone.rb, bone.feather] : [-2, -2, 1], i * 3);
    if (!bone) continue;
    seg.set(
      [bone.a[0] - left, bone.a[1] - top, bone.b[0] - left, bone.b[1] - top],
      i * 4,
    );
    pivot.set([bone.pivot[0] - left, bone.pivot[1] - top], i * 2);
  }
  gl.uniform2f(gl.getUniformLocation(program, "uSize"), width, height);
  gl.uniform4fv(gl.getUniformLocation(program, "uSeg"), seg);
  gl.uniform3fv(gl.getUniformLocation(program, "uShape"), shape);
  gl.uniform2fv(gl.getUniformLocation(program, "uPivot"), pivot);
  const moveAt = gl.getUniformLocation(program, "uMove");
  const eyes = (rig.eyes ?? []).slice(0, MAX_EYES);
  const eye = new Float32Array(MAX_EYES * 4);
  const lid = new Float32Array(MAX_EYES * 3);
  for (let i = 0; i < MAX_EYES; i++) {
    const one = eyes[i];
    // An eye that is not there is far outside the patch.
    eye.set(one ? [one.at[0] - left, one.at[1] - top, one.rx, one.ry] : [-99, -99, 1, 1], i * 4);
    lid[i * 3 + 1] = one?.skin ?? 0;
    lid[i * 3 + 2] = one?.tone ?? 1;
  }
  gl.uniform4fv(gl.getUniformLocation(program, "uEye"), eye);
  const lidAt = gl.getUniformLocation(program, "uLid");

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let loaded = "";
  let wanted = "";
  let drawn = "";
  let gone = false;

  return {
    load(image) {
      const source = image.currentSrc || image.src;
      if (!source || source === loaded || source === wanted) return;
      wanted = source;
      // Read the file the page is already showing through a plain image: a
      // responsive <img> reports a size scaled by its `sizes`, not its pixels.
      const copy = new Image();
      copy.decoding = "async";
      copy.onload = () => {
        if (gone || wanted !== source || !copy.naturalWidth) return;
        // Copy the patch at the picture's own resolution, so it is no softer than the picture.
        const per = copy.naturalWidth / 1024;
        const patch = document.createElement("canvas");
        patch.width = Math.max(1, Math.round(width * per));
        patch.height = Math.max(1, Math.round(height * per));
        const context = patch.getContext("2d");
        if (!context) return;
        context.drawImage(
          copy,
          left * per,
          top * per,
          width * per,
          height * per,
          0,
          0,
          patch.width,
          patch.height,
        );
        try {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            patch,
          );
        } catch {
          return;
        }
        loaded = source;
        drawn = "";
        onReady?.();
      };
      copy.src = source;
    },
    resize(scale) {
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      drawn = "";
    },
    draw(moves, lids) {
      if (!loaded) return;
      for (let i = 0; i < MAX_BONES; i++) {
        // Same reversal as the bones.
        const step = i < count ? moves[count - 1 - i] : undefined;
        move[i * 3] = (((step?.angle ?? 0) * Math.PI) / 180) || 0;
        move[i * 3 + 1] = step?.x ?? 0;
        move[i * 3 + 2] = step?.y ?? 0;
      }
      for (let i = 0; i < MAX_EYES; i++)
        lid[i * 3] = i < eyes.length ? Math.min(1, Math.max(0, lids?.[i] ?? 0)) : 0;
      const key =
        Array.from(move, (value) => value.toFixed(4)).join(",") +
        "|" +
        Array.from(lid, (value) => value.toFixed(3)).join(",");
      if (key === drawn) return;
      drawn = key;
      gl.uniform3fv(moveAt, move);
      gl.uniform3fv(lidAt, lid);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gone = true;
      // The context is left alive: the same canvas may be given a new puppet.
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.deleteTexture(texture);
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
    },
  };
}

/** Where a point on the figure ends up once the given bones have moved, in the order they act. */
export function carry(
  point: { x: number; y: number },
  steps: { pivot: [number, number]; angle: number }[],
) {
  let { x, y } = point;
  for (const step of steps) {
    const turn = (step.angle * Math.PI) / 180;
    const dx = x - step.pivot[0];
    const dy = y - step.pivot[1];
    x = step.pivot[0] + dx * Math.cos(turn) - dy * Math.sin(turn);
    y = step.pivot[1] + dx * Math.sin(turn) + dy * Math.cos(turn);
  }
  return { x, y };
}
