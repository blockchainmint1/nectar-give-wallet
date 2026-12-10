import { describe, expect, it } from "vitest";
import { addFavorite, causeLinkText, matchCauseFromLink, MAX_FAVORITES, normalizeFavorites, removeFavorite } from "./favorites";
import type { Charity } from "./charities";

const c = (code: string, name: string): Charity => ({ code, name, city: "", blurb: "", address: "T" + code, featured: false });
const list = [c("CCV", "Canyon Church"), c("HOPE", "Hope School"), c("HS2", "Hope-School")];

describe("favorite causes", () => {
  it("keeps more than one favorite, without repeats", () => {
    expect(addFavorite(addFavorite(addFavorite([], "CCV"), "HOPE"), "ccv")).toEqual(["CCV", "HOPE"]);
  });
  it("removes one favorite and leaves the others", () => {
    expect(removeFavorite(["CCV", "HOPE"], "ccv")).toEqual(["HOPE"]);
  });
  it("drops anything that is not a short text code and caps the list", () => {
    expect(normalizeFavorites(["A1", 5, null, "", "x".repeat(65)])).toEqual(["A1"]);
    expect(normalizeFavorites(Array.from({ length: 40 }, (_, i) => `C${i}`))).toHaveLength(MAX_FAVORITES);
    expect(normalizeFavorites("CCV")).toEqual([]);
  });
});

describe("cause links", () => {
  it("reads a plain church name or code from the link", () => {
    expect(causeLinkText("#canyonchurch")).toBe("canyonchurch");
    expect(causeLinkText("#canyon-church")).toBe("canyon-church");
  });
  it("ignores sign-in returns, empty and odd links", () => {
    expect(causeLinkText("#access_token=abc&type=x")).toBeNull();
    expect(causeLinkText("")).toBeNull();
    expect(causeLinkText("#<script>")).toBeNull();
    expect(causeLinkText("#%E0%A4%A")).toBeNull();
  });
  it("finds the cause by code or by name, only from the given list", () => {
    expect(matchCauseFromLink("ccv", list)?.code).toBe("CCV");
    expect(matchCauseFromLink("canyon-church", list)?.code).toBe("CCV");
    expect(matchCauseFromLink("CanyonChurch", list)?.code).toBe("CCV");
    expect(matchCauseFromLink("unknownchurch", list)).toBeNull();
    expect(matchCauseFromLink("ccv", [])).toBeNull();
  });
  it("refuses a name that fits two causes", () => {
    expect(matchCauseFromLink("hopeschool", list)).toBeNull();
    expect(matchCauseFromLink("HOPE", list)?.code).toBe("HOPE");
  });
});
