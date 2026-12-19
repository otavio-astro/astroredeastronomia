import { describe, expect, it } from "vitest";
import { parsePostText } from "@/lib/astro";

describe("post text links", () => {
  it("recognizes mentions and hashtags in text", () => {
    expect(parsePostText("Olha @luna.lab! #M45")).toEqual([
      { text: "Olha ", type: "text" },
      { text: "@luna.lab", type: "mention" },
      { text: "! ", type: "text" },
      { text: "#M45", type: "hashtag" },
    ]);
  });

  it("does not turn email addresses or doubled at signs into mentions", () => {
    expect(parsePostText("email@luna.lab @@luna.lab")).toEqual([
      { text: "email@luna.lab @@luna.lab", type: "text" },
    ]);
  });
});
