import {
  FaceLockProfile,
  Scene4DFxState,
  Scene4DItem,
  SceneVisualMode,
  SceneVisualTheme,
  StudioEditorState,
} from "../types/studio";

export interface VisualThemeMeta {
  id: SceneVisualTheme;
  labelHi: string;
  primaryHex: string;
  secondaryHex: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  glowHex: string;
}

export const VISUAL_THEMES: Record<SceneVisualTheme, VisualThemeMeta> = {
  "cyber-city": {
    id: "cyber-city",
    labelHi: "साइबर सिटी 3D",
    primaryHex: "#22D3EE",
    secondaryHex: "#A855F7",
    skyTop: "#050714",
    skyMid: "#0E1330",
    skyBottom: "#1B0C2E",
    glowHex: "#22D3EE",
  },
  "space-galaxy": {
    id: "space-galaxy",
    labelHi: "स्पेस गैलेक्सी",
    primaryHex: "#60A5FA",
    secondaryHex: "#C084FC",
    skyTop: "#03040E",
    skyMid: "#0C102B",
    skyBottom: "#1E1038",
    glowHex: "#818CF8",
  },
  "ai-lab": {
    id: "ai-lab",
    labelHi: "फ्यूचर AI लैब",
    primaryHex: "#06B6D4",
    secondaryHex: "#8B5CF6",
    skyTop: "#030812",
    skyMid: "#07182B",
    skyBottom: "#120B29",
    glowHex: "#22D3EE",
  },
  "fire-action": {
    id: "fire-action",
    labelHi: "फायर एक्शन 4D",
    primaryHex: "#F97316",
    secondaryHex: "#EF4444",
    skyTop: "#0F0404",
    skyMid: "#2A0A08",
    skyBottom: "#451307",
    glowHex: "#FB923C",
  },
  "ocean-storm": {
    id: "ocean-storm",
    labelHi: "समुद्री तूफ़ान",
    primaryHex: "#38BDF8",
    secondaryHex: "#6366F1",
    skyTop: "#030A14",
    skyMid: "#092136",
    skyBottom: "#0B1629",
    glowHex: "#38BDF8",
  },
  "nature-temple": {
    id: "nature-temple",
    labelHi: "पहाड़ व स्वर्ण किरणें",
    primaryHex: "#FBBF24",
    secondaryHex: "#10B981",
    skyTop: "#081421",
    skyMid: "#1B2E3B",
    skyBottom: "#2F1D1B",
    glowHex: "#FCD34D",
  },
  "neon-cinematic": {
    id: "neon-cinematic",
    labelHi: "नियॉन पोर्टल 4D",
    primaryHex: "#22D3EE",
    secondaryHex: "#EC4899",
    skyTop: "#060414",
    skyMid: "#13092C",
    skyBottom: "#1D0E36",
    glowHex: "#A855F7",
  },
};

export function detectVisualTheme(text: string): SceneVisualTheme {
  const s = text.toLowerCase();

  if (
    /space|galaxy|planet|star|cosmos|orbit|moon|mars|nebula|rocket|astronaut|अंतरिक्ष|तारे|चाँद|चांद|ग्रह|रॉकेट|गैलेक्सी|ब्रह्मांड|universe|black hole/.test(
      s
    )
  ) {
    return "space-galaxy";
  }

  if (
    /fire|flame|volcano|lava|explosion|dragon|battle|war|inferno|ember|spark|आग|अग्नि|ज्वालामुखी|धमाका|चिंगारी|युद्ध|लावा|तबाही|शेर|गुस्सा/.test(
      s
    )
  ) {
    return "fire-action";
  }

  if (
    /ocean|sea|water|wave|beach|ship|storm|river|rain|समुद्र|पानी|लहर|नदी|जहाज़|जहाज|तूफ़ान|तूफान|झील|समंदर|underwater/.test(
      s
    )
  ) {
    return "ocean-storm";
  }

  if (
    /mountain|forest|tree|jungle|temple|sunrise|sunset|village|nature|snow|himalaya|पहाड़|पहाड|जंगल|मंदिर|सूरज|प्रकृति|गाँव|गांव|हिमालय|बर्फ|सुबह|पेड़/.test(
      s
    )
  ) {
    return "nature-temple";
  }

  if (
    /ai |robot|lab|core|matrix|hologram|chip|circuit|quantum|science|tech|futuristic lab|रोबोट|लैब|कोर|टेक|विज्ञान|मशीन|कंप्यूटर|होलोग्राम/.test(
      s
    )
  ) {
    return "ai-lab";
  }

  if (
    /city|mumbai|tokyo|delhi|rooftop|cyber|neon|street|building|car|skyline|night|शहर|मुंबई|दिल्ली|छत|सड़क|बिल्डिंग|कार|रात|मेट्रो|हाईवे|ट्रैफिक/.test(
      s
    )
  ) {
    return "cyber-city";
  }

  return "neon-cinematic";
}

export interface EngineParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  size: number;
  phase: number;
  hueOffset: number;
}

export interface RainDrop {
  x: number;
  y: number;
  z: number;
  len: number;
  speed: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hue: number;
}

export interface EngineState {
  particles: EngineParticle[];
  stars: EngineParticle[];
  rain: RainDrop[];
  sparks: SparkParticle[];
  buildings: Array<{
    x: number;
    z: number;
    w: number;
    h: number;
    side: -1 | 1;
    hueShift: number;
    windowSeed: number;
  }>;
  waves: Array<{ z: number; phase: number; amp: number }>;
  mountains: Array<{ x: number; h: number; w: number; layer: number }>;
  monoliths: Array<{ x: number; y: number; z: number; size: number; speed: number; rot: number }>;
  initialized: boolean;
}

export function createEngineState(): EngineState {
  return {
    particles: [],
    stars: [],
    rain: [],
    sparks: [],
    buildings: [],
    waves: [],
    mountains: [],
    monoliths: [],
    initialized: false,
  };
}

