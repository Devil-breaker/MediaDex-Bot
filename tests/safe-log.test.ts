import assert from "node:assert/strict";
import test from "node:test";
import { logSafeFailure } from "../src/utils/safe-log.js";

test("safe failure logs omit credentials, URLs, and raw error text", () => {
  const originalError = console.error;
  let logged = "";
  console.error = (...args: unknown[]) => {
    logged = JSON.stringify(args);
  };

  try {
    logSafeFailure(
      "tmdb.search",
      new Error("TMDB request failed (401) api_key=top-secret https://api.example.test/?token=private"),
    );
  } finally {
    console.error = originalError;
  }

  assert.match(logged, /"statusCode":401/);
  assert.doesNotMatch(logged, /top-secret|private|api_key|https:\/\//);
});

test("safe failure logs include a whitelisted network code but not cause details", () => {
  const originalError = console.error;
  let logged = "";
  console.error = (...args: unknown[]) => {
    logged = JSON.stringify(args);
  };
  const cause = Object.assign(new Error("connection reset; token=private"), {
    code: "ECONNRESET",
    apiKey: "top-secret",
  });

  try {
    logSafeFailure("tmdb.search", new TypeError("fetch failed", { cause }));
  } finally {
    console.error = originalError;
  }

  assert.match(logged, /"networkCode":"ECONNRESET"/);
  assert.doesNotMatch(logged, /private|top-secret|apiKey|connection reset/);
});
