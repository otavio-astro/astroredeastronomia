import { describe, expect, it } from "vitest";
import { validVideoDuration } from "@/lib/media-limits";

describe("duração dos vídeos", () => {
  it("aceita até um minuto e rejeita vídeos mais longos", () => {
    expect(validVideoDuration(60)).toBe(true);
    expect(validVideoDuration(10)).toBe(true);
    expect(validVideoDuration(60.01)).toBe(false);
    expect(validVideoDuration(Infinity)).toBe(false);
  });
});