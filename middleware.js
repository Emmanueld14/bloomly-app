import { injectStoryShareMeta } from "./functions/lib/story-share.js";

export const config = {
  matcher: [
    "/story",
    "/story/",
    {
      source: "/story/:path*",
      missing: [{ type: "header", key: "x-bloomly-story-shell" }],
    },
  ],
};

export default async function middleware(request) {
  const url = new URL(request.url);
  const asset = new URL("/story/index.html", url.origin);
  const upstream = await fetch(asset, { headers: { "x-bloomly-story-shell": "1" } });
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
