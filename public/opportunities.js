/**
 * Public Opportunities list. Reads published posts in the Opportunities category.
 * No login is required. Newest published_at first.
 */
(function () {
  "use strict";

  var started = false;

  function format() {
    return window.BloomlyFormat;
  }

  function isOpportunity(post) {
    var fmt = format();
    if (fmt && typeof fmt.isOpportunity === "function") return fmt.isOpportunity(post);
    var slug = String((post && (post.category_slug || post.category)) || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return slug === "opportunities" || String((post && post.category) || "").trim().toLowerCase() === "opportunities";
  }

  function publishedAt(post) {
    var value = Date.parse((post && (post.published_at || post.created_at)) || "");
    return Number.isNaN(value) ? 0 : value;
  }

  function summaryOf(post) {
    return String((post && (post.excerpt || post.summary)) || "").replace(/\s+/g, " ").trim();
  }

  function hrefOf(post) {
    var fmt = format();
    if (fmt && typeof fmt.storyHref === "function") return fmt.storyHref(post);
    var slug = String((post && post.slug) || "").trim();
    return slug ? "/story/" + encodeURIComponent(slug) : "/opportunities/";
  }

  function escapeHtml(value) {
    var fmt = format();
    if (fmt && typeof fmt.escapeHtml === "function") return fmt.escapeHtml(value);
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function emptyHtml() {
    return (
      '<div class="opportunities-empty">' +
        "<p>No opportunities are listed yet.</p>" +
        "<p>Check back soon. New scholarships, programmes, and competitions will show up here.</p>" +
      "</div>"
    );
  }

  function cardHtml(post) {
    var href = escapeHtml(hrefOf(post));
    var title = escapeHtml(post.title || "Untitled");
    var summary = summaryOf(post);
    return (
      '<article class="opportunity-card">' +
        "<h2><a href=\"" + href + "\">" + title + "</a></h2>" +
        (summary ? "<p>" + escapeHtml(summary) + "</p>" : "") +
        '<a class="opportunity-read" href="' + href + '">Read the full post</a>' +
      "</article>"
    );
  }

  function render(mount, posts) {
    var list = (posts || [])
      .filter(function (post) {
        return post && post.slug && post.status === "published" && post.published !== false && isOpportunity(post);
      })
      .sort(function (a, b) { return publishedAt(b) - publishedAt(a); });
    if (!list.length) {
      mount.className = "opportunities-status";
      mount.innerHTML = emptyHtml();
      return;
    }
    mount.className = "opportunities-list";
    mount.innerHTML = list.map(cardHtml).join("");
  }

  function load(client) {
    var columns = "id, title, slug, excerpt, summary, category, category_slug, url, status, published, published_at, created_at";
    return client
      .from("posts")
      .select(columns)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(50);
  }

  function boot() {
    if (started || !window.BloomlyAuth || !format()) return;
    var mount = document.getElementById("opportunitiesMount");
    if (!mount) return;
    started = true;
    var preview = new URLSearchParams(location.search).get("preview");
    if ((location.hostname === "127.0.0.1" || location.hostname === "localhost") && preview === "list") {
      render(mount, [
        {
          title: "Preview scholarship listing",
          slug: "preview",
          excerpt: "A sample card for checking the Opportunities layout.",
          category: "Opportunities",
          category_slug: "opportunities",
          status: "published",
          published: true,
          published_at: "2026-12-24T10:00:00.000Z",
          url: "/story/preview",
        },
        {
          title: "Preview programme listing",
          slug: "preview",
          excerpt: "A second sample card, listed after the newer one.",
          category: "Opportunities",
          category_slug: "opportunities",
          status: "published",
          published: true,
          published_at: "2026-12-20T10:00:00.000Z",
          url: "/story/preview",
        },
      ]);
      return;
    }
    window.BloomlyAuth.getClient()
      .then(function (client) { return load(client); })
      .then(function (result) {
        if (!result || result.error) {
          mount.className = "opportunities-status";
          mount.innerHTML = '<div class="opportunities-empty"><p>Opportunities could not be loaded just now.</p><p>Please try again in a little while.</p></div>';
          return;
        }
        render(mount, result.data || []);
      })
      .catch(function () {
        started = false;
        mount.className = "opportunities-status";
        mount.innerHTML = '<div class="opportunities-empty"><p>Opportunities could not be loaded just now.</p><p>Please try again in a little while.</p></div>';
      });
  }

  document.addEventListener("bloomly:auth", boot);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  var tries = 0;
  var timer = window.setInterval(function () {
    tries += 1;
    boot();
    if (started || tries > 80) window.clearInterval(timer);
  }, 50);
})();
