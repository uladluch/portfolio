/*
 * The belt: a row of works sliding through a phone that stands still.
 * Scrolling moves the belt, never the page, and it always comes to rest with
 * one work filling the phone's width.
 *
 * Everything on the belt is drawn by one fragment shader. The belt lies behind
 * a sheet of glass that is flat over the phone and curves towards the left and
 * right rims of the window. For each pixel a ray enters the glass, turns by
 * Snell's law and lands somewhere on the flat belt; what is there, a cover or
 * the page, is what the pixel shows. The ray is traced once per wavelength,
 * each with its own refractive index, so the coloured fringes are dispersion
 * and nothing is painted on top.
 */
import type { Work } from './works'

const COVER = [828, 1300] as const; // px a cover is kept at; the shape of the work in the phone

// Tune live from the console: Scene.look.ior = 1.7
const LOOK = {
  fan: 1.085,       // height of the belt at the rim, in window heights, at least
  curve: 2.1,       // how late the bend sets in; higher keeps the middle flat for longer
  maxPull: 0.75,    // most sideways stretch at the rim, as a fraction of the bent zone
  ior: 1.5,         // refractive index of the glass, for green light
  dispersion: 0.07, // how far the index of red and of blue is from that. Window glass has
                    // about 0.005. Positive bends red the most, for a blue outer fringe;
                    // real glass bends blue the most, which is a negative value here
  depth: 1.2,       // from the face of the glass to the belt, in window heights
  frost: 0.05,      // roughness of the glass at the rim: its blur, in window heights
  aside: 1,         // opacity of the works beside the phone; below 1 dims them
  corner: 0.094,    // corner radius of a work, in its widths; 34 pt in the phone
  glow: 0.85        // strength of the blurred shadow under the work in the phone
};

const GAP = 0.177;        // space between works, in work widths

// Every scroll gesture moves the belt by exactly one work. The centred work
// holds: it gives a little under the finger, then lets go all at once.
// Tune live from the console: Scene.feel.push = 90
const FEEL = {
  push: 60,       // px of scrolling it takes to let go of the centred work
  give: 0.07,     // how far it gives before that, in works
  hold: 320,      // ms a work that has just arrived cannot be scrolled away
  swipe: 0.16,    // share of a step a drag needs to change the work
  stiffness: 11   // of the critically damped spring that carries the belt
};
const PAUSE = 90;     // ms without wheel events that end a gesture's momentum
const LET_GO = 350;   // ms without wheel events before a half-made push is forgotten
const TAP = 6;        // px a press may move and still be a tap
const COAST = 450;    // ms; momentum fades faster than this, a hand does not

