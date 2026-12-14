import type { IncomingMessage, ServerResponse } from "node:http";
import sharp from "sharp";

const CACHE_CONTROL = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

function svgEscape(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function makeOverlay(width: number, height: number, imdb?: string, rt?: string): Buffer | undefined {
  const badges = [
    ...(imdb ? [{ label: "IMDb", score: `${imdb}/10`, accent: "#F5C451" }] : []),
    ...(rt ? [{ label: "RT", score: `${rt}%`, accent: "#F46A75" }] : []),
  ];
  if (badges.length === 0) return undefined;

  const widths = badges.map((badge) => Math.min(width - 40, Math.round(48 + badge.score.length * 11)));
  const gap = 12;
  const total = widths.reduce((sum, item) => sum + item, 0) + gap * (badges.length - 1);
  let left = Math.max(20, Math.round((width - total) / 2));
  const markup = badges.map((badge, index) => {
    const badgeWidth = widths[index]!;
    const item = `<rect x="${left}" y="${height - 68}" width="${badgeWidth}" height="46" rx="15" fill="#101722" fill-opacity="0.94" stroke="#FFFFFF" stroke-opacity="0.2"/><circle cx="${left + 20}" cy="${height - 45}" r="5" fill="${badge.accent}"/><text x="${left + 34}" y="${height - 40}" fill="#F4F7FB" font-family="Arial, sans-serif" font-size="15" font-weight="700">${svgEscape(badge.label)} <tspan fill="${badge.accent}">${svgEscape(badge.score)}</tspan></text>`;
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
