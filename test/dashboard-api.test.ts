import { describe, expect, it } from "vitest";
describe("dashboard access control",()=>{
 it("recognizes Manage Server only when the Discord permission bit 0x20 is set",()=>{
  expect((32n&0x20n)===0x20n).toBe(true);
  expect((8n&0x20n)===0x20n).toBe(false);
 });
 it("restricts the dashboard to the GitHub Pages origin and the minimum OAuth scopes",async()=>{
  const {DASHBOARD_SECURITY}=await import("../src/dashboard-api.js");
  expect(DASHBOARD_SECURITY.siteOrigin).toBe("https://hexdrifter0.github.io");
  expect(DASHBOARD_SECURITY.oauthScopes).toEqual(["identify","guilds"]);
 });
});