const VERT = `#version 300 es
  in vec2 corner;
  void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const frag = (count: number) => `#version 300 es
  precision highp float;
  precision highp sampler2DArray;

  const int WORKS = ${count};

  uniform vec2  uSize;           // window, css px
  uniform float uDpr;
  uniform float uPos;            // which work is centred; fractional while moving
  uniform vec2  uCard;           // width and height of a work, css px
  uniform float uRise;           // how far its centre is above the window's, css px
  uniform float uPitch;          // distance between two works, css px
  uniform float uFlat;           // half width of the undistorted middle, css px
  uniform float uFan;            // vertical magnification at the rim
  uniform float uPull;           // sideways pull at the rim, css px
  uniform float uPullCurve;      // its exponent; above 1, so the pull starts from nothing
  uniform float uCurve;
  uniform int   uBands;          // wavelengths traced per pixel
  uniform float uIor;
  uniform float uDispersion;
  uniform float uDepth;          // css px
  uniform float uFrost;          // css px
  uniform vec2  uPhone;          // half width of the phone's screen and of the phone, css px
  uniform float uAside;
  uniform float uCorner;         // css px
  uniform float uGlow;
  uniform vec3  uBg;
  uniform sampler2DArray uCovers;

  out vec4 outColor;

  float rim(vec2 p) { return max(abs(p.x) - uFlat, 0.0) / max(uSize.x * 0.5 - uFlat, 1.0); }

  // The glass is ground so that green light from p lands where the layout wants
  // it. This is its surface normal at p: Snell's law solved for the angle of the
  // surface, given the angle the ray has to turn by.
  vec3 surface(vec2 p) {
    float t = rim(p);
    vec2 shift = vec2(sign(p.x) * uPull * pow(t, uPullCurve), p.y * (1.0 - 1.0 / uFan) * pow(t, uCurve));
    float far = length(shift);
    if (far < 1e-4) return vec3(0.0, 0.0, 1.0);
    float turn = atan(far / uDepth);
    float slope = uIor * sin(turn) / (uIor * cos(turn) - 1.0);
    return normalize(vec3(shift / far * slope, 1.0));
  }

  // Where on the belt the ray through p lands, in glass of this index.
  vec2 trace(vec2 p, vec3 normal, float ior) {
    vec3 ray = refract(vec3(0.0, 0.0, -1.0), normal, 1.0 / ior);
    return p + ray.xy / -ray.z * uDepth;
  }

  // A cover at uv, averaged over about texels of it. Four taps hide the grid
  // of the smaller mip levels.
  vec3 cover(int index, vec2 uv, float texels) {
    float layer = float(((index % WORKS) + WORKS) % WORKS);
    float lod = log2(max(texels, 1.0));
    if (lod < 0.5) return textureLod(uCovers, vec3(uv, layer), lod).rgb;
    vec2 o = texels * 0.5 / vec2(textureSize(uCovers, 0).xy);
    return 0.25 * (textureLod(uCovers, vec3(uv + o * vec2( 0.4,  1.0), layer), lod).rgb
                 + textureLod(uCovers, vec3(uv + o * vec2(-1.0,  0.4), layer), lod).rgb
                 + textureLod(uCovers, vec3(uv + o * vec2(-0.4, -1.0), layer), lod).rgb
                 + textureLod(uCovers, vec3(uv + o * vec2( 1.0, -0.4), layer), lod).rgb);
  }

  // Signed distance to a box with continuous corners, as on Apple's hardware:
  // they start 1.5 radii from the corner and pass through where a circle would.
  float box(vec2 fromEdge, float corner) {
    vec2 d = fromEdge + corner;
    vec2 c = pow(max(d, 0.0), vec2(3.2));
    return pow(c.x + c.y, 1.0 / 3.2) + min(max(d.x, d.y), 0.0) - corner;
  }

  // The shadow of the work in the phone: the cover itself, blurred, a little
  // smaller and lower. It fades as the work leaves the centre.
  vec4 glow(vec2 p) {
    float along = p.x / uPitch + uPos;
    float index = floor(along + 0.5);
    float unit = uCard.x / 361.0; // one iOS point
    vec2 local = vec2((along - index) * uPitch, p.y - uRise + 18.0 * unit);
    vec2 size = uCard * 0.5 - vec2(10.0, 8.0) * unit;
    float share = 1.0 - smoothstep(-24.0 * unit, 24.0 * unit, box(abs(local) - size, uCorner * 1.5));
    share *= uGlow * max(1.0 - 2.0 * abs(index - uPos), 0.0) * (1.0 - smoothstep(uPhone.x * 0.96, uPhone.x, abs(p.x)));
    if (share <= 0.0) return vec4(0.0);
    vec2 uv = clamp(vec2(0.5) + local / uCard * vec2(1.0, -1.0), 0.04, 0.96);
    return vec4(cover(int(index), uv, float(textureSize(uCovers, 0).x) * 0.12), 1.0) * share;
  }

  // The flat belt at src. toBelt maps a step on the screen to one on the belt,
  // so edges are equally soft on the screen however the glass stretches them.
  vec4 belt(vec2 src, mat2 toBelt, float blur) {
    float soft = max(blur, 0.6);
    float corner = max(uCorner * 1.5, soft); // any less and a soft corner shows its diagonal
    float along = src.x / uPitch + uPos;
    int nearest = int(floor(along + 0.5));
    float grain = float(textureSize(uCovers, 0).x) / uCard.x; // texels per belt px
    float texels = grain * max(blur, 1.0 / uDpr) * sqrt(abs(determinant(toBelt)));

    // Screen px per belt px, across an upright edge and across a level one.
    vec2 toScreen = 1.0 / max(vec2(length(vec2(toBelt[0].x, toBelt[1].x)), length(vec2(toBelt[0].y, toBelt[1].y))), 0.05);

    vec4 sum = vec4(0.0);
    for (int i = -1; i <= 1; i++) {
      int index = nearest + i;
      vec2 local = vec2((along - float(index)) * uPitch, src.y - uRise);
      float dist = box((abs(local) - uCard * 0.5) * toScreen, corner);
      float share = 1.0 - smoothstep(-soft, soft, dist);
      if (share > 0.0) sum += vec4(cover(index, vec2(0.5, 0.5) + local / uCard * vec2(1.0, -1.0), texels), 1.0) * share;
    }
    return sum / max(sum.a, 1.0);
  }

  void main() {
    vec2 p = gl_FragCoord.xy / uDpr - uSize * 0.5;
    if (abs(p.x) <= uFlat) {
      vec4 b = belt(p, mat2(1.0), 0.0);
      b += glow(p) * (1.0 - b.a);
      // The works dim behind the phone's frame, so the change is never seen.
      outColor = b * mix(1.0, uAside, smoothstep(uPhone.x, uPhone.y, abs(p.x)));
      return;
    }

    vec3 normal = surface(p);
    vec2 mid = trace(p, normal, uIor);
    vec2 px = p + vec2(0.5, 0.0), py = p + vec2(0.0, 0.5);
    mat2 toBelt = mat2(trace(px, surface(px), uIor) - mid, trace(py, surface(py), uIor) - mid) * 2.0;
    float t = rim(p);
    float blur = uFrost * t * t;

    vec3 light = vec3(0.0), total = vec3(0.0);
    float seen = 0.0;
    for (int i = 0; i < uBands; i++) {
      float s = float(i) / float(uBands - 1) * 2.0 - 1.0; // -1 blue, 1 red
      vec4 b = belt(trace(p, normal, uIor + s * uDispersion), toBelt, blur);
      // How much red, green and blue there is in this wavelength.
      vec3 d = vec3(s) - vec3(0.7, 0.0, -0.7);
      vec3 w = exp(-4.0 * d * d);
      light += w * (b.rgb + uBg * (1.0 - b.a));
      total += w;
      seen += b.a / float(uBands);
    }
    vec3 color = light / total;

    // Dither, so long soft ramps do not band.
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    color += grain / 255.0;

    // Colour already includes the page behind it. Fade the layer in over the
    // first few pixels of cover so untouched page stays untouched.
    float alpha = smoothstep(0.0, 0.02, seen);
    outColor = vec4(clamp(color, 0.0, 1.0) * alpha, alpha) * uAside;
  }`;

type Belt = {
  scene: HTMLElement
  canvas: HTMLCanvasElement
  grip: HTMLElement  // the work in the phone: its place and size, and what a mouse can drag
  bezel: HTMLElement
  works: Work[]      // in belt order; the belt loops
  onSettle: (index: number) => void
  onOpen: (index: number) => void
}

/** Starts the belt, and returns what stops it. */
export function startBelt({ scene, canvas, grip, bezel, works, onSettle, onOpen }: Belt) {
  // Null where there is no WebGL 2, which is checked once, at the start.
  // The drawing is kept for the glass, which reads what is behind it.
  const gl = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true
  }) as WebGL2RenderingContext;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const life = new AbortController(); // ends every listener
  const { signal } = life;
  const images: (HTMLImageElement | undefined)[] = [];

  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };

  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const background = rgb(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());

  let uniforms: Record<string, WebGLUniformLocation | null>;

  /* -------------------------------------------------------------- covers */

  // One layer of the texture. Until its image has loaded it is the plain colour.
  const paint = document.createElement('canvas');
  [paint.width, paint.height] = COVER;
  const paintContext = paint.getContext('2d')!;

  const upload = (index: number) => {
    const { color } = works[index];
    const image = images[index];
    const [w, h] = COVER;
    paintContext.fillStyle = color;
    paintContext.fillRect(0, 0, w, h);
    if (image) { // fills the layer, cropped evenly, like object-fit: cover
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
      const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
      paintContext.imageSmoothingQuality = 'high';
      paintContext.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
    }
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, index, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, paint);
  };

  const setupCovers = () => {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(...COVER))) + 1, gl.RGBA8, COVER[0], COVER[1], works.length);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    works.forEach((_, index) => upload(index));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  };

  const loadCovers = () => works.forEach(async (work, index) => {
    const image = new Image();
    image.src = work.cover;
    try { await image.decode(); } catch { return; } // the colour stays
    if (signal.aborted) return;
    images[index] = image;
    if (draw === drawBelt && !gl.isContextLost()) {
      upload(index);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    wake();
  });

  const setup = () => {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, frag(works.length)));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'program');
    gl.useProgram(program);

    // A single triangle that covers the window.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    uniforms = new Proxy({} as Record<string, WebGLUniformLocation | null>, {
      get: (cache, name: string) => (name in cache ? cache[name] : (cache[name] = gl.getUniformLocation(program, name)))
    });
    gl.uniform3fv(uniforms.uBg, background);
    setupCovers();
  };

  /* ------------------------------------------------------------- drawing */

  const wrap = (index: number) => ((index % works.length) + works.length) % works.length;

  let pos = 0;       // where the belt is, in works
  let target = 0;    // where it is heading
  let velocity = 0;
  let pitch = 1;

  const drawBelt = () => {
    const w = scene.clientWidth, h = scene.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    gl.viewport(0, 0, pw, ph);

    // The work in the phone, as scene.css places it, sizes the whole belt.
    const card = grip.getBoundingClientRect();
    const side = card.width;
    const above = h / 2 - card.top, below = card.bottom - h / 2;
    const phoneHalf = bezel.offsetWidth / 2;
    pitch = side * (1 + GAP);

    // The bend starts just past the phone's edge, never on the phone itself.
    const flat = Math.max(phoneHalf * 1.03, Math.min(phoneHalf * 1.75, w * 0.3));
    const zone = Math.max(w / 2 - flat, 1);

    gl.uniform2f(uniforms.uSize, w, h);
    gl.uniform1f(uniforms.uDpr, dpr);
    gl.uniform1f(uniforms.uPos, pos);
    gl.uniform2f(uniforms.uCard, side, card.height);
    gl.uniform1f(uniforms.uRise, (above - below) / 2);
    gl.uniform1f(uniforms.uPitch, pitch);
    gl.uniform1f(uniforms.uFlat, flat);
    gl.uniform1f(uniforms.uFan, Math.max(1, LOOK.fan * h / 2 / Math.min(above, below)));
    // Pull so that, at rest, a neighbour's far edge lands on the rim and its
    // blur bleeds out of the window. The wider the window the longer the pull,
    // and the earlier it has to start for the belt never to fold over itself.
    const edge = side * (1.5 + GAP - 0.07);
    const pull = Math.min(LOOK.maxPull, Math.max(0.2, (w / 2 - edge) / zone));
    gl.uniform1f(uniforms.uPull, pull * zone);
    gl.uniform1f(uniforms.uPullCurve, Math.min(LOOK.curve, 0.9 / pull));
    gl.uniform1f(uniforms.uCurve, LOOK.curve);
    gl.uniform1i(uniforms.uBands, pos === target ? 16 : 8); // the eye cannot follow more in motion
    gl.uniform1f(uniforms.uIor, LOOK.ior);
    gl.uniform1f(uniforms.uDispersion, LOOK.dispersion);
    gl.uniform1f(uniforms.uDepth, LOOK.depth * h);
    gl.uniform2f(uniforms.uPhone, phoneHalf * 457 / 495, phoneHalf);
    gl.uniform1f(uniforms.uAside, LOOK.aside);
    gl.uniform1f(uniforms.uCorner, LOOK.corner * side);
    gl.uniform1f(uniforms.uGlow, LOOK.glow);
    gl.uniform1f(uniforms.uFrost, LOOK.frost * Math.min(h, zone * 2.9));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Without WebGL 2 there is no belt, only the current work in the phone.
  const drawFlat = () => {
    pitch = grip.offsetWidth * (1 + GAP);
    const index = wrap(Math.round(pos));
    const { color } = works[index];
    const image = images[index];
    grip.style.background = image ? `${color} url(${image.src}) center / cover` : color;
  };

  let draw = drawBelt;

  let frameId: number | null = null;
  let lastTime: number | null = null;

  const frame = (now: number) => {
    frameId = null;
    const dt = Math.min(0.05, lastTime === null ? 1 / 60 : (now - lastTime) / 1000);
    lastTime = now;

    if (calm.matches) {
      pos = target; velocity = 0;
    } else {
      // Exact step of a critically damped spring: no overshoot at any frame rate.
      const x = pos - target;
      const k = velocity + FEEL.stiffness * x;
      const decay = Math.exp(-FEEL.stiffness * dt);
      pos = target + (x + k * dt) * decay;
      velocity = (velocity - FEEL.stiffness * k * dt) * decay;
      if (Math.abs(pos - target) < 0.0002 && Math.abs(velocity) < 0.002) { pos = target; velocity = 0; }
    }

    draw();
    if (pos !== target) { wake(); return; }
    lastTime = null;
    // The glass bars mirror what is around them, and look again after a scroll.
    scene.dispatchEvent(new Event('scroll'));
  };

  const wake = () => { if (frameId === null) frameId = requestAnimationFrame(frame); };

  /* --------------------------------------------------------------- moving */

  let home = 0;      // the work the belt last settled on

  const settleOn = (index: number) => {
    target = home = index;
    onSettle(wrap(index));
    wake();
  };

  const windowIsOpen = () => document.querySelector('dialog[open]') !== null;

  const step = (direction: number) => settleOn(home + direction);

  /* A trackpad keeps sending events long after the fingers have left it. Those
     must not push the next work away, so once a gesture has moved the belt it
     is spent, and only a new push is heard: a pause, a change of direction, or
     scrolling that is stronger than fading momentum could be. */
  const wheel = { travel: 0, spent: false, level: 0, sign: 0, last: -Infinity, moved: -Infinity, timer: 0 };

  const endWheel = () => {
    clearTimeout(wheel.timer);
    wheel.travel = 0;
    wheel.spent = false;
    wheel.level = 0;
    wheel.sign = 0;
  };

  // On the window, so scrolling over the footer moves the belt too.
  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return; // pinch to zoom stays with the browser
    const covered = windowIsOpen(); // then the window scrolls, not the belt
    if (!covered) event.preventDefault();
    if (drag) return;

    const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? scene.clientHeight : 1;
    const px = unit * (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX);
    if (!px) return;

    const now = event.timeStamp;
    const size = Math.abs(px), sign = Math.sign(px);
    const quiet = now - wheel.last;
    wheel.last = now;

    // What is left of this gesture when the window closes must not move the belt.
    if (covered) {
      clearTimeout(wheel.timer);
      Object.assign(wheel, { travel: 0, spent: true, level: size, sign });
      if (target !== home) { target = home; wake(); } // a half-made push is dropped
      return;
    }

    if (wheel.spent ? quiet > PAUSE : quiet > LET_GO) endWheel();
    if (wheel.sign && sign !== wheel.sign && size > 2) endWheel();
    wheel.sign = wheel.sign || sign;

    if (wheel.spent) {
      wheel.level *= Math.exp(-quiet / COAST);
      const pushed = size > wheel.level * 1.4 + 4;
      if (pushed && now - wheel.moved > FEEL.hold) { wheel.spent = false; wheel.travel = 0; }
      else if (pushed && now - wheel.moved <= FEEL.hold) wheel.level = size;
    }

    clearTimeout(wheel.timer);
    wheel.timer = window.setTimeout(() => {
      endWheel();
      if (target !== home) { target = home; wake(); }
    }, LET_GO);

    if (wheel.spent || now - wheel.moved <= FEEL.hold) return;

    // One click of a mouse wheel is a whole push, even where the system reports
    // it as a few px. wheelDelta counts such clicks in steps of 120.
    const { wheelDeltaX = 0, wheelDeltaY = 0 } = event as WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number };
    const ticks = Math.abs(wheelDeltaY || wheelDeltaX);
    const click = ticks >= 120 && ticks % 120 === 0;
    wheel.travel += click ? sign * Math.max(size, FEEL.push) : px;
    if (Math.abs(wheel.travel) >= FEEL.push) {
      wheel.spent = true;
      wheel.level = size;
      wheel.moved = now;
      step(Math.sign(wheel.travel));
    } else {
      target = home + FEEL.give * wheel.travel / FEEL.push;
      wake();
    }
  }, { passive: false, signal });

  let drag: { id: number; x: number; y: number; time: number; moved: number } | null = null;
  let dragged = false; // the last press moved, so its click opens nothing

  // A tap on the work in the phone opens its case study.
  grip.addEventListener('click', (event) => {
    const pressed = event.detail > 0; // not by a key or a screen reader
    if (pressed && dragged) { dragged = false; return; }
    onOpen(wrap(home));
  }, { signal });

  scene.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || event.ctrlKey) return; // ctrl+click is a right click on a Mac
    const target = event.target as Element;
    if (target.closest('.app')) return; // the bars in the phone have a drag of their own
    // A mouse scrolls, and drags only the work in the phone. A finger has no
    // wheel, so it can swipe anywhere.
    if (event.pointerType === 'mouse' && !target.closest('.grip')) return;
    endWheel();
    dragged = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, moved: 0 };
    target.setPointerCapture(event.pointerId);
  }, { signal });

  scene.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!event.buttons) { release(event); return; } // the release never reached the page
    const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
    // Swiping up or left both bring the next work, like scrolling down.
    const moved = (Math.abs(dx) >= Math.abs(dy) ? dx : dy) / pitch;
    if (Math.hypot(dx, dy) > TAP) dragged = true;
    drag.moved = Math.max(-1, Math.min(1, moved));
    target = home + drag.moved;
    wake();
  }, { signal });

  const release = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved, time } = drag;
    drag = null;
    const flick = Math.abs(moved) > 0.04 && event.timeStamp - time < 250;
    const commit = event.type === 'pointerup' && (flick || Math.abs(moved) > FEEL.swipe);
    if (commit) step(Math.sign(moved));
    else if (target !== home) { target = home; wake(); }
  };
  scene.addEventListener('pointerup', release, { signal });
  scene.addEventListener('pointercancel', release, { signal });
  scene.addEventListener('lostpointercapture', release, { signal });

  const KEYS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };
  window.addEventListener('keydown', (event) => {
    if (windowIsOpen()) return;
    const on = event.target as Element;
    if (event.key === ' ' && on.closest('a, button')) return;
    if (on.closest('.app')) return; // arrow keys move between tabs there
    if (!(event.key in KEYS) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    endWheel();
    step(event.key === ' ' && event.shiftKey ? -1 : KEYS[event.key]);
  }, { signal });

  /* ---------------------------------------------------------------- start */

  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault(), { signal });
  canvas.addEventListener('webglcontextrestored', () => { setup(); wake(); }, { signal });

  try {
    if (!gl) throw new Error('WebGL 2 is not available');
    setup();
  } catch (error) {
    console.warn('[scene] showing plain works:', (error as Error).message);
    canvas.hidden = true;
    draw = drawFlat;
  }
  loadCovers();
  const resize = new ResizeObserver(wake);
  resize.observe(scene);
  wake();

  Object.assign(window, { Scene: {
    feel: FEEL,
    look: new Proxy(LOOK, { set: (o, key, value) => { Reflect.set(o, key, value); wake(); return true; } }),
    jump: (value: number) => { pos = target = home = value; velocity = 0; wake(); }
  } });

  return () => {
    life.abort();
    resize.disconnect();
    clearTimeout(wheel.timer);
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = -1; // a late cover wakes nothing
  };
}
