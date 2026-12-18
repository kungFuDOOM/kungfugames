const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uPrevColor;
uniform vec2 uMouse;
uniform float uTransition;
uniform float uDirection;
uniform float uVisibility;
uniform float uReducedMotion;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  if (uVisibility <= 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float t = uReducedMotion > 0.5 ? 0.0 : uTime;

  // Transition progress: uTransition goes 1.0 -> 0.0
  float tr = clamp(uTransition, 0.0, 1.0);
  float trPeak = sin(tr * 3.14159265);
  float sweepPos = uDirection >= 0.0 ? (1.0 - tr) : tr;

  // Ambient aurora light field drifting subtly along left and top/bottom edges
  vec2 flowUv = vec2(uv.x * aspect * 1.15, uv.y * 1.35);
  float n1 = noise(flowUv * 1.6 + vec2(t * 0.12, -t * 0.08));
  float n2 = noise(flowUv * 3.1 - vec2(t * 0.18, t * 0.11));
  float auroraWave = sin(uv.x * 4.2 + n1 * 2.4 + t * 0.35) * 0.5 + 0.5;
  float auroraBand = smoothstep(0.05, 0.95, auroraWave * 0.65 + n2 * 0.35);

  // Edge framing so the live game center stays crystal clear
  float leftEdge = smoothstep(0.68, 0.0, uv.x);
  float bottomEdge = smoothstep(0.45, 0.0, uv.y);
  float topEdge = smoothstep(0.75, 1.0, uv.y) * 0.45;
  float edgeMask = clamp(leftEdge * 0.72 + bottomEdge * 0.68 + topEdge, 0.0, 1.0);

  // Subtle pointer-reactive light bloom
  vec2 delta = (uv - uMouse) * vec2(aspect, 1.0);
  float pointerGlow = exp(-dot(delta, delta) * 4.5) * 0.14;

  // Micro scanlines
  float scan = sin(uv.y * uResolution.y * 0.85) * 0.5 + 0.5;
  float scanAlpha = scan * 0.025 * (0.4 + edgeMask * 0.6);

  // Base ambient color + alpha
  vec3 ambientCol = mix(uColor, vec3(1.0), 0.12 * n2);
  float ambientAlpha = (auroraBand * edgeMask * 0.22) + pointerGlow + scanAlpha;

  // Cinematic transition: angled light sweep + horizontal glitch slices + chromatic split
  vec3 transCol = vec3(0.0);
  float transAlpha = 0.0;

  if (tr > 0.001) {
    if (uReducedMotion > 0.5) {
      transCol = uColor;
      transAlpha = trPeak * 0.28;
    } else {
      float bandId = floor(uv.y * 34.0);
      float bandRand = hash(vec2(bandId, floor(uTime * 28.0)));
      float sliceMask = step(0.64, bandRand) * trPeak;
      float diag = uv.x + (uv.y - 0.5) * 0.24 * uDirection;
      float distToSweep = abs(diag - sweepPos);

      float coreBeam = exp(-distToSweep * 18.0) * trPeak;
      float wideHalo = exp(-distToSweep * 5.2) * trPeak;

      // Chromatic RGB split across the sweep wave
      float rWave = exp(-abs((diag + 0.022 * trPeak) - sweepPos) * 14.0);
      float gWave = exp(-abs(diag - sweepPos) * 15.0);
      float bWave = exp(-abs((diag - 0.022 * trPeak) - sweepPos) * 14.0);

      vec3 chroma = vec3(rWave, gWave, bWave) * mix(uPrevColor, uColor, 0.65);
      vec3 beamTint = mix(uColor, vec3(1.0), 0.55) * coreBeam;
      vec3 sliceTint = mix(uPrevColor, uColor, bandRand) * sliceMask * (0.28 + wideHalo * 0.9);

      // Brief dark shutter veil behind the sweep to mask iframe swap cleanly
      float veil = trPeak * 0.42;

      transCol = chroma * 0.72 + beamTint * 0.95 + sliceTint;
      transAlpha = clamp(veil + wideHalo * 0.52 + coreBeam * 0.68 + sliceMask * 0.25, 0.0, 0.92);
    }
  }

  vec3 finalCol = ambientCol * ambientAlpha + transCol * transAlpha;
  float finalAlpha = clamp((ambientAlpha + transAlpha) * uVisibility, 0.0, 0.94);

  if (finalAlpha > 0.001) {
    finalCol = finalCol / max(ambientAlpha + transAlpha, 0.001);
  }

  gl_FragColor = vec4(finalCol, finalAlpha);
}
`;

export interface AmbientShaderController {
  setAccent: (rgb: [number, number, number], direction?: number, triggerSweep?: boolean) => void;
  setPlayMode: (playing: boolean) => void;
  setPointer: (normX: number, normY: number) => void;
  destroy: () => void;
  readonly isWebGL: boolean;
}

export function createAmbientShader(
  canvas: HTMLCanvasElement,
  fallbackHost: HTMLElement,
  initialColor: [number, number, number]
): AmbientShaderController {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });

  if (!gl) {
    return createCssFallback(canvas, fallbackHost);
  }

  const program = buildProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  if (!program) {
    return createCssFallback(canvas, fallbackHost);
  }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {
    resolution: gl.getUniformLocation(program, 'uResolution'),
    time: gl.getUniformLocation(program, 'uTime'),
    color: gl.getUniformLocation(program, 'uColor'),
    prevColor: gl.getUniformLocation(program, 'uPrevColor'),
    mouse: gl.getUniformLocation(program, 'uMouse'),
    transition: gl.getUniformLocation(program, 'uTransition'),
    direction: gl.getUniformLocation(program, 'uDirection'),
    visibility: gl.getUniformLocation(program, 'uVisibility'),
    reducedMotion: gl.getUniformLocation(program, 'uReducedMotion'),
  };

  let currentColor: [number, number, number] = [...initialColor];
  let targetColor: [number, number, number] = [...initialColor];
  let prevColor: [number, number, number] = [...initialColor];
  let mouse: [number, number] = [0.22, 0.42];
  let targetMouse: [number, number] = [0.22, 0.42];

  let transition = 0;
  let direction = 1;
  let visibility = 1;
  let targetVisibility = 1;
  let rafId = 0;
  let lastFrame = performance.now();
  let elapsed = 0;
  let destroyed = false;
  let contextLost = false;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const width = Math.max(1, Math.min(1440, Math.floor(window.innerWidth * dpr)));
    const height = Math.max(1, Math.min(900, Math.floor(window.innerHeight * dpr)));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
    ensureLoop();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    fallbackHost.dataset.shaderFallback = 'true';
  };

  const onContextRestored = () => {
    contextLost = false;
    delete fallbackHost.dataset.shaderFallback;
    ensureLoop();
  };

  window.addEventListener('resize', resize, { passive: true });
  reducedMotionQuery.addEventListener('change', onMotionChange);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  resize();

  const renderFrame = (now: number) => {
    rafId = 0;
    if (destroyed || contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    elapsed += dt;

    // Smoothly interpolate accent color, pointer, visibility, and transition decay
    const colorLerp = 1 - Math.exp(-dt * 7.5);
    currentColor[0] += (targetColor[0] - currentColor[0]) * colorLerp;
    currentColor[1] += (targetColor[1] - currentColor[1]) * colorLerp;
    currentColor[2] += (targetColor[2] - currentColor[2]) * colorLerp;

    const mouseLerp = 1 - Math.exp(-dt * 5.0);
    mouse[0] += (targetMouse[0] - mouse[0]) * mouseLerp;
    mouse[1] += (targetMouse[1] - mouse[1]) * mouseLerp;

    const visLerp = 1 - Math.exp(-dt * 8.5);
    visibility += (targetVisibility - visibility) * visLerp;
    if (Math.abs(targetVisibility - visibility) < 0.004) {
      visibility = targetVisibility;
    }

    if (transition > 0) {
      transition = Math.max(0, transition - dt * (reducedMotion ? 2.4 : 1.75));
    }

    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, elapsed);
    gl.uniform3f(uniforms.color, currentColor[0], currentColor[1], currentColor[2]);
    gl.uniform3f(uniforms.prevColor, prevColor[0], prevColor[1], prevColor[2]);
    gl.uniform2f(uniforms.mouse, mouse[0], mouse[1]);
    gl.uniform1f(uniforms.transition, transition);
    gl.uniform1f(uniforms.direction, direction);
    gl.uniform1f(uniforms.visibility, visibility);
    gl.uniform1f(uniforms.reducedMotion, reducedMotion ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pause loop when completely hidden in Play mode so 100% GPU belongs to the game
    const stillAnimating =
      visibility > 0.004 ||
      targetVisibility > 0.004 ||
      transition > 0.001;

    if (stillAnimating && !(reducedMotion && transition <= 0.001 && Math.abs(visibility - targetVisibility) < 0.005)) {
      rafId = requestAnimationFrame(renderFrame);
    }
  };

  const ensureLoop = () => {
    if (destroyed || contextLost) return;
    if (!rafId) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    }
  };

  ensureLoop();

  return {
    isWebGL: true,
    setAccent(rgb, dir = 1, triggerSweep = true) {
      prevColor = [...currentColor];
      targetColor = [...rgb];
      direction = dir >= 0 ? 1 : -1;
      if (triggerSweep) {
        transition = 1.0;
      }
      ensureLoop();
    },
    setPlayMode(playing) {
      targetVisibility = playing ? 0 : 1;
      ensureLoop();
    },
    setPointer(normX, normY) {
      targetMouse = [normX, 1 - normY];
      if (reducedMotion) ensureLoop();
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      reducedMotionQuery.removeEventListener('change', onMotionChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function createCssFallback(
  canvas: HTMLCanvasElement,
  fallbackHost: HTMLElement
): AmbientShaderController {
  canvas.style.display = 'none';
  fallbackHost.dataset.shaderFallback = 'true';
  let sweepTimer = 0;

  return {
    isWebGL: false,
    setAccent(_rgb, _dir, triggerSweep = true) {
      if (!triggerSweep) return;
      fallbackHost.classList.remove('is-sweeping');
      void fallbackHost.offsetWidth;
      fallbackHost.classList.add('is-sweeping');
      window.clearTimeout(sweepTimer);
      sweepTimer = window.setTimeout(() => {
        fallbackHost.classList.remove('is-sweeping');
      }, 560);
    },
    setPlayMode(playing) {
      fallbackHost.classList.toggle('is-hidden', playing);
    },
    setPointer() {
      // No-op in CSS fallback
    },
    destroy() {
      window.clearTimeout(sweepTimer);
    },
  };
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function buildProgram(
  gl: WebGLRenderingContext,
  vertSource: string,
  fragSource: string
): WebGLProgram | null {
  const vert = compileShader(gl, gl.VERTEX_SHADER, vertSource);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSource);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  return program;
}
