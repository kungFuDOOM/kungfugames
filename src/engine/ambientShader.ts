import type { ShaderMood } from '../data/games';

const MOOD_INDEX: Record<ShaderMood, number> = {
  'arcade-prism': 0,
  'ember-forge': 1,
  'chrono-grid': 2,
  'neon-vapor': 3,
  'abyss-caustic': 4,
  'dusk-horizon': 5,
};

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

// Spark-field math needs full precision: mediump is fp16 on Apple GPUs and
// would quantise sub-cell positions into visible stair-stepping.
#ifdef GL_FRAGMENT_PRECISION_HIGH
#define SPK highp
#else
#define SPK mediump
#endif

varying vec2 vUv;
uniform SPK float uSparkScroll;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uColor2;
uniform vec3 uPrevColor;
uniform vec2 uMouse;
uniform vec2 uTilt;
uniform float uTransition;
uniform float uDirection;
uniform float uWarpVel;
uniform float uWarpEnergy;
uniform float uDragShift;
uniform float uVisibility;
uniform float uReducedMotion;
uniform float uMood;
uniform float uPrevMood;
uniform float uMoodMix;
uniform float uHasCurTex;
uniform float uHasPrevTex;
uniform sampler2D uTexCur;
uniform sampler2D uTexPrev;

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

SPK float sparkHash(SPK vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

// One layer of drifting arcade "sparks": sparse soft dots per grid cell that
// rise slowly, sway, twinkle, and stretch into streaks while warping.
// The vertical hash is periodic (mod period) so the CPU can wrap uSparkScroll
// without any visible pop.
float sparkLayer(SPK vec2 p, float cells, float rate, float period, float seed, float stretch, float t) {
  SPK vec2 q = p * cells;
  q.y -= uSparkScroll * rate;
  SPK vec2 cell = floor(q);
  SPK vec2 f = fract(q) - 0.5;
  SPK vec2 key = vec2(cell.x, mod(cell.y, period)) + seed;
  SPK float h = sparkHash(key);
  SPK vec2 off = vec2(sparkHash(key + 11.7), sparkHash(key + 23.1)) - 0.5;
  off *= 0.62;
  off.x += sin(t * (0.5 + h) + h * 40.0) * 0.1;
  SPK vec2 d = f - off;
  d.y /= 1.0 + stretch;
  float r = length(d);
  float twinkle = 0.55 + 0.45 * sin(t * (1.3 + h * 2.6) + h * 57.0);
  return smoothstep(0.085, 0.0, r) * twinkle * step(0.8, h);
}

vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
  vec2 p = uv - 0.5;
  if (viewAspect > imgAspect) {
    p.y *= imgAspect / viewAspect;
  } else {
    p.x *= viewAspect / imgAspect;
  }
  return clamp(p + 0.5, 0.002, 0.998);
}

vec3 sampleAtmosphericArt(sampler2D tex, vec2 uv, float spread, float chroma, float stretchY) {
  vec2 cUv = vec2(uv.x, 1.0 - uv.y);
  // Smooth radial + vertical motion-blur disk so cover art radiates pure ambient mood & kinetic warp
  vec3 acc = vec3(0.0);
  acc += texture2D(tex, clamp(cUv, 0.002, 0.998)).rgb * 0.12;
  float r1 = spread * 0.75;
  float sy1 = r1 * (1.0 + stretchY * 2.4);
  acc += texture2D(tex, clamp(cUv + vec2(r1, 0.0), 0.002, 0.998)).rgb * 0.08;
  acc += texture2D(tex, clamp(cUv + vec2(-r1, 0.0), 0.002, 0.998)).rgb * 0.08;
  acc += texture2D(tex, clamp(cUv + vec2(r1 * 0.5, sy1 * 0.866), 0.002, 0.998)).rgb * 0.08;
  acc += texture2D(tex, clamp(cUv + vec2(-r1 * 0.5, sy1 * 0.866), 0.002, 0.998)).rgb * 0.08;
  acc += texture2D(tex, clamp(cUv + vec2(r1 * 0.5, -sy1 * 0.866), 0.002, 0.998)).rgb * 0.08;
  acc += texture2D(tex, clamp(cUv + vec2(-r1 * 0.5, -sy1 * 0.866), 0.002, 0.998)).rgb * 0.08;

  float r2 = spread * 1.65;
  float sy2 = r2 * (1.0 + stretchY * 3.0);
  acc.r += texture2D(tex, clamp(cUv + vec2(r2 * 0.866, sy2 * 0.5 + chroma), 0.002, 0.998)).r * 0.066;
  acc.g += texture2D(tex, clamp(cUv + vec2(r2 * 0.866, sy2 * 0.5), 0.002, 0.998)).g * 0.066;
  acc.b += texture2D(tex, clamp(cUv + vec2(r2 * 0.866, sy2 * 0.5 - chroma), 0.002, 0.998)).b * 0.066;
  acc += texture2D(tex, clamp(cUv + vec2(-r2 * 0.866, sy2 * 0.5), 0.002, 0.998)).rgb * 0.066;
  acc += texture2D(tex, clamp(cUv + vec2(r2 * 0.866, -sy2 * 0.5), 0.002, 0.998)).rgb * 0.066;
  acc += texture2D(tex, clamp(cUv + vec2(-r2 * 0.866, -sy2 * 0.5), 0.002, 0.998)).rgb * 0.066;
  acc.r += texture2D(tex, clamp(cUv + vec2(0.0, sy2 + chroma * 1.3), 0.002, 0.998)).r * 0.068;
  acc.g += texture2D(tex, clamp(cUv + vec2(0.0, sy2), 0.002, 0.998)).g * 0.068;
  acc.b += texture2D(tex, clamp(cUv + vec2(0.0, sy2 - chroma * 1.3), 0.002, 0.998)).b * 0.068;
  acc += texture2D(tex, clamp(cUv + vec2(0.0, -sy2), 0.002, 0.998)).rgb * 0.068;
  return acc;
}

