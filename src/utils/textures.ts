import * as THREE from 'three';
import type {
  Book,
  BookPage,
  FontFamily,
  FontScale,
  HighlightEntry,
  PaperTone,
  VinylTrackId,
} from '../types/book';

// Seeded deterministic PRNG so wood grain and linen weave look organic and consistent
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedOakTexture: THREE.CanvasTexture | null = null;
let cachedOakBumpTexture: THREE.CanvasTexture | null = null;
let cachedPageEdgeTexture: THREE.CanvasTexture | null = null;
let cachedCorkTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a realistic warm natural corkboard texture for the side Settings Notice Board.
 */
export function getCorkTexture(): THREE.CanvasTexture {
  if (cachedCorkTexture) return cachedCorkTexture;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(9241);

  ctx.fillStyle = '#c89d6c';
  ctx.fillRect(0, 0, size, size);

  const tones = ['#b58756', '#d3aa79', '#a6794a', '#cfa373', '#996d41', '#deb687'];
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 5.2;
    const h = 1.2 + rand() * 4.2;
    ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
    ctx.globalAlpha = 0.25 + rand() * 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Soft edge vignette inside frame
  const rad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.22,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  rad.addColorStop(0, 'rgba(255,244,225,0.06)');
  rad.addColorStop(1, 'rgba(72,46,20,0.22)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedCorkTexture = tex;
  return tex;
}

/**
 * Generates a subtle light Scandinavian oak wood texture.
 */
export function getLightOakTexture(): THREE.CanvasTexture {
  if (cachedOakTexture) return cachedOakTexture;

  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4092);

  // Warm pale white-oak base (uniform vertical edges so RoundedBox UVs never show a seam)
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#d8be9a');
  grad.addColorStop(0.5, '#d3b690');
  grad.addColorStop(1, '#d8be9a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Fine periodic longitudinal grain streaks (seamlessly tileable horizontally!)
  for (let i = 0; i < 420; i++) {
    const y = rand() * height;
    const thickness = 0.6 + rand() * 2.1;
    const alpha = 0.025 + rand() * 0.055;
    const dark = rand() > 0.35;
    ctx.strokeStyle = dark
      ? `rgba(138, 98, 56, ${alpha})`
      : `rgba(244, 232, 210, ${alpha * 0.85})`;
    ctx.lineWidth = thickness;

    ctx.beginPath();
    const waveAmp = 1.8 + rand() * 6.5;
    const cycles = 1 + Math.floor(rand() * 3); // integer cycles => zero seam at x=0/width
    const phase = rand() * Math.PI * 2;
    for (let x = 0; x <= width; x += 16) {
      const theta = (x / width) * Math.PI * 2;
      const wy =
        y +
        Math.sin(theta * cycles + phase) * waveAmp +
        Math.cos(theta * (cycles + 1) - phase) * (waveAmp * 0.35);
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Subtle elongated cathedral grain arches (drawn wrapped so edges stay seamless)
  for (let k = 0; k < 4; k++) {
    const cx = rand() * width;
    const cy = rand() * height;
    for (let r = 1; r <= 10; r++) {
      ctx.strokeStyle = `rgba(128, 90, 48, ${0.02 + (1 - r / 10) * 0.028})`;
      ctx.lineWidth = 1.1;
      for (const offset of [-width, 0, width]) {
        ctx.beginPath();
        ctx.ellipse(cx + offset, cy, r * 44, r * 4.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Micro wood pores (skip right edge seam wrap)
  for (let i = 0; i < 2000; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 8 + rand() * 22;
    ctx.fillStyle = `rgba(110, 76, 40, ${0.028 + rand() * 0.038})`;
    ctx.fillRect(x, y, len, 0.8);
    if (x + len > width) ctx.fillRect(x - width, y, len, 0.8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  cachedOakTexture = texture;
  return texture;
}

export function getLightOakBumpTexture(): THREE.CanvasTexture {
  if (cachedOakBumpTexture) return cachedOakBumpTexture;
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(8123);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 1600; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const w = 10 + rand() * 34;
    const shade = 105 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, w, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  cachedOakBumpTexture = texture;
  return texture;
}

/**
 * Subtle cream stacked paper leaves texture for book fore-edges, top, and bottom.
 */
export function getPageEdgeTexture(): THREE.CanvasTexture {
  if (cachedPageEdgeTexture) return cachedPageEdgeTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(551);

  ctx.fillStyle = '#f3ede0';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 0; y < 512; y += 2) {
    const shade = 224 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade - 6}, ${shade - 18})`;
    ctx.fillRect(0, y, 256, 1.3);
  }

  // Slight aging vignette near outer borders
  const edgeGrad = ctx.createLinearGradient(0, 0, 256, 0);
  edgeGrad.addColorStop(0, 'rgba(130, 110, 82, 0.14)');
  edgeGrad.addColorStop(0.14, 'rgba(130, 110, 82, 0)');
  edgeGrad.addColorStop(0.86, 'rgba(130, 110, 82, 0)');
  edgeGrad.addColorStop(1, 'rgba(130, 110, 82, 0.18)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 256, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cachedPageEdgeTexture = texture;
  return texture;
}

function drawLinenGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number
) {
  const rand = mulberry32(seed);
  ctx.save();
  for (let y = 0; y < height; y += 3) {
    ctx.fillStyle = `rgba(255,255,255,${0.014 + rand() * 0.02})`;
    ctx.fillRect(0, y, width, 1);
  }
  for (let x = 0; x < width; x += 3) {
    ctx.fillStyle = `rgba(0,0,0,${0.015 + rand() * 0.02})`;
    ctx.fillRect(x, 0, 1, height);
  }
  ctx.restore();
}

function truncateToFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trim()}…`;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates a crisp high-resolution book spine canvas texture with cloth weave,
 * hardcover embossing bands, vertical typography, and subtle curved-spine shading.
 */
export function createSpineTexture(book: Book): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base cloth color
  ctx.fillStyle = book.spineColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle linen texture
  drawLinenGrain(ctx, canvas.width, canvas.height, hashString(book.id));

  // Cylindrical spine rounding lighting (subtle darker hinges left & right, soft highlight center)
  const curveGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  curveGrad.addColorStop(0, 'rgba(0,0,0,0.28)');
  curveGrad.addColorStop(0.11, 'rgba(0,0,0,0.08)');
  curveGrad.addColorStop(0.32, 'rgba(255,255,255,0.09)');
  curveGrad.addColorStop(0.55, 'rgba(255,255,255,0.03)');
  curveGrad.addColorStop(0.88, 'rgba(0,0,0,0.09)');
  curveGrad.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = curveGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Hardcover embossed hinge grooves
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(14, 0, 2, canvas.height);
  ctx.fillRect(canvas.width - 16, 0, 2, canvas.height);

  // Gold/accent horizontal decorative bands
  const accent = book.accentColor ?? book.textColor;
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;

  const drawBand = (y: number) => {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(canvas.width - 28, y);
    ctx.stroke();
  };

  drawBand(96);
  drawBand(108);
  drawBand(canvas.height - 118);
  drawBand(canvas.height - 106);
  ctx.restore();

  // Vertical title (standard English spine orientation: top-to-bottom reading)
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2 - 42);
  ctx.rotate(Math.PI / 2);

  // Subtle deboss shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTitleLen = canvas.height - 340;
  const titleSize = book.thickness >= 0.22 ? 54 : 46;
  ctx.font = `500 ${titleSize}px "Cormorant Garamond", "EB Garamond", Georgia, serif`;
  const fittedTitle = truncateToFit(ctx, book.title.toUpperCase(), maxTitleLen);

  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillText(fittedTitle, 1.5, 1.5);
  ctx.fillStyle = book.textColor;
  ctx.fillText(fittedTitle, 0, 0);
  ctx.restore();

  // Author name near bottom horizontal or subtle vertical
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = book.textColor;
  ctx.globalAlpha = 0.8;
  const surname = book.author.split(' ').slice(-1)[0] || book.author;
  ctx.font = '500 26px "Inter", sans-serif';
  ctx.fillText(
    truncateToFit(ctx, surname.toUpperCase(), canvas.width - 52),
    canvas.width / 2,
    canvas.height - 64
  );
  ctx.restore();

  // Small geometric publisher mark near top
  if (book.year) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.72;
    ctx.font = '500 22px "EB Garamond", Georgia, serif';
    ctx.fillText(book.year.slice(0, 4), canvas.width / 2, 58);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Generates a minimalist clothbound cover texture, or draws the real cover artwork
 * once loaded from an EPUB / web cover search.
 */
export function createCoverTexture(
  book: Book,
  loadedImage?: HTMLImageElement | null
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  if (loadedImage) {
    // Cover-fit image cleanly
    const imgRatio = loadedImage.width / Math.max(1, loadedImage.height);
    const canvasRatio = canvas.width / canvas.height;
    let drawW = canvas.width;
    let drawH = canvas.height;
    let offsetX = 0;
    let offsetY = 0;

    if (imgRatio > canvasRatio) {
      drawH = canvas.height;
      drawW = drawH * imgRatio;
      offsetX = (canvas.width - drawW) / 2;
    } else {
      drawW = canvas.width;
      drawH = drawW / imgRatio;
      offsetY = (canvas.height - drawH) / 2;
    }

    ctx.fillStyle = book.spineColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(loadedImage, offsetX, offsetY, drawW, drawH);

    // Subtle spine crease shadow along left edge
    const crease = ctx.createLinearGradient(0, 0, 56, 0);
    crease.addColorStop(0, 'rgba(0,0,0,0.34)');
    crease.addColorStop(0.55, 'rgba(0,0,0,0.06)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(0, 0, 56, canvas.height);
  } else {
    ctx.fillStyle = book.spineColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawLinenGrain(ctx, canvas.width, canvas.height, hashString(book.id) + 17);

    // Soft bevel crease
    const crease = ctx.createLinearGradient(0, 0, 62, 0);
    crease.addColorStop(0, 'rgba(0,0,0,0.28)');
    crease.addColorStop(0.6, 'rgba(0,0,0,0.04)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(0, 0, 62, canvas.height);

    // Delicate double blind-embossed frame
    const accent = book.accentColor ?? book.textColor;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 86, canvas.width - 144, canvas.height - 172);
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(86, 100, canvas.width - 172, canvas.height - 200);
    ctx.globalAlpha = 1;

    // Wrapped Title
    ctx.fillStyle = book.textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '500 66px "Cormorant Garamond", "EB Garamond", Georgia, serif';

    const words = book.title.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= canvas.width - 210) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);

    const startY = 390 - ((lines.length - 1) * 78) / 2;
    lines.slice(0, 4).forEach((line, idx) => {
      ctx.fillText(line, canvas.width / 2, startY + idx * 78);
    });

    // Rule
    const ruleY = startY + Math.min(lines.length, 4) * 78 - 10;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 70, ruleY);
    ctx.lineTo(canvas.width / 2 + 70, ruleY);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Subtitle
    if (book.subtitle) {
      ctx.font = 'italic 30px "EB Garamond", Georgia, serif';
      ctx.globalAlpha = 0.78;
      ctx.fillText(
        truncateToFit(ctx, book.subtitle, canvas.width - 220),
        canvas.width / 2,
        ruleY + 56
      );
      ctx.globalAlpha = 1;
    }

    // Author
    ctx.font = '500 26px "Inter", sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(book.author.toUpperCase(), canvas.width / 2, 825);
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const PAPER_PALETTES: Record<
  PaperTone,
  { bg: string; ink: string; muted: string; rule: string; speck: string }
> = {
  ivory: {
    bg: '#f7f6f2',
    ink: '#0d0c0b',
    muted: '#4d4841',
    rule: 'rgba(70,64,56,0.28)',
    speck: 'rgba(120,115,104,0.032)',
  },
  cream: {
    bg: '#f3ede0',
    ink: '#0f0c09',
    muted: '#4f4539',
    rule: 'rgba(92,78,60,0.3)',
    speck: 'rgba(140,122,94,0.038)',
  },
  sepia: {
    bg: '#e9dcc5',
    ink: '#1a130b',
    muted: '#594734',
    rule: 'rgba(104,80,52,0.32)',
    speck: 'rgba(120,90,56,0.048)',
  },
};

const FONT_SCALE_FACTORS: Record<FontScale, number> = {
  compact: 0.87,
  editorial: 1.0,
  large: 1.15,
};

const FONT_FAMILY_STACKS: Record<FontFamily, string> = {
  garamond: '"EB Garamond", Georgia, serif',
  literata: '"Literata", Georgia, serif',
  lora: '"Lora", Georgia, serif',
  serif4: '"Source Serif 4", Georgia, serif',
  sans: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
  hyperlegible: '"Atkinson Hyperlegible", "Inter", sans-serif',
};

interface StyledWord {
  text: string;
  bold: boolean;
  italic: boolean;
}

function parseStyledWords(para: string): StyledWord[] {
  const tokens: StyledWord[] = [];
  // Match **bold**, *italic*, or plain runs
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|[^*]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(para)) !== null) {
    let segment = match[0];
    let bold = false;
    let italic = false;
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      bold = true;
      segment = segment.slice(2, -2);
    } else if (segment.startsWith('*') && segment.endsWith('*') && segment.length > 2) {
      italic = true;
      segment = segment.slice(1, -1);
    }
    const words = segment.split(/\s+/).filter(Boolean);
    for (const w of words) {
      tokens.push({ text: w, bold, italic });
    }
  }
  return tokens;
}

/**
 * Generates an elegant minimalist clothbound back cover texture.
 */
export function createBackCoverTexture(book: Book): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = book.spineColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawLinenGrain(ctx, canvas.width, canvas.height, hashString(book.id) + 53);

  // Spine crease on RIGHT edge (since back cover lies closed facing UP with spine on right edge when flipped!)
  const crease = ctx.createLinearGradient(canvas.width - 78, 0, canvas.width, 0);
  crease.addColorStop(0, 'rgba(0,0,0,0)');
  crease.addColorStop(0.55, 'rgba(0,0,0,0.08)');
  crease.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = crease;
  ctx.fillRect(canvas.width - 78, 0, 78, canvas.height);

  const accent = book.accentColor ?? book.textColor;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.44;
  ctx.lineWidth = 3;
  ctx.strokeRect(86, 108, canvas.width - 172, canvas.height - 216);
  ctx.globalAlpha = 1;

  // Small synopsis blurb / colophon
  ctx.fillStyle = book.textColor;
  ctx.textAlign = 'center';
  ctx.font = '500 32px "Cormorant Garamond", "EB Garamond", Georgia, serif';
  ctx.globalAlpha = 0.9;
  const blurb = book.description
    ? book.description.replace(/<[^>]+>/g, '').slice(0, 260)
    : book.subtitle
      ? `${book.subtitle}. A volume curated for quiet reading on the Atelier Shelf.`
      : `An edition by ${book.author}, bound in archival cloth for Atelier Shelf.`;

  const words = blurb.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const cand = current ? `${current} ${w}` : w;
    if (ctx.measureText(cand).width <= canvas.width - 280) {
      current = cand;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);

  const startY = canvas.height * 0.43 - ((Math.min(lines.length, 6) - 1) * 48) / 2;
  lines.slice(0, 6).forEach((ln, i) => {
    ctx.fillText(ln, canvas.width / 2, startY + i * 48);
  });

  // Author & publisher emblem at bottom
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 58, canvas.height - 290);
  ctx.lineTo(canvas.width / 2 + 58, canvas.height - 290);
  ctx.stroke();

  ctx.globalAlpha = 0.85;
  ctx.font = '600 24px "Inter", sans-serif';
  ctx.fillText('ATELIER SHELF EDITION', canvas.width / 2, canvas.height - 230);
  if (book.year || book.isbn) {
    ctx.globalAlpha = 0.65;
    ctx.font = '400 22px "Inter", sans-serif';
    ctx.fillText(
      [book.year, book.isbn ? `ISBN ${book.isbn}` : ''].filter(Boolean).join(' · '),
      canvas.width / 2,
      canvas.height - 188
    );
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.center.set(0.5, 0.5);
  tex.rotation = Math.PI; // Correct orientation when back cover swings over right stack (+X) facing UP (+Y)
  tex.anisotropy = 16;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

// Bounded LRU page texture cache — makes page flips instantaneous with zero frame drop!
const MAX_CACHED_PAGES = 28;
const pageTextureCache = new Map<string, THREE.CanvasTexture>();

export function getCachedPageTexture(
  book: Book,
  page: BookPage | null,
  side: 'left' | 'right',
  totalPages: number,
  options: {
    paperTone: PaperTone;
    fontScale: FontScale;
    fontFamily?: FontFamily;
    fontsReady: boolean;
    highlights?: HighlightEntry[];
  }
): THREE.CanvasTexture {
  const family = options.fontFamily ?? 'garamond';
  const pageHighlights = page && options.highlights
    ? options.highlights.filter((h) => h.bookId === book.id && h.pageNumber === page.pageNumber)
    : [];
  const hlSig = pageHighlights.map((h) => `${h.color}:${hashString(h.text)}`).join(',');
  const key = [
    book.id,
    page ? `${page.pageNumber}:${page.body.length}:${hashString(page.body.slice(0, 64))}` : 'colophon',
    side,
    totalPages,
    options.paperTone,
    options.fontScale,
    family,
    options.fontsReady ? 'f1' : 'f0',
    hlSig,
  ].join('|');

  const hit = pageTextureCache.get(key);
  if (hit) {
    // Refresh recency
    pageTextureCache.delete(key);
    pageTextureCache.set(key, hit);
    return hit;
  }

  const tex = createPageTexture(book, page, side, totalPages, {
    paperTone: options.paperTone,
    fontScale: options.fontScale,
    fontFamily: family,
    highlights: pageHighlights,
  });

  if (pageTextureCache.size >= MAX_CACHED_PAGES) {
    const oldestKey = pageTextureCache.keys().next().value;
    if (oldestKey) {
      pageTextureCache.get(oldestKey)?.dispose();
      pageTextureCache.delete(oldestKey);
    }
  }
  pageTextureCache.set(key, tex);
  return tex;
}

/**
 * Renders an actual book page onto a crisp high-DPI HTML5 canvas texture (1024×1360).
 */
export function createPageTexture(
  book: Book,
  page: BookPage | null,
  side: 'left' | 'right',
  totalPages: number,
  options?: {
    paperTone?: PaperTone;
    fontScale?: FontScale;
    fontFamily?: FontFamily;
    highlights?: HighlightEntry[];
  }
): THREE.CanvasTexture {
  const width = 1024;
  const height = 1360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palette = PAPER_PALETTES[options?.paperTone ?? 'cream'];
  const fontScale = FONT_SCALE_FACTORS[options?.fontScale ?? 'editorial'];
  const fontFamilyStack = FONT_FAMILY_STACKS[options?.fontFamily ?? 'garamond'];
  const isSans = options?.fontFamily === 'sans';

  // Crisp archival paper fill
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Light subtle paper fiber grain (fast & organic)
  const rand = mulberry32(
    hashString(book.id) + (page?.pageNumber ?? 0) * 13 + (side === 'left' ? 1 : 2)
  );
  for (let i = 0; i < 900; i++) {
    const x = rand() * width;
    const y = rand() * height;
    ctx.fillStyle = rand() > 0.5 ? palette.speck : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Spine gutter ambient shadow (inner binding crease)
  const gutterGrad =
    side === 'left'
      ? ctx.createLinearGradient(width - 140, 0, width, 0)
      : ctx.createLinearGradient(0, 0, 140, 0);

  if (side === 'left') {
    gutterGrad.addColorStop(0, 'rgba(42, 33, 24, 0)');
    gutterGrad.addColorStop(0.6, 'rgba(42, 33, 24, 0.055)');
    gutterGrad.addColorStop(1, 'rgba(24, 18, 12, 0.24)');
  } else {
    gutterGrad.addColorStop(0, 'rgba(24, 18, 12, 0.24)');
    gutterGrad.addColorStop(0.4, 'rgba(42, 33, 24, 0.055)');
    gutterGrad.addColorStop(1, 'rgba(42, 33, 24, 0)');
  }
  ctx.fillStyle = gutterGrad;
  ctx.fillRect(0, 0, width, height);

  const outerX = side === 'left' ? 0 : width - 16;
  ctx.fillStyle = 'rgba(92, 78, 60, 0.06)';
  ctx.fillRect(outerX, 0, 16, height);

  const marginLeft = side === 'left' ? 114 : 126;
  const marginRight = side === 'left' ? 126 : 114;
  const textWidth = width - marginLeft - marginRight;

  if (!page) {
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.font = 'italic 500 34px "EB Garamond", Georgia, serif';
    ctx.fillText('— Fin —', width / 2, height * 0.47);
    ctx.font = '600 20px "Inter", sans-serif';
    ctx.globalAlpha = 0.72;
    ctx.fillText(book.title.toUpperCase(), width / 2, height * 0.52);
    ctx.globalAlpha = 1;
  } else {
    // Running header
    ctx.fillStyle = palette.muted;
    ctx.font = '600 20px "Inter", sans-serif';
    ctx.textAlign = 'center';
    const runningText =
      side === 'left'
        ? book.title.toUpperCase()
        : (page.chapterTitle ?? book.author).toUpperCase();
    ctx.fillText(
      truncateToFit(ctx, runningText, textWidth - 18),
      marginLeft + textWidth / 2,
      100
    );

    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(marginLeft, 126);
    ctx.lineTo(width - marginRight, 126);
    ctx.stroke();

    let cursorY = 196;

    // Chapter heading on chapter start pages
    if (page.isChapterStart && page.chapterTitle) {
      ctx.fillStyle = palette.ink;
      const headSize = Math.round(52 * fontScale);
      ctx.font = `600 ${headSize}px "Cormorant Garamond", "EB Garamond", Georgia, serif`;
      ctx.textAlign = 'left';
      const titleWords = page.chapterTitle.split(' ');
      let line = '';
      const headingLines: string[] = [];
      for (const word of titleWords) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width <= textWidth) {
          line = candidate;
        } else {
          headingLines.push(line);
          line = word;
        }
      }
      if (line) headingLines.push(line);

      headingLines.slice(0, 2).forEach((hl) => {
        ctx.fillText(hl, marginLeft, cursorY);
        cursorY += Math.round(headSize * 1.18);
      });

      ctx.strokeStyle = book.spineColor;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(marginLeft, cursorY - 8);
      ctx.lineTo(marginLeft + 86, cursorY - 8);
      ctx.stroke();
      ctx.globalAlpha = 1;

      cursorY += 56;
    }

    // Crisp dark editorial body prose with inline *italic*, **bold**, & selectable typeface
    ctx.fillStyle = palette.ink;
    const bodySize = Math.round((isSans ? 31 : 37) * fontScale);
    const setWordFont = (w: StyledWord) => {
      const style = w.italic ? 'italic ' : '';
      const weight = w.bold ? 700 : isSans ? 400 : 500;
      ctx.font = `${style}${weight} ${bodySize}px ${fontFamilyStack}`;
    };
    ctx.textAlign = 'left';
    const lineHeight = Math.round(bodySize * 1.5);

    const paragraphs = page.body.split(/\n{2,}/);
    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx].replace(/\s+/g, ' ').trim();
      if (!para) continue;

      const words = parseStyledWords(para);
      let lineWords: StyledWord[] = [];
      let linePx = 0;
      let isFirstLineOfPara = true;
      const indent = pIdx > 0 && !page.isChapterStart ? 30 : 0;

      const hlWords = new Set<string>();
      const hlColorByWord = new Map<string, string>();
      const HIGHLIGHT_FILL: Record<HighlightEntry['color'], string> = {
        amber: 'rgba(245, 200, 92, 0.42)',
        sage: 'rgba(134, 184, 134, 0.42)',
        rose: 'rgba(232, 146, 152, 0.42)',
      };
      (options?.highlights ?? []).forEach((h) => {
        const lowerPara = para.toLowerCase();
        const lowerText = h.text.toLowerCase().trim();
        if (lowerText.length >= 2 && lowerPara.includes(lowerText)) {
          lowerText.split(/\s+/).forEach((tok) => {
            const cleanTok = tok.replace(/[^a-z0-9]/g, '');
            if (cleanTok.length >= 2) {
              hlWords.add(cleanTok);
              hlColorByWord.set(cleanTok, HIGHLIGHT_FILL[h.color]);
            }
          });
        }
      });

      const drawLine = (lw: StyledWord[], firstLine: boolean) => {
        if (lw.length === 0 || cursorY >= height - 146) return;
        let x = marginLeft + (firstLine ? indent : 0);
        for (let wi = 0; wi < lw.length; wi++) {
          const w = lw[wi];
          setWordFont(w);
          const cleanW = w.text.toLowerCase().replace(/[^a-z0-9]/g, '');
          const advance = ctx.measureText(wi < lw.length - 1 ? `${w.text} ` : w.text).width;
          if (hlWords.has(cleanW)) {
            const wordOnlyW = ctx.measureText(w.text).width;
            ctx.fillStyle = hlColorByWord.get(cleanW) ?? 'rgba(245, 200, 92, 0.42)';
            ctx.fillRect(x - 2, cursorY - bodySize * 0.88, wordOnlyW + 4, bodySize * 1.15);
            ctx.fillStyle = palette.ink;
          }
          ctx.fillText(w.text, x, cursorY);
          x += advance;
        }
      };

      for (const word of words) {
        setWordFont(word);
        const spaceW = lineWords.length > 0 ? ctx.measureText(' ').width : 0;
        const wordW = ctx.measureText(word.text).width;
        const limit = isFirstLineOfPara ? textWidth - indent : textWidth;

        if (lineWords.length === 0 || linePx + spaceW + wordW <= limit) {
          lineWords.push(word);
          linePx += spaceW + wordW;
        } else {
          drawLine(lineWords, isFirstLineOfPara);
          cursorY += lineHeight;
          isFirstLineOfPara = false;
          lineWords = [word];
          linePx = wordW;
        }
      }
      if (lineWords.length > 0 && cursorY < height - 146) {
        drawLine(lineWords, isFirstLineOfPara);
        cursorY += lineHeight;
      }
      cursorY += Math.round(bodySize * 0.52);
    }

    // Page folio number at bottom center
    ctx.fillStyle = palette.muted;
    ctx.font = '500 25px "EB Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${page.pageNumber} / ${totalPages}`,
      marginLeft + textWidth / 2,
      height - 72
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

/**
 * Extracts a harmonious dominant hardcover palette from a cover image using an offscreen canvas.
 * Falls back gracefully if tainted by CORS.
 */
export function extractPaletteFromImage(
  img: HTMLImageElement,
  fallbackColor = '#3f5467'
): { spineColor: string; textColor: string; accentColor: string } {
  try {
    const sampleSize = 48;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return getContrastPalette(fallbackColor);
    }

    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let weightSum = 0;

    // Emphasize non-extreme mid-tone saturated pixels along the left/overall area
    for (let y = 0; y < sampleSize; y++) {
      for (let x = 0; x < sampleSize; x++) {
        const idx = (y * sampleSize + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        if (a < 180) continue;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

        // Slightly favor left edge + richer book cloth colors over pure white margins
        const edgeBias = x < sampleSize * 0.25 ? 1.5 : 1.0;
        const lumWeight = lum > 0.92 || lum < 0.06 ? 0.3 : 1.0;
        const weight = edgeBias * lumWeight * (0.6 + sat * 1.4);

        rSum += r * weight;
        gSum += g * weight;
        bSum += b * weight;
        weightSum += weight;
      }
    }

    if (weightSum === 0) return getContrastPalette(fallbackColor);

    const r = Math.round(rSum / weightSum);
    const g = Math.round(gSum / weightSum);
    const b = Math.round(bSum / weightSum);

    const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    return getContrastPalette(hex);
  } catch {
    return getContrastPalette(fallbackColor);
  }
}

export function getContrastPalette(hex: string): {
  spineColor: string;
  textColor: string;
  accentColor: string;
} {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 64;
  const g = parseInt(clean.slice(2, 4), 16) || 72;
  const b = parseInt(clean.slice(4, 6), 16) || 84;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  if (lum > 0.56) {
    return {
      spineColor: hex,
      textColor: '#241f1a',
      accentColor: '#6d5c49',
    };
  }
  return {
    spineColor: hex,
    textColor: '#f5efe3',
    accentColor: '#d9c49d',
  };
}

export function loadImageCorsSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

let cachedPlasterTex: THREE.CanvasTexture | null = null;
let cachedDeskMatTex: THREE.CanvasTexture | null = null;
let cachedStonewareTex: THREE.CanvasTexture | null = null;
let cachedDappledTex: THREE.CanvasTexture | null = null;

/**
 * Generates a natural limewash plaster wall texture with subtle mineral mottling
 * and soft trowel depth so the reading room feels organic instead of a flat void.
 */
export function getPlasterWallTexture(): THREE.CanvasTexture {
  if (cachedPlasterTex) return cachedPlasterTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4177);

  ctx.fillStyle = '#f4efe7';
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy limewash patches
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 28 + rand() * 88;
    const shade = rand() > 0.48 ? 'rgba(255,252,246,0.16)' : 'rgba(196,184,167,0.10)';
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, shade);
    grad.addColorStop(1, 'rgba(244,239,231,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine mineral plaster grain
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(140,128,112,0.06)' : 'rgba(255,255,255,0.09)';
    ctx.fillRect(x, y, 1 + rand() * 1.4, 1 + rand() * 1.4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  cachedPlasterTex = tex;
  return tex;
}

/**
 * Generates a tactile woven oatmeal wool-felt / linen desk reading mat texture.
 */
export function getDeskMatTexture(): THREE.CanvasTexture {
  if (cachedDeskMatTex) return cachedDeskMatTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(8321);

  ctx.fillStyle = '#ddd5c8';
  ctx.fillRect(0, 0, size, size);

  // Subtle cross-woven felt fibers
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,252,246,0.14)' : 'rgba(105,94,80,0.06)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,252,246,0.1)' : 'rgba(98,86,72,0.05)';
    ctx.fillRect(x, 0, 1.5, size);
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(84,74,62,0.07)' : 'rgba(255,255,255,0.11)';
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }

  // Delicate stitched perimeter inset
  ctx.strokeStyle = 'rgba(110,96,78,0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedDeskMatTex = tex;
  return tex;
}

