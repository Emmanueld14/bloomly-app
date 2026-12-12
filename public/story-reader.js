/**
 * Renders one published studio story at /story/?slug=
 * Drafts stay hidden: the public posts policy only returns published rows.
 */
(function () {
  "use strict";

  var started = false;

  function boot() {
    if (started) return;
    var fmt = window.BloomlyFormat;
    var mount = document.getElementById("story-mount");
    if (!fmt || !mount || !window.BloomlyAuth) return;
    started = true;
    var slug = new URLSearchParams(location.search).get("slug") || "";
    if (!slug) {
      mount.innerHTML = '<p class="story-reader-missing">Choose a story from <a href="/blog/">Stories</a>.</p>';
      return;
    }
    if ((location.hostname === "127.0.0.1" || location.hostname === "localhost") && slug === "preview") {
      render(fmt, mount, {
        title: "The night before the paper",
        excerpt: "A smaller plan for a loud evening.",
        content: "I sat with the notes until the words stopped meaning anything.\n\n![Notes on the desk](https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?auto=format&fit=crop&w=1200&q=70 \"A smaller pile of notes\")\n\n## What helped\n\nNot a new plan. A smaller one.\n\n> I was allowed to be a student, not a finished person.\n\n- One question\n- A glass of water\n- Leaving the desk once",
        category_slug: "school-study",
        author: "Amina",
        tags: ["cover:linen"],
        cover_image_caption: "Evening at the desk",
        read_time_minutes: 1,
        slug: "preview",
      });
      return;
    }
    window.BloomlyAuth.getClient().then(function (client) {
      function load(flags) {
        var columns = "title, slug, excerpt, summary, content, category, category_slug, author, tags, read_time_minutes, status, published, cover_image_url";
        if (flags.caption !== false) columns += ", cover_image_caption";
        if (flags.credit !== false) columns += ", cover_image_credit";
        return client.from("posts").select(columns).eq("slug", slug).maybeSingle().then(function (result) {
          var message = (result.error && result.error.message) || "";
          if (flags.caption !== false && /cover_image_caption/.test(message)) return load({ caption: false, credit: flags.credit });
          if (flags.credit !== false && /cover_image_credit/.test(message)) return load({ caption: flags.caption, credit: false });
          return result;
        });
      }
      return load({ caption: true, credit: true });
    }).then(function (result) {
      if (!result || result.error || !result.data || result.data.status !== "published") {
        mount.innerHTML = '<p class="story-reader-missing">This story is not on the site yet. <a href="/blog/">Read other stories</a>.</p>';
        return;
      }
      render(fmt, mount, result.data);
    }).catch(function () {
      mount.innerHTML = '<p class="story-reader-missing">This story could not be opened. <a href="/blog/">Back to Stories</a>.</p>';
    });
  }

  function render(fmt, mount, post) {
    var minutes = post.read_time_minutes || fmt.readingMinutes((post.content || "") + " " + (post.excerpt || ""));
    var category = fmt.categoryFor(post);
    document.title = (post.title || "Story") + " · Bloomly";
    var article = document.getElementById("story-post");
    if (article) article.setAttribute("data-post-id", post.slug || "");
    var caption = fmt.coverLine ? fmt.coverLine(post) : String(post.cover_image_caption || "").trim();
    var credit = fmt.coverCredit ? fmt.coverCredit(post) : String(post.cover_image_credit || "").trim();
    var blurb = String(post.excerpt || post.summary || "").trim();
    var photo = '<figure class="story-hero-photo">' + fmt.coverImgHtml(post, { width: 1600, w: 1600, h: 900, eager: true, sizes: "(max-width: 800px) 100vw, 44rem" }) +
      (caption ? '<figcaption class="story-photo-caption">' + fmt.escapeHtml(caption) + "</figcaption>" : "") +
      (credit ? '<figcaption class="story-photo-credit">' + fmt.escapeHtml(credit) + "</figcaption>" : "") +
      "</figure>";
    mount.innerHTML =
      "<h1>" + fmt.escapeHtml(post.title || "Untitled") + "</h1>" +
      '<p class="story-reader-meta"><span class="tag-clay">' + fmt.escapeHtml(category.label) + "</span><span>" + minutes + " min read</span><span>" + fmt.escapeHtml(fmt.authorFor(post)) + "</span></p>" +
      photo +
      (blurb ? "<p class=\"story-reader-excerpt\">" + fmt.escapeHtml(blurb) + "</p>" : "") +
      '<div class="article-body">' + fmt.renderMarkdown(post.content || "") + "</div>";
    document.dispatchEvent(new CustomEvent("bloomly:story-ready"));
  }

  document.addEventListener("bloomly:auth", boot);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