vec3 evalMoodLayer(float moodId, vec2 uv, vec2 flowUv, float aspect, float t, vec3 c1, vec3 c2) {
  if (moodId < 0.5) {
    // 0: arcade-prism (kinetic floodlights & prism diagonal rays)
    float beam1 = pow(max(0.0, sin((uv.x * 3.6 + uv.y * 1.6 - t * 0.38) * 3.14159)), 6.0);
    float beam2 = pow(max(0.0, sin((uv.x * 2.3 - uv.y * 2.1 + t * 0.28) * 3.14159)), 8.0);
    return c1 * beam1 * 0.1 + c2 * beam2 * 0.09;
  } else if (moodId < 1.5) {
    // 1: ember-forge (rising warm torchlight noise & flicker)
    float n1 = noise(flowUv * 4.5 + vec2(0.0, -t * 0.65));
    float n2 = noise(flowUv * 9.0 + vec2(t * 0.25, -t * 1.1));
    float ember = smoothstep(0.62, 0.96, n1 * 0.6 + n2 * 0.4) * (1.0 - uv.y * 0.48);
    return mix(c1, c2, n2) * ember * 0.25;
  } else if (moodId < 2.5) {
    // 2: chrono-grid (concentric holographic radar rings + precision sweep)
    vec2 center = vec2(0.66 + uTilt.x * 0.04, 0.52 + uTilt.y * 0.04);
    float r = length((uv - center) * vec2(aspect, 1.0));
    float ring = smoothstep(0.012, 0.0, abs(fract(r * 4.5 - t * 0.18) - 0.5) - 0.465);
    float ringFade = exp(-r * 1.55);
    return mix(c1, c2, 0.3) * ring * ringFade * 0.22;
  } else if (moodId < 3.5) {
    // 3: neon-vapor (rainy rooftop neon vertical light streaks & anamorphic bloom)
    float colNoise = noise(vec2(uv.x * 32.0, t * 0.15));
    float rain = noise(vec2(uv.x * 65.0, uv.y * 4.5 + t * 2.8));
    float streak = smoothstep(0.76, 0.96, rain) * 0.09;
    float anamorphic = exp(-abs(uv.y - 0.52) * 14.0) * (0.5 + 0.5 * colNoise);
    return mix(c1, c2, uv.x) * anamorphic * 0.19 + vec3(0.85, 0.95, 1.0) * streak;
  } else if (moodId < 4.5) {
    // 4: abyss-caustic (underwater volumetric shafts + rippling caustic net)
    float cA = sin(flowUv.x * 7.5 + sin(flowUv.y * 5.0 + t * 0.5) * 1.4 + t * 0.35);
    float cB = cos(flowUv.y * 6.0 - sin(flowUv.x * 4.5 - t * 0.4) * 1.3);
    float caustic = pow(max(0.0, cA * cB), 3.0) * smoothstep(0.1, 0.95, uv.y);
    float shaft = exp(-pow((uv.x - 0.62 - (1.0 - uv.y) * 0.16) * 4.2, 2.0)) * uv.y;
    return c1 * caustic * 0.19 + mix(c1, vec3(0.8, 0.95, 1.0), 0.4) * shaft * 0.17;
  } else {
    // 5: dusk-horizon (warm sunset band & soft atmospheric haze)
    float band = exp(-abs(uv.y - 0.56) * 4.8);
    float haze = noise(flowUv * 2.8 + vec2(t * 0.12, 0.0));
    return mix(c1, c2, uv.x * 0.7 + haze * 0.3) * band * 0.2;
  }
}

