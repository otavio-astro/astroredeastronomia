// Groups comments into top-level threads; nested replies attach to their root comment.
export function threadComments<T extends { id: string; parent_id: string | null }>(list: T[]) {
  const byId = new Map(list.map((c) => [c.id, c]));
  const rootOf = (c: T): string => {
    let cur = c; const seen = new Set<string>();
    while (cur.parent_id && byId.has(cur.parent_id) && !seen.has(cur.id)) { seen.add(cur.id); cur = byId.get(cur.parent_id)!; }
    return cur.id;
  };
  const replies = new Map<string, T[]>();
  const roots: T[] = [];
  for (const c of list) {
    const r = rootOf(c);
    if (r === c.id) roots.push(c);
    else replies.set(r, [...(replies.get(r) ?? []), c]);
  }
  return roots.map((c) => ({ comment: c, replies: replies.get(c.id) ?? [] }));
}
