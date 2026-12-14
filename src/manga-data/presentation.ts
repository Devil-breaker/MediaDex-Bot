import { escapeMarkdownV2 } from "../presentation/format.js";
import type { MangaSeries } from "./types.js";

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function mangaYear(series: MangaSeries): string | undefined {
  const year = String(series.year ?? "").match(/\b(?:19|20)\d{2}\b/)?.[0];
  return year;
}

export function mangaResultLabel(series: MangaSeries): string {
  const year = mangaYear(series);
  return `${series.title}${year ? ` (${year})` : ""}`;
}

export function mangaTypeLabel(series: MangaSeries): string {
  const isWebtoon = series.categories?.some((category) => category.category.trim().toLowerCase() === "webtoon");
  return isWebtoon && series.type?.toLowerCase() === "manhwa" ? "Webtoon · Manhwa" : series.type || "Series";
}

function statusParts(series: MangaSeries): { status: string; volumes?: number; chapters?: number } {
  const raw = clean(series.status);
  const volumes = /\b(\d+)\s+volumes?\b/i.exec(raw)?.[1];
  const primaryStatus = raw.split(/\bS\d+\s*:/i, 1)[0] ?? raw;
  const chapters = /\b(\d+)\s+chapters?\b/i.exec(primaryStatus)?.[1];
  const counts = {
    ...(volumes ? { volumes: Number(volumes) } : {}),
    ...(chapters ? { chapters: Number(chapters) } : {}),
  };
  if (series.completed === true || /\bcomplete(?:d)?\b/i.test(raw)) {
    return { status: "Completed", ...counts };
  }
  if (/\bongoing|publishing\b/i.test(raw)) {
    return { status: "Ongoing", ...counts };
  }
  if (/\bhiatus|suspended\b/i.test(raw)) {
    return { status: "Hiatus", ...counts };
  }
  if (/\bcancelled|canceled|discontinued\b/i.test(raw)) {
    return { status: "Cancelled", ...counts };
  }
  const conciseStatus = /\(([^)]+)\)/.exec(raw)?.[1]?.trim();
  if (conciseStatus) return { status: conciseStatus, ...counts };
  if (volumes || chapters) return { status: "Not listed", ...counts };
  if (raw) return { status: raw.slice(0, 40), ...counts };
  if (series.completed === false) return { status: "Ongoing" };
  return { status: "Not listed" };
}

function authorLines(series: MangaSeries): string[] {
  const creators = series.authors ?? [];
  const authors = [...new Set(creators.filter((creator) => !/artist|illustrator/i.test(creator.type ?? "")).map((creator) => clean(creator.name)).filter(Boolean))].slice(0, 4);
  const artists = [...new Set(creators.filter((creator) => /artist|illustrator/i.test(creator.type ?? "")).map((creator) => clean(creator.name)).filter(Boolean))].slice(0, 4);
  return [
    ...(authors.length ? [`*Author:* ${escapeMarkdownV2(authors.join(", "))}`] : []),
    ...(artists.length ? [`*Artist:* ${escapeMarkdownV2(artists.join(", "))}`] : []),
  ];
}

function overviewBlock(text: string): string {
  const escaped = escapeMarkdownV2(text).split("\n").map((line, index) => index === 0 ? line : `>${line}`).join("\n");
  return `\n\n*Plot / Summary*\n**>${escaped}||`;
}

