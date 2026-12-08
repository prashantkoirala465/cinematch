/**
 * TMDB image URLs are public and stable, so this module stays free of server-only
 * imports and can be unit tested and reused by any consumer.
 */
const IMAGE_BASE_URL = "https://image.tmdb.org/t/p";

export const posterSizes = {
  sm: "w342",
  md: "w500",
  lg: "w780",
} as const;

export type PosterSize = keyof typeof posterSizes;

export function posterUrl(path: string | null | undefined, size: PosterSize = "md"): string | null {
  if (!path) return null;

  return `${IMAGE_BASE_URL}/${posterSizes[size]}${normalizePath(path)}`;
}

export function backdropUrl(path: string | null | undefined, width = "w1280"): string | null {
  if (!path) return null;

  return `${IMAGE_BASE_URL}/${width}${normalizePath(path)}`;
}

export function profileUrl(path: string | null | undefined, width = "w185"): string | null {
  if (!path) return null;

  return `${IMAGE_BASE_URL}/${width}${normalizePath(path)}`;
}

export function providerLogoUrl(path: string | null | undefined, width = "w92"): string | null {
  if (!path) return null;

  return `${IMAGE_BASE_URL}/${width}${normalizePath(path)}`;
}

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}