/**
 * Generates an artisanal speckled stoneware ceramic glaze texture.
 */
export function getStonewareTexture(): THREE.CanvasTexture {
  if (cachedStonewareTex) return cachedStonewareTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(5519);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#eee8dd');
  grad.addColorStop(0.6, '#e5dccd');
  grad.addColorStop(1, '#d3c4ae');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle iron speckles common in handmade stoneware
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.6;
    ctx.fillStyle = `rgba(92, 74, 56, ${0.14 + rand() * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate wheel-thrown horizontal ribs
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = 'rgba(120,104,84,0.035)';
    ctx.fillRect(0, y, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStonewareTex = tex;
  return tex;
}

/**
 * Soft diagonal window-pane & dappled botanical shadow overlay for natural sunlit wall depth.
 */
export function getDappledSunlightTexture(): THREE.CanvasTexture {
  if (cachedDappledTex) return cachedDappledTex;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(3097);

  ctx.clearRect(0, 0, w, h);

  // Diagonal warm sunbeam window frame glow
  ctx.save();
  ctx.translate(w * 0.1, h * -0.1);
  ctx.rotate(0.42);

  const grad = ctx.createLinearGradient(0, 0, 320, 420);
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.28)');
  grad.addColorStop(0.55, 'rgba(255, 238, 198, 0.12)');
  grad.addColorStop(1, 'rgba(255, 238, 198, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(40, 0, 290, 560);

  // Soft mullion bar shadows
  ctx.clearRect(178, 0, 14, 560);
  ctx.clearRect(40, 190, 290, 14);
  ctx.restore();

  // Gentle organic foliage shadow silhouettes softening the lower corner
  ctx.fillStyle = 'rgba(102, 86, 66, 0.065)';
  for (let i = 0; i < 22; i++) {
    const x = 60 + rand() * 340;
    const y = 120 + rand() * 320;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + rand() * 26, 7 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedDappledTex = tex;
  return tex;
}

const vinylTexCache = new Map<VinylTrackId, THREE.CanvasTexture>();
let cachedRibbonTex: THREE.CanvasTexture | null = null;
let cachedWalnutTex: THREE.CanvasTexture | null = null;

/**
 * Rich deep oiled American walnut wood texture for the vinyl turntable plinth.
 */
export function getWalnutWoodTexture(): THREE.CanvasTexture {
  if (cachedWalnutTex) return cachedWalnutTex;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(6143);

  ctx.fillStyle = '#4e3524';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y++) {
    const wave = Math.sin(y * 0.08) * 10 + Math.cos(y * 0.025) * 6;
    const lum = Math.floor(wave + (rand() - 0.5) * 10);
    ctx.fillStyle = `rgb(${78 + lum}, ${53 + Math.round(lum * 0.7)}, ${36 + Math.round(lum * 0.5)})`;
    ctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 48; i++) {
    ctx.strokeStyle = `rgba(34,20,12,${0.12 + rand() * 0.14})`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    const y0 = rand() * h;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(w * 0.3, y0 + (rand() - 0.5) * 18, w * 0.7, y0 + (rand() - 0.5) * 18, w, y0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedWalnutTex = tex;
  return tex;
}

/**
 * High-contrast micro-grooved 12-inch vinyl LP record texture with track-specific center label.
 */
export function getVinylRecordTexture(
  trackId: VinylTrackId = 'lofi',
  labelColor = '#c85c40',
  accentColor = '#f3ead9',
  title = 'Quiet Sessions'
): THREE.CanvasTexture {
  const hit = vinylTexCache.get(trackId);
  if (hit) return hit;

  const size = 512;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141416';
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();

  // Concentric vinyl grooves with subtle track band separators
  for (let r = 82; r < c - 6; r += 2) {
    const isBandGap = r === 138 || r === 182 || r === 222;
    ctx.strokeStyle = isBandGap
      ? 'rgba(255,255,255,0.16)'
      : `rgba(255,255,255,${0.025 + (r % 6 === 0 ? 0.035 : 0)})`;
    ctx.lineWidth = isBandGap ? 2 : 0.8;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dual diagonal specular sheen bands (rotates realistically when spinning!)
  for (const ang of [0.55, 0.55 + Math.PI]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(ang);
    const sheen = ctx.createLinearGradient(0, -18, 0, 18);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.11)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(c - 8, -32);
    ctx.lineTo(c - 8, 32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Track-colored vintage center record label
  ctx.fillStyle = labelColor;
  ctx.beginPath();
  ctx.arc(c, c, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(c, c, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = labelColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#2d2420';
  ctx.font = 'bold 12px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATELIER', c, c - 20);
  ctx.font = 'italic 11px "EB Garamond", Georgia, serif';
  ctx.fillText(title.slice(0, 18), c, c + 28);

  // Center spindle hole
  ctx.fillStyle = '#1d1d20';
  ctx.beginPath();
  ctx.arc(c, c, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  vinylTexCache.set(trackId, tex);
  return tex;
}

/**
 * Woven burgundy/crimson silk grosgrain ribbon texture with subtle gold selvedge edges.
 */
export function getRibbonTexture(): THREE.CanvasTexture {
  if (cachedRibbonTex) return cachedRibbonTex;
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep woven satin gradient across ribbon width
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#6a1b16');
  grad.addColorStop(0.18, '#8d2620');
  grad.addColorStop(0.45, '#a8342b');
  grad.addColorStop(0.7, '#8a251e');
  grad.addColorStop(1, '#5d1712');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal grosgrain silk ribs
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,215,195,0.08)' : 'rgba(20,0,0,0.09)';
    ctx.fillRect(0, y, w, 1.4);
  }

  // Fine woven metallic-gold selvedge edge stitching
  ctx.fillStyle = 'rgba(218, 178, 108, 0.72)';
  ctx.fillRect(5, 0, 3, h);
  ctx.fillRect(w - 8, 0, 3, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedRibbonTex = tex;
  return tex;
}

const sleeveTexCache = new Map<VinylTrackId, THREE.CanvasTexture>();

/**
 * Generates minimalist mid-century matte-cardboard 12-inch vinyl LP jacket artwork
 * with a distinct geometric sleeve composition for each of the 8 peaceful records.
 */
export function getVinylSleeveTexture(
  trackId: VinylTrackId,
  labelColor: string,
  accentColor: string,
  title: string,
  genre: string
): THREE.CanvasTexture {
  const hit = sleeveTexCache.get(trackId);
  if (hit) return hit;

  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(hashString(trackId) + 77);

  ctx.fillStyle = labelColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle uncoated heavy-stock cardboard grain & slight edge wear
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
  const edgeGrad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.32,
    size / 2,
    size / 2,
    size * 0.72
  );
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  // Unique mid-century modernist artwork per record
  ctx.save();
  ctx.fillStyle = accentColor;
  ctx.strokeStyle = accentColor;
  if (trackId === 'lofi') {
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    ctx.arc(size / 2, size * 0.45, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = labelColor;
    ctx.beginPath();
    ctx.arc(size / 2, size * 0.45, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (trackId === 'midnight') {
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.16 + i * 0.14;
      ctx.beginPath();
      ctx.arc(size / 2, size * 0.42, 34 + i * 18, Math.PI, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(size / 2, size * 0.42, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (trackId === 'bossa') {
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, 92, Math.PI, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = 0.72 - i * 0.14;
      ctx.fillRect(size * 0.2, size * 0.52 + i * 12, size * 0.6, 5);
    }
  } else if (trackId === 'waltz') {
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(size / 2 + i * 32, size * 0.44, 52, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (trackId === 'synth') {
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.25 + (i % 2) * 0.35;
      ctx.fillRect(58, 102 + i * 24, size - 116, 13);
    }
  } else if (trackId === 'hearth') {
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(size / 2, 86);
    ctx.lineTo(size * 0.76, 232);
    ctx.lineTo(size * 0.24, 232);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = labelColor;
    ctx.beginPath();
    ctx.arc(size / 2, 198, 28, 0, Math.PI * 2);
    ctx.fill();
  } else if (trackId === 'forest') {
    ctx.globalAlpha = 0.88;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(size / 2 + (i - 1) * 44, size * 0.45, 22, 64, (i - 1) * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (trackId === 'chirp' || trackId === 'cat' || trackId === 'mellohi' || trackId === 'sweden') {
    // Retro pixel music-disc artwork composition
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = '#1d1c1b';
    ctx.beginPath();
    ctx.arc(size / 2, size * 0.45, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentColor;
    const sq = 22;
    const grid = [
      [-1, -1], [0, -1], [1, -1],
      [-1, 0], [1, 0],
      [-1, 1], [0, 1], [1, 1],
    ];
    grid.forEach(([gx, gy]) => {
      ctx.fillRect(size / 2 + gx * sq - sq / 2, size * 0.45 + gy * sq - sq / 2, sq - 3, sq - 3);
    });
    ctx.fillStyle = labelColor;
    ctx.fillRect(size / 2 - sq / 2, size * 0.45 - sq / 2, sq - 3, sq - 3);
  } else {
    // library stillness
    ctx.globalAlpha = 0.88;
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(88 + i * 56, 98 + (i % 2) * 18, 34, 128 - (i % 2) * 18);
    }
  }
  ctx.restore();

  // Record header band (visible clearly when fanned behind turntable!)
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'left';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.globalAlpha = 0.86;
  ctx.fillText(`NO. ${genre.slice(0, 3).toUpperCase()}`, 26, 36);
  ctx.textAlign = 'right';
  ctx.fillText('33⅓ RPM', size - 26, 36);
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.font = '600 29px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(title, size / 2, size - 72);

  ctx.font = '500 12px "Inter", sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(genre.toUpperCase(), size / 2, size - 44);
  ctx.globalAlpha = 1;

  // Fine perimeter inset frame
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  sleeveTexCache.set(trackId, tex);
  return tex;
}

let cachedTurntablePlateTex: THREE.CanvasTexture | null = null;
let cachedStrobeRimTex: THREE.CanvasTexture | null = null;
let cachedNoteCardTexMap = new Map<string, THREE.CanvasTexture>();

/** Brushed brass front nameplate texture for the audiophile turntable plinth. */
export function getTurntablePlateTexture(): THREE.CanvasTexture {
  if (cachedTurntablePlateTex) return cachedTurntablePlateTex;
  const w = 512;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#d8b779');
  grad.addColorStop(0.5, '#c29c5a');
  grad.addColorStop(1, '#a78042');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed sheen lines
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,250,235,0.08)' : 'rgba(60,40,12,0.08)';
    ctx.fillRect(0, y, w, 1);
  }

  ctx.strokeStyle = '#382a16';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Tiny corner rivets
  for (const [rx, ry] of [
    [22, 22],
    [w - 22, 22],
    [22, h - 22],
    [w - 22, h - 22],
  ]) {
    ctx.fillStyle = '#4a381d';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#241b0e';
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Inter", sans-serif';
  ctx.fillText('ATELIER AUDIO', w / 2, 48);
  ctx.font = '600 15px "Inter", sans-serif';
  ctx.fillText('DIRECT DRIVE · MODEL 01', w / 2, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedTurntablePlateTex = tex;
  return tex;
}

/** Machined aluminum platter strobe-dot side rim texture. */
export function getStrobeRimTexture(): THREE.CanvasTexture {
  if (cachedStrobeRimTex) return cachedStrobeRimTex;
  const w = 1024;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2c2d31';
  ctx.fillRect(0, 0, w, h);

  // Brushed aluminum top & bottom bevel bands
  ctx.fillStyle = '#c8cbd0';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 8, w, 8);

  // 3 classic Technics-style strobe dot rows
  const rows = [
    { y: 20, count: 96, r: 2.3 },
    { y: 34, count: 72, r: 3.1 },
    { y: 48, count: 96, r: 2.2 },
  ];
  ctx.fillStyle = '#d7d9dd';
  for (const row of rows) {
    const step = w / row.count;
    for (let i = 0; i < row.count; i++) {
      ctx.beginPath();
      ctx.arc(i * step + step * 0.5, row.y, row.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  cachedStrobeRimTex = tex;
  return tex;
}

/** Editorial pinned index card texture for the peeking oak cork notice board. */
export function getNoteCardTexture(
  key: string,
  bgColor: string,
  heading: string,
  lines: string[],
  accentColor: string
): THREE.CanvasTexture {
  const hit = cachedNoteCardTexMap.get(key);
  if (hit) return hit;

  const w = 320;
  const h = 216;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(hashString(key) + 19);

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle cotton paper tooth
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(90,74,56,0.05)';
    ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }

  // Ruled ledger lines
  ctx.strokeStyle = 'rgba(110,96,80,0.14)';
  ctx.lineWidth = 1;
  for (let y = 78; y < h - 18; y += 26) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(w - 24, y);
    ctx.stroke();
  }

  // Accent top rule
  ctx.fillStyle = accentColor;
  ctx.fillRect(24, 24, 48, 3);

  ctx.fillStyle = '#332b24';
  ctx.font = '600 22px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(heading, 24, 58);

  ctx.fillStyle = '#62564a';
  ctx.font = '500 13px "Inter", sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 24, 98 + idx * 26);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedNoteCardTexMap.set(key, tex);
  return tex;
}

let cachedVuMeterTex: THREE.CanvasTexture | null = null;

/** Vintage illuminated cream-and-brass analog VU meter scale texture. */
export function getVuMeterTexture(): THREE.CanvasTexture {
  if (cachedVuMeterTex) return cachedVuMeterTex;
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f5e1a8');
  grad.addColorStop(0.65, '#ebd08a');
  grad.addColorStop(1, '#d9b566');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle curved dB scale arc
  const cx = w / 2;
  const cy = h + 28;
  const r = 132;
  ctx.strokeStyle = '#2d2417';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.24, Math.PI * 1.59);
  ctx.stroke();

  // Classic red overload zone
  ctx.strokeStyle = '#a82c24';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.59, Math.PI * 1.76);
  ctx.stroke();

  // Tick marks & tiny numeric dB markers
  const ticks = [
    { frac: 0.0, label: '-20' },
    { frac: 0.22, label: '-10' },
    { frac: 0.42, label: '-5' },
    { frac: 0.6, label: '-3' },
    { frac: 0.72, label: '0' },
    { frac: 0.9, label: '+3' },
  ];
  ctx.font = 'bold 12px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ticks.forEach(({ frac, label }) => {
    const ang = Math.PI * (1.24 + frac * 0.52);
    const x1 = cx + Math.cos(ang) * (r - 12);
    const y1 = cy + Math.sin(ang) * (r - 12);
    const x2 = cx + Math.cos(ang) * (r + 4);
    const y2 = cy + Math.sin(ang) * (r + 4);
    ctx.strokeStyle = frac > 0.7 ? '#a82c24' : '#2d2417';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.fillStyle = frac > 0.7 ? '#a82c24' : '#2d2417';
    ctx.fillText(label, cx + Math.cos(ang) * (r - 26), cy + Math.sin(ang) * (r - 26));
  });

  ctx.fillStyle = '#3a2e1c';
  ctx.font = '700 22px "Inter", sans-serif';
  ctx.fillText('VU', cx, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedVuMeterTex = tex;
  return tex;
}
