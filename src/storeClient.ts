import type { AppMetadata, StoreReview } from "./types.js";
import {
  classifyReviewSentiment,
  extractAndroidPackage,
  extractIosTrackId,
} from "./parsers.js";

interface ITunesLookupItem {
  trackId?: number;
  bundleId?: string;
  trackName?: string;
  artistName?: string;
  primaryGenreName?: string;
  averageUserRating?: number;
  userRatingCount?: number;
  version?: string;
  minimumOsVersion?: string;
  fileSizeBytes?: string;
  formattedPrice?: string;
  currentVersionReleaseDate?: string;
  releaseNotes?: string;
  trackViewUrl?: string;
}

interface ITunesRssEntry {
  id?: { label?: string };
  author?: { name?: { label?: string } };
  "im:rating"?: { label?: string };
  "im:version"?: { label?: string };
  title?: { label?: string };
  content?: { label?: string };
  updated?: { label?: string };
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function mapITunesItem(item: ITunesLookupItem, country: string): AppMetadata {
  const bytes = item.fileSizeBytes ? Number(item.fileSizeBytes) : null;
  return {
    platform: "ios",
    storeId: String(item.trackId ?? ""),
    bundleId: item.bundleId,
    name: item.trackName || "Unknown App",
    developer: item.artistName || "Unknown Developer",
    genre: item.primaryGenreName || "App",
    rating:
      typeof item.averageUserRating === "number"
        ? Number(item.averageUserRating.toFixed(2))
        : null,
    ratingCount:
      typeof item.userRatingCount === "number" ? item.userRatingCount : null,
    version: item.version || null,
    minOsVersion: item.minimumOsVersion ? `iOS ${item.minimumOsVersion}+` : null,
    fileSizeMb: bytes && bytes > 0 ? Number((bytes / (1024 * 1024)).toFixed(1)) : null,
    price: item.formattedPrice || "Free",
    releaseDate: item.currentVersionReleaseDate || null,
    releaseNotes: item.releaseNotes || null,
    storeUrl:
      item.trackViewUrl ||
      `https://apps.apple.com/${country}/app/id${item.trackId}`,
    fetchedAt: new Date().toISOString(),
  };
}

export async function lookupIosApp(
  idOrBundleOrUrl: string,
  country = "us"
): Promise<AppMetadata | null> {
  const clean = extractIosTrackId(idOrBundleOrUrl);
  const isNumeric = /^\d+$/.test(clean);
  const param = isNumeric
    ? `id=${encodeURIComponent(clean)}`
    : `bundleId=${encodeURIComponent(clean)}`;

  const res = await fetch(
    `https://itunes.apple.com/lookup?${param}&country=${encodeURIComponent(country.toLowerCase())}`,
    { headers: { "User-Agent": "mcp-server-appstore/1.0.0" } }
  );
  if (!res.ok) return null;

  const data = (await res.json()) as { results?: ITunesLookupItem[] };
  const first = data.results?.[0];
  if (!first || !first.trackId) return null;
  return mapITunesItem(first, country.toLowerCase());
}

export async function searchIosApps(
  term: string,
  country = "us",
  limit = 5
): Promise<AppMetadata[]> {
  const safeLimit = Math.max(1, Math.min(20, limit));
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${encodeURIComponent(country.toLowerCase())}&entity=software&limit=${safeLimit}`,
    { headers: { "User-Agent": "mcp-server-appstore/1.0.0" } }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { results?: ITunesLookupItem[] };
  return (data.results || [])
    .filter((item) => Boolean(item.trackId))
    .map((item) => mapITunesItem(item, country.toLowerCase()));
}

export async function fetchIosReviews(
  idOrUrl: string,
  country = "us",
  limit = 10
): Promise<StoreReview[]> {
  const trackId = extractIosTrackId(idOrUrl);
  const safeLimit = Math.max(1, Math.min(25, limit));
  const res = await fetch(
    `https://itunes.apple.com/${encodeURIComponent(country.toLowerCase())}/rss/customerreviews/id=${encodeURIComponent(trackId)}/sortBy=mostRecent/json`,
    { headers: { "User-Agent": "mcp-server-appstore/1.0.0" } }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    feed?: { entry?: ITunesRssEntry[] | ITunesRssEntry };
  };
  const raw = data.feed?.entry;
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : [raw];

