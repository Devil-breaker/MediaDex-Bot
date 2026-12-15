import { createHash } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { cache } from "../storage/cache.js";
import type { MediaKind } from "../movie-data/types.js";

const CACHE_TTL_SECONDS = 15 * 60;
const CACHE_PREFIX = "normal-search-list:v1:";

export type SearchListContext = {
  source: "tmdb" | "asian" | "manga";
  replyToMessageId?: number;
  kind?: MediaKind;
};

function cacheKey(token: string): string {
  return `${CACHE_PREFIX}${token}`;
}

export function encodeSearchListContext(context: SearchListContext, query: string): string | undefined {
  try {
    const source = context.source === "tmdb" ? "t" : context.source === "asian" ? "a" : "g";
    const kind = context.kind === "movie" ? "m" : context.kind === "tv" ? "s" : "-";
    const messageId = (context.replyToMessageId ?? 0).toString(36);
    const queryHash = createHash("sha256").update(query.trim().toLowerCase()).digest("base64url").slice(0, 8);
    const compact = `${source}${kind}:${messageId}:${queryHash}`;
    const token = deflateRawSync(Buffer.from(compact)).toString("base64url");
    return token.length <= 36 ? token : undefined;
  } catch {
    return undefined;
  }
}

export function decodeSearchListContext(token: string): SearchListContext | undefined {
  try {
    if (!/^[A-Za-z0-9_-]{1,256}$/.test(token)) return undefined;
    const compact = inflateRawSync(Buffer.from(token, "base64url"), { maxOutputLength: 512 }).toString("utf8");
    const match = /^([tag])([ms-]):([0-9a-z]+):([A-Za-z0-9_-]{8})$/i.exec(compact);
    if (!match) return undefined;
    const source = match[1] === "t" ? "tmdb" : match[1] === "a" ? "asian" : "manga";
    const kind = match[2] === "m" ? "movie" : match[2] === "s" ? "tv" : undefined;
    const replyToMessageId = Number.parseInt(match[3]!, 36);
    if (!Number.isSafeInteger(replyToMessageId) || replyToMessageId < 0) return undefined;
    return {
      source,
      ...(kind ? { kind } : {}),
      ...(replyToMessageId > 0 ? { replyToMessageId } : {}),
    };
  } catch {
    return undefined;
  }
}

export function cacheSearchList<T>(token: string | undefined, results: T[]): void {
  if (token) cache.set(cacheKey(token), results, CACHE_TTL_SECONDS);
}

export function getCachedSearchList<T>(token: string): T[] | undefined {
  const results = cache.get<unknown>(cacheKey(token));
  return Array.isArray(results) ? results as T[] : undefined;
}
