import { describe, expect, it } from "vitest";
import { threadComments } from "@/lib/comments";

describe("threadComments", () => {
  it("puts replies (and replies to replies) under the top comment", () => {
    const t = threadComments([
      { id: "a", parent_id: null }, { id: "b", parent_id: "a" }, { id: "c", parent_id: "b" }, { id: "d", parent_id: null },
    ]);
    expect(t.map((x) => x.comment.id)).toEqual(["a", "d"]);
    expect(t[0]?.replies.map((r) => r.id)).toEqual(["b", "c"]);
  });
});
