// Recommended feed: up to 100 posts from real accounts, alternating authors
// so that as many different people as possible (at least 5 when available) appear.
export const RECOMMENDED_LIMIT = 100;

export function recommendPosts<T extends { user_id: string | null; created_at: string }>(posts: T[], limit = RECOMMENDED_LIMIT): T[] {
  const real = posts.filter((p) => p.user_id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const byAuthor = new Map<string, T[]>();
  for (const p of real) {
    const list = byAuthor.get(p.user_id!) ?? [];
    list.push(p);
    byAuthor.set(p.user_id!, list);
  }
  const queues = [...byAuthor.values()];
  const out: T[] = [];
  while (out.length < limit && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) out.push(next);
      if (out.length >= limit) break;
    }
  }
  return out;
}
