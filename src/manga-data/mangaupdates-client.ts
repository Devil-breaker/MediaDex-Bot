import { cache } from "../storage/cache.js";
import type { MangaSearchResponse, MangaSeries } from "./types.js";

const API_BASE_URL = "https://api.mangaupdates.com/v1";
const SEARCH_TTL_SECONDS = 15 * 60;
const DETAILS_TTL_SECONDS = 6 * 60 * 60;

const SUPPORTED_TYPES = [
  "Manga", "Manhwa", "Manhua", "Novel", "OEL", "Filipino", "Indonesian",
  "Thai", "Vietnamese", "Malaysian", "Nordic", "French", "Spanish",
];

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // A leading slash in `path` would reset URL resolution to the host root and
  // drop `/v1`, returning 405 from MangaUpdates. Resolve endpoint paths within v1.
  const response = await fetch(new URL(path.replace(/^\/+/, ""), `${API_BASE_URL}/`), {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) throw new Error(`MangaUpdates request failed (${response.status})`);
  return await response.json() as T;
}

function asObject(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asRecords<T>(value: unknown, map: (item: Record<string, unknown>) => T | undefined): T[] {
  if (!Array.isArray(value)) return [];
  return value.map(asObject).filter((item): item is Record<string, unknown> => Boolean(item))
    .map(map).filter((item): item is T => item !== undefined);
}

function normalizeSeries(value: unknown): MangaSeries | undefined {
  const raw = asObject(value);
  if (!raw) return undefined;
  const seriesId = asNumber(raw.series_id ?? raw.id);
  const title = asText(raw.title);
  if (!seriesId || !Number.isSafeInteger(seriesId) || !title) return undefined;

  const image = asObject(raw.image);
  const imageUrl = asObject(image?.url);
  const categories = asRecords(raw.categories, (item) => {
    const category = asText(item.category);
    return category ? { category, ...(asNumber(item.votes) !== null ? { votes: asNumber(item.votes)! } : {}) } : undefined;
  });
  return {
    series_id: seriesId,
    title,
    ...(asText(raw.url) ? { url: asText(raw.url)! } : {}),
    description: asText(raw.description),
    image: asText(imageUrl?.original) ?? asText(imageUrl?.thumb) ?? asText(raw.image),
    type: asText(raw.type),
    year: typeof raw.year === "number" || typeof raw.year === "string" ? raw.year : null,
    bayesian_rating: asNumber(raw.bayesian_rating),
    rating_votes: asNumber(raw.rating_votes),
    genres: asRecords(raw.genres, (item) => {
      const genre = asText(item.genre);
      return genre ? { genre } : undefined;
    }),
    categories,
    latest_chapter: asNumber(raw.latest_chapter),
    status: asText(raw.status),
    completed: typeof raw.completed === "boolean" ? raw.completed : null,
    associated: asRecords(raw.associated, (item) => {
      const associatedTitle = asText(item.title);
      return associatedTitle ? { title: associatedTitle } : undefined;
    }),
    authors: asRecords(raw.authors, (item) => {
      const name = asText(item.name);
      return name ? {
        name,
        ...(asText(item.type) ? { type: asText(item.type)! } : {}),
        ...(asNumber(item.author_id) !== null ? { author_id: asNumber(item.author_id)! } : {}),
      } : undefined;
    }),
    publishers: asRecords(raw.publishers, (item) => {
      const publisherName = asText(item.publisher_name);
      return publisherName ? {
        publisher_name: publisherName,
        ...(asText(item.type) ? { type: asText(item.type)! } : {}),
      } : undefined;
    }),
    publications: asRecords(raw.publications, (item) => {
      const publicationName = asText(item.publication_name);
      return publicationName ? {
        publication_name: publicationName,
        ...(asText(item.publisher_name) ? { publisher_name: asText(item.publisher_name)! } : {}),
      } : undefined;
    }),
    licensed: typeof raw.licensed === "boolean" ? raw.licensed : null,
    related_series: asRecords(raw.related_series, (item) => {
      const relatedId = asNumber(item.related_series_id);
      const relatedTitle = asText(item.related_series_name);
      return relatedId && relatedTitle
        ? {
          related_series_id: relatedId,
          related_series_name: relatedTitle,
          ...(asText(item.relation_type) ? { relation_type: asText(item.relation_type)! } : {}),
        }
        : undefined;
    }),
  };
}

function isSupportedType(type: string | null | undefined): boolean {
  return Boolean(type && SUPPORTED_TYPES.some((supported) => supported.toLowerCase() === type.toLowerCase()));
}

export function searchMangaTitles(query: string): Promise<MangaSeries[]> {
  const normalized = query.trim();
  if (normalized.length < 2) return Promise.resolve([]);
  return cache.remember(`mangaupdates:search:${normalized.toLowerCase()}`, SEARCH_TTL_SECONDS, async () => {
    const response = await request<MangaSearchResponse>("/series/search", {
      method: "POST",
      body: JSON.stringify({
        search: normalized,
        stype: "title",
        type: SUPPORTED_TYPES,
        page: 1,
        perpage: 10,
        orderby: "score",
        exclude_filtered_genres: true,
      }),
    });
    if (!Array.isArray(response.results)) throw new Error("MangaUpdates returned an invalid series search response");
    return response.results
      .map((entry) => normalizeSeries(asObject(entry)?.record ?? entry))
      .filter((series): series is MangaSeries => Boolean(series && isSupportedType(series.type)))
      .slice(0, 10);
  });
}

export function getMangaDetails(seriesId: number): Promise<MangaSeries> {
  if (!Number.isSafeInteger(seriesId) || seriesId <= 0) throw new Error("Invalid MangaUpdates series ID");
  return cache.remember(`mangaupdates:details:${seriesId}`, DETAILS_TTL_SECONDS, async () => {
    const response = await request<unknown>(`/series/${seriesId}`);
    const series = normalizeSeries(response);
    if (!series) throw new Error("MangaUpdates returned invalid series details");
    return series;
  });
}
