import assert from "node:assert/strict";
import test from "node:test";
import { formatDetailCaption, formatSearchCaption, resultLabel } from "../src/presentation/format.js";
import type { Rating, TmdbDetails, TmdbSearchResult } from "../src/movie-data/types.js";

const ratings: Rating[] = [
  { source: "imdb", value: 8.5, score: 85, votes: 1234 },
  { source: "tomatoes", value: 92, score: 92, votes: 500 },
  { source: "tmdb", value: 8.4, score: 84, votes: 900 },
];

test("rating block uses fixed-width labels with scores at the end", () => {
  const details: TmdbDetails = {
    id: 1,
    title: "Dune: Part Two",
    release_date: "2024-03-01",
    runtime: 166,
    vote_average: 8.4,
    overview: "Paul joins the Fremen.",
  };
  const caption = formatDetailCaption(details, "movie", ratings, details.vote_average);

  assert.match(caption, /IMDb:  8\.5\/10/);
  assert.match(caption, /RT:    92%/);
  assert.match(caption, /TMDB:  8\.4\/10/);
  assert.ok(caption.indexOf("IMDb:  8.5/10") < caption.indexOf("RT:    92%"));
  assert.ok(caption.indexOf("RT:    92%") < caption.indexOf("TMDB:  8.4/10"));
});

test("inline result label includes the release year beside the title", () => {
  const result: TmdbSearchResult = {
    kind: "movie",
    item: { id: 1, media_type: "movie", title: "Dune: Part Two", release_date: "2024-03-01" },
  };

  assert.equal(resultLabel(result), "Dune: Part Two (2024)");
});

test("series detail uses its first-air year and presents missing ratings as missing", () => {
  const details: TmdbDetails = {
    id: 2,
    name: "Example Series",
    first_air_date: "2023-01-10",
    status: "Returning Series",
    overview: "An example.",
  };
  const result: TmdbSearchResult = {
    kind: "tv",
    item: { id: 2, media_type: "tv", name: "Example Series", first_air_date: "2023-01-10" },
  };
  const caption = formatDetailCaption(details, "tv", [], undefined);

  assert.equal(resultLabel(result), "Example Series (2023)");
  assert.ok(caption.includes("Example Series \\(2023–present\\)"));
  assert.doesNotMatch(formatSearchCaption(result, []), /IMDb:|RT:|TMDB:/);
});
