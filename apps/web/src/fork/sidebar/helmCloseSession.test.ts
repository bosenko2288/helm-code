import { describe, expect, it } from "vite-plus/test";

import { buildHelmCloseSessionPrompt } from "./helmCloseSession";

describe("buildHelmCloseSessionPrompt", () => {
  it("names the script, the node, the local date and the chat topic", () => {
    const prompt = buildHelmCloseSessionPrompt({
      node: String.raw`D:\Helm\Me\Projects\Zarina`,
      title: "Odoo sync",
      now: new Date(2026, 11, 6, 23, 59),
    });
    expect(prompt).toContain(String.raw`System\Agents\close-session.md`);
    expect(prompt).toContain(String.raw`Вузол: D:\Helm\Me\Projects\Zarina`);
    expect(prompt).toContain("Дата: 2026-12-06");
    expect(prompt).toContain("Тема чату: Odoo sync");
  });

  it("copes with an unknown node", () => {
    const prompt = buildHelmCloseSessionPrompt({
      node: null,
      title: "x",
      now: new Date(2026, 0, 2),
    });
    expect(prompt).toContain("Дата: 2026-01-02");
    expect(prompt).toContain("не відомий");
  });
});
