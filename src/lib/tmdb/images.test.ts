import { describe, expect, it } from "vitest";

import { backdropUrl, posterUrl } from "./images";

describe("posterUrl", () => {
  it("builds a medium poster URL by default", () => {
    expect(posterUrl("/poster.jpg")).toBe("https://image.tmdb.org/t/p/w500/poster.jpg");
  });

  it("supports explicit sizes", () => {
    expect(posterUrl("/poster.jpg", "lg")).toBe("https://image.tmdb.org/t/p/w780/poster.jpg");
  });

  it("normalises paths without a leading slash", () => {
    expect(posterUrl("poster.jpg", "sm")).toBe("https://image.tmdb.org/t/p/w342/poster.jpg");
  });

  it("returns null when TMDB has no poster", () => {
    expect(posterUrl(null)).toBeNull();
    expect(posterUrl(undefined)).toBeNull();
    expect(posterUrl("")).toBeNull();
  });
});

describe("backdropUrl", () => {
  it("builds a wide backdrop URL", () => {
    expect(backdropUrl("/backdrop.jpg")).toBe("https://image.tmdb.org/t/p/w1280/backdrop.jpg");
  });

  it("respects a custom width", () => {
    expect(backdropUrl("/backdrop.jpg", "w300")).toBe(
      "https://image.tmdb.org/t/p/w300/backdrop.jpg",
    );
  });

  it("returns null when missing", () => {
    expect(backdropUrl(null)).toBeNull();
  });
});
