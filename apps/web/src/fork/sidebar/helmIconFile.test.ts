import { describe, expect, it } from "vite-plus/test";

import { helmFileFromUrl } from "./helmIconFile";

describe("helmFileFromUrl", () => {
  it("decodes base64 and plain data URLs without fetching", async () => {
    const png = await helmFileFromUrl("data:image/png;base64,AQID");
    expect(png.type).toBe("image/png");
    expect(Array.from(new Uint8Array(await png.arrayBuffer()))).toEqual([1, 2, 3]);
    const svg = await helmFileFromUrl("data:image/svg+xml,%3Csvg%2F%3E");
    expect(svg.type).toBe("image/svg+xml");
    expect(await svg.text()).toBe("<svg/>");
  });
});
