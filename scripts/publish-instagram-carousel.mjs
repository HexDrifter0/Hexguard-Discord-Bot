const token = process.env.IG_ACCESS_TOKEN;
const userId = process.env.IG_USER_ID;
const tag = process.env.RELEASE_TAG || "release";
const caption = (await (await import("node:fs/promises")).readFile(`docs/social/${tag}/caption.txt`, "utf8")).trim();
const base = (process.env.PUBLIC_BASE_URL || "https://hexdrifter0.github.io/Hexguard-Discord-Bot").replace(/\/$/, "");
if (!token || !userId) throw new Error("Instagram credentials are not configured.");
const files = (await (await import("node:fs/promises")).readdir(`docs/social/${tag}`)).filter((file) => /^slide-\d+\.jpg$/.test(file)).sort();
if (files.length < 3 || files.length > 4) throw new Error("Instagram carousels require 3–4 rendered slides.");

const api = "https://graph.facebook.com/v22.0";
async function post(path, fields) {
  const body = new URLSearchParams({ ...fields, access_token: token });
  const response = await fetch(`${api}/${path}`, { method: "POST", body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) {
    const code = data.error?.code ? ` (code ${data.error.code})` : "";
    throw new Error(`Instagram Graph API request failed${code}; response details intentionally omitted.`);
  }
  return data;
}
async function poll(containerId) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const url = new URL(`${api}/${containerId}`);
    url.searchParams.set("fields", "status_code");
    url.searchParams.set("access_token", token);
    const response = await fetch(url);
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) throw new Error("Instagram container status request failed; details omitted.");
    if (data.status_code === "FINISHED") return;
    if (data.status_code === "ERROR" || data.status_code === "EXPIRED") throw new Error(`Instagram container processing ended with ${data.status_code}.`);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
  }
  throw new Error("Timed out waiting for Instagram media processing.");
}

const children = [];
for (const file of files) {
  const imageUrl = `${base}/social/${encodeURIComponent(tag)}/${file}`;
  const child = await post(`${userId}/media`, { image_url: imageUrl, is_carousel_item: "true" });
  if (!child.id) throw new Error("Instagram did not return a child container ID.");
  children.push(child.id);
  await poll(child.id);
}
const parent = await post(`${userId}/media`, {
  media_type: "CAROUSEL",
  children: children.join(","),
  caption
});
if (!parent.id) throw new Error("Instagram did not return a carousel container ID.");
await poll(parent.id);
const published = await post(`${userId}/media_publish`, { creation_id: parent.id });
if (!published.id) throw new Error("Instagram did not confirm the published media ID.");
console.log("Instagram carousel published successfully.");
