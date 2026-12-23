/**
 * Draws the moving sky in the window.
 *
 * There is no video or photo behind it. A small program runs on the graphics
 * card and works out the colour of every pixel, around thirty times a second.
 */

const FRAME_MS = 32;
const FRAMES_PER_CHECK = 30;
const TOO_SLOW_MS = 55;
const PAUSE_AFTER_SCROLL_MS = 120;

/**
 * However big the sky is on screen, we never work out more pixels than this and
 * let the browser stretch the result. Clouds are soft, so it hardly shows, and a
 * wide sky costs no more than the small one in the window.
 */
const MAX_PIXELS = 110_000;

const VERTEX_SHADER = `
  attribute vec2 corner;
  void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`;

const FRAGMENT_SHADER = `
  precision highp float;
  uniform vec2 size;
  uniform float time;

  float random(vec3 p) {
    p = fract(p * 0.3183099 + 0.1) * 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  // Random values with soft transitions between them.
  float noise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(random(cell), random(cell + vec3(1, 0, 0)), f.x),
          mix(random(cell + vec3(0, 1, 0)), random(cell + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(random(cell + vec3(0, 0, 1)), random(cell + vec3(1, 0, 1)), f.x),
          mix(random(cell + vec3(0, 1, 1)), random(cell + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }

  // Big soft shapes with smaller and smaller ones on top, much like a cloud.
  float puffs(vec3 p) {
    float strength = 0.5;
    float sum = 0.0;
    for (int i = 0; i < 5; i++) {
      sum += strength * noise(p);
      p = p * 2.03 + vec3(1.7, 0.3, 2.1);
      strength *= 0.5;
    }
    return sum;
  }

  // How thick the cloud is at one point. Hills in the top keep it from looking flat.
  float thickness(vec3 p) {
    float top = -0.95 + 1.15 * noise(vec3(p.xz * 0.42, 3.0));
    return clamp((puffs(p * 1.25) - 0.47) * 4.2 + (top - p.y) * 1.15, 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - size) / min(size.x, size.y);
    vec3 eye = vec3(time * 0.22, 1.25, 0.0);
    vec3 look = normalize(vec3(uv.x * 0.62, uv.y * 0.62 - 0.25, 1.35));
    vec3 sun = normalize(vec3(-0.30, 0.115, 1.0));
    float towardsSun = max(dot(look, sun), 0.0);

    // Warm at the horizon, then light blue, then deep blue higher up.
    vec3 sky = mix(vec3(1.0, 0.77, 0.55), vec3(0.50, 0.69, 0.87), smoothstep(-0.03, 0.20, look.y));
    sky = mix(sky, vec3(0.10, 0.29, 0.60), smoothstep(0.12, 0.62, look.y));
    sky += vec3(1.0, 0.62, 0.3) * pow(towardsSun, 14.0) * 0.30;
    sky += vec3(1.0, 0.88, 0.7) * pow(towardsSun, 420.0) * 0.7;

    // Walk away from the eye in steps and collect cloud along the way. The
    // random start hides the seams between the steps.
    vec3 colour = vec3(0.0);
    float seeThrough = 1.0;
    float distance = 0.8 + random(vec3(gl_FragCoord.xy, 1.0)) * 0.22;
    for (int i = 0; i < 72; i++) {
      vec3 p = eye + look * distance;
      if (p.y < 0.55 && p.y > -2.2) {
        float cloud = thickness(p);
        if (cloud > 0.01) {
          // Thinner cloud on the side of the sun means more light gets in.
          float shade = thickness(p + sun * 0.30 + vec3(0.0, 0.22, 0.0));
          float light = clamp((cloud - shade) * 1.25 + 0.30, 0.0, 1.0);
          vec3 lit = mix(vec3(0.40, 0.50, 0.70), vec3(1.0, 0.95, 0.89), light);
          lit = mix(lit, sky, 1.0 - exp(-0.012 * distance * distance));
          float amount = cloud * 0.62;
          colour += seeThrough * amount * lit;
          seeThrough *= 1.0 - amount;
          if (seeThrough < 0.02) break;
        }
      }
      distance += max(0.07, distance * 0.045);
      if (distance > 24.0) break;
    }

    colour = clamp(colour + seeThrough * sky, 0.0, 1.0);
    colour = mix(colour, colour * colour * (3.0 - 2.0 * colour), 0.35);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

/**
 * Starts drawing, and returns a function that stops it. If the browser can't do
 * this at all, nothing happens and the plain gradient behind it stays visible.
 */
export function startSky(canvas: HTMLCanvasElement): () => void {
  const gl = canvas.getContext("webgl", { antialias: false });
  const program = gl && createProgram(gl);
  if (!gl || !program) return () => {};

  gl.useProgram(program);

  // One triangle that is bigger than the canvas covers every pixel in it.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const sizeInput = gl.getUniformLocation(program, "size");
  const timeInput = gl.getUniformLocation(program, "time");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let sharpness = 0.8;
  let visible = true;
  let nextFrame = 0;
  let lastDraw = 0;
  let frames = 0;
  let checkStarted = performance.now();
  let lastScroll = -Infinity;

  // Scrolling has to feel smooth, and that matters more than the clouds. So we
  // hold them still while the page moves. They drift so slowly that it doesn't
  // show, and the graphics card has its hands free.
  const onScroll = () => {
    lastScroll = performance.now();
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  function draw(now: number) {
    const area = canvas.clientWidth * canvas.clientHeight * sharpness ** 2;
    const scale = sharpness * Math.min(1, Math.sqrt(MAX_PIXELS / area));
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl!.viewport(0, 0, width, height);
    gl!.uniform2f(sizeInput, width, height);
    gl!.uniform1f(timeInput, 40 + now / 1000);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function tick(now: number) {
    if (now - lastScroll < PAUSE_AFTER_SCROLL_MS) {
      // Leave this break out of the speed check, or we'd think we were slow.
      frames = 0;
      checkStarted = now;
      nextFrame = requestAnimationFrame(tick);
      return;
    }
    if (now - lastDraw >= FRAME_MS) {
      draw(now);
      lastDraw = now;
      frames++;
    }

    // If the computer can't keep up, draw fewer pixels. If that doesn't help
    // either, leave the last frame in place. A still sky beats a slow page.
    if (frames === FRAMES_PER_CHECK) {
      const averageMs = (now - checkStarted) / frames;
      frames = 0;
      checkStarted = now;
      if (averageMs > TOO_SLOW_MS) {
        sharpness *= 0.7;
        if (sharpness < 0.35) return;
      }
    }
    nextFrame = requestAnimationFrame(tick);
  }

  // Don't spend battery on a window that has scrolled off the screen.
  const observer = new IntersectionObserver(([entry]) => {
    if (reducedMotion || entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    cancelAnimationFrame(nextFrame);
    if (visible) {
      frames = 0;
      checkStarted = performance.now();
      nextFrame = requestAnimationFrame(tick);
    }
  });
  observer.observe(canvas);

  draw(0);
  if (!reducedMotion) nextFrame = requestAnimationFrame(tick);

  return () => {
    window.removeEventListener("scroll", onScroll);
    observer.disconnect();
    cancelAnimationFrame(nextFrame);
    gl.deleteProgram(program);
  };
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;

  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}
