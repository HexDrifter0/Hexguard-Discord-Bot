import { describe, expect, it } from "vitest";
import { DASHBOARD_SECURITY, isMissingDashboardChangeHistoryTableError } from "../src/dashboard-api.js";
describe("dashboard session security",()=>{
 it("uses a same-origin HttpOnly Secure Lax cookie",()=>{
  expect(DASHBOARD_SECURITY.sessionCookie).toContain("HttpOnly");
  expect(DASHBOARD_SECURITY.sessionCookie).toContain("Secure");
  expect(DASHBOARD_SECURITY.sessionCookie).toContain("SameSite=Lax");
  expect(DASHBOARD_SECURITY.sameOrigin).toBe(true);
 });
 it("requests only the minimum Discord OAuth scopes",()=>{
  expect(DASHBOARD_SECURITY.oauthScopes).toEqual(["identify","guilds"]);
 });
});
describe("dashboard change history availability", () => {
  it("recognizes a missing or unexposed Supabase table without masking unrelated failures", () => {
    expect(isMissingDashboardChangeHistoryTableError(new Error("Supabase request failed (404): not found"))).toBe(true);
    expect(isMissingDashboardChangeHistoryTableError(new Error("PGRST205: Could not find the table in the schema cache"))).toBe(true);
    expect(isMissingDashboardChangeHistoryTableError(new Error("Supabase request failed (500): internal error"))).toBe(false);
  });
});
