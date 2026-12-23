import type { PaperTone, SavedQuote } from '../types/book';

const CARD_PALETTES: Record<
  PaperTone,
  { bg: string; bgEdge: string; ink: string; muted: string; accent: string; frame: string }
> = {
  ivory: {
    bg: '#faf9f5',
    bgEdge: '#f0eee6',
    ink: '#211d18',
    muted: '#6f675d',
    accent: '#8c5d3f',
    frame: 'rgba(33,29,24,0.12)',
  },
  cream: {
    bg: '#f5efe2',
    bgEdge: '#e8dec8',
    ink: '#272018',
    muted: '#736452',
    accent: '#9a5436',
    frame: 'rgba(72,54,34,0.15)',
  },
  sepia: {
    bg: '#ecdfc6',
    bgEdge: '#dcc8a6',
    ink: '#2c2216',
    muted: '#6d573e',
    accent: '#7e3c28',
    frame: 'rgba(84,58,32,0.2)',
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Generates and downloads a shareable editorial serif PNG quote card
 * matching the reader's active paper tone.
 */
export function downloadQuoteCardPng(
  quote: SavedQuote,
  author?: string,
  paperTone: PaperTone = 'cream'
): void {
  const palette = CARD_PALETTES[paperTone];
  const width = 1080;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm radial paper gradient
  const grad = ctx.createRadialGradient(
    width * 0.45,
    height * 0.4,
    120,
    width * 0.5,
    height * 0.5,
    width * 0.78
  );
  grad.addColorStop(0, palette.bg);
  grad.addColorStop(1, palette.bgEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle cotton paper tooth
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(72,54,34,0.035)';
    ctx.fillRect(
      (i * 9301) % width,
      (i * 49297 + Math.floor(i / 7) * 13) % height,
      2,
      2
    );
  }

  // Double hairline editorial border
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, width - 112, height - 112);
  ctx.lineWidth = 1;
  ctx.strokeRect(72, 72, width - 144, height - 144);

  // Oversized opening quotation mark
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = 0.25;
  ctx.font = '600 180px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('“', width / 2, 270);
  ctx.globalAlpha = 1;

  // Wrapped quote body
  const fontSize = quote.text.length > 260 ? 38 : quote.text.length > 150 ? 44 : 52;
  ctx.font = `italic 500 ${fontSize}px "EB Garamond", "Cormorant Garamond", Georgia, serif`;
  ctx.fillStyle = palette.ink;
  const maxWidth = width - 260;
  const lines = wrapCanvasText(ctx, quote.text, maxWidth).slice(0, 10);
  const lineH = fontSize * 1.46;
  const totalH = lines.length * lineH;
  let y = Math.max(330, (height - totalH) / 2 - 12);

  for (const line of lines) {
    ctx.fillText(line, width / 2, y);
    y += lineH;
  }

  // Ornamental divider rule
  const ruleY = Math.min(height - 230, y + 36);
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 64, ruleY);
  ctx.lineTo(width / 2 + 64, ruleY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Book title, author, & folio footer
  ctx.fillStyle = palette.ink;
  ctx.font = '600 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(quote.bookTitle, width / 2, ruleY + 56);

  ctx.fillStyle = palette.muted;
  ctx.font = '500 20px "Inter", sans-serif';
  const meta = author
    ? `${author.toUpperCase()}  ·  PAGE ${quote.pageNumber}`
    : `PAGE ${quote.pageNumber}`;
  ctx.fillText(meta, width / 2, ruleY + 94);

  ctx.fillStyle = palette.muted;
  ctx.globalAlpha = 0.65;
  ctx.font = '600 14px "Inter", sans-serif';
  ctx.fillText('ATELIER SHELF', width / 2, height - 104);
  ctx.globalAlpha = 1;

  const slug = quote.bookTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quote-${slug || 'atelier'}-p${quote.pageNumber}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}
