import { describe, expect, it } from "vite-plus/test";

import { helmSyncSegments } from "./helmSync.ts";

describe("helmSyncSegments", () => {
  it("allows only the layout file and icon files inside the sync folder", () => {
    expect(helmSyncSegments("layout.json")).toEqual(["layout.json"]);
    expect(helmSyncSegments("icons/0123456789abcdef.png")).toEqual([
      "icons",
      "0123456789abcdef.png",
    ]);
    expect(helmSyncSegments("../secrets.json")).toBeNull();
    expect(helmSyncSegments("icons/../layout.json")).toBeNull();
    expect(helmSyncSegments("icons/0123456789abcdef.exe")).toBeNull();
    expect(helmSyncSegments("C:/Windows/win.ini")).toBeNull();
  });
});
