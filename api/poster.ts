import type { IncomingMessage, ServerResponse } from "node:http";
import sharp from "sharp";

const CACHE_CONTROL = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

const FONT: Record<string, string[]> = {
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  b: ["10000", "10000", "10110", "11001", "10001", "10001", "11110"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00100", "01000", "10110", "00110", "00000"],
};

function vectorText(value: string, left: number, centerY: number, color: string, scale = 2.5): string {
  const cell = scale;
  const top = centerY - (7 * cell) / 2;
  let markup = "";
  for (const [charIndex, character] of [...value].entries()) {
    if (character === " ") continue;
    const glyph = FONT[character];
    if (!glyph) continue;
    for (const [row, pattern] of glyph.entries()) {
      for (let column = 0; column < pattern.length; column += 1) {
        if (pattern[column] !== "1") continue;
        const x = left + charIndex * 6 * cell + column * cell;
        const y = top + row * cell;
        markup += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="0.25" fill="${color}"/>`;
      }
    }
  }
  return markup;
}

function makeOverlay(width: number, height: number, imdb?: string, rt?: string): Buffer | undefined {
  const badges = [
    ...(imdb ? [{ label: "IMDb", score: `${imdb}/10`, accent: "#F5C451" }] : []),
    ...(rt ? [{ label: "RT", score: `${rt}%`, accent: "#F46A75" }] : []),
  ];
  if (badges.length === 0) return undefined;

  const glyphAdvance = 6 * 2.5;
  const widths = badges.map((badge) => Math.min(width - 40, Math.round(48 + (badge.label.length + 1 + badge.score.length) * glyphAdvance)));
  const gap = 12;
  const total = widths.reduce((sum, item) => sum + item, 0) + gap * (badges.length - 1);
  let left = Math.max(20, Math.round((width - total) / 2));
  const markup = badges.map((badge, index) => {
    const badgeWidth = widths[index]!;
    const textLeft = left + 34;
    const centerY = height - 46;
    const labelMarkup = vectorText(badge.label, textLeft, centerY, "#F4F7FB");
    const scoreLeft = textLeft + (badge.label.length + 1) * glyphAdvance;
    const scoreMarkup = vectorText(badge.score, scoreLeft, centerY, badge.accent);
    const item = `<rect x="${left}" y="${height - 72}" width="${badgeWidth}" height="52" rx="16" fill="#101722" fill-opacity="0.96" stroke="#FFFFFF" stroke-opacity="0.24"/><circle cx="${left + 20}" cy="${centerY}" r="5.5" fill="${badge.accent}"/>${labelMarkup}${scoreMarkup}`;
    left += badgeWidth + gap;
    return item;
  }).join("");
  const gradientHeight = Math.min(height, 190);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07101D" stop-opacity="0"/><stop offset="0.45" stop-color="#07101D" stop-opacity="0.38"/><stop offset="1" stop-color="#07101D" stop-opacity="0.96"/></linearGradient></defs><rect x="0" y="${height - gradientHeight}" width="${width}" height="${gradientHeight}" fill="url(#shade)"/>${markup}</svg>`);
}

export default async function handler(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== "GET") {
    response.statusCode = 405;
    response.setHeader("Allow", "GET");
    response.end("Method Not Allowed");
    return;
  }

  const url = new URL(request.url ?? "/", "https://poster.invalid");
  const kind = url.searchParams.get("kind");
  const id = Number(url.searchParams.get("id"));
  const path = url.searchParams.get("path") ?? "";
  const imdbText = url.searchParams.get("imdb") ?? "";
  const rtText = url.searchParams.get("rt") ?? "";
  if ((kind !== "movie" && kind !== "tv") || !Number.isSafeInteger(id) || id <= 0 || !/^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)) {
    response.statusCode = 400;
    response.end("Invalid poster request");
    return;
  }

  const imdb = /^\d{1,2}(?:\.\d)?$/.test(imdbText) && Number(imdbText) <= 10 ? imdbText : undefined;
  const rt = /^\d{1,3}$/.test(rtText) && Number(rtText) <= 100 ? rtText : undefined;
  const sourceUrl = `https://image.tmdb.org/t/p/w500${path}`;
  try {
    const source = await fetch(sourceUrl, { signal: AbortSignal.timeout(7_000) });
    if (!source.ok) {
      response.statusCode = source.status === 404 ? 404 : 502;
      response.end("Poster unavailable");
      return;
    }
    const original = Buffer.from(await source.arrayBuffer());
    const metadata = await sharp(original).metadata();
    if (!metadata.width || !metadata.height || metadata.width > 4_000 || metadata.height > 6_000) {
      response.statusCode = 422;
      response.end("Unsupported poster dimensions");
      return;
    }

    const width = Math.min(metadata.width, 500);
    const height = Math.round((metadata.height / metadata.width) * width);
    const overlay = makeOverlay(width, height, imdb, rt);
    let image = sharp(original).resize(width, height, { fit: "fill" });
    if (overlay) image = image.composite([{ input: overlay, top: 0, left: 0 }]);
    const jpeg = await image.jpeg({ quality: 86 }).toBuffer();
    response.statusCode = 200;
    response.setHeader("Content-Type", "image/jpeg");
    response.setHeader("Cache-Control", CACHE_CONTROL);
    response.setHeader("Content-Length", String(jpeg.byteLength));
    response.end(jpeg);
  } catch {
    response.statusCode = 502;
    response.end("Could not generate poster");
  }
}