export function formatMangaCaption(series: MangaSeries, maxOverview = 600, maxLength = 1_020): string {
  const year = mangaYear(series);
  const title = `${clean(series.title) || "Untitled"}${year ? ` (${year})` : ""}`;
  const aliases = [...new Set((series.associated ?? []).map((item) => clean(item.title)).filter(Boolean))]
    .filter((item) => item.toLowerCase() !== series.title.toLowerCase())
    .slice(0, 3);
  const status = statusParts(series);
  const genres = [...new Set((series.genres ?? []).map((item) => clean(item.genre)).filter(Boolean))].slice(0, 8);
  const header = [
    `*${escapeMarkdownV2(title)}*`,
    ...(aliases.length ? [`*Also known as:* ${escapeMarkdownV2(aliases.join(" · "))}`] : []),
    `*Type:* ${escapeMarkdownV2(mangaTypeLabel(series))}`,
    `*Status:* ${escapeMarkdownV2(status.status)}`,
    ...(year ? [`*Year:* ${year}`] : []),
    ...(status.volumes ? [`*Volumes:* ${status.volumes}`] : []),
    ...(status.chapters ? [`*Chapters:* ${status.chapters}`] : []),
    `*Genres:* ${escapeMarkdownV2(genres.join(", ") || "Not listed")}`,
    ...authorLines(series),
  ].join("\n");

  let overview = clean(series.description) || "No overview is available.";
  overview = overview.length > maxOverview ? `${overview.slice(0, maxOverview - 1).trimEnd()}…` : overview;
  while (overview.length > 0 && header.length + overviewBlock(overview).length > maxLength) overview = overview.slice(0, -1);
  return header + overviewBlock(overview);
}

export function formatMangaMoreDetails(series: MangaSeries, maxLength = 500): string {
  const rows = [
    "*More Details*",
    `*Rating votes:* ${series.rating_votes ?? "Not listed"}`,
    ...(typeof series.licensed === "boolean" ? [`*Licensed in English:* ${series.licensed ? "Yes" : "No"}`] : []),
    ...((series.publishers ?? []).length
      ? [`*Publishers:* ${escapeMarkdownV2(series.publishers!.slice(0, 4).map((item) => clean(item.publisher_name)).filter(Boolean).join(", "))}`]
      : []),
    ...((series.publications ?? []).length
      ? [`*Publications:* ${escapeMarkdownV2(series.publications!.slice(0, 4).map((item) => clean(item.publication_name)).filter(Boolean).join(", "))}`]
      : []),
    ...((series.categories ?? []).length
      ? [`*Categories:* ${escapeMarkdownV2(series.categories!.slice(0, 8).map((item) => clean(item.category)).filter(Boolean).join(", "))}`]
      : []),
  ];
  let output = rows[0]!;
  for (const row of rows.slice(1)) {
    if (output.length + row.length + 1 > maxLength) break;
    output += `\n${row}`;
  }
  return output;
}

export function formatMangaRelated(series: MangaSeries, maxLength = 700): string {
  const lines = ["*Related Titles*"];
  for (const related of (series.related_series ?? []).slice(0, 10)) {
    const title = clean(related.related_series_name);
    if (!title) continue;
    const relation = clean(related.relation_type);
    const row = `• ${escapeMarkdownV2(title)}${relation ? ` \(${escapeMarkdownV2(relation)}\)` : ""}`;
    if (lines.join("\n").length + row.length + 1 > maxLength) break;
    lines.push(row);
  }
  return lines.length === 1 ? `${lines[0]}\nNo related titles are listed.` : lines.join("\n");
}

export function getMangaPosterUrl(series: MangaSeries, rating = series.bayesian_rating): string | undefined {
  if (!series.image) return undefined;
  let source: URL;
  try {
    source = new URL(series.image);
  } catch {
    return undefined;
  }
  if (source.protocol !== "https:" || !["cdn.mangaupdates.com", "www.mangaupdates.com"].includes(source.hostname)
    || !/^\/image\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(source.pathname)) return undefined;

  const configuredBase = process.env.POSTER_BASE_URL?.trim()
    || process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    || process.env.VERCEL_URL?.trim();
  if (!configuredBase) return source.href;
  try {
    const base = new URL(configuredBase.includes("://") ? configuredBase : `https://${configuredBase}`);
    if (base.protocol !== "https:" && base.protocol !== "http:") return source.href;
    const params = new URLSearchParams({ source: "mu", kind: "manga", id: String(series.series_id), path: source.pathname, v: "12" });
    if (typeof rating === "number" && Number.isFinite(rating) && rating > 0 && rating <= 10) params.set("mu", rating.toFixed(2));
    return `${base.origin}/api/poster?${params.toString()}`;
  } catch {
    return source.href;
  }
}
