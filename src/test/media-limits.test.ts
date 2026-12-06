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
import { MAX_DM_VIDEO_SECONDS } from "@/lib/media-limits";
describe("vídeos no Direct", () => {
  it("aceita vídeo de 30 segundos e recusa 31", () => {
    expect(validVideoDuration(30, MAX_DM_VIDEO_SECONDS)).toBe(true);
    expect(validVideoDuration(31, MAX_DM_VIDEO_SECONDS)).toBe(false);
  });
});
