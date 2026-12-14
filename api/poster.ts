import type { IncomingMessage, ServerResponse } from "node:http";
import sharp from "sharp";

const CACHE_CONTROL = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

const GLYPHS: Record<string, string> = {
  I: "M0.5 0.7H4.5M2.5 0.7V6.3M0.5 6.3H4.5",
  M: "M0.5 6.3V0.7L2.5 3.2L4.5 0.7V6.3",
  U: "M0.7 0.7V4.1C0.7 7 4.3 7 4.3 4.1V0.7",
  L: "M1 0.7V6.3H4.5",
  D: "M0.8 0.7V6.3H2.3C5.1 6.3 5.1 0.7 2.3 0.7Z",
  b: "M0.8 0.7V6.3M0.8 3.6C1.3 2.7 2 2.4 2.9 2.4C4.2 2.4 4.6 3.3 4.6 4.4C4.6 5.6 4 6.4 2.8 6.4C1.9 6.4 1.2 6 0.8 5.4",
  R: "M0.8 6.3V0.7H2.5C4.8 0.7 4.8 3.5 2.5 3.5H0.8M2.7 3.5L4.7 6.3",
  T: "M0.4 0.7H4.6M2.5 0.7V6.3",
  "0": "M2.5 0.6C0.9 0.6 0.7 1.5 0.7 3.5S0.9 6.4 2.5 6.4S4.3 5.5 4.3 3.5S4.1 0.6 2.5 0.6Z",
  "1": "M1.1 1.8L2.5 0.7V6.3M1.1 6.3H4",
  "2": "M0.7 1.8C1.1 0.9 1.8 0.6 2.7 0.6C4.2 0.6 4.5 1.8 3.6 2.9L0.8 6.3H4.5",
  "3": "M0.8 1.4C1.3 0.8 1.9 0.6 2.8 0.6C4.4 0.6 4.4 2.8 2.5 3.3C4.5 3.4 4.7 6.4 2.6 6.4C1.7 6.4 1 6.1 0.6 5.4",
  "4": "M3.7 6.3V0.7L0.6 4.4H4.6",
  "5": "M4.4 0.7H1.1L0.9 3.1C1.4 2.7 2 2.5 2.8 2.5C4.1 2.5 4.5 3.3 4.5 4.4C4.5 5.7 3.8 6.4 2.5 6.4C1.6 6.4 0.9 6.1 0.5 5.5",
  "6": "M4.1 0.9C2.1 0.4 0.7 1.7 0.7 4.1C0.7 5.7 1.4 6.4 2.7 6.4C4.1 6.4 4.5 5.5 4.5 4.5C4.5 3.3 3.8 2.8 2.7 2.8C1.8 2.8 1.1 3.2 0.8 4",
  "7": "M0.6 0.7H4.5L1.7 6.3",
  "8": "M2.5 0.6C1.2 0.6 0.8 1.2 0.8 2C0.8 2.8 1.4 3.3 2.5 3.4C3.7 3.3 4.3 2.8 4.3 2C4.3 1.2 3.9 0.6 2.5 0.6ZM2.5 3.4C1.2 3.4 0.6 4 0.6 4.9C0.6 5.8 1.2 6.4 2.5 6.4C3.8 6.4 4.4 5.8 4.4 4.9C4.4 4 3.8 3.4 2.5 3.4Z",
  "9": "M4.2 3C3.8 3.7 3.1 4 2.2 4C1 4 0.6 3.3 0.6 2.2C0.6 1.1 1.3 0.6 2.5 0.6C3.8 0.6 4.5 1.3 4.5 2.9C4.5 5.1 3.4 6.4 1 6.1",
  ".": "M2.3 5.8V6.2",
  "/": "M4.3 0.6L0.7 6.4",
  "%": "M1.2 0.9C0.5 0.9 0.5 2.6 1.2 2.6S1.9 0.9 1.2 0.9ZM4 4.4C3.3 4.4 3.3 6.1 4 6.1S4.7 4.4 4 4.4ZM4.4 0.6L0.7 6.4",
};