function ensureInitialized(state: EngineState) {
  if (state.initialized) return;
  state.initialized = true;

  state.particles = Array.from({ length: 95 }, () => ({
    x: (Math.random() - 0.5) * 2.6,
    y: (Math.random() - 0.5) * 2.0,
    z: 0.15 + Math.random() * 1.9,
    speed: 0.18 + Math.random() * 0.48,
    size: 1.5 + Math.random() * 4.5,
    phase: Math.random() * Math.PI * 2,
    hueOffset: (Math.random() - 0.5) * 35,
  }));

  state.stars = Array.from({ length: 160 }, () => ({
    x: (Math.random() - 0.5) * 3.2,
    y: (Math.random() - 0.5) * 2.2,
    z: 0.1 + Math.random() * 1.8,
    speed: 0.12 + Math.random() * 0.4,
    size: 0.8 + Math.random() * 2.4,
    phase: Math.random() * Math.PI * 2,
    hueOffset: Math.random(),
  }));

  state.rain = Array.from({ length: 130 }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: 0.3 + Math.random() * 0.7,
    len: 18 + Math.random() * 34,
    speed: 0.9 + Math.random() * 1.35,
  }));

  state.sparks = Array.from({ length: 75 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.12,
    vy: -(0.18 + Math.random() * 0.32),
    size: 1.8 + Math.random() * 4.2,
    life: Math.random(),
    maxLife: 0.55 + Math.random() * 0.95,
    hue: 12 + Math.random() * 32,
  }));

  state.buildings = Array.from({ length: 34 }, (_, i) => {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    return {
      x: side * (0.48 + Math.random() * 1.35),
      z: 0.15 + (i / 34) * 2.6,
      w: 0.22 + Math.random() * 0.34,
      h: 0.45 + Math.random() * 1.55,
      side,
      hueShift: Math.random(),
      windowSeed: Math.floor(Math.random() * 999),
    };
  });

  state.waves = Array.from({ length: 18 }, (_, i) => ({
    z: i / 18,
    phase: i * 0.55,
    amp: 14 + (i / 18) * 32,
  }));

  state.mountains = Array.from({ length: 22 }, (_, i) => ({
    x: (i / 21) * 1.6 - 0.3,
    h: 0.18 + Math.random() * 0.34,
    w: 0.22 + Math.random() * 0.26,
    layer: i % 3,
  }));

  state.monoliths = Array.from({ length: 24 }, () => ({
    x: (Math.random() - 0.5) * 2.4,
    y: (Math.random() - 0.5) * 1.6,
    z: 0.25 + Math.random() * 2.4,
    size: 0.08 + Math.random() * 0.16,
    speed: 0.25 + Math.random() * 0.45,
    rot: Math.random() * Math.PI * 2,
  }));
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function rotateY(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

function rotateX(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
}

function rotateZ(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z };
}

