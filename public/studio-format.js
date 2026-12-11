/**
 * Shared editorial helpers for Bloomly Studio, the public story reader,
 * and the homepage featured slot. Safe to load in the browser or Node.
 */
(function (root) {
  "use strict";

  var COVERS = [
    { id: "clay", label: "Clay", css: "linear-gradient(145deg, #F6E4DC 0%, #E7F3F1 100%)" },
    { id: "sage", label: "Sage", css: "linear-gradient(145deg, #E7F3F1 0%, #F6EFE6 100%)" },
    { id: "linen", label: "Linen", css: "linear-gradient(160deg, #EFE7D6 0%, #DCEAE6 100%)" },
    { id: "sand", label: "Sand", css: "linear-gradient(145deg, #F8EDE3 0%, #E4EFEA 100%)" },
    { id: "moss", label: "Moss", css: "linear-gradient(145deg, #E8F0E6 0%, #F7E6C8 100%)" },
  ];

  var CATEGORIES = [
    { slug: "reflections", label: "Reflections" },
    { slug: "school-study", label: "School & Study" },
    { slug: "poetry", label: "Poetry" },
    { slug: "guides", label: "Guides" },
  ];

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function wordCount(text) {
    var match = String(text || "").trim().match(/\S+/g);
    return match ? match.length : 0;
  }

  function readingMinutes(text) {
    return Math.max(1, Math.round(wordCount(text) / 220));
  }

  function slugify(input) {
    return String(input || "")
      .toLowerCase()
      .trim()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  function tagsOf(post) {
    return Array.isArray(post && post.tags) ? post.tags.filter(Boolean) : [];
  }

  function isFeatured(post) {
    if (post && post.featured === true) return true;
    return tagsOf(post).indexOf("featured") !== -1;
  }

  function isAnonymous(post) {
    if (post && post.author_anonymous === true) return true;
    if (tagsOf(post).indexOf("anonymous") !== -1) return true;
    return /^anonymous$/i.test(String((post && post.author) || "").trim());
  }

  function coverId(post) {
    if (post && post.cover_theme && coverById(post.cover_theme)) return post.cover_theme;
    var tags = tagsOf(post);
    for (var i = 0; i < tags.length; i += 1) {
      if (String(tags[i]).indexOf("cover:") === 0) {
        var id = String(tags[i]).slice(6);
        if (coverById(id)) return id;
      }
    }
    return "clay";
  }

  function coverById(id) {
    for (var i = 0; i < COVERS.length; i += 1) {
      if (COVERS[i].id === id) return COVERS[i];
    }
    return null;
  }

  function coverCss(post) {
    var found = coverById(coverId(post));
    return found ? found.css : COVERS[0].css;
  }

  function categoryFor(post) {
    var slug = String((post && (post.category_slug || post.category)) || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (slug === "school-and-study") slug = "school-study";
    if (slug === "tips") slug = "guides";
    for (var i = 0; i < CATEGORIES.length; i += 1) {
      if (CATEGORIES[i].slug === slug || CATEGORIES[i].label.toLowerCase() === String((post && post.category) || "").trim().toLowerCase()) {
        return CATEGORIES[i];
      }
    }
    return CATEGORIES[0];
  }

  function authorFor(post) {
    if (isAnonymous(post)) return "Anonymous";
    var name = String((post && post.author) || "").trim();
    return name || "Manuel Muhunami";
  }

  function storyHref(post) {
    var url = String((post && post.url) || "");
    if (url.indexOf("/blog/") === 0) return url.charAt(url.length - 1) === "/" ? url : url + "/";
    var slug = (post && post.slug) || "";
    return "/story/?slug=" + encodeURIComponent(slug);
  }

  function withTags(existing, options) {
    var opts = options || {};
    var next = tagsOf({ tags: existing }).filter(function (tag) {
      return tag !== "featured" && tag !== "anonymous" && String(tag).indexOf("cover:") !== 0 && String(tag).indexOf("submission:") !== 0;
    });
    if (opts.featured) next.push("featured");
    if (opts.cover) next.push("cover:" + opts.cover);
    if (opts.anonymous) next.push("anonymous");
    if (opts.submissionId) next.push("submission:" + opts.submissionId);
    return next;
  }

  function formatWhen(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-KE", {
      timeZone: "Africa/Nairobi",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function plainExcerpt(body) {
    var plain = String(body || "")
      .replace(/^#{1,6}\s+(.+)$/gm, "$1. ")
      .replace(/^>\s?/gm, "")
      .replace(/^[-*]\s+/gm, "")
      .replace(/[*_]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (plain.length <= 180) return plain;
    return plain.slice(0, 177).trim() + "…";
  }

  function inlineMarkdown(escaped) {
    return escaped
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*([^*]+)\*(?=$|[\s).,;:!?])/g, "$1<em>$2</em>");
  }

  function renderMarkdown(src) {
    var blocks = String(src || "").replace(/\r\n/g, "\n").split(/\n{2,}/);
    return blocks
      .map(function (block) {
        var lines = block.split("\n");
        var trimmed = lines.map(function (line) { return line.trim(); }).filter(function (line) { return line.length; });
        if (!trimmed.length) return "";
        if (trimmed.every(function (line) { return line.indexOf("### ") === 0; })) {
          return trimmed.map(function (line) { return "<h3>" + inlineMarkdown(escapeHtml(line.slice(4))) + "</h3>"; }).join("");
        }
        if (trimmed.every(function (line) { return line.indexOf("## ") === 0; })) {
          return trimmed.map(function (line) { return "<h2>" + inlineMarkdown(escapeHtml(line.slice(3))) + "</h2>"; }).join("");
        }
        if (trimmed.every(function (line) { return line.indexOf("> ") === 0 || line === ">"; })) {
          var quote = trimmed.map(function (line) { return inlineMarkdown(escapeHtml(line.replace(/^>\s?/, ""))); }).join("<br>");
          return "<blockquote><p>" + quote + "</p></blockquote>";
        }
        if (trimmed.every(function (line) { return line.indexOf("- ") === 0; })) {
          return "<ul>" + trimmed.map(function (line) { return "<li>" + inlineMarkdown(escapeHtml(line.slice(2))) + "</li>"; }).join("") + "</ul>";
        }
        return "<p>" + trimmed.map(function (line) { return inlineMarkdown(escapeHtml(line)); }).join("<br>") + "</p>";
      })
      .join("");
  }

  function cardHtml(post) {
    var category = categoryFor(post);
    var minutes = post.read_time_minutes || readingMinutes((post.content || "") + " " + (post.excerpt || post.summary || ""));
    var href = storyHref(post);
    var slug = escapeHtml(post.slug || "");
    return (
      '<article class="blog-card" data-post-id="' + slug + '" data-category="' + escapeHtml(category.slug) + '">' +
        '<a class="story-cover" href="' + escapeHtml(href) + '" style="background: ' + coverCss(post) + ';" aria-hidden="true" tabindex="-1"></a>' +
        '<div class="blog-card-content">' +
          '<div class="story-card-top">' +
            '<span class="tag-clay">' + escapeHtml(category.label) + "</span>" +
            '<span class="story-time">' + minutes + " min read</span>" +
          "</div>" +
          '<h3><a href="' + escapeHtml(href) + '">' + escapeHtml(post.title || "Untitled") + "</a></h3>" +
          '<p class="excerpt blog-card-excerpt">' + escapeHtml(post.excerpt || post.summary || "") + "</p>" +
          '<div class="story-card-foot">' +
            '<span class="story-author">' + escapeHtml(authorFor(post)) + "</span>" +
            '<span class="story-heart" data-heart-for="' + slug + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"/></svg><span data-heart-count>0</span></span>' +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  var api = {
    COVERS: COVERS,
    CATEGORIES: CATEGORIES,
    escapeHtml: escapeHtml,
    wordCount: wordCount,
    readingMinutes: readingMinutes,
    slugify: slugify,
    tagsOf: tagsOf,
    isFeatured: isFeatured,
    isAnonymous: isAnonymous,
    coverId: coverId,
    coverCss: coverCss,
    categoryFor: categoryFor,
    authorFor: authorFor,
    storyHref: storyHref,
    withTags: withTags,
    formatWhen: formatWhen,
    plainExcerpt: plainExcerpt,
    renderMarkdown: renderMarkdown,
    cardHtml: cardHtml,
  };

  root.BloomlyFormat = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
