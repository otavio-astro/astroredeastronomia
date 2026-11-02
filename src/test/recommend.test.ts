import { describe, it, expect } from "vitest";
import { recommendPosts } from "@/lib/recommend";

const mk = (user: string | null, i: number) => ({ id: `${user}-${i}`, user_id: user, created_at: new Date(2026, 0, 1, 0, i).toISOString() });

describe("recommendPosts", () => {
  it("caps at 20 and mixes at least 5 authors when available", () => {
    const posts = ["a", "b", "c", "d", "e", "f"].flatMap((u) => Array.from({ length: 10 }, (_, i) => mk(u, i)));
    const r = recommendPosts(posts);
    expect(r).toHaveLength(20);
    expect(new Set(r.map((p) => p.user_id)).size).toBeGreaterThanOrEqual(5);
  });
  it("single account with fewer than 20 posts shows only those", () => {
    expect(recommendPosts(Array.from({ length: 7 }, (_, i) => mk("a", i)))).toHaveLength(7);
  });
  it("single account with many posts shows 20", () => {
    expect(recommendPosts(Array.from({ length: 30 }, (_, i) => mk("a", i)))).toHaveLength(20);
  });
  it("excludes posts without a real account", () => {
    expect(recommendPosts([mk(null, 1), mk("a", 2)])).toHaveLength(1);
  });
});