void main() {
  if (uVisibility <= 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float t = uReducedMotion > 0.5 ? 0.0 : uTime;

  float tr = clamp(uTransition, 0.0, 1.0);
  float trEase = tr * tr * (3.0 - 2.0 * tr);
  float trPeak = sin(tr * 3.14159265);
  float warpEnergy = uReducedMotion > 0.5 ? 0.0 : clamp(uWarpEnergy, 0.0, 1.8);
  float warpVel = uReducedMotion > 0.5 ? 0.0 : uWarpVel;

  // Vertical kinetic wipe position (dir >= 0 = going to next/downward stack -> energy sweeps upward from bottom)
  float sweepPos = uDirection >= 0.0 ? (1.0 - tr) : tr;

  // Subtle vertical lens warp & drag parallax
  vec2 centered = uv - 0.5;
  float radialDist = length(centered * vec2(aspect * 0.65, 1.0));
  vec2 warpUv = uv;
  warpUv.y += uDragShift * 0.095 + warpVel * 0.036 * (0.35 + radialDist);
  warpUv.x += centered.x * warpEnergy * 0.035 * (uv.y - 0.5) * uDirection;

  // Parallax shifted coordinates for living light-field
  vec2 drift = vec2(sin(t * 0.19) * 0.011, cos(t * 0.15) * 0.009);
  vec2 parallaxUv = warpUv - uTilt * 0.022 + drift;
  vec2 artUv = coverUv(parallaxUv, aspect, 16.0 / 9.0);

  // Sample real cover art as a silky atmospheric graded light-field with vertical motion blur during warp
  float chromaAmt = 0.006 + trPeak * 0.02 + warpEnergy * 0.014;
  float blurSpread = 0.046 + trPeak * 0.018;
  float stretchY = clamp(abs(warpVel) * 0.45 + abs(uDragShift) * 0.25, 0.0, 1.2);
  vec3 curArt = mix(uColor * 0.16, uColor2 * 0.14, uv.y);
  if (uHasCurTex > 0.5) {
    curArt = sampleAtmosphericArt(uTexCur, artUv, blurSpread, chromaAmt, stretchY);
  }

  // Vertical angled prism curtain crossfade between previous and current cover art.
  // The previous cover is only sampled while a transition is actually running
  // (uniform branch): idle frames skip ~26 texture taps per pixel on mobile GPUs.
  float vertDiag = uv.y + (uv.x - 0.5) * 0.14 * uDirection;
  vec3 baseArt = curArt;
  if (tr > 0.001) {
    vec3 prevArt = uPrevColor * 0.14;
    if (uHasPrevTex > 0.5) {
      prevArt = sampleAtmosphericArt(uTexPrev, artUv, blurSpread, chromaAmt, stretchY);
    }
    float wipeMask = smoothstep(sweepPos - 0.22, sweepPos + 0.22, vertDiag);
    float mixFactor = uDirection >= 0.0 ? (1.0 - wipeMask) : wipeMask;
    float artBlend = mix(1.0 - trEase, mixFactor, 0.7);
    baseArt = mix(prevArt, curArt, clamp(artBlend, 0.0, 1.0));
  }

  // Deep obsidian console grading with rich dual-tone color bleed
  float luma = dot(baseArt, vec3(0.299, 0.587, 0.114));
  vec3 saturatedArt = mix(vec3(luma), baseArt, 1.48);
  vec3 col = vec3(0.016, 0.02, 0.034) + saturatedArt * 0.27;

  // Atmospheric dual-tone studio light sources responding to vertical velocity
  vec2 lightA = vec2(0.74 + uTilt.x * 0.06, 0.56 + uTilt.y * 0.05 - uDragShift * 0.18 - warpVel * 0.08);
  vec2 lightB = vec2(0.16 - uTilt.x * 0.04, 0.24 - uTilt.y * 0.04 + uDragShift * 0.14 + warpVel * 0.06);
  vec2 dA = (uv - lightA) * vec2(aspect, 1.0);
  vec2 dB = (uv - lightB) * vec2(aspect, 1.0);
  float glowA = exp(-dot(dA, dA) * 2.0);
  float glowB = exp(-dot(dB, dB) * 2.4);
  col += uColor * glowA * (0.22 + warpEnergy * 0.09);
  col += uColor2 * glowB * (0.17 + warpEnergy * 0.07);

  // Perspective 3D hardware floor grid (accelerates vertically with velocity warp!)
  float horizon = 0.44 + uTilt.y * 0.035 - uDragShift * 0.045;
  if (uv.y < horizon) {
    float depth = max(0.018, horizon - uv.y);
    float perspZ = 0.26 / depth;
    float perspX = (uv.x - 0.5 - uTilt.x * 0.08) * aspect * perspZ;
    float scrollZ = perspZ + t * 0.44 + warpVel * 1.45 + uDragShift * 2.2;

    float gx = abs(fract(perspX * 0.85 + 0.5) - 0.5);
    float gz = abs(fract(scrollZ * 0.65) - 0.5);
    float lineX = smoothstep(0.038, 0.0, gx);
    float lineZ = smoothstep(0.044 + warpEnergy * 0.018, 0.0, gz);
    float grid = max(lineX, lineZ);

    float fadeHorizon = smoothstep(0.0, 0.16, depth);
    float fadeBottom = smoothstep(0.0, 0.18, uv.y);
    float gridFade = fadeHorizon * (0.28 + 0.72 * fadeBottom) * exp(-perspZ * 0.14);

    vec3 gridTint = mix(uColor, uColor2, smoothstep(0.15, 0.85, uv.x));
    col += gridTint * grid * gridFade * (0.24 + warpEnergy * 0.16);

    // Horizon glow line
    float hLine = exp(-depth * 34.0);
    col += mix(uColor, vec3(1.0), 0.35) * hLine * (0.16 + warpEnergy * 0.14);
  }

  // Smoothly morphed per-game Shader Mood reactive atmosphere
  vec2 flowUv = vec2(uv.x * aspect, uv.y + uDragShift * 0.15);
  vec3 curMoodCol = evalMoodLayer(uMood, uv, flowUv, aspect, t, uColor, uColor2);
  if (uMoodMix < 0.995) {
    vec3 prevMoodCol = evalMoodLayer(uPrevMood, uv, flowUv, aspect, t, uPrevColor, uColor2);
    col += mix(prevMoodCol, curMoodCol, smoothstep(0.0, 1.0, uMoodMix));
  } else {
    col += curMoodCol;
  }

  // Drifting spark field — two parallax depths that idle-drift upward and
  // rush/streak along the travel direction during stack transitions.
  SPK vec2 sparkUv = vec2(uv.x * aspect, uv.y + uDragShift * 0.12);
  float sparkStretch = clamp(abs(warpVel) * 1.6 + abs(uDragShift) * 0.8, 0.0, 3.5);
  float sparks =
    sparkLayer(sparkUv, 9.0, 1.0, 24.0, 3.0, sparkStretch, t) * 0.75 +
    sparkLayer(sparkUv, 16.0, 0.8, 48.0, 17.0, sparkStretch * 0.7, t) * 0.45;
  // Portrait phones: keep the lower command-deck text zone calmer
  float portrait = 1.0 - smoothstep(0.8, 1.1, aspect);
  float sparkMask = mix(1.0, 0.35 + 0.65 * smoothstep(0.2, 0.62, uv.y), portrait);
  vec3 sparkCol = mix(mix(uColor, uColor2, uv.y), vec3(1.0), 0.42);
  col += sparkCol * sparks * sparkMask * (0.3 + warpEnergy * 0.38);

  // Interactive pointer light-field bloom
  vec2 pDelta = (uv - uMouse) * vec2(aspect, 1.0);
  float pointerGlow = exp(-dot(pDelta, pDelta) * 5.2);
  col += mix(uColor, vec3(1.0), 0.25) * pointerGlow * 0.12;

  // VERTICAL VELOCITY WARP: Speed-Streak Hyperdrive Burst + Kinetic Prism Curtain
  if (warpEnergy > 0.005 || tr > 0.001) {
    if (uReducedMotion > 0.5) {
      col += uColor * trPeak * 0.16;
    } else {
      // 1. High-speed vertical speed-streaks rushing in the exact direction of travel
      float streakFlow = uv.y * 1.45 - t * 3.4 * uDirection - warpVel * 1.1;
      float colLane1 = floor(uv.x * 54.0);
      float colLane2 = floor(uv.x * 108.0);
      float laneRand1 = hash(vec2(colLane1, 17.3));
      float laneRand2 = hash(vec2(colLane2, 41.9));

      float streakNoise1 = noise(vec2(colLane1 * 0.73, streakFlow * (2.6 + laneRand1 * 3.2) + laneRand1 * 19.0));
      float streakNoise2 = noise(vec2(colLane2 * 1.17, streakFlow * (4.2 + laneRand2 * 4.5) + laneRand2 * 31.0));

      float s1 = smoothstep(0.74, 0.97, streakNoise1) * step(0.45, laneRand1);
      float s2 = smoothstep(0.80, 0.98, streakNoise2) * step(0.58, laneRand2);

      // Edge-biased tunnel vignette so streaks frame the cartridge cleanly without washing out text
      float edgeMask = smoothstep(0.14, 0.85, abs(uv.x - 0.44) * 1.35 + 0.18);
      vec3 streakColor1 = mix(uColor, vec3(1.0), 0.45);
      vec3 streakColor2 = mix(uColor2, uColor, laneRand2);

      // RGB chromatic offset on fast streaks
      float sR = smoothstep(0.76, 0.97, noise(vec2(colLane1 * 0.73, (streakFlow + 0.03 * uDirection) * (2.6 + laneRand1 * 3.2) + laneRand1 * 19.0)));
      float sB = smoothstep(0.76, 0.97, noise(vec2(colLane1 * 0.73, (streakFlow - 0.03 * uDirection) * (2.6 + laneRand1 * 3.2) + laneRand1 * 19.0)));
      vec3 chromaStreaks = vec3(sR, s1, sB) * streakColor1 * 0.36 + streakColor2 * s2 * 0.28;
      col += chromaStreaks * warpEnergy * (0.45 + 0.85 * edgeMask);

      // 2. Vertical chromatic prism shockwave curtain sweeping across Y
      if (tr > 0.001) {
        float distToSweep = abs(vertDiag - sweepPos);
        float coreBeam = exp(-distToSweep * 18.0) * trPeak;
        float rWave = exp(-abs((vertDiag + 0.028 * trPeak * uDirection) - sweepPos) * 14.0) * trPeak;
        float gWave = exp(-abs(vertDiag - sweepPos) * 15.0) * trPeak;
        float bWave = exp(-abs((vertDiag - 0.028 * trPeak * uDirection) - sweepPos) * 14.0) * trPeak;

        vec3 chromaWave = vec3(rWave, gWave, bWave) * mix(uPrevColor, uColor, 0.65);
        col += chromaWave * 0.56 + mix(uColor, vec3(1.0), 0.55) * coreBeam * 0.42;

        // Kinetic scan-slice flashes
        float sliceId = floor(uv.x * 28.0);
        float sliceRand = hash(vec2(sliceId, floor(uTime * 28.0)));
        float sliceMask = step(0.78, sliceRand) * trPeak * exp(-distToSweep * 7.5);
        col += mix(uColor2, uColor, sliceRand) * sliceMask * 0.24;
      }
    }
  }

  // Subtle hardware aperture micro-scanlines & vignette framing
  float scan = sin(uv.y * uResolution.y * 0.9) * 0.5 + 0.5;
  col *= 0.965 + 0.035 * scan;

  vec2 vigUv = (uv - 0.5) * vec2(1.15, 1.25);
  float vig = clamp(1.0 - dot(vigUv, vigUv) * 0.65, 0.28, 1.0);
  col *= vig;

  // Extra clean left-side contrast gradient on wide desktop for HUD legibility
  float desktopFactor = smoothstep(0.9, 1.35, aspect);
  float leftShade = mix(1.0, mix(0.68, 1.0, smoothstep(0.0, 0.55, uv.x)), desktopFactor);
  col *= leftShade;

  gl_FragColor = vec4(col, uVisibility);
}
`;

export interface StageThemePayload {
  cover: string;
  accentVec3: [number, number, number];
  accentSecondaryVec3: [number, number, number];
  shaderMood: ShaderMood;
}

export interface AmbientShaderController {
  setTheme: (payload: StageThemePayload, direction?: number, triggerSweep?: boolean, velocityBoost?: number) => void;
  setDragImpulse: (normDeltaY: number) => void;
  setPlayMode: (playing: boolean) => void;
  setPointer: (normX: number, normY: number) => void;
  destroy: () => void;
  readonly isWebGL: boolean;
}

export function createAmbientShader(
  canvas: HTMLCanvasElement,
  fallbackHost: HTMLElement,
  initial: StageThemePayload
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
    powerPreference: 'high-performance',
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
    color2: gl.getUniformLocation(program, 'uColor2'),
    prevColor: gl.getUniformLocation(program, 'uPrevColor'),
    mouse: gl.getUniformLocation(program, 'uMouse'),
    tilt: gl.getUniformLocation(program, 'uTilt'),
    transition: gl.getUniformLocation(program, 'uTransition'),
    direction: gl.getUniformLocation(program, 'uDirection'),
    warpVel: gl.getUniformLocation(program, 'uWarpVel'),
    warpEnergy: gl.getUniformLocation(program, 'uWarpEnergy'),
    dragShift: gl.getUniformLocation(program, 'uDragShift'),
    visibility: gl.getUniformLocation(program, 'uVisibility'),
    reducedMotion: gl.getUniformLocation(program, 'uReducedMotion'),
    mood: gl.getUniformLocation(program, 'uMood'),
    prevMood: gl.getUniformLocation(program, 'uPrevMood'),
    moodMix: gl.getUniformLocation(program, 'uMoodMix'),
    hasCurTex: gl.getUniformLocation(program, 'uHasCurTex'),
    hasPrevTex: gl.getUniformLocation(program, 'uHasPrevTex'),
    texCur: gl.getUniformLocation(program, 'uTexCur'),
    texPrev: gl.getUniformLocation(program, 'uTexPrev'),
    sparkScroll: gl.getUniformLocation(program, 'uSparkScroll'),
  };

  // Texture cache by cover path
  const texCache = new Map<string, WebGLTexture>();
  const pendingLoads = new Set<string>();
  const fallbackTex = createSolidTexture(gl, 12, 16, 26);

  let curTex: WebGLTexture | null = null;
  let prevTex: WebGLTexture | null = null;
  let activeCoverUrl = initial.cover;

  let currentColor: [number, number, number] = [...initial.accentVec3];
  let targetColor: [number, number, number] = [...initial.accentVec3];
  let currentColor2: [number, number, number] = [...initial.accentSecondaryVec3];
  let targetColor2: [number, number, number] = [...initial.accentSecondaryVec3];
  let prevColor: [number, number, number] = [...initial.accentVec3];
  let currentMood = MOOD_INDEX[initial.shaderMood] ?? 0;
  let prevMood = currentMood;
  let moodMix = 1.0;

  let mouse: [number, number] = [0.68, 0.52];
  let targetMouse: [number, number] = [0.68, 0.52];
  let tilt: [number, number] = [0, 0];
  let targetTilt: [number, number] = [0, 0];

  let transition = 0;
  let direction = 1;
  let warpVel = 0;
  let warpEnergy = 0;
  let dragShift = 0;
  let targetDragShift = 0;
  let visibility = 1;
  let targetVisibility = 1;
  let rafId = 0;
  let lastFrame = performance.now();
  let elapsed = 0;
  let destroyed = false;
  let contextLost = false;

  // Spark field scroll (integrated so speed changes never cause jumps). Wrapped
  // at 120: a whole number of hash periods for both spark layers → seamless.
  const SPARK_WRAP = 120;
  let sparkScroll = 0;

  // Adaptive resolution: if the GPU can't hold ~50fps, step the backing store
  // down (never up again in-session, so it can't oscillate). The light-field is
  // soft by design, so lower res is visually near-identical but much cheaper.
  let qualityScale = 1;
  let perfFrames = 0;
  let perfAccum = 0;
  let perfWarmup = 45;

  const uploadImageTexture = (url: string, img: HTMLImageElement): WebGLTexture | null => {
    if (destroyed || contextLost) return null;
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    } catch {
      gl.deleteTexture(tex);
      return null;
    }
    texCache.set(url, tex);
    return tex;
  };

  const requestCoverTexture = (url: string, isInitial = false): void => {
    const cached = texCache.get(url);
    if (cached) {
      if (url === activeCoverUrl) {
        if (!isInitial && curTex && curTex !== cached) {
          prevTex = curTex;
        }
        curTex = cached;
        ensureLoop();
      }
      return;
    }

    if (pendingLoads.has(url)) return;
    pendingLoads.add(url);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      pendingLoads.delete(url);
      const tex = uploadImageTexture(url, img);
      if (tex && url === activeCoverUrl) {
        if (!isInitial && curTex && curTex !== tex) {
          prevTex = curTex;
        }
        curTex = tex;
        ensureLoop();
      }
    };
    img.onerror = () => {
      pendingLoads.delete(url);
    };
    img.src = url;
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * qualityScale;
    const width = Math.max(1, Math.min(1680, Math.floor(window.innerWidth * dpr)));
    const height = Math.max(1, Math.min(1050, Math.floor(window.innerHeight * dpr)));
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
    fallbackHost.classList.add('is-active');
  };

  const onContextRestored = () => {
    contextLost = false;
    fallbackHost.classList.remove('is-active');
    ensureLoop();
  };

  window.addEventListener('resize', resize, { passive: true });
  reducedMotionQuery.addEventListener('change', onMotionChange);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  resize();
  requestCoverTexture(initial.cover, true);

  const renderFrame = (now: number) => {
    rafId = 0;
    if (destroyed || contextLost) return;

    const rawDt = (now - lastFrame) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    lastFrame = now;
    elapsed += dt;

    // Frame-time governor (skips warm-up + long stalls such as tab switches)
    if (perfWarmup > 0) {
      perfWarmup -= 1;
    } else if (rawDt < 0.25 && visibility > 0.5 && qualityScale > 0.5) {
      perfAccum += rawDt;
      perfFrames += 1;
      if (perfFrames >= 90) {
        if (perfAccum / perfFrames > 0.02) {
          qualityScale = Math.max(0.5, qualityScale * 0.8);
          resize();
          perfWarmup = 30;
        }
        perfAccum = 0;
        perfFrames = 0;
      }
    }

    const colorLerp = 1 - Math.exp(-dt * 7.5);
    for (let i = 0; i < 3; i++) {
      currentColor[i] += (targetColor[i] - currentColor[i]) * colorLerp;
      currentColor2[i] += (targetColor2[i] - currentColor2[i]) * colorLerp;
    }

    if (moodMix < 1.0) {
      moodMix = Math.min(1.0, moodMix + dt * 2.6);
    }

    const pointerLerp = 1 - Math.exp(-dt * 5.2);
    mouse[0] += (targetMouse[0] - mouse[0]) * pointerLerp;
    mouse[1] += (targetMouse[1] - mouse[1]) * pointerLerp;
    tilt[0] += (targetTilt[0] - tilt[0]) * pointerLerp;
    tilt[1] += (targetTilt[1] - tilt[1]) * pointerLerp;

    const dragLerp = 1 - Math.exp(-dt * 16.0);
    dragShift += (targetDragShift - dragShift) * dragLerp;

    // Exponential decay on vertical velocity warp burst
    const warpDecay = Math.exp(-dt * 5.6);
    warpVel *= warpDecay;
    if (Math.abs(warpVel) < 0.002) warpVel = 0;

    warpEnergy *= Math.exp(-dt * 4.4);
    if (warpEnergy < 0.002) warpEnergy = 0;

    if (!reducedMotion) {
      // Idle drift + a rush in the travel direction while the warp decays
      sparkScroll += dt * (0.35 + warpVel * 9.0);
      sparkScroll = ((sparkScroll % SPARK_WRAP) + SPARK_WRAP) % SPARK_WRAP;
    }

    const visLerp = 1 - Math.exp(-dt * 9.0);
    visibility += (targetVisibility - visibility) * visLerp;
    if (Math.abs(targetVisibility - visibility) < 0.004) {
      visibility = targetVisibility;
    }

    if (transition > 0) {
      transition = Math.max(0, transition - dt * (reducedMotion ? 3.2 : 2.25));
    }

    gl.useProgram(program);
    gl.disable(gl.BLEND);
    gl.clearColor(0.016, 0.02, 0.034, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curTex ?? fallbackTex);
    gl.uniform1i(uniforms.texCur, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevTex ?? curTex ?? fallbackTex);
    gl.uniform1i(uniforms.texPrev, 1);

    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, elapsed);
    gl.uniform3f(uniforms.color, currentColor[0], currentColor[1], currentColor[2]);
    gl.uniform3f(uniforms.color2, currentColor2[0], currentColor2[1], currentColor2[2]);
    gl.uniform3f(uniforms.prevColor, prevColor[0], prevColor[1], prevColor[2]);
    gl.uniform2f(uniforms.mouse, mouse[0], mouse[1]);
    gl.uniform2f(uniforms.tilt, tilt[0], tilt[1]);
    gl.uniform1f(uniforms.transition, transition);
    gl.uniform1f(uniforms.direction, direction);
    gl.uniform1f(uniforms.warpVel, warpVel);
    gl.uniform1f(uniforms.warpEnergy, warpEnergy);
    gl.uniform1f(uniforms.dragShift, dragShift);
    gl.uniform1f(uniforms.visibility, visibility);
    gl.uniform1f(uniforms.reducedMotion, reducedMotion ? 1.0 : 0.0);
    gl.uniform1f(uniforms.mood, currentMood);
    gl.uniform1f(uniforms.prevMood, prevMood);
    gl.uniform1f(uniforms.moodMix, moodMix);
    gl.uniform1f(uniforms.hasCurTex, curTex ? 1.0 : 0.0);
    gl.uniform1f(uniforms.hasPrevTex, prevTex ? 1.0 : 0.0);
    gl.uniform1f(uniforms.sparkScroll, sparkScroll);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    const stillAnimating =
      visibility > 0.004 ||
      targetVisibility > 0.004 ||
      transition > 0.001 ||
      warpEnergy > 0.003 ||
      Math.abs(dragShift) > 0.002;

    if (
      stillAnimating &&
      !(reducedMotion && transition <= 0.001 && Math.abs(visibility - targetVisibility) < 0.005)
    ) {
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
    setTheme(payload, dir = 1, triggerSweep = true, velocityBoost = 1.0) {
      prevColor = [...currentColor];
      targetColor = [...payload.accentVec3];
      targetColor2 = [...payload.accentSecondaryVec3];

      const nextMood = MOOD_INDEX[payload.shaderMood] ?? 0;
      if (nextMood !== currentMood) {
        prevMood = currentMood;
        currentMood = nextMood;
        moodMix = triggerSweep ? 0.0 : 1.0;
      }

      direction = dir >= 0 ? 1 : -1;

      if (payload.cover !== activeCoverUrl) {
        if (curTex) {
          prevTex = curTex;
        }
        activeCoverUrl = payload.cover;
        requestCoverTexture(payload.cover, !triggerSweep);
      }

      if (triggerSweep) {
        transition = 1.0;
        const boost = Math.max(0.7, Math.min(1.65, velocityBoost));
        warpVel = Math.max(-2.6, Math.min(2.6, warpVel * 0.35 + direction * 1.35 * boost));
        warpEnergy = Math.min(1.75, Math.max(warpEnergy * 0.55, 1.05 * boost));
      }
      ensureLoop();
    },
    setDragImpulse(normDeltaY) {
      targetDragShift = Math.max(-1, Math.min(1, normDeltaY));
      if (Math.abs(normDeltaY) > 0.02) {
        warpEnergy = Math.max(warpEnergy, Math.min(0.65, Math.abs(normDeltaY) * 0.72));
        direction = normDeltaY < 0 ? 1 : -1;
      }
      ensureLoop();
    },
    setPlayMode(playing) {
      targetVisibility = playing ? 0 : 1;
      ensureLoop();
    },
    setPointer(normX, normY) {
      targetMouse = [normX, normY];
      targetTilt = [(normX - 0.5) * 2, (normY - 0.5) * 2];
      if (reducedMotion) ensureLoop();
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      reducedMotionQuery.removeEventListener('change', onMotionChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      texCache.forEach((tex) => gl.deleteTexture(tex));
      texCache.clear();
      if (fallbackTex) gl.deleteTexture(fallbackTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function createSolidTexture(
  gl: WebGLRenderingContext,
  r: number,
  g: number,
  b: number
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([r, g, b, 255])
  );
  return tex;
}

function createCssFallback(
  canvas: HTMLCanvasElement,
  fallbackHost: HTMLElement
): AmbientShaderController {
  canvas.style.display = 'none';
  fallbackHost.classList.add('is-active');

  return {
    isWebGL: false,
    setTheme() {
      // Handled by CSS custom properties
    },
    setDragImpulse() {
      // No-op in CSS fallback
    },
    setPlayMode(playing) {
      fallbackHost.classList.toggle('is-hidden', playing);
    },
    setPointer() {
      // No-op in CSS fallback
    },
    destroy() {
      // No-op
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