function vectorText(value: string, left: number, centerY: number, color: string, scale: number, bold = false): string {
  const glyphHeight = 7 * scale;
  const top = centerY - glyphHeight / 2;
  const strokeWidth = bold ? 1.6 : 1.2;
  return [...value].map((character, index) => {
    const path = GLYPHS[character];
    if (!path) return "";
    const x = left + index * 6 * scale;
    return `<path d="${path}" transform="translate(${x.toFixed(1)} ${top.toFixed(1)}) scale(${scale})" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join("");
}

function makeOverlay(width: number, height: number, imdb?: string, rt?: string, mdl?: string, mu?: string): Buffer | undefined {
  const badges = [
    ...(imdb ? [{ label: "IMDb", score: `${imdb}/10`, accent: "#FFD166" }] : []),
    ...(rt ? [{ label: "RT", score: `${rt}%`, accent: "#FF8791" }] : []),
    ...(mdl ? [{ label: "MDL", score: `${mdl}/10`, accent: "#7DD3FC" }] : []),
    ...(mu ? [{ label: "MU", score: `${mu}/10`, accent: "#C4B5FD" }] : []),
  ];
  if (badges.length === 0) return undefined;

  const labelScale = 2.9;
  const scoreScale = 3.4;
  const labelAdvance = 6 * labelScale;
  const scoreAdvance = 6 * scoreScale;
  const scoreGap = 12;
  const widths = badges.map((badge) => Math.ceil(48 + badge.label.length * labelAdvance + scoreGap + badge.score.length * scoreAdvance));
  const total = widths.reduce((sum, item) => sum + item, 0);
  const left = Math.max(12, Math.round((width - total) / 2));
  const centerY = Math.round(height / 2);
  let segmentLeft = left;
  const contents = badges.map((badge, index) => {
    const badgeWidth = widths[index]!;
    const textLeft = segmentLeft + 28;
    const labelMarkup = vectorText(badge.label, textLeft, centerY, "#F1F5FA", labelScale);
    const scoreLeft = textLeft + badge.label.length * labelAdvance + scoreGap;
    const scoreMarkup = vectorText(badge.score, scoreLeft, centerY, badge.accent, scoreScale, true);
    const item = `<circle cx="${segmentLeft + 13}" cy="${centerY}" r="4.5" fill="${badge.accent}"/>${labelMarkup}${scoreMarkup}`;
    segmentLeft += badgeWidth;
    return item;
  }).join("");
  const divider = badges.length > 1
    ? `<path d="M ${left + widths[0]! - 1} 19 V ${height - 19}" stroke="#FFFFFF" stroke-opacity="0.2"/>`
    : "";
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="footer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#172A3C"/><stop offset="1" stop-color="#101B28"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#footer)"/><path d="M 0 0 H ${width}" stroke="#FFFFFF" stroke-opacity="0.14"/>${divider}${contents}</svg>`);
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
  const sourceType = url.searchParams.get("source") ?? "tmdb";
  const mdlPath = url.searchParams.get("poster") ?? "";
  const mangaPath = url.searchParams.get("path") ?? "";
  const mdlVersion = url.searchParams.get("poster_v") ?? "";
  const imdbText = url.searchParams.get("imdb") ?? "";
  const rtText = url.searchParams.get("rt") ?? "";
  const validKind = sourceType === "mdl"
    ? (kind === "movie" || kind === "drama")
    : sourceType === "mu" ? kind === "manga" : (kind === "movie" || kind === "tv");
  const validSource = sourceType === "mdl"
    ? /^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(mdlPath) && (!mdlVersion || /^\d+$/.test(mdlVersion))
    : sourceType === "mu"
      ? /^\/image\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(mangaPath)
    : sourceType === "tmdb" && /^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(path);
  if (!validKind || !validSource || !Number.isSafeInteger(id) || id <= 0) {
    response.statusCode = 400;
    response.end("Invalid poster request");
    return;
  }

  const imdb = /^\d{1,2}(?:\.\d)?$/.test(imdbText) && Number(imdbText) <= 10 ? imdbText : undefined;
  const rt = /^\d{1,3}$/.test(rtText) && Number(rtText) <= 100 ? rtText : undefined;
  const mdlText = url.searchParams.get("mdl") ?? "";
  const mdl = /^(?:[1-9](?:\.\d)?|10(?:\.0)?)$/.test(mdlText) && Number(mdlText) <= 10 ? mdlText : undefined;
  const muText = url.searchParams.get("mu") ?? "";
  const mu = /^(?:[1-9](?:\.\d{1,2})?|10(?:\.0{1,2})?)$/.test(muText) && Number(muText) <= 10 ? muText : undefined;
  const sourceUrl = sourceType === "mdl"
    ? `https://i.mydramalist.com${mdlPath}${mdlVersion ? `?v=${mdlVersion}` : ""}`
    : sourceType === "mu"
      ? `https://cdn.mangaupdates.com${mangaPath}`
      : `https://image.tmdb.org/t/p/w500${path}`;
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

    // Telegram Android may crop tall photos to a square preview in chat. Put the complete
    // poster and rating strip inside a square canvas so neither is lost before opening it.
    const size = 500;
    const overlay = makeOverlay(size, 84, imdb, rt, mdl, mu);
    const footerHeight = overlay ? 84 : 0;
    const artworkHeight = size - footerHeight;
    const backdrop = await sharp(original)
      .resize(size, size, { fit: "cover" })
      .blur(12)
      .modulate({ brightness: 0.62 })
      .toBuffer();
    const artwork = await sharp(original)
      .resize(size, artworkHeight, {
        fit: "contain",
        background: { r: 11, g: 20, b: 32, alpha: 0 },
      })
      .png()
      .toBuffer();
    const artworkWidth = Math.min(size, Math.round(artworkHeight * metadata.width / metadata.height));
    const artworkLeft = Math.round((size - artworkWidth) / 2);
    const gapWidth = artworkLeft;
    const extensionWidth = Math.min(Math.round(size * 0.08), Math.floor(gapWidth * 0.45));
    const sideExtensions: Array<{ input: Buffer; top: number; left: number }> = [];
    if (extensionWidth > 0) {
      const sourceStripWidth = Math.max(1, Math.min(24, Math.round(artworkWidth * 0.08)));
      const [leftEdge, rightEdge] = await Promise.all([
        sharp(artwork)
          .extract({ left: artworkLeft, top: 0, width: sourceStripWidth, height: artworkHeight })
          .resize(extensionWidth, artworkHeight, { fit: "fill" })
          .blur(3)
          .png()
          .toBuffer(),
        sharp(artwork)
          .extract({ left: artworkLeft + artworkWidth - sourceStripWidth, top: 0, width: sourceStripWidth, height: artworkHeight })
          .resize(extensionWidth, artworkHeight, { fit: "fill" })
          .blur(3)
          .png()
          .toBuffer(),
      ]);
      sideExtensions.push(
        { input: leftEdge, top: 0, left: 0 },
        { input: rightEdge, top: 0, left: size - extensionWidth },
      );
    }
    const jpeg = await sharp(backdrop)
      .composite([
        ...sideExtensions,
        { input: artwork, top: 0, left: 0 },
        ...(overlay ? [{ input: overlay, top: artworkHeight, left: 0 }] : []),
      ])
      .jpeg({ quality: 86 })
      .toBuffer();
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
