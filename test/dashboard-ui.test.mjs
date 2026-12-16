import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

const html = await readFile(new URL("../docs/dashboard-app.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];

describe("dashboard audit overview", () => {
  it("renders stored score, severity counts, and score history", async () => {
    expect(script).toBeTruthy();
    const responses = {
      "/api/me": { user: { username: "Tester" }, csrfToken: "csrf" },
      "/api/guilds": { guilds: [{ id: "123", name: "Test server" }] },
      "/api/guilds/123": {
        latestAudit: {
          score: 78,
          created_at: "2026-12-15T10:00:00.000Z",
          findings: [
            { severity: "critical", title: "Critical issue", detail: "Review access." },
            { severity: "warning", title: "Warning issue", detail: "Review setting." },
            { severity: "info", title: "Info issue", detail: "Not checked." },
            { severity: "ok", title: "Healthy check", detail: "Looks good." }
          ]
        }
      },
      "/api/guilds/123/history": {
        history: [
          { score: 78, created_at: "2026-12-15T10:00:00.000Z" },
          { score: 70, created_at: "2026-12-14T10:00:00.000Z" }
        ]
      },
      "/api/guilds/123/settings": {
        settings: { guild_id: "123", log_channel_id: null, modules: {} }
      },
      "/api/guilds/123/channels": { channels: [] }
    };
    const dom = new JSDOM(html, {
      url: "https://hexguard.example/dashboard",
      runScripts: "outside-only",
      beforeParse(window) {
        window.fetch = async (url) => ({
          ok: true,
          json: async () => responses[String(url)] ?? {}
        });
        window.localStorage.setItem("hexguard-dashboard-language", "en");
      }
    });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { document } = dom.window;
    expect(document.querySelector(".score-large")?.textContent).toBe("78/100");
    expect(document.querySelectorAll(".severity-count")).toHaveLength(4);
    expect(document.querySelectorAll(".finding .severity-label")).toHaveLength(4);
    expect(document.querySelector(".score-chart polyline")).not.toBeNull();
    expect(document.querySelectorAll(".score-chart circle")).toHaveLength(2);
    expect(document.querySelectorAll("[data-module-target]")).toHaveLength(6);
    expect(document.querySelectorAll("[data-module-panel]")).toHaveLength(6);
    expect(document.querySelectorAll(".module-chip")).toHaveLength(2);
    const filter = document.getElementById("guild-filter");
    filter.value = "does not exist";
    filter.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    expect(document.querySelectorAll("#guilds .server")).toHaveLength(0);
    filter.value = "test";
    filter.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    expect(document.querySelectorAll("#guilds .server")).toHaveLength(1);
    document.querySelector('[data-module-target="fixes"]').click();
    expect(document.querySelector('[data-module-panel="fixes"]').hidden).toBe(false);
    expect(document.querySelector('[data-module-panel="summary"]').hidden).toBe(true);
    document.getElementById("sidebar-toggle").click();
    expect(document.getElementById("app").classList.contains("sidebar-open")).toBe(true);
    dom.window.close();
  });
});

describe("dashboard setup wizard", () => {
  it("derives progress from saved settings, audit history and live fix actions", async () => {
    const responses = {
      "/api/me": { user: { username: "Tester" }, csrfToken: "csrf" },
      "/api/guilds": { guilds: [{ id: "123", name: "Test server" }] },
      "/api/guilds/123": { latestAudit: { score: 82, created_at: "2026-12-16T10:00:00.000Z", findings: [] } },
      "/api/guilds/123/history": { history: [] },
      "/api/guilds/123/settings": { settings: { guild_id: "123", log_channel_id: "456", modules: {} } },
      "/api/guilds/123/channels": { channels: [{ id: "456", name: "security-logs" }] }
    };
    const calls = [];
    const dom = new JSDOM(html, {
      url: "https://hexguard.example/dashboard",
      runScripts: "outside-only",
      beforeParse(window) {
        window.fetch = async (url, options = {}) => {
          calls.push({ url: String(url), method: options.method || "GET" });
          const data = String(url).endsWith("/fix/actions") ? { actions: [{ id: "fix-1", title: "Restrict role" }] } : responses[String(url)] ?? {};
          return { ok: true, json: async () => data };
        };
        window.localStorage.setItem("hexguard-dashboard-language", "en");
      }
    });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { document } = dom.window;
    expect(document.getElementById("setup-progress").value).toBe(4);
    expect(document.getElementById("setup-progress-label").textContent).toBe("4/4");
    expect(document.getElementById("setup-step-channel").dataset.state).toBe("complete");
    expect(document.getElementById("setup-step-audit").dataset.state).toBe("complete");
    expect(document.getElementById("setup-step-fixes").dataset.state).toBe("complete");
    expect(document.getElementById("setup-step-ready").dataset.state).toBe("complete");
    expect(calls.some(call => call.url === "/api/guilds/123/fix/actions" && call.method === "POST")).toBe(true);
    dom.window.close();
  });

  it("does not claim progress when the server has no saved channel or audit", async () => {
    const responses = {
      "/api/me": { user: { username: "Tester" }, csrfToken: "csrf" },
      "/api/guilds": { guilds: [{ id: "123", name: "Test server" }] },
      "/api/guilds/123": { latestAudit: null },
      "/api/guilds/123/history": { history: [] },
      "/api/guilds/123/settings": { settings: { guild_id: "123", log_channel_id: null, modules: {} } },
      "/api/guilds/123/channels": { channels: [{ id: "456", name: "general" }] }
    };
    const calls = [];
    const dom = new JSDOM(html, {
      url: "https://hexguard.example/dashboard",
      runScripts: "outside-only",
      beforeParse(window) {
        window.fetch = async (url, options = {}) => {
          calls.push(String(url));
          return { ok: true, json: async () => responses[String(url)] ?? {} };
        };
        window.localStorage.setItem("hexguard-dashboard-language", "en");
      }
    });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { document } = dom.window;
    expect(document.getElementById("setup-progress").value).toBe(0);
    expect(document.getElementById("setup-step-channel").dataset.state).toBe("current");
    expect(document.getElementById("setup-step-audit").dataset.state).toBe("pending");
    expect(document.getElementById("setup-step-fixes").dataset.state).toBe("pending");
    expect(calls.some(url => url.endsWith("/fix/actions"))).toBe(false);
    dom.window.close();
  });
});
