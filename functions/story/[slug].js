import { injectStoryShareMeta } from "../lib/story-share.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const assetUrl = new URL("/story/index.html", url.origin);
  const upstream = context.env && context.env.ASSETS
    ? await context.env.ASSETS.fetch(new Request(assetUrl))
    : await fetch(assetUrl);
  const html = await upstream.text();
  const next = await injectStoryShareMeta(html, url);
  return new Response(next, {
    status: upstream.ok ? 200 : upstream.status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