function project3D(
  v: Vec3,
  w: number,
  h: number,
  fov: number,
  camZ: number,
  offsetX: number,
  offsetY: number
): { x: number; y: number; scale: number; z: number } | null {
  const z = v.z + camZ;
  if (z <= 0.08) return null;
  const scale = fov / z;
  return {
    x: w * 0.5 + offsetX + v.x * scale,
    y: h * 0.5 + offsetY + v.y * scale,
    scale,
    z,
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) || 34;
  const g = parseInt(clean.slice(2, 4), 16) || 211;
  const b = parseInt(clean.slice(4, 6), 16) || 238;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawVolumetricRays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  originX: number,
  originY: number,
  timeSec: number,
  primary: string,
  secondary: string,
  intensity: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const rayCount = 7;
  for (let i = 0; i < rayCount; i++) {
    const angle =
      -Math.PI * 0.85 +
      (i / (rayCount - 1)) * Math.PI * 1.15 +
      Math.sin(timeSec * 0.45 + i * 1.3) * 0.14;
    const length = Math.max(w, h) * 1.35;
    const spread = 0.08 + Math.sin(timeSec * 0.8 + i) * 0.025;
    const grad = ctx.createLinearGradient(
      originX,
      originY,
      originX + Math.cos(angle) * length,
      originY + Math.sin(angle) * length
    );
    const col = i % 2 === 0 ? primary : secondary;
    grad.addColorStop(0, hexToRgba(col, 0.24 * intensity));
    grad.addColorStop(0.45, hexToRgba(col, 0.07 * intensity));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(
      originX + Math.cos(angle - spread) * length,
      originY + Math.sin(angle - spread) * length
    );
    ctx.lineTo(
      originX + Math.cos(angle + spread) * length,
      originY + Math.sin(angle + spread) * length
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPerspectiveGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  vanishX: number,
  timeSec: number,
  speed: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.lineWidth = 1.4;

  for (let i = -9; i <= 9; i++) {
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 18, horizonY);
    ctx.lineTo(vanishX + i * (w * 0.22), h + 40);
    ctx.stroke();
  }

  const rows = 10;
  for (let r = 0; r < rows; r++) {
    const t = ((r / rows) + ((timeSec * speed) % (1 / rows)));
    const y = horizonY + Math.pow(t, 2.05) * (h - horizonY + 30);
    ctx.globalAlpha = Math.min(1, t * 1.45);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWirePolyhedron(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fov: number,
  camZ: number,
  rotXVal: number,
  rotYVal: number,
  rotZVal: number,
  radius: number,
  offsetX: number,
  offsetY: number,
  color: string,
  fillAlpha: number
) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts: Vec3[] = [
    { x: -1, y: phi, z: 0 },
    { x: 1, y: phi, z: 0 },
    { x: -1, y: -phi, z: 0 },
    { x: 1, y: -phi, z: 0 },
    { x: 0, y: -1, z: phi },
    { x: 0, y: 1, z: phi },
    { x: 0, y: -1, z: -phi },
    { x: 0, y: 1, z: -phi },
    { x: phi, y: 0, z: -1 },
    { x: phi, y: 0, z: 1 },
    { x: -phi, y: 0, z: -1 },
    { x: -phi, y: 0, z: 1 },
  ].map((v) => {
    const len = Math.hypot(v.x, v.y, v.z);
    return { x: (v.x / len) * radius, y: (v.y / len) * radius, z: (v.z / len) * radius };
  });

  const edges: Array<[number, number]> = [
    [0, 11], [0, 5], [0, 1], [0, 7], [0, 10],
    [1, 5], [5, 11], [11, 10], [10, 7], [7, 1],
    [3, 9], [3, 4], [3, 2], [3, 6], [3, 8],
    [4, 9], [2, 4], [6, 2], [8, 6], [9, 8],
    [1, 9], [5, 4], [11, 2], [10, 6], [7, 8],
    [5, 9], [4, 11], [2, 10], [6, 7], [8, 1],
  ];

  const projected = rawVerts.map((v) => {
    let r = rotateY(v, rotYVal);
    r = rotateX(r, rotXVal);
    r = rotateZ(r, rotZVal);
    return project3D(r, w, h, fov, camZ, offsetX, offsetY);
  });

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;

  for (const [a, b] of edges) {
    const pa = projected[a];
    const pb = projected[b];
    if (!pa || !pb) continue;
    const depthAlpha = Math.max(0.2, Math.min(1, 1.4 - ((pa.z + pb.z) / 2) / (camZ + radius * 2.5)));
    ctx.globalAlpha = depthAlpha;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  // glowing vertex nodes
  for (const p of projected) {
    if (!p) continue;
    ctx.globalAlpha = Math.min(1, fillAlpha + 0.55);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, p.scale * 0.015), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOrbitRing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fov: number,
  camZ: number,
  radius: number,
  tiltX: number,
  tiltY: number,
  tiltZ: number,
  spin: number,
  offsetX: number,
  offsetY: number,
  color: string,
  lineWidth: number
) {
  const segs = 64;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2 + spin;
    let p: Vec3 = { x: Math.cos(t) * radius, y: 0, z: Math.sin(t) * radius };
    p = rotateX(p, tiltX);
    p = rotateY(p, tiltY);
    p = rotateZ(p, tiltZ);
    const pr = project3D(p, w, h, fov, camZ, offsetX, offsetY);
    if (!pr) continue;
    if (!started) {
      ctx.moveTo(pr.x, pr.y);
      started = true;
    } else {
      ctx.lineTo(pr.x, pr.y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawCyberCity(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EngineState,
  timeSec: number,
  dtSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const horizonY = h * 0.56 - py * 26;
  const vanishX = w * 0.5 - px * 65;

  // Glowing sunset / neon horizon halo
  const moonGrad = ctx.createRadialGradient(
    vanishX,
    horizonY - h * 0.08,
    w * 0.02,
    vanishX,
    horizonY - h * 0.08,
    Math.min(w, h) * 0.42
  );
  moonGrad.addColorStop(0, "rgba(255,255,255,0.88)");
  moonGrad.addColorStop(0.24, hexToRgba(theme.primaryHex, 0.58));
  moonGrad.addColorStop(0.55, hexToRgba(theme.secondaryHex, 0.28));
  moonGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = moonGrad;
  ctx.fillRect(0, 0, w, h);

  // Move 3D buildings forward along Z
  const speed = is4D ? 0.42 : 0.24;
  for (const b of state.buildings) {
    b.z -= dtSec * speed;
    if (b.z <= 0.14) {
      b.z = 2.75;
    }
  }

  const sorted = [...state.buildings].sort((a, b) => b.z - a.z);
  const fov = Math.min(w, h) * 0.72;
  for (const b of sorted) {
    const scale = fov / b.z;
    const bx = vanishX + b.x * scale;
    const bw = b.w * scale * 0.72;
    const bh = b.h * scale * 0.72;
    const by = horizonY + scale * 0.42 - bh;
    const depthFade = Math.max(0.12, Math.min(1, 1.15 - b.z / 2.8));

    ctx.save();
    ctx.globalAlpha = depthFade;
    const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bGrad.addColorStop(0, "#0E162E");
    bGrad.addColorStop(1, "#050712");
    ctx.fillStyle = bGrad;
    ctx.fillRect(bx - bw / 2, by, bw, bh);

    // Neon rim border
    ctx.strokeStyle = b.hueShift > 0.5 ? theme.primaryHex : theme.secondaryHex;
    ctx.lineWidth = Math.max(1, 2.2 * depthFade);
    ctx.strokeRect(bx - bw / 2, by, bw, bh);

    // Lit glowing windows
    const cols = 3;
    const rows = 6;
    const winW = bw / (cols * 2.1);
    const winH = bh / (rows * 2.4);
    if (winW > 2.2 && winH > 2.4) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = ((b.windowSeed + r * 7 + c * 13) % 5) !== 0;
          if (!lit) continue;
          ctx.fillStyle =
            (r + c) % 3 === 0
              ? hexToRgba(theme.primaryHex, 0.75 * depthFade)
              : hexToRgba(theme.secondaryHex, 0.55 * depthFade);
          const wx = bx - bw / 2 + winW * (0.65 + c * 2.0);
          const wy = by + winH * (0.9 + r * 2.25);
          ctx.fillRect(wx, wy, winW, winH);
        }
      }
    }
    ctx.restore();
  }

  // Wet highway reflection & grid
  const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  roadGrad.addColorStop(0, hexToRgba(theme.secondaryHex, 0.25));
  roadGrad.addColorStop(1, "#04060E");
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  drawPerspectiveGrid(ctx, w, h, horizonY, vanishX, timeSec, is4D ? 0.36 : 0.2, theme.primaryHex, 0.48);

  // Flying speed light trails along highway
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 10; i++) {
    const lane = ((i % 4) - 1.5) * 0.24;
    const t = ((timeSec * (is4D ? 0.95 : 0.55) + i * 0.13) % 1);
    const y = horizonY + Math.pow(t, 2.2) * (h - horizonY);
    const x = vanishX + lane * (t * w * 1.4);
    const len = 12 + t * 80;
    ctx.strokeStyle = i % 2 === 0 ? theme.primaryHex : theme.secondaryHex;
    ctx.lineWidth = 1.5 + t * 3.5;
    ctx.globalAlpha = t * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lane * len * 0.45, y + len * 0.65);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpaceGalaxy(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EngineState,
  timeSec: number,
  dtSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const cx = w * 0.5 - px * 42;
  const cy = h * 0.46 - py * 32;
  const fov = Math.min(w, h) * 0.68;

  // Nebula clouds
  for (let i = 0; i < 3; i++) {
    const nx = cx + Math.sin(timeSec * 0.25 + i * 2.1) * w * 0.24;
    const ny = cy + Math.cos(timeSec * 0.2 + i * 1.7) * h * 0.18;
    const nr = Math.min(w, h) * (0.45 + i * 0.08);
    const neb = ctx.createRadialGradient(nx, ny, nr * 0.05, nx, ny, nr);
    neb.addColorStop(0, hexToRgba(i % 2 === 0 ? theme.secondaryHex : theme.primaryHex, 0.26));
    neb.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);
  }

  // 3D Starfield Warp Streaks
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const warpSpeed = is4D ? 0.85 : 0.34;
  for (const s of state.stars) {
    const prevZ = s.z;
    s.z -= dtSec * warpSpeed * s.speed;
    if (s.z <= 0.08) {
      s.z = 1.9;
      s.x = (Math.random() - 0.5) * 3.0;
      s.y = (Math.random() - 0.5) * 2.0;
    }
    const sx = cx + (s.x / s.z) * fov * 0.65;
    const sy = cy + (s.y / s.z) * fov * 0.65;
    const ox = cx + (s.x / prevZ) * fov * 0.65;
    const oy = cy + (s.y / prevZ) * fov * 0.65;
    const alpha = Math.max(0.15, Math.min(1, 1.3 - s.z / 2.0));
    ctx.strokeStyle = s.hueOffset > 0.6 ? theme.primaryHex : "#FFFFFF";
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1, s.size * alpha);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(sx, sy);
    ctx.stroke();
  }
  ctx.restore();

  // Central Shaded Planet with 3D Tilted Rings
  const planetR = Math.min(w, h) * (0.21 + (is4D ? Math.sin(timeSec * 0.9) * 0.015 : 0));

  drawOrbitRing(
    ctx, w, h, fov, 3.0, 1.85,
    0.38 + py * 0.16, px * 0.25, -0.26, timeSec * 0.32,
    -px * 25, -py * 18, hexToRgba(theme.secondaryHex, 0.82), 3.6
  );

  const pGrad = ctx.createRadialGradient(
    cx - planetR * 0.35, cy - planetR * 0.35, planetR * 0.1,
    cx, cy, planetR
  );
  pGrad.addColorStop(0, "#E0E7FF");
  pGrad.addColorStop(0.28, theme.primaryHex);
  pGrad.addColorStop(0.72, "#1E1B4B");
  pGrad.addColorStop(1, "#020617");

  ctx.save();
  ctx.shadowColor = theme.primaryHex;
  ctx.shadowBlur = 45;
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, planetR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawOrbitRing(
    ctx, w, h, fov, 3.0, 1.48,
    0.38 + py * 0.16, px * 0.25, -0.26, -timeSec * 0.45,
    -px * 25, -py * 18, hexToRgba(theme.primaryHex, 0.95), 2.4
  );

  drawOrbitRing(
    ctx, w, h, fov, 3.0, 2.25,
    -0.55 + py * 0.2, px * 0.18, 0.42, timeSec * 0.2,
    -px * 25, -py * 18, hexToRgba("#FFFFFF", 0.35), 1.5
  );
}

function drawAiLab(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const horizonY = h * 0.64 - py * 18;
  const vanishX = w * 0.5 - px * 50;
  const fov = Math.min(w, h) * 0.72;
  const centerOffX = px * 22;
  const centerOffY = -h * 0.06 + py * 16;

  drawPerspectiveGrid(ctx, w, h, horizonY, vanishX, timeSec, is4D ? 0.32 : 0.16, theme.primaryHex, 0.38);

  // Pulsing Core Glow
  const pulse = 1 + Math.sin(timeSec * (is4D ? 4.2 : 2.1)) * 0.14;
  const coreX = w * 0.5 + centerOffX;
  const coreY = h * 0.5 + centerOffY;
  const coreR = Math.min(w, h) * 0.26 * pulse;
  const glow = ctx.createRadialGradient(coreX, coreY, 4, coreX, coreY, coreR * 1.45);
  glow.addColorStop(0, "#FFFFFF");
  glow.addColorStop(0.18, hexToRgba(theme.primaryHex, 0.8));
  glow.addColorStop(0.48, hexToRgba(theme.secondaryHex, 0.35));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(coreX, coreY, coreR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Triple Gyroscope Orbit Rings
  drawOrbitRing(
    ctx, w, h, fov, 3.2, 1.15,
    timeSec * 0.55 + py * 0.4, timeSec * 0.35 + px * 0.4, 0.2, timeSec * 0.7,
    centerOffX, centerOffY, theme.primaryHex, 3
  );
  drawOrbitRing(
    ctx, w, h, fov, 3.2, 1.42,
    -timeSec * 0.42 + py * 0.3, timeSec * 0.5 + px * 0.3, -0.5, -timeSec * 0.5,
    centerOffX, centerOffY, theme.secondaryHex, 2.5
  );
  if (is4D) {
    drawOrbitRing(
      ctx, w, h, fov, 3.2, 1.72,
      timeSec * 0.28, -timeSec * 0.65, 0.9, timeSec * 0.9,
      centerOffX, centerOffY, "#FFFFFF", 1.5
    );
  }

  // Rotating 3D Icosahedron AI Core
  drawWirePolyhedron(
    ctx, w, h, fov, 3.0,
    timeSec * 0.65 + py * 0.45,
    timeSec * 0.9 + px * 0.55,
    timeSec * 0.25,
    0.72 * (is4D ? 1 + Math.sin(timeSec * 2.8) * 0.08 : 1),
    centerOffX, centerOffY,
    theme.primaryHex, 0.8
  );
  drawWirePolyhedron(
    ctx, w, h, fov, 3.0,
    -timeSec * 0.9, timeSec * 0.55, 0.5, 0.38,
    centerOffX, centerOffY,
    theme.secondaryHex, 0.9
  );
}

function drawFireAction(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EngineState,
  timeSec: number,
  dtSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const cx = w * 0.5 + px * 25;
  const cy = h * 0.55 + py * 20;

  // Dramatic molten core aura
  const blast = ctx.createRadialGradient(cx, h * 0.88, w * 0.04, cx, h * 0.62, Math.max(w, h) * 0.72);
  blast.addColorStop(0, "rgba(254, 240, 138, 0.72)");
  blast.addColorStop(0.25, hexToRgba(theme.primaryHex, 0.55));
  blast.addColorStop(0.55, hexToRgba(theme.secondaryHex, 0.32));
  blast.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = blast;
  ctx.fillRect(0, 0, w, h);

  // Shockwave rings (especially dramatic in 4D mode)
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const ringCount = is4D ? 4 : 2;
  for (let i = 0; i < ringCount; i++) {
    const t = ((timeSec * 0.55 + i / ringCount) % 1);
    const rx = t * w * 0.68;
    const ry = rx * 0.35;
    ctx.strokeStyle = i % 2 === 0 ? "#FDBA74" : theme.secondaryHex;
    ctx.lineWidth = (1 - t) * 6;
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.14, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Rising 3D monolith shards
  const fov = Math.min(w, h) * 0.72;
  for (const m of state.monoliths) {
    m.y -= dtSec * m.speed * (is4D ? 0.9 : 0.45);
    m.rot += dtSec * (is4D ? 1.4 : 0.6);
    if (m.y < -1.3) {
      m.y = 1.25;
      m.x = (Math.random() - 0.5) * 2.2;
    }
    const pr = project3D({ x: m.x, y: m.y, z: m.z }, w, h, fov, 1.4, px * 28, py * 18);
    if (!pr) continue;
    const sz = m.size * pr.scale * 0.55;
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(m.rot);
    ctx.fillStyle = "#1F0906";
    ctx.strokeStyle = "#FB923C";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -sz);
    ctx.lineTo(sz * 0.72, 0);
    ctx.lineTo(0, sz);
    ctx.lineTo(-sz * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Intense rising wireframe diamond core
  drawWirePolyhedron(
    ctx, w, h, fov, 3.0,
    timeSec * 0.9, timeSec * 1.1, 0, 0.62,
    px * 22, -h * 0.08 + py * 14,
    "#FDBA74", 0.9
  );
}

function drawOceanStorm(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EngineState,
  timeSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const horizonY = h * 0.46 - py * 20;
  const moonX = w * 0.5 - px * 42;
  const moonY = h * 0.25 - py * 18;

  // Lightning flash (4D dynamic)
  const flash = is4D && Math.sin(timeSec * 2.7) > 0.975 ? 0.52 : 0;
  if (flash > 0) {
    ctx.fillStyle = `rgba(224, 242, 254, ${flash})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Storm Moon
  const mGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, Math.min(w, h) * 0.28);
  mGlow.addColorStop(0, "rgba(255,255,255,0.92)");
  mGlow.addColorStop(0.28, hexToRgba(theme.primaryHex, 0.45));
  mGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mGlow;
  ctx.fillRect(0, 0, w, h);

  // Rolling 3D sinusoidal wave ribbons
  for (const wv of state.waves) {
    const baseY = horizonY + Math.pow(wv.z, 1.55) * (h - horizonY + 35);
    const waveSpeed = is4D ? 2.6 : 1.5;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h + 10);
    for (let x = 0; x <= w; x += 28) {
      const y =
        baseY +
        Math.sin((x / w) * Math.PI * 3.8 + timeSec * waveSpeed + wv.phase) * wv.amp * (0.4 + wv.z) +
        Math.cos((x / w) * Math.PI * 2.1 - timeSec * 1.1 + wv.phase) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h + 10);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, baseY - 20, 0, h);
    grad.addColorStop(0, hexToRgba(theme.primaryHex, 0.16 + wv.z * 0.28));
    grad.addColorStop(0.25, "#05192B");
    grad.addColorStop(1, "#020812");
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = hexToRgba("#BAE6FD", 0.18 + wv.z * 0.45);
    ctx.lineWidth = 1.2 + wv.z * 1.6;
    ctx.stroke();
    ctx.restore();
  }
}

function drawNatureTemple(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EngineState,
  timeSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const sunX = w * 0.5 - px * 35;
  const sunY = h * 0.36 - py * 20;
  const sunR = Math.min(w, h) * 0.18;

  // Golden sun disc & glow
  const sg = ctx.createRadialGradient(sunX, sunY, sunR * 0.1, sunX, sunY, sunR * 2.8);
  sg.addColorStop(0, "#FEF3C7");
  sg.addColorStop(0.28, hexToRgba(theme.primaryHex, 0.65));
  sg.addColorStop(0.6, hexToRgba("#F97316", 0.18));
  sg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#FEF3C7";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.55, 0, Math.PI * 2);
  ctx.fill();

  drawVolumetricRays(ctx, w, h, sunX, sunY, timeSec, theme.primaryHex, "#FDE68A", is4D ? 0.95 : 0.6);

  // 3 Parallax Mountain Layers
  const layerColors = ["#1E293B", "#111E2B", "#071019"];
  for (let layer = 0; layer < 3; layer++) {
    const base = h * (0.58 + layer * 0.12) - py * (10 + layer * 14);
    const shiftX = -px * (18 + layer * 28) + Math.sin(timeSec * 0.15 + layer) * (is4D ? 20 : 6);
    ctx.save();
    ctx.fillStyle = layerColors[layer];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const m of state.mountains.filter((mm) => mm.layer === layer)) {
      const peakX = m.x * w + shiftX;
      const peakY = base - m.h * h * 0.72;
      ctx.lineTo(peakX - m.w * w * 0.6, base + h * 0.08);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(peakX + m.w * w * 0.6, base + h * 0.08);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawNeonCinematic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  px: number,
  py: number,
  theme: VisualThemeMeta,
  is4D: boolean
) {
  const cx = w * 0.5 - px * 42;
  const cy = h * 0.48 - py * 28;
  const fov = Math.min(w, h) * 0.74;

  // Tunnel of advancing 3D holographic portals
  const portalCount = 9;
  const tunnelSpeed = is4D ? 0.72 : 0.34;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < portalCount; i++) {
    const zNorm = ((i / portalCount) - ((timeSec * tunnelSpeed) % 1) + 1) % 1;
    const z = 0.25 + zNorm * 2.6;
    const scale = fov / z;
    const halfW = 0.86 * scale;
    const halfH = 0.58 * scale;
    const alpha = Math.max(0.08, Math.min(0.95, 1.15 - z / 2.8));
    const col = i % 2 === 0 ? theme.primaryHex : theme.secondaryHex;

    ctx.save();
    ctx.translate(cx + px * 15 * (1 - zNorm), cy + py * 12 * (1 - zNorm));
    ctx.rotate(
      (is4D ? Math.sin(timeSec * 0.8 + i * 0.45) * 0.16 : 0) + zNorm * (is4D ? 0.55 : 0.18)
    );
    ctx.strokeStyle = col;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.5, 4.2 * alpha);
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.strokeRect(-halfW, -halfH, halfW * 2, halfH * 2);
    ctx.restore();
  }
  ctx.restore();

  // Floating 3D Geometric Centerpiece
  drawWirePolyhedron(
    ctx, w, h, fov, 3.0,
    timeSec * 0.55 + py * 0.4,
    timeSec * 0.8 + px * 0.5,
    timeSec * 0.2,
    0.58,
    px * 18, py * 12,
    theme.primaryHex, 0.9
  );
  drawOrbitRing(
    ctx, w, h, fov, 3.0, 1.05,
    0.6 + py * 0.25, timeSec * 0.5 + px * 0.3, -0.35, timeSec * 0.65,
    px * 18, py * 12, theme.secondaryHex, 2.6
  );

  // Subtle floor grid reflection
  drawPerspectiveGrid(ctx, w, h, h * 0.68 - py * 12, cx, timeSec, is4D ? 0.38 : 0.18, theme.secondaryHex, 0.3);
}

export interface RenderScene4DOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  state: EngineState;
  scene: Scene4DItem;
  sceneIndex: number;
  totalDuration: number;
  timeSec: number;
  dtSec: number;
  aspect: "9:16" | "16:9" | "1:1";
  visualMode: SceneVisualMode;
  faceLock: FaceLockProfile;
  fx: Scene4DFxState;
  px: number;
  py: number;
  charImg?: HTMLImageElement;
  showHud?: boolean;
  editor?: StudioEditorState;
  subtitleOverrideText?: string;
}

export function renderScene4DFrame(opts: RenderScene4DOptions) {
  const {
    ctx,
    width: w,
    height: h,
    state,
    scene,
    sceneIndex,
    totalDuration,
    timeSec,
    dtSec,
    aspect,
    visualMode,
    faceLock,
    fx,
    px,
    py,
    charImg,
    showHud = true,
    editor,
    subtitleOverrideText,
  } = opts;

  ensureInitialized(state);

  const is4D = visualMode === "4d";
  const localTime = Math.max(0, Math.min(20, timeSec - sceneIndex * 20));
  const isPart2 = localTime >= 10;

  const combinedText = `${scene.titleHi} ${scene.storyBeatHi} ${scene.promptPart1} ${faceLock.setting}`;
  const themeId = scene.visualTheme || detectVisualTheme(combinedText);
  const baseTheme = VISUAL_THEMES[themeId];
  const theme: VisualThemeMeta = scene.blueprintColors
    ? {
        ...baseTheme,
        skyTop: scene.blueprintColors.skyTop || baseTheme.skyTop,
        skyMid: scene.blueprintColors.skyMid || baseTheme.skyMid,
        skyBottom: scene.blueprintColors.skyBottom || baseTheme.skyBottom,
        primaryHex: scene.blueprintColors.primaryHex || baseTheme.primaryHex,
        secondaryHex: scene.blueprintColors.secondaryHex || baseTheme.secondaryHex,
      }
    : baseTheme;

  // Camera shake (stronger in FX shake mode; subtle cinematic breathing in 4D)
  const shakeAmp = fx.shake ? 6.5 : is4D ? 2.2 : 0;
  const shakeX = shakeAmp ? (Math.sin(timeSec * 39) + Math.cos(timeSec * 23)) * shakeAmp : 0;
  const shakeY = shakeAmp ? (Math.cos(timeSec * 33) + Math.sin(timeSec * 19)) * shakeAmp * 0.85 : 0;

  // Dynamic camera dolly zoom in 4D mode across Part 1 -> Part 2
  const camZoom = is4D
    ? 1.0 + Math.sin((localTime / 20) * Math.PI) * 0.08
    : 1.0;

  ctx.save();
  if (editor) {
    const sepia = editor.filterPreset === "vintage" ? "sepia(0.32)" : "";
    const hue = editor.filterPreset === "neon-cyber" ? "hue-rotate(-14deg)" : "";
    ctx.filter = `brightness(${editor.brightness}%) contrast(${editor.contrast}%) saturate(${editor.saturation}%) ${sepia} ${hue}`.trim();
  }
  ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-w * 0.5, -h * 0.5);

  // 1. Deep Atmospheric Sky Gradient (shifts subtly in Part 2 for 4D temporal feel)
  const sky = ctx.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.54, isPart2 && is4D ? theme.skyBottom : theme.skyMid);
  sky.addColorStop(1, isPart2 && is4D ? theme.skyMid : theme.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(-30, -30, w + 60, h + 60);

  // 2. Volumetric Light Rays (Sweeping cinematic lighting)
  drawVolumetricRays(
    ctx,
    w,
    h,
    w * (isPart2 ? 0.68 : 0.32) - px * 55,
    h * 0.14 - py * 25,
    timeSec,
    theme.primaryHex,
    theme.secondaryHex,
    is4D ? 0.88 : 0.45
  );

  // 3. Prompt-Matched Real-Time 3D/4D World Layer
  switch (themeId) {
    case "cyber-city":
      drawCyberCity(ctx, w, h, state, timeSec, dtSec, px, py, theme, is4D);
      break;
    case "space-galaxy":
      drawSpaceGalaxy(ctx, w, h, state, timeSec, dtSec, px, py, theme, is4D);
      break;
    case "ai-lab":
      drawAiLab(ctx, w, h, timeSec, px, py, theme, is4D);
      break;
    case "fire-action":
      drawFireAction(ctx, w, h, state, timeSec, dtSec, px, py, theme, is4D);
      break;
    case "ocean-storm":
      drawOceanStorm(ctx, w, h, state, timeSec, px, py, theme, is4D);
      break;
    case "nature-temple":
      drawNatureTemple(ctx, w, h, state, timeSec, px, py, theme, is4D);
      break;
    default:
      drawNeonCinematic(ctx, w, h, timeSec, px, py, theme, is4D);
      break;
  }

  // 4. Floating 3D Depth Particles / Bokeh Light Orbs
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of state.particles) {
    p.z -= dtSec * (is4D ? 0.38 : 0.18) * p.speed;
    if (p.z <= 0.12) {
      p.z = 2.0;
      p.x = (Math.random() - 0.5) * 2.6;
      p.y = (Math.random() - 0.5) * 1.9;
    }
    const sx = w * 0.5 + ((p.x + Math.sin(timeSec + p.phase) * 0.08) / p.z) * (w * 0.44) - px * 28;
    const sy = h * 0.5 + ((p.y + Math.cos(timeSec * 0.8 + p.phase) * 0.06) / p.z) * (h * 0.44) - py * 20;
    const r = Math.max(1.2, (p.size * 1.4) / p.z);
    const alpha = Math.max(0.1, Math.min(0.85, 1.0 - p.z / 2.2));
    ctx.fillStyle = p.hueOffset > 0 ? hexToRgba(theme.primaryHex, alpha) : hexToRgba(theme.secondaryHex, alpha);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. Optional Volumetric Fog
  if (fx.fog) {
    ctx.save();
    const drift = Math.sin(timeSec * 0.55) * w * 0.08;
    const fogGrad = ctx.createRadialGradient(
      w * 0.5 + drift - px * 20,
      h * 0.78,
      w * 0.06,
      w * 0.5 + drift - px * 20,
      h * 0.78,
      w * 0.75
    );
    fogGrad.addColorStop(0, hexToRgba(theme.primaryHex, 0.22));
    fogGrad.addColorStop(0.5, "rgba(148, 163, 184, 0.12)");
    fogGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 6. Uploaded Face Lock Portrait (Clean holographic 3D badge — never blocks scene if empty!)
  if (charImg && charImg.complete && charImg.naturalWidth > 0) {
    const imgSize = aspect === "9:16" ? w * 0.28 : h * 0.34;
    const cx = aspect === "9:16" ? w * 0.5 + px * 16 : w * 0.2 + px * 18;
    const cy = aspect === "9:16" ? h * 0.34 + py * 12 : h * 0.48 + py * 14;
    const radius = imgSize * 0.5;

    ctx.save();
    ctx.shadowColor = theme.primaryHex;
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#0B0D11";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = is4D ? theme.primaryHex : "#FFFFFF";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
    ctx.clip();
    const imgRatio = charImg.naturalWidth / charImg.naturalHeight;
    const scale = 1.05 + Math.sin(timeSec * 1.4) * 0.03;
    const dw = (imgRatio > 1 ? imgSize * imgRatio : imgSize) * scale;
    const dh = (imgRatio > 1 ? imgSize : imgSize / imgRatio) * scale;
    ctx.drawImage(charImg, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }

  // 7. Anamorphic Lens Flare
  if (fx.flare) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const fxX = w * (isPart2 ? 0.72 : 0.28) + px * 65 + Math.sin(timeSec * 0.75) * 45;
    const fxY = h * 0.24 + py * 34;
    const fl = ctx.createRadialGradient(fxX, fxY, 3, fxX, fxY, w * 0.42);
    fl.addColorStop(0, "rgba(255,255,255,0.68)");
    fl.addColorStop(0.2, hexToRgba(theme.primaryHex, 0.36));
    fl.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fl;
    ctx.fillRect(0, 0, w, h);

    const streak = ctx.createLinearGradient(0, fxY, w, fxY);
    streak.addColorStop(0, "rgba(255,255,255,0)");
    streak.addColorStop(0.5, hexToRgba(theme.primaryHex, 0.38));
    streak.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = streak;
    ctx.fillRect(0, fxY - 3, w, 6);
    ctx.restore();
  }

  // 8. Rain FX
  if (fx.rain) {
    ctx.save();
    const wind = px * 0.26 + 0.1;
    for (const drop of state.rain) {
      drop.y += drop.speed * drop.z * dtSec * 1.5;
      drop.x += wind * drop.z * dtSec;
      if (drop.y > 1.06) {
        drop.y = -0.06;
        drop.x = Math.random();
      }
      if (drop.x > 1.06) drop.x = -0.06;
      if (drop.x < -0.06) drop.x = 1.06;
      const rx = drop.x * w + px * 24 * drop.z;
      const ry = drop.y * h + py * 14 * drop.z;
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.22 + drop.z * 0.38})`;
      ctx.lineWidth = 0.9 + drop.z * 1.5;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + wind * 32 * drop.z, ry + drop.len * drop.z);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 9. Fire Sparks FX
  if (fx.sparks) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const sp of state.sparks) {
      sp.life += dtSec;
      sp.x += (sp.vx + px * 0.08) * dtSec;
      sp.y += sp.vy * dtSec;
      if (sp.life >= sp.maxLife || sp.y < -0.05) {
        sp.x = Math.random();
        sp.y = 0.82 + Math.random() * 0.24;
        sp.life = 0;
        sp.maxLife = 0.6 + Math.random() * 0.95;
      }
      const alpha = Math.sin((sp.life / sp.maxLife) * Math.PI);
      const sx = sp.x * w + px * 26;
      const sy = sp.y * h + py * 18;
      ctx.fillStyle = `hsla(${sp.hue}, 96%, 64%, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // Extra 4D pulsing neon energy wave ring
  if (is4D) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const wt = (timeSec * 0.45) % 1;
    const wr = wt * Math.max(w, h) * 0.65;
    ctx.strokeStyle = hexToRgba(theme.primaryHex, (1 - wt) * 0.35);
    ctx.lineWidth = Math.max(1.5, (1 - wt) * 5);
    ctx.beginPath();
    ctx.arc(w * 0.5 - px * 18, h * 0.5 - py * 14, wr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 10. Subtle Edge Vignette for Cinematic Depth (controlled by Editor slider when present)
  const vigAlpha = editor ? Math.min(0.95, Math.max(0.05, editor.vignette)) : 0.62;
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, `rgba(2,6,23,${vigAlpha})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 11. Minimal Top HUD (Optional)
  if (showHud) {
    const padX = aspect === "9:16" ? 34 : 46;
    const padTop = aspect === "9:16" ? 42 : 36;
    ctx.save();
    ctx.font = `700 ${aspect === "9:16" ? 18 : 16}px "JetBrains Mono", monospace`;
    ctx.fillStyle = "rgba(248, 250, 252, 0.86)";
    ctx.textAlign = "left";
    ctx.fillText(`${visualMode.toUpperCase()} LIVE · सीन 0${sceneIndex + 1}`, padX, padTop);

    ctx.textAlign = "right";
    ctx.fillStyle = theme.primaryHex;
    ctx.fillText(theme.labelHi, w - padX, padTop);
    ctx.restore();
  }

  // 11b. Custom Text / Watermark Overlay from Live Studio Editor
  if (editor?.overlayText?.trim()) {
    ctx.save();
    const oSize = editor.overlaySize * (aspect === "9:16" ? 1.1 : 1.25);
    ctx.font = `800 ${oSize}px "Noto Sans Devanagari", "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(4, oSize * 0.16);
    ctx.strokeStyle = "rgba(0,0,0,0.88)";
    ctx.shadowColor = editor.overlayColor;
    ctx.shadowBlur = 16;
    const ox = editor.overlayPosX * w;
    const oy = editor.overlayPosY * h;
    ctx.strokeText(editor.overlayText.trim(), ox, oy);
    ctx.fillStyle = editor.overlayColor;
    ctx.fillText(editor.overlayText.trim(), ox, oy);
    ctx.restore();
  }

  // 12. Animated Hindi Subtitles with dark pill backdrop & neon glow (burned into exported video!)
  if (fx.subtitles3d) {
    const activeSub =
      scene.subtitles.find((s) => localTime >= s.startSec && localTime <= s.endSec) ||
      scene.subtitles[0];
    const displayText =
      subtitleOverrideText && subtitleOverrideText.trim()
        ? subtitleOverrideText.trim()
        : activeSub?.text || "";
    if (displayText) {
      const subSize = editor?.subtitleSize || (aspect === "9:16" ? 34 : 36);
      const subColor = editor?.subtitleColor || "#FFFFFF";
      const pos = editor?.subtitlePosition || "bottom";
      const baseY =
        pos === "top"
          ? h * 0.16
          : pos === "center"
          ? h * 0.5
          : aspect === "9:16"
          ? h * 0.8
          : h * 0.82;
      const subX = w * 0.5 + px * 16;
      const subY = baseY + py * 10;

      const segStart = activeSub?.startSec ?? 0;
      const segElapsed = Math.max(0, localTime - segStart);
      const popIn = Math.min(1, segElapsed * 4.5);

      ctx.save();
      ctx.globalAlpha = 0.25 + popIn * 0.75;
      ctx.translate(subX, subY);
      const scale = 0.92 + popIn * 0.08;
      ctx.scale(scale, scale);

      ctx.font = `700 ${subSize}px "Noto Sans Devanagari", "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = wrapCanvasText(ctx, displayText, w * 0.82);
      const lineH = subSize * 1.32;
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
      const pillW = maxLineW + 44;
      const pillH = lines.length * lineH + 22;

      // Dark glass pill backdrop with neon border glow
      ctx.fillStyle = "rgba(6, 10, 22, 0.78)";
      ctx.strokeStyle = hexToRgba(theme.primaryHex, 0.65);
      ctx.lineWidth = 2.2;
      ctx.shadowColor = theme.primaryHex;
      ctx.shadowBlur = 18;
      const px0 = -pillW / 2;
      const py0 = -pillH / 2;
      const rr = 16;
      ctx.beginPath();
      ctx.moveTo(px0 + rr, py0);
      ctx.lineTo(px0 + pillW - rr, py0);
      ctx.quadraticCurveTo(px0 + pillW, py0, px0 + pillW, py0 + rr);
      ctx.lineTo(px0 + pillW, py0 + pillH - rr);
      ctx.quadraticCurveTo(px0 + pillW, py0 + pillH, px0 + pillW - rr, py0 + pillH);
      ctx.lineTo(px0 + rr, py0 + pillH);
      ctx.quadraticCurveTo(px0, py0 + pillH, px0, py0 + pillH - rr);
      ctx.lineTo(px0, py0 + rr);
      ctx.quadraticCurveTo(px0, py0, px0 + rr, py0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 10;
      ctx.shadowColor = "rgba(0,0,0,0.9)";
      lines.forEach((line, idx) => {
        const ly = (idx - (lines.length - 1) / 2) * lineH;
        ctx.fillStyle = subColor;
        ctx.fillText(line, 0, ly);
      });
      ctx.restore();
    }
  }

  // 13. Clean Video Progress Strip along Bottom Edge
  const overallProgress = Math.max(0, Math.min(1, timeSec / Math.max(1, totalDuration)));
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(0, h - 6, w, 6);
  const pGrad = ctx.createLinearGradient(0, 0, w * overallProgress, 0);
  pGrad.addColorStop(0, theme.primaryHex);
  pGrad.addColorStop(1, theme.secondaryHex);
  ctx.fillStyle = pGrad;
  ctx.fillRect(0, h - 6, w * overallProgress, 6);
}