  return list
    .filter((entry) => Boolean(entry.content?.label && entry["im:rating"]?.label))
    .slice(0, safeLimit)
    .map((entry, idx) => {
      const rating = Number(entry["im:rating"]?.label ?? 5);
      const title = entry.title?.label?.trim() || "Review";
      const body = entry.content?.label?.trim() || "";
      const { sentiment, keywords } = classifyReviewSentiment(
        rating,
        `${title} ${body}`
      );
      return {
        id: entry.id?.label || `rev-${trackId}-${idx}`,
        author: entry.author?.name?.label || "App Store User",
        rating: Number.isFinite(rating) ? rating : 5,
        title,
        body,
        version: entry["im:version"]?.label || "—",
        updatedAt: entry.updated?.label || new Date().toISOString(),
        sentiment,
        keywords,
      };
    });
}

export async function lookupAndroidApp(
  packageOrUrl: string,
  country = "us"
): Promise<AppMetadata | null> {
  const packageId = extractAndroidPackage(packageOrUrl);
  const storeUrl = `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageId)}&hl=en&gl=${encodeURIComponent(country.toLowerCase())}`;

  const res = await fetch(storeUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) return null;
  const html = await res.text();
  if (!html || html.length < 1000) return null;

  let ldJson: Record<string, unknown> | null = null;
  const ldMatch = html.match(
    /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i
  );
  if (ldMatch?.[1]) {
    try {
      ldJson = JSON.parse(ldMatch[1]) as Record<string, unknown>;
    } catch {
      ldJson = null;
    }
  }

  const ogTitle =
    html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] || "";
  const rawName =
    (typeof ldJson?.name === "string" ? ldJson.name : "") ||
    ogTitle.replace(/\s*-\s*Apps on Google Play$/i, "").trim() ||
    packageId;

  const agg = ldJson?.aggregateRating as
    | { ratingValue?: number | string; ratingCount?: number | string }
    | undefined;
  const rating = agg?.ratingValue
    ? Number(Number(agg.ratingValue).toFixed(2))
    : null;
  const ratingCount = agg?.ratingCount
    ? Number(String(agg.ratingCount).replace(/,/g, ""))
    : null;

  const author = (ldJson?.author as { name?: string } | undefined)?.name || "Google Play Developer";
  const genre =
    typeof ldJson?.applicationCategory === "string"
      ? ldJson.applicationCategory
          .replace(/^GAME_/, "")
          .replace(/_/g, " ")
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : "Mobile App";

  const downloadsMatch =
    html.match(/(\d+(?:\.\d+)?[KMB]\+)\s*<\/div>\s*<div[^>]*>Downloads/i) ||
    html.match(/"(\d+(?:,\d+)*\+)"\s*,\s*\d+\s*,\s*\d+\s*,\s*"(\d+[KMB]\+)"/);
  const downloads = downloadsMatch?.[2] || downloadsMatch?.[1] || null;

  const versionMatch = html.match(/\[\[\["(\d+\.\d+(?:\.\d+)?(?:\.\d+)?)"\]\]/);
  const version = versionMatch?.[1] || null;

  return {
    platform: "android",
    storeId: packageId,
    bundleId: packageId,
    name: decodeHtml(rawName),
    developer: decodeHtml(author),
    genre,
    rating: Number.isFinite(rating) ? rating : null,
    ratingCount: Number.isFinite(ratingCount) ? ratingCount : null,
    version,
    downloads,
    price: "Free",
    storeUrl,
    fetchedAt: new Date().toISOString(),
  };
}
