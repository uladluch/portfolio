'use strict';

/*
 * The belt: a row of square works sliding through a phone that stands still.
 * Scrolling moves the belt, never the page, and it always comes to rest with
 * one work filling the phone's width.
 *
 * Everything on the belt is drawn by one fragment shader. Past the phone's
 * neighbours the picture is pulled towards the left and right rims of the
 * window: it fans out vertically, stretches sideways, loses focus and splits
 * into coloured fringes. Each pixel works backwards from the bent picture to
 * the flat belt, so the squares stay plain squares until the last step.
 */
(() => {
  // Placeholders for the covers, in belt order. The belt loops.
  const WORKS = ['#f5145f', '#ffc72c', '#12a5bd', '#7a2be0', '#ff6a3d', '#1768f5', '#0b8a4b'];

  // Tune live from the console: Scene.look.fan = 1.3
  const LOOK = {
    fan: 1.085,     // height of the belt at the rim, in window heights
    curve: 2.1,     // how late the bend sets in; higher keeps the middle flat for longer
    maxPull: 0.75,  // most sideways stretch at the rim, as a fraction of the bent zone
    blur: 0.1,      // softness at the rim, in window heights
    dispersion: 0.3, // how far red and blue drift apart at the rim
    film: 0.85      // strength of the sky-blue and rose fringe
  };

  const GAP = 0.122;        // space between works, in work widths
  const WHEEL_STEP = 480;   // px of wheel travel that moves the belt by one work
  const NOTCH = 80;         // a gesture that opens with this many px is a clicky mouse wheel
  const COMMIT = 0.12;      // past this share of a step, letting go carries on to the next work
  const REST_AFTER = 110;   // ms without wheel events before the belt settles
  const STIFFNESS = 8.5;    // of the critically damped spring the belt rides on

  const scene = document.querySelector('.scene');
  const canvas = scene.querySelector('.belt');
  const screenEl = scene.querySelector('.phone__screen');
  const bezel = scene.querySelector('.phone__bezel');
  const status = scene.querySelector('[aria-live]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { console.warn('[scene] WebGL 2 is not available, the belt cannot be drawn'); return; }

  const VERT = `#version 300 es
    in vec2 corner;
    void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
    precision highp float;

    const int WORKS = ${WORKS.length};
    const int BANDS = 9;           // spectral samples per pixel

    uniform vec2  uSize;           // window, css px
    uniform float uDpr;
    uniform float uPos;            // which work is centred; fractional while moving
    uniform float uSide;           // side of a square, css px
    uniform float uPitch;          // distance between two works, css px
    uniform float uFlat;           // half width of the undistorted middle, css px
    uniform float uAmp;            // extra vertical scale at the rim
    uniform float uPull;           // sideways pull at the rim, css px
    uniform float uPullCurve;      // its exponent; above 1, so the pull starts from nothing
    uniform float uCurve;
    uniform float uBlur;           // css px
    uniform float uDispersion;
    uniform float uFilm;
    uniform vec3  uBg;
    uniform vec3  uWorks[WORKS];

    out vec4 outColor;

    // One work, looked up in its own 0..1 square. Covers will be sampled here.
    vec3 work(int index, vec2 uv) {
      return uWorks[((index % WORKS) + WORKS) % WORKS];
    }

    // The flat belt seen through the glass at p, for one wavelength s in -1..1.
    vec4 belt(vec2 p, float s) {
      float zone = max(uSize.x * 0.5 - uFlat, 1.0);
      float t = max(abs(p.x) - uFlat, 0.0) / zone;
      float bend = pow(t, uCurve);
      float split = 1.0 + s * uDispersion * t;

      float fan = 1.0 + uAmp * bend * split;
      float pull = uPull * (1.0 + s * uDispersion * 0.3 * t);
      vec2 src = vec2(p.x - sign(p.x) * pull * pow(t, uPullCurve), p.y / fan);

      // Screen px per belt px, and the lean of a horizontal edge at this point,
      // so an edge is equally soft whichever way it runs.
      float rise = uCurve * pow(t, uCurve - 1.0) / zone;
      float wide = 1.0 / max(1.0 - pull * uPullCurve * pow(t, uPullCurve - 1.0) / zone, 0.15);
      float lean = abs(src.y) * uAmp * rise * split;
      vec2 scale = vec2(wide, fan / sqrt(1.0 + lean * lean));

      float soft = max(uBlur * t * t, 0.6);
      float radius = uSide * 0.035;
      float along = src.x / uPitch + uPos;
      int nearest = int(floor(along + 0.5));

      vec4 sum = vec4(0.0);
      for (int i = -1; i <= 1; i++) {
        int index = nearest + i;
        vec2 local = vec2((along - float(index)) * uPitch, src.y);
        vec2 d = (abs(local) - uSide * 0.5) * scale + radius;
        float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
        float cover = 1.0 - smoothstep(-soft, soft, dist);
        if (cover > 0.0) sum += vec4(work(index, local / uSide + 0.5), 1.0) * cover;
      }
      return sum / max(sum.a, 1.0);
    }

    void main() {
      vec2 p = gl_FragCoord.xy / uDpr - uSize * 0.5;

      vec3 light = vec3(0.0), total = vec3(0.0);
      float cover = 0.0;
      if (abs(p.x) <= uFlat) {
        vec4 b = belt(p, 0.0);
        light = b.rgb; total = vec3(1.0); cover = b.a;
        outColor = vec4(light, cover);
        return;
      }

      for (int i = 0; i < BANDS; i++) {
        float s = float(i) / float(BANDS - 1) * 2.0 - 1.0;
        vec4 b = belt(p, s);
        // Red bends the most and blue the least; the bands overlap.
        vec3 w = exp(-4.0 * pow(vec3(s) - vec3(0.7, 0.0, -0.7), vec3(2.0)));
        light += w * (b.rgb + uBg * (1.0 - b.a));
        total += w;
        cover += b.a / float(BANDS);
      }
      vec3 color = light / total;

      // Thin-film fringe: sky blue on the outside of an edge, rose further in.
      float t = clamp((abs(p.x) - uFlat) / max(uSize.x * 0.5 - uFlat, 1.0), 0.0, 1.0);
      float film = uFilm * smoothstep(0.05, 0.5, t);
      float sky  = smoothstep(0.0, 0.45, cover) * (1.0 - smoothstep(0.3, 0.8, cover));
      float rose = smoothstep(0.3, 0.7, cover) * (1.0 - smoothstep(0.6, 1.0, cover));
      color = mix(color, vec3(0.42, 0.66, 1.0), film * sky);
      color = mix(color, vec3(1.0, 0.55, 0.66), film * rose * 0.55);

      // Dither, so long soft ramps do not band.
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      color += grain / 255.0;

      // Colour already includes the page behind it. Fade the layer in over the
      // first few pixels of cover so untouched page stays untouched.
      float alpha = smoothstep(0.0, 0.02, cover);
      outColor = vec4(clamp(color, 0.0, 1.0) * alpha, alpha);
    }`;

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const background = rgb(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());

  let uniforms;

  const setup = () => {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    // A single triangle that covers the window.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    uniforms = new Proxy({}, {
      get: (cache, name) => (name in cache ? cache[name] : (cache[name] = gl.getUniformLocation(program, name)))
    });
    gl.uniform3fv(uniforms.uWorks, WORKS.flatMap(rgb));
    gl.uniform3fv(uniforms.uBg, background);
  };

  /* ------------------------------------------------------------- drawing */

  let pos = 0;       // where the belt is, in works
  let target = 0;    // where it is heading
  let velocity = 0;
  let pitch = 1;

  const draw = () => {
    const w = scene.clientWidth, h = scene.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    gl.viewport(0, 0, pw, ph);

    const side = screenEl.offsetWidth;
    const phoneHalf = bezel.offsetWidth / 2;
    pitch = side * (1 + GAP);

    // The bend starts just past the phone's edge, never on the phone itself.
    const flat = Math.max(phoneHalf * 1.03, Math.min(phoneHalf * 1.75, w * 0.3));
    const zone = Math.max(w / 2 - flat, 1);

    gl.uniform2f(uniforms.uSize, w, h);
    gl.uniform1f(uniforms.uDpr, dpr);
    gl.uniform1f(uniforms.uPos, pos);
    gl.uniform1f(uniforms.uSide, side);
    gl.uniform1f(uniforms.uPitch, pitch);
    gl.uniform1f(uniforms.uFlat, flat);
    gl.uniform1f(uniforms.uAmp, Math.max(0, LOOK.fan * h / side - 1));
    // Pull so that, at rest, a neighbour's far edge lands on the rim and its
    // blur bleeds out of the window. The wider the window the longer the pull,
    // and the earlier it has to start for the belt never to fold over itself.
    const edge = side * (1.5 + GAP - 0.07);
    const pull = Math.min(LOOK.maxPull, Math.max(0.2, (w / 2 - edge) / zone));
    gl.uniform1f(uniforms.uPull, pull * zone);
    gl.uniform1f(uniforms.uPullCurve, Math.min(LOOK.curve, 0.9 / pull));
    gl.uniform1f(uniforms.uCurve, LOOK.curve);
    gl.uniform1f(uniforms.uBlur, LOOK.blur * Math.min(h, zone * 2.9));
    gl.uniform1f(uniforms.uDispersion, LOOK.dispersion);
    gl.uniform1f(uniforms.uFilm, LOOK.film);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let frameId = null;
  let lastTime = null;

  const frame = (now) => {
    frameId = null;
    const dt = Math.min(0.05, lastTime === null ? 1 / 60 : (now - lastTime) / 1000);
    lastTime = now;

    if (calm.matches) {
      pos = target; velocity = 0;
    } else {
      // Exact step of a critically damped spring: no overshoot at any frame rate.
      const x = pos - target;
      const k = velocity + STIFFNESS * x;
      const decay = Math.exp(-STIFFNESS * dt);
      pos = target + (x + k * dt) * decay;
      velocity = (velocity - STIFFNESS * k * dt) * decay;
      if (Math.abs(pos - target) < 0.0002 && Math.abs(velocity) < 0.002) { pos = target; velocity = 0; }
    }

    draw();
    if (pos !== target) wake(); else lastTime = null;
  };

  const wake = () => { if (frameId === null) frameId = requestAnimationFrame(frame); };

  /* --------------------------------------------------------------- moving */

  let home = 0;      // the work the belt last settled on

  const settleOn = (index) => {
    target = home = index;
    const number = ((index % WORKS.length) + WORKS.length) % WORKS.length + 1;
    status.textContent = `Work ${number} of ${WORKS.length}`;
    wake();
  };

  // A small push is enough to reach the next work; less than that falls back.
  const settle = () => {
    const moved = target - home;
    settleOn(moved > 0 ? Math.ceil(target - COMMIT) : Math.floor(target + COMMIT));
  };

  let restTimer = null;
  let scrolling = false;
  let notched = false;

  scene.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return; // pinch to zoom stays with the browser
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? scene.clientHeight : 1;
    const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    const px = delta * unit;
    if (!scrolling) { scrolling = true; notched = Math.abs(px) >= NOTCH; }
    // Trackpads move the belt freely; each click of a mouse wheel is one work.
    target += notched ? Math.sign(px) : px / WHEEL_STEP;
    clearTimeout(restTimer);
    restTimer = setTimeout(() => { scrolling = false; settle(); }, REST_AFTER);
    wake();
  }, { passive: false });

  let drag = null;

  scene.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    clearTimeout(restTimer);
    scrolling = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: target };
    scene.setPointerCapture(event.pointerId);
  });

  scene.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
    // Swiping up or left both bring the next work, like scrolling down.
    target = drag.from + (Math.abs(dx) >= Math.abs(dy) ? dx : dy) / pitch;
    wake();
  });

  const release = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    settle();
  };
  scene.addEventListener('pointerup', release);
  scene.addEventListener('pointercancel', release);

  const KEYS = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };
  window.addEventListener('keydown', (event) => {
    if (!(event.key in KEYS) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    clearTimeout(restTimer);
    scrolling = false;
    settleOn(home + KEYS[event.key]);
  });

  /* ---------------------------------------------------------------- start */

  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); wake(); });

  setup();
  new ResizeObserver(wake).observe(scene);
  wake();

  window.Scene = {
    look: new Proxy(LOOK, { set: (o, key, value) => { o[key] = value; wake(); return true; } }),
    jump: (value) => { pos = target = value; velocity = 0; wake(); }
  };
})();
