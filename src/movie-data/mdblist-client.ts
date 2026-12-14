import { cache } from "../storage/cache.js";
import type { MediaKind, MdbListResponse, Rating } from "./types.js";
import { logSafeFailure } from "../utils/safe-log.js";

const BASE_URL = "https://api.mdblist.com";
const TTL_SECONDS = 24 * 60 * 60;

export async function getRatings(
  tmdbId: number,
  kind: MediaKind,
  apiKey: string | undefined,
): Promise<Rating[]> {
  if (!apiKey) return [];
  try {
    return await cache.remember(`mdblist:${kind}:${tmdbId}`, TTL_SECONDS, async () => {
      const url = new URL(`${BASE_URL}/tmdb/${kind === "movie" ? "movie" : "show"}/${tmdbId}`);
      url.searchParams.set("apikey", apiKey);
      const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
      if (response.status === 404) return [];
      if (!response.ok) throw new Error(`MDBList request failed (${response.status})`);
      const data = (await response.json()) as MdbListResponse;
      return Array.isArray(data.ratings) ? data.ratings : [];
    });
  } catch (error) {
    // Let failed loads escape remember() so transient provider errors aren't cached as missing ratings.
    logSafeFailure("mdblist.fetch", error);
    return [];
  }
}

function scoreText(value: string | number | null, score: number | null): string | undefined {
  const raw = value ?? score;
  if (raw === null || raw === undefined || raw === "") return undefined;
  const parsed = typeof raw === "number" ? raw : Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return String(Number.isInteger(parsed) ? parsed : Number(parsed.toFixed(1)));
}

export function formatRatingLines(ratings: Rating[]): string[] {
  const { imdb, rt } = getPosterRatingScores(ratings);
  const parts = [imdb ? `IMDb: ${imdb}/10` : undefined, rt ? `RT: ${rt}%` : undefined].filter(Boolean);
  return parts.length ? [parts.join("    ")] : [];
}

export function getPosterRatingScores(ratings: Rating[]): { imdb?: string; rt?: string } {
  const bySource = new Map(ratings.map((rating) => [rating.source.toLowerCase(), rating]));
  const imdb = scoreText(bySource.get("imdb")?.value ?? null, bySource.get("imdb")?.score ?? null);
  const rt = scoreText(
    bySource.get("tomatoes")?.value ?? bySource.get("rottentomatoes")?.value ?? null,
    bySource.get("tomatoes")?.score ?? bySource.get("rottentomatoes")?.score ?? null,
  );
  return {
    ...(imdb ? { imdb } : {}),
    ...(rt ? { rt } : {}),
  };
}
