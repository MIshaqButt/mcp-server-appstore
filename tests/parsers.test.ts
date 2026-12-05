import test from "node:test";
import assert from "node:assert/strict";
import {
  buildParityReport,
  classifyReviewSentiment,
  compareMajorMinorVersion,
  extractAndroidPackage,
  extractIosTrackId,
  formatReleaseMarkdown,
} from "../src/parsers.ts";
import type { AppMetadata } from "../src/types.ts";

test("extractIosTrackId extracts numeric IDs from URLs and raw strings", () => {
  assert.equal(
    extractIosTrackId("https://apps.apple.com/us/app/whatsapp-messenger/id310633997"),
    "310633997"
  );
  assert.equal(extractIosTrackId("id1232780281"), "1232780281");
  assert.equal(extractIosTrackId("com.spotify.client"), "com.spotify.client");
});

test("extractAndroidPackage extracts package names from Google Play URLs", () => {
  assert.equal(
    extractAndroidPackage("https://play.google.com/store/apps/details?id=com.whatsapp&hl=en"),
    "com.whatsapp"
  );
  assert.equal(extractAndroidPackage("org.telegram.messenger"), "org.telegram.messenger");
});

test("classifyReviewSentiment tags issue and positive reviews accurately", () => {
  const issue = classifyReviewSentiment(1, "App crashes on login with terrible battery drain");
  assert.equal(issue.sentiment, "issue");
  assert.ok(issue.keywords.includes("crash"));
  assert.ok(issue.keywords.includes("login"));

  const positive = classifyReviewSentiment(5, "Super fast, smooth and clean interface!");
  assert.equal(positive.sentiment, "positive");
  assert.ok(positive.keywords.includes("fast"));
});

test("compareMajorMinorVersion and buildParityReport detect drift and rating delta", () => {
  assert.equal(compareMajorMinorVersion("2.48.0", "2.48.4"), "aligned");
  assert.equal(compareMajorMinorVersion("2.48.0", "2.47.1"), "drift");

  const ios: AppMetadata = {
    platform: "ios",
    storeId: "1232780281",
    name: "Notion",
    developer: "Notion Labs",
    genre: "Productivity",
    rating: 4.8,
    ratingCount: 300000,
    version: "2.48.0",
    price: "Free",
    storeUrl: "https://apps.apple.com/us/app/id1232780281",
    fetchedAt: "2026-12-05T00:00:00.000Z",
  };
  const android: AppMetadata = {
    platform: "android",
    storeId: "notion.id",
    name: "Notion",
    developer: "Notion Labs",
    genre: "Productivity",
    rating: 4.6,
    ratingCount: 250000,
    version: "2.47.4",
    downloads: "50M+",
    price: "Free",
    storeUrl: "https://play.google.com/store/apps/details?id=notion.id",
    fetchedAt: "2026-12-05T00:00:00.000Z",
  };

  const report = buildParityReport(ios, android);
  assert.equal(report.versionStatus, "drift");
  assert.equal(report.ratingDelta, 0.2);
  assert.ok(report.summary.includes("Version drift detected"));

  const md = formatReleaseMarkdown([{ label: "Notion", ios, android }]);
  assert.ok(md.includes("| **Notion** |"));
  assert.ok(md.includes("50M+"));
});
