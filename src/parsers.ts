import type { AppMetadata, ParityReport, ReviewSentiment } from "./types.js";

const ISSUE_KEYWORDS = [
  "crash",
  "freeze",
  "bug",
  "slow",
  "lag",
  "broken",
  "error",
  "login",
  "battery",
  "drain",
  "fix",
  "failed",
  "stuck",
];

const POSITIVE_KEYWORDS = [
  "love",
  "great",
  "fast",
  "clean",
  "smooth",
  "best",
  "awesome",
  "helpful",
  "reliable",
  "amazing",
  "polished",
];

export function extractIosTrackId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/apps\.apple\.com\/[^\s]*\/id(\d+)/i);
  if (urlMatch?.[1]) return urlMatch[1];
  const idMatch = trimmed.match(/^(?:id)?(\d{6,12})$/i);
  if (idMatch?.[1]) return idMatch[1];
  return trimmed;
}

export function extractAndroidPackage(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(
    /play\.google\.com\/store\/apps\/details\?[^#\s]*\bid=([a-zA-Z0-9._]+)/i
  );
  if (urlMatch?.[1]) return urlMatch[1];
  return trimmed;
}

export function classifyReviewSentiment(
  rating: number,
  text: string
): { sentiment: ReviewSentiment; keywords: string[] } {
  const lower = text.toLowerCase();
  const issueHits = ISSUE_KEYWORDS.filter((kw) => lower.includes(kw));
  const positiveHits = POSITIVE_KEYWORDS.filter((kw) => lower.includes(kw));

  if (rating <= 2 || (rating === 3 && issueHits.length > 0)) {
    return { sentiment: "issue", keywords: issueHits.slice(0, 4) };
  }
  if (rating >= 4 && issueHits.length === 0) {
    return { sentiment: "positive", keywords: positiveHits.slice(0, 4) };
  }
  return {
    sentiment: issueHits.length > positiveHits.length ? "issue" : "neutral",
    keywords: [...issueHits, ...positiveHits].slice(0, 4),
  };
}

export function compareMajorMinorVersion(
  v1?: string | null,
  v2?: string | null
): "aligned" | "drift" | "single-store" {
  if (!v1 || !v2) return "single-store";
  const normalize = (v: string) =>
    v.replace(/^v/i, "").trim().split(".").slice(0, 2).join(".");
  return normalize(v1) === normalize(v2) ? "aligned" : "drift";
}

export function buildParityReport(
  ios: AppMetadata | null,
  android: AppMetadata | null
): ParityReport {
  const versionStatus = compareMajorMinorVersion(ios?.version, android?.version);
  const ratingDelta =
    ios?.rating != null && android?.rating != null
      ? Number((ios.rating - android.rating).toFixed(2))
      : null;

  let summary = "Single-store metadata retrieved.";
  if (ios && android) {
    const versionPart =
      versionStatus === "aligned"
        ? `Versions aligned (iOS v${ios.version} / Android v${android.version}).`
        : versionStatus === "drift"
          ? `Version drift detected: iOS v${ios.version} vs Android v${android.version}.`
          : "Version parity could not be determined (missing version on one store).";
    const ratingPart =
      ratingDelta != null
        ? ` Rating delta (iOS - Android): ${ratingDelta >= 0 ? "+" : ""}${ratingDelta}.`
        : "";
    summary = `${versionPart}${ratingPart}`;
  }

  return {
    ios,
    android,
    versionStatus,
    ratingDelta,
    summary,
  };
}

export function formatReleaseMarkdown(
  entries: Array<{ label: string; ios: AppMetadata | null; android: AppMetadata | null }>
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const rows = entries.map(({ label, ios, android }) => {
    const iosCell = ios
      ? `★ ${ios.rating?.toFixed(2) ?? "—"} (v${ios.version ?? "—"})`
      : "—";
    const androidCell = android
      ? `★ ${android.rating?.toFixed(2) ?? "—"} (${android.downloads ?? (android.version ? `v${android.version}` : "—")})`
      : "—";
    const parity = compareMajorMinorVersion(ios?.version, android?.version);
    return `| **${label}** | ${iosCell} | ${androidCell} | ${parity} |`;
  });

  return [
    `# Mobile Store Telemetry Report (${dateStr})`,
    "",
    "| App | Apple App Store | Google Play | Parity |",
    "| :--- | :--- | :--- | :--- |",
    ...rows,
    "",
    "_Generated via [mcp-server-appstore](https://github.com/MIshaqButt/mcp-server-appstore)_",
  ].join("\n");
}
