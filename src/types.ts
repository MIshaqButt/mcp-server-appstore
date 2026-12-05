export type StorePlatform = "ios" | "android";
export type ReviewSentiment = "positive" | "neutral" | "issue";

export interface StoreReview {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  version: string;
  updatedAt: string;
  sentiment: ReviewSentiment;
  keywords: string[];
}

export interface AppMetadata {
  platform: StorePlatform;
  storeId: string;
  bundleId?: string;
  name: string;
  developer: string;
  genre: string;
  rating: number | null;
  ratingCount: number | null;
  version: string | null;
  downloads?: string | null;
  minOsVersion?: string | null;
  fileSizeMb?: number | null;
  price: string;
  releaseDate?: string | null;
  releaseNotes?: string | null;
  storeUrl: string;
  fetchedAt: string;
}

export interface ParityReport {
  ios: AppMetadata | null;
  android: AppMetadata | null;
  versionStatus: "aligned" | "drift" | "single-store";
  ratingDelta: number | null;
  summary: string;
}
