export function isInstagramUserAgent(userAgent = ""): boolean {
  return /Instagram/i.test(userAgent);
}

export function androidBrowserIntentUrl(href: string): string {
  const url = new URL(href);
  const scheme = url.protocol.replace(":", "") || "https";
  return `intent://${url.host}${url.pathname}${url.search}${url.hash}#Intent;scheme=${scheme};action=android.intent.action.VIEW;end`;
}